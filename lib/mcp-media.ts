import { scoreLimit } from './studio'
export class StudioError extends Error {}
export type FileParam = { download_url: string; file_id: string; mime_type?: string; file_name?: string }
export function trusted(raw: string) {
  let u: URL
  try {
    u = new URL(raw)
  } catch {
    return false
  }
  if (
    u.protocol !== 'https:' ||
    u.port ||
    u.username ||
    u.password ||
    u.hash ||
    u.pathname === '/' ||
    /[\x00-\x20\\]/.test(raw)
  )
    return false
  // Only OpenAI file delivery endpoints. Do not follow redirects, forward credentials, or fetch a user-provided web link.
  if (u.hostname === 'chatgpt.com')
    return /^\/backend-api\/(?:files\/|estuary\/content)/.test(u.pathname) && u.searchParams.has('sig')
  const signed = !!(
    u.searchParams.get('sig') ||
    u.searchParams.get('X-Amz-Signature') ||
    u.searchParams.get('signature')
  )
  return (
    signed &&
    (/^(?:files|sdmntpr[a-z0-9-]*)\.oaiusercontent\.com$/.test(u.hostname) ||
      /^oaisdmntpr[a-z0-9]+\.blob\.core\.windows\.net$/.test(u.hostname) ||
      /^oaisdmntpr[a-z0-9-]+aws\.s3\.[a-z0-9-]+\.amazonaws\.com$/.test(u.hostname))
  )
}
function dimensions(b: Uint8Array) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
  const fits = (w: number, h: number) => w > 0 && h > 0 && w * h <= 32000000 && Math.max(w, h) <= 12000
  if (
    b.length > 56 &&
    [137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82].every((x, i) => b[i] === x) &&
    fits(v.getUint32(16), v.getUint32(20))
  ) {
    let data = false
    for (let p = 8; p + 12 <= b.length; ) {
      const length = v.getUint32(p),
        type = v.getUint32(p + 4)
      p += 12 + length
      if (type === 0x49444154 && length) data = true
      if (type === 0x49454e44 && data && length === 0 && p === b.length) return 'image/png'
    }
  }
  if (b[0] === 255 && b[1] === 216 && b.at(-2) === 255 && b.at(-1) === 217) {
    let ok = false
    for (let i = 2; i + 8 < b.length && b[i] === 255; ) {
      const marker = b[i + 1],
        n = v.getUint16(i + 2)
      if (n < 2 || i + 2 + n > b.length) break
      if ([192, 193, 194].includes(marker) && n >= 8) ok = fits(v.getUint16(i + 7), v.getUint16(i + 5))
      if (marker === 218 && ok) return 'image/jpeg'
      i += 2 + n
    }
  }
}
export async function attachment(input: FileParam, cover: boolean, get: typeof fetch = fetch) {
  if (!trusted(input.download_url))
    throw new StudioError('Choose a ChatGPT attachment with a supported signed download URL. No file saved.')
  const limit = cover ? 4 * 1024 * 1024 : scoreLimit
  const response = await get(input.download_url, {
    redirect: 'manual',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(25000),
  })
  if (
    response.status !== 200 ||
    !response.body ||
    response.redirected ||
    Number(response.headers.get('content-length')) > limit
  )
    throw new StudioError('Attachment unavailable or too large. Select the file again.')
  const chunks: Uint8Array<ArrayBuffer>[] = []
  let size = 0
  const reader = response.body.getReader()
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > limit) {
      await reader.cancel()
      throw new StudioError('Choose a cover up to 4 MiB or a score up to 30 MiB.')
    }
    chunks.push(value as Uint8Array<ArrayBuffer>)
  }
  const blob = new Blob(chunks)
  const mime = cover
    ? dimensions(new Uint8Array(await blob.arrayBuffer()))
    : /^%PDF-\d\.\d/.test(await blob.slice(0, 12).text()) &&
        /startxref\s+\d+\s+%%EOF\s*$/.test(await blob.slice(-2048).text())
      ? 'application/pdf'
      : undefined
  if (
    !mime ||
    [input.mime_type, response.headers.get('content-type')].some(
      (s) => s && !['application/octet-stream', mime].includes(s.split(';')[0].trim().toLowerCase()),
    )
  )
    throw new StudioError('Invalid or mismatched file. Use a JPEG or PNG cover or a PDF score.')
  const ext = mime === 'image/png' ? 'png' : cover ? 'jpg' : 'pdf'
  const stem = (input.file_name || '')
    .split(/[\\/]/)
    .pop()!
    .replace(/\.[^.]+$/, '')
    .replace(/[\x00-\x1f\x7f]/g, '')
    .trim()
    .slice(0, 180)
  return new File([blob], (stem || (cover ? 'Cover' : 'Score')) + '.' + ext, { type: mime })
}
