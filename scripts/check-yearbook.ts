import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'
import { PDFDocument } from 'pdf-lib'
import { formatter } from '../app/locale'
import {
  blankSession,
  readEntries,
  recordSchema,
  subjects,
  type Milestone,
  type Entry,
  type Piece,
} from '../lib/studio'
import { initial } from './fixtures/studio'
import {
  arranged,
  blankMoment,
  catalogue,
  collection,
  editionOf,
  houses,
  medals,
  newDraft,
  shiftItem,
  statistics,
  studioArchive,
  withDates,
} from '../lib/yearbook'
import { renderYear } from '../lib/yearbook-pdf'
import { newEvent, newCall } from '../lib/career'
import { createResource } from '../lib/academy'
const now = '2026-12-13'
const empty = readEntries(initial)
const event = { ...newEvent('2026-01-03'), title: 'Recital', category: 'Performance' as const }
const upcoming = { ...event, id: 'b', date: '2027-01-01' }
const test = studioArchive(readEntries([...initial, event, upcoming]), now)
assert.equal(test.events.length, 0)
assert.equal(test.pending.length, 1)
assert.ok(test.awards.every((m) => !m.date))
assert.equal(new Set(test.awards.map((m) => m.house)).size, 6)
const logged = { ...blankSession('2026-02-14', 75), focus: 'Дыхание', type: 'Practice' }
const old = { ...blankSession('2025-03-07', 80), focus: 'Stütze', type: 'Practice' }
const moments: Milestone[] = []
for (const [kind, n] of [
  ['Memorized piece', 25],
  ['Prepared piece', 5],
  ['Character analysis', 10],
  ['Book completed', 25],
  ['Course completed', 5],
  ['Full role completed', 1],
  ['Performance', 1],
  ['Vocal development', 1],
  ['Reflection', 1],
  ['Favorite recording', 1],
] as const) {
  for (let i = 1; i <= n; i++)
    moments.push({
      ...blankMoment('2026-01-' + String(i).padStart(2, '0'), kind),
      title: kind + ' ' + i,
      language: 'Language ' + i,
      discipline: subjects[i],
    })
}
const yes = studioArchive(readEntries(moments), now)
assert.equal(yes.awards.find((a) => a.id === 'memory')?.date, '2026-01-10')
assert.equal(yes.awards.find((a) => a.id === 'memory2')?.date, '2026-01-25')
assert.equal(yes.awards.find((a) => a.id === 'books')?.date, '2026-01-25')
assert.equal(yes.awards.filter((a) => a.date).length, medals.length - 1)
for (const locale of ['en', 'de', 'ru'] as const) {
  const single = studioArchive(
    readEntries([{ ...blankMoment(now, 'Performance'), title: 'Recital' }]),
    now,
    formatter(locale).tr,
  )
  assert.equal(statistics(single.events).Performances, 1)
  assert.equal(statistics(single.events).Achievements, 1)
  assert.equal(statistics(single.events.filter((i) => i.chapter === 'Achievements')).Performances, 0)
}
const favorite = { ...blankMoment(now, 'Favorite recording'), source: 'clip/solo', title: 'Aria' }
assert.equal(catalogue(readEntries([favorite]), now).items[0].recording, 'solo')
assert(yes.awards.find((a) => a.hidden)?.date)
const dup = moments.map((m) => ({
  ...m,
  source: 'piece/same',
  language: ' German ',
  discipline: subjects[0],
}))
for (const item of dup) assert(recordSchema.safeParse(item).success)
const only = collection(catalogue(readEntries(dup), now).items)
assert(only.filter((m) => m.distinct).every((m) => !m.date && m.evidence.length === 1))
assert(!recordSchema.safeParse({ ...moments[0], date: '2026-02-30' }).success)
assert(
  !recordSchema.safeParse({ ...moments[0], pictures: [{ src: 'https://example.net', caption: '' }] }).success,
)
const fresh = { ...empty.pieces[0], id: 'abc', stage: 'Memorized' }
const p = { ...withDates(fresh, empty, now), rev: 1 } as Piece
assert.equal(p.addedOn, now)
assert.equal(p.memorizedOn, now)
const done = withDates({ ...p, stage: 'Performance ready' }, readEntries([p]), '2026-12-14') as Piece
assert.equal(done.memorizedOn, p.memorizedOn)
assert.equal(done.preparedOn, '2026-12-14')
assert.equal(
  (withDates({ ...fresh, rev: 1 }, readEntries([{ ...fresh, rev: 1 }]), now) as Piece).memorizedOn,
  undefined,
)
const book = { ...createResource('Book'), status: 'Completed' as const, title: 'Lieder' }
const complete = withDates(book, empty, now)
const audition = {
  ...newCall(),
  category: 'Auditions' as const,
  title: 'Winter',
  status: 'Completed' as const,
  start: now,
}
const picture = {
  ...blankMoment(now, 'Photograph'),
  title: 'Сцена и музыка',
  notes: 'Nocturne · Nacht',
  pictures: [{ src: 'a'.repeat(64), caption: 'Antwerpen' }],
}
const entries: Entry[] = [...initial, old, logged, p, complete, audition, picture]
const { events } = studioArchive(readEntries(entries), now)
const draft = newDraft('2026', 'Example singer')
assert(recordSchema.safeParse(draft).success)
const raw = arranged(draft, events)
assert.equal(statistics(raw)['Practice time'], 75)
assert.equal(statistics(raw)['Books & articles'], 1)
assert.equal(statistics(raw)['Auditions & competitions'], 1)
assert.equal(statistics(arranged(newDraft('2025', 'Example singer'), events))['Practice time'], 80)
const pieces = raw.filter((e) => e.chapter === 'Roles & repertoire')
assert.equal(pieces.length, 2)
draft.order = shiftItem(
  pieces.map((e) => e.key),
  0,
  1,
)
draft.changes[pieces[0].key] = { title: 'New heading' }
draft.changes['session/' + logged.id] = { omit: true }
const show = arranged(draft, events)
assert.equal(show.filter((i) => i.chapter === pieces[0].chapter)[0].key, pieces[1].key)
assert.equal(statistics(show)['Practice time'], 0)
assert.equal(arranged(draft, events, true).length, raw.length)
assert.equal(raw.find((i) => i.key === pieces[0].key)?.title, fresh.title)
draft.intro = 'Мой год в музыке · Meine Musik'
draft.closing = 'Der Atlas\n' + 'Long reflection. '.repeat(200) + '\nFinis.'
const edition = editionOf(draft, show, 'en')
assert(recordSchema.safeParse(edition).success)
assert(!recordSchema.safeParse({ ...edition, year: '2025' }).success)
picture.pictures[0].caption = 'Changed'
assert.equal(edition.items.find((i) => i.category === 'Photograph')?.pictures[0].caption, 'Antwerpen')
for (const a of medals)
  for (const locale of ['de', 'ru'] as const)
    assert.notEqual(formatter(locale).tr(a.description), a.description)
const pdf = await renderYear(
  edition,
  formatter('en'),
  ['Cormorant', 'Inter'].map((n) => new Uint8Array(readFileSync('public/fonts/' + n + '.ttf'))),
  async (url) =>
    sharp('public' + (url.startsWith('/api') ? '/cover-2.webp' : url))
      .jpeg()
      .toBuffer(),
)
const result = await PDFDocument.load(pdf)
assert.ok(result.getPageCount() >= 8)
assert.ok(result.getPages().every((page) => Math.abs(page.getWidth() - 595.28) < 0.01))
if (process.env.VOCE_TEST_PDF) writeFileSync('/tmp/test9.pdf', pdf)
console.log(
  'Yearbook dates, evidence, hidden medals, editable order, annual totals, snapshots, artwork and A4 PDF passed.',
)
