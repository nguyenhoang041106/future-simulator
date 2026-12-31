// Writes the example inputs, a set of random input sets, and the settings behind large moves in the ranking,
// each with this engine's results, for tools/crosscheck.py to compare with its own separate version of the model.
import { mkdirSync, writeFileSync } from 'node:fs';
import { INPUTS, exampleInputs } from '../src/registry.js';
import { checkInputs, monthText } from '../src/inputs.js';
import { runMany } from '../src/model.js';
import { moves } from '../src/rank.js';

const VERSIONS = 40000;
let s = 20270101;
const rnd = () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return (s >>> 8) / 2 ** 24; };
const between = (a, b) => a + rnd() * (b - a);
const pick = (a) => a[Math.floor(rnd() * a.length)];

function shake() {
  const v = exampleInputs();
  for (const i of INPUTS) {
    if (i.kind === 'range') {
      const x = v[i.id], stretch = () => between(0.5, 1.6);
      const three = [x.low, x.likely, x.high].map((n) => Math.min(i.max, Math.max(i.min, n * stretch()))).sort((a, b) => a - b);
      v[i.id] = { low: three[0], likely: three[1], high: three[2] };
    }
  }
  Object.assign(v, {
    'grades.startAverage': between(5.5, 9), 'grades.startCredits': pick([0, 40, 90, 120]), 'grades.usualHours': between(5, 30), 'grades.graduation': pick(['2028-01', '2028-06', '2028-06', '2028-08', '2028-12', '2029-02']),
    'money.start': between(-10, 60), 'money.tuition': { low: 2, likely: 8, high: 15 },
    'plan.studyHours': between(0, 40), 'plan.students': pick([0, 1, 2, 3, 6]), 'plan.lessonHours': between(1, 5), 'plan.prepHours': between(0, 3), 'plan.sideHours': pick([0, 3, 12]), 'plan.sideStart': monthText(Math.floor(between(0, 20))),
    'plan.skillHours': between(0, 15), 'plan.internshipApplications': pick([0, 5, 40]), 'plan.internshipSearch': monthText(Math.floor(between(0, 8))), 'plan.internshipStart': monthText(Math.floor(between(5, 14))), 'plan.internshipMonths': pick([1, 2, 6]),
    'plan.jobSearchStart': monthText(Math.floor(between(12, 21))), 'plan.jobApplications': pick([1, 5, 20, 60]), 'plan.mastersHours': pick([0, 2, 5, 12]), 'plan.mastersStart': monthText(Math.floor(between(3, 11))),
    'plan.priority': pick(['lessons', 'study', 'equal']), 'plan.preference': pick(['masters', 'job']),
    'masters.decisionMonth': pick(['2028-04', '2028-05', '2028-07']), 'masters.startMonth': pick(['2028-08', '2028-09', '2028-10']),
  });
  for (const p of v.programmes) p.apply = rnd() < 0.5;
  return v;
}

const summary = (run) => {
  const n = run.versions, out = { versions: n, means: {}, sds: {} };
  const add = (name, f) => {
    let a = 0, b = 0;
    for (let i = 0; i < n; i++) { const x = Number(f(i)); a += x; b += x * x; }
    out.means[name] = a / n; out.sds[name] = Math.sqrt(Math.max(0, b / n - (a / n) ** 2));
  };
  for (const [k, name] of [[1, 'abroad'], [2, 'job'], [3, 'looking'], [4, 'studying']]) add(`state ${name}`, (i) => run.state[i] === k);
  for (const m of [3, 7, 11, 15, 17, 19, 20, 23]) for (const k of ['savings', 'income', 'average', 'overfull']) add(`${k} month ${m}`, (i) => run[k][i * 24 + m]);
  for (const k of ['offers', 'applied', 'shortOfCash', 'internship', 'lowest']) add(k, (i) => run[k][i]);
  add('job offer by June 2028', (i) => run.jobOffer[i] >= 0 && run.jobOffer[i] <= 17);
  add('below zero', (i) => run.lowest[i] < 0);
  return out;
};

// Both ends of these moves, as the ranking and the plans make them.
const LARGE = ['programmes:chance', 'programmes:apply', 'money.living', 'tutoring.price', 'job.chanceEach', 'plan.students', 'plan.preference:job'];
const large = moves(exampleInputs()).filter((m) => LARGE.includes(m.key));
if (large.length !== LARGE.length) throw new Error(`Moves not found: ${LARGE.filter((k) => !large.some((m) => m.key === k))}`);
const ends = large.flatMap((m) => [m.low, m.high]).filter((e) => !e.same).map((e) => e.inputs);

const sets = [exampleInputs(), ...Array.from({ length: 24 }, shake), ...ends];
for (const v of sets) { const { errors } = checkInputs(v); if (errors.length) throw new Error(JSON.stringify(errors)); }
mkdirSync('dist', { recursive: true });
writeFileSync('dist/crosscheck.json', JSON.stringify(sets.map((inputs, k) => ({ inputs, result: summary(runMany(inputs, { versions: VERSIONS, seed: 100 + k })) }))));
console.log(`Wrote ${sets.length} input sets, ${VERSIONS} versions each.`);
