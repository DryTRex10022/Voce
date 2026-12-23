'use client'
import { Segmented } from './segmented'
import {useMinute} from './use-minute'
import { useEffect, useMemo, useState } from 'react'
import { Bell, CalendarDays, ChevronLeft, ChevronRight, Download, Plus } from 'lucide-react'
import {
  dateWindow,
  agenda,
  calendarFile,
  instant,
  monthShift,
  newEvent,
  due,
  saveFile,
  pending,
  type Slot,
} from '@/lib/career'
import { type Appointment, eventTypes, shift, monday, total, dayFor } from '@/lib/studio'
import { useText } from './locale'
import { useProtect } from './biography'
import { useStudio, Actions, Field, ModalHeader, Select, type Modal } from './context'

export function Reminder({ value, change }: { value: number; change: (n: number) => void }) {
  const { tr } = useText()
  const options: [string, string][] = [
    ['-1', 'Off'],
    ['0', 'At start'],
    ['15', '15 minutes before'],
    ['60', '1 hour before'],
    ['1440', '1 day before'],
    ['4320', '3 days before'],
    ['10080', '1 week before'],
    ['20160', '2 weeks before'],
  ]
  const [custom, set] = useState(!options.some(([k]) => +k === value))
  return (
    <>
      <Field title={tr('Reminder')}>
        <Select
          label={tr('Reminder')}
          options={[...options, ['custom', 'Custom']]}
          value={custom ? 'custom' : String(value)}
          onChange={(k) => {
            set(k === 'custom')
            change(k === 'custom' ? 30 : +k)
          }}
        />
      </Field>
      {custom && (
        <Field title={tr('Minutes before')}>
          <input
            required
            type="number"
            min={0}
            max={525600}
            value={value || ''}
            onChange={(e) => change(+e.target.value)}
          />
        </Field>
      )}
    </>
  )
}
export function Links({
  label,
  rows,
  ids,
  onChange,
}: {
  label: string
  rows: { title: string; id: string }[]
  ids: string[]
  onChange: (ids: string[]) => void
}) {
  const { tr } = useText()
  return (
    <div className="cr-links">
      <Select
        literal
        label={tr(label)}
        value=""
        onChange={(v) => v && onChange([...ids, v])}
        options={[
          ['', tr(label)],
          ...rows.filter((x) => !ids.includes(x.id)).map<[string, string]>((x) => [x.id, x.title]),
        ]}
      />
      {ids.map((id) => (
        <button
          type="button"
          className="inline"
          key={id}
          onClick={() => onChange(ids.filter((x) => x !== id))}
        >
          {rows.find((x) => x.id === id)?.title || tr('Entry removed')} ×
        </button>
      ))}
    </div>
  )
}
export function AppointmentEditor({ initial }: { initial: Appointment }) {
  const { data, open, save, closeSaved, toast } = useStudio(),
    { tr } = useText()
  const [original] = useState(() => {
    const course = data.resources.find((r) => r.id === initial.courseId)
    return course ? { ...initial, course: course.title } : initial
  })
  const [a, set] = useState(original)
  const patch = (p: Partial<Appointment>) => set({ ...a, ...p })
  const dirty = a !== original
  useProtect(dirty)
  const input = (
    key: 'title' | 'date' | 'end' | 'time' | 'until' | 'location' | 'course',
    label: string,
    type = 'text',
  ) => (
    <Field title={tr(label)} wide={key === 'title'}>
      <input
        type={type}
        required={key === 'title' || key === 'date' || (key === 'until' && !!a.time)}
        maxLength={150}
        value={a[key]}
        onChange={(e) => {
          const v = e.target.value
          if (key === 'time' && !v) patch({ time: '', until: '' })
          else if (key === 'time' && !a.until && v) {
            const h = +v.slice(0, 2)
            patch({
              time: v,
              until: String((h + 1) % 24).padStart(2, '0') + v.slice(2),
              ...(h === 23 && a.date && !a.end ? { end: shift(a.date, 1) } : {}),
            })
          } else patch({ [key]: v })
        }}
      />
    </Field>
  )
  return (
    <form
      data-unsaved-career={dirty || undefined}
      onSubmit={async (e) => {
        e.preventDefault()
        if (
          !a.title.trim() ||
          (a.end && a.end < a.date) ||
          (!a.time && a.until) ||
          (a.time && !(instant(a.end || a.date, a.until) > instant(a.date, a.time)))
        ) {
          toast(tr('Check the title, dates and times.'))
          return
        }
        if (await save(a)) {
          closeSaved()
          toast(tr('Saved'))
        }
      }}
    >
      <ModalHeader title={tr(a.rev ? 'Edit event' : 'New event')} caption={tr('Calendar')} />
      <div className="fields">
        {input('title', 'Title')}
        <Field title={tr('Event type')} wide>
          <Select
            label={tr('Event type')}
            options={[...eventTypes]}
            value={a.category}
            onChange={(v) => patch({ category: v as Appointment['category'] })}
          />
        </Field>
        {input('date', 'Start date', 'date')}
        {input('end', 'End date', 'date')}
        {input('time', 'Start time', 'time')}
        {input('until', 'End time', 'time')}
        <small className="wide">
          {tr('Brussels time. Leave times empty for an all-day event. All-day reminders count from 09:00.')}
        </small>
        {input('location', 'Location')}
        <Reminder value={a.reminder} change={(reminder) => patch({ reminder })} />
        <Field title={tr('Application')}>
          <Select
            literal
            label={tr('Application')}
            options={[['', tr('None')], ...data.applications.map<[string, string]>((v) => [v.id, v.title])]}
            value={a.application}
            onChange={(application) => patch({ application })}
          />
        </Field>
        <Field title={tr('Production')}>
          <Select
            literal
            label={tr('Production')}
            options={[
              ['', tr('None')],
              ...data.characters
                .filter((c) => c.parent)
                .map<[string, string]>((v) => [v.id, v.name + ' · ' + v.title]),
            ]}
            value={a.production}
            onChange={(production) => patch({ production })}
          />
        </Field>
        <Field title={tr('Course')}>
          <input
            list="cr-courses"
            value={a.course}
            maxLength={150}
            onChange={(e) =>
              patch({
                course: e.target.value,
                courseId: data.resources.find((r) => r.format === 'Course' && r.title === e.target.value)?.id,
              })
            }
          />
          <datalist id="cr-courses">
            {[
              ...new Set([
                ...data.resources.filter((r) => r.format === 'Course').map((r) => r.title),
                ...data.appointments.map((x) => x.course).filter(Boolean),
              ]),
            ].map((x) => (
              <option key={x} value={x} />
            ))}
          </datalist>
        </Field>
        <Links
          rows={data.pieces}
          ids={a.pieces}
          label="Link a piece"
          onChange={(pieces) => patch({ pieces })}
        />
        <Field title={tr('Notes')} wide>
          <textarea
            rows={3}
            value={a.notes}
            maxLength={8000}
            onChange={(e) => patch({ notes: e.target.value })}
          />
        </Field>
      </div>
      <div className="cr-tools cr-linked">
        {data.resources
          .filter((r) => r.format === 'Course' && (a.courseId ? r.id === a.courseId : r.title === a.course))
          .map((item) => (
            <button
              key={item.id}
              type="button"
              className="inline"
              onClick={() => open({ kind: 'resource', item })}
            >
              {tr('Course')} · {item.title}
            </button>
          ))}
        {data.applications
          .filter((v) => v.id === a.application)
          .map((item) => (
            <button
              type="button"
              className="inline"
              key={item.id}
              onClick={() => open({ kind: 'application', item })}
            >
              {tr('Application')} · {item.title}
            </button>
          ))}
        {data.characters
          .filter((v) => v.id === a.production)
          .map((item) => (
            <button
              type="button"
              className="inline"
              key={item.id}
              onClick={() => open({ kind: 'character', item })}
            >
              {tr('Production')} · {item.title}
            </button>
          ))}
        {data.pieces
          .filter((v) => a.pieces.includes(v.id))
          .map((item) => (
            <button
              type="button"
              className="inline"
              key={item.id}
              onClick={() => open({ kind: 'detail', item })}
            >
              {tr('Repertoire')} · {item.title}
            </button>
          ))}
      </div>
      <Actions name={tr('Save event')} remove={a.rev ? a : undefined} />
    </form>
  )
}
function panel({ source: item }: Slot): Modal {
  switch (item.kind) {
    case 'appointment':
      return { kind: 'appointment', item }
    case 'application':
      return { kind: 'application', item }
    case 'goal':
      return { kind: 'goal', item }
    case 'programme':
      return { kind: 'programme', item }
    case 'piece':
      return { kind: 'detail', item }
  }
}
function Row({ s }: { s: Slot }) {
  const { tr, fmt } = useText(),
    { open, data } = useStudio()
  const x = s.source
  const details =
    x.kind === 'appointment'
      ? [
          data.resources.find((r) => r.id === x.courseId)?.title || x.course,
          data.applications.find((a) => a.id === x.application)?.title,
          data.characters.find((c) => c.id === x.production)?.title,
          ...data.pieces.filter((p) => x.pieces.includes(p.id)).map((p) => p.title),
        ]
      : x.kind === 'application'
        ? [tr(x.status)]
        : []
  return (
    <button className="cr-row" onClick={() => open(panel(s))}>
      <span className="cr-day">
        {fmt(s.date)}
        {s.end !== s.date ? ' – ' + fmt(s.end) : ''}
        <small>
          {s.time || tr('All day')}
          {s.until ? ' – ' + s.until : ''}
        </small>
      </span>
      <span>
        {s.title}
        <small>{[tr(s.category), s.location, ...details].filter(Boolean).join(' · ')}</small>
      </span>
      {s.reminder >= 0 && <Bell size={16} />}
      <ChevronRight size={16} />
    </button>
  )
}
export function ComingUp() {
  const { data, now, go } = useStudio(),
    { tr } = useText()
  const slots = agenda(data).filter(
    (s) =>
      s.end >= now &&
      !(s.category === 'Application deadline' && s.source.kind === 'application' && !pending(s.source)),
  )
  const stamp=useMinute()
  const reminders = slots.filter((s) => due(s, stamp))
  const list = [...new Set([...reminders, ...slots.slice(0, 4)])]
  return list.length ? (
    <section className="card full">
      <div className="card-head">
        <h2>{tr(reminders.length ? 'Reminders' : 'Coming up')}</h2>
        <button className="inline" onClick={() => go('Planner')}>
          {tr('Calendar')}
        </button>
      </div>
      {list.map((s) => (
        <Row key={s.key} s={s} />
      ))}
    </section>
  ) : null
}
const alerts = 'voce-calendar-alerts'
export function ReminderWatch({ quiet }: { quiet: boolean }) {
  const { data, toast } = useStudio(),
    { tr } = useText()
  useEffect(() => {
    if (quiet) return
    const slots = agenda(data)
    const run = () => {
      try {
        if (localStorage.getItem(alerts) !== 'on') return
        for (const s of slots) {
          if (!due(s, Date.now())) continue
          const key = 'voce-alert-' + s.key,
            when = s.date + s.time + '-' + s.reminder
          if (localStorage.getItem(key) === when) continue
          localStorage.setItem(key, when)
          const msg = tr(s.category) + ' · ' + s.title + ' · ' + s.date + ' ' + s.time
          if (document.visibilityState === 'visible') toast(msg)
          else if ('Notification' in window && Notification.permission === 'granted') {
            try {
              new Notification('VOCE', { body: msg, tag: key })
            } catch {
              localStorage.removeItem(key)
            }
          } else localStorage.removeItem(key)
        }
      } catch {}
    }
    run()
    window.addEventListener('voce-alerts', run)
    const id = setInterval(run, 30000)
    return () => {
      clearInterval(id)
      window.removeEventListener('voce-alerts', run)
    }
  }, [data, quiet, tr, toast])
  return null
}
export function Schedule({ date, setDate }: { date: string; setDate: (s: string) => void }) {
  const { data, now, open, toast } = useStudio(),
    { tr, fmt, shortDay } = useText()
  const [view, viewAs] = useState('Month'),
    [enabled, enable] = useState(false)
  useEffect(() => {
    const sync=()=>{try{enable(localStorage.getItem(alerts)==='on')}catch{}}
    const id=requestAnimationFrame(sync)
    window.addEventListener('storage',sync)
    return ()=>{cancelAnimationFrame(id);window.removeEventListener('storage',sync)}
  }, [])
  const month = view === 'Month',
    week = view === 'Week'
  const { first, start, end } = dateWindow(date, view)
  const slots = useMemo(() => agenda(data), [data])
  const within = slots.filter((s) => s.date <= end && s.end >= first)
  const cells = Array.from({ length: week ? 7 : shift(start, 34) < end ? 42 : 35 }, (_, i) => shift(start, i))
  const visible = week ? within : within.filter((s) => s.date <= date && s.end >= date)
  const move = (n: number) => setDate(month ? monthShift(date, n) : shift(date, n * (week ? 7 : 1)))
  const title = month
    ? fmt(date, { month: 'long', year: 'numeric' })
    : week
      ? fmt(first) + ' – ' + fmt(end, { day: 'numeric', month: 'short', year: 'numeric' })
      : fmt(date, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })
  return (
    <>
      <div className="cr-flex">
        <Segmented className="cr-tabs">
          {['Day', 'Week', 'Month'].map((v) => (
            <button key={v} aria-pressed={view === v} onClick={() => viewAs(v)}>
              {tr(v)}
            </button>
          ))}
        </Segmented>
        <div className="cr-tools">
          <button
            className="btn outline"
            disabled={!slots.length}
            onClick={() => saveFile(calendarFile(slots, tr), 'VOCE.ics', 'text/calendar;charset=utf-8')}
          >
            <Download />
            {tr('Export ICS')}
          </button>
          <button className="btn gold" onClick={() => open({ kind: 'appointment', item: newEvent(date) })}>
            <Plus />
            {tr('New event')}
          </button>
        </div>
      </div>
      <section className="card cr-month">
        <div className="cr-flex">
          <div className="cr-tools">
            <button className="iconbtn" aria-label={tr('Previous')} onClick={() => move(-1)}>
              <ChevronLeft />
            </button>
            <h2>{title}</h2>
            <button className="iconbtn" aria-label={tr('Next')} onClick={() => move(1)}>
              <ChevronRight />
            </button>
          </div>
          <button className="inline" onClick={() => setDate(now)}>
            {tr('Today')}
          </button>
        </div>
        {(week || month) && (
          <div className={'cr-grid ' + (week ? 'cr-week' : '')}>
            {cells.slice(0, 7).map((d) => (
              <small key={d}>{shortDay(d)}</small>
            ))}
            {cells.map((d) => {
              const events = slots.filter((s) => s.date <= d && s.end >= d)
              const mins = total(dayFor(d, data).tasks)
              return (
                <button
                  key={d}
                  aria-label={d + ' · ' + events.length + ' ' + tr(events.length === 1 ? 'event' : 'Events')}
                  className={d < first || d > end ? 'dim' : ''}
                  aria-current={d === now ? 'date' : undefined}
                  aria-pressed={date === d}
                  onClick={() => setDate(d)}
                >
                  <b>{Number(d.slice(-2))}</b>
                  {events.slice(0, 2).map((s) => (
                    <span key={s.key} className={s.category === 'Application deadline' ? 'deadline' : ''}>
                      {s.title}
                    </span>
                  ))}
                  {events.length > 2 && <em>+{events.length - 2}</em>}
                  {week && (
                    <em>
                      {mins} {tr('min')}
                    </em>
                  )}
                </button>
              )
            })}
          </div>
        )}
        <div className="cr-agenda">
          <h3>{week ? tr('This week') : fmt(date, { day: 'numeric', month: 'long' })}</h3>
          {visible.map((s) => (
            <Row key={s.key} s={s} />
          ))}
          {!visible.length && <p className="muted">{tr('No events scheduled.')}</p>}
        </div>
        <details className="cr-fold">
          <summary>
            <Bell size={16} />
            {tr('Reminders & export')}
          </summary>
          <p>
            {tr(
              'Alerts run on this device while VOCE is open. For reminders when closed, import the ICS file into your calendar.',
            )}
          </p>
          <button
            className="btn outline"
            aria-pressed={enabled}
            onClick={async () => {
              try {
                localStorage.setItem(alerts, enabled ? 'off' : 'on')
                enable(!enabled)
                window.dispatchEvent(new Event('voce-alerts'))
                if (!enabled && 'Notification' in window && Notification.permission === 'default')
                  await Notification.requestPermission()
              } catch {
                toast(tr('Use ICS for calendar alerts.'))
              }
            }}
          >
            {tr(enabled ? 'Turn alerts off' : 'Turn alerts on')}
          </button>
          <p>
            {tr(
              'ICS includes all dated events, applications, lists, repertoire targets and open goals. Private notes and practice logs stay in VOCE.',
            )}
          </p>
        </details>
      </section>
    </>
  )
}
