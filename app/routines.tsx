'use client'
import { Segmented } from './segmented'
import { Backlinks } from './academy-links'
import { useEffect, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Edit3,
  Feather,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react'
import { useText } from './locale'
import { useStudio, Select, Field, ModalHeader, Actions, Empty } from './context'
import { uid, blankSession, timecode, type Routine, type Exercise, type Step } from '@/lib/studio'
import {
  starterExercises,
  starterRoutine,
  buildRoutine,
  step,
  secondsOf,
  categories,
  begin,
  advance,
  adjust,
  moveStep,
  newNote,
} from '@/lib/vocal'
import { NoteLinks, LinkPicker, useProtect } from './biography'
const fresh = (): Exercise => ({
  kind: 'exercise',
  id: uid(),
  rev: 0,
  title: '',
  instructions: '',
  category: 'Vocal warm-up',
  seconds: 60,
  goals: [],
})
function DrillFields({ value, patch }: { value: Step; patch: (v: Partial<Step>) => void }) {
  const { tr } = useText()
  return (
    <div className="fields">
      <Field wide title={tr('Title')}>
        <input
          required
          maxLength={150}
          value={value.title}
          onChange={(e) => patch({ title: e.target.value })}
        />
      </Field>
      <Field title={tr('Category')}>
        <Select
          label={tr('Category')}
          options={categories}
          value={value.category}
          onChange={(v) => patch({ category: v })}
        />
      </Field>
      <Field title={tr('Duration (seconds)')}>
        <input
          required
          type="number"
          inputMode="numeric"
          min={1}
          max={3600}
          value={value.seconds || ''}
          onChange={(e) => patch({ seconds: +e.target.value })}
        />
      </Field>
      <Field wide title={tr('Instructions')}>
        <textarea
          maxLength={8000}
          value={value.instructions}
          onChange={(e) => patch({ instructions: e.target.value })}
        />
      </Field>
    </div>
  )
}
export function ExerciseEditor({ initial }: { initial: Exercise }) {
  const { tr } = useText(),
    { data, open, save, closeSaved, toast } = useStudio()
  const [e, set] = useState(initial)
  useProtect(e !== initial)
  return (
    <form
      data-unsaved-vocal={e !== initial || undefined}
      className="v-form"
      onSubmit={async (ev) => {
        ev.preventDefault()
        if (await save(e)) {
          closeSaved()
          toast(tr('Saved'))
        }
      }}
    >
      <ModalHeader title={tr(e.rev ? 'Edit exercise' : 'New exercise')} caption={tr('Exercises')} />
      <DrillFields value={e} patch={(p) => set({ ...e, ...p })} />
      <div className="op-flex v-sub">
        <h3>{tr('Technical goals')}</h3>
        <button type="button" className="inline" onClick={() => open({ kind: 'goal' })}>
          <Plus size={16} />
          {tr('New goal')}
        </button>
      </div>
      <LinkPicker
        label="Goals"
        rows={data.goals}
        selected={e.goals}
        change={(goals) => set({ ...e, goals })}
      />
      {!!e.rev && (
        <>
          <NoteLinks exercise={e.id} />
          <Backlinks target={{ kind: 'exercise', id: e.id }} />
        </>
      )}
      <Actions name={tr('Save')} remove={e.rev ? initial : undefined} />
    </form>
  )
}
export function RoutineEditor({ initial, onSaved }: { initial: Routine; onSaved?: (id: string) => void }) {
  const { data, save, closeSaved, toast } = useStudio(),
    { tr } = useText()
  const [r, set] = useState(initial),
    [active, focus] = useState(initial.steps.length ? 0 : -1)
  const [choice, choose] = useState('')
  const available = [...data.exercises, ...starterExercises(tr)]
  const patch = (p: Partial<Routine>) => set({ ...r, ...p })
  useProtect(r !== initial)
  function add() {
    const ex = available.find((e) => e.id === choice)
    patch({ steps: [...r.steps, step(ex || fresh())] })
    focus(r.steps.length)
  }
  function move(i: number, j: number) {
    const steps = r.steps.slice()
    steps.splice(j, 0, ...steps.splice(i, 1))
    patch({ steps })
    focus(j)
  }
  return (
    <form
      className="v-form"
      data-unsaved-vocal={r !== initial || undefined}
      onSubmit={async (e) => {
        e.preventDefault()
        if (!r.steps.length) {
          toast(tr('Add at least one step.'))
          return
        }
        const i = r.steps.findIndex(
          (s) => !s.title.trim() || !Number.isInteger(s.seconds) || s.seconds < 1 || s.seconds > 3600,
        )
        if (i >= 0) {
          focus(i)
          toast(tr('Give each step a title and 1 to 3600 seconds.'))
          return
        }
        if (await save(r)) {
          onSaved?.(r.id)
          closeSaved()
          toast(tr('Saved'))
        }
      }}
    >
      <ModalHeader
        title={tr(r.rev ? 'Edit routine' : 'New routine')}
        caption={tr(r.stage ? 'Before the Stage' : 'Warm-ups')}
      />
      <Field title={tr('Routine name')}>
        <input required maxLength={150} value={r.title} onChange={(e) => patch({ title: e.target.value })} />
      </Field>
      <div className="op-flex v-sub">
        <h3>
          {tr('Steps')} · {r.steps.length}
        </h3>
        <small>{timecode(secondsOf(r.steps))}</small>
      </div>
      {r.steps.map((v, i) => (
        <div key={i} className="v-step">
          <div className="v-step-line">
            <button type="button" aria-expanded={active === i} onClick={() => focus(i === active ? -1 : i)}>
              <span>{String(i + 1).padStart(2, '0')}</span>
              <span>
                {v.title || tr('Custom step')}
                <small>{timecode(v.seconds)}</small>
              </span>
            </button>
            {[-1, 1].map((n) => (
              <button
                type="button"
                key={n}
                className="iconbtn"
                aria-label={tr(n === 1 ? 'Move down' : 'Move up') + ' · ' + v.title}
                onClick={() => move(i, i + n)}
                disabled={i + n < 0 || i + n >= r.steps.length}
              >
                {n === 1 ? <ArrowDown size={16} /> : <ArrowUp size={16} />}
              </button>
            ))}
            <button
              type="button"
              className="iconbtn delete"
              aria-label={tr('Remove') + ' · ' + v.title}
              onClick={() => {
                patch({ steps: r.steps.filter((_, k) => i !== k) })
                focus(-1)
              }}
            >
              <Trash2 size={16} />
            </button>
          </div>
          {active === i && (
            <DrillFields
              value={v}
              patch={(p) => patch({ steps: r.steps.map((s, k) => (k === i ? { ...s, ...p } : s)) })}
            />
          )}
        </div>
      ))}
      <div className="v-insert">
        <Select
          label={tr('Choose exercise')}
          value={choice}
          literal
          onChange={choose}
          options={[
            ['', tr('Custom step')],
            ...available.map<[string, string]>((e) => [e.id, e.title + ' · ' + timecode(e.seconds)]),
          ]}
        />
        <button type="button" className="btn outline" disabled={r.steps.length >= 60} onClick={add}>
          <Plus />
          {tr('Add step')}
        </button>
      </div>
      <small>{tr('Each step is a copy. Editing it leaves the library exercise unchanged.')}</small>
      <Actions name={tr('Save')} remove={r.rev ? initial : undefined} />
    </form>
  )
}
function RoutineShelf({ stage }: { stage: boolean }) {
  const { data, open } = useStudio(),
    { tr } = useText()
  const rows = data.routines.filter((r) => r.stage === stage)
  const options = [...rows, { ...starterRoutine(stage, tr), id: 'starter' }]
  const [key, select] = useState('')
  const chosen = options.find((r) => r.id === key) || (!key ? options[0] : options.at(-1)!)
  const run = (r: Routine) => open({ kind: 'runSteps', item: r })
  const edit = (r: Routine) =>
    open({ kind: 'routine', item: r.id === 'starter' ? { ...r, id: uid() } : r, onSaved: select })
  return (
    <>
      <div className="op-flex v-title">
        <h2>{tr(stage ? 'Before the Stage' : 'Warm-ups')}</h2>
        <button className="btn outline" onClick={() => edit(buildRoutine(stage, '', []))}>
          <Plus />
          {tr('New routine')}
        </button>
      </div>
      <div className={'v-feature' + (stage ? ' stage' : '')}>
        <div className="eyebrow">
          {tr(chosen.rev ? 'My routine' : 'Studio routine')} · {tr('Steps')} · {chosen.steps.length} ·{' '}
          {timecode(secondsOf(chosen.steps))}
        </div>
        <h2>{chosen.title}</h2>
        <div className="v-buttons">
          <button className="btn gold" onClick={() => run(chosen)}>
            <Play />
            {tr('Start routine')}
          </button>
          <button className="btn outline" onClick={() => edit(chosen)}>
            <SlidersHorizontal />
            {tr(chosen.rev ? 'Edit routine' : 'Customize')}
          </button>
        </div>
      </div>
      {rows.length > 0 && (
        <div className="v-choices">
          {options.map((r) => (
            <button key={r.id} aria-pressed={r.id === chosen.id} onClick={() => select(r.id)}>
              {r.title}
            </button>
          ))}
        </div>
      )}
      <section className="card v-plan">
        <div className="op-flex">
          <h3>{tr('Sequence')}</h3>
          <small>{tr('Tap a step for instructions.')}</small>
        </div>
        {chosen.steps.map((s, i) => (
          <details key={chosen.id + i}>
            <summary>
              <span>{String(i + 1).padStart(2, '0')}</span>
              <span>
                {s.title}
                <small>{tr(s.category)}</small>
              </span>
              <time>{timecode(s.seconds)}</time>
            </summary>
            <p className="notes">{s.instructions || tr('Follow your own cues.')}</p>
          </details>
        ))}
      </section>
    </>
  )
}
export function Stage() {
  return (
    <div className="page-block">
      <RoutineShelf stage />
    </div>
  )
}
export function Exercises() {
  const { tr } = useText(),
    { data, open } = useStudio()
  const [warm, show] = useState(false),
    [q, type] = useState(''),
    [category, select] = useState(''),
    [goal, target] = useState('')
  const all = [...data.exercises, ...starterExercises(tr)]
  const filtered = all.filter(
    (e) =>
      (!category || e.category === category) &&
      (!goal || e.goals.includes(goal)) &&
      [e.title, e.instructions, tr(e.category)].join(' ').toLowerCase().includes(q.toLowerCase().trim()),
  )
  const edit = (e: Exercise) => open({ kind: 'exercise', item: e.rev ? e : { ...e, id: uid() } })
  return (
    <div className="page-block">
      <div className="op-flex">
        <Segmented className="swap">
          <button aria-pressed={!warm} onClick={() => show(false)}>
            {tr('Library')}
          </button>
          <button aria-pressed={warm} onClick={() => show(true)}>
            {tr('Warm-ups')}
          </button>
        </Segmented>
        {!warm && (
          <button className="btn gold" onClick={() => edit(fresh())}>
            <Plus />
            {tr('New exercise')}
          </button>
        )}
      </div>
      {warm ? (
        <RoutineShelf stage={false} />
      ) : (
        <>
          <div className="v-filters">
            <label>
              <Search size={16} />
              <input
                aria-label={tr('Search exercises')}
                type="search"
                placeholder={tr('Search exercises')}
                value={q}
                onChange={(e) => type(e.target.value)}
              />
            </label>
            <Select
              label={tr('Category')}
              options={[['', 'All categories'], ...categories]}
              value={category}
              onChange={select}
            />
            <Select
              label={tr('Goals')}
              literal
              options={[['', tr('All goals')], ...data.goals.map<[string, string]>((g) => [g.id, g.title])]}
              value={goal}
              onChange={target}
            />
          </div>
          {!filtered.length ? (
            <section className="card">
              <Empty icon={<BookOpen />} heading={tr('No matches')}>
                <button
                  className="inline"
                  onClick={() => {
                    target('')
                    select('')
                    type('')
                  }}
                >
                  {tr('Clear filters')}
                </button>
              </Empty>
            </section>
          ) : (
            [true, false].map((own) => {
              const list = filtered.filter((e) => !!e.rev === own)
              if (!list.length) return null
              return (
                <section className="card v-library" key={String(own)}>
                  <div className="op-flex">
                    <h2>{tr(own ? 'My exercises' : 'Studio exercises')}</h2>
                    <small>{list.length}</small>
                  </div>
                  {list.map((e) => (
                    <div key={e.id} className="v-exercise">
                      <button
                        className="round"
                        aria-label={tr('Start') + ' · ' + e.title}
                        onClick={() =>
                          open({ kind: 'runSteps', item: buildRoutine(false, e.title, [step(e)]) })
                        }
                      >
                        <Play size={16} />
                      </button>
                      <button className="v-ex-info" onClick={() => edit(e)}>
                        <b>{e.title}</b>
                        <small>
                          {[
                            tr(e.category),
                            ...data.goals.filter((g) => e.goals.includes(g.id)).map((g) => g.title),
                          ].join(' · ')}
                        </small>
                      </button>
                      <time>{timecode(e.seconds)}</time>
                      <button
                        className="iconbtn"
                        aria-label={tr(own ? 'Edit' : 'Customize') + ' · ' + e.title}
                        onClick={() => edit(e)}
                      >
                        <Edit3 size={16} />
                      </button>
                    </div>
                  ))}
                </section>
              )
            })
          )}
        </>
      )}
    </div>
  )
}
export function StepPlayer({ routine }: { routine: Routine }) {
  const { tr } = useText(),
    { now, open, close, data } = useStudio()
  const [run, set] = useState(() => begin(routine.steps))
  const running = run.anchor !== null,
    i = run.index,
    current = routine.steps[i]
  const remaining = Math.max(0, run.limits[i] - run.elapsed[i])
  const spent = run.elapsed.reduce((a, b) => a + b, 0)
  const sourceIds = [
    ...new Set(
      routine.steps
        .filter((s, k) => s.source && run.elapsed[k] > 0 && data.exercises.some((e) => e.id === s.source))
        .map((s) => s.source!),
    ),
  ]
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => set((old) => advance(old, Date.now())), 150)
    return () => clearInterval(timer)
  }, [running])
  function toggle() {
    const time = Date.now()
    if (running) {
      set({ ...advance(run, time), anchor: null })
      return
    }
    if (!remaining) return
    set({ ...run, anchor: time })
  }
  function jump(delta: number) {
    const updated = advance(run, Date.now())
    set(moveStep(updated, i + delta - updated.index))
  }
  function reset() {
    set({ ...run, elapsed: run.elapsed.map((v, k) => (i === k ? 0 : v)), anchor: null })
  }
  return (
    <div className="v-player">
      <div className="op-flex">
        <span className="eyebrow">{tr(routine.stage ? 'Before the Stage' : 'Exercises')}</span>
        <button aria-label={tr('Close dialog')} className="iconbtn" onClick={close}>
          <X size={20} />
        </button>
      </div>
      {run.done ? (
        <div className="v-end">
          <Check size={30} />
          <h2>{tr('Sequence complete')}</h2>
          <p>
            {routine.title} · {timecode(spent / 1000)}
          </p>
          <div className="v-buttons">
            {spent > 0 && (
              <button
                className="btn gold"
                onClick={() =>
                  open({
                    kind: 'session',
                    item: {
                      ...blankSession(now, Math.max(1, Math.min(1440, Math.round(spent / 60000)))),
                      focus: routine.title,
                      exercises: sourceIds,
                      notes: routine.steps
                        .filter((_, k) => run.elapsed[k] > 0)
                        .map((s) => s.title)
                        .join(' · ')
                        .slice(0, 8000),
                    },
                  })
                }
              >
                <Clock3 />
                {tr('Log session')}
              </button>
            )}
            <button
              className="btn outline"
              onClick={() =>
                open({
                  kind: 'voiceEntry',
                  item: { ...newNote(now), exercises: sourceIds, title: routine.title },
                })
              }
            >
              <Feather />
              {tr('New entry')}
            </button>
            <button className="btn outline" onClick={close}>
              {tr('Done')}
            </button>
          </div>
          <button className="inline" onClick={() => set(begin(routine.steps))}>
            <RotateCcw size={15} />
            {tr('Restart')}
          </button>
        </div>
      ) : (
        <>
          <div className="v-strip">
            {routine.steps.map((s, k) => (
              <button
                key={k}
                aria-label={String(k + 1) + ' · ' + s.title}
                aria-current={k === i ? 'step' : undefined}
                className={run.elapsed[k] >= run.limits[k] ? 'complete' : ''}
                onClick={() => jump(k - i)}
              />
            ))}
          </div>
          <div className="v-focus">
            <small>
              {i + 1} / {routine.steps.length}　·　{tr(current.category)}
            </small>
            <h2>{current.title}</h2>
            <p className="notes">{current.instructions || tr('Follow your own cues.')}</p>
            <div className="v-clock">
              <button
                className="iconbtn"
                aria-label={tr('Subtract 15 seconds')}
                disabled={run.limits[i] <= 1000}
                onClick={() => set(adjust(advance(run, Date.now()), -15))}
              >
                <Minus size={17} />
              </button>
              <div className="v-ring">
                <svg aria-hidden viewBox="0 0 160 160">
                  <circle cx="80" cy="80" r="77" />
                  <circle
                    cx="80"
                    cy="80"
                    r="77"
                    pathLength="100"
                    strokeDasharray={(100 * remaining) / run.limits[i] + ' 100'}
                  />
                </svg>
                <strong role="timer">{timecode(Math.ceil(remaining / 1000))}</strong>
                <small>
                  {tr(!remaining ? 'Complete' : running ? 'Remaining' : run.elapsed[i] ? 'Paused' : 'Ready')}
                </small>
              </div>
              <button
                className="iconbtn"
                aria-label={tr('Add 15 seconds')}
                disabled={run.limits[i] >= 3600000}
                onClick={() => set(adjust(advance(run, Date.now()), 15))}
              >
                <Plus size={17} />
              </button>
            </div>
            <div className="v-transport">
              <button
                className="btn quiet"
                disabled={!i}
                aria-label={tr('Previous step')}
                onClick={() => jump(-1)}
              >
                <ChevronLeft />
              </button>
              <button className="btn gold" onClick={() => (!remaining ? jump(1) : toggle())}>
                {!remaining ? <Check /> : running ? <Pause /> : <Play />}
                {tr(
                  !remaining
                    ? i === routine.steps.length - 1
                      ? 'Finish'
                      : 'Next'
                    : running
                      ? 'Pause'
                      : run.elapsed[i]
                        ? 'Resume'
                        : 'Start',
                )}
              </button>
              <button
                className="btn quiet"
                aria-label={tr(i === routine.steps.length - 1 ? 'Skip to end' : 'Next step')}
                disabled={!remaining}
                onClick={() => jump(1)}
              >
                <ChevronRight />
              </button>
            </div>
            <button className="inline" onClick={reset}>
              <RotateCcw size={14} />
              {tr('Reset step')}
            </button>
          </div>
          <div className="op-flex v-player-end">
            <small>
              {i + 1 < routine.steps.length ? tr('Next') + ' · ' + routine.steps[i + 1].title : routine.title}
            </small>
            <label>
              <input
                type="checkbox"
                checked={run.auto}
                onChange={(e) => set({ ...run, auto: e.target.checked })}
              />
              {tr('Auto-advance')}
            </label>
          </div>
        </>
      )}
    </div>
  )
}
