import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../src/model/tsunami.js';

test('a still sea stays still (no made-up waves from the sea floor)', () => {
  const r = T.createRun({amp: 0});
  for (let i = 0; i < 1500; i++) T.step(r);
  for (let i = 0; i < T.N; i++) if (r.h[i] > .02) { assert.ok(Math.abs(r.h[i] + r.z[i]) < 1e-6); assert.ok(Math.abs(r.q[i]) < 1e-6); }
});
test('water is conserved and depth never goes negative', () => {
  for (const lead of ['trough', 'crest']) {
    const s = T.simulate({amp: 7, lead});
    assert.ok(Math.abs(s.volumeError) < 1e-9, 'volume ' + s.volumeError);
    for (const f of s.frames) for (const v of f.eta) assert.ok(Number.isNaN(v) || v > -201);
  }
});
test('a bigger push gives a higher run-up and reaches farther inland', () => {
  const [a, b, c] = [2, 6, 12].map(amp => T.simulate({amp, lead: 'trough'}));
  assert.ok(a.runup < b.runup && b.runup < c.runup);
  assert.ok(a.inland < b.inland && b.inland < c.inland);
});
test('the wave grows as the water gets shallower', () => {
  const s = T.simulate({amp: 4, lead: 'crest'});
  assert.ok(s.crestNear > s.crestOff * 1.15, `${s.crestNear} ${s.crestOff}`);
});
test('the sea does not have to draw back first', () => {
  const trough = T.simulate({amp: 6, lead: 'trough'}), crest = T.simulate({amp: 6, lead: 'crest'});
  const first = s => { for (const f of s.frames) { const v = f.eta[T.NEARSHORE]; if (Math.abs(v) > .3) return Math.sign(v); } return 0; };
  assert.equal(first(crest), 1);
  assert.equal(first(trough), -1);
});
