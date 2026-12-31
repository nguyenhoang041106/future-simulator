// Drives the built page in a real browser. Needs Playwright and a Chromium:
//   PLAYWRIGHT=/path/to/playwright CHROMIUM=/path/to/chrome node tests/browser.mjs [folder for pictures]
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

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const pictures = process.argv[2], tmp = mkdtempSync(join(tmpdir(), 'fs-'));
const url = new URL('../dist/Future%20Simulator.html', import.meta.url).href;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--no-sandbox'] });
let passed = 0;

async function check(name, run, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true, ...options });
  const page = await context.newPage(), problems = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  page.on('request', (r) => { if (!/^(file|blob|data):/.test(r.url())) problems.push(`asked for ${r.url()}`); });
  try {
    await page.goto(url); await ready(page); await run(page);
    assert.deepEqual(problems, []);
    assert.doesNotMatch(await page.locator('body').innerText(), /\[object|undefined|NaN/);
    passed++; console.log(`ok   ${name}`);
  } catch (e) { process.exitCode = 1; console.log(`FAIL ${name}\n     ${e.message.split('\n').slice(0, 12).join('\n     ')}`); }
  await context.close();
}
const ready = (page) => page.waitForFunction(() => /versions played/.test(document.getElementById('busy').textContent) && !document.getElementById('output').classList.contains('stale'));
const settle = async (page) => { await page.waitForTimeout(320); await ready(page); };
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
  check('dark', async (page) => { await picture(page, 'dark'); }, { colorScheme: 'dark' }),
  check('fits a phone without sideways scrolling', async (page) => {
    for (const g of await page.locator('.group').all()) await g.evaluate((d) => { d.open = true; });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page scrolls sideways');
    await picture(page, 'phone');
  }, { viewport: { width: 390, height: 844 } }),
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
