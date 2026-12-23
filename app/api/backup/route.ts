import {authorized} from '@/lib/mcp'
import { env } from 'cloudflare:workers'
import { identity, allowed, db, respond, fail, objectKey, assetKey } from '@/lib/server'
import {
  checksum,
  filesForWork,
  maxFile,
  mediaIndex,
  snapshot,
  supportedAudio,
  validateRestore,
  type FileKind,
} from '@/lib/backup'
import { restoreWrites } from '@/lib/restore'
export const dynamic = 'force-dynamic'
function path(owner: string, kind: FileKind, key: string) {
  return kind === 'audio'
    ? objectKey(owner, key)
    : kind === 'board'
      ? objectKey(owner, 'boards/' + key)
      : assetKey(owner, kind, key)
}
export async function GET(request: Request) {
  const owner = await identity()
  if (!owner || !allowed(request) || !(await authorized(owner))) return fail('Please sign in again.', 403)
  const { results } = await db()
    .prepare('SELECT kind,id,rev,content FROM entries WHERE owner=? ORDER BY kind,id')
    .bind(owner)
    .all<{ kind: string; id: string; rev: number; content: string }>()
  return respond(snapshot(results))
}
// Restore immutable objects first. Never overwrite another upload, even in a race.
export async function PUT(request: Request) {
  const owner = await identity()
  if (!owner || !allowed(request) || !(await authorized(owner))) return fail('Please sign in again.', 403)
  const kind = request.headers.get('x-media-kind') as FileKind
  const key = request.headers.get('x-media-key') || ''
  const digest = request.headers.get('x-media-sha256') || ''
  const mime = request.headers.get('content-type') || ''
  const size = Number(request.headers.get('content-length'))
  if (
    ![...filesForWork, 'board', 'audio'].includes(kind) ||
    !/^[a-zA-Z0-9_-]{1,70}$/.test(key) ||
    !/^[a-f0-9]{64}$/.test(digest) ||
    (kind === 'board' && key !== digest) ||
    size > maxFile(kind)
  )
    return fail('Invalid attachment.')
  const location = path(owner, kind, key)
  const bucket = env.BUCKET!
  const old = await bucket.get(location)
  if (old) {
    if (old.size <= maxFile(kind) && (await checksum(await old.blob())) === digest)
      return respond({ ok: true })
    return fail('A file has changed. Check the backup and try again.', 409)
  }
  const blob = await request.blob()
  if (!blob.size || blob.size > maxFile(kind)) return fail('Invalid attachment.')
  const bytes = new Uint8Array(await blob.slice(0, 2048).arrayBuffer())
  const image = kind === 'photo' || kind === 'board'
  if (kind === 'audio') {
    if (!supportedAudio.test(mime)) return fail('Invalid attachment.')
  } else if (image) {
    if (
      !(
        kind === 'photo' &&
        mime === 'image/png' &&
        [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v)
      ) &&
      (mime !== 'image/jpeg' || bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255)
    )
      return fail('Invalid attachment.')
  } else if (kind === 'document' && mime === 'application/octet-stream') {
    const zipped = bytes[0] === 80 && bytes[1] === 75 && bytes[2] === 3 && bytes[3] === 4
    if (!zipped && bytes.includes(0)) return fail('Invalid attachment.')
  } else if (mime !== 'application/pdf' || !new TextDecoder().decode(bytes.slice(0, 1024)).includes('%PDF-'))
    return fail('Invalid attachment.')
  const written = await bucket.put(location, blob, {
    onlyIf: { etagDoesNotMatch: '*' },
    sha256: digest,
    httpMetadata: { contentType: mime },
  })
  return written ? respond({ ok: true }) : fail('A file has changed. Check the backup and try again.', 409)
}
export async function POST(request: Request) {
  const owner = await identity()
  if (!owner || !allowed(request) || !(await authorized(owner))) return fail('Please sign in again.', 403)
  if (Number(request.headers.get('content-length')) > 52 * 1024 * 1024)
    return fail('This backup is too large to restore in one pass.', 413)
  if (new URL(request.url).searchParams.has('check')) {
    const ids = await request.json().catch(() => null)
    if (
      !Array.isArray(ids) ||
      ids.length > 30 ||
      ids.some(
        (id) =>
          typeof id !== 'string' ||
          !/^(audio|board|photo|score|ipaPdf|document|certificate)\/[a-zA-Z0-9_-]{1,70}$/.test(id),
      )
    )
      return fail('Invalid attachment.')
    const missing: string[] = []
    for (let i = 0; i < ids.length; i += 6)
      await Promise.all(
        ids.slice(i, i + 6).map(async (id: string) => {
          const [kind, key] = id.split('/')
          if (!(await env.BUCKET!.head(path(owner, kind as FileKind, key)))) missing.push(id)
        }),
      )
    return respond(missing)
  }
  let rows
  try {
    rows = validateRestore(await request.json())
  } catch {
    return fail('Choose a valid VOCE backup. The file may be incomplete or damaged.')
  }
  const media = [...mediaIndex(rows.map((r) => (r.expected ? { ...r, history: [] } : r))).values()]
  for (let i = 0; i < media.length; i += 6) {
    const present = await Promise.all(
      media.slice(i, i + 6).map(async (file) => {
        const obj = await env.BUCKET!.head(path(owner, file.kind, file.key))
        return (
          !!obj &&
          obj.size > 0 &&
          obj.size <= maxFile(file.kind) &&
          (!file.size || obj.size === file.size) &&
          obj.httpMetadata?.contentType === file.mime
        )
      }),
    )
    if (present.some((ok) => !ok))
      return fail('An attachment is missing. Check the backup and try again.', 409)
  }
  const database = db()
  try {
    await database.batch(restoreWrites(owner, rows).map((w) => database.prepare(w.sql).bind(...w.values)))
  } catch {
    return fail('Restore stopped. Review the current records and try again.', 409)
  }
  return respond({ restored: rows.length })
}
