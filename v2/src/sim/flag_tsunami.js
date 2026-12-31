/* Tsunami flagship: one shallow-water run drives the aerial coast, the side section, the map and the chart. */
import * as THREE from 'three';
import {V3, clamp, lerp, smooth, noise, col} from './core.js';
import {std, patchy, scatter, town, shatter} from './scenery.js';
import {road} from './props.js';
import * as T from '../model/tsunami.js';
import {S} from '../app/core.js';
import {lineChart} from '../app/chart.js';

const AMPS = [2, 5, 9, 14];                 // seafloor push (m) behind each level
const DUR = 60, K = T.DURATION / DUR;       // one second on screen = ten model seconds
const cache = new Map();
export function runFor(item) {
  const amp = AMPS[item?.level ?? 2], lead = item?.lead || 'trough', key = amp + lead;
  if (!cache.has(key)) cache.set(key, T.simulate({amp, lead}));
  return cache.get(key);
}
/* values at model position xm and screen time t */
function sample(s, t) {
  const f = s.frames, k = clamp(t * K / s.every, 0, f.length - 1), i = Math.floor(k), a = f[i], b = f[Math.min(f.length - 1, i + 1)], u = k - i;
  const at = (arr, j) => arr[j];
  return {
    a, b, u,
    eta(xm) { const j = clamp((xm - T.X0) / T.DX - .5, 0, T.N - 1), j0 = Math.floor(j), j1 = Math.min(T.N - 1, j0 + 1), v = j - j0;
      const pick = fr => { const p = at(fr.eta, j0), q = at(fr.eta, j1); return Number.isNaN(p) ? (v > .5 ? q : NaN) : Number.isNaN(q) ? (v < .5 ? p : NaN) : lerp(p, q, v); };
      const p = pick(a), q = pick(b); return Number.isNaN(p) ? q : Number.isNaN(q) ? p : lerp(p, q, u); },
    speed(xm) { const j = clamp(Math.round((xm - T.X0) / T.DX - .5), 0, T.N - 1); return lerp(a.u[j], b.u[j], u); },
    runup: lerp(a.runup, b.runup, u), inland: lerp(a.inland, b.inland, u)
  };
}
const mmss = t => { const m = Math.round(t * K); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };

/* ---------- aerial view ---------- */
const HZ = .34, VY = 2.4;                   // horizontal compression, vertical exaggeration
const zs = xm => xm * HZ;
const wiggle = px => (noise(px * .012 + 3, 1) - .5) * 70;    // the coast is not a ruler line (m)
function coastal(w, s) {
  const r = w.r;
  w.env({fog: .0011, cover: .3, shadow: 190, sunPos: [.6, .55, .3], top: '#3a7ac8', horizon: '#c9dff0'});
  const ground = (px, pz) => { const xm = pz / HZ + wiggle(px); return Math.max(-9, T.bed(xm)) * VY + (noise(px * .05, pz * .05) - .5) * 1.2; };
  const sand = patchy('#d8c494', '#e3d2a6', '#c7b183', .08), grass = patchy('#6c8b47', '#87974f', '#a39a72', .03);
  w.terrain({size: 1000, seg: w.quality === 'low' ? 180 : 260, height: ground, color: (px, pz) => pz / HZ + wiggle(px) < 55 ? sand(px, pz) : grass(px, pz), repeat: 80});
  w.add(road(-230, zs(150), 230, zs(150), 6, ground));
  const spots = [];
  for (const xm of [75, 205, 265, 340, 410]) for (let px = -84; px <= 84; px += 16) if (r() < (xm < 300 ? .85 : .6)) spots.push({x: px + r.range(-3, 3), z: zs(xm - wiggle(px)) + r.range(-3, 3)});
  const high = [{x: -58, z: zs(230), h: 26}, {x: 20, z: zs(330), h: 30}];
  const bs = town(w, [...high, ...spots.filter(p => !high.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 16))], {height: ground, towers: 2});
  w.forest(scatter(w.quality === 'low' ? 130 : 220, r, {x0: -230, x1: 230, z0: zs(30), z1: zs(130), gap: 4.5, height: ground, ok: px => Math.abs(px) > 92, s: [.8, 1.2]}), 'palm');
  w.forest(scatter(w.quality === 'low' ? 180 : 340, r, {x0: -260, x1: 260, z0: zs(470), z1: zs(1150), gap: 5, height: ground}), 'broad');
  /* boats offshore ride the surface */
  const boats = [[-60, -150, '#c0392b'], [20, -420, '#1f618d'], [78, -260, '#e8e4da'], [-30, -700, '#2e7d52']].map(([px, xm, color]) => {
    const g = new THREE.Group(), hull = new THREE.Mesh(new THREE.BoxGeometry(9, 2, 3.4), std({color})), cab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.8, 2.4), std({color: '#f4f1ea'}));
    cab.position.set(-1.5, 1.8, 0); g.add(hull, cab); w.add(g); return {g, px, xm, phase: r() * 6};
  });
  /* water surface from the model */
  const nx = w.quality === 'low' ? 56 : 90, nz = w.quality === 'low' ? 250 : 380, W = 640, za = -720, zb = zs(1100);
  const geo = new THREE.BufferGeometry(), pos = new Float32Array((nx + 1) * (nz + 1) * 3), cols = new Float32Array((nx + 1) * (nz + 1) * 4), idx = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
  const xmA = new Float32Array((nx + 1) * (nz + 1)), gy = new Float32Array((nx + 1) * (nz + 1));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const k = j * (nx + 1) + i, px = -W / 2 + W * i / nx, pz = za + (zb - za) * j / nz;
    pos[k * 3] = px; pos[k * 3 + 2] = pz; xmA[k] = pz / HZ + wiggle(px); gy[k] = ground(px, pz);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(cols, 4)); geo.setIndex(idx);
  const water = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({vertexColors: true, transparent: true, roughness: .12, metalness: .2, depthWrite: false}));
  water.frustumCulled = false; water.renderOrder = 3; w.add(water);
  const spray = w.puffs(700), debris = w.debris(1200, ground);
  const deep = col('#0d4a68'), shallow = col('#3b9a98'), mud = col('#8c6b3c'), foam = col('#eef5f4'), tmp = new THREE.Color();
  let cur = null;
  const surfaceAt = (px, pz) => { const e = cur.eta(pz / HZ + wiggle(px)); return Number.isNaN(e) ? -99 : e * VY; };
  debris.force = d => {
    const wy = surfaceAt(d.x, d.z); if (d.y >= wy) return false;
    const v = cur.speed(d.z / HZ) * .9;
    d.vy += (9.8 + clamp(wy - d.y, 0, 3) * 6) * .016 - d.vy * .04; d.vz += (v - d.vz) * .03; d.vx *= .97; d.ax *= .97; d.az *= .97; d.rx *= .98; d.rz *= .98;
    return true;
  };
  /* where the water has reached so far */
  const line = new THREE.Mesh(new THREE.BoxGeometry(200, .6, 1.4), new THREE.MeshBasicMaterial({color: col('#ffb000'), toneMapped: false}));
  line.visible = false; w.add(line);
  const lineLabel = w.label(V3(96, 8, 0), ['淹到这里', 'Water reached here'], 'small'); lineLabel.hidden = true;
  w.label(V3(-58, ground(-58, zs(230)) + 30, zs(230)), ['高楼：来不及上高地时的去处', 'Tall building: a refuge if high ground is too far'], 'small');
  w.label(V3(-90, 24, zs(-420)), ['近岸', 'Near shore'], 'small');
  return {
    view: {yaw: .95, pitch: .34, dist: 230, target: [0, 2, 0], min: 60, max: 620},
    floor: (px, pz) => Math.max(ground(px, pz), cur ? surfaceAt(px, pz) : 0),
    update(t, dt, raw) {
      cur = sample(s, t);
      const tt = raw || t;
      for (let k = 0; k < xmA.length; k++) {
        const e = cur.eta(xmA[k]), wet = !Number.isNaN(e) && e * VY > gy[k] - .2;
        const depth = wet ? e - T.bed(xmA[k]) : 0, v = wet ? Math.abs(cur.speed(xmA[k])) : 0;
        const ripple = wet && !w.stage.calm ? Math.sin(xmA[k] * .11 + pos[k * 3] * .07 - tt * 2.1) * .18 : 0;
        pos[k * 3 + 1] = wet ? e * VY + ripple + (xmA[k] > 0 ? .15 : 0) : gy[k] - 1.5;
        tmp.copy(shallow).lerp(deep, smooth(2, 25, depth));
        if (xmA[k] > 0) tmp.lerp(mud, .9).lerp(foam, smooth(.9, .15, depth) * smooth(.6, 2.5, v) * .75); else tmp.lerp(mud, smooth(1.5, 4, v) * .6);
        tmp.lerp(foam, smooth(2.2, 5.5, v) * smooth(6, .5, depth) * .8);
        cols[k * 4] = tmp.r; cols[k * 4 + 1] = tmp.g; cols[k * 4 + 2] = tmp.b;
        cols[k * 4 + 3] = wet ? clamp(xmA[k] > 0 ? .82 + depth * .05 : .55 + depth * .08, 0, .96) : 0;
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true; geo.computeVertexNormals();
      for (const b of bs) if (!b.down && b.type !== 'tower') {
        const xm = b.z / HZ + wiggle(b.x), e = cur.eta(xm), depth = Number.isNaN(e) ? 0 : e - T.bed(xm);
        if (depth > 1.6 + b.v * 1.4 && Math.abs(cur.speed(xm)) * depth > 3.5) shatter(b, debris, w.r, {vz: 7, spread: 3, pieces: 30});
      }
      for (const b of boats) { const e = cur.eta(b.xm), y = Number.isNaN(e) ? 0 : e * VY; b.g.position.set(b.px, y + .3 + Math.sin(tt * 1.6 + b.phase) * .2, zs(b.xm - wiggle(b.px))); b.g.rotation.set(Math.sin(tt * 1.3 + b.phase) * .06, .4 + b.phase, Math.sin(tt * 1.7 + b.phase) * .08); }
      /* spray where fast shallow water meets the shore */
      if (dt) for (let i = 0; i < 14; i++) { const px = w.r.range(-150, 150), xm = w.r.range(-160, 320), e = cur.eta(xm - 0); if (Number.isNaN(e)) continue; const v = cur.speed(xm), depth = e - T.bed(xm); if (Math.abs(v) > 3 && depth > .5 && depth < 6 && w.r() < .5) { const pz = zs(xm - wiggle(px)); spray.emit({x: px, y: e * VY + .5, z: pz, vy: w.r.range(2, 6), vz: v, g: 9, life: .9, s0: 1.5, s1: 4, a: .6, color: col('#e9efee'), ground: ground(px, pz) - 2}); } }
      line.visible = cur.inland > 40; lineLabel.hidden = !line.visible;
      if (line.visible) { const pz = zs(cur.inland); line.position.set(0, ground(0, pz) + .8, pz); lineLabel.pos.set(70, line.position.y + 5, pz); }
      w.sound = {water: clamp(.3 + Math.abs(cur.speed(-100)) * .2), rumble: t < 2 ? .8 : 0, wind: .2};
    }
  };
}

/* ---------- side section ---------- */
function section(w, s) {
  w.env({fog: .0003, shadow: 160, sunPos: [.3, .7, .65], hemi: 1.7});
  const X = xm => (xm + 3900) / 30, UP = 1.4, ETA = 4, DOWN = .36;
  const by = z => z < 0 ? z * DOWN : z * UP;
  const n = 420, top = col('#3fa8c8'), bot = col('#063150'), soil = col('#b59c6c'), rockC = col('#4d4034');
  const mk = (colors, opacity) => {
    const g = new THREE.BufferGeometry(), pos = new Float32Array((n + 1) * 6), c = new Float32Array((n + 1) * 6), idx = [];
    for (let i = 0; i <= n; i++) { const [a, b] = colors; c.set([a.r, a.g, a.b, b.r, b.g, b.b], i * 6); if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.DoubleSide, transparent: opacity < 1, opacity})); m.frustumCulled = false; w.add(m); return {pos, g};
  };
  const xmAt = i => lerp(T.X0, T.X1, i / n);
  const ground = mk([soil, rockC], 1);
  for (let i = 0; i <= n; i++) { const xm = xmAt(i); ground.pos.set([X(xm), by(T.bed(xm)), 1, X(xm), -105, 1], i * 6); }
  const water = mk([top, bot], .93);
  const lg = new THREE.BufferGeometry(), lp = new Float32Array((n + 1) * 3); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
  const crest = new THREE.Line(lg, new THREE.LineBasicMaterial({color: '#eafcff'})); crest.position.z = 1.6; crest.frustumCulled = false; w.add(crest);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(50, 3.4, 2), new THREE.MeshBasicMaterial({color: col('#ff6a3d')})); plate.position.set(X(-7000), -76, 2); w.add(plate);
  const sand = new THREE.LineBasicMaterial({color: '#e9d9ae'}), sea = new THREE.BufferGeometry().setFromPoints([V3(X(T.X0), 0, 2), V3(X(0), 0, 2)]);
  w.add(new THREE.Line(sea, sand));
  const houses = [130, 260, 390, 520].map(xm => { const h = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(3, 5, 4), std({color: '#e4dccb'})), rf = new THREE.Mesh(new THREE.ConeGeometry(2.8, 3, 4), std({color: '#a3503a'})); b.position.y = 2.5; rf.position.y = 6.5; rf.rotation.y = Math.PI / 4; h.add(b, rf); h.position.set(X(xm), by(T.bed(xm)), 3); w.add(h); return {h, xm}; });
  w.label(V3(X(-7000), -88, 3), ['海底被抬起', 'Seafloor pushed up']);
  w.label(V3(X(-6200), 24, 3), ['深水：快、长、低', 'Deep: fast, long, low']);
  w.label(V3(X(-1900), 46, 3), ['浅水：变慢、变高', 'Shallow: slower, taller']);
  w.label(V3(X(200), 68, 3), ['陆地：爬高', 'Land: run-up'], 'small');
  return {
    view: {yaw: 0, pitch: .05, dist: 390, target: [-6, -28, 0], minPitch: 0, min: 120, max: 700},
    update(t, dt) {
      const cur = sample(s, t);
      plate.position.y = -76 + smooth(0, 1.2, t) * 3.2;
      w.shake = t > .1 && t < 1.6 ? .2 : 0;
      for (let i = 0; i <= n; i++) {
        const xm = xmAt(i), e = cur.eta(xm), zb = T.bed(xm), level = Math.max(zb, 0);
        const y = Number.isNaN(e) ? by(zb) : by(level) + (e - level) * ETA;
        const floor = by(zb);
        water.pos.set([X(xm), Math.max(y, floor), 2, X(xm), floor, 2], i * 6);
        lp.set([X(xm), Number.isNaN(e) ? floor - 2 : Math.max(y, floor), 0], i * 3);
      }
      water.g.attributes.position.needsUpdate = true; lg.attributes.position.needsUpdate = true;
      for (const o of houses) { const e = cur.eta(o.xm), d = Number.isNaN(e) ? 0 : e - T.bed(o.xm); if (d > 2) o.h.rotation.z = Math.max(o.h.rotation.z - .001, -1.1) - (dt || 0) * .8; else if (t < 1) o.h.rotation.z = 0; o.h.rotation.z = Math.max(-1.1, o.h.rotation.z); }
      w.sound = {water: .4, rumble: t < 1.8 ? .9 : 0};
    }
  };
}

/* ---------- drawings from the same run ---------- */
export function sectionSVG(s, t) {
  const c = sample(s, t), W = 360, H = 190, X = xm => (xm - T.X0) / (T.X1 - T.X0) * W, base = 92;
  const by = z => z < 0 ? base - z * .4 : base - z * 2.2;
  let ground = `M0 ${H} `, water = '', surf = [];
  for (let i = 0; i <= 270; i++) {
    const xm = lerp(T.X0, T.X1, i / 270), zb = T.bed(xm), e = c.eta(xm), level = Math.max(zb, 0);
    ground += `L${X(xm).toFixed(1)} ${by(zb).toFixed(1)} `;
    if (!Number.isNaN(e)) { const y = Math.min(by(level) - (e - level) * 7, by(zb)); surf.push([X(xm), y, by(zb)]); }
  }
  if (surf.length) water = `M${surf.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L')} L${surf.slice().reverse().map(p => `${p[0].toFixed(1)} ${p[2].toFixed(1)}`).join(' L')} Z`;
  const inland = c.inland > 40 ? `<line x1="${X(c.inland)}" y1="${by(c.runup) - 34}" x2="${X(c.inland)}" y2="${by(c.runup)}" stroke="#b56a00" stroke-width="2"/><text x="${W - 4}" y="${by(c.runup) - 38}" text-anchor="end" font-size="10" fill="#7a4a00" font-weight="700">${S(['爬高', 'Run-up'])} ${c.runup.toFixed(1)} m</text>` : '';
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${S(['海啸侧面剖面', 'Tsunami side section'])}" data-diagram="tsunami-section"><rect width="${W}" height="${H}" fill="#eef5fa"/><path d="${ground}L${W} ${H} Z" fill="#c2a672"/><path d="${water}" fill="#2f86b5" opacity=".9"/><line x1="0" y1="${base}" x2="${X(0)}" y2="${base}" stroke="#123" stroke-dasharray="3 4" opacity=".45"/>${inland}<text x="6" y="14" font-size="10" fill="#122d44">${S(['侧面（高度放大）', 'From the side (heights exaggerated)'])}</text><text x="${X(-7000)}" y="${H - 6}" text-anchor="middle" font-size="10" fill="#122d44">${S(['震源', 'Source'])}</text><text x="${X(0)}" y="${H - 6}" text-anchor="middle" font-size="10" fill="#122d44">${S(['海岸', 'Shore'])}</text></svg>`;
}
export function mapSVG(s, t) {
  const c = sample(s, t), W = 360, H = 190, a = -8600, b = 900, X = xm => (xm - a) / (b - a) * W;
  let out = `<rect x="${X(0)}" y="0" width="${W - X(0)}" height="${H}" fill="#9dbb76"/><rect x="${X(0)}" y="0" width="5" height="${H}" fill="#e0cc98"/>`;
  for (let i = 0; i < 180; i++) {
    const x0 = a + (b - a) * i / 180, xm = x0 + (b - a) / 360, e = c.eta(xm);
    if (Number.isNaN(e)) continue;
    const level = Math.max(T.bed(xm), 0), dev = e - level, land = xm > 0;
    if (land && dev < .05) continue;
    const fill = land ? '#8a744a' : dev > 0 ? `rgb(${Math.round(30 + Math.min(1, dev / 5) * 200)},${Math.round(110 + Math.min(1, dev / 5) * 130)},${Math.round(160 + Math.min(1, dev / 5) * 90)})` : `rgb(${Math.round(30 - Math.max(-1, dev / 5) * 20)},${Math.round(110 + Math.max(-1, dev / 4) * 70)},${Math.round(160 + Math.max(-1, dev / 4) * 80)})`;
    out += `<rect x="${X(x0).toFixed(1)}" y="0" width="${(W / 180 + .4).toFixed(1)}" height="${H}" fill="${fill}"/>`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${S(['海啸俯视图', 'Tsunami from above'])}" data-diagram="tsunami-map">${out}<text x="6" y="14" font-size="10" fill="#fff" font-weight="700">${S(['从上往下看：浅色是浪峰', 'From above: pale bands are crests'])}</text><text x="${W - 4}" y="${H - 6}" text-anchor="end" font-size="10" fill="#122d44">${S(['陆地', 'Land'])}</text></svg>`;
}
export function chart(t, item) {
  const s = runFor(item);
  const probe = j => s.frames.map(f => [f.t, Number.isNaN(f.eta[j]) ? 0 : f.eta[j]]);
  return lineChart({series: [{name: ['离岸 4 公里', '4 km offshore'], color: '#1f6fb2', data: probe(T.OFFSHORE)}, {name: ['近岸', 'Near shore'], color: '#d9551f', data: probe(T.NEARSHORE)}],
    t: t * K, xmax: T.DURATION, unit: 'm', xLabel: ['模型时间（秒）', 'model seconds'], label: ['两个测点的水位随时间变化', 'Water level at two points over time'], marks: s.arrival ? [{x: s.arrival, name: ['到达近岸', 'arrives']}] : []});
}

export const tsunami = {
  id: 'tsunami', dur: DUR, view: {yaw: .95, pitch: .34, dist: 230, target: [0, 2, 0]},
  modes: [['real', '海岸俯瞰', 'Coast'], ['cut', '侧面剖面', 'Side section']],
  level: {name: ['海底抬升', 'Seafloor push'], def: 2, list: AMPS.map(a => [`${a} 米`, `${a} m`])},
  options: [{key: 'lead', name: ['先到达的', 'What arrives first'], def: 'trough', list: [['trough', '先退水', 'Sea draws back'], ['crest', '先涨水', 'Sea rises first']]}],
  stages: [[0, '海底突然抬升，上面的整个水柱跟着被推起。海边强震时，立刻往高处走。', 'The seafloor jumps and lifts the whole column of water above it. Strong shaking by the sea means go to high ground.'],
    [6, '浪分成两边传开。深水里它跑得很快，但很低。', 'The wave splits and spreads. In deep water it is fast but low.'],
    [20, '进入浅水后变慢，后面追上来，浪就变高。海水可能先退，也可能直接涨。', 'In shallow water it slows, the back catches up and it grows. The sea may draw back first, or simply rise.'],
    [28, '水像急流一样涌上陆地。浪高、爬高、淹没距离是三件不同的事。', 'Water runs onto land like a fast river. Wave height, run-up and inland distance are three different things.'],
    [45, '水往回流时一样危险，后面还可能有浪。等官方解除警报。', 'The flow back is just as dangerous and more waves can follow. Wait for the official all-clear.']],
  build(w, L, o) { const s = runFor({level: L, lead: o.lead}); return {...(o.mode === 'cut' ? section(w, s) : coastal(w, s)), read: t => readFor(s, t)}; },
  read2d: (t, item) => readFor(runFor(item), t),
  linked: (t, item) => item.mode === 'cut' ? mapSVG(runFor(item), t) : sectionSVG(runFor(item), t),
  views2d: [['侧面剖面', 'Side section'], ['从上往下看', 'From above']],
  draw2d: (v, t, items) => v === 1 ? mapSVG(runFor(items[0]), t) : sectionSVG(runFor(items[0]), t),
  chart
};
function readFor(s, t) {
  const c = sample(s, t), e = c.eta(-420);
  return [['模型时间', 'Model time', mmss(t)], ['近岸水位', 'Level near shore', Number.isNaN(e) ? '—' : `${e >= 0 ? '+' : ''}${e.toFixed(1)} m`], ['目前爬高', 'Run-up so far', `${c.runup.toFixed(1)} m`], ['淹没距离', 'Inland so far', `${Math.round(c.inland)} m`]];
}
