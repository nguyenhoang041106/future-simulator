import test from 'node:test';
import assert from 'node:assert/strict';
import { runMany, ABROAD, JOB } from '../src/model.js';
import { summarise, pickVersion } from '../src/summary.js';
import { exampleInputs } from '../src/registry.js';
import { quiet, fix, programme, applying, near } from './helpers.js';

test('the four endings add up to every version', () => {
  const s = summarise(runMany(exampleInputs(), { versions: 2000, seed: 1 }), exampleInputs());
  assert.equal(s.endings.reduce((t, e) => t + e.count, 0), 2000);
  assert.deepEqual(s.endings.map((e) => e.key), ['abroad', 'job', 'looking', 'studying']);
});

test('fans hold ordered percentiles for each month, and one value when nothing is uncertain', () => {
  const s = summarise(runMany(exampleInputs(), { versions: 2000, seed: 1 }), exampleInputs());
  for (const f of ['savings', 'income', 'average']) {
    assert.equal(s.fans[f].length, 24);
    for (const p of s.fans[f]) assert.ok(p.p10 <= p.p25 && p.p25 <= p.p50 && p.p50 <= p.p75 && p.p75 <= p.p90, f);
  }
  const still = summarise(runMany(quiet({ 'money.start': 5, 'money.family': fix(1) }), { versions: 100, seed: 1 }), quiet());
  assert.deepEqual(still.fans.savings[3], { p10: 9, p25: 9, p50: 9, p75: 9, p90: 9 });
});

test('goals are measured on the days they name, and reaching a goal exactly counts', () => {
  // 1 million a month: 30 at the end of August 2028 from a start of 10.
  const inputs = quiet({ 'money.start': 10, 'money.family': fix(1), 'goals.savings': 30, 'goals.grade': 7.2, 'goals.income': 0.01 });
  const s = (change = {}) => summarise(runMany({ ...inputs, ...change }, { versions: 50, seed: 1 }), { ...inputs, ...change }).goals;
  assert.deepEqual(s(), { income: 0, savings: 1, grade: 1 });
  assert.equal(s({ 'goals.savings': 30.01 }).savings, 0);
});

test('the income goal uses the average month of 2027 only', () => {
  const inputs = quiet({ 'plan.sideHours': 12, 'plan.sideStart': '2027-07', 'side.rate': fix(1000), 'side.paidShare': fix(100) }); // 52 million a month from July
  const s = (goal) => summarise(runMany({ ...inputs, 'goals.income': goal }, { versions: 10, seed: 1 }), { ...inputs, 'goals.income': goal });
  assert.equal(s(26).goals.income, 1);
  assert.equal(s(26.1).goals.income, 0);
  near(s(1).income2027[0], 26, 1e-9);
});

test('programme counts say how many versions applied and how many got an offer', () => {
  const inputs = quiet({ ...applying, programmes: [programme('a', 50), programme('b', 100, { minGrade: 9 }), programme('c', 0)] });
  const s = summarise(runMany(inputs, { versions: 4000, seed: 2 }), inputs);
  assert.deepEqual(s.programmes.map((p) => [p.id, p.applied]), [['a', 4000], ['b', 0], ['c', 4000]]);
  near(s.programmes[0].offers / 4000, 0.5, 0.04);
  assert.equal(s.programmes[2].offers, 0);
});

test('job offers by month only grow', () => {
  const s = summarise(runMany(exampleInputs(), { versions: 1000, seed: 3 }), exampleInputs());
  for (let m = 1; m < 24; m++) assert.ok(s.jobByMonth[m] >= s.jobByMonth[m - 1]);
});

test('a middle version can be picked out for each ending', () => {
  const inputs = exampleInputs(), run = runMany(inputs, { versions: 3000, seed: 1 });
  for (const state of [ABROAD, JOB]) {
    const i = pickVersion(run, state, 0.5), values = [];
    for (let k = 0; k < run.versions; k++) if (run.state[k] === state) values.push(run.savings[k * 24 + 23]);
    values.sort((a, b) => a - b);
    assert.equal(run.state[i], state);
    assert.equal(run.savings[i * 24 + 23], values[Math.floor((values.length - 1) / 2)]);
  }
  assert.equal(pickVersion(runMany(quiet(), { versions: 10, seed: 1 }), ABROAD, 0.5), -1);
});
