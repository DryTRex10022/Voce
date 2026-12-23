import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'
import { PDFDocument } from 'pdf-lib'
import {
  createBundle,
  openBundle,
  checksum,
  snapshot,
  planRestore,
  validateRows,
  validateRestore,
  mediaIndex,
  fileId,
  type BackupRow,
  type RestoreRow,
} from '../lib/backup'
import { restoreWrites } from '../lib/restore'
import { blankSession, readEntries, type Piece, type Entry, type Clip } from '../lib/studio'
import { initial } from './fixtures/studio'
import { newCV } from '../lib/career'
import { blankMoment, editionOf, newDraft, studioArchive } from '../lib/yearbook'
import { createResource } from '../lib/academy'

const date = '2026-03-10'
const db = new DatabaseSync(':memory:')
db.exec(readFileSync('drizzle/0000_daffy_master_mold.sql', 'utf8'))
function read(owner = 'qa') {
  return snapshot(
    db.prepare('SELECT * FROM entries WHERE owner=?').all(owner) as unknown as Parameters<typeof snapshot>[0],
  )
}
function apply(rows: RestoreRow[], owner = 'qa') {
  db.exec('BEGIN')
  try {
    for (const s of restoreWrites(owner, validateRestore(rows))) db.prepare(s.sql).run(...s.values)
    db.exec('COMMIT')
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}
const photo = new Blob([new Uint8Array(await sharp('public/cover-2.webp').resize(360).jpeg().toBuffer())], {
  type: 'image/jpeg',
})
const src = await checksum(photo)
const doc = await PDFDocument.create()
doc.addPage().drawText('VOCE - isolated restore check')
const pdf = new Blob([new Uint8Array(await doc.save())], { type: 'application/pdf' })
const wav = Buffer.alloc(8044, 128)
wav.write('RIFF', 0)
wav.writeUInt32LE(8036, 4)
wav.write('WAVEfmt ', 8)
wav.writeUInt32LE(16, 16)
wav.writeUInt16LE(1, 20)
wav.writeUInt16LE(1, 22)
wav.writeUInt32LE(8000, 24)
wav.writeUInt32LE(8000, 28)
wav.writeUInt16LE(1, 32)
wav.writeUInt16LE(8, 34)
wav.write('data', 36)
wav.writeUInt32LE(8000, 40)
const audio = new Blob([new Uint8Array(wav)], { type: 'audio/wav' })
const session = {
  ...blankSession(date, 20),
  rev: 1,
  id: 'verify-session',
  focus: 'Restore check · Legato',
  pieces: ['verify-piece'],
}
const piece: Piece = {
  ...(initial[1] as Piece),
  id: 'verify-piece',
  title: 'Restore check · Nacht',
  rev: 2,
  notes: 'Проверка · [naxt]',
  addedOn: date,
  photo: { key: 'test-cover', name: 'night.jpg' },
  score: { key: 'test-score', name: 'Nacht.pdf' },
  ipaPdf: { key: 'test-ipa', name: 'IPA.pdf' },
}
const clip: Clip = {
  kind: 'clip',
  id: 'verify-audio',
  session: session.id,
  piece: piece.id,
  rev: 1,
  title: 'Restore check · audio',
  date,
  created: 1,
  notes: '',
  size: audio.size,
  mime: 'audio/wav',
}
const cv = {
  ...newCV(readEntries(initial), 'de'),
  title: 'Restore check · CV',
  id: 'verify-cv',
  rev: 2,
  pictures: [{ src }],
}
const picture = {
  ...blankMoment(date, 'Photograph'),
  id: 'verify-picture',
  rev: 1,
  title: 'Restore check · Photograph',
  pictures: [{ src, caption: 'Ночь' }],
}
const resource = {
  ...createResource(),
  rev: 1,
  id: 'verify-resource',
  title: 'Restore check · Notes',
  document: { key: 'test-document', name: 'notes.md' },
  certificate: { key: 'test-certificate', name: 'certificate.pdf' },
}
const edition = {
  ...editionOf(newDraft('2026', 'Preview'), studioArchive(readEntries([picture]), date).events, 'en'),
  id: 'verify-edition',
  rev: 1,
}
const example: Entry[] = [piece, clip, session, cv, picture, resource, edition]
const rows: BackupRow[] = example.map((entry) => ({
  entry,
  history: entry.kind === 'cv' ? [{ ...entry, title: 'Earlier version', rev: 1 }] : [],
}))
const files = mediaIndex(rows)
assert.equal(files.size, 7)
const text = new Blob(['Notizen · IPA'], { type: 'application/octet-stream' })
const blobs = new Map([
  ['audio/wav', audio],
  ['application/pdf', pdf],
  ['application/octet-stream', text],
  ['image/jpeg', photo],
])
const bundle = await createBundle(rows, async (f) => blobs.get(f.mime)!)
if (process.env.VOCE_FIXTURE)
  writeFileSync('/tmp/restore-test.voce', new Uint8Array(await bundle.arrayBuffer()))
const checked = await openBundle(bundle)
for (const f of files.values())
  assert.equal(checked.files.get(fileId(f))?.digest, await checksum(blobs.get(f.mime)!))
assert.equal(checked.rows.length, rows.length)
for (const blob of [
  bundle.slice(0, -1),
  new Blob([bundle, 'x']),
  new Blob([bundle.slice(0, 200), 'x', bundle.slice(201)]),
  new Blob([bundle.slice(0, -3), 'xxx']),
  new Blob(['{}']),
]) {
  await assert.rejects(openBundle(blob))
}
assert.throws(() => validateRows([...rows, rows[0]]))
assert.throws(() => validateRows([{ entry: cv, history: [] }]))
assert.throws(() => validateRestore([{ entry: edition, history: [], expected: 1 }]))
const clean = planRestore(checked, read())
assert.equal(clean.missing.length, 7)
apply(clean.missing)
assert.equal(read().length, 7)
assert.equal(read('another').length, 0)
assert.equal(read().find((r) => r.entry.id === cv.id)?.history[0].rev, 1)
assert.equal(planRestore(checked, read()).unchanged, 7)
const alternate = checked.rows.map((r) => ({
  ...r,
  entry: { ...r.entry, ...(r.entry.id === piece.id || r.entry.id === cv.id ? { title: 'Changed' } : {}) },
}))
const changes = planRestore({ ...checked, rows: alternate }, read())
assert.equal(changes.changed.length, 2)
assert.equal(changes.missing.length, 0)
apply(changes.changed)
assert.equal(read().find((r) => r.entry.id === piece.id)?.entry.rev, 3)
assert.equal(read().find((r) => r.entry.id === cv.id)?.history.length, 2)
const extra = { entry: { ...session, id: 'extra' }, history: [], expected: 0 }
assert.throws(() => apply([extra, ...changes.changed]))
assert(!read().some((r) => r.entry.id === 'extra'))
assert.throws(() => apply([{ ...extra, expected: 1 }]))
assert.throws(() => apply(clean.missing))
apply(planRestore(checked, read()).changed)
assert.equal(planRestore(checked, read()).unchanged, 7)
const starter = readEntries([...initial, ...example])
const old = await openBundle(new Blob([JSON.stringify({ ...starter, pieces: undefined })]))
assert(old.legacy && old.skipped === 6)
assert.equal(old.rows[0].entry.id, session.id)
assert.equal(planRestore(old, read()).unchanged, 1)
console.log(
  'Full backup, all file types, private scopes, revision history, damaged archives, legacy JSON, conflict rollback and repeat restore passed.',
)
