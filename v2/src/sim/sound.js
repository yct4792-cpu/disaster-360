/* All sounds are made in the browser from filtered noise: wind, rain, rumble, fire, water, thunder, crashes. */
let ctx, master, noiseBuf, beds = {}, on = false;
const BEDS = {wind: ['bandpass', 420, .7, .5], rain: ['highpass', 2400, .5, .22], rumble: ['lowpass', 90, .9, 1.6], fire: ['bandpass', 1500, .8, .2], water: ['lowpass', 720, .6, .55], swarm: ['bandpass', 3400, 6, .5]};
function init() {
  const A = window.AudioContext || window.webkitAudioContext;
  if (!A) return false;
  ctx = new A(); master = ctx.createGain(); master.gain.value = .8; master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + .03 * w) / 1.03; d[i] = w * .55 + last * 3; }
  for (const [k, [type, f, q]] of Object.entries(BEDS)) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true; src.loopStart = Math.random();
    const flt = ctx.createBiquadFilter(); flt.type = type; flt.frequency.value = f; flt.Q.value = q;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(flt).connect(g).connect(master); src.start(0, Math.random() * 2);
    beds[k] = {g, flt, f};
  }
  return true;
}
export const soundOn = () => on;
export function setSound(v) {
  if (v && !ctx && !init()) return false;
  on = v;
  if (ctx) { if (v) ctx.resume(); else ctx.suspend(); }
  return on;
}
export function levels(l, t) {
  if (!on || !ctx) return;
  for (const k in beds) {
    const b = beds[k], v = (l[k] || 0) * BEDS[k][3];
    b.g.gain.setTargetAtTime(v, ctx.currentTime, .15);
    if (k === 'wind') b.flt.frequency.setTargetAtTime(b.f * (1 + .5 * Math.sin(t * .9) + .25 * Math.sin(t * 2.3)) * (.6 + (l.wind || 0)), ctx.currentTime, .2);
  }
}
export const quiet = () => levels({}, 0);
export function boom(vol = 1, {freq = 220, dur = 2.5, delay = 0} = {}) {
  if (!on || !ctx) return;
  const t = ctx.currentTime + delay;
  const src = ctx.createBufferSource(); src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(freq * 6, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, freq * .3), t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(Math.max(.002, vol * 1.6), t + .03); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  src.connect(f).connect(g).connect(master); src.start(t, Math.random()); src.stop(t + dur + .05);
}
