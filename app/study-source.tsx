'use client'
import { aiEnabled } from '@/lib/ai-availability'
import {useText} from './locale'
import { useState, useEffect } from 'react'
import { useStudio } from './context'
import { ask } from './study-settings'
import { type Piece } from '@/lib/studio'
import { speechLanguage, archiveChanges } from '@/lib/diction'
import { emptyAI, type StudyAI, queue } from '@/lib/study-model'
export function Sources({ p, onDirty }: { p: Piece; onDirty?: (dirty: boolean) => void }) {
 const {tr}=useText()
  const { data, save, toast } = useStudio()
  const a = p.ai || emptyAI(data.profile.translation)
  const [query, search] = useState(a.work?.query || p.title),
    [rows, show] = useState(a.sources || [])
  const [text, write] = useState(p.lyrics || ''),
    [ok, confirm] = useState(false),
    [message, tell] = useState(''),
    [busy, wait] = useState(false)
  const [src, set] = useState<NonNullable<StudyAI['source']>>(
    a.source || {
      title: p.title,
      author: a.work?.author || '',
      url: '',
      edition: '',
      when: '',
      rights: 'Owner supplied',
      composer: p.composer,
      verified: false,
    },
  )
  const [lang, change] = useState(p.language || a.work?.language || '')
  const changedSource = ['title', 'author', 'url', 'edition', 'rights'].some(k => {
    const key = k as 'title' | 'author' | 'url' | 'edition' | 'rights'
    return src[key] !== (a.source?.[key] ?? (key === 'title' ? p.title : key === 'author' ? a.work?.author || '' : key === 'rights' ? 'Owner supplied' : ''))
  })
  const dirty = text !== (p.lyrics || '') || lang !== (p.language || a.work?.language || '') || changedSource
  useEffect(() => { onDirty?.(dirty) }, [onDirty, dirty])

  async function run(fn: () => Promise<void>) {
    wait(true)
    tell('Loading…')
    confirm(false)
    try {
      await fn()
      tell('Check the entire text, cuts and repetitions before confirming.')
    } catch (e) {
      tell((e as Error).message)
    } finally {
      wait(false)
    }
  }
  async function extract(f: Blob, name: string) {
    const t = await (await import('@/lib/study-import')).readDocument(f, name)
    write(t)
    set({ ...src, title: name, url: '', rights: 'Owner supplied', edition: '' })
  }
  useEffect(() => {
    if (!p.lyrics && !p.score && a.sources?.length === 1 && speechLanguage(p.language)) {
      const source = a.sources[0]
      let active=true
      const id=setTimeout(()=>void run(async () => {
        const r = await ask('source', { code: speechLanguage(p.language), query: source.title })
        if(active){set(source);write(old=>old||r.text)}
      }),0)
      return ()=>{active=false;clearTimeout(id)}
    }
  }, [p.id,p.language,p.lyrics,p.score,a.sources])
  const q = encodeURIComponent(query)
  return (
    <div className="study-stack">
      {aiEnabled && a.work && (
        <div>
          <small>Identification draft</small>
          <p>
            {[a.work.parent, a.work.role, a.work.scene, a.work.author, a.work.edition, a.work.uncertainty]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
      )}
      {a.source && (
        <small>
          Saved source · {a.source.title} · {a.source.verified ? 'Confirmed' : 'Needs review'} ·{' '}
          {a.source.when.slice(0, 10)}
        </small>
      )}
      {p.score && (
        <button
          className="btn outline"
          disabled={busy}
          onClick={() =>
            run(async () => {
              const r = await fetch('/api/score?piece=' + p.id)
              if (!r.ok) throw Error('Score unavailable.')
              await extract(await r.blob(), 'Score · ' + p.title + '.pdf')
            })
          }
        >
          {tr('Extract text from my score')}
        </button>
      )}
      <label>
        {tr('Read a document locally')}
        <input
          type="file"
          accept=".pdf,.docx,.txt,.md"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) run(() => extract(f, f.name))
          }}
        />
      </label>
      <div className="dict-bar">
        <input aria-label="Search phrase" value={query} onChange={(e) => search(e.target.value)} />
        <button
          className="btn outline"
          disabled={busy || !query}
          onClick={() =>
            run(async () =>
              show((await ask('search', { piece: p.id, query, code: speechLanguage(lang) })).items),
            )
          }
        >
          Wikisource
        </button>
      </div>
      {rows.map((x) => (
        <div key={x.url} className="dict-bar">
          <a href={x.url} target="_blank" rel="noreferrer">
            {x.title}
          </a>
          <button
            className="inline"
            disabled={busy}
            onClick={() =>
              run(async () => {
                const r = await ask('source', { code: speechLanguage(lang), query: x.title })
                set(x)
                write(r.text)
              })
            }
          >
            {tr('Inspect version')}
          </button>
        </div>
      ))}
      <div className="dict-bar">
        {[
          ['IMSLP', 'https://imslp.org/wiki/Special:Search?search=' + q],
          ['Gutenberg', 'https://www.gutenberg.org/ebooks/search/?query=' + q],
          ['LiederNet', 'https://www.lieder.net/lieder/'],
          ['Opera Arias', 'https://www.opera-arias.com/'],
        ].map(([n, url]) => (
          <a target="_blank" key={n} rel="noreferrer" href={url}>
            {n}
          </a>
        ))}
      </div>
      <small role="status">
        {message ||
          'A poem can differ from a musical setting. Compare with your score. No OCR for scanned pages.'}
      </small>
      <label>
        Sung text · {text.length} / 18,000
        <textarea
          readOnly={busy}
          rows={8}
          value={text}
          onChange={(e) => {
            write(e.target.value)
            confirm(false)
          }}
        />
      </label>
      <div className="study-grid">
        <label>
          Original language
          <input value={lang} onChange={(e) => change(e.target.value)} />
        </label>
        {(['title', 'author', 'edition', 'url', 'rights'] as const).map((k, i) => (
          <label key={k}>
            {['Source title', 'Author or librettist', 'Edition', 'Source URL', 'Rights or licence'][i]}
            <input
              value={src[k]}
              maxLength={k === 'url' ? 2400 : 300}
              onChange={(e) => set({ ...src, [k]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <label>
        <input type="checkbox" checked={ok} onChange={(e) => confirm(e.target.checked)} /> I checked the
        identification and sung version and have permission to use this text.
      </label>
      <button
        className="btn gold"
        disabled={!ok || !lang || !text.trim() || text.length > 18000 || busy}
        onClick={async () => {
          if (
            p.lyrics &&
            p.lyrics !== text &&
            !window.confirm(
              'Replace the original and archive the previous version? Check existing IPA and translations for alignment.',
            )
          )
            return
          const source = { ...src, verified: true, when: new Date().toISOString() }
          const next = { ...p, lyrics: text, language: lang, ai: { ...a, source, sources: rows } }
          if (aiEnabled && a.work && !a.work.uncertainty) {
            if (!p.work && a.work.parent && a.work.parent.length <= 150) next.work = a.work.parent
            if (!p.role && a.work.role && a.work.role.length <= 150) next.role = a.work.role
          }
          if (aiEnabled && a.todo[0] === 'source') {
            next.ai.todo = a.todo.slice(1)
            next.ai.state = 'Queued'
            next.ai.message = ''
          } else if (aiEnabled && a.todo.length) next.ai = { ...queue(next, a.target, a.todo), source, sources: rows }
          if (await save(archiveChanges(p, next))) {
            toast('Saved')
            onDirty?.(false)
            confirm(false)
            tell('Saved to this piece.')
          }
        }}
      >
        {tr('Confirm sung text')}
      </button>
    </div>
  )
}
