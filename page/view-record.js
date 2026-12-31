// Forecasts kept with their date, and what really happened.
import { MONTHS } from '../src/registry.js';
import { monthIndex, monthText, monthLabel, parseNumber } from '../src/inputs.js';
import { outOf100 } from '../src/stats.js';
import { short, longMonth } from '../src/story.js';
import { MEASURES, EVENTS, makeForecast, scoreForecast, madeMonth, truthProblem } from '../src/record.js';
import { el, fanChart } from './charts.js';
import { app, card, numberField, monthField } from './shared.js';

const MODEL_VERSION = document.querySelector('meta[name=model-version]').content;
const TITLES = { savings: 'Savings', income: 'Own income', average: 'Grade average' };
const localDay = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dayText = (made) => `${+made.slice(8)} ${longDate(made)}`;
const longDate = (made) => new Date(`${made}T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const button = (text, onclick, more = {}) => el('button', { type: 'button', onclick, ...more }, text);

function keepCard(record, change) {
  const { inputs, seed, run } = app.shown, name = el('input', { type: 'text', class: 'wide', maxlength: 80, id: 'forecast-name', placeholder: 'What changed since the last one' });
  const mine = app.yours.size;
  return card('1. Keep a forecast', 'Stores today\'s date, your inputs and the spread they give. It is never recalculated, so later you can see how good it was.',
    mine ? null : el('p', {}, el('strong', {}, 'All inputs are still examples. '), 'A forecast kept now would be about the made-up student, not about you.'),
    el('form', { class: 'fields', onsubmit: (e) => {
      e.preventDefault();
      const made = localDay(), id = `f${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
      const f = makeForecast({ id, name: name.value.trim() || `Forecast of ${dayText(made)}`, made, model: MODEL_VERSION, seed, run, inputs });
      app.forecast = id; change({ ...record, forecasts: [...record.forecasts, f] }, `Kept "${f.name}".`);
    } }, el('label', { style: 'flex:1 1 240px' }, 'Name', name), el('button', { type: 'submit' }, 'Keep this forecast')));
}

function monthsCard(record, change) {
  const now = monthIndex(localDay().slice(0, 7)), last = Math.min(MONTHS - 1, now), months = record.happened.months;
  const box = card('2. Write down what happened', 'Once a month is enough. Leave out what you do not know.');
  if (last < 0) { box.append(el('p', {}, `The first month you can fill in is ${longMonth(0)}.`)); return box; }
  const firstEmpty = Array.from({ length: last + 1 }, (_, k) => monthText(k)).find((t) => !months[t]) ?? monthText(last);
  const form = el('form', { class: 'fields' }), error = el('p', { class: 'error', hidden: true });
  const fill = (month) => {
    const values = { ...months[month] };
    form.replaceChildren(el('label', {}, 'Month', el('select', { class: 'month', onchange: (e) => { fill(e.target.value); form.querySelector('.month').focus(); } }, Array.from({ length: last + 1 }, (_, k) => el('option', { value: monthText(k), selected: monthText(k) === month }, monthLabel(k))))),
      ...MEASURES.map((q) => { const f = numberField(`${q.label}${q.unit === 'million' ? ', million' : ''}`, values[q.key], (x) => { values[q.key] = x; }); f.querySelector('input').addEventListener('input', (e) => { if (!e.target.value.trim()) delete values[q.key]; }); return f; }),
      el('button', { type: 'submit' }, 'Write it down'));
    form.onsubmit = (e) => {
      e.preventDefault();
      const bad = MEASURES.map((q) => (q.key in values ? [q, truthProblem(q, values[q.key])] : [q, null])).find(([, p]) => p);
      error.hidden = !bad; error.textContent = bad ? `${bad[0].label}: ${bad[1]}` : '';
      if (bad) return;
      const next = { ...months }; if (Object.keys(values).length) next[month] = values; else delete next[month];
      change({ ...record, happened: { ...record.happened, months: next } }, `Written down for ${longMonth(monthIndex(month))}.`);
    };
  };
  fill(firstEmpty);
  const filled = Object.keys(months).sort();
  box.append(form, error, filled.length ? el('details', { class: 'table' }, el('summary', {}, `Months filled in: ${filled.length}`), el('div', { class: 'scroll' }, el('table', {},
    el('thead', {}, el('tr', {}, el('th', {}, 'Month'), MEASURES.map((q) => el('th', { class: 'n' }, TITLES[q.key])), el('th', {}, ''))),
    el('tbody', {}, filled.map((t) => el('tr', {}, el('td', {}, monthLabel(monthIndex(t))), MEASURES.map((q) => el('td', { class: 'n' }, months[t][q.key] === undefined ? '' : short(months[t][q.key], q.digits))),
      el('td', {}, button('Change', () => { fill(t); form.querySelector('input').focus(); }, { class: 'link', 'aria-label': `Change ${monthLabel(monthIndex(t))}` })))))))) : null);
  const answers = record.happened.events, answer = (key, e) => { const next = { ...answers }; if (e) next[key] = e; else delete next[key]; change({ ...record, happened: { ...record.happened, events: next } }); };
  box.append(el('h4', {}, 'Questions with a yes or a no'), el('p', { class: 'quiet' }, 'Answer when you know for certain, with the month you found out.'), ...EVENTS.map(({ key, label }) => {
    const e = answers[key];
    return el('div', { class: 'fields question', 'data-key': key }, el('span', { class: 'grow' }, label),
      el('label', {}, el('span', { class: 'sr' }, `${label}: answer`), el('select', { onchange: (x) => answer(key, x.target.value ? { answer: x.target.value === 'yes', month: e?.month ?? monthText(last) } : null) }, [['', 'Not known yet'], ['yes', 'Yes'], ['no', 'No']].map(([v, t]) => el('option', { value: v, selected: v === (e ? (e.answer ? 'yes' : 'no') : '') }, t)))),
      e ? monthField('Known in', e.month, (m) => answer(key, { ...e, month: m }), null, last) : null);
  }));
  return box;
}

const reading = (q, r) => {
  const n = r.months.length;
  if (!n) return el('p', { class: 'quiet' }, 'Nothing to compare yet.');
  const off = Math.abs(r.bias) < 0.5 * 10 ** -q.digits ? 'the middle was not off to one side' : `the middle was ${short(Math.abs(r.bias), q.digits)} too ${r.bias > 0 ? 'high' : 'low'} on average`;
  return el('p', {}, el('strong', {}, `${r.inside80} of ${n} ${n === 1 ? 'month' : 'months'} inside the 8-in-10 band. `), `${off[0].toUpperCase()}${off.slice(1)}. Miss: ${short(r.miss, q.digits)}.`);
};

function scoreCards(record, forecast) {
  const s = scoreForecast(forecast, record.happened), parts = [], from = madeMonth(forecast);
  const counted = Math.max(0, ...MEASURES.map((q) => s.measures[q.key].months.length));
  const intro = card(`3. How "${forecast.name}" is doing`, `Made on ${dayText(forecast.made)}. Only months after ${longMonth(Math.max(0, from))} count.`.replace(from < 0 ? /Only.*$/ : /$^/, 'Every month from January 2027 counts.'),
    el('p', {}, counted + s.events.length === 0 ? 'Nothing to compare yet. Write down what happened above.' : 'A good forecast has about 8 in 10 months inside its band. Over many months, all of them inside means your ranges were too wide, and few inside means they were too narrow or off. The miss is close to the average distance from the truth, so lower is better.'),
    el('p', { class: 'quiet', style: 'margin:0' }, 'Months hang together: one lucky job makes many months look good. Your two years can show that a forecast was badly off, never that it was right.'));
  parts.push(intro);
  if (s.events.length) {
    intro.append(el('div', { class: 'scroll after' }, el('table', { class: 'answers' }, el('thead', {}, el('tr', {}, el('th', {}, 'Question'), el('th', { class: 'n' }, 'Forecast, out of 100'), el('th', {}, 'What happened'), el('th', { class: 'n' }, 'Score, 0 is best'))),
      el('tbody', {}, s.events.map((e) => el('tr', {}, el('td', {}, EVENTS.find((q) => q.key === e.key).label), el('td', { class: 'n' }, outOf100(e.share)), el('td', {}, e.answer ? 'Yes' : 'No'), el('td', { class: 'n' }, short(e.score, 2))))))),
      el('p', { class: 'quiet', style: 'margin:6px 0 0' }, `Average ${short(s.brier, 2)}. Saying 50 out of 100 to everything would score 0.25.`));
  }
  const pair = el('div', { class: 'pair' });
  for (const q of MEASURES) {
    const c = card(TITLES[q.key], `${q.label}, ${q.unit}.${q.key === 'average' ? ' It only moves when a term is marked, so the months between say little.' : ''}`, reading(q, s.measures[q.key]));
    fanChart(c, { rows: forecast.monthly[q.key].map((p) => ({ p10: p[1], p25: p[4], p50: p[9], p75: p[14], p90: p[17] })), format: (x) => short(x, q.digits), label: `${q.label}: the kept forecast and what happened`,
      truths: Object.fromEntries(s.measures[q.key].months.map((m) => [m.month, m.truth])) });
    pair.append(c);
  }
  parts.push(pair);
  return parts;
}

function listCard(record, forecast, api, change) {
  const after = Math.max(...record.forecasts.map(madeMonth)), rows = record.forecasts.map((f) => ({ f, s: scoreForecast(f, record.happened, after) }));
  const n = (s, k) => s.measures[k].months.length, fair = record.forecasts.length > 1 && rows.some((r) => MEASURES.some((q) => n(r.s, q.key)));
  return card('Kept forecasts', fair ? `The misses use only the months after ${longMonth(Math.max(0, after))}, which all of them forecast, so they can be compared. Lower is better.` : null, el('div', { class: 'scroll' }, el('table', { class: 'forecasts' },
    el('thead', {}, el('tr', {}, el('th', {}, 'Name'), el('th', {}, 'Made'), fair ? MEASURES.map((q) => el('th', { class: 'n' }, `${TITLES[q.key]} miss`)) : null, el('th', {}, ''))),
    el('tbody', {}, rows.map(({ f, s }) => el('tr', { 'aria-current': f === forecast ? 'true' : null }, el('td', {}, f === forecast ? el('strong', {}, f.name) : button(f.name, () => { app.forecast = f.id; api.redraw(); }, { class: 'link' })), el('td', {}, dayText(f.made)),
      fair ? MEASURES.map((q) => el('td', { class: 'n' }, n(s, q.key) ? short(s.measures[q.key].miss, q.digits) : '')) : null,
      el('td', { class: 'acts' }, button('Use its inputs', () => api.useInputs(f), { class: 'link', 'aria-label': `Use the inputs of ${f.name}` }), ' ', button('Remove', () => change({ ...record, forecasts: record.forecasts.filter((x) => x !== f) }, `Removed "${f.name}".`, true), { class: 'link', 'aria-label': `Remove ${f.name}` }))))))));
}

export function drawRecord(out, api) {
  const { record } = app, redraw = () => drawRecord(out, api);
  const change = (next, text, undo) => { api.keepRecord(next); if (text) api.tell(text, undo ? () => { api.keepRecord(record); api.tell('It is back.'); redraw(); } : null); redraw(); };
  const forecast = record.forecasts.find((f) => f.id === app.forecast) ?? record.forecasts.at(-1);
  out.replaceChildren(keepCard(record, change), monthsCard(record, change),
    ...(forecast ? [...scoreCards(record, forecast), listCard(record, forecast, { ...api, redraw }, change)] : [card('3. See how good it was', 'After you have kept a forecast and written down a month, the comparison appears here.')]),
    card('Keep this safe', 'Forecasts and what you write down live in this browser only. Clearing its data deletes them, so save a file now and then.', el('div', { class: 'controls', style: 'margin:0' }, button('Save the record', api.save, { id: 'save-record' }), button('Load a record', api.load))));
}
