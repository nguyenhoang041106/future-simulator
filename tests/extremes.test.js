import test from 'node:test';
import assert from 'node:assert/strict';
import { INPUTS, exampleInputs } from '../src/registry.js';
import { checkInputs } from '../src/inputs.js';
import { runMany } from '../src/model.js';
import { summarise } from '../src/summary.js';
import { makeRng } from '../src/rng.js';

const spot = (u, i) => (u < 0.25 ? i.min : u < 0.5 ? i.max : i.min + ((i.max - i.min) * (u - 0.5)) * 2);

function randomInputs(k) {
  const rng = makeRng(77), inputs = exampleInputs();
  INPUTS.forEach((i, n) => {
    const u = (j) => rng(k, n + 1, j);
    if (u(9) < 0.4) return;
    if (i.kind === 'number') inputs[i.id] = spot(u(0), i);
    if (i.kind === 'whole') inputs[i.id] = Math.round(spot(u(0), i));
    if (i.kind === 'range') { const [low, likely, high] = [0, 1, 2].map((j) => spot(u(j), i)).sort((a, b) => a - b); inputs[i.id] = { low, likely, high }; }
    if (i.kind === 'month') { const m = Math.round(spot(u(0), i)); inputs[i.id] = `${2027 + Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}`; }
    if (i.kind === 'pick') inputs[i.id] = i.options[Math.floor(u(0) * i.options.length)][0];
    if (i.kind === 'programmes') inputs.programmes.forEach((p, j) => { p.apply = u(10 + j) < 0.5; });
  });
  return inputs;
}

test('any inputs the page accepts, extremes included, give finite and consistent results', () => {
  for (let k = 0; k < 400; k++) {
    const inputs = randomInputs(k);
    assert.deepEqual(checkInputs(inputs).errors, []);
    const run = runMany(inputs, { versions: 60, seed: k + 1 }), s = summarise(run, inputs);
    assert.equal(s.endings.reduce((n, e) => n + e.count, 0), 60);
    for (const f of Object.values(s.fans)) for (const r of f) {
      assert.ok(Object.values(r).every(Number.isFinite));
      assert.ok(r.p10 <= r.p25 && r.p25 <= r.p50 && r.p50 <= r.p75 && r.p75 <= r.p90);
    }
    assert.ok(run.average.every((g) => g >= 0 && g <= 10));
    assert.ok(run.income.every((x) => x >= 0));
    for (const p of s.programmes) assert.ok(p.offers <= p.applied);
  }
});
