// What matters most: one input is moved at a time, everything else and the luck stay the same.
import { INPUTS } from './registry.js';
import { compile, emptyRun, fillRun } from './model.js';
import { monthIndex, monthText, monthLabel } from './inputs.js';
import { OUTCOMES, valuesOf, meanOf, difference, withChanges } from './compare.js';

// The two ends of every move, as complete input sets. An end equal to the inputs in use has same: true.
export function moves(inputs) {
  const list = [], here = (text) => ({ text, inputs, same: true });
  const to = (id, value, text) => ({ text, inputs: withChanges(inputs, { [id]: value }) });
  for (const input of INPUTS) {
    const { id, label, unit = '' } = input, v = inputs[id], add = (group, low, high, key = id) => list.push({ key, id, group, label, unit, low, high });
    if (input.kind === 'range' && v.high > v.low) {
      const all = (x) => to(id, { low: x, likely: x, high: x }, String(x));
      add('unknown', all(v.low), all(v.high));
    }
    if (input.kind === 'programmes' && v.length) {
      if (v.some((p) => p.apply && p.chance.high > p.chance.low)) {
        const all = (end) => to(id, v.map((p) => ({ ...p, chance: { low: p.chance[end], likely: p.chance[end], high: p.chance[end] } })), `all ${end}est`);
        list.push({ key: 'programmes:chance', id, group: 'unknown', label: 'Chances at the programmes you apply to', unit: '', low: all('low'), high: all('high') });
      }
      const ticked = v.filter((p) => p.apply).length;
      list.push({ key: 'programmes:apply', id, group: 'choice', label: 'Programmes you apply to', unit: '', low: ticked ? { text: 'none', inputs: withChanges(inputs, { apply: 'none' }) } : here('none'),
        high: ticked < v.length ? { text: `all ${v.length}`, inputs: withChanges(inputs, { apply: 'all' }) } : here(`all ${v.length}`) });
    }
    if (input.role !== 'choice') continue;
    if (input.kind === 'pick') {
      const now = input.options.find(([k]) => k === v);
      for (const [k, text] of input.options) if (k !== v) add('choice', here(now[1]), to(id, k, text), `${id}:${k}`);
    } else if (input.nudge) {
      const month = input.kind === 'month', at = month ? monthIndex(v) : v;
      const end = (x) => (x === at ? here(month ? monthLabel(x) : String(x)) : to(id, month ? monthText(x) : x, month ? monthLabel(x) : String(x)));
      add('choice', end(Math.max(input.min, at - input.nudge)), end(Math.min(input.max, at + input.nudge)));
    }
  }
  return list;
}

// Works in slices: call step(n) until it returns true. rows holds every finished move.
export function ranker(inputs, { versions = 4000, seed = 1 } = {}) {
  const list = moves(inputs), jobs = [{ inputs }], rows = [];
  for (const move of list) for (const end of ['low', 'high']) if (!move[end].same) jobs.push({ inputs: move[end].inputs, move, end });
  const measured = (run) => Object.fromEntries(OUTCOMES.map((o) => [o.key, valuesOf(o, run)]));
  const r = { rows, done: 0, total: jobs.length * versions, step };
  let base = null, half = {}, at = 0, sim = null, run = null, filled = 0;

  function finishMove(move) {
    const low = half.low ?? base, high = half.high ?? base, results = {};
    for (const { key } of OUTCOMES) {
      results[key] = { low: meanOf(low[key]), high: meanOf(high[key]), base: meanOf(base[key]),
        clear: [[low, high], [low, base], [base, high]].some(([a, b]) => difference(a[key], b[key]).clear) };
    }
    rows.push({ key: move.key, id: move.id, group: move.group, label: move.label, unit: move.unit, lowText: move.low.text, highText: move.high.text, results });
    half = {};
  }

  function step(count) {
    let left = count;
    while (left > 0 && at < jobs.length) {
      const job = jobs[at];
      if (!sim) { sim = compile(job.inputs, seed); run = emptyRun(versions); filled = 0; }
      const to = Math.min(versions, filled + left);
      fillRun(run, sim, filled, to);
      left -= to - filled; r.done += to - filled; filled = to;
      if (filled < versions) break;
      if (job.move) half[job.end] = measured(run); else base = measured(run);
      sim = null; at++;
      if (job.move && jobs[at]?.move !== job.move) finishMove(job.move);
    }
    return at >= jobs.length;
  }
  return r;
}

export const travel = ({ low, high, base }) => Math.max(low, high, base) - Math.min(low, high, base);

export function ordered(rows, outcome, group) {
  return rows.filter((r) => r.group === group).sort((a, b) => travel(b.results[outcome]) - travel(a.results[outcome]));
}
