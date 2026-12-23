import { identity, respond, fail } from '@/lib/server'
import { feeds, parseFeed, type Story } from '@/lib/world'
export const dynamic = 'force-dynamic'
let cache: { items: Story[]; received: number; failed: string[] } | undefined
async function pull(feed: (typeof feeds)[number]) {
  const response = await fetch(feed.url, {
    redirect: 'manual',
    headers: { Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' },
    signal: AbortSignal.timeout(7200),
  })
  if (!response.ok || !response.body) return []
  const reader = response.body.getReader(),
    decoder = new TextDecoder()
  let xml = '',
    size = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > 3000000) {
      await reader.cancel()
      return []
    }
    xml += decoder.decode(value, { stream: true })
  }
  return parseFeed(xml + decoder.decode(), feed.source, 'en')
}
export async function GET() {
  if (!(await identity())) return fail('Please sign in.', 401)
  if (cache && Date.now() - cache.received < 900000) return respond(cache)
  const batches = await Promise.all(feeds.map((feed) => pull(feed).catch(() => [])))
  const data = {
    items: batches.flat(),
    failed: feeds.filter((_, i) => !batches[i].length).map((f) => f.source),
    received: Date.now(),
  }
  if (!data.failed.length) cache = data
  return respond(data)
}
