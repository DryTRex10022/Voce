import assert from 'node:assert/strict'
import {
  blankSession,
  readEntries,
  recordSchema,
  merge,
  rangeHistory,
  latestRange,
  voiceHistory,
  type Clip,
} from '../lib/studio'
import { initial } from './fixtures/studio'
import {
  newNote,
  starterExercises,
  step,
  starterRoutine,
  secondsOf,
  begin,
  advance,
  moveStep,
  adjust,
  pairFor,
  libraryLinks,
  journalText,
  prompts,
  noteLabels,
  linkLabels,
} from '../lib/vocal'
import dict from '../app/translations.json'

const tr = (s: string) => s
const d = readEntries(initial)
const piece = d.pieces[0]
const e = { ...starterExercises(tr)[10], id: 'personal', rev: 1, seconds: 3 }
const s = { ...blankSession('2026-10-11'), low: 39, high: 63, exercises: [e.id] }
const n = {
  ...newNote('2026-11-02', 'Voice milestone'),
  title: 'Autumn',
  voice: 'Bass',
  low: 41,
  high: 64,
  comfortableLow: 48,
  comfortableHigh: 60,
  pieces: [piece.id],
  sessions: [s.id],
  exercises: [e.id],
  feedback: 'Legato',
}
for (const row of [s, n, e]) recordSchema.parse(row)
for (const invalid of [
  { low: 65 },
  { high: null },
  { comfortableLow: null },
  { comfortableHigh: 65 },
  { comfortableLow: 61 },
  { comfortableLow: 40 },
]) {
  assert.equal(recordSchema.safeParse({ ...n, ...invalid }).success, false)
}
const rows = merge(merge(merge(initial, n), e), s)
const saved = readEntries(rows)
assert.equal(saved.sessions.length, 1)
assert.equal(saved.voiceEntries.length, 1)
assert.equal(voiceHistory(saved).length, 2)
assert.equal(latestRange(saved).date, n.date)
const recent = { ...s, date: '2026-12-01' }
const updated = readEntries(merge(rows, recent))
assert.equal(rangeHistory(updated)[0].id, s.id)
assert.equal(latestRange(updated).high, 63)
assert.equal(latestRange(d).low, d.profile.low)
const text = journalText(n, libraryLinks(saved, tr), tr)
for (const str of [piece.title, s.date, e.title, n.feedback, n.voice]) assert.ok(text.includes(str))
const stage = starterRoutine(true, tr)
const warm = starterRoutine(false, tr)
assert.equal(stage.steps.length, 10)
assert.equal(secondsOf(stage.steps), 480)
assert.equal(starterExercises(tr).length, 14)
assert.equal(recordSchema.safeParse({ ...stage, steps: [] }).success, false)
assert.equal(recordSchema.safeParse({ ...e, seconds: 0 }).success, false)
recordSchema.parse(stage)
recordSchema.parse(warm)
const steps = [step(e), { ...warm.steps[0], seconds: 60 }]
assert.equal(steps[0].source, e.id)
assert.equal(warm.steps[0].source, undefined)
assert.equal(secondsOf(steps), 63)
const r = begin(steps)
assert.equal(advance(r, 99999), r)
const manual = advance({ ...r, anchor: 1000 }, 4500)
assert.deepEqual(manual.elapsed, [3000, 0])
assert.equal(manual.anchor, null)
assert.equal(manual.index, 0)
assert.equal(moveStep(manual, 1).index, 1)
const auto = advance({ ...r, anchor: 1000, auto: true }, 4500)
assert.equal(auto.index, 1)
assert.deepEqual(auto.elapsed, [3000, 500])
const paused = adjust({ ...auto, anchor: null }, 15)
assert.equal(paused.limits[1], 75000)
assert.equal(advance(paused, 69000).elapsed[1], 500)
assert.equal(adjust(paused, -100).limits[1], 1000)
assert.equal(advance(auto, 64000).done, true)
assert.equal(moveStep(paused, 1).done, true)
const a: Clip = {
  kind: 'clip',
  rev: 1,
  id: 'old',
  date: '2026-10-01',
  piece: piece.id,
  session: '',
  notes: '',
  title: 'Take',
  created: 1,
  mime: 'audio/wav',
  size: 1200,
}
const b = { ...a, id: 'new', date: '2026-11-01', mime: 'video/mp4' }
const other = { ...b, id: 'other', piece: d.pieces[1].id, date: '2026-12-01' }
recordSchema.parse(b)
assert.deepEqual(pairFor([other, b, a]), [a, b])
assert.deepEqual(pairFor([other, b]), [b, other])
for (const key of [
  ...prompts.flatMap(([k, t, , v]) => [k, t, v]),
  ...Object.values(noteLabels),
  ...Object.values(linkLabels),
]) {
  assert.ok(key in dict, key)
}
console.log('Vocal journal, range history, links, timers, comparison and translations passed.')
