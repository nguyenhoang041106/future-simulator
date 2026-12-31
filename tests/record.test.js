import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, makeForecast, scoreForecast, miss, emptyRecord, writeRecord, parseRecord } from '../src/record.js';
import { runMany } from '../src/model.js';
import { summarise } from '../src/summary.js';
import { exampleInputs } from '../src/registry.js';
import { makeRng } from '../src/rng.js';
import { quiet, near } from './helpers.js';

const forecast = (inputs = exampleInputs(), made = '2026-12-31') => makeForecast({ id: 'f1', name: 'Test', made, model: '0.2.0', seed: 1, run: runMany(inputs, { versions: 2000, seed: 1 }), inputs });
const monthly = (values) => ({ months: Object.fromEntries(Object.entries(values).map(([m, savings]) => [m, { savings }])), events: {} });

test('the miss of a forecast that names one number is the plain distance', () => {
  near(miss(LEVELS.map(() => 10), 13), 3, 1e-12); near(miss(LEVELS.map(() => 10), 4), 6, 1e-12);
});

test('the miss of a uniform forecast is close to the exact CRPS', () => {
  // uniform on 0..1: CRPS = y^3/3 + (1-y)^3/3
  for (const y of [0.1, 0.5, 0.8]) near(miss(LEVELS, y), y ** 3 / 3 + (1 - y) ** 3 / 3, 0.012, `y=${y}`);
});

test('the honest forecast has the lowest expected miss, so hedging and false confidence both cost', () => {
  const rng = makeRng(9); let honest = 0, wide = 0, narrow = 0, shifted = 0;
  for (let i = 0; i < 4000; i++) {
    const y = rng(i, 1, 1);
    honest += miss(LEVELS, y); wide += miss(LEVELS.map((p) => 3 * p - 1), y); narrow += miss(LEVELS.map((p) => 0.45 + 0.1 * p), y); shifted += miss(LEVELS.map((p) => p + 0.3), y);
  }
  assert.ok(honest < wide && honest < narrow && honest < shifted);
});

test('months count only after the month the forecast was made', () => {
  const h = monthly({ '2027-01': 10, '2027-02': 11, '2027-03': 12 });
  assert.equal(scoreForecast(forecast(), h).measures.savings.months.length, 3);
  assert.deepEqual(scoreForecast(forecast(exampleInputs(), '2027-02-03'), h).measures.savings.months.map((m) => m.month), [2]);
});

test('band counts, bias and miss on a ledger without luck', () => {
  const f = forecast(quiet({ 'money.start': 10 })); // savings stay at exactly 10
  const s = scoreForecast(f, monthly({ '2027-01': 10, '2027-02': 13, '2027-03': 9 })).measures.savings;
  assert.equal(s.inside80, 1); near(s.bias, (0 - 3 + 1) / 3, 1e-9); near(s.miss, 4 / 3, 1e-9);
  assert.equal(scoreForecast(f, monthly({})).measures.savings.months.length, 0);
});

test('yes-or-no questions are scored with the Brier score once they are known', () => {
  const f = { ...forecast(), events: { internship: 0.7, offer: 0.2, job: 0.9, abroad: 0.1 } };
  const s = scoreForecast(f, { months: {}, events: { internship: { answer: true, month: '2027-05' }, offer: { answer: false, month: '2028-05' }, job: { answer: true, month: '2026-12' } } });
  assert.deepEqual(s.events.map((e) => e.key), ['internship', 'offer']); // the job was known before the forecast month ended
  near(s.brier, (0.09 + 0.04) / 2, 1e-12);
});

test('a calibrated world lands in the 8-in-10 band 8 times in 10', () => {
  const inputs = exampleInputs(), f = forecast(inputs), truth = runMany(inputs, { versions: 3000, seed: 99 }); let inside = 0;
  for (let i = 0; i < 3000; i++) inside += scoreForecast(f, monthly({ '2028-03': truth.savings[i * 24 + 14] })).measures.savings.inside80;
  near(inside / 3000, 0.8, 0.045);
});

test('a record survives writing and reading', () => {
  const record = { forecasts: [forecast()], happened: { months: { '2027-01': { savings: 12, income: 4.5 } }, events: { internship: { answer: false, month: '2027-06' } } } };
  assert.deepEqual(parseRecord(writeRecord(record), emptyRecord()), { record, notes: [] });
});

test('a partial record adds months and keeps the rest', () => {
  const now = { forecasts: [forecast()], happened: { months: { '2027-01': { savings: 12, average: 7.2 } }, events: {} } };
  const { record } = parseRecord(JSON.stringify({ format: 'future-simulator-record', version: 1, happened: { months: { '2027-01': { savings: 13 }, '2027-02': { income: 5 } } } }), now);
  assert.deepEqual(record.happened.months, { '2027-01': { savings: 13, average: 7.2 }, '2027-02': { income: 5 } });
  assert.equal(record.forecasts.length, 1); assert.equal(now.happened.months['2027-01'].savings, 12);
});

test('bad entries are skipped and named, other files refused', () => {
  const bad = { ...forecast(), id: 'f2', monthly: { savings: [[1]] } };
  const { record, notes } = parseRecord(JSON.stringify({ format: 'future-simulator-record', version: 1, forecasts: [bad, { ...forecast(), id: 'f3', made: '2027-02-31' }], happened: { months: { '2031-01': { savings: 1 }, '2027-03': { savings: 'x', average: 12, other: 3 } }, events: { internship: { answer: 'maybe', month: '2027-05' }, lottery: { answer: true, month: '2027-05' } } } }), emptyRecord());
  assert.deepEqual(record, emptyRecord()); assert.equal(notes.length, 8);
  assert.throws(() => parseRecord('{', emptyRecord()), /readable/);
  assert.throws(() => parseRecord('{"format":"future-simulator-inputs","version":1}', emptyRecord()), /record/);
  assert.throws(() => parseRecord('{"format":"future-simulator-record","version":2}', emptyRecord()), /newer/);
});

test('the stored spread and shares are those of the run', () => {
  const inputs = exampleInputs(), run = runMany(inputs, { versions: 2000, seed: 1 }), f = forecast(inputs), s = summarise(run, inputs), at = (p) => LEVELS.findIndex((x) => Math.abs(x - p) < 1e-9);
  for (const key of ['savings', 'income', 'average']) for (const m of [0, 9, 23]) for (const p of ['p10', 'p25', 'p50', 'p75', 'p90']) near(f.monthly[key][m][at(p.slice(1) / 100)], s.fans[key][m][p], 1e-4, `${key} ${m} ${p}`);
  assert.deepEqual(f.events, { internship: s.internship, offer: s.anyOffer, job: s.jobByMonth[23], abroad: s.endings[0].count / 2000 });
});

test('the band shown for a month is the 10%, 50% and 90% point', () => {
  const f = forecast(), m = scoreForecast(f, monthly({ '2027-06': 1 })).measures.savings.months[0], points = f.monthly.savings[5];
  assert.deepEqual([m.low, m.middle, m.high], [points[1], points[9], points[17]]);
});

test('the same forecast loaded twice stays one, damaged spreads are refused, and the list has an end', () => {
  const f = forecast(), one = { forecasts: [f], happened: { months: {}, events: {} } };
  assert.equal(parseRecord(writeRecord(one), one).record.forecasts.length, 1);
  const falling = structuredClone(f); falling.monthly.savings[3][5] = -9999;
  assert.equal(parseRecord(writeRecord({ ...one, forecasts: [falling] }), emptyRecord()).notes.length, 1);
  const many = { ...one, forecasts: Array.from({ length: 62 }, (_, k) => ({ ...f, id: `f${k}` })) }, loaded = parseRecord(writeRecord(many), emptyRecord());
  assert.equal(loaded.record.forecasts.length, 60); assert.equal(loaded.notes.length, 2);
});
