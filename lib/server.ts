import { route as standardRoute, current as standardCurrent, standards } from './standard'
import { authorized } from './mcp'
import { env } from 'cloudflare:workers'
import { getChatGPTUser } from '@/app/chatgpt-auth'
import { type Entry, type Profile } from './studio'

export async function identity() {
  const user = await getChatGPTUser()
  if (user?.userId) {
    await db().prepare('CREATE TABLE IF NOT EXISTS studio_blocks (account TEXT PRIMARY KEY)').run()
    if (await db().prepare('SELECT account FROM studio_blocks WHERE account=?').bind(user.userId).first())
      return null
    return user.userId
  }
  if (process.env.NODE_ENV === 'development') return 'local-studio'
  return null
}
export const respond = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { 'Cache-Control': 'private, no-store' } })
export const fail = (message: string, status = 400) => respond({ message }, status)
export const allowed = (r: Request) =>
  r.headers.get('x-voce') === 'studio' && r.headers.get('sec-fetch-site') !== 'cross-site'
export const objectKey = (owner: string, id: string) => 'voce/' + encodeURIComponent(owner) + '/' + id
export const db = () => env.DB!
export async function loadAll(owner: string): Promise<Entry[]> {
  const { results } = await db()
    .prepare('SELECT content, rev FROM entries WHERE owner=? AND kind NOT IN (?,?)')
    .bind(owner, 'characterVersion', 'cvVersion')
    .all<{ content: string; rev: number }>()
  return results.map((r) => ({ ...JSON.parse(r.content), rev: r.rev }))
}
export async function persist(owner: string, entry: Entry, remove = false) {
  const { id, kind, rev } = entry
  const content = JSON.stringify(entry)
  let result
  if (kind === 'character' && remove) return fail('Archive this study instead.')
  if ((kind === 'character' || kind === 'cv') && rev && !remove) {
    // Snapshot the exact revision in the same transaction as the guarded update.
    const database = db()
    const batch = await database.batch([
      database
        .prepare(
          'INSERT INTO entries(owner,kind,id,content,rev) SELECT owner,?,?,content,rev FROM entries WHERE owner=? AND kind=? AND id=? AND rev=?',
        )
        .bind(kind + 'Version', id + '/' + rev, owner, kind, id, rev),
      database
        .prepare('UPDATE entries SET content=?,rev=rev+1 WHERE owner=? AND kind=? AND id=? AND rev=?')
        .bind(content, owner, kind, id, rev),
    ])
    result = batch[1]
  } else if (remove && kind === 'cv') {
    // Remove only this CV's history, with the same revision guard as the document.
    const database = db()
    const deleted = await database.batch([
      database
        .prepare(
          "DELETE FROM entries WHERE owner=? AND kind='cvVersion' AND substr(id,1,?)=? AND EXISTS (SELECT 1 FROM entries WHERE owner=? AND kind='cv' AND id=? AND rev=?)",
        )
        .bind(owner, id.length + 1, id + '/', owner, id, rev),
      database
        .prepare("DELETE FROM entries WHERE owner=? AND kind='cv' AND id=? AND rev=?")
        .bind(owner, id, rev),
    ])
    result = deleted[1]
  } else if (remove)
    result = await db()
      .prepare('DELETE FROM entries WHERE owner=? AND kind=? AND id=? AND rev=?')
      .bind(owner, kind, id, rev)
      .run()
  else if (!rev)
    result = await db()
      .prepare('INSERT OR IGNORE INTO entries (owner,kind,id,content,rev) VALUES (?,?,?,?,1)')
      .bind(owner, kind, id, content)
      .run()
  else
    result = await db()
      .prepare('UPDATE entries SET content=?,rev=rev+1 WHERE owner=? AND kind=? AND id=? AND rev=?')
      .bind(content, owner, kind, id, rev)
      .run()
  if (!result.meta.changes)
    return fail('This item changed on another device. Refresh Voce before editing it again.', 409)
  if (remove && kind === 'clip') await env.BUCKET!.delete(objectKey(owner, id))
  return respond({ ...entry, rev: rev + 1 })
}

import type { Piece, Programme, Resource, Uploads } from './studio'
type Work = Piece | Programme | Resource
type Slot = keyof Uploads
type Assets = Partial<Record<Slot, { key: string; name: string; mime?: 'image/png' }>>
export const slots: Slot[] = ['photo', 'score', 'ipaPdf', 'document', 'certificate']
export function assetKey(owner: string, slot: Slot, key: string) {
  return objectKey(owner, (slot === 'score' ? 'scores' : slot) + '/' + key)
}
export async function savedAssets(owner: string, kind: Work['kind'], id: string): Promise<Assets> {
  const row = await db()
    .prepare('SELECT content FROM entries WHERE owner=? AND kind=? AND id=?')
    .bind(owner, kind, id)
    .first<{ content: string }>()
  if (!row) return {}
  return JSON.parse(row.content)
}
export async function saveWork(owner: string, work: Work, remove = false, uploads: Uploads = {}) {
  if (work.kind === 'piece' && !remove && !work.hidden) {
    const requested = work.regenerateStandard
    delete work.regenerateStandard
    if (
      standardRoute(work.language) &&
      work.lyrics?.trim() &&
      (requested || (!standardCurrent(work) && !work.ipa))
    ) {
      const row = await db()
        .prepare("SELECT content FROM entries WHERE owner=? AND kind='profile' AND id='me'")
        .bind(owner)
        .first<{ content: string }>()
      const { generateStandard } = await import('./standard-engine')
      generateStandard(work, row ? JSON.parse(row.content).dictionEntries : [])
      if (JSON.stringify(work).length > 500000) {
        delete work.standard
        if (requested) return fail('Text too long for a comparison. Split it into sections.')
      }
    }
  }
  const previous = await savedAssets(owner, work.kind, work.id)
  if (work.kind === 'piece' && !(await authorized(owner))) {
    const old = (previous as Partial<Piece>).ai
    if (work.ai && JSON.stringify(work.ai) !== JSON.stringify(old)) return fail('Owner jobs only.', 403)
    work.ai = old
    work.autoStudy = false
  }
  const assets: Assets = work
  const allowedSlots = slots.filter(
    (s) =>
      s === 'photo' ||
      (work.kind === 'piece' && (s === 'score' || s === 'ipaPdf')) ||
      (work.kind === 'resource' && (s === 'document' || s === 'certificate')),
  )
  const fresh: string[] = [],
    stale: string[] = []
  const deleting = remove || (work.kind === 'piece' && work.hidden)
  for (const slot of allowedSlots) {
    if (deleting) {
      delete assets[slot]
    } else if (assets[slot] && !uploads[slot]) {
      if (assets[slot]?.key !== previous[slot]?.key)
        return fail('This attachment changed. Reload and try again.', 409)
      assets[slot] = previous[slot]
    }
  }
  let committed = false
  try {
    for (const slot of allowedSlots) {
      const file = uploads[slot]
      if (file && !deleting) {
        const key = crypto.randomUUID(),
          path = assetKey(owner, slot, key)
        await env.BUCKET!.put(path, file.stream(), {
          httpMetadata: {
            contentType:
              slot === 'photo'
                ? file.type === 'image/png'
                  ? 'image/png'
                  : 'image/jpeg'
                : slot === 'document' && !file.name.toLowerCase().endsWith('.pdf')
                  ? 'application/octet-stream'
                  : 'application/pdf',
          },
        })
        fresh.push(path)
        assets[slot] = {
          ...(slot === 'photo' && file.type === 'image/png' ? { mime: 'image/png' as const } : {}),
          key,
          name: file.name.slice(-255) || (slot === 'photo' ? 'Cover.jpg' : 'Document.pdf'),
        }
      }
      const old = previous[slot]
      if (old && old.key !== assets[slot]?.key) stale.push(assetKey(owner, slot, old.key))
    }
    const response = await persist(owner, work, remove)
    committed = response.ok
    return response
  } finally {
    const cleanup = committed ? stale : fresh
    if (cleanup.length) await env.BUCKET!.delete(cleanup).catch(() => console.warn('Asset cleanup failed'))
  }
}
