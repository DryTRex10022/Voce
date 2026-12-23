'use client'
import { LyricsFinder } from './lyrics-finder'
import {reviewHold,eligibleJob,manualTask,nextReady} from '@/lib/router-review'
import {tiers,jobs,models,estimate,type Tier} from '@/lib/router-policy'
import {useText} from './locale'
import { useEffect, useRef, useState } from 'react'
import { useStudio } from './context'
import { type Piece, type Resource, uid, phoneticSources } from '@/lib/studio'
import { createResource } from '@/lib/academy'
import {

  type Config,
  type Dialect,
  conventions,
  matchLanguage,
  titles,
  queueManual,
  type Task,
} from '@/lib/study-model'
export async function ask(action: string, data: object = {}) {
  const r = await fetch('/api/enrich', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-voce': 'studio' },
    body: JSON.stringify({ action, ...data }),
  })
  const v = (await r.json()) as {
    message: string
    wait?: boolean
    n: number
    tokens: number
    monthly:number
    requests:number
    configured: boolean
    errors: string[]
    blocked: number
    text: string
    items: NonNullable<NonNullable<Piece['ai']>['sources']>
  }
  if (!r.ok) throw Error(v.message || 'Unable to connect')
  return v
}
export function Processor() {
  const { ready, data, busy, refresh, toast } = useStudio()
  const [tick, step] = useState(0)
  const running = useRef(false)
  const queued = data.pieces.some((p) => eligibleJob(p.ai))
  useEffect(() => {
    if (!ready || !queued || busy || running.current) return
    const timer = setTimeout(
      async () => {
        if (document.hidden || document.querySelector('dialog[open] .panel:not([hidden]) form')) {
          step((i) => i + 1)
          return
        }
        running.current = true
        try {
          const next = nextReady(data.pieces, Date.now())
          if (next) {
            const result = await ask('step', { piece: next.id, revision: next.rev })
            if (!result.wait) await refresh()
          }
        } catch (e) {
          toast((e as Error).message)
          await new Promise((r) => setTimeout(r, 15000))
        } finally {
          running.current = false
          step((i) => i + 1)
        }
      },
      tick ? 2200 : 800,
    )
    return () => clearTimeout(timer)
  }, [ready, queued, data.pieces, busy, tick, refresh, toast])
  return null
}
export const langList = [
  'German',
  'Italian',
  'French',
  'English',
  'Russian',
  'Ukrainian',
  'Czech',
  'Latin',
  'Spanish',
]
export function AISettings({ cfg, patch, expanded }: { expanded?: boolean; cfg: Config; patch: (v: Config) => void }) {
 const {tr}=useText()
  const { data, save, toast } = useStudio()
  const [now, setNow] = useState(()=>Date.now())
  const [usage, set] = useState<{
    n: number
    tokens: number
    monthly:number
    requests:number
    configured: boolean
    errors: string[]
    blocked: number
  }>()
  useEffect(()=>{
    const until=usage?.blocked
    if (!until || until<=now) return
    const timer=setTimeout(()=>setNow(Date.now()), Math.max(0,Math.min(until-Date.now(), 86400000)))
    return ()=>clearTimeout(timer)
  },[usage?.blocked,now])
  const [status, tell] = useState(''),
    [id, pick] = useState(cfg.profiles[0]?.id || ''),
    [focus, select] = useState<(typeof conventions)[number]>('General rules')
  const [loading, wait] = useState(false)
  const current = cfg.profiles.find((p) => p.id === id)
  const change = (x: Partial<Config>) => patch({ ...cfg, ...x })
  function update(part: Partial<Dialect>) {
    if (!current) return
    const next = { ...current, ...part, version: current.version + 1 }
    change({
      profiles: cfg.profiles.map((p) =>
        p.id === id
          ? next
          : next.primary && matchLanguage(p.language, next.language)
            ? { ...p, primary: false }
            : p,
      ),
    })
  }
  async function stats() {
    try {
      set(await ask('meter'))
    } catch {
      tell('Could not read usage.')
    }
  }
  const [docs, show] = useState<
    {
      name: string
      excerpt: string
      file: File
      type: NonNullable<Resource['ipaReference']>['type']
      error: string
    }[]
  >([])
  const [language, choose] = useState('German')
  return (
    <details
      open={expanded}
      className="ai-fold"
      onToggle={(e) => {
        if (e.currentTarget.open) stats()
      }}
    >
      <summary>
        {tr('AI Settings')} <small>OpenRouter · $5 / month</small>
      </summary>
      <div className="study-stack">
        {reviewHold&&<small>Manual Luna translations and VOCE IPA drafts enabled. Automatic and other AI tasks paused.</small>}
        <div className="dict-bar">
          <strong>{models.Economy} · Manual tasks</strong>
          <button
            type="button"
            className="btn outline"
            disabled={loading}
            onClick={async () => {
              wait(true)
              tell('Connecting…')
              try {
                tell((await ask('test')).message)
              } catch (e) {
                tell((e as Error).message)
              } finally {
                wait(false)
                stats()
              }
            }}
          >
            {tr('Test Connection')}
          </button>
        </div>
        <small role="status">
          {status ||
            (usage?.configured ? 'Secret configured · connection untested' : 'No connection verified')}
        </small>
        <p>
          OpenRouter and its inference provider receive the work details, selected text and relevant approved pronunciation excerpts.
          Wikisource receives a search phrase. No recordings or full documents are sent.
        </p>
        <label>
          <input type="checkbox" checked={!!cfg.routerConsent} onChange={e=>change({routerConsent:e.target.checked})}/>{tr('Allow VOCE to send work details, sung text and relevant approved excerpts to OpenRouter.')}
        </label>
        <label>
          <input type="checkbox" disabled checked={false} readOnly />{' '}
          Automatically study new pieces
        </label>
        <label><input type="checkbox" checked={!!cfg.allowPaid} onChange={e=>change({allowPaid:e.target.checked})}/> Allow paid requests up to $5 per month. No fallback.</label>
        <small>During stabilization, enabled tasks always use Economy (Luna). Other model preferences are saved for future use.</small><label>Default model<select value={cfg.tier||'Economy'} onChange={e=>change({tier:e.target.value as Tier})}>{tiers.map(t=><option key={t}>{t}</option>)}</select></label>
        <small>Free was absent at the last catalogue check. Unavailable selections stop generation.</small>
        <details><summary>Models by task</summary><div className="study-grid">{jobs.map((j,i)=><label key={j}>{['Identification','Word by word','Poetic translation','IPA','Historical context','Opera summary','Character','Dramaturgy'][i]}
        <select value={cfg.byTask?.[j]||''} onChange={e=>{
          const byTask={...cfg.byTask}
          if(e.target.value)byTask[j]=e.target.value as Tier
          else delete byTask[j]
          change({byTask})
        }}><option value="">Default</option>{tiers.map(t=><option key={t}>{t}</option>)}</select>
        <small>${estimate(cfg.byTask?.[j]||cfg.tier||'Economy').toFixed(5)} / sample request</small></label>)}</div></details>
        <small>Estimate for 1,000 input and 500 output tokens · ${estimate(cfg.tier||'Economy').toFixed(5)} per default request · ${(estimate(cfg.tier||'Economy')*100).toFixed(3)} per 100 requests a month.</small>
        {usage&&<small>This month · {usage.requests} requests · ${usage.monthly.toFixed(5)} spent or reserved of $5. Unconfirmed charges remain reserved.</small>}
        <div className="study-grid">
          <label>
            {tr('Requests per day')}
            <input
              type="number"
              min="1"
              max="900"
              value={cfg.limit || ''}
              onChange={(e) => change({ limit: Number(e.target.value) })}
            />
          </label>
          <label>
            {tr('Retries per step')}
            <select value={cfg.retries} onChange={(e) => change({ retries: +e.target.value })}>
              {[0, 1, 2, 3].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        </div>
        {usage && (
          <>
            <small>
              Today · {usage.n} / {cfg.limit} requests · {usage.tokens} tokens counted or reserved · Brussels
            </small>
            {usage.blocked > now && (
              <small>Quota paused until {new Date(usage.blocked).toLocaleString()}</small>
            )}
            <details>
              <summary>Error history · {usage.errors.length}</summary>
              {usage.errors.map((e, i) => (
                <p key={i}>{e}</p>
              ))}
            </details>
          </>
        )}
        <h3>{tr('Pronunciation profiles')}</h3><small>German, French and Italian use Settings → Diction Standards exclusively. Legacy references remain archived.</small>
        <div className="dict-bar">
          <select aria-label="Profile" value={id} onChange={(e) => pick(e.target.value)}>
            <option value="">{tr('General lyric diction')}</option>
            {cfg.profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {p.language}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn outline"
            onClick={() => {
              const profile = {
                id: uid(),
                version: 1,
                name: language + ' · Classical singing',
                language,
                primary: !cfg.profiles.some((x) => matchLanguage(x.language, language)),
                rules: {},
              }
              change({ profiles: [...cfg.profiles, profile] })
              pick(profile.id)
            }}
          >
            {tr('New profile')}
          </button>
        </div>
        <datalist id="ai-languages">
          {langList.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </datalist>
        {current && (
          <>
            <label>
              Name
              <input required value={current.name} onChange={(e) => update({ name: e.target.value })} />
            </label>
            <label>
              Language
              <input
                list="ai-languages"
                required
                value={current.language}
                onChange={(e) => update({ language: e.target.value })}
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={current.primary}
                onChange={(e) => update({ primary: e.target.checked })}
              />{' '}
              Default for {current.language}
            </label>
            <select
              aria-label="Convention"
              value={focus}
              onChange={(e) => select(e.target.value as typeof focus)}
            >
              {conventions.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <textarea
              aria-label={focus}
              rows={5}
              maxLength={4000}
              value={current.rules[focus] || ''}
              onChange={(e) => update({ rules: { ...current.rules, [focus]: e.target.value } })}
            />
            <small>Saving settings approves these rules for relevant passages.</small>
          </>
        )}
        <h3>{tr('IPA Reference Library')}</h3>
        <label>
          {tr('Reference language')}
          <input list="ai-languages" value={language} onChange={(e) => choose(e.target.value)} />
        </label>
        {data.resources
          .filter((r) => r.ipaReference && matchLanguage(r.ipaReference.language, language))
          .map((r) => (
            <details key={r.id}>
              <summary>
                {r.title} · {r.ipaReference?.type}
              </summary>
              <p className="notes">{r.ipaReference?.excerpt}</p>
            </details>
          ))}
        <small>
          Upload PDF, DOCX or text. Check the extraction and select an excerpt of up to 8,000 characters.
          Scanned pages need manual transcription. Edit saved materials in Academy → Notes.
        </small>
        <input
          aria-label="Reference documents"
          disabled={loading}
          type="file"
          multiple
          accept=".txt,.md,.docx,.pdf"
          onChange={async (e) => {
            const files = Array.from(e.target.files || [])
            e.target.value = ''
            wait(true)
            for (const file of files) {
              let excerpt = '',
                error = ''
              try {
                excerpt = await (await import('@/lib/study-import')).readDocument(file, file.name)
              } catch {
                error = 'No reliable text extracted. Enter a manual excerpt.'
              }
              show((prev) => [...prev, { name: file.name, file, excerpt, error, type: 'Primary reference' }])
            }
            wait(false)
          }}
        />
        {docs.map((x, i) => {
          const change = (o: Partial<typeof x>) =>
            show((a) => a.map((y, j) => (j === i ? { ...y, ...o } : y)))
          return (
            <div key={i} className="study-stack">
              <b>{x.name}</b>
              <small>
                {x.error || 'Check extracted text · first 200 pages at most'} · {x.excerpt.length} characters
              </small>
              <select
                aria-label="Reference classification"
                value={x.type}
                onChange={(e) => change({ type: e.target.value as typeof x.type })}
              >
                {phoneticSources.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
              <textarea
                aria-label="Reference excerpt"
                rows={6}
                value={x.excerpt}
                onChange={(e) => change({ excerpt: e.target.value })}
              />
              <div className="dict-bar">
                <button
                  type="button"
                  className="btn outline"
                  onClick={() => show(docs.filter((y) => y !== x))}
                >
                  Discard
                </button>
                <button
                  type="button"
                  className="btn gold"
                  disabled={!language.trim() || !x.excerpt.trim() || x.excerpt.length > 8000 || loading}
                  onClick={async () => {
                    const r = createResource(
                      x.name.toLowerCase().endsWith('.pdf') ? 'PDF' : 'Personal document',
                    )
                    const profile =
                      current &&
                      matchLanguage(language, current.language) &&
                      data.profile.ai?.profiles.some((p) => p.id === id)
                        ? id
                        : undefined
                    if (
                      await save(
                        {
                          ...r,
                          title: x.name.slice(0, 150),
                          subject: 'Vocal Pedagogy',
                          ipaReference: { language, type: x.type, excerpt: x.excerpt, profile },
                        },
                        false,
                        { document: x.file },
                      )
                    ) {
                      show(docs.filter((y) => y !== x))
                      toast('Saved')
                    }
                  }}
                >
                  Approve for{' '}
                  {current &&
                  matchLanguage(language, current.language) &&
                  data.profile.ai?.profiles.some((p) => p.id === id)
                    ? current.name
                    : language}
                </button>
              </div>
            </div>
          )
        })}
        <small>
          Approve saves the document immediately. Use Save settings below for profile and limit changes.
        </small>
      </div>
    </details>
  )
}
export const labelsAI: Partial<Record<Task, string>> = {
  source: 'Original text & sources',
  ipa: 'IPA',
  literal: 'Word by word',
  literary: 'Poetic translation',
  context: 'Historical context',
}
export function Batch({ pieces }: { pieces: Piece[] }) {
 const {tr}=useText()
  const { data, save, toast, busy } = useStudio()
  const [ids, pick] = useState<string[]>([]),
    [want, toggle] = useState<Task[]>(['literal', 'literary']),
    [pending, run] = useState(false)
  const [missing, only] = useState(true)
  const selected = pieces.filter((p) => ids.includes(p.id))
  const jobs = pieces.filter((p) => p.ai?.todo.length)
  async function act(action: string) {
    run(true)
    try {
      for (const p of selected) {
        if (action === 'Process Selected') {
          if (eligibleJob(p.ai) || (!missing && p.ai?.drafts.length)) continue
          const a = queueManual(p, data.profile.translation || 'ru', want, missing)
          if (a.todo.length && !(await save({ ...p, ai: a }))) break
        } else if (p.ai?.todo.length) {
          const state = p.ai.state
          if (
            (action === 'Pause' && state !== 'Queued') ||
            (action === 'Resume' && state !== 'Paused') ||
            (action === 'Retry Failed' && state !== 'Failed')
          )
            continue
          if (
            !(await save({
              ...p,
              ai: {
                ...p.ai,
                auto: false,
                after: 0,
                attempt: 0,
                state: action === 'Pause' ? 'Paused' : action === 'Cancel' ? 'Cancelled' : 'Queued',
                pending: action === 'Cancel' ? undefined : p.ai.pending,
                todo: action === 'Cancel' ? [] : p.ai.todo,
              },
            }))
          )
            break
        }
      }
    } catch (e) {
      toast((e as Error).message)
    } finally {
      run(false)
    }
  }
  return (
    <details className="ai-fold">
      <summary>
        {tr('Generate Missing Data')} <small>{jobs.length ? jobs.length + ' pending' : 'Repertoire'}</small>
      </summary>
      <div className="study-stack">
        <small>
          {!data.profile.ai?.routerConsent&&<strong>{tr('Enable OpenRouter in AI Settings to generate drafts.')} </strong>}One piece at a time while VOCE is open. Current steps may finish before a pause. OpenRouter and its inference provider receive the
          selected text and relevant approved excerpts.
        </small>
        <label>
          <input
            type="checkbox"
            checked={!!pieces.length && selected.length === pieces.length}
            onChange={(e) => pick(e.target.checked ? pieces.map((p) => p.id) : [])}
          />{' '}
          Select All
        </label>
        <div className="ai-list">
          {pieces.map((p) => (
            <label key={p.id}>
              <input
                type="checkbox"
                checked={ids.includes(p.id)}
                onChange={(e) => pick(e.target.checked ? [...ids, p.id] : ids.filter((k) => k !== p.id))}
              />
              {p.title} <small>{p.ai?.state === 'Queued' ? titles[p.ai.todo[0]] : p.ai?.state}</small>
            </label>
          ))}
        </div>
        <LyricsFinder pieces={selected} batch/>
        <div className="study-grid">
          {Object.entries(labelsAI).filter(([k])=>manualTask(k)).map(([k, v]) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={want.includes(k as Task)}
                onChange={(e) =>
                  toggle(e.target.checked ? [...want, k as Task] : want.filter((t) => t !== k))
                }
              />
              {v}
            </label>
          ))}
        </div>
        <label>
          <input type="checkbox" checked={missing} onChange={(e) => only(e.target.checked)} /> Process Missing
          Only
        </label>
        {!missing && (
          <small>Pieces with pending drafts are skipped. Regenerate those in Text &amp; Diction.</small>
        )}
        <div className="dict-bar">
          {['Process Selected', 'Pause', 'Resume', 'Cancel', 'Retry Failed'].map((a, i) => (
            <button
              type="button"
              key={a}
              className={i ? 'btn outline' : 'btn gold'}
              disabled={!selected.length || pending || busy || (!i && (!want.length||!data.profile.ai?.routerConsent))}
              onClick={() => act(a)}
            >
              {tr(a)}
            </button>
          ))}
        </div>
      </div>
    </details>
  )
}
