/* Someone who installed version 1 at the old address gets the new app, keeps their link, and can still open the old one. */
import {execFileSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, dirname} from 'node:path';
import {serve, REPO} from './lib.mjs';

const BEFORE = '2af8911bcd2990986a24f789505652a00727b029';   // main as it was, also kept as branch v1-backup

export default async function ({newPage, check, shot}) {
  const old = mkdtempSync(join(tmpdir(), 'd360-old-'));
  for (const f of ['index.html', 'sw.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-mask-512.png', 'apple-touch-icon.png']) {
    mkdirSync(dirname(join(old, f)), {recursive: true});
    writeFileSync(join(old, f), execFileSync('git', ['show', `${BEFORE}:${f}`], {cwd: REPO, maxBuffer: 1 << 26}));
  }
  let root = old;
  const s = await serve(0, () => root);
  const p = await newPage();
  const ready = () => p.evaluate(() => Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise(r => setTimeout(() => r(false), 45000))]));
  const keys = () => p.evaluate(() => caches.keys());

  await p.goto(s.base);
  await p.evaluate(() => navigator.serviceWorker.register('sw.js'));
  check('old version 1 and its worker are installed', await ready() && (await keys()).includes('disaster-360-89e70567'), await keys());
  await p.reload();

  root = REPO;   // the site is updated
  await p.goto(s.base);
  await p.waitForURL(/\/disaster-360\/v2\//, {timeout: 30000}).catch(() => {});
  if (!/\/v2\//.test(p.url())) { await p.waitForTimeout(3000); await p.reload(); await p.waitForURL(/\/v2\//, {timeout: 30000}).catch(() => {}); }
  check('the old address now opens the new app', /\/disaster-360\/v2\//.test(p.url()), p.url());
  await p.waitForSelector('.home');
  await p.waitForFunction(() => navigator.serviceWorker.controller?.scriptURL.endsWith('/v2/sw.js'), null, {timeout: 60000}).catch(() => {});
  await p.waitForTimeout(1500);
  check('the old cache is gone and the new one is there', !(await keys()).includes('disaster-360-89e70567') && (await keys()).some(k => k.startsWith('d360v2:')), await keys());
  await p.goto(s.base + '#/d/tsunami'); await p.waitForURL(/\/v2\/#\/d\/tsunami/, {timeout: 30000}).catch(() => {});
  await p.waitForSelector('.lesson', {timeout: 60000}).catch(() => {});
  check('an old link to a lesson opens the same lesson', /\/v2\/#\/d\/tsunami/.test(p.url()) && await p.locator('.lesson').count() === 1, p.url());

  await p.context().setOffline(true);
  await p.goto(s.base).catch(() => {});
  await p.waitForSelector('.home', {timeout: 30000}).catch(() => {});
  check('the old home-screen icon still opens the app offline', /\/v2\//.test(p.url()) && await p.locator('.home').count() === 1, p.url());
  await p.context().setOffline(false);

  await p.goto(s.base + 'v1/#/home'); await p.waitForTimeout(2500);
  check('the backup of version 1 opens', /\/disaster-360\/v1\//.test(p.url()) && /360/.test(await p.title()) && (await p.locator('a[href="#/map"]').count()) > 0, p.url() + ' ' + await p.title());
  await shot(p, 'mobile-v1-backup');
  await p.goto(s.base + 'v2/#/explore'); await p.waitForSelector('.home');
  await p.click('[data-settings]'); await p.click('.modal a[href="../v1/"]'); await p.waitForTimeout(1500);
  check('the new app links to the old version', /\/disaster-360\/v1\//.test(p.url()), p.url());
  await p.context().close();

  /* a first-time visitor */
  const q = await newPage();
  await q.goto(s.base); await q.waitForSelector('.home', {timeout: 60000}).catch(() => {});
  check('a first visit to the main address lands in the new app', /\/disaster-360\/v2\//.test(q.url()) && await q.locator('.home').count() === 1 && !q.errors.length, q.url() + ' ' + q.errors.slice(0, 3).join(' | '));
  await q.context().close();
  await s.close();
}
