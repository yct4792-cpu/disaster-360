/* Shared maths, noise and procedurally painted textures. */
import * as THREE from 'three';

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const TAU = Math.PI * 2;
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const col = c => new THREE.Color(c);

export function rng(seed = 7) {
  let a = seed >>> 0;
  const r = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  r.range = (lo, hi) => lo + r() * (hi - lo);
  r.pick = arr => arr[Math.floor(r() * arr.length)];
  r.sign = () => r() < .5 ? -1 : 1;
  return r;
}

const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967295; };
/* value noise 0..1; per = tiling period (0 = none) */
export function noise(x, y, per = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const w = v => per ? ((v % per) + per) % per : v;
  const a = hash(w(xi), w(yi)), b = hash(w(xi + 1), w(yi)), c = hash(w(xi), w(yi + 1)), d = hash(w(xi + 1), w(yi + 1));
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
export function fbm(x, y, oct = 4, per = 0) {
  let s = 0, a = .5, f = 1;
  for (let i = 0; i < oct; i++) { s += a * noise(x * f, y * f, per * f); a *= .5; f *= 2; }
  return s / (1 - Math.pow(.5, oct));
}
export const ridge = (x, y, oct = 5) => { let s = 0, a = .5, f = 1; for (let i = 0; i < oct; i++) { const n = 1 - Math.abs(noise(x * f, y * f) * 2 - 1); s += a * n * n; a *= .5; f *= 2.1; } return s; };

/* ---------- textures painted in a canvas (cached, shared, never disposed) ---------- */
const cache = new Map();
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function tex(key, make, {repeat = true, srgb = true} = {}) {
  if (cache.has(key)) return cache.get(key);
  const t = new THREE.CanvasTexture(make());
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.userData.shared = true;
  cache.set(key, t);
  return t;
}
function pixels(w, h, fn) {
  const c = canvas(w, h), g = c.getContext('2d'), img = g.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [r, gg, b, a = 255] = fn(x, y); const i = (y * w + x) * 4; d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = a; }
  g.putImageData(img, 0, 0);
  return c;
}

/* light grain multiplied over vertex colours, so ground is never flat */
export const grainTex = () => tex('grain', () => pixels(256, 256, (x, y) => {
  const n = fbm(x / 32, y / 32, 5, 8), s = hash(x * 3, y * 7);
  const v = clamp(150 + n * 150 + (s - .5) * 70, 0, 255);
  return [v, v, v];
}));
function normalCanvas(size, height, strength) {
  return pixels(size, size, (x, y) => {
    const dx = (height((x + 1) % size, y) - height((x - 1 + size) % size, y)) * strength;
    const dy = (height(x, (y + 1) % size) - height(x, (y - 1 + size) % size)) * strength;
    const l = Math.hypot(dx, dy, 1);
    return [(-dx / l * .5 + .5) * 255, (dy / l * .5 + .5) * 255, (1 / l * .5 + .5) * 255];
  });
}
export const groundNormal = () => tex('gnorm', () => normalCanvas(256, (x, y) => fbm(x / 16, y / 16, 4, 16), 5), {srgb: false});
export const waterNormal = () => tex('wnorm', () => normalCanvas(256, (x, y) => fbm(x / 32, y / 32, 4, 8) + .35 * fbm(x / 8, y / 8, 3, 32), 7), {srgb: false});

/* soft cloud puffs, 2 x 2 atlas. red = light/shade, alpha = density */
export const puffTex = () => tex('puff', () => pixels(512, 512, (x, y) => {
  const cell = (x >> 8) + (y >> 8) * 2, u = (x & 255) / 127.5 - 1, v = (y & 255) / 127.5 - 1;
  const ox = cell * 17.3, warp = (fbm(u * 2.3 + ox, v * 2.3, 4) - .5) * .75;
  const r = Math.hypot(u, v) + warp;
  const d = smooth(1, .25, r) * smooth(1, .82, Math.hypot(u, v));
  const n = fbm(u * 4 + ox + 9, v * 4, 5);
  const lit = clamp(.55 - v * .28 - u * .1 + (n - .5) * 1.3);
  return [lit * 255, lit * 255, lit * 255, clamp(d * (.55 + n * .9)) * 255];
}), {repeat: false, srgb: false});
export const glowTex = () => tex('glow', () => pixels(128, 128, (x, y) => {
  const r = Math.hypot(x - 63.5, y - 63.5) / 63.5, a = Math.pow(clamp(1 - r), 2.2);
  return [255, 255, 255, a * 255];
}), {repeat: false, srgb: false});

export function facadeTex(wall, {cols = 4, rows = 2, lit = false, glass = '#33475c'} = {}) {
  return tex(`fac${wall}${cols}${rows}${lit}`, () => {
    const c = canvas(256, 256), g = c.getContext('2d'), r = rng(cols * 31 + rows);
    g.fillStyle = lit ? '#000' : wall; g.fillRect(0, 0, 256, 256);
    if (!lit) for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(${r() < .5 ? '0,0,0' : '255,255,255'},${r() * .07})`; g.fillRect(r() * 256, r() * 256, 2 + r() * 5, 1 + r() * 3); }
    const cw = 256 / cols, rh = 256 / rows;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = i * cw + cw * .2, y = j * rh + rh * .22, w = cw * .6, h = rh * .52;
      if (lit) { if (r() < .55) { g.fillStyle = r.pick(['#ffd98a', '#ffeec2', '#bfe0ff']); g.fillRect(x, y, w, h); } continue; }
      g.fillStyle = '#e9e6de'; g.fillRect(x - 3, y - 3, w + 6, h + 6);
      const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, '#9db7cc'); gr.addColorStop(.45, glass); gr.addColorStop(1, '#1b2735');
      g.fillStyle = gr; g.fillRect(x, y, w, h);
      g.fillStyle = '#e9e6de'; g.fillRect(x + w / 2 - 1.5, y, 3, h);
      g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x - 5, y + h + 3, w + 10, 4);
    }
    return c;
  });
}
export const roofTex = () => tex('roof', () => {
  const c = canvas(256, 256), g = c.getContext('2d'), r = rng(3);
  g.fillStyle = '#c9c9c9'; g.fillRect(0, 0, 256, 256);
  for (let j = 0; j < 16; j++) for (let i = -1; i < 12; i++) {
    const v = 150 + r() * 100 | 0, x = i * 24 + (j % 2) * 12;
    g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, j * 16, 22, 15);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, j * 16 + 13, 22, 3);
  }
  return c;
});
export const asphaltTex = () => tex('asph', () => pixels(128, 128, (x, y) => { const v = 62 + fbm(x / 8, y / 8, 3, 16) * 34 + (hash(x, y) - .5) * 30; return [v, v, v + 3]; }));
export const strataTex = () => tex('strata', () => pixels(512, 256, (x, y) => {
  const h = y / 256 + (fbm(x / 64, y / 64, 3, 8) - .5) * .09;
  const bands = [[.06, 96, 128, 62], [.17, 122, 90, 60], [.34, 168, 130, 88], [.52, 143, 116, 96], [.7, 190, 170, 132], [.86, 111, 104, 100], [2, 78, 70, 72]];
  const b = bands.find(q => h < q[0]); const n = (hash(x, y) - .5) * 30 + (fbm(x / 8, y / 8, 3, 64) - .5) * 45;
  return [clamp(b[1] + n, 0, 255), clamp(b[2] + n, 0, 255), clamp(b[3] + n, 0, 255)];
}));
export const rockTex = () => tex('rock', () => pixels(256, 256, (x, y) => {
  const n = fbm(x / 24, y / 24, 5, 32), m = fbm(x / 6, y / 6, 3, 128);
  const v = clamp(90 + n * 150 + (m - .5) * 70, 0, 255); return [v, v * .97, v * .93];
}));
/* cracked dry mud: distance to the nearest cell edge */
export const crackTex = () => tex('crack', () => {
  const cells = 7, pts = (i, j) => { const a = ((i % cells) + cells) % cells, b = ((j % cells) + cells) % cells; return [i + .15 + hash(a, b) * .7, j + .15 + hash(b + 31, a + 7) * .7]; };
  return pixels(512, 512, (x, y) => {
    const u = x / 512 * cells + (fbm(x / 32, y / 32, 3, 16) - .5) * .22, v = y / 512 * cells + (fbm(y / 32 + 5, x / 32, 3, 16) - .5) * .22;
    let d1 = 9, d2 = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const [px, py] = pts(Math.floor(u) + i, Math.floor(v) + j), d = Math.hypot(px - u, py - v); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    const e = smooth(.01, .085, d2 - d1), n = (hash(x, y) - .5) * 24 + (fbm(x / 20, y / 20, 3) - .5) * 40;
    return [clamp(lerp(58, 182 + n, e), 0, 255), clamp(lerp(40, 146 + n, e), 0, 255), clamp(lerp(28, 106 + n, e), 0, 255)];
  });
});
