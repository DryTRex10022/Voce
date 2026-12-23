import {
  type BackupRow,
  type Bundle,
  type RestoreRow,
  type Progress,
  fileId,
  mediaIndex,
  openBundle,
  createBundle,
  planRestore,
  validateRows,
} from './backup'

export type Review = { bundle: Bundle; plan: ReturnType<typeof planRestore>; repair: string[] }
const endpoint = '/api/backup'
const requestHeaders = { 'x-voce': 'studio' }
const jsonHeaders = { ...requestHeaders, 'Content-Type': 'application/json' }
export class TransferError extends Error {}
async function checked<T = unknown>(r: Response): Promise<T> {
  if (!r.ok || !r.headers.get('content-type')?.includes('application/json')) {
    const error = (await r.json().catch(() => null)) as { message?: string } | null
    throw new TransferError(
      error?.message || 'Could not reach your studio. Check your connection and try again.',
    )
  }
  return r.json() as Promise<T>
}
export async function saved(signal: AbortSignal): Promise<BackupRow[]> {
  return validateRows(
    await checked(await fetch(endpoint, { headers: requestHeaders, cache: 'no-store', signal })),
  )
}
export async function prepareBackup(signal: AbortSignal, progress: Progress) {
  const rows = await saved(signal)
  const blob = await createBundle(
    rows,
    async (ref) => {
      const res = await fetch(ref.url, { cache: 'no-store', signal })
      if (!res.ok || res.headers.get('content-type')?.split(';')[0] !== ref.mime)
        throw new TransferError('One of your files is unavailable. No backup was created.')
      return res.blob()
    },
    progress,
  )
  const latest = await saved(signal)
  if (JSON.stringify(rows) !== JSON.stringify(latest))
    throw new TransferError('The studio changed during backup. Please create it again.')
  return {
    blob,
    count: rows.length,
    files: mediaIndex(rows).size,
    versions: rows.reduce((n, r) => n + r.history.length, 0),
  }
}
export async function reviewFile(blob: Blob, signal: AbortSignal, progress: Progress): Promise<Review> {
  let bundle: Bundle
  try {
    bundle = await openBundle(blob, (done, total) => {
      signal.throwIfAborted()
      progress(done, total)
    })
  } catch {
    throw new TransferError('Choose a valid VOCE backup. The file may be incomplete or damaged.')
  }
  const rows = await saved(signal)
  const plan = planRestore(bundle, rows)
  const refs = mediaIndex(rows)
  const available = [...bundle.files.keys()].filter((id) => refs.has(id))
  const repair: string[] = []
  for (let i = 0; i < available.length; i += 30) {
    const absent: string[] = await checked(
      await fetch(endpoint + '?check=files', {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify(available.slice(i, i + 30)),
        signal,
      }),
    )
    repair.push(...absent)
  }
  return { bundle, plan, repair }
}
export async function restore(review: Review, rows: RestoreRow[], progress: Progress) {
  const media = mediaIndex(rows.map((r) => (r.expected ? { ...r, history: [] } : r)))
  const all = mediaIndex(review.bundle.rows)
  for (const id of review.repair) {
    const ref = all.get(id)
    if (ref) media.set(id, ref)
  }
  const count = rows.length + media.size
  let done = 0
  progress(done, count)
  for (const ref of media.values()) {
    const file = review.bundle.files.get(fileId(ref))
    if (!file) throw new TransferError('An attachment is missing. Check the backup and try again.')
    const headers = {
      ...requestHeaders,
      'Content-Type': ref.mime,
      'x-media-kind': ref.kind,
      'x-media-key': ref.key,
      'x-media-sha256': file.digest,
    }
    await checked(await fetch(endpoint, { method: 'PUT', headers, body: file.blob }))
    progress(++done, count)
  }
  // Each batch is atomic. If the connection drops, a fresh review safely skips committed records.
  let batch: RestoreRow[] = []
  let statements = 0,
    files = 0,
    bytes = 0
  const commit = async () => {
    if (!batch.length) return
    const result = await checked<{ restored: number }>(
      await fetch(endpoint, { method: 'POST', headers: jsonHeaders, body: JSON.stringify(batch) }),
    )
    if (result.restored !== batch.length)
      throw new TransferError('Restore stopped. Review the current records and try again.')
    done += batch.length
    progress(done, count)
    batch = []
    statements = 0
    files = 0
    bytes = 0
  }
  for (const r of rows) {
    const n = mediaIndex([r]).size,
      size = JSON.stringify(r).length
    if (
      batch.length >= 24 ||
      statements + r.history.length + 2 > 30 ||
      files + n > 30 ||
      bytes + size > 2000000
    )
      await commit()
    batch.push(r)
    statements += 2 + r.history.length
    files += n
    bytes += size
  }
  await commit()
}
