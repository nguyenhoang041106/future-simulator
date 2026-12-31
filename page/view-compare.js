// Plans side by side.
import { BY_ID, INPUTS, SECTIONS } from '../src/registry.js';
import { checkInputs, checkValue, canPlan, MOST_PLANS } from '../src/inputs.js';
import { compile, emptyRun, fillRun } from '../src/model.js';
import { summarise } from '../src/summary.js';
import { outOf100 } from '../src/stats.js';
import { short } from '../src/story.js';
import { OUTCOMES, valuesOf, meanOf, difference, withChanges } from '../src/compare.js';
import { el, linesChart } from './charts.js';
import { app, card, valueFields, work } from './shared.js';

const PLAN_COLORS = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)'];
const APPLY = { id: 'apply', kind: 'pick', label: 'Programmes you apply to', options: [['none', 'None of them'], ['all', 'All on the list']] };
const changeable = (id) => (id === 'apply' ? APPLY : BY_ID[id]);

// Waits until typing stops. The old results are marked as out of date at once. A changed input has its own
// timer and redraws this view, plans included, so a view that is gone by then has nothing left to play.
let timer = 0;
function later(results, wait) {
  const box = document.getElementById('plans-result');
  box.classList.add('stale');
  document.getElementById('plans-status').textContent = 'Waiting for you to finish typing';
  results.keep();
  clearTimeout(timer); timer = setTimeout(() => { if (box.isConnected) results.play(); }, wait);
}

function planEditor(plan, k, results, plansChanged) {
  const box = el('div', { class: 'item plan', role: 'group', 'aria-label': `Plan ${k + 1}` });
  const redraw = () => box.replaceWith(planEditor(plan, k, results, plansChanged));
  const row = (id) => {
    const input = changeable(id), error = el('p', { class: 'error', hidden: true });
    const put = (x) => { plan.changes[id] = x; const problem = checkValue(input, x); error.textContent = problem ?? ''; error.hidden = !problem; later(results, 250); };
    return el('div', { class: 'change' }, el('div', { class: 'head' }, el('span', {}, input.label),
      el('button', { class: 'link', type: 'button', 'aria-label': `Remove the change to ${input.label}`, onclick: () => { delete plan.changes[id]; redraw(); results.now(); } }, 'Remove')),
    el('div', { class: 'fields' }, valueFields(input, plan.changes[id], put)), error);
  };
  const free = (i) => canPlan(i) && !(i.id in plan.changes), option = (i) => el('option', { value: i.id }, i.label);
  const group = (s) => { const list = INPUTS.filter((i) => i.section === s.id && free(i)).map(option); if (s.id === 'masters' && !('apply' in plan.changes)) list.unshift(option(APPLY)); return el('optgroup', { label: s.title }, list); };
  box.append(el('div', { class: 'head' },
    el('label', { class: 'grow' }, el('span', { class: 'key', style: `background:${PLAN_COLORS[k + 1]}` }), el('span', { class: 'sr' }, `Name of plan ${k + 1}`), el('input', { type: 'text', class: 'wide', maxlength: 60, value: plan.name, oninput: (e) => { plan.name = e.target.value; later(results, 500); } })),
    el('button', { class: 'link', type: 'button', 'aria-label': `Remove the plan ${plan.name}`, onclick: () => { app.plans.splice(k, 1); plansChanged(); } }, 'Remove plan')),
  ...(Object.keys(plan.changes).length ? [] : [el('p', { class: 'help' }, 'Nothing changed yet, so it equals your inputs.')]),
  ...Object.keys(plan.changes).map(row),
  el('label', { class: 'add' }, el('span', { class: 'sr' }, `Add a change to plan ${k + 1}`), el('select', { onchange: (e) => {
    const id = e.target.value; if (!id) return;
    plan.changes[id] = id === 'apply' ? 'none' : structuredClone(app.inputs[id]); redraw(); results.now();
  } }, el('option', { value: '' }, 'Add a change…'), SECTIONS.map(group))));
  return box;
}

const plus = (x, digits) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${short(Math.abs(x), digits)}`;

function cell(outcome, base, values) {
  const share = outcome.kind === 'share', digits = share ? 1 : outcome.digits, scale = share ? 100 : 1, mean = meanOf(values);
  const shown = el('b', {}, share ? outOf100(mean) : short(mean, digits));
  if (!base) return el('td', { class: 'n' }, shown);
  const d = difference(base, values), least = 0.5 * 10 ** -digits;
  const text = d.more + d.fewer === 0 ? 'the same' : !d.clear ? 'no clear difference' : Math.abs(d.mean * scale) < least ? `less than ${short(least * 2, digits)} apart` : `${plus(d.mean * scale, digits)} ± ${short(Math.max(d.margin * scale, least * 2), digits)}`;
  const versions = d.more + d.fewer === 0 ? null : share ? `new in ${outOf100(d.more)}, gone in ${outOf100(d.fewer)}` : `higher in ${outOf100(d.more)}, lower in ${outOf100(d.fewer)}`;
  return el('td', { class: 'n' }, shown, el('div', {}, text), versions ? el('div', { class: 'quiet' }, versions) : null);
}

function drawPlans(box, sets) {
  const base = OUTCOMES.map((o) => valuesOf(o, sets[0].run)), series = sets.map((s) => ({ name: s.name, color: s.color, values: summarise(s.run, s.inputs).fans.savings.map((r) => r.p50) }));
  const table = card('Side by side', 'The large figure is the share out of 100 versions, or the average. Below it: the difference from your inputs, and in how many of 100 versions the plan changes the result when the luck is exactly the same.',
    el('div', { class: 'scroll' }, el('table', { class: 'plans' }, el('thead', {}, el('tr', {}, el('th', {}, ''), sets.map((s) => el('th', { class: 'n' }, el('span', { class: 'key', style: `background:${s.color}` }), ' ', s.name)))),
      el('tbody', {}, OUTCOMES.map((o, k) => el('tr', {}, el('th', { scope: 'row' }, o.label, o.kind === 'share' ? null : el('div', { class: 'quiet' }, o.unit)), sets.map((s, j) => cell(o, j ? base[k] : null, j ? valuesOf(o, s.run) : base[k]))))))),
    el('p', { class: 'quiet after' }, `The ± covers chance in playing ${sets[0].run.versions.toLocaleString('en')} versions (99%), not wrong assumptions. A plan can only show the costs you gave it: more students cost hours here, but not tiredness.`));
  const chart = card('Savings in the middle version', 'End of each month, in million VND. Half of the versions lie above the line, half below.');
  box.replaceChildren(table, chart);
  linesChart(chart, { series, format: (x) => short(x), label: 'Middle savings by month for each plan' });
}

export function drawCompare(out, { plansChanged, keepPlans }) {
  const { inputs, seed, run } = app.shown, results = el('div', { id: 'plans-result' }), problems = el('div', { class: 'problems', role: 'alert', hidden: true }), status = el('p', { class: 'quiet', id: 'plans-status', role: 'status' });
  const play = () => {
    const lines = [], sets = [{ name: 'Your inputs', color: PLAN_COLORS[0], inputs, run }];
    app.plans.forEach((p, k) => {
      const bad = Object.entries(p.changes).find(([id, v]) => checkValue(changeable(id), v)), name = p.name.trim() || `Plan ${k + 1}`;
      if (bad) { lines.push(`${name} is not shown. ${changeable(bad[0]).label}: ${checkValue(changeable(bad[0]), bad[1])}`); return; }
      const changed = withChanges(inputs, p.changes), known = new Set(checkInputs(inputs).warnings);
      lines.push(...checkInputs(changed).warnings.filter((w) => !known.has(w)).map((w) => `${name}: ${w}`));
      sets.push({ name, color: PLAN_COLORS[k + 1], inputs: changed });
    });
    problems.replaceChildren(...lines.map((l) => el('p', {}, l))); problems.hidden = !lines.length;
    results.classList.add('stale');
    let at = 1, sim = null, done = 0;
    work(() => {
      if (at >= sets.length) return true;
      const s = sets[at];
      if (!sim) { sim = compile(s.inputs, seed); s.run = emptyRun(run.versions); done = 0; status.textContent = `Playing ${s.name}`; }
      const to = Math.min(done + 200, run.versions); fillRun(s.run, sim, done, to); done = to;
      if (done === run.versions) { sim = null; at++; }
      return false;
    }, () => { drawPlans(results, sets); results.classList.remove('stale'); status.textContent = sets.length > 1 ? 'All plans played with the same luck.' : 'Add a plan to compare.'; });
  };
  const changed = { play, keep: keepPlans, now: () => { clearTimeout(timer); keepPlans(); play(); } };
  out.replaceChildren(card('Plans to compare', 'A plan is your inputs with some of them changed. Everything you do not change here follows your inputs, so correcting a fact there corrects every plan.',
    el('div', { class: 'planlist' }, app.plans.map((p, k) => planEditor(p, k, changed, plansChanged))),
    app.plans.length < MOST_PLANS ? el('p', { class: 'help' }, el('button', { type: 'button', onclick: () => { app.plans.push({ name: `Plan ${app.plans.length + 1}`, changes: {} }); plansChanged(); } }, 'Add a plan')) : null, status), problems, results);
  play();
}
