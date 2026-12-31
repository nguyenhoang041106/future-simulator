// Turns a finished run into the figures the page shows.
import { MONTHS } from './registry.js';
import { ABROAD, JOB, LOOKING, STUDYING } from './model.js';
import { quantile } from './stats.js';
import { short } from './story.js';

const ENDINGS = [
  [ABROAD, 'abroad', "On a funded master's"], [JOB, 'job', 'Graduate job, started or signed'],
  [LOOKING, 'looking', 'Graduated, still looking'], [STUDYING, 'studying', 'Still studying'],
];
const REACHED = 1e-9; // so that adding up fractions does not miss a goal that is met exactly

export function summarise(run, inputs) {
  const n = run.versions, share = (f) => { let c = 0; for (let i = 0; i < n; i++) if (f(i)) c++; return c / n; };

  const fans = {};
  for (const measure of ['savings', 'income', 'average']) {
    fans[measure] = Array.from({ length: MONTHS }, (_, m) => {
      const x = new Float64Array(n);
      for (let i = 0; i < n; i++) x[i] = run[measure][i * MONTHS + m];
      x.sort();
      return { p10: quantile(x, 0.1), p25: quantile(x, 0.25), p50: quantile(x, 0.5), p75: quantile(x, 0.75), p90: quantile(x, 0.9) };
    });
  }

  const income2027 = new Float64Array(n);
  for (let i = 0; i < n; i++) { for (let m = 0; m < 12; m++) income2027[i] += run.income[i * MONTHS + m]; income2027[i] /= 12; }

  const byMonth = (f) => Array.from({ length: MONTHS }, (_, m) => share((i) => f(i, m)));
  return {
    versions: n,
    endings: ENDINGS.map(([state, key, label]) => ({ key, label, count: Math.round(share((i) => run.state[i] === state) * n) })),
    fans,
    income2027,
    goals: {
      income: share((i) => income2027[i] >= inputs['goals.income'] - REACHED),
      savings: share((i) => run.savings[i * MONTHS + 19] >= inputs['goals.savings'] - REACHED), // end of August 2028
      grade: share((i) => run.average[i * MONTHS + MONTHS - 1] >= inputs['goals.grade'] - REACHED),
    },
    belowZero: share((i) => run.lowest[i] < 0),
    shortOfCash: share((i) => run.shortOfCash[i] === 1),
    anyOffer: share((i) => run.offers[i] > 0),
    internship: share((i) => run.internship[i] === 1),
    jobByMonth: byMonth((i, m) => run.jobOffer[i] >= 0 && run.jobOffer[i] <= m),
    fullWeeks: byMonth((i, m) => run.overfull[i * MONTHS + m] === 1),
    programmes: inputs.programmes.filter((p) => p.apply).map((p) => ({ id: p.id, name: p.name, applied: run.programmes[p.id]?.applied ?? 0, offers: run.programmes[p.id]?.offers ?? 0 })),
  };
}

// The goals and risks, as shares. What cannot happen with these inputs is left out.
export function mainResults(s, inputs) {
  const applies = inputs.programmes.some((p) => p.apply);
  return [
    { label: `Goal: ${short(inputs['goals.savings'])} million saved by 31 August 2028`, share: s.goals.savings },
    { label: `Goal: ${short(inputs['goals.income'])} million own income a month in 2027`, share: s.goals.income },
    { label: `Goal: final average of ${short(inputs['goals.grade'], 2)}`, share: s.goals.grade },
    { label: 'Savings drop below zero at some point', share: s.belowZero },
    ...(inputs['plan.internshipApplications'] > 0 ? [{ label: 'Got an internship', share: s.internship }] : []),
    ...(applies ? [{ label: 'Got at least one funded offer', share: s.anyOffer }, { label: 'Had an offer, but not the cash to leave', share: s.shortOfCash }] : []),
  ];
}

// The version with a given ending (0 for any) whose final savings sit at `place` (0 lowest, 0.5 middle, 1 highest).
export function pickVersion(run, state, place) {
  const list = [];
  for (let i = 0; i < run.versions; i++) if (!state || run.state[i] === state) list.push(i);
  if (!list.length) return -1;
  const last = (i) => run.savings[i * MONTHS + MONTHS - 1];
  list.sort((a, b) => last(a) - last(b) || a - b);
  return list[Math.floor((list.length - 1) * place)];
}
