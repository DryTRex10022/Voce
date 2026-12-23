'use client'
import { aiEnabled } from '@/lib/ai-availability'
import { LyricsFinder } from './lyrics-finder'
import {manualTask,eligibleJob} from '@/lib/router-review'
import {Compare} from './standards'
import {route as standardRoute,current as standardCurrent,standards} from '@/lib/standard'

import {useText} from './locale'
import { useState } from 'react'
import { Brain, Download, Expand, LibraryBig, Minimize, Pencil, Sparkles } from 'lucide-react'
import { Segmented } from './segmented'
import { type Piece, type Resource } from '@/lib/studio'
import { createResource } from '@/lib/academy'
import { archiveChanges, phrases, changeText, value, languages, isDue } from '@/lib/diction'
import {
  titles,
  main,
  original,
  preview,
  assembled,
  regular,
  queueManual,
  defaultsAI,
  profileFor,
  matchLanguage,
  emptyAI,
  type Task,
  type StudyAI,
} from '@/lib/study-model'
import { Select, useStudio } from './context'
import { labelsAI } from './study-settings'
import { Sources } from './study-source'
import { PronunciationReferences } from './pronunciation-references'
import { saveFile } from '@/lib/career'
const modes = ['All', 'Original', 'IPA', 'Word by Word', 'Poetic Translation']
const printOptions = [
  'Original',
  'Original + IPA',
  'Original + word by word',
  'Original + poetic',
  'Original + IPA + word by word',
  'All four layers',
]
const actions: Partial<Record<Task, string>> = {
  source: 'Find Original Text',
  ipa: 'Generate IPA',
  literal: 'Generate Word-by-Word Translation',
  literary: 'Generate Poetic Translation',
  context: 'Generate Historical Context',
}
function Export({ p, lang, profile }: { p: Piece; lang: string; profile: string }) {
 const {tr}=useText()
  const { toast } = useStudio()
  const [index, choose] = useState(5),
    [parallel, columns] = useState(false),
    [info, toggle] = useState(true),
    [loading, wait] = useState(false)
  async function run(pdf: boolean) {
    wait(true)
    try {
      const book = (await import('@/lib/study-print')).notebook(p, lang, index, parallel, info, profile)
      if (pdf) {
        const file = await fetch('/fonts/DejaVuSans.ttf')
        if (!file.ok) throw Error()
        saveFile(
          await book.pdf(new Uint8Array(await file.arrayBuffer())),
          p.title + '.pdf',
          'application/pdf',
        )
      } else
        saveFile(
          book.docx(),
          p.title + '.docx',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        )
    } catch {
      toast('Could not export the study sheet.')
    } finally {
      wait(false)
    }
  }
  return (
    <div className="study-stack">
      <select aria-label="Export layers" value={index} onChange={(e) => choose(+e.target.value)}>
        {printOptions.map((t, i) => (
          <option value={i} key={t}>
            {t}
          </option>
        ))}
      </select>
      <label>
        <input type="checkbox" checked={parallel} onChange={(e) => columns(e.target.checked)} /> Parallel
        columns
      </label>
      <label>
        <input type="checkbox" checked={info} onChange={(e) => toggle(e.target.checked)} /> Work, source &
        profile
      </label>
      <div className="dict-bar">
        {['PDF', 'DOCX'].map((x) => (
          <button className="btn outline" disabled={loading} key={x} onClick={() => run(x === 'PDF')}>
            {x}
          </button>
        ))}
      </div>
    </div>
  )
}
function Review({ p }: { p: Piece }) {
 const {tr}=useText()
  const { data, save, toast, open } = useStudio()
  const raw=p.ai||emptyAI();const a=standardRoute(p.language)?{...raw,drafts:raw.drafts.filter(t=>t!=='ipa')}:raw
  const [edits, set] = useState<Partial<Record<Task, string>>>({})
  const [scope, choose] = useState('This piece')
  const [rule, write] = useState('')
  const profile = profileFor(p, data)
  const draft = (t: Task) => edits[t] ?? assembled(p, t)
  async function update(approve: boolean) {
    const next = structuredClone(a)
    const item = { ...p, ai: next }
    for (const t of a.drafts) {
      const k = regular(t, a.target)
      const text = draft(t)
      if (!text.trim() || text.length > 18000) {
        toast('Check the text length.')
        return
      }
      if (t !== 'context') {
        const lines = text.split(/\r?\n/)
        if (
          lines.length !== p.lyrics?.split(/\r?\n/).length ||
          original(p).some(
            (r) =>
              (a.changed?.[t]?.includes(r.key) || value(p, k).split(/\r?\n/)[r.line - 1]?.trim()) &&
              !lines[r.line - 1]?.trim(),
          )
        ) {
          toast('Keep one translation or IPA line for every sung line, including blank lines.')
          return
        }
      }
      if (approve) {
        if (
          value(p, k) &&
          value(p, k) !== text &&
          !confirm(
            'Replace the saved ' +
              labelsAI[t] +
              ' with the reviewed draft? The previous text will be archived.',
          )
        )
          return
        Object.assign(item, changeText(item, k, text))
      }
      if (edits[t] !== undefined) {
        const beforeLines = assembled(p, t).split(/\r?\n/)
        if (t === 'context') next.context = text
        else
          for (const r of original(p)) {
            const row = next.rows[r.key]
            if (!row) continue
            const s = text.split(/\r?\n/)[r.line - 1]
            if (s !== beforeLines[r.line - 1]) {
              next.changed ??= {}
              next.changed[t] = [...new Set([...(next.changed[t] || []), r.key])]
            }
            if (t === 'ipa') row.ipa = s
            if (t === 'literary') row.literary = s
            if (t === 'literal' && s !== beforeLines[r.line - 1]) {
              const units = s.split(' · ')
              if (units.some((u) => !u.trim()) || units.length !== row.words.length) {
                toast('Keep the middle dots between word meanings.')
                return
              }
              row.words.forEach((w, i) => (w.meaning = units[i]))
            }
          }
      }
    }
    if (approve) {
      next.drafts = raw.drafts.filter(t=>!a.drafts.some(x=>x===t))
      next.changed = {}
    }
    next.review = approve ? 'Approved' : 'Reviewed'
    if (!next.todo.length) {
      next.state = 'Completed'
      next.message = ''
    }
    if (await save(archiveChanges(p, item))) toast('Saved')
  }
  async function keepRule() {
    if (!rule.trim()) return
    if (scope === 'Update profile' && profile) {
      const cfg = data.profile.ai || defaultsAI
      const corrections = [profile.rules['Teacher corrections'], rule].filter(Boolean).join('\n')
      if (
        await save({
          ...data.profile,
          ai: {
            ...cfg,
            profiles: cfg.profiles.map((x) =>
              x.id === profile.id
                ? { ...x, version: x.version + 1, rules: { ...x.rules, 'Teacher corrections': corrections } }
                : x,
            ),
          },
        })
      )
        write('')
    } else {
      const ref: Resource = {
        ...createResource('Personal document'),
        title: ('IPA · ' + p.title).slice(0, 150),
        subject: 'Vocal Pedagogy',
        notes: rule,
        links: [{ kind: 'piece', id: p.id }],
      }
      if (scope === 'Dictionary')
        ref.ipaReference = { type: 'Dictionary', language: p.language, excerpt: rule, profile: profile?.id }
      if (await save(ref)) {
        write('')
        toast('Saved')
      }
    }
  }
  return (
    <div className="study-stack">
      {a.history?.length ? (
        <details>
          <summary>Earlier drafts</summary>
          {a.history.map((v, i) => (
            <details key={i}>
              <summary>
                {v.field} · {v.date.slice(0, 10)}
              </summary>
              <p className="notes">{v.text}</p>
            </details>
          ))}
        </details>
      ) : null}
      <button className="inline" onClick={() => open({ kind: 'ipa-edit', item: p })}>
        Edit saved text & IPA
      </button>
      {a.drafts.map((t) => (
        <label key={t}>
          {labelsAI[t]} · {a.review}
          <textarea rows={5} value={draft(t)} onChange={(e) => set({ ...edits, [t]: e.target.value })} />
        </label>
      ))}
      {!!a.drafts.length && (
        <div className="dict-bar">
          <button className="btn outline" onClick={() => update(false)}>
            {tr('Save reviewed draft')}
          </button>
          <button className="btn gold" onClick={() => update(true)}>
            {tr('Approve')}
          </button>
        </div>
      )}
      {!standardRoute(p.language)&&<label>
        Apply pronunciation correction
        <select value={scope} onChange={(e) => choose(e.target.value)}>
          {['This piece', 'Dictionary', 'Propose a rule', ...(profile ? ['Update profile'] : [])].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>}
      {scope !== 'This piece' && (
        <>
          <textarea
            aria-label="Correction and context"
            placeholder="Word, pronunciation and context"
            value={rule}
            onChange={(e) => write(e.target.value)}
          />
          <button className="btn outline" disabled={!rule.trim()} onClick={keepRule}>
            {scope === 'Propose a rule'
              ? 'Save unapproved proposal in Academy'
              : scope === 'Dictionary'
                ? 'Approve dictionary entry'
                : 'Add to ' + profile?.name}
          </button>
        </>
      )}
    </div>
  )
}
export function Notebook({ p }: { p: Piece }) {
 const {tr}=useText()
  const { data, save, toast, open, busy, now } = useStudio()
  const initial=p.ai||emptyAI(data.profile.translation);const a:StudyAI=standardRoute(p.language)?{...initial,drafts:initial.drafts.filter(t=>t!=='ipa')}:initial
  const [panel, set] = useState(''),
    [mode, choose] = useState(0),
    [study, flip] = useState(false),
    [word, focus] = useState(''),
    [selected, pick] = useState(''),
    [useDraft, toggle] = useState(true)
  const [exercise, practice] = useState(false),
    [answer, reveal] = useState(false)
  const [large,enlarge]=useState(false)
 const draft = aiEnabled && useDraft && a.drafts.length > 0
  const view = draft ? preview(p) : p
  const local=aiEnabled ? standardCurrent(p) : undefined
 const rows = phrases(view, a.target)
  const sung = rows.filter((r) => r.lyrics)
  const at = sung.find((r) => r.key === selected) || sung[0]
  const due = sung.filter((r) => isDue(p, r, now)).length
  const layerHasText = mode <= 1 || rows.some((r) =>
    mode === 2 ? r.ipa || local?.lines[r.line - 1]?.ipa : mode === 3 ? r.literal : r.literary)
  const toolbar = [
    { key: 'Edit', title: a.drafts.length ? 'Edit & approve' : 'Edit', icon: Pencil },
    { key: 'View Sources', title: 'Sources', icon: LibraryBig },
    { key: 'Export', title: 'Export', icon: Download },
  ]
  const active = aiEnabled && eligibleJob(a)
  const profile = profileFor(p, data)
  const opts = data.profile.ai || defaultsAI
  const profiles = opts.profiles.filter((x) => matchLanguage(x.language, p.language))
  const change = (x: Partial<StudyAI>) => save({ ...p, ai: { ...a, ...x } })
  async function start(tasks: Task[], selection?: string[], missing = false) {
    try {
      if(tasks.length===1&&tasks[0]==='source'){set('View Sources');return}
      if (
        !missing &&
        tasks.some((t) => a.drafts.includes(t)) &&
        !confirm('Regenerate these draft layers? Saved text stays unchanged.')
      )
        return
      const next = queueManual(p, data.profile.translation || 'ru', tasks, missing, selection)
      if (tasks.length === 1 && tasks.includes('source') && !p.lyrics && p.score) {
        set('View Sources')
        return
      }
      if (tasks[0] === 'source' && tasks.length === 1 && p.lyrics) {
        set('View Sources')
        return
      }
      if (await save({ ...p, ai: next })) set('')
    } catch (e) {
      toast((e as Error).message)
    }
  }
  function section() {
    if (!at) return
    const i = sung.indexOf(at)
    let lo = i,
      hi = i
    while (lo > 0 && sung[lo - 1].line === sung[lo].line - 1 && !sung[lo].heading) lo--
    while (hi < sung.length - 1 && sung[hi + 1].line === sung[hi].line + 1 && !sung[hi + 1].heading) hi++
    start(
      ['ipa', 'literal', 'literary'],
      sung.slice(lo, hi + 1).map((r) => r.key),
    )
  }
  return (
    <section className={large?"notebook rehearsal":"notebook"}>
      <header className="piece-notebook-header">
        <div>
          <h3>{tr('Text & Diction')}</h3>
          {!!due && <small>{tr('Due for review')} · {due}</small>}
        </div>
        <div className="piece-notebook-main-action">
          <button type="button" className="btn outline" onClick={() => open({ kind: 'ipa', item: p })}>
            <Brain aria-hidden="true" size={17} /> {tr('Memorize')}
          </button>
        {aiEnabled && <button
          className="btn outline"
          aria-expanded={panel === 'AI'}
          onClick={() => set(panel === 'AI' ? '' : 'AI')}
        >
          <Sparkles size={15} /> AI
        </button>}
        </div>
      </header>
      {aiEnabled && <LyricsFinder pieces={[p]}/>}
      {aiEnabled && <Compare p={p}/>}
      {aiEnabled && p.ai && (
        <div role="status" className="ai-status">
          {busy ? 'Saving…' : active ? titles[a.todo[0]] : a.state}
          {a.review ? ' · ' + a.review : ''}
          {a.pending?.length ? ' · ' + a.pending.length + ' lines left' : ''}
          {a.message && <p>{a.message}</p>}
          {a.todo.length > 0 && (
            <div className="dict-bar">
              <button
                className="inline"
                onClick={() =>
                  change({ auto: false, state: active ? 'Paused' : 'Queued', attempt: 0, after: 0 })
                }
              >
                {active ? 'Pause' : a.state === 'Failed' ? 'Retry failed step' : 'Resume'}
              </button>
              <button
                className="inline"
                onClick={() => change({ todo: [], pending: undefined, state: 'Cancelled', message: '' })}
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      )}
      <div className="piece-notebook-tools" role="group" aria-label={tr('Text & Diction')}>
        {toolbar.map(({ key, title, icon: Icon }) => {
          const directEdit = key === 'Edit' && !active && !a.drafts.length && !a.history?.length
          return (
            <button type="button" key={key} className="btn outline"
              aria-expanded={directEdit ? undefined : key === panel}
              onClick={() => directEdit ? open({ kind: 'ipa-edit', item: p }) : set(key === panel ? '' : key)}
            >
              <Icon size={16} aria-hidden="true" /> {tr(title)}
            </button>
          )
        })}
      </div>
      {aiEnabled && panel === 'AI' && (
        <div className="study-stack">
          <small>
            OpenRouter and its inference provider receive work details, text and relevant approved excerpts. Work resumes when VOCE is open.
            Selected model · $5 monthly ceiling.
          </small>
          <label>
            <input
              type="checkbox"
              checked={p.autoStudy !== false}
              onChange={(e) => save({ ...p, autoStudy: e.target.checked })}
            />{' '}
            Allow automatic study
          </label>
          {!standardRoute(p.language)&&<label>
            {tr('Pronunciation profile')}
            <select
              disabled={active||!opts.routerConsent}
              value={profile?.id || ''}
              onChange={(e) => change({ profile: e.target.value })}
            >
              {!profiles.length && <option value="">{tr('General lyric diction')}</option>}
              {profiles.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>}
          {(!opts.routerConsent)&&<small>{tr('Enable OpenRouter in AI Settings to generate drafts.')}</small>}
          <button disabled={active||!opts.routerConsent} className="btn gold" onClick={() => start(main, undefined, true)}>
            Generate available drafts
          </button>
          {Object.entries(actions).filter(([k])=>manualTask(k)).filter(([k])=>k!=='ipa'||(!!standardRoute(p.language)&&!p.standard?.approved&&!p.drafts?.ipa)).map(([k, label]) => (
            <button key={k} className="inline" disabled={active||!opts.routerConsent} onClick={() => start([k as Task])}>
              {tr(label)}
            </button>
          ))}
          {at && (
            <>
              <select aria-label="Selected line" value={at.key} onChange={(e) => pick(e.target.value)}>
                {sung.map((r) => (
                  <option key={r.key} value={r.key}>
                    {r.line} · {r.lyrics.slice(0, 60)}
                  </option>
                ))}
              </select>
              <button
                disabled={active||!opts.routerConsent}
                className="inline"
                onClick={() => start(['ipa', 'literal', 'literary'], [at.key])}
              >
                {tr('Regenerate Selected Line')}
              </button>
              <button disabled={active||!opts.routerConsent} className="inline" onClick={section}>
                {tr('Regenerate Selected Section')}
              </button>
            </>
          )}
        </div>
      )}
      {panel === 'View Sources' &&
        (active ? (
          <small>Pause generation before changing the sung text.</small>
        ) : (
          <Sources key={p.id} p={p} />
        ))}
      {panel === 'Edit' &&
        (active ? <small>Pause generation before editing.</small> : <Review key={p.rev} p={p} />)}
      {panel === 'Export' && (
        <Export
          p={view}
          lang={a.target}
          profile={standardCurrent(p)?.approved&&standardCurrent(p)?.lines.map(l=>l.ipa).join('\n')===p.ipa?'VOCE Lyric Diction Standard 1.0':profile ? profile.name + ' · v' + (a.version || profile.version) : ''}
        />
      )}
      {aiEnabled && !!a.drafts.length && (
        <label className="ai-status">
          <input type="checkbox" checked={useDraft} onChange={(e) => toggle(e.target.checked)} /> Preview
          draft · {languages[a.target]}
        </label>
      )}
      <PronunciationReferences p={p} />
      {!sung.length && !active && (
        <button className="inline" onClick={() => set('View Sources')}>
          {tr('Add or verify sung text')}
        </button>
      )}
      {!!sung.length && (
        <>
          <div className="piece-reading-controls">
            <Segmented className="piece-text-layers" role="group" aria-label={tr('Text layers')}>
              {modes.map((x, i) => (
                <button type="button" key={x} aria-pressed={mode === i} onClick={() => choose(i)}>
                  {tr(x)}
                </button>
              ))}
            </Segmented>
            <div className="piece-text-layers-mobile">
              <Select label={tr('Text layers')} literal
                options={modes.map((x, i) => [String(i), tr(x)])}
                value={String(mode)} onChange={(v) => choose(Number(v))} />
            </div>
            <div className="piece-reading-actions">
            <button type="button" className="inline" aria-pressed={study} onClick={() => flip(!study)}>
              {tr(study ? 'Reading View' : 'Study View')}
            </button>
            <button type="button" className="inline" aria-pressed={large} onClick={() => enlarge(!large)}>
              {large ? <Minimize size={15} aria-hidden="true" /> : <Expand size={15} aria-hidden="true" />}
              {tr(large ? 'Standard size' : 'Rehearsal size')}
            </button>
            {study && (
              <button
                className="inline"
                onClick={() => {
                  practice(!exercise)
                  reveal(false)
                }}
              >
                {tr(exercise ? 'End review' : 'Review uncertain words')}
              </button>
            )}
            </div>
          </div>
          {!layerHasText && !study ? <p className="piece-text-empty">{tr('Nothing saved in this layer yet.')}</p> :
          <div className="ai-lines piece-reading-text">
            {rows.map((r, i) => {
              const base = aiEnabled && (!a.drafts.length || draft) ? a.rows[r.key] : undefined
 const mapped=local?.lines[r.line-1]?.segments
 const detail=mapped?{notes:'',references:[] as string[],words:(mapped||[]).map((s,j)=>({original:s.original,ipa:s.ipa||'',uncertain:!s.ipa,rule:s.source+' '+s.reason,grammar:base?.words[j]?.grammar,meaning:base?.words[j]?.meaning}))}:base
              const w = detail?.words.find((_, j) => word === r.key + '-' + j)
              return (
                <article
                  key={r.key}
                  style={{ marginTop: i && r.line > rows[i - 1].line + 1 ? 26 : 0 }}
                >
                  {r.heading && <h4>{r.heading}</h4>}
                  {r.cue && <small>{r.cue}</small>}
                  {(!mode || mode === 1) && <div className="original">{r.lyrics}</div>}
                  {(!mode||mode===2)&&(r.ipa?<div className="phonetic">{r.ipa}</div>:local&&<div className="phonetic">{local.lines[r.line-1]?.ipa||'Needs review'} <small>VOCE draft</small></div>)}
                  {(!mode || mode === 3) && r.literal && <p>{r.literal}</p>}
                  {(!mode || mode === 4) && r.literary && <p className="poetic">{r.literary}</p>}
                  {study && (
                    <>
                      {detail ? (
                        <div className="ai-words">
                          {detail.words.map((x, j) =>
                            exercise && !x.uncertain ? null : (
                              <button
                                key={j}
                                className={x.uncertain ? 'uncertain' : ''}
                                onClick={() => {
                                  focus(r.key + '-' + j)
                                  reveal(true)
                                }}
                              >
                                <b>
                                  {x.original}
                                  {x.uncertain ? ' ?' : ''}
                                </b>
                                {!exercise && (
                                  <>
                                    <span>{x.ipa}</span>
                                    <small>{x.meaning}</small>
                                  </>
                                )}
                              </button>
                            ),
                          )}
                        </div>
                      ) : (
                        <small>{aiEnabled ? 'Generate IPA or word meanings for alignment.' : 'No saved word alignment.'}</small>
                      )}
                      {w && answer && (
                        <div className="ai-status">
                          <b>
                            {w.original} · {w.ipa} · {w.meaning}
                          </b>
                          <p>
                            {w.grammar} {w.rule}
                          </p>
                        </div>
                      )}
                      {detail?.notes && <small>{detail.notes}</small>}
                      {detail?.references?.length ? (
                        <small>Used · {detail.references.join(' · ')}</small>
                      ) : null}
                    </>
                  )}
                </article>
              )
            })}
          </div>}
        </>
      )}
      {view.studyText?.context && (
        <details>
          <summary>Historical context</summary>
          <p className="notes">{view.studyText.context}</p>
        </details>
      )}
    </section>
  )
}
