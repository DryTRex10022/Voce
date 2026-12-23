import catalog from './operas.json'
import type { Data, Piece, Study, StudyList } from './studio'
export type Opera = (typeof catalog)[number]
export const voices = [
  'Bass',
  'Bass-baritone',
  'Baritone',
  'Tenor',
  'Countertenor',
  'Contralto',
  'Mezzo-soprano',
  'Soprano',
  'Spoken',
]
export const periods = [
  'Baroque',
  'Classical',
  'Romantic',
  'Late Romantic',
  'Modern',
  'Contemporary',
  'Other',
]
export const operas: Opera[] = catalog
export const artPath = (index: number) =>
  index < 16 && index >= 0
    ? '/tenebris/catalogue.webp'
    : index === 28
      ? '/theatre.webp'
      : '/cover-' + ([12, 10, 7, 6, 0, 2, 4, 11, 8, 9, 1, 5, 0, 3][index - 16] ?? 11) + '.webp'
export function fold(s: string) {
  return s
    .toLowerCase()
    .replace(/ё/g, 'е')
    .normalize('NFD')
    .replace(/[\u0300-\u036f’'‘]/g, '')
    .replace(/ß/g, 'ss')
    .trim()
}
export const targetKey = (id: string, name = '') => id + (name ? '#' + name : '')
export function emptyStudy(id: string): Study {
  return { kind: 'operaStudy', id, rev: 0, notes: '', sources: [], connections: [] }
}
export function catalogueTitle(o?: Opera) {
  return o && o.art !== -1 && o.language === 'Russian' && o.translation?.trim()
    ? o.translation.trim()
    : o?.title ?? ''
}
export function library(data: Data): Opera[] {
  return [
    ...operas,
    ...data.studies.flatMap((s) =>
      s.work && s.id.startsWith('own-') ? [{ ...s.work, id: s.id, art: -1, links: s.sources }] : [],
    ),
  ]
}
export function lookup(data: Data, id: string) {
  return data.studies.find((s) => s.id === id) || emptyStudy(id)
}
export function searchBody(o: Opera, tr: (s: string) => string) {
  return [
    o.composer,
    o.librettist,
    o.translation,
    o.language,
    tr(o.language),
    o.period,
    tr(o.period),
    o.composed,
    o.premiere,
    o.setting,
    ...o.roles.flatMap((r) => [r.name, ...r.voices, ...r.voices.map(tr)]),
    o.plot,
    o.context,
    o.edition,
    ...o.scenes.map((s) => s.act + ' ' + s.summary),
  ].join(' · ')
}
export type Filters = {
  query: string
  composer: string
  language: string
  voice: string
  period: string
  role: string
}
export const defaults: Filters = { query: '', composer: '', language: '', voice: '', period: '', role: '' }
export function matchingRoles(o: Opera, f: Filters) {
  const q = fold(f.query)
  const byName =
    q &&
    o.roles.some((r) => fold(r.name).includes(q)) &&
    !fold([o.title, o.translation, o.composer].join(' ')).includes(q)
  return o.roles.filter(
    (r) =>
      (!f.voice || r.voices.includes(f.voice)) &&
      fold(r.name).includes(fold(f.role)) &&
      (!byName || fold(r.name).includes(q)),
  )
}
export function matching(o: Opera, f: Filters, tr: (s: string) => string) {
  if (
    (f.composer && o.composer !== f.composer) ||
    (f.language && o.language !== f.language) ||
    (f.period && o.period !== f.period)
  )
    return false
  if ((f.voice || f.role) && !matchingRoles(o, f).length) return false
  const q = fold(f.query)
  if (!q) return true
  const all = fold(o.title + ' ' + searchBody(o, tr))
  return q.split(/\s+/).every((t) => all.includes(t))
}
export function toggle(list: StudyList, target: string): StudyList {
  return {
    ...list,
    items: list.items.includes(target) ? list.items.filter((k) => k !== target) : [...list.items, target],
  }
}
export function suggested(piece: Piece, o: Opera) {
  if (piece.id === 'hallen' && o.id === 'magic-flute' && !piece.work) return 'Sarastro'
  if (piece.id === 'varlaam' && o.id === 'boris-godunov' && !piece.work) return 'Varlaam'
  if (!piece.work || ![o.title, o.translation].some((t) => t && fold(t) === fold(piece.work!))) return
  return o.roles.find((r) => r.name.split(' / ').some((n) => fold(n) === fold(piece.role || '')))?.name || ''
}
export function connections(d: Data, o: Opera) {
  const manual = lookup(d, o.id).connections
  return d.pieces.flatMap((p) => {
    const link = manual.find((t) => t.piece === p.id)
    if (link?.omit) return []
    const role = link?.role ?? suggested(p, o)
    return role === undefined ? [] : [{ piece: p, role, automatic: !link }]
  })
}
export function operaUrl(id: string) {
  return '#opera-lab/' + id
}
