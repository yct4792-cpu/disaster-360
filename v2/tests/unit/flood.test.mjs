import test from 'node:test';
import assert from 'node:assert/strict';
import {createRun, step, storage, balanceError, simulate, GW, GH, MINUTES} from '../../src/model/flood.js';

test('water balance: rain = infiltration + drains + river + storage (m3)', () => {
  for (const o of [{rain: 40}, {rain: 80}, {rain: 120, blocked: true}, {rain: 80, paved: true}]) {
    const run = createRun(o);
    while (run.time < MINUTES * 60) { step(run); if (run.time % 300 === 0) assert.ok(Math.abs(balanceError(run)) < 1e-3, `balance at ${run.time}s for ${JSON.stringify(o)}`); }
    assert.ok(run.ledger.rain > 0);
  }
});

test('depths are never negative', () => {
  const run = createRun({rain: 120, blocked: true});
  while (run.time < MINUTES * 60) { step(run); for (let i = 0; i < GW * GH; i++) assert.ok(run.d[i] >= 0); }
});

test('a dry town with no rain stays dry', () => {
  const run = createRun({rain: 0});
  for (let i = 0; i < 600; i++) step(run);
  assert.equal(storage(run), 0);
  assert.equal(run.ledger.rain, 0);
});

test('same seed and settings replay exactly', () => {
  const a = simulate({rain: 80, seed: 3}), b = simulate({rain: 80, seed: 3});
  assert.deepEqual(Array.from(a.frames.at(-1).depth), Array.from(b.frames.at(-1).depth));
  assert.equal(a.firstMinute, b.firstMinute);
});

test('School Street floods first in the default storm', () => {
  assert.equal(simulate({rain: 80}).firstStreet, 'B');
});

test('paving the green field floods sooner and deeper', () => {
  const green = simulate({rain: 80}), paved = simulate({rain: 80, paved: true});
  assert.ok(paved.firstMinute < green.firstMinute);
  assert.ok(paved.peakGauge > green.peakGauge);
  assert.ok(paved.final.ledger.infiltration < green.final.ledger.infiltration);
});

test('a blocked drain floods sooner and deeper', () => {
  const clear = simulate({rain: 80}), blocked = simulate({rain: 80, blocked: true});
  assert.ok(blocked.firstMinute < clear.firstMinute);
  assert.ok(blocked.peakGauge > clear.peakGauge);
  assert.ok(blocked.final.ledger.drainage < clear.final.ledger.drainage);
});

test('more rain never means less water at the gauge', () => {
  const [a, b, c] = [40, 80, 120].map(rain => simulate({rain}).peakGauge);
  assert.ok(a <= b && b <= c);
});
