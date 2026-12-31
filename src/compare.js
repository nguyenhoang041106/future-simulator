// Plans side by side. Every plan has the same luck, so what differs is what the change causes.
import { MONTHS } from './registry.js';
import { ABROAD, JOB } from './model.js';

const income2027 = (run, i) => { let sum = 0; for (let m = 0; m < 12; m++) sum += run.income[i * MONTHS + m]; return sum / 12; };
const yes = (condition) => (condition ? 1 : 0);

// kind 'share': 1 or 0 in each version, shown out of 100. kind 'amount': a number in `unit`.
export const OUTCOMES = [
  { key: 'abroad', kind: 'share', label: "On a funded master's in December 2028", of: (run, i) => yes(run.state[i] === ABROAD) },
  { key: 'job', kind: 'share', label: 'Graduate job, started or signed, by December 2028', of: (run, i) => yes(run.state[i] === JOB) },
  { key: 'offer', kind: 'share', label: 'At least one funded offer', of: (run, i) => yes(run.offers[i] > 0) },
  { key: 'internship', kind: 'share', label: 'Got an internship', of: (run, i) => run.internship[i] },
  { key: 'belowZero', kind: 'share', worse: true, label: 'Savings drop below zero at some point', of: (run, i) => yes(run.lowest[i] < 0) },
  { key: 'savings', kind: 'amount', unit: 'million', digits: 1, label: 'Savings at the end of August 2028', of: (run, i) => run.savings[i * MONTHS + 19] },
  { key: 'income', kind: 'amount', unit: 'million a month', digits: 1, label: 'Own income in 2027', of: income2027 },
  { key: 'grade', kind: 'amount', unit: 'out of 10', digits: 2, label: 'Final grade average', of: (run, i) => run.average[i * MONTHS + MONTHS - 1] },
];

export function valuesOf(outcome, run) {
  const values = new Float64Array(run.versions);
  for (let i = 0; i < run.versions; i++) values[i] = outcome.of(run, i);
  return values;
}

export function meanOf(values) {
  let sum = 0;
  for (const v of values) sum += v;
  return sum / values.length;
}

// b minus a, version by version. The margin is 99% of the chance error left in the mean difference.
export function difference(a, b) {
  const n = a.length;
  let sum = 0, squares = 0, more = 0, fewer = 0;
  for (let i = 0; i < n; i++) { const d = b[i] - a[i]; sum += d; if (d > 1e-9) more++; else if (d < -1e-9) fewer++; }
  const mean = sum / n;
  for (let i = 0; i < n; i++) squares += (b[i] - a[i] - mean) ** 2;
  const margin = 2.576 * Math.sqrt(squares / (n - 1) / n);
  return { mean, margin, clear: Math.abs(mean) > margin + 1e-9, more: more / n, fewer: fewer / n };
}

// `apply` is the one change that is not an input: 'none' or 'all' of the programmes on the list.
export function withChanges(inputs, { apply, ...changes }) {
  const plan = structuredClone({ ...inputs, ...changes });
  if (apply) for (const p of plan.programmes) p.apply = apply === 'all';
  return plan;
}
