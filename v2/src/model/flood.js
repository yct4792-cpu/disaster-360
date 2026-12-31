/* Teaching model of a street flood on a small grid. Synthetic town, synthetic values: NOT a forecast.
   Each step: rain -> infiltration (never more than the water there) -> drain outlets (bounded) ->
   downhill transfers (double buffered, never more than the cell holds) -> loss to the river.
   Left out on purpose: momentum, pipe flow and surcharge, tides, soil saturation, debris, evaporation. */

export const GW = 40;          // cells east-west
export const GH = 52;          // cells north (hill) to south (river)
export const CELL = 5;         // metres
export const AREA = CELL * CELL;
export const MINUTES = 60;
const DT = 2;                  // seconds

export const GROUND = {ROAD: 0, ROOF: 1, GARDEN: 2, COMMON: 3, HILL: 4, DRAIN: 5, RIVER: 6, BANK: 7};
/* infiltration in mm/h */
const SOAK = {0: 1, 1: 0, 2: 18, 3: 30, 4: 40, 5: 0, 6: 0, 7: 10};

/* the three streets the learner chooses between (rows of the grid) */
export const STREETS = [
  {id: 'A', row: 17, name: ['山脚路', 'Hill Road']},
  {id: 'B', row: 29, name: ['学校街', 'School Street']},
  {id: 'C', row: 43, name: ['河边路', 'River Road']}
];
export const DRAIN_DEPTH = .6;               // metres the monsoon drain is cut below the road
export const GAUGE = {x: 22, y: 29};          // depth gauge on the road by the school steps

function hash(x, y, seed) { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 2246822519); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967295; }
const lerp = (a, b, t) => a + (b - a) * t;
function piece(y, pts) { if (y <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (y <= pts[i][0]) return lerp(pts[i - 1][1], pts[i][1], (y - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0])); return pts[pts.length - 1][1]; }

/* ground height profile from hill (north) to river (south); School Street sits in a shallow dip */
const PROFILE = [[0, 17], [6, 11], [12, 6], [17, 3.9], [23, 2.9], [29, 2.0], [35, 2.55], [43, 2.3], [46, 1.6], [47, .2], [51, -.6]];

export function buildTown(seed = 1, {paved = false} = {}) {
  const n = GW * GH, z = new Float64Array(n), kind = new Uint8Array(n);
  const set = (x, y, k) => { kind[y * GW + x] = k; };
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const i = y * GW + x;
    let k = y < 12 ? GROUND.HILL : y >= 47 ? GROUND.RIVER : y >= 45 ? GROUND.BANK : GROUND.GARDEN;
    /* a gentle cross-slope towards the school gives School Street its low point */
    const cross = Math.abs(x - GAUGE.x) / GW * (y > 20 && y < 38 ? 1.0 : .3);
    z[i] = piece(y, PROFILE) + (y < 45 ? cross : 0) + (hash(x, y, seed) - .5) * (y < 12 ? .8 : .06);
    kind[i] = k;
  }
  /* the common field uphill of School Street: the "green space or paving" choice */
  for (let y = 19; y <= 27; y++) for (let x = 9; x <= 31; x++) set(x, y, paved ? GROUND.ROAD : GROUND.COMMON);
  /* shophouse rows facing the three streets */
  const rows = [[14, 15], [19, 20], [31, 33], [39, 41]];
  for (const [y0, y1] of rows) for (let x = 2; x < GW - 2; x++) {
    if (x % 6 === 1 || x % 6 === 2 && y0 === 19) continue;
    if (y0 === 19 && x >= 9 && x <= 31) continue;
    for (let y = y0; y <= y1; y++) set(x, y, GROUND.ROOF);
  }
  /* the school, just below the street, with a yard */
  for (let y = 31; y <= 37; y++) for (let x = 17; x <= 27; x++) set(x, y, y <= 32 ? GROUND.ROAD : GROUND.ROOF);
  /* streets, each with a monsoon drain on the downhill side */
  for (const s of STREETS) for (let x = 0; x < GW; x++) { set(x, s.row, GROUND.ROAD); set(x, s.row - 1, GROUND.ROAD); set(x, s.row + 1, GROUND.DRAIN); }
  /* lanes running downhill */
  for (let y = 13; y < 45; y++) for (const x of [1, GW - 2]) if (kind[y * GW + x] !== GROUND.DRAIN) set(x, y, GROUND.ROAD);
  for (let i = 0; i < n; i++) if (kind[i] === GROUND.DRAIN) z[i] -= DRAIN_DEPTH;
  return {z, kind};
}

/* rain rate (mm/h) at a minute: builds up, holds, eases off. `peak` is the chosen value. */
export const rainAt = (min, peak) => peak * (min < 8 ? .35 + .65 * min / 8 : min < 40 ? 1 : Math.max(.25, 1 - (min - 40) / 20 * .75));

/* outlet capacity of one drain cell in litres per second */
export const DRAIN_LPS = 3;
export const BLOCKED_FACTOR = .12;

export function createRun({rain = 80, paved = false, blocked = false, seed = 1} = {}) {
  const town = buildTown(seed, {paved});
  const n = GW * GH;
  const run = {
    opts: {rain, paved, blocked, seed}, z: town.z, kind: town.kind,
    d: new Float64Array(n), next: new Float64Array(n), time: 0,
    ledger: {rain: 0, infiltration: 0, drainage: 0, boundary: 0}
  };
  return run;
}

export function step(run, dt = DT) {
  const {z, kind, d, next, ledger} = run, {rain, blocked} = run.opts;
  const rate = rainAt(run.time / 60, rain) / 1000 / 3600;   // m of water per second
  const cap = DRAIN_LPS / 1000 * (blocked ? BLOCKED_FACTOR : 1) * dt / AREA; // m per step
  for (let i = 0; i < d.length; i++) {
    const k = kind[i];
    let w = d[i];
    if (k !== GROUND.RIVER) { const add = rate * dt; w += add; ledger.rain += add * AREA; }
    const soak = Math.min(w, SOAK[k] / 1000 / 3600 * dt);
    w -= soak; ledger.infiltration += soak * AREA;
    if (k === GROUND.DRAIN) { const out = Math.min(w, cap); w -= out; ledger.drainage += out * AREA; }
    d[i] = w; next[i] = w;
  }
  const flow = [0, 0, 0, 0], nb = [0, 0, 0, 0];
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const i = y * GW + x, w = d[i];
    if (w <= 1e-7) continue;
    const head = z[i] + w;
    nb[0] = x > 0 ? i - 1 : -1; nb[1] = x < GW - 1 ? i + 1 : -1; nb[2] = y > 0 ? i - GW : -1; nb[3] = y < GH - 1 ? i + GW : -1;
    let total = 0;
    for (let k = 0; k < 4; k++) {
      const j = nb[k]; flow[k] = 0;
      if (j < 0) continue;
      const diff = head - (z[j] + d[j]);
      if (diff <= 0) continue;
      /* deeper water and steeper drops move faster; capped so a step stays stable */
      flow[k] = Math.min(diff * .2, w) * Math.min(1, .18 + Math.sqrt(w) * 1.4 + diff * .2);
      total += flow[k];
    }
    if (total <= 0) continue;
    const scale = total > w ? w / total : 1;
    for (let k = 0; k < 4; k++) if (flow[k] > 0) { const q = flow[k] * scale; next[i] -= q; next[nb[k]] += q; }
  }
  for (let i = 0; i < d.length; i++) {
    let w = Math.max(0, next[i]);
    if (kind[i] === GROUND.RIVER && w > 0) { ledger.boundary += w * AREA; w = 0; }
    d[i] = w;
  }
  run.time += dt;
}

export const storage = run => { let s = 0; for (let i = 0; i < run.d.length; i++) s += run.d[i]; return s * AREA; };
export const balanceError = run => run.ledger.rain - run.ledger.infiltration - run.ledger.drainage - run.ledger.boundary - storage(run);

/* deepest water on a street's road cells (m) */
export function streetDepth(run, row) { let m = 0; for (let x = 0; x < GW; x++) for (const y of [row - 1, row]) { const v = run.d[y * GW + x]; if (v > m) m = v; } return m; }

export const OVERFLOW_AT = .1;   // metres of water on a road counts as flooded

/* run the whole hour once and keep a frame every half minute for replay, rewind and graphs */
export function simulate(opts, {every = 30} = {}) {
  const run = createRun(opts);
  const frames = [], first = {};
  const push = () => {
    const depth = Float32Array.from(run.d);
    const streets = STREETS.map(s => streetDepth(run, s.row));
    STREETS.forEach((s, k) => { if (first[s.id] === undefined && streets[k] >= OVERFLOW_AT) first[s.id] = run.time / 60; });
    frames.push({min: run.time / 60, depth, gauge: run.d[GAUGE.y * GW + GAUGE.x], streets, rain: rainAt(run.time / 60, run.opts.rain), ledger: {...run.ledger}, storage: storage(run)});
  };
  push();
  while (run.time < MINUTES * 60 - 1e-9) {
    step(run);
    if (run.time % every === 0) push();
  }
  const ids = Object.keys(first).sort((a, b) => first[a] - first[b]);
  return {opts: run.opts, z: run.z, kind: run.kind, frames, first, firstStreet: ids[0] || null, firstMinute: ids.length ? first[ids[0]] : null,
    peakGauge: Math.max(...frames.map(f => f.gauge)), peakStreets: STREETS.map((s, k) => Math.max(...frames.map(f => f.streets[k]))), balance: balanceError(run), final: run};
}
