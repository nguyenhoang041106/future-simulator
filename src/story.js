// One version told month by month.
import { BY_ID, FIRST_YEAR } from './registry.js';

const FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const longMonth = (m) => `${FULL[m % 12]} ${FIRST_YEAR + Math.floor(m / 12)}`;
export const short = (x, digits = 1) => (Object.is(Math.round(x * 10 ** digits), -0) ? 0 : x).toFixed(digits).replace(/\.0$/, '');
const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

function sentence(e, before) {
  switch (e.kind) {
    case 'studentLeft': return 'A tutoring student stopped.';
    case 'studentJoined': return 'A new tutoring student filled an empty place.';
    case 'badMonth': return 'A bad month: hours were lost.';
    case 'grade': return `Term grade ${short(e.grade)}, after ${short(e.hours, 0)} h of study a week.`;
    case 'internshipOffer': return 'Got the internship.';
    case 'internshipNone': return 'None of the internship applications worked.';
    case 'applied': return `Applied to ${e.name}.`;
    case 'missed': return `${e.name} not sent: ${{ hours: 'not enough hours put into applications', grade: 'grade average below its minimum', graduation: 'graduation is after its cut-off' }[e.why]}.`;
    case 'answers': return e.offers.length ? `Funded offer from ${e.offers.join(', ')} (${plural(e.applied, 'application')}).` : `No funded offer from ${plural(e.applied, 'application')}.`;
    case 'jobOffer': return e.start < 24 ? `Job offer. Starts ${longMonth(e.start)}.` : 'Job offer. Starts after 2028.';
    case 'surprise': return `Surprise cost of ${short(e.cost)} million.`;
    case 'graduated': return e.late > 0 ? `Graduated ${plural(e.late, 'month')} late.` : 'Graduated on time.';
    case 'left': return `Left for ${e.name}, after paying ${short(e.cost)} million up front.`;
    case 'short': return `Could not leave for ${e.name}: it needs ${short(e.cost)} million and savings were ${short(before)}.`;
    case 'stayed': return { papers: 'Had a funded offer, but the visa or papers failed.', degree: 'Had a funded offer, but the degree came too late.', job: 'Had a funded offer and kept the job instead.' }[e.why];
    default: throw new Error(`No sentence for ${e.kind}`);
  }
}

export function story(version) {
  return version.log.map((m, k) => ({ ...m, lines: m.events.map((e) => sentence(e, k ? version.savings[k - 1] : m.savings)) }));
}

// Where this version's draws sit inside your ranges: 0 is the lowest, 1 the highest.
export function assumptionRows(version, inputs) {
  return Object.entries(version.assumptions).flatMap(([id, raw]) => {
    const range = inputs[id], value = BY_ID[id].percent ? raw * 100 : raw;
    return range.high > range.low ? [{ id, label: BY_ID[id].label, unit: BY_ID[id].unit, value, place: (value - range.low) / (range.high - range.low) }] : [];
  });
}
