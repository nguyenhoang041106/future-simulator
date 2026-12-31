// Reads money-summary.json, a small file that a money tracker can write, and turns past spending into a living cost.
import { BY_ID } from './registry.js';

const LEAST = 3, MOST = 12; // whole months
export const isMoneyFile = (text) => /"format"\s*:\s*"money-summary"/.test(text);
const monthName = (t) => new Date(`${t}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

export function readMoney(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('This is not a readable JSON file.'); }
  if (!(data.version <= 1)) throw new Error('This money file was made by a newer program than this page knows.');
  if (data.currency !== 'VND') throw new Error('The page counts in VND, and this money file does not.');
  const made = new Date(`${data.generated}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.generated) || Number.isNaN(made.getTime())) throw new Error('The money file has no date, so the month that is still running cannot be told apart.');
  const nextDay = new Date(made.getTime() + 864e5).toISOString().slice(0, 7); // months before this one are over
  const months = (Array.isArray(data.months) ? data.months : []).filter((m) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m?.month) && m.month < nextDay && Number.isFinite(m.spending) && m.spending > 0)
    .sort((a, b) => (a.month < b.month ? -1 : 1)).slice(-MOST);
  const twice = months.find((m, k) => m.month === months[k + 1]?.month);
  if (twice) throw new Error(`It holds ${monthName(twice.month)} twice.`);
  if (months.length < LEAST) throw new Error(`Living cost needs at least ${LEAST} whole months with spending, and this file has ${months.length}.`);
  const million = months.map((m) => m.spending / 1e6).sort((a, b) => a - b), n = million.length, round = (x) => Math.round(x * 10) / 10;
  const living = { low: round(million[0]), likely: round((million[(n - 1) >> 1] + million[n >> 1]) / 2), high: round(million[n - 1]) }, most = BY_ID['money.living'].max;
  if (living.high > most) throw new Error(`One month has more than ${most} million of spending, which this page cannot take.`);
  return { living, text: [`Living cost is now ${living.low} / ${living.likely} / ${living.high} million: the lowest, middle and highest of ${n} whole months from ${monthName(months[0].month)} to ${monthName(months[n - 1].month)}.`,
    'Lower it if that spending holds tuition or a large one-off, because the page adds those separately.',
    'The income in the file was not used: it does not say what came from your family.'].join('\n') };
}
