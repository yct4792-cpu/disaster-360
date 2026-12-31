/* One source, two sites. A teaching model: a synthetic rock motion, a soft-soil layer modelled as a damped
   oscillator (so it amplifies and slows the shaking), and buildings as damped oscillators of their own.
   The numbers are plausible but simplified; this is not an engineering or forecasting tool. */
export const DT = .01, DURATION = 40, VP = 6, VS = 3.5;           // km/s
export const BUILDINGS = [{floors: 2, period: .2}, {floors: 5, period: .5}, {floors: 12, period: 1.2}];
export const SITE = {period: .8, damping: .12};                    // the soft layer

function rand(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
export const arrivals = dist => ({p: dist / VP, s: dist / VS});
export const rockPGV = (M, dist) => Math.pow(10, -.72 + .5 * M - Math.log10(dist));   // cm/s

/* damped oscillator driven by base acceleration (Newmark average acceleration) */
export function oscillator(acc, period, damping) {
  const w = 2 * Math.PI / period, k = w * w, c = 2 * damping * w, n = acc.length;
  const d = new Float64Array(n), v = new Float64Array(n), abs = new Float64Array(n);
  let a = -acc[0];
  for (let i = 1; i < n; i++) {
    const rhs = -acc[i] + (4 / (DT * DT)) * d[i - 1] + (4 / DT) * v[i - 1] + a + c * ((2 / DT) * d[i - 1] + v[i - 1]);
    d[i] = rhs / (4 / (DT * DT) + c * (2 / DT) + k);
    v[i] = 2 / DT * (d[i] - d[i - 1]) - v[i - 1];
    a = -acc[i] - c * v[i] - k * d[i];
    abs[i] = a + acc[i];
  }
  return {d, v, abs};
}
/* velocity and displacement by integration, with slow drift removed */
function integrate(a) {
  const n = a.length, v = new Float64Array(n), d = new Float64Array(n), alpha = 1 - DT * 2 * Math.PI * .15;
  for (let i = 1; i < n; i++) v[i] = alpha * (v[i - 1] + (a[i] + a[i - 1]) / 2 * DT);
  for (let i = 1; i < n; i++) d[i] = alpha * (d[i - 1] + (v[i] + v[i - 1]) / 2 * DT);
  return {v, d};
}
const peak = a => { let m = 0; for (const x of a) if (Math.abs(x) > m) m = Math.abs(x); return m; };
/* shaking intensity estimated from peak ground velocity (after Wald and others, 1999) */
export function intensity(pgv) {
  const hi = 3.47 * Math.log10(pgv) + 2.35, v = hi >= 5 ? hi : 2.1 * Math.log10(pgv) + 3.4;
  return Math.max(1, Math.min(10, v));
}
export const roman = v => ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][Math.round(v) - 1];

export function simulate({M = 6, dist = 30, seed = 11} = {}) {
  const n = Math.round(DURATION / DT) + 1, r = rand(seed), {p, s} = arrivals(dist);
  const dur = Math.pow(10, .3 * M - 1.1);
  const waves = Array.from({length: 40}, () => ({f: .4 + Math.pow(r(), 1.4) * 7, ph: r() * Math.PI * 2, a: .4 + r()}));
  const env = (t, at, rise) => t < at ? 0 : (1 - Math.exp(-(t - at) / rise)) * Math.exp(-Math.max(0, t - at - dur * .6) / (dur * .55));
  const raw = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const t = i * DT, e = .22 * env(t, p, .4) * Math.exp(-Math.max(0, t - p) / 4) + env(t, s, 1.1);
    if (!e) continue;
    /* bigger earthquakes carry more of their energy in slow waves */
    let v = 0; for (const w of waves) v += w.a * Math.sin(2 * Math.PI * w.f * t + w.ph) / (1 + Math.pow(w.f / (9 - M), 2));
    raw[i] = v * e;
  }
  const scale = rockPGV(M, dist) / peak(integrate(raw).v);      // raw is in cm/s2 after scaling
  const rockA = raw.map(x => x * scale);
  const softA = oscillator(rockA, SITE.period, SITE.damping).abs;
  const site = acc => {
    const {v, d} = integrate(acc), pgv = peak(v);
    const buildings = BUILDINGS.map(b => { const o = oscillator(acc, b.period, .05); return {...b, disp: o.d, peak: peak(o.d), drift: peak(o.d) / (b.floors * 300)}; });
    return {acc, vel: v, disp: d, pga: peak(acc) / 981, pgv, mmi: intensity(pgv), buildings};
  };
  return {opts: {M, dist, seed}, p, s, dur, rock: site(rockA), soft: site(softA)};
}
/* energy released, relative to magnitude 5 */
export const energyRatio = M => Math.pow(10, 1.5 * (M - 5));
