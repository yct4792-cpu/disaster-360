/* Shared test helpers: a static server that serves the repo as GitHub Pages would (/disaster-360/...), and Chromium. */
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join, extname, normalize, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';

export const V2 = join(dirname(fileURLToPath(import.meta.url)), '../..');
export const REPO = join(V2, '..');
const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml'};

export function serve(port = 0, root = () => REPO) {
  const server = createServer(async (req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (!p.startsWith('/disaster-360/')) { res.writeHead(404); return res.end(); }
    p = normalize(p.slice('/disaster-360/'.length) || 'index.html');
    if (p.startsWith('..')) { res.writeHead(403); return res.end(); }
    if (p === '.' || p.endsWith('/')) p = join(p, 'index.html');
    try { const body = await readFile(join(root(), p)); res.writeHead(200, {'content-type': TYPES[extname(p)] || 'application/octet-stream', 'cache-control': 'no-cache'}); res.end(body); }
    catch (e) { res.writeHead(404); res.end('not found'); }
  });
  return new Promise(r => server.listen(port, '127.0.0.1', () => r({server, base: `http://127.0.0.1:${server.address().port}/disaster-360/`, close: () => new Promise(c => { server.closeAllConnections(); server.close(c); })})));
}

const require = createRequire(import.meta.url);
export async function browser({webgl = true} = {}) {
  const {chromium} = require('playwright-core');
  const C = (await import(require.resolve('@sparticuz/chromium'))).default;
  const args = webgl ? [...C.args.filter(a => !a.startsWith('--use-gl') && !a.startsWith('--use-angle')), '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
    : [...C.args.filter(a => !/gl|angle|gpu|webgl/i.test(a)), '--disable-gpu', '--disable-webgl', '--disable-webgl2', '--disable-3d-apis'];
  return chromium.launch({executablePath: await C.executablePath(), args, headless: true});
}
export async function page(b, opts = {}) {
  const ctx = await b.newContext({viewport: {width: 390, height: 844}, deviceScaleFactor: 1, hasTouch: true, ...opts});
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', e => p.errors.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') p.errors.push(m.type() + ': ' + m.text()); });
  p.on('requestfailed', r => p.errors.push('requestfailed: ' + r.url()));
  p.on('response', r => { if (r.status() >= 400) p.errors.push('http ' + r.status() + ' ' + r.url()); });
  return p;
}
