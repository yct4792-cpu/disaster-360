/* Earth: earthquake, volcano, landslide, avalanche, sinkhole. */
import * as THREE from 'three';
import {V3, TAU, clamp, lerp, smooth, fbm, noise, ridge, col, rockTex, strataTex} from './core.js';
import {std, patchy, scatter, town, shatter, dust, cars, crack, section, glowBall} from './scenery.js';
import {road, house} from './props.js';

/* ================= earthquake ================= */
const quakeS = [.1, .24, .5, .8, 1];
export const earthquake = {
  id: 'earthquake', dur: 34,
  view: {yaw: .55, pitch: .3, dist: 170, target: [0, 9, 0]},
  modes: [['real', '街道实景', 'Street view'], ['cut', '地下剖面', 'Underground']],
  level: {name: ['震级', 'Magnitude'], def: 2, list: ['M 5', 'M 6', 'M 7', 'M 8', 'M 9']},
  stages: [[0, '平静的小镇。两块地壳正在地下互相挤压。', 'A quiet town. Deep below, two slabs of crust are pushing against each other.'],
    [4, 'P 波到达：快而弱，像被轻轻撞了一下。', 'P waves arrive: fast and weak, like a gentle bump.'],
    [8, 'S 波和面波到达：左右猛烈摇晃。趴下、掩护、抓牢！', 'S and surface waves arrive: violent side-to-side shaking. Drop, cover, hold on!'],
    [20, '余震：较小的地震继续发生，受损房屋可能倒塌。', 'Aftershocks: smaller quakes follow and can bring down damaged buildings.'],
    [27, '尘埃落定：离开受损建筑，小心煤气泄漏。', 'Dust settles: leave damaged buildings and watch for gas leaks.']],
  build(w, L, o) { return o.mode === 'cut' ? quakeCut(w, L) : quakeStreet(w, L); }
};
function shakeAt(t, s) {
  if (t < 4) return 0;
  if (t < 8) return .08 * (.4 + s);
  if (t < 19) return s * smooth(8, 9.2, t) * (1 - smooth(15.5, 19, t) * .85);
  if (t < 27) return s * (.06 + .45 * Math.exp(-Math.pow((t - 22.5) / 1.1, 2)));
  return s * .03 * (1 - smooth(27, 30, t));
}
function quakeStreet(w, L) {
  const s = quakeS[L], r = w.r;
  w.env({fog: .0016, cover: .3, sunPos: [.5, .6, .45], shadow: 130});
  const g = patchy('#6f8a48', '#8a9a55', '#a3987a');
  w.terrain({size: 900, seg: 120, color: (x, z) => (Math.abs(x) < 82 && Math.abs(z) < 62 ? g(x * 2, z * 2).clone().lerp(col('#b7b0a2'), .45) : g(x, z))});
  for (const z of [-30, 14, 50]) w.add(road(-150, z, 150, z, 8));
  for (const x of [-38, 36]) w.add(road(x, -100, x, 100, 7));
  const spots = [{x: -18, z: -48, h: 34}, {x: 8, z: -52, h: 26}, {x: 60, z: -12, h: 30}, {x: -62, z: -8, h: 22}, {x: 58, z: -48, h: 18}];
  for (const z of [-12, 0, 30]) for (const x of [-20, -2, 16]) spots.push({x, z: z + r.range(-2, 2)});
  for (const z of [-10, 30]) for (const x of [-56, 54, 68]) spots.push({x: x + r.range(-2, 2), z});
  for (let x = -62; x <= 66; x += 16) spots.push({x, z: 64 + r.range(-2, 2)});
  const bs = town(w, spots, {towers: 5});
  const chance = [0, .06, .28, .6, .86][L];
  bs.forEach(b => { b.fails = b.v < chance * (b.type === 'tower' ? .9 : 1); b.at = 9.5 + r() * (L > 2 ? 7 : 13); });
  const forest = w.forest(scatter(110, r, {x0: -180, x1: 180, z0: -160, z1: 160, ok: (x, z) => Math.abs(x) > 82 || Math.abs(z) > 74 || (Math.abs(z - 40) < 3 && Math.abs(x) < 70), gap: 6}));
  const cs = cars(w, [[-28, -27.8], [6, 16.2], [24, -32, Math.PI], [48, 12, Math.PI], [-38, 30, Math.PI / 2], [36, -60, Math.PI / 2]]);
  const debris = w.debris(1600), p = w.puffs(900);
  const cracks = L < 2 ? [] : [crack(w, [V3(-95, 0, 46), V3(-42, 0, 22), V3(-10, 0, 14), V3(30, 0, 2), V3(95, 0, -22)], (L - 1) * 1.1), crack(w, [V3(-10, 0, 14), V3(-6, 0, -14), V3(12, 0, -36)], (L - 1) * .6)];
  let nextBoom = 4;
  return {
    update(t, dt, raw) {
      const k = shakeAt(t, s), jit = t > 4 && t < 8 ? 1 : 0;
      w.shake = k * (jit ? 1.4 : 1.25);
      w.sound = {rumble: clamp(k * 1.6 + (t > 4 && t < 8 ? .3 : 0)), wind: .1};
      if (t >= nextBoom && t < 20) { w.boom(.3 + s * .7, {freq: 60, dur: 1.8}); nextBoom += 3.4; }
      const tt = raw || t;
      for (const b of bs) {
        if (b.down) continue;
        const sway = k * (b.type === 'tower' ? .03 : .018);
        b.g.rotation.z = Math.sin(tt * (b.type === 'tower' ? 7 : 12) + b.phase) * sway;
        b.g.position.x = b.x + Math.sin(tt * 19 + b.phase) * k * .35;
        if (b.fails && t > b.at) {
          const q = (t - b.at) / 1.7;
          if (!b.started) { b.started = true; dust(p, r, b.x, 1, b.z, {n: 8, size: 6, spread: b.w}); w.boom(.5, {freq: 120, dur: 1.4}); }
          if (b.type === 'tower') {
            b.g.scale.y = Math.max(.12, 1 - q * q);
            b.g.rotation.z += q * .1 * (b.phase > 3 ? 1 : -1);
            if (r() < dt * 30) debris.add({x: b.x + r.range(-.6, .6) * b.w, y: b.h * b.g.scale.y, z: b.z + r.range(-.6, .6) * b.d, sx: r.range(.5, 2.4), sy: .3, sz: r.range(.5, 1.6), vx: r.range(-6, 6), vz: r.range(-6, 6), color: b.wall});
            if (r() < dt * 14) dust(p, r, b.x, 1.5, b.z, {n: 3, size: 8, spread: b.w * 1.4});
          } else { b.g.scale.y = Math.max(.2, 1 - q * q * .8); b.g.rotation.x = q * q * .2 * (b.phase > 3 ? 1 : -1); }
          if (q >= 1) { shatter(b, debris, r, {spread: 3.5}); dust(p, r, b.x, 1.5, b.z, {n: b.type === 'tower' ? 34 : 16, size: b.type === 'tower' ? 11 : 6, spread: b.w * 1.4, life: 9}); }
        }
      }
      if (k > .1) forest.sway(tt, k * .25, Math.PI / 2);
      for (const c of cs) { c.g.position.x = c.x + Math.sin(tt * 15 + c.z) * k * .25; c.g.position.y = c.y + Math.max(0, Math.sin(tt * 21 + c.x)) * k * .35; }
      cracks.forEach((c, i) => c.set(smooth(9 + i * 2, 15 + i * 2, t) * (.8 + .2 * smooth(21, 23, t))));
    },
    read: t => [['震动强度', 'Shaking', t < 4 ? '—' : (shakeAt(t, s) > .6 ? ['极强', 'Extreme'] : shakeAt(t, s) > .3 ? ['很强', 'Very strong'] : shakeAt(t, s) > .12 ? ['中等', 'Moderate'] : ['轻微', 'Light'])], ['释放能量（相对 M5）', 'Energy vs M5', '×' + Number(Math.pow(31.6, L).toPrecision(2)).toLocaleString('en')]]
  };
}
function quakeCut(w, L) {
  const s = quakeS[L], r = w.r;
  w.env({fog: .0006, cover: .25, shadow: 150, sunPos: [.3, .7, .65], hemi: 1.7});
  w.stage.renderer.localClippingEnabled = true;
  const faultX = y => y * -.55 + 6;
  const half = side => {
    const shape = new THREE.Shape();
    if (side < 0) { shape.moveTo(-110, -95); shape.lineTo(faultX(-95), -95); shape.lineTo(faultX(0), 0); shape.lineTo(-110, 0); }
    else { shape.moveTo(faultX(-95), -95); shape.lineTo(110, -95); shape.lineTo(110, 0); shape.lineTo(faultX(0), 0); }
    const tex = strataTex().clone(); tex.needsUpdate = true; tex.repeat.set(1 / 130, 1 / 101); tex.offset.set(side < 0 ? 0 : .37, .94);
    const g = new THREE.ExtrudeGeometry(shape, {depth: 46, bevelEnabled: false}); g.translate(0, 0, -46);
    const grp = new THREE.Group();
    grp.add(new THREE.Mesh(g, std({map: tex})));
    const x0 = side < 0 ? -110 : faultX(0), x1 = side < 0 ? faultX(0) : 110;
    const top = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 1, 46), std({color: '#6b8f45'})); top.position.set((x0 + x1) / 2, .4, -23); top.receiveShadow = true;
    grp.add(top);
    w.add(grp);
    return grp;
  };
  const A = half(-1), B = half(1);
  const bs = [];
  for (const x of [-80, -58, -38, -18, 26, 46, 68, 90]) { const h = house(r, {w: 9, d: 8, h: r.range(4, 9)}); h.position.set(x, .9, r.range(-30, -10)); (x < 0 ? A : B).add(h); bs.push({g: h, x, phase: r() * TAU, fail: r() < [0, .1, .35, .6, .85][L]}); }
  const focusY = -52, focus = V3(faultX(focusY), focusY, 1);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.4, Math.hypot(95, 95 * .55)), new THREE.MeshBasicMaterial({color: col('#ff4a2a').multiplyScalar(1.4)}));
  fl.position.set(faultX(-47.5), -47.5, .6); fl.rotation.z = Math.atan2(95 * .55, 95); w.add(fl);
  const star = glowBall(w, focus, 2.6, '#ffd23f', 3);
  const planes = [new THREE.Plane(V3(0, -1, 0), .5), new THREE.Plane(V3(0, 1, 0), 95), new THREE.Plane(V3(1, 0, 0), 110), new THREE.Plane(V3(-1, 0, 0), 110)];
  const rings = [];
  const ringM = c => new THREE.MeshBasicMaterial({color: c, transparent: true, depthWrite: false, clippingPlanes: planes, side: THREE.DoubleSide});
  for (let i = 0; i < 14; i++) { const p = i % 2 === 0; const m = new THREE.Mesh(new THREE.RingGeometry(.975, 1, 128), ringM(p ? '#4cc3ff' : '#ff6a3d')); m.position.copy(focus).z = 1.4; m.renderOrder = 4; w.add(m); rings.push({m, born: p ? 4 + i / 2 * 1.5 : 7 + (i - 1) / 2 * 1.5, v: p ? 17 : 10}); }
  w.bloom = {strength: .35, radius: .4, threshold: .95};
  w.label(focus.clone().add(V3(-3, -5, 0)), ['震源', 'Focus']);
  w.label(V3(faultX(0), 14, 0), ['震中', 'Epicentre']);
  w.label(V3(faultX(-78) - 6, -78, 1), ['断层', 'Fault']);
  return {
    view: {yaw: 0, pitch: .12, dist: 250, target: [0, -34, 0], minPitch: 0},
    update(t, dt, raw) {
      const k = shakeAt(t, s), tt = raw || t;
      w.shake = k * .8; w.sound = {rumble: clamp(k * 1.5)};
      const slip = smooth(8, 9.5, t) * (1.2 + L * .9);
      A.position.set(-slip * .48, slip * .88, 0); B.position.set(slip * .48, -slip * .88, 0);
      star.scale.setScalar(1 + (t < 8 ? .25 * Math.sin(tt * 4) * smooth(0, 7, t) : k));
      for (const g of rings) { const age = t - g.born; g.m.visible = age > 0 && age < 9; const R = Math.max(.1, age * g.v); g.m.scale.set(R, R, 1); g.m.material.opacity = clamp(1 - age / 9) * .9; }
      for (const b of bs) { b.g.rotation.z = Math.sin(tt * 11 + b.phase) * k * .06; if (b.fail) { const q = clamp((t - 11 - b.phase * .5) / 2); b.g.rotation.z += q * .7 * (b.phase > 3 ? 1 : -1); b.g.scale.y = 1 - q * .6; } }
    },
    read: t => [['蓝圈', 'Blue rings', ['P 波（纵波）约 6 公里/秒', 'P waves, about 6 km/s']], ['橙圈', 'Orange rings', ['S 波（横波）约 3.5 公里/秒', 'S waves, about 3.5 km/s']]]
  };
}

/* ================= volcano ================= */
const coneH = (x, z) => {
  const r = Math.hypot(x, z);
  let h = 108 * Math.pow(clamp(1 - r / 190), 1.9);
  h *= 1 + (ridge(Math.atan2(z, x) * 5 + 20, r * .012, 4) - .55) * .3 * smooth(8, 50, r) * (1 - smooth(130, 185, r));
  if (r < 17) h -= (1 - r / 17) * (1 - r / 17) * 30;
  return h + (fbm(x * .03, z * .03, 4) - .5) * 5 * smooth(10, 60, r) + smooth(230, 420, r) * fbm(x * .008 + 9, z * .008, 4) * 70;
};
function downhill(a, height, steps = 110, step = 2.3, r) {
  let x = Math.sin(a) * 16, z = Math.cos(a) * 16;
  const pts = [V3(Math.sin(a) * 8, height(Math.sin(a) * 8, Math.cos(a) * 8) + 2, Math.cos(a) * 8)];
  let dx = Math.sin(a), dz = Math.cos(a);
  for (let i = 0; i < steps; i++) {
    const gx = height(x + 2, z) - height(x - 2, z), gz = height(x, z + 2) - height(x, z - 2), l = Math.hypot(gx, gz) || 1;
    dx = dx * .65 - gx / l * .35 + r.range(-.13, .13); dz = dz * .65 - gz / l * .35 + r.range(-.13, .13);
    const n = Math.hypot(dx, dz) || 1; dx /= n; dz /= n;
    x += dx * step; z += dz * step;
    pts.push(V3(x, height(x, z) + .7, z));
  }
  return pts;
}
export function lavaMaterial() {
  return new THREE.ShaderMaterial({transparent: true, uniforms: {time: {value: 0}, front: {value: 0}, heat: {value: 1}},
    vertexShader: `varying vec2 v; void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float time,front,heat; varying vec2 v;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){ if(v.x>front) discard; vec2 q=vec2(v.x*46.-time*1.3,v.y*3.5); float c=n(q)*.6+n(q*2.7+3.)*.4;
  float edge=1.-abs(v.y*2.-1.); float age=(front-v.x);
  float glow=smoothstep(.62,.3,c+age*.35-edge*.12)+smoothstep(.07,0.,front-v.x)*.8;
  vec3 crust=vec3(.035,.022,.02)+n(q*6.)*.03;
  vec3 hot=mix(vec3(1.2,.12,.01),vec3(4.5,1.6,.2),smoothstep(.35,1.,glow*edge+(.25-age)*1.2));
  vec3 col=mix(crust,hot*heat,clamp(glow,0.,1.));
  gl_FragColor=vec4(col,smoothstep(0.,.16,edge));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`});
}
function ribbon(pts, width) {
  const pos = [], uv = [], idx = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, wd = width * (.55 + i / n * .9);
    for (const s of [-1, 0, 1]) { pos.push(pts[i].x - dz / l * wd * s, pts[i].y + (s ? 0 : .9), pts[i].z + dx / l * wd * s); uv.push(i / (n - 1), (s + 1) / 2); }
    if (i < n - 1) { const k = i * 3; idx.push(k, k + 1, k + 3, k + 1, k + 4, k + 3, k + 1, k + 2, k + 4, k + 2, k + 5, k + 4); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
export const volcano = {
  id: 'volcano', dur: 40,
  view: {yaw: .5, pitch: .17, dist: 380, target: [0, 80, 0]},
  modes: [['real', '火山实景', 'Eruption'], ['cut', '内部剖面', 'Inside']],
  level: {name: ['喷发规模 VEI', 'Eruption size (VEI)'], def: 2, list: ['VEI 1', 'VEI 3', 'VEI 5', 'VEI 7']},
  stages: [[0, '休眠中的火山。岩浆在地下几公里处慢慢聚集。', 'A sleeping volcano. Magma is slowly collecting a few kilometres down.'],
    [5, '前兆：小地震、冒气、山体微微鼓起。', 'Warning signs: small quakes, steam and a slight bulge.'],
    [10, '喷发！气体膨胀，把岩浆炸成火山灰和火山弹。', 'Eruption! Expanding gas blasts magma into ash and lava bombs.'],
    [19, '熔岩沿山谷流下；大喷发会出现火山碎屑流，速度超过每小时 100 公里。', 'Lava runs down the gullies; big eruptions send pyroclastic flows faster than 100 km/h.'],
    [30, '火山灰蔽日，落灰压垮屋顶、污染水源。', 'Ash blocks the sun; falling ash crushes roofs and fouls water.']],
  build(w, L, o) { return o.mode === 'cut' ? volcanoCut(w, L) : volcanoReal(w, L); }
};
function volcanoReal(w, L) {
  const r = w.r, big = [0, .35, .7, 1][L];
  const green = patchy('#3f5e2e', '#55702f', '#6c6a3d', .03), rock = patchy('#4a403a', '#5f524a', '#3a3230', .05);
  w.env({fog: .0007, shadow: 220, sunPos: [-.6, .5, .5]});
  w.terrain({size: 1100, seg: 260, height: coneH, color: (x, z, h) => green(x, z).clone().lerp(rock(x, z), smooth(28, 52, h + fbm(x * .05, z * .05) * 24 - 12) * (1 - smooth(230, 300, Math.hypot(x, z)))), repeat: 90, normal: 1.1});
  const houses = scatter(26, r, {x0: -40, x1: 90, z0: 150, z1: 215, gap: 14, height: coneH}).map(p => ({x: p.x, z: p.z}));
  const bs = town(w, houses, {height: coneH});
  w.forest(scatter(650, r, {x0: -260, x1: 260, z0: -260, z1: 260, ok: (x, z) => { const d = Math.hypot(x, z); return d > 105 && d < 260 && !(x > -55 && x < 105 && z > 138 && z < 230); }, gap: 4, height: coneH, s: [1, 1.6]}), 'broad');
  const lm = lavaMaterial(), lavas = [];
  const dirs = L === 0 ? [.15, -.55, 1.2] : L === 1 ? [.2, -.7] : [.35];
  for (const a of dirs) { const m = new THREE.Mesh(ribbon(downhill(a, coneH, L === 0 ? 68 : 52, 2.4, r), L === 0 ? 4.5 : 3.4), lm); m.renderOrder = 2; w.add(m); lavas.push(m); }
  const vent = V3(0, coneH(0, 0) + 1, 0);
  const lake = new THREE.Mesh(new THREE.CircleGeometry(8, 32), new THREE.MeshBasicMaterial({color: col('#ff6a10').multiplyScalar(2.6)}));
  lake.rotation.x = -Math.PI / 2; lake.position.copy(vent).y += 1.5; w.add(lake);
  const light = new THREE.PointLight('#ff6a20', 0, 240, 1.2); light.position.copy(vent).y += 14; w.add(light);
  const ash = w.puffs(1100), pyro = w.puffs(520), fire = w.puffs(420, {additive: true, soft: false});
  const bombs = w.debris(220, coneH, {geometry: new THREE.IcosahedronGeometry(.8, 0), material: new THREE.MeshBasicMaterial({color: '#ffffff'}), shadow: false});
  const bolt = w.bolt();
  const debris = w.debris(500, coneH);
  const colH = [0, 75, 190, 270][L];
  ash.force = (q, dt) => { if (q.col) { if (q.y > vent.y + colH) { q.vy *= 1 - dt * 1.6; const d = Math.hypot(q.x - 0, q.z) || 1; q.vx += q.x / d * dt * 9 + dt * 3; q.vz += q.z / d * dt * 9; } else q.vy = Math.max(q.vy, 14 + L * 7); q.vx += dt * .7; } };
  pyro.force = (q, dt) => {
    const gx = coneH(q.x + 3, q.z) - coneH(q.x - 3, q.z), gz = coneH(q.x, q.z + 3) - coneH(q.x, q.z - 3);
    q.vx += (-gx * 5 + q.dx * 9) * dt; q.vz += (-gz * 5 + q.dz * 9) * dt;
    const s = q.s0 + (q.s1 - q.s0) * (q.age / q.life);
    q.ground = coneH(q.x, q.z); q.y = q.ground + s * .2 + q.lift; q.vy = 0;
  };
  let acc = 0, flashT = 0, nextBolt = 14;
  const ashC = col('#6f6963'), dark = col('#3f3a37'), steam = col('#d8d5d0');
  return {
    floor: coneH,
    update(t, dt, raw) {
      const erupt = smooth(9.6, 11, t) * (1 - smooth(34, 40, t) * .5), pre = smooth(4, 9, t);
      w.shake = (t > 5 && t < 10 ? .12 * Math.max(0, Math.sin(t * 2.3)) : 0) + (t > 10 && t < 13 ? big * .6 * (1 - smooth(10.5, 13, t)) : 0) + erupt * big * .06;
      w.sound = {rumble: clamp(pre * .3 + erupt * (.4 + big * .6)), wind: .1, fire: erupt * .3};
      if (t > 10 && !this.blew) { this.blew = true; w.boom(1, {freq: 90, dur: 4}); }
      if (t < 1) this.blew = false;
      lm.uniforms.time.value = raw || t;
      lm.uniforms.front.value = smooth(L === 0 ? 8 : 14, L === 0 ? 32 : 38, t);
      light.intensity = (pre * 300 + erupt * 1800) * (1 + .3 * Math.sin((raw || t) * 9));
      lake.visible = t > 6;
      acc += dt;
      while (acc > .05) {
        acc -= .05;
        if (pre > 0 && t < 11 && r() < pre * .35) ash.emit({x: r.range(-7, 7), y: vent.y, z: r.range(-7, 7), vy: r.range(5, 11), vx: 2, life: 7, s0: 5, s1: 26, a: .4, color: steam, drag: .25});
        if (erupt > 0) {
          if (L > 0) for (let i = 0; i < L; i++) { ash.emit({x: r.range(-9, 9), y: vent.y + r() * 6, z: r.range(-9, 9), vx: r.range(-4, 4), vy: 24 + L * 12, vz: r.range(-4, 4), life: 9 + L * 2.5, s0: 9 + L * 2, s1: 36 + L * 17, a: .92 * erupt, color: (r() < .5 ? ashC : dark).clone().multiplyScalar(r.range(.8, 1.2)), drag: .12, spin: .35}); const q = ash.p[ash.p.length - 1]; q.col = true; }
          else if (r() < .35) ash.emit({x: r.range(-5, 5), y: vent.y + 4, z: r.range(-5, 5), vy: r.range(8, 15), vx: 4, life: 8, s0: 7, s1: 32, a: .35, color: steam, drag: .2});
          for (let i = 0; i < (L === 0 ? 3 : 2); i++) fire.emit({x: r.range(-5, 5), y: vent.y, z: r.range(-5, 5), vx: r.range(-9, 9), vy: r.range(20, 48 + L * 8), vz: r.range(-9, 9), g: 26, life: 2.2, s0: 5, s1: 2, a: .9, color: col('#ff8a2a').multiplyScalar(r.range(1.2, 2.8)), drag: .1});
          if (r() < .1 + L * .12) { const sp = 16 + L * 8, a = r() * TAU; bombs.add({x: 0, y: vent.y + 3, z: 0, sx: r.range(.8, 2), sy: r.range(.8, 2), sz: r.range(.8, 2), vx: Math.sin(a) * r() * sp * 1.3, vz: Math.cos(a) * r() * sp * 1.3, vy: r.range(20, 34 + L * 9), color: col('#ff7a1a').multiplyScalar(r.range(1.5, 3))}); }
          if (L >= 2 && t > 19 && t < 33) for (let i = 0; i < 2; i++) {
            const a = .25 + (i ? (L === 3 ? 2.4 : .1) : 0) + r.range(-.22, .22) * (L === 3 ? 2 : 1);
            pyro.emit({x: Math.sin(a) * 18, y: coneH(Math.sin(a) * 18, Math.cos(a) * 18), z: Math.cos(a) * 18, vx: Math.sin(a) * 18, vz: Math.cos(a) * 18, life: r.range(5, 8), s0: 10, s1: 28 + L * 7, a: .95, color: col('#938a82').multiplyScalar(r.range(.75, 1.15)), drag: .35, spin: .7});
            const q = pyro.p[pyro.p.length - 1]; q.dx = Math.sin(a); q.dz = Math.cos(a); q.lift = r.range(0, 9);
          }
        }
      }
      for (const b of bs) if (!b.down && ((L >= 2 && t > 25.5 && pyro.p.some(q => Math.abs(q.x - b.x) < 9 && Math.abs(q.z - b.z) < 9)) || (L === 3 && t > 28 + b.v * 8))) { shatter(b, debris, r, {vz: 4, spread: 3, pieces: 24}); }
      if (L >= 2 && erupt > .5 && t > nextBolt && t < 36) { nextBolt = t + r.range(.8, 2.8); const h = vent.y + colH * r.range(.45, .95); bolt.strike(V3(r.range(-30, 30), h + 40, r.range(-10, 30)), V3(r.range(-50, 50), h - 30, r.range(-20, 40))); w.boom(.45, {freq: 130, dur: 2, delay: .7}); }
      w.flash = bolt.update(dt) * .35;
      const gloom = erupt * big * smooth(12, 26, t);
      w.env({fog: .0007 + gloom * .0007, shadow: 220, sunPos: [-.6, .5, .5], sun: 2.4 - gloom * 1.6, hemi: 1.2 - gloom * .5, top: '#3f7fcf', horizon: gloom > .5 ? '#8f847c' : gloom > .2 ? '#b0aca9' : '#c3dbf0', cover: .3 + gloom * .5, cloud: gloom > .3 ? '#8a807a' : '#ffffff', shade: gloom > .3 ? '#453f3d' : '#9fb0c4'});
      w.bloom = {strength: erupt > .05 || t > 8 ? .75 : 0, radius: .55, threshold: .92};
    },
    read: t => [['喷发柱高度（约）', 'Ash column (approx.)', t < 10 ? '—' : [['< 1 公里', '< 1 km'], ['3–15 公里', '3–15 km'], ['> 25 公里', '> 25 km'], ['> 35 公里', '> 35 km']][L]], ['喷出物体积', 'Material thrown out', [['约 1 万立方米以上', 'over 10,000 m³'], ['约 0.01 立方公里以上', 'over 0.01 km³'], ['约 1 立方公里以上', 'over 1 km³'], ['约 100 立方公里以上', 'over 100 km³']][L]]]
  };
}
function volcanoCut(w, L) {
  const r = w.r;
  w.env({fog: .0004, shadow: 180, sunPos: [.3, .7, .65], hemi: 1.6});
  const top = x => { const a = Math.abs(x); let h = 80 * Math.pow(clamp(1 - a / 130), 1.6); if (a < 9) h -= (1 - a / 9) * 12; return h; };
  section(w, {x0: -150, x1: 150, bottom: -115, depth: 40, top, grass: '#4f6b34', seg: 160});
  const flat = (pts, color, z = .5) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({color})); m.position.z = z; w.add(m); return m; };
  const chamber = new THREE.Mesh(new THREE.CircleGeometry(1, 64), lavaMaterial()); chamber.material.uniforms.front.value = 2; chamber.material.uniforms.heat.value = .5; chamber.position.set(0, -78, .7); chamber.scale.set(48, 20, 1); w.add(chamber);
  chamber.material.fragmentShader = chamber.material.fragmentShader.replace('float edge=1.-abs(v.y*2.-1.); float age=(front-v.x);', 'float edge=1.-length(v*2.-1.)*.55; float age=0.;').replace('vec2 q=vec2(v.x*46.-time*1.3,v.y*3.5);', 'vec2 q=vec2(v.x*7.+sin(v.y*9.+time)*.3,v.y*4.-time*.35);').replace('smoothstep(.07,0.,front-v.x)*.8', '.35').replace('smoothstep(0.,.16,edge)', '1.');
  const pipe = flat([[-5.5, -62], [-2.8, 68], [2.8, 68], [5.5, -62]], col('#ff6a14').multiplyScalar(1.7), .8);
  const side = flat([[3, -5], [52, 40], [55, 37], [4, -14]], col('#e8521a').multiplyScalar(1.3), .75);
  const hot = col('#ffd36a').multiplyScalar(2.4);
  const bubbles = [];
  for (let i = 0; i < 90; i++) { const m = new THREE.Mesh(new THREE.CircleGeometry(r.range(.5, 1.5), 12), new THREE.MeshBasicMaterial({color: hot})); m.position.set(0, 0, 1.2); w.add(m); bubbles.push({m, p: r(), x: r.range(-1, 1)}); }
  const ash = w.puffs(600), fire = w.puffs(250, {additive: true, soft: false});
  w.bloom = {strength: .42, radius: .45, threshold: .95};
  w.label(V3(-40, -82, 2), ['岩浆房', 'Magma chamber']);
  w.label(V3(-6, 20, 2), ['火山通道', 'Conduit']);
  w.label(V3(52, 40, 2), ['侧面喷口', 'Side vent']);
  w.label(V3(0, 80, 2), ['火山口', 'Crater']);
  let acc = 0;
  return {
    view: {yaw: 0, pitch: .08, dist: 330, target: [0, 5, 0], minPitch: 0},
    update(t, dt, raw) {
      const tt = raw || t, erupt = smooth(10, 11.5, t), rise = .25 + smooth(0, 10, t) * .75;
      chamber.material.uniforms.time.value = tt;
      chamber.scale.set(48 + smooth(2, 10, t) * 8 - smooth(12, 34, t) * 14, 20 + smooth(2, 10, t) * 4 - smooth(12, 34, t) * 6, 1);
      side.visible = t > 19;
      pipe.visible = t > 3;
      w.shake = t > 10 && t < 13 ? .3 : 0;
      w.sound = {rumble: clamp(.2 + erupt * .6), fire: erupt * .3};
      for (const b of bubbles) { const p = (b.p + tt * (.08 + erupt * .22)) % 1, y = -66 + p * 132 * rise; b.m.position.set(b.x * lerp(4.6, 2.2, p), y, 1.2); b.m.visible = t > 3 && y < 66; b.m.scale.setScalar(.5 + p); }
      acc += dt;
      while (acc > .06) {
        acc -= .06;
        if (t > 5 && t < 10 && r() < .2) ash.emit({x: r.range(-3, 3), y: 68, z: -10, vy: 7, life: 5, s0: 4, s1: 18, a: .35, color: col('#dddad6')});
        if (erupt) {
          ash.emit({x: r.range(-4, 4), y: 72, z: r.range(-16, -4), vx: r.range(-5, 5) + 2, vy: r.range(16, 24 + L * 9), life: 8, s0: 8, s1: 28 + L * 14, a: L ? .9 : .4, color: col('#6a635e').multiplyScalar(r.range(.75, 1.2)), drag: .22});
          fire.emit({x: r.range(-3, 3), y: 70, z: -5, vx: r.range(-14, 14), vy: r.range(16, 40), g: 24, life: 2.4, s0: 4, s1: 1.5, a: 1, color: col('#ff8a2a').multiplyScalar(2.2)});
          if (t > 19) fire.emit({x: 54, y: 40, z: 0, vx: r.range(2, 10), vy: r.range(4, 14), g: 18, life: 1.8, s0: 3, s1: 1, a: 1, color: col('#ff7a22').multiplyScalar(2)});
        }
      }
    },
    read: () => [['岩浆温度', 'Magma temperature', '700–1200 °C'], ['岩浆房深度', 'Chamber depth', ['常在地下数公里', 'often several km down']]]
  };
}

/* ================= landslide and avalanche (a slope that lets go) ================= */
function slopeH(x, z) {
  const up = smooth(20, -190, z);
  let h = up * up * 40 + up * 62;
  h += (fbm(x * .018, z * .018, 4) - .5) * 14 * up + smooth(55, 190, Math.abs(x)) * (14 + up * 30) * fbm(x * .012 + 3, z * .012, 3) * 1.6;
  h -= Math.exp(-x * x / 2600) * 14 * smooth(20, -90, z);
  return h;
}
function slide(w, L, snow) {
  const r = w.r, sizeK = [.55, .8, 1.1][L];
  const green = patchy('#44622f', '#5d7a36', '#7a6c45', .03), white = patchy('#eef3f8', '#dfe8f2', '#ffffff', .03), rockC = col('#6e655c');
  const mudC = col(snow ? '#f4f8fc' : '#6d4a2d'), mud2 = col(snow ? '#d7e2ee' : '#8a6440');
  const base = (x, z, h, sl) => (snow ? white(x, z) : green(x, z)).clone().lerp(rockC, smooth(.2, .42, sl + (snow ? 0 : fbm(x * .1, z * .1) * .15 - .07)));
  if (snow) w.env({top: '#2f6fc4', horizon: '#cfe0f2', cover: .25, fog: .001, sun: 2.3, sunPos: [-.55, .45, .6], shadow: 200, hemiGround: '#aab8c8', hemi: 1.05});
  else w.env({top: '#566675', horizon: '#a8b4bc', cover: .82, cloud: '#aab3bb', shade: '#4f5a66', fog: .0022, sun: 1.3, sunPos: [-.4, .7, .5], shadow: 200, hemi: 1.35});
  const land = w.terrain({size: 800, seg: 220, height: slopeH, color: base, repeat: 70, normal: snow ? .4 : 1});
  const spots = [];
  for (const [x, z] of [[-26, 38], [-6, 34], [15, 40], [34, 34], [-44, 56], [-18, 60], [4, 58], [26, 62], [50, 54], [-32, 82], [8, 86], [40, 84]]) spots.push({x: x + r.range(-2, 2), z: z + r.range(-2, 2)});
  const bs = town(w, spots, {height: slopeH});
  if (snow) bs.forEach(b => { const cap = b.g.userData.top.children[0]; cap.material.color.set('#f2f6fa'); cap.material.map = null; });
  w.add(road(-200, 48, 200, 48, 7, slopeH));
  const inPath = (x, z) => Math.abs(x) < 34 * sizeK + fbm(z * .05, 3) * 10 && z < -10 && z > -150;
  const trees = scatter(snow ? 520 : 700, r, {x0: -190, x1: 190, z0: -210, z1: 140, gap: 5, height: slopeH, ok: (x, z) => !(Math.abs(x) < 64 && z > 22 && z < 100) && !(snow && z < -150), s: snow ? [.8, 1.6] : [.8, 1.35]});
  const forest = w.forest(trees, snow ? 'pine' : 'broad');
  const rocks = w.debris(1100, slopeH, {geometry: new THREE.IcosahedronGeometry(.75, snow ? 1 : 0), material: std({roughness: 1, flatShading: true})});
  const wreck = w.debris(700, slopeH);
  const cloud = w.puffs(900);
  const rain = snow ? w.fall(500, {color: '#ffffff', size: .9, opacity: .7, box: 260, high: 100}) : w.fall(2600, {color: '#c3d2e2', opacity: .35, box: 240, high: 100, streak: 3});
  rain.v.set(snow ? 2 : 3, snow ? -7 : -55, 1);
  const startZ = -135, endZ = [20, 62, 108][L], halfW = 30 * sizeK;
  const frontAt = t => { const k = clamp((t - 10) / (snow ? 9 : 13)); const e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; return lerp(startZ, endZ, e); };
  const headScar = crack(w, [V3(-halfW, 0, startZ + 3), V3(0, 0, startZ - 9), V3(halfW, 0, startZ + 3)], 1.8, slopeH, snow ? '#7f93ab' : '#33200f');
  const widthAt = z => halfW * (.7 + .6 * smooth(startZ, 30, z)) * (.85 + fbm(z * .06, 1) * .35);
  const deposit = (x, z, front, k) => {
    if (z > front || z < startZ) return {d: 0, c: 0};
    const wd = widthAt(z), c = smooth(wd + 4, wd - 6, Math.abs(x));
    if (!c) return {d: 0, c: 0};
    const source = smooth(startZ, startZ + 24, z) * smooth(-55, -90, z), pile = smooth(-55, 10, z) * smooth(front + 2, front - 22, z);
    return {d: c * k * (pile * 9 * sizeK - source * 6 + fbm(x * .15, z * .15) * 1.6), c: c * smooth(front + 1, front - 5, z)};
  };
  let lastPaint = -9, nextRock = 0;
  return {
    floor: slopeH,
    update(t, dt, raw) {
      const front = frontAt(t), moving = t > 10 && t < (snow ? 19.5 : 23.5), k = smooth(10, 14, t);
      rain.amount = snow ? .6 : .35 + smooth(0, 6, t) * .65 - smooth(28, 34, t) * .5;
      headScar.set(smooth(6.5, 10, t));
      w.shake = moving ? .14 * sizeK : 0;
      w.sound = snow ? {wind: .35, rumble: moving ? .9 : 0} : {rain: rain.amount * .9, rumble: moving ? .8 * sizeK : 0, wind: .2};
      if (t > 10 && !this.gone) { this.gone = true; w.boom(.8, {freq: 100, dur: 3}); }
      if (t < 9) this.gone = false;
      if (Math.abs(t - lastPaint) > .22 && t > 9.8 && t < 26) {
        lastPaint = t;
        land.userData.reshape((x, z) => slopeH(x, z) + deposit(x, z, front, k).d);
        land.userData.recolor((x, z, h, sl) => { const c = base(x, z, h, sl), q = deposit(x, z, front, k).c; return q ? c.lerp(fbm(x * .2, z * .06, 3) > .5 ? mudC : mud2, q) : c; });
      }
      if (moving) {
        while (nextRock < (t - 10) * 75 * sizeK && nextRock < 1100) {
          nextRock++;
          const z = front - r() * r() * 55, x = r.range(-1, 1) * widthAt(z) * .8, boulder = r() < .08 ? r.range(2, 4) : r.range(.5, 1.7);
          rocks.add({x, y: slopeH(x, z) + boulder + r() * (snow ? 4 : 7), z, sx: boulder, sy: boulder * r.range(.6, 1), sz: boulder, vx: r.range(-3, 3), vy: r() * 4, vz: (snow ? 24 : 14) * sizeK * r.range(.6, 1.2), color: snow ? r.pick(['#f7fbff', '#dbe6f1', '#c9d8e8']) : r.pick(['#5b4332', '#6e543d', '#7b7268', '#463427'])});
        }
        const n = snow ? 5 : 1.4;
        for (let i = 0; i < n * dt * 20; i++) {
          const z = front - r() * r() * (snow ? 60 : 25) + 3, x = r.range(-1, 1) * widthAt(z);
          cloud.emit({x, y: slopeH(x, z) + r() * (snow ? 9 : 4), z, vx: x * .08 + r.range(-2, 2), vy: r.range(1, snow ? 8 : 3), vz: r.range(8, snow ? 24 : 9), life: r.range(3, snow ? 6 : 4), s0: snow ? 8 : 4, s1: (snow ? 26 : 12) * sizeK, a: snow ? .9 : .5, color: col(snow ? '#f6f9fd' : '#8f775e'), drag: .5, ground: slopeH(x, z)});
        }
        trees.forEach((s, i) => {
          const tr = forest.trees[i];
          if (tr.fallen === undefined && inPath(s.x, s.z) && s.z < front) { tr.fallen = true; tr.v = r.range(.6, 1.05); }
          if (tr.fallen && tr.oz + tr.z < front - 4) { tr.oz += dt * 17 * sizeK * tr.v; tr.oy = slopeH(tr.x, tr.z + tr.oz) - tr.y + deposit(tr.x, tr.z + tr.oz, front, k).d - tr.lean * 1.4; tr.lean = Math.min(1.45, tr.lean + dt * .9); tr.dir = 0; forest.place(i); }
        });
        forest.dirty();
        for (const b of bs) if (!b.down && b.z < front && Math.abs(b.x) < widthAt(b.z)) { shatter(b, wreck, r, {vz: 11 * sizeK, spread: 4}); w.boom(.4, {freq: 150, dur: 1}); }
      }
      rocks.update(0);
    },
    read: t => [[snow ? '雪崩速度（示意）' : '滑动速度（示意）', 'Speed (illustrative)', t > 10 && t < (snow ? 19.5 : 23.5) ? (snow ? ['可超过 100 公里/时', 'can pass 100 km/h'] : ['每秒数米至数十米', 'metres to tens of metres a second']) : '—'], ['被掩埋房屋', 'Houses hit', String(bs.filter(b => b.down).length)]]
  };
}
export const landslide = {
  id: 'landslide', dur: 34, view: {yaw: .72, pitch: .26, dist: 270, target: [0, 24, -20]},
  level: {name: ['规模', 'Size'], def: 1, list: [['小型', 'Small'], ['中型', 'Medium'], ['大型', 'Large']]},
  stages: [[0, '连日大雨。水渗进山坡，土壤变重、变滑。', 'Days of heavy rain. Water soaks in, making the soil heavy and slippery.'],
    [6.5, '警号：坡顶出现裂缝，树木倾斜，有异响。马上撤离！', 'Warning: cracks open at the top, trees lean, odd noises. Leave now!'],
    [10, '山体失稳：泥、石、树一起向下冲。要往两侧高处跑。', 'The slope fails: mud, rock and trees surge down. Run to high ground at the side.'],
    [24, '堆积物掩埋道路和房屋，还可能发生二次滑坡。', 'Debris buries roads and homes, and a second slide may follow.']],
  build: (w, L) => slide(w, L, false)
};
export const avalanche = {
  id: 'avalanche', dur: 30, view: {yaw: .66, pitch: .24, dist: 280, target: [0, 24, -24]},
  level: {name: ['规模', 'Size'], def: 1, list: [['小型', 'Small'], ['中型', 'Medium'], ['大型', 'Large']]},
  stages: [[0, '陡坡上积了厚厚的新雪，下面有一层脆弱的旧雪。', 'Deep new snow sits on a steep slope, over a weak older layer.'],
    [6.5, '雪板断裂线出现。一个滑雪者的重量就可能触发。', 'A slab fracture line appears. One skier’s weight can trigger it.'],
    [10, '雪崩！粉雪云和雪块高速冲下山谷。', 'Avalanche! A powder cloud and snow blocks race down the valley.'],
    [21, '雪停下后像水泥一样硬。被埋者的黄金救援时间约 15 分钟。', 'Once it stops the snow sets hard. Buried people have about 15 minutes for the best chance of rescue.']],
  build: (w, L) => slide(w, L, true)
};

/* ================= sinkhole ================= */
const holeR = (a, R) => R * (1 + (noise(Math.cos(a) * 2.3 + 5, Math.sin(a) * 2.3) - .5) * .45);
export const sinkhole = {
  id: 'sinkhole', dur: 30, view: {yaw: .4, pitch: .62, dist: 110, target: [0, -4, 0]},
  modes: [['real', '街道实景', 'Street view'], ['cut', '地下剖面', 'Underground']],
  level: {name: ['直径', 'Width'], def: 1, list: [['约 10 米', 'about 10 m'], ['约 25 米', 'about 25 m'], ['约 45 米', 'about 45 m']]},
  stages: [[0, '看起来正常的街道。地下水正在慢慢溶蚀石灰岩，或冲走泥沙。', 'A normal-looking street. Underground water is slowly dissolving limestone or washing soil away.'],
    [6, '警号：地面裂缝、下沉、门窗卡住、水突然变浑。', 'Warning signs: cracks, sagging ground, sticking doors, cloudy water.'],
    [11, '顶盖撑不住了，地面瞬间塌陷！', 'The roof of the cavity gives way and the ground drops in seconds!'],
    [20, '边缘仍不稳定，会继续扩大。远离坑边。', 'The edges stay unstable and keep widening. Stay well back.']],
  build(w, L, o) { return o.mode === 'cut' ? sinkCut(w, L) : sinkStreet(w, L); }
};
function cutHole(mat, U) {
  mat.onBeforeCompile = s => {
    s.uniforms.holeR = U;
    s.vertexShader = 'varying vec3 vHW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = 'uniform float holeR; varying vec3 vHW;\nfloat hh(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*4375.8);}\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n{float a=atan(vHW.z,vHW.x); float rr=holeR*(1.+.11*sin(a*3.+1.)+.07*sin(a*7.)+.05*sin(a*13.+2.)); if(length(vHW.xz)<rr) discard;}');
  };
}
function sinkStreet(w, L) {
  const r = w.r, R = [6, 13, 22][L], U = {value: 0};
  w.env({fog: .0016, cover: .4, shadow: 90, sunPos: [.35, .8, .4]});
  const paving = patchy('#a9a398', '#b6b0a4', '#989287', .1);
  const ground = w.terrain({size: 600, seg: 100, color: (x, z) => paving(x, z), repeat: 110});
  cutHole(ground.material, U);
  for (const rd of [road(-160, 0, 160, 0, 13), road(-4, -160, -4, 160, 10, () => 0, .18)]) { cutHole(rd.material, U); rd.children.forEach(c => cutHole(c.material, U)); w.add(rd); }
  const spots = [];
  for (const x of [-44, -30, 30, 46]) for (const z of [-34, 34]) spots.push({x, z, h: r.range(10, 30)});
  for (const x of [-64, 66]) for (const z of [-34, 0.5, 34]) if (z !== .5) spots.push({x, z, h: r.range(14, 40)});
  town(w, spots, {towers: spots.length});
  w.forest(scatter(36, r, {x0: -26, x1: 26, z0: -60, z1: 60, ok: (x, z) => Math.abs(z) > 30 && Math.abs(x + 4) > 8, gap: 6}));
  const cs = cars(w, [[3, 2.8], [-9, -3, Math.PI], [12, -3, Math.PI], [-18, 3], [28, 2.8], [-4, 15, Math.PI / 2], [-40, -3, Math.PI]]);
  const pit = new THREE.Group(); w.add(pit);
  const soil = strataTex().clone(); soil.needsUpdate = true; soil.repeat.set(5, 1);
  const wallG = new THREE.CylinderGeometry(1, .78, 46, 96, 12, true);
  { const p = wallG.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i), a = Math.atan2(z, x), k = 1 + .11 * Math.sin(a * 3 + 1) + .07 * Math.sin(a * 7) + .05 * Math.sin(a * 13 + 2), rough = 1 + (noise(a * 9, y * .3) - .5) * .18 * clamp((23 - y) / 10); p.setX(i, x * k * rough); p.setZ(i, z * k * rough); } wallG.translate(0, -23.05, 0); wallG.computeVertexNormals(); }
  const wall = new THREE.Mesh(wallG, std({map: soil, side: THREE.BackSide, color: '#cbb9a4'})); wall.receiveShadow = true;
  const water = new THREE.Mesh(new THREE.CircleGeometry(1.1, 48), new THREE.MeshStandardMaterial({color: '#232c26', roughness: .08, metalness: .5})); water.rotation.x = -Math.PI / 2; water.position.y = -40;
  pit.add(wall, water); pit.visible = false;
  const slab = w.debris(700, () => -39), p = w.puffs(400);
  const cracks = [0, 1, 2, 3, 4].map(i => { const a = i / 5 * TAU + .4; return crack(w, [V3(Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5), V3(Math.cos(a + .2) * R * .8, 0, Math.sin(a + .2) * R * .8), V3(Math.cos(a - .1) * R * 1.5, 0, Math.sin(a - .1) * R * 1.5)], .5 + L * .25); });
  let dropped = 0;
  return {
    floor: () => -2,
    update(t, dt) {
      const open = smooth(11, 12.6, t) * .72 + smooth(13, 16, t) * .18 + smooth(20.5, 21.2, t) * .1;
      U.value = R * open;
      pit.visible = open > .01; pit.scale.set(Math.max(.01, R * open), 1, Math.max(.01, R * open));
      cracks.forEach(c => c.set(t > 11.3 ? 0 : smooth(5, 11, t)));
      const sag = smooth(6, 11, t);
      w.shake = t > 11 && t < 13 ? .25 : 0;
      w.sound = {rumble: (t > 11 && t < 14 ? .9 : sag * .15), wind: .1};
      if (t > 11 && !this.gone) { this.gone = true; w.boom(1, {freq: 110, dur: 2.5}); }
      if (t < 10) this.gone = false;
      const want = Math.floor(open * open * (150 + L * 180));
      while (dropped < want) { dropped++; const a = r() * TAU, d = Math.sqrt(r()) * R * open; slab.add({x: Math.cos(a) * d, y: -r() * 3, z: Math.sin(a) * d, sx: r.range(.6, 3), sy: r.range(.2, 1.2), sz: r.range(.6, 2.5), vy: r.range(-4, 0), color: r.pick(['#3f4045', '#3f4045', '#8a7357', '#a9a398']), spin: 4}); }
      if (t > 11 && t < 17 && r() < dt * 14) { const a = r() * TAU; dust(p, r, Math.cos(a) * R * open * .7, -9, Math.sin(a) * R * open * .7, {n: 1, size: 3 + L, spread: 3, up: 5, a: .35, life: 3.5, ground: -40}); }
      for (const c of cs) {
        const d = Math.hypot(c.x, c.z);
        if (!c.free && d < holeR(Math.atan2(c.z, c.x), R * open)) { c.free = true; c.ax = r.range(-1.6, 1.6); c.az = r.range(-1.6, 1.6); }
        if (!c.free) c.g.position.y = d < R * 1.1 ? -sag * .6 * (1 - d / (R * 1.1)) : 0;
        else if (c.g.position.y > -38) { c.vy -= 9.8 * dt; c.g.position.y += c.vy * dt; c.g.rotation.x += c.ax * dt; c.g.rotation.z += c.az * dt; }
      }
    },
    read: t => [['塌陷坑直径（示意）', 'Width (illustrative)', t < 11 ? '0' : ['≈10 m', '≈25 m', '≈45 m'][L]]]
  };
}
function sinkCut(w, L) {
  const r = w.r, R = [9, 17, 27][L];
  w.env({fog: .0004, shadow: 110, sunPos: [.3, .7, .65], hemi: 1.7});
  const depth = 40;
  const slabM = () => { const t = strataTex().clone(); t.needsUpdate = true; t.repeat.set(1 / 80, 1 / 62); t.offset.set(0, .94); return std({map: t}); };
  const block = (x0, x1, y0, y1, m) => { const s = new THREE.Shape(); s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, y1); s.lineTo(x0, y1); const g = new THREE.ExtrudeGeometry(s, {depth, bevelEnabled: false}); g.translate(0, 0, -depth); const me = new THREE.Mesh(g, m); w.add(me); return me; };
  const m = slabM();
  const left = [block(-80, -R, -58, 0, m), block(R, 80, -58, 0, m), block(-R, R, -58, -46, m)];
  for (const [x0, x1] of [[-80, -R], [R, 80]]) { const g = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, .8, depth), std({color: '#4a4b50'})); g.position.set((x0 + x1) / 2, .4, -depth / 2); g.receiveShadow = true; w.add(g); }
  const cap = new THREE.Group(); w.add(cap);
  const nx = 22, ny = 20, bw = R * 2 / nx, bh = 46 / ny, bits = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const x = -R + (i + .5) * bw, y = -46 + (j + .5) * bh;
    const mat = m.clone(), bl = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, depth * .5), mat);
    const uv = bl.geometry.attributes.uv, pos = bl.geometry.attributes.position;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, pos.getX(k) + x, pos.getY(k) + y);
    bl.position.set(x, y, -depth * .25);
    cap.add(bl);
    bits.push({m: bl, x, y, i, j, dome: 1 - Math.pow((x / R), 2)});
  }
  const top = new THREE.Mesh(new THREE.BoxGeometry(R * 2, .8, depth), std({color: '#4a4b50'})); top.position.set(0, .4, -depth / 2); cap.add(top);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(R * 2, 46), std({color: '#2a211b'})); back.position.set(0, -23, -depth * .52); w.add(back);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(R * 2, 7), new THREE.MeshBasicMaterial({color: '#2f7f9d', transparent: true, opacity: .75})); water.position.set(0, -42.5, .3); w.add(water);
  const car1 = cars(w, [[0, -8]])[0];
  car1.g.position.y = .8;
  const h1 = house(r, {w: 9, d: 8, h: 6}); h1.position.set(-R - 14, .8, -14); w.add(h1);
  const h2 = house(r, {w: 9, d: 8, h: 6}); h2.position.set(R * .3, .8, -16); w.add(h2);
  const drops = w.fall(160, {color: '#8fd4f0', size: .8, opacity: .8, box: R * 1.8, high: 40}); drops.v.set(0, -16, 0);
  const p = w.puffs(200);
  w.label(V3(0, -52, 2), ['地下水与溶洞', 'Groundwater and cave']);
  w.label(V3(-50, -8, 2), ['土层', 'Soil']);
  w.label(V3(-52, -36, 2), ['石灰岩', 'Limestone']);
  return {
    view: {yaw: 0, pitch: .12, dist: 150, target: [0, -20, 0], minPitch: 0},
    update(t, dt, raw) {
      const grow = smooth(0, 11, t), fall = Math.max(0, t - 11);
      w.shake = t > 11 && t < 12.6 ? .2 : 0;
      w.sound = {water: .5, rumble: t > 11 && t < 13 ? .9 : 0};
      for (const b of bits) {
        const caveTop = -46 + (8 + grow * 33) * Math.pow(Math.max(0, b.dome), .65) * (.55 + .45 * grow);
        const gone = b.y < caveTop && b.y - bh / 2 < -46 + grow * 40;
        const collapse = fall > 0;
        if (!collapse) { b.m.visible = !gone; b.m.position.set(b.x, b.y, -depth * .25); b.m.rotation.z = 0; }
        else {
          b.m.visible = !gone;
          const floorY = -45 + (noise(b.i * 3.1, b.j * 1.7) * 9) * Math.max(0, b.dome) + (b.j % 7) * .8;
          const delay = (1 - b.dome) * .5 + b.j * .04;
          const d = Math.max(0, fall - delay);
          b.m.position.y = Math.max(Math.min(floorY, b.y), b.y - 9.8 * d * d * 1.3);
          b.m.rotation.z = Math.min(1, d) * (noise(b.i, b.j) - .5) * 2.2 * b.dome;
        }
      }
      const d = Math.max(0, fall - .2), y = Math.max(-38, -9.8 * d * d * 1.3);
      top.position.y = .4 + y - (fall > 0 ? 0 : 0); top.scale.x = fall > .3 ? .75 : 1; top.rotation.z = Math.min(1, d) * .14;
      car1.g.position.y = .8 + y; car1.g.rotation.z = Math.min(1.1, d * .7);
      h2.position.y = .8 + y * .9; h2.rotation.z = -Math.min(.6, d * .4);
      drops.amount = t < 11 ? 1 : .2;
      if (t > 11 && t < 13.5 && r() < dt * 20) dust(p, r, r.range(-R, R) * .6, -38, -6, {n: 2, size: 8, spread: 4, up: 10, ground: -46});
    },
    read: t => [['状态', 'Stage', t < 11 ? ['溶洞不断扩大', 'Cave growing'] : ['顶盖塌落', 'Roof collapsed']]]
  };
}
