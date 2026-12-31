// Drives the built page in a real browser. Needs Playwright and a Chromium:
//   PLAYWRIGHT=/path/to/playwright CHROMIUM=/path/to/chrome node tests/browser.mjs [folder for pictures]
// ONLY="some words" runs the checks whose name matches.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { runMany } from '../src/model.js';
import { summarise } from '../src/summary.js';
import { outOf100 } from '../src/stats.js';
import { exampleInputs } from '../src/registry.js';
import { OUTCOMES, valuesOf, meanOf, difference, withChanges } from '../src/compare.js';
import { ranker, ordered } from '../src/rank.js';
import { makeForecast, scoreForecast, writeRecord } from '../src/record.js';
import { short } from '../src/story.js';
import { makeNote } from '../src/note.js';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const pictures = process.argv[2], tmp = mkdtempSync(join(tmpdir(), 'fs-'));
const url = new URL('../dist/Future%20Simulator.html', import.meta.url).href;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--no-sandbox'] });
let passed = 0;

async function check(name, run, { today, ...options } = {}) {
  if (process.env.ONLY && !new RegExp(process.env.ONLY).test(name)) return;
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true, ...options });
  const page = await context.newPage(), problems = [];
  page.setDefaultTimeout(12000);
  if (today) await page.addInitScript((day) => { const Real = Date, at = new Real(`${day}T12:00:00`).getTime(); globalThis.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [at])); } static now() { return at; } }; }, today);
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  page.on('request', (r) => { if (!/^(file|blob|data):/.test(r.url())) problems.push(`asked for ${r.url()}`); });
  try {
    await page.goto(url); await ready(page); await run(page);
    assert.deepEqual(problems, []);
    assert.doesNotMatch(await page.locator('body').innerText(), /\[object|undefined|NaN|\bnull\b/);
    passed++; console.log(`ok   ${name}`);
  } catch (e) { process.exitCode = 1; console.log(`FAIL ${name}\n     ${e.message.split('\n').slice(0, 12).join('\n     ')}`); }
  await context.close();
}
const ready = (page) => page.waitForFunction(() => /versions played/.test(document.getElementById('busy').textContent) && !document.getElementById('output').classList.contains('stale'));
const settle = async (page) => { await page.waitForTimeout(320); await ready(page); };
const tab = (page, name) => page.getByRole('tab', { name }).click();
const compared = (page) => page.getByText('All plans played with the same luck.').waitFor();
const ranked = (page) => page.getByText('Each setting played 4,000 times.').waitFor({ timeout: 45000 });
const row = (page, id) => page.locator(`#in-${id.replace(/\W/g, '-')}`);
const show = (page, id) => page.evaluate((x) => { document.getElementById(`in-${x.replace(/\W/g, '-')}`).closest('details').open = true; }, id);
const picture = (page, name, fullPage = true) => pictures && page.screenshot({ path: join(pictures, `${name}.png`), fullPage });

await Promise.all([
  check('opens with the made-up student and says so', async (page) => {
    assert.match(await page.locator('#basis').innerText(), /None of the \d+ inputs is yours yet.*made-up student/s);
    assert.equal(await page.locator('#output svg').count(), 6);
    const numbers = (await page.locator('.endings b').allInnerTexts()).map((t) => parseFloat(t));
    assert.ok(Math.abs(numbers.reduce((a, b) => a + b) - 100) <= 2, String(numbers));
    await picture(page, 'light');
  }),
  check('shows the same figures as the tested model run outside the page', async (page) => {
    const inputs = exampleInputs(), s = summarise(runMany(inputs, { versions: 10000, seed: 1 }), inputs);
    const endings = (await page.locator('.endings b').allInnerTexts()).map((t) => t.split(' ±')[0]);
    assert.deepEqual(endings, s.endings.map((e) => outOf100(e.count / 10000)));
    const tiles = (await page.locator('.tile .value').allInnerTexts()).map((t) => t.replace(/\s*out of 100/, ''));
    assert.deepEqual(tiles, [s.goals.savings, s.goals.income, s.goals.grade, s.belowZero, s.internship, s.anyOffer, s.shortOfCash].map(outOf100));
    await page.locator('#output details.table summary').first().click();
    const last = await page.locator('#output details.table').first().locator('tbody tr').last().locator('td').allInnerTexts();
    assert.deepEqual(last.slice(1).map(Number), ['p10', 'p25', 'p50', 'p75', 'p90'].map((k) => Number(s.fans.savings[23][k].toFixed(1))));
  }),
  check('plans are compared on the same luck, with the figures of the tested model', async (page) => {
    await tab(page, 'Compare plans'); await compared(page);
    const base = exampleInputs(), run = runMany(base, { versions: 10000, seed: 1 }), plan = runMany(withChanges(base, { 'plan.students': 5 }), { versions: 10000, seed: 1 });
    const cells = await page.locator('table.plans tbody tr').evaluateAll((rows) => rows.map((r) => [...r.querySelectorAll('td')].map((c) => c.innerText.split('\n'))));
    OUTCOMES.forEach((o, k) => {
      const [a, b] = [run, plan].map((r) => valuesOf(o, r)), d = difference(a, b), scale = o.kind === 'share' ? 100 : 1, digits = o.digits ?? 1;
      assert.deepEqual([cells[k][0][0], cells[k][1][0]], [a, b].map((x) => (o.kind === 'share' ? outOf100(meanOf(x)) : short(meanOf(x), digits))), o.label);
      if (d.clear && Math.abs(d.mean * scale) >= 0.5 * 10 ** -digits) assert.ok(cells[k][1][1].startsWith(`${d.mean > 0 ? '+' : '−'}${short(Math.abs(d.mean * scale), digits)} ±`), `${o.label}: ${cells[k][1][1]}`);
    });
    assert.equal(cells[0][2][0], '0'); // nobody leaves without applying
    await picture(page, 'compare');
  }),
  check('plans can be built, named, corrected, saved and removed', async (page) => {
    await tab(page, 'Compare plans'); await compared(page);
    await page.getByRole('button', { name: 'Add a plan' }).click(); await compared(page);
    assert.equal(await page.getByRole('button', { name: 'Add a plan' }).count(), 0);
    const plan = page.locator('.plan').nth(2);
    await plan.locator('.add select').selectOption('plan.jobApplications');
    await plan.locator('.change input').fill('0');
    await plan.locator('.head input').first().fill('No job hunt'); await page.waitForTimeout(600); await compared(page);
    assert.match(await page.locator('table.plans thead').innerText(), /No job hunt/);
    const job = page.locator('table.plans tbody tr').nth(1).locator('td').last();
    assert.match(await job.innerText(), /^0\n/);
    await plan.locator('.change input').fill('x'); await page.waitForTimeout(350);
    assert.match(await page.locator('#output .problems').innerText(), /No job hunt is not shown. Job applications: Needs a number/);
    await plan.locator('.change input').fill('20'); await page.waitForTimeout(350); await compared(page);
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#save')]);
    assert.deepEqual(JSON.parse(readFileSync(await download.path(), 'utf8')).plans[2], { name: 'No job hunt', changes: { 'plan.jobApplications': 20 } });
    await page.reload(); await ready(page); await tab(page, 'Compare plans'); await compared(page);
    assert.equal(await page.locator('.plan').nth(2).locator('.head input').first().inputValue(), 'No job hunt');
    await page.getByRole('button', { name: 'Remove the plan No job hunt' }).click(); await compared(page);
    assert.equal(await page.locator('.plan').count(), 2);
    await page.locator('.plan').first().getByRole('button', { name: /Remove the change/ }).click(); await page.waitForTimeout(100); await compared(page);
    assert.match(await page.locator('table.plans tbody tr').first().locator('td').nth(1).innerText(), /the same/);
  }),
  check('an input and a plan changed in quick succession both count, and leaving the view loses nothing', async (page) => {
    await tab(page, 'Compare plans'); await compared(page);
    const place = page.locator('.plan').first().locator('.change input');
    await page.evaluate(() => { const type = (f, x) => { f.value = x; f.dispatchEvent(new Event('input', { bubbles: true })); }; type(document.querySelector('#in-money-start input'), '77'); type(document.querySelector('.plan .change input'), '6'); });
    await settle(page); await compared(page);
    assert.match(await page.locator('#basis').innerText(), /^1 of/);
    assert.equal(await place.inputValue(), '6');
    const expected = valuesOf(OUTCOMES[5], runMany({ ...exampleInputs(), 'money.start': 77 }, { versions: 10000, seed: 1 }));
    assert.match(await page.locator('table.plans tbody tr').nth(5).innerText(), new RegExp(`\\t${short(meanOf(expected))}\\t`));
    await page.locator('#in-money-start input').fill('77,'); await place.fill('8');
    await page.reload(); await ready(page); await tab(page, 'Compare plans'); await compared(page);
    assert.equal(await place.inputValue(), '8');
    assert.equal(await page.locator('#in-money-start input').inputValue(), '77');
    await place.fill('7'); await tab(page, 'What matters most'); await ranked(page);
    await page.reload(); await ready(page); await tab(page, 'Compare plans'); await compared(page);
    assert.equal(await place.inputValue(), '7');
  }),
  check('the ranking equals the tested one, follows the chosen result and new inputs, and leads to the input', async (page) => {
    const t = Date.now();
    await tab(page, 'What matters most'); await ranked(page);
    console.log(`     ranking: ${((Date.now() - t) / 1000).toFixed(1)} s`);
    const r = ranker(exampleInputs(), { versions: 4000, seed: 1 }); while (!r.step(1e6));
    const keys = (n) => page.locator('.rank').nth(n).locator('li').evaluateAll((l) => l.map((x) => x.dataset.key));
    const expected = (o, g) => ordered(r.rows, o, g).filter((x) => x.results[o].clear).slice(0, 10).map((x) => x.key);
    assert.deepEqual([await keys(0), await keys(1)], [expected('abroad', 'unknown'), expected('abroad', 'choice')]);
    await picture(page, 'rank');
    await page.selectOption('#outcome', 'savings');
    assert.deepEqual([await keys(0), await keys(1)], [expected('savings', 'unknown'), expected('savings', 'choice')]);
    const top = ordered(r.rows, 'savings', 'unknown')[0];
    assert.equal(await page.locator('.rank .ends').first().innerText(), `${short(top.results.savings.low)} → ${short(top.results.savings.high)}`);
    await page.locator('.rank button').first().click();
    assert.ok(await row(page, top.id).isVisible());
    await show(page, 'plan.students'); await row(page, 'plan.students').locator('input').fill('0'); await settle(page); await ranked(page);
    assert.ok(!(await keys(0)).includes('tutoring.price'));
  }),
  check('a forecast is kept, met by what happened, scored, saved and loaded', async (page) => {
    const inputs = exampleInputs(), f = makeForecast({ id: 'old', name: 'New year', made: '2026-12-31', model: '0.2.0', seed: 1, inputs, run: runMany(inputs, { versions: 10000, seed: 1 }) });
    const truth = { '2027-01': [11, 5, 7.2], '2027-02': [9.5, 3.8, 7.2], '2027-03': [14, 6, 7.2], '2027-04': [40, 6.5, 7.2], '2027-05': [18, 7, 7.2] };
    const months = Object.fromEntries(Object.entries(truth).map(([m, [savings, income, average]]) => [m, { savings, income, average }]));
    writeFileSync(join(tmp, 'record.json'), writeRecord({ forecasts: [f], happened: { months, events: {} } }));
    await page.setInputFiles('#file', join(tmp, 'record.json'));
    await page.getByText('Loaded record.json.').waitFor();
    assert.equal(await page.getByRole('tab', { selected: true }).innerText(), 'Forecast and outcome');
    const s = () => scoreForecast(f, { months, events: {} }).measures.savings;
    assert.match(await page.locator('#output').innerText(), new RegExp(`${s().inside80} of 5 months inside`));
    assert.equal(await page.locator('#output svg').first().locator('circle').count(), 5);
    const form = page.locator('form').nth(1);
    assert.equal(await form.locator('.month').inputValue(), '2027-06');
    assert.equal(await form.locator('.month option').count(), 6); // no month that has not begun
    await form.locator('input').nth(0).fill('20,5'); await form.locator('input').nth(1).fill('-3'); await form.getByRole('button').click();
    await page.getByText('Own income in the month: Has to be between').waitFor();
    await form.locator('input').nth(1).fill(''); await form.getByRole('button').click();
    months['2027-06'] = { savings: 20.5 };
    await page.getByText('Written down for June 2027.').waitFor();
    assert.match(await page.locator('#output').innerText(), new RegExp(`${s().inside80} of 6 months inside`));
    await page.locator('[data-key=internship] select').first().selectOption('yes');
    assert.match(await page.locator('table.answers').innerText(), /Get an internship.*Yes/);
    await page.fill('#forecast-name', 'Mid-year'); await page.getByRole('button', { name: 'Keep this forecast' }).click();
    await page.getByText('Kept "Mid-year".').waitFor();
    assert.match(await page.locator('#output').innerText(), /How "Mid-year" is doing[\s\S]*Only months after June 2027 count[\s\S]*Nothing to compare yet/);
    await page.locator('.forecasts').getByRole('button', { name: 'New year', exact: true }).click();
    await picture(page, 'record');
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#save-record')]);
    const saved = JSON.parse(readFileSync(await download.path(), 'utf8'));
    assert.deepEqual(saved.forecasts.map((x) => [x.name, x.made]), [['New year', '2026-12-31'], ['Mid-year', '2027-06-20']]);
    assert.deepEqual(saved.happened, { months, events: { internship: { answer: true, month: '2027-06' } } });
    await page.reload(); await ready(page); await tab(page, 'Forecast and outcome');
    assert.equal(await page.locator('.forecasts tbody tr').count(), 2);
    await page.getByRole('button', { name: 'Remove New year' }).click();
    assert.equal(await page.locator('.forecasts tbody tr').count(), 1);
    await page.getByRole('button', { name: 'Undo' }).click();
    assert.equal(await page.locator('.forecasts tbody tr').count(), 2);
    await show(page, 'money.start'); await row(page, 'money.start').locator('input').fill('99'); await settle(page);
    await page.getByRole('button', { name: 'Use the inputs of New year' }).click(); await settle(page);
    assert.equal(await row(page, 'money.start').locator('input').inputValue(), '10');
  }, { today: '2027-06-20' }),
  check('the note is the tested one, with plans and ranking, whatever tab is open', async (page) => {
    const [download] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('#note')]);
    assert.equal(download.suggestedFilename(), 'Future simulator 2027-03-05.md');
    const inputs = exampleInputs(), play = (i) => runMany(i, { versions: 10000, seed: 1 }), run = play(inputs), r = ranker(inputs, { versions: 4000, seed: 1 }); while (!r.step(1e5));
    const plans = [['Example: two more students', { 'plan.students': 5 }], ["Example: no master's applications", { apply: 'none' }]].map(([name, changes]) => { const i = withChanges(inputs, changes); return { name, changes, inputs: i, run: play(i) }; });
    const model = await page.locator('meta[name=model-version]').getAttribute('content');
    assert.equal(readFileSync(await download.path(), 'utf8'), makeNote({ day: '2027-03-05', model, seed: 1, inputs, yours: [], run, s: summarise(run, inputs), plans, rank: r.rows, record: { forecasts: [], happened: { months: {}, events: {} } } }));
    assert.match(await page.locator('#message').innerText(), /Future simulator 2027-03-05\.md.*cannot reach your notes/s);
    assert.ok(await page.locator('#note').isEnabled());
    const from = Date.now(); await tab(page, 'What matters most'); await ranked(page); assert.ok(Date.now() - from < 2500, 'the ranking was worked out twice');
  }, { today: '2027-03-05' }),
  check('a note is not saved from inputs that are wrong or change meanwhile', async (page) => {
    let saved = 0; page.on('download', () => saved++);
    await show(page, 'money.start'); const box = row(page, 'money.start').locator('input').first();
    await box.fill('abc'); await page.click('#note');
    assert.match(await page.locator('#message').innerText(), /Not saved yet/);
    await box.fill('22'); await page.click('#note'); // the new input has not been played yet
    await page.waitForFunction(() => /^Preparing the note/.test(document.getElementById('busy').textContent));
    await box.fill('23'); await page.getByText('No note was saved, because an input changed').waitFor();
    await settle(page);
    await page.evaluate(() => { const type = (x) => { const i = document.querySelector('#in-money-start input'); i.value = x; i.dispatchEvent(new Event('input', { bubbles: true })); }; type('24'); document.getElementById('note').click(); type('-'); });
    await page.getByText('Not saved yet').waitFor(); await box.fill('23'); await settle(page);
    assert.ok(await page.locator('#note').isEnabled()); assert.equal(saved, 0);
    await tab(page, 'Compare plans'); await compared(page); await page.locator('.plan').first().locator('.fields input').first().fill('999');
    const [download] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('#note')]), text = readFileSync(await download.path(), 'utf8');
    assert.match(text, /\| Savings on 1 January 2027 \| 23 million VND \| Yours \|/); assert.match(text, /1 of \d+ inputs were set/);
    assert.doesNotMatch(text, /two more students/); assert.match(await page.locator('#message').innerText(), /two more students is not shown/);
  }),
  check('a money file sets the living cost, and Undo takes it back', async (page) => {
    const months = [['2026-10', 5.2e6], ['2026-11', 6.1e6], ['2026-12', 8e6]].map(([month, spending]) => ({ month, income: 4e6, spending }));
    const path = join(tmp, 'money-summary.json'), load = async (data) => { writeFileSync(path, JSON.stringify(data)); await page.setInputFiles('#file', path); await settle(page); };
    const data = { format: 'money-summary', version: 1, generated: '2026-12-31', currency: 'VND', months, goals: [] };
    await load(data); await show(page, 'money.living');
    const values = () => row(page, 'money.living').locator('input').evaluateAll((list) => list.map((i) => i.value));
    assert.deepEqual(await values(), ['5.2', '6.1', '8']); assert.match(await row(page, 'money.living').innerText(), /Yours/);
    assert.match(await page.locator('#message').innerText(), /5\.2 \/ 6\.1 \/ 8 million/);
    await page.getByRole('button', { name: 'Undo' }).click(); await settle(page); await show(page, 'money.living');
    assert.deepEqual(await values(), ['5', '6', '7.5']);
    await load({ ...data, months: months.slice(1) }); assert.match(await page.locator('#message').innerText(), /was not loaded.*at least 3/s); await show(page, 'money.living'); assert.deepEqual(await values(), ['5', '6', '7.5']);
  }),
  check('before 2027 there is nothing to fill in, and the empty view explains itself', async (page) => {
    await tab(page, 'Forecast and outcome');
    const text = await page.locator('#output').innerText();
    assert.match(text, /made-up student/); assert.match(text, /The first month you can fill in is January 2027/); assert.match(text, /After you have kept a forecast/);
    await page.getByRole('button', { name: 'Keep this forecast' }).click();
    assert.match(await page.locator('#output').innerText(), /How "Forecast of 31 December 2026" is doing[\s\S]*Every month from January 2027 counts/);
    await picture(page, 'record-empty');
  }, { today: '2026-12-31' }),
  ...[['dark', { colorScheme: 'dark' }], ['phone', { viewport: { width: 390, height: 844 } }]].map(([look, options]) => check(`the new views on ${look === 'dark' ? 'a dark screen' : 'a phone'}`, async (page) => {
    const inputs = exampleInputs(), f = makeForecast({ id: 'a', name: 'New year', made: '2026-12-31', model: '0.2.0', seed: 1, inputs, run: runMany(inputs, { versions: 2000, seed: 1 }) });
    const fits = async (name) => { if (look === 'phone') assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} scrolls sideways`); await picture(page, `${name}-${look}`); };
    await tab(page, 'Compare plans'); await compared(page); await fits('compare');
    await tab(page, 'What matters most'); await ranked(page); await fits('rank');
    writeFileSync(join(tmp, `${look}.json`), writeRecord({ forecasts: [f, { ...f, id: 'b', name: 'Second' }], happened: { months: { '2027-01': { savings: 12, income: 5, average: 7.2 }, '2027-02': { savings: 30 } }, events: { internship: { answer: false, month: '2027-05' } } } }));
    await page.setInputFiles('#file', join(tmp, `${look}.json`)); await page.locator('.forecasts').waitFor(); await fits('record');
  }, { today: '2027-05-10', ...options })),
  check('the views can be reached with the arrow keys', async (page) => {
    await page.locator('#tab-results').focus(); await page.keyboard.press('ArrowLeft');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'tab-record');
    await page.keyboard.press('ArrowRight'); assert.equal(await page.locator('#output svg').count(), 6);
  }),
  check('dark', async (page) => { await picture(page, 'dark'); }, { colorScheme: 'dark' }),
  check('fits a phone without sideways scrolling', async (page) => {
    for (const g of await page.locator('.group').all()) await g.evaluate((d) => { d.open = true; });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page scrolls sideways');
    const near = await page.evaluate(() => [...document.querySelectorAll('#output svg')].flatMap((svg) => {
      const months = [...svg.querySelectorAll('text')].filter((t) => /^(Jan|Apr|Jul|Oct)/.test(t.textContent)).map((t) => t.getBoundingClientRect());
      return months.slice(1).map((b, k) => b.left - months[k].right).filter((gap) => gap < 6);
    }));
    assert.deepEqual(near, [], 'month names run into each other');
    await picture(page, 'phone');
  }, { viewport: { width: 360, height: 800 } }),
  check('a changed input is marked as yours and moves the result', async (page) => {
    const before = await page.locator('.endings li').nth(1).innerText();
    await show(page, 'plan.jobApplications');
    await row(page, 'plan.jobApplications').locator('input').fill('0');
    await settle(page);
    assert.equal(await row(page, 'plan.jobApplications').locator('.badge').innerText(), 'Yours');
    assert.match(await page.locator('.endings li').nth(1).innerText(), /\n0$/);
    assert.match(await page.locator('#basis').innerText(), /^1 of/);
    await row(page, 'plan.jobApplications').getByText('Back to the example').click();
    await settle(page);
    assert.equal(await page.locator('.endings li').nth(1).innerText(), before);
    assert.match(await page.locator('#basis').innerText(), /^None/);
  }),
  check('a wrong entry is named, and the last good result stays', async (page) => {
    const before = await page.locator('.endings').innerText();
    await show(page, 'money.living');
    await row(page, 'money.living').locator('input').first().fill('99');
    await page.waitForTimeout(400);
    assert.match(await page.locator('#problems').innerText(), /last valid inputs.*Living cost: Put them in order/s);
    assert.match(await row(page, 'money.living').innerText(), /Put them in order/);
    assert.equal(await page.locator('.endings').innerText(), before);
    await row(page, 'money.living').locator('input').first().fill('5,5');
    await settle(page);
    assert.ok(await page.locator('#problems').isHidden());
  }),
  check('inputs survive a reload, a save and a load, and Undo brings them back', async (page) => {
    await row(page, 'money.start').locator('input').fill('123');
    await settle(page);
    await page.reload(); await ready(page);
    assert.equal(await row(page, 'money.start').locator('input').inputValue(), '123');
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#save')]);
    const saved = readFileSync(await download.path(), 'utf8');
    assert.deepEqual(JSON.parse(saved).yours, ['money.start']);
    await page.click('#reset'); await settle(page);
    assert.equal(await row(page, 'money.start').locator('input').inputValue(), '10');
    await page.getByRole('button', { name: 'Undo' }).click(); await settle(page);
    assert.equal(await row(page, 'money.start').locator('input').inputValue(), '123');
    await page.click('#reset');
    writeFileSync(join(tmp, 'saved.json'), saved);
    await page.setInputFiles('#file', join(tmp, 'saved.json')); await settle(page);
    assert.equal(await row(page, 'money.start').locator('input').inputValue(), '123');
  }),
  check('a partial file from another tool loads, and bad entries are named', async (page) => {
    writeFileSync(join(tmp, 'part.json'), JSON.stringify({ format: 'future-simulator-inputs', version: 1, inputs: { 'money.start': 55, 'plan.students': -3, 'x<img src=x onerror=alert(1)>': 1 } }));
    await page.setInputFiles('#file', join(tmp, 'part.json')); await settle(page);
    const text = await page.locator('#message').innerText();
    assert.match(text, /Tutoring students was skipped/); assert.match(text, /<img src=x/);
    assert.equal(await page.locator('#message img').count(), 0);
    assert.equal(await row(page, 'money.start').locator('.badge').innerText(), 'Yours');
    writeFileSync(join(tmp, 'other.json'), '{"a":1}');
    await page.setInputFiles('#file', join(tmp, 'other.json'));
    await page.getByText('other.json was not loaded').waitFor();
    assert.equal(await row(page, 'money.start').locator('input').inputValue(), '55');
  }),
  check('programmes and terms can be added, edited and removed', async (page) => {
    await show(page, 'programmes');
    const box = row(page, 'programmes'), n = await box.locator('.item').count();
    if (pictures) await page.locator('#group-masters').screenshot({ path: join(pictures, 'masters.png') });
    await box.getByText('Add a programme').click(); await settle(page);
    assert.equal(await row(page, 'programmes').locator('.item').count(), n + 1);
    assert.match(await page.locator('#output').innerText(), /My programme 1/);
    await row(page, 'programmes').getByRole('button', { name: 'Remove My programme 1' }).click(); await settle(page);
    assert.doesNotMatch(await page.locator('#output').innerText(), /My programme 1/);
    for (const t of await row(page, 'programmes').locator('input[type=checkbox]').all()) if (await t.isChecked()) await t.uncheck();
    await settle(page);
    assert.doesNotMatch(await page.locator('#output').innerText(), /Funded offer\n/);
    assert.match(await page.locator('.endings li').first().innerText(), /\n0$/);
    await row(page, 'terms').getByText('Add a term').click(); await settle(page);
    assert.equal(await row(page, 'terms').locator('.item').count(), 4);
  }),
  check('charts answer to the mouse and the keyboard, and have tables', async (page) => {
    const chart = page.locator('#output svg').first(); await chart.scrollIntoViewIfNeeded();
    const b = await chart.boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + 100);
    assert.match(await page.locator('#tip').innerText(), /202[78][\s\S]*middle[\s\S]*8 in 10/);
    await chart.locator('[tabindex="0"]').focus(); await page.keyboard.press('ArrowRight');
    const one = await page.locator('#tip').innerText(); await page.keyboard.press('ArrowRight');
    assert.notEqual(await page.locator('#tip').innerText(), one);
    await page.locator('#output details.table summary').first().click();
    assert.equal(await page.locator('#output details.table').first().locator('tbody tr').count(), 24);
    await page.click('#reseed'); await settle(page);
    assert.ok(await page.locator('#output details.table').first().evaluate((d) => d.open));
  }),
  check('one version can be followed month by month', async (page) => {
    await page.selectOption('#look .ending', { label: "On a funded master's" });
    assert.equal(await page.locator('#look .months > li').count(), 24);
    const text = await page.locator('#look').innerText();
    assert.match(text, /Left for/); assert.doesNotMatch(text, /NaN|undefined/);
    await page.click('#look .another');
    await page.locator('#look details summary').click();
    assert.ok(await page.locator('#look .track').count() > 30);
    if (pictures) await page.locator('#look').screenshot({ path: join(pictures, 'look.png') });
  }),
  check('50,000 versions finish and the page stays usable', async (page) => {
    const t = Date.now();
    await page.selectOption('#versions', '50000');
    await page.waitForFunction(() => /^50,000 versions played/.test(document.getElementById('busy').textContent));
    console.log(`     50,000 versions: ${((Date.now() - t) / 1000).toFixed(1)} s`);
  }),
  check('the first-to-replace links open the right input', async (page) => {
    await page.locator('#basis').getByRole('button', { name: 'Cash needed before leaving' }).click();
    assert.ok(await row(page, 'masters.upFront').isVisible());
    assert.ok(await row(page, 'masters.upFront').locator('input').first().evaluate((x) => x === document.activeElement));
  }),
]);
await browser.close();
console.log(`${passed} passed`);
