/* Repeatable build: src/ -> index.html, assets/, sw.js, manifest.webmanifest, icons/ (all inside v2/). */
import * as esbuild from 'esbuild';
import {readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, copyFileSync, existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {dirname, join, basename} from 'node:path';

const V2 = join(dirname(fileURLToPath(import.meta.url)), '..');
const at = (...p) => join(V2, ...p);
const thumbs = at('assets', 'thumbs');
mkdirSync(at('assets'), {recursive: true});
/* only our own generated bundle files are replaced; thumbnails are kept */
for (const f of readdirSync(at('assets'))) if (/\.(js|css|map)$/.test(f)) rmSync(at('assets', f));

const res = await esbuild.build({
  entryPoints: [at('src/app/main.js'), at('src/app/styles.css')],
  outdir: at('assets'), bundle: true, format: 'esm', splitting: true, minify: true, target: ['es2020', 'safari14'],
  entryNames: '[name]-[hash]', chunkNames: 'c-[name]-[hash]', metafile: true, legalComments: 'eof', charset: 'utf8', logLevel: 'warning'
});
const outputs = Object.entries(res.metafile.outputs);
const js = basename(outputs.find(([, o]) => o.entryPoint?.endsWith('main.js'))[0]);
const css = basename(outputs.find(([, o]) => o.entryPoint?.endsWith('styles.css'))[0]);
copyFileSync(at('src/content/earth.jpg'), at('assets/earth.jpg'));
mkdirSync(at('icons'), {recursive: true});
for (const [from, to] of [['icon-192.png', 'icon-192.png'], ['icon-512.png', 'icon-512.png'], ['icon-mask-512.png', 'icon-mask-512.png'], ['apple-touch-icon.png', 'apple-touch-icon.png']]) copyFileSync(at('..', from), at('icons', to));
writeFileSync(at('index.html'), readFileSync(at('src/index.html'), 'utf8').replaceAll('{{js}}', js).replaceAll('{{css}}', css));
writeFileSync(at('manifest.webmanifest'), JSON.stringify({
  id: './?app=d360v2', name: '灾害360 V2 · Disaster 360 V2', short_name: '灾害360 V2', lang: 'zh-CN', start_url: './#/explore', scope: './', display: 'standalone',
  background_color: '#fbf7ee', theme_color: '#0f4c75',
  icons: [{src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png'}, {src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png'}, {src: 'icons/icon-mask-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable'}]
}, null, 2) + '\n');

const files = ['index.html', 'manifest.webmanifest', ...readdirSync(at('assets')).filter(f => f !== 'thumbs').map(f => 'assets/' + f),
  ...(existsSync(thumbs) ? readdirSync(thumbs).map(f => 'assets/thumbs/' + f) : []), ...readdirSync(at('icons')).map(f => 'icons/' + f)].sort();
const hash = createHash('sha256');
for (const f of files) hash.update(f).update(readFileSync(at(f)));
const version = 'd360v2:' + hash.digest('hex').slice(0, 12);
writeFileSync(at('sw.js'), readFileSync(at('src/sw.js'), 'utf8').replace('__VERSION__', version).replace('__FILES__', JSON.stringify(['./', ...files])));
const size = f => readFileSync(at(f)).length;
console.log(version, js, `${files.length} files`, `${(files.reduce((n, f) => n + size(f), 0) / 1048576).toFixed(2)} MB`);
writeFileSync(at('tests', 'build-meta.json'), JSON.stringify({version, entry: js, files: files.map(f => [f, size(f)])}, null, 1) + '\n');
