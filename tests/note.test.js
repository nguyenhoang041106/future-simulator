import test from 'node:test';
import assert from 'node:assert/strict';
import { makeNote, noteName, dayText, plainText, valueText } from '../src/note.js';
import { INPUTS, BY_ID, MONTHS, exampleInputs } from '../src/registry.js';
import { runMany } from '../src/model.js';
import { summarise, mainResults } from '../src/summary.js';
import { outOf100 } from '../src/stats.js';
import { short } from '../src/story.js';
import { withChanges, OUTCOMES, valuesOf, meanOf, difference, tellDifference } from '../src/compare.js';
import { ranker, ordered } from '../src/rank.js';
import { makeForecast, scoreForecast, emptyRecord } from '../src/record.js';

const VERSIONS = 1000;
const inputs = exampleInputs(), run = runMany(inputs, { versions: VERSIONS, seed: 1 }), s = summarise(run, inputs);
const base = { day: '2026-12-31', model: '1.0.0', seed: 1, inputs, yours: [], run, s, plans: [], rank: null, record: emptyRecord() };
const plan = (name, changes) => { const changed = withChanges(inputs, changes); return { name, changes, inputs: changed, run: runMany(changed, { versions: VERSIONS, seed: 1 }) }; };
const section = (note, title) => { const at = note.indexOf(`\n## ${title}\n`); assert.ok(at > 0, `no section "${title}"`); const rest = note.slice(at + 4), end = rest.indexOf('\n## '); return end < 0 ? rest : rest.slice(0, end); };
const rows = (text) => text.split('\n').filter((l) => l.startsWith('|')).slice(2).map((l) => l.split(/(?<!\\)\|/).slice(1, -1).map((c) => c.trim()));

test('the note opens as a dated note with properties and says what it is not', () => {
  const note = makeNote(base);
  assert.match(note, /^---\ntags: \[future-simulator\]\ncreated: 2026-12-31\nupdated: 2026-12-31\n---\n\n# Future simulator, 31 December 2026\n\n\*\*This is not a prediction\.\*\*/);
  assert.ok(note.endsWith('\n') && !note.endsWith('\n\n') && !/\r|\t|undefined|NaN|null|\[object/.test(note));
  assert.equal(noteName('2026-12-31'), 'Future simulator 2026-12-31.md');
});

test('words line up left and figures right', () => {
  const note = makeNote(base), line = (title) => section(note, title).split('\n').filter((l) => l.startsWith('|'))[1];
  assert.equal(line('December 2028'), '| --- | ---: |'); assert.equal(line('Inputs used'), '| --- | --- | --- |');
});

test('the note says whose numbers these are', () => {
  assert.match(makeNote(base), new RegExp(`None of the ${INPUTS.length} inputs has been set or confirmed\\..*made-up student`));
  const some = makeNote({ ...base, yours: ['money.start', 'grades.startAverage', 'not an input'] });
  assert.match(some, new RegExp(`2 of ${INPUTS.length} inputs were set or confirmed`));
  const left = INPUTS.filter((i) => !['money.start', 'grades.startAverage'].includes(i.id)), n = (k) => left.filter((i) => i.status === k).length;
  assert.match(some, new RegExp(`${n('example')} still belong to a made-up student, ${n('guess')} are guesses and ${n('sourced')} come from a published figure`));
  assert.doesNotMatch(makeNote({ ...base, yours: INPUTS.map((i) => i.id) }), /made-up student/);
});

test('endings and main results are those of the run', () => {
  const note = makeNote(base);
  assert.deepEqual(rows(section(note, 'December 2028')), s.endings.map((e) => [e.label, outOf100(e.count / VERSIONS)]));
  assert.deepEqual(rows(section(note, 'Goals and risks')), mainResults(s, inputs).map((r) => [plainText(r.label), outOf100(r.share)]));
});

test('main results leave out what cannot happen', () => {
  const labels = (change) => { const v = withChanges(inputs, change); return mainResults(s, v).map((r) => r.label).join(); };
  assert.match(labels({}), /internship.*funded offer.*cash to leave/);
  assert.doesNotMatch(labels({ apply: 'none' }), /funded offer|cash/); assert.doesNotMatch(labels({ 'plan.internshipApplications': 0 }), /internship/);
  assert.deepEqual(mainResults(s, inputs).slice(0, 4).map((r) => r.share), [s.goals.savings, s.goals.income, s.goals.grade, s.belowZero]);
  assert.deepEqual(mainResults(s, inputs).slice(4).map((r) => r.share), [s.internship, s.anyOffer, s.shortOfCash]);
});

test('the course over time shows eight quarter ends with low, middle and high', () => {
  const found = rows(section(makeNote(base), 'Over time'));
  assert.equal(found.length, 8); assert.equal(found[0][0], 'March 2027'); assert.equal(found[7][0], 'December 2028');
  [2, 5, 8, 11, 14, 17, 20, 23].forEach((m, k) => ['savings', 'income', 'average'].forEach((key, j) => {
    const f = s.fans[key][m], d = key === 'average' ? 2 : 1;
    assert.equal(found[k][j + 1], `${short(f.p10, d)} / ${short(f.p50, d)} / ${short(f.p90, d)}`);
  }));
  assert.equal(MONTHS, 24);
});

test('plans are listed with their changes and the paired difference', () => {
  const more = plan('More students', { 'plan.students': 5 }), none = plan('Stay', { apply: 'none' }), text = section(makeNote({ ...base, plans: [more, none] }), 'Plans side by side');
  assert.ok(text.includes(`- **More students**: ${BY_ID['plan.students'].label} ${inputs['plan.students']} → 5`));
  assert.ok(text.includes('- **Stay**: Programmes you apply to → none of them'));
  const found = rows(text); assert.equal(found.length, OUTCOMES.length);
  OUTCOMES.forEach((o, k) => {
    const say = (r) => { const x = meanOf(valuesOf(o, r)); return o.kind === 'share' ? outOf100(x) : short(x, o.digits); };
    assert.equal(found[k][1], say(run));
    [more, none].forEach((p, j) => assert.equal(found[k][j + 2], `${say(p.run)} (${tellDifference(o, difference(valuesOf(o, run), valuesOf(o, p.run))).text})`));
  });
  assert.doesNotMatch(makeNote(base), /Plans side by side/);
});

test('a difference is put in words by its size and certainty', () => {
  const share = OUTCOMES.find((o) => o.key === 'job'), amount = OUTCOMES.find((o) => o.key === 'savings'), d = (mean, margin, more, fewer, clear = Math.abs(mean) > margin) => ({ mean, margin, more, fewer, clear });
  assert.deepEqual(tellDifference(share, d(0, 0, 0, 0)), { text: 'the same', versions: null });
  assert.deepEqual(tellDifference(share, d(0.123, 0.02, 0.15, 0.027)), { text: '+12.3 ± 2', versions: 'new in 15, gone in 3' });
  assert.deepEqual(tellDifference(amount, d(-4, 1, 0.1, 0.9)), { text: '−4 ± 1', versions: 'higher in 10, lower in 90' });
  assert.equal(tellDifference(amount, d(1, 2, 0.5, 0.5)).text, 'no clear difference');
  assert.equal(tellDifference(amount, d(3, 0.001, 0.9, 0)).text, '+3 ± 0.1'); // never shown as exactly nothing
  assert.equal(tellDifference(amount, d(0.01, 0.001, 0.9, 0)).text, 'less than 0.1 apart');
});

test('the ranking names the first three unknowns and choices that clearly move each result', () => {
  const r = ranker(inputs, { versions: 600, seed: 1 }); while (!r.step(5000));
  const text = section(makeNote({ ...base, rank: r.rows }), 'What matters most');
  for (const key of ['abroad', 'job', 'savings', 'income']) {
    const outcome = OUTCOMES.find((o) => o.key === key), part = text.slice(text.indexOf(`### ${outcome.label}`)), found = rows(part.slice(0, part.indexOf('\n### ', 5) + 1 || undefined));
    const want = ['unknown', 'choice'].flatMap((g) => ordered(r.rows, key, g).filter((x) => x.results[key].clear).slice(0, 3));
    assert.deepEqual(found.map((x) => x[1]), want.map((x) => plainText(x.label)), key);
    const say = (x) => (outcome.kind === 'share' ? outOf100(x) : short(x, outcome.digits));
    want.forEach((w, k) => assert.deepEqual(found[k].slice(2), [`${plainText(w.lowText)} → ${plainText(w.highText)}${w.unit ? ` ${w.unit}` : ''}`, `${say(w.results[key].low)} → ${say(w.results[key].high)}`]));
  }
  assert.doesNotMatch(makeNote(base), /What matters most/);
  const unclear = r.rows.map((x) => ({ ...x, results: Object.fromEntries(Object.entries(x.results).map(([k, v]) => [k, { ...v, clear: k !== 'job' && v.clear }])) }));
  assert.match(section(makeNote({ ...base, rank: unclear }), 'What matters most'), /job[^\n]*\n\nNothing clearly moves this result\./);
});

test('programmes and the chance they rest on are listed, marked as guesses', () => {
  const text = section(makeNote(base), "Master's programmes"), found = rows(text), ticked = inputs.programmes.filter((p) => p.apply);
  assert.match(text, /guess/); assert.equal(found.length, ticked.length);
  ticked.forEach((p, k) => assert.deepEqual(found[k], [plainText(p.name), `${p.chance.low} / ${p.chance.likely} / ${p.chance.high}`, outOf100(s.programmes[k].applied / VERSIONS), outOf100(s.programmes[k].offers / VERSIONS)]));
  const v = withChanges(inputs, { apply: 'none' }), r = runMany(v, { versions: 200, seed: 1 });
  assert.doesNotMatch(makeNote({ ...base, inputs: v, run: r, s: summarise(r, v) }), /Master's programmes/);
});

test('kept forecasts come with their score once months are known', () => {
  const f = makeForecast({ id: 'a', name: 'First', made: '2026-12-31', model: '1.0.0', seed: 1, run, inputs });
  const record = { forecasts: [f], happened: { months: { '2027-01': { savings: s.fans.savings[0].p50 }, '2027-02': { savings: 9999, income: 3 } }, events: { internship: { answer: true, month: '2027-05' } } } };
  const text = section(makeNote({ ...base, record }), 'Forecasts kept'), score = scoreForecast(f, record.happened);
  assert.deepEqual(rows(text), [['First', '31 December 2026', '1 of 2', `${score.measures.income.inside80} of 1`, 'none yet', `${short(score.brier, 2)} (1 known)`]]);
  assert.doesNotMatch(makeNote(base), /Forecasts kept/);
  assert.deepEqual(rows(section(makeNote({ ...base, record: { ...record, happened: { months: {}, events: {} } } }), 'Forecasts kept'))[0].slice(2), ['none yet', 'none yet', 'none yet', 'none yet']);
});

test('every input is in the note with its value and basis', () => {
  const found = rows(section(makeNote({ ...base, yours: ['money.start'] }), 'Inputs used'));
  const basis = { example: 'Example', guess: 'Guess', sourced: 'Has a source' };
  for (const i of INPUTS) {
    const row = found.find((r) => r[0] === plainText(i.label) && r[1] === plainText(valueText(i, inputs[i.id])));
    assert.ok(row, i.id); assert.equal(row[2], i.id === 'money.start' ? 'Yours' : basis[i.status], i.id);
  }
  assert.equal(found.length, INPUTS.length);
});

test('a value in words', () => {
  assert.equal(valueText(BY_ID['money.living'], { low: 5, likely: 6, high: 7.5 }), '5 / 6 / 7.5 million VND a month');
  assert.equal(valueText(BY_ID['money.living'], { low: 6, likely: 6, high: 6 }), '6 million VND a month');
  assert.equal(valueText(BY_ID['money.start'], -2.5), '-2.5 million VND');
  assert.equal(valueText(BY_ID['money.living'], { low: 6, likely: 6, high: 7 }), '6 / 6 / 7 million VND a month');
  assert.equal(dayText('2027-01-01'), '1 January 2027'); // also west of Greenwich, where that moment is still December
  const pick = INPUTS.find((i) => i.kind === 'pick'); assert.equal(valueText(pick, pick.options[1][0]), pick.options[1][1]);
  const month = INPUTS.find((i) => i.kind === 'month'); assert.equal(valueText(month, '2028-02'), 'February 2028');
  assert.match(valueText(BY_ID.terms, inputs.terms), /January 2027|February 2027/);
  assert.match(valueText(BY_ID.programmes, inputs.programmes), /^\d+ of \d+ ticked$/);
});

test('names that were typed in cannot become links, tags, comments, code or table cells', () => {
  const nasty = 'A | b [[Home]] #tag %%x%% `c` *d* _e_ <b>f</b> $g$ ==h== ~~i~~ ![[j]] \\ ^k\nnew line | 1 | 2 |\r\n---';
  const out = plainText(nasty);
  assert.ok(!/[\n\r]/.test(out));
  for (const c of ['|', '[', ']', '#', '%', '`', '*', '_', '<', '>', '$', '=', '~', '^']) for (let at = out.indexOf(c); at >= 0; at = out.indexOf(c, at + 1)) assert.equal(out[at - 1], '\\', `${c} at ${at} in ${out}`);
  assert.equal(plainText('Phạm Thị Hồng, 50% & "ok"'), 'Phạm Thị Hồng, 50% & "ok"');
  assert.equal(plainText('a\r\nb\t c'), 'a b c');
  assert.equal(plainText('x\u0000\u202Ey'), 'xy');
  assert.equal(plainText('https://a.example/b www.b.example'), 'https\\://a.example/b www\\.b.example');
  const v = withChanges(inputs, {}); v.programmes = [{ ...v.programmes[0], name: nasty, apply: true }]; const r = runMany(v, { versions: 200, seed: 1 });
  const p = { ...plan(nasty, { 'plan.students': 4 }) }, note = makeNote({ ...base, inputs: v, run: r, s: summarise(r, v), plans: [{ ...p, run: r }] });
  assert.doesNotMatch(note, /(?<!\\)\[\[|(?<!\\)#tag|(?<!\\)%%/);
  for (const title of ["Master's programmes", 'Plans side by side']) { const t = section(note, title).split('\n').filter((l) => l.startsWith('|')).map((l) => l.split(/(?<!\\)\|/).length); assert.equal(new Set(t).size, 1, title); }
});
