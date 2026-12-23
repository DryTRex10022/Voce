import assert from 'node:assert/strict'
import { readEntries, recordSchema, formats, subjects, learningStates } from '../lib/studio'
import { initial } from './fixtures/studio'
import {
  createResource,
  normalize,
  unit,
  lecture,
  referring,
  courseProgress,
  searchBody,
  seek,
  resourceURL,
  destinations,
} from '../lib/academy'
import { selections, topics, preferences, parseFeed, filterStories, identify } from '../lib/world'
import { newEvent } from '../lib/career'
import dict from '../app/translations.json'
const r = createResource('Course')
r.title = 'A study'
r.modules = [unit('First unit'), unit('Second unit')]
r.modules[0].lectures = [{ ...lecture('Legato'), notes: 'A note', assignment: 'Practise', done: true }]
r.modules[1].lectures = [lecture('Wagner')]
r.certificate = { key: 'abcd', name: 'Certificate.pdf' }
const halfway = normalize(r)
assert.equal(halfway.progress, 50)
assert.equal(halfway.status, 'In progress')
assert.equal(courseProgress(r).next?.title, 'Wagner')
assert.equal(courseProgress(r).tasks.length, 1)
assert.match(
  searchBody(r, (s) => s),
  /A note/,
)
recordSchema.parse(halfway)
r.modules[1].lectures[0].done = true
r.modules[0].lectures[0].submitted = true
assert.equal(normalize(r).status, 'Completed')
assert.equal(courseProgress(r).tasks.length, 0)
const book = createResource()
book.title = 'Book'
const target = readEntries(initial).pieces[0]
book.marks.push({
  id: 'm1',
  location: '00:21',
  quote: 'Quote',
  notes: 'Note',
  practice: '',
  links: [
    { kind: 'piece', id: target.id },
    { kind: 'scene', id: 'w', scene: 'intro' },
  ],
})
book.links.push({ kind: 'resource', id: r.id })
book.document = { key: 'sample', name: 'Test.pdf' }
const event = { ...newEvent('2026-12-13'), courseId: r.id, course: r.title, title: 'Lecture' }
const studio = readEntries([
  ...initial,
  recordSchema.parse(book),
  halfway,
  recordSchema.parse(event),
  recordSchema.parse(preferences),
])
assert.equal(studio.appointments[0].courseId, r.id)
assert.equal(studio.resources.length, 2)
assert.equal(referring(studio, { kind: 'piece', id: target.id })[0].marks[0].location, '00:21')
assert.equal(referring(studio, { kind: 'scene', id: 'w', scene: 'outro' }).length, 0)
assert.equal(referring(studio, { kind: 'character', id: 'w' }).length, 1)
assert.equal(referring(studio, { kind: 'resource', id: r.id })[0].item.title, 'Book')
assert.ok(!destinations(studio, r.id).some((x) => x.ref.id === r.id))
assert.match(resourceURL(book, 'document'), /resource=.*&document=1/)
assert.equal(seek('https://youtu.be/example', '1:02:03'), 'https://youtu.be/example?t=3723s')
assert.equal(seek('https://example.org', 'p.52'), '')
assert.equal(recordSchema.safeParse({ ...book, progress: 101 }).success, false)
assert.equal(recordSchema.safeParse({ ...r, url: 'javascript:foo' }).success, false)
const title = 'Interview with a bass in Berlin'
const xml =
  '<rss><channel><title>Arts</title><language>de-DE</language><item><title><![CDATA[' +
  title +
  ']]></title><pubDate>Sat, 12 Dec 2026 23:00:00 -0500</pubDate><link>https://example.org/news?id=1&amp;x=2</link><description>Never copy this</description></item></channel></rss>'
const stories = parseFeed(xml)
assert.equal(stories[0].title, title)
assert.equal(stories[0].url, 'https://example.org/news?id=1&x=2')
assert.equal(stories[0].date, '2026-12-12')
assert(!JSON.stringify(stories).includes('Never copy this'))
assert.equal(
  filterStories(
    stories,
    { ...preferences, topic: 'Interviews', country: 'DE', language: 'de', interests: 'Gluck,bass' },
    'Berlin',
  ).length,
  1,
)
assert.equal(filterStories(stories, { ...preferences, country: 'AT' }, '').length, 0)
assert.equal(parseFeed(xml.replace('https://example.org', 'javascript:')).length, 0)
assert.equal(parseFeed('<!DOCTYPE rss>' + xml).length, 0)
assert.equal(parseFeed(xml.replace(/<pubDate>.*?<\/pubDate>/, '')).length, 0)
const atom =
  '<feed xml:lang="fr"><title>Magazine</title><entry><title>Opéra &amp; musique</title><link href="https://example.org/item"/><published>2026-01-03T11:00:00Z</published></entry></feed>'
assert.equal(parseFeed(atom)[0].title, 'Opéra & musique')
assert.equal(identify('https://example.org/a/?utm_source=test'), 'https://example.org/a')
assert.notEqual(identify('https://example.org/?p=1'), identify('https://example.org/?p=2'))
for (const s of selections) {
  assert.ok(s.url.startsWith('https://') && s.date && s.source)
}
for (const k of [...formats, ...subjects, ...learningStates, ...topics]) assert.ok(k in dict, k)
console.log('Academy records, course progress, bookmarks, links, calendar, RSS, Atom and filters passed.')
