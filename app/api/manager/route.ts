import { env } from 'cloudflare:workers'
import { authorized } from '@/lib/mcp'
import { db, identity, respond, fail, allowed } from '@/lib/server'
import { setup, stmt, content } from '@/lib/edition-storage'
import { parseArchive } from '@/lib/library-import'
import { guarded } from '@/lib/request-checks'
export const dynamic = 'force-dynamic'
type Row = {
  digest: string
  opera: string
  edition: string
  metadata: string
  state: string
  previous: string | null
}
const release = (id: string) => stmt('SELECT * FROM library_releases WHERE digest=?', id).first<Row>()
const live = async (opera: string, edition: string) =>
  (
    await stmt('SELECT digest FROM library_live WHERE opera=? AND edition=?', opera, edition).first<{
      digest: string
    }>()
  )?.digest || null
const asset = (digest: string, name: string) => 'voce-library/' + digest + '/' + name
export async function GET(request: Request) {
  return guarded(async () => {
    const who = await identity()
    if (!who) return fail('Sign in.', 401)
    if (!(await authorized(who))) return fail('Owner only.', 403)
    await setup()
    const params = new URL(request.url).searchParams,
      id = params.get('id')
    if (id) {
      const row = await release(id)
      if (!row) return fail('Unknown release.', 404)
      if (params.has('export')) {
        const file = await env.BUCKET!.get(asset(id, 'original'))
        if (!file) return fail('Archive unavailable.', 404)
        return new Response(file.body, {
          headers: {
            'Cache-Control': 'private, no-store',
            'Content-Type': 'application/octet-stream',
            'Content-Disposition':
              'attachment; filename="voce-' +
              id.slice(0, 8) +
              '.' +
              (file.customMetadata?.format === 'zip' ? 'zip' : 'json') +
              '"',
          },
        })
      }
      return respond(await content(id))
    }
    const history = await db()
      .prepare(
        'SELECT r.*,l.digest AS live FROM library_releases r LEFT JOIN library_live l ON r.opera=l.opera AND r.edition=l.edition ORDER BY created DESC',
      )
      .all<Row>()
    return respond(history.results.map((r) => ({ ...r, metadata: JSON.parse(r.metadata) })))
  })
}
export async function POST(request: Request) {
  return guarded(async () => {
    const who = await identity()
    if (!who) return fail('Sign in.', 401)
    if (!allowed(request) || !(await authorized(who))) return fail('Owner only.', 403)
    const p = new URL(request.url).searchParams,
      action = p.get('action'),
      id = p.get('id') || ''
    await setup()
    if (action === 'preview' || action === 'import') {
      const max = 6 * 1024 * 1024
      if (Number(request.headers.get('content-length')) > max) return fail('6 MiB maximum.', 413)
      const stream = request.body?.getReader()
      if (!stream) return fail('Missing file.')
      const buffer = new Uint8Array(max)
      let total = 0
      while (true) {
        const { done, value } = await stream.read()
        if (done) break
        if (total + value.length > max) {
          await stream.cancel()
          return fail('6 MiB maximum.', 413)
        }
        buffer.set(value, total)
        total += value.length
      }
      const bytes = buffer.subarray(0, total)
      let parsed
      try {
        parsed = await parseArchive(bytes)
      } catch (e) {
        return fail(String((e as Error).message).slice(0, 800))
      }
      const { digest, book, meta, chunks } = parsed
      const duplicate = await release(digest)
      const previous = await live(meta.opera, meta.edition)
      const prior = previous ? (await content(previous)).lines : []
      const old = new Map(prior.map((l) => [l.id, JSON.stringify(l)]))
      const ids = new Set(book.lines.map((l) => l.id))
      const changes = {
        added: book.lines.filter((l) => !old.has(l.id)).length,
        changed: book.lines.filter((l) => old.has(l.id) && old.get(l.id) !== JSON.stringify(l)).length,
        removed: prior.filter((l) => !ids.has(l.id)).length,
      }
      if (action === 'preview' || duplicate)
        return respond({
          digest,
          previous,
          meta,
          duplicate: !!duplicate,
          changes,
          count: book.lines.length,
          sample: book.lines.slice(0, 3),
        })
      if (id !== digest || p.get('base') !== (previous || ''))
        return fail('Preview again. Source or edition changed.', 409)
      for (const [name, body] of Object.entries(parsed.media)) {
        await env.BUCKET!.put(asset(digest, name), body)
      }
      await env.BUCKET!.put(asset(digest, 'original'), bytes, {
        customMetadata: { format: bytes[0] === 80 ? 'zip' : 'json' },
      })
      await db().batch([
        stmt(
          "INSERT INTO library_releases VALUES(?,?,?,?,'Draft',?,?)",
          digest,
          meta.opera,
          meta.edition,
          JSON.stringify(meta),
          Date.now(),
          previous,
        ),
        ...chunks.map((c, i) =>
          stmt('INSERT INTO library_parts VALUES(?,?,?,?)', digest, i, c.body, c.search),
        ),
      ])
      return respond({ digest })
    }
    const row = await release(id)
    if (!row) return fail('Unknown release.', 404)
    const { opera, edition, state, previous } = row
    if (action === 'review' && state === 'Draft' && p.get('rights') === 'verified') {
      const meta = JSON.parse(row.metadata)
      if (meta.demo) return fail('Demonstration editions cannot be published.')
      await stmt("UPDATE library_releases SET state='Reviewed' WHERE digest=? AND state='Draft'", id).run()
      return respond({ ok: true })
    }
    if (p.get('confirm') !== id) return fail('Explicit confirmation required.')
    const current = await live(opera, edition)
    if (action === 'publish' && state === 'Reviewed' && previous === current) {
      const changed = await (
        previous
          ? stmt(
              'UPDATE library_live SET digest=? WHERE opera=? AND edition=? AND digest=?',
              id,
              opera,
              edition,
              previous,
            )
          : stmt('INSERT OR IGNORE INTO library_live VALUES(?,?,?)', opera, edition, id)
      ).run()
      if (!changed.meta.changes) return fail('Edition changed.', 409)
    } else if (action === 'rollback' && current === id) {
      const changed = await (
        previous
          ? stmt(
              'UPDATE library_live SET digest=? WHERE opera=? AND edition=? AND digest=?',
              previous,
              opera,
              edition,
              id,
            )
          : stmt('DELETE FROM library_live WHERE digest=?', id)
      ).run()
      if (!changed.meta.changes) return fail('Edition changed.', 409)
    } else return fail('Invalid transition or newer publication. Refresh history.', 409)
    return respond({ ok: true })
  })
}
