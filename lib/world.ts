import type { Reader } from './studio'
export const topics = [
  'Opera news',
  'New productions',
  'Premieres',
  'Interviews',
  'Reviews',
  'Professional announcements',
  'Educational opportunities',
] as const
export type Story = {
  title: string
  url: string
  source: string
  date: string
  language: string
  country: string
  topic: (typeof topics)[number]
  keywords: string
}
export const feeds = [
  { source: 'OperaWire', url: 'https://operawire.com/feed/' },
  { source: 'Opera Today', url: 'https://operatoday.com/feed/' },
]
// Independently checked reading list. These links are always labelled separately from feed results.
const picks = [
  [
    '2026-12-10',
    1,
    'en',
    'US',
    'OperaWire',
    'Puccini’s La fanciulla del West returns to the Met in a new staging',
    'https://operawire.com/vida-mikneviciute-headlines-metropolitan-operas-new-la-fanciulla-del-west-production/',
    'New York · Richard Jones · Minnie',
  ],
  [
    '2026-12-10',
    0,
    'de',
    'DE',
    'Musik Heute',
    'Chemnitz verschiebt Wagners Tannhäuser',
    'https://www.musik-heute.de/28138/theater-chemnitz-verschieben-tannhaeuser-produktion/',
    'Wagner · Chemnitz',
  ],
  [
    '2026-12-09',
    2,
    'en',
    'GB',
    'OperaWire',
    'Dublin Jack by Conor Mitchell to premiere in Belfast',
    'https://operawire.com/belfast-ensemble-to-present-dublin-jack/',
    'Contemporary opera · Belfast Ensemble',
  ],
  [
    '2026-11-28',
    4,
    'fr',
    'DE',
    'Forum Opéra',
    'Scarlatti à Cologne, Cain overo Il primo omicidio',
    'https://www.forumopera.com/spectacle/scarlatti-cain-overo-il-primo-omicidio-cologne/',
    'Baroque · Oratorio · Köln',
  ],
  [
    '2026-11-26',
    5,
    'en',
    'DE',
    'OperaWire',
    'Staatsoper Berlin announces Nabucco at the Waldbühne',
    'https://operawire.com/staatsoper-berlin-to-present-nabucco-at-waldbuhne-berlin-with-anna-netrebko-amartuvshin-enkhbat/',
    'Verdi · Berlin',
  ],
  [
    '2026-11-24',
    3,
    'en',
    'US',
    'OperaWire',
    'Bass Matt Boehler on acting, singing and Rossini',
    'https://operawire.com/q-a-bass-matt-boehler-on-transitioning-from-acting-to-singing-rossinis-petite-messe-solennelle/',
    'Bass · Acting · Petite Messe Solennelle',
  ],
  [
    '2026-11-24',
    4,
    'fr',
    'BE',
    'Forum Opéra',
    'Zombie Opera d’Andrea Battistoni à Liège',
    'https://www.forumopera.com/spectacle/battistoni-zombie-opera-liege/',
    'Opéra Royal de Wallonie · Belgium',
  ],
  [
    '2026-11-22',
    6,
    'en',
    '',
    'OperaWire',
    'Queen Sonja Singing Competition announces an applicant webinar',
    'https://operawire.com/queen-sonja-singing-competition-to-host-online-webinar-for-prospective-applicants/',
    'Competition · Auditions · Young artists',
  ],
] as const
export const selections: Story[] = picks.map(
  ([date, i, language, country, source, title, url, keywords]) => ({
    date,
    language,
    country,
    source,
    title,
    url,
    keywords,
    topic: topics[i],
  }),
)
export const preferences: Reader = {
  kind: 'reader',
  id: 'preferences',
  rev: 0,
  language: '',
  country: '',
  topic: '',
  interests: '',
}
export const normalizeText = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
export function identify(value: string) {
  try {
    const u = new URL(value)
    u.hash = ''
    for (const k of [...u.searchParams.keys()])
      if (/^utm_|^(fbclid|gclid)$/i.test(k)) u.searchParams.delete(k)
    return u.href.replace(/\/$/, '')
  } catch {
    return value
  }
}
export function filterStories(list: Story[], p: Reader, query: string) {
  const keys = p.interests
    .split(',')
    .map((k) => normalizeText(k.trim()))
    .filter(Boolean)
  return list.filter((s) => {
    if (
      (p.language && p.language !== s.language) ||
      (p.country && p.country !== s.country) ||
      (p.topic && p.topic !== s.topic)
    )
      return false
    const text = normalizeText([s.title, s.keywords, s.source, s.topic].join(' '))
    return (!keys.length || keys.some((k) => text.includes(k))) && text.includes(normalizeText(query.trim()))
  })
}
const areas: Record<string, RegExp> = {
  DE: /germany|berlin|munich|hamburg|dresden|köln|frankfurt|bavarian|bayreuth/i,
  BE: /belgium|antwerp|brussels|liège|la monnaie|vlaanderen/i,
  FR: /france|paris|lyon|toulouse/i,
  IT: /italy|milan\b|la scala|rome\b|naples|venice|florence|verona/i,
  GB: /london|covent garden|english national opera|belfast|glyndebourne|scotland/i,
  AT: /vienna|wiener|salzburg/i,
  US: /new york|metropolitan opera|the met\b|los angeles|chicago|san francisco|washington|boston/i,
  NL: /amsterdam|dutch national/i,
  ES: /barcelona|madrid|spain/i,
  CH: /zurich|geneva|basel/i,
}
function classify(text: string) {
  const t = normalizeText(text)
  const index = [
    /interview|q\s*&\s*a|entretiens?/,
    /review|critique|rezension/,
    /academy|training|masterclass|course|workshop|scholarship|webinar/,
    /audition|appointment|appoints|competition|job|contract|named|announces.*director/,
    /premiere|urauffuhrung/,
    /new production|new staging|neuinszenierung/,
  ].findIndex((x) => x.test(t))
  return topics[[3, 4, 6, 5, 2, 1][index] ?? 0]
}
function plain(v: string) {
  const entities: Record<string, string> = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' ',
    rsquo: '’',
    lsquo: '‘',
    rdquo: '”',
    ldquo: '“',
    ndash: '–',
    mdash: '—',
  }
  return v
    .slice(0, 8000)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (m, k: string) => {
      if (!k.startsWith('#')) return entities[k] || m
      const n = k[1] === 'x' ? parseInt(k.slice(2), 16) : Number(k.slice(1))
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ''
    })
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}
const field = (s: string, k: string) =>
  plain(s.match(new RegExp('<' + k + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + k + '>', 'i'))?.[1] || '')
function publishedDay(when: string) {
  const iso = when.match(/^\d{4}-\d{2}-\d{2}/)?.[0]
  if (iso && Number.isFinite(Date.parse(iso)) && new Date(iso).toISOString().slice(0, 10) === iso) return iso
  const localDay = when.match(/\d{1,2} [A-Za-z]{3} \d{4}/)?.[0]
  if (localDay && Number.isFinite(Date.parse(localDay + ' 12:00:00 GMT')))
    return new Date(localDay + ' 12:00:00 GMT').toISOString().slice(0, 10)
  return new Date(when).toISOString().slice(0, 10)
}
export function parseFeed(xml: string, source = '', defaultLanguage = '') {
  const list: Story[] = []
  if (xml.length > 3000000 || /<!DOCTYPE/i.test(xml)) return list
  const head = xml.split(/<(?:item|entry)\b/i, 1)[0]
  const publisher = (source || field(head, 'title')).slice(0, 120)
  const language = (
    defaultLanguage ||
    field(head, 'language') ||
    head.match(/xml:lang=["']([^"']+)/)?.[1] ||
    'und'
  )
    .split(/[-_]/)[0]
    .toLowerCase()
    .slice(0, 3)
  for (const m of xml.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi)) {
    const row = m[2],
      title = field(row, 'title').slice(0, 150)
    const link = field(row, 'link') || plain(row.match(/<link\b[^>]*?href=["']([^"']+)/i)?.[1] || '')
    const when = field(row, 'pubDate') || field(row, 'published') || field(row, 'dc:date')
    if (!title || !Number.isFinite(Date.parse(when)) || link.length > 4096) continue
    let url: URL
    try {
      url = new URL(link)
    } catch {
      continue
    }
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) continue
    const keywords = [...row.matchAll(/<category\b[^>]*>([\s\S]*?)<\/category>/gi)]
      .slice(0, 7)
      .map((x) => plain(x[1]))
      .join(' · ')
      .slice(0, 260)
    const text = title + ' ' + keywords
    const country = Object.entries(areas).find(([, re]) => re.test(text))?.[0] || ''
    list.push({
      title,
      url: url.href,
      source: publisher || url.hostname,
      date: publishedDay(when),
      topic: classify(text),
      country,
      language,
      keywords,
    })
    if (list.length === 50) break
  }
  return list
}
