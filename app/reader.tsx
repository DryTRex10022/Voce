'use client'
import { useEffect, useState, useMemo, useRef } from 'react'
import { lineView, type Edition, type Marks, type Mark, type Line } from '@/lib/edition'
import { fold, type Opera } from '@/lib/opera'
import { useStudio } from './context'

export async function api(url: string, body?: unknown) {
  const r = await fetch(
    url,
    body
      ? {
          method: 'POST',
          headers: { 'x-voce': 'studio', 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : { cache: 'no-store' },
  )
  const value = JSON.parse(await r.text())
  if (!r.ok) throw Error(value.message || 'Unable to load.')
  return value
}
export function usePublishedSearch(query: string) {
  const [hits, set] = useState<string[]>([])
  useEffect(() => {
    let active = true
    set([])
    if (!query.trim()) return
    const timer = setTimeout(
      () =>
        api('/api/library?q=' + encodeURIComponent(query))
          .then((x) => active && set(x))
          .catch(() => {}),
      250,
    )
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [query])
  return hits
}
export function Reader({ opera }: { opera: Opera }) {
  const url = '/api/library?opera=' + encodeURIComponent(opera.id)
  const [versions, list] = useState<Edition[]>(),
    [selected, pick] = useState(''),
    [error, warn] = useState('')
  useEffect(() => {
    let on = true
    api(url)
      .then((v) => {
        if (on) {
          list(v)
          pick(v[0]?.edition || '')
        }
      })
      .catch((e) => warn(e.message))
    return () => {
      on = false
    }
  }, [url])
  return (
    <section className="reader">
      <h3>Libretto</h3>
      {error && <p role="alert">{error}</p>}
      {versions?.length ? (
        <>
          <select aria-label="Edition" value={selected} onChange={(e) => pick(e.target.value)}>
            {versions.map((v) => (
              <option key={v.edition} value={v.edition}>
                {v.title} · {v.language}
              </option>
            ))}
          </select>
          <Book key={selected} url={url + '&edition=' + selected} />
        </>
      ) : (
        <p>{versions ? 'No published study edition yet.' : 'Opening editions…'}</p>
      )}
      {opera.links
        .filter((l) => /librett|translation|text/i.test(l.name))
        .map((l) => (
          <a target="_blank" rel="noreferrer" className="op-list-item" key={l.url} href={l.url}>
            {l.name}
          </a>
        ))}
    </section>
  )
}
type State = Marks & { _resume?: { position?: string; rev?: number } }
function Book({ url }: { url: string }) {
  const [book, set] = useState<Edition>(),
    [marks, update] = useState<State>({}),
    [error, warn] = useState(''),
    [busy, lock] = useState(false)
  const [mode, show] = useState('Original'),
    [role, solo] = useState(''),
    [scene, go] = useState(''),
    [search, find] = useState(''),
    [lang, language] = useState('en')
  const [near, context] = useState(false),
    [only, bookmarks] = useState(false),
    [focus, focusOn] = useState(false),
    [size, resize] = useState(24),
    [count, limit] = useState(60)
  const [start, from] = useState(0)
  const [word, inspect] = useState<Line['words'][number]>(),
    [active, select] = useState('')
  const root = useRef<HTMLDivElement>(null)
  const { toast } = useStudio()
  useEffect(() => {
    let on = true
    api(url)
      .then(({ book, marks }) => {
        if (on) {
          set(book)
          update(marks)
        }
      })
      .catch((e) => warn(e.message))
    return () => {
      on = false
    }
  }, [url])
  const lines = book?.lines || []
  const rows = useMemo(
    () => lineView(lines, role, search, scene, marks, only, near),
    [lines, role, search, scene, marks, only, near],
  )
  const speakers = useMemo(() => [...new Set(lines.map((l) => l.speaker))], [lines])
  const scenes = useMemo(() => [...new Set(lines.map((l) => l.act + ' / ' + l.scene))], [lines])
  const part = lines.filter((l) => !role || l.speaker === role)
  const learned = part.filter((l) => marks[l.id]?.learned).length
  async function write(line: string, patch: Mark & { position?: string }) {
    if (busy || !book) return
    const { rev = 0, ...rest } = marks[line] || {}
    lock(true)
    warn('')
    try {
      const send = (line: string, rev: number, value: unknown) =>
        api('/api/library', { opera: book.opera, edition: book.edition, line, rev, value })
      const saved = await send(line, rev, { ...rest, ...patch })
      update((old) => ({ ...old, [line]: saved }))
      if (line !== '_resume') {
        const pos = await send('_resume', marks._resume?.rev || 0, { position: line })
        update((old) => ({ ...old, _resume: pos }))
      }
      toast('Saved')
    } catch (e) {
      warn((e as Error).message)
    } finally {
      lock(false)
    }
  }
  function resume() {
    const id = marks._resume?.position,
      index = lines.findIndex((l) => l.id === id)
    if (index < 0) return
    solo('')
    go('')
    find('')
    bookmarks(false)
    from(Math.max(0, index - 12))
    limit(60)
    select(id!)
    requestAnimationFrame(() =>
      root.current?.querySelector('[data-current=true]')?.scrollIntoView({ block: 'center' }),
    )
  }
  if (!book) return <p>{error || 'Opening text…'}</p>
  const all = mode === 'All'
  return (
    <div ref={root} className={'reader-book ' + (focus ? 'reading-focus' : '')}>
      <p>
        {book.source} · {book.rights}
      </p>
      {book.analysis && (
        <details>
          <summary>Edition notes</summary>
          <p>{book.analysis}</p>
        </details>
      )}
      {!!book.media?.length && (
        <div className="reel">
          {book.media.map((m) => (
            <img
              key={m}
              loading="lazy"
              src={url + '&media=' + encodeURIComponent(m)}
              alt={m.slice(6)}
              style={{ maxHeight: 280, maxWidth: '90%', objectFit: 'contain' }}
            />
          ))}
        </div>
      )}
      <div className="study-tools">
        <label>
          Part
          <select
            value={role}
            onChange={(e) => {
              solo(e.target.value)
              context(false)
              from(0)
              limit(60)
            }}
          >
            <option value="">All characters</option>
            {speakers.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          Act / Scene
          <select
            value={scene}
            onChange={(e) => {
              go(e.target.value)
              from(0)
              limit(60)
            }}
          >
            <option value="">All scenes</option>
            {scenes.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          Display
          <select value={mode} onChange={(e) => show(e.target.value)}>
            {['Original', 'IPA', 'Word by word', 'Literal', 'Literary', 'All'].map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <label>
          Translation
          <select value={lang} onChange={(e) => language(e.target.value)}>
            <option value="en">English</option>
            <option value="ru">Русский</option>
          </select>
        </label>
        <label>
          Find text
          <input
            type="search"
            value={search}
            onChange={(e) => {
              find(e.target.value)
              from(0)
              limit(60)
            }}
          />
        </label>
        <label>
          Text size
          <input type="range" min="18" max="42" value={size} onChange={(e) => resize(+e.target.value)} />
        </label>
      </div>
      <div className="study-tools">
        <button
          aria-pressed={near}
          onClick={() => {
            from(0)
            context(!near)
          }}
        >
          Full scene
        </button>
        <button
          aria-pressed={only}
          onClick={() => {
            from(0)
            bookmarks(!only)
          }}
        >
          Bookmarks
        </button>
        <button aria-pressed={focus} onClick={() => focusOn(!focus)}>
          {focus ? 'Exit focus' : 'Focus'}
        </button>
        {marks._resume?.position && <button onClick={resume}>Resume reading</button>}
        {book.exportable && (
          <button
            onClick={() => {
              const a = document.createElement('a')
              a.download = book.edition + '.json'
              a.href = URL.createObjectURL(
                new Blob([JSON.stringify({ ...book, lines: rows }, null, 2)], { type: 'application/json' }),
              )
              a.click()
              setTimeout(() => URL.revokeObjectURL(a.href), 1000)
            }}
          >
            Export selection
          </button>
        )}
      </div>
      <p role="status">
        {role || 'All parts'} · {learned} / {part.length} lines learned · {rows.length} matching
      </p>
      {error && <div role="alert">{error}</div>}
      {word && (
        <aside className="lexeme">
          <button className="inline" onClick={() => inspect(undefined)}>
            Close
          </button>
          <strong>
            {word.text} · {word.status}
          </strong>
          {[
            word.normalized || fold(word.text),
            word.lemma,
            word.grammar,
            word.ipa,
            word.translation?.[lang],
            word.stress,
            word.context,
            word.variants?.join(', '),
            word.notes,
            word.standard,
            word.source,
          ]
            .filter(Boolean)
            .join(' · ')}
        </aside>
      )}
      {start > 0 && (
        <button
          className="btn outline"
          onClick={() => {
            from(Math.max(0, start - 60))
            limit(count + 60)
          }}
        >
          Previous lines
        </button>
      )}
      {rows.slice(start, start + count).map((l, offset) => {
        const i = start + offset
        const m = marks[l.id] || {},
          prev = offset ? rows[i - 1] : undefined
        return (
          <article key={l.id} data-current={active === l.id} className="verse">
            {(!prev || prev.act !== l.act || prev.scene !== l.scene || prev.number !== l.number) && (
              <h3>
                {l.act} · {l.scene} · {l.number}
              </h3>
            )}
            <small>
              {l.speaker}　·　{l.id}
              {l.repeatOf ? ' · repeat of ' + l.repeatOf : ''}
            </small>
            <div className="verse-text" style={{ fontSize: size }}>
              {l.words.map((w, j) => (
                <button
                  key={j}
                  onClick={() => {
                    inspect(w)
                    select(l.id)
                  }}
                >
                  {w.text}
                  {(all || mode === 'IPA') && <span>{w.ipa || '—'}</span>}
                  {(all || mode === 'Word by word') && <span>{w.translation?.[lang] || '—'}</span>}
                </button>
              ))}
            </div>
            {(all || mode === 'Literal') && <p>Literal · {l.literal?.[lang] || '—'}</p>}
            {(all || mode === 'Literary') && <p>Literary · {l.literary?.[lang] || '—'}</p>}
            <div className="study-tools">
              <button
                disabled={busy}
                aria-pressed={!!m.bookmark}
                onClick={() => write(l.id, { bookmark: !m.bookmark })}
              >
                {m.bookmark ? 'Bookmarked' : 'Bookmark'}
              </button>
              <button
                disabled={busy}
                aria-pressed={!!m.learned}
                onClick={() => write(l.id, { learned: !m.learned })}
              >
                {m.learned ? 'Learned' : 'Mark learned'}
              </button>
              <button disabled={busy} onClick={() => write('_resume', { position: l.id })}>
                Save place
              </button>
              <details>
                <summary>{m.note ? 'Edit note' : 'Add note'}</summary>
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    write(l.id, { note: String(new FormData(e.currentTarget).get('note')) })
                  }}
                >
                  <textarea aria-label="Private note" name="note" maxLength={4000} defaultValue={m.note} />
                  <button disabled={busy}>Save note</button>
                </form>
              </details>
            </div>
            {m.note && <p className="notes">{m.note}</p>}
          </article>
        )
      })}
      {rows.length > start + count && (
        <button className="btn outline" onClick={() => limit(count + 60)}>
          Read more
        </button>
      )}
    </div>
  )
}
