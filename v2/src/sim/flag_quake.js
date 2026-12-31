/* Earthquake flagship: the same source felt at two sites. Magnitude belongs to the earthquake;
   intensity belongs to a place. Motion, buildings, traces and drawings all come from model/quake.js. */
import * as THREE from 'three';
import {V3, clamp, col, noise, facadeTex} from './core.js';
import {std, patchy, scatter, town, cars} from './scenery.js';
import {road} from './props.js';
import * as Q from '../model/quake.js';
import {S} from '../app/core.js';
import {lineChart} from '../app/chart.js';

const MAGS = [5, 6, 7, 8], DISTS = {near: 15, mid: 30, far: 60}, EXAG = 8;
const cache = new Map();
export function runFor(item) {
  const M = MAGS[item?.level ?? 2], dist = DISTS[item?.dist || 'mid'], key = M + '/' + dist;
  if (!cache.has(key)) cache.set(key, Q.simulate({M, dist}));
  return cache.get(key);
}
const at = (arr, t) => { const k = clamp(t / Q.DT, 0, arr.length - 1), i = Math.floor(k); return arr[i] + ((arr[Math.min(arr.length - 1, i + 1)]) - arr[i]) * (k - i); };
const peakTo = (arr, t) => { let m = 0; const n = Math.min(arr.length - 1, Math.round(t / Q.DT)); for (let i = 0; i <= n; i += 2) m = Math.max(m, Math.abs(arr[i])); return m; };
const SITES = [['rock', -46, ['硬岩场地', 'Firm rock']], ['soft', 46, ['软土场地', 'Soft soil']]];

function street(w, s) {
  const r = w.r;
  w.env({fog: .0011, cover: .4, shadow: 150, sunPos: [.5, .65, .55], top: '#4a86c6', horizon: '#d8e6f0'});
  const earth = patchy('#86915f', '#9a9a6a', '#a89b72', .03);
  w.terrain({size: 700, seg: 160, height: (x, z) => (noise(x * .02, z * .02) - .5) * 2 - 1.2 + (Math.abs(z) > 70 ? (Math.abs(z) - 70) * .08 : 0), color: earth, repeat: 60});
  const sites = SITES.map(([key, cx, name]) => {
    const g = new THREE.Group(); w.add(g);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(84, 3, 46), std({color: key === 'rock' ? '#8d8a86' : '#c3a874', roughness: 1}));
    pad.position.set(cx, -1.4, 0); pad.receiveShadow = true; g.add(pad);
    if (key === 'rock') { const rg = new THREE.DodecahedronGeometry(1.6); for (let i = 0; i < 26; i++) { const m = new THREE.Mesh(rg, std({color: '#75716c', roughness: 1})); const side = i % 2 ? 1 : -1; m.position.set(cx + r.range(-40, 40), .1, side * r.range(16, 22)); m.scale.setScalar(r.range(.5, 1.5)); m.castShadow = true; g.add(m); } }
    else { const p = new THREE.Mesh(new THREE.BoxGeometry(84.4, .5, 46.4), std({color: '#8b7650', roughness: .55})); p.position.set(cx, -2.6, 0); g.add(p); }
    const builds = Q.BUILDINGS.map((b, k) => {
      const bx = cx + [-27, -6, 22][k], width = [15, 14, 15][k], depth = 12, fh = 3.3;
      const wall = ['#e9dcc0', '#cfdbe4', '#e2d3cc'][k];
      const mat = std({map: facadeTex(wall, {cols: 5, rows: 1}), roughness: .7}), side = std({map: facadeTex(wall, {cols: 4, rows: 1}), roughness: .7}), top = std({color: '#8c8780'});
      const floors = Array.from({length: b.floors}, (_, i) => {
        const f = new THREE.Group();
        const box = new THREE.Mesh(new THREE.BoxGeometry(width, fh - .3, depth), [side, side, top, top, mat, mat]); box.castShadow = box.receiveShadow = true;
        const slab = new THREE.Mesh(new THREE.BoxGeometry(width + .7, .3, depth + .7), top); slab.position.y = (fh - .3) / 2 + .15; slab.castShadow = true;
        f.add(box, slab); f.position.set(bx, .1 + fh * i + (fh - .3) / 2, 0); g.add(f); return f;
      });
      const mats = [mat, side];
      w.label(V3(bx, b.floors * fh + 4, 0), [`${b.floors} 层`, `${b.floors} floors`], 'small');
      return {b, bx, floors, mats};
    });
    const label = w.label(V3(cx, -1, 26), name, 'street');
    const trees = w.forest(scatter(w.quality === 'low' ? 14 : 24, r, {x0: cx - 40, x1: cx + 40, z0: -44, z1: -26, gap: 5, s: [.7, 1.1]}), 'broad');
    return {key, cx, g, builds, label, trees};
  });
  /* a street in front and low houses around, so the two sites read as parts of a town */
  w.add(road(-220, 33, 220, 33, 9, () => .05));
  cars(w, [[-58, 31], [-12, 35, Math.PI], [30, 31], [70, 35, Math.PI]], () => .1);
  const homes = [];
  for (let x = -160; x <= 160; x += 19) { homes.push({x, z: 56 + r.range(-3, 3), ry: 0}); if (Math.abs(x) > 96) homes.push({x, z: 4 + r.range(-6, 6), ry: 0}); }
  town(w, homes, {height: () => 0, face: false});
  w.forest(scatter(w.quality === 'low' ? 180 : 320, r, {x0: -230, x1: 230, z0: -240, z1: -60, gap: 6}), 'pine');
  const dust = w.puffs(240);
  return {
    view: {yaw: .1, pitch: .24, dist: 166, target: [0, 13, 4], min: 60, max: 420},
    update(t, dt) {
      for (const site of sites) {
        const m = s[site.key], gx = at(m.disp, t) / 100 * EXAG, vel = Math.abs(at(m.vel, t));
        site.g.position.x = gx; site.g.position.y = gx * .12;
        site.builds.forEach((o, k) => {
          const mb = m.buildings[k], d = at(mb.disp, t) / 100 * EXAG, n = o.floors.length;
          o.floors.forEach((f, i) => { const h = (i + 1) / n; f.position.x = o.bx + d * Math.pow(h, 1.3); f.rotation.z = -d / (n * 3.3) * .9; });
          const drift = peakTo(mb.disp, t) / (n * 300);
          for (const mat of o.mats) mat.color.set(drift > .006 ? '#c98f7c' : drift > .0025 ? '#e6cfa6' : '#ffffff');
          if (dt && vel > 8 && drift > .0025 && w.r() < dt * vel * .12) dust.emit({x: o.bx + gx + w.r.range(-8, 8), y: w.r.range(1, n * 3.3), z: w.r.range(4, 9), vx: w.r.range(-2, 2), vy: w.r.range(-1, 1), g: 2, life: 2.2, s0: 2, s1: 7, a: .35, color: col('#b9ab94'), ground: .2});
        });
        site.trees.sway(t, clamp(vel / 60) * Math.abs(Math.sin(t * 9)), Math.PI / 2);
      }
      const v = Math.abs(at(s.soft.vel, t));
      w.shake = w.stage.calm ? 0 : clamp(v / 140) * .18;
      w.sound = {rumble: clamp(v / 30)};
    }
  };
}

/* underground: the two kinds of wave leaving the fault */
function under(w, s) {
  w.env({fog: .0002, shadow: 120, sunPos: [.3, .7, .7], hemi: 1.8});
  const km = 2.4, dist = s.opts.dist, depth = 10, off = Math.sqrt(Math.max(9, dist * dist - depth * depth)) * km, dp = depth * km;
  const W = 2 * off + 70;
  const slab = (x, y, bw, bh, color, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 2), new THREE.MeshBasicMaterial({color: col(color)})); m.position.set(x, y, z - 2); w.add(m); return m; };
  slab(0, -dp * .9, W, dp * 1.8, '#8a6d4d'); slab(0, -6, W, 12, '#a48660', .1); slab(off, -5, 44, 10, '#d8bd82', .2);
  slab(0, .8, W, 1.6, '#6c8b47', .3);
  const fault = slab(0, -dp, 30, 1.8, '#ff6a3d', 1.4); fault.rotation.z = .7;
  const houses = SITES.map(([key, cx, name]) => { const x = key === 'rock' ? -off : off; const g = new THREE.Group(); for (const [dx, h] of [[-6, 6], [3, 11]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(5, h, 5), std({color: '#e4dccb'})); b.position.set(dx, h / 2 + 1.6, 0); g.add(b); } g.position.x = x; w.add(g); w.label(V3(x, 20, 2), name, 'street'); return {key, g, x}; });
  const ring = color => { const pts = Array.from({length: 181}, (_, i) => V3(Math.cos(i / 180 * Math.PI) , Math.sin(i / 180 * Math.PI), 0)); const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({color, transparent: true})); l.position.set(0, -dp, 2); l.frustumCulled = false; w.add(l); return l; };
  const P = [0, 1, 2].map(() => ring('#ffffff')), Sw = [0, 1, 2].map(() => ring('#ffb000'));
  w.label(V3(0, -dp - 7, 2), ['震源（地下断层）', 'Focus (fault underground)']);
  w.label(V3(0, 30, 2), ['白：P 波（快） 黄：S 波（慢而强）', 'White: P waves (fast) · Amber: S waves (slower, stronger)'], 'small');
  return {
    view: {yaw: 0, pitch: .04, dist: Math.max(130, W * 1.05), target: [0, -dp * .5, 0], minPitch: 0, min: 80, max: 800},
    update(t) {
      const draw = (set, v) => set.forEach((l, i) => { const tt = t - i * .7, R = v * tt * km; l.visible = tt > 0 && R < W; l.scale.setScalar(Math.max(.01, R)); l.material.opacity = clamp(1 - R / W, .15, 1) * (1 - i * .25); });
      draw(P, Q.VP); draw(Sw, Q.VS);
      /* clip the arcs so they stay below ground */
      for (const l of [...P, ...Sw]) { const R = l.scale.x; if (R > dp) { const a = Math.asin(dp / R); const pos = l.geometry.attributes.position; for (let i = 0; i <= 180; i++) { let th = i / 180 * Math.PI; if (th > a && th < Math.PI - a) th = th < Math.PI / 2 ? a : Math.PI - a; pos.setXYZ(i, Math.cos(th), Math.sin(th), 0); } pos.needsUpdate = true; } }
      for (const h of houses) h.g.position.x = h.x + at(s[h.key].disp, t) / 100 * EXAG * 2;
    }
  };
}

function siteSVG(s, t) {
  const W = 360, H = 190;
  const draw = (key, x0, name) => {
    const m = s[key], gx = at(m.disp, t) / 100 * EXAG * 2;
    let out = `<rect x="${x0}" y="160" width="172" height="20" fill="${key === 'rock' ? '#8d8a86' : '#c3a874'}"/>`;
    m.buildings.forEach((b, k) => {
      const d = at(b.disp, t) / 100 * EXAG * 3, bx = x0 + 16 + k * 54, fh = Math.min(10, 120 / b.floors), drift = peakTo(b.disp, t) / (b.floors * 300);
      for (let i = 0; i < b.floors; i++) out += `<rect x="${(bx + gx + d * Math.pow((i + 1) / b.floors, 1.3)).toFixed(1)}" y="${(160 - fh * (i + 1)).toFixed(1)}" width="30" height="${(fh - 1.2).toFixed(1)}" fill="${drift > .006 ? '#c4664a' : drift > .0025 ? '#d9a54e' : '#4f7ba0'}"/>`;
      out += `<text x="${bx + 15}" y="${175}" text-anchor="middle" font-size="9" fill="#122d44">${b.floors}F</text>`;
    });
    return out + `<text x="${x0 + 86}" y="14" text-anchor="middle" font-size="12" font-weight="700" fill="#122d44">${S(name)}</text><text x="${x0 + 86}" y="28" text-anchor="middle" font-size="10" fill="#445">${S(['烈度', 'Intensity'])} ${Q.roman(m.mmi)}</text>`;
  };
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${S(['两个场地的房屋', 'Buildings at two sites'])}" data-diagram="quake-sites"><rect width="${W}" height="${H}" fill="#eef5fa"/>${draw('rock', 2, SITES[0][2])}${draw('soft', 186, SITES[1][2])}</svg>`;
}
function underSVG(s, t) {
  const W = 360, H = 190, km = Math.min(2.6, 160 / s.opts.dist), fx = 180, fy = 60 + 10 * km, off = Math.sqrt(Math.max(9, s.opts.dist ** 2 - 100)) * km;
  const ring = (v, color) => [0, .7].map(lag => { const R = v * Math.max(0, t - lag) * km; return R > 0 && R < 400 ? `<circle cx="${fx}" cy="${fy}" r="${R.toFixed(1)}" fill="none" stroke="${color}" stroke-width="2" opacity="${lag ? .5 : 1}"/>` : ''; }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${S(['地震波在地下传播', 'Waves travelling underground'])}" data-diagram="quake-under"><rect width="${W}" height="${H}" fill="#eef5fa"/><clipPath id="qg"><rect y="60" width="${W}" height="${H - 60}"/></clipPath><rect y="60" width="${W}" height="${H - 60}" fill="#8a6d4d"/><rect x="${fx + off - 26}" y="60" width="52" height="14" fill="#d8bd82"/><g clip-path="url(#qg)">${ring(Q.VP, '#fff')}${ring(Q.VS, '#ffb000')}</g><path d="M${fx - 12} ${fy + 8}l24 -16" stroke="#ff6a3d" stroke-width="4"/>${[[fx - off, SITES[0][2]], [fx + off, SITES[1][2]]].map(([x, n]) => `<rect x="${x - 6}" y="46" width="12" height="14" fill="#e4dccb" stroke="#555"/><text x="${clamp(x, 40, 320)}" y="36" text-anchor="middle" font-size="10" fill="#122d44">${S(n)}</text>`).join('')}<text x="8" y="14" font-size="10" fill="#122d44">${S(['白 P 波 · 黄 S 波', 'White P waves · amber S waves'])}</text></svg>`;
}
function chart(t, item) {
  const s = runFor(item), ymax = Math.max(s.soft.pgv, s.rock.pgv) * 1.1;
  const series = key => { const v = s[key].vel, out = []; for (let i = 0; i < v.length; i += 8) { let m = 0; for (let j = i; j < Math.min(v.length, i + 8); j++) if (Math.abs(v[j]) > Math.abs(m)) m = v[j]; out.push([i * Q.DT, m]); } return out; };
  return SITES.map(([key, , name], k) => lineChart({series: [{name, color: k ? '#d9551f' : '#1f6fb2', data: series(key)}], t, xmax: Q.DURATION, ymin: -ymax, ymax, unit: 'cm/s', xLabel: ['秒', 'seconds'], label: ['地面速度记录', 'Ground velocity record'], marks: [{x: s.p, name: ['P', 'P']}, {x: s.s, name: ['S', 'S']}]})).join('');
}
function readFor(item, t) {
  const s = runFor(item);
  return [['震级（地震本身）', 'Magnitude (the earthquake)', `M ${s.opts.M}`], ['距离', 'Distance', `${s.opts.dist} km`], ['硬岩烈度', 'Intensity on rock', t < s.p ? '—' : Q.roman(s.rock.mmi)], ['软土烈度', 'Intensity on soft soil', t < s.p ? '—' : Q.roman(s.soft.mmi)], ['软土地面速度', 'Soft vs rock speed', t < s.s ? '—' : `${(s.soft.pgv / s.rock.pgv).toFixed(1)}×`]];
}

export const earthquake = {
  id: 'earthquake', dur: Q.DURATION, view: {yaw: .1, pitch: .24, dist: 166, target: [0, 13, 4]},
  modes: [['real', '两个场地', 'Two sites'], ['cut', '地下传播', 'Underground']],
  level: {name: ['震级', 'Magnitude'], def: 2, list: MAGS.map(m => `M ${m}`)},
  options: [{key: 'dist', name: ['距离震源', 'Distance'], def: 'mid', list: [['near', '15 公里', '15 km'], ['mid', '30 公里', '30 km'], ['far', '60 公里', '60 km']]}],
  stages: [[0, '同一个地震，两个场地。右边的房子建在软土上。', 'One earthquake, two sites. The buildings on the right stand on soft soil.'],
    [2, 'P 波先到：一下轻轻的推拉。这时就要趴下、掩护、抓稳。', 'P waves arrive first: a gentle push and pull. Drop, cover and hold on now.'],
    [9, 'S 波到达，摇晃变强。软土把摇晃放大、放慢。', 'S waves arrive and the shaking grows. Soft soil makes it stronger and slower.'],
    [18, '不同高度的楼反应不同。画面里的摆动放大了 8 倍。', 'Buildings of different heights respond differently. The sway here is drawn 8 times larger.'],
    [30, '震级只有一个；烈度每个地方都不同。之后可能有余震。', 'One magnitude; a different intensity in each place. Aftershocks may follow.']],
  build(w, L, o) { const s = runFor({level: L, dist: o.dist}); return {...(o.mode === 'cut' ? under(w, s) : street(w, s)), read: t => readFor({level: L, dist: o.dist}, t)}; },
  read2d: (t, item) => readFor(item, t),
  linked: (t, item) => item.mode === 'cut' ? siteSVG(runFor(item), t) : underSVG(runFor(item), t),
  views2d: [['两个场地', 'Two sites'], ['地下传播', 'Underground']],
  draw2d: (v, t, items) => v === 1 ? underSVG(runFor(items[0]), t) : siteSVG(runFor(items[0]), t),
  chart
};
