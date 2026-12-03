#!/usr/bin/env node
/**
 * Awards and Recognition page (cms/src/lib/listings.js): certification names group under the right
 * certification, sort by last name (ignoring a quoted nickname, rank and suffix), and skip blanks and
 * duplicates; past observances drop off. Usage: node scripts/check-awards.mjs   (exit 1 on any failure)
 */
import { groupCertifications, nameSortKey, upcomingTrainings, eventDates, trainingCard, CERTIFICATIONS } from '../cms/src/lib/listings.js';

const failures = [];
const eq = (label, got, want) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) failures.push(`${label}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
};
const cert = (person, certification) => ({ data: { person, certification } });

eq('sort key ignores nickname', nameSortKey('Thomas “Art” Frederick').split(' ')[0], 'frederick');
eq('sort key ignores rank', nameSortKey('Lt. Amy Neebling').split(' ')[0], 'neebling');
eq('sort key ignores suffix', nameSortKey('Trent Collier II').split(' ')[0], 'collier');
eq('sort key keeps hyphenated last name', nameSortKey('Rachel Wakefield-Pierski').split(' ')[0], 'wakefield-pierski');

const groups = groupCertifications([
  cert('Jesse McCord', 'NENA ENP'),
  cert('Kelly Chame', 'NENA ENP'),
  cert('Thomas “Art” Frederick', 'NENA CMCP'),
  cert('Ashley Case', 'NENA CMCP'),
  cert('Jesse McCord', 'NENA CMCP'),
  cert('Jesse McCord', 'NENA CMCP'),
  cert('  ', 'APCO RPL'),
  cert('Someone', 'Not a certification'),
]);
eq('certification order', Object.keys(groups), CERTIFICATIONS);
eq('ENP sorted by last name', groups['NENA ENP'], ['Kelly Chame', 'Jesse McCord']);
eq('CMCP sorted, duplicates removed', groups['NENA CMCP'], ['Ashley Case', 'Thomas “Art” Frederick', 'Jesse McCord']);
eq('blank names skipped', groups['APCO RPL'], []);
eq('unknown certification ignored', groups['APCO CPE'], []);

const now = new Date('2027-04-15T12:00:00Z');
const obs = (title, start, end) => ({ data: { title, start, end } });
const up = upcomingTrainings([
  obs('NPSTW', '2027-04-11T00:00:00.000Z', '2027-04-17T23:59:00.000Z'),
  obs('Past', '2027-03-01T00:00:00.000Z', '2027-03-02T00:00:00.000Z'),
  obs('9-1-1 Day', '2027-09-09T00:00:00.000Z', '2027-09-09T23:59:00.000Z'),
], now).map((o) => o.e.data.title);
eq('observances: current and future kept, past dropped, soonest first', up, ['NPSTW', '9-1-1 Day']);

// Event date tile and date line (training cards and observances).
// The tile puts thin spaces (U+2009) around its dashes; shown here as "|" so the expected values stay readable.
const tile = (d) => [d.ts.month, d.tileDay, String(d.ts.year)].map((v) => v.replace(/ /g, '|')).concat(d.dateLine);
eq('same month', tile(eventDates('2027-07-25T13:00:00.000Z', '2027-07-28T22:00:00.000Z', 'en')), ['JUL', '25|–|28', '2027', 'July 25–28, 2027']);
eq('into the next month', tile(eventDates('2027-06-26T13:00:00.000Z', '2027-07-01T22:00:00.000Z', 'en')), ['JUN|–|JUL', '26|–|1', '2027', 'June 26 – July 1, 2027']);
eq('into the next month (es)', tile(eventDates('2027-06-26T13:00:00.000Z', '2027-07-01T22:00:00.000Z', 'es')), ['JUN|–|JUL', '26|–|1', '2027', '26 de junio – 1 de julio de 2027']);
eq('into the next year', tile(eventDates('2027-12-30T14:00:00.000Z', '2028-01-02T22:00:00.000Z', 'en')), ['DEC|–|JAN', '30|–|2', '2027|–|2028', 'December 30, 2027 – January 2, 2028']);

// Training cards: conferences have no Schedule row (their dates are already in the tile and date line);
// classes keep it, with the time.
const card = (kind, location) => trainingCard({
  e: { data: { title: 'T', kind, training_status: 'Scheduled', location } },
  start: '2027-07-25T13:00:00.000Z', end: '2027-07-28T22:00:00.000Z',
}, 'en');
const confCard = card('Conference', 'Anaheim, CA');
eq('conference: no Schedule row', confCard.includes('<h4>Schedule</h4>'), false);
eq('conference: Location kept', confCard.includes('<h4>Location</h4>'), true);
eq('conference without location: no empty info row', card('Conference', '').includes('training-event-info'), false);
const classCard = card('Training class', 'District office');
eq('class: Schedule row with time', classCard.includes('<h4>Schedule</h4>') && classCard.includes('training-meta'), true);

if (failures.length) {
  console.error(`Awards check: ${failures.length} failure(s)`);
  for (const f of failures) console.error(`  FAIL ${f}`);
  process.exit(1);
}
console.log('Awards check: certification names group, sort and de-duplicate; past observances drop off');
