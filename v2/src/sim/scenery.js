/* Shared set pieces: ground colours, towns, collapsing buildings, cracks, cross-section blocks. */
import * as THREE from 'three';
import {rng, V3, TAU, clamp, lerp, smooth, fbm, noise, col, strataTex} from './core.js';
import {house, tower, road, car} from './props.js';

export const std = o => new THREE.MeshStandardMaterial({roughness: .9, ...o});

/* mix a list of colours by noise: patchy grass, sand, rock */
export function patchy(a, b, c, scale = .02) {
  const A = col(a), B = col(b), Cc = col(c || b), out = new THREE.Color();
  return (x, z) => {
    const n = fbm(x * scale + 7, z * scale + 3, 4), m = fbm(x * scale * 3.7, z * scale * 3.7 + 11, 3);
    return out.copy(A).lerp(B, smooth(.38, .62, n)).lerp(Cc, smooth(.52, .72, m) * .7);
  };
}

/* spread points, avoiding those where ok() says no */
export function scatter(n, r, {x0 = -200, x1 = 200, z0 = -200, z1 = 200, ok = () => true, gap = 4, height = () => 0, s} = {}) {
  const out = [];
  let tries = 0;
  while (out.length < n && tries++ < n * 30) {
    const x = r.range(x0, x1), z = r.range(z0, z1);
    if (!ok(x, z)) continue;
    if (gap && out.some(p => Math.abs(p.x - x) < gap && Math.abs(p.z - z) < gap)) continue;
    out.push({x, z, y: height(x, z), s: s ? r.range(...s) : undefined});
  }
  return out;
}

export function town(w, spots, {height = () => 0, towers = 0, night = false, face = true} = {}) {
  const r = w.r;
  return spots.map((p, i) => {
    const b = i < towers ? tower(r, {night, h: p.h}) : house(r, {});
    b.position.set(p.x, height(p.x, p.z) - .15, p.z);
    b.rotation.y = p.ry ?? (face ? (r() < .5 ? 0 : Math.PI / 2) + r.range(-.08, .08) : r() * TAU);
    w.add(b);
    const u = b.userData;
    return {g: b, x: p.x, y: b.position.y, z: p.z, ry: b.rotation.y, w: u.w, d: u.d, h: u.h, v: r(), phase: r() * TAU, down: false, type: u.type, wall: u.wall, roof: u.roof};
  });
}

/* turn a building into pieces */
export function shatter(b, debris, r, {vx = 0, vy = 0, vz = 0, spread = 4, pieces, keepBase = .12, roofOnly = false} = {}) {
  const tall = b.type === 'tower';
  const n = pieces || (tall ? 110 : 55);
  const top = b.h + 1;
  if (roofOnly) b.g.userData.top.visible = false;
  else {
    b.down = true;
    b.g.visible = false;
    for (let i = 0; i < n * keepBase * 2; i++) debris.add({x: b.x + r.range(-.5, .5) * b.w, y: b.y + r.range(.2, 2), z: b.z + r.range(-.5, .5) * b.d, sx: r.range(.8, 3), sy: r.range(.3, 1.2), sz: r.range(.8, 2.4), color: r() < .5 ? b.wall : '#7d776d', spin: 1});
  }
  for (let i = 0; i < (roofOnly ? n * .4 : n); i++) {
    const roof = roofOnly || r() < .3;
    const flat = r() < .6;
    debris.add({x: b.x + r.range(-.5, .5) * b.w, y: b.y + (roof ? top : r.range(.5, b.h)), z: b.z + r.range(-.5, .5) * b.d,
      sx: r.range(.6, flat ? 3 : 1.2), sy: r.range(.15, flat ? .3 : .9), sz: r.range(.5, 1.8),
      vx: vx * r.range(.5, 1.3) + r.range(-spread, spread), vy: vy * r.range(.3, 1.3) + r.range(-1, spread * .6), vz: vz * r.range(.5, 1.3) + r.range(-spread, spread),
      color: roof ? b.roof : r() < .75 ? b.wall : r.pick(['#8a8378', '#5f4634', '#b9b2a4']), spin: 7});
  }
}

export function dust(p, r, x, y, z, {n = 14, size = 6, color = '#b7a892', spread = 6, up = 3, a = .55, life = 6, ground} = {}) {
  const c = col(color);
  for (let i = 0; i < n; i++) p.emit({x: x + r.range(-.5, .5) * spread, y: y + r() * size * .4, z: z + r.range(-.5, .5) * spread, vx: r.range(-1, 1) * spread * .5, vy: r() * up, vz: r.range(-1, 1) * spread * .5, s0: size * .5, s1: size * r.range(1.6, 2.6), life: life * r.range(.7, 1.3), a, color: c.clone().multiplyScalar(r.range(.85, 1.12)), drag: .7, ground: ground ?? y});
}

export function cars(w, list, height = () => 0) {
  return list.map(([x, z, ry = 0]) => { const g = car(w.r); g.position.set(x, height(x, z), z); g.rotation.y = ry; w.add(g); return {g, x, z, y: g.position.y, vx: 0, vy: 0, vz: 0, ax: 0, az: 0, free: false}; });
}

/* a jagged crack that can open: call set(0..1) */
export function crack(w, pts, maxW, height = () => 0, color = '#17100a') {
  const r = rng(pts.length * 13 + Math.floor(pts[0].x + 999));
  const path = [];
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 9; k++) {
    const p = pts[i].clone().lerp(pts[i + 1], k / 9);
    p.x += r.range(-1.6, 1.6); p.z += r.range(-1.6, 1.6);
    path.push(p);
  }
  path.push(pts[pts.length - 1]);
  const n = path.length, pos = new Float32Array(n * 6), idx = [];
  for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({color, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6}));
  m.frustumCulled = false; w.add(m);
  const jit = path.map(() => r.range(.4, 1.3));
  const set = k => {
    const len = Math.floor(clamp(k * 1.6) * (n - 1));
    for (let i = 0; i < n; i++) {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)];
      const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
      const wd = i <= len ? maxW * k * jit[i] * Math.sin(Math.PI * clamp((i + .5) / n)) : 0;
      for (const [s, j] of [[-1, 0], [1, 1]]) { const x = path[i].x - dz / l * wd * s, z = path[i].z + dx / l * wd * s, o = (i * 2 + j) * 3; pos[o] = x; pos[o + 1] = height(x, z) + .28; pos[o + 2] = z; }
    }
    g.attributes.position.needsUpdate = true;
    m.visible = k > .01;
  };
  set(0);
  return {set, mesh: m};
}

/* a slab of ground seen from the front, like a museum model. top(x) gives the surface height */
export function section(w, {x0 = -110, x1 = 110, bottom = -90, depth = 46, top = () => 0, grass = '#6b8f45', z = 0, seg = 120, tint = '#ffffff'} = {}) {
  const shape = new THREE.Shape();
  shape.moveTo(x0, bottom);
  for (let i = 0; i <= seg; i++) { const x = lerp(x0, x1, i / seg); shape.lineTo(x, top(x)); }
  shape.lineTo(x1, bottom); shape.closePath();
  const tex = strataTex().clone(); tex.needsUpdate = true; tex.repeat.set(1 / 110, 1 / (-bottom + 6)); tex.offset.set(0, 1 - 6 / (-bottom + 6));
  const g = new THREE.ExtrudeGeometry(shape, {depth, bevelEnabled: false});
  g.translate(0, 0, z - depth);
  const side = std({map: tex, color: tint});
  const face = new THREE.Mesh(g, [side, side]);
  face.receiveShadow = true;
  const tg = new THREE.PlaneGeometry(x1 - x0, depth, seg, 1);
  tg.rotateX(-Math.PI / 2); tg.translate((x0 + x1) / 2, 0, z - depth / 2);
  const p = tg.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, top(p.getX(i)) + .25);
  tg.computeVertexNormals();
  const t = new THREE.Mesh(tg, std({color: grass}));
  t.receiveShadow = true;
  const grp = new THREE.Group(); grp.add(face, t); w.add(grp);
  return {group: grp, face, top: t};
}

/* rounded blob with glowing colour (magma, hypocentre) */
export function glowBall(w, pos, radius, color, power = 2.4) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 20), new THREE.MeshBasicMaterial({color: col(color).multiplyScalar(power), fog: false}));
  m.position.copy(pos); w.add(m);
  return m;
}
