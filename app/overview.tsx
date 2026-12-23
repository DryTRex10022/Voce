'use client'
import { CalendarCheck as PlanIcon, Clock3 as TimeIcon, AudioLines as RangeIcon, ListMusic as ReadyIcon } from 'lucide-react'
import { Segmented } from './segmented'
import { RecentAwards } from './achievements'
import { timeLabel } from '@/lib/catalogue'
import { useText } from './locale'
import { coverSrc } from './artwork'
import { Fragment,useState, useEffect, useRef, useId } from 'react'
import { ChevronRight, Pencil, Check, Clock3, AudioLines, Music2 } from 'lucide-react'
import { Select, useStudio, Empty } from './context'
import {
  dayFor,
  shift,
  monday,
  total,
  noteName,
  latestRange,
  blankSession,
  type Day,
  type Piece,
  type Session,
} from '@/lib/studio'
import { Keyboard } from './tools'

export type Point = { label: string; name: string; value: number; start: string; end: string }
export function Plot({
  points,
  onClick,
  units = 'min',
  max,
  min = 0,
  active = -1,
}: {
  points: Point[]
  onClick?: (p: Point) => void
  units?: string
  max?: number
  min?: number
  active?: number
}) {
  const { tr } = useText()
  const unitLabel = units === 'min' ? tr('min') : units
  const suffix = units === 'min' ? ' ' + unitLabel : ''
  const ref = useRef<HTMLDivElement>(null)
  const id = useId().replace(/:/g, '')
  const [width, setWidth] = useState(460)
  const [hover, setHover] = useState(-1)
  useEffect(() => {
    const el = ref.current!
    const measure = () => setWidth(Math.max(100, el.clientWidth))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const top = Math.max(...points.map((p) => p.value), 1)
  const ceiling = max || (top <= 60 ? 60 : Math.ceil(top / 40) * 40)
  const h = 140,
    shiftX = Math.max(37, (String(ceiling).length + suffix.length) * 7 + 7),
    endX = width - 20
  const xx = (i: number) => shiftX + (endX - shiftX) * (points.length === 1 ? 0.5 : i / (points.length - 1))
  const xy = (v: number) => h + 12 - (h * (v - min)) / (ceiling - min)
  const xyPairs = points.map((p, i) => [xx(i), xy(p.value)])
  const path = xyPairs
    .map(([x, y], i) => {
      if (!i) return 'M' + x + ' ' + y
      const [a, b] = xyPairs[i - 1],
        prev = xyPairs[i - 2] || xyPairs[i - 1],
        next = xyPairs[i + 1] || xyPairs[i]
      const slope = (l: number, m: number, r: number) =>
        (l - m) * (m - r) <= 0
          ? 0
          : Math.sign(r - l) * Math.min(Math.abs((r - l) / 2), Math.abs(m - l) * 1.5, Math.abs(r - m) * 1.5)
      const c1 = b - (i === 1 ? (b - y) / 3 : -slope(prev[1], b, y) / 3)
      const c2 = y + (i === xyPairs.length - 1 ? (b - y) / 3 : -slope(b, y, next[1]) / 3)
      return 'C' + (a + (x - a) * 0.41) + ' ' + c1 + ' ' + (x - (x - a) * 0.41) + ' ' + c2 + ' ' + x + ' ' + y
    })
    .join(' ')
  const step =
    points.length > 8 ? (width < 500 ? Math.ceil(points.length / 5) : Math.ceil(points.length / 8)) : 1
  const focus = hover < 0 ? active : hover
  return (
    <div ref={ref} className="plot" onMouseLeave={() => setHover(-1)}>
      <svg
        width="100%"
        height="100%"
        viewBox={'0 0 ' + width + ' 185'}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={'g' + id} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#d7a55c" stopOpacity=".33" />
            <stop offset="100%" stopColor="#bc8541" stopOpacity=".012" />
          </linearGradient>
        </defs>
        {Array.from({ length: 5 }, (_, i) => {
          const v = min + ((ceiling - min) * i) / 4
          return (
            <g key={i}>
              <line
                x1={shiftX}
                x2={endX}
                y1={xy(v)}
                y2={xy(v)}
                stroke="#ffffff"
                opacity=".115"
                strokeDasharray={i ? '3 4' : ''}
              />
              <text x="0" y={xy(v) + 4}>
                {Math.round(v)}
                {suffix}
              </text>
            </g>
          )
        })}
        {points.length > 1 && (
          <>
            <path d={path + 'L' + endX + ' ' + (h + 12) + 'H' + shiftX + 'Z'} fill={'url(#g' + id + ')'} />
            <path
              d={path}
              fill="none"
              stroke="#e1bd80"
              strokeLinecap="round"
              strokeWidth="2.35"
              vectorEffect="non-scaling-stroke"
            />
          </>
        )}
        {points.map((p, i) => (
          <g key={i}>
            {focus === i && (
              <>
                <line
                  x1={xx(i)}
                  x2={xx(i)}
                  y1={xy(p.value)}
                  y2={h + 12}
                  stroke="#e2bb7b"
                  opacity=".45"
                  strokeDasharray="3 4"
                />
                <circle cx={xx(i)} cy={xy(p.value)} r={10} fill="#e1bb79" opacity=".17" />
              </>
            )}
            {(points.length <= 14 || i === focus) && (
              <circle
                cx={xx(i)}
                cy={xy(p.value)}
                r={i === focus ? 4.8 : 3.75}
                fill={i === focus ? '#f7d291' : '#211e1a'}
                stroke="#eacf9b"
                strokeWidth="1.8"
              />
            )}
            {(i % step === 0 || (i === focus && points.length === 7)) && (
              <text x={xx(i)} y={181} className={i === active ? 'today' : ''} textAnchor="middle">
                {p.label}
              </text>
            )}
          </g>
        ))}
      </svg>
      {points.map((p, i) => (
        <button
          type="button"
          className="point"
          key={i}
          style={{
            left: xx(i),
            width: Math.max(6, (endX - shiftX) / Math.max(1, points.length - 1)),
            cursor: onClick ? 'pointer' : 'default',
          }}
          aria-label={p.name + ', ' + p.value + ' ' + unitLabel}
          onFocus={() => setHover(i)}
          onBlur={() => setHover(-1)}
          onMouseEnter={() => setHover(i)}
          onClick={() => {
            setHover(i)
            onClick?.(p)
          }}
        />
      ))}
      {points[hover] && (
        <div
          className="tip"
          style={{
            left: Math.max(66, Math.min(width - 66, xx(hover))),
            top: (xy(points[hover].value) / 185) * 100 + '%',
          }}
        >
          {points[hover].name} · {points[hover].value} {unitLabel}
        </div>
      )}
    </div>
  )
}
export function ActivityCard({ actual = false }: { actual?: boolean }) {
  const { tr, count: plural, fmt, shortDay, duration } = useText()

  const { data, now, open } = useStudio()
  const [period, setPeriod] = useState('This week')
  const [showLogged, setLogged] = useState<boolean | null>(null)
  const anchor = monday(now)
  const weeks = period === '12 weeks'
  const start =
    period === 'This week'
      ? anchor
      : period === 'Last week'
        ? shift(anchor, -7)
        : weeks
          ? shift(anchor, -77)
          : shift(now, -29)
  const count = period === '30 days' ? 30 : weeks ? 12 : 7
  const span = weeks ? 7 : 1
  const until = shift(start, count * span)
  const sessions = data.sessions.filter((s) => s.date >= start && s.date <= now && s.date < until)
  const logged = showLogged ?? (actual || data.sessions.some((s) => s.date <= now))
  const points: Point[] = Array.from({ length: count }, (_, i) => {
    const d = shift(start, i * span),
      end = shift(d, span - 1)
    const value = logged
      ? total(sessions.filter((s) => s.date >= d && s.date <= end))
      : Array.from({ length: span }, (_, k) => total(dayFor(shift(d, k), data).tasks)).reduce(
          (a, b) => a + b,
          0,
        )
    return {
      start: d,
      end,
      label: count === 7 ? shortDay(d) : fmt(d),
      name: fmt(d) + (weeks ? ' ' + tr('week') : ''),
      value,
    }
  })
  const sum = points.reduce((s, p) => s + p.value, 0)
  const [selected, setSelected] = useState<Point | null>(null)
  const days = logged
    ? new Set(sessions.map((s) => s.date)).size
    : Array.from({ length: count * span }, (_, i) => dayFor(shift(start, i), data).tasks.length).filter(
        Boolean,
      ).length
  return (
    <section className="card activity">
      <div className="card-head">
        <h2>{tr('Practice activity')}</h2>
        <Select
          small
          label={tr('Activity period')}
          options={['This week', 'Last week', '30 days', '12 weeks']}
          value={period}
          onChange={(v) => {
            setPeriod(v)
            setSelected(null)
          }}
        />
      </div>
      <div className="activity-stats">
        <div className="big-stats">
          <strong>{duration(sum)}</strong>
          <span>{plural(days, 'day', 'days')}</span>
        </div>
        <Segmented className="swap" role="group" aria-label={tr('Activity source')}>
          {['Planned', 'Logged'].map((title, i) => (
            <button
              key={title}
              aria-pressed={logged === !!i}
              onClick={() => {
                setLogged(!!i)
                setSelected(null)
              }}
            >
              {tr(title)}
            </button>
          ))}
        </Segmented>
      </div>
      <Plot
        points={points}
        active={points.findIndex((p) => now >= p.start && now <= p.end)}
        onClick={(p) => {
          if (!logged && !weeks) open({ kind: 'day', item: dayFor(p.start, data) })
          else setSelected(p.start === selected?.start ? null : p)
        }}
      />
      {selected && (
        <div className="chart-detail">
          <span>
            {fmt(selected.start)}
            {weeks ? ' – ' + fmt(selected.end) : ''} · {duration(selected.value)}
          </span>
          {logged &&
            sessions
              .filter((s) => s.date >= selected.start && s.date <= selected.end)
              .map((s) => (
                <button key={s.id} className="inline" onClick={() => open({ kind: 'session', item: s })}>
                  {s.focus} · {duration(s.minutes)}
                </button>
              ))}
          {logged && selected.value === 0 && selected.start <= now && (
            <button
              className="inline"
              onClick={() => open({ kind: 'session', item: blankSession(selected.start) })}
            >
              {tr('Log session')}
            </button>
          )}
          <button className="inline" onClick={() => setSelected(null)}>
            {tr('Close')}
          </button>
        </div>
      )}
    </section>
  )
}
export function PieceRow({ item: p, full = false }: { item: Piece; full?: boolean }) {
  const { tr } = useText()

  const { open } = useStudio()
  return (
    <button className="piece-row" onClick={() => open({ kind: 'detail', item: p })}>
      <img alt="" src={coverSrc(p)} />
      <span className="grow cut">
        <b>{p.title}</b>
        <small>
          {p.composer}
          {full ? ' · ' + p.language : ''}
          {full && p.seconds ? ' · ' + timeLabel(p.seconds) : ''}
        </small>
        {full && <small className="compact-stage">{tr(p.stage)}</small>}
        {full && (p.work || p.role) && <small>{[p.work, p.role].filter(Boolean).join(' · ')}</small>}
      </span>
      {full && <span className="tag">{tr(p.stage)}</span>}
      <ChevronRight size={17} />
    </button>
  )
}
export function Tasks({ day, editable = true }: { day: Day; editable?: boolean }) {
  const { tr } = useText()

  const { save, busy, open, now, toast } = useStudio()
  async function toggle(i: number) {
    const next = { ...day, tasks: day.tasks.map((t, k) => (i === k ? { ...t, done: !t.done } : t)) }
    if ((await save(next)) && next.tasks.every((t) => t.done))
      toast('Plan complete. Log your session to count the time.')
  }
  return (
    <div className="tasks">
      {!day.tasks.length && <p className="muted">{tr('Rest day')}</p>}
      {day.tasks.map((t, i) => (
        <button
          role={editable ? 'checkbox' : undefined}
          aria-checked={editable ? t.done : undefined}
          key={i}
          disabled={busy}
          className={t.done ? 'checked' : ''}
          onClick={() => (editable && day.id <= now ? toggle(i) : open({ kind: 'day', item: day }))}
        >
          <span className="tick">{t.done && <Check size={14} />}</span>
          <span className="grow">{day.rev ? t.title : tr(t.title)}</span>
          <small>
            {t.minutes} {tr('min')}
          </small>
        </button>
      ))}
    </div>
  )
}
export function RangeCard() {
  const { tr, count: plural, fmt } = useText()

  const { data, open } = useStudio()
  const { low, high, date } = latestRange(data)
  if(!date&&data.profile.rangeUnset)return <button className="btn outline" onClick={()=>open({kind:'range'})}>{tr('Edit range')}</button>
  return (
    <section className="card range">
      <div className="card-head">
        <h2>{tr('Vocal range')}</h2>
        <button className="inline" onClick={() => open({ kind: 'pitch' })}>
          <AudioLines size={17} />
          {tr('Pitch monitor')}
        </button>
      </div>
      <div className="range-stats">
        <strong>
          {noteName(low)} <i>–</i> {noteName(high)}
        </strong>
        <span>{plural(high - low, 'semitone', 'semitones')}</span>
        <button aria-label={tr('Edit range')} className="iconbtn" onClick={() => open({ kind: 'range' })}>
          <Pencil size={15} />
        </button>
      </div>
      <Keyboard low={low} high={high} />
      <div className="key-info">
        <span>
          {date
            ? tr('Last logged') + ' · ' + fmt(date, { day: 'numeric', month: 'short', year: 'numeric' })
            : tr('Starting range')}
        </span>
        <span>{tr('Tap a key to play')}</span>
      </div>
    </section>
  )
}
export function SessionRow({ s }: { s: Session }) {
  const { tr, fmt, duration } = useText()

  const { open, data } = useStudio()
  const titles = data.allPieces
    .filter((p) => s.pieces.includes(p.id))
    .map((p) => p.title)
    .join(', ')
  return (
    <button className="session-row" onClick={() => open({ kind: 'session', item: s })}>
      <span className="date-box">
        {fmt(s.date, { day: '2-digit' })}
        <small>{fmt(s.date, { month: 'short' })}</small>
      </span>
      <span className="grow cut">
        <b>{s.focus}</b>
        <small>
          {tr(s.type)}
          {titles ? ' · ' + titles : ''}
          {s.low !== null && s.high !== null ? ' · ' + noteName(s.low) + '–' + noteName(s.high) : ''}
        </small>
      </span>
      <span className="length">
        <Clock3 size={15} />
        {duration(s.minutes)}
      </span>
      <ChevronRight size={17} />
    </button>
  )
}
import { ComingUp } from './calendar'
export function StudioProgress() {
  const { data, now, go, open } = useStudio()
  const { tr, duration } = useText()
  const today = dayFor(now, data).tasks
  const week = monday(now)
  const minutes = total(data.sessions.filter(s => s.date >= week && s.date <= now))
  const active = data.pieces.filter(p => p.stage !== 'Archived')
  const ready = active.filter(p => ['Performance ready', 'Performed'].includes(p.stage))
  const range = latestRange(data)
  const metrics = [
    [tr('Today’s plan'), today.filter(t => t.done).length + ' / ' + today.length, 'day', PlanIcon],
    [tr('This week') + ' · ' + tr('Logged'), duration(minutes), 'Progress', TimeIcon],
    [tr('Vocal range'), !range.date&&data.profile.rangeUnset?'—':noteName(range.low) + ' – ' + noteName(range.high), 'Progress', RangeIcon],
    [tr('Performance ready'), ready.length + ' / ' + active.length, 'Repertoire', ReadyIcon],
  ] as const
  return <section className="studio-progress" aria-label={tr('Progress')}>
    {metrics.map(([label, value, page, Icon]) => <button key={label} onClick={() => page === 'day' ? open({ kind: 'day', item: dayFor(now, data) }) : go(page)}>
      <strong>{value}</strong>
      <span className="progress-label"><Icon size={17} aria-hidden="true" />{label}</span>
    </button>)}
  </section>
}

export function Dashboard() {
  const { tr, fmt, duration } = useText()

  const { data, now, go, open } = useStudio()
  const day = dayFor(now, data)
  const pieces = data.pieces.filter((p) => p.stage !== 'Archived').slice(0, 3)
  const done = day.tasks.filter((t) => t.done).length
  const {save,busy}=useStudio()
 const names=['Practice activity','Repertoire','Vocal range','Today’s plan','Coming up','Achievements','Recent sessions','Next goals']
 const defaults=[3,1,0,2,4,5,6,7].map(id=>({id,visible:true}))
 const [draft,setDraft]=useState<typeof defaults|null>(null)
 const current=data.profile.dashboard||defaults
 const layout=draft||current
 function move(i:number,by:number){
 const rows=layout.slice()
 rows.splice(i+by,0,...rows.splice(i,1))
 setDraft(rows)
 }
 const blocks=[<ActivityCard key="activity" />,
      <section key="current" className="card current">
        <div className="card-head">
          <h2>{tr('Continue studying')}</h2>
          <button className="inline" onClick={() => go('Repertoire')}>
            {tr('View all')}
          </button>
        </div>
        <div className="piece-list">
          {pieces.length ? (
            pieces.map((p) => <PieceRow key={p.id} item={p} />)
          ) : (
            <Empty icon={<Music2 />} heading={tr('Choose your next piece')}>
              <button className="inline" onClick={() => open({ kind: 'piece' })}>
                {tr('Add piece')}
              </button>
            </Empty>
          )}
        </div>
      </section>,
      <RangeCard key="range" />,
      <section key="plan" className="card plan">
        <div className="card-head">
          <h2>{tr('Today’s plan')}</h2>
          <button
            className="iconbtn"
            aria-label={tr('Edit today’s plan')}
            onClick={() => open({ kind: 'day', item: day })}
          >
            <Pencil size={17} />
          </button>
        </div>
        <div className="plan-info">
          <Clock3 size={15} />
          {duration(total(day.tasks))}
          <span className="dot" /> {done} {tr('of')} {day.tasks.length} {tr('complete')}
        </div>
        <progress className="nocturne-plan-progress" aria-label={tr('Today’s plan')} value={done} max={Math.max(day.tasks.length,1)} />
        <Tasks day={day} />
        {!!done && done === day.tasks.length && (
          <button
            className="inline logtasks"
            onClick={() =>
              open({
                kind: 'session',
                item: {
                  ...blankSession(now, total(day.tasks)),
                  notes: day.tasks.map((t) => t.title).join(' · '),
                },
              })
            }
          >
            {tr('Log completed plan')}
          </button>
        )}
      </section>,
      <ComingUp key="upcoming" />,
      <RecentAwards key="awards" />,
      !!(data.goals.length || data.sessions.length) && (
        <section className="card full">
          <div className="card-head">
            <h2>{tr('Recent sessions')}</h2>
            <button className="inline" onClick={() => go('Practice log')}>
              {tr('View all')}
            </button>
          </div>
          {data.sessions.slice(0, 3).map((s) => (
            <SessionRow s={s} key={s.id} />
          ))}
          {!data.sessions.length && (
            <p className="muted">{tr('Your first practice log will appear here.')}</p>
          )}
        </section>
      ),
      data.goals.filter((g) => !g.done).length > 0 && (
        <section className="card full">
          <div className="card-head">
            <h2>{tr('Next goals')}</h2>
            <button className="inline" onClick={() => go('Planner')}>
              {tr('Planner')}
            </button>
          </div>
          {data.goals
            .filter((g) => !g.done)
            .slice(0, 3)
            .map((g) => (
              <button className="goal-row" key={g.id} onClick={() => open({ kind: 'goal', item: g })}>
                <span>{g.title}</span>
                <small>{fmt(g.date)}</small>
              </button>
            ))}
        </section>
      )]
 return <>
 <div className="dash-tools"><button className="inline" aria-expanded={!!draft} onClick={()=>setDraft(draft?null:current)}><Pencil size={14}/>{tr(draft?'Cancel':'Customize overview')}</button></div>
 {draft&&<section className="card dash-editor">
 {draft.map(({id,visible},i)=><div key={id}><label><input type="checkbox" checked={visible} onChange={()=>setDraft(draft.map(r=>r.id===id?{id,visible:!visible}:r))}/>{tr(names[id])}</label>
 <button className="iconbtn" aria-label={tr('Move up')+' '+tr(names[id])} disabled={!i} onClick={()=>move(i,-1)}>↑</button>
 <button className="iconbtn" aria-label={tr('Move down')+' '+tr(names[id])} disabled={i===draft.length-1} onClick={()=>move(i,1)}>↓</button></div>)}
 <div><button className="inline" onClick={()=>setDraft(defaults)}>{tr('Reset layout')}</button><button className="btn gold" disabled={busy||!draft.some(r=>r.visible)} onClick={async()=>{if(await save({...data.profile,dashboard:draft}))setDraft(null)}}>{tr('Save layout')}</button></div>
 </section>}
 <div className="dashboard">{layout.filter(r=>r.visible).map(({id})=><Fragment key={id}>{blocks[id]}</Fragment>)}</div></>
}
