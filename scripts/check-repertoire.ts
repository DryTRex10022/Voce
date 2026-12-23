import { strict as assert } from 'node:assert'
import { readFileSync, writeFileSync } from 'node:fs'
import { unzipSync, strFromU8 } from 'fflate'
import { recordSchema, type Piece, stages, type Programme, validReference } from '../lib/studio'
import { initial } from './fixtures/studio'
import {
  parseTime,
  timeLabel,
  timing,
  filterPieces,
  defaults,
  distribution,
  familyOf,
} from '../lib/catalogue'
import { documentData, csvData } from '../lib/programme-data'
import { docx, pdf } from '../lib/publish-programme'
import { PDFDocument } from 'pdf-lib'
async function main() {
  const p: Piece = {
    ...(initial[1] as Piece),
    work: 'Die Zauberflöte',
    role: 'Sarastro',
    seconds: 234,
    preparation: { Music: 65, Diction: 40 },
    feedback: 'Private advice',
    period: 'Classical',
    links: {
      forScore: 'forscore://open?title=Hallen',
      YouTube: 'https://youtu.be/example',
      Spotify: 'https://open.spotify.com/track/example',
      'External score': 'https://example.org/score.pdf',
    },
  }
  const song: Piece = {
    ...(initial[2] as Piece),
    title: 'Лесной царь',
    stage: 'Memorized',
    seconds: 330,
    period: 'Romantic',
  }
  const l: Programme = {
    title: 'Камерный вечер & Lieder',
    description: 'Dvořák · Schubert',
    kind: 'programme',
    id: 'evening',
    date: '',
    event: 'Erasmus',
    rev: 0,
    pieces: [p.id, song.id],
    notes: 'Private notes',
  }
  for (const row of [p, song, l]) assert.deepEqual(recordSchema.parse(row), row)
  assert(!validReference('External score', 'javascript:alert(1)'))
  assert(!validReference('Spotify', 'https://spotify.com.example.org/'))
  assert.equal(familyOf(song), 'Lied & Art Song')
  assert.equal(parseTime('3:54'), 234)
  assert.equal(parseTime('3'), 180)
  assert(Number.isNaN(parseTime('5:69')))
  const items = [p, song, initial[3] as Piece]
  assert.deepEqual(timing(items), { total: 564, missing: 1 })
  assert.equal(timeLabel(564), '9:24')
  assert.equal(distribution(items, 'language')[0][1], 3)
  const tr = (s: string) => s
  assert.equal(
    filterPieces(
      items,
      'zauberflote',
      { ...defaults, period: 'Classical', category: 'Aria', length: '3 to 5 min' },
      stages,
      tr,
    )[0].id,
    p.id,
  )
  assert.deepEqual(filterPieces(items, '', { ...defaults, sort: 'Duration', reverse: true }, stages, tr), [
    song,
    p,
    items[2],
  ])
  const doc = documentData([song, p], l, tr)
  const csv = csvData([song, p], l, tr)
  assert(csv.indexOf(song.title) < csv.indexOf(p.title))
  assert(!csv.includes('Private'))
  assert(csvData([song, p], l, tr, true).includes('Private advice'))
  const word = docx(doc)
  const xml = strFromU8(unzipSync(word)['word/document.xml'])
  assert(xml.includes('Камерный вечер &amp; Lieder') && !xml.includes('Private'))
  const fonts = ['Cormorant', 'Inter'].map((s) => readFileSync('public/fonts/' + s + '.ttf'))
  const bytes = await pdf({ ...doc, rows: Array(12).fill(doc.rows).flat() }, fonts)
  const pages = (await PDFDocument.load(bytes)).getPageCount()
  assert(pages > 1)
  if (process.argv.includes('--sample')) {
    writeFileSync('/tmp/voce-export.pdf', bytes)
    writeFileSync('/tmp/voce-export.docx', word)
  }
  console.log(
    'Repertoire, timing, media links, filters, privacy, CSV, DOCX and PDF tests passed.',
    pages,
    'pages',
  )
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
