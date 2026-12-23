'use client'
import { aiEnabled } from '@/lib/ai-availability'
import { Segmented } from './segmented'
import { Batch } from './study-settings'
import { useText } from './locale'
import { coverSrc } from './artwork'
import { FilterBar, ProgrammeSummary, ExportPanel } from './catalogue-controls'
import { defaults, filterPieces } from '@/lib/catalogue'
import { hasText } from './diction'
import { ScoreLinks } from './programmes'
import React, { useState } from 'react'
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Printer,
  Music2,
  Pencil,
  Play,
  Plus,
  Search,
  Download,
  Settings2,
  Target,
} from 'lucide-react'
import { Select, useStudio, Empty } from './context'
import {
  dayFor,
  rangeHistory,
  shift,
  monday,
  total,
  noteName,
  blankSession,
  stages,
  types,
  skills,
  conditions,
  type Session,
  type Goal,
} from '@/lib/studio'
import { SessionRow, PieceRow, RangeCard, ActivityCard, Tasks, Plot } from './overview'

function SearchBox({
  value,
  placeholder,
  onChange,
}: {
  value: string
  placeholder: string
  onChange: (q: string) => void
}) {
  return (
    <label className="search">
      <Search size={18} />
      <input
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        type="search"
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  )
}
export function Journal() {
  const { tr, fmt, duration } = useText()

  const { data, now, open, start } = useStudio()
  const [q, setQ] = useState(''),
    [type, setType] = useState('All types')
  const rows = data.sessions.filter(
    (s) =>
      (type === 'All types' || s.type === type) &&
      [
        s.focus,
        s.type,
        s.notes,
        s.date,
        s.next,
        ...data.exercises.filter((x) => s.exercises?.includes(x.id)).map((x) => x.title),
        ...data.allPieces.filter((p) => s.pieces.includes(p.id)).map((p) => p.title),
      ]
        .join(' ')
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  )
  const add = () => open({ kind: 'session', item: blankSession(now) })
  return (
    <div className="page-block">
      <div className="toolbar">
        <SearchBox placeholder={tr('Search sessions or notes')} value={q} onChange={setQ} />
        <Select
          label={tr('Session type')}
          value={type}
          onChange={setType}
          options={['All types', ...types]}
        />
        <span className="grow" />
        <button className="btn gold" onClick={add}>
          <Plus />
          {tr('Log session')}
        </button>
      </div>
      {data.sessions[0]?.next && (
        <section className="card next-block">
          <div className="card-head">
            <h2>{tr('Next practice')}</h2>
            <button className="inline" onClick={() => start()}>
              <Play size={16} />
              {tr('Practice')}
            </button>
          </div>
          <p className="notes">{data.sessions[0].next}</p>
        </section>
      )}
      <section className="card">
        {rows.length ? (
          <>
            <div className="card-head">
              <h2>{tr('Sessions')}</h2>
              <small>
                {rows.length} {tr('total ·')} {duration(total(rows))}
              </small>
            </div>
            {rows.map((s, i) => (
              <React.Fragment key={s.id}>
                {s.date.slice(0, 7) !== rows[i - 1]?.date.slice(0, 7) && (
                  <div className="eyebrow month">{fmt(s.date, { month: 'long', year: 'numeric' })}</div>
                )}
                <SessionRow s={s} />
              </React.Fragment>
            ))}
          </>
        ) : data.sessions.length ? (
          <Empty major icon={<Search />} heading={tr('No matching sessions')}>
            <button
              className="inline"
              onClick={() => {
                setQ('')
                setType('All types')
              }}
            >
              {tr('Clear filters')}
            </button>
          </Empty>
        ) : (
          <Empty major icon={<BookOpen />} heading={tr('Your first session')}>
            <p>
              {tr(
                'Log a lesson or practice session to start tracking your range, technique and teacher feedback.',
              )}
            </p>
            <button className="btn outline" onClick={add}>
              {tr('Log a session')}
            </button>
          </Empty>
        )}
      </section>
    </div>
  )
}
export function Repertoire() {
  const { tr, count: plural, fmt } = useText()

  const { data, open } = useStudio()
  const [q, setQ] = useState('')
  const [f, change] = useState(defaults)
  const [selected, select] = useState('')
  const [showExport, show] = useState(false)
  const [subset,subsetTo]=useState('My pieces')
  const active = data.programmes.find((l) => l.id === selected)
  const byId = new Map(data.pieces.map((p) => [p.id, p]))
  const source = active ? active.pieces.flatMap((id) => byId.get(id) || []) : subset==='My roles'?data.pieces.filter(p=>p.role||p.category==='Role'):data.pieces
  function reset() {
    setQ('')
    change(defaults)
  }
  function choose(id: string) {
    select(id)
    reset()
    show(false)
  }
  function edit() {
    open({ kind: 'programme', item: active, onSaved: choose })
  }
  const list = filterPieces(source, q, f, stages, tr)
  const filtered = source.length !== list.length
  const recentlyPracticed = data.sessions.flatMap(session => session.pieces).map(id => byId.get(id)).find(Boolean)
  const featured = !active && !q && !filtered ? recentlyPracticed ?? source.find(p => p.id === 'atlas') ?? source[0] : undefined
  return (
    <div className="page-block rep-page">
      <Segmented className="voice-tabs">{['My pieces','My roles','Programs','Collections'].map(t=><button key={t} aria-pressed={subset===t} onClick={()=>{subsetTo(t);choose('')}}>{tr(t)}</button>)}</Segmented>
      {(subset==='Programs'||subset==='Collections')&&<div className="flow-list">
        {data.programmes.filter(x=>(x.event==='Other')===(subset==='Collections')).map(x=><button key={x.id} onClick={()=>choose(x.id)}>{x.title} · {x.pieces.length}</button>)}
        <button onClick={()=>open({kind:'programme',onSaved:choose})}>+ {tr('New list')}</button>
      </div>}
      <div className="toolbar">
        <SearchBox placeholder={tr('Title, composer or language')} value={q} onChange={setQ} />
        <span className="grow" />
        <button
          className="btn outline"
          disabled={!source.length}
          aria-expanded={showExport}
          onClick={() => show(!showExport)}
        >
          <Download />
          {tr('Export')}
        </button>
        <button className="btn gold" onClick={() => (active ? edit() : open({ kind: 'piece' }))}>
          <Plus />
          {active ? tr('Add pieces') : tr('Add piece')}
        </button>
      </div>
      {aiEnabled && <Batch key={selected} pieces={source} />}
      {showExport && source.length > 0 && (
        <ExportPanel key={active?.id || 'collection'} items={source} programme={active} />
      )}
      <section className="card catalogue">
        <div className="list-switch">
          <Segmented className="list-tabs">
            <button aria-pressed={!active} onClick={() => choose('')}>
              {tr('My collection')}
            </button>
            {data.programmes.map((l) => (
              <button key={l.id} aria-pressed={l.id === active?.id} onClick={() => choose(l.id)}>
                <img src={coverSrc(l)} alt="" />
                <span>{l.title}</span>
              </button>
            ))}
          </Segmented>
          <button className="inline" onClick={() => open({ kind: 'programme', onSaved: choose })}>
            <Plus size={16} />
            {tr('New list')}
          </button>
        </div>
        <div className={active ? 'programme-banner' : ''}>
          {active && (
            <button
              className="cover-trigger"
              aria-label={tr('View list cover')}
              onClick={() => open({ kind: 'cover', item: active })}
            >
              <img src={coverSrc(active)} alt="" />
            </button>
          )}
          <div className="grow">
            {active && (
              <div className="eyebrow event-type">
                {tr(active.event)}
                {active.date
                  ? ' · ' + fmt(active.date, { day: 'numeric', month: 'long', year: 'numeric' })
                  : ''}
              </div>
            )}
            <div className="card-head">
              <h2 className="grow">{active?.title || tr('My collection')}</h2>
              {active && (
                <button className="inline" onClick={edit}>
                  <Pencil size={15} />
                  {tr('Edit list')}
                </button>
              )}
              <small>
                {filtered ? list.length + ' / ' : ''}
                {plural(source.length, 'piece', 'pieces')}
              </small>
            </div>
          </div>
        </div>
        {active?.description && <p className="notes">{active.description}</p>}
        {active?.notes && (
          <details className="programme-notes">
            <summary>{tr('Programme notes')}</summary>
            <p className="notes">{active.notes}</p>
          </details>
        )}
        {active && <ProgrammeSummary items={source} />}
        {source.length > 0 && <FilterBar key={active?.id || 'all'} items={source} f={f} change={change} />}
        {filtered && list.length > 0 && (
          <button className="inline" onClick={reset}>
            {tr('Clear filters')}
          </button>
        )}
        <div className={'edition-collection' + (featured ? ' has-featured' : '')}>
          <div className="edition-collection-list">
        {active && !source.length ? (
          <Empty icon={<Music2 />} heading={tr('Choose your programme')}>
            <button className="inline" onClick={edit}>
              {tr('Choose pieces')}
            </button>
          </Empty>
        ) : list.length ? (
          list.map((p) => (
            <div className="programme-row" key={p.id}>
              {active && <small>{source.indexOf(p) + 1}.</small>}
              <PieceRow item={p} full />
              {hasText(p) && (
                <button
                  className="ipa-link"
                  aria-label={'Text and IPA for ' + p.title}
                  onClick={() => open({ kind: 'ipa', item: p })}
                >
                  {tr('IPA')}
                </button>
              )}
              {(p.score || p.drive) && <ScoreLinks p={p} compact />}
            </div>
          ))
        ) : (
          <Empty icon={<Music2 />} heading={tr('No matching pieces')}>
            {data.pieces.length > 0 && (
              <button className="inline" onClick={reset}>
                {tr('Clear filters')}
              </button>
            )}
          </Empty>
        )}
          </div>
          {featured && (
            <section className="edition-feature-piece" aria-label={tr('Featured piece')}>
              <img src={coverSrc(featured)} alt="" />
              <div>
                <span className="eyebrow">{tr(recentlyPracticed ? 'Continue studying' : 'Featured piece')}</span>
                <h3>{featured.title}</h3>
                <p>{featured.composer}</p>
                <button className="btn outline" onClick={() => open({ kind: 'detail', item: featured })}>
                  {tr('Open piece')}
                </button>
              </div>
            </section>
          )}
        </div>
      </section>
    </div>
  )
}
const avg = (sessions: Session[], i: number) => {
  const valid = sessions.map((s) => s.ratings[i]).filter(Boolean)
  return valid.length ? valid.reduce((a, b) => a + b) / valid.length : 0
}
function Technique() {
  const { tr, fmt } = useText()

  const { data, now, open } = useStudio()
  const [count, setCount] = useState('30 days'),
    [idx, setIdx] = useState(0)
  const n = parseInt(count)
  const current = data.sessions.filter((s) => s.date > shift(now, -n) && s.date <= now)
  const prior = data.sessions.filter((s) => s.date > shift(now, -2 * n) && s.date <= shift(now, -n))
  const rated = current.filter((s) => s.ratings.some(Boolean))
  const points = current
    .filter((s) => s.ratings[idx])
    .slice(0, 12)
    .reverse()
    .map((s) => ({
      start: s.date,
      end: s.date,
      value: s.ratings[idx],
      name: fmt(s.date),
      label: fmt(s.date),
    }))
  return (
    <section className="card technique">
      <div className="card-head">
        <h2>{tr('Technique')}</h2>
        <Select
          small
          label={tr('Technique period')}
          options={['7 days', '30 days', '90 days', '365 days']}
          value={count}
          onChange={setCount}
        />
      </div>
      <p className="hint">
        {tr('Average self-ratings out of 5 compared with the previous')} {tr(count)}
        {tr('. Unrated skills are excluded.')}
      </p>
      {skills.map((title, i) => {
        const v = avg(current, i),
          prev = avg(prior, i),
          delta = v && prev ? Math.round((v - prev) * 10) / 10 : null
        return (
          <button
            key={i}
            className={'skill-bar ' + (i === idx ? 'selected' : '')}
            onClick={() => setIdx(i)}
            aria-pressed={i === idx}
          >
            <span>{tr(title)}</span>
            <span className="line">
              <i style={{ width: v * 20 + '%' }} />
            </span>
            <b>{v ? v.toFixed(1) : '–'}</b>
            <small>{delta === null ? '' : delta > 0 ? '+' + delta : delta}</small>
          </button>
        )
      })}
      {!rated.length ? (
        <button className="inline add-ex" onClick={() => open({ kind: 'session', item: blankSession(now) })}>
          <Plus size={16} />
          {tr('Log a rating')}
        </button>
      ) : (
        <>
          <div className="subhead">
            <h3>{tr(skills[idx])}</h3>
            <span>{points.length === 1 ? '1 rating' : points.length + ' ratings'}</span>
          </div>
          {points.length > 0 ? (
            <Plot points={points} units="/ 5" max={5} min={1} />
          ) : (
            <small>{tr('Choose a rated skill to see the trend.')}</small>
          )}
        </>
      )}
    </section>
  )
}
export function Progress() {
  const { tr, fmt, duration } = useText()

  const { data, now, open } = useStudio()
  const month = data.sessions.filter((s) => s.date > shift(now, -30) && s.date <= now)
  const active = new Set(month.map((s) => s.date))
  const last = monday(now)
  const sum = total(data.sessions.filter((s) => s.date >= last && s.date <= now))
  const planned = Array.from({ length: 7 }, (_, i) => total(dayFor(shift(last, i), data).tasks)).reduce(
    (a, b) => a + b,
    0,
  )
  const range = rangeHistory(data)
  return (
    <div className="page-block">
      <LessonReview />
      <div className="card facts">
        {[
          ['Practice · 30 days', duration(total(month))],
          ['Sessions · 30 days', month.length],
          ['Active days · 30 days', active.size],
          ['Weekly plan', planned ? Math.round((sum * 100) / planned) + '%' : 'Rest'],
        ].map(([label, v]) => (
          <div key={label}>
            <small>{tr(String(label))}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <div className="dashboard progress-grid">
        <div className="page-block">
          <ActivityCard actual />
          <RangeCard />
          <VoiceCheck />
        </div>
        <div className="page-block">
          <Technique />
          <section className="card">
            <div className="card-head">
              <h2>{tr('Range history')}</h2>
              <button className="inline" onClick={() => open({ kind: 'range' })}>
                {tr('Edit')}
              </button>
            </div>
            <div className="range-history">
              {(data.profile.rangeUnset?range:[...range, { date: '', id: 'baseline', low: data.profile.low, high: data.profile.high }]).map(
                (s) => (
                  <div key={s.id}>
                    <span>
                      {s.date
                        ? fmt(s.date, { day: 'numeric', month: 'short', year: 'numeric' })
                        : tr('Starting range')}
                    </span>
                    <b>
                      {noteName(s.low!)} – {noteName(s.high!)}
                    </b>
                    <small>
                      {s.high! - s.low!} {tr('st')}
                    </small>
                  </div>
                ),
              )}
            </div>
            <button
              className="inline add-ex"
              onClick={() =>
                open({ kind: 'session', item: { ...blankSession(now, 5), focus: 'Range check' } })
              }
            >
              <Plus size={16} />
              {tr('Log range check')}
            </button>
          </section>
        </div>
      </div>
    </div>
  )
}
function GoalRow({ goal: g }: { goal: Goal }) {
  const { tr, fmt } = useText()

  const { save, open, now } = useStudio()
  return (
    <div className={'goal-row ' + (g.done ? 'checked' : '')}>
      <button
        className="tick"
        aria-label={(g.done ? 'Reopen ' : 'Complete ') + g.title}
        onClick={() => save({ ...g, done: !g.done })}
      >
        {g.done && <Check size={14} />}
      </button>
      <button className="grow" onClick={() => open({ kind: 'goal', item: g })}>
        <b>{g.title}</b>
        <small>
          {g.done ? tr('Complete') : g.date < now ? tr('Overdue') : tr('Due')} ·{' '}
          {fmt(g.date, { day: 'numeric', month: 'short', year: 'numeric' })}
        </small>
      </button>
      <button
        className="iconbtn"
        aria-label={'Edit ' + g.title}
        onClick={() => open({ kind: 'goal', item: g })}
      >
        <Pencil size={16} />
      </button>
    </div>
  )
}
import { Schedule } from './calendar'
export function Planner() {
  const { tr, fmt, shortDay, duration } = useText()

  const { data, now, open } = useStudio()
  const [d, setD] = useState(now)
  const day = dayFor(d, data)
  const sessions = data.sessions.filter((s) => s.date === d)
  const pieces = data.pieces
    .filter((p) => p.stage !== 'Archived' && p.target)
    .sort((a, b) => a.target.localeCompare(b.target))
  return (
    <div className="page-block">
      <Schedule date={d} setDate={setD} />
      <div className="dashboard planner-body">
        <section className="card">
          <div className="card-head">
            <h2>
              {d === now ? tr('Today’s plan') : fmt(d, { weekday: 'long', day: 'numeric', month: 'short' })}
            </h2>
            <button className="inline" onClick={() => open({ kind: 'day', item: day })}>
              <Pencil size={16} />
              {tr('Edit plan')}
            </button>
          </div>
          <div className="plan-info">
            <Clock3 size={15} />
            {duration(total(day.tasks))} {tr('planned ·')} {duration(total(sessions))} {tr('logged')}
          </div>
          <Tasks day={day} editable={d <= now} />
          <div className="subhead">
            <h3>{tr('Sessions')}</h3>
            {d <= now && (
              <button
                className="inline"
                onClick={() => open({ kind: 'session', item: blankSession(d, total(day.tasks) || 30) })}
              >
                <Plus size={16} />
                {tr('Log session')}
              </button>
            )}
          </div>
          {sessions.length ? (
            sessions.map((s) => <SessionRow key={s.id} s={s} />)
          ) : (
            <small>
              {d <= now ? tr('No sessions logged for this day.') : tr('Log your practice on the day.')}
            </small>
          )}
          <div className="actions">
            <button className="inline" onClick={() => open({ kind: 'settings' })}>
              <Settings2 size={17} />
              {tr('Edit weekly template')}
            </button>
          </div>
        </section>
        <div className="page-block">
          <section className="card">
            <div className="card-head">
              <h2>{tr('Goals')}</h2>
              <button className="inline" onClick={() => open({ kind: 'goal' })}>
                <Plus size={16} />
                {tr('New goal')}
              </button>
            </div>
            {data.goals.length ? (
              data.goals.map((g) => <GoalRow goal={g} key={g.id} />)
            ) : (
              <Empty icon={<Target />} heading={tr('Your next milestone')}>
                <p>{tr('Set a date for a technical goal, audition or performance.')}</p>
                <button className="inline" onClick={() => open({ kind: 'goal' })}>
                  {tr('Add a goal')}
                </button>
              </Empty>
            )}
          </section>
          {pieces.length > 0 && (
            <section className="card">
              <h2>{tr('Piece deadlines')}</h2>
              {pieces.map((p) => (
                <button key={p.id} className="goal-row" onClick={() => open({ kind: 'detail', item: p })}>
                  {p.title}
                  <small>{fmt(p.target)}</small>
                </button>
              ))}
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
function VoiceCheck() {
  const { tr, fmt } = useText()

  const { data, open, now } = useStudio()
  const recent = data.sessions.filter((s) => s.before && s.after && s.date > shift(now, -30) && s.date <= now)
  const tired = recent.filter((s) => s.before! > s.after!).length
  const steady = recent.filter((s) => s.before === s.after).length
  return (
    <section className="card">
      <div className="card-head">
        <h2>{tr('Vocal freshness')}</h2>
        <small>{tr('30 days')}</small>
      </div>
      {!recent.length ? (
        <>
          <p className="hint">
            {tr(
              'Rate how your voice feels before and after a session to see how often you finish feeling fresher, the same or more tired.',
            )}
          </p>
          <button className="inline" onClick={() => open({ kind: 'session', item: blankSession(now) })}>
            <Plus size={16} />
            {tr('Log a session')}
          </button>
        </>
      ) : (
        <>
          <div className="voice-summary">
            {[
              ['Fresher', recent.length - tired - steady],
              ['No change', steady],
              ['More tired', tired],
            ].map(([label, n]) => (
              <div key={label}>
                <strong>{n}</strong>
                <small>{tr(String(label))}</small>
              </div>
            ))}
          </div>
          {recent.slice(0, 4).map((s) => (
            <button key={s.id} className="check-line" onClick={() => open({ kind: 'session', item: s })}>
              <span>{fmt(s.date)}</span>
              <small>
                {tr(conditions[s.before!])} {tr('to')} {tr(conditions[s.after!])}
              </small>
              <ChevronRight size={15} />
            </button>
          ))}
        </>
      )}
    </section>
  )
}
function LessonReview() {
  const { tr, count: plural, fmt, duration } = useText()

  const { data, now } = useStudio()
  const [expanded, setExpanded] = useState(false),
    [span, setSpan] = useState('30 days')
  const days = Number.parseInt(span)
  const start = shift(now, -days + 1)
  const list = data.sessions.filter((s) => s.date >= start && s.date <= now)
  const prior = data.sessions.filter((s) => s.date >= shift(start, -days) && s.date < start)
  const dates = { day: 'numeric', month: 'short', year: 'numeric' } as const
  const rated = skills
    .map((title, i) => ({
      title,
      mean: avg(list, i),
      old: avg(prior, i),
      n: list.filter((s) => s.ratings[i]).length,
    }))
    .filter((s) => s.mean)
  const pieces = data.allPieces
    .map((p) => ({ p, n: list.filter((s) => s.pieces.includes(p.id)).length }))
    .filter((x) => x.n)
    .sort((a, b) => b.n - a.n)
  return (
    <div className={'review' + (expanded ? ' card opened' : '')}>
      <div className="review-actions">
        {expanded && (
          <>
            <Select
              label={tr('Review period')}
              value={span}
              options={['7 days', '30 days', '90 days', '365 days']}
              onChange={setSpan}
              small
            />
            {!!list.length && (
              <button className="inline" onClick={() => window.print()}>
                <Printer size={16} />
                {tr('Print / PDF')}
              </button>
            )}
          </>
        )}
        <button className="btn outline" onClick={() => setExpanded(!expanded)}>
          <BookOpen />
          {expanded ? tr('Close') : tr('Lesson review')}
        </button>
      </div>
      {expanded && (
        <div className="report">
          <div className="eyebrow">
            {data.profile.name} · {data.profile.voice}
          </div>
          <h2>{tr('Lesson review')}</h2>
          <p>
            {fmt(start, dates)} – {fmt(now, dates)}
          </p>
          {!list.length ? (
            <p className="hint">
              {tr('No sessions in this period. Choose a longer period or log your practice.')}
            </p>
          ) : (
            <>
              <p>
                {plural(list.length, 'session', 'sessions')} · {duration(total(list))} ·{' '}
                {data.clips.filter((c) => c.date >= start && c.date <= now).length} {tr('recordings')}
              </p>
              {!!rated.length && (
                <>
                  <h3>{tr('Technique')}</h3>
                  <div className="report-line">
                    <small>{tr('Self-rating')}</small>
                    <small>{tr('Entries')}</small>
                    <small>{tr('Mean / 5')}</small>
                    <small>{tr('Previous')}</small>
                  </div>
                  {rated.map((r) => (
                    <div className="report-line" key={r.title}>
                      <span>{tr(r.title)}</span>
                      <span>{r.n}</span>
                      <b>{r.mean.toFixed(1)}</b>
                      <span>{r.old ? r.old.toFixed(1) : '–'}</span>
                    </div>
                  ))}
                </>
              )}
              {!!pieces.length && (
                <>
                  <h3>{tr('Repertoire')}</h3>
                  {pieces.map(({ p, n }) => (
                    <p key={p.id}>
                      {p.title} · {p.composer} · {plural(n, 'session', 'sessions')}
                    </p>
                  ))}
                </>
              )}
              <h3>{tr('Session notes')}</h3>
              {list.map((s) => (
                <article key={s.id}>
                  <b>
                    {fmt(s.date, dates)} · {s.focus}
                  </b>
                  <div>
                    {tr(s.type)} · {duration(s.minutes)}
                    {s.low && s.high ? ' · ' + noteName(s.low) + ' – ' + noteName(s.high) : ''}
                    {s.after && s.before ? ' · ' + conditions[s.before] + ' to ' + conditions[s.after] : ''}
                  </div>
                  {s.notes && <p>{s.notes}</p>}
                  {s.next && (
                    <p>
                      <i>{tr('Next time')}</i> · {s.next}
                    </p>
                  )}
                </article>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  )
}
