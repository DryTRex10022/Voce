import { getChatGPTUser } from '@/app/chatgpt-auth'
import { respond, fail } from '@/lib/server'
import { authorized, rpc } from '@/lib/mcp'
import { storage } from '@/lib/mcp-storage'

export const dynamic = 'force-dynamic'
export async function POST(request: Request) {
  const user = await getChatGPTUser()
  if (!user || !(await authorized(user.userId))) return fail('Owner authorization required.', 403)
  if (
    request.headers.get('sec-fetch-site') === 'cross-site' ||
    !/^application\/json\b/i.test(request.headers.get('content-type') || '')
  )
    return fail('Expected JSON.', 415)
  if (Number(request.headers.get('content-length')) > 1000000) return fail('Request too large.', 413)
  let payload
  try {
    const text = await request.text()
    if (text.length > 1000000) return fail('Request too large.', 413)
    payload = JSON.parse(text)
  } catch {
    return respond({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400)
  }
  const reply = await rpc(payload, storage(user.userId), new URL(request.url).origin)
  return reply ? respond(reply) : new Response(null, { status: 202 })
}
