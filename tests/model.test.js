import test from 'node:test';
import assert from 'node:assert/strict';
import { compile, runMany, ABROAD, JOB, LOOKING, STUDYING } from '../src/model.js';
import { exampleInputs } from '../src/registry.js';
import { triangular } from '../src/rng.js';
import { fix, W, quiet, programme, applying, near, nearShare } from './helpers.js';

const N = 40000;
const one = (inputs, run = 0) => compile(inputs, 1).version(run);
const count = (r, f) => { let c = 0; for (let i = 0; i < r.versions; i++) if (f(i)) c++; return c / r.versions; };
const at = (r, measure, m) => (i) => r[measure][i * 24 + m];
const meanOf = (r, f) => { let s = 0; for (let i = 0; i < r.versions; i++) s += f(i); return s / r.versions; };
// Average of f over a triangular range, by the midpoint rule on its quantiles.
const over = (range, f, K = 20000) => { let s = 0; for (let k = 0; k < K; k++) s += f(triangular((k + 0.5) / K, range.low, range.likely, range.high)); return s / K; };

test('a fixed plan gives the ledger worked out by hand', () => {
  const v = one(quiet({
    'money.start': 10, 'money.family': fix(4), 'money.living': fix(5), 'money.tuition': fix(3),
    'plan.students': 2, 'plan.lessonHours': 2, 'plan.prepHours': 1, 'tutoring.price': fix(150), 'tutoring.held': fix(80),
    'plan.sideHours': 3, 'plan.sideStart': '2027-03', 'side.rate': fix(200), 'side.paidShare': fix(50), 'side.rampMonths': fix(2),
    'plan.jobSearchStart': '2028-04', 'plan.jobApplications': 400, 'job.chanceEach': fix(50), 'job.monthsToStart': fix(1),
    'job.pay': fix(12), 'job.kept': fix(90), 'job.hours': fix(40),
  }));
  // Lessons: 2 students x 2 h x 52/12 weeks x 80% x 150k = 2.08 million.
  // Side work: 3 h x 52/12 x 50% x 200k = 1.3 million, half of that in its first month (March 2027).
  const lessons = 2.08, side = 1.3, base = 4 - 5;
  let s = 10;
  for (let m = 0; m < 24; m++) {
    const income = lessons + (m < 2 ? 0 : m === 2 ? side / 2 : side) + (m >= 18 ? 10.8 : 0); // graduates June 2028, starts July
    s += base + income - ([1, 8, 13].includes(m) ? 3 : 0);
    near(v.income[m], income, 1e-9, `income ${m}`);
    near(v.savings[m], s, 1e-9, `savings ${m}`);
  }
  assert.equal(v.state, JOB);
  assert.equal(v.jobOffer, 15);
  assert.equal(v.jobStart, 18);
});

test('doubling study hours adds the stated gain, weighted by credits', () => {
  const v = one(quiet({ 'plan.studyHours': 30, 'grades.usualHours': 15, 'grades.gain': fix(0.5), 'grades.startAverage': 7, 'grades.startCredits': 60 }));
  near(v.average[4], 7, 1e-12);
  near(v.average[5], (7 * 60 + 7.5 * 20) / 80, 1e-12);
  near(v.average[23], (7 * 60 + 7.5 * 60) / 120, 1e-12);
});

test('no study at all costs two doublings, not infinity, and grades stay between 0 and 10', () => {
  near(one(quiet({ 'plan.studyHours': 0, 'grades.gain': fix(1), 'grades.startAverage': 7, 'grades.startCredits': 0 })).average[23], 5, 1e-12);
  near(one(quiet({ 'plan.studyHours': 60, 'grades.gain': fix(5), 'grades.startCredits': 0 })).average[23], 10, 1e-12);
});

test('luck in grades has the stated spread', () => {
  const r = runMany(quiet({ 'grades.luck': fix(0.4), 'grades.startAverage': 6, 'grades.startCredits': 0 }), { versions: N, seed: 4 });
  const final = at(r, 'average', 23), m = meanOf(r, final), sd = Math.sqrt(meanOf(r, (i) => (final(i) - m) ** 2));
  near(m, 6, 5 * 0.4 / Math.sqrt(3 * N));
  near(sd, 0.4 / Math.sqrt(3), 0.005); // three equal terms
});

test('the week is squeezed the way the plan says', () => {
  const plan = { 'time.freeHours': fix(20), 'plan.studyHours': 20, 'plan.students': 2, 'plan.lessonHours': 4, 'plan.prepHours': 1, 'plan.skillHours': 10 };
  const feb = (priority) => compile(quiet({ ...plan, 'plan.priority': priority }), 1).version(0, true).log[1];
  // Wanted 20 study + 10 lessons + 10 skills = 40 h, and only 20 h exist.
  let m = feb('lessons'); near(m.given.lessons, 10, 1e-9); near(m.given.study, 20 / 3, 1e-9); near(m.given.skills, 10 / 3, 1e-9);
  m = feb('study'); near(m.given.study, 20, 1e-9); near(m.given.lessons, 0, 1e-9);
  m = feb('equal'); near(m.given.study, 10, 1e-9); near(m.given.lessons, 5, 1e-9);
  assert.equal(m.overfull, true);
  const jan = compile(quiet(plan), 1).version(0, true).log[0];
  assert.equal(jan.overfull, false); // no classes, no study wanted: 20 h fit
});

test('hours that do not fit also cut the pay for them', () => {
  const v = one(quiet({ 'time.freeHours': fix(5), 'plan.studyHours': 0, 'plan.students': 2, 'plan.lessonHours': 4, 'plan.prepHours': 1, 'tutoring.price': fix(100) }));
  near(v.income[0], 0.5 * 2 * 4 * W * 0.1, 1e-9);
});

test('bad months come as often as stated and take the stated hours', () => {
  const inputs = quiet({ 'time.freeHours': fix(10), 'time.badMonthChance': fix(20), 'time.badMonthLoss': fix(50), 'plan.sideHours': 10, 'plan.sideStart': '2027-01', 'plan.studyHours': 0, 'side.rate': fix(1000), 'side.paidShare': fix(100) });
  const r = runMany(inputs, { versions: N, seed: 2 });
  const full = 10 * W;
  nearShare(count(r, (i) => at(r, 'income', 7)(i) < full * 0.75), 0.2, N);
  near(meanOf(r, at(r, 'income', 7)), full * 0.9, 5 * full * 0.2 / Math.sqrt(N));
});

test('tutoring places follow the two-state chain with its known average', () => {
  const [leave, fill] = [0.1, 0.25];
  const r = runMany(quiet({ 'plan.students': 4, 'plan.lessonHours': 1, 'plan.prepHours': 0, 'tutoring.price': fix(1000), 'tutoring.leaveChance': fix(10), 'tutoring.refillChance': fix(25) }), { versions: N, seed: 3 });
  const settled = fill / (leave + fill);
  for (const m of [0, 1, 6, 23]) {
    const p = settled + (1 - settled) * (1 - leave - fill) ** m;
    near(meanOf(r, at(r, 'income', m)) / W, 4 * p, 5 * Math.sqrt(4 * p * (1 - p) / N) + 1e-9, `month ${m}`);
  }
});

test('job offers follow 1 - (1-p)^applications', () => {
  const r = runMany(quiet({ 'plan.jobApplications': 10, 'plan.jobSearchStart': '2028-04', 'job.chanceEach': fix(2) }), { versions: N, seed: 5 });
  for (const m of [15, 18, 23]) nearShare(count(r, (i) => r.jobOffer[i] >= 0 && r.jobOffer[i] <= m), 1 - 0.98 ** (10 * (m - 14)), N, `by month ${m}`);
  nearShare(count(r, (i) => r.state[i] === JOB), 1 - 0.98 ** 90, N);
  nearShare(count(r, (i) => r.state[i] === LOOKING), 0.98 ** 90, N);
});

test('an uncertain chance per application averages over its range, not at its middle', () => {
  const chance = { low: 0.5, likely: 1, high: 8 };
  const r = runMany(quiet({ 'plan.jobApplications': 10, 'plan.jobSearchStart': '2028-04', 'job.chanceEach': chance }), { versions: N, seed: 6 });
  nearShare(count(r, (i) => r.state[i] === JOB), over(chance, (p) => 1 - (1 - p / 100) ** 90), N);
});

test('job skills and an internship raise job odds by the stated amounts', () => {
  // 5 h a week from January 2027: 21.67 h a month, so 346.7 h by April 2028, counted as 300.
  const base = { 'plan.jobApplications': 10, 'plan.jobSearchStart': '2028-04', 'job.chanceEach': fix(1), 'grades.graduation': '2028-06' };
  let r = runMany(quiet({ ...base, 'plan.skillHours': 5, 'job.skillGain': fix(50) }), { versions: N, seed: 7 });
  nearShare(count(r, (i) => r.jobOffer[i] === 15), 1 - (1 - 0.025) ** 10, N, 'skills');
  r = runMany(quiet({ ...base, 'plan.internshipApplications': 200, 'internship.chanceEach': fix(50), 'internship.boost': fix(3) }), { versions: N, seed: 8 });
  nearShare(count(r, (i) => r.jobOffer[i] === 15), 1 - (1 - 0.03) ** 10, N, 'internship');
});

test('an internship comes with the right chance, pays in its months only and takes its hours', () => {
  const inputs = quiet({ 'plan.internshipApplications': 12, 'internship.chanceEach': fix(5), 'plan.internshipSearch': '2027-04', 'plan.internshipStart': '2027-07', 'plan.internshipMonths': 2, 'internship.pay': fix(6), 'internship.hours': fix(45), 'plan.skillHours': 30, 'time.freeHours': fix(60) });
  const r = runMany(inputs, { versions: N, seed: 9 });
  nearShare(count(r, (i) => r.internship[i] === 1), 1 - 0.95 ** 12, N);
  const got = [...Array(50).keys()].find((i) => r.internship[i]), v = compile(inputs, 9).version(got, true);
  assert.deepEqual([5, 6, 7, 8].map((m) => v.income[m]), [0, 6, 6, 0]);
  near(v.log[6].given.skills, 15, 1e-9);
});

test('applications cut by a full week count only for the share that went out', () => {
  // 20 applications x 13 h = 260 h = 60 h a week wanted, 30 h exist: half go out.
  const r = runMany(quiet({ 'time.freeHours': fix(30), 'plan.studyHours': 0, 'plan.jobApplications': 20, 'job.hoursEach': fix(13), 'plan.jobSearchStart': '2028-07', 'job.chanceEach': fix(2) }), { versions: N, seed: 10 });
  nearShare(count(r, (i) => r.jobOffer[i] === 18), 1 - 0.98 ** 10, N);
});

test("independent master's decisions: at least one offer = 1 - product of the misses", () => {
  const p = [5, 10, 20, 30];
  const r = runMany(quiet({ ...applying, 'masters.alike': fix(0), programmes: p.map((x, i) => programme(`p${i}`, x)) }), { versions: N, seed: 11 });
  nearShare(count(r, (i) => r.offers[i] > 0), 1 - 0.95 * 0.9 * 0.8 * 0.7, N);
  nearShare(count(r, (i) => r.state[i] === ABROAD), 1 - 0.95 * 0.9 * 0.8 * 0.7, N);
  near(meanOf(r, (i) => r.offers[i]), 0.65, 0.01);
});

test('fully alike decisions: at least one offer = the best single chance', () => {
  const r = runMany(quiet({ ...applying, 'masters.alike': fix(100), programmes: [programme('a', 5), programme('b', 10), programme('c', 30)] }), { versions: N, seed: 12 });
  nearShare(count(r, (i) => r.offers[i] > 0), 0.3, N);
  nearShare(count(r, (i) => r.offers[i] === 3), 0.05, N);
});

test('half-alike decisions match the numerical integral and keep each single chance', () => {
  const phi = (x) => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
  const cdf = (x) => { let s = 0; const h = 0.001; for (let t = -9 + h / 2; t < x; t += h) s += phi(t) * h; return s; };
  const z = { 10: -1.2815515655446004, 30: -0.5244005127080409 }, rho = 0.5;
  let miss = 0;
  for (let f = -7; f < 7; f += 0.05) miss += phi(f) * 0.05 * (1 - cdf((z[10] - Math.sqrt(rho) * f) / Math.sqrt(1 - rho))) * (1 - cdf((z[30] - Math.sqrt(rho) * f) / Math.sqrt(1 - rho)));
  const r = runMany(quiet({ ...applying, 'masters.alike': fix(50), programmes: [programme('a', 10), programme('b', 30)] }), { versions: N, seed: 13 });
  nearShare(count(r, (i) => r.offers[i] > 0), 1 - miss, N);
  near(meanOf(r, (i) => r.offers[i]), 0.4, 0.015);
});

test('hours decide how many applications go out, earliest deadline first', () => {
  const list = [programme('late', 100, { deadline: '2028-02' }), programme('first', 100, { deadline: '2027-10' }), programme('second', 100, { deadline: '2027-12' })];
  // 6 h a week from October 2027: 26 h by the end of October, 78 by December, 130 by February.
  const go = (hoursEach) => one(quiet({ programmes: list, 'plan.mastersHours': 6, 'plan.mastersStart': '2027-10', 'masters.hoursEach': fix(hoursEach) })).applied;
  assert.deepEqual(go(26), ['first', 'second', 'late']);
  assert.deepEqual(go(39), ['second', 'late']);
  assert.deepEqual(go(70), ['second']); // 130 - 70 leaves too little for a second one
  assert.deepEqual(go(80), ['late']);
  assert.deepEqual(go(140), []);
});

test("master's work stops after the last ticked deadline", () => {
  const v = compile(quiet({ ...applying, programmes: [programme('a', 10, { deadline: '2027-12' }), programme('b', 10, { apply: false, deadline: '2028-04' })] }), 1).version(0, true);
  assert.deepEqual([6, 7, 11, 12].map((m) => v.log[m].given.masters), [0, 10, 10, 0]);
});

test('minimum grades and graduation cut-offs keep an application from going out', () => {
  const go = (more, change) => one(quiet({ ...applying, 'grades.startAverage': 7, programmes: [programme('a', 90, more)], ...change })).applied.length;
  assert.equal(go({ minGrade: 7 }), 1);
  assert.equal(go({ minGrade: 7.1 }), 0);
  assert.equal(go({ graduateBy: '2028-06' }), 1);
  assert.equal(go({ graduateBy: '2028-05' }), 0);
});

test('a better average raises the chance by the stated bonus', () => {
  const r = runMany(quiet({ ...applying, 'grades.startAverage': 8.5, 'masters.referenceGrade': 7.5, 'masters.gradeBonus': fix(60), programmes: [programme('a', 20)] }), { versions: N, seed: 14 });
  nearShare(count(r, (i) => r.offers[i] > 0), 0.32, N);
  const low = runMany(quiet({ ...applying, 'grades.startAverage': 5, 'masters.referenceGrade': 7.5, 'masters.gradeBonus': fix(60), programmes: [programme('a', 20)] }), { versions: 500, seed: 14 });
  assert.equal(count(low, (i) => low.offers[i] > 0), 0);
});

const sureOffer = { ...applying, 'masters.referenceGrade': 0, 'masters.gradeBonus': fix(500), programmes: [programme('a', 100)] }; // capped at 95%

test('leaving needs the cash, the papers and the degree', () => {
  const n = N;
  let r = runMany(quiet(sureOffer), { versions: n, seed: 15 });
  nearShare(count(r, (i) => r.state[i] === ABROAD), 0.95, n, 'nothing in the way');
  r = runMany(quiet({ ...sureOffer, 'masters.papersFail': fix(20) }), { versions: n, seed: 15 });
  nearShare(count(r, (i) => r.state[i] === ABROAD), 0.95 * 0.8, n, 'papers');
  r = runMany(quiet({ ...sureOffer, 'grades.slipChance': fix(30), 'grades.slipMonths': fix(3) }), { versions: n, seed: 15 });
  nearShare(count(r, (i) => r.state[i] === ABROAD), 0.95 * 0.7, n, 'late degree (September, leaves in September)');
  r = runMany(quiet({ ...sureOffer, 'grades.slipChance': fix(30), 'grades.slipMonths': fix(2) }), { versions: n, seed: 15 });
  nearShare(count(r, (i) => r.state[i] === ABROAD), 0.95, n, 'two months late still fits');
});

test('the up-front cash must be there at the end of August, and is paid', () => {
  // 1 million a month saved: 20 million at the end of August 2028 (month 19).
  const go = (cost) => runMany(quiet({ ...sureOffer, 'money.family': fix(1), 'masters.upFront': fix(cost) }), { versions: 300, seed: 16 });
  const can = go(20), i = can.state.indexOf(ABROAD);
  assert.ok(i >= 0);
  near(can.savings[i * 24 + 19], 20, 1e-6);
  near(can.savings[i * 24 + 20], 0, 1e-6);
  near(can.savings[i * 24 + 23], 0, 1e-6);
  const cannot = go(20.01);
  assert.equal(count(cannot, (k) => cannot.state[k] === ABROAD), 0);
  nearShare(count(cannot, (k) => cannot.shortOfCash[k] === 1), 0.95, 300);
});

test('the preference decides when both a job and an offer are there', () => {
  const both = { ...sureOffer, 'plan.jobSearchStart': '2028-03', 'plan.jobApplications': 400, 'job.chanceEach': fix(50), 'job.pay': fix(10) };
  const job = runMany(quiet({ ...both, 'plan.preference': 'job' }), { versions: 2000, seed: 17 });
  assert.equal(count(job, (i) => job.state[i] === JOB), 1);
  const masters = runMany(quiet({ ...both, 'plan.preference': 'masters' }), { versions: 2000, seed: 17 });
  nearShare(count(masters, (i) => masters.state[i] === ABROAD), 0.95, 2000);
  const i = masters.state.indexOf(ABROAD);
  assert.deepEqual([17, 18, 19, 20].map((m) => masters.income[i * 24 + m]), [0, 10, 10, 0]); // works July and August, then leaves
});

test('someone waiting to leave does not search; if leaving falls through the search begins', () => {
  const v = quiet({ ...sureOffer, 'masters.papersFail': fix(100), 'plan.jobSearchStart': '2028-05', 'masters.decisionMonth': '2028-05', 'plan.jobApplications': 400, 'job.chanceEach': fix(50) });
  const r = runMany(v, { versions: 2000, seed: 18 });
  for (let i = 0; i < 2000; i++) assert.equal(r.jobOffer[i], r.offers[i] ? 20 : 16);
});

test('late graduation keeps people studying and delays the job', () => {
  const r = runMany(quiet({ 'grades.slipChance': fix(25), 'grades.slipMonths': fix(7) }), { versions: N, seed: 19 });
  nearShare(count(r, (i) => r.state[i] === STUDYING), 0.25, N); // January 2029
  const v = one(quiet({ 'grades.slipChance': fix(100), 'grades.slipMonths': fix(3), 'plan.jobApplications': 400, 'job.chanceEach': fix(50), 'plan.jobSearchStart': '2028-04', 'job.pay': fix(10) }));
  assert.equal(v.graduated, 20);
  assert.equal(v.jobStart, 21);
});

test('surprise costs average chance times mean size', () => {
  const size = { low: 1, likely: 2, high: 9 };
  const r = runMany(quiet({ 'money.surpriseChance': fix(10), 'money.surpriseSize': size }), { versions: N, seed: 20 });
  const mean = 4, second = (1 + 4 + 81 + 2 + 9 + 18) / 6; // E[x^2] of a triangle = (a²+b²+c²+ab+ac+bc)/6
  const variance = 24 * (0.1 * second - (0.1 * mean) ** 2);
  near(meanOf(r, at(r, 'savings', 23)), -24 * 0.1 * mean, 5 * Math.sqrt(variance / N));
});

test('the spread of savings matches theory when one yearly cost is uncertain', () => {
  const living = { low: 4, likely: 5, high: 9 };
  const r = runMany(quiet({ 'money.living': living }), { versions: N, seed: 21 });
  const varTrue = 24 * 24 * (16 + 25 + 81 - 20 - 36 - 45) / 18, x = at(r, 'savings', 23), m = meanOf(r, x);
  near(m, -24 * 6, 5 * Math.sqrt(varTrue / N));
  near(meanOf(r, (i) => (x(i) - m) ** 2) / varTrue, 1, 0.03);
});

test('every version ends in exactly one state and results repeat for the same seed', () => {
  const a = runMany(exampleInputs(), { versions: 3000, seed: 1 }), b = runMany(exampleInputs(), { versions: 3000, seed: 1 }), c = runMany(exampleInputs(), { versions: 3000, seed: 2 });
  assert.ok(a.state.every((s) => [ABROAD, JOB, LOOKING, STUDYING].includes(s)));
  assert.deepEqual(a.savings, b.savings);
  assert.notDeepEqual(a.savings, c.savings);
  for (const k of ['savings', 'income', 'average']) assert.ok(a[k].every(Number.isFinite), k);
});

test('changing one choice leaves the luck of everything else alone', () => {
  const p = { 'plan.students': 3, 'plan.lessonHours': 1, 'plan.prepHours': 0, 'tutoring.price': { low: 50, likely: 100, high: 300 }, 'tutoring.leaveChance': fix(20), 'tutoring.refillChance': fix(20) };
  const a = runMany(quiet(p), { versions: 200, seed: 1 }), b = runMany(quiet({ ...p, 'plan.skillHours': 5, 'plan.jobApplications': 3, 'money.living': { low: 1, likely: 2, high: 3 } }), { versions: 200, seed: 1 });
  assert.deepEqual(a.income, b.income);
});

test('a single version replayed on its own is the same as in the batch', () => {
  const inputs = exampleInputs(), r = runMany(inputs, { versions: 50, seed: 3 }), v = compile(inputs, 3).version(37, true);
  assert.deepEqual([...v.savings], [...r.savings.subarray(37 * 24, 38 * 24)]);
  assert.equal(v.state, r.state[37]);
  assert.equal(v.log.length, 24);
});

test('a job takes its hours before anything else', () => {
  const v = compile(quiet({ 'plan.skillHours': 30, 'time.freeHours': fix(60), 'job.hours': fix(45), 'plan.jobSearchStart': '2028-04', 'plan.jobApplications': 400, 'job.chanceEach': fix(50) }), 1).version(0, true);
  near(v.log[17].given.skills, 30, 1e-9);
  near(v.log[18].given.skills, 15, 1e-9);
});

test('grades earned during the last year count when an application goes out', () => {
  // Study doubles, so the average climbs from 7 to 8 with the June 2027 term (no credits before it). Bonus 100% a point on 20%.
  const r = runMany(quiet({ ...applying, 'plan.studyHours': 30, 'grades.usualHours': 15, 'grades.gain': fix(1), 'grades.startAverage': 7, 'grades.startCredits': 0, 'masters.referenceGrade': 7, 'masters.gradeBonus': fix(100), programmes: [programme('a', 20, { deadline: '2027-10' })] }), { versions: N, seed: 22 });
  nearShare(count(r, (i) => r.offers[i] > 0), 0.4, N);
});

test('graduating later than planned loses a place that has a cut-off', () => {
  const late = { ...sureOffer, programmes: [programme('a', 100, { graduateBy: '2028-07' })], 'grades.slipChance': fix(40), 'grades.slipMonths': fix(2) };
  const r = runMany(quiet(late), { versions: N, seed: 23 });
  nearShare(count(r, (i) => r.state[i] === ABROAD), 0.95 * 0.6, N);
});

test('nobody starts a job in the month of the offer', () => {
  const v = one(quiet({ 'plan.jobSearchStart': '2028-10', 'plan.jobApplications': 400, 'job.chanceEach': fix(50), 'job.monthsToStart': fix(0) }));
  assert.equal(v.jobOffer, 21);
  assert.equal(v.jobStart, 22);
});

test('internship applications that did not fit in the week do not count', () => {
  // 20 applications x 13 h is 60 h a week, 30 h exist: half go out.
  const r = runMany(quiet({ 'time.freeHours': fix(30), 'plan.studyHours': 0, 'plan.internshipApplications': 20, 'internship.hoursEach': fix(13), 'internship.chanceEach': fix(4) }), { versions: N, seed: 24 });
  nearShare(count(r, (i) => r.internship[i] === 1), 1 - 0.96 ** 10, N);
});

test('an internship that starts in the month of applying never happens', () => {
  const r = runMany(quiet({ 'plan.internshipApplications': 200, 'internship.chanceEach': fix(50), 'plan.internshipSearch': '2027-05', 'plan.internshipStart': '2027-05' }), { versions: 100, seed: 25 });
  assert.equal(count(r, (i) => r.internship[i] === 1), 0);
});

test('the lowest point of savings is kept, the first day included', () => {
  assert.equal(one(quiet({ 'money.start': 3, 'money.family': fix(1) })).lowest, 3);
  near(one(quiet({ 'money.start': 10, 'money.living': fix(1) })).lowest, -14, 1e-9);
});
