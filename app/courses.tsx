'use client'
import { useState } from 'react'
import { Trash2, Plus, CalendarPlus, ExternalLink } from 'lucide-react'
import { type Resource, type Unit, type Lecture, validReference } from '@/lib/studio'
import { courseProgress, unit, lecture } from '@/lib/academy'
import { newEvent } from '@/lib/career'
import { useText } from './locale'
import { Field, useStudio } from './context'

type Patch = (changes: Partial<Resource>) => void
export function Syllabus({ r, patch, focus }: { r: Resource; patch: Patch; focus?: string }) {
  const { tr, fmt } = useText(),
    { data, now, open } = useStudio()
  const [selected, select] = useState(focus || ''),
    [bulk, text] = useState<Record<string, string>>({})
  const { done, count, next, tasks } = courseProgress(r)
  const change = (u: Unit, p: Partial<Unit>) =>
    patch({ modules: r.modules.map((m) => (m.id === u.id ? { ...m, ...p } : m)) })
  const update = (u: Unit, l: Lecture, p: Partial<Lecture>) =>
    change(u, { lectures: u.lectures.map((x) => (x.id === l.id ? { ...l, ...p } : x)) })
  const add = (u: Unit, titles: string[]) => {
    const fresh = titles
      .filter((t) => t.trim())
      .map((t) => lecture(t.trim().slice(0, 150)))
      .slice(0, 500 - u.lectures.length)
    if (!fresh.length) return
    change(u, { lectures: [...u.lectures, ...fresh] })
    select(fresh[0].id)
    text({ ...bulk, [u.id]: '' })
  }
  function schedule(l?: Lecture) {
    open({
      kind: 'appointment',
      item: {
        ...newEvent(now),
        category: 'Educational activity',
        course: r.title,
        courseId: r.id,
        title: (l?.title || r.title).slice(0, 150),
      },
    })
  }
  return (
    <div className="ac-path">
      <div className="ac-between">
        <h3>{tr('Syllabus')}</h3>
        <span>
          {done} / {count} · {tr('Lectures')}
        </span>
      </div>
      {tasks.length > 0 && (
        <div className="ac-tasks">
          <small>{tr('Open assignments')}</small>
          {tasks.map((l) => (
            <button type="button" className="inline" key={l.id} onClick={() => select(l.id)}>
              {l.title} · {l.assignment.slice(0, 64)}
            </button>
          ))}
        </div>
      )}
      {r.modules.map((u, i) => (
        <section key={u.id} className="ac-unit">
          <div className="ac-between">
            <small>
              {tr('Module')} {i + 1} · {u.lectures.filter((l) => l.done).length}/{u.lectures.length}
            </small>
            <button
              type="button"
              aria-label={tr('Remove module')}
              className="iconbtn"
              onClick={() => {
                if (confirm(tr('Remove this module and its lectures?')))
                  patch({ modules: r.modules.filter((x) => x.id !== u.id) })
              }}
            >
              <Trash2 size={16} />
            </button>
          </div>
          <input
            aria-label={tr('Module title') + ' ' + (i + 1)}
            value={u.title}
            maxLength={150}
            onChange={(e) => change(u, { title: e.target.value })}
          />
          {u.lectures.map((l, j) => (
            <div className="ac-lesson" key={l.id}>
              <div className="ac-between">
                <input
                  type="checkbox"
                  checked={l.done}
                  aria-label={tr('Complete') + ' · ' + l.title}
                  onChange={(e) => update(u, l, { done: e.target.checked })}
                />
                <button
                  type="button"
                  className="ac-lecture"
                  aria-expanded={selected === l.id}
                  onClick={() => select(selected === l.id ? '' : l.id)}
                >
                  {l.title || tr('Course lecture') + ' ' + (j + 1)}
                  {next === l && <small> · {tr('Next')}</small>}
                </button>
                <button
                  type="button"
                  className="iconbtn"
                  onClick={() => select(selected === l.id ? '' : l.id)}
                  aria-label={tr('Lecture notes') + ' ' + (j + 1)}
                >
                  {selected === l.id ? '−' : '+'}
                </button>
              </div>
              {selected === l.id && (
                <div className="ac-stack">
                  <Field title={tr('Lecture title')}>
                    <input
                      maxLength={150}
                      value={l.title}
                      onChange={(e) => update(u, l, { title: e.target.value })}
                    />
                  </Field>
                  <Field title={tr('Lecture link')}>
                    <input
                      value={l.url}
                      placeholder="https://…"
                      maxLength={4096}
                      onChange={(e) => update(u, l, { url: e.target.value })}
                    />
                  </Field>
                  {l.url && validReference('External score', l.url) && (
                    <a className="inline" href={l.url} target="_blank" rel="noreferrer">
                      <ExternalLink size={16} />
                      {tr('Open lecture')}
                    </a>
                  )}
                  {(['notes', 'assignment', 'practice'] as const).map((k, index) => (
                    <Field key={k} title={tr(['Lecture notes', 'Assignment', 'Apply in practice'][index])}>
                      <textarea
                        rows={2}
                        maxLength={8000}
                        value={l[k]}
                        onChange={(e) =>
                          update(u, l, {
                            [k]: e.target.value,
                            ...(k === 'assignment' && !e.target.value ? { submitted: false } : {}),
                          })
                        }
                      />
                    </Field>
                  ))}
                  {l.assignment.trim() && (
                    <label className="ac-toggle">
                      <input
                        type="checkbox"
                        checked={l.submitted}
                        onChange={(e) => update(u, l, { submitted: e.target.checked })}
                      />
                      {tr('Assignment complete')}
                    </label>
                  )}
                  <div className="ac-between">
                    {!!r.rev && (
                      <button type="button" className="inline" onClick={() => schedule(l)}>
                        <CalendarPlus size={16} />
                        {tr('Schedule')}
                      </button>
                    )}
                    <button
                      type="button"
                      className="inline"
                      onClick={() => {
                        if (confirm(tr('Remove this lecture and its notes?')))
                          change(u, { lectures: u.lectures.filter((x) => x.id !== l.id) })
                      }}
                    >
                      {tr('Remove lecture')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
          {u.lectures.length < 500 && (
            <>
              <button
                type="button"
                className="inline ac-add"
                onClick={() => add(u, [tr('Course lecture') + ' ' + (u.lectures.length + 1)])}
              >
                <Plus size={16} />
                {tr('Add lecture')}
              </button>
              <details className="ac-bulk">
                <summary>{tr('Paste lecture titles')}</summary>
                <textarea
                  rows={3}
                  placeholder={tr('One title per line')}
                  value={bulk[u.id] || ''}
                  onChange={(e) => text({ ...bulk, [u.id]: e.target.value })}
                />
                <button
                  type="button"
                  className="inline"
                  disabled={!bulk[u.id]?.trim()}
                  onClick={() => add(u, bulk[u.id].split('\n'))}
                >
                  {tr('Add lectures')}
                </button>
              </details>
            </>
          )}
        </section>
      ))}
      <div className="ac-between">
        <button
          className="btn outline"
          disabled={r.modules.length >= 100}
          type="button"
          onClick={() =>
            patch({ modules: [...r.modules, unit(tr('Module') + ' ' + (r.modules.length + 1))] })
          }
        >
          <Plus />
          {tr('Add module')}
        </button>
        {!!r.rev && (!next || next.id !== selected) && (
          <button type="button" className="inline" onClick={() => schedule(next)}>
            <CalendarPlus size={17} />
            {tr('Schedule')}
          </button>
        )}
      </div>
      {!!r.rev &&
        data.appointments
          .filter((x) => x.courseId === r.id || (!x.courseId && x.course === r.title))
          .map((item) => (
            <button
              type="button"
              key={item.id}
              className="inline"
              onClick={() => open({ kind: 'appointment', item })}
            >
              {fmt(item.date)} · {item.title}
            </button>
          ))}
    </div>
  )
}
