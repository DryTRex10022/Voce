'use client'
import { useEffect, useState } from 'react'
import { ChevronRight, Feather, Plus, Search, Link2, BookOpen } from 'lucide-react'
import { useStudio, Select, Field, ModalHeader, Actions, Empty } from './context'
import { useText } from './locale'
import {
  noteName,
  voiceKinds,
  rangeHistory,
  voiceHistory,
  latestRange,
  type VoiceEntry,
  type Session,
} from '@/lib/studio'
import {
  newNote,
  noteLabels,
  linkLabels,
  libraryLinks,
  journalText,
  linkedNames,
  type LinkKey,
} from '@/lib/vocal'
import { NoteFields } from './forms'
import { SessionRow } from './overview'

export function useProtect(active: boolean) {
  useEffect(() => {
    if (!active) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [active])
}
const span = (l: number | null, h: number | null) =>
  l === null || h === null ? '' : noteName(l) + ' – ' + noteName(h)
export function LinkPicker({
  rows,
  selected,
  change,
  label,
}: {
  rows: { id: string; title: string }[]
  selected: string[]
  change: (ids: string[]) => void
  label: string
}) {
  const { tr } = useText()
  const selectedRows = selected.map((id) => ({
    id,
    title: rows.find((row) => row.id === id)?.title || tr('Entry removed'),
  }))
  return (
    <div className="v-links">
      <Select
        label={tr(label)}
        value=""
        literal
        options={[
          ['', tr(label) + ' · ' + selected.length],
          ...rows.filter((r) => !selected.includes(r.id)).map<[string, string]>((r) => [r.id, r.title]),
        ]}
        onChange={(v) => {
          if (v) change([...selected, v])
        }}
      />
      {selectedRows.map((r) => (
        <button
          type="button"
          className="v-token"
          key={r.id}
          aria-label={tr('Unlink') + ' · ' + r.title}
          onClick={() => change(selected.filter((id) => id !== r.id))}
        >
          {r.title} ×
        </button>
      ))}
    </div>
  )
}
export function VoiceEditor({ initial }: { initial: VoiceEntry }) {
  const { data, now, save, toast, closeSaved } = useStudio(),
    { tr, fmt } = useText()
  const [n, set] = useState(initial)
  const dirty = n !== initial
  useProtect(dirty)
  const patch = (p: Partial<VoiceEntry>) => set({ ...n, ...p })
  const links = libraryLinks(data, tr)
  const month = n.category === 'Monthly reflection'
  const sessions = data.sessions.filter((s) => s.date.startsWith(n.date.slice(0, 7)))
  const field = (k: keyof typeof noteLabels) => (
    <Field key={k} title={tr(month && k === 'notes' ? 'Monthly reflection' : noteLabels[k])}>
      <textarea
        rows={k === 'notes' ? 4 : 2}
        maxLength={8000}
        value={n[k]}
        placeholder={
          k === 'notes'
            ? tr(
                month
                  ? 'What changed this month? What will you keep working on?'
                  : 'What did you notice today?',
              )
            : undefined
        }
        onChange={(e) => patch({ [k]: e.target.value })}
      />
    </Field>
  )
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const { low, high, comfortableLow: a, comfortableHigh: b } = n
    if ((low === null) !== (high === null) || (low !== null && high !== null && low > high)) {
      toast(tr('Choose both notes, with the lower one first.'))
      return
    }
    if (
      (a === null) !== (b === null) ||
      (a !== null && b !== null && (a > b || (low !== null && low > a) || (high !== null && high < b)))
    ) {
      toast(tr('Choose both comfortable notes in order and within the recorded range.'))
      return
    }
    if (
      !n.title.trim() &&
      !n.voice.trim() &&
      low === null &&
      a === null &&
      !Object.keys(noteLabels).some((k) => n[k as keyof typeof noteLabels].trim())
    ) {
      toast(tr('Add a title, an observation or a range.'))
      return
    }
    const title =
      n.title.trim() ||
      [tr(n.category), month ? fmt(n.date, { month: 'long', year: 'numeric' }) : fmt(n.date)].join(' · ')
    if (await save({ ...n, title, voice: n.voice.trim() })) {
      closeSaved()
      toast(tr('Saved'))
    }
  }
  return (
    <form className="v-form" data-unsaved-vocal={dirty || undefined} onSubmit={submit}>
      <ModalHeader title={tr(n.rev ? 'Edit entry' : 'New entry')} caption={tr('Voice biography')} />
      <div className="fields">
        <Field title={tr('Date')}>
          <input
            required
            type="date"
            max={now}
            value={n.date}
            onChange={(e) => patch({ date: e.target.value })}
          />
        </Field>
        <Field title={tr('Entry type')}>
          <Select
            label={tr('Entry type')}
            options={[...voiceKinds]}
            value={n.category}
            onChange={(category) => patch({ category: category as VoiceEntry['category'] })}
          />
        </Field>
        <Field title={tr('Title')} wide>
          <input
            maxLength={150}
            value={n.title}
            placeholder={tr(n.category)}
            onChange={(e) => patch({ title: e.target.value })}
          />
        </Field>
      </div>
      {month && n.date && (
        <small>
          {fmt(n.date, { month: 'long', year: 'numeric' })} · {tr('Sessions')} {sessions.length} ·{' '}
          {sessions.reduce((sum, s) => sum + s.minutes, 0)} {tr('min')}
        </small>
      )}
      {field('notes')}
      <details open={n.category === 'Voice milestone'}>
        <summary>{tr('Voice type & range')}</summary>
        <Field title={tr('Voice type')}>
          <input
            maxLength={150}
            placeholder={data.profile.voice}
            value={n.voice}
            onChange={(e) => patch({ voice: e.target.value })}
          />
        </Field>
        <div className="v-caption">{tr('Vocal range')}</div>
        <div className="fields">
          <NoteFields optional low={n.low} high={n.high} onChange={(low, high) => patch({ low, high })} />
        </div>
        <div className="v-caption">{tr('Comfortable tessitura')}</div>
        <div className="fields">
          <NoteFields
            optional
            comfortable
            low={n.comfortableLow}
            high={n.comfortableHigh}
            onChange={(comfortableLow, comfortableHigh) => patch({ comfortableLow, comfortableHigh })}
          />
        </div>
      </details>
      <details>
        <summary>{tr('Sensations & recovery')}</summary>
        {field('sensations')}
        {field('tension')}
        {field('fatigue')}
        {field('recovery')}
      </details>
      <details open={n.category === 'Lesson notes' || month}>
        <summary>{tr('Lessons & goals')}</summary>
        {field('lesson')}
        {field('feedback')}
        {field('next')}
      </details>
      <details
        open={!!initial.sessions.length || !!initial.exercises.length || n.category === 'Performance notes'}
      >
        <summary>
          <Link2 size={15} />
          {tr('Linked material')} · {Object.keys(linkLabels).reduce((a, k) => a + n[k as LinkKey].length, 0)}
        </summary>
        {(Object.keys(linkLabels) as LinkKey[]).map((k) =>
          links[k].length || n[k].length ? (
            <LinkPicker
              key={k}
              label={linkLabels[k]}
              rows={links[k]}
              selected={n[k]}
              change={(v) => patch({ [k]: v })}
            />
          ) : null,
        )}
        <small>{tr('Lessons and performances appear under Sessions.')}</small>
      </details>
      <Actions name={tr('Save')} remove={n.rev ? initial : undefined} />
    </form>
  )
}
export function NoteLinks({ session, exercise }: { session?: Session; exercise?: string }) {
  const { open, data, now } = useStudio(),
    { tr } = useText()
  const entries = data.voiceEntries.filter((n) =>
    session ? n.sessions.includes(session.id) : exercise && n.exercises.includes(exercise),
  )
  const add = () => {
    const item = newNote(
      session?.date || now,
      session?.type === 'Lesson'
        ? 'Lesson notes'
        : session?.type === 'Performance'
          ? 'Performance notes'
          : 'Observation',
    )
    if (session) {
      item.sessions = [session.id]
      item.pieces = session.pieces
      item.exercises = session.exercises || []
    }
    if (exercise) item.exercises = [exercise]
    open({ kind: 'voiceEntry', item })
  }
  return (
    <div className="v-related">
      <div className="op-flex">
        <h3>{tr('Voice biography')}</h3>
        <button type="button" className="inline" onClick={add}>
          <Plus size={15} />
          {tr('New entry')}
        </button>
      </div>
      {entries.map((item) => (
        <button
          type="button"
          key={item.id}
          className="v-line"
          onClick={() => open({ kind: 'voiceEntry', item })}
        >
          {item.title}
          <ChevronRight size={16} />
        </button>
      ))}
    </div>
  )
}
export function Biography() {
  const { tr, fmt } = useText(),
    { data, now, open } = useStudio()
  const [kind, select] = useState(''),
    [month, pick] = useState(''),
    [q, type] = useState('')
  const entries = data.voiceEntries
  const voice = entries.find((n) => n.voice),
    comfortable = entries.find((n) => n.comfortableLow !== null)
  const current = latestRange(data)
  const timeline = voiceHistory(data)
  const months = [...new Set(timeline.map((s) => s.date.slice(0, 7)))]
  const links = libraryLinks(data, tr)
  const results = timeline.filter((n) => {
    if (month && !n.date.startsWith(month)) return false
    if (kind && kind !== (n.kind === 'session' ? 'Sessions' : n.category)) return false
    const text =
      n.kind === 'voiceEntry'
        ? journalText(n, links, tr)
        : [
            n.date,
            n.focus,
            n.notes,
            n.next,
            tr(n.type),
            ...data.allPieces.filter((p) => n.pieces.includes(p.id)).map((p) => p.title),
          ].join(' ')
    return text.toLowerCase().includes(q.trim().toLowerCase())
  })
  const add = (category: VoiceEntry['category']) =>
    open({
      kind: 'voiceEntry',
      item: newNote(month && month !== now.slice(0, 7) ? month + '-01' : now, category),
    })
  const date = (s: string) =>
    s ? fmt(s, { day: 'numeric', month: 'short', year: 'numeric' }) : tr('Profile')
  const history = rangeHistory(data)
  const axis = [
    ...history.flatMap((r) => [r.low!, r.high!]),
    ...entries.flatMap((r) => (r.comfortableLow !== null ? [r.comfortableLow, r.comfortableHigh!] : [])),
    data.profile.low,
    data.profile.high,
  ]
  const min = Math.min(...axis),
    max = Math.max(...axis)
  const rows = timeline.filter(
    (x) => x.low !== null || (x.kind === 'voiceEntry' && (x.voice || x.comfortableLow !== null)),
  )
  const bar = (a: number | null, b: number | null, inner = false) =>
    a !== null &&
    b !== null && (
      <i
        className={inner ? 'v-inner' : ''}
        style={{
          left: (100 * (a - min)) / (max - min + 1) + '%',
          width: (100 * (b - a + 1)) / (max - min + 1) + '%',
        }}
      />
    )
  return (
    <div className="page-block">
      <section className="card v-history">
        <div className="op-flex">
          <h2>{tr('Voice history')}</h2>
          <button className="inline" onClick={() => add('Voice milestone')}>
            <Plus size={16} />
            {tr('Voice milestone')}
          </button>
        </div>
        <div className="v-stats">
          {[
            [tr('Last logged voice type'), voice?.voice || data.profile.voice, voice?.date],
            [tr('Vocal range'), !current.date&&data.profile.rangeUnset?'—':span(current.low, current.high), current.date],
            [
              tr('Comfortable tessitura'),
              span(comfortable?.comfortableLow ?? null, comfortable?.comfortableHigh ?? null),
              comfortable?.date,
            ],
          ].map(([label, v, d]) => (
            <div key={label}>
              <small>{label}</small>
              <strong>{v || '—'}</strong>
              <small>{v ? date(d || '') : tr('Not logged')}</small>
            </div>
          ))}
        </div>
        <details>
          <summary>{tr('Range & voice type history')}</summary>
          <div className="v-key">
            <span>{tr('Vocal range')}</span>
            <span>{tr('Comfortable tessitura')}</span>
          </div>
          {rows.map((r) => (
            <button
              key={r.id}
              className="v-history-row"
              onClick={() =>
                r.kind === 'session'
                  ? open({ kind: 'session', item: r })
                  : open({ kind: 'voiceEntry', item: r })
              }
            >
              <span>
                {date(r.date)}
                {r.kind === 'voiceEntry' && r.voice && <small>{r.voice}</small>}
              </span>
              <span className="v-track">
                {bar(r.low, r.high)}
                {r.kind === 'voiceEntry' && bar(r.comfortableLow, r.comfortableHigh, true)}
              </span>
              <span>
                {span(r.low, r.high)}
                {r.kind === 'voiceEntry' && <small>{span(r.comfortableLow, r.comfortableHigh)}</small>}
              </span>
            </button>
          ))}
          {!data.profile.rangeUnset&&<div className="v-history-row">
            <span>{tr('Starting range')}</span>
            <span className="v-track">{bar(data.profile.low, data.profile.high)}</span>
            <span>{span(data.profile.low, data.profile.high)}</span>
          </div>}
        </details>
      </section>
      <section className="card v-journal">
        <div className="op-flex">
          <h2>{tr('Journal')}</h2>
          <div className="v-buttons">
            <button className="inline" onClick={() => add('Monthly reflection')}>
              <Feather size={16} />
              {tr('Monthly reflection')}
            </button>
            <button className="btn gold" onClick={() => add('Observation')}>
              <Plus />
              {tr('New entry')}
            </button>
          </div>
        </div>
        <div className="v-filters">
          <label>
            <Search size={16} />
            <input
              aria-label={tr('Search journal')}
              type="search"
              placeholder={tr('Search journal')}
              value={q}
              onChange={(e) => type(e.target.value)}
            />
          </label>
          <Select
            label={tr('Entry type')}
            options={[['', 'All types'], ...voiceKinds, 'Sessions']}
            value={kind}
            onChange={select}
          />
          <Select
            label={tr('Month')}
            literal
            options={[
              ['', tr('All months')],
              ...[...new Set([...months, ...(month ? [month] : [])])].map<[string, string]>((m) => [
                m,
                fmt(m + '-01', { month: 'long', year: 'numeric' }),
              ]),
            ]}
            value={month}
            onChange={pick}
          />
        </div>
        {!results.length && (
          <Empty icon={<BookOpen />} heading={tr(timeline.length ? 'No matches' : 'Your voice journal')}>
            {timeline.length ? (
              <button
                className="inline"
                onClick={() => {
                  pick('')
                  select('')
                  type('')
                }}
              >
                {tr('Clear filters')}
              </button>
            ) : (
              <p>{tr('Write a first observation or log a practice session. Both appear here.')}</p>
            )}
          </Empty>
        )}
        {results.map((r, i) => {
          const names = r.kind === 'voiceEntry' ? linkedNames(r, links) : []
          return (
            <div key={r.kind + r.id}>
              {results[i - 1]?.date.slice(0, 7) !== r.date.slice(0, 7) && (
                <div className="eyebrow month">{fmt(r.date, { month: 'long', year: 'numeric' })}</div>
              )}
              {r.kind === 'session' ? (
                <SessionRow s={r} />
              ) : (
                <button className="v-note" onClick={() => open({ kind: 'voiceEntry', item: r })}>
                  <span>{fmt(r.date)}</span>
                  <div>
                    <small>{tr(r.category)}</small>
                    <b>{r.title}</b>
                    <p>
                      {[
                        r.notes || r.feedback || r.lesson || r.sensations || r.next,
                        r.voice,
                        span(r.low, r.high),
                        ...names,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                  <ChevronRight size={16} />
                </button>
              )}
            </div>
          )
        })}
      </section>
    </div>
  )
}
