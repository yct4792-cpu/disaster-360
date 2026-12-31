/* Water: tsunami, river flood, storm surge, limnic eruption. */
import * as THREE from 'three';
import {V3, TAU, clamp, lerp, smooth, fbm, noise, col} from './core.js';
import {std, patchy, scatter, town, shatter, dust, cars, section} from './scenery.js';
import {road} from './props.js';

/* a small boat: hull, cabin, mast */
function boat(w, x, z, color) {
  const g = new THREE.Group(), s = new THREE.Shape();
  s.moveTo(-4, 1.3); s.lineTo(3, 1.3); s.quadraticCurveTo(5.4, 1.2, 4.6, .2); s.quadraticCurveTo(3, -.7, -3.2, -.5); s.closePath();
  const hg = new THREE.ExtrudeGeometry(s, {depth: 2.4, bevelEnabled: true, bevelSize: .3, bevelThickness: .4, bevelSegments: 3}); hg.translate(0, 0, -1.2);
  const hull = new THREE.Mesh(hg, std({color, roughness: .5}));
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 2), std({color: '#f4f1ea'})); cab.position.set(-1, 2.2, 0);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 5, 6), std({color: '#6b5139'})); mast.position.set(1.2, 3.6, 0);
  g.add(hull, cab, mast); g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.position.set(x, 0, z); w.add(g);
  return {g, x, z, phase: w.r() * TAU, yaw: w.r() * TAU};
}
/* make loose things bob and drift in water */
const floater = (waterAt, flow) => (d, dt) => {
  const wy = waterAt(d.x, d.z);
  if (d.y >= wy) return false;
  const [fx, fz] = flow(d);
  d.vy += (9.8 + clamp(wy - d.y, 0, 3) * 6) * dt - d.vy * Math.min(1, dt * 2.5);
  d.vx += (fx - d.vx) * Math.min(1, dt * .9); d.vz += (fz - d.vz) * Math.min(1, dt * .9);
  d.ax *= 1 - dt; d.ay *= 1 - dt * .3; d.az *= 1 - dt; d.rx *= 1 - dt * .8; d.rz *= 1 - dt * .8;
  return true;
};

/* ================= tsunami ================= */
const coast = (x, z) => {
  if (z < 0) return -1.6 - smooth(-10, -300, z) * 22 + (fbm(x * .03, z * .03, 4) - .5) * 2.6;
  return -1.6 + smooth(0, 26, z) * 3.4 + smooth(30, 120, z) * 5 + smooth(100, 280, z) * 24 + (fbm(x * .025, z * .025, 4) - .5) * 2 * smooth(10, 40, z) + smooth(150, 300, Math.abs(x)) * smooth(40, 200, z) * 24;
};
export const tsunami = {
  id: 'tsunami', dur: 36, view: {yaw: .95, pitch: .3, dist: 190, target: [0, 2, 8]},
  modes: [['real', '海岸实景', 'Coast'], ['cut', '海底剖面', 'Under the sea']],
  level: {name: ['浪高', 'Wave height'], def: 2, list: [['3 米', '3 m'], ['7 米', '7 m'], ['14 米', '14 m'], ['28 米', '28 m']]},
  stages: [[0, '海岸一切如常。远处海底的断层积累着巨大压力。', 'A normal day on the coast. Far offshore, a seafloor fault is loaded with strain.'],
    [4, '强烈地震让海底突然抬升，推起整个水柱。靠海时感到强震要立刻往高处走。', 'A big quake jolts the seafloor up, lifting the whole water column. Strong shaking by the sea means go to high ground now.'],
    [8, '海水异常后退，露出海底。这是最危险的警号，千万别去看！', 'The sea pulls back and bares the seabed. This is a deadly warning: do not go to look!'],
    [15, '巨浪抵达：不是一个浪花，而是一堵持续涌入的水墙。', 'The wave arrives: not a surfing wave, but a wall of water that keeps coming.'],
    [27, '退水同样危险，而且后面的浪可能更大。等官方解除警报。', 'The backwash is just as dangerous, and later waves can be bigger. Wait for the all-clear.']],
  build(w, L, o) { return o.mode === 'cut' ? tsunamiCut(w, L) : tsunamiCoast(w, L); }
};
function tsunamiCoast(w, L) {
  const r = w.r, H = [3, 7, 14, 28][L];
  w.env({fog: .0012, cover: .3, shadow: 190, sunPos: [.6, .5, .35], top: '#3a7ac8', horizon: '#c9dff0'});
  const sand = patchy('#d8c494', '#e3d2a6', '#c7b183', .08), grass = patchy('#6c8b47', '#87974f', '#a39a72', .03);
  w.terrain({size: 900, seg: 220, height: coast, color: (x, z) => z < 20 + noise(x * .05, 1) * 10 ? sand(x, z).clone().multiplyScalar(z < 4 ? .78 : 1) : grass(x, z), repeat: 80});
  const water = w.water({size: 900, seg: 300, level: 0, amp: .45, deep: '#0c4560', shallow: '#3a9a96', opacity: .9});
  const U = water.userData.u; U.shoreZ.value = 10;
  w.add(road(-200, 34, 200, 34, 7, coast));
  const spots = [];
  for (const z of [46, 62, 78, 96, 116]) for (let x = -66; x <= 66; x += 17) if (r() < (z < 90 ? .85 : .6)) spots.push({x: x + r.range(-3, 3), z: z + r.range(-3, 3)});
  /* a few tall concrete blocks: the places to climb when there is no time to reach high ground */
  const high = [{x: -50, z: 70, h: 26}, {x: 14, z: 100, h: 32}, {x: 52, z: 58, h: 22}];
  const bs = town(w, [...high, ...spots.filter(p => !high.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 16))], {height: coast, towers: 3});
  const palms = w.forest(scatter(90, r, {x0: -150, x1: 150, z0: 18, z1: 44, gap: 4, height: coast, ok: (x, z) => Math.abs(z - 34) > 5, s: [.8, 1.25]}), 'palm');
  const woods = w.forest(scatter(260, r, {x0: -240, x1: 240, z0: 60, z1: 320, gap: 6, height: coast, ok: (x, z) => Math.abs(x) > 84 || z > 132}), 'broad');
  const boats = [[-40, -24, '#c0392b'], [8, -46, '#1f618d'], [44, -20, '#e8e4da'], [-10, -90, '#2e7d52'], [70, -70, '#d68910']].map(a => boat(w, ...a));
  const cs = cars(w, [[-30, 32], [14, 36, Math.PI], [52, 32], [-8, 54, Math.PI / 2], [26, 70], [-48, 88, .4]], coast);
  const debris = w.debris(1500, coast), spray = w.puffs(900);
  const state = {level: 0, front: -9999, H: 0, back: .8};
  const waterAt = (x, z) => {
    const d = state.front - z, W = 14;
    let y = state.level;
    if (state.H > 0) y += state.H * smooth(-W * .35, W * .15, d) * lerp(1, state.back, smooth(W * .3, W * 4.5, d));
    return y;
  };
  let back = false;
  debris.force = floater(waterAt, d => [Math.sin(d.z * .1 + d.x * .07) * 1.5, back ? -9 : state.front - d.z < 60 ? 10 + H * .25 : 3]);
  const front = t => t < 12 ? -420 : t < 17 ? lerp(-420, -20, (t - 12) / 5) : lerp(-20, 45 + H * 3, 1 - Math.pow(1 - clamp((t - 17) / 9), 2));
  return {
    floor: (x, z) => Math.max(coast(x, z), waterAt(x, z)),
    update(t, dt, raw) {
      back = t > 27;
      const draw = smooth(7.5, 11.5, t) * (1 - smooth(14, 17.5, t));
      state.level = -draw * Math.min(3.6, H * .5) - smooth(29, 35, t) * .3;
      state.front = front(t);
      state.H = t < 12 ? 0 : H * smooth(12, 16, t) * (1 - smooth(27, 36, t) * .86);
      state.back = .66 - smooth(26, 33, t) * .42;
      U.level.value = state.level; U.frontZ.value = state.front; U.frontH.value = state.H; U.back.value = state.back; U.frontW.value = 14;
      U.muddy.value = smooth(18, 23, t) * .85;
      U.deep.value.set('#0c4560').lerp(col('#4b4331'), U.muddy.value); U.shallow.value.set('#3a9a96').lerp(col('#80714f'), U.muddy.value);
      U.foam.value = smooth(17, 22, t) * .55;
      w.shake = t > 4 && t < 7.5 ? .22 * smooth(4, 4.6, t) * (1 - smooth(6.5, 7.5, t)) : (t > 16 && t < 26 ? .05 * L : 0);
      w.sound = {water: t < 12 ? .35 * (1 - draw) : clamp(.4 + smooth(12, 17, t) * .8), rumble: (t > 4 && t < 7 ? .8 : 0) + (t > 14 && t < 28 ? .4 + L * .12 : 0), wind: .2};
      if (t > 17 && !this.hit) { this.hit = true; w.boom(.9, {freq: 180, dur: 3}); }
      if (t < 16) this.hit = false;
      if (t > 14 && t < 29 && state.H > .5) {
        for (let i = 0; i < dt * (60 + H * 4); i++) { const x = r.range(-150, 150), z = state.front + r.range(-6, 3); if (z > -200) { const y = waterAt(x, z - 3); spray.emit({x, y: Math.max(y, coast(x, z)) + r.range(-1, 1.5), z, vx: r.range(-2, 2), vy: r.range(2, 4 + H * .45), vz: r.range(4, 12), g: 9, life: r.range(.8, 1.8), s0: 2, s1: 4 + H * .35, a: .75, color: col(z > 20 ? '#d9d0bc' : '#f4f8f8'), ground: coast(x, z) - 2}); } }
      }
      for (const b of bs) if (!b.down && b.type !== 'tower' && waterAt(b.x, b.z) - b.y > b.h * (.45 + b.v * .5) && (H > 4 || b.v < .1)) { shatter(b, debris, r, {vz: 8, spread: 3, pieces: 36}); }
      const tt = raw || t;
      for (const b of boats) {
        const wy = waterAt(b.x, b.z), ground = coast(b.x, b.z);
        if (state.H > 2 && state.front > b.z - 8 && !back) b.z = Math.min(state.front - 6, b.z + dt * (14 + H * .4) * (.8 + b.phase * .05));
        const floating = wy > coast(b.x, b.z) + .3;
        b.g.position.set(b.x, floating ? wy - .2 + Math.sin(tt * 1.6 + b.phase) * .25 : coast(b.x, b.z) + .3, b.z);
        b.g.rotation.set(floating ? Math.sin(tt * 1.3 + b.phase) * .08 : .42, b.yaw + (state.front > b.z ? tt * .12 : 0), floating ? Math.sin(tt * 1.7 + b.phase) * .1 : .25);
      }
      for (const c of cs) {
        const wy = waterAt(c.x, c.z);
        if (wy > c.g.position.y + 1) { if (!back) c.z = Math.min(c.z + dt * (6 + H * .3), state.front - 4); else c.z -= dt * 5; c.g.position.set(c.x, lerp(c.g.position.y, wy - .7, Math.min(1, dt * 5)), c.z); c.g.rotation.x += dt * .5; c.g.rotation.y += dt * .7; }
        else c.g.position.y = Math.max(coast(c.x, c.z), c.g.position.y - dt * 6);
      }
      let moved = false;
      for (const [forest, frag] of [[palms, .5], [woods, .8]]) {
        forest.trees.forEach((tr, i) => { const depth = waterAt(tr.x, tr.z) - tr.y; if (depth > 2.5 && H * noise(tr.phase, 1) > 3 * frag && tr.lean < 1.35) { tr.fallen = true; tr.dir = 0; tr.lean = Math.min(1.35, tr.lean + dt * 1.3); forest.place(i); moved = true; } });
        if (moved) forest.dirty();
      }
    },
    read: t => [['海面', 'Sea level', t < 8 ? ['正常', 'Normal'] : t < 14 ? ['异常后退', 'Drawing back'] : t < 27 ? ['巨浪涌入', 'Flooding in'] : ['回流', 'Backwash']], ['水墙（示意）', 'Wave (illustrative)', t > 12 ? Math.round(state.H) + ' m' : '—']]
  };
}
function tsunamiCut(w, L) {
  const r = w.r, A = [1.2, 2, 3.2, 5][L];
  w.env({fog: .0003, shadow: 150, sunPos: [.3, .7, .65], hemi: 1.7});
  const floor = x => x < 20 ? -74 + smooth(-95, -75, x) * 0 + (noise(x * .05, 2) - .5) * 4 : x < 105 ? lerp(-74, -6, smooth(20, 105, x)) : lerp(-6, 20, smooth(105, 175, x));
  const g = section(w, {x0: -180, x1: 180, bottom: -105, depth: 36, top: floor, grass: '#b59c6c', seg: 240});
  const n = 360, x0 = -180, x1 = 180;
  const wg = new THREE.BufferGeometry(); const pos = new Float32Array((n + 1) * 6), cols = new Float32Array((n + 1) * 6), idx = [];
  const top = col('#38a4c4'), bot = col('#06324f');
  for (let i = 0; i <= n; i++) { cols.set([top.r, top.g, top.b, bot.r, bot.g, bot.b], i * 6); if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } }
  wg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); wg.setAttribute('color', new THREE.BufferAttribute(cols, 3)); wg.setIndex(idx);
  const water = new THREE.Mesh(wg, new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: .92}));
  water.position.z = .6; water.frustumCulled = false; w.add(water);
  const lg = new THREE.BufferGeometry(); const lp = new Float32Array((n + 1) * 3); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
  const line = new THREE.Line(lg, new THREE.LineBasicMaterial({color: '#eafcff'})); line.position.z = .8; line.frustumCulled = false; w.add(line);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(34, 4, 2), new THREE.MeshBasicMaterial({color: col('#ff6a3d')})); plate.position.set(-95, -77, 1); plate.rotation.z = .12; w.add(plate);
  const houses = [118, 132, 148, 164].map(x => { const h = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(8, 6, 8), std({color: '#e4dccb'})); b.position.y = 3; const rf = new THREE.Mesh(new THREE.ConeGeometry(6.6, 4, 4), std({color: '#a3503a'})); rf.position.y = 8; rf.rotation.y = Math.PI / 4; h.add(b, rf); h.position.set(x, floor(x), -10); w.add(h); return h; });
  w.label(V3(-95, -86, 2), ['海底断层抬升', 'Seafloor uplift']);
  w.label(V3(-60, -45, 2), ['深海：浪很长、很低、很快', 'Deep: long, low, fast']);
  w.label(V3(96, 14, 2), ['近岸：变慢、变高', 'Shore: slower, taller']);
  let xc = -95, lastT = 0;
  const at = tt => { let x = -95, t = 5.5; while (t < tt) { const d = Math.max(3, -floor(x)); x += .05 * Math.sqrt(d) * 2.05; t += .05; if (x > 112) break; } return x; };
  return {
    view: {yaw: 0, pitch: .06, dist: 340, target: [0, -34, 0], minPitch: 0},
    update(t, dt, raw) {
      const tt = raw || t;
      const lift = smooth(4, 5, t);
      plate.position.y = -77 + lift * 3.5;
      w.shake = t > 4 && t < 5.5 ? .3 : 0;
      w.sound = {water: .4, rumble: t > 4 && t < 6 ? 1 : 0};
      xc = at(Math.max(5.5, t));
      const depth = Math.max(3, -floor(xc)), amp = A * Math.pow(74 / depth, .62), len = 10 + Math.sqrt(depth) * 3.2;
      const draw = smooth(7.5, 10, t) * (1 - smooth(13, 15.5, t));
      const flood = smooth(14, 19, t) * (1 - smooth(27, 35, t));
      for (let i = 0; i <= n; i++) {
        const x = lerp(x0, x1, i / n), f = floor(x);
        let y = Math.sin(x * .12 - tt * 1.6) * .35;
        if (t > 4.6) y += amp * Math.exp(-Math.pow((x - xc) / len, 2)) * smooth(4.6, 6, t) * (1 - flood * .6);
        y -= draw * A * 1.6 * smooth(70, 105, x);
        y += flood * A * 3.2 * smooth(60, 100, x) * (1 - smooth(128 + A * 7, 138 + A * 7, x) * .999);
        const s = Math.max(y, f);
        pos.set([x, s, 0, x, f, 0], i * 6); lp.set([x, y > f ? s : f - 1, 0], i * 3);
      }
      wg.attributes.position.needsUpdate = true; lg.attributes.position.needsUpdate = true;
      houses.forEach((h, k) => { const hit = flood > .5 && A * 3.2 > floor(h.position.x) + 2; const q = hit ? smooth(17 + k, 20 + k, t) : 0; h.rotation.z = -q * (.9 + k * .1); h.position.x = [118, 132, 148, 164][k] + q * 5; });
    },
    read: t => { const d = Math.max(3, -floor(xc)), m = d / 74 * 4000; return [['示意水深', 'Depth (model)', Math.round(Math.max(10, m)) + ' m'], ['波速 √(g·h)', 'Wave speed √(g·h)', Math.round(Math.sqrt(9.8 * Math.max(10, m)) * 3.6) + ' km/h']]; }
  };
}

/* ================= river flood ================= */
const valley = (x, z) => {
  const zc = z - Math.sin(x * .018) * 14, a = Math.abs(zc);
  return -7 + smooth(9, 24, a) * 8 + smooth(30, 120, a) * 2.4 + smooth(100, 270, a) * (24 + fbm(x * .012, z * .012, 4) * 30) + (fbm(x * .05, z * .05, 3) - .5) * 1.2;
};
export const flood = {
  id: 'flood', dur: 36, view: {yaw: .75, pitch: .36, dist: 180, target: [0, 0, 8]},
  level: {name: ['淹过河岸', 'Above the bank'], def: 2, list: [['0.6 米', '0.6 m'], ['2 米', '2 m'], ['4 米', '4 m'], ['7 米', '7 m']]},
  stages: [[0, '河水正常。连续暴雨开始了。', 'The river is normal. Heavy rain begins.'],
    [8, '地面吸饱了水，河水快速上涨。收到警报就撤离。', 'The ground is full and the river rises fast. Leave when warned.'],
    [15, '河水漫过河岸。15 厘米的急流就能冲倒人，30 厘米能冲走汽车。', 'Water tops the bank. 15 cm of moving water can knock you down; 30 cm can float a car.'],
    [27, '洪水高峰。水里有污水、杂物，可能还有电。不要涉水。', 'Peak flood. The water holds sewage, debris and maybe live power. Stay out.']],
  build(w, L) {
    const r = w.r, D = [.6, 2, 4, 7][L];
    w.env({top: '#4d5b69', horizon: '#9daab2', cover: .9, cloud: '#9ba5ae', shade: '#474f59', fog: .0028, sun: 1.1, hemi: 1.5, shadow: 150, sunPos: [.3, .8, .4]});
    const grass = patchy('#4f7538', '#678542', '#8a8558', .03);
    w.terrain({size: 800, seg: 220, height: valley, color: (x, z, h) => h < -1 ? col('#8a7556').clone() : grass(x, z), repeat: 70});
    const water = w.water({size: 800, seg: 200, level: -3, amp: .22, deep: '#4e4330', shallow: '#8b7650', opacity: .9, len: .6});
    const U = water.userData.u; U.muddy.value = .9;
    const spots = [];
    for (const side of [-1, 1]) for (const d of [34, 52, 72]) for (let x = -64; x <= 64; x += 18) if (r() < .8) { const xx = x + r.range(-3, 3); spots.push({x: xx, z: Math.sin(xx * .018) * 14 + side * (d + r.range(-3, 3))}); }
    const bs = town(w, spots, {height: valley});
    const bridge = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(7, .9, 56), std({color: '#9a958c'})); deck.position.y = 2.1; bridge.add(deck);
    for (const z of [-11, 0, 11]) { const p = new THREE.Mesh(new THREE.BoxGeometry(5, 10, 1.6), std({color: '#8b867d'})); p.position.set(0, -3, z); bridge.add(p); }
    for (const x of [-3.2, 3.2]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(.2, 1, 56), std({color: '#5d636b'})); rail.position.set(x, 3, 0); bridge.add(rail); }
    bridge.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    bridge.position.x = -18; bridge.position.z = Math.sin(-18 * .018) * 14; w.add(bridge);
    w.forest(scatter(420, r, {x0: -260, x1: 260, z0: -230, z1: 230, gap: 5, height: valley, ok: (x, z) => { const a = Math.abs(z - Math.sin(x * .018) * 14); return a > 22 && (a > 86 || Math.abs(x) > 76 || (a < 27)); }}), 'broad');
    const cs = cars(w, [[-44, 42, 0], [-6, 44, 0], [30, 42, Math.PI], [12, -46, 0], [-30, -44, Math.PI], [52, -60, 1.2], [8, 62, .3], [-54, 62, Math.PI / 2]], valley);
    const debris = w.debris(500, valley);
    const rain = w.fall(3200, {color: '#c8d6e6', opacity: .42, box: 230, high: 100, streak: 3.2}); rain.v.set(4, -60, 1);
    let level = -3;
    const waterAt = () => level;
    debris.force = floater(waterAt, d => [Math.abs(d.z) < 30 ? 9 : 2.5, Math.sin(d.x * .05) * .8]);
    let acc = 0;
    return {
      floor: (x, z) => Math.max(valley(x, z), level),
      update(t, dt, raw) {
        level = lerp(-3, 1 + D, smooth(7, 29, t));
        U.level.value = level; U.foam.value = .18 * smooth(10, 20, t);
        rain.amount = .2 + smooth(0, 7, t) * .8;
        w.sound = {rain: rain.amount, water: .2 + smooth(8, 25, t) * .7, wind: .15};
        acc += dt * smooth(9, 14, t) * 3;
        while (acc > 1) { acc -= 1; debris.add({x: -130, y: level, z: r.range(-10, 10), sx: r.range(1, 5), sy: r.range(.3, .8), sz: r.range(.3, 1.2), vx: 10, color: r.pick(['#5d4330', '#6e5238', '#b7ab93', '#4b5c34']), spin: .8}); }
        for (const c of cs) {
          if (level > c.y + 1.1) { c.free = true; c.x += dt * (Math.abs(c.z) < 30 ? 8 : 2.4); c.g.position.set(c.x, lerp(c.g.position.y, level - .9, Math.min(1, dt * 3)), c.z); c.g.rotation.y += dt * .4; c.g.rotation.z = Math.sin(t * 1.4 + c.z) * .18; }
        }
        for (const b of bs) if (!b.down && level - b.y > b.h * .7 && b.v < (L === 3 ? .55 : .2)) shatter(b, debris, r, {vx: 6, spread: 2, pieces: 30});
      },
      read: t => [['水位（相对河岸）', 'Water vs bank', (level - 1 >= 0 ? '+' : '') + (level - 1).toFixed(1) + ' m'], ['降雨', 'Rain', t < 30 ? ['暴雨', 'Torrential'] : ['暴雨持续', 'Still pouring']]]
    };
  }
};

/* ================= storm surge ================= */
const shore = (x, z) => z < -1 ? -3 - smooth(-6, -200, z) * 16 + (fbm(x * .03, z * .03) - .5) * 2 : 2.6 + smooth(40, 280, z) * 8 + (fbm(x * .02, z * .02) - .5) * .7 + smooth(160, 320, Math.abs(x)) * 10;
export const surge = {
  id: 'surge', dur: 34, view: {yaw: 1.15, pitch: .27, dist: 150, target: [0, 4, 6]},
  level: {name: ['增水高度', 'Surge height'], def: 2, list: [['1.5 米', '1.5 m'], ['3.5 米', '3.5 m'], ['5 米', '5 m'], ['7 米', '7 m']]},
  stages: [[0, '热带气旋正在靠近。气压下降，强风把海水推向岸边。', 'A tropical cyclone is nearing. Low pressure and strong wind push the sea toward land.'],
    [9, '海面持续升高，巨浪拍打海堤。', 'The sea keeps rising and big waves pound the sea wall.'],
    [18, '越堤！风暴潮是气旋中最致命的部分之一。', 'Overtopping! Storm surge is among the deadliest parts of a cyclone.'],
    [27, '低洼地区成为海的一部分。提早撤离是唯一安全办法。', 'Low land becomes part of the sea. Leaving early is the only safe choice.']],
  build(w, L) {
    const r = w.r, S = [1.5, 3.5, 5, 7][L], amp = [1, 1.6, 2.2, 2.9][L];
    w.env({top: '#3f4a57', horizon: '#8b99a3', cover: .92, cloud: '#8d98a3', shade: '#363d48', fog: .0032, sun: 1.1, hemi: 1.45, shadow: 150, wind: .09, sunPos: [.3, .7, -.4]});
    const ground = patchy('#7a8657', '#94936a', '#a8a08c', .04);
    w.terrain({size: 800, seg: 220, height: shore, color: (x, z) => z < -1 ? col('#9a8a68').clone() : ground(x, z), repeat: 70});
    const water = w.water({size: 800, seg: 300, level: 0, amp, deep: '#173b48', shallow: '#4c7f7a', opacity: .93, len: 1.5});
    const U = water.userData.u; U.shoreZ.value = 0;
    const wallM = std({color: '#a8a39a', roughness: .95});
    for (let x = -234; x <= 234; x += 12) { const s = new THREE.Mesh(new THREE.BoxGeometry(11.7, 9, 3), wallM); s.position.set(x, .4, 0); s.castShadow = s.receiveShadow = true; w.add(s); }
    w.add(road(-240, 11, 240, 11, 8, shore));
    const spots = [];
    for (const z of [26, 44, 62, 84]) for (let x = -70; x <= 70; x += 18) if (r() < .82) spots.push({x: x + r.range(-3, 3), z: z + r.range(-3, 3)});
    const bs = town(w, spots, {height: shore});
    const palms = w.forest(scatter(70, r, {x0: -160, x1: 160, z0: 5, z1: 20, gap: 6, height: shore, ok: (x, z) => Math.abs(z - 11) > 4.6}), 'palm');
    const cs = cars(w, [[-36, 9.5], [4, 13, Math.PI], [40, 9.5], [-16, 35, Math.PI / 2]], shore);
    const debris = w.debris(900, shore), spray = w.puffs(1000);
    const rain = w.fall(3000, {color: '#d5e0ea', opacity: .4, box: 220, high: 80, streak: 3.4}); rain.v.set(-8, -38, 34);
    let level = 0;
    debris.force = floater((x, z) => z > -2 && level < 4.9 ? Math.min(level, -99 + (level > 2.6 ? 99 + level : 0)) : level, d => [Math.sin(d.x * .1) * 2, 4]);
    return {
      floor: (x, z) => Math.max(shore(x, z), level + 1),
      update(t, dt, raw) {
        const rise = smooth(5, 27, t), tt = raw || t;
        level = S * rise;
        U.level.value = level; U.amp.value = amp * (.45 + rise * .75); U.foam.value = .35 + rise * .3;
        rain.amount = .3 + smooth(0, 10, t) * .7;
        const wind = .35 + smooth(0, 20, t) * .65;
        palms.sway(tt, wind * (.6 + L * .25), 0);
        w.sound = {wind: wind, rain: rain.amount * .8, water: .4 + rise * .6};
        const beat = Math.pow(Math.max(0, Math.sin(tt * 1.3)), 6), crest = level + amp * (.45 + rise * .75) * .85;
        if (crest > 2.2) for (let i = 0; i < dt * beat * 420; i++) { const x = r.range(-150, 150); spray.emit({x, y: Math.max(4.5, level), z: r.range(-2, 0), vx: r.range(-3, 3), vy: r.range(4, 6 + amp * 6) * clamp(crest / 5, .4, 1.2), vz: r.range(1, 12), g: 14, life: r.range(.9, 2), s0: 1.6, s1: 5, a: .8, color: col('#eef4f5'), ground: -5}); }
        if (beat > .9 && !this.b) { this.b = true; if (crest > 3) w.boom(.4, {freq: 200, dur: 1.4}); } else if (beat < .2) this.b = false;
        if (level > 4.6) for (const b of bs) if (!b.down && level - 2.6 > b.h * .55 * (.6 + b.v) && b.v < .5) shatter(b, debris, r, {vz: 7, spread: 3, pieces: 30});
        for (const c of cs) if (level > 3.9) { c.z = Math.min(c.z + dt * 4, 120); c.g.position.set(c.x, lerp(c.g.position.y, level - .9, Math.min(1, dt * 3)), c.z); c.g.rotation.y += dt * .5; c.g.rotation.x = Math.sin(tt + c.x) * .2; }
      },
      read: t => [['增水', 'Surge', '+' + level.toFixed(1) + ' m'], ['海堤', 'Sea wall', level >= 4.9 ? ['已被淹没', 'Under water'] : level > 3 ? ['浪花越堤', 'Waves over the top'] : ['暂时挡住', 'Holding']]]
    };
  }
};

/* ================= limnic eruption ================= */
const crater = (x, z) => {
  const zl = z + 70, r = Math.hypot(x, zl), n = fbm(x * .02, z * .02, 4);
  const valleyH = 22 - smooth(-20, 190, z) * 22 + smooth(28, 150, Math.abs(x + Math.sin(z * .025) * 12)) * (30 + n * 30) + (n - .5) * 5;
  const gap = smooth(30, 8, Math.abs(x)) * smooth(-30, 0, z);
  const rim = smooth(64, 82, r) * (1 - smooth(95, 170, r)) * (18 + n * 16) * (1 - gap);
  const bowl = r < 72 ? 1 - smooth(46, 72, r) : 0;
  return lerp(valleyH + rim + smooth(72, 92, r) * 0, 4 + n * 3, bowl);
};
export const limnic = {
  id: 'limnic', dur: 34, view: {yaw: .5, pitch: .42, dist: 300, target: [0, 8, 5]},
  level: {name: ['释放气体', 'Gas released'], def: 1, list: [['较少', 'Small'], ['大量', 'Large'], ['极大', 'Huge']]},
  stages: [[0, '火山口湖看起来很平静。湖底深水里溶着大量二氧化碳。', 'A calm crater lake. Its deep water holds large amounts of dissolved CO₂.'],
    [8, '扰动（滑坡、地震或降温）让深层水上涌，气体像开汽水一样冲出。', 'A landslide, quake or cooling stirs the deep water, and gas bursts out like a shaken soda.'],
    [15, '看不见的二氧化碳比空气重，沿山谷往下流。图中白雾是为了让你看见它。', 'CO₂ is heavier than air and pours down the valley. It is drawn as white mist so you can see it.'],
    [26, '人和动物会缺氧窒息。解决办法：用管道慢慢放气（喀麦隆已实施）。', 'People and animals suffocate. The fix is pipes that vent the gas slowly, as done in Cameroon.']],
  build(w, L) {
    const r = w.r, k = [.6, 1, 1.5][L];
    w.env({fog: .001, cover: .45, shadow: 190, sunPos: [-.5, .55, .5]});
    const green = patchy('#3d6330', '#577a36', '#76713f', .03);
    w.terrain({size: 800, seg: 220, height: crater, color: (x, z, h, s) => green(x, z).clone().lerp(col('#77654d'), smooth(.25, .5, s)), repeat: 70});
    const water = w.water({size: 10, seg: 2, level: 17, amp: .12, deep: '#123f4c', shallow: '#2d7b76', opacity: .96, len: .4});
    water.geometry.dispose(); water.geometry = new THREE.RingGeometry(.1, 66, 96, 30); water.geometry.rotateX(-Math.PI / 2); water.geometry.translate(0, 0, -70);
    const U = water.userData.u;
    const spots = [];
    for (let i = 0; i < 26; i++) spots.push({x: r.range(-30, 30), z: r.range(55, 165)});
    town(w, spots.filter((p, i) => !spots.slice(0, i).some(q => Math.hypot(q.x - p.x, q.z - p.z) < 14)), {height: crater});
    w.forest(scatter(750, r, {x0: -230, x1: 230, z0: -230, z1: 220, gap: 4.5, height: crater, ok: (x, z) => Math.hypot(x, z + 70) > 74 && !(Math.abs(x) < 38 && z > 40 && z < 175)}), 'broad');
    const spray = w.puffs(700), cloud = w.puffs(1100);
    cloud.force = (q, dt) => {
      const gx = crater(q.x + 4, q.z) - crater(q.x - 4, q.z), gz = crater(q.x, q.z + 4) - crater(q.x, q.z - 4);
      q.vx += (-gx * .9 - q.x * .03) * dt; q.vz += (-gz * .9 + 2.4) * dt;
      q.ground = Math.max(17, crater(q.x, q.z)); if (q.z > 0) q.ground = crater(q.x, q.z);
      q.y = q.ground + lerp(q.s0, q.s1, q.age / q.life) * .14 + q.lift; q.vy = 0;
    };
    let acc = 0;
    return {
      floor: crater,
      update(t, dt, raw) {
        const burst = smooth(8, 10, t) * (1 - smooth(16, 21, t));
        U.amp.value = .12 + burst * 1.4; U.foam.value = burst * .8;
        const rust = smooth(11, 24, t);
        U.deep.value.set('#123f4c').lerp(col('#5a2f18'), rust); U.shallow.value.set('#2d7b76').lerp(col('#96592c'), rust);
        w.sound = {water: .15 + burst * .9, rumble: burst * .8, wind: .2};
        w.shake = burst * .12;
        if (t > 8.4 && !this.b) { this.b = true; w.boom(1, {freq: 140, dur: 3.5}); }
        if (t < 8) this.b = false;
        acc += dt;
        while (acc > .05) {
          acc -= .05;
          if (burst > 0) for (let i = 0; i < 4; i++) spray.emit({x: r.range(-7, 7), y: 18, z: -70 + r.range(-7, 7), vx: r.range(-6, 6), vy: r.range(20, 52) * k * burst, vz: r.range(-6, 6), g: 19, life: r.range(2, 3.6), s0: 4, s1: 13, a: .85, color: col('#e9f1f0'), ground: 17});
          if (t > 10 && t < 27) for (let i = 0; i < Math.ceil(k * 2); i++) { cloud.emit({x: r.range(-25, 25), y: 19, z: -70 + r.range(-20, 35), vx: r.range(-4, 4), vz: r.range(6, 13), life: r.range(14, 20), s0: 12, s1: 34 + L * 8, a: .5 + L * .08, color: col('#e6ebec'), drag: .12, spin: .15}); cloud.p[cloud.p.length - 1].lift = r.range(0, 3 + L * 2); }
        }
      },
      read: t => [['气体云', 'Gas cloud', t < 10 ? '—' : ['贴地向下游流动', 'Hugging the ground, moving downhill']]]
    };
  }
};
