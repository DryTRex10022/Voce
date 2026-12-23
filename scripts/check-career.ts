import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { strFromU8, unzipSync } from 'fflate'
import { PDFDocument } from 'pdf-lib'
import {
  readEntries,
  recordSchema,
  callTypes,
  eventTypes,
  phases,
  requirements,
  cvFields,
  type Programme,
} from '../lib/studio'
import { initial } from './fixtures/studio'
import {
  dateWindow,
  newCall,
  newCV,
  newEvent,
  instant,
  monthShift,
  agenda,
  calendarFile,
  checkList,
  due,
} from '../lib/career'
import { discover } from '../lib/discover'
import { wordCV, pdfCV } from '../lib/cv-export'
import dict from '../app/translations.json'
const tr = (s: string) => s
const d = readEntries(initial)
const a = {
  ...newCall(),
  title: 'Erasmus',
  deadline: '2027-01-03',
  time: '10:00',
  start: '2027-03-26',
  end: '2027-03-30',
  languages: 'German, Italian',
  minimum: 3,
  limit: 10,
  fields: { 'Personal notes': 'Private test' },
}
const e = {
  ...newEvent('2027-07-04'),
  title: 'Rehearsal, with piano; hall\n' + 'ü'.repeat(60),
  time: '14:30',
  until: '15:45',
  notes: 'Sensitive',
  reminder: 60,
  application: a.id,
}
const c = {
  ...newCV(d, 'ru'),
  title: 'Version one',
  name: 'Михаил Шульц & Müller',
  fields: { Biography: 'Мой голос <баритон> & бас.\nÜber die Musik.' },
}
for (const x of [a, e, c]) recordSchema.parse(x)
for (const x of [
  { ...a, source: 'javascript:foo' },
  { ...e, date: '2027-02-29' },
  { ...e, until: '09:00' },
  { ...a, end: '2027-01-01' },
  { ...a, reminder: -9 },
])
  assert(!recordSchema.safeParse(x).success)
const rows = agenda(readEntries([...initial, a, e, c]))
assert.equal(rows.length, 3)
assert.deepEqual(dateWindow('2026-12-19', 'Month'), {
  first: '2026-12-01',
  start: '2026-11-30',
  end: '2026-12-31',
})
assert.equal(dateWindow('2027-01-01', 'Week').start, '2026-12-28')
assert.equal(dateWindow('2027-01-01', 'Day').end, '2027-01-01')
assert.equal(instant(e.date, e.time), Date.parse('2027-07-04T12:30Z'))
assert(!Number.isFinite(instant('2027-03-28', '02:30')))
assert.equal(monthShift('2028-01-31', 1), '2028-02-29')
assert.equal(rows[0].reminder, 10080)
assert(due(rows[0], Date.parse('2026-12-27T09:00Z')))
assert(!due(rows[0], Date.parse('2026-12-27T08:59Z')))
assert.equal(agenda(readEntries([...initial, { ...a, status: 'Submitted' }]))[0].reminder, -1)
const ics = calendarFile(rows, tr)
assert(!ics.includes('Sensitive') && !ics.includes('Private test'))
assert.match(ics, /DTSTART:20270103T090000Z/)
assert.match(ics, /DTEND;VALUE=DATE:20270331/)
assert.match(ics, /TRIGGER;VALUE=DATE-TIME:20270704T113000Z/)
for (const line of ics.split('\r\n')) assert(Buffer.byteLength(line) <= 75)
const list: Programme = {
  kind: 'programme',
  id: 'concert',
  title: 'Concert',
  rev: 1,
  notes: '',
  date: '',
  event: 'Audition',
  pieces: d.pieces.slice(0, 2).map((p) => p.id),
}
const test = checkList(
  a,
  { ...d, pieces: d.pieces.map((p) => ({ ...p, seconds: 360 })), programmes: [list] },
  list.id,
)
assert(test.over && test.short === 1 && !test.unknown)
assert.deepEqual(test.missing, ['Italian'])
assert.equal(
  discover(
    '<script type="application/ld+json">{"@type":"JobPosting","title":"Opera Studio","validThrough":"2027-01-03"}</script>',
  )[0].category,
  'Opernstudios',
)
assert.equal(discover('<rss><item><title>Call</title><link>javascript:bad</link></item></rss>')[0].source, '')
for (const key of [...phases, ...eventTypes, ...callTypes, ...requirements, ...cvFields])
  assert.ok(key in dict, key)
const photo = process.env.TEST_JPEG ? new Uint8Array(readFileSync(process.env.TEST_JPEG)) : undefined
const word = wordCV(c, tr, photo)
const doc = unzipSync(word)
assert(strFromU8(doc['word/document.xml']).includes('&lt;баритон&gt; &amp;'))
if (photo) assert.ok(doc['word/media/photo.jpg'])
const pdf = await pdfCV(
  c,
  tr,
  ['Cormorant', 'Inter'].map((font) => new Uint8Array(readFileSync('public/fonts/' + font + '.ttf'))),
  photo,
)
assert.equal((await PDFDocument.load(pdf)).getPageCount(), 1)
if (photo) {
  writeFileSync('/tmp/voce-test.pdf', pdf)
  writeFileSync('/tmp/voce-test.docx', word)
}
console.log(
  'Applications, linked repertoire, date validation, calendar alarms, sources and CV exports passed.',
)
