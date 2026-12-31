import { INPUTS, exampleInputs } from '../src/registry.js';
export const fix = (x) => ({ low: x, likely: x, high: x });
export const W = 52 / 12;

// Nothing uncertain, nothing earned, nothing spent, nobody applying: each test switches on only what it checks.
export function quiet(change = {}) {
  const v = exampleInputs();
  for (const i of INPUTS) if (i.kind === 'range') v[i.id] = fix(0);
  Object.assign(v, {
    'time.freeHours': fix(60), 'internship.boost': fix(1), 'side.rampMonths': fix(1), 'job.kept': fix(100), 'tutoring.held': fix(100),
    'money.start': 0, 'plan.students': 0, 'plan.sideHours': 0, 'plan.skillHours': 0, 'plan.studyHours': 15, 'plan.internshipApplications': 0,
    'plan.jobApplications': 0, 'plan.mastersHours': 0, programmes: [],
  });
  return Object.assign(v, change);
}

export const programme = (id, chance, more = {}) => ({ id, name: id, apply: true, deadline: '2028-01', minGrade: null, graduateBy: null, chance: typeof chance === 'number' ? fix(chance) : chance, note: '', source: '', ...more });
export const applying = { 'plan.mastersHours': 10, 'plan.mastersStart': '2027-08', 'masters.hoursEach': fix(1) };

export function near(actual, expected, tolerance, what = '') {
  if (!(Math.abs(actual - expected) <= tolerance)) throw new Error(`${what} got ${actual}, expected ${expected} within ${tolerance}`);
}
// Five standard errors: a correct engine fails this about once in 1.7 million checks.
export const nearShare = (share, p, n, what) => near(share, p, 5 * Math.sqrt(p * (1 - p) / n) + 1e-12, what);
