// Forecasts kept with their date, what really happened, and how the two compare.
import { MONTHS } from './registry.js';
import { monthIndex, isNumber, isObject } from './inputs.js';
import { quantile } from './stats.js';

export const RECORD_FORMAT = 'future-simulator-record';
export const RECORD_VERSION = 1;
export const LEVELS = Array.from({ length: 19 }, (_, k) => (k + 1) / 20);
export const MEASURES = [
  { key: 'savings', label: 'Savings at the end of the month', unit: 'million', digits: 1, min: -100000, max: 100000 },
  { key: 'income', label: 'Own income in the month', unit: 'million', digits: 1, min: 0, max: 100000 },
  { key: 'average', label: 'Grade average', unit: 'out of 10', digits: 2, min: 0, max: 10 },
];
export const EVENTS = [
  { key: 'internship', label: 'Get an internship' }, { key: 'offer', label: 'Get at least one funded offer' },
  { key: 'job', label: 'Get a graduate job offer by December 2028' }, { key: 'abroad', label: "Leave for a funded master's by December 2028" },
];
const LOW80 = 1, MIDDLE = 9, HIGH80 = 17; // places of 10%, 50% and 90% in LEVELS
const MOST_FORECASTS = 60;

export const emptyRecord = () => ({ forecasts: [], happened: { months: {}, events: {} } });

export function makeForecast({ id, name, made, model, seed, run, inputs }) {
  const n = run.versions, monthly = {}, share = (f) => { let c = 0; for (let i = 0; i < n; i++) if (f(i)) c++; return c / n; };
  for (const { key } of MEASURES) {
    monthly[key] = Array.from({ length: MONTHS }, (_, m) => {
      const x = new Float64Array(n);
      for (let i = 0; i < n; i++) x[i] = run[key][i * MONTHS + m];
      x.sort();
      return LEVELS.map((p) => +quantile(x, p).toFixed(4));
    });
  }
  return { id, name, made, model, seed, versions: n, inputs: structuredClone(inputs), monthly,
    events: { internship: share((i) => run.internship[i]), offer: share((i) => run.offers[i] > 0), job: share((i) => run.jobOffer[i] >= 0), abroad: share((i) => run.state[i] === 1) } };
}

// Average pinball loss, doubled: the plain distance when all points are the same number.
export function miss(points, truth) {
  return LEVELS.reduce((sum, p, k) => sum + 2 * ((truth < points[k] ? p - 1 : p) * (truth - points[k])), 0) / LEVELS.length;
}

const average = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
export const madeMonth = (forecast) => monthIndex(forecast.made.slice(0, 7));

// Only what became known after month `after` counts. By default that is the month the forecast was made.
export function scoreForecast(forecast, happened, after = madeMonth(forecast)) {
  const measures = {};
  for (const { key } of MEASURES) {
    const months = Object.keys(happened.months).map((t) => ({ month: monthIndex(t), truth: happened.months[t][key] }))
      .filter((x) => x.truth !== undefined && x.month > after).sort((a, b) => a.month - b.month)
      .map((x) => {
        const points = forecast.monthly[key][x.month];
        return { ...x, low: points[LOW80], middle: points[MIDDLE], high: points[HIGH80], inside: x.truth >= points[LOW80] && x.truth <= points[HIGH80], miss: miss(points, x.truth) };
      });
    measures[key] = { months, inside80: months.filter((m) => m.inside).length, bias: average(months.map((m) => m.middle - m.truth)), miss: average(months.map((m) => m.miss)) };
  }
  const events = EVENTS.flatMap(({ key }) => {
    const e = happened.events[key];
    if (!e || monthIndex(e.month) <= after) return [];
    const share = forecast.events[key];
    return [{ key, share, answer: e.answer, score: (share - (e.answer ? 1 : 0)) ** 2 }];
  });
  return { measures, events, brier: average(events.map((e) => e.score)) };
}

// --- Files -------------------------------------------------------------------------

function realDate(text) {
  if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const d = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === text;
}

function forecastProblem(f) {
  if (!isObject(f) || typeof f.id !== 'string' || !/^[\w-]{1,40}$/.test(f.id)) return 'it has no id';
  if (typeof f.name !== 'string' || f.name.length > 80) return 'its name is missing or too long';
  if (!realDate(f.made)) return 'its date is not a real date';
  if (typeof f.model !== 'string' || !Number.isInteger(f.seed) || !(Number.isInteger(f.versions) && f.versions > 0) || !isObject(f.inputs)) return 'it is incomplete';
  const spread = (points) => Array.isArray(points) && points.length === LEVELS.length && points.every((x, k) => isNumber(x) && (k === 0 || x >= points[k - 1]));
  for (const { key } of MEASURES) { const m = f.monthly?.[key]; if (!Array.isArray(m) || m.length !== MONTHS || !m.every(spread)) return `its ${key} figures are damaged`; }
  for (const { key } of EVENTS) { const x = f.events?.[key]; if (!isNumber(x) || x < 0 || x > 1) return 'its shares are damaged'; }
  return null;
}

const inYears = (text) => { const m = monthIndex(text); return m >= 0 && m < MONTHS; };

export function truthProblem(measure, x) {
  if (!isNumber(x)) return 'Needs a number, such as 7.5.';
  return x < measure.min || x > measure.max ? `Has to be between ${measure.min} and ${measure.max}.` : null;
}

export const writeRecord = (record) => JSON.stringify({ format: RECORD_FORMAT, version: RECORD_VERSION, ...record }, null, 1) + '\n';

// Lays the file over the record in use: months, answers and forecasts it lacks stay.
export function parseRecord(text, current) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('This is not a readable JSON file.'); }
  if (!isObject(data) || data.format !== RECORD_FORMAT) throw new Error('This is not a record file of the Future Simulator.');
  if (!(data.version <= RECORD_VERSION)) throw new Error('This file was made by a newer Future Simulator. Use that version to open it.');
  const record = structuredClone(current), notes = [], named = (x) => `"${String(x).slice(0, 60)}"`;
  for (const f of Array.isArray(data.forecasts) ? data.forecasts : []) {
    const problem = forecastProblem(f);
    if (problem) { notes.push(`The forecast ${named(f?.name ?? '')} was skipped: ${problem}.`); continue; }
    const pick = (list, from) => Object.fromEntries(list.map(({ key }) => [key, structuredClone(from[key])]));
    const kept = { id: f.id, name: f.name, made: f.made, model: f.model.slice(0, 20), seed: f.seed, versions: f.versions, inputs: structuredClone(f.inputs), monthly: pick(MEASURES, f.monthly), events: pick(EVENTS, f.events) };
    const at = record.forecasts.findIndex((x) => x.id === f.id);
    if (at >= 0) record.forecasts[at] = kept;
    else if (record.forecasts.length < MOST_FORECASTS) record.forecasts.push(kept);
    else notes.push(`The forecast ${named(f.name)} was skipped: ${MOST_FORECASTS} are the most this page keeps.`);
  }
  const happened = isObject(data.happened) ? data.happened : {};
  for (const [month, values] of Object.entries(isObject(happened.months) ? happened.months : {})) {
    if (!inYears(month) || !isObject(values)) { notes.push(`${named(month)} is not a month of 2027 or 2028. Skipped.`); continue; }
    for (const [key, x] of Object.entries(values)) {
      const measure = MEASURES.find((q) => q.key === key), problem = measure ? truthProblem(measure, x) : 'This version does not know it.';
      if (problem) notes.push(`${named(key)} for ${month} was skipped. ${problem}`);
      else (record.happened.months[month] ??= {})[key] = x;
    }
  }
  for (const [key, e] of Object.entries(isObject(happened.events) ? happened.events : {})) {
    if (!EVENTS.some((q) => q.key === key) || !isObject(e) || typeof e.answer !== 'boolean' || !inYears(e.month)) { notes.push(`The answer to ${named(key)} was skipped: it needs true or false and the month it was known.`); continue; }
    record.happened.events[key] = { answer: e.answer, month: e.month };
  }
  return { record, notes };
}
