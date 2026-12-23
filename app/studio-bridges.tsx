'use client'
import { useEffect, useState } from 'react'
import { api } from './reader'
import { useStudio } from './context'
import { library, catalogueTitle, operaUrl } from '@/lib/opera'
import { linked } from './record-links'
import { useText } from './locale'
export function Continue({ recent }: { recent: string[] }) {
  const { data, now, open } = useStudio(),
    { tr, fmt } = useText()
  const next = data.appointments
    .filter((x) => x.date >= now)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0]
  const clip = data.clips[0],
    role = data.characters.find((x) => !x.archived)
  const piece =
    data.sessions
      .flatMap((x) => x.pieces)
      .map((id) => data.pieces.find((x) => x.id === id))
      .find(Boolean) || data.pieces.find((x) => x.stage === 'In study')
  const cards = [
    piece && (['Continue studying', piece.title, () => open({ kind: 'detail', item: piece })] as const),
    next &&
      ([
        'Upcoming',
        fmt(next.date) + ' · ' + next.title,
        () => open({ kind: 'appointment', item: next }),
      ] as const),
    role && (['Current role', role.role, () => open({ kind: 'character', item: role })] as const),
    clip && (['Recent recording', clip.title, () => open({ kind: 'clip', item: clip })] as const),
  ]
  return (
    <>
      {cards.some(Boolean) && (
        <div className="flow-list">
          {cards.map(
            (c) =>
              c && (
                <button key={c[0]} onClick={c[2]}>
                  <small>{tr(c[0])}</small>
                  {c[1]}
                </button>
              ),
          )}
        </div>
      )}
      {!!recent.length && (
        <details>
          <summary>{tr('Recently opened')}</summary>
          <div className="flow-list">
            {recent.map((link) => {
              const o = library(data).find((x) => operaUrl(x.id) === link)
              if (o)
                return (
                  <button key={link} onClick={() => open({ kind: 'opera', id: o.id })}>
                    {catalogueTitle(o)}
                  </button>
                )
              const m = linked(data, link.slice(8))
              if (!m || !('item' in m) || !m.item) return null
              const i = m.item
              return (
                <button key={link} onClick={() => open(m)}>
                  {String('title' in i ? i.title : 'role' in i ? i.role : 'focus' in i ? i.focus : i.kind)}
                </button>
              )
            })}
          </div>
        </details>
      )}
    </>
  )
}
export function TeacherNotes() {
  const { data, open } = useStudio()
  return (
    <section>
      <h2>Teacher notes</h2>
      <p>Open a piece to edit feedback, or a lesson to review your notes.</p>
      <div className="flow-list">
        {data.pieces.map((p) => (
          <button key={p.id} onClick={() => open({ kind: 'detail', item: p })}>
            {p.title}
            <small>{p.feedback || 'Open piece'}</small>
          </button>
        ))}
      </div>
      {data.sessions
        .filter((s) => /lesson/i.test(s.type))
        .map((s) => (
          <button className="inline" key={s.id} onClick={() => open({ kind: 'session', item: s })}>
            {s.date} · {s.focus}
          </button>
        ))}
    </section>
  )
}
export function RoleProgress() {
  const [lines, set] = useState<
    { opera: string; edition: string; title: string; speaker: string; learned: number; total: number }[]
  >([])
  const [failed, warn] = useState(false)
  useEffect(() => {
    const load = () =>
      api('/api/library?progress')
        .then((r) => {
          set(r)
          warn(false)
        })
        .catch(() => warn(true))
    void load()
    const dialog = document.querySelector('dialog')
    dialog?.addEventListener('close', load)
    return () => dialog?.removeEventListener('close', load)
  }, [])
  const { data, open } = useStudio()
  return (
    <details>
      <summary>Repertoire & role progress</summary>
      {failed && <p role="alert">Could not load line progress.</p>}
      {lines.map((row) => (
        <button
          key={JSON.stringify([row.opera, row.edition, row.speaker])}
          className="op-list-item"
          onClick={() => open({ kind: 'opera', id: row.opera })}
        >
          {row.title} · {row.speaker} · {row.learned} / {row.total} learned
        </button>
      ))}
      <div className="flow-list">
        {data.pieces.map((p) => (
          <button key={p.id} onClick={() => open({ kind: 'detail', item: p })}>
            {p.role || p.title}
            <small>{p.stage}</small>
          </button>
        ))}
      </div>
    </details>
  )
}
