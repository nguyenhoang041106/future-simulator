// The page: the form, the runs, and the results.
import { INPUTS, BY_ID, SECTIONS, MONTHS, exampleInputs } from '../src/registry.js';
import { checkInputs, checkValue, monthIndex, monthText, monthLabel, parseNumber, parseFile, writeFile } from '../src/inputs.js';
import { compile, emptyRun, fillRun } from '../src/model.js';
import { summarise, mainResults, pickVersion } from '../src/summary.js';
import { histogram, outOf100, samplingError } from '../src/stats.js';
import { story, assumptionRows, short } from '../src/story.js';
import { $, MODEL_VERSION, localDay, app, card, examplePlans, million, outOf, numberField, monthField, rangeFields, valueFields } from './shared.js';
import { drawCompare, planSets, planPlayer } from './view-compare.js';
import { drawRank, rankPlayer } from './view-rank.js';
import { drawRecord } from './view-record.js';
import { makeNote, noteName } from '../src/note.js';
import { isMoneyFile, readMoney } from '../src/money.js';
import { parseRecord, writeRecord, emptyRecord } from '../src/record.js';
import { el, showTip, hideTip, fanChart, lineChart, columnChart, tableView } from './charts.js';

const KEY = 'future-simulator';
const RECORD_KEY = 'future-simulator-record';

// --- Keeping, loading and saving -------------------------------------------------

function keep() {
  try { localStorage.setItem(KEY, JSON.stringify({ file: writeFile(snapshot()), seed: app.seed, versions: app.versions })); } catch { /* private window or full: the page still works */ }
}

// While an input is half typed, the last inputs that worked are the ones worth keeping.
function keepPlans() {
  const typed = app.inputs;
  if (checkInputs(typed).errors.length) app.inputs = app.shown.inputs;
  keep(); app.inputs = typed;
}

function restore() {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY));
    if (!kept) return;
    use(parseFile(kept.file, exampleInputs(), []));
    if (Number.isInteger(kept.seed)) app.seed = kept.seed;
    if ([2000, 10000, 50000].includes(kept.versions)) app.versions = kept.versions;
  } catch { /* nothing usable was kept */ }
}

function use(file) { app.inputs = file.inputs; app.yours = new Set(file.yours); app.name = file.name || app.name; if (file.plans) app.plans = file.plans; }

function tell(text, undo) {
  const box = $('message');
  box.replaceChildren(text, ' ');
  if (undo) box.append(el('button', { class: 'link', type: 'button', onclick: undo }, 'Undo'));
  box.append(' ', el('button', { class: 'link', type: 'button', onclick: () => { box.hidden = true; } }, 'Close'));
  box.hidden = false;
}

// Replaces the inputs and offers the way back.
function swap(file, text) {
  const before = snapshot();
  use(file); drawForm(); schedule(0);
  tell(text, () => { use(before); tell('Your earlier inputs are back.'); drawForm(); schedule(0); });
}

const snapshot = () => ({ inputs: structuredClone(app.inputs), yours: [...app.yours], name: app.name, plans: structuredClone(app.plans) });

async function loadFile(file) {
  try {
    const text = await file.text();
    if (/"format"\s*:\s*"future-simulator-record"/.test(text)) {
      const before = app.record, { record, notes } = parseRecord(text, before);
      keepRecord(record); setView('record');
      tell([`Loaded ${file.name}.`, ...notes].join('\n'), () => { keepRecord(before); tell('Your earlier record is back.'); drawView(); });
      return;
    }
    if (isMoneyFile(text)) {
      const { living, text: said } = readMoney(text), now = snapshot();
      swap({ ...now, inputs: { ...now.inputs, 'money.living': living }, yours: [...now.yours, 'money.living'] }, `Loaded ${file.name}.\n${said}`);
      return;
    }
    const loaded = parseFile(text, app.inputs, [...app.yours]);
    swap(loaded, [`Loaded ${file.name}.`, ...loaded.notes].join('\n'));
  } catch (e) { tell(`${file.name} was not loaded. ${e.message}`); }
}

function download(text, name, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  el('a', { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function saveFile() {
  const { errors } = checkInputs(app.inputs);
  if (errors.length) { tell('Not saved yet: fix the inputs marked in red first.'); return; }
  download(writeFile(snapshot()), 'future-simulator-inputs.json');
}

// Plays the plans and the ranking next to whatever tab is open, then offers the note as a download.
function saveNote() {
  const button = $('note'), plans = structuredClone(app.plans), say = (share) => { $('busy').textContent = `Preparing the note: ${Math.round(100 * share)}%`; };
  let job = 0, yours, sets, player, ranking;
  const end = (text) => { button.disabled = false; tell(text); };
  const slice = () => {
    if (!job && checkInputs(app.inputs).errors.length) { end('Not saved yet: fix the inputs marked in red first.'); return; }
    if (!job && !app.fresh) { setTimeout(slice, 30); return; } // a change is still being played
    if (!job) { job = app.job; yours = [...app.yours]; sets = planSets(app.shown.inputs, plans); player = planPlayer(sets.sets, app.shown.run.versions, app.shown.seed); ranking = rankPlayer(app.shown); }
    if (job !== app.job) { end('No note was saved, because an input changed while it was being prepared. Press the button again.'); return; }
    const until = performance.now() + 14;
    let ended = false;
    while (!ended && performance.now() < until) ended = player.step() && ranking.step();
    say(ranking.share);
    if (!ended) { setTimeout(slice); return; }
    const { inputs, seed, run, s } = app.shown, day = localDay(), name = noteName(day);
    download(makeNote({ day, model: MODEL_VERSION, seed, inputs, yours, run, s, plans: sets.sets, rank: ranking.rows, record: app.record }), name, 'text/markdown;charset=utf-8');
    $('busy').textContent = `${run.versions.toLocaleString('en')} versions played`;
    end([`Saved ${name}. It is in your downloads folder. This page cannot reach your notes, so move it there yourself if you want to keep it.`, ...sets.lines].join('\n'));
  };
  button.disabled = true; slice();
}

function keepRecord(record) {
  app.record = record;
  try { localStorage.setItem(RECORD_KEY, writeRecord(record)); } catch { tell('This browser did not keep the record. Use "Save the record" before you close the page.'); }
}

function restoreRecord() {
  try { const kept = localStorage.getItem(RECORD_KEY); app.record = kept ? parseRecord(kept, emptyRecord()).record : emptyRecord(); } catch { /* start empty */ }
}

// --- The form ----------------------------------------------------------------------

const BADGE = { example: 'Example', guess: 'Guess', sourced: 'Has a source' };
const BADGE_HELP = { example: 'Belongs to a made-up student', guess: 'Nobody we found has measured this', sourced: 'Based on a published figure, linked below', yours: 'You set or confirmed this' };
const rowId = (id) => `in-${id.replace(/\W/g, '-')}`;

function termsEditor(list, changed, redraw) {
  const names = (t) => el('label', { style: 'flex:1 1 100%' }, 'Name', el('input', { type: 'text', class: 'wide', maxlength: 80, value: t.name, oninput: (e) => { t.name = e.target.value; changed(); } }));
  return [...list.map((t, k) => el('div', { class: 'item' }, el('div', { class: 'fields' }, names(t),
    monthField('First month', t.start, (x) => { t.start = x; changed(); }), monthField('Last month', t.end, (x) => { t.end = x; changed(); }), numberField('Credits', t.credits, (x) => { t.credits = x; changed(); }),
    el('button', { class: 'link', type: 'button', 'aria-label': `Remove ${t.name}`, onclick: () => { list.splice(k, 1); changed(); redraw(); } }, 'Remove')))),
  list.length < 8 ? el('p', { class: 'help' }, el('button', { class: 'link', type: 'button', onclick: () => {
    const from = Math.min(34, Math.max(0, ...list.map((t) => monthIndex(t.end) + 1)));
    list.push({ name: `Term ${list.length + 1}`, start: monthText(from), end: monthText(from), credits: 20 }); changed(); redraw();
  } }, 'Add a term')) : null];
}

function programmesEditor(list, changed, redraw) {
  const link = (p) => (/^https:\/\//.test(p.source) ? el('a', { href: p.source, target: '_blank', rel: 'noreferrer noopener' }, 'Its page') : null);
  return [...list.map((p, k) => {
    const box = el('div', { class: `item ${p.apply ? '' : 'off'}` });
    box.append(el('label', { class: 'tick' }, el('input', { type: 'checkbox', checked: p.apply, onchange: (e) => { p.apply = e.target.checked; box.classList.toggle('off', !p.apply); changed(); } }), p.name),
      el('div', { class: 'fields' },
        p.id.startsWith('own-') ? el('label', { style: 'flex:1 1 100%' }, 'Name', el('input', { type: 'text', class: 'wide', maxlength: 120, value: p.name, oninput: (e) => { p.name = e.target.value; box.querySelector('.tick').lastChild.textContent = p.name; changed(); } })) : null,
        el('span', { class: 'unit', style: 'flex:1 1 100%;padding:0' }, 'Chance of a place with funding, %'), rangeFields(p.chance, changed),
        monthField('Closes', p.deadline, (x) => { p.deadline = x; changed(); }), monthField('Graduate by', p.graduateBy, (x) => { p.graduateBy = x; changed(); }, 'Any time'),
        el('label', {}, 'Lowest average', el('input', { type: 'text', inputmode: 'decimal', placeholder: 'none', value: p.minGrade == null ? '' : String(p.minGrade), oninput: (e) => { p.minGrade = e.target.value.trim() ? parseNumber(e.target.value) : null; changed(); } }))),
      el('p', { class: 'help' }, p.note, p.note ? '. ' : '', link(p), link(p) ? ' · ' : '', el('button', { class: 'link', type: 'button', 'aria-label': `Remove ${p.name}`, onclick: () => { list.splice(k, 1); changed(); redraw(); } }, 'Remove')));
    return box;
  }), list.length < 40 ? el('p', { class: 'help' }, el('button', { class: 'link', type: 'button', onclick: () => {
    let n = 1; while (list.some((p) => p.id === `own-${n}`)) n++;
    list.push({ id: `own-${n}`, name: `My programme ${n}`, apply: true, deadline: '2028-01', minGrade: null, graduateBy: null, chance: { low: 1, likely: 5, high: 15 }, note: '', source: '' }); changed(); redraw();
  } }, 'Add a programme')) : null];
}

function drawRow(input) {
  const id = input.id, row = el('div', { class: 'row', id: rowId(id), role: 'group', 'aria-label': input.label });
  const badge = el('span', { class: 'badge' }), error = el('p', { class: 'error', hidden: true }), act = el('button', { class: 'link', type: 'button' });
  const mark = () => {
    const mine = app.yours.has(id), problem = checkValue(input, app.inputs[id]);
    badge.textContent = mine ? 'Yours' : BADGE[input.status]; badge.title = BADGE_HELP[mine ? 'yours' : input.status]; badge.className = `badge ${mine ? 'yours' : ''}`;
    act.textContent = mine ? 'Back to the example' : "It's right for me";
    error.textContent = problem ?? ''; error.hidden = !problem;
    for (const f of row.querySelectorAll('.fields input[type=text]')) if (['number', 'whole', 'range'].includes(input.kind)) f.setAttribute('aria-invalid', String(!!problem));
  };
  const changed = () => { app.yours.add(id); mark(); drawBasis(); drawCounts(); schedule(); };
  const redraw = () => row.replaceWith(drawRow(input));
  const set = (x) => { app.inputs[id] = x; changed(); };
  const v = app.inputs[id];
  act.addEventListener('click', () => {
    if (app.yours.has(id)) { app.inputs[id] = structuredClone(input.value); app.yours.delete(id); redraw(); drawBasis(); drawCounts(); schedule(0); $(rowId(id)).querySelector('.act').focus(); } else changed();
  });
  act.classList.add('act');
  const fields = valueFields(input, v, set);
  row.append(el('div', { class: 'head' }, el('span', { class: 'name' }, input.label), badge));
  if (fields) row.append(el('div', { class: 'fields' }, fields));
  if (input.help) row.append(el('p', { class: 'help' }, input.help));
  if (input.source) row.append(el('p', { class: 'help' }, 'Source: ', el('a', { href: input.source[1], target: '_blank', rel: 'noreferrer noopener' }, input.source[0])));
  if (input.kind === 'terms') row.append(...termsEditor(v, changed, redraw).filter(Boolean));
  if (input.kind === 'programmes') row.append(...programmesEditor(v, changed, redraw).filter(Boolean));
  row.append(error, el('p', { class: 'help' }, act));
  mark();
  return row;
}

function drawForm() {
  const open = new Set([...document.querySelectorAll('.group[open]')].map((g) => g.id));
  if (!$('form').children.length) open.add('group-you');
  $('form').replaceChildren(...SECTIONS.map((s) => el('details', { class: 'group', id: `group-${s.id}`, open: open.has(`group-${s.id}`) },
    el('summary', {}, s.title, ' ', el('span', { class: 'quiet', id: `count-${s.id}` })),
    el('div', { class: 'body' }, el('p', { class: 'quiet' }, s.intro), INPUTS.filter((i) => i.section === s.id).map(drawRow)))));
  drawBasis(); drawCounts();
}

function drawCounts() {
  for (const s of SECTIONS) { const all = INPUTS.filter((i) => i.section === s.id); $(`count-${s.id}`).textContent = `${all.filter((i) => app.yours.has(i.id)).length} of ${all.length} yours`; }
}

function goTo(id) {
  const row = $(rowId(id));
  row.closest('details').open = true;
  row.scrollIntoView({ block: 'center' });
  row.classList.add('flash'); setTimeout(() => row.classList.remove('flash'), 1600);
  row.querySelector('input, select')?.focus({ preventScroll: true });
}

function drawBasis() {
  const first = INPUTS.filter((i) => i.first).sort((a, b) => a.first - b.first), mine = app.yours.size;
  $('basis').replaceChildren(
    el('strong', {}, mine ? `${mine} of ${INPUTS.length} inputs are yours. ` : `None of the ${INPUTS.length} inputs is yours yet. `),
    mine === INPUTS.length ? 'The results rest on numbers you set or confirmed.' : mine ? 'The rest are examples and guesses, so the results are only partly about you.' : 'The results below describe a made-up student.',
    el('p', { class: 'quiet', style: 'margin:8px 0 0' }, 'Replace these ten first. In the example they move the results most, among the things you can look up or decide:'),
    el('ol', {}, first.map((i) => el('li', {}, `${i.first}. `, el('button', { type: 'button', class: `link ${app.yours.has(i.id) ? 'done' : ''}`, onclick: () => goTo(i.id) }, i.label), app.yours.has(i.id) ? ' done' : ''))));
}

// --- Running ------------------------------------------------------------------------

function schedule(wait = 250) {
  clearTimeout(app.timer);
  app.fresh = false; app.job++; app.viewJob++; // whatever is still running is out of date
  app.timer = setTimeout(start, wait);
}

function start() {
  const job = ++app.job, { errors, warnings } = checkInputs(app.inputs), box = $('problems');
  box.replaceChildren(...(errors.length ? [el('p', {}, el('strong', {}, 'The results below still use your last valid inputs. Fix these:'))] : []),
    ...errors.map((e) => el('p', {}, el('button', { type: 'button', class: 'link', onclick: () => goTo(e.id) }, e.message))), ...warnings.map((w) => el('p', {}, w)));
  box.hidden = !errors.length && !warnings.length;
  stale(true);
  if (errors.length) { $('busy').textContent = ''; return; }
  keep();
  const inputs = structuredClone(app.inputs), seed = app.seed, sim = compile(inputs, seed), run = emptyRun(app.versions);
  let done = 0;
  const step = () => {
    if (job !== app.job) return;
    const until = performance.now() + 14;
    while (done < run.versions && performance.now() < until) { const to = Math.min(done + 200, run.versions); fillRun(run, sim, done, to); done = to; }
    if (done < run.versions) { $('busy').textContent = `Playing ${done.toLocaleString('en')} of ${run.versions.toLocaleString('en')}`; setTimeout(step); return; }
    app.shown = { inputs, seed, sim, run, s: summarise(run, inputs) };
    app.look.run = -1;
    drawView(); app.fresh = true;
    $('busy').textContent = `${run.versions.toLocaleString('en')} versions played`;
  };
  step();
}

// --- Results --------------------------------------------------------------------------

const COLOR = { abroad: 'var(--s1)', job: 'var(--s2)', looking: 'var(--s3)', studying: 'var(--s4)' };


function endingsCard(s) {
  const shown = s.endings.map((e) => ({ ...e, share: e.count / s.versions }));
  const text = (e) => { const err = 100 * samplingError(e.share, s.versions); return `${outOf100(e.share)}${e.share > 0 && e.share < 1 ? ` ± ${err < 0.95 ? short(Math.max(0.1, err)) : Math.round(err)}` : ''}`; };
  return card('Where the versions stand in December 2028', 'Out of every 100 versions.',
    el('div', { class: 'stack', role: 'img', 'aria-label': shown.map((e) => `${e.label}: ${outOf(e.share)}`).join('. ') }, shown.filter((e) => e.count).map((e) => el('div', {
      style: `flex:${e.share} 1 0;background:${COLOR[e.key]}`, onpointermove: (ev) => showTip(ev.clientX, ev.clientY, e.label, [[outOf(e.share), '', COLOR[e.key]]]), onpointerleave: hideTip }))),
    el('ul', { class: 'endings' }, shown.map((e) => el('li', {}, el('span', { class: 'key', style: `background:${COLOR[e.key]}` }), el('span', {}, e.label), el('b', { class: 'num' }, text(e))))),
    el('p', { class: 'quiet', style: 'margin:10px 0 0' }, `The ± only covers chance in playing ${s.versions.toLocaleString('en')} versions. It does not cover wrong assumptions, which can move these figures far more.`));
}

const tiles = (s, inputs) => el('div', { class: 'tiles' }, mainResults(s, inputs).map((r) => el('div', { class: 'tile' }, el('div', { class: 'label' }, r.label), el('div', { class: 'value num' }, outOf100(r.share), el('small', {}, ' out of 100')))));

function incomeChart(box, s, goal) {
  const { step, bins } = histogram(s.income2027, 24), digits = step >= 1 ? 0 : step >= 0.1 ? 1 : 2, first = bins[0].from;
  const columns = bins.map((b, k) => ({ value: b.count / s.versions, edge: true, tick: k % Math.ceil(bins.length / 7) ? '' : short(b.from, digits), name: step ? `${short(b.from, digits)} to ${short(b.to, digits)} million` : million(b.from) }));
  const at = step ? (goal - first) / step : -1, inside = at >= 0 && at <= bins.length;
  columnChart(box, { columns, high: Math.max(...columns.map((c) => c.value)), format: (x) => short(x * 100), tell: (c) => outOf(c.value), label: 'How own income in 2027 spreads over the versions', ...(inside ? { goalAt: at, goalText: `Your goal ${short(goal)}` } : {}) });
  if (!inside) box.append(el('p', { class: 'quiet' }, `Your goal of ${million(goal)} lies outside every version.`));
}

function programmesCard(s) {
  if (!s.programmes.length) return null;
  return card("Master's programmes", 'Out of every 100 versions. The offers rest on chances that are guesses, so read them as what your guesses add up to.',
    el('div', { class: 'scroll' }, el('table', {}, el('thead', {}, el('tr', {}, el('th', {}, 'Programme'), el('th', { class: 'n' }, 'Application sent'), el('th', { class: 'n' }, 'Funded offer'))),
      el('tbody', {}, s.programmes.map((p) => el('tr', {}, el('td', {}, p.name), el('td', { class: 'n' }, outOf100(p.applied / s.versions)), el('td', { class: 'n' }, outOf100(p.offers / s.versions))))))));
}

const DOES = { study: 'study', lessons: 'tutoring', side: 'other paid work', skills: 'job skills', masters: "master's applications", internshipApplications: 'internship applications', jobApplications: 'job applications' };

function lookCard() {
  const { run, sim, inputs, s } = app.shown, look = app.look;
  if (look.run < 0) look.run = pickVersion(run, look.state, look.place);
  const redraw = (focus) => { const fresh = lookCard(); $('look').replaceWith(fresh); fresh.querySelector(focus)?.focus(); };
  const pick = (cls, label, options, value, put) => el('label', {}, label, ' ', el('select', { class: cls, onchange: (e) => { put(+e.target.value); look.run = -1; redraw(`.${cls}`); } }, options.map(([v, t]) => el('option', { value: v, selected: v === value }, t))));
  const box = card('Look inside one version', 'One possible course of events, month by month. It is not the likely one. Every version is about as unlikely as any other.',
    el('div', { class: 'controls' },
      pick('ending', 'Ending', [[0, 'Any'], ...s.endings.map((e, k) => [k + 1, e.label])], look.state, (v) => { look.state = v; }),
      pick('place', 'Final savings', [[0.1, 'Low'], [0.5, 'Middle'], [0.9, 'High']], look.place, (v) => { look.place = v; }),
      el('button', { type: 'button', class: 'another', onclick: () => { look.run = pickVersion(run, look.state, Math.random()); redraw('.another'); } }, 'Another one at random')));
  box.id = 'look';
  if (look.run < 0) { box.append(el('p', {}, 'No version ended this way.')); return box; }
  const v = sim.version(look.run, true), ending = s.endings[v.state - 1];
  box.append(el('p', {}, el('strong', {}, `Version ${(look.run + 1).toLocaleString('en')}: ${ending.label.toLowerCase()}. `), `Savings at the end: ${million(v.savings[MONTHS - 1])}. Final average: ${short(v.average[MONTHS - 1], 2)}.`),
    el('ol', { class: 'months' }, story(v).map((m) => {
      const hours = m.given ? Object.entries(m.given).filter(([, h]) => h >= 0.5).map(([k, h]) => `${DOES[k]} ${Math.round(h)} h`) : [];
      return el('li', {}, el('span', {}, monthLabel(m.month)), el('div', {}, m.lines.length ? el('ul', {}, m.lines.map((l) => el('li', {}, l))) : null,
        el('span', { class: 'quiet' }, m.abroad ? 'Abroad.' : [m.working ? 'At the job. ' : '', m.interning ? 'At the internship. ' : '', hours.length ? `A week: ${hours.join(', ')}.` : 'No planned hours.', m.overfull ? ' The week was too full, so hours were cut.' : ''].join(''))),
      el('div', { class: 'n' }, m.abroad ? '' : `earned ${short(m.income)}`, el('br'), `savings ${short(m.savings)}`));
    })),
    el('details', { class: 'table' }, el('summary', {}, 'What this version assumed'), el('div', { class: 'scroll' }, el('table', {}, el('tbody', {}, assumptionRows(v, inputs).map((a) => el('tr', {}, el('td', {}, a.label), el('td', { class: 'n' }, short(a.value, a.value < 10 ? 2 : 1)), el('td', {}, a.unit), el('td', {}, el('div', { class: 'track', role: 'img', 'aria-label': `${Math.round(a.place * 100)}% of the way from your lowest to your highest` }, el('i', { style: `left:${a.place * 100}%` }))))))))));
  return box;
}

function drawResults() {
  const { s, inputs } = app.shown, out = $('output');
  const open = new Set([...out.querySelectorAll('details')].flatMap((d, k) => (d.open ? [k] : [])));
  const savings = card('Savings', 'End of each month, in million VND. For versions that leave, the line stays flat after leaving.'), income = card('Own income', 'Tutoring, other work, internship and job, in million VND a month. Family support is not in it. Versions abroad count as 0.');
  const grade = card('Grade average', 'Out of 10. It moves slowly because the credits behind you weigh in.'), spread = card('Own income in an average month of 2027', 'How many of 100 versions land in each step, in million VND.');
  const jobs = card('Job offer received by', 'Out of 100 versions, counted up to each month.'), full = card('Months with too full a week', 'Out of 100 versions, how many could not fit the plan that month.');
  hideTip();
  out.replaceChildren(endingsCard(s), tiles(s, inputs), el('div', { class: 'pair' }, savings, income), el('div', { class: 'pair' }, grade, spread), el('div', { class: 'pair' }, jobs, full), ...[programmesCard(s)].filter(Boolean), lookCard());
  const plain = (x) => short(x), fine = (x) => short(x, 2), percent = (x) => outOf100(x);
  fanChart(savings, { rows: s.fans.savings, format: plain, goal: inputs['goals.savings'], label: 'Spread of savings by month' });
  fanChart(income, { rows: s.fans.income, format: plain, goal: inputs['goals.income'], label: 'Spread of own income by month' });
  fanChart(grade, { rows: s.fans.average, format: fine, goal: inputs['goals.grade'], label: 'Spread of the grade average by month' });
  incomeChart(spread, s, inputs['goals.income']);
  lineChart(jobs, { values: s.jobByMonth, format: percent, label: 'Share of versions with a job offer by month', what: 'have a job offer' });
  lineChart(full, { values: s.fullWeeks, format: percent, label: 'Share of versions with an over-full week by month', what: 'could not fit the plan' });
  out.querySelectorAll('details').forEach((d, k) => { d.open = open.has(k); });
}

const VIEWS = {
  results: drawResults,
  compare: () => drawCompare($('output'), { keepPlans, plansChanged() { keepPlans(); drawView(); } }),
  rank: () => drawRank($('output'), { goTo }),
  record: () => drawRecord($('output'), { keepRecord, tell, load: () => $('file').click(), save: () => download(writeRecord(app.record), 'future-simulator-record.json'),
    useInputs: (f) => swap(parseFile(JSON.stringify({ format: 'future-simulator-inputs', version: 1, inputs: f.inputs }), exampleInputs(), []), `These are the inputs of "${f.name}".`) }),
};
const stale = (on) => $('output').classList.toggle('stale', on);

function drawView() {
  app.viewJob++;
  if (!app.shown) return;
  hideTip();
  VIEWS[app.view]();
  stale(false);
}

function setView(name) {
  app.view = name;
  for (const b of document.querySelectorAll('.tabs button')) { const on = b.dataset.view === name; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; }
  $('output').setAttribute('aria-labelledby', `tab-${name}`);
  drawView();
}

// --- Start ------------------------------------------------------------------------------

restore();
restoreRecord();
addEventListener('storage', (e) => { if (e.key === RECORD_KEY) { restoreRecord(); if (app.view === 'record') drawView(); } }); // a second window of this page
for (const b of document.querySelectorAll('.tabs button')) {
  b.addEventListener('click', () => setView(b.dataset.view));
  b.addEventListener('keydown', (e) => {
    const next = { ArrowRight: b.nextElementSibling ?? b.parentNode.firstElementChild, ArrowLeft: b.previousElementSibling ?? b.parentNode.lastElementChild }[e.key];
    if (next) { e.preventDefault(); setView(next.dataset.view); next.focus(); }
  });
}
$('versions').value = String(app.versions);
$('versions').addEventListener('change', (e) => { app.versions = +e.target.value; schedule(0); });
$('reseed').addEventListener('click', () => { app.seed = (app.seed % 1e6) + 1; schedule(0); });
$('load').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', (e) => { const [file] = e.target.files; e.target.value = ''; if (file) loadFile(file); });
$('save').addEventListener('click', saveFile);
$('note').addEventListener('click', saveNote);
$('reset').addEventListener('click', () => swap({ inputs: exampleInputs(), yours: [], plans: examplePlans() }, 'Back to the examples.'));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideTip(); });
addEventListener('scroll', hideTip, { passive: true });
drawForm();
schedule(0);
