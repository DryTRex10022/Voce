import { aiEnabled } from './ai-availability'
import {route as standardRoute,current as standardCurrent,standards} from './standard'
import { z } from 'zod/v4'
import { type Data, type Piece, recordSchema, initial, readEntries } from './studio'
import { loadAll, persist } from './server'
import {
  type Task,
  type StudyAI,
  defaultsAI,
  identityKey,
  workSchema,
  original,
  splitWords,
  dictionary,
  profileFor,
  output,
} from './study-model'
import { generate, StudyIssue, lease, recordError } from './study-openrouter'
import { candidates } from './study-sources'
const str = z.string()
const identify = z.strictObject({
  parent: str,
  role: str,
  language: str,
  edition: str,
  author: str,
  scene: str,
  query: str,
  uncertainty: str,
})
const context = z.strictObject({ context: str, uncertainty: str })
import {schemas} from './router-formats'
const instructions = {
  ipa: 'Give full connected phrase IPA for classical singing and separate word IPA. Respect hierarchy in ascending rank. Account for vowel length, stress, open/closed vowels, elision, poetic or archaic usage, final consonants, doubling, assimilation, linking and liaison. Label inferred rules as inferred in rule, flag uncertain words and unsupported conventions, use notes for uncertainties. In used list only 1-based reference numbers actually applied. Report conflicting conventions in conflict or return empty string.',
  literal:
    'Translate into the target language in strict original order. Give a contextual meaning for EACH token including articles and grammatical particles. Explain grammar and function in grammar, link grouped idioms, separable verbs, contractions and inversions across tokens. No omissions or summary.',
  literary:
    'Produce an expressive, natural literary translation in the target language preserving each line, register, imagery, intention, emotion and dramatic relationships. Never force rhyme or invent meaning.',
}
import { review, invalid, Pace, batchFor, alignment } from './study-checks'
async function advance(owner: string, d: Data, p: Piece, a: StudyAI) {
  const cfg = {...(d.profile.ai || defaultsAI),tier:"Economy" as const,byTask:{}}
  const step = a.todo[0]
  if (!step) {
    a.state = 'Completed'
    return
  }
  const work = {
    title: p.title,
    composer: p.composer,
    language: p.language,
    parent: p.work || a.work?.parent,
    character: p.role || a.work?.role,
    edition: a.source?.edition || a.work?.edition,
    scene: a.work?.scene,
  }
  if(standardRoute(p.language)&&(step==='ipa'||step==='references')){
 if(step==='ipa'){
 if(!p.lyrics?.trim())review('Confirm sung text first.')
 const {generateStandard}=await import('./standard-engine')
 if(!p.standard?.approved)generateStandard(p,d.profile.dictionEntries)
 if(cfg.routerConsent && !p.drafts?.ipa && !p.standard?.approved){
   const {ipaRequest,normalizeDraft,draftFormat}=await import('./ipa-draft')
   const input=ipaRequest(p.language,p.lyrics!,d.profile.dictionEntries||[])
   const raw=await generate(owner,cfg,'ipa',draftFormat,input.instructions,input.data)
   const draft=normalizeDraft(p.language,p.lyrics!,raw,d.profile.dictionEntries||[])
   p.drafts={...p.drafts,ipa:draft.ipa}
   p.ipaDraftSource='OpenRouter'
 }
 }
 } else if (step === 'identify') {
    if (!p.composer) review('Add the composer before identifying the work.')
    const data = await generate(
      owner,
      cfg,
      'identify',
      identify,
      'Identify the exact classical setting. Use English language name, original title or incipit for query, author or librettist, parent work, role, scene and known edition. Return empty strings for unknowns. Put ambiguity in uncertainty. Never return the lyrics.',
      work,
    )
    const parsed = workSchema.safeParse(data)
    if (!parsed.success) invalid()
    a.work = data
    if (!p.language && data.language && data.language.length <= 150) p.language = data.language
    a.identity = identityKey(p)
    if (data.uncertainty && !p.lyrics) a.message = data.uncertainty
  } else if (step === 'source') {
    if (p.lyrics?.trim()) {
      if (!a.source)
        a.source = {
          title: p.title,
          url: '',
          composer: p.composer,
          author: '',
          edition: '',
          when: new Date().toISOString(),
          verified: false,
          rights: 'Existing studio text · attribution pending',
        }
    } else {
      if (p.score && !a.sources)
        review('Check your score first. Extract the sung text or search Wikisource under View Sources.')
      if (!a.sources?.length) {
        try {
          a.sources = await candidates(p)
        } catch (err) {
          if (err instanceof StudyIssue) review(err.message + ' Check the score or use View Sources.')
          throw err
        }
      }
      review(
        a.sources?.length
          ? 'Choose the matching setting and confirm the words under View Sources.'
          : 'No verified sung text found. Check a score or refine the search under View Sources.',
      )
    }
  } else if (step === 'references') {
    if (!p.language) review('Enter the original language before generating IPA.')
    const profile = profileFor(p, d)
    a.profile = profile?.id
    a.version = profile?.version
    a.references = dictionary(d, p, p.lyrics || '')
      .map((x) => x.title)
      .filter((x, i, l) => l.indexOf(x) === i)
  } else if (step === 'context') {
    const result = await generate(
      owner,
      cfg,
      'context',
      context,
      'Give brief historical and poetic context in the target language. Exclude unsupported facts, invented sources and lyric quotations. Note uncertainty.',
      { ...work, target: a.target, excerpt: p.lyrics?.slice(0, 800) },
    )
    if (!result.context.trim()) invalid()
    a.context = [result.context, result.uncertainty].filter(Boolean).join('\n')
    a.review = 'AI Draft'
    if (!a.drafts.includes(step)) a.drafts.push(step)
  } else if (step === 'validate') {
    const all = original(p)
    for (const line of all) {
      const row = a.rows[line.key]
      if (!row) continue
      if (
        row.original !== line.lyrics ||
        JSON.stringify(row.words.map((w) => w.original)) !== JSON.stringify(splitWords(line.lyrics))
      )
        invalid()
    }
    a.state =
      standardCurrent(p)?.lines.some(l=>l.ipa===null)||(!standardRoute(p.language)&&all.some((r) => a.rows[r.key]?.words.some((w) => w.uncertain))) ||
      (a.work?.uncertainty && !a.source?.verified)
        ? 'Needs review'
        : 'Completed'
    a.message =
      a.state === 'Needs review'
        ? 'Review marked words or identification.'
        : a.drafts.length
          ? 'Draft saved. Review before approval.'
          : 'Completed'
  } else {
    const all = original(p)
    if (!all.length) review('Confirm the sung text in View Sources first.')
    if (!a.pending)
      a.pending = all
        .filter(
          (r) =>
            (!a.selection || a.selection.includes(r.key)) && (!a.missing || !output(a.rows[r.key], step)),
        )
        .map((r) => r.key)
    if (!a.pending.length && !a.selection) {
      a.todo.shift()
      a.pending = undefined
      return
    }
    if (a.pending.some((k) => !all.some((r) => r.key === k)))
      review('Text changed. Check the source and restart the selected layer.')
    const batch = batchFor(p, a)
    if (!batch.length) review('Selection changed. Choose the lines again.')
    const profile = profileFor(p, d)
    if (step === 'ipa' && (a.profile !== profile?.id || a.version !== profile?.version))
      review('Profile changed. Start IPA again to use the current rules.')
    const refs = step === 'ipa' ? dictionary(d, p, batch.map((r) => r.original).join(' ')) : []
    const result = await generate(
      owner,
      cfg,
      step,
      schemas[step],
      instructions[step] +
        ' Return exactly one row per supplied id in order. Copy every token verbatim when words are requested, without joining, splitting or adding any. Use single-line values.',
      { work, target: a.target, lines: batch, references: refs },
    )
    if ('conflict' in result && result.conflict.trim())
      review('Resolve conflicting rules in Settings. ' + result.conflict.slice(0, 650))
    alignment(batch, result.lines, step !== 'literary')
    const rows = structuredClone(a.rows)
    result.lines.forEach((l, i) => {
      const b = batch[i]
      const row = rows[l.id] || { original: b.original, words: b.tokens.map((original) => ({ original })) }
      if ('poetic' in l) row.literary = l.poetic.trim()
      else {
        if ('ipa' in l) {
          row.ipa = l.ipa.trim()
          row.notes = l.notes
          if (l.used.some((n) => !refs[n - 1])) invalid()
          row.references = [...new Set(l.used.map((n) => refs[n - 1].title))]
        }
        l.words.forEach((w, j) => {
          if (!('ipa' in w ? w.ipa : w.meaning).trim()) invalid()
          Object.assign(row.words[j], w)
        })
      }
      const layer = output(row, step)
      if (!layer.trim() || /[\r\n]/.test(layer)) invalid()
      rows[l.id] = row
    })
    a.changed ??= {}
    a.changed[step] = [...new Set([...(a.changed[step] || []), ...batch.map((b) => b.id)])]
    a.rows = rows
    a.review = 'AI Draft'
    if (!a.drafts.includes(step)) a.drafts.push(step)
    a.pending = a.pending.slice(batch.length)
    if (a.pending.length) return
  }
  a.todo.shift()
  a.pending = undefined
  if (!a.todo.length && a.state === 'Queued') a.state = 'Completed'
}
import {eligibleJob} from './router-review'
export async function processStep(owner: string, id: string, revision: number) {
  if (!aiEnabled) return { wait: true }
  const unlock = await lease(owner)
  if (!unlock) return { wait: true }
  try {
    const all = new Map(initial.map((r) => [r.kind + '/' + r.id, r]))
    for (const row of await loadAll(owner)) all.set(row.kind + '/' + row.id, row)
    const d = readEntries([...all.values()])
    const p = d.pieces.find((x) => x.id === id)
    if (!p || p.rev !== revision || !p.ai) return { refresh: true }
    if(!eligibleJob(p.ai)||p.ai.todo.includes('ipa')&&!standardRoute(p.language))return {wait:true}
    const cfg = d.profile.ai || defaultsAI
    const a = p.ai
    const backup = structuredClone(p)
    if ((a.after || 0) > Date.now()) return { wait: true }
    a.message = ''
    try {
      if(!cfg.routerConsent && ['ipa','literal','literary'].includes(a.todo[0])){a.state='Paused';a.message='Review OpenRouter consent in AI Settings.'}
      else if (a.auto && (!cfg.auto || p.autoStudy === false)) {
        a.state = 'Paused'
        a.message = 'Automatic generation disabled.'
      } else await advance(owner, d, p, a)
      a.attempt = 0
      a.after = 0
    } catch (err) {
      const e =
        err instanceof StudyIssue
          ? err
          : new StudyIssue('Unable to verify this step. Retry or review the source.')
      a.message = e.message
      if (e instanceof Pace) a.after = Date.now() + e.delay
      else if (e.review) a.state = 'Needs review'
      else {
        await recordError(owner, e)
        a.state = 'Failed'
      }
    }
    if (!recordSchema.safeParse(p).success || JSON.stringify(p).length > 500000) {
      backup.ai!.state = 'Failed'
      backup.ai!.message = 'Record size or validation limit. Reduce the selected text.'
      const saved = await persist(owner, backup)
      return { state: 'Failed', refresh: !saved.ok }
    }
    const res = await persist(owner, p)
    if (!res.ok) return { refresh: true }
    return { state: a.state, stage: a.todo[0], revision: p.rev + 1 }
  } finally {
    await unlock()
  }
}
