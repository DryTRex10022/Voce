import assert from 'node:assert/strict'
import { readEntries, recordSchema, merge } from '../lib/studio'
import { initial } from './fixtures/studio'
import { operas } from '../lib/opera'
import {
  templates,
  verbs,
  profileGroups,
  sceneGroups,
  productionGroups,
  beatFields,
  journalFields,
  newCharacter,
  newScene,
  visuals,
  removeNode,
  picturePath,
  move,
  branch,
  report,
  exportText,
} from '../lib/character'
import dict from '../app/translations.json'
const text = (k: string) => k
const opera = operas[0]
const c = newCharacter(opera, 'Varlaam')
c.fields['Super objective'] = 'Win the room'
c.rev = 1
const s = newScene(c, 'Inn', '1869 · II', 'Frontier')
s.answers[0] = 'A traveller'
s.beats = [
  {
    id: 'one',
    fields: { 'Acting verb': 'Amuse', 'Target character': 'Innkeeper', 'Score page & measures': '12 / 36' },
  },
  { id: 'two', fields: { 'Acting verb': 'Beg', Subtext: 'Stay' } },
]
s.beats = move(s.beats, 1, 0)
assert.equal(s.beats[0].id, 'two')
assert.equal(s.fields['Super objective'], 'Win the room')
c.scenes = [newScene(c, 'Opening'), s]
c.nodes = [
  { id: 'a', name: 'Varlaam', x: 10, y: 15 },
  { id: 'b', name: 'Innkeeper', x: 82, y: 85 },
]
c.edges = [{ id: 'ab', from: 'a', to: 'b', type: 'Conflict', notes: 'Uneasy', power: 'Reversal' }]
assert.deepEqual(removeNode(c, 'a'), { nodes: [c.nodes[1]], edges: [] })
c.pictures = [
  { id: 'i', src: 'art3', caption: 'Sunset' },
  { id: 'ii', src: 'a'.repeat(64), caption: 'Costume' },
]
assert.equal(picturePath('art3'), '/cover-3.webp')
assert.match(picturePath(c.pictures[1].src), /^\/api\/character\?image=/)
assert.ok(
  !recordSchema.safeParse({ ...c, pictures: [{ id: 'bad', src: 'https://example.com', caption: '' }] })
    .success,
)
const prod = branch(c)
prod.title = 'Workshop'
prod.scenes[1].beats[0].fields.Subtext = 'Go'
prod.fields['Stage blocking'] = 'Cross downstage'
prod.pictures[0].caption = 'Dusk'
prod.journal.push({ id: 'j', date: '2026-12-13', fields: { 'Conductor’s notes': 'Wait two bars' } })
assert.equal(prod.parent, c.id)
assert.equal(prod.rev, 0)
assert.equal(c.pictures[0].caption, 'Sunset')
assert.equal(c.scenes[1].beats[0].fields.Subtext, 'Stay')
const globalQuestions = templates.map((v, i) => 'Studio ' + i)
const saved = merge(
  merge(merge(initial, recordSchema.parse(c)), recordSchema.parse(prod)),
  recordSchema.parse({ kind: 'actingTemplate', id: 'six', rev: 0, questions: globalQuestions }),
)
const data = readEntries(saved)
assert.deepEqual(data.pieces, readEntries(initial).pieces)
assert.equal(data.characters.length, 2)
assert.equal(data.actingTemplate?.questions[0], 'Studio 0')
assert.ok(!recordSchema.safeParse({ ...c, answers: ['Only one'] }).success)
assert.match(exportText(c, opera.title, globalQuestions, text, s), /Studio 0/)
c.questions = templates.map((_, i) => 'Role ' + i)
assert.match(exportText(c, opera.title, globalQuestions, text, s), /Role 0/)
s.questions = templates.map((_, i) => 'Custom ' + i)
const scene = exportText(c, opera.title, globalQuestions, text, s)
for (const v of [
  'Scene 2',
  '1869 · II',
  'Custom 0',
  'A traveller',
  'Score page & measures',
  '12 / 36',
  'Amuse',
  'Innkeeper',
  'Stay',
])
  assert.ok(scene.includes(v), v)
assert.ok(!scene.includes('Opening'))
const full = report(prod, globalQuestions, text)
assert.equal(full['Rehearsal 1 · Conductor’s notes'], 'Wait two bars')
assert.equal(full['Stage blocking'], 'Cross downstage')
assert.ok(!report(c, globalQuestions, text)['Stage blocking'])
for (const label of [
  ...templates,
  ...verbs,
  ...[profileGroups, sceneGroups, productionGroups].flatMap((g) => [
    ...Object.keys(g),
    ...Object.values(g).flat(),
  ]),
  ...beatFields,
  ...journalFields,
  ...visuals,
])
  assert.ok(Object.hasOwn(dict, label), label)
console.log(
  'Character studies, production isolation, maps, scene exports, question inheritance, moodboards and translations passed.',
)
