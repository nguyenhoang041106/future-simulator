// Checking, reading and writing inputs.
import { INPUTS, BY_ID, FIRST_YEAR, MONTHS } from './registry.js';

const NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const FORMAT = 'future-simulator-inputs';
export const FORMAT_VERSION = 1;

export function monthIndex(text) {
  const m = typeof text === 'string' && /^(\d{4})-(\d{2})$/.exec(text);
  if (!m || +m[2] < 1 || +m[2] > 12) return NaN;
  return (+m[1] - FIRST_YEAR) * 12 + +m[2] - 1;
}

export function monthText(index) {
  return `${FIRST_YEAR + Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

export function monthLabel(index) {
  return `${NAMES[index % 12]} ${FIRST_YEAR + Math.floor(index / 12)}`;
}

export function parseNumber(text) {
  const t = String(text).trim().replace('−', '-');
  if (!/^-?\d+([.,]\d+)?$/.test(t)) return NaN;
  if (/^-?0*[1-9]\d*[.,]\d{3}$/.test(t)) return NaN; // 1.500: 1.5 or 1500?
  return Number(t.replace(',', '.'));
}

export const isNumber = (x) => typeof x === 'number' && Number.isFinite(x);
export const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

function numberProblem(x, min, max) {
  if (!isNumber(x)) return 'Needs a number, such as 7.5.';
  return x < min || x > max ? `Has to be between ${min} and ${max}.` : null;
}

function rangeProblem(v, min, max) {
  if (!isObject(v)) return 'Needs three numbers: lowest, most likely, highest.';
  for (const k of ['low', 'likely', 'high']) { const p = numberProblem(v[k], min, max); if (p) return p; }
  return v.low <= v.likely && v.likely <= v.high ? null : 'Put them in order: lowest, most likely, highest.';
}

function monthProblem(v, min, max) {
  const m = monthIndex(v);
  if (Number.isNaN(m)) return 'Needs a month, such as 2028-06.';
  return m < min || m > max ? `Has to be a month from ${monthText(min)} to ${monthText(max)}.` : null;
}

function termsProblem(list) {
  if (!Array.isArray(list) || list.length > 8) return 'Needs a list of up to 8 terms.';
  for (const t of list) {
    if (!isObject(t) || typeof t.name !== 'string' || t.name.length > 80) return 'Each term needs a name.';
    const p = monthProblem(t.start, 0, 60) ?? monthProblem(t.end, 0, 60);
    if (p) return `${t.name}: ${p}`;
    if (monthIndex(t.end) < monthIndex(t.start)) return `${t.name} ends before it starts.`;
    const c = numberProblem(t.credits, 0, 100);
    if (c) return `${t.name}, credits: ${c}`;
  }
  const order = [...list].sort((a, b) => monthIndex(a.start) - monthIndex(b.start));
  for (let i = 1; i < order.length; i++) {
    if (monthIndex(order[i].start) <= monthIndex(order[i - 1].end)) return `${order[i - 1].name} and ${order[i].name} overlap.`;
  }
  return null;
}

function programmesProblem(list) {
  if (!Array.isArray(list) || list.length > 40) return 'Needs a list of up to 40 programmes.';
  const ids = new Set();
  for (const p of list) {
    if (!isObject(p) || typeof p.name !== 'string' || !p.name.trim() || p.name.length > 120) return 'Each programme needs a name.';
    if (typeof p.id !== 'string' || !/^[\w-]{1,40}$/.test(p.id) || ids.has(p.id)) return `${p.name} needs a short id of its own.`;
    ids.add(p.id);
    if (typeof p.apply !== 'boolean') return `${p.name}: "apply" has to be true or false.`;
    const m = monthProblem(p.deadline, 0, 60) ?? (p.graduateBy == null ? null : monthProblem(p.graduateBy, 0, 60))
      ?? (p.minGrade == null ? null : numberProblem(p.minGrade, 0, 10)) ?? rangeProblem(p.chance, 0, 100);
    if (m) return `${p.name}: ${m}`;
  }
  return null;
}

export function checkValue(input, v) {
  switch (input.kind) {
    case 'number': return numberProblem(v, input.min, input.max);
    case 'whole': return numberProblem(v, input.min, input.max) ?? (Number.isInteger(v) ? null : 'Needs a whole number.');
    case 'range': return rangeProblem(v, input.min, input.max);
    case 'month': return monthProblem(v, input.min, input.max);
    case 'pick': return input.options.some(([k]) => k === v) ? null : `Has to be one of: ${input.options.map(([k]) => k).join(', ')}.`;
    case 'terms': return termsProblem(v);
    case 'programmes': return programmesProblem(v);
    default: throw new Error(`Unknown kind ${input.kind}`);
  }
}

export function checkInputs(inputs) {
  const errors = [], warnings = [];
  for (const input of INPUTS) {
    const problem = checkValue(input, inputs[input.id]);
    if (problem) errors.push({ id: input.id, message: `${input.label}: ${problem}` });
  }
  if (errors.length) return { errors, warnings };

  const m = (id) => monthIndex(inputs[id]);
  const graduation = m('grades.graduation');
  if (inputs['plan.internshipApplications'] > 0 && m('plan.internshipStart') <= m('plan.internshipSearch')) {
    warnings.push('The internship starts no later than the month you apply, so no version gets one.');
  }
  for (const t of inputs.terms) {
    if (monthIndex(t.end) > graduation) warnings.push(`${t.name} ends after your planned graduation, so it is not counted.`);
    else if (monthIndex(t.end) >= MONTHS) warnings.push(`${t.name} ends after December 2028, so its grade is not counted.`);
  }
  const ticked = inputs.programmes.filter((p) => p.apply);
  if (ticked.length && graduation >= m('masters.startMonth')) {
    warnings.push("You graduate too late for a master's that starts in " + monthLabel(m('masters.startMonth')) + '. Plan for a 2029 start instead.');
  }
  if (ticked.length && inputs['plan.mastersHours'] === 0) warnings.push("Programmes are ticked but no hours go into master's applications, so none is sent.");
  if (ticked.some((p) => monthIndex(p.deadline) >= m('masters.decisionMonth'))) {
    warnings.push('A ticked programme closes in or after the month you expect the answers. Move that month later.');
  }
  return { errors, warnings };
}

// Keep only the fields the model knows, so a file cannot smuggle anything else in.
function clean(input, v) {
  const range = (x) => ({ low: x.low, likely: x.likely, high: x.high });
  if (input.kind === 'range') return range(v);
  if (input.kind === 'terms') return v.map((t) => ({ name: t.name, start: t.start, end: t.end, credits: t.credits }));
  if (input.kind === 'programmes') {
    return v.map((p) => ({
      id: p.id, name: p.name, apply: p.apply, deadline: p.deadline, minGrade: p.minGrade ?? null, graduateBy: p.graduateBy ?? null,
      chance: range(p.chance), note: typeof p.note === 'string' ? p.note.slice(0, 300) : '',
      source: typeof p.source === 'string' && /^https:\/\/[^\s"<>]+$/.test(p.source) ? p.source : '',
    }));
  }
  return v;
}

// Inputs a plan can change. The lists have editors of their own; `apply` stands for ticking none or all programmes.
export const canPlan = (input) => !['terms', 'programmes'].includes(input.kind);
export const MOST_PLANS = 3;

function cleanPlans(list, notes) {
  if (!Array.isArray(list)) { notes.push('The plans to compare were skipped: they have to be a list.'); return []; }
  const plans = [];
  for (const p of list) {
    if (!isObject(p) || typeof p.name !== 'string' || p.name.length > 60 || !isObject(p.changes)) { notes.push('A plan to compare was skipped: it needs a name and its changes.'); continue; }
    if (plans.length === MOST_PLANS) { notes.push(`The plan "${p.name}" was skipped: ${MOST_PLANS} are the most this page compares.`); continue; }
    const changes = {};
    for (const [id, value] of Object.entries(p.changes)) {
      const input = Object.hasOwn(BY_ID, id) && canPlan(BY_ID[id]) ? BY_ID[id] : null;
      const problem = id === 'apply' ? (['none', 'all'].includes(value) ? null : 'Has to be none or all.') : input ? checkValue(input, value) : 'A plan cannot change it.';
      if (problem) notes.push(`"${id.slice(0, 60)}" in the plan "${p.name}" was skipped. ${problem}`);
      else changes[id] = structuredClone(input ? clean(input, value) : value);
    }
    plans.push({ name: p.name, changes });
  }
  return plans;
}

export function writeFile({ name, inputs, yours, plans }) {
  return JSON.stringify({ format: FORMAT, version: FORMAT_VERSION, name, yours, inputs, plans }, null, 2) + '\n';
}

// Returns the inputs in use with the file's values laid over them. Entries the file lacks stay as they were.
export function parseFile(text, current, currentYours) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('This is not a readable JSON file.'); }
  if (!isObject(data) || data.format !== FORMAT || (data.inputs !== undefined && !isObject(data.inputs))) throw new Error('This is not an inputs file for the Future Simulator.');
  if (!(data.version <= FORMAT_VERSION)) throw new Error('This file was made by a newer Future Simulator. Use that version to open it.');
  const inputs = structuredClone(current), notes = [], taken = [];
  for (const [id, value] of Object.entries(data.inputs ?? {})) {
    const input = Object.hasOwn(BY_ID, id) ? BY_ID[id] : null;
    if (!input) { notes.push(`"${id.slice(0, 60)}" is not an input this version knows. Skipped.`); continue; }
    const problem = checkValue(input, value);
    if (problem) { notes.push(`${input.label} was skipped. ${problem}`); continue; }
    inputs[id] = structuredClone(clean(input, value));
    taken.push(id);
  }
  const marked = Array.isArray(data.yours) ? taken.filter((id) => data.yours.includes(id)) : taken;
  const yours = [...new Set([...currentYours.filter((id) => !taken.includes(id)), ...marked])];
  const plans = data.plans === undefined ? {} : { plans: cleanPlans(data.plans, notes) };
  return { name: typeof data.name === 'string' ? data.name.slice(0, 80) : '', inputs, yours, notes, ...plans };
}
