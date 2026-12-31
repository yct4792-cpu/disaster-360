/* Volcano flagship: ash, lava and pyroclastic density current as three different things,
   each with its own shape and its own clock, on one landscape from model/volcano.js. */
import * as THREE from 'three';
import {V3, clamp, lerp, smooth, noise, col} from './core.js';
import {std, patchy, scatter, town} from './scenery.js';
import {road} from './props.js';
import {volcano as v1} from './geo.js';
import * as V from '../model/volcano.js';
import {S} from '../app/core.js';
import {lineChart} from '../app/chart.js';

const DUR = 40, LEVELS = ['VEI 1', 'VEI 3', 'VEI 5', 'VEI 7'];
const cache = {};
const lavaRun = L => cache['l' + L] || (cache['l' + L] = V.lava({size: L}));
const pdcRun = L => cache['p' + L] || (cache['p' + L] = V.pdc({size: L}));
const modeOf = item => item?.mode && item.mode !== 'real' ? item.mode : 'ash';
const size = item => item?.level ?? 2;
const windOf = item => item?.wind || 'village';

function pdcAt(run, t) {
  const sec = t / DUR * V.PDC_MINUTES * 60, k = clamp(sec, 0, run.track.length - 1), i = Math.floor(k), a = run.track[i], b = run.track[Math.min(run.track.length - 1, i + 1)];
  return {sec, s: lerp(a.s, b.s, k - i), v: a.v};
}
function pathPoint(run, metres) {
  const k = clamp(metres / V.UNIT_M / 3, 0, run.path.length - 1.001), i = Math.floor(k), u = k - i, a = run.path[i], b = run.path[i + 1];
  return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
}

function landscape(w, {mode, L}) {
  const r = w.r, H = V.ground;
  const green = patchy('#3f5e2e', '#55702f', '#6c6a3d', .03), rock = patchy('#544a42', '#6a5d54', '#3d3532', .05);
  w.env({fog: .00075, shadow: 260, sunPos: [-.55, .55, .5], top: '#4d83bd', horizon: '#d3e0ea', cover: mode === 'ash' ? .45 : .3});
  const terrain = w.terrain({size: 1200, seg: w.quality === 'low' ? 200 : 260, height: H, color: (x, z, h) => green(x, z).clone().lerp(rock(x, z), smooth(34, 62, h + noise(x * .05, z * .05) * 24 - 12)), repeat: 90, normal: 1.1});
  const [vx, vz] = V.VILLAGE;
  const spots = scatter(30, r, {x0: vx - 45, x1: vx + 45, z0: vz - 30, z1: vz + 34, gap: 13, height: H, ok: (x, z) => Math.abs(x - V.gullyX(z)) > 16});
  town(w, spots.map(p => ({x: p.x, z: p.z})), {height: H});
  w.add(road(vx - 90, vz + 8, vx + 90, vz + 8, 6, H));
  w.forest(scatter(w.quality === 'low' ? 420 : 760, r, {x0: -310, x1: 310, z0: -300, z1: 330, ok: (x, z) => { const d = Math.hypot(x, z); return d > 115 && d < 330 && Math.hypot(x - vx, z - vz) > 58 && !(z > 0 && Math.abs(x - V.gullyX(z)) < 20); }, gap: 4.5, height: H, s: [1, 1.5]}), 'broad');
  w.label(V3(vx + 10, H(vx, vz) + 17, vz), ['村庄（约 6.5 公里）', 'Village (about 6.5 km)']);
  const vent = V3(V.VENT[0], H(V.VENT[0], V.VENT[1]) + 2, V.VENT[1]);
  const crater = new THREE.Mesh(new THREE.CircleGeometry(9, 32), new THREE.MeshBasicMaterial({color: col('#ff6a10').multiplyScalar(2.2)}));
  crater.rotation.x = -Math.PI / 2; crater.position.set(0, H(0, 0) + 3.5, 0); w.add(crater);
  return {H, terrain, vent};
}

function ash(w, L, o) {
  const {H, terrain} = landscape(w, {mode: 'ash', L});
  const wind = windOf(o), [wx, wz] = V.windVec(wind), r = w.r;
  const top = H(0, 0) + [30, 90, 190, 240][L];
  const col1 = w.puffs(700), umbrella = w.puffs(500), fall = w.fall(1800, {color: '#8b857e', opacity: .6, box: 130, high: 90, streak: .5});
  w.label(V3(wx * 40 + 12, top, wz * 40), [`喷发柱约 ${V.PLUME_KM[L]} 公里高`, `Plume about ${V.PLUME_KM[L]} km high`]);
  /* deposit: grey the ground where the model says ash has settled */
  const geo = terrain.geometry, pos = geo.attributes.position, c = geo.attributes.color, base = c ? Float32Array.from(c.array) : null;
  const grey = col('#9a958d');
  let shown = -1, acc = 0;
  const paint = hours => {
    if (!base) return;
    for (let i = 0; i < pos.count; i++) {
      const mm = V.ashThickness(pos.getX(i), pos.getZ(i), hours, {size: L, wind}), k = smooth(0, 1, Math.log10(1 + mm) / 1.6);
      c.setXYZ(i, lerp(base[i * 3], grey.r, k), lerp(base[i * 3 + 1], grey.g, k), lerp(base[i * 3 + 2], grey.b, k));
    }
    c.needsUpdate = true;
  };
  const emit = () => {
    const k = [.45, .75, 1, 1.2][L];
    col1.emit({x: r.range(-6, 6) * k, y: H(0, 0) + 5, z: r.range(-6, 6) * k, vx: r.range(-3, 3) * k + wx * 3, vy: r.range(24, 34) * k, vz: r.range(-3, 3) * k + wz * 3, drag: .25, life: (top - H(0, 0)) / (19 * k), s0: 9 * k, s1: 34 * k, a: .9, color: col('#8d857d').multiplyScalar(r.range(.65, 1.05)), spin: .2});
    if (r() < .7) umbrella.emit({x: wx * r.range(0, 20) + r.range(-14, 14), y: top - r.range(0, 18), z: wz * r.range(0, 20) + r.range(-14, 14), vx: wx * r.range(12, 26) + r.range(-6, 6), vy: r.range(-1.5, 1), vz: wz * r.range(12, 26) + r.range(-6, 6), drag: .03, life: 16, s0: 22 * k, s1: 70 * k, a: .5, color: col('#8a847e').multiplyScalar(r.range(.8, 1.15)), spin: .05});
  };
  const floorMarks = {ground: H(0, 0)};
  return {
    view: {yaw: 1.05, pitch: .2, dist: 540, target: [0, 80, 40], min: 120, max: 900},
    floor: H,
    update(t, dt) {
      const hours = t / DUR * V.ASH_HOURS;
      if (dt) { acc += dt; while (acc > .045) { acc -= .045; if (t > .3 && t < DUR - .5) emit(); } }
      if (Math.abs(hours - shown) > .15 || hours < shown) { shown = hours; paint(hours); }
      const [vx, vz] = V.VILLAGE, mm = V.ashThickness(vx, vz, hours, {size: L, wind});
      fall.mesh.visible = mm > .05; fall.mesh.position.set(vx, floorMarks.ground * 0, vz);
      fall.mesh.material.opacity = clamp(mm / 30, .08, .7);
      w.sound = {rumble: t > .3 ? .5 + L * .12 : 0, wind: .2};
    }
  };
}

function lava(w, L) {
  const {H} = landscape(w, {mode: 'lava', L});
  const run = lavaRun(L), N = V.LN;
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(N * N * 3), cols = new Float32Array(N * N * 4), idx = [];
  const heat = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, x = -V.LSIZE / 2 + (i + .5) * V.LCELL, z = -V.LSIZE / 2 + (j + .5) * V.LCELL;
    pos.set([x, H(x, z) - 3, z], k * 3);
    if (i < N - 1 && j < N - 1) idx.push(k, k + N, k + 1, k + 1, k + N, k + N + 1);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(cols, 4)); geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, depthWrite: false}));
  mesh.frustumCulled = false; mesh.renderOrder = 2; w.add(mesh);
  const smoke = w.puffs(260), r = w.r;
  const hot = col('#ffb12a').multiplyScalar(2.2), mid = col('#e2430f').multiplyScalar(1.4), crust = col('#24191a'), tmp = new THREE.Color();
  let acc = 0;
  const frontLabel = w.label(V3(0, 0, 0), ['熔岩前缘', 'Lava front'], 'small');
  return {
    view: {yaw: .45, pitch: .46, dist: 340, target: [0, 26, 112], min: 90, max: 800},
    floor: H,
    update(t, dt) {
      const k = clamp(t / DUR, 0, 1) * (run.frames.length - 1), i0 = Math.floor(k), a = run.frames[i0], b = run.frames[Math.min(run.frames.length - 1, i0 + 1)], u = k - i0;
      let fz = V.VENT[1], fx = 0;
      for (let q = 0; q < N * N; q++) {
        const d = lerp(a[q], b[q], u);
        const fresh = d > .15 ? clamp(Math.abs(b[q] - a[q]) * 1.4 + (a[q] < .15 ? 1 : 0)) : 0;
        heat[q] = Math.max(d > .15 ? fresh : 0, heat[q] - (dt || 0) * .16);
        const x = pos[q * 3], z = pos[q * 3 + 2];
        pos[q * 3 + 1] = d > .15 ? H(x, z) + Math.min(d, 6) + .5 : H(x, z) - 3;
        const nearVent = smooth(70, 15, Math.hypot(x - V.VENT[0], z - V.VENT[1])) * smooth(DUR * .75, DUR * .6, t);
        const glow = clamp(Math.max(heat[q], nearVent) + (noise(x * .35 - t * .5, z * .35) - .62) * .9);
        tmp.copy(crust).lerp(mid, smooth(.15, .6, glow)).lerp(hot, smooth(.6, 1, glow));
        cols[q * 4] = tmp.r; cols[q * 4 + 1] = tmp.g; cols[q * 4 + 2] = tmp.b; cols[q * 4 + 3] = d > .15 ? clamp(d * 1.6, 0, .97) : 0;
        if (d > .3 && z > fz) { fz = z; fx = x; }
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
      frontLabel.pos.set(fx, H(fx, fz) + 12, fz);
      if (dt) { acc += dt; while (acc > .12) { acc -= .12; const x = fx + r.range(-7, 7), z = fz - r.range(0, 30); smoke.emit({x, y: H(x, z) + 3, z, vx: r.range(-1, 2), vy: r.range(4, 9), vz: r.range(-1, 1), life: 4, s0: 3, s1: 14, a: .28, color: col('#b9b2aa')}); } }
      w.sound = {fire: .5, rumble: .25};
    }
  };
}

function current(w, L) {
  const {H} = landscape(w, {mode: 'pdc', L});
  const run = pdcRun(L), r = w.r;
  const head = w.puffs(520), wake = w.puffs(900);
  const label = w.label(V3(0, 0, 0), ['火山碎屑流前锋', 'Front of the current'], 'small');
  /* scorched ground left along the valley */
  const n = run.path.length, sp = new Float32Array(n * 6), idx = [];
  run.path.forEach(([x, z], i) => { const half = 7 + Math.min(16, i * .25) * [.5, .75, 1, 1.25][L]; sp.set([x - half, H(x - half, z) + .5, z, x + half, H(x + half, z) + .5, z], i * 6); if (i < n - 1) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); });
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setIndex(idx);
  const scorch = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({color: col('#6b625b'), transparent: true, opacity: .8, depthWrite: false})); scorch.renderOrder = 1; w.add(scorch);
  let acc = 0;
  return {
    view: {yaw: .62, pitch: .3, dist: 390, target: [0, 36, 118], min: 90, max: 800},
    floor: H,
    update(t, dt) {
      const at = pdcAt(run, t), [fx, fz, fy] = pathPoint(run, at.s);
      sg.setDrawRange(0, Math.max(0, Math.floor(at.s / V.UNIT_M / 3)) * 6);
      label.pos.set(fx, fy + 30, fz);
      const k = [.55, .75, 1, 1.25][L];
      if (dt && t > .2) {
        acc += dt;
        while (acc > .025) {
          acc -= .025;
          const moving = at.v > 1;
          if (moving) head.emit({x: fx + r.range(-9, 9) * k, y: fy + r.range(1, 12) * k, z: fz + r.range(-7, 3), vx: r.range(-5, 5), vy: r.range(2, 9), vz: r.range(2, 9), drag: .6, life: 2.2, s0: 9 * k, s1: 26 * k, a: .93, color: col('#968d85').multiplyScalar(r.range(.6, 1.05)), spin: .6});
          const m = r() * at.s, [x, z, y] = pathPoint(run, m);
          wake.emit({x: x + r.range(-10, 10) * k, y: y + r.range(2, 8), z: z + r.range(-6, 6), vx: r.range(-2, 2), vy: r.range(2, 7), vz: r.range(-1, 3), drag: .25, life: 6, s0: 10 * k, s1: 34 * k, a: .55, color: col('#8c857f').multiplyScalar(r.range(.75, 1.15)), spin: .25});
        }
      }
      w.sound = {rumble: at.v > 1 ? .9 : .2, wind: .3};
    }
  };
}

/* ---------- drawings and readouts ---------- */
function mapSVG(item, t) {
  const mode = modeOf(item), L = size(item), W = 360, H = 220, X = x => 180 + x * .62, Y = z => 38 + z * .66;
  let over = '', clock = '';
  if (mode === 'lava') {
    const run = lavaRun(L), a = run.frames[Math.round(t / DUR * (run.frames.length - 1))];
    for (let q = 0; q < a.length; q++) if (a[q] > .25) over += `<rect x="${X(-V.LSIZE / 2 + (q % V.LN) * V.LCELL).toFixed(1)}" y="${Y(-V.LSIZE / 2 + Math.floor(q / V.LN) * V.LCELL).toFixed(1)}" width="3.9" height="4.1" fill="#e2430f"/>`;
    clock = `${(t / DUR * V.LAVA_DAYS).toFixed(1)} ${S(['天', 'days'])}`;
  } else if (mode === 'pdc') {
    const run = pdcRun(L), at = pdcAt(run, t), pts = [];
    for (let m = 0; m <= at.s; m += 90) { const [x, z] = pathPoint(run, m); pts.push(`${X(x).toFixed(1)},${Y(z).toFixed(1)}`); }
    over = `<polyline points="${pts.join(' ')}" fill="none" stroke="#6b625b" stroke-width="16" stroke-linecap="round" opacity=".85"/>`;
    clock = `${Math.floor(at.sec / 60)}:${String(Math.floor(at.sec % 60)).padStart(2, '0')} ${S(['分:秒', 'min:s'])}`;
  } else {
    const hours = t / DUR * V.ASH_HOURS, wind = windOf(item);
    for (let j = 0; j < 36; j++) for (let i = 0; i < 60; i++) {
      const x = -290 + i * 9.7, z = -55 + j * 7.9, mm = V.ashThickness(x, z, hours, {size: L, wind});
      if (mm > .05) over += `<rect x="${X(x).toFixed(1)}" y="${Y(z).toFixed(1)}" width="6.3" height="5.6" fill="#5e5a55" opacity="${Math.min(.85, .12 + Math.log10(1 + mm) / 2.6).toFixed(2)}"/>`;
    }
    clock = `${hours.toFixed(1)} ${S(['小时', 'hours'])}`;
  }
  const rings = [2, 5].map(km => `<circle cx="${X(0)}" cy="${Y(0)}" r="${km * 1000 / V.UNIT_M * .64}" fill="none" stroke="#6b5a3a" stroke-dasharray="3 4" opacity=".6"/><text x="${X(0) - km * 1000 / V.UNIT_M * .62}" y="${Y(0) - 3}" font-size="9" fill="#4a3d24">${km} km</text>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${S(['从上往下看的火山', 'Volcano seen from above'])}" data-diagram="volcano-map" data-hazard="${mode}"><rect width="${W}" height="${H}" fill="#cfdcb8"/><circle cx="${X(0)}" cy="${Y(0)}" r="52" fill="#a8977f"/>${over}${rings}<circle cx="${X(0)}" cy="${Y(0)}" r="6" fill="#d9480f"/><rect x="${X(V.VILLAGE[0]) - 8}" y="${Y(V.VILLAGE[1]) - 6}" width="16" height="12" fill="#b4603e" stroke="#fff"/><text x="${X(V.VILLAGE[0]) + 12}" y="${Y(V.VILLAGE[1]) + 4}" font-size="10" fill="#122d44" font-weight="700">${S(['村庄', 'Village'])}</text><text x="8" y="16" font-size="12" font-weight="700" fill="#122d44">${clock}</text></svg>`;
}
function chart(t, item) {
  const mode = modeOf(item), L = size(item);
  if (item?.mode === 'cut') return '';
  if (mode === 'lava') { const run = lavaRun(L), n = run.reach.length - 1; return lineChart({series: [{name: ['熔岩前缘离火山口', 'Lava front from the vent'], color: '#c2410c', data: run.reach.map((d, i) => [i / n * V.LAVA_DAYS, d])}], t: t / DUR * V.LAVA_DAYS, xmax: V.LAVA_DAYS, unit: 'km', xLabel: ['天', 'days'], label: ['熔岩前进距离', 'Lava travel distance']}).replace('data-xmax', 'data-unit="d" data-xmax'); }
  if (mode === 'pdc') { const run = pdcRun(L); return lineChart({series: [{name: ['碎屑流前锋离火山口', 'Current front from the vent'], color: '#6b625b', data: run.track.filter((p, i) => i % 3 === 0).map(p => [p.t / 60, p.s / 1000])}], t: t / DUR * V.PDC_MINUTES, xmax: V.PDC_MINUTES, unit: 'km', xLabel: ['分钟', 'minutes'], label: ['火山碎屑流前进距离', 'Pyroclastic current travel distance'], marks: run.arrivalVillage ? [{x: run.arrivalVillage / 60, name: ['到村庄', 'at village']}] : []}); }
  const [vx, vz] = V.VILLAGE, data = Array.from({length: 61}, (_, i) => [i / 60 * V.ASH_HOURS, V.ashThickness(vx, vz, i / 60 * V.ASH_HOURS, {size: L, wind: windOf(item)})]);
  return lineChart({series: [{name: ['村庄落灰厚度', 'Ash depth at the village'], color: '#5e5a55', data}], t: t / DUR * V.ASH_HOURS, xmax: V.ASH_HOURS, unit: 'mm', xLabel: ['小时', 'hours'], label: ['村庄的落灰厚度', 'Ash depth at the village']});
}
function readFor(item, t) {
  const mode = modeOf(item), L = size(item);
  if (mode === 'lava') { const run = lavaRun(L), d = run.reach[Math.round(t / DUR * (run.reach.length - 1))]; return [['这个视角的时间', 'Clock in this view', [`第 ${(t / DUR * V.LAVA_DAYS).toFixed(1)} 天`, `day ${(t / DUR * V.LAVA_DAYS).toFixed(1)}`]], ['熔岩前缘', 'Lava front', `${d.toFixed(1)} km`], ['走得多快', 'How fast', ['人走得开，房屋走不开', 'People can walk away; buildings cannot']]]; }
  if (mode === 'pdc') { const at = pdcAt(pdcRun(L), t); return [['这个视角的时间', 'Clock in this view', `${Math.floor(at.sec / 60)}:${String(Math.floor(at.sec % 60)).padStart(2, '0')}`], ['前锋距离', 'Front distance', `${(at.s / 1000).toFixed(1)} km`], ['前锋速度（示意）', 'Front speed (illustrative)', `${Math.round(at.v * 3.6)} km/h`]]; }
  const hours = t / DUR * V.ASH_HOURS, mm = V.ashThickness(...V.VILLAGE, hours, {size: L, wind: windOf(item)});
  return [['这个视角的时间', 'Clock in this view', [`${hours.toFixed(1)} 小时`, `${hours.toFixed(1)} hours`]], ['喷发柱高度（约）', 'Plume height (approx.)', `${V.PLUME_KM[L]} km`], ['村庄落灰', 'Ash at village', `${mm < 10 ? mm.toFixed(1) : Math.round(mm)} mm`]];
}

const STAGES = {
  ash: [[0, '火山灰被风带走。这个视角的时间以“小时”计。', 'Wind carries the ash. Time in this view runs in hours.'], [14, '落灰一层层积在下风处；湿灰很重，会压坏屋顶。', 'Ash builds up downwind; wet ash is heavy and can break roofs.'], [28, '留在室内、戴口罩、护住水源。', 'Stay indoors, wear a mask and protect water supplies.']],
  lava: [[0, '熔岩沿着山谷往低处流。这个视角的时间以“天”计。', 'Lava creeps down the valley. Time in this view runs in days.'], [20, '它通常不快，人能走开，但会烧毁沿途的一切。', 'It is usually slow enough to walk away from, but it burns what it meets.'], [30, '喷发停止后，外层先变黑变硬，里面还很热。', 'After the eruption the crust darkens first; inside it stays very hot.']],
  pdc: [[0, '火山碎屑流：滚烫的气体、灰和石块贴地冲下。时间以“分钟”计。', 'A pyroclastic current: searing gas, ash and rock racing along the ground. Time runs in minutes.'], [6, '它比车还快，无法跑赢。唯一办法是提前撤离。', 'It can outrun a car. The only protection is to leave before it happens.'], [30, '它停下后，地面仍然非常危险。听从官方指示。', 'The ground stays deadly afterwards. Follow official instructions.']]
};

export const volcano = {
  id: 'volcano', dur: DUR, view: {yaw: 1.05, pitch: .2, dist: 540, target: [0, 80, 40]},
  modes: [['ash', '火山灰', 'Ash fall'], ['lava', '熔岩流', 'Lava flow'], ['pdc', '火山碎屑流', 'Pyroclastic current'], ['cut', '内部剖面', 'Inside']],
  defaultMode: 'ash',
  level: {name: ['喷发规模 VEI', 'Eruption size (VEI)'], def: 2, list: LEVELS},
  options: [{key: 'wind', name: ['风向（火山灰）', 'Wind (ash)'], def: 'village', list: [['village', '吹向村庄', 'Toward village'], ['side', '吹向侧面', 'Sideways'], ['away', '吹离村庄', 'Away']]}],
  stages: STAGES.ash,
  stagesFor: item => item?.mode === 'cut' ? v1.stages.slice(0, 3) : STAGES[modeOf(item)],
  build(w, L, o) {
    if (o.mode === 'cut') return v1.build(w, L, {mode: 'cut'});
    const mode = modeOf(o), inst = mode === 'lava' ? lava(w, L) : mode === 'pdc' ? current(w, L) : ash(w, L, o);
    return {...inst, read: t => readFor(o, t)};
  },
  read2d: (t, item) => readFor(item, t),
  linked: (t, item) => item.mode === 'cut' ? '' : mapSVG(item, t),
  views2d: [['从上往下看', 'From above']],
  draw2d: (v, t, items) => mapSVG(items[0], t),
  chart
};
