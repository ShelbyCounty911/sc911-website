#!/usr/bin/env node
/**
 * Upcoming meeting cards (cms/src/lib/render.js): the "Please check back for …" line names only what is still
 * missing (materials, the online link, or both), and never shows on a canceled meeting, one with a public note,
 * or one with both posted. A canceled card says so under "Attend online" instead of promising a link. Usage: node scripts/check-meeting-cards.mjs   (exit 1 on any failure)
 */
import { renderCard } from '../cms/src/lib/render.js';

const base = {
  itemId: 'x', body: 'Board of Directors', status: 'Scheduled',
  start: '2026-12-03T14:30:00Z', end: '2026-12-03T15:30:00Z', firstStart: '2026-12-03T14:30:00Z',
  noticePosted: '2026-11-24T22:25:36Z', locationName: null, locationAddress: null,
  onlineUrl: null, onlineDetails: null, materialsUrl: null, recordingUrl: null, noteEn: null, noteEs: null, files: [],
};
const pdf = [{ role: 'materials', name: 'agenda.pdf', url: '/files/agenda.pdf' }];
const CHECK_BACK = {
  en: { both: 'Please check back for meeting materials and attendance instructions.', materials: 'Please check back for meeting materials.', online: 'Please check back for online attendance instructions.' },
  es: { both: 'Consulte de nuevo para ver los materiales y las instrucciones de asistencia.', materials: 'Consulte de nuevo para ver los materiales de la reunión.', online: 'Consulte de nuevo para ver las instrucciones para asistir en línea.' },
};
const cases = [
  ['nothing posted', {}, 'both'],
  ['online link only', { onlineUrl: 'https://teams.example/x' }, 'materials'],
  ['materials folder only', { materialsUrl: 'https://dropbox.example/x' }, 'online'],
  ['uploaded PDF only', { files: pdf }, 'online'],
  ['online link and materials folder', { onlineUrl: 'https://teams.example/x', materialsUrl: 'https://dropbox.example/x' }, null],
  ['online link and uploaded PDF', { onlineUrl: 'https://teams.example/x', files: pdf }, null],
  ['public note', { noteEn: 'Moved to room B', noteEs: 'Cambiada a la sala B' }, null],
  ['canceled', { status: 'Canceled' }, null],
];

const failures = [];
for (const [label, extra, want] of cases) {
  for (const lang of ['en', 'es']) {
    const html = renderCard({ ...base, ...extra }, lang);
    const got = Object.keys(CHECK_BACK[lang]).find((k) => html.includes(`<p>${CHECK_BACK[lang][k]}</p>`)) ?? null;
    if (got !== want) failures.push(`${label} (${lang}): check-back line ${got ?? 'hidden'}, want ${want ?? 'hidden'}`);
  }
}
// Canceled meetings: no join link or details, and no "link will appear here" promise, with or without a stored link.
for (const [lang, pending, text] of [
  ['en', ['will appear here when published', 'Link not yet posted'], 'This meeting has been canceled.'],
  ['es', ['aparecerán aquí cuando se publiquen', 'Enlace aún no publicado'], 'Esta reunión ha sido cancelada.'],
]) {
  for (const onlineUrl of [null, 'https://teams.example/x']) {
    const html = renderCard({ ...base, status: 'Canceled', onlineUrl, onlineDetails: onlineUrl && 'Passcode: abc' }, lang);
    const label = `canceled, ${onlineUrl ? 'link stored' : 'no link'} (${lang})`;
    for (const bad of [...pending, 'teams.example', 'Passcode']) if (html.includes(bad)) failures.push(`${label}: card should not show "${bad}"`);
    if (!html.includes(`</h3><p>${text}</p></section>`)) failures.push(`${label}: online section should say "${text}"`);
  }
  if (!pending.every((p) => renderCard(base, lang).includes(p))) failures.push(`scheduled, no link (${lang}): pending text is missing`);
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
console.log('Meeting card check: the check-back line names only what is still missing; canceled cards promise no link');
