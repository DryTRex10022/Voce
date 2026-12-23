import { z } from 'zod/v4'
import { fold } from './opera'
export const key = z.string().regex(/^[a-zA-Z0-9_-]{1,70}$/)
const label = z.string().trim().min(1).max(240)
const memo = z.string().max(4096)
const translations = z.record(z.string().regex(/^[a-z]{2,3}(-[A-Z]{2})?$/), memo)
const word = z.strictObject({
  text: label,
  normalized: label.optional(),
  ipa: label.optional(),
  translation: translations.optional(),
  lemma: label.optional(),
  grammar: memo.optional(),
  notes: memo.optional(),
  status: z.enum(['draft', 'reviewed', 'approved']).default('draft'),
  variants: z.array(label).optional(),
  stress: label.optional(),
  context: memo.optional(),
  source: memo.optional(),
  standard: label.optional(),
})
export const lineSchema = z.strictObject({
  id: key,
  act: label,
  scene: label,
  number: label,
  speaker: label,
  words: z.array(word).min(1).max(150),
  literal: translations.optional(),
  literary: translations.optional(),
  repeatOf: key.optional(),
})
export type Line = z.output<typeof lineSchema>
export const metadata = z.strictObject({
  opera: key,
  edition: key,
  title: label,
  language: label,
  source: memo.min(1),
  rights: memo.min(1),
  exportable: z.boolean(),
  aliases: z.array(label).optional(),
  roles: z.array(label).optional(),
  analysis: memo.optional(),
  media: z.array(label).optional(),
  demo: z.boolean().optional(),
})
export type Edition = z.output<typeof metadata> & { lines: Line[] }
export type Mark = { learned?: boolean; bookmark?: boolean; note?: string; rev?: number }
export type Marks = Record<string, Mark>
export function searchable(line: Line) {
  return fold(
    [
      line.speaker,
      line.act,
      line.scene,
      line.number,
      line.words.map((w) => w.text).join(' '),
      ...Object.values(line.literal || {}),
      ...Object.values(line.literary || {}),
      ...line.words.flatMap((w) => Object.values(w.translation || {})),
    ].join(' '),
  )
}
export function lineView(
  lines: Line[],
  role: string,
  query: string,
  scene: string,
  marks: Marks,
  bookmarks: boolean,
  context: boolean,
) {
  const q = fold(query)
  const found = lines.filter(
    (l) =>
      (!role || l.speaker === role) &&
      (!scene || scene === l.act + ' / ' + l.scene) &&
      (!bookmarks || marks[l.id]?.bookmark) &&
      (!q || searchable(l).includes(q)),
  )
  if (!context) return found
  const scenes = new Set(found.map((l) => JSON.stringify([l.act, l.scene])))
  return lines.filter((l) => scenes.has(JSON.stringify([l.act, l.scene])))
}
export const excerpt: Edition = {
  opera: 'tosca',
  edition: 'vissi-study',
  title: 'Vissi d’arte · study excerpt',
  language: 'Italian',
  source: 'G. Giacosa & L. Illica, Tosca, Act II (1900). Opening lines, modern punctuation.',
  rights: 'Public domain Italian text. Study excerpt only.',
  exportable: true,
  lines: [
    'Vissi d’arte, vissi d’amore,',
    'non feci mai male ad anima viva!',
    'Con man furtiva',
    'quante miserie conobbi, aiutai.',
  ].map((s, i) => ({
    id: 'vissi-' + (i + 1),
    act: 'II',
    scene: 'Tosca and Scarpia',
    number: 'Vissi d’arte',
    speaker: 'Floria Tosca',
    words: s.split(' ').map((text) => ({ text, status: 'draft' })),
  })),
}
