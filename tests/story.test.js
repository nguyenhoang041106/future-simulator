import test from 'node:test';
import assert from 'node:assert/strict';
import { story, assumptionRows } from '../src/story.js';
import { compile } from '../src/model.js';
import { exampleInputs } from '../src/registry.js';
import { quiet, fix, programme, applying } from './helpers.js';

const lines = (inputs, run = 0) => story(compile(inputs, 1).version(run, true)).flatMap((m) => m.lines).join('\n');

test('the story tells the turning points in plain sentences', () => {
  const t = lines(quiet({ 'plan.jobSearchStart': '2028-04', 'plan.jobApplications': 400, 'job.chanceEach': fix(50) }));
  assert.match(t, /Term grade 7\.2/);
  assert.match(t, /Job offer\. Starts July 2028/);
  assert.match(t, /Graduated on time/);
});

test('the story says why a programme was skipped and why a place was not taken', () => {
  const base = { ...applying, 'masters.referenceGrade': 0, 'masters.gradeBonus': fix(500) };
  assert.match(lines(quiet({ ...base, programmes: [programme('Alpha', 100, { minGrade: 9 })] })), /Alpha not sent: grade average below its minimum/);
  assert.match(lines(quiet({ ...base, 'masters.hoursEach': fix(400), programmes: [programme('Alpha', 100)] })), /Alpha not sent: not enough hours/);
  let short = '';
  for (let i = 0; i < 20 && !/million short|needs/.test(short); i++) short = lines(quiet({ ...base, 'masters.upFront': fix(30), programmes: [programme('Alpha', 100)] }), i);
  assert.match(short, /Could not leave for Alpha: it needs 30 million and savings were 0/);
});

test('every event the model can raise has a sentence', () => {
  for (let i = 0; i < 400; i++) for (const m of story(compile(exampleInputs(), 1).version(i, true))) for (const l of m.lines) assert.ok(l && !/undefined|NaN|null/.test(l), l);
});

test('the assumptions of one version are listed with their place in the range', () => {
  const v = compile(exampleInputs(), 1).version(5, true), rows = assumptionRows(v, exampleInputs());
  const row = rows.find((x) => x.id === 'job.chanceEach');
  assert.ok(row.value >= 0.7 && row.value <= 6);          // shown in %, as typed
  assert.ok(row.place >= 0 && row.place <= 1);
  assert.ok(rows.every((x) => x.id !== 'money.tuition')); // no spread, nothing to show
});

test('the story says so when no internship application worked', () => {
  const none = compile(quiet({ 'plan.internshipApplications': 5 }), 1).version(0, true);
  assert.ok(story(none).some((m) => m.lines.includes('None of the internship applications worked.')));
  assert.ok(!story(compile(quiet(), 1).version(0, true)).some((m) => m.lines.some((l) => /internship/i.test(l))));
});
