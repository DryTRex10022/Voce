import { type Piece, type Programme, aspects, references } from './studio'
import { familyOf, timeLabel, timing } from './catalogue'
type Translate = (s: string) => string
const join = (xs: (string | undefined)[]) => xs.filter(Boolean).join('   ·   ')
export function documentData(items: Piece[], l: Programme | undefined, tr: Translate) {
  const { total, missing } = timing(items)
  return {
    title: l?.title || tr('Repertoire'),
    caption: join([l && tr(l.event), l?.date, tr('Pieces') + ' ' + items.length]),
    description: l?.description || '',
    total: join([
      tr(missing ? 'Known duration' : 'Total duration') + '   ' + timeLabel(total),
      missing ? missing + ' ' + tr('untimed') : '',
    ]),
    rows: items.map((p, i) => ({
      title: i + 1 + '.  ' + p.title + (p.seconds ? '    ·    ' + timeLabel(p.seconds) : ''),
      byline: join([p.composer, p.work, p.role]),
      detail: join([p.language, tr(p.category), p.period && tr(p.period), p.composed, p.musicalKey]),
    })),
  }
}
export type ProgrammeDocument = ReturnType<typeof documentData>
export function csvData(items: Piece[], l: Programme | undefined, tr: Translate, personal = false) {
  function quote(value: unknown) {
    const s = String(value ?? '')
    return '"' + (/^\s*[=+@-]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"'
  }
  const doc = documentData(items, l, tr)
  const header = [
    '#',
    'Title',
    'Composer',
    'Work or opera',
    'Character',
    'Composition date',
    'Language',
    'Category',
    'Genre',
    'Historical period',
    'Duration (min:sec)',
    'Seconds',
    'Key',
    'Vocal range',
    'Tessitura',
    'Stage',
    'Target date',
    ...aspects,
    'List name',
    'Event type',
    'Date',
    'Description',
    'Timing',
    ...(personal
      ? [
          'Study notes',
          'Teacher feedback',
          'Study history',
          'Programme notes',
          'Google Drive link',
          'IPA Google Drive link',
          ...references,
        ]
      : []),
  ]
  const rows = items.map((p, i) => [
    i + 1,
    p.title,
    p.composer,
    p.work,
    p.role,
    p.composed,
    p.language,
    tr(familyOf(p)),
    tr(p.category),
    p.period && tr(p.period),
    p.seconds ? timeLabel(p.seconds) : '',
    p.seconds,
    p.musicalKey,
    p.range,
    p.tessitura,
    tr(p.stage),
    p.target,
    ...aspects.map((k) => (p.preparation?.[k] === undefined ? '' : p.preparation[k] + '%')),
    l?.title,
    l && tr(l.event),
    l?.date,
    l?.description,
    doc.total,
    ...(personal
      ? [
          p.notes,
          p.feedback,
          p.history,
          l?.notes,
          p.drive,
          p.ipaDrive,
          ...references.map((k) => p.links?.[k]),
        ]
      : []),
  ])
  return '\uFEFF' + [header.map(tr), ...rows].map((row) => row.map(quote).join(',')).join('\r\n')
}
