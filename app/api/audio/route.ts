import {guarded, metadata} from '@/lib/request-checks'
import { env } from 'cloudflare:workers'
import { allowed, fail, identity, objectKey, persist } from '@/lib/server'
import { audioLimit, recordSchema } from '@/lib/studio'
export const dynamic = 'force-dynamic'
export async function POST(request: Request) {
  return guarded(async () => {
    const owner = await identity()
    if (!owner || !allowed(request)) return fail('Please sign in again.', 403)
    if (Number(request.headers.get('content-length')) > audioLimit + 80000)
      return fail('Choose a recording smaller than 50 MB.', 413)
    const body = await request.formData().catch(()=>null)
    if(!body)return fail('Invalid attachment.')
    const audio = body.get('file')
    if (!audio || typeof audio === 'string' || audio.size > audioLimit || !audio.size)
      return fail('Choose a non-empty recording up to 50 MB.')
    const mime = audio.type.split(';')[0]
    if (
      !/^(audio\/(ogg|webm|wav|x-wav|wave|mpeg|mp3|aac|mp4|m4a|x-m4a|flac|x-flac)|video\/(webm|mp4|quicktime))$/i.test(
        mime,
      )
    )
      return fail('Choose audio, MP4, MOV or WebM.')
    const clip=metadata(body.get('clip'))
    if(!clip)return fail('Invalid recording details.')
    const id = crypto.randomUUID()
    const data = recordSchema.safeParse({
      ...clip,
      kind: 'clip',
      rev: 0,
      id,
      size: audio.size,
      mime,
  })
  if (!data.success) return fail('Give the recording a title and date.')
  const key = objectKey(owner, id)
  await env.BUCKET!.put(key, audio.stream(), { httpMetadata: { contentType: mime } })
  try {
    const saved=await persist(owner,data.data)
    if(!saved.ok)await env.BUCKET!.delete(key)
    return saved
  } catch (error) {
    await env.BUCKET!.delete(key)
    throw error
  }
  })
}
export async function GET(request: Request) {
  return guarded(async () => {
    const owner = await identity()
    if (!owner) return fail('Please sign in.', 401)
    const id = new URL(request.url).searchParams.get('id')
    if (!id || !/^[-a-zA-Z0-9_]{1,70}$/.test(id)) return fail('Unknown track.')
    const range = request.headers.get('range')
    const object = await env.BUCKET!.get(objectKey(owner, id), range ? { range: request.headers } : {})
    if (!object) return fail('Recording not found.', 404)
    const headers = new Headers({
      'Cache-Control': 'private, no-store',
      'Accept-Ranges': 'bytes',
      'X-Content-Type-Options': 'nosniff',
      'Content-Type': object.httpMetadata?.contentType || 'audio/mpeg',
  })
  if (object.range && range && 'offset' in object.range) {
    const start = object.range.offset || 0
    const len = object.range.length ?? object.size - start
    headers.set('Content-Range', 'bytes ' + start + '-' + (start + len - 1) + '/' + object.size)
    headers.set('Content-Length', String(len))
    return new Response(object.body, { status: 206, headers })
  }
  headers.set('Content-Length', String(object.size))
  return new Response(object.body, { headers })
  })
}
