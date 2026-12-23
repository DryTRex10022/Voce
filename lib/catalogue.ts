import type { Piece } from './studio'
export const periods = [
  'Medieval',
  'Renaissance',
  'Baroque',
  'Classical',
  'Romantic',
  '20th century',
  'Contemporary',
  'Other',
]
export function familyOf(p: Piece) {
  if (p.family) return p.family
  if (['Role', 'Aria', 'Recitative', 'Opera scene'].includes(p.category)) return 'Opera'
  if (['Lied', 'Mélodie', 'Art song', 'Romance', 'Song cycle'].includes(p.category)) return 'Lied & Art Song'
  if (['Oratorio', 'Cantata', 'Mass', 'Sacred song', 'Motet'].includes(p.category))
    return 'Oratorio & Sacred Music'
  return 'Other'
}
export function timeLabel(seconds?: number) {
  if (!seconds) return '—'
  const m = Math.floor(seconds / 60)
  return m + ':' + String(seconds % 60).padStart(2, '0')
}
export function parseTime(s: string) {
  if (!s.trim()) return undefined
  const m = /^(\d{1,4})(?::([0-5]\d))?$/.exec(s.trim())
  if (!m) return NaN
  const n = Number(m[1]) * 60 + Number(m[2] || 0)
  return n >= 1 && n <= 86400 ? n : NaN
}
export function timing(pieces: Piece[]) {
  const known = pieces.filter((p) => p.seconds)
  return { total: known.reduce((sum, p) => sum + p.seconds!, 0), missing: pieces.length - known.length }
}
export const facets = ['language', 'composer', 'period', 'category'] as const
export const facetLabel = {
  language: 'Language',
  composer: 'Composer',
  period: 'Historical period',
  category: 'Genre',
}
export function distribution(items: Piece[], key: (typeof facets)[number]) {
  const tally = new Map<string, number>()
  for (const p of items) {
    const value = p[key] || ''
    tally.set(value, (tally.get(value) || 0) + 1)
  }
  return [...tally.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
}
export const defaults = {
  family: '',
  stage: '',
  language: '',
  composer: '',
  category: '',
  period: '',
  length: '',
  sort: '',
  reverse: false,
}
export type Filters = typeof defaults
export const sorts = ['Title', 'Composer', 'Language', 'Historical period', 'Genre', 'Duration', 'Stage']
export const lengths = ['Under 3 min', '3 to 5 min', 'Over 5 min', 'Unknown']
export function fold(s: string) {
  return s
    .toLowerCase()
    .replace(/ё/g, 'е')
    .normalize('NFD')
    .replace(/[\u0300-\u036f’'‘]/g, '')
    .replace(/ß/g, 'ss')
}
export function filterPieces(
  source: Piece[],
  q: string,
  f: Filters,
  stages: string[],
  tr: (s: string) => string,
) {
  const terms = fold(q.trim()).split(/\s+/)
  const items = source.filter((p) => {
    if ((f.family && familyOf(p) !== f.family) || (f.stage && p.stage !== f.stage)) return false
    if (facets.some((k) => f[k] && f[k] !== (p[k] || '—'))) return false
    if (f.length) {
      const n = p.seconds
      const group = !n ? 3 : n < 180 ? 0 : n <= 300 ? 1 : 2
      if (lengths[group] !== f.length) return false
    }
    if (!q.trim()) return true
    const hay = fold(
      [
        p.title,
        p.composer,
        p.language,
        p.category,
        p.notes,
        p.lyrics,
        p.ipa,
        p.feedback,
        p.history,
        p.work,
        p.role,
        p.period,
        p.composed,
        p.musicalKey,
        p.range,
        p.tessitura,
        p.stage,
        tr(p.stage),
        tr(p.category),
        tr(p.period || ''),
        tr(familyOf(p)),
      ].join(' '),
    )
    return terms.every((t) => hay.includes(t))
  })
  const value = (p: Piece) => {
    switch (f.sort) {
      case 'Duration':
        return p.seconds
      case 'Stage':
        return stages.indexOf(p.stage)
      case 'Historical period':
        return p.period ? periods.indexOf(p.period) : undefined
      case 'Genre':
        return tr(p.category)
      case 'Language':
        return p.language
      case 'Composer':
        return p.composer
      default:
        return p.title
    }
  }
  if (f.sort)
    items.sort((a, b) => {
      const x = value(a),
        y = value(b)
      if (x == null || y == null) return Number(x == null) - Number(y == null)
      const cmp =
        typeof x === 'number' && typeof y === 'number'
          ? x - y
          : String(x).localeCompare(String(y), undefined, { sensitivity: 'base' })
      return f.reverse ? -cmp : cmp
    })
  return items
}
