/* node tests/e2e/run.mjs [suite ...]   — builds are served from the repo like GitHub Pages does. */
import {mkdirSync, writeFileSync, readdirSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {serve, browser, page, V2} from './lib.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const want = process.argv.slice(2);
const suites = readdirSync(here).filter(f => f.endsWith('.mjs') && !['run.mjs', 'lib.mjs'].includes(f)).map(f => f.slice(0, -4)).filter(n => !want.length || want.includes(n)).sort();
const shots = join(V2, 'screenshots');
mkdirSync(shots, {recursive: true});
const s = await serve();
const results = [];
for (const name of suites) {
  const browsers = {};
  const newPage = async ({webgl = true, onboarded = true, ...opts} = {}) => {
    browsers[webgl] ||= await browser({webgl});
    const p = await page(browsers[webgl], opts);
    if (onboarded) await p.addInitScript(() => localStorage.setItem('d360v2:onboarded', 'true'));
    p.setDefaultTimeout(60000);
    return p;
  };
  const check = (label, ok, detail = '') => { results.push({suite: name, label, ok: !!ok, detail: ok ? '' : String(detail)}); console.log(`${ok ? 'PASS' : 'FAIL'} [${name}] ${label}${ok || !detail ? '' : ' — ' + detail}`); };
  const shot = (p, file, opts) => p.screenshot({path: join(shots, file + '.jpg'), type: 'jpeg', quality: 78, ...opts});
  const t0 = Date.now();
  try { await (await import(`./${name}.mjs`)).default({s, newPage, check, shot}); }
  catch (e) { check('suite completed', false, e.message.split('\n').slice(0, 3).join(' ')); }
  for (const b of Object.values(browsers)) await b.close();
  console.log(`-- ${name} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
await s.close();
const fail = results.filter(r => !r.ok).length;
writeFileSync(join(V2, 'tests', `results-${suites.join('_') || 'none'}.json`), JSON.stringify({date: new Date().toISOString(), pass: results.length - fail, fail, results}, null, 1) + '\n');
console.log(`${results.length - fail} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
