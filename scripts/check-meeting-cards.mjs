#!/usr/bin/env node
/**
 * Upcoming meeting cards (cms/src/lib/render.js): "Please check back for meeting materials and attendance
 * instructions" shows only while the materials or the online link is still missing, and never on a canceled
 * meeting or one with a public note. Usage: node scripts/check-meeting-cards.mjs   (exit 1 on any failure)
 */
import { renderCard } from '../cms/src/lib/render.js';

const base = {
  itemId: 'x', body: 'Board of Directors', status: 'Scheduled',
  start: '2026-12-03T14:30:00Z', end: '2026-12-03T15:30:00Z', firstStart: '2026-12-03T14:30:00Z',
  noticePosted: '2026-11-24T22:25:36Z', locationName: null, locationAddress: null,
  onlineUrl: null, onlineDetails: null, materialsUrl: null, recordingUrl: null, noteEn: null, noteEs: null, files: [],
};
const pdf = [{ role: 'materials', name: 'agenda.pdf', url: '/files/agenda.pdf' }];
const cases = [
  ['nothing posted', {}, true],
  ['online link only', { onlineUrl: 'https://teams.example/x' }, true],
  ['materials folder only', { materialsUrl: 'https://dropbox.example/x' }, true],
  ['uploaded PDF only', { files: pdf }, true],
  ['online link and materials folder', { onlineUrl: 'https://teams.example/x', materialsUrl: 'https://dropbox.example/x' }, false],
  ['online link and uploaded PDF', { onlineUrl: 'https://teams.example/x', files: pdf }, false],
  ['public note', { noteEn: 'Moved to room B' }, false],
  ['canceled', { status: 'Canceled' }, false],
];

const failures = [];
for (const [label, extra, want] of cases) {
  for (const lang of ['en', 'es']) {
    const got = /Please check back for meeting materials|Consulte de nuevo para ver los materiales/.test(renderCard({ ...base, ...extra }, lang));
    if (got !== want) failures.push(`${label} (${lang}): check-back line ${got ? 'shown' : 'hidden'}, want ${want ? 'shown' : 'hidden'}`);
  }
}
// Special called meetings: the body name is followed by "(Special Called)" in the card title.
for (const [lang, want] of [['en', '<h2>Board of Directors (Special Called)</h2>'], ['es', '<h2>Junta Directiva (Sesión extraordinaria)</h2>']]) {
  if (!renderCard({ ...base, special: true }, lang).includes(want)) failures.push(`special called (${lang}): title should be ${want}`);
}
if (renderCard(base, 'en').includes('Special Called')) failures.push('regular meeting: title should not say Special Called');
if (failures.length) {
  console.error(`Meeting card check: ${failures.length} failure(s)`);
  for (const f of failures) console.error(`  FAIL ${f}`);
  process.exit(1);
}
console.log('Meeting card check: the check-back line shows only while materials or the online link are missing');
