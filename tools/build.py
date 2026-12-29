#!/usr/bin/env python3
"""Build Disaster 360: one downloadable HTML file (dist/) and an installable phone app (app/).
  npm i three@0.169.0 esbuild@0.24.0      (once, anywhere; point NODE_MODULES at that node_modules)
  python3 -I tools/build.py               (uses data/thumbs.json)
  python3 -I tools/build.py --thumbs      (re-render pictures and icon first; see tools/render.cjs)"""
import base64, io, json, os, shutil, subprocess, sys, tempfile, time
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
NM = os.environ.get('NODE_MODULES', os.path.join(ROOT, 'node_modules'))
ESB = os.path.join(NM, '.bin', 'esbuild')
rd = lambda p: open(p, encoding='utf-8').read()

def bundle(entry):
    out = os.path.join(tempfile.mkdtemp(), 'b.js')
    subprocess.run([ESB, './' + entry, '--bundle', '--format=iife', '--minify', '--charset=utf8', f'--outfile={out}', '--log-level=warning'],
                   check=True, env={**os.environ, 'NODE_PATH': NM})
    return out

if '--thumbs' in sys.argv or not os.path.exists('data/thumbs.json'):
    subprocess.run(['node', 'tools/render.cjs', bundle('tools/thumbs-entry.js')], check=True, env={**os.environ, 'NODE_PATH': NM})
    time.sleep(8); os.chdir('/'); os.chdir(ROOT)   # some shared folders need a moment to show new files

raw = Image.open('data/icon-raw.png').convert('RGB')
def icon(size, scale):
    bg = raw.resize((512, 512), Image.LANCZOS)
    if scale < 1:
        base = raw.resize((512, 512), Image.LANCZOS).resize((8, 8)).resize((512, 512), Image.BICUBIC)
        s = int(512 * scale); base.paste(bg.resize((s, s), Image.LANCZOS), ((512 - s) // 2, (512 - s) // 2)); bg = base
    return bg.resize((size, size), Image.LANCZOS)

os.makedirs('app', exist_ok=True); os.makedirs('dist', exist_ok=True)
icon(192, 1).save('app/icon-192.png'); icon(512, 1).save('app/icon-512.png')
icon(512, .9).save('app/icon-mask-512.png'); icon(180, 1).save('app/apple-touch-icon.png')

thumbs = json.loads(rd('data/thumbs.json'))
buf = io.BytesIO(); icon(96, 1).save(buf, 'PNG')
thumbs['logo'] = 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode()
earth = Image.open('data/earth.jpg').resize((2048, 1024), Image.LANCZOS)
buf = io.BytesIO(); earth.save(buf, 'JPEG', quality=82)
data = 'window.THUMBS=%s;window.EARTH="data:image/jpeg;base64,%s";' % (json.dumps(thumbs), base64.b64encode(buf.getvalue()).decode())
app = rd(bundle('src/app.js')).replace('</script', '<\\/script')

html = rd('src/index.html')
for key, val in {'/*CSS*/': rd('src/style.css'), '/*DATA*/': data.replace('</', '<\\/'), '/*APP*/': app}.items():
    assert html.count(key) == 1, key
    html = html.replace(key, val)
open('dist/disaster-360.html', 'w', encoding='utf-8').write(html)
shutil.copy('dist/disaster-360.html', 'app/index.html')
subprocess.run([sys.executable, '-I', 'tools/add_pwa.py', 'app', '天灾360 · Disaster 360', '天灾360', '#1b6fb0', 'disaster', '#1b6fb0'], check=True)
print('html MB', round(os.path.getsize('dist/disaster-360.html') / 1e6, 2))
