/* Loading, size, scene weight, memory and frame rate, measured here: headless Chromium with a software GPU
   (SwiftShader), served from the same machine. Frame rates from this setup do NOT predict a phone or PC.
   node tools/perf.mjs → tests/perf.json. Also saves version 1 / version 2 comparison pictures. */
import {writeFileSync, mkdirSync} from 'node:fs';
import {cpus, totalmem} from 'node:os';
import {join} from 'node:path';
import {serve, browser, page, V2} from '../tests/e2e/lib.mjs';

const s = await serve(), b = await browser();
const shots = join(V2, 'screenshots'); mkdirSync(shots, {recursive: true});
const out = {date: new Date().toISOString(), environment: {browser: 'Chromium ' + b.version(), gpu: 'SwiftShader (software)', cpus: cpus().length, memoryGB: Math.round(totalmem() / 2 ** 30), network: 'localhost, no throttling'}, profiles: []};
const save = (p, name) => p.screenshot({path: join(shots, name + '.jpg'), type: 'jpeg', quality: 80, timeout: 120000});

for (const [profile, viewport, dpr] of [['phone', {width: 390, height: 844}, 2], ['desktop', {width: 1440, height: 900}, 1]]) {
  const res = {profile, viewport, deviceScaleFactor: dpr, load: {}, scenes: []};
  for (const [name, path, ready] of [['v2', 'v2/#/explore', '.vp-layer canvas'], ['v1', 'v1/index.html', 'body']]) {
    const p = await page(b, {viewport, deviceScaleFactor: dpr});
    await p.addInitScript(() => { localStorage.setItem('d360v2:onboarded', 'true'); });
    let bytes = 0, files = 0; const pending = [];
    p.on('response', r => pending.push(r.body().then(x => { bytes += x.length; files++; }).catch(() => {})));
    const t0 = Date.now();
    await p.goto(s.base + path, {waitUntil: 'load'});
    const loaded = Date.now() - t0;
    await p.waitForSelector(ready, {timeout: 90000});
    const usable = Date.now() - t0;
    await p.waitForTimeout(3000); await Promise.all(pending);
    res.load[name] = {pageLoadMs: loaded, firstSceneMs: name === 'v2' ? usable : null, filesFetched: files, uncompressedKB: Math.round(bytes / 1024)};
    await p.context().close();
  }
  const p = await page(b, {viewport, deviceScaleFactor: dpr});
  await p.addInitScript(() => { localStorage.setItem('d360v2:onboarded', 'true'); });
  await p.goto(s.base + 'v2/#/explore');
  for (const id of ['urbanflood', 'tsunami', 'earthquake', 'volcano', 'cyclone', 'haze']) {
    const t0 = Date.now();
    await p.evaluate(h => { location.hash = h; }, '#/d/' + id);
    await p.waitForSelector('.lesson .vp-layer canvas', {timeout: 90000});
    await p.waitForFunction(() => !document.querySelector('.vp-status.busy'), null, {timeout: 90000});
    const buildMs = Date.now() - t0;
    await p.waitForTimeout(8000);
    const info = await p.evaluate(() => ({...window.__d360.info(), heapMB: Math.round((performance.memory?.usedJSHeapSize || 0) / 2 ** 20)}));
    res.scenes.push({id, buildMs, fps: info.fps, quality: info.quality, pixelRatio: info.ratio, drawCalls: info.calls, triangles: info.triangles, geometries: info.geometries, textures: info.textures, jsHeapMB: info.heapMB});
    await p.evaluate(() => scrollTo(0, 0));
    if (profile === 'desktop') await save(p, `desktop-play-${id}`);
    if (profile === 'phone') await save(p, `mobile-play-${id}`);
    console.log(profile, id, JSON.stringify(res.scenes.at(-1)));
  }
  await p.context().close();
  out.profiles.push(res);
}
/* the same topics in version 1, for a side-by-side look */
const p = await page(b, {viewport: {width: 390, height: 844}});
await p.goto(s.base + 'v1/index.html');
for (const id of ['tsunami', 'volcano', 'earthquake']) {
  await p.evaluate(h => { location.hash = h; }, '#/d/' + id);
  await p.waitForTimeout(9000);
  await save(p, `v1-${id}`);
}
out.v1Errors = p.errors.slice(0, 5);
await b.close(); await s.close();
writeFileSync(join(V2, 'tests', 'perf.json'), JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify(out.profiles.map(x => x.load)));
