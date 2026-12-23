import { strict as assert } from 'node:assert'
import { recordSchema, readEntries, blankSession, total, type Piece, type Programme } from '../lib/studio'
import { initial } from './fixtures/studio'

const legacy = initial.find((row): row is Piece => row.kind === 'piece' && row.id === 'atlas')!
assert.deepEqual(recordSchema.parse(legacy), legacy)
const piece: Piece = {
  ...legacy, lyrics: 'Die Nacht\n\nDer Morgen', ipa: 'di naxt\n\ndeːɐ̯ ˈmɔʁɡn̩',
  studyText: { 'literal-ru': 'артикль | ночь', 'translation-ru': 'Наступила ночь', 'literary-ru': 'Тёмная ночь' },
  pieceWorkspace: {
    priorStage: 'In study',
    metadata: { catalogueNumber: 'D. 957 No. 8', poet: 'Heinrich Heine' },
    checklist: [{ id: 'check-1', title: 'Read original', done: true }],
  },
  workspaceNotes: [{ id: 'note-1', body: 'Phrase', title: 'Note', category: 'Diction', pinned: true, created: 1, updated: 2, lyricLine: 3 }],
  scoreWorkspace: {
    primary: 'upload',
    editions: [{ id: 'link-1', title: 'Edition', url: 'https://example.org/score.pdf' }],
    marks: [{ id: 'mark-1', label: 'Phrase', page: 1, type: 'highlight', asset: 'file-1', region: { x: .1, y: .2, w: .4, h: .08 } }],
  },
  recordingReferences: [{ id: 'ref-1', title: 'Example reference', url: 'https://example.org/recording' }],
  score: { key: 'file-1', name: 'score.pdf' },
  cover: 1,
}
assert.deepEqual(recordSchema.parse(piece), piece)
assert(!recordSchema.safeParse({ ...piece, pieceWorkspace: { checklist: [{id:'repeat',title:'One',done:true},{id:'repeat',title:'Two',done:false}] } }).success)
assert(!recordSchema.safeParse({ ...piece, workspaceNotes: [{ ...piece.workspaceNotes![0], lyricLine: 0 }] }).success)
assert(!recordSchema.safeParse({ ...piece, scoreWorkspace: { editions: [{id:'link-1',title:'Bad',url:'javascript:alert(1)'}] } }).success)
assert(!recordSchema.safeParse({ ...piece, recordingReferences: [{id:'ref-1',title:'Bad',url:'https://owner:password@example.org/'}] }).success)
const programme: Programme = { kind: 'programme', id: 'programme-1', rev: 1, title: 'Lied exam', date: '', event: 'Exam', notes: '', pieces: [piece.id] }
const session = { ...blankSession('2026-12-18', 15), pieces: [piece.id] }
const snapshot = readEntries([piece, programme, session])
assert.equal(snapshot.pieces.filter(p => p.id === piece.id).length, 1)
assert.equal(snapshot.pieces.find(p => p.id === piece.id)?.lyrics, piece.lyrics)
assert.deepEqual(snapshot.programmes[0].pieces, [piece.id])
assert.equal(total(snapshot.sessions), 15)
console.log('Piece workspace: legacy, metadata, notes, independent translations, score marks, recording links, canonical session and list passed.')
