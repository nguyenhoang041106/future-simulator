import test from 'node:test';
import assert from 'node:assert/strict';
import { INPUTS, BY_ID, SECTIONS, exampleInputs } from '../src/registry.js';
import { monthIndex, monthText, monthLabel, checkInputs, checkValue, parseFile, writeFile, parseNumber } from '../src/inputs.js';

test('months convert both ways and read naturally', () => {
  assert.equal(monthIndex('2027-01'), 0);
  assert.equal(monthIndex('2028-12'), 23);
  assert.equal(monthIndex('2029-02'), 25);
  assert.equal(monthText(17), '2028-06');
  assert.equal(monthLabel(17), 'Jun 2028');
  for (const bad of ['2027-13', '2027-1', 'June 2027', '', null, 202701]) assert.ok(Number.isNaN(monthIndex(bad)), String(bad));
});

test('every input is documented, and the examples pass their own checks', () => {
  const sections = new Set(SECTIONS.map((s) => s.id));
  assert.equal(new Set(INPUTS.map((i) => i.id)).size, INPUTS.length);
  for (const i of INPUTS) {
    assert.ok(i.label && sections.has(i.section), i.id);
    assert.ok(['choice', 'fact', 'assumption', 'goal'].includes(i.role), i.id);
    assert.ok(['example', 'guess', 'sourced'].includes(i.status), i.id);
    if (i.status === 'sourced') assert.match(i.source[1], /^https:\/\//, i.id);
  }
  assert.deepEqual(checkInputs(exampleInputs()), { errors: [], warnings: [] });
});

test('odds of jobs, internships and programmes are never marked as sourced', () => {
  for (const id of ['job.chanceEach', 'internship.chanceEach', 'programmes']) assert.equal(BY_ID[id].status, 'guess');
});

test('bad values are refused with a sentence that says what to do', () => {
  const cases = [
    ['money.living', { low: 6, likely: 5, high: 7 }, /order/],
    ['money.living', { low: 1, likely: 5 }, /number/],
    ['grades.startAverage', 11, /between 0 and 10/],
    ['grades.startAverage', NaN, /number/],
    ['plan.students', 2.5, /whole/],
    ['plan.priority', 'sleep', /one of/],
    ['plan.sideStart', '2027-99', /month/],
    ['job.chanceEach', { low: 0, likely: 5, high: 120 }, /between 0 and 100/],
    ['terms', [{ name: 'x', start: '2027-06', end: '2027-02', credits: 10 }], /ends before it starts/],
    ['terms', [{ name: 'a', start: '2027-02', end: '2027-06', credits: 1 }, { name: 'b', start: '2027-06', end: '2027-08', credits: 1 }], /overlap/],
    ['programmes', [{ id: 'a', name: 'A', apply: true, deadline: '2028-01', minGrade: null, graduateBy: null, chance: { low: 5, likely: 2, high: 9 } }], /order/],
    ['programmes', 'none', /list/],
  ];
  for (const [id, value, pattern] of cases) assert.match(checkValue(BY_ID[id], value) ?? '', pattern, id);
});

test('settings that quietly cancel each other out give a warning', () => {
  const warn = (change) => checkInputs({ ...exampleInputs(), ...change }).warnings.join(' | ');
  assert.match(warn({ 'plan.internshipStart': '2027-04' }), /internship/i);
  assert.match(warn({ 'grades.graduation': '2028-03' }), /Spring 2028/);
  assert.match(warn({ 'grades.graduation': '2028-09' }), /2029/);
  assert.match(warn({ 'plan.mastersHours': 0 }), /no hours/i);
});

test('a saved file loads back exactly, with the list of your own numbers', () => {
  const inputs = exampleInputs();
  inputs['money.start'] = 33;
  const text = writeFile({ name: 'Test', inputs, yours: ['money.start'] });
  const back = parseFile(text, exampleInputs(), []);
  assert.deepEqual(back.inputs, inputs);
  assert.deepEqual(back.yours, ['money.start']);
  assert.equal(back.name, 'Test');
  assert.deepEqual(back.notes, []);
});

test('a partial file from another tool changes only what it holds and marks it as yours', () => {
  const now = exampleInputs(); now['plan.students'] = 5;
  const text = JSON.stringify({ format: 'future-simulator-inputs', version: 1, inputs: { 'money.start': 12.5, 'money.living': { low: 4, likely: 5, high: 6 } } });
  const back = parseFile(text, now, ['plan.students']);
  assert.equal(back.inputs['plan.students'], 5);
  assert.equal(back.inputs['money.start'], 12.5);
  assert.deepEqual([...back.yours].sort(), ['money.living', 'money.start', 'plan.students']);
});

test('unusable entries in a file are skipped and named, never half applied', () => {
  const text = JSON.stringify({ format: 'future-simulator-inputs', version: 1, inputs: { 'money.start': 'lots', 'made.up': 3, 'plan.students': 1, __proto__: 1, constructor: 4 } });
  const back = parseFile(text, exampleInputs(), []);
  assert.equal(back.inputs['money.start'], exampleInputs()['money.start']);
  assert.equal(back.inputs['plan.students'], 1);
  assert.ok(!('made.up' in back.inputs));
  assert.equal(back.notes.length, 3);
  assert.match(back.notes.join(' '), /made\.up/);
});

test('files of another kind or a newer version are refused as a whole', () => {
  assert.throws(() => parseFile('{', exampleInputs(), []), /not a readable JSON/);
  assert.throws(() => parseFile('[]', exampleInputs(), []), /not an inputs file/);
  assert.throws(() => parseFile('{"format":"other"}', exampleInputs(), []), /not an inputs file/);
  assert.throws(() => parseFile('{"format":"future-simulator-inputs","version":2,"inputs":{}}', exampleInputs(), []), /newer/);
});

test('extra fields inside a list or range from a file are dropped', () => {
  const text = JSON.stringify({ format: 'future-simulator-inputs', version: 1, inputs: { 'money.family': { low: 1, likely: 2, high: 3, evil: '<b>' } } });
  assert.deepEqual(parseFile(text, exampleInputs(), []).inputs['money.family'], { low: 1, likely: 2, high: 3 });
});

test('typed numbers may use a comma or a point, and rubbish is not guessed at', () => {
  assert.equal(parseNumber('7,5'), 7.5);
  assert.equal(parseNumber(' 7.5 '), 7.5);
  assert.equal(parseNumber('-3'), -3);
  assert.equal(parseNumber('0.125'), 0.125);
  // 1.500 could mean 1.5 or 1500, so it is refused.
  for (const bad of ['1.500', '120,000', '', '1.000,5', '1,000,000', '5tr', '1e5', '--1']) assert.ok(Number.isNaN(parseNumber(bad)), bad);
});

test('plans travel with the inputs, and bad ones are skipped and named', () => {
  const inputs = exampleInputs(), plans = [{ name: 'More lessons', changes: { 'plan.students': 5, apply: 'none' } }];
  assert.deepEqual(parseFile(writeFile({ name: 'x', inputs, yours: [], plans }), inputs, []).plans, plans);
  assert.equal(parseFile(writeFile({ name: 'x', inputs, yours: [] }), inputs, []).plans, undefined);
  const odd = [{ name: 'Odd', changes: { 'plan.students': -1, 'plan.studyHours': 20, nonsense: 1, apply: 'some', terms: [] } }, { name: 5 }];
  const { plans: kept, notes } = parseFile(JSON.stringify({ format: 'future-simulator-inputs', version: 1, inputs: {}, plans: odd }), inputs, []);
  assert.deepEqual(kept, [{ name: 'Odd', changes: { 'plan.studyHours': 20 } }]);
  assert.equal(notes.length, 5);
});

test('at most three plans are kept', () => {
  const plans = Array.from({ length: 5 }, (_, k) => ({ name: `P${k}`, changes: {} })), r = parseFile(writeFile({ name: '', inputs: exampleInputs(), yours: [], plans }), exampleInputs(), []);
  assert.equal(r.plans.length, 3); assert.equal(r.notes.length, 2);
});
