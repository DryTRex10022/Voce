import {guarded, metadata, coverType} from '@/lib/request-checks'
import { env } from 'cloudflare:workers'
import { allowed, fail, identity, saveWork, savedAssets, assetKey, slots } from '@/lib/server'
import { recordSchema, scoreLimit, type Uploads } from '@/lib/studio'
export const dynamic = 'force-dynamic'
export async function POST(request: Request) {
  return guarded(async () => {
    const owner = await identity()
    if (!owner || !allowed(request)) return fail('Please sign in again.', 403)
    if (Number(request.headers.get('content-length')) > 52 * 1024 * 1024)
      return fail('Please upload files over 50 MB combined in separate saves.', 413)
    const body = await request.formData().catch(()=>null)
    if(!body)return fail('Invalid attachment.')
    const parsed = recordSchema.safeParse(metadata(body.get('entry') || body.get('piece')))
    if (
      !parsed.success ||
      JSON.stringify(parsed.data).length > 500000 ||
      !['piece', 'programme', 'resource'].includes(parsed.data.kind)
    )
      return fail('Check the title, text and Drive links.')
    const work = parsed.data
    if (work.kind !== 'programme' && work.kind !== 'resource' && (work.kind !== 'piece' || work.hidden))
      return fail('Invalid piece.')
    const files: Uploads = {}
    for (const slot of slots) {
      const f = body.get(slot) ?? (slot === 'score' ? body.get('file') : null)
      if (!f) continue
      if (typeof f === 'string' || !f.size || (slot !== 'photo' && work.kind === 'programme'))
        return fail('Invalid attachment.')
      if (slot !== 'photo' && (slot === 'document' || slot === 'certificate') !== (work.kind === 'resource'))
        return fail('Invalid attachment.')
      if (slot === 'document' && !f.name.toLowerCase().endsWith('.pdf')) {
        const bytes = new Uint8Array(await f.slice(0, 4).arrayBuffer())
        const text =
          /\.(txt|md)$/i.test(f.name) && !new Uint8Array(await f.slice(0, 2048).arrayBuffer()).includes(0)
        const zipped =
          /\.(docx|epub|odt)$/i.test(f.name) &&
          bytes[0] === 80 &&
          bytes[1] === 75 &&
          bytes[2] === 3 &&
          bytes[3] === 4
        if (f.size > scoreLimit || !(text || zipped)) return fail('Invalid attachment.')
      } else if (slot === 'photo') {
        const mime=coverType(new Uint8Array(await f.slice(0,8).arrayBuffer()))
        if(!mime||f.size>4*1024*1024||mime!==f.type)return fail('Choose a different image.')
      } else if (f.size > scoreLimit || !(await f.slice(0, 1024).text()).includes('%PDF-'))
        return fail('Choose a PDF up to 30 MB.')
      files[slot] = f
    }
    return saveWork(owner, work, false, files)
  })
}
export async function GET(request: Request) {
  return guarded(async () => {
    const owner = await identity()
    if (!owner) return fail('Please sign in.', 401)
    const params = new URL(request.url).searchParams
    const kind = params.has('resource') ? 'resource' : params.has('programme') ? 'programme' : 'piece'
    const slot = params.has('photo')
      ? 'photo'
      : kind === 'resource'
        ? params.has('certificate')
          ? 'certificate'
          : 'document'
        : params.has('ipa')
          ? 'ipaPdf'
          : 'score'
    const asset = (await savedAssets(owner, kind, params.get(kind) || ''))[slot]
    if (!asset) return fail('File not found.', 404)
    const file = await env.BUCKET!.get(assetKey(owner, slot, asset.key))
    if (!file) return fail('File unavailable.', 404)
    const binary = slot === 'document' && file.httpMetadata?.contentType !== 'application/pdf'
    const mode = binary || params.has('download') ? 'attachment' : 'inline'
    const photo = slot === 'photo'
    return new Response(file.body, {
      headers: {
        'Content-Type': photo
          ? asset.mime || 'image/jpeg'
          : binary
            ? 'application/octet-stream'
            : 'application/pdf',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Length': String(file.size),
        'Content-Disposition':
          mode +
          '; filename="' +
          (photo
            ? asset.mime === 'image/png'
              ? 'cover.png'
              : 'cover.jpg'
            : binary
              ? 'document'
              : slot === 'certificate'
                ? 'certificate.pdf'
                : slot === 'document'
                  ? 'document.pdf'
                  : slot === 'score'
                    ? 'score.pdf'
                    : 'ipa.pdf') +
          "\"; filename*=UTF-8''" +
          encodeURIComponent(asset.name).replace(/'/g, '%27'),
      },
  })
  })
}
