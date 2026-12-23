import assert from 'node:assert/strict'
import { unzipSync, strFromU8 } from 'fflate'
import { recordSchema, validPronunciationLink, type Piece } from '../lib/studio'
import { initial } from './fixtures/studio'
import {
  archiveChanges,
  phrases,
  obscure,
  review,
  isDue,
  changeText,
  defaultLang,
  shuffle,
  speechLanguage,
  tokens,
} from '../lib/diction'
import { studySheet } from '../lib/diction-export'
import { writeFileSync } from 'node:fs'
const old = {
  ...(initial[1] as Piece),
  lyrics: 'Ferne Welt\n\nGute Nacht\nFerne Welt',
  ipa: 'ɛ\n\nɡuːtə naxt\nɛ',
  ipaPdf: { name: 'abc.pdf', key: 'test' },
  notes: 'private lesson notes',
}
const piece: Piece = {
  ...old,
  studyText: {
    'literal-ru': 'Мир\n\nСпокойной ночи',
    'literary-ru': 'Далёкий мир',
    'literal-en': 'World',
    'translation-fr': 'Monde lointain',
    'translation-ru': 'Дословный перевод целой строки   ',
    scenes: 'I\n\nII',
    cues: '\n\nMein Freund?',
    phonetics: 'ç & x <script>',
  },
}
const pronunciationURL = 'https://youtu.be/example'
assert.equal(validPronunciationLink(pronunciationURL), true)
for (const url of ['http://youtu.be/x', 'https://youtube.com.example.org/x', 'javascript:alert(1)', 'https://user@youtube.com/x'])
  assert.equal(validPronunciationLink(url), false)
const referenced = recordSchema.parse({ ...piece, pronunciationLinks: [pronunciationURL] })
assert.ok(referenced.kind === 'piece')
assert.deepEqual(referenced.pronunciationLinks, [pronunciationURL])
assert.equal(recordSchema.safeParse({ ...piece, pronunciationLinks: [pronunciationURL, pronunciationURL] }).success, false)
assert.equal(defaultLang(piece, 'fr'), 'fr')
assert.equal(defaultLang(piece, 'en'), 'en')
const lines = phrases(piece, 'ru')
assert.equal(lines[1].literal, 'Спокойной ночи')
assert.equal(lines[1].cue, 'Mein Freund?')
assert.equal(lines[2].scene, 'II')
assert.notEqual(lines[0].key, lines[2].key)
assert.equal(
  phrases({ ...piece, lyrics: 'Test\n' + piece.lyrics }, 'en').find((r) => r.lyrics === 'Gute Nacht')!.key,
  lines[1].key,
)
assert.equal(tokens('l’amore ist schön!').filter((_, i) => i % 2).length, 3)
assert.equal(speechLanguage('German'), 'de')
assert(!obscure('Über Nacht', 2).includes('Nacht'))
assert.equal(obscure('Ветер', 1, true), 'В____')
assert.deepEqual(
  shuffle(lines)
    .map((r) => r.key)
    .sort(),
  lines.map((r) => r.key).sort(),
)
let p = review(piece, lines, '2026-12-31', 'Missing words', 'Gentle', 'Good')
assert.equal(p.recall![lines[0].key].due, '2027-01-01')
p = review(p, lines, '2027-01-01', 'Reorder lines', 'Standard', 'Good')
assert.equal(p.recall![lines[0].key].due, '2027-01-04')
p = review(p, [lines[0]], '2027-01-01', 'Partner cues', 'Standard', 'Again')
assert(isDue(p, lines[0], '2027-01-01'))
assert(!isDue(p, lines[1], '2027-01-01'))
assert.equal(p.attempts?.length, 3)
const changed = archiveChanges(p, { ...p, ipa: 'changed', ...changeText(p, 'literal-ru', 'другой') })
assert.deepEqual(
  changed.revisions?.map((r) => r.field),
  ['ipa', 'literal-ru'],
)
assert.equal(changed.revisions?.[0].text, p.ipa)
assert.deepEqual(changed.ipaPdf, p.ipaPdf)
assert.deepEqual(recordSchema.parse(changed), changed)
assert.equal(recordSchema.safeParse({ ...changed, studyText: { unexpected: 'fail' } }).success, false)
for (const columns of [3, 4, 5]) {
  const sheet = studySheet(piece, 'ru', columns, (s) => s)
  const doc = sheet.docx(),
    html = sheet.html()
  const xml = strFromU8(unzipSync(doc)['word/document.xml'])
  for (const t of [xml, html]) {
    assert(t.includes('Далёкий мир') && t.includes('Спокойной ночи') && t.includes('ɡuːtə naxt'))
    assert.equal(t.includes('Дословный перевод целой строки'), columns !== 4)
    assert(t.includes('&lt;script&gt;') && !t.includes('private lesson notes'))
  }
  assert.equal(xml.split('<w:gridCol ').length - 1, columns)
  if (process.argv.includes('--sample')) writeFileSync('/tmp/diction-' + columns + '.docx', doc)
}
console.log(
  'Diction records, IPA history, original-line alignment, exercises, scheduling and 3/4/5-column exports passed.',
)
