// What matters most, for one result at a time.
import { outOf100 } from '../src/stats.js';
import { short } from '../src/story.js';
import { OUTCOMES } from '../src/compare.js';
import { ranker, ordered } from '../src/rank.js';
import { el, tableView } from './charts.js';
import { app, card, work } from './shared.js';

const RANK_VERSIONS = 4000, SHOWN = 10;
const GROUPS = [
  ['unknown', 'What you do not know', 'Each range set to its lowest, then to its highest. Finding out more about the top ones narrows your picture most.'],
  ['choice', 'What you decide', 'Each choice moved one step down and one step up. The size of the step is fixed here; it is not the most you could do.'],
];
let last = null; // { inputs, seed, rows }: kept while only the result or the view changes

function drawRows(box, goTo) {
  const outcome = OUTCOMES.find((o) => o.key === app.outcome), share = outcome.kind === 'share', say = (x) => (share ? outOf100(x) : short(x, outcome.digits));
  const all = last.rows.map((r) => r.results[outcome.key]), base = all[0]?.base ?? 0;
  let low = Math.min(...all.flatMap((r) => [r.low, r.high, r.base])), high = Math.max(...all.flatMap((r) => [r.low, r.high, r.base]));
  if (!(high > low)) { low -= 1; high += 1; }
  const place = (x) => `${(100 * (x - low)) / (high - low)}%`;
  const setting = (r, text) => `${text}${r.unit ? ` ${r.unit}` : ''}`;
  box.replaceChildren(
    el('p', {}, el('strong', {}, `${outcome.label}: ${say(base)}${share ? ' out of 100' : ` ${outcome.unit}`} with your inputs. `), 'The thin line marks that value.'),
    el('div', { class: 'legend' }, el('span', {}, el('span', { class: 'key dot', style: 'background:var(--s1)' }), 'At the lower setting, or as it is now'), el('span', {}, el('span', { class: 'key dot', style: 'background:var(--s2)' }), 'At the higher setting, or the other option')),
    ...GROUPS.map(([group, title, note]) => {
      const rows = ordered(last.rows, outcome.key, group), clear = rows.filter((r) => r.results[outcome.key].clear), rest = rows.filter((r) => !r.results[outcome.key].clear);
      return card(title, note, clear.length ? el('ol', { class: 'rank' }, clear.slice(0, SHOWN).map((r) => {
        const x = r.results[outcome.key], ends = [x.low, x.high];
        return el('li', { 'data-key': r.key }, el('div', { class: 'what' }, el('button', { type: 'button', class: 'link', onclick: () => goTo(r.id) }, r.label), el('div', { class: 'quiet' }, `${r.lowText} → ${setting(r, r.highText)}`)),
          el('div', { class: 'swing', role: 'img', 'aria-label': `${say(x.low)} at ${r.lowText}, ${say(x.high)} at ${r.highText}` },
            el('i', { class: 'now', style: `left:${place(base)}` }), el('i', { class: 'bar', style: `left:${place(Math.min(...ends))};width:${(100 * Math.abs(x.high - x.low)) / (high - low)}%` }),
            el('i', { class: 'end', style: `left:${place(x.low)};background:var(--s1)` }), el('i', { class: 'end', style: `left:${place(x.high)};background:var(--s2)` })),
          el('div', { class: 'num ends' }, `${say(x.low)} → ${say(x.high)}`));
      })) : el('p', {}, 'Nothing here clearly moves this result.'),
      rest.length ? el('p', { class: 'quiet after' }, `No clear effect on this result: ${rest.map((r) => r.label).join(', ')}.`) : null,
      tableView(['Input', 'Lower setting', 'Result', 'Higher setting', 'Result'], rows.map((r) => [r.label, r.lowText, say(r.results[outcome.key].low), setting(r, r.highText), say(r.results[outcome.key].high)])));
    }));
}

// The ranking of these inputs, worked out in slices, or the one that is already there.
export function rankPlayer({ inputs, seed }) {
  if (last && last.seed === seed && last.inputs === inputs) return { share: 1, rows: last.rows, step: () => true };
  const r = ranker(inputs, { versions: RANK_VERSIONS, seed });
  return { rows: r.rows, get share() { return r.done / r.total; }, step() { const ended = r.step(200); if (ended) last = { inputs, seed, rows: r.rows }; return ended; } };
}

export function drawRank(out, { goTo }) {
  const { inputs, seed } = app.shown, box = el('div', { id: 'rank-result' }), status = el('p', { class: 'quiet', role: 'status' });
  const pick = el('select', { id: 'outcome', onchange: (e) => { app.outcome = e.target.value; if (last) drawRows(box, goTo); } }, OUTCOMES.map((o) => el('option', { value: o.key, selected: o.key === app.outcome }, o.label)));
  out.replaceChildren(card('What matters most', "One input moves at a time, with everything else and the luck left alone. Facts about you, such as your average or graduation month, are not ranked: they are neither unknown nor a choice. Inputs that only matter together can be missed.",
    el('div', { class: 'controls', style: 'margin:8px 0 0' }, el('label', {}, 'Ranked for ', pick), status)), box);
  const finished = () => { status.textContent = `Each setting played ${RANK_VERSIONS.toLocaleString('en')} times.`; drawRows(box, goTo); };
  const player = rankPlayer({ inputs, seed });
  if (player.share === 1) { finished(); return; }
  if (last) { drawRows(box, goTo); box.classList.add('stale'); }
  work(() => { const ended = player.step(); status.textContent = `Working: ${Math.round(100 * player.share)}%`; return ended; },
    () => { box.classList.remove('stale'); finished(); });
}
