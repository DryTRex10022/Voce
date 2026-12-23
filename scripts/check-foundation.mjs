// Run with Node 24 from the checkout root. All fixtures stay in memory.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { recordSchema, blankSession, readEntries, merge } from '../lib/studio.ts'
import { initial } from './fixtures/studio.ts'
const [profile, starter] = initial
const photo = { key: 'art', name: 'cover.jpg' }
const piece = {
  ...starter,
  rev: 8,
  photo,
  score: { key: 'score', name: 'score.pdf' },
  ipaPdf: { key: 'ipa', name: 'ipa.pdf' },
  drive: 'https://drive.google.com/file/d/example/view',
  lyrics: 'Die Stadt',
  ipa: 'diː ʃtat',
  notes: 'Original · Заметки',
}
const list = {
  kind: 'programme',
  id: 'concert',
  title: 'Konzert',
  event: 'Concert',
  date: '',
  notes: '',
  pieces: [piece.id],
  rev: 2,
  photo,
}
const old = [
  profile,
  piece,
  list,
  { ...initial[2], hidden: true, rev: 2 },
  { ...blankSession('2026-12-01'), rev: 1, pieces: [piece.id] },
  { kind: 'day', id: '2026-12-01', tasks: [{ title: 'Üben', minutes: 20, done: false }], rev: 1 },
  { kind: 'goal', id: 'goal', title: 'Learn', done: false, date: '2027-01-01', notes: '', rev: 1 },
  {
    kind: 'clip',
    id: 'clip',
    title: 'Take',
    notes: '',
    date: '2026-12-01',
    created: 1,
    piece: piece.id,
    session: '',
    rev: 1,
    size: 500,
    mime: 'audio/webm',
  },
]
for (const row of old) assert.deepEqual(recordSchema.parse(row), row)
for (const locale of ['en', 'de', 'ru']) {
  const p = recordSchema.parse({
    ...profile,
    rev: 2,
    locale,
    translation: 'it',
    appearance: 'charcoal',
    reducedMotion: true,
  })
  const data = readEntries(merge(old, p))
  assert.equal(data.pieces.length, 1)
  assert.equal(data.profile.locale, locale)
  assert.deepEqual(data.pieces[0], piece)
  assert.deepEqual(data.programmes[0], list)
  assert.equal(data.clips[0].piece, piece.id)
}
assert.equal(recordSchema.safeParse({ ...profile, locale: 'xx' }).success, false)
const dict = JSON.parse(readFileSync('app/translations.json', 'utf8'))
for (const pair of Object.values(dict)) assert.ok(pair.length === 2 && pair.every((s) => s.trim()))
for (const file of readdirSync('app').filter((f) => f.endsWith('.tsx'))) {
  const source = readFileSync('app/' + file, 'utf8')
  for (const match of source.matchAll(/\btr\((['"])(.*?)\1\)/g))
    assert.ok(Object.hasOwn(dict, match[2]), file + ' · ' + match[2])
  assert.doesNotMatch(source, /value=\{tr\(/)
}
console.log('Legacy records, linked assets, language settings and translation keys passed.')
const dashboard = Array.from({length:8},(_,id)=>({id,visible:id!==1})).reverse()
assert.deepEqual(recordSchema.parse({...profile,dashboard}).dashboard,dashboard)
assert(!recordSchema.safeParse({...profile,dashboard:dashboard.map(x=>({...x,visible:false}))}).success)
assert(!recordSchema.safeParse({...profile,dashboard:dashboard.map(x=>({...x,id:1}))}).success)
const settings = {auto:true,free:true,limit:40,retries:1,profiles:[]}
assert(!recordSchema.parse({...profile,ai:settings}).ai.consent)
assert(recordSchema.parse({...profile,ai:{...settings,consent:true}}).ai.consent)
