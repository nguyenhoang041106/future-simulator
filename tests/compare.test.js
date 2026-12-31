import test from 'node:test';
import assert from 'node:assert/strict';
import { OUTCOMES, valuesOf, difference, withChanges } from '../src/compare.js';
import { runMany } from '../src/model.js';
import { summarise } from '../src/summary.js';
import { exampleInputs } from '../src/registry.js';
import { quiet, fix, near, W } from './helpers.js';

const outcome = (key) => OUTCOMES.find((o) => o.key === key);
const compare = (key, a, b, versions = 4000) => difference(...[a, b].map((x) => valuesOf(outcome(key), runMany(x, { versions, seed: 3 }))));

test('a plan compared with itself shows no difference and no margin', () => {
  for (const o of OUTCOMES) assert.deepEqual(compare(o.key, exampleInputs(), exampleInputs(), 500), { mean: 0, margin: 0, clear: false, more: 0, fewer: 0 }, o.key);
});

test('paired differences follow the usual formula', () => {
  // differences 1, 0, 2, 1: mean 1, sample deviation sqrt(2/3)
  const d = difference(Float64Array.of(0, 5, 1, 1), Float64Array.of(1, 5, 3, 2));
  near(d.mean, 1, 1e-12); near(d.margin, 2.576 * Math.sqrt(2 / 3 / 4), 1e-12);
  assert.equal(d.more, 0.75); assert.equal(d.fewer, 0);
});

test('one more certain student is worth exactly its lessons', () => {
  const base = quiet({ 'plan.students': 1, 'plan.lessonHours': 2, 'tutoring.price': fix(100) });
  const d = compare('savings', base, withChanges(base, { 'plan.students': 2 }), 50);
  near(d.mean, (20 * 2 * W * 100) / 1000, 1e-9); // 20 months to the end of August 2028
  assert.ok(d.clear); assert.equal(d.more, 1);
  near(compare('income', base, withChanges(base, { 'plan.students': 2 }), 50).mean, (2 * W * 100) / 1000, 1e-9);
});

test('a change that cannot reach an outcome leaves it exactly alone, although the plans are full of luck', () => {
  const base = exampleInputs(), d = compare('job', { ...base, programmes: [] }, { ...base, programmes: [], 'money.start': 500 });
  assert.equal(d.mean, 0); assert.equal(d.margin, 0);
});

test('shared luck makes the margin much smaller than two separate runs would give', () => {
  const base = exampleInputs(), more = withChanges(base, { 'money.start': 12 });
  const a = valuesOf(outcome('savings'), runMany(base, { versions: 4000, seed: 3 })), b = valuesOf(outcome('savings'), runMany(more, { versions: 4000, seed: 4 }));
  assert.ok(compare('savings', base, more).margin * 5 < difference(a, b).margin);
});

test('changes do not touch the plan they start from', () => {
  const base = exampleInputs(), changed = withChanges(base, { terms: [] });
  changed.programmes[0].apply = false;
  assert.deepEqual(base, exampleInputs());
});

test('a plan can apply to no programme or to all of them, whatever else is ticked', () => {
  const base = exampleInputs();
  assert.ok(withChanges(base, { apply: 'none' }).programmes.every((p) => !p.apply));
  assert.ok(withChanges(base, { apply: 'all' }).programmes.every((p) => p.apply));
  assert.equal('apply' in withChanges(base, { apply: 'all' }), false);
});

test('outcomes agree with the summary the page shows', () => {
  const inputs = exampleInputs(), run = runMany(inputs, { versions: 1000, seed: 2 }), s = summarise(run, inputs), mean = (key) => valuesOf(outcome(key), run).reduce((a, b) => a + b) / 1000;
  near(mean('abroad'), s.endings[0].count / 1000, 1e-9); near(mean('job'), s.endings[1].count / 1000, 1e-9);
  near(mean('offer'), s.anyOffer, 1e-9); near(mean('internship'), s.internship, 1e-9); near(mean('belowZero'), s.belowZero, 1e-9);
  near(mean('income'), s.income2027.reduce((a, b) => a + b) / 1000, 1e-9);
});

test('a mean difference inside its margin is not called clear', () => {
  const d = difference(Float64Array.of(0, 0, 0, 0), Float64Array.of(3, -2, 1, -1));
  near(d.mean, 0.25, 1e-12); assert.equal(d.clear, false);
});
