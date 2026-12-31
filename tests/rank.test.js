import test from 'node:test';
import assert from 'node:assert/strict';
import { moves, ranker, ordered } from '../src/rank.js';
import { INPUTS, exampleInputs } from '../src/registry.js';
import { checkInputs } from '../src/inputs.js';
import { quiet, fix, programme, applying, near, nearShare } from './helpers.js';

const finish = (inputs, options) => { const r = ranker(inputs, options); while (!r.step(500)); return r; };
const row = (r, id) => r.rows.find((x) => x.id === id);

test('every range and every choice of the example gets a move, facts and goals none, and all moves are valid inputs', () => {
  const list = moves(exampleInputs()), ids = new Set(list.map((m) => m.id));
  for (const i of INPUTS) {
    const expected = i.kind === 'programmes' || i.role === 'choice' || (i.kind === 'range' && i.value.high > i.value.low);
    assert.equal(ids.has(i.id), expected, i.id);
  }
  for (const m of list) for (const end of [m.low, m.high]) assert.deepEqual(checkInputs(end.inputs).errors, [], `${m.id} ${end.text}`);
  assert.equal(new Set(list.map((m) => m.key)).size, list.length);
});

test('choices stop at their limits, and a move that goes nowhere is left out', () => {
  const m = moves({ ...exampleInputs(), 'plan.students': 0, 'plan.studyHours': 78 });
  assert.deepEqual([m.find((x) => x.id === 'plan.students')].map((x) => [x.low.text, x.high.text])[0], ['0', '1']);
  assert.deepEqual([m.find((x) => x.id === 'plan.studyHours')].map((x) => [x.low.text, x.high.text])[0], ['73', '80']);
  assert.ok(!moves(quiet()).some((x) => x.group === 'unknown'));
});

test('a cash ledger gives the exact swing: family support 3 to 5 million over 20 months is 40 million', () => {
  const r = finish(quiet({ 'money.family': { low: 3, likely: 4, high: 5 }, 'money.living': { low: 1, likely: 1.5, high: 2 } }), { versions: 200, seed: 1 });
  const f = row(r, 'money.family').results.savings, l = row(r, 'money.living').results.savings;
  near(f.high - f.low, 40, 1e-9); near(l.high - l.low, -20, 1e-9);
  assert.ok(f.clear && l.clear);
  assert.deepEqual(ordered(r.rows, 'savings', 'unknown').map((x) => x.id), ['money.family', 'money.living']);
});

test('one programme with a chance from 10 to 40 out of 100 moves the offers by 30', () => {
  const n = 4000, r = finish(quiet({ ...applying, 'masters.referenceGrade': 7.2, programmes: [programme('Alpha', { low: 10, likely: 20, high: 40 })] }), { versions: n, seed: 5 });
  const x = row(r, 'programmes');
  nearShare(x.results.offer.low, 0.1, n, 'low'); nearShare(x.results.offer.high, 0.4, n, 'high');
  const all = r.rows.find((y) => y.id === 'programmes' && y.group === 'choice');
  assert.equal(all.results.offer.low, 0); assert.ok(all.results.offer.high > 0.15);
});

test('a result that is best in the middle still ranks by how far it travels', () => {
  const rows = [
    { id: 'a', group: 'unknown', results: { x: { low: 5, high: 5, base: 9, clear: true } } },
    { id: 'b', group: 'unknown', results: { x: { low: 8, high: 10, base: 9, clear: true } } },
    { id: 'c', group: 'choice', results: { x: { low: 0, high: 90, base: 9, clear: true } } }];
  assert.deepEqual(ordered(rows, 'x', 'unknown').map((r) => r.id), ['a', 'b']);
});

test('slicing the work does not change the result', () => {
  const inputs = quiet({ 'money.family': { low: 3, likely: 4, high: 5 }, 'money.surpriseChance': fix(20), 'money.surpriseSize': { low: 1, likely: 2, high: 3 } });
  const one = ranker(inputs, { versions: 300, seed: 1 }); while (!one.step(1e9));
  const many = ranker(inputs, { versions: 300, seed: 1 }); let steps = 0; while (!many.step(70)) steps++;
  assert.ok(steps > 10); assert.deepEqual(many.rows, one.rows); assert.equal(many.done, many.total);
});

test('a choice from a list is compared with every other option, never with itself', () => {
  const m = moves({ ...exampleInputs(), 'plan.priority': 'study' }).filter((x) => x.id === 'plan.priority');
  assert.deepEqual(m.map((x) => x.key), ['plan.priority:lessons', 'plan.priority:equal']);
  assert.ok(m.every((x) => x.low.same && x.low.inputs['plan.priority'] === 'study' && x.high.inputs['plan.priority'] !== 'study'));
});
