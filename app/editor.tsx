'use client'
import { useEffect, useState } from 'react'
import { ModalHeader, useStudio } from './context'
import { api } from './reader'
import { defaultsAI } from '@/lib/study-schema'
type Draft = { id: string; task: string; body: string }
type Account = { account: string; blocked: number }
type Desk = { drafts: Draft[]; users: Account[]; meter: { configured: boolean; monthly: number; n: number } }
export function Editor({ manager }: { manager?: boolean }) {
  const { owner } = useStudio()
  if (!owner) return <ModalHeader title="Owner only" />
  return (
    <>
      <ModalHeader title={manager ? 'Library Manager' : 'Maestro'} />
      {manager ? <Manager /> : <DeskView />}
    </>
  )
}
function DeskView() {
  const { data, save } = useStudio()
  const [desk, set] = useState<Desk>(),
    [task, pick] = useState('opera'),
    [text, edit] = useState(''),
    [subject, input] = useState(''),
    [lang, language] = useState('it'),
    [target, to] = useState('en'),
    [busy, lock] = useState(false),
    [error, warn] = useState(''),
    [consent, agree] = useState(false)
  const cfg = data.profile.ai || defaultsAI
  const [limit, quota] = useState(cfg.limit)
  const load = () =>
    api('/api/maestro')
      .then(set)
      .catch((e) => warn(e.message))
  useEffect(() => {
    void load()
  }, [])
  async function run(body: object) {
    lock(true)
    warn('')
    try {
      const item = await api('/api/maestro', body)
      if (item.text) edit(item.text)
      await load()
    } catch (e) {
      warn((e as Error).message)
    } finally {
      lock(false)
    }
  }
  return (
    <div className="editorial">
      <p>
        Private drafts · OpenRouter · Free only ·{' '}
        {desk?.meter.configured ? 'Connected key' : 'Key unavailable'}
      </p>
      <div className="study-tools">
        <label>
          Study
          <select value={task} onChange={(e) => pick(e.target.value)}>
            {['opera', 'character', 'dramaturgy', 'context', 'ipa', 'literal', 'literary'].map((t) => (
              <option key={t} value={t}>
                {t === 'ipa' ? 'IPA' : t}
              </option>
            ))}
          </select>
        </label>
        <label>
          Language
          <select value={lang} onChange={(e) => language(e.target.value)}>
            <option value="it">Italian</option>
            <option value="de">German</option>
            <option value="fr">French</option>
          </select>
        </label>
        <label>
          Output
          <select value={target} onChange={(e) => to(e.target.value)}>
            <option value="en">English</option>
            <option value="ru">Russian</option>
          </select>
        </label>
      </div>
      <textarea
        placeholder="Source text or research question"
        aria-label="Source"
        maxLength={10000}
        value={subject}
        onChange={(e) => input(e.target.value)}
      />
      <label>
        <input type="checkbox" checked={consent} onChange={(e) => agree(e.target.checked)} /> Send this text
        to OpenRouter for this draft.
      </label>
      <button
        className="btn gold"
        disabled={!consent || busy || !subject.trim() || !desk?.meter.configured}
        onClick={() => {
          agree(false)
          run({ action: 'generate', subject, task, lang, target, consent })
        }}
      >
        Generate draft
      </button>
      <label>
        Unverified draft
        <textarea rows={8} value={text} onChange={(e) => edit(e.target.value)} maxLength={24000} />
      </label>
      <button
        className="btn outline"
        disabled={!text.trim() || busy}
        onClick={() => run({ action: 'save', task, text })}
      >
        Save new draft
      </button>
      {error && <p role="alert">{error}</p>}
      {desk?.drafts.map((d) => (
        <button
          key={d.id}
          className="op-list-item"
          onClick={() => {
            pick(d.task)
            edit(d.body)
          }}
        >
          {d.task} · {d.body.slice(0, 68)}
        </button>
      ))}
      <details>
        <summary>Usage & limits</summary>
        <p>
          {desk?.meter.n} requests today · ${desk?.meter.monthly} of $5 monthly ceiling
        </p>
        <label>
          Daily requests
          <input type="number" min={1} max={900} value={limit} onChange={(e) => quota(+e.target.value)} />
        </label>
        <button className="btn outline" onClick={() => save({ ...data.profile, ai: { ...cfg, limit } })}>
          Save limit
        </button>
      </details>
      <details>
        <summary>Studio access</summary>
        {desk?.users.map((u) => (
          <div className="op-list-item" key={u.account}>
            {u.account}
            <button
              className="btn outline"
              onClick={() => run({ action: 'access', account: u.account, blocked: !u.blocked })}
            >
              {u.blocked ? 'Restore' : 'Suspend'}
            </button>
          </div>
        ))}
        {!desk?.users.length && <p>No other saved accounts.</p>}
      </details>
    </div>
  )
}
type Release = {
  digest: string
  state: string
  metadata: import('@/lib/edition').Edition
  live: string
  created: number
}
type Preview = {
  digest: string
  duplicate: boolean
  previous: string | null
  changes: Record<string, number>
  count: number
  meta: Release['metadata']
  sample: import('@/lib/edition').Line[]
}
function Manager() {
  const [history, list] = useState<Release[]>([]),
    [busy, lock] = useState(false),
    [error, warn] = useState(''),
    [file, pick] = useState<File>(),
    [preview, set] = useState<Preview>(),
    [book, read] = useState<Release['metadata']>()
  const url = '/api/manager'
  const load = () =>
    api(url)
      .then(list)
      .catch((e) => warn(e.message))
  useEffect(() => {
    void load()
  }, [])
  async function run(action: string, id = '') {
    lock(true)
    warn('')
    try {
      const upload = ['preview', 'import'].includes(action)
      const query = new URLSearchParams({ action, id, base: preview?.previous || '' })
      if (action === 'review') {
        if (
          !confirm(
            'I checked this specific edition, all translations and media rights, and reviewed the full text.',
          )
        )
          return
        query.set('rights', 'verified')
      }
      if (['publish', 'rollback'].includes(action)) {
        if (
          !confirm(
            action === 'publish'
              ? 'Publish this version to the shared library, replacing any current edition? Existing versions remain recoverable.'
              : 'Restore the previous publication or unpublish this first edition?',
          )
        )
          return
        query.set('confirm', id)
      }
      const r = await fetch(url + '?' + query, {
        method: 'POST',
        headers: { 'x-voce': 'studio' },
        body: upload ? file : undefined,
      })
      const response = JSON.parse(await r.text())
      if (!r.ok) throw Error(response.message)
      if (action === 'preview') set(response)
      else {
        set(undefined)
        read(undefined)
        await load()
      }
    } catch (e) {
      warn((e as Error).message)
    } finally {
      lock(false)
    }
  }
  return (
    <div className="editorial">
      <p>One edition per file · ZIP or JSON · 6 MiB</p>
      <a className="inline" href="/edition-example.zip" download>
        Download demonstration ZIP
      </a>
      <input
        aria-label="Edition package"
        type="file"
        accept=".json,.zip"
        disabled={busy}
        onChange={(e) => {
          pick(e.target.files?.[0])
          set(undefined)
          warn('')
        }}
      />
      <button className="btn outline" disabled={!file || busy} onClick={() => run('preview')}>
        Dry run
      </button>
      {preview && (
        <section>
          <h3>{preview.meta.title}</h3>
          <p>
            {preview.meta.opera} / {preview.meta.edition} · {preview.count} lines · {preview.meta.rights}
          </p>
          <p>
            {Object.entries(preview.changes)
              .map(([k, v]) => v + ' ' + k)
              .join(' · ')}
          </p>
          {preview.sample.map((l) => (
            <p key={l.id}>
              {l.speaker} · {l.words.map((w) => w.text).join(' ')}
            </p>
          ))}
          {preview.duplicate ? (
            <p>This version is already in history.</p>
          ) : (
            <button className="btn gold" disabled={busy} onClick={() => run('import', preview.digest)}>
              Import as draft
            </button>
          )}
        </section>
      )}
      {error && <p role="alert">{error}</p>}
      <h3>Import history</h3>
      {history.map((r) => (
        <section key={r.digest}>
          <h4>
            {r.metadata.title} · {r.digest.slice(0, 8)}
          </h4>
          <small>
            {r.live === r.digest ? 'Published' : r.state} · {new Date(r.created).toLocaleString()}
          </small>
          <p>
            {r.metadata.source} · {r.metadata.rights}
          </p>
          <div className="study-tools">
            <a href={url + '?id=' + r.digest + '&export=1'} download>
              Export original
            </a>
            <button
              onClick={() =>
                api(url + '?id=' + r.digest)
                  .then(read)
                  .catch((e) => warn(e.message))
              }
            >
              Inspect text
            </button>
            {!r.metadata.demo && (
              <button
                disabled={busy}
                onClick={() =>
                  run(r.live === r.digest ? 'rollback' : r.state === 'Draft' ? 'review' : 'publish', r.digest)
                }
              >
                {r.live === r.digest
                  ? 'Roll back'
                  : r.state === 'Draft'
                    ? 'Confirm rights & review'
                    : 'Publish'}
              </button>
            )}
          </div>
        </section>
      ))}
      {book && (
        <details open>
          <summary>{book.title} · Edition data</summary>
          <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {JSON.stringify(book, null, 2)}
          </pre>
        </details>
      )}
    </div>
  )
}
