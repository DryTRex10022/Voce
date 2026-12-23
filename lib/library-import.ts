import { z } from 'zod/v4'
import { unzipSync, strFromU8 } from 'fflate'
import { key, metadata, lineSchema, type Edition, searchable } from './edition'
import { operas, fold } from './opera'
import { route, valid } from './standard'
const manifest = z.strictObject({
  version: z.literal(1),
  opera: key,
  edition: key,
  demo: z.boolean().optional(),
})
const refs = metadata.pick({ source: true, rights: true, exportable: true })
const info = metadata.pick({ title: true, language: true, aliases: true })
const ipa = z.strictObject({ line: key, word: z.number().int().min(0), ipa: z.string().min(1).max(240) })
const translation = z.strictObject({
  line: key,
  lang: z.string().regex(/^[a-z]{2,3}$/),
  literal: z.string().max(4096).optional(),
  literary: z.string().max(4096).optional(),
})
const schema = z.strictObject({
  manifest,
  metadata: info,
  sources: refs,
  libretto: z.array(lineSchema).min(1).max(16000),
  ipa: z.array(ipa).optional(),
  translations: z.array(translation).optional(),
  analysis: z.string().max(4096).optional(),
  roles: z.array(z.string().trim().min(1).max(240)).optional(),
})
const filename =
  /^(?:(?:manifest|metadata|libretto|ipa|translations|roles|analysis|sources)\.json|media\/[a-zA-Z0-9_-]{1,60}\.(?:jpg|png|webp))$/
const max = 6 * 1024 * 1024
export async function hash(bytes: Uint8Array) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(bytes))), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
}
function unpack(bytes: Uint8Array) {
  let count = 0,
    total = 0
  const names = new Set<string>()
  const files = unzipSync(bytes, {
    filter: (f) => {
      if (
        !filename.test(f.name) ||
        names.has(f.name) ||
        ++count > 32 ||
        ![0, 8].includes(f.compression) ||
        !f.originalSize ||
        f.originalSize > Math.max(1024, 100 * f.size) ||
        (total += f.originalSize) > max ||
        (!f.compression && f.size !== f.originalSize)
      )
        throw Error('Unsafe, duplicate or oversized ZIP entry: ' + f.name.slice(0, 90))
      names.add(f.name)
      return true
    },
  })
  if (count !== Object.keys(files).length) throw Error('ZIP directory mismatch.')
  return files
}
export async function parseArchive(bytes: Uint8Array) {
  if (!bytes.length || bytes.length > max) throw Error('File must be between 1 byte and 6 MiB.')
  let input: unknown
  const media: Record<string, Uint8Array> = {}
  if (bytes[0] === 80 && bytes[1] === 75) {
    const obj: Record<string, unknown> = {}
    for (const [name, b] of Object.entries(unpack(bytes))) {
      if (name.startsWith('media/')) {
        const sig = Array.from(b.slice(0, 12))
          .map((x) => x.toString(16).padStart(2, '0'))
          .join('')
        if (
          !(
            (name.endsWith('.jpg') && sig.startsWith('ffd8ff')) ||
            (name.endsWith('.png') && sig.startsWith('89504e470d0a1a0a')) ||
            (name.endsWith('.webp') && /^52494646........57454250/.test(sig))
          )
        )
          throw Error('Wrong media format: ' + name)
        media[name] = b
      } else obj[name.slice(0, -5)] = JSON.parse(strFromU8(b))
    }
    input = obj
  } else input = JSON.parse(strFromU8(bytes))
  const result = schema.safeParse(input)
  if (!result.success)
    throw Error(
      result.error.issues
        .slice(0, 4)
        .map((x) => x.path.join('.') + ' ' + x.message)
        .join('\n'),
    )
  const a = result.data,
    { version, ...identity } = a.manifest
  const work = operas.find((o) => o.id === identity.opera)
  if (!work || identity.edition === 'vissi-study')
    throw Error('Use an existing opera ID and a new edition key.')
  const lines = new Map<string, Edition['lines'][number]>()
  for (const l of a.libretto) {
    if (
      lines.has(l.id) ||
      l.id === '_resume' ||
      Object.hasOwn(Object.prototype, l.id) ||
      (l.repeatOf && !lines.has(l.repeatOf))
    )
      throw Error('Duplicate, reserved ID or invalid repetition: ' + l.id)
    if (a.roles && !a.roles.includes(l.speaker)) throw Error('Unknown speaker: ' + l.speaker)
    lines.set(l.id, l)
  }
  for (const i of a.ipa || []) {
    const w = lines.get(i.line)?.words[i.word]
    if (!w || w.ipa || w.status === 'approved') throw Error('Unknown or protected IPA target: ' + i.line)
    w.ipa = i.ipa
  }
  for (const t of a.translations || []) {
    const l = lines.get(t.line)
    if (!l) throw Error('Unknown line: ' + t.line)
    for (const k of ['literal', 'literary'] as const)
      if (t[k]) {
        if (l[k]?.[t.lang]) throw Error('Duplicate translation ' + t.line)
        l[k] = { ...l[k], [t.lang]: t[k] }
      }
  }
  const lang = route(a.metadata.language)
  for (const l of lines.values())
    for (const w of l.words) {
      if (w.ipa && lang && !valid(lang, w.ipa)) throw Error('Invalid contextual IPA at ' + l.id)
      if (w.status === 'approved' && w.ipa && (!w.source || !w.standard))
        throw Error('Approved IPA needs source and standard at ' + l.id)
    }
  const meta = metadata.parse({
    ...identity,
    ...a.metadata,
    ...a.sources,
    roles: a.roles,
    analysis: a.analysis,
    media: Object.keys(media).sort(),
  })
  const book: Edition = { ...meta, lines: a.libretto }
  const encoder = new TextEncoder()
  const hashes = await Promise.all(meta.media!.map((k) => hash(media[k])))
  const digest = await hash(encoder.encode(JSON.stringify([book, hashes])))
  const chunks: { body: string; search: string }[] = []
  let buffer: string[] = [],
    terms: string[] = [fold([meta.title, ...(meta.aliases || []), meta.language].join(' '))],
    size = 0
  const flush = () => {
    chunks.push({ body: '[' + buffer.join(',') + ']', search: terms.join('\n') })
    buffer = []
    terms = []
    size = 0
  }
  for (const l of book.lines) {
    const row = JSON.stringify(l),
      term = searchable(l),
      length = encoder.encode(row + term).length + 2
    if (length > 180000) throw Error('Oversized line: ' + l.id)
    if (size + length > 180000) flush()
    buffer.push(row)
    terms.push(term)
    size += length
  }
  flush()
  if (chunks.length > 80 || encoder.encode(JSON.stringify(meta)).length > 90000)
    throw Error('Split into smaller editions.')
  return { digest, book, meta, media, chunks }
}
