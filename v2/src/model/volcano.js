/* A teaching volcano: one landscape, three different hazards with their own geometry and clocks.
   Lava: a thick-fluid cellular model (days). Pyroclastic current: a fast front along the valley (minutes).
   Ash: a wind-blown plume and the layer it leaves (hours). Simplified; not a hazard map. */
export const UNIT_M = 30;                       // one scene unit, horizontally
export const VENT = [0, 16];                    // low point of the crater rim, facing the valley
export const VILLAGE = [34, 232];
export const gullyX = z => 10 * Math.sin(z / 46);      // the valley the flows follow
function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; }
export function ground(x, z) {
  const r = Math.hypot(x, z);
  let h = 128 * Math.pow(Math.max(0, 1 - r / 300), 1.75);
  if (r < 18) h -= (1 - r / 18) * 14;                                   // crater
  if (z > 4) { const d = x - gullyX(z); h -= 9 * Math.exp(-((d / 13) ** 2)) * Math.min(1, (z - 4) / 28); }
  return h + (noise(x * .045, z * .045) - .5) * 4 * Math.min(1, r / 40) + 4 * Math.max(0, (r - 260) / 200);
}

/* ---------- lava ---------- */
export const LN = 112, LSIZE = 640, LCELL = LSIZE / LN, LAVA_DAYS = 10, LAVA_STEPS = 900;
const cellX = i => -LSIZE / 2 + (i + .5) * LCELL;
const VOL = [.5, 1.2, 2.2, 3.6], FLUID = [.035, .07, .11, .18];
export function lava({size = 2} = {}) {
  const z = new Float64Array(LN * LN), h = new Float64Array(LN * LN), next = new Float64Array(LN * LN);
  for (let j = 0; j < LN; j++) for (let i = 0; i < LN; i++) z[j * LN + i] = ground(cellX(i), cellX(j));
  const src = Math.floor((VENT[1] + 8 + LSIZE / 2) / LCELL) * LN + Math.floor((VENT[0] + LSIZE / 2) / LCELL);
  const rate = 1.4 * VOL[size], yieldDepth = 1.8, frames = [], reach = [];
  let added = 0, front = 0;
  for (let n = 0; n <= LAVA_STEPS; n++) {
    if (n % 15 === 0) {
      for (let k = 0; k < h.length; k++) if (h[k] > .12) { const d = Math.hypot(cellX(k % LN) - VENT[0], cellX(Math.floor(k / LN)) - VENT[1]); if (d > front) front = d; }
      frames.push(Float32Array.from(h)); reach.push(front * UNIT_M / 1000);
    }
    if (n < LAVA_STEPS * .7) { h[src] += rate; added += rate; }
    next.set(h);
    for (let j = 1; j < LN - 1; j++) for (let i = 1; i < LN - 1; i++) {
      const k = j * LN + i; if (h[k] <= yieldDepth) continue;
      const head = z[k] + h[k]; let total = 0; const nb = [k - 1, k + 1, k - LN, k + LN], d = [0, 0, 0, 0];
      for (let q = 0; q < 4; q++) { const diff = head - (z[nb[q]] + h[nb[q]]); if (diff > 0) { d[q] = diff; total += diff; } }
      if (!total) continue;
      const move = Math.min(h[k] - yieldDepth, total * .4) * FLUID[size];
      for (let q = 0; q < 4; q++) if (d[q]) { const m = move * d[q] / total; next[k] -= m; next[nb[q]] += m; }
    }
    h.set(next);
  }
  return {frames, reach, z, added, volume: h.reduce((a, b) => a + b, 0), min: Math.min(...h)};
}

/* ---------- pyroclastic density current ---------- */
export const PDC_MINUTES = 4;
export function pdc({size = 2} = {}) {
  const path = [];
  for (let zz = VENT[1]; zz <= 300; zz += 3) path.push([gullyX(zz), zz, ground(gullyX(zz), zz)]);
  const reachM = [1500, 3200, 7200, 9000][size];
  const track = [{t: 0, s: 0, v: 0}];
  let s = 0, t = 0;
  const slopeAt = m => { const k = Math.min(path.length - 2, Math.max(0, Math.floor(m / UNIT_M / 3))); const a = path[k], b = path[k + 1]; return Math.max(0, (a[2] - b[2]) / Math.hypot(b[0] - a[0], b[1] - a[1])) / 2; /* heights are drawn twice as tall */ };
  while (t < PDC_MINUTES * 60) {
    const remain = 1 - s / reachM;
    const v = remain <= .002 ? 0 : Math.min(55, 24 + 110 * slopeAt(s)) * Math.min(1, .35 + remain * 2);
    t += 1; s = Math.min(reachM, s + v); track.push({t, s, v});
  }
  return {path, track, reachM, peakKmh: Math.max(...track.map(p => p.v)) * 3.6, arrivalVillage: track.find(p => p.s >= Math.hypot(VILLAGE[0] - VENT[0], VILLAGE[1] - VENT[1]) * UNIT_M)?.t ?? null};
}

/* ---------- ash ---------- */
export const ASH_HOURS = 6;
export const PLUME_KM = [.8, 8, 26, 36];
const ASH_MM = [.3, 8, 60, 220];           // layer at 3 km straight downwind after six hours
export function windVec(wind) { const a = wind === 'away' ? Math.PI * 1.15 : wind === 'side' ? Math.PI * .45 : .15; return [Math.sin(a), Math.cos(a)]; }
export function ashThickness(x, z, hours, {size = 2, wind = 'village'} = {}) {
  const [wx, wz] = windVec(wind), along = (x * wx + z * wz) * UNIT_M / 1000, across = (x * wz - z * wx) * UNIT_M / 1000;
  const spread = .7 + Math.max(0, along) * .28;
  const d = along > 0 ? Math.exp(-along / 14) * Math.exp(-((across / spread) ** 2)) : Math.exp(-((Math.hypot(along, across) / .8) ** 2)) * .4;
  const arrived = Math.min(1, Math.max(0, hours * 35 - Math.max(0, along)) / 8);      // drifting at about 35 km an hour
  return ASH_MM[size] * d * 1.24 * arrived * Math.min(1, hours / ASH_HOURS + .02);
}
