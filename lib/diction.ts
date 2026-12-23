import { shift, type Piece } from './studio'
export const languages: Record<string, string> = {
  ru: 'Русский',
  en: 'English',
  de: 'Deutsch',
  it: 'Italiano',
  fr: 'Français',
  uk: 'Українська',
}
export const layers = {
  lyrics: 'Original text',
  ipa: 'IPA',
  literal: 'Word by word',
  literary: 'Literary translation',
}
export const notes: Record<string, string> = {
  grammar: 'Grammar',
  phonetics: 'Pronunciation notes',
  stress: 'Word & phrase stress',
  context: 'Historical & poetic context',
  interpretation: 'Interpretation',
}
export const labels: Record<string, string> = {
  ...layers,
  ...notes,
  scenes: 'Scene names',
  cues: 'Partner cues',
  translation: 'Literal translation',
}
export const layerKeys = Object.keys(layers) as (keyof typeof layers)[]
export const modes = [
  'Missing words',
  'Fade text',
  'First letters',
  'Reorder lines',
  'From translation',
  'Repeat phrase',
  'Scene recall',
  'Partner cues',
  'IPA review',
]
export const fieldName = (name: string, lang: string) =>
  ['literal', 'literary', 'translation'].includes(name) ? name + '-' + lang : name
export function value(p: Piece, k: string) {
  return (k === 'lyrics' || k === 'ipa' ? p[k] : p.studyText?.[k]) || ''
}
export function changeText(p: Piece, k: string, text: string): Partial<Piece> {
  if (k === 'lyrics' || k === 'ipa') return { [k]: text }
  const studyText = { ...p.studyText }
  if (text) studyText[k] = text
  else delete studyText[k]
  return { studyText }
}
export function defaultLang(p: Piece, pref = 'ru') {
  const used = Object.keys(languages).filter((l) => value(p, 'literal-' + l) || value(p, 'literary-' + l) || value(p, 'translation-' + l))
  return used.includes(pref) ? pref : used[0] || pref
}
export function archiveChanges(old: Piece | undefined, p: Piece) {
  if (!old) return p
  const fields = ['lyrics', 'ipa', ...Object.keys(old.studyText || {})]
  const changes = fields
    .filter((k) => value(old, k) && value(old, k) !== value(p, k))
    .map((field) => ({ time: Date.now(), field, text: value(old, field) }))
  if (!changes.length) return p
  const count = new Map<string, number>()
  let length = 0
  const revisions = [...changes, ...(p.revisions || [])]
    .filter((r) => {
      if ((count.get(r.field) || 0) >= 5 || length + r.text.length > 100000) return false
      count.set(r.field, (count.get(r.field) || 0) + 1)
      length += r.text.length
      return true
    })
    .slice(0, 80)
  return { ...p, revisions }
}
function key(text: string) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return 'p' + (h >>> 0).toString(36)
}
export function phrases(p: Piece, lang: string) {
  const lines = (k: string) =>
    value(p, fieldName(k, lang))
      .split(/\r?\n/)
      .map((s) => s.trim())
  const [lyrics, ipa, literal, literary, cues, scenes] = [...layerKeys, 'cues', 'scenes'].map(lines)
  const hits = new Map<string, number>()
  let scene = ''
  return Array.from(
    {
      length: Math.max(
        lyrics.length,
        ipa.length,
        literal.length,
        literary.length,
        cues.length,
        scenes.length,
      ),
    },
    (_, i) => {
      const original = lyrics[i] || '',
        h = key(original),
        n = hits.get(h) || 0
      hits.set(h, n + 1)
      if (scenes[i]) scene = scenes[i]
      return {
        key: h + '-' + n,
        line: i + 1,
        lyrics: original,
        ipa: ipa[i] || '',
        literal: literal[i] || '',
        literary: literary[i] || '',
        cue: cues[i] || '',
        scene,
        heading: scenes[i] || '',
      }
    },
  ).filter((r) => r.lyrics || r.ipa || r.literal || r.literary || r.cue || r.heading)
}
export type Phrase = ReturnType<typeof phrases>[number]
export const tokens = (s: string) => s.split(/(\p{L}[\p{L}\p{M}]*(?:[’'-][\p{L}\p{M}]+)*)/u)
export function obscure(s: string, level: number, first = false, offset = 0) {
  const parts = tokens(s)
  let n = 0
  const words = (parts.length - 1) / 2
  return parts
    .map((v, i) => {
      if (i % 2 === 0) return v
      const hide = first || level === 2 || n++ % [3, 2][level] === offset % Math.min(words, [3, 2][level])
      if (!hide) return v
      const prefix = first ? Array.from(v).slice(0, [2, 1, 1][level]).join('') : ''
      return prefix + (level === 2 ? '…' : '_'.repeat(Math.max(1, Array.from(v).length - prefix.length)))
    })
    .join('')
}
export function review(
  p: Piece,
  rows: Phrase[],
  date: string,
  mode: string,
  level: string,
  grade: 'Again' | 'Hard' | 'Good',
): Piece {
  const recall = { ...p.recall }
  for (const row of rows) {
    const next = grade === 'Again' ? 0 : grade === 'Hard' ? 1 : Math.min(6, (recall[row.key]?.level || 0) + 1)
    recall[row.key] = {
      level: next,
      due: shift(date, [0, 1, 3, 7, 14, 30, 60][next]),
      hard: grade !== 'Good',
    }
  }
  const attempt = { date, mode, level, grade, count: rows.length, excerpt: rows[0].lyrics.slice(0, 120) }
  return { ...p, recall, attempts: [attempt, ...(p.attempts || [])].slice(0, 250) }
}
export function shuffle(rows: Phrase[]) {
  const a = rows.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  if (a.length > 1 && a.every((r, i) => r.lyrics === rows[i].lyrics)) a.push(a.shift()!)
  return a
}
export const isDue = (p: Piece, r: Phrase, now: string) => (p.recall?.[r.key]?.due || '') <= now
export function speechLanguage(s: string) {
  const codes: Record<string, string> = {
    german: 'de',
    deutsch: 'de',
    english: 'en',
    italian: 'it',
    italiano: 'it',
    french: 'fr',
    français: 'fr',
    russian: 'ru',
    русский: 'ru',
    ukrainian: 'uk',
    українська: 'uk',
    spanish: 'es',
    czech: 'cs',
    polish: 'pl',
    portuguese: 'pt',
    latin: 'la',
    dutch: 'nl',
    swedish: 'sv',
    hungarian: 'hu',
  }
  const name = s.trim().toLowerCase()
  return codes[name] || (/^[a-z]{2}(-[a-z]{2})?$/.test(name) ? name.slice(0, 2) : '')
}
