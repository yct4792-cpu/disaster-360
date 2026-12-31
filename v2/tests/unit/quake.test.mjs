import test from 'node:test';
import assert from 'node:assert/strict';
import * as Q from '../../src/model/quake.js';

test('P waves arrive before S waves, later when farther', () => {
  const a = Q.arrivals(15), b = Q.arrivals(60);
  assert.ok(a.p < a.s && b.s > a.s);
});
test('soft soil shakes harder than rock in the same earthquake', () => {
  for (const M of [5, 6, 7, 8]) { const s = Q.simulate({M, dist: 30}); assert.ok(s.soft.pgv > s.rock.pgv * 1.2, `${M}: ${s.soft.pgv} ${s.rock.pgv}`); }
});
test('one magnitude gives different intensities at different distances', () => {
  const near = Q.simulate({M: 6, dist: 15}), far = Q.simulate({M: 6, dist: 60});
  assert.ok(near.rock.mmi > far.rock.mmi + .5);
});
test('a bigger earthquake shakes harder and the run repeats exactly', () => {
  const a = Q.simulate({M: 5}), b = Q.simulate({M: 7}), c = Q.simulate({M: 7});
  assert.ok(b.rock.pgv > a.rock.pgv * 5);
  assert.equal(b.soft.pgv, c.soft.pgv);
});
test('nothing moves before the first wave arrives', () => {
  const s = Q.simulate({M: 7, dist: 60});
  for (let i = 0; i < Math.floor(s.p / Q.DT) - 1; i++) { assert.equal(s.rock.acc[i], 0); assert.equal(s.soft.buildings[2].disp[i], 0); }
});
