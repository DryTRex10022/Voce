import { initial as fixtureInitial } from './fixtures/studio'
import { strict as assert } from 'node:assert'
import { PDFDocument } from 'pdf-lib'
import sharp from 'sharp'
import { authorized, rpc } from '../lib/mcp'
import { listTools, type Store, callTool } from '../lib/mcp-tools'
import { aiEnabled } from '../lib/ai-availability'
import { trusted, attachment } from '../lib/mcp-media'
import { merge, recordSchema, type Entry } from '../lib/studio'
import { widget } from '../lib/mcp-widget'
import { createBundle, openBundle } from '../lib/backup'
assert(!(await authorized('')))
assert(!(await authorized('unrelated-user')))
const tools = listTools()
assert.equal(tools.length, aiEnabled ? 23 : 21)
assert.equal(tools.filter((t) => t.annotations.readOnlyHint).length, aiEnabled ? 5 : 4)
for (const tool of tools.filter((t) => t.name.startsWith('upload_'))) {
  assert.deepEqual(tool._meta?.['openai/fileParams'], ['file'])
  const field = JSON.parse(JSON.stringify(tool.inputSchema)).properties.file
  assert.deepEqual(field.required, ['download_url', 'file_id'])
  assert.deepEqual(Object.keys(field.properties), ['download_url', 'file_id', 'mime_type', 'file_name'])
}
new Function(widget.split('<script>')[1].split('</script>')[0])
let rows: Entry[] = fixtureInitial.filter((row) => row.kind === 'piece')
  .map(row => ({ ...row, rev: 1 }))
const stored = new Map<string, File>()
const testFile = { file_id: 'fixture', download_url: 'https://files.oaiusercontent.com/fixture?sig=test' }
const png = new Blob([new Uint8Array(await sharp('public/cover-0.webp').png().toBuffer())], {
  type: 'image/png',
})
const jpg = new Blob([new Uint8Array(await sharp('public/cover-0.webp').jpeg().toBuffer())], {
  type: 'image/jpeg',
})
const doc = await PDFDocument.create()
doc.addPage().drawText('Test score')
const pdf = new Blob([new Uint8Array(await doc.save())], { type: 'application/pdf' })
let next = jpg
const store: Store = {
  read: async () => structuredClone(rows),
  write: async (e, f) => {
    assert.equal(e.rev, rows.find((r) => e.kind === r.kind && e.id === r.id)?.rev || 0)
    if (e.kind === 'piece')
      for (const k of ['score', 'photo'] as const) {
        const file = f?.[k]
        if (file) {
          stored.set(k, file)
          e[k] = {
            name: file.name,
            key: k,
            ...(file.type === 'image/png' ? { mime: 'image/png' as const } : {}),
          }
        }
      }
    const saved = recordSchema.parse({ ...e, rev: e.rev + 1 })
    rows = merge(rows, saved)
    return saved
  },
  download: async (_, init) => {
    assert.equal(init?.redirect, 'manual')
    assert.equal(init.credentials, 'omit')
    return new Response(next)
  },
}
const methods = new Set()
async function run(name: string, args: Record<string, unknown>) {
  const out = await callTool(name, args, store)
  methods.add(name)
  return out
}
const rpcRequest = (method: string, params = {}) => rpc({ jsonrpc: '2.0', id: 1, method, params }, store)
assert.match(JSON.stringify(await rpcRequest('server/discover')), /2026-07-28/)
assert.match(JSON.stringify(await rpcRequest('tools/list')), /openai\/fileParams/)
assert.match(JSON.stringify(await rpcRequest('tools/call', { name: 'delete' })), /isError/)
assert.equal((await run('search_repertoire', { query: 'Atlas' })).total, 1)
await assert.rejects(run('add_repertoire', { title: 'Der Atlas' }))
const p = await run('add_repertoire', {
  title: 'Nacht',
  original_text: 'Die Nacht',
  language: 'German',
  youtube_links: ['https://youtu.be/one', 'https://youtu.be/two'],
  historical_context: 'Example',
})
const key = { piece_id: p.id }
assert.equal((await run('get_repertoire', key)).composer, '')
const target = (revision: number) => ({ ...key, revision })
await assert.rejects(
  run('update_repertoire', { ...target(1), original_text: 'Changed', replace_metadata: true }),
)
await run('update_repertoire', { ...target(1), composer: 'Example', preparation_status: 'In study' })
await assert.rejects(run('update_repertoire', { ...target(1), composer: 'old' }))
for (const link of [
  'http://files.oaiusercontent.com/sample?sig=a',
  'https://example.com/image.jpg',
  'https://files.oaiusercontent.com:1234/x?sig=test',
  'https://files.oaiusercontent.com/sample',
])
  assert(!trusted(link))
assert.equal((await attachment(testFile, true, store.download)).type, 'image/jpeg')
next = new Blob(['invalid'])
await assert.rejects(run('upload_cover', { ...target(2), file: testFile }))
next = new Blob([new Uint8Array(4194305)])
await assert.rejects(run('upload_cover', { ...target(2), file: testFile }))
next = png
assert.equal((await run('upload_cover', target(2))).status, 'choose_file')
await run('upload_cover', { ...target(2), file: testFile })
await assert.rejects(run('upload_cover', { ...target(3), file: testFile }))
await assert.rejects(run('upload_score', { ...target(3), file: testFile }))
next = pdf
await run('upload_score', { ...target(3), file: testFile })
assert.equal(stored.get('photo')?.size, png.size)
assert.equal(stored.get('score')?.size, pdf.size)
const bundle = await createBundle(
  rows.map((entry) => ({ entry, history: [] })),
  async (x) => stored.get(x.kind)!,
)
assert.equal((await openBundle(bundle)).files.get('photo/photo')?.blob.type, 'image/png')
const active = rows.find((x) => x.kind === 'piece' && x.id === p.id)
assert(active?.kind === 'piece')
active.ipa = 'Manual'
active.studyText = { ...active.studyText, 'literal-ru': 'Original' }
const res = await run('add_resource', {
  title: 'Sounds',
  subject: 'Music',
  format: 'Book',
  notes: 'Private notes',
})
const resource = rows.find((x) => x.kind === 'resource' && x.id === res.id)
assert(resource?.kind === 'resource')
assert.equal((await run('get_ipa_references', { language: 'German' })).total, 0)
resource.ipaReference = { type: 'Teacher correction', language: 'German', excerpt: 'Approved' }
const refs = JSON.stringify(await run('get_ipa_references', { language: 'German', ...key }))
assert(!refs.includes('Approved') && !refs.includes('Private notes')&&refs.includes('de_sample'))
await assert.rejects(run('save_ipa',{...target(4),ipa:'naxt\nnaxt'}))
await run('save_ipa', { ...target(4), ipa: 'naxt' })
await assert.rejects(run('save_ipa', { ...target(5), ipa: 'replace' }))
await run('save_translation', { ...target(5), word_by_word_ru: 'ночь', literary_ru: 'Ночь' })
const got = await run('get_repertoire', key)
assert.equal(got.ipa, 'Manual')
assert.equal((got.studyText as Record<string, string>)['literal-ru'], 'Original')
assert(!JSON.stringify(got).includes('sig='))
assert.equal(Object.keys(got.drafts as object).length, 3)
const l = await run('create_repertoire_list', { title: 'Test concert', event: 'Concert' })
await run('add_to_repertoire_list', { list_id: l.id, revision: 1, piece_ids: [p.id, p.id] })
const o = await run('add_opera', { title: 'Test opera', composer: 'Example' })
const character = await run('save_character_analysis', {
  opera_id: o.id,
  name: 'Test role',
  analysis: [{ field: 'Biography', text: 'Example' }],
})
const scene = await run('save_scene_analysis', {
  character_id: character.id,
  revision: 1,
  name: 'First scene',
  analysis: [{ field: 'Given circumstances', text: 'Example' }],
})
const context = { character_id: character.id, scene_id: scene.scene_id }
await run('add_director_note', { ...context, revision: 2, note: 'Enter' })
await run('add_conductor_note', { ...context, revision: 3, note: 'Wait' })
const role = rows.find((r) => r.kind === 'character')
assert.equal(role?.scenes[0].fields['Conductor’s notes'], 'Wait')
assert.equal(role?.scenes[0].fields['Director’s notes'], 'Enter')
await run('add_opportunity', { title: 'Audition', category: 'Auditions' })
await run('add_calendar_event', {
  title: 'Concert',
  date: '2027-01-03',
  category: 'Performance',
  piece_ids: [p.id],
})
const savedPiece = rows.find((x) => x.kind === 'piece')!
if (aiEnabled) {
  await run('generation_status', key)
  await run('generate_repertoire', { ...target(savedPiece.rev), action: 'start' })
} else {
  const snapshot = structuredClone(rows)
  for (const name of ['generation_status', 'generate_repertoire']) {
    assert.ok(!tools.some(t => t.name === name))
    await assert.rejects(callTool(name, { ...target(savedPiece.rev), action: 'start' }, {
      ...store,
      read: async () => { throw Error('Disabled tool must refuse before reading data') },
    }), /turned off/)
  }
  await callTool('get_ipa_references', { ...key, language: 'English' }, {
    ...store,
    probe: async () => { throw Error('Reference lookup must not probe the AI provider') },
  })
  assert.deepEqual(rows, snapshot)
}
const monitorSource = [{ name: 'Official fixture', url: 'https://example.org/auditions', status: 'checked' }]
const monitorRow = { title: 'Bass fixture', organization: 'Opera fixture', country: 'Belgium', category: 'Auditions', deadline: '2099-01-30', url: 'https://example.org/bass' }
const checkTime = new Date(Date.now() - 3000).toISOString()
const before = rows.filter(r => r.kind === 'application')
assert.equal((await run('get_career_monitor', {})).revision, 0)
assert.equal((await run('sync_career_monitor', { revision: 0, checked_at: checkTime, listings: [monitorRow], sources: monitorSource })).count, 1)
assert.equal((await run('get_career_monitor', {})).revision, 1)
await assert.rejects(run('sync_career_monitor', { revision: 0, checked_at: checkTime, listings: [], sources: monitorSource }))
const bridge = { title: 'VOCE weekly monitor snapshot', category: 'Auditions' }
assert.equal((await run('add_opportunity', { ...bridge, notes: 'VOCE_MONITOR_V1 read' })).revision, 1)
await assert.rejects(run('add_opportunity', { ...bridge, notes: 'VOCE_MONITOR_V1 ' + JSON.stringify({ revision: 1, checked_at: new Date().toISOString(), listings: [], sources: [{ ...monitorSource[0], status: 'blocked' }] }) }))
assert.equal((await run('add_opportunity', { ...bridge, notes: 'VOCE_MONITOR_V1 ' + JSON.stringify({ revision: 1, checked_at: new Date().toISOString(), listings: [monitorRow, { ...monitorRow, title: 'Expired fixture', deadline: '2000-01-01' }], sources: monitorSource }) })).count, 1)
assert.deepEqual(rows.filter(r => r.kind === 'application'), before)
assert.equal(methods.size, tools.length)
console.log(
  `All ${tools.length} available VOCE tools passed with local fixtures, including media validation, protected drafts, discovery and revision checks.`,
)

import {localDraft,inspectDraft,prepareOpenAIDraft} from '../lib/guided-ipa'
import {reviewableIPADraft} from '../lib/standard'
for(const [language,title,lyrics] of [
 ['German','Wandrers Nachtlied II',`Über allen Gipfeln
Ist Ruh,
In allen Wipfeln
Spürest du
Kaum einen Hauch;
Die Vögelein schweigen im Walde.
Warte nur, balde
Ruhest du auch.`],
 ['French','Clair de lune',`Votre âme est un paysage choisi
Que vont charmant masques et bergamasques
Jouant du luth et dansant et quasi
Tristes sous leurs déguisements fantasques.

Tout en chantant sur le mode mineur
L’amour vainqueur et la vie opportune,
Ils n’ont pas l’air de croire à leur bonheur
Et leur chanson se mêle au clair de lune,

Au calme clair de lune triste et beau,
Qui fait rêver les oiseaux dans les arbres
Et sangloter d’extase les jets d’eau,
Les grands jets d’eau sveltes parmi les marbres.`],
 ['Italian','Caro mio ben',`Caro mio ben,
Credimi almen,
Senza di te
Languisce il cor.

Il tuo fedel
Sospira ognor.
Cessa, crudel,
Tanto rigor!`]
]){
 const ipa=localDraft(language,lyrics)
 assert(reviewableIPADraft(lyrics,ipa),ipa)
 const review=inspectDraft(language,lyrics,ipa)
 assert(review.flat().some(x=>x.reason))
 assert.equal(review.length,lyrics.split('\n').length)
 const item=await run('add_repertoire',{language,title,original_text:lyrics})
 const args={piece_id:item.id,revision:1}
 const refs=await run('get_ipa_references',{language,piece_id:item.id})
 assert.equal(refs.active_version,'1.0')
 await assert.rejects(run('save_ipa',{...args,ipa:ipa.split('\n')[0]}))
 await run('save_ipa',{...args,ipa})
 const saved=rows.find(x=>x.kind==='piece'&&x.id===item.id)
 assert(saved?.kind==='piece')
 assert.equal(saved.lyrics,lyrics)
 assert.equal(saved.drafts?.ipa,ipa)
 assert(!saved.ipa)
 await assert.rejects(run('save_ipa',{...args,revision:2,ipa:ipa+' '}))
 await assert.rejects(prepareOpenAIDraft(language,lyrics,[]),/disabled/)
 console.log(language,review.flat().length,'words',review.filter(l=>l.length).length,'sung lines')
}
