import {guarded, metadata} from '@/lib/request-checks'
import { env } from 'cloudflare:workers'
import { identity, allowed, db, fail, respond, persist, objectKey } from '@/lib/server'
import { recordSchema } from '@/lib/studio'
export const dynamic = 'force-dynamic'
const key = (owner: string, hash: string) => objectKey(owner, 'boards/' + hash)
export async function GET(request: Request) {
  return guarded(async () => {
    const owner = await identity()
    if (!owner) return fail('Please sign in.', 401)
    const params = new URL(request.url).searchParams
    const image = params.get('image')
    if (image && /^[a-f0-9]{64}$/.test(image)) {
      const file = await env.BUCKET!.get(key(owner, image))
      if (!file) return fail('File unavailable.', 404)
      return new Response(file.body, {
        headers: {
          'Content-Type': 'image/jpeg',
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'private, no-store',
        },
      })
    }
    const id = params.get('id') || '',
      rev = Number(params.get('rev'))
    if (!/^[A-Za-z0-9_-]{1,70}$/.test(id) || !Number.isSafeInteger(rev) || rev < 1)
      return fail('Invalid revision.')
    const row = await db()
      .prepare('SELECT content,rev FROM entries WHERE owner=? AND kind=? AND id=?')
      .bind(owner, params.get('type') === 'cv' ? 'cvVersion' : 'characterVersion', id + '/' + rev)
      .first<{ content: string; rev: number }>()
    return row ? respond({ ...JSON.parse(row.content), rev: row.rev }) : fail('Revision unavailable.', 404)
  })
}
// Content-addressed images stay available to historical versions and independent productions.
export async function POST(request: Request) {
  return guarded(async () => {
    const owner = await identity()
    if (!owner || !allowed(request)) return fail('Please sign in.', 403)
    if (Number(request.headers.get('content-length')) > 26000000) return fail('Save fewer images at once.', 413)
    const form = await request.formData().catch(()=>null)
    if(!form)return fail('Invalid attachment.')
    const entry = recordSchema.safeParse(metadata(form.get('entry')))
    if (
      !entry.success ||
      (entry.data.kind !== 'character' && entry.data.kind !== 'cv' && entry.data.kind !== 'milestone') ||
      JSON.stringify(entry.data).length > 500000
    )
      return fail('Check the text, dates, range and duration.')
    const files = new Map<string, ArrayBuffer>()
    let size = 0
    for (const { src } of entry.data.pictures) {
      const f = form.get(src)
      if (!f || files.has(src)) continue
      if (typeof f === 'string' || f.size > 3000000 || (size += f.size) > 24000000)
        return fail('Save fewer images at once.', 413)
      const bytes = await f.arrayBuffer()
      const magic = new Uint8Array(bytes)
      if (magic[0] !== 255 || magic[1] !== 216 || magic[2] !== 255) return fail('Choose a different image.')
      const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (b) =>
        b.toString(16).padStart(2, '0'),
      ).join('')
      if (src !== digest) return fail('Choose a different image.')
      files.set(src, bytes)
    }
    for (const [hash, buffer] of files)
      await env.BUCKET!.put(key(owner, hash), buffer, { httpMetadata: { contentType: 'image/jpeg' } })
    return persist(owner, entry.data)
  })
}
