import test from 'node:test';
import assert from 'node:assert/strict';
import * as V from '../../src/model/volcano.js';

test('lava keeps its volume, never goes negative and only advances', () => {
  const r = V.lava({size: 2});
  assert.ok(Math.abs(r.volume - r.added) < 1e-6 * r.added);
  assert.ok(r.min >= -1e-9);
  for (let i = 1; i < r.reach.length; i++) assert.ok(r.reach[i] >= r.reach[i - 1]);
  assert.ok(r.reach.at(-1) > 1);
});
test('lava follows the valley downhill', () => {
  const r = V.lava({size: 2}), h = r.frames.at(-1);
  let south = 0, north = 0;
  for (let k = 0; k < h.length; k++) { const z = Math.floor(k / V.LN) * V.LCELL - V.LSIZE / 2; if (z > 0) south += h[k]; else north += h[k]; }
  assert.ok(south > north * 5);
});
test('a pyroclastic current takes minutes where lava takes days', () => {
  const p = V.pdc({size: 2});
  assert.ok(p.peakKmh > 80, String(p.peakKmh));
  assert.ok(p.track.at(-1).s <= p.reachM + 1e-9);
  assert.ok(p.track.at(-1).s > 4000);
  assert.ok(V.pdc({size: 1}).reachM < p.reachM);
});
test('ash falls mainly downwind', () => {
  const [x, z] = V.VILLAGE;
  assert.ok(V.ashThickness(x, z, 6, {wind: 'village'}) > 10 * V.ashThickness(x, z, 6, {wind: 'away'}));
  assert.equal(V.ashThickness(x, z, 0, {wind: 'village'}), 0);
});
