/* Card pictures taken from the real scenes: node tools/thumbs.mjs [id ...]  (run tools/build.mjs before and after). */
import {mkdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {serve, browser, page, V2} from '../tests/e2e/lib.mjs';
import {LESSONS} from '../src/content/lessons.js';

const want = process.argv.slice(2);
const AT = {sandstorm: .2, blizzard: .18, thunder: .5, tsunami: .7};   // moments where the scene reads well small
const ids = want.length ? want : LESSONS.map(l => l.id);
const out = join(V2, 'assets', 'thumbs');
mkdirSync(out, {recursive: true});
const s = await serve(), b = await browser();
const p = await page(b, {viewport: {width: 620, height: 900}});
await p.addInitScript(() => { localStorage.setItem('d360v2:onboarded', 'true'); localStorage.setItem('d360v2:motion', 'true'); });
await p.goto(s.base + 'v2/#/explore');
let bad = 0;
for (const id of ids) {
  try {
    await p.evaluate(h => { location.hash = h; }, '#/d/' + id);
    await p.waitForSelector('.lesson .vp-layer canvas', {timeout: 90000});
    await p.waitForTimeout(900);
    const scrub = p.locator('.lesson .scrub');
    await scrub.fill(String((+(await scrub.getAttribute('max')) * (AT[id] ?? .62)).toFixed(2)));
    await p.addStyleTag({content: '.vp-labels,.vp-status,.vp-caption{visibility:hidden!important}'});
    await p.waitForTimeout(1500);
    const png = await p.locator('.lesson .vp-host canvas').screenshot({timeout: 120000});
    const url = await p.evaluate(async src => {
      const img = new Image(); img.src = src; await img.decode();
      const c = document.createElement('canvas'); c.width = 480; c.height = 320;
      const k = Math.max(c.width / img.width, c.height / img.height);
      c.getContext('2d').drawImage(img, (c.width - img.width * k) / 2, (c.height - img.height * k) / 2, img.width * k, img.height * k);
      return c.toDataURL('image/webp', .78);
    }, 'data:image/png;base64,' + png.toString('base64'));
    const buf = Buffer.from(url.split(',')[1], 'base64');
    writeFileSync(join(out, id + '.webp'), buf);
    console.log('ok', id, (buf.length / 1024).toFixed(0) + ' KB');
  } catch (e) { bad++; console.log('FAIL', id, e.message.split('\n')[0]); }
}
console.log('page errors:', p.errors.filter(e => !/thumbs|404/.test(e)).slice(0, 12));
await b.close(); await s.close();
process.exit(bad ? 1 : 0);
