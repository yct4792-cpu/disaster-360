/* renders one still per simulation; used by tools/render.cjs */
import {Stage} from '../src/sim/stage.js';
import {SIMS} from '../src/sim/index.js';
import {D} from '../data/content.js';
let S;
function shot(id, {t, level, mode = 'real'}, w, h, type = 'image/jpeg', zoom = 1) {
  if (!S) S = new Stage({thumb: true});
  const host = document.getElementById('h');
  host.style.cssText = `position:relative;width:${w}px;height:${h}px`;
  S.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  S.attach(host); S.stop();
  S.load(SIMS[id], {level: level ?? SIMS[id].level.def, mode});
  S.seek(t);
  S.cam.dist *= zoom;
  S.render();
  return S.canvas.toDataURL(type, .8);
}
window.ids = D.map(d => d.id);
window.thumb = id => shot(id, D.find(d => d.id === id).thumb, 360, 270);
window.icon = () => shot('volcano', {t: 27, level: 2}, 512, 512, 'image/png', .78);
