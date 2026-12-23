import { speechLanguage } from './diction'
import type { Piece } from './studio'
import { StudyIssue } from './study-openrouter'
function host(code: string) {
  if (!/^[a-z]{2}$/.test(code))
    throw new StudyIssue('Choose the original language before searching.', 0, true)
  return 'https://' + code + '.wikisource.org'
}
export async function wiki(code: string, params: Record<string, string>) {
  const url =
    host(code) +
    '/w/api.php?' +
    new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', ...params })
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'VOCE/1.0 (classical vocal study)',
      },
      redirect: 'manual',
      signal: AbortSignal.timeout(9000),
      cf: { cacheTtl: 86400, cacheEverything: true },
    })
    if (!res.ok) throw Error()
    const r = (await res.json()) as {
      query?: {
        search?: { title: string }[]
        pages?: { ns?:number;title?:string;revisions?: { revid?:number;slots?: { main?: { content?: string } } }[] }[]
      }
    }
    if (!r.query) throw Error()
    return r.query
  } catch {
    throw new StudyIssue('Wikisource unavailable. Retry or supply the sung text.', 12000)
  }
}
export async function candidates(p: Piece, q?: string) {
  const lang = speechLanguage(p.language)
  const title = q || p.ai?.work?.query || p.title.split(/,|…/)[0]
  const data = await wiki(lang, { list: 'search', srsearch: title.slice(0, 180), srlimit: '6', srprop: '' })
  return (data.search || []).map((x) => ({
    title: x.title.slice(0, 300),
    composer: p.composer,
    author: p.ai?.work?.author || '',
    url: host(lang) + '/wiki/' + encodeURIComponent(x.title.replaceAll(' ', '_')),
    edition: '',
    when: new Date().toISOString(),
    verified: false,
    rights: 'Verify edition and rights',
  }))
}
export async function fetchSource(code: string, title: string) {
  const r = await wiki(code, {
    titles: title,
    prop: 'revisions',
    rvprop: 'content',
    rvslots: 'main',
    redirects: '1',
  })
  const raw = r.pages?.[0]?.revisions?.[0]?.slots?.main?.content
  if (!raw) throw new StudyIssue('No readable revision. Open the source or supply the text.', 0, true)
  const parts = [...raw.matchAll(/<poem\b[^>]*>([\s\S]*?)<\/poem>/gi)]
  return (parts.length ? parts.map((m) => m[1]).join('\n\n') : raw)
    .slice(0, 50000)
    .replace(/<!--[\s\S]*?-->|<ref\b[^>]*>[\s\S]*?<\/ref>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\[\[(?:[^\]|]+\|)?([^\]]+)\]\]/g, '$1')
    .replace(/'{2,}/g, '')
    .trim()
}
