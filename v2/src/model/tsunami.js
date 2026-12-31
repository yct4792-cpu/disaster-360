/* A one-dimensional shallow-water model of a tsunami crossing a shelf and running up a beach.
   Finite volumes with hydrostatic reconstruction (Audusse et al. 2004), so still water stays still and
   dry ground stays non-negative. A compressed teaching coast: the numbers are not a forecast. */
export const G = 9.81, DX = 20, X0 = -9000, X1 = 1800, N = Math.round((X1 - X0) / DX), DURATION = 600, DRY = .02;
export const x = i => X0 + (i + .5) * DX;
/* ground height (m) relative to still sea level; the shoreline is at x = 0 */
export function bed(px) {
  if (px < -6000) return -200;
  if (px < -1500) return -200 + (px + 6000) / 4500 * 180;       // continental slope
  if (px < 0) return -20 + (px + 1500) / 1500 * 20;             // shallow shelf
  if (px < 600) return px / 600 * 5;                            // coastal plain
  return 5 + (px - 600) / 1200 * 25;                            // foothills
}
/* sea surface pushed up (and down) by the seafloor at the start */
export function source(px, amp, lead = 'trough') {
  const g = (c, w) => Math.exp(-(((px - c) / w) ** 2));
  const landward = lead === 'trough' ? -.55 : 1, seaward = lead === 'trough' ? 1 : -.55;
  return amp * (seaward * g(-7600, 700) + landward * g(-6400, 600));
}

export function createRun({amp = 4, lead = 'trough'} = {}) {
  const z = new Float64Array(N), h = new Float64Array(N), q = new Float64Array(N);
  for (let i = 0; i < N; i++) { z[i] = bed(x(i)); h[i] = Math.max(0, -z[i] + (z[i] < 0 ? source(x(i), amp, lead) : 0)); }
  return {opts: {amp, lead}, z, h, q, time: 0, dh: new Float64Array(N), dq: new Float64Array(N), eta: new Float64Array(N), u: new Float64Array(N), se: new Float64Array(N), su: new Float64Array(N), boundary: 0};
}

const F = [0, 0];
function hll(hl, ul, hr, ur) {
  if (hl <= 0 && hr <= 0) { F[0] = F[1] = 0; return F; }
  const cl = Math.sqrt(G * hl), cr = Math.sqrt(G * hr);
  let sl = Math.min(ul - cl, ur - cr), sr = Math.max(ul + cl, ur + cr);
  if (hl <= 0) sl = ur - 2 * cr; if (hr <= 0) sr = ul + 2 * cl;
  const fl0 = hl * ul, fl1 = hl * ul * ul + .5 * G * hl * hl, fr0 = hr * ur, fr1 = hr * ur * ur + .5 * G * hr * hr;
  if (sl >= 0) { F[0] = fl0; F[1] = fl1; } else if (sr <= 0) { F[0] = fr0; F[1] = fr1; }
  else { F[0] = (sr * fl0 - sl * fr0 + sl * sr * (hr - hl)) / (sr - sl); F[1] = (sr * fl1 - sl * fr1 + sl * sr * (hr * ur - hl * ul)) / (sr - sl); }
  return F;
}

export function step(run, maxDt = 1) {
  const {z, h, q, dh, dq} = run;
  let fast = 1e-6;
  for (let i = 0; i < N; i++) if (h[i] > DRY) fast = Math.max(fast, Math.abs(q[i] / h[i]) + Math.sqrt(G * h[i]));
  const dt = Math.min(maxDt, .45 * DX / fast);
  dh.fill(0); dq.fill(0);
  /* second-order: limited slopes of surface level and speed, so a long wave is not smeared away */
  const {eta, u, se, su} = run;
  for (let i = 0; i < N; i++) { u[i] = h[i] > DRY ? q[i] / h[i] : 0; eta[i] = h[i] + z[i]; }
  const mm = (a, b) => a * b <= 0 ? 0 : Math.abs(a) < Math.abs(b) ? a : b;
  for (let i = 0; i < N; i++) {
    const wet = i > 0 && i < N - 1 && h[i] > .3 && h[i - 1] > .3 && h[i + 1] > .3;
    se[i] = wet ? mm(eta[i] - eta[i - 1], eta[i + 1] - eta[i]) : 0;
    su[i] = wet ? mm(u[i] - u[i - 1], u[i + 1] - u[i]) : 0;
  }
  for (let f = 0; f <= N; f++) {
    const l = Math.max(0, f - 1), r = Math.min(N - 1, f);
    const side = (i, s) => { const hh = Math.max(0, h[i] + .5 * s * (se[i] - (se[i] ? (z[Math.min(N - 1, i + 1)] - z[Math.max(0, i - 1)]) / 2 : 0))); return hh; };
    /* bed at each side follows from level minus depth, so a lake at rest has equal levels and no flux */
    const hL = f === 0 ? h[l] : side(l, 1), hR = f === N ? h[r] : side(r, -1);
    const zL = (f === 0 ? eta[l] : eta[l] + .5 * se[l]) - hL, zR = (f === N ? eta[r] : eta[r] - .5 * se[r]) - hR;
    const uL = f === 0 ? u[l] : u[l] + .5 * su[l];
    let uR = f === N ? u[r] : u[r] - .5 * su[r];
    if (f === N) uR = -uL;                                    // wall at the inland end (never reached)
    const zf = Math.max(zL, zR);
    const hl = Math.max(0, hL + zL - zf), hr = Math.max(0, hR + zR - zf);
    hll(hl, uL, hr, uR);
    if (f === 0) run.boundary += F[0] * dt;
    if (f > 0) { dh[l] -= F[0]; dq[l] -= F[1] + .5 * G * (hL * hL - hl * hl); }
    if (f < N) { dh[r] += F[0]; dq[r] += F[1] + .5 * G * (hR * hR - hr * hr); }
  }
  /* bed slope inside each cell (between its two reconstructed faces) */
  for (let i = 1; i < N - 1; i++) if (se[i]) {
    const hW = Math.max(0, h[i] - .5 * (se[i] - (z[i + 1] - z[i - 1]) / 2)), hE = Math.max(0, h[i] + .5 * (se[i] - (z[i + 1] - z[i - 1]) / 2));
    const zW = eta[i] - .5 * se[i] - hW, zE = eta[i] + .5 * se[i] - hE;
    dq[i] -= .5 * G * (hW + hE) * (zE - zW);
  }
  for (let i = 0; i < N; i++) {
    h[i] = Math.max(0, h[i] + dt / DX * dh[i]);
    q[i] += dt / DX * dq[i];
    if (h[i] <= DRY) { q[i] = 0; continue; }
    /* bottom friction (Manning), rougher on land */
    const n = z[i] > 0 ? .05 : .025, u = q[i] / h[i];
    q[i] /= 1 + dt * G * n * n * Math.abs(u) / Math.pow(h[i], 4 / 3);
  }
  run.time += dt;
  return dt;
}
export const volume = run => { let s = 0; for (let i = 0; i < N; i++) s += run.h[i]; return s * DX; };
export const OFFSHORE = Math.round((-4000 - X0) / DX), NEARSHORE = Math.round((-420 - X0) / DX);

export function simulate(opts, {every = 3} = {}) {
  const run = createRun(opts), frames = [];
  const v0 = volume(run);
  let runup = 0, inland = 0, crestOff = 0, crestNear = 0, drawback = 0, arrival = null;
  const track = () => {
    for (let i = 0; i < N; i++) if (x(i) > 0 && run.h[i] > .1) { if (run.z[i] > runup) runup = run.z[i]; if (x(i) > inland) inland = x(i); }
    crestOff = Math.max(crestOff, run.h[OFFSHORE] + run.z[OFFSHORE]);
    const near = run.h[NEARSHORE] + run.z[NEARSHORE];
    crestNear = Math.max(crestNear, near); drawback = Math.min(drawback, near);
    if (arrival === null && run.h[NEARSHORE] + run.z[NEARSHORE] > .5) arrival = run.time;
  };
  const push = () => {
    const eta = new Float32Array(N), u = new Float32Array(N);
    for (let i = 0; i < N; i++) { eta[i] = run.h[i] > DRY ? run.h[i] + run.z[i] : NaN; u[i] = run.h[i] > DRY ? run.q[i] / run.h[i] : 0; }
    frames.push({t: run.time, eta, u, runup, inland});
  };
  push();
  for (let next = every; next <= DURATION + 1e-9; next += every) {
    while (run.time < next - 1e-9) { step(run, next - run.time); track(); }
    push();
  }
  return {opts: run.opts, z: run.z, frames, every, runup, inland, crestOff, crestNear, drawback, arrival, volumeError: (volume(run) - v0 - run.boundary) / v0};
}
