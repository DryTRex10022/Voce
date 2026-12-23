import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import {
  artPath,
  catalogueTitle,
  operas,
  matching,
  defaults,
  library,
  emptyStudy,
  lookup,
  targetKey,
  toggle,
  connections,
  voices,
} from '../lib/opera'
import { readEntries, recordSchema, merge, type StudyList } from '../lib/studio'
import { initial } from './fixtures/studio'
import dict from '../app/translations.json'
const original = readEntries(initial)
const [boris, flute] = operas
assert.equal(new Set(operas.map((o) => o.id)).size, operas.length)
assert.ok(operas.length >= 30)
for (const o of operas) {
  assert.match(o.id, /^[a-z0-9-]+$/)
  assert.ok(o.roles.length && o.scenes.length && o.links.length >= 3 && o.duration > 0, o.id)
  assert.ok(existsSync('public' + artPath(o.art)), o.id)
  assert.equal(new Set(o.roles.map((r) => r.name)).size, o.roles.length)
  for (const r of o.roles) assert.ok(r.voices.length && r.voices.every((v) => voices.includes(v)), r.name)
  for (const l of o.links) {
    assert.equal(new URL(l.url).protocol, 'https:')
    assert.ok(Object.hasOwn(dict, l.name), l.name)
  }
}
assert.ok(boris.alternate?.length)
assert.notDeepEqual(boris.alternate, boris.scenes)
const find = (query: string, voice = '', role = '') =>
  operas.filter((o) => matching(o, { ...defaults, query, voice, role }, (s) => s)).map((o) => o.id)
assert.deepEqual(find('Vodnik', 'Bass'), ['rusalka'])
assert.deepEqual(find('Varlaam', 'Bass'), [boris.id])
assert.deepEqual(find('Varlaam', 'Tenor'), [])
assert.deepEqual(find('Mozart', 'Bass', 'Sarastro'), [flute.id])
assert.deepEqual(find('Mozart', 'Bass', 'Tamino'), [])
for (const [id, original, english] of [
  ['boris-godunov', 'Борис Годунов', 'Boris Godunov'],
  ['onegin', 'Евгений Онегин', 'Eugene Onegin'],
]) {
  const work = operas.find(o => o.id === id)!
  assert.equal(catalogueTitle(work), english)
  assert.equal(work.title, original)
  assert.deepEqual(find(original), [id])
  assert.deepEqual(find(english), [id])
}
assert.equal(connections(original, boris)[0].piece.id, 'varlaam')
assert.equal(connections(original, flute)[0].piece.id, 'hallen')
const study = {
  ...emptyStudy(boris.id),
  notes: 'Study note',
  sources: [{ name: 'Reference', url: boris.links[0].url }],
  connections: [{ piece: 'varlaam', role: '', omit: true }],
}
assert.equal(
  recordSchema.safeParse({ ...study, sources: [{ name: 'Unsafe', url: 'javascript:alert(1)' }] }).success,
  false,
)
const base = merge(initial, recordSchema.parse(study))
const list: StudyList = { id: 'my-list', kind: 'studyList', rev: 0, title: 'Bass roles', items: [flute.id] }
const k = targetKey(boris.id, 'Varlaam')
const edited = toggle(list, k)
assert.deepEqual(toggle(edited, k), list)
const user = readEntries(merge(base, recordSchema.parse(edited)))
assert.deepEqual(user.studyLists[0].items, [flute.id, k])
assert.deepEqual(lookup(user, boris.id), study)
assert.equal(connections(user, boris).length, 0)
assert.deepEqual(user.pieces, original.pieces)
const custom = recordSchema.parse({ ...emptyStudy('own-test'), work: { ...flute, title: 'Study copy' } })
const works = library(readEntries(merge(base, custom)))
assert.equal(works[operas.length].title, 'Study copy')
assert.equal(library(readEntries(merge(base, custom, true))).length, operas.length)
console.log('Opera catalogue, references, searches, private entries, list and repertoire checks passed.')
