import test from 'node:test';
import assert from 'node:assert/strict';
import { isMoneyFile, readMoney } from '../src/money.js';

const file = (months, more = {}) => JSON.stringify({ format: 'money-summary', version: 1, generated: '2026-12-15', currency: 'VND', months: months.map(([month, spending, income = 9e6]) => ({ month, income, spending })), goals: [], ...more });
const some = [['2026-09', 6.24e6], ['2026-07', 5e6], ['2026-08', 9.96e6]];

test('living cost becomes the lowest, middle and highest month, in million', () => {
  const read = readMoney(file(some));
  assert.deepEqual(read.living, { low: 5, likely: 6.2, high: 10 });
  assert.match(read.text, /3 whole months from July 2026 to September 2026/);
  assert.deepEqual(readMoney(file([...some, ['2026-10', 7e6]])).living, { low: 5, likely: 6.6, high: 10 });
});

test('the month that is still running does not count, unless the file was made on its last day', () => {
  assert.equal(readMoney(file([...some, ['2026-12', 1e6]])).living.low, 5);
  assert.equal(readMoney(file([...some, ['2027-01', 1e6]])).living.low, 5);
  assert.equal(readMoney(file([...some, ['2026-12', 1e6]], { generated: '2026-12-31' })).living.low, 1);
  assert.throws(() => readMoney(file([...some, ['2026-02', 1e6]], { generated: '2026-02-28' })), /has 1/);
});

test('only the last twelve whole months count', () => {
  const year = Array.from({ length: 14 }, (_, k) => [`${2025 + Math.floor((k + 9) / 12)}-${String(((k + 9) % 12) + 1).padStart(2, '0')}`, (k + 1) * 1e6]); // October 2025 to November 2026
  assert.deepEqual(readMoney(file(year)).living, { low: 3, likely: 8.5, high: 14 });
});

test('months without spending or with nonsense are left out, and too few months are refused', () => {
  const bad = [['2026-06', 0], ['2026-05', -4], ['2026-13', 5e6], ['2026-04', '7'], ['x', 5e6], ['2026-03', null]];
  assert.deepEqual(readMoney(file([...some, ...bad])).living, { low: 5, likely: 6.2, high: 10 });
  assert.throws(() => readMoney(file(some.slice(1))), /at least 3 whole months.*this file has 2/);
  assert.throws(() => readMoney(file([])), /this file has 0/); assert.throws(() => readMoney('{"format":"money-summary","version":1,"currency":"VND","generated":"2026-12-15","months":5}'), /has 0/);
  assert.throws(() => readMoney(file([...some, some[0]])), /September 2026 twice/);
});

test('other currencies, newer files and damaged files are refused', () => {
  assert.throws(() => readMoney(file(some, { currency: 'EUR' })), /VND/); assert.throws(() => readMoney(file(some, { version: 2 })), /newer/);
  assert.throws(() => readMoney(file(some, { generated: 'soon' })), /date/); assert.throws(() => readMoney('{'), /readable/);
  assert.throws(() => readMoney(file([['2026-07', 5e9], ['2026-08', 5e9], ['2026-09', 5e9]])), /1000 million/);
});

test('a money file is told from the others', () => {
  assert.ok(isMoneyFile(file(some))); assert.ok(!isMoneyFile('{"format":"future-simulator-inputs"}')); assert.ok(!isMoneyFile('{"note":"money-summary"}'));
});
