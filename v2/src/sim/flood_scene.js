/* The Penang-inspired (fictional) coastal town of the flood mission, and a cutaway of its monsoon drain.
   Water is drawn straight from the frames of src/model/flood.js: model time and decorative rain are separate.
   Heights are drawn 1.6x taller than the model so that shallow water can be seen. */
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {clamp, lerp, smooth, rng, V3, col, noise, fbm} from './core.js';
import {scatter, std} from './scenery.js';
import {GW, GH, CELL, GROUND, GAUGE, DRAIN_DEPTH, STREETS, rainAt} from '../model/flood.js';

export const EX = 1.6;
const X = gx => (gx - GW / 2 + .5) * CELL, Z = gy => (gy - GH / 2 + .5) * CELL;
const CHANNEL = 1.7;   // drawn width of the monsoon drain (m)

/* smooth ground height (without the drain cut) at any world point */
function baseAt(sim) {
  const z = sim.z, k = sim.kind;
  const at = (x, y) => { const i = clamp(y, 0, GH - 1) * GW + clamp(x, 0, GW - 1); return z[i] + (k[i] === GROUND.DRAIN ? DRAIN_DEPTH : 0); };
  return (wx, wz) => {
    const gx = wx / CELL + GW / 2 - .5, gy = wz / CELL + GH / 2 - .5, x = Math.floor(gx), y = Math.floor(gy), u = gx - x, v = gy - y;
    return lerp(lerp(at(x, y), at(x + 1, y), u), lerp(at(x, y + 1), at(x + 1, y + 1), u), v) * EX;
  };
}
const drainRows = STREETS.map(s => s.row + 1);
const inChannel = wz => drainRows.find(r => Math.abs(wz - Z(r)) < CHANNEL / 2);
const kindAt = (sim, wx, wz) => sim.kind[clamp(Math.floor(wz / CELL + GH / 2), 0, GH - 1) * GW + clamp(Math.floor(wx / CELL + GW / 2), 0, GW - 1)];

function tex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
/* clay tile rows */
const tileTex = () => tex(128, 128, g => {
  const r = rng(5);
  g.fillStyle = '#b5593a'; g.fillRect(0, 0, 128, 128);
  for (let j = 0; j < 8; j++) for (let i = -1; i < 9; i++) { const x = i * 16 + (j % 2) * 8, v = r() * 40 - 20; g.fillStyle = `rgb(${182 + v},${88 + v * .6},${58 + v * .4})`; g.beginPath(); g.roundRect(x, j * 16, 15, 17, [0, 0, 7, 7]); g.fill(); g.fillStyle = 'rgba(60,20,10,.35)'; g.fillRect(x, j * 16 + 14, 15, 2); }
});
/* one shophouse face: pastel wall, two shuttered windows upstairs */
const faceTex = () => tex(128, 128, g => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128);
  const r = rng(9); for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(0,0,0,${r() * .05})`; g.fillRect(r() * 128, r() * 128, 3, 2); }
  g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 60, 128, 5); g.fillRect(0, 0, 128, 7);
  for (const x of [20, 74]) {
    g.fillStyle = '#f2ead8'; g.fillRect(x - 5, 13, 44, 44); g.beginPath(); g.arc(x + 17, 15, 22, Math.PI, 0); g.fill();
    g.fillStyle = '#35617a'; g.fillRect(x, 18, 34, 36);
    g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 2; for (let y = 22; y < 54; y += 5) { g.beginPath(); g.moveTo(x + 2, y); g.lineTo(x + 15, y); g.moveTo(x + 19, y); g.lineTo(x + 32, y); g.stroke(); }
  }
  g.fillStyle = '#6b4a34'; g.fillRect(12, 74, 104, 54); g.fillStyle = 'rgba(255,220,150,.5)'; g.fillRect(24, 84, 26, 40); g.fillRect(78, 84, 26, 40);
});

function colored(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = col(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
const boxAt = (w, h, d, x, y, z, color) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return colored(g, color); };
function gableAt(w, rise, d, x, y, z) {
  const a = w / 2, b = d / 2;
  const v = [-a, 0, b, a, 0, b, a, rise, 0, -a, 0, b, a, rise, 0, -a, rise, 0, a, 0, -b, -a, 0, -b, -a, rise, 0, a, 0, -b, -a, rise, 0, a, rise, 0];
  const uv = []; for (let i = 0; i < 2; i++) uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals(); g.translate(x, y, z);
  return g;
}

const PASTEL = ['#f3d9a4', '#b9d8cf', '#f2c4b3', '#dfe3ea', '#f6ecd0', '#c9d8a8', '#e7c7de'];
function shophouses(w, sim, base) {
  const r = rng(77), walls = [], roofs = [], plain = [];
  const isRoof = (x, y) => y >= 0 && y < GH && sim.kind[y * GW + x] === GROUND.ROOF;
  const school = (x, y) => x >= 17 && x <= 27 && y >= 33 && y <= 37;
  for (let y = 0; y < GH; y++) {
    if (!(isRoof(2, y) && !isRoof(2, y - 1)) && !(y === 19 || y === 14 || y === 31 || y === 39)) continue;
    if (![14, 19, 31, 39].includes(y)) continue;
    let y1 = y; while (isRoof(2, y1 + 1)) y1++;
    const depth = (y1 - y + 1) * CELL - .6, front = y === 19 || y === 39 || y === 31 ? -1 : 1;
    for (let x = 0; x < GW; x++) {
      if (!isRoof(x, y) || school(x, y)) continue;
      const cx = X(x), cz = (Z(y) + Z(y1)) / 2, g0 = Math.min(base(cx, Z(y)), base(cx, Z(y1)));
      const h = 6.2 + (r() < .25 ? 1.2 : 0), color = PASTEL[(x * 3 + y) % PASTEL.length];
      /* upper floor overhangs: that covered walkway is the five-foot way */
      const body = new THREE.BoxGeometry(CELL - .15, h - 3, depth); body.translate(cx, g0 + 3 + (h - 3) / 2, cz); walls.push(colored(body, color));
      plain.push(boxAt(CELL - .15, 3, depth - 1.7, cx, g0 + 1.5, cz - front * .85, color));
      for (const dx of [-CELL / 2 + .28, CELL / 2 - .28]) plain.push(boxAt(.34, 3, .34, cx + dx, g0 + 1.5, cz + front * (depth / 2 - .25), '#f4efe2'));
      plain.push(boxAt(1.7, 2.3, .12, cx, g0 + 1.15, cz - front * .85 + front * (depth - 1.7) / 2 + front * .05, '#5d3f2c'));
      roofs.push(gableAt(CELL, 2.3, depth + .7, cx, g0 + h, cz));
      plain.push(boxAt(.22, 2.4, depth + .5, cx - CELL / 2 + .1, g0 + h + .5, cz, '#e8e0cf'));
    }
  }
  const add = (list, mat) => { if (!list.length) return; const m = new THREE.Mesh(mergeGeometries(list), mat); m.castShadow = m.receiveShadow = true; w.add(m); list.forEach(g => g.dispose()); };
  add(walls, std({vertexColors: true, map: faceTex(), roughness: .85}));
  add(plain, std({vertexColors: true, roughness: .8}));
  add(roofs, std({map: tileTex(), roughness: .65, side: THREE.DoubleSide}));
}

function school(w, base) {
  const cx = (X(17) + X(27)) / 2, z0 = Z(33) - 2.5, z1 = Z(37) + 2.5, cz = (z0 + z1) / 2, g0 = base(cx, z0);
  const parts = [boxAt(52, 1.0, z1 - z0, cx, g0 + .5, cz, '#c9c2b2'), boxAt(50, 7.4, z1 - z0 - 6, cx, g0 + 4.7, cz + 2.4, '#f4e7c4'), boxAt(52, .4, z1 - z0 - 4.6, cx, g0 + 4.6, cz + 1.9, '#d8cdb2')];
  for (let i = 0; i < 4; i++) parts.push(boxAt(12, .25 * (i + 1), .55, cx, g0 + .125 * (i + 1) - .05, z0 - 2.2 + i * .55, '#9d9688'));
  for (let x = -22; x <= 22; x += 5.5) { parts.push(boxAt(.4, 7.2, .4, cx + x, g0 + 4.6, z0 + 1, '#fbf6ea')); parts.push(boxAt(2.6, 1.9, .15, cx + x + 2.7, g0 + 3, z0 + 5.45, '#41667f')); parts.push(boxAt(2.6, 1.9, .15, cx + x + 2.7, g0 + 6.4, z0 + 5.45, '#41667f')); }
  const m = new THREE.Mesh(mergeGeometries(parts), std({vertexColors: true})); m.castShadow = m.receiveShadow = true; w.add(m); parts.forEach(g => g.dispose());
  const roof = new THREE.Mesh(gableAt(52, 3.4, z1 - z0 - 3.6, cx, g0 + 8.4, cz + 2), std({map: tileTex(), side: THREE.DoubleSide, roughness: .65})); roof.castShadow = true; w.add(roof);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, 9, 8), std({color: '#d9dde2', metalness: .7, roughness: .3})); pole.position.set(cx + 29, g0 + 4.5, z0); w.add(pole);
  return {cx, g0, z0};
}

function mangroves(w, base) {
  const r = rng(31), spots = scatter(150, r, {x0: -100, x1: 100, z0: Z(44) + 4, z1: Z(47), gap: 2.6, height: base, ok: (x) => Math.abs(x - 6) > 14, s: [.32, .55]});
  w.forest(spots, 'broad');
  const root = new THREE.CylinderGeometry(.09, .13, 2.2, 5); root.translate(0, .9, 0);
  const inst = new THREE.InstancedMesh(root, std({color: '#5b4634'}), spots.length * 5);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  spots.forEach((s, i) => { for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; e.set(Math.sin(a) * .55, 0, Math.cos(a) * .55); q.setFromEuler(e); m.compose(V3(s.x - Math.cos(a) * .7, s.y - .4, s.z + Math.sin(a) * .7), q, V3(1, 1, 1)); inst.setMatrixAt(i * 5 + k, m); } });
  inst.castShadow = true; w.add(inst);
}

function ferry(w) {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(30, 4, 10), std({color: '#f2f4f6', roughness: .5})); hull.position.y = 2;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(30.4, 1.1, 10.4), std({color: '#d8a31b'})); stripe.position.y = 1.2;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(18, 3.4, 8), std({color: '#2f7fae', roughness: .4})); deck.position.y = 5.7;
  const top = new THREE.Mesh(new THREE.BoxGeometry(8, 2.4, 6), std({color: '#f2f4f6'})); top.position.y = 8.6;
  g.add(hull, stripe, deck, top); g.position.set(-60, -2, 230); w.add(g);
  return g;
}

/* ---------- the town ---------- */
export const floodTown = {
  id: 'floodtown', dur: 60, minutes: true,
  view: {yaw: .22, pitch: .62, dist: 245, target: [0, 0, 8], min: 45, max: 460},
  views: {
    aerial: {yaw: .22, pitch: .62, dist: 245, target: [0, 0, 8], min: 45, max: 460},
    roof: {yaw: -.5, pitch: .2, dist: 120, target: [10, 8, 5], min: 30, max: 460},
    gauge: {yaw: .12, pitch: .36, dist: 46, target: [X(GAUGE.x), 6, Z(GAUGE.y) + 2], min: 20, max: 460},
    street: {yaw: 1.25, pitch: .2, dist: 85, target: [-5, 5, Z(29)], min: 25, max: 460},
    A: {yaw: .1, pitch: .5, dist: 100, target: [0, 6, Z(17)], min: 45, max: 460},
    B: {yaw: .1, pitch: .5, dist: 100, target: [0, 4, Z(29)], min: 45, max: 460},
    C: {yaw: .1, pitch: .5, dist: 100, target: [0, 3, Z(43)], min: 45, max: 460}
  },
  level: {name: ['降雨', 'Rain'], def: 0, list: ['—']},
  stages: [[0, '雨开始下，地面吸掉一部分。', 'Rain starts; the ground soaks up some.'], [12, '雨水顺坡流向低处的排水沟。', 'Water runs downhill into the drains.'], [30, '进水比排水快，沟渐渐满了。', 'Water arrives faster than drains carry it away.'], [42, '雨势减弱，积水慢慢退去。', 'The rain eases and the water slowly falls.']],
  build(w, L, opts) {
    const sim = opts.sim, r = w.r, base = baseAt(sim);
    w.env({top: '#56708a', horizon: '#b9c8d4', cloud: '#cfd8df', shade: '#56636f', cover: .82, fog: .0011, sun: 1.5, hemi: 1.5, sunPos: [-.5, .55, .6], shadow: 180, wind: .02});
    /* ground */
    const seg = w.quality === 'high' ? 420 : 250, size = 300;
    const gw = GW * CELL + 40, gd = GH * CELL + 10;
    const geo = new THREE.PlaneGeometry(gw, gd, Math.round(seg * gw / size / 1.2), Math.round(seg * gd / size)); geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position, colors = new Float32Array(p.count * 3), C = c => col(c);
    const road = C('#565a60'), verge = C('#9a958a'), grass = C('#5f8a41'), grass2 = C('#77984c'), earth = C('#9b8763'), drain = C('#a7a399'), mud = C('#6f6149'), hill = C('#4c7236'), pave = C('#8d8f93');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), k = kindAt(sim, x, z), n = fbm(x * .06, z * .06, 4);
      let y = base(x, z), c;
      if (k === GROUND.ROAD) c = (z > Z(18) && z < Z(27) && Math.abs(x) < 56 && sim.opts.paved ? pave : road);
      else if (k === GROUND.ROOF) c = verge;
      else if (k === GROUND.COMMON) c = n > .52 ? grass2 : grass;
      else if (k === GROUND.HILL) c = n > .5 ? hill : grass;
      else if (k === GROUND.RIVER) c = mud;
      else if (k === GROUND.BANK) c = mud;
      else if (k === GROUND.DRAIN) c = verge;
      else c = n > .55 ? earth : grass2;
      if (inChannel(z) !== undefined && Math.abs(x) < GW * CELL / 2) { y -= DRAIN_DEPTH * EX; c = drain; }
      if (Math.abs(x) > GW * CELL / 2) { c = hill; y = Math.max(y, base(Math.sign(x) * (GW * CELL / 2 - 3), z)) + (Math.abs(x) - GW * CELL / 2) * .08; }
      p.setY(i, y);
      const shade = .86 + noise(x * .9, z * .9) * .28;
      colors[i * 3] = c.r * shade; colors[i * 3 + 1] = c.g * shade; colors[i * 3 + 2] = c.b * shade;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3)); geo.computeVertexNormals();
    const ground = new THREE.Mesh(geo, std({vertexColors: true, roughness: .95})); ground.receiveShadow = true; w.add(ground);
    /* kerbs, road markings, steps of drain covers */
    const marks = [];
    for (const s of STREETS) for (let x = -95; x <= 95; x += 9) marks.push(boxAt(4, .06, .28, x, base(x, Z(s.row) - CELL / 2) + .08, Z(s.row) - CELL / 2, '#e8e4cf'));
    for (const s of STREETS) for (let x = -97; x <= 97; x += 2.5) for (const side of [-1, 1]) marks.push(boxAt(2.4, .34, .3, x, base(x, Z(s.row + 1) + side * CHANNEL / 2) + .02, Z(s.row + 1) + side * (CHANNEL / 2 + .15), '#d9d5c9'));
    { const m = new THREE.Mesh(mergeGeometries(marks), std({vertexColors: true})); m.receiveShadow = true; w.add(m); marks.forEach(g => g.dispose()); }
    shophouses(w, sim, base);
    const sch = school(w, base);
    mangroves(w, base);
    w.forest(scatter(w.quality === 'high' ? 650 : w.quality === 'low' ? 240 : 360, r, {x0: -140, x1: 140, z0: -165, z1: Z(11), gap: 3.4, height: base, s: [.6, 1.05]}), 'broad');
    w.forest(scatter(26, r, {x0: -44, x1: 56, z0: Z(21), z1: Z(26), gap: 9, height: base, ok: () => !sim.opts.paved, s: [.7, 1]}), 'broad');
    w.forest([[-92, Z(29) - 7], [70, Z(17) - 6], [-40, Z(43) - 6], [46, Z(43) - 6], [-70, Z(12)]].map(([x, z]) => ({x, z, y: base(x, z), s: .9})), 'palm');
    /* river, sea and the distant ferry */
    const sea = w.water({size: 900, seg: 160, level: -1.1, amp: .25, deep: '#1b4f63', shallow: '#4f8a85', opacity: .95});
    sea.position.set(0, 0, Z(47) + 450 - 4);
    const boat = ferry(w);
    /* rain gauge on a post and depth gauge by the school steps */
    const gx = X(GAUGE.x), gz = Z(GAUGE.y) + .9, gy = base(gx, gz);
    const depthPost = new THREE.Group();
    for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.6, .2 * EX, .6), std({color: i % 2 ? '#f6f3ea' : '#d9551f'})); b.position.y = (i + .5) * .2 * EX; depthPost.add(b); }
    depthPost.position.set(gx + 3, gy, gz); w.add(depthPost);
    const rg = new THREE.Group();
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(.7, .7, 2.6, 20, 1, true), new THREE.MeshStandardMaterial({color: '#cfe4f2', transparent: true, opacity: .45, side: THREE.DoubleSide, roughness: .1})); cup.position.y = 2.7;
    const fill = new THREE.Mesh(new THREE.CylinderGeometry(.66, .66, 1, 20), new THREE.MeshStandardMaterial({color: '#3f8fd0', roughness: .2})); fill.position.y = 1.4;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, 1.4, 8), std({color: '#606a75'})); post.position.y = .7;
    rg.add(cup, fill, post); rg.position.set(gx - 4, gy, Z(31) - .5); w.add(rg);
    /* water surface from the model: corners of every cell */
    const nx = GW + 1, ny = GH + 1;
    const wg = new THREE.BufferGeometry(), wp = new Float32Array(nx * ny * 3), wc = new Float32Array(nx * ny * 4), idx = [];
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const a = y * nx + x; idx.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1); }
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { wp[(y * nx + x) * 3] = (x - GW / 2) * CELL; wp[(y * nx + x) * 3 + 2] = (y - GH / 2) * CELL; }
    wg.setAttribute('position', new THREE.BufferAttribute(wp, 3)); wg.setAttribute('color', new THREE.BufferAttribute(wc, 4)); wg.setIndex(idx);
    const water = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({vertexColors: true, transparent: true, roughness: .07, metalness: .25, depthWrite: false}));
    water.renderOrder = 3; water.frustumCulled = false; w.add(water);
    /* narrow water inside the drains */
    const strips = [];
    for (const row of drainRows) for (let x = 0; x < GW; x++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(CELL, CHANNEL), new THREE.MeshStandardMaterial({color: '#4c7f99', roughness: .1, metalness: .3, transparent: true, opacity: .93}));
      m.rotation.x = -Math.PI / 2; m.position.set(X(x), 0, Z(row)); w.add(m); strips.push({m, i: row * GW + x});
    }
    /* blockage: litter and leaves at the drains */
    if (sim.opts.blocked) {
      const junk = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.42), std({color: '#8c6f35'}), 200), m = new THREE.Matrix4();
      for (let i = 0; i < 200; i++) { const row = drainRows[i % 3], x = r.range(-55, 55), z = Z(row) + r.range(-.6, .6); m.makeScale(r.range(.7, 1.6), r.range(.5, 1.2), r.range(.7, 1.4)); m.setPosition(x, base(x, z) - DRAIN_DEPTH * EX + .35, z); junk.setMatrixAt(i, m); junk.setColorAt(i, col(r.pick(['#8c6f35', '#53602e', '#b8b4a8', '#2f5e8a', '#6b4a30']))); }
      w.add(junk);
    }
    const rain = w.fall(3800, {color: '#e4eef8', opacity: .4, box: 210, high: 80, streak: 3.4});
    const spray = w.puffs(300);
    const clouds = w.puffs(150);
    for (let i = 0; i < 80; i++) clouds.emit({x: r.range(-170, 170), y: r.range(108, 135), z: r.range(-210, 60), life: 1e9, s0: r.range(40, 72), s1: r.range(40, 72), a: .5, color: col('#8e9aa8').multiplyScalar(r.range(.8, 1.15)), drag: 0, spin: .03, fadeIn: 1e-9});
    const labels = STREETS.map(s => w.label(V3(X(3), base(X(3), Z(s.row)) + 7, Z(s.row)), [`${s.id} · ${s.name[0]}`, `${s.id} · ${s.name[1]}`], 'street'));
    w.label(V3(sch.cx, sch.g0 + 14, sch.z0 + 8), ['学校', 'School']);
    w.label(V3(gx - 4, gy + 6, Z(31) - .5), ['雨量计', 'Rain gauge'], 'small');
    const shallow = col('#b39c6c'), mid = col('#8a7a55'), deep = col('#3c5f7a'), tmp = new THREE.Color();
    const surf = new Float32Array(GW * GH), dep = new Float32Array(GW * GH);
    let frameNow = null;
    const state = {t: 0};
    const showFrame = t => {
      const f = sim.frames, k = clamp(t * 2, 0, f.length - 1), a = f[Math.floor(k)], b = f[Math.min(f.length - 1, Math.floor(k) + 1)], u = k - Math.floor(k);
      frameNow = a;
      for (let i = 0; i < GW * GH; i++) {
        let d = lerp(a.depth[i], b.depth[i], u);
        if (sim.kind[i] === GROUND.DRAIN) d -= DRAIN_DEPTH;
        else if (sim.kind[i] === GROUND.ROOF || sim.kind[i] === GROUND.HILL) d = 0;
        dep[i] = d > .008 ? d : 0;
        surf[i] = (sim.z[i] + (sim.kind[i] === GROUND.DRAIN ? DRAIN_DEPTH : 0) + Math.max(0, d)) * EX;
      }
      for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
        let s = 0, d = 0, n = 0, low = 1e9;
        for (let q = 0; q < 4; q++) {
          const cx = x - (q & 1), cy = y - (q >> 1);
          if (cx < 0 || cy < 0 || cx >= GW || cy >= GH) continue;
          const i = cy * GW + cx; low = Math.min(low, surf[i]);
          if (dep[i] > 0) { s += surf[i]; d += dep[i]; n++; }
        }
        const j = y * nx + x, depth = n ? d / n : 0;
        wp[j * 3 + 1] = n ? s / n + .06 : (low > 1e8 ? 0 : low) - .4;
        tmp.copy(shallow).lerp(mid, smooth(.02, .15, depth)).lerp(deep, smooth(.12, .55, depth));
        wc[j * 4] = tmp.r; wc[j * 4 + 1] = tmp.g; wc[j * 4 + 2] = tmp.b;
        wc[j * 4 + 3] = n ? clamp(.3 + depth * 3.2, 0, .9) * (n / 4) ** .5 : 0;
      }
      wg.attributes.position.needsUpdate = true; wg.attributes.color.needsUpdate = true; wg.computeVertexNormals();
      for (const s of strips) {
        const raw = lerp(a.depth[s.i], b.depth[s.i], u), fillD = Math.min(raw, DRAIN_DEPTH);
        s.m.visible = fillD > .02;
        s.m.position.y = (sim.z[s.i] + fillD) * EX + .02;
      }
    };
    let emitAcc = 0;
    return {
      floor: base,
      update(t, dt, raw) {
        state.t = t;
        showFrame(t);
        const rate = rainAt(t, sim.opts.rain), wet = smooth(0, 12, t);
        ground.material.roughness = lerp(.95, .48, wet); ground.material.color.setScalar(lerp(1.08, .82, wet));
        rain.mesh.visible = rate > 0;
        rain.mesh.material.opacity = w.stage.calm ? .2 : clamp(.12 + rate / 260, 0, .6);
        fill.scale.y = .05 + clamp(sim.frames[Math.min(sim.frames.length - 1, Math.floor(t * 2))].ledger.rain / 4700) * 2.3; fill.position.y = 1.4 + fill.scale.y / 2;
        boat.position.x = -60 + Math.sin((raw || t) * .05) * 25 + t * .6;
        w.sound = {rain: clamp(rate / 120), water: clamp(frameNow.gauge * 2)};
        emitAcc += dt || 0;
        while (emitAcc > .08) {
          emitAcc -= .08;
          const s = strips[Math.floor(r() * strips.length)];
          if (frameNow.depth[s.i] > DRAIN_DEPTH + .03) spray.emit({x: s.m.position.x + r.range(-2, 2), y: base(s.m.position.x, s.m.position.z) + .3, z: s.m.position.z + r.range(-1, 1), vy: r.range(1, 2.4), g: 6, life: .8, s0: .8, s1: 2.6, a: .5, color: col('#e6eef2'), ground: base(s.m.position.x, s.m.position.z) - 1});
        }
      },
      read: t => {
        const f = sim.frames[Math.min(sim.frames.length - 1, Math.round(t * 2))];
        return [['时间', 'Time', `${Math.floor(t)} min`], ['雨强', 'Rain', `${Math.round(rainAt(t, sim.opts.rain))} mm/h`], ['校门水深', 'Depth at school', `${Math.round(f.gauge * 100)} cm`]];
      },
      labels
    };
  }
};

/* ---------- cutaway of the street drain at the school ---------- */
export const drainCut = {
  id: 'draincut', dur: 60, minutes: true,
  view: {yaw: .34, pitch: .2, dist: 17, target: [0, -.4, 0], min: 9, max: 30, minPitch: 0},
  level: {name: ['降雨', 'Rain'], def: 0, list: ['—']},
  stages: [[0, '剖开的排水沟：沟口有限，只能排走这么多。', 'The drain cut open: its outlet can only carry so much.']],
  build(w, L, opts) {
    const sim = opts.sim, r = w.r, i = (GAUGE.y + 1) * GW + GAUGE.x, road = GAUGE.y * GW + GAUGE.x;
    w.env({top: '#6d87a0', horizon: '#dbe4ea', cover: .7, fog: 0, sun: 1.8, hemi: 1.6, sunPos: [.4, .7, .6], shadow: 20});
    const k = 2.6, depth = DRAIN_DEPTH * k;
    const box = (bw, bh, bd, x, y, z, color, o = {}) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), std({color, ...o})); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; w.add(m); return m; };
    box(5.6, .35, 5, -4.1, -.18, 0, '#4d5158'); box(5.6, 2.4, 5, -4.1, -1.55, 0, '#8a7350');
    box(3.6, .35, 5, 3.3, -.18, 0, '#b9b4a8'); box(3.6, 2.4, 5, 3.3, -1.55, 0, '#8a7350');
    box(.3, depth, 5, -1.15, -depth / 2, 0, '#c9c5b8'); box(.3, depth, 5, 1.35, -depth / 2, 0, '#c9c5b8');
    box(2.8, .3, 5, .1, -depth - .15, 0, '#b5b1a4'); box(2.8, 2.4 - depth, 5, .1, -depth - .3 - (2.4 - depth) / 2, 0, '#7d6745');
    /* shophouse front beside it */
    box(.5, 4, 5, 5.3, 2, 0, '#f3d9a4'); box(2.2, .2, 5, 4.2, 4, 0, '#b5593a'); box(.25, 4, .25, 3.3, 2, 1.8, '#f4efe2');
    /* outlet at the far end, sized by capacity */
    const pipe = new THREE.Mesh(new THREE.CircleGeometry(.55, 28), new THREE.MeshBasicMaterial({color: '#20160e'})); pipe.position.set(.1, -depth + .62, -2.49); w.add(pipe);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.6, .1, 10, 30), std({color: '#8b8f96', metalness: .6})); ring.position.copy(pipe.position); w.add(ring);
    if (sim.opts.blocked) for (let n = 0; n < 60; n++) { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r.range(.1, .26)), std({color: r.pick(['#8c6f35', '#53602e', '#b8b4a8', '#2f5e8a'])})); m.position.set(.1 + r.range(-.75, .75), -depth + r.range(.08, .95), -2.35 + r.range(0, .5)); w.add(m); }
    const water = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1, 4.96), new THREE.MeshStandardMaterial({color: '#3f7f9e', transparent: true, opacity: .78, roughness: .08, metalness: .25}));
    water.position.set(.1, -depth, 0); w.add(water);
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(11, 1, 4.96), water.material); w.add(sheet);
    const flow = w.puffs(200), rain = w.fall(500, {color: '#dce8f4', opacity: .5, box: 16, high: 9, streak: .7});
    w.label(V3(.1, -depth + 1.5, -2.4), sim.opts.blocked ? ['出口堵住了', 'Outlet blocked'] : ['出水口', 'Outlet']);
    w.label(V3(-3.6, .6, 1.5), ['马路', 'Road']);
    w.label(V3(1.35, .4, 2.5), ['路缘', 'Kerb']);
    let acc = 0;
    return {
      floor: () => -20,
      update(t, dt) {
        const f = sim.frames, q = clamp(t * 2, 0, f.length - 1), a = f[Math.floor(q)], b = f[Math.min(f.length - 1, Math.floor(q) + 1)], u = q - Math.floor(q);
        const d = lerp(a.depth[i], b.depth[i], u), inside = Math.min(d, DRAIN_DEPTH) * k;
        water.visible = inside > .01; water.scale.y = Math.max(.01, inside); water.position.y = -depth + inside / 2;
        const over = Math.max(0, lerp(a.depth[road], b.depth[road], u)) * k;
        sheet.visible = over > .02; sheet.scale.y = Math.max(.01, over); sheet.position.set(-1.4, over / 2 + .01, 0);
        rain.mesh.material.opacity = clamp(.15 + rainAt(t, sim.opts.rain) / 240, 0, .65);
        w.sound = {rain: clamp(rainAt(t, sim.opts.rain) / 120), water: clamp(inside / depth)};
        acc += dt || 0;
        while (acc > .06) { acc -= .06; if (inside > .3 && r() < (sim.opts.blocked ? .15 : .9)) flow.emit({x: .1 + r.range(-.3, .3), y: -depth + .4 + r() * .4, z: r.range(1, 2.4), vz: -r.range(2.6, 4), life: 1, s0: .14, s1: .3, a: .75, color: col('#eaf6fb'), ground: -9}); }
      },
      read: t => { const f = sim.frames[Math.min(sim.frames.length - 1, Math.round(t * 2))]; return [['沟内水深', 'In the drain', `${Math.round(Math.min(f.depth[i], DRAIN_DEPTH) * 100)} / ${DRAIN_DEPTH * 100} cm`], ['路面水深', 'On the road', `${Math.round(f.depth[road] * 100)} cm`]]; }
    };
  }
};
