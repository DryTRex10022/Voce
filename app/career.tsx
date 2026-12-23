'use client'
import { CareerMonitor } from './career-monitor'
import { Segmented } from './segmented'
import {useMinute} from './use-minute'
import { useState } from 'react'
import {
  Plus,
  Search,
  ChevronRight,
  ExternalLink,
  CalendarDays,
  Trash2,
  Check,
  FileText,
  Compass,
} from 'lucide-react'
import { type Application, phases, requirements, callTypes, validReference } from '@/lib/studio'
import { instant, newCall, newEvent, checkList, pending } from '@/lib/career'
import { discover } from '@/lib/discover'
import { timeLabel } from '@/lib/catalogue'
import { useText } from './locale'
import { useProtect } from './biography'
import { Actions, Field, ModalHeader, Select, useStudio } from './context'
import { Links, Reminder } from './calendar'
import { CVShelf } from './cv'

export function ApplicationEditor({ initial }: { initial: Application }) {
  const { data, now, save, open, toast, closeSaved } = useStudio(),
    { tr } = useText()
  const [a, set] = useState(initial),
    [task, write] = useState('')
  const patch = (p: Partial<Application>) => set({ ...a, ...p })
  const dirty = initial !== a || !!task
  useProtect(dirty)
  const input = (
    key:
      | 'title'
      | 'organization'
      | 'city'
      | 'country'
      | 'deadline'
      | 'time'
      | 'start'
      | 'end'
      | 'source'
      | 'verified'
      | 'languages',
    label: string,
    type = 'text',
    wide = false,
  ) => (
    <Field title={tr(label)} wide={wide}>
      <input
        required={key === 'title'}
        maxLength={key === 'source' ? 4096 : 150}
        type={type}
        value={a[key]}
        onChange={(e) =>
          patch({
            [key]: e.target.value,
            ...(key === 'deadline' && !e.target.value ? { time: '' } : {}),
            ...(key === 'source' ? { verified: '' } : {}),
          })
        }
      />
    </Field>
  )
  const memo = (key: (typeof requirements)[number]) => (
    <Field key={key} title={tr(key)} wide>
      <textarea
        rows={key === 'Repertoire requirements' ? 4 : 2}
        maxLength={8000}
        value={a.fields[key] || ''}
        onChange={(e) => patch({ fields: { ...a.fields, [key]: e.target.value } })}
      />
    </Field>
  )
  const tasks = task.trim() ? [...a.tasks, { title: task.trim(), done: false }] : a.tasks
  function add() {
    patch({ tasks })
    write('')
  }
  return (
    <form
      data-unsaved-career={dirty || undefined}
      onSubmit={async (e) => {
        e.preventDefault()
        if (!validReference('External score', a.source)) {
          toast(tr('Enter a valid source URL.'))
          return
        }
        if (
          !a.title.trim() ||
          (a.end && (!a.start || a.end < a.start)) ||
          (a.time && (!a.deadline || !instant(a.deadline, a.time))) ||
          a.verified > now ||
          (a.verified && !a.source)
        ) {
          toast(tr('Check the title, dates and times.'))
          return
        }
        if (await save({ ...a, tasks })) {
          closeSaved()
          toast(tr('Saved'))
        }
      }}
    >
      <ModalHeader title={tr(a.rev ? 'Edit application' : 'New opportunity')} caption={tr('Career')} />
      <div className="fields">
        {input('title', 'Title', 'text', true)}
        <Field title={tr('Category')}>
          <Select
            label={tr('Category')}
            value={a.category}
            options={[...callTypes]}
            onChange={(v) => patch({ category: v as Application['category'] })}
          />
        </Field>
        <Field title={tr('Application status')}>
          <Select
            label={tr('Application status')}
            value={a.status}
            options={[...phases]}
            onChange={(v) => patch({ status: v as Application['status'] })}
          />
        </Field>
        {input('organization', 'Organization', 'text', true)}
        {input('city', 'City')}
        {input('country', 'Country')}
        {input('deadline', 'Application deadline', 'date')}
        {input('time', 'Time in Brussels', 'time')}
        {a.deadline && pending(a) && (
          <>
            <Reminder value={a.reminder} change={(reminder) => patch({ reminder })} />
            <small className="wide">
              {tr('All-day reminders count from 09:00 Brussels time. Submission stops deadline alerts.')}
            </small>
          </>
        )}
        {input('start', 'Event start', 'date')}
        {input('end', 'Event end', 'date')}
        {input('source', 'Official source', 'url', true)}
        {a.source && validReference('External score', a.source) && (
          <>
            {input('verified', 'Verified on', 'date')}
            <a className="inline" href={a.source} target="_blank" rel="noreferrer">
              <ExternalLink size={16} />
              {tr('Visit source')}
            </a>
          </>
        )}
      </div>
      <details className="cr-fold" open={!!a.tasks.length}>
        <summary>
          {tr('Application checklist')} · {a.tasks.filter((t) => t.done).length}/{a.tasks.length}
        </summary>
        {a.tasks.map((t, i) => (
          <div className="cr-flex" key={i}>
            <label>
              <input
                type="checkbox"
                checked={t.done}
                onChange={() =>
                  patch({ tasks: a.tasks.map((row, k) => (i === k ? { ...row, done: !row.done } : row)) })
                }
              />
              {t.title}
            </label>
            <button
              type="button"
              className="iconbtn"
              aria-label={tr('Remove') + ' ' + t.title}
              onClick={() => patch({ tasks: a.tasks.filter((_, k) => i !== k) })}
            >
              <Trash2 size={16} />
            </button>
          </div>
        ))}
        {a.tasks.length < 100 && (
          <div className="cr-entry">
            <input
              placeholder={tr('Add a task')}
              aria-label={tr('Add a task')}
              value={task}
              maxLength={150}
              onChange={(e) => write(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  add()
                }
              }}
            />
            <button type="button" className="btn outline" disabled={!task.trim()} onClick={add}>
              <Plus />
              {tr('Add')}
            </button>
          </div>
        )}
      </details>
      <details className="cr-fold">
        <summary>{tr('Requirements & contact')}</summary>
        <div className="fields">
          {requirements
            .filter((k) => !['Repertoire requirements', 'Personal notes', 'Audition feedback'].includes(k))
            .map(memo)}
        </div>
      </details>
      <details className="cr-fold">
        <summary>{tr('Programme check & recordings')}</summary>
        {memo('Repertoire requirements')}
        <p>
          {tr(
            'Enter the published limits below. VOCE checks the numbers and language names you enter. Review all other conditions with the organizer.',
          )}
        </p>
        <div className="fields">
          {(['minimum', 'limit'] as const).map((k) => (
            <Field key={k} title={tr(k === 'minimum' ? 'Minimum pieces' : 'Maximum minutes')}>
              <input
                type="number"
                min={0}
                step={k === 'limit' ? 0.01 : 1}
                max={k === 'limit' ? 1440 : 400}
                value={a[k] || ''}
                onChange={(e) => patch({ [k]: Number(e.target.value) })}
              />
            </Field>
          ))}
          {input('languages', 'Required languages, comma separated', 'text', true)}
        </div>
        <Links
          label="Link a repertoire list"
          ids={a.lists}
          rows={data.programmes}
          onChange={(lists) => patch({ lists })}
        />
        <button
          type="button"
          className="inline"
          onClick={() => open({ kind: 'programme', onSaved: (id) => patch({ lists: [...a.lists, id] }) })}
        >
          <Plus size={16} />
          {tr('New list')}
        </button>
        {a.lists.map((id) => {
          const list = data.programmes.find((l) => l.id === id)
          if (!list) return null
          const v = checkList(a, data, id)
          return (
            <div key={id} className="cr-check">
              <button
                type="button"
                className="inline"
                onClick={() => open({ kind: 'programme', item: list })}
              >
                {list.title}
                <ChevronRight size={16} />
              </button>
              <p>
                {tr('Pieces')} · {v.pieces.length}　{tr('Known duration')} · {timeLabel(v.seconds)}
              </p>
              <p>{v.languages.join(' · ')}</p>
              {v.short > 0 && (
                <b>
                  {tr('More pieces needed')} · {v.short}
                </b>
              )}
              {v.over && <b>{tr('Over time limit')}</b>}
              {v.unknown && <b>{tr('Timing incomplete')}</b>}
              {!!v.missing.length && (
                <b>
                  {tr('Missing languages')} · {v.missing.join(', ')}
                </b>
              )}
              {!v.short &&
                !v.over &&
                !v.unknown &&
                !v.missing.length &&
                !!(a.minimum || a.limit || a.languages.trim()) &&
                !!v.pieces.length && (
                  <small>
                    <Check size={14} /> {tr('Entered checks passed')}
                  </small>
                )}
            </div>
          )
        })}
        {data.clips
          .filter((c) => a.clips.includes(c.id))
          .map((item) => (
            <button
              type="button"
              key={item.id}
              className="inline"
              onClick={() => open({ kind: 'clip', item })}
            >
              {item.date} · {item.title}
            </button>
          ))}
        <Links
          label="Link a recording"
          ids={a.clips}
          rows={data.clips.map((c) => ({ ...c, title: c.date + ' · ' + c.title }))}
          onChange={(clips) => patch({ clips })}
        />
      </details>
      <details className="cr-fold">
        <summary>{tr('Notes & feedback')}</summary>
        {memo('Personal notes')}
        {memo('Audition feedback')}
      </details>
      {!!a.rev && (
        <details className="cr-fold">
          <summary>{tr('Linked events')}</summary>
          {data.appointments
            .filter((v) => v.application === a.id)
            .map((item) => (
              <button
                type="button"
                className="inline"
                onClick={() => open({ kind: 'appointment', item })}
                key={item.id}
              >
                {item.date} · {item.title}
              </button>
            ))}
          <button
            type="button"
            className="inline"
            onClick={() =>
              open({
                kind: 'appointment',
                item: {
                  ...newEvent(a.start || now),
                  application: a.id,
                  title: a.title,
                  category: 'Audition',
                },
              })
            }
          >
            <CalendarDays size={16} />
            {tr('New event')}
          </button>
        </details>
      )}
      <Actions name={tr('Save application')} remove={a.rev ? a : undefined} />
    </form>
  )
}

function Discovery() {
  const { open, data } = useStudio(),
    { tr } = useText()
  const [url, set] = useState(''),
    [rows, show] = useState<Application[]>([]),
    [busy, wait] = useState(false),
    [error, fail] = useState('')
  async function load(file?: File) {
    wait(true)
    fail('')
    show([])
    try {
      if (file && file.size > 3000000) throw Error()
      let raw = ''
      if (file) raw = await file.text()
      else {
        const res = await fetch(url, {
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          signal: AbortSignal.timeout(12000),
        })
        if (!res.ok || Number(res.headers.get('content-length')) > 3000000) throw Error()
        raw = await res.text()
      }
      if (raw.length > 3000000) throw Error()
      const list = discover(raw, file ? '' : url)
      show(list)
      if (!list.length) fail('No structured opportunities found.')
    } catch {
      fail('Could not read this source. Try a saved page or feed up to 3 MB.')
    } finally {
      wait(false)
    }
  }
  return (
    <section className="card cr-discover">
      <h2>{tr('Discover opportunities')}</h2>
      <p>
        {tr(
          'Read a public RSS, Atom or JSON feed, or an official page with structured event or job listings. Some sites require you to upload a saved copy.',
        )}
      </p>
      <div className="cr-entry">
        <input
          type="url"
          aria-label={tr('Official source')}
          placeholder="https://…"
          value={url}
          onChange={(e) => set(e.target.value)}
        />
        <button
          className="btn gold"
          disabled={busy || !url.startsWith('https://') || !validReference('External score', url)}
          onClick={() => load()}
        >
          <Compass />
          {tr(busy ? 'Reading…' : 'Find listings')}
        </button>
      </div>
      <label className="inline">
        <FileText size={16} />
        {tr('Upload saved page or feed')}
        <input
          hidden
          disabled={busy}
          type="file"
          accept=".json,.xml,.rss,.atom,.html,.htm"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) load(f)
            e.target.value = ''
          }}
        />
      </label>
      {error && <p role="status">{tr(error)}</p>}
      {!!rows.length && (
        <p>
          {tr(
            'Review each draft against the official notice. Dates, categories and requirements may need correction.',
          )}
        </p>
      )}
      {rows.map((item) => (
        <button className="cr-row" key={item.id} onClick={() => open({ kind: 'application', item })}>
          <span className="cr-result">
            {item.title}
            <small>
              {[
                item.organization,
                item.deadline || item.start,
                data.applications.some((a) => a.title === item.title) ? tr('Already saved') : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </small>
          </span>
          <Plus size={18} />
        </button>
      ))}
    </section>
  )
}

export function Career({ cv }: { cv: boolean }) {
  const { tr, fmt } = useText(),
    { go, data, now, open } = useStudio()
  const [tab, setTab] = useState<'Applications' | 'Discover' | 'Weekly monitor' | 'Private CV'>('Applications'),
    [filter, setFilter] = useState(''),
    [query, search] = useState(''),
    [status, choose] = useState('')
  const rows = data.applications.filter(
    (a) =>
      (!filter || a.category === filter) &&
      (!status || a.status === status) &&
      [a.title, a.organization, a.city, a.country, ...Object.values(a.fields)]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  const stamp=useMinute()
  const next = data.applications.find(
    (a) => pending(a) && a.deadline >= now && (!a.time || instant(a.deadline, a.time) >= stamp),
  )
  const create = () => {
    setFilter('')
    choose('')
    search('')
    open({ kind: 'application', item: newCall() })
  }
  return (
    <div className="page-block edition-career">
      <div className="cr-flex">
        <Segmented className="cr-tabs">
          {(['Applications', 'Weekly monitor', 'Discover', 'Private CV'] as const).map((k) => (
            <button
              key={k}
              aria-pressed={k === (cv ? 'Private CV' : tab === 'Private CV' ? 'Applications' : tab)}
              onClick={() => {
                setTab(k)
                go(k === 'Private CV' ? 'Private CV' : 'Career')
              }}
            >
              {tr(k)}
            </button>
          ))}
        </Segmented>
        {!cv && (
          <button className="btn gold" onClick={create}>
            <Plus />
            {tr('New opportunity')}
          </button>
        )}
      </div>
      {cv ? (
        <CVShelf />
      ) : tab === 'Weekly monitor' ? (
        <CareerMonitor />
      ) : tab === 'Discover' ? (
        <Discovery />
      ) : (
        <>
          {!data.applications.length ? (
            <section className="card cr-feature">
              <span className="eyebrow">{tr('Applications')}</span>
              <h2>{tr('Your next audition')}</h2>
              <p>
                {tr('Save a call, track its deadline and check your programme against the requirements.')}
              </p>
              <button
                className="btn outline"
                onClick={() => {
                  const a = newCall()
                  open({ kind: 'application', item: { ...a, category: 'Erasmus' } })
                }}
              >
                <Plus />
                {tr('Erasmus application')}
              </button>
            </section>
          ) : (
            <>
              {next && (
                <section className="card cr-feature">
                  <span className="eyebrow">
                    {tr('Next deadline')} ·{' '}
                    {fmt(next.deadline, { day: 'numeric', month: 'long', year: 'numeric' })} {next.time}
                  </span>
                  <h2>{next.title}</h2>
                  <p>{[next.organization, next.city, next.country].filter(Boolean).join(' · ')}</p>
                  <button className="btn outline" onClick={() => open({ kind: 'application', item: next })}>
                    {tr('Review application')}
                  </button>
                </section>
              )}
              <div className="cr-filters">
                <label>
                  <Search size={16} />
                  <input
                    aria-label={tr('Search applications')}
                    placeholder={tr('Search applications')}
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                </label>
                <Select
                  label={tr('Category')}
                  options={[['', 'All categories'], ...callTypes]}
                  value={filter}
                  onChange={setFilter}
                />
                <Select
                  label={tr('Application status')}
                  options={[['', 'All statuses'], ...phases]}
                  value={status}
                  onChange={choose}
                />
              </div>
              <section className="card">
                <h2>
                  {tr('Applications')} · {rows.length}
                </h2>
                {rows.map((a) => (
                  <button
                    className="cr-row"
                    key={a.id}
                    onClick={() => open({ kind: 'application', item: a })}
                  >
                    <span
                      className={'cr-day ' + (pending(a) && a.deadline && a.deadline < now ? 'late' : '')}
                    >
                      {a.deadline ? fmt(a.deadline) : '—'}
                      <small>{a.deadline.slice(0, 4)}</small>
                    </span>
                    <span>
                      {a.title}
                      <small>
                        {[
                          tr(a.category),
                          a.organization,
                          a.city,
                          a.tasks.length ? a.tasks.filter((t) => t.done).length + '/' + a.tasks.length : '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </small>
                    </span>
                    <em>{tr(a.status)}</em>
                    <ChevronRight size={16} />
                  </button>
                ))}
                {!rows.length && <p>{tr('No matches')}</p>}
              </section>
            </>
          )}
        </>
      )}
    </div>
  )
}
