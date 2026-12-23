import { initUsage, reserveRequest, lockMeter, logFailure } from '../lib/study-sql'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { strFromU8, unzipSync } from 'fflate'
import { PDFDocument } from 'pdf-lib'
import { recordSchema, readEntries, type Piece } from '../lib/studio'
import { initial } from './fixtures/studio'
import {
  defaultsAI,
  queue,
  dictionary,
  profileFor,
  original,
  splitWords,
  preview,
  config,
} from '../lib/study-model'
import { alignment, batchFor } from '../lib/study-checks'
import { notebook, formatsAI } from '../lib/study-print'
import { archiveChanges } from '../lib/diction'
const d = readEntries(initial)
const lyrics = process.env.VOCE_ATLAS
  ? readFileSync(process.env.VOCE_ATLAS, 'utf8').trim()
  : 'Der Atlas\n\nDie Stadt'
const p: Piece = { ...d.pieces.find((p) => p.id === 'atlas')!, lyrics }
for (const work of d.pieces) {
  const job = queue(work, 'ru')
  assert.equal(job.todo[0], 'identify')
  assert.equal(job.todo[1], 'source')
  assert(!work.ai)
}
const a = queue(p, 'ru')
const keys = original(p).map((r) => r.key)
assert(keys.length > 1)
assert.equal(new Set(keys).size, keys.length)
a.pending = keys
let count = 0
while (a.pending.length) {
  const batch = batchFor(p, a)
  assert(batch.length > 0 && batch.length <= 5)
  const tokens = batch.map((l) => ({ id: l.id, words: l.tokens.map((original) => ({ original })) }))
  alignment(batch, tokens, true)
  assert.throws(() => alignment(batch, tokens.slice(1), true))
  assert.throws(() =>
    alignment(
      batch,
      tokens.map((l) => ({ ...l, words: [] })),
      true,
    ),
  )
  a.pending = a.pending.slice(batch.length)
  count += batch.length
}
assert.equal(count, keys.length)
assert.deepEqual(splitWords('L’estremo addio…'), ['L’estremo', 'addio'])
assert.deepEqual(splitWords('heil’gen Hallen'), ['heil’gen', 'Hallen'])
const cfg = config.parse({
  ...defaultsAI,
  profiles: [
    {
      id: 'one',
      name: 'German',
      version: 1,
      language: 'Deutsch',
      primary: true,
      rules: { 'Teacher corrections': 'ʃ', 'Approved examples': 'iː' },
    },
    { id: 'two', name: 'French', version: 1, language: 'French', primary: true, rules: { Vowels: 'ø' } },
  ],
})
d.profile = { ...d.profile, ai: cfg }
assert.equal(profileFor(p,d),undefined)
assert.deepEqual(dictionary(d,p,'iː'),[])
const other={...p,language:'English'}
cfg.profiles[0].language='English'
assert.equal(profileFor(other, d)?.id, 'one')
assert.deepEqual(
  dictionary(d, other, 'iː').map((r) => r.rank),
  [0, 2],
)
for (const limit of [0, 901]) assert(!config.safeParse({ ...cfg, limit }).success)
assert.deepEqual(
  dictionary(d, other, 'Elsewhere').map((r) => r.rank),
  [0],
)
const manual = {
  ...p,
  ipa: 'ʃ ɡ ə ʁ ɐ̯',
  studyText: { 'literal-ru': 'Атлас', 'literary-ru': 'Атлант' },
  notes: 'private note',
}
assert(!queue(manual, 'ru').todo.some((s) => ['ipa', 'literary', 'literal'].includes(s)))
assert.equal(archiveChanges(manual, { ...manual, ipa: 'iː' }).revisions?.[0].text, manual.ipa)
const db = new DatabaseSync(':memory:')
db.exec('CREATE TABLE entries (owner TEXT,content TEXT,rev INTEGER)')
db.prepare('INSERT INTO entries VALUES (?,?,?)').run(
  'local',
  JSON.stringify(recordSchema.parse({ ...manual, ai: a })),
  1,
)
const row = db.prepare("SELECT content FROM entries WHERE owner='local'").get()!
const saved = recordSchema.parse(JSON.parse(String(row.content))) as Piece
assert.deepEqual(
  original(saved).map((r) => r.key),
  keys,
)
assert.equal(preview(saved).ipa, manual.ipa)
assert.equal(db.prepare('UPDATE entries SET rev=2 WHERE rev=0').run().changes, 0)
db.exec(initUsage)
db.prepare('INSERT INTO voce_usage(owner,day) VALUES (?,?)').run('owner', 'day')
const lock = db.prepare(lockMeter)
assert.equal(lock.run(90, 'owner', 'day', 1).changes, 1)
assert.equal(lock.run(90, 'owner', 'day', 2).changes, 0)
const reserve = db.prepare(reserveRequest)
assert.equal(reserve.run('owner', 'day', 1, 5).changes, 1)
assert.equal(reserve.run('owner', 'day', 1, 6).changes, 0)
for (let i = 0; i < 12; i++) db.prepare(logFailure).run(String(i), 100, 'owner', 'day')
assert.equal(reserve.run('owner', 'day', 20, 8).changes, 0)
assert.equal(reserve.run('owner', 'day', 20, 101).changes, 1)
assert.equal(reserve.run('someone', 'day', 20, 101).changes, 0)
assert.equal(JSON.parse(String(db.prepare('SELECT errors FROM voce_usage').get()!.errors)).length, 10)
db.prepare('UPDATE voce_usage SET tokens=180000').run()
assert.equal(reserve.run('owner', 'day', 20, 102).changes, 0)
db.close()
const bytes = readFileSync('public/fonts/DejaVuSans.ttf')
for (const parallel of [true, false])
  for (const [i, layers] of formatsAI.entries()) {
    const book = notebook(saved, 'ru', i, parallel, true, 'German')
    const xml = strFromU8(unzipSync(book.docx())['word/document.xml'])
    assert(!xml.includes('private note'))
    assert.equal(xml.includes(manual.ipa), layers.includes(1))
    assert.equal(xml.includes('Атлас'), layers.includes(2))
    assert.equal(xml.includes('Атлант'), layers.includes(3))
    assert.equal(xml.split('<w:gridCol ').length - 1, parallel ? layers.length : 1)
    assert((await PDFDocument.load(await book.pdf(bytes))).getPageCount() > 0)
  }
console.log(
  'Study tests passed for',
  count,
  'lines. Checked word alignment, draft protection, profile selection, SQLite round trip and 24 exports. No external inference.',
)
