import { z } from 'zod'
import { recordSchema, audioLimit, scoreLimit, type Entry, type Uploads } from './studio'

export type BackupRow = { entry: Entry; history: Entry[] }
export type RestoreRow = BackupRow & { expected: number }
export const filesForWork = ['photo', 'score', 'ipaPdf', 'document', 'certificate'] as const
export type FileKind = keyof Uploads | 'audio' | 'board'
export type Media = { kind: FileKind; key: string; url: string; name: string; mime: string; size?: number }
type Manifest = { format: 'VOCE'; version: 1; created: string; rows: BackupRow[]; files: Descriptor[] }
type Descriptor = { id: string; size: number; digest: string }
export type Bundle = {
  created: string
  rows: BackupRow[]
  files: Map<string, { blob: Blob; digest: string }>
  legacy: boolean
  skipped: number
}
export const rowId = ({ kind, id }: Entry) => kind + '/' + id
export const fileId = ({ kind, key }: Media) => kind + '/' + key
const magic = 'VOCE-BACKUP-1\n'
const headerSize = magic.length + 10 + 1 + 64 + 1
const maxManifest = 48 * 1024 * 1024
const bad = 'Choose a valid VOCE backup. The file may be incomplete or damaged.'
export const supportedAudio =
  /^(audio\/(ogg|webm|wav|x-wav|wave|mpeg|mp3|aac|mp4|m4a|x-m4a|flac|x-flac)|video\/(webm|mp4|quicktime))$/i
export function maxFile(kind: FileKind) {
  return kind === 'audio'
    ? audioLimit
    : kind === 'board'
      ? 3000000
      : kind === 'photo'
        ? 4 * 1024 * 1024
        : scoreLimit
}
export function mediaFor(e: Entry): Media[] {
  const result: Media[] = []
  if (e.kind === 'piece' || e.kind === 'programme' || e.kind === 'resource') {
    const assets: Partial<Record<keyof Uploads, { name: string; key: string; mime?: string }>> = e
    for (const slot of filesForWork) {
      const asset = assets[slot]
      if (!asset) continue
      const flag = slot === 'ipaPdf' ? 'ipa' : slot
      result.push({
        kind: slot,
        key: asset.key,
        name: asset.name,
        url: '/api/score?' + e.kind + '=' + e.id + '&' + flag + '=1',
        mime:
          slot === 'photo'
            ? asset.mime || 'image/jpeg'
            : slot === 'document' && !/\.pdf$/i.test(asset.name)
              ? 'application/octet-stream'
              : 'application/pdf',
      })
    }
  }
  if (e.kind === 'clip')
    result.push({
      kind: 'audio',
      key: e.id,
      name: e.title,
      url: '/api/audio?id=' + e.id,
      mime: e.mime,
      size: e.size,
    })
  const pictures =
    e.kind === 'yearEdition' ? e.items.flatMap((i) => i.pictures) : 'pictures' in e ? e.pictures : []
  for (const { src } of pictures)
    if (!src.startsWith('art'))
      result.push({
        kind: 'board',
        key: src,
        name: 'photo.jpg',
        url: '/api/character?image=' + src,
        mime: 'image/jpeg',
      })
  return result
}
export function mediaIndex(rows: BackupRow[]) {
  const refs = new Map<string, Media>()
  for (const row of rows)
    for (const e of [row.entry, ...row.history])
      for (const file of mediaFor(e)) {
        const key = fileId(file)
        const other = refs.get(key)
        if (other && other.url !== file.url) throw Error(bad)
        refs.set(key, file)
      }
  return refs
}
function parseEntry(raw: unknown) {
  const parsed = recordSchema.safeParse(raw)
  if (!parsed.success || !parsed.data.rev || parsed.data.rev > 100000 || JSON.stringify(raw).length > 500000)
    throw Error(bad)
  const e = parsed.data
  if (e.kind === 'clip' && (!supportedAudio.test(e.mime) || e.size > audioLimit)) throw Error(bad)
  return e
}
export function validateRows(raw: unknown, legacy = false): BackupRow[] {
  if (!Array.isArray(raw)) throw Error(bad)
  const ids = new Set<string>()
  return raw.map((r) => {
    const entry = parseEntry(r?.entry)
    if (ids.has(rowId(entry)) || !Array.isArray(r.history)) throw Error(bad)
    ids.add(rowId(entry))
    const versioned = entry.kind === 'cv' || entry.kind === 'character'
    const history: Entry[] = r.history.map(parseEntry)
    if (!legacy && history.length !== (versioned ? entry.rev - 1 : 0)) throw Error(bad)
    if (history.some((e, i) => rowId(e) !== rowId(entry) || e.rev !== i + 1)) throw Error(bad)
    return { entry, history }
  })
}
export function snapshot(records: { kind: string; id: string; rev: number; content: string }[]) {
  const rows = new Map<string, BackupRow>()
  const past: Entry[] = []
  for (const r of records) {
    const entry = { ...JSON.parse(r.content), rev: r.rev } as Entry
    if (r.kind === 'cvVersion' || r.kind === 'characterVersion') past.push(entry)
    else rows.set(rowId(entry), { entry, history: [] })
  }
  for (const v of past) rows.get(rowId(v))?.history.push(v)
  const list = [...rows.values()].sort((a, b) => rowId(a.entry).localeCompare(rowId(b.entry)))
  for (const row of list) row.history.sort((a, b) => a.rev - b.rev)
  return list
}
export async function checksum(blob: Blob) {
  const hash = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
  return Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, '0')).join('')
}
async function inspect(file: Media, blob: Blob) {
  if (!blob.size || blob.size > maxFile(file.kind) || (file.size && blob.size !== file.size)) throw Error(bad)
  const sum = await checksum(blob)
  if (file.kind === 'board' && sum !== file.key) throw Error(bad)
  return sum
}
export type Progress = (done: number, count: number) => void
// Keep media in native Blobs. Even on mobile, only the file being hashed needs an ArrayBuffer.
export async function createBundle(
  rows: BackupRow[],
  read: (file: Media) => Promise<Blob>,
  progress?: Progress,
) {
  rows = validateRows(rows)
  const media = mediaIndex(rows)
  const files: Descriptor[] = [],
    payload: Blob[] = []
  progress?.(0, media.size)
  for (const [id, file] of media) {
    const blob = await read(file)
    const digest = await inspect(file, blob)
    payload.push(blob)
    files.push({ id, digest, size: blob.size })
    progress?.(files.length, media.size)
  }
  const manifest: Manifest = { format: 'VOCE', version: 1, created: new Date().toISOString(), rows, files }
  const meta = new Blob([JSON.stringify(manifest)])
  if (meta.size > maxManifest) throw Error('The studio index is too large for one backup.')
  const header = magic + String(meta.size).padStart(10, '0') + '\n' + (await checksum(meta)) + '\n'
  return new Blob([header, meta, ...payload], { type: 'application/octet-stream' })
}
export function legacyBundle(data: unknown): Bundle {
  if (!data || typeof data !== 'object' || !('profile' in data) || !('sessions' in data)) throw Error(bad)
  const all: unknown[] = []
  for (const [key, value] of Object.entries(data)) {
    if (key === 'pieces' && 'allPieces' in data) continue
    for (const r of Array.isArray(value) ? value : [value]) {
      if (!r || typeof r !== 'object' || typeof r.kind !== 'string') throw Error(bad)
      if (r.rev === 0) continue
      all.push({ entry: r, history: [] })
    }
  }
  // The old JSON format had neither uploaded files nor version history.
  const source = validateRows(all, true)
  const rows = source
    .filter((r) => !mediaFor(r.entry).length)
    .map((row) => {
      if (row.entry.kind === 'character' || row.entry.kind === 'cv') row.entry.rev = 1
      return row
    })
  return { created: '', legacy: true, rows, skipped: source.length - rows.length, files: new Map() }
}
export async function openBundle(blob: Blob, progress?: Progress): Promise<Bundle> {
  const header = await blob.slice(0, headerSize).text()
  if (!header.startsWith(magic)) {
    if (blob.size > maxManifest || !header.trimStart().startsWith('{')) throw Error(bad)
    return legacyBundle(JSON.parse(await blob.text()))
  }
  const [_, bytes, digest] = header.split('\n')
  if (!/^\d{10}$/.test(bytes) || Number(bytes) > maxManifest) throw Error(bad)
  let offset = headerSize + Number(bytes)
  const meta = blob.slice(headerSize, offset)
  if ((await checksum(meta)) !== digest) throw Error(bad)
  const manifest = JSON.parse(await meta.text()) as Manifest
  if (manifest.format !== 'VOCE' || manifest.version !== 1 || !Number.isFinite(Date.parse(manifest.created)))
    throw Error(bad)
  const rows = validateRows(manifest.rows)
  const media = mediaIndex(rows)
  const files: Bundle['files'] = new Map()
  if (!Array.isArray(manifest.files) || manifest.files.length !== media.size) throw Error(bad)
  progress?.(0, media.size)
  for (const desc of manifest.files) {
    const ref = media.get(desc.id)
    if (
      !ref ||
      files.has(desc.id) ||
      !Number.isSafeInteger(desc.size) ||
      desc.size <= 0 ||
      offset + desc.size > blob.size
    )
      throw Error(bad)
    const part = blob.slice(offset, offset + desc.size, ref.mime)
    const digest = await inspect(ref, part)
    if (digest !== desc.digest) throw Error(bad)
    files.set(desc.id, { blob: part, digest })
    offset += desc.size
    progress?.(files.size, media.size)
  }
  if (offset !== blob.size) throw Error(bad)
  return { rows, files, created: manifest.created, legacy: false, skipped: 0 }
}
export function planRestore(bundle: Bundle, current: BackupRow[]) {
  const saved = new Map(current.map((r) => [rowId(r.entry), r.entry]))
  const missing: RestoreRow[] = [],
    changed: RestoreRow[] = []
  let unchanged = 0,
    protectedCount = bundle.skipped
  for (const row of bundle.rows) {
    const entry = row.entry
    const old = saved.get(rowId(entry))
    if (!old) missing.push({ ...row, expected: 0 })
    else if (JSON.stringify({ ...entry, rev: 0 }) === JSON.stringify({ ...old, rev: 0 })) unchanged++
    else if (entry.kind === 'yearEdition' || (entry.kind === 'piece' && entry.hidden)) protectedCount++
    else changed.push({ ...row, expected: old.rev })
  }
  return { missing, changed, unchanged, protectedCount }
}
export function validateRestore(raw: unknown): RestoreRow[] {
  const parsed = z
    .array(
      z.object({
        entry: z.unknown(),
        history: z.array(z.unknown()),
        expected: z.number().int().min(0).max(100000),
      }),
    )
    .min(1)
    .max(32)
    .parse(raw)
  const rows = validateRows(parsed)
  return rows.map((row, i) => {
    const expected = parsed[i].expected
    if (expected && (row.entry.kind === 'yearEdition' || (row.entry.kind === 'piece' && row.entry.hidden)))
      throw Error(bad)
    return { ...row, expected }
  })
}
export function recordTitle(entry: Entry) {
  return (
    ('title' in entry && entry.title) ||
    ('name' in entry && entry.name) ||
    ('focus' in entry && entry.focus) ||
    ('date' in entry && entry.date) ||
    entry.id
  )
}
