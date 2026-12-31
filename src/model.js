// The model. Written from docs/MODEL.md; section numbers below refer to it.
import { INPUTS, MONTHS } from './registry.js';
import { monthIndex } from './inputs.js';
import { makeRng, streamId, triangular, normalQuantile } from './rng.js';

export const ABROAD = 1, JOB = 2, LOOKING = 3, STUDYING = 4;
export const WEEKS = 52 / 12;
const ITEMS = ['study', 'lessons', 'side', 'skills', 'masters', 'internshipApplications', 'jobApplications'];
const STUDY = 0, LESSONS = 1, SIDE = 2, SKILLS = 3, MASTERS = 4, INTERN_APPS = 5, JOB_APPS = 6;
const clamp = (x, low, high) => Math.min(high, Math.max(low, x));
const nothing = { low: 0, likely: 0, high: 0 };

export function compile(inputs, seed) {
  const u = makeRng(seed);
  const at = (id) => monthIndex(inputs[id]);
  const scaled = (range, percent) => (percent ? { low: range.low / 100, likely: range.likely / 100, high: range.high / 100 } : range);
  const drawn = INPUTS.filter((i) => i.kind === 'range' && !i.perEvent)
    .map((i) => ({ id: i.id, stream: streamId(i.id), ...scaled(inputs[i.id], i.percent) }));
  const surpriseSize = inputs['money.surpriseSize'];
  const S = Object.fromEntries(['bad', 'surprise', 'surprise.size', 'slip', 'grade', 'internship', 'job', 'papers', 'shared'].map((n) => [n, streamId(`luck.${n}`)]));
  const placeStreams = Array.from({ length: inputs['plan.students'] }, (_, k) => streamId(`luck.place.${k}`));

  const planned = at('grades.graduation');
  const terms = inputs.terms.map((t, k) => ({ start: monthIndex(t.start), end: monthIndex(t.end), credits: t.credits, step: k }))
    .filter((t) => t.end < MONTHS && t.end <= planned);
  const termOf = new Int8Array(MONTHS).fill(-1);
  terms.forEach((t, k) => { for (let m = t.start; m <= t.end; m++) termOf[m] = k; });

  const programmes = inputs.programmes.map((p, k) => ({
    id: p.id, name: p.name, apply: p.apply, table: k, deadline: monthIndex(p.deadline), minGrade: p.minGrade ?? -Infinity,
    graduateBy: p.graduateBy == null ? Infinity : monthIndex(p.graduateBy), chance: scaled(p.chance ?? nothing, true),
    chanceStream: streamId(`programme.${p.id}.chance`), luckStream: streamId(`programme.${p.id}.luck`),
  })).filter((p) => p.apply);
  const lastDeadline = programmes.reduce((m, p) => Math.max(m, p.deadline), -1);

  const plan = {
    study: inputs['plan.studyHours'], lesson: inputs['plan.lessonHours'], perStudent: inputs['plan.lessonHours'] + inputs['plan.prepHours'],
    side: inputs['plan.sideHours'], sideStart: at('plan.sideStart'), skills: inputs['plan.skillHours'],
    internApps: inputs['plan.internshipApplications'], internSearch: at('plan.internshipSearch'), internStart: at('plan.internshipStart'), internMonths: inputs['plan.internshipMonths'],
    jobStart: at('plan.jobSearchStart'), jobApps: inputs['plan.jobApplications'], masters: inputs['plan.mastersHours'], mastersStart: at('plan.mastersStart'),
    priority: inputs['plan.priority'], mastersFirst: inputs['plan.preference'] === 'masters',
  };
  const usualHours = inputs['grades.usualHours'], startAverage = inputs['grades.startAverage'], startCredits = inputs['grades.startCredits'];
  const reference = inputs['masters.referenceGrade'], decision = at('masters.decisionMonth'), leaveMonth = at('masters.startMonth');
  const start = inputs['money.start'];

  function version(run, trace = false) {
    const a = {};
    for (const d of drawn) a[d.id] = triangular(u(run, d.stream, 0), d.low, d.likely, d.high);

    const slipped = u(run, S.slip, 0) < a['grades.slipChance'];
    const graduated = planned + (slipped ? Math.round(a['grades.slipMonths']) : 0);
    const papersFail = u(run, S.papers, 0) < a['masters.papersFail'];

    const savings = new Float64Array(MONTHS), income = new Float64Array(MONTHS), average = new Float64Array(MONTHS), overfull = new Uint8Array(MONTHS);
    const places = placeStreams.map(() => true), wanted = new Float64Array(ITEMS.length), given = new Float64Array(ITEMS.length);
    const applied = [], offers = [], log = trace ? [] : null;
    let money = start, gradeNow = startAverage, credits = startCredits, termHours = 0;
    let skillHours = 0, mastersHours = 0, spent = 0;
    let internship = false, jobOffer = -1, jobStart = Infinity, wentTo = null, shortOfCash = false, lowest = start;

    for (let m = 0; m < MONTHS; m++) {
      const events = trace ? [] : null;

      // 8. Leaving, before this month's money.
      if (m === leaveMonth && !wentTo) {
        const usable = offers.filter((p) => graduated <= p.graduateBy && graduated < m).sort((x, y) => x.table - y.table)[0];
        if (usable && !papersFail && (plan.mastersFirst || jobOffer < 0)) {
          if (money >= a['masters.upFront'] - 1e-9) { wentTo = usable; money -= a['masters.upFront']; lowest = Math.min(lowest, money); events?.push({ kind: 'left', name: usable.name, cost: a['masters.upFront'] }); }
          else { shortOfCash = true; events?.push({ kind: 'short', name: usable.name, cost: a['masters.upFront'] }); }
        } else if (offers.length && trace) events.push({ kind: 'stayed', why: papersFail && usable ? 'papers' : !usable ? 'degree' : 'job' });
      }
      if (wentTo) {
        savings[m] = money; average[m] = gradeNow;
        log?.push({ month: m, abroad: true, income: 0, savings: money, average: gradeNow, overfull: false, given: null, events });
        continue;
      }

      // 2. Tutoring places.
      let filled = 0;
      for (let k = 0; k < places.length; k++) {
        if (m > 0) {
          const luck = u(run, placeStreams[k], m);
          if (places[k]) { if (luck < a['tutoring.leaveChance']) { places[k] = false; events?.push({ kind: 'studentLeft' }); } }
          else if (luck < a['tutoring.refillChance']) { places[k] = true; events?.push({ kind: 'studentJoined' }); }
        }
        if (places[k]) filled++;
      }

      // 3. Hours in the week.
      const term = termOf[m];
      let capacity = a['time.freeHours'] + (term < 0 ? a['time.breakExtra'] : 0);
      if (u(run, S.bad, m) < a['time.badMonthChance']) { capacity *= 1 - a['time.badMonthLoss']; events?.push({ kind: 'badMonth' }); }
      const working = m >= jobStart;
      const interning = internship && !working && m >= plan.internStart && m < plan.internStart + plan.internMonths;
      const room = Math.max(0, capacity - (working ? a['job.hours'] : interning ? a['internship.hours'] : 0));

      const waiting = plan.mastersFirst && m >= decision && m < leaveMonth && planned < leaveMonth && offers.some((p) => planned <= p.graduateBy);
      const searching = m >= plan.jobStart && jobOffer < 0 && !waiting;
      wanted[STUDY] = term >= 0 ? plan.study : 0;
      wanted[LESSONS] = filled * plan.perStudent;
      wanted[SIDE] = m >= plan.sideStart ? plan.side : 0;
      wanted[SKILLS] = plan.skills;
      wanted[MASTERS] = m >= plan.mastersStart && m <= lastDeadline ? plan.masters : 0;
      wanted[INTERN_APPS] = m === plan.internSearch ? (plan.internApps * a['internship.hoursEach']) / WEEKS : 0;
      wanted[JOB_APPS] = searching ? (plan.jobApps * a['job.hoursEach']) / WEEKS : 0;
      const tooMuch = share(wanted, given, room, plan.priority);
      overfull[m] = tooMuch ? 1 : 0;
      const givenShare = (k) => (wanted[k] > 0 ? given[k] / wanted[k] : 1);

      // 4. Grades, at the end of a term.
      if (term >= 0) {
        const t = terms[term];
        termHours += given[STUDY];
        if (m === t.end) {
          const mean = termHours / (t.end - t.start + 1);
          termHours = 0;
          const doublings = mean > 0 ? clamp(Math.log2(mean / usualHours), -2, 2) : -2;
          const grade = clamp(startAverage + a['grades.gain'] * doublings + a['grades.luck'] * normalQuantile(u(run, S.grade, t.step)), 0, 10);
          if (credits + t.credits > 0) gradeNow = (gradeNow * credits + grade * t.credits) / (credits + t.credits);
          credits += t.credits;
          events?.push({ kind: 'grade', grade, hours: mean });
        }
      }

      // 5. Internship.
      if (m === plan.internSearch && plan.internStart > m) {
        const n = plan.internApps * givenShare(INTERN_APPS);
        if (u(run, S.internship, 0) < 1 - (1 - a['internship.chanceEach']) ** n) { internship = true; events?.push({ kind: 'internshipOffer' }); }
        else if (n > 0) events?.push({ kind: 'internshipNone' });
      }

      // 6. Job skills.
      skillHours += given[SKILLS] * WEEKS;

      // 7. Master's applications.
      mastersHours += given[MASTERS] * WEEKS;
      for (const p of programmes) { // table order within a month
        if (p.deadline !== m) continue;
        if (mastersHours - spent < a['masters.hoursEach'] - 1e-9 || plan.masters === 0) { events?.push({ kind: 'missed', name: p.name, why: 'hours' }); continue; }
        if (gradeNow < p.minGrade - 1e-9) { events?.push({ kind: 'missed', name: p.name, why: 'grade' }); continue; }
        if (planned > p.graduateBy) { events?.push({ kind: 'missed', name: p.name, why: 'graduation' }); continue; }
        spent += a['masters.hoursEach'];
        applied.push(p.id);
        events?.push({ kind: 'applied', name: p.name });
        const own = triangular(u(run, p.chanceStream, 0), p.chance.low, p.chance.likely, p.chance.high);
        const chance = clamp(own * (1 + a['masters.gradeBonus'] * (gradeNow - reference)), 0, 0.95);
        const r = a['masters.alike'];
        const strength = Math.sqrt(r) * normalQuantile(u(run, S.shared, 0)) + Math.sqrt(1 - r) * normalQuantile(u(run, p.luckStream, 0));
        if (strength < normalQuantile(chance)) offers.push(p);
      }
      if (trace && m === decision && applied.length) events.push({ kind: 'answers', offers: offers.map((p) => p.name), applied: applied.length });

      // 9. Job search.
      if (searching) {
        const hadInternship = internship && m >= plan.internStart;
        const p = Math.min(0.9, a['job.chanceEach'] * (1 + (a['job.skillGain'] * Math.min(skillHours, 300)) / 100) * (hadInternship ? a['internship.boost'] : 1));
        if (u(run, S.job, m) < 1 - (1 - p) ** (plan.jobApps * givenShare(JOB_APPS))) {
          jobOffer = m;
          jobStart = Math.max(m + Math.max(1, Math.round(a['job.monthsToStart'])), graduated + 1);
          events?.push({ kind: 'jobOffer', start: jobStart });
        }
      }

      // 10. Money.
      const lessons = (filled * plan.lesson * WEEKS * a['tutoring.held'] * a['tutoring.price'] * givenShare(LESSONS)) / 1000;
      const ramp = Math.min(1, (m - plan.sideStart + 1) / a['side.rampMonths']);
      const side = m >= plan.sideStart ? (given[SIDE] * WEEKS * a['side.paidShare'] * a['side.rate'] * ramp) / 1000 : 0;
      const pay = working ? a['job.pay'] * a['job.kept'] : interning ? a['internship.pay'] : 0;
      income[m] = lessons + side + pay;
      money += a['money.family'] + income[m] - a['money.living'];
      if (term >= 0 && m === terms[term].start) money -= a['money.tuition'];
      if (u(run, S.surprise, m) < a['money.surpriseChance']) {
        const cost = triangular(u(run, S['surprise.size'], m), surpriseSize.low, surpriseSize.likely, surpriseSize.high);
        money -= cost;
        events?.push({ kind: 'surprise', cost });
      }
      lowest = Math.min(lowest, money);
      savings[m] = money; average[m] = gradeNow;
      if (trace) {
        if (m === graduated) events.push({ kind: 'graduated', late: graduated - planned });
        log.push({ month: m, abroad: false, working, interning, filled, income: income[m], savings: money, average: gradeNow, overfull: tooMuch, room,
          given: Object.fromEntries(ITEMS.map((n, k) => [n, given[k]])), events });
      }
    }

    const state = wentTo ? ABROAD : jobOffer >= 0 ? JOB : graduated < MONTHS ? LOOKING : STUDYING;
    return { state, savings, income, average, overfull, applied, offers: offers.map((p) => p.id), wentTo: wentTo?.name ?? null, shortOfCash, internship, jobOffer, jobStart, graduated, lowest, assumptions: a, log };
  }
  return { version };
}

// Fills `given` from `wanted`. Returns true if the week was too full.
function share(wanted, given, room, priority) {
  let total = 0;
  for (let k = 0; k < wanted.length; k++) total += wanted[k];
  if (total <= room + 1e-9) { given.set(wanted); return false; }
  const first = priority === 'lessons' ? LESSONS : priority === 'study' ? STUDY : -1;
  const head = first < 0 ? 0 : Math.min(wanted[first], room);
  const others = total - (first < 0 ? 0 : wanted[first]);
  const factor = others > 0 ? (room - head) / others : 0;
  for (let k = 0; k < wanted.length; k++) given[k] = k === first ? head : wanted[k] * factor;
  return true;
}

export function emptyRun(versions) {
  return {
    versions, savings: new Float64Array(versions * MONTHS), income: new Float64Array(versions * MONTHS), average: new Float64Array(versions * MONTHS), overfull: new Uint8Array(versions * MONTHS),
    state: new Uint8Array(versions), offers: new Uint8Array(versions), applied: new Uint8Array(versions), shortOfCash: new Uint8Array(versions), internship: new Uint8Array(versions),
    jobOffer: new Int8Array(versions), jobStart: new Float64Array(versions), graduated: new Int16Array(versions), lowest: new Float64Array(versions), programmes: {},
  };
}

export function fillRun(run, sim, from, to) {
  for (let i = from; i < to; i++) {
    const v = sim.version(i);
    for (const k of ['savings', 'income', 'average', 'overfull']) run[k].set(v[k], i * MONTHS);
    for (const k of ['state', 'jobOffer', 'jobStart', 'graduated', 'lowest']) run[k][i] = v[k];
    run.applied[i] = v.applied.length;
    run.offers[i] = v.offers.length;
    for (const id of v.applied) (run.programmes[id] ??= { applied: 0, offers: 0 }).applied++;
    for (const id of v.offers) run.programmes[id].offers++;
    run.shortOfCash[i] = v.shortOfCash ? 1 : 0;
    run.internship[i] = v.internship ? 1 : 0;
  }
}

export function runMany(inputs, { versions = 10000, seed = 1 } = {}) {
  const run = emptyRun(versions);
  fillRun(run, compile(inputs, seed), 0, versions);
  return run;
}
