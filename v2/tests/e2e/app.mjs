/* Navigation, atlas and history, saved progress, fallbacks, accessibility basics, layouts and offline use. */
import {writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const settle = async p => { await p.waitForTimeout(150); await p.waitForFunction(() => !document.querySelector('.vp-status.busy'), null, {timeout: 90000}); };
const go = async (p, hash) => { await p.evaluate(h => { location.hash = h; }, hash); await p.waitForTimeout(250); };
const errs = p => p.errors.filter(e => !/GPU stall|GL Driver Message|CONTEXT_LOST|context lost/i.test(e));
const overflow = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);

export default async function ({s, newPage, check, shot}) {
  /* routes and deep links */
  let p = await newPage();
  await p.goto(s.base + 'v2/#/explore');
  for (const r of ['explore', 'all', 'atlas', 'lab', 'history', 'safety', 'malaysia', 'progress', 'teach', 'sources', 'worksheet/flood', 'gobag', 'map', 'quiz']) {
    p.errors.length = 0;
    await go(p, '#/' + r);
    const ok = await p.locator('#main h1, #main h2').count() > 0;
    check(`route ${r} opens`, ok && !errs(p).length, errs(p).slice(0, 3).join(' | '));
  }
  await go(p, '#/nothing-here');
  check('unknown route falls back to Explore', await p.locator('.page.home').count() === 1);
  await go(p, '#/d/nothing');
  check('unknown lesson says so', /not found/i.test(await p.textContent('#main')));
  await go(p, '#/d/constructor');
  check('odd lesson id does not break the page', /not found|找不到/i.test(await p.textContent('#main')));
  await p.goto(s.base + 'v2/?x=1#/d/tsunami'); await p.waitForSelector('.lesson .vp-layer canvas', {timeout: 90000});
  check('deep link opens a lesson directly', /Tsunami/.test(await p.textContent('h1')));
  await p.goto(s.base + 'v2/#/all');
  await p.fill('.search', 'haze'); check('search finds a lesson', await p.locator('.lcard').count() === 1);
  await p.fill('.search', 'zzzz'); check('search with no match says so', /Nothing found/.test(await p.textContent('.list')));
  await p.fill('.search', '');
  await p.locator('.filter [data-f]').nth(2).click(); const n = await p.locator('.lcard').count();
  check('category filter narrows the list', n > 0 && n < 34, n);
  await p.locator('.filter [data-f="all"]').click(); await p.waitForTimeout(1200);
  const broken = await p.evaluate(async () => { const imgs = [...document.querySelectorAll('.lcard img')]; imgs.forEach(i => { i.loading = 'eager'; }); await Promise.all(imgs.map(i => i.decode().catch(() => {}))); return [document.querySelectorAll('.lcard').length, [...document.querySelectorAll('.lcard img')].filter(i => i.naturalWidth > 0).length]; });
  check('all 34 cards show their picture', broken[0] === 34 && broken[1] === 34, broken.join('/'));

  /* atlas to history to lesson */
  p.errors.length = 0;
  await go(p, '#/atlas'); await p.waitForSelector('.atlas .vp-layer canvas', {timeout: 90000}); await settle(p);
  check('atlas lists all 90 records', await p.locator('.events .row').count() === 90);
  await p.selectOption('.hz', 'tsunami'); await settle(p);
  check('atlas hazard filter', await p.locator('.events .row').count() === 6);
  await p.locator('[data-pick="tsunami-4"]').click();
  const card = await p.textContent('.picked');
  check('Penang record keeps the national figure and warns not to add it', /68/.test(card) && /never add/.test(card), card.slice(0, 160));
  await shot(p, 'mobile-atlas');
  await p.click('.picked a[href="#/d/tsunami"]'); await p.waitForSelector('.lesson');
  await p.click('[data-tab="evidence"]');
  check('lesson evidence shows the same records', await p.locator('.panel .event').count() === 6);
  await p.click('[data-back]'); await p.waitForSelector('.atlas');
  check('back returns to the atlas with the filter kept', await p.inputValue('.hz') === 'tsunami');
  await p.selectOption('.hz', 'all'); await p.selectOption('.era', 'pre'); await settle(p);
  const pre = await p.locator('.events .row').count(); check('atlas year filter', pre > 0 && pre < 90, pre);
  await p.selectOption('.era', 'all');
  await go(p, '#/history');
  check('history lists all 90 records', await p.locator('.events .event').count() === 90);
  const hidden = await p.evaluate(() => [...document.querySelectorAll('.event.s-unverified, .event.s-quarantined')].filter(e => !/has not been checked|没有对照原始资料/.test(e.textContent)).length);
  check('unchecked rows show no figure', hidden === 0, hidden);
  check('every checked row links to its source', await p.evaluate(() => [...document.querySelectorAll('.event.s-verified, .event.s-partial')].every(e => e.querySelector('.src a[href^="http"]'))));
  await p.selectOption('.hz', 'earthquake'); check('history hazard filter', await p.locator('.events .event').count() === 9);
  await p.selectOption('.hz', 'all');
  check('atlas and history have no errors', !errs(p).length, errs(p).slice(0, 3).join(' | '));

  /* progress: earn, export, reset, import */
  await p.evaluate(() => { localStorage.removeItem('d360v2:progress'); });
  await go(p, '#/d/hail'); await p.click('[data-tab="quiz"]');
  for (let i = 0; i < 3; i++) await p.click(`[data-q="${i}"][data-ans="0"]`);
  await go(p, '#/progress');
  check('progress counts the lesson just done', /Opened 1 of 34/.test(await p.textContent('#main')));
  check('a badge is earned for a full quiz', await p.locator('.badges li.on').count() >= 2);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-export]')]);
  const file = join(tmpdir(), 'd360-export.json'); await dl.saveAs(file);
  await p.click('[data-reset]'); await p.click('[data-no]');
  check('cancelling reset keeps progress', /Opened 1 of 34/.test(await p.textContent('#main')));
  await p.click('[data-reset]'); await p.click('[data-yes]');
  check('reset clears progress', /Opened 0 of 34/.test(await p.textContent('#main')));
  await p.setInputFiles('[data-import]', file); await p.click('[data-yes]');
  check('import restores it', /Opened 1 of 34/.test(await p.textContent('#main')));
  const junk = join(tmpdir(), 'd360-junk.json'); writeFileSync(junk, '{"v":9,"lessons":"<img src=x>"}');
  await p.setInputFiles('[data-import]', junk); await p.click('[data-yes]');
  check('a wrong file is refused and nothing changes', /Opened 1 of 34/.test(await p.textContent('#main')));
  await go(p, '#/safety');
  const bags = p.locator('[data-bag]'); for (let i = 0; i < await bags.count(); i++) await bags.nth(i).check();
  await p.reload(); await p.waitForSelector('[data-bag]');
  check('go-bag ticks survive a reload', await p.locator('[data-bag]:checked').count() === await p.locator('[data-bag]').count());

  /* language, settings, keyboard */
  await go(p, '#/d/flood'); await p.waitForSelector('.lesson .vp-layer canvas'); await settle(p);
  await p.locator('.scrub').fill('12'); const t = await p.inputValue('.scrub');
  await p.click('[data-setlang="en"]'); await p.click('[data-setlang="zh"]');
  check('switching language keeps the scene time', await p.inputValue('.scrub') === t);
  await p.reload(); await p.waitForSelector('.lesson');
  check('chosen language is remembered', await p.getAttribute('html', 'data-lang') === 'zh');
  await p.click('[data-setlang="bi"]');
  await p.click('[data-settings]'); await p.keyboard.press('Escape');
  check('Escape closes settings', await p.locator('.modal').count() === 0);
  await p.click('[data-settings]'); await p.check('[data-pref="classroom"]'); await p.click('[data-close]');
  check('classroom mode applies', await p.evaluate(() => document.body.classList.contains('classroom')));
  await p.click('[data-settings]'); await p.uncheck('[data-pref="classroom"]'); await p.click('[data-close]');
  await p.goto(s.base + 'v2/#/history'); await p.reload(); await p.waitForSelector('.events');
  await p.keyboard.press('Tab');
  check('first Tab reaches the skip link', await p.evaluate(() => document.activeElement?.classList.contains('skip')));
  await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  check('skip link moves to the content', await p.evaluate(() => document.activeElement?.id === 'main'));
  await go(p, '#/d/flood'); await p.click('[data-tab="quiz"]'); await p.focus('[data-q="0"][data-ans="0"]'); await p.keyboard.press('Enter');
  check('quiz answers with the keyboard', await p.locator('.panel .result').count() === 1);
  const unnamed = await p.evaluate(() => [...document.querySelectorAll('button, a[href], input, select')].filter(e => e.getClientRects().length && !(e.textContent.trim() || e.getAttribute('aria-label') || e.labels?.length || e.title)).map(e => e.outerHTML.slice(0, 80)));
  check('every visible control has a name', !unnamed.length, unnamed.slice(0, 3).join(' '));
  await p.context().close();

  /* first visit */
  p = await newPage({onboarded: false});
  await p.goto(s.base + 'v2/#/explore'); await p.waitForSelector('.welcome');
  await shot(p, 'mobile-welcome');
  await p.click('.welcome [data-setlang="en"]'); await p.click('[data-age="912"]'); await p.click('[data-start]');
  check('welcome sets language and level', await p.getAttribute('html', 'data-lang') === 'en' && await p.evaluate(() => localStorage.getItem('d360v2:age')) === '"912"');
  await p.reload(); await p.waitForSelector('.home'); check('welcome shows once', await p.locator('.welcome').count() === 0);
  await p.context().close();

  /* storage that throws */
  p = await newPage({onboarded: false});
  await p.addInitScript(() => { for (const k of ['getItem', 'setItem', 'removeItem', 'key']) Storage.prototype[k] = () => { throw new DOMException('denied', 'SecurityError'); }; });
  await p.goto(s.base + 'v2/#/explore'); await p.click('[data-start]');
  await go(p, '#/d/hail'); await p.waitForSelector('.lesson .vp-layer canvas');
  await p.click('[data-tab="quiz"]'); await p.click('[data-q="0"][data-ans="0"]'); await go(p, '#/progress');
  check('works when storage is blocked', /Opened 1 of 34|打开过 1/.test(await p.textContent('#main')) && !errs(p).length, errs(p).slice(0, 3).join(' | '));
  await p.context().close();

  /* reduced motion */
  p = await newPage({reducedMotion: 'reduce'});
  await p.goto(s.base + 'v2/#/d/earthquake'); await p.waitForSelector('.lesson .vp-layer canvas');
  check('system reduced-motion setting is followed', await p.evaluate(() => document.body.classList.contains('calm')));
  await p.context().close();

  /* shake and flashes */
  p = await newPage();
  await p.goto(s.base + 'v2/#/d/thunder'); await p.waitForSelector('.lesson .vp-layer canvas'); await settle(p);
  await p.click('[data-settings]');
  check('camera shake and flashes are off by default', !(await p.isChecked('[data-pref="effects"]')));
  await p.check('[data-pref="effects"]'); await p.click('[data-close]');
  check('they can be turned on', await p.evaluate(() => localStorage.getItem('d360v2:effects')) === 'true');
  await p.context().close();

  /* context loss, retry, and repeated scene changes */
  p = await newPage();
  await p.goto(s.base + 'v2/#/d/flood'); await p.waitForSelector('.lesson .vp-layer canvas'); await settle(p);
  await p.locator('.scrub').fill('10');
  await p.evaluate(() => document.querySelector('.vp-layer canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await p.waitForSelector('.diagram svg', {timeout: 30000});
  check('lost 3D context falls back to the diagram with a retry', await p.locator('.vp-status[role="alert"] button').count() === 1 && await p.locator('.vp-layer canvas').count() === 0);
  await shot(p, 'mobile-context-lost');
  await p.click('.vp-status button'); await p.waitForSelector('.lesson .vp-layer canvas', {timeout: 60000}); await settle(p);
  check('retry brings 3D back', await p.locator('.vp-status[role="alert"]').count() === 0);
  p.errors.length = 0;
  const ids = ['flood', 'hail', 'volcano', 'tsunami', 'haze'];
  const sample = async () => { for (const id of ids) { await go(p, '#/d/' + id); await p.waitForSelector('.lesson .vp-layer canvas'); await settle(p); } return p.evaluate(() => ({...window.__d360.info(), canvases: document.querySelectorAll('canvas.gl, .vp-layer canvas').length, heap: performance.memory?.usedJSHeapSize})); };
  const first = await sample(); for (let i = 0; i < 2; i++) await sample(); const last = await sample();
  check('20 scene changes keep one canvas', last.canvases === 1, last.canvases);
  check('20 scene changes do not leak GPU objects', last.geometries <= first.geometries * 1.1 + 5 && last.textures <= first.textures + 3, `geometries ${first.geometries}→${last.geometries}, textures ${first.textures}→${last.textures}`);
  check('no errors across scene changes', !errs(p).length, errs(p).slice(0, 3).join(' | '));
  writeFileSync(join(tmpdir(), 'd360-leak.json'), JSON.stringify({first, last}));
  console.log('memory', JSON.stringify({first, last}));
  await p.context().close();

  /* layouts */
  for (const [name, w, h] of [['phone360', 360, 800], ['phone390', 390, 844], ['tablet', 768, 1024], ['landscape', 844, 390], ['desktop', 1440, 900]]) {
    p = await newPage({viewport: {width: w, height: h}, hasTouch: w < 1000});
    await p.goto(s.base + 'v2/#/explore');
    const problems = [];
    for (const r of ['explore', 'd/volcano', 'atlas', 'mission', 'history', 'progress', 'worksheet/flood']) {
      await go(p, '#/' + r);
      if (/explore|d\/|atlas|mission/.test(r)) { await p.waitForSelector('.vp-layer canvas', {timeout: 90000}); await settle(p); await p.waitForTimeout(500); }
      if (await overflow(p) > 1) problems.push(`${r}: scrolls sideways by ${await overflow(p)}px`);
      if (['explore', 'd/volcano', 'atlas'].includes(r) && ['phone390', 'desktop', 'tablet', 'landscape'].includes(name)) await shot(p, `${name}-${r.replace('/', '-')}`);
      /* at the very bottom nothing may hide under the tab bar */
      const under = await p.evaluate(async () => {
        scrollTo(0, document.documentElement.scrollHeight); await new Promise(r => setTimeout(r, 120));
        const bar = document.querySelector('.tabbar').getBoundingClientRect();
        const controls = [...document.querySelectorAll('#main button, #main a, #main input, #main select')].filter(e => e.getClientRects().length);
        const last = controls[controls.length - 1]?.getBoundingClientRect();
        const side = bar.height > bar.width;
        const res = {bar: [Math.round(bar.top), Math.round(bar.bottom)], under: !side && last ? Math.round(last.bottom - bar.top) : 0, vis: bar.bottom <= innerHeight + 1 && bar.height > 0};
        scrollTo(0, 0); return res;
      });
      if (!under.vis) problems.push(`${r}: tab bar off screen ${under.bar}`);
      if (under.under > 1) problems.push(`${r}: last control hidden under the tab bar by ${under.under}px`);
    }
    await go(p, '#/d/volcano'); await p.waitForSelector('.lesson .vp-layer canvas'); await settle(p);
    const box = await p.locator('.lesson .vp-host').boundingBox();
    if (box.height < h * .3) problems.push(`scene only ${Math.round(box.height)}px tall`);
    const small = await p.evaluate(() => [...document.querySelectorAll('.tabbar a, .controls button, .tabs2 button')].filter(e => e.getClientRects().length).map(e => e.getBoundingClientRect()).filter(r => r.height < 43.5 || r.width < 43.5).length);
    if (small) problems.push(`${small} touch targets under 44px`);
    check(`layout ${name} ${w}×${h}`, !problems.length, problems.join(' | '));
    await p.context().close();
  }

  /* offline, with the backup copy of version 1 installed too (the upgrade from the old address is in upgrade.mjs) */
  p = await newPage();
  await p.goto(s.base + 'v1/index.html');
  const ready = () => p.evaluate(() => Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise(r => setTimeout(() => r(false), 45000))]));
  await p.evaluate(() => navigator.serviceWorker.register('sw.js'));
  check('version 1 worker installs for the test', await ready());
  await p.waitForTimeout(1500);
  const v1 = {title: await p.title(), caches: await p.evaluate(() => caches.keys())};
  p.errors.length = 0;
  await p.goto(s.base + 'v2/#/explore'); await p.waitForSelector('.home');
  check('first visit to V2 with V1 installed shows V2', /Disaster 360/.test(await p.title()) && await p.locator('.tabbar').count() === 1);
    await p.waitForFunction(() => navigator.serviceWorker.controller?.scriptURL.endsWith('/v2/sw.js'), null, {timeout: 60000}).catch(() => {});
  await p.reload(); await p.waitForSelector('.home');
  check('V2 gets its own service worker', await p.evaluate(() => navigator.serviceWorker.controller?.scriptURL.endsWith('/v2/sw.js')));
  const caches2 = await p.evaluate(() => caches.keys());
  await go(p, '#/d/hail'); await p.waitForTimeout(600);
  check('each lesson says whether it is ready offline', /ready offline/.test(await p.textContent('.offline-state')));
  check('V1 cache is left in place', v1.caches.every(c => caches2.includes(c)) && v1.caches.length > 0, `${v1.caches} → ${caches2}`);
  await go(p, '#/explore'); await p.waitForSelector('.home');
  await p.context().setOffline(true);
  await p.reload(); await p.waitForSelector('.home', {timeout: 30000});
  check('V2 reloads offline', await p.locator('.offline-note:visible').count() === 1);
  p.errors.length = 0;
  for (const id of ['tsunami', 'haze', 'rip', 'sinkhole']) { await go(p, '#/d/' + id); await p.waitForSelector('.lesson .vp-layer canvas', {timeout: 90000}).catch(() => {}); await settle(p); }
  check('lessons not opened before work offline', await p.locator('.lesson .vp-layer canvas').count() === 1 && !errs(p).length, errs(p).slice(0, 3).join(' | '));
  await go(p, '#/atlas'); await p.waitForSelector('.atlas .vp-layer canvas', {timeout: 90000}).catch(() => {});
  check('atlas works offline', await p.locator('.atlas .vp-layer canvas').count() === 1);
  p.errors.length = 0;
  await p.goto(s.base + 'v1/index.html');
  check('version 1 still opens offline', await p.title() === v1.title, await p.title());
  await p.context().setOffline(false);
  await p.context().close();
}
