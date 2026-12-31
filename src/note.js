// One dated Markdown note with the results, the plans and every assumption behind them. It is text only:
// the page offers it as a download, and where it goes is up to the reader.
import { INPUTS, BY_ID, MONTHS } from './registry.js';
import { monthIndex } from './inputs.js';
import { mainResults } from './summary.js';
import { outOf100 } from './stats.js';
import { short, longMonth } from './story.js';
import { OUTCOMES, valuesOf, meanOf, difference, tellDifference } from './compare.js';
import { ordered } from './rank.js';
import { MEASURES, scoreForecast } from './record.js';

export const noteName = (day) => `Future simulator ${day}.md`;
export const dayText = (day) => `${+day.slice(8)} ${new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })}`;

// Typed names stay plain words: no link, tag, comment, formula, web address or extra table cell can come out of them.
export const plainText = (text) => String(text).replace(/\s+/g, ' ').replace(/[\p{Cc}\p{Bidi_Control}]/gu, '').trim()
  .replace(/[\\|[\]#`*_<>$~^]|%(?=%)|(?<=%)%|=(?==)|(?<==)=/g, '\\$&').replace(/:(?=\/\/)/g, '\\:').replace(/\bwww\./gi, (w) => `${w.slice(0, 3)}\\.`);

const row = (cells) => `| ${cells.join(' | ')} |`;
const table = (head, rows, words = 1) => [row(head), row(head.map((_, k) => (k < words ? '---' : '---:'))), ...rows.map(row)].join('\n'); // the first columns hold words
const range = (v) => (v.low === v.likely && v.likely === v.high ? String(v.low) : `${v.low} / ${v.likely} / ${v.high}`);
const sayResult = (outcome, x) => (outcome.kind === 'share' ? outOf100(x) : short(x, outcome.digits));

export function valueText(input, v) {
  switch (input.kind) {
    case 'range': return `${range(v)}${input.unit ? ` ${input.unit}` : ''}`;
    case 'month': return longMonth(monthIndex(v));
    case 'pick': return input.options.find(([k]) => k === v)[1];
    case 'terms': return v.map((t) => `${t.name}: ${longMonth(monthIndex(t.start))} to ${longMonth(monthIndex(t.end))}, ${t.credits} credits`).join('; ') || 'none';
    case 'programmes': return `${v.filter((p) => p.apply).length} of ${v.length} ticked`;
    default: return `${v}${input.unit ? ` ${input.unit}` : ''}`;
  }
}

function whose(yours) {
  const left = INPUTS.filter((i) => !yours.has(i.id)), n = (status) => left.filter((i) => i.status === status).length, mine = INPUTS.length - left.length;
  if (!left.length) return `All ${INPUTS.length} inputs were set or confirmed.`;
  const others = `${n('example')} still belong to a made-up student, ${n('guess')} are guesses and ${n('sourced')} come from a published figure`;
  return mine ? `${mine} of ${INPUTS.length} inputs were set or confirmed. Of the others, ${others}.`
    : `None of the ${INPUTS.length} inputs has been set or confirmed. ${others[0].toUpperCase()}${others.slice(1)}, so these results describe that made-up student.`;
}

function changeText(id, value, inputs) {
  if (id === 'apply') return `Programmes you apply to → ${value === 'all' ? 'all on the list' : 'none of them'}`;
  const input = BY_ID[id], unit = input.unit ? ` ${input.unit}` : '', bare = (v) => valueText({ ...input, unit: '' }, v);
  return `${input.label} ${bare(inputs[id])} → ${bare(value)}${unit}`;
}

function plansPart({ plans, inputs, run }) {
  const base = OUTCOMES.map((o) => valuesOf(o, run));
  return ['## Plans side by side',
    'Every plan was played with the same luck as the inputs, so the difference in brackets comes from the change. The ± covers chance only (99%).',
    plans.map((p) => `- **${plainText(p.name)}**: ${Object.entries(p.changes).map(([id, v]) => plainText(changeText(id, v, inputs))).join('; ') || 'nothing changed'}`).join('\n'),
    table(['Result', 'Your inputs', ...plans.map((p) => plainText(p.name))], OUTCOMES.map((o, k) => [`${o.label}, ${o.kind === 'share' ? 'out of 100' : o.unit}`, sayResult(o, meanOf(base[k])),
      ...plans.map((p) => { const x = valuesOf(o, p.run); return `${sayResult(o, meanOf(x))} (${tellDifference(o, difference(base[k], x)).text})`; })]))];
}

function rankPart({ rank }) {
  const parts = ['## What matters most', 'One input moved at a time, everything else and the luck left alone. Unknowns go from the lowest to the highest value of their range, choices one step down and one step up.'];
  for (const key of ['abroad', 'job', 'savings', 'income']) {
    const outcome = OUTCOMES.find((o) => o.key === key);
    const lines = [['unknown', 'Not known'], ['choice', 'A choice']].flatMap(([group, title]) => ordered(rank, key, group).filter((r) => r.results[key].clear).slice(0, 3).map((r) => [title, plainText(r.label),
      `${plainText(r.lowText)} → ${plainText(r.highText)}${r.unit ? ` ${r.unit}` : ''}`, `${sayResult(outcome, r.results[key].low)} → ${sayResult(outcome, r.results[key].high)}`]));
    parts.push(`### ${outcome.label}`, lines.length ? table(['Kind', 'Input', 'Moved', outcome.kind === 'share' ? 'Out of 100' : `In ${outcome.unit}`], lines, 3) : 'Nothing clearly moves this result.');
  }
  return parts;
}

function forecastsPart({ record }) {
  return ['## Forecasts kept', 'Months count from the one after the forecast was made. A good forecast has about 8 in 10 months inside its band. For the yes-or-no questions 0 is best, and saying 50 out of 100 to everything scores 0.25.',
    table(['Forecast', 'Made', ...MEASURES.map((q) => `${{ savings: 'Savings', income: 'Own income', average: 'Grade average' }[q.key]} inside its band`), 'Yes-or-no score'], record.forecasts.map((f) => {
      const s = scoreForecast(f, record.happened), inside = (q) => (s.measures[q.key].months.length ? `${s.measures[q.key].inside80} of ${s.measures[q.key].months.length}` : 'none yet');
      return [plainText(f.name), dayText(f.made), ...MEASURES.map(inside), s.events.length ? `${short(s.brier, 2)} (${s.events.length} known)` : 'none yet'];
    }), 2)];
}

export function makeNote(d) {
  const { day, model, seed, inputs, run, s, plans, rank, record } = d, yours = new Set(d.yours), n = s.versions;
  const spread = (key, m) => { const f = s.fans[key][m], digits = key === 'average' ? 2 : 1; return `${short(f.p10, digits)} / ${short(f.p50, digits)} / ${short(f.p90, digits)}`; };
  const ticked = inputs.programmes.filter((p) => p.apply), basis = { example: 'Example', guess: 'Guess', sourced: 'Has a source' };
  const parts = [`---\ntags: [future-simulator]\ncreated: ${day}\nupdated: ${day}\n---`, `# Future simulator, ${dayText(day)}`,
    `**This is not a prediction.** It is what the inputs at the end of this note imply when 2027 and 2028 are played ${n.toLocaleString('en')} times. "Out of 100" means out of 100 played versions.`,
    whose(yours),
    '## December 2028', table(['Ending', 'Out of 100'], s.endings.map((e) => [e.label, outOf100(e.count / n)])),
    '## Goals and risks', table(['Result', 'Out of 100'], mainResults(s, inputs).map((r) => [plainText(r.label), outOf100(r.share)])),
    '## Over time', 'Low / middle / high: 1 in 10 versions lies below the low value, half below the middle one, and 1 in 10 above the high one. Money is in million VND. Own income leaves out family support.',
    table(['End of', 'Savings', 'Own income that month', 'Grade average'], Array.from({ length: MONTHS / 3 }, (_, k) => 3 * k + 2).map((m) => [longMonth(m), spread('savings', m), spread('income', m), spread('average', m)])),
    ...(plans.length ? plansPart(d) : []),
    ...(rank ? rankPart(d) : []),
    ...(ticked.length ? ["## Master's programmes", 'The chances are guesses unless you found better ones. No official acceptance rate was found for the programmes that came with the page.',
      table(['Programme', 'Chance of a funded place, % (lowest / likely / highest)', 'Applied, out of 100', 'Funded offer, out of 100'], ticked.map((p) => { const x = s.programmes.find((q) => q.id === p.id); return [plainText(p.name), range(p.chance), outOf100(x.applied / n), outOf100(x.offers / n)]; }))] : []),
    ...(record.forecasts.length ? forecastsPart(d) : []),
    '## Inputs used', `Three numbers are the lowest, the most likely and the highest value.${INPUTS.every((i) => yours.has(i.id)) ? '' : ' "Example" belongs to a made-up student, and "Guess" means that nobody we found has measured it.'}`,
    table(['Input', 'Value', 'Basis'], INPUTS.map((i) => [plainText(i.label), plainText(valueText(i, inputs[i.id])), yours.has(i.id) ? 'Yours' : basis[i.status]]), 3),
    `Made with Future Simulator ${model}, seed ${seed}. The page cannot read this note. To go on from here later, press "Save inputs" as well and load that file.`];
  return parts.join('\n\n') + '\n';
}
