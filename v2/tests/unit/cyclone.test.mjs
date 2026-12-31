import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../../src/model/cyclone.js';

const series = (place, cat = 3) => Array.from({length: 241}, (_, i) => ({h: i / 20, ...C.station(place, i / 20, cat)}));
test('strongest wind sits near the radius of maximum wind, not in the middle', () => {
  assert.ok(C.gradientWind(C.RMAX, 3) > C.gradientWind(3, 3) * 3);
  assert.ok(C.gradientWind(C.RMAX, 3) > C.gradientWind(150, 3) * 2);
  assert.ok(Math.abs(C.gradientWind(C.RMAX, 3) - C.VMAX[3]) < 2);
});
test('a town on the track gets a calm eye and then wind from the other side', () => {
  const s = series('on'), eye = s.reduce((a, b) => b.r < a.r ? b : a);
  const before = s.find(x => x.h > eye.h - 1.6), after = s.find(x => x.h > eye.h + 1.6);
  assert.ok(eye.speed < before.speed * .35 && eye.speed < after.speed * .35);
  assert.ok(before.u * after.u < 0, 'east-west part of the wind flips');
});
test('pressure is lowest at closest approach', () => {
  const s = series('right'), low = s.reduce((a, b) => b.pressure < a.pressure ? b : a), near = s.reduce((a, b) => b.r < a.r ? b : a);
  assert.ok(Math.abs(low.h - near.h) < .06);
});
test('the side with onshore wind gets the bigger surge', () => {
  const peak = place => Math.max(...series(place).map(x => x.surge));
  assert.ok(peak('right') > peak('left') * 2, `${peak('right')} ${peak('left')}`);
});
test('a stronger category means more wind and more surge', () => {
  for (let c = 1; c < 5; c++) { assert.ok(C.gradientWind(C.RMAX, c) > C.gradientWind(C.RMAX, c - 1)); assert.ok(Math.max(...series('right', c).map(x => x.surge)) > Math.max(...series('right', c - 1).map(x => x.surge))); }
});
