/* A 15-second portrait replay recorded from the running app, frame by frame, with captions burned in.
   node tools/replay.mjs   → media/replay-15s.mp4 (needs ffmpeg). Nothing is uploaded or posted. */
import {mkdirSync, rmSync, writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {serve, browser, page, V2} from '../tests/e2e/lib.mjs';

const FPS = 12, W = 450, H = 800, SCALE = 1.6;   // 720 × 1280
/* [lesson, from, to, seconds, 中文, English] — from/to are fractions of the lesson's own timeline */
const CUTS = [
  ['flood', .25, .9, 5, '河水漫过堤岸时，会发生什么？', 'What happens when a river tops its banks?'],
  ['tsunami', .36, .72, 5, '海啸是一整层海水在移动', 'A tsunami moves the whole depth of the sea'],
  ['volcano', .04, .6, 5, '火山喷发后，火山灰飘去哪里？', 'Where does the ash go after an eruption?']
];
const frames = join(tmpdir(), 'd360-replay'); rmSync(frames, {recursive: true, force: true}); mkdirSync(frames, {recursive: true});
const s = await serve(), b = await browser();
const p = await page(b, {viewport: {width: W, height: H}, deviceScaleFactor: SCALE});
await p.addInitScript(() => { localStorage.setItem('d360v2:onboarded', 'true'); localStorage.setItem('d360v2:lang', '"bi"'); });
await p.goto(s.base + 'v2/#/explore');
let n = 0;
for (const [id, from, to, sec, zh, en] of CUTS) {
  await p.evaluate(h => { location.hash = h; }, '#/d/' + id);
  await p.waitForSelector('.lesson .vp-layer canvas', {timeout: 90000});
  await p.waitForTimeout(600);
  await p.evaluate(({zh, en}) => {
    document.getElementById('replay-css')?.remove(); document.getElementById('replay-cap')?.remove();
    const css = document.createElement('style'); css.id = 'replay-css';
    css.textContent = `.lesson .vp-host{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;max-height:none!important;z-index:999!important;border-radius:0!important}
      .vp-labels,.vp-status,.tabbar,.toast{display:none!important}
      #replay-cap{position:fixed;left:14px;right:14px;bottom:118px;z-index:1000;background:rgba(255,255,255,.93);color:#12324a;border-radius:16px;padding:12px 14px;text-align:center;font:700 23px/1.35 system-ui,"WenQuanYi Zen Hei",sans-serif}
      #replay-cap small{display:block;font:600 17px/1.35 system-ui,sans-serif;margin-top:4px}
      #replay-cap em{display:block;font:600 12px system-ui,sans-serif;font-style:normal;color:#56707f;margin-top:6px}`;
    document.head.appendChild(css);
    const cap = document.createElement('div'); cap.id = 'replay-cap';
    cap.innerHTML = `${zh}<small>${en}</small><em>灾害 360 · 示意模拟 Illustrative simulation</em>`;
    document.body.appendChild(cap);
    window.dispatchEvent(new Event('resize'));
  }, {zh, en});
  await p.waitForTimeout(900);
  const max = +(await p.locator('.lesson .scrub').getAttribute('max'));
  for (let i = 0; i < sec * FPS; i++) {
    const t = max * (from + (to - from) * i / (sec * FPS - 1));
    await p.evaluate(v => { const el = document.querySelector('.lesson .scrub'); el.value = v; el.dispatchEvent(new Event('input', {bubbles: true})); return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }, t.toFixed(2));
    await p.screenshot({path: join(frames, `f${String(n++).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 90, timeout: 120000});
  }
  console.log('recorded', id, n);
}
console.log('page errors:', p.errors.slice(0, 5));
await b.close(); await s.close();
mkdirSync(join(V2, 'media'), {recursive: true});
const out = join(V2, 'media', 'replay-15s.mp4');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(frames, 'f%04d.jpg'), '-vf', 'scale=720:1280,format=yuv420p', '-c:v', 'libx264', '-crf', '24', '-r', '24', '-movflags', '+faststart', out]);
writeFileSync(join(V2, 'media', 'README.txt'), 'replay-15s.mp4: 15 s portrait replay recorded from the app (silent, captions in Chinese and English). Posting it anywhere is your choice; nothing is uploaded automatically.\n');
console.log('wrote', out);
