import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng, triangular, normalQuantile, streamId } from '../src/rng.js';

const N = 200000;
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const variance = (a) => { const m = mean(a); return mean(a.map((x) => (x - m) ** 2)); };

test('the same seed, version, stream and step always give the same number', () => {
  const s = streamId('money.living');
  assert.equal(makeRng(1)(5, s, 3), makeRng(1)(5, s, 3));
  assert.notEqual(makeRng(1)(5, s, 3), makeRng(2)(5, s, 3));
  assert.notEqual(makeRng(1)(5, s, 3), makeRng(1)(6, s, 3));
  assert.notEqual(makeRng(1)(5, s, 3), makeRng(1)(5, s, 4));
  assert.notEqual(makeRng(1)(5, s, 3), makeRng(1)(5, streamId('money.family'), 3));
});

test('numbers fill 0 to 1 evenly (chi-square over 100 bins) along versions and along steps', () => {
  const u = makeRng(7), s = streamId('a');
  for (const draw of [(i) => u(i, s, 0), (i) => u(3, s, i), (i) => u(3, i, 0)]) {
    const bins = new Array(100).fill(0);
    for (let i = 0; i < N; i++) { const x = draw(i); assert.ok(x > 0 && x < 1); bins[Math.floor(x * 100)]++; }
    const chi = bins.reduce((t, b) => t + (b - N / 100) ** 2 / (N / 100), 0);
    // 99 degrees of freedom: mean 99, sd 14. Outside 45..165 would be far beyond chance.
    assert.ok(chi > 45 && chi < 165, `chi-square ${chi}`);
  }
});

test('neighbouring versions, steps, streams and seeds are not correlated', () => {
  const u = makeRng(7), v = makeRng(8), a = streamId('a'), b = streamId('b');
  const pairs = [
    (i) => [u(i, a, 0), u(i + 1, a, 0)], (i) => [u(i, a, 0), u(i, a, 1)],
    (i) => [u(i, a, 0), u(i, b, 0)], (i) => [u(i, a, 0), v(i, a, 0)],
  ];
  for (const p of pairs) {
    let c = 0;
    for (let i = 0; i < N; i++) { const [x, y] = p(i); c += (x - 0.5) * (y - 0.5) * 12; }
    assert.ok(Math.abs(c / N) < 5 / Math.sqrt(N), `correlation ${c / N}`);
  }
});

test('triangular draws match the known mean, variance and quantiles', () => {
  const [a, b, c] = [2, 5, 14];
  const u = makeRng(3), s = streamId('t');
  const x = Array.from({ length: N }, (_, i) => triangular(u(i, s, 0), a, b, c));
  const m = (a + b + c) / 3, varTrue = (a * a + b * b + c * c - a * b - a * c - b * c) / 18;
  assert.ok(Math.abs(mean(x) - m) < 5 * Math.sqrt(varTrue / N));
  assert.ok(Math.abs(variance(x) / varTrue - 1) < 0.02);
  // The share below the most likely value is (b-a)/(c-a).
  assert.ok(Math.abs(triangular((b - a) / (c - a), a, b, c) - b) < 1e-12);
  // Median by hand for this case: c - sqrt((c-a)(c-b)/2).
  assert.ok(Math.abs(triangular(0.5, a, b, c) - (c - Math.sqrt((c - a) * (c - b) / 2))) < 1e-12);
});

test('triangular handles no spread and a most likely value at either end', () => {
  assert.equal(triangular(0.3, 4, 4, 4), 4);
  assert.ok(triangular(1e-9, 0, 0, 1) >= 0 && triangular(1 - 1e-9, 0, 0, 1) <= 1);
  assert.ok(Math.abs(triangular(0.25, 0, 1, 1) - 0.5) < 1e-12);
});

test('normal quantile matches published values', () => {
  const table = [[0.5, 0], [0.841344746068543, 1], [0.975, 1.959963984540054], [0.995, 2.575829303548901],
    [0.001, -3.090232306167813], [1e-6, -4.753424308822899], [0.02, -2.053748910631823]];
  for (const [p, z] of table) assert.ok(Math.abs(normalQuantile(p) - z) < 1e-7, `${p}: ${normalQuantile(p)}`);
  assert.equal(normalQuantile(0), -Infinity);
  assert.equal(normalQuantile(1), Infinity);
});
