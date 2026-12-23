'use client'
import { Segmented } from './segmented'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { ArrowUpRight, Check, ChevronRight, ImagePlus, LockKeyhole, Plus, X } from 'lucide-react'
import { type BookItem, milestoneTypes, subjects, type Milestone } from '@/lib/studio'
import { blankMoment, houses, picturePath, sources, studioArchive, type Category } from '@/lib/yearbook'
import { Actions, Field, ModalHeader, Select, useStudio } from './context'
import { useText } from './locale'
import { useProtect } from './biography'
import { linked } from './record-links'
import { prepare } from './prepare-photo'

type Award = ReturnType<typeof studioArchive>['awards'][number]
export function useArchive() {
  const { data, now } = useStudio(),
    { tr } = useText()
  return useMemo(() => studioArchive(data, now, tr), [data, now, tr])
}
const emblems = {
  // Lyre, open folio, mask, oil lamp, theatre and a writing quill.
  Vox: 'M-16 -23C-30 -26 -27 -7 -18 -3Q-7 3 -9 14L-13 18H13L9 14Q7 3 18 -3C27 -7 30 -26 16 -23C11 -20 17 -14 20 -19M-16 -23C-11 -20 -17 -14 -20 -19M-20 -13Q-18 6 0 10Q18 6 20 -13M-24 -12H24M-9 -14V6M-4 -14V9M0 -14V10M4 -14V9M9 -14V6M-9 13H9M-16 21H16M0 -26L3 -21L0 -16L-3 -21Z',
  Musica:
    'M-22 13V-16Q-11 -21 0 -12Q11 -21 22 -16V13Q9 9 0 18Q-9 9 -22 13ZM0 -12V18M-26 -13V18Q-13 14 0 21Q13 14 26 18V-13M-17 -10L-5 -7M-17 -5L-5 -2M-17 0L-5 3M-17 5L-5 8M6 -5L17 -9V3M6 -5V6Q0 5 4 9Q7 10 6 6M17 3Q10 1 13 6Q17 7 17 3M0 -26L2 -22L7 -21L2 -20L0 -16L-2 -20L-7 -21L-2 -22Z',
  Persona:
    'M-20 -18Q0 -11 20 -18Q22 14 0 24Q-22 14 -20 -18ZM-16 -9Q-11 -15 -3 -7M16 -9Q11 -15 3 -7M-15 -6Q-8 -8 -4 -2Q-13 1 -15 -6ZM15 -6Q8 -8 4 -2Q13 1 15 -6ZM0 -5L-3 5L2 6M-8 12Q0 5 8 12Q0 11 -8 12M-11 5L-10 2L-9 5Q-10 8 -11 5M-14 -20L-16 -25L-6 -21L0 -27L6 -21L16 -25L14 -20M-24 -12Q-28 1 -22 5M24 -12Q28 1 22 5',
  Sapientia:
    'M-17 1Q-13 15 0 15Q13 15 22 -3L12 0ZM-16 1C-31 -11 -31 10 -14 8M-10 4Q0 7 15 3M-4 15L-11 19H11L4 15M-14 22H14M19 -6Q9 -9 16 -17Q22 -23 20 -26Q31 -10 19 -6M18 -6Q18 -13 21 -14M-17 -5Q-8 -11 5 -5L9 -1H-12ZM-8 -10H-4M-6 -14V-25M-12 -19H0M-16 -14L-20 -19M4 -14L8 -19',
  Scaena:
    'M-24 19H24M-20 15H20M-19 13V-9M-14 13V-9M19 13V-9M14 13V-9M-12 -9H-21M12 -9H21M-22 -13H22L0 -25ZM-13 -16H13L0 -22ZM-11 -9Q-11 1 -4 3Q-9 4 -10 12M11 -9Q11 1 4 3Q9 4 10 12M-9 -9Q0 1 9 -9M0 0L2 4L6 5L2 6L0 10L-2 6L-6 5L-2 4Z M-18 23H18',
  Hereditas:
    'M-17 24Q-4 -2 17 -20M-12 15Q-16 -5 -1 -14L-1 -8L4 -17Q14 -24 23 -25Q23 -14 17 -8L10 -6L16 -5Q9 1 3 2L-1 6L4 6Q-2 13 -12 15M-7 4L-6 -6M-5 5L5 0M3 -6L8 -14M-9 21H20M-5 24H16M-20 -14L-18 -9L-13 -8L-18 -7L-20 -2L-22 -7L-27 -8L-22 -9Z',
}
const rays = Array.from({ length: 36 }, (_, i) => i * 10)
export function Medallion({ award: a, reveal = false }: { award: Award; reveal?: boolean }) {
  const id = 'seal' + useId().replace(/[^a-z0-9]/gi, ''),
    gold = 'url(#' + id + 'g)',
    dark = 'url(#' + id + 'd)'
  return (
    <span aria-hidden className={'yb-seal' + (a.date ? ' earned' : '') + (reveal && a.date ? ' reveal' : '')}>
      <svg viewBox="-61 -61 122 122">
        <defs>
          <linearGradient id={id + 'g'} x1="0%" y1="0%" x2="78%" y2="100%">
            {['#87542b', '#ffedb5', '#b18040', '#f3d09a', '#895526', '#f8c970'].map((c, i) => (
              <stop key={c} offset={i * 0.2} stopColor={c} />
            ))}
          </linearGradient>
          <radialGradient id={id + 'd'} cx=".4" cy=".35" r=".7">
            <stop stopColor="#57412a" />
            <stop offset=".7" stopColor="#211912" />
            <stop offset="1" stopColor="#0d0b09" />
          </radialGradient>
          <path
            id={id + 'e'}
            d={
              a.hidden && !a.date
                ? 'M-10 -4H10V12L0 16L-10 12ZM-7 -4V-10A7 7 0 0 1 7 -10V-4M0 2V8'
                : emblems[a.house]
            }
          />
        </defs>
        <g fill="none" stroke={gold}>
          <circle r="56" fill={dark} strokeWidth="2" />
          <circle r="53" />
          <circle r="50" strokeWidth="2.8" strokeDasharray=".75 2.4" />
          <circle r="47.5" />
          <circle r="45.5" strokeWidth=".55" />
          {rays.map((t) => (
            <path
              key={t}
              transform={'rotate(' + t + ')'}
              d="M0 -30L0 -43M1.5 -33L2 -41"
              opacity=".36"
              strokeWidth=".65"
            />
          ))}
          {rays
            .filter((t) => !(t % 30))
            .map((t) => (
              <path
                key={t}
                transform={'rotate(' + t + ')'}
                strokeWidth=".75"
                d="M-11.65 -43.46Q-5 -37 0 -43Q5 -37 11.65 -43.46M-1.6 -42L0 -45L1.6 -42L0 -39Z"
              />
            ))}
          <circle r="29" strokeWidth=".6" />
          {[1, -1].map((s) => (
            <g key={s} transform={'scale(' + s + ' 1)'}>
              <path d="M-4 39Q32 29 34 -5" />
              {rays.slice(0, 7).map((t, i) => (
                <path
                  key={t}
                  transform={'rotate(' + (t * 1.35 - 75) + ')'}
                  d="M34 0Q35 -6 39 -8Q39 -3 34 0M34 0Q29 -3 30 -7Q34 -6 34 0"
                  fill={gold}
                  strokeWidth=".25"
                />
              ))}
            </g>
          ))}
          <path d="M0 -44L2 -38L7 -36L2 -35L0 -29L-2 -35L-7 -36L-2 -38Z" fill={gold} />
          <use href={'#' + id + 'e'} stroke="#080704" transform="translate(0 1)" strokeWidth="2.6" />
          <use href={'#' + id + 'e'} strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </svg>
      {reveal &&
        a.date &&
        rays
          .filter((t) => !(t % 30))
          .map((t) => (
            <i style={{ transform: 'rotate(' + t + 'deg)', animationDelay: (t % 70) / 150 + 's' }} key={t} />
          ))}
    </span>
  )
}
function Evidence({ item }: { item: BookItem }) {
  const { data, open } = useStudio(),
    { fullDay, tr } = useText()
  const target = linked(data, item.source)
  return (
    <button className="yb-line" disabled={!target} onClick={() => target && open(target)}>
      <span>
        <b>{item.title}</b>
        <small>
          {tr(item.category)} · {fullDay(item.date)}
        </small>
      </span>
      <ChevronRight size={16} />
    </button>
  )
}
export function MedalDetail({ id }: { id: string }) {
  const { tr, fullDay } = useText(),
    { open, now } = useStudio()
  const a = useArchive().awards.find((a) => a.id === id)
  if (!a) return null
  const hidden = a.hidden && !a.date
  return (
    <>
      <ModalHeader
        title={hidden ? tr('Hidden achievement') : a.name}
        caption={a.house + ' · ' + tr(houses[a.house])}
      />
      <div className="yb-focus">
        <Medallion award={a} reveal />
        <h3>{hidden ? tr('A keepsake awaits in your archive.') : tr(a.description)}</h3>
        <span>
          {a.date
            ? tr('Unlocked') + ' · ' + fullDay(a.date)
            : hidden
              ? ''
              : a.evidence.length + ' / ' + a.target}
        </span>
      </div>
      {!hidden && (
        <>
          <h3>{tr('Linked milestones')}</h3>
          {a.evidence.map((i) => (
            <Evidence key={i.key} item={i} />
          ))}
          {!a.date &&
            (a.id === 'lesson' ? (
              <p className="hint">{tr('Log singing lessons in Vocal Studio.')}</p>
            ) : (
              <button
                className="btn outline yb-add"
                onClick={() =>
                  open({
                    kind: 'milestone',
                    item: blankMoment(
                      now,
                      (a.id === 'vox' ? 'Vocal development' : a.categories[0]) as Category,
                    ),
                  })
                }
              >
                <Plus />
                {tr('Add milestone')}
              </button>
            ))}
        </>
      )}
    </>
  )
}
export function RecentAwards() {
  const { tr, fullDay } = useText(),
    { go, open } = useStudio()
  const earned = useArchive()
    .awards.filter((a) => a.date)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3)
  if (!earned.length) return null
  return (
    <section className="card full">
      <div className="card-head">
        <h2>{tr('Recent achievements')}</h2>
        <button className="inline" onClick={() => go('Achievements')}>
          {tr('View all')}
        </button>
      </div>
      <div className="yb-recent">
        {earned.map((a) => (
          <button key={a.id} onClick={() => open({ kind: 'medal', id: a.id })}>
            <Medallion award={a} />
            <span>
              {a.name}
              <small>{fullDay(a.date)}</small>
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}
export function UnlockNotice({ quiet }: { quiet: boolean }) {
  const { ready, open } = useStudio(),
    { tr } = useText(),
    { awards } = useArchive()
  const seen = useRef<Set<string> | null>(null)
  const [queue, setQueue] = useState<string[]>([])
  useEffect(() => {
    if (!ready) return
    const active = awards.filter((a) => !!a.date).map((a) => a.id)
    const fresh = active.filter((id) => seen.current && !seen.current.has(id))
    seen.current = new Set(active)
    if (fresh.length) setQueue((q) => [...q, ...fresh])
  }, [awards, ready])
  const first = queue[0]
  useEffect(() => {
    if (quiet || !first) return
    const t = setTimeout(() => setQueue((q) => q.slice(1)), 5400)
    return () => clearTimeout(t)
  }, [quiet, first])
  const a = awards.find((a) => a.id === first && a.date)
  if (!a || quiet) return null
  return (
    <button
      key={first}
      className="yb-unlock"
      aria-live="polite"
      onClick={() => {
        setQueue((q) => q.slice(1))
        open({ kind: 'medal', id: first })
      }}
    >
      <Medallion award={a} reveal />
      <span>
        <small>{tr('Achievement unlocked')}</small>
        {a.name}
      </span>
      <ChevronRight size={18} />
    </button>
  )
}
export function Achievements() {
  const { tr, fmt } = useText(),
    { open, now, go, data } = useStudio()
  const { awards, pending } = useArchive()
  const [group, filter] = useState(''),
    [view, setView] = useState('Collection')
  const list = awards.filter((a) => (!group || a.house === group) && (view !== 'Unlocked' || a.date))
  return (
    <div className="page-block">
      <div className="cr-flex">
        <Segmented className="cr-tabs">
          {['Collection', 'Unlocked', 'Milestones'].map((v) => (
            <button key={v} aria-pressed={view === v} onClick={() => setView(v)}>
              {tr(v)}
            </button>
          ))}
        </Segmented>
        <div className="cr-tools">
          {view !== 'Milestones' && (
            <Select
              small
              value={group}
              label={tr('Collection')}
              onChange={filter}
              options={[
                ['', tr('All collections')],
                ...Object.entries(houses).map(([k, v]): [string, string] => [k, k + ' · ' + tr(v)]),
              ]}
            />
          )}
          <button className="btn gold" onClick={() => open({ kind: 'milestone', item: blankMoment(now) })}>
            <Plus />
            {tr('Add milestone')}
          </button>
        </div>
      </div>
      {view === 'Milestones' ? (
        <>
          <section className="card">
            <h2>{tr('Confirmed milestones')}</h2>
            {!data.milestones.length && (
              <p className="hint">{tr('Add a dated memory or confirm a past event below.')}</p>
            )}
            {data.milestones.map((m) => (
              <button key={m.id} className="yb-line" onClick={() => open({ kind: 'milestone', item: m })}>
                <span>
                  <b>{m.title}</b>
                  <small>
                    {tr(m.category)} · {fmt(m.date, { dateStyle: 'medium' })}
                  </small>
                </span>
                <ChevronRight size={18} />
              </button>
            ))}
          </section>
          <section className="card">
            <h2>{tr('Awaiting confirmation')}</h2>
            <p className="hint">
              {tr('Only confirm events that took place. Choose one record per occasion.')}
            </p>
            {!pending.length && <p className="hint">{tr('Nothing to confirm.')}</p>}
            {pending.map((m) => (
              <button
                key={m.source + m.category}
                className="yb-line"
                onClick={() => open({ kind: 'milestone', item: { ...blankMoment(''), ...m } })}
              >
                <span>
                  <b>{m.title}</b>
                  <small>
                    {tr(m.category)} · {m.date ? fmt(m.date, { dateStyle: 'medium' }) : tr('Date needed')}
                  </small>
                </span>
                <span className="inline">
                  {tr('Confirm')}
                  <ChevronRight size={16} />
                </span>
              </button>
            ))}
          </section>
        </>
      ) : (
        <>
          <div className="yb-caption">
            <span>
              {tr('Unlocked')} · {awards.filter((a) => a.date).length} / {awards.length}
            </span>
            <button className="inline" onClick={() => go('Artist Yearbook')}>
              {tr('My Year in Music')} <ArrowUpRight size={15} />
            </button>
          </div>
          <div className="yb-grid">
            {list.map((a) => {
              const hidden = a.hidden && !a.date
              return (
                <button className="yb-tile" key={a.id} onClick={() => open({ kind: 'medal', id: a.id })}>
                  <span className="eyebrow">{a.house}</span>
                  <Medallion award={a} />
                  <h2>{hidden ? tr('Hidden achievement') : a.name}</h2>
                  <p>{hidden ? tr('A keepsake awaits in your archive.') : tr(a.description)}</p>
                  <small>
                    {a.date ? <Check size={14} /> : <LockKeyhole size={12} />}{' '}
                    {a.date
                      ? fmt(a.date, { dateStyle: 'medium' })
                      : hidden
                        ? tr('Hidden')
                        : a.evidence.length + ' / ' + a.target}
                  </small>
                </button>
              )
            })}
          </div>
          {!list.length && <p className="card hint">{tr('No achievements unlocked here yet.')}</p>}
        </>
      )}
    </div>
  )
}

function Photo({ src, file }: { src: string; file?: File }) {
  const [url, set] = useState('')
  useEffect(() => {
    const blob=file
    const link=blob ? URL.createObjectURL(blob) : ''
    const frame=requestAnimationFrame(()=>set(link))
    return ()=>{cancelAnimationFrame(frame);if(link)URL.revokeObjectURL(link)}
  }, [file])
  return <img alt="" src={file ? url || undefined : picturePath(src)} />
}
export function MilestoneEditor({ initial }: { initial: Milestone }) {
  const { data, now, save, closeSaved, toast, open } = useStudio(),
    { tr } = useText()
  const [m, set] = useState(initial),
    [files, uploads] = useState<Record<string, File>>({}),
    [working, wait] = useState(false)
  const patch = (p: Partial<Milestone>) => set((prev) => ({ ...prev, ...p }))
  const choices = sources(data, m.category)
  const source = linked(data, m.source)
  const dirty = JSON.stringify(m) !== JSON.stringify(initial) || working
  useProtect(dirty)
  const images = m.pictures
  async function add(file: File) {
    wait(true)
    try {
      const photo = await prepare(file)
      if (!images.some((i) => i.src === photo.src)) {
        uploads((old) => ({ ...old, [photo.src]: photo.file }))
        set((old) => ({ ...old, pictures: [...old.pictures, { src: photo.src, caption: '' }] }))
      }
    } catch {
      toast('Choose a different image.')
    } finally {
      wait(false)
    }
  }
  return (
    <form
      data-unsaved-year={dirty ? '' : undefined}
      onSubmit={async (e) => {
        e.preventDefault()
        if (working) return
        if (
          m.source &&
          data.milestones.some(
            (i) =>
              i.id !== m.id &&
              i.source === m.source &&
              i.category === m.category &&
              (i.date === m.date ||
                [
                  'Memorized piece',
                  'Prepared piece',
                  'New repertoire',
                  'Character analysis',
                  'Course completed',
                  'Book completed',
                  'Article read',
                ].includes(m.category)),
          )
        ) {
          toast('This milestone is already linked. Edit it under Milestones.')
          return
        }
        if (m.category === 'Photograph' && !images.length) {
          toast('Add a photograph first.')
          return
        }
        if (!m.title.trim() || m.date > now || (m.category === 'Prepared piece' && !m.language?.trim())) {
          toast('Check the text, dates, range and duration.')
          return
        }
        if (
          await save(
            {
              ...m,
              title: m.title.trim(),
              discipline: m.category === 'Course completed' ? m.discipline : undefined,
              language: m.category === 'Prepared piece' ? m.language?.trim() : undefined,
            },
            false,
            Object.fromEntries(Object.entries(files).filter(([src]) => images.some((i) => i.src === src))),
          )
        ) {
          closeSaved()
          toast('Milestone saved')
        }
      }}
    >
      <ModalHeader title={tr(m.rev ? 'Edit milestone' : 'Add milestone')} caption={tr('Personal archive')} />
      <div className="fields">
        <Field title={tr('Category')}>
          <Select
            label={tr('Category')}
            value={m.category}
            options={[...milestoneTypes]}
            onChange={(v) =>
              patch({
                category: v as Category,
                source: undefined,
                discipline: undefined,
                language: undefined,
              })
            }
          />
        </Field>
        <Field title={tr('Date')}>
          <input
            required
            type="date"
            min="1900-01-01"
            max={now}
            value={m.date}
            onChange={(e) => patch({ date: e.target.value })}
          />
        </Field>
        {!!(choices.length || m.source) && (
          <Field wide title={tr('Link a studio record')}>
            <Select
              label={tr('Link a studio record')}
              literal
              options={[
                ['', tr('Independent milestone')],
                ...choices.map((c): [string, string] => [
                  c.source,
                  [c.title, c.detail].filter(Boolean).join(' · '),
                ]),
                ...(m.source && !choices.some((c) => c.source === m.source)
                  ? [[m.source, tr('Original record')] as [string, string]]
                  : []),
              ]}
              value={m.source || ''}
              onChange={(v) => {
                const c = choices.find((c) => c.source === v)
                patch({
                  source: v || undefined,
                  ...(c
                    ? {
                        title: c.title,
                        language: c.language,
                        discipline: c.discipline,
                        date: c.date && c.date <= now ? c.date : m.date,
                      }
                    : {}),
                })
              }}
            />
          </Field>
        )}
        {source && (
          <button type="button" className="inline wide" onClick={() => open(source)}>
            {tr('Open source')}
            <ArrowUpRight size={15} />
          </button>
        )}
        <Field wide title={tr('Title')}>
          <input
            required
            maxLength={150}
            value={m.title}
            onChange={(e) => patch({ title: e.target.value })}
          />
        </Field>
        {m.category === 'Course completed' && (
          <Field wide title={tr('Subject')}>
            <select
              required
              value={m.discipline || ''}
              onChange={(e) => patch({ discipline: e.target.value as Milestone['discipline'] })}
            >
              <option value="">—</option>
              {subjects.map((s) => (
                <option key={s} value={s}>
                  {tr(s)}
                </option>
              ))}
            </select>
          </Field>
        )}
        {m.category === 'Prepared piece' && (
          <Field wide title={tr('Language')}>
            <input
              required
              maxLength={150}
              value={m.language || ''}
              onChange={(e) => patch({ language: e.target.value })}
            />
          </Field>
        )}
        <Field wide title={tr('Notes')}>
          <textarea
            rows={4}
            maxLength={8000}
            value={m.notes}
            onChange={(e) => patch({ notes: e.target.value })}
          />
        </Field>
        {images.map((img, i) => (
          <div className="yb-photo wide" key={img.src}>
            <Photo src={img.src} file={files[img.src]} />
            <input
              aria-label={tr('Caption')}
              maxLength={8000}
              placeholder={tr('Caption')}
              value={img.caption}
              onChange={(e) =>
                patch({ pictures: images.map((p, j) => (j === i ? { ...p, caption: e.target.value } : p)) })
              }
            />
            <button
              type="button"
              className="iconbtn"
              aria-label={tr('Remove photo')}
              onClick={() => patch({ pictures: images.filter((_, j) => i !== j) })}
            >
              <X size={17} />
            </button>
          </div>
        ))}
        {images.length < 6 && (
          <label className="yb-upload wide">
            <ImagePlus size={18} />
            {tr(working ? 'Preparing image…' : 'Add photograph')}
            <input
              type="file"
              accept="image/*"
              disabled={working}
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) add(f)
                e.target.value = ''
              }}
            />
          </label>
        )}
      </div>
      <Actions name={tr('Save milestone')} remove={m.rev ? m : undefined} />
    </form>
  )
}
