/* Things that stand in the landscape: houses, blocks, trees, cars, power lines, roads. */
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {rng, V3, TAU, noise, facadeTex, roofTex, asphaltTex} from './core.js';

const std = (o) => new THREE.MeshStandardMaterial({roughness: .85, ...o});
const WALLS = ['#e8ddc8', '#d9c2a3', '#c98f6b', '#f1ede4', '#b7c4c9', '#d7b96e', '#c9d3b5'];
const ROOFS = ['#9c4a36', '#7b3f34', '#4d5560', '#6b6f57', '#a9603a', '#3f4a5c'];
const box = new THREE.BoxGeometry(1, 1, 1); box.userData.shared = true;

function gable(w, h, d) {
  const x = w / 2, z = d / 2;
  const v = [
    -x, 0, z, x, 0, z, x, h, 0, -x, 0, z, x, h, 0, -x, h, 0,
    x, 0, -z, -x, 0, -z, -x, h, 0, x, 0, -z, -x, h, 0, x, h, 0];
  const uv = [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv.map((t, i) => i % 2 ? t : t * w / 5), 2));
  g.computeVertexNormals();
  return g;
}
function ends(w, h, d) {
  const x = w / 2, z = d / 2;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([x, 0, z, x, 0, -z, x, h, 0, -x, 0, -z, -x, 0, z, -x, h, 0], 3));
  g.computeVertexNormals();
  return g;
}

/* a house: walls with windows, tiled gable roof, chimney and door. origin at ground level */
export function house(r, {w = r.range(8, 12), d = r.range(7, 9), h = r.range(3.6, 6), wall = r.pick(WALLS), roof = r.pick(ROOFS)} = {}) {
  const g = new THREE.Group();
  const front = std({map: facadeTex(wall, {cols: 4, rows: h > 4.8 ? 2 : 1})}), side = std({map: facadeTex(wall, {cols: 2, rows: h > 4.8 ? 2 : 1})}), plain = std({color: wall});
  const walls = new THREE.Mesh(box, [side, side, plain, plain, front, front]);
  walls.scale.set(w, h, d); walls.position.y = h / 2;
  const rh = r.range(2, 3.2);
  const top = new THREE.Group(); top.position.y = h;
  const roofM = new THREE.Mesh(gable(w + 1, rh, d + 1), std({color: roof, map: roofTex(), roughness: .7, side: THREE.DoubleSide}));
  const tri = new THREE.Mesh(ends(w, rh * .94, d), std({color: wall, side: THREE.DoubleSide}));
  const chim = new THREE.Mesh(box, std({color: '#8d5a48'})); chim.scale.set(.9, 1.8, .9); chim.position.set(w * .25, rh * .75, d * .18);
  top.add(roofM, tri, chim);
  const door = new THREE.Mesh(box, std({color: '#5a3b28'})); door.scale.set(1.3, 2.3, .15); door.position.set(r.range(-.3, .3) * w, 1.15, d / 2 + .06);
  g.add(walls, top, door);
  g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  g.userData = {w, d, h, rh, wall, roof, walls, top, door, type: 'house'};
  return g;
}

/* a taller block with many windows */
export function tower(r, {w = r.range(10, 16), d = r.range(10, 14), h = r.range(16, 34), wall = r.pick(['#d9d4c8', '#b9c3cc', '#c7a58a', '#e4e0d6', '#9fb0b8']), night = false} = {}) {
  const floors = Math.max(3, Math.round(h / 3.4));
  const mat = (cols) => { const m = std({map: facadeTex(wall, {cols, rows: Math.min(floors, 10)}), roughness: .55, metalness: .1}); if (night) { m.emissiveMap = facadeTex(wall, {cols, rows: Math.min(floors, 10), lit: true}); m.emissive.set('#ffffff'); m.emissiveIntensity = 1.1; } return m; };
  const sx = mat(Math.round(d / 3)), fz = mat(Math.round(w / 3)), plain = std({color: '#8f8b84'});
  const g = new THREE.Group();
  const body = new THREE.Mesh(box, [sx, sx, plain, plain, fz, fz]); body.scale.set(w, h, d); body.position.y = h / 2;
  const cap = new THREE.Mesh(box, plain); cap.scale.set(w + .6, .7, d + .6); cap.position.y = h + .35;
  const plant = new THREE.Mesh(box, std({color: '#a7a39a'})); plant.scale.set(w * .3, 2, d * .3); plant.position.y = h + 1.7;
  g.add(body, cap, plant);
  g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  g.userData = {w, d, h, rh: 1, wall, roof: '#8f8b84', walls: body, night: [sx, fz], type: 'tower'};
  return g;
}

/* ---------- trees as instanced meshes, so a forest is cheap and can bend, burn or fall ---------- */
function paint(g, fn) {
  g = g.index ? g.toNonIndexed() : g;
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = fn(p.getX(i), p.getY(i), p.getZ(i)); c[i * 3] = k.r; c[i * 3 + 1] = k.g; c[i * 3 + 2] = k.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.deleteAttribute('uv');
  return g;
}
function lumpy(radius, x, y, z, seed, squash = 1) {
  const g = new THREE.IcosahedronGeometry(radius, 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
    const k = .72 + noise(vx * 1.6 + seed, (vy + vz) * 1.6) * .62;
    p.setXYZ(i, vx * k + x, vy * k * squash + y, vz * k + z);
  }
  return g;
}
const C = c => new THREE.Color(c);
function treeGeo(kind) {
  const r = rng(kind.length * 17);
  let trunk, leaves;
  if (kind === 'pine') {
    trunk = new THREE.CylinderGeometry(.14, .3, 3, 6); trunk.translate(0, 1.5, 0);
    const tiers = [];
    for (let i = 0; i < 5; i++) { const g = new THREE.ConeGeometry(2.1 - i * .34, 2.3, 11, 2); const p = g.attributes.position; for (let k = 0; k < p.count; k++) if (p.getY(k) < -.5) p.setY(k, p.getY(k) + (noise(p.getX(k) * 3 + i, p.getZ(k) * 3) - .5) * .8); g.translate(0, 2.6 + i * 1.12, 0); tiers.push(g); }
    leaves = mergeGeometries(tiers);
  } else if (kind === 'palm') {
    const curve = new THREE.CatmullRomCurve3([V3(0, 0, 0), V3(.35, 2.6, 0), V3(.5, 5, 0), V3(.45, 7.2, 0)]);
    trunk = new THREE.TubeGeometry(curve, 10, .22, 6);
    const fr = [];
    for (let i = 0; i < 9; i++) {
      const g = new THREE.PlaneGeometry(4.2, 1.15, 8, 2); g.translate(2.1, 0, 0); g.rotateX(-Math.PI / 2);
      const p = g.attributes.position;
      for (let k = 0; k < p.count; k++) { const t = p.getX(k) / 4.2; p.setY(k, 1.3 * Math.sin(t * 2.4) - t * t * 1.6 - Math.abs(p.getZ(k)) * .35); p.setZ(k, p.getZ(k) * (1 - t * .85) * (k % 2 ? 1 : .78)); }
      g.rotateY(i / 9 * TAU + r() * .4); g.translate(.45, 7.2, 0); g.computeVertexNormals(); fr.push(g);
    }
    leaves = mergeGeometries(fr);
  } else {
    trunk = new THREE.CylinderGeometry(.2, .36, 3.4, 7); trunk.translate(0, 1.7, 0);
    leaves = mergeGeometries([lumpy(1.9, 0, 4.6, 0, 1), lumpy(1.35, 1.25, 3.9, .3, 4), lumpy(1.3, -1.1, 4.1, -.5, 8), lumpy(1.2, .1, 5.8, .2, 12), lumpy(1.1, -.2, 3.9, 1.15, 16)]);
  }
  const bark = kind === 'palm' ? C('#8a6f4d') : C('#5d4634');
  const t = paint(trunk, (x, y) => bark.clone().multiplyScalar(.75 + noise(x * 9, y * 5) * .5));
  const base = kind === 'pine' ? C('#2c5236') : kind === 'palm' ? C('#47813a') : C('#4f7a34');
  const l = paint(leaves, (x, y, z) => base.clone().multiplyScalar(.6 + noise(x * 2.3 + z * 1.7, y * 2.3) * .85 + Math.max(0, y - 4) * .05));
  return [t, l];
}

export class Forest {
  constructor(spots, kind = 'broad') {
    const [t, l] = treeGeo(kind);
    const tm = std({vertexColors: true, roughness: 1}), lm = std({vertexColors: true, roughness: .9, side: kind === 'broad' ? THREE.FrontSide : THREE.DoubleSide});
    const n = spots.length;
    this.trunk = new THREE.InstancedMesh(t, tm, n); this.leaf = new THREE.InstancedMesh(l, lm, n);
    this.group = new THREE.Group(); this.group.add(this.trunk, this.leaf);
    for (const m of [this.trunk, this.leaf]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }
    const r = rng(n + 3);
    this.trees = spots.map(s => ({x: s.x, y: s.y, z: s.z, s: s.s || r.range(.75, 1.3), ry: r() * TAU, lean: 0, dir: 0, leafScale: 1, ox: 0, oy: 0, oz: 0, phase: r() * TAU, tint: .85 + r() * .3}));
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.q2 = new THREE.Quaternion();
    this.trees.forEach((tr, i) => { this.place(i); this.leaf.setColorAt(i, C('#ffffff').multiplyScalar(tr.tint)); this.trunk.setColorAt(i, C('#ffffff')); });
    if (n) { this.leaf.instanceColor.needsUpdate = true; }
  }
  place(i) {
    const t = this.trees[i];
    this.q.setFromAxisAngle(V3(0, 1, 0), t.ry);
    this.q2.setFromAxisAngle(V3(Math.cos(t.dir), 0, -Math.sin(t.dir)), t.lean);
    this.q2.multiply(this.q);
    const p = V3(t.x + t.ox, t.y + t.oy, t.z + t.oz);
    this.m.compose(p, this.q2, V3(t.s, t.s, t.s)); this.trunk.setMatrixAt(i, this.m);
    const ls = t.s * t.leafScale;
    this.m.compose(p.add(V3(0, (t.s - ls) * 4, 0)), this.q2, V3(ls, ls, ls)); this.leaf.setMatrixAt(i, this.m);
  }
  tint(i, c, trunkC) { this.leaf.setColorAt(i, c); this.leaf.instanceColor.needsUpdate = true; if (trunkC) { this.trunk.setColorAt(i, trunkC); this.trunk.instanceColor.needsUpdate = true; } }
  dirty() { this.trunk.instanceMatrix.needsUpdate = true; this.leaf.instanceMatrix.needsUpdate = true; }
  /* wind 0..1 blowing toward angle dir (0 = +z) */
  sway(t, wind, dir = 0) {
    this.trees.forEach((tr, i) => {
      if (tr.fallen) return;
      tr.dir = dir; tr.lean = wind * (.32 + Math.sin(t * (1.4 + wind * 4) + tr.phase) * (.04 + wind * .12));
      this.place(i);
    });
    this.dirty();
  }
}

export function car(r, color = r.pick(['#b3261e', '#1d5fa8', '#e8e8e8', '#2c2f33', '#d7a21c', '#2f7d4f'])) {
  const g = new THREE.Group();
  const paintM = std({color, roughness: .3, metalness: .45}), glass = std({color: '#1c2833', roughness: .08, metalness: .7}), tyre = std({color: '#17181a'});
  const shape = new THREE.Shape();
  shape.moveTo(-2.2, .45); shape.lineTo(2.2, .45); shape.quadraticCurveTo(2.35, .9, 2, 1.02); shape.lineTo(1.05, 1.15); shape.lineTo(.35, 1.72); shape.lineTo(-1.05, 1.72); shape.lineTo(-1.75, 1.18); shape.lineTo(-2.2, 1.05); shape.closePath();
  const bg = new THREE.ExtrudeGeometry(shape, {depth: 1.8, bevelEnabled: true, bevelSize: .1, bevelThickness: .1, bevelSegments: 2}); bg.translate(0, 0, -.9);
  g.add(new THREE.Mesh(bg, paintM));
  for (const [x, wd] of [[.2, .85], [-.85, .75]]) { const win = new THREE.Mesh(box, glass); win.scale.set(wd, .42, 2.04); win.position.set(x - .1, 1.39, 0); g.add(win); }
  const wg = new THREE.CylinderGeometry(.43, .43, .32, 14); wg.rotateX(Math.PI / 2);
  for (const x of [-1.4, 1.4]) for (const z of [-.95, .95]) { const w = new THREE.Mesh(wg, tyre); w.position.set(x, .43, z); g.add(w); }
  g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  return g;
}

/* a flat road strip that follows the ground */
export function road(x0, z0, x1, z1, width = 7, height = () => 0, lift = .12) {
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(len / 3);
  const dx = (x1 - x0) / len, dz = (z1 - z0) / len;
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n * len, cx = x0 + dx * t, cz = z0 + dz * t;
    for (const s of [-1, 1]) { const x = cx - dz * s * width / 2, z = cz + dx * s * width / 2; pos.push(x, height(x, z) + lift, z); uv.push(s > 0 ? 1 : 0, t / width); }
    if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, std({map: asphaltTex(), roughness: .9, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2}));
  m.receiveShadow = true;
  const line = new THREE.BufferGeometry().setFromPoints([V3(x0, 0, z0), V3(x1, 0, z1)].flatMap(() => []));
  const dash = [];
  for (let t = 2; t < len; t += 7) for (const u of [0, 3.2]) { const x = x0 + dx * (t + u), z = z0 + dz * (t + u); dash.push(V3(x, height(x, z) + lift + .06, z)); }
  line.setFromPoints(dash);
  m.add(new THREE.LineSegments(line, new THREE.LineBasicMaterial({color: '#f4efdc'})));
  return m;
}

/* poles with sagging wires */
export function powerLine(points, {sag = 1.6, h = 10} = {}) {
  const g = new THREE.Group(), poles = [], wires = [];
  const wood = std({color: '#6b5139'}), wireM = new THREE.MeshStandardMaterial({color: '#23262a', roughness: .5});
  for (const p of points) {
    const pole = new THREE.Group(); pole.position.copy(p);
    const a = new THREE.Mesh(new THREE.CylinderGeometry(.22, .3, h, 8), wood); a.position.y = h / 2;
    const arm = new THREE.Mesh(box, wood); arm.scale.set(3, .2, .2); arm.position.y = h - .5;
    pole.add(a, arm); pole.traverse(o => { if (o.isMesh) o.castShadow = true; });
    g.add(pole); poles.push(pole);
  }
  for (let i = 0; i < points.length - 1; i++) for (const s of [-1.3, 0, 1.3]) {
    const w = {a: points[i].clone().add(V3(s, h - .35, 0)), b: points[i + 1].clone().add(V3(s, h - .35, 0)), sag, thick: .05, mesh: new THREE.Mesh(new THREE.BufferGeometry(), wireM), broken: false, span: i};
    g.add(w.mesh); wires.push(w); drawWire(w);
  }
  g.userData = {poles, wires, wireM};
  return g;
}
export function drawWire(w) {
  w.mesh.geometry.dispose();
  const mid = w.a.clone().lerp(w.b, .5);
  let curve;
  if (w.broken) { const end = w.a.clone().lerp(w.b, .42); end.y = w.a.y - 9.6; curve = new THREE.CatmullRomCurve3([w.a, w.a.clone().lerp(end, .5).add(V3(0, -2, 0)), end]); }
  else { mid.y -= w.sag * 2; curve = new THREE.QuadraticBezierCurve3(w.a, mid, w.b); }
  w.mesh.geometry = new THREE.TubeGeometry(curve, 14, w.thick, 5);
}
