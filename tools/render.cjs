/* Renders thumbnails and the icon with a headless Chromium.
   Needs playwright (or playwright-core) and a Chromium: CHROMIUM=/path/to/chromium CHROMIUM_ARGS='[...]' node tools/render.cjs <bundle.js> */
let pw; try { pw = require('playwright'); } catch (e) { pw = require('playwright-core'); }
const fs = require('fs'); const path = require('path');
const root = path.dirname(__dirname);
(async () => {
  const extra = process.env.CHROMIUM_ARGS ? JSON.parse(process.env.CHROMIUM_ARGS) : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const b = await pw.chromium.launch({executablePath: process.env.CHROMIUM || undefined, args: extra});
  const p = await b.newPage();
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.setContent('<body style="margin:0"><div id="h"></div></body>');
  await p.addScriptTag({content: fs.readFileSync(process.argv[2], 'utf8')});
  const thumbs = {};
  for (const id of await p.evaluate(() => window.ids)) thumbs[id] = await p.evaluate(i => window.thumb(i), id);
  const icon = await p.evaluate(() => window.icon());
  fs.writeFileSync(path.join(root, 'data/thumbs.json'), JSON.stringify(thumbs));
  fs.writeFileSync(path.join(root, 'data/icon-raw.png'), Buffer.from(icon.split(',')[1], 'base64'));
  console.log('thumbs', Object.keys(thumbs).length, 'KB', Math.round(JSON.stringify(thumbs).length / 1024));
  await b.close();
})();
