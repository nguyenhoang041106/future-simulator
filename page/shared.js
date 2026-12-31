// What every view of the page uses: the state, small texts and the fields.
import { exampleInputs } from '../src/registry.js';
import { monthIndex, monthText, monthLabel, parseNumber } from '../src/inputs.js';
import { outOf100 } from '../src/stats.js';
import { short } from '../src/story.js';
import { emptyRecord } from '../src/record.js';
import { el } from './charts.js';

export const examplePlans = () => [{ name: 'Example: two more students', changes: { 'plan.students': 5 } }, { name: "Example: no master's applications", changes: { apply: 'none' } }];
export const $ = (id) => document.getElementById(id);
export const app = { inputs: exampleInputs(), plans: examplePlans(), yours: new Set(), name: 'My inputs', seed: 1, versions: 10000, shown: null, job: 0, timer: 0, fresh: false, look: { state: 0, place: 0.5, run: -1 },
  view: 'results', viewJob: 0, outcome: 'abroad', record: emptyRecord(), forecast: null };
export const MODEL_VERSION = document.querySelector('meta[name=model-version]').content;
export const localDay = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const million = (x) => `${short(x)} million`;
export const outOf = (x) => `${outOf100(x)} out of 100`;
export const card = (title, note, ...rest) => el('section', { class: 'card' }, el('h3', {}, title), note ? el('p', { class: 'quiet' }, note) : null, rest);

// Long work in slices, so the page stays usable. Newer work stops older work.
export function work(tick, finish) {
  const job = ++app.viewJob;
  const slice = () => {
    if (job !== app.viewJob) return;
    const until = performance.now() + 14;
    let ended = false;
    while (!ended && performance.now() < until) ended = tick();
    if (ended) finish(); else setTimeout(slice);
  };
  setTimeout(slice);
}

export function numberField(label, value, put, wide) {
  return el('label', {}, label, el('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', class: wide ? 'wide' : '', value: Number.isFinite(value) ? String(value) : '', oninput: (e) => put(parseNumber(e.target.value)) }));
}

export function monthField(label, value, put, none, to = 35) {
  const chosen = value ? monthIndex(value) : -1, last = Math.max(to, chosen);
  const options = Array.from({ length: last + 1 }, (_, k) => el('option', { value: monthText(k), selected: k === chosen }, monthLabel(k)));
  if (none) options.unshift(el('option', { value: '', selected: chosen < 0 }, none));
  return el('label', {}, label, el('select', { onchange: (e) => put(e.target.value || null) }, options));
}

export const rangeFields = (v, changed) => [['low', 'Lowest'], ['likely', 'Most likely'], ['high', 'Highest']].map(([k, t]) => numberField(t, v[k], (x) => { v[k] = x; changed(); }));


// The fields of one input. `put` gets the new value; a range is changed in place and put again.
export function valueFields(input, v, put) {
  const unit = input.unit ? el('span', { class: 'unit' }, input.unit) : null;
  switch (input.kind) {
    case 'number': case 'whole': return [numberField('Value', v, put), unit];
    case 'range': return [rangeFields(v, () => put(v)), unit];
    case 'month': return [monthField('Month', v, put)];
    case 'pick': return [el('label', {}, 'Choice', el('select', { onchange: (e) => put(e.target.value) }, input.options.map(([k, t]) => el('option', { value: k, selected: k === v }, t))))];
    default: return null;
  }
}
