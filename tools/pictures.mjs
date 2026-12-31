// Takes the pictures of the guide from the built page. Needs Playwright and a Chromium, like tests/browser.mjs:
//   PLAYWRIGHT=... CHROMIUM=... node tools/pictures.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { runMany } from '../src/model.js';
import { exampleInputs } from '../src/registry.js';
import { makeForecast, writeRecord } from '../src/record.js';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const folder = fileURLToPath(new URL('../docs/pictures/', import.meta.url)), url = new URL('../dist/Future%20Simulator.html', import.meta.url).href;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: 1180, height: 900 }, deviceScaleFactor: 2 })).newPage();
await page.addInitScript(() => { const Real = Date, at = new Real('2027-08-03T12:00:00').getTime(); globalThis.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [at])); } static now() { return at; } }; });
await page.goto(url);
await page.waitForFunction(() => /versions played/.test(document.getElementById('busy').textContent));

// One picture of everything from the top of the first element to the bottom of the last.
async function shoot(name, first, last = first) {
  await page.evaluate(() => scrollTo(0, 0));
  const a = await first.boundingBox(), b = await last.boundingBox(), pad = 8, x = Math.min(a.x, b.x) - pad;
  await page.screenshot({ path: join(folder, `${name}.png`), fullPage: true, clip: { x, y: a.y - pad, width: Math.max(a.x + a.width, b.x + b.width) + pad - x, height: b.y + b.height - a.y + 2 * pad } });
}
const tab = (name) => page.getByRole('tab', { name }).click();

await shoot('start', page.locator('header.top'), page.locator('#basis'));
await shoot('results', page.locator('#output .card').first(), page.locator('.tiles'));
await page.evaluate(() => { document.getElementById('in-money-living').closest('details').open = true; });
await page.locator('#in-money-living').evaluate((x) => { x.style.padding = '12px 14px'; });
await page.locator('#in-money-living').screenshot({ path: join(folder, 'range.png') }); // in a list that scrolls by itself
await tab('Compare plans'); await page.getByText('All plans played with the same luck.').waitFor();
await shoot('plans', page.locator('.plan').first(), page.locator('table.plans tbody tr').nth(2));
await tab('What matters most'); await page.getByText('Each setting played 4,000 times.').waitFor({ timeout: 60000 });
await shoot('rank', page.locator('#rank-result .card').first(), page.locator('#rank-result .card').first().locator('.rank li').nth(5));
const inputs = exampleInputs(), f = makeForecast({ id: 'new-year', name: 'New year', made: '2026-12-31', model: 'x', seed: 1, inputs, run: runMany(inputs, { versions: 10000, seed: 1 }) });
const savings = [12.5, 12.1, 14, 15.4, 13.8, 16.9, 28], months = Object.fromEntries(savings.map((x, m) => [`2027-0${m + 1}`, { savings: x }]));
await page.setInputFiles('#file', { name: 'record.json', mimeType: 'application/json', buffer: Buffer.from(writeRecord({ forecasts: [f], happened: { months, events: {} } })) });
await page.getByText('Loaded record.json.').waitFor();
await shoot('forecast', page.locator('#output .pair .card').first());
await browser.close();
