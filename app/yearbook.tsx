'use client'
import { Segmented } from './segmented'
import { useState } from 'react'
import {
  Archive,
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  CalendarCheck,
  Check,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  Feather,
  Layers,
  LoaderCircle,
  Pencil,
  Plus,
  RotateCcw,
} from 'lucide-react'
import { audioSrc, type BookItem, type YearDraft, type YearEdition } from '@/lib/studio'
import {
  arranged,
  artPath,
  blankMoment,
  chronology,
  editionOf,
  newDraft,
  picturePath,
  shiftItem,
  statistics,
} from '@/lib/yearbook'
import { saveFile } from '@/lib/career'
import { useStudio, Actions, Field, ModalHeader, Select } from './context'
import { formatter, useText } from './locale'
import { useProtect } from './biography'
import { useArchive } from './achievements'
import { linked } from './record-links'
const artworks = [
  'Temple',
  'Atlas',
  'Moonlit harbor',
  'Horseman',
  'Wanderer',
  'Rose',
  'The storm',
  'Stained glass',
  'Raven',
  'Crown',
  'Garden',
  'Castle',
  'Masquerade',
  'Opera house',
]
function Artwork({ art, onPick }: { art: number; onPick: (v: number) => void }) {
  const { tr } = useText()
  return (
    <div className="yb-art">
      {artworks.map((v, i) => (
        <button
          type="button"
          aria-label={tr(v)}
          title={tr(v)}
          aria-pressed={i === art}
          key={i}
          onClick={() => onPick(i)}
        >
          <img alt="" src={artPath(i)} />
          {i === art && <Check size={18} />}
        </button>
      ))}
    </div>
  )
}
function Move({
  index,
  total,
  move,
  disabled = false,
}: {
  index: number
  total: number
  move: (delta: number) => void
  disabled?: boolean
}) {
  const { tr } = useText()
  return (
    <>
      <button
        type="button"
        className="iconbtn"
        aria-label={tr('Move up')}
        disabled={disabled || index === 0}
        onClick={() => move(-1)}
      >
        <ArrowUp size={16} />
      </button>
      <button
        type="button"
        className="iconbtn"
        aria-label={tr('Move down')}
        disabled={disabled || index === total - 1}
        onClick={() => move(1)}
      >
        <ArrowDown size={16} />
      </button>
    </>
  )
}
export function YearDesign({ initial }: { initial: YearDraft }) {
  const [draft, set] = useState(initial)
  const { tr } = useText(),
    { save, closeSaved, toast } = useStudio()
  const dirty = JSON.stringify(initial) !== JSON.stringify(draft)
  useProtect(dirty)
  const patch = (p: Partial<YearDraft>) => set({ ...draft, ...p })
  return (
    <form
      data-unsaved-year={dirty ? '' : undefined}
      onSubmit={async (e) => {
        e.preventDefault()
        if (await save(draft)) {
          closeSaved()
          toast('Yearbook saved')
        }
      }}
    >
      <ModalHeader title={tr('Design yearbook')} caption={initial.year} />
      <div className="fields">
        <Field title={tr('Title')} wide>
          <input
            required
            value={draft.title}
            maxLength={150}
            onChange={(e) => patch({ title: e.target.value })}
          />
        </Field>
        <Field title={tr('Artist')} wide>
          <input
            required
            value={draft.byline}
            maxLength={150}
            onChange={(e) => patch({ byline: e.target.value })}
          />
        </Field>
        <div className="wide">
          <span className="form-label">{tr('Cover')}</span>
          <Artwork art={draft.art} onPick={(art) => patch({ art })} />
        </div>
        <Field title={tr('Opening reflection')} wide>
          <textarea
            rows={4}
            maxLength={8000}
            value={draft.intro}
            onChange={(e) => patch({ intro: e.target.value })}
          />
        </Field>
        <div className="wide">
          <h3>{tr('Chapters')}</h3>
          <p className="hint">
            {tr('Choose a chapter to change its title or artwork. Empty chapters stay out of the book.')}
          </p>
          {draft.chapters.map((c, i) => {
            const change = (p: Partial<typeof c>) =>
              patch({ chapters: draft.chapters.map((r, j) => (i === j ? { ...r, ...p } : r)) })
            return (
              <div key={c.key} className="yb-fold">
                <details>
                  <summary>
                    <img src={artPath(c.art)} alt="" />
                    <span>{c.heading || tr(c.key)}</span>
                    <Pencil size={14} />
                  </summary>
                  <input
                    aria-label={tr(c.key)}
                    placeholder={tr(c.key)}
                    value={c.heading}
                    maxLength={100}
                    onChange={(e) => change({ heading: e.target.value })}
                  />
                  <Artwork art={c.art} onPick={(art) => change({ art })} />
                </details>
                <div>
                  <Move
                    index={i}
                    total={draft.chapters.length}
                    move={(n) => patch({ chapters: shiftItem(draft.chapters, i, n) })}
                  />
                </div>
              </div>
            )
          })}
        </div>
        <Field title={tr('Closing reflection')} wide>
          <textarea
            rows={4}
            maxLength={8000}
            value={draft.closing}
            onChange={(e) => patch({ closing: e.target.value })}
          />
        </Field>
      </div>
      <Actions name={tr('Save yearbook')} />
    </form>
  )
}
export function YearItem({ initial, item }: { initial: YearDraft; item: BookItem }) {
  const { tr, fullDay } = useText(),
    { open, data, closeSaved, save } = useStudio()
  const [entry, set] = useState(initial.changes[item.key] || {})
  const dirty = JSON.stringify(initial.changes[item.key] || {}) !== JSON.stringify(entry)
  useProtect(dirty)
  const target = linked(data, item.source)
  const update = async (reset = false) => {
    const changes = { ...initial.changes }
    if (reset) delete changes[item.key]
    else changes[item.key] = entry
    if (await save({ ...initial, changes })) closeSaved()
  }
  return (
    <form
      data-unsaved-year={dirty ? '' : undefined}
      onSubmit={(e) => {
        e.preventDefault()
        update()
      }}
    >
      <ModalHeader title={tr('Edit yearbook entry')} caption={fullDay(item.date)} />
      <div className="fields">
        <Field title={tr('Title')} wide>
          <input
            required
            maxLength={400}
            value={entry.title ?? item.title}
            onChange={(e) => set({ ...entry, title: e.target.value })}
          />
        </Field>
        <Field title={tr('Text')} wide>
          <textarea
            rows={7}
            maxLength={18000}
            value={entry.body ?? item.body}
            onChange={(e) => set({ ...entry, body: e.target.value })}
          />
        </Field>
        {!!item.pictures.length && (
          <label className="yb-check wide">
            <input
              type="checkbox"
              checked={!entry.noImages}
              onChange={(e) => set({ ...entry, noImages: !e.target.checked })}
            />
            {tr('Include photos')}
          </label>
        )}
        <p className="wide hint">{tr('Edits apply only to this yearbook.')}</p>
        <div className="wide cr-flex">
          {target && (
            <button type="button" className="inline" onClick={() => open(target)}>
              {tr('Open source')} <ArrowUpRight size={15} />
            </button>
          )}
          {initial.changes[item.key] && (
            <button type="button" className="inline" onClick={() => update(true)}>
              <RotateCcw size={14} />
              {tr('Restore original')}
            </button>
          )}
        </div>
      </div>
      <Actions name={tr('Save changes')} />
    </form>
  )
}
type Book = YearDraft | YearEdition
function numbers(items: BookItem[], text: ReturnType<typeof formatter>) {
  const stats = statistics(items)
  return Object.entries(stats).map(([k, n]) => [
    text.tr(k),
    k === 'Practice time' ? text.duration(n) : String(n),
  ])
}
function Contents({ book, items, edit }: { book: Book; items: BookItem[]; edit: boolean }) {
  const { data, open } = useStudio(),
    language = useText()
  const { tr, fmt, duration } = book.kind === 'yearEdition' ? formatter(book.locale) : language
  const live = book.kind === 'yearDraft'
  const active = book.chapters.filter((c) => items.some((i) => i.chapter === c.key))
  return (
    <div className="page-block">
      {book.intro.trim() && (
        <section className="yb-words">
          <span className="eyebrow">{tr('Opening reflection')}</span>
          <p>{book.intro}</p>
        </section>
      )}
      {active.map((c, i) => (
        <section className="yb-chapter" key={c.key}>
          <header
            style={{
              backgroundImage:
                'linear-gradient(90deg,rgba(8,7,9,.96),rgba(8,7,9,.62) 55%,rgba(8,7,9,.24)),url(' +
                artPath(c.art) +
                ')',
            }}
          >
            <span className="eyebrow">
              {tr('Chapter')} {['I', 'II', 'III', 'IV', 'V', 'VI'][i]}
            </span>
            <h2>{c.heading || tr(c.key)}</h2>
          </header>
          {items
            .filter((it) => it.chapter === c.key)
            .map((item) => {
              const source = live && linked(data, item.source)
              const clip = item.recording && data.clips.find((r) => r.id === item.recording)
              return (
                <article key={item.key}>
                  <div className="cr-flex">
                    <span className="yb-meta">
                      {fmt(item.date, { day: 'numeric', month: 'long' })} · {tr(item.category)}
                      {item.minutes ? ' · ' + duration(item.minutes) : ''}
                    </span>
                    {edit && source && (
                      <button className="inline" onClick={() => open(source)}>
                        {tr('Open source')}
                        <ArrowUpRight size={14} />
                      </button>
                    )}
                  </div>
                  <h3>{item.title}</h3>
                  {item.body && <p>{item.body}</p>}
                  {clip && <audio aria-label={clip.title} controls preload="none" src={audioSrc(clip)} />}
                  {!!item.pictures.length && (
                    <div className="yb-gallery">
                      {item.pictures.map((p, j) => (
                        <figure key={j}>
                          <img src={picturePath(p.src)} alt={p.caption} loading="lazy" />
                          {p.caption && <figcaption>{p.caption}</figcaption>}
                        </figure>
                      ))}
                    </div>
                  )}
                </article>
              )
            })}
        </section>
      ))}
      {book.closing.trim() && (
        <section className="yb-words">
          <span className="eyebrow">{tr('Closing reflection')}</span>
          <p>{book.closing}</p>
        </section>
      )}
    </div>
  )
}
function Timeline({
  items,
  live,
  text,
}: {
  items: BookItem[]
  live: boolean
  text: ReturnType<typeof formatter>
}) {
  const { open, data } = useStudio()
  const sorted = [...items].sort(chronology)
  return (
    <section className="card">
      <h2>{text.tr('Annual timeline')}</h2>
      {!sorted.length && <p className="hint">{text.tr('No dated entries selected.')}</p>}
      {sorted.map((item, i) => {
        const s = live && linked(data, item.source)
        return (
          <div key={item.key}>
            {item.date.slice(0, 7) !== sorted[i - 1]?.date.slice(0, 7) && (
              <div className="yb-month">{text.fmt(item.date, { month: 'long', year: 'numeric' })}</div>
            )}
            <button className="yb-timeline" disabled={!s} onClick={() => s && open(s)}>
              <time>{text.fmt(item.date)}</time>
              <span>
                {item.title}
                <small>
                  {text.tr(item.category)}
                  {item.minutes ? ' · ' + text.duration(item.minutes) : ''}
                </small>
              </span>
              {s && <ChevronRight size={16} />}
            </button>
          </div>
        )
      })}
    </section>
  )
}
function Arrange({ draft, events }: { draft: YearDraft; events: BookItem[] }) {
  const { save, open, busy } = useStudio(),
    { tr, fmt } = useText()
  const all = arranged(draft, events, true)
  const originals = new Map(events.map((item) => [item.key, item]))
  const order = all.map((i) => i.key)
  return (
    <section className="card yb-edit">
      <div className="cr-flex">
        <h2>{tr('Select & arrange')}</h2>
        <button className="inline" onClick={() => open({ kind: 'yearDesign', draft })}>
          <Layers size={15} />
          {tr('Chapter order')}
        </button>
      </div>
      <p className="hint">
        {tr('Hide an entry to leave it out of the book, timeline and totals. Studio records stay unchanged.')}
      </p>
      {draft.chapters.map((c) => {
        const group = all.filter((i) => i.chapter === c.key)
        if (!group.length) return null
        const included = group.filter((i) => !draft.changes[i.key]?.omit)
        function toggle(keys: string[], omit: boolean) {
          const changes = { ...draft.changes }
          keys.forEach((key) => {
            changes[key] = { ...changes[key], omit }
          })
          save({ ...draft, changes })
        }
        return (
          <div key={c.key}>
            <div className="cr-flex yb-sub">
              <h3>{c.heading || tr(c.key)}</h3>
              <button
                className="inline"
                disabled={busy}
                onClick={() =>
                  toggle(
                    group.map((i) => i.key),
                    !!included.length,
                  )
                }
              >
                {tr(included.length ? 'Hide chapter' : 'Include chapter')}
              </button>
            </div>
            {group.map((item, i) => {
              const hidden = draft.changes[item.key]?.omit
              return (
                <div key={item.key} className="yb-row">
                  <button
                    className="yb-label"
                    data-omit={!!hidden}
                    onClick={() => open({ kind: 'yearItem', draft, item: originals.get(item.key)! })}
                  >
                    <span>{item.title}</span>
                    <small>
                      {fmt(item.date)} · {tr(item.category)}
                    </small>
                  </button>
                  <div>
                    <Move
                      disabled={busy}
                      index={i}
                      total={group.length}
                      move={(n) => save({ ...draft, order: shiftItem(order, order.indexOf(item.key), n) })}
                    />
                    <button
                      className="iconbtn"
                      aria-label={tr('Edit yearbook entry')}
                      onClick={() => open({ kind: 'yearItem', draft, item: originals.get(item.key)! })}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      className="iconbtn"
                      aria-label={tr(hidden ? 'Include entry' : 'Exclude entry')}
                      disabled={busy}
                      onClick={() => toggle([item.key], !hidden)}
                    >
                      {hidden ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )
      })}
    </section>
  )
}
function CompareYears({
  book,
  items,
  events,
  years,
}: {
  book: Book
  items: BookItem[]
  events: BookItem[]
  years: string[]
}) {
  const { data } = useStudio(),
    text = useText(),
    { tr } = text
  const options = years.filter((y) => y !== book.year)
  const [other, choose] = useState(options.find((y) => y < book.year) || options[0])
  const previous = data.editions.find((e) => e.id === other)
  const draft = data.drafts.find((d) => d.year === other) || newDraft(other || book.year, data.profile.name)
  const a = numbers(items, text),
    b = numbers(previous?.items || arranged(draft, events), text)
  const editions = data.editions.filter((e) => e.year !== book.year)
  return (
    <section className="card">
      <div className="cr-flex">
        <h2>{tr('Compare years')}</h2>
        {!!options.length && (
          <Select
            label={tr('Compare with')}
            small
            value={other}
            onChange={choose}
            literal
            options={[
              ...options,
              ...editions.map((e): [string, string] => [
                e.id,
                e.year + ' · ' + tr('Edition') + ' ' + (data.editions.length - data.editions.indexOf(e)),
              ]),
            ]}
          />
        )}
      </div>
      <table className="yb-table">
        <thead>
          <tr>
            <th>{tr('Selected entries')}</th>
            <th>{book.year}</th>
            <th>{previous?.year || other}</th>
          </tr>
        </thead>
        <tbody>
          {a.map(([name, value], i) => (
            <tr key={name}>
              <td>{name}</td>
              <td>{value}</td>
              <td>{b[i][1]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="hint">{tr('Totals use only the entries included in each yearbook.')}</p>
    </section>
  )
}

export function Yearbook() {
  const { now, data, open, save, busy, ready, toast } = useStudio(),
    language = useText(),
    { tr, locale } = language
  const current = now.slice(0, 4)
  const [year, choose] = useState(current),
    [view, setView] = useState('Book'),
    [editionId, read] = useState(''),
    [generating, working] = useState(false)
  const { events, pending } = useArchive()
  const years = [
    ...new Set([
      year,
      ...Array.from({ length: Math.max(1, Number(current) - 1899) }, (_, i) => String(Number(current) - i)),
      ...data.drafts.map((d) => d.year),
      ...data.editions.map((e) => e.year),
      ...events.map((i) => i.date.slice(0, 4)),
    ]),
  ]
    .sort()
    .reverse()
  const draft = data.drafts.find((d) => d.year === year) || newDraft(year, data.profile.name, tr)
  const edition = data.editions.find((e) => e.id === editionId)
  const book = edition || draft
  const items = edition?.items || arranged(draft, events)
  const hasItems = !!items.length || !!book.intro.trim() || !!book.closing.trim()
  const text = edition ? formatter(edition.locale) : language
  const archive = async () => {
    if (
      !window.confirm(
        tr(
          'Save a permanent, read-only edition with the selected text and photos? You can keep editing the live book.',
        ),
      )
    )
      return
    const snapshot = editionOf(draft, items, locale)
    if (JSON.stringify(snapshot).length > 499000) {
      toast('This edition is too large. Shorten text or exclude some entries.')
      return
    }
    if (await save(snapshot)) {
      read(snapshot.id)
      setView('Book')
      toast('Edition archived')
    }
  }
  const download = async () => {
    working(true)
    try {
      const { printYear } = await import('@/lib/yearbook-pdf')
      const bytes = await printYear(edition || editionOf(draft, items, locale), text)
      saveFile(bytes, 'VOCE-' + year + '.pdf', 'application/pdf')
    } catch {
      toast('Could not export the book. Check your connection and photos.')
    } finally {
      working(false)
    }
  }
  const switchBook = (year: string, id = '') => {
    choose(year)
    read(id)
    setView('Book')
  }
  const add = () => open({ kind: 'milestone', item: blankMoment(year === current ? now : '', 'Reflection') })
  const empty =
    !hasItems &&
    view !== 'Compare' &&
    view !== 'Archive' &&
    (view !== 'Edit contents' || !events.some((i) => i.date.startsWith(year)))
  return (
    <div className="page-block">
      <div className="cr-flex">
        <div className="cr-tools">
          <Select value={year} onChange={(v) => switchBook(v)} label={tr('Year')} options={years} small />
          {edition ? (
            <button className="inline" onClick={() => switchBook(year)}>
              <RotateCcw size={14} />
              {tr('Return to live book')}
            </button>
          ) : (
            <button className="btn outline" onClick={() => open({ kind: 'yearDesign', draft })}>
              <Feather />
              {tr('Design yearbook')}
            </button>
          )}
        </div>
        <div className="cr-tools">
          {!edition && (
            <button className="btn outline" disabled={!hasItems || busy || !ready} onClick={archive}>
              <Archive />
              {tr('Archive edition')}
            </button>
          )}
          <button className="btn gold" disabled={!hasItems || !ready || generating} onClick={download}>
            {generating ? <LoaderCircle className="spin" /> : <Download />}
            {tr(generating ? 'Preparing PDF…' : 'Export PDF')}
          </button>
        </div>
      </div>
      <section
        className="yb-cover"
        style={{
          backgroundImage:
            'linear-gradient(90deg,rgba(8,7,9,.97) 0%,rgba(8,7,9,.70) 39%,rgba(8,7,9,.04) 100%),linear-gradient(0deg,#07070b70,transparent),url(' +
            artPath(book.art) +
            ')',
        }}
      >
        <div>
          <span className="eyebrow">
            {edition ? tr('Archived edition') : tr('Artist Yearbook')} <i /> {year}
          </span>
          <h2>{book.title}</h2>
          <p>{book.byline}</p>
        </div>
        <span aria-hidden className="yb-year">
          {year}
        </span>
      </section>
      <div className="cr-flex">
        <Segmented className="cr-tabs yb-tabs">
          {['Book', 'Timeline', ...(!edition ? ['Edit contents'] : []), 'Compare', 'Archive'].map((v) => (
            <button key={v} aria-pressed={view === v} onClick={() => setView(v)}>
              {tr(v)}
              {v === 'Archive' && data.editions.length ? ' · ' + data.editions.length : ''}
            </button>
          ))}
        </Segmented>
        {!edition && (
          <button className="inline" onClick={add}>
            <Plus size={17} />
            {tr('Add memory')}
          </button>
        )}
      </div>
      {view === 'Archive' ? (
        <section className="card">
          <h2>{tr('Archived editions')}</h2>
          {!data.editions.length && (
            <p className="hint">{tr('Archive an edition to keep a permanent copy here.')}</p>
          )}
          {data.editions.map((e, i) => (
            <button key={e.id} className="yb-line" onClick={() => switchBook(e.year, e.id)}>
              <img alt="" src={artPath(e.art)} />
              <span>
                <b>
                  {e.year} · {e.title}
                </b>
                <small>
                  {tr('Edition')} {data.editions.length - i} ·{' '}
                  {new Date(e.created).toLocaleString(locale, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                    timeZone: 'Europe/Brussels',
                  })}
                </small>
              </span>
              <ChevronRight size={17} />
            </button>
          ))}
        </section>
      ) : view === 'Compare' ? (
        <CompareYears key={editionId || year} book={book} items={items} events={events} years={years} />
      ) : empty ? (
        <section className="card yb-empty">
          <BookOpen size={26} />
          <h2>{tr('Your first page')}</h2>
          <p>
            {tr(
              'Saved sessions, new repertoire and dated milestones appear here. Add a reflection, a photograph or a favorite recording.',
            )}
          </p>
          <div className="cr-tools">
            <button className="btn gold" onClick={add}>
              <Plus />
              {tr('Add memory')}
            </button>
            {!!events.some((i) => i.date.startsWith(year)) && (
              <button className="inline" onClick={() => setView('Edit contents')}>
                {tr('Edit contents')}
              </button>
            )}
          </div>
        </section>
      ) : view === 'Edit contents' ? (
        <Arrange draft={draft} events={events} />
      ) : view === 'Timeline' ? (
        <Timeline items={items} live={!edition} text={text} />
      ) : (
        <>
          <section className="yb-stats">
            {numbers(items, text)
              .slice(0, 4)
              .map(([k, v]) => (
                <div key={k}>
                  <strong>{v}</strong>
                  <span>{k}</span>
                </div>
              ))}
          </section>
          <Contents book={book} items={items} edit={!edition} />
        </>
      )}
      {!edition && pending.some((m) => !m.date || m.date.startsWith(year)) && view !== 'Archive' && (
        <details className="card yb-pending">
          <summary>
            <CalendarCheck size={18} />
            {tr('Awaiting confirmation')}
          </summary>
          <p className="hint">{tr('Only confirm events that took place. Choose one record per occasion.')}</p>
          {pending
            .filter((m) => !m.date || m.date.startsWith(year))
            .map((m) => (
              <button
                className="yb-line"
                key={m.source + m.category}
                onClick={() => open({ kind: 'milestone', item: { ...blankMoment(''), ...m } })}
              >
                <span>
                  {m.title}
                  <small>
                    {tr(m.category)} · {m.date ? text.fullDay(m.date) : tr('Date needed')}
                  </small>
                </span>
                <ChevronRight size={16} />
              </button>
            ))}
        </details>
      )}
    </div>
  )
}
