import test from 'node:test';
import assert from 'node:assert/strict';
import { quantile, outOf100, samplingError, histogram } from '../src/stats.js';

test('quantiles interpolate between sorted values', () => {
  const s = Float64Array.from([1, 2, 3, 4, 5]);
  assert.equal(quantile(s, 0), 1);
  assert.equal(quantile(s, 0.5), 3);
  assert.equal(quantile(s, 0.1), 1.4);
  assert.equal(quantile(s, 1), 5);
  assert.equal(quantile(Float64Array.from([7]), 0.3), 7);
});

test('shares read as whole numbers out of 100, never hiding a rare or a near-certain event', () => {
  assert.equal(outOf100(0), '0');
  assert.equal(outOf100(0.0004), 'under 1');
  assert.equal(outOf100(0.0049), 'under 1');
  assert.equal(outOf100(0.426), '43');
  assert.equal(outOf100(0.9951), 'over 99');
  assert.equal(outOf100(1), '100');
});

test('sampling error is the usual 95% margin', () => {
  assert.ok(Math.abs(samplingError(0.5, 10000) - 0.0098) < 1e-6);
  assert.equal(samplingError(0, 10000), 0);
});

test('histogram uses round steps, covers every value once and keeps the total', () => {
  const v = Float64Array.from([0, 0.2, 0.9, 1, 1.1, 3.7, 9.99, 10]);
  const h = histogram(v, 10);
  assert.equal(h.step, 1);
  assert.equal(h.bins.reduce((t, b) => t + b.count, 0), v.length);
  assert.equal(h.bins[0].from, 0);
  assert.equal(h.bins[0].count, 3);
  assert.equal(h.bins[1].count, 2);
});

test('histogram of identical values is a single bin', () => {
  const h = histogram(Float64Array.from([5, 5, 5]), 10);
  assert.equal(h.bins.length, 1);
  assert.equal(h.bins[0].count, 3);
});
