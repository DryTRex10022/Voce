import {route as standardRoute,current as standardCurrent,standards} from './standard'
import type { Piece, Data } from './studio'
import { phrases, value, speechLanguage } from './diction'
import type { StudyAI, Task, Line } from './study-schema'
export * from './study-schema'
export const emptyAI = (target: StudyAI['target'] = 'ru'): StudyAI => ({
  state: 'Completed',
  target,
  attempt: 0,
  message: '',
  todo: [],
  rows: {},
  drafts: [],
})
export const identityKey = (p: Piece) => [p.title, p.composer, p.language].join('|').slice(0, 300)
export const original = (p: Piece) => phrases(p, 'ru').filter((r) => !!r.lyrics)
export const splitWords = (s: string) => s.match(/[\p{L}\p{N}\p{M}]+(?:[’'‐‑-][\p{L}\p{N}\p{M}]+)*/gu) || []
export const matchLanguage = (a: string, b: string) =>
  !!a &&
  !!b &&
  (speechLanguage(a) || a.trim().toLowerCase()) === (speechLanguage(b) || b.trim().toLowerCase())
export function profileFor(p: Piece, d: Data) {
 if(standardRoute(p.language))return undefined
  const all = d.profile.ai?.profiles.filter((x) => matchLanguage(x.language, p.language)) || []
  return all.find((x) => x.id === p.ai?.profile) || all.find((x) => x.primary) || all[0]
}
export function regular(k: Task, lang: string) {
  return k === 'ipa' || k === 'context' ? k : k + '-' + lang
}
export function output(row: Line | undefined, t: Task) {
  if (!row) return ''
  return t === 'literal'
    ? row.words.every((w) => !!w.meaning)
      ? row.words.map((w) => w.meaning).join(' · ')
      : ''
    : t === 'ipa'
      ? row.ipa || ''
      : row.literary || ''
}
export function assembled(p: Piece, t: Task, a = p.ai) {
  if (!a) return ''
  if (t === 'context') return a.context || ''
  const orig = p.lyrics?.split(/\r?\n/) || []
  const saved = value(p, regular(t, a.target)).split(/\r?\n/)
  const out = orig.map((_, i) => saved[i] || '')
  for (const r of original(p)) {
    const row = a.rows[r.key]
    if (row?.original === r.lyrics && output(row, t) && (!a.changed?.[t] || a.changed[t]?.includes(r.key)))
      out[r.line - 1] = output(row, t)
  }
  return out.join('\n')
}
export function preview(p: Piece) {
  const a = p.ai
  if (!a) return p
  const studyText = { ...p.studyText }
  for (const t of ['literal', 'literary', 'context'] as const)
    if (a.drafts.includes(t)) studyText[regular(t, a.target)] = assembled(p, t)
  return { ...p, studyText, ipa: !standardRoute(p.language)&&a.drafts.includes('ipa') ? assembled(p, 'ipa') : p.ipa }
}
export const main: Task[] = [
  'identify',
  'source',
  'references',
  'ipa',
  'literal',
  'literary',
  'context',
  'validate',
]
export function queue(
  p: Piece,
  lang: StudyAI['target'],
  want: Task[] = main,
  missing = true,
  selection?: string[],
  automatic = false,
) {
  const a: StudyAI = structuredClone(p.ai || emptyAI(lang))
  if (lang !== a.target) {
    if (a.drafts.some((x) => x === 'literal' || x === 'literary'))
      throw Error('Review the pending translations before switching language.')
    for (const r of Object.values(a.rows)) {
      delete r.literary
      for (const w of r.words) {
        delete w.meaning
        delete w.grammar
      }
    }
    a.target = lang
  }
  const keys = original(p)
  const need = want.filter((t) => {
    if(t==='ipa'&&standardRoute(p.language))return !p.drafts?.ipa&&(!missing||(!p.ipa&&!p.standard?.approved))
    if (t === 'validate' || t === 'references') return false
    if (t === 'identify') return !a.work || identityKey(p) !== a.identity
    if (t === 'source') return !p.lyrics?.trim() || !a.source
    if (!missing) return true
    const k = regular(t, lang)
    if (value(p, k)?.trim() || p.drafts?.[k as keyof NonNullable<Piece['drafts']>]) return false
    if (t === 'context') return !a.context
    return !keys.length || keys.some((r) => !output(a.rows[r.key], t))
  })
  if (need.length) {
    if ((!p.language || !p.lyrics?.trim()) && (!a.work || identityKey(p) !== a.identity))
      need.push('identify')
    if (!p.lyrics?.trim()) need.push('source')
    if (need.includes('ipa')) need.push('references')
    need.push('validate')
  }
  a.todo = main.filter((t) => need.includes(t))
  a.changed ??= {}
  for (const t of need.filter((t) => ['ipa', 'literary', 'literal', 'context'].includes(t))) {
    if (a.drafts.includes(t) && !missing) {
      const text = assembled(p, t, a)
      if (text.length && text.length <= 18000)
        a.history = [
          { date: new Date().toISOString(), field: regular(t, lang), text },
          ...(a.history || []),
        ].slice(0, 8)
    }
    if (!a.drafts.includes(t)) a.changed[t] = []
  }
  a.missing = missing
  a.auto = automatic
  a.selection = selection
  a.pending = undefined
  a.after = 0
  a.attempt = 0
  a.state = a.todo.length ? 'Queued' : 'Completed'
  a.message = a.todo.length ? '' : 'No missing components.'
  return a
}
export function queueManual(p:Piece,lang:StudyAI['target'],want:Task[]=main,missing=true,selection?:string[]){
 if(!p.lyrics?.trim())throw Error('Confirm the original text first.')
 const a=queue(p,lang,want.filter(t=>manualTask(t)&&(t!=='ipa'||!!standardRoute(p.language))),missing,selection)
 a.todo=a.todo.filter(t=>manualTask(t)||t==='references'||t==='validate')
 a.manualRelease=28
 a.auto=false
 a.state=a.todo.length?'Queued':'Completed'
 return a
}
import {manualTask} from './router-review'
export function dictionary(d: Data, p: Piece, query: string) {
 if(standardRoute(p.language))return []
  const profile = profileFor(p, d)
  const pool: { title: string; excerpt: string; rank: number }[] = []
  for (const [name, text] of Object.entries(profile?.rules || {}))
    if (text?.trim())
      pool.push({
        title: (profile!.name + ' · ' + name).slice(0, 300),
        excerpt: text,
        rank: name === 'Approved examples' ? 2 : 0,
      })
  for (const r of d.resources) {
    const x = r.ipaReference
    if (!x || !matchLanguage(p.language, x.language) || (x.profile && x.profile !== profile?.id)) continue
    pool.push({
      title: r.title,
      excerpt: x.excerpt,
      rank: ['Teacher correction', 'Personal rule', 'Dictionary', 'Language profile'].includes(x.type)
        ? 0
        : x.type === 'Primary reference'
          ? 1
          : x.type === 'Approved example'
            ? 2
            : 3,
    })
  }
  const words = new Set(splitWords(query.toLowerCase()))
  const lines = pool
    .flatMap((x) =>
      x.excerpt
        .split('\n')
        .filter(Boolean)
        .map((s) => ({
          ...x,
          excerpt: s,
          score: splitWords(s.toLowerCase()).filter((w) => words.has(w)).length,
        })),
    )
    .sort((a, b) => a.rank - b.rank || b.score - a.score)
  let budget = 2200
  const refs: typeof pool = []
  for (const x of lines) {
    if (!x.score && x.rank > 1 && query.trim()) continue
    const excerpt = x.excerpt.slice(0, 600)
    if (excerpt.length + x.title.length > budget || refs.length >= 14) continue
    refs.push({ title: x.title, rank: x.rank, excerpt })
    budget -= excerpt.length + x.title.length
  }
  return refs
}
