'use client'

import { useRef, useState, type FormEvent } from 'react'
import {
  AudioLines, CalendarPlus, ChevronDown, Download, Ellipsis, ExternalLink, Link2, Mic,
  Pencil, Play, Plus, Star, Video,
} from 'lucide-react'
import { newEvent } from '@/lib/career'
import {
  audioSrc, blankSession, total, uid, validReference, type Clip, type Piece, type Session,
} from '@/lib/studio'
import { useStudio } from './context'
import { useText } from './locale'

type Reference = NonNullable<Piece['recordingReferences']>[number]
type Tab = 'mine' | 'references'
const speedOptions = [.5, .75, 1, 1.25, 1.5, 2]
const setupReference = (): Reference => ({
  id: uid(), title: '', url: '', performer: '', conductor: '', orchestra: '', year: '', venue: '', notes: '',
})

function formattedTime(seconds: number) {
  const value = Math.max(0, Math.floor(seconds))
  return Math.floor(value / 60) + ':' + String(value % 60).padStart(2, '0')
}

function clipsFor(id: string, sessions: Session[], clips: Clip[]) {
  const linkedSessions = new Set(sessions.filter(s => s.pieces.includes(id)).map(s => s.id))
  return clips.filter(c => c.piece === id || (!c.piece && linkedSessions.has(c.session)))
}

function ClipPlayer({
  clip, reportDuration,
}: {
  clip: Clip; reportDuration: (s: number) => void
}) {
  const { tr } = useText()
  const { save, busy } = useStudio()
  const ref = useRef<HTMLMediaElement | null>(null)
  const [speed, setSpeed] = useState(1)
  const [repeat, setRepeat] = useState(false)
  const [a, setA] = useState<number>()
  const [b, setB] = useState<number>()
  const [loop, setLoop] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [timeNote, setTimeNote] = useState('')
  const [noteStart, setNoteStart] = useState<number>()
  const [failed, setFailed] = useState(false)
  const [ready, setReady] = useState(false)
  const notes = [...(clip.timeNotes ?? [])].sort((x, y) => x.seconds - y.seconds)
  const Element = clip.mime.startsWith('video/') ? 'video' : 'audio'
  const validLoop = a !== undefined && b !== undefined && b >= a + .1

  async function saveNote(event: FormEvent) {
    event.preventDefault()
    const text = timeNote.trim()
    if (busy || notes.length >= 100 || !text || noteStart === undefined) return
    if (await save({ ...clip, timeNotes: [...notes, { id: uid(), text, seconds: noteStart }] })) {
      setTimeNote('')
      setNoteStart(undefined)
    }
  }

  return (
    <div className="pwm-player">
      <Element
        ref={element => { ref.current = element }}
        src={audioSrc(clip)}
        controls
        playsInline
        autoPlay
        preload="metadata"
        loop={repeat && !loop}
        onLoadedMetadata={event => {
          const player = event.currentTarget
          player.playbackRate = speed
          setReady(true)
          if (Number.isFinite(player.duration)) reportDuration(player.duration)
        }}
        onDurationChange={event => {
          const d = event.currentTarget.duration
          if (Number.isFinite(d)) reportDuration(d)
        }}
        onError={() => { setFailed(true); setReady(false) }}
        onTimeUpdate={event => {
          const player = event.currentTarget
          if (loop && validLoop && (player.currentTime >= b || player.currentTime < a)) {
            player.currentTime = a
          }
          setSeconds(player.currentTime)
        }}
      />
      {failed && <p role="status">{tr('Couldn’t play the audio. Download it to listen on your device.')}</p>}
      <div className="pwm-actions">
        <label className="pwm-inline-input">{tr('Playback speed')}
          <select aria-label={tr('Playback speed')} value={speed} onChange={event => {
            const next = Number(event.target.value)
            setSpeed(next)
            if (ref.current) ref.current.playbackRate = next
          }}>
            {speedOptions.map(value => <option key={value} value={value}>{value}×</option>)}
          </select>
        </label>
        <button type="button" className="inline" aria-pressed={repeat}
          disabled={!ready} onClick={() => { setRepeat(!repeat); setLoop(false) }}>
          {tr('Repeat')}
        </button>
        <details className="pwm-inline-details">
          <summary>{tr('A–B loop')}</summary>
          <div className="pwm-actions">
            <button type="button" className="inline" disabled={!ready} onClick={() => {
              setA(seconds); setLoop(false)
            }}>{tr('Set A')}{a !== undefined ? ' · ' + formattedTime(a) : ''}</button>
            <button type="button" className="inline" disabled={!ready || a === undefined || seconds < a + .1} onClick={() => {
              setB(seconds); setLoop(false)
            }}>{tr('Set B')}{b !== undefined ? ' · ' + formattedTime(b) : ''}</button>
            <button type="button" className="inline" disabled={!validLoop || !ready} aria-pressed={loop} onClick={() => {
              if (!loop && ref.current && a !== undefined) ref.current.currentTime = a
              setRepeat(false); setLoop(!loop)
            }}>{loop ? tr('Stop loop') : tr('Loop A–B')}</button>
          </div>
        </details>
      </div>
      {clip.notes && <p className="pwm-body-text">{clip.notes}</p>}
      {(notes.length > 0 || noteStart !== undefined) && (
        <div className="pwm-time-notes">
          {notes.map(note => (
            <div className="pwm-note" key={note.id}>
              <button type="button" className="inline" disabled={!ready} onClick={() => {
                if (ref.current) ref.current.currentTime = note.seconds
              }}>{formattedTime(note.seconds)}</button>
              <span>{note.text}</span>
            </div>
          ))}
          {noteStart !== undefined && (
            <form className="pwm-inline-form" data-unsaved-piece-workspace={timeNote.trim() ? 'true' : undefined}
              onSubmit={saveNote}>
              <label>{tr('Timestamp note')} · {formattedTime(noteStart)}
                <textarea autoFocus maxLength={2000} rows={2} value={timeNote} onChange={e => setTimeNote(e.target.value)} />
              </label>
              <div className="pwm-actions">
                <button type="submit" className="btn gold" disabled={!timeNote.trim() || busy}>{tr('Save')}</button>
                <button type="button" className="inline" onClick={() => { setTimeNote(''); setNoteStart(undefined) }}>
                  {tr('Cancel')}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
      {noteStart === undefined && (
        <button type="button" className="inline" disabled={!ready || notes.length >= 100}
          onClick={() => setNoteStart(seconds)}>
          <Plus size={15} aria-hidden="true" /> {tr('Add timestamp note')}
        </button>
      )}
    </div>
  )
}

function ClipMetadata({ clip, close }: { clip: Clip; close: () => void }) {
  const { tr, fmt } = useText()
  const { data, busy, save } = useStudio()
  const [tags, setTags] = useState((clip.tags ?? []).join(', '))
  const [lesson, setLesson] = useState(clip.lesson ?? '')
  const dirty = tags !== (clip.tags ?? []).join(', ') || lesson !== (clip.lesson ?? '')
  const lessons = data.appointments.filter(event => event.category === 'Singing lesson')
    .sort((a, b) => b.date.localeCompare(a.date))

  return (
    <form className="pwm-inline-form" data-unsaved-piece-workspace={dirty ? 'true' : undefined} onSubmit={async event => {
      event.preventDefault()
      const next = [...new Set(tags.split(',').map(tag => tag.trim()).filter(Boolean))]
      if (next.length > 15 || next.some(tag => tag.length > 48)) return
      if (await save({ ...clip, tags: next, lesson: lesson || undefined })) close()
    }}>
      <label>{tr('Recording tags')}
        <input value={tags} maxLength={750} placeholder={tr('Separate tags with commas')} onChange={e => setTags(e.target.value)} />
      </label>
      <label>{tr('Linked lesson')}
        <select value={lesson} onChange={e => setLesson(e.target.value)}>
          <option value="">{tr('No linked lesson')}</option>
          {!!lesson && !lessons.some(event => event.id === lesson) && <option value={lesson}>{tr('Unavailable lesson')}</option>}
          {lessons.map(event => <option key={event.id} value={event.id}>{event.title} · {fmt(event.date)}</option>)}
        </select>
      </label>
      {!!tags && (tags.split(',').map(x => x.trim()).filter(Boolean).length > 15 || tags.split(',').some(x => x.trim().length > 48)) &&
        <p role="status">{tr('Use up to 15 tags of 48 characters each.')}</p>}
      <div className="pwm-actions">
        <button type="submit" className="btn gold" disabled={busy || !dirty}>{tr('Save')}</button>
        <button type="button" className="inline" onClick={close}>{tr('Cancel')}</button>
      </div>
    </form>
  )
}

function ReferenceEditor({ value, close, submit }: {
  value: Reference | null; close: () => void; submit: (value: Reference) => Promise<boolean>
}) {
  const { tr } = useText()
  const { busy } = useStudio()
  const [draft, setDraft] = useState(() => value ?? setupReference())
  const [notice, setNotice] = useState('')
  const dirty = value ? JSON.stringify(value) !== JSON.stringify(draft) :
    Boolean(draft.title || draft.url || draft.performer || draft.conductor || draft.orchestra || draft.year || draft.venue || draft.notes)
  const fields = [
    ['performer', 'Performer'], ['conductor', 'Conductor'], ['orchestra', 'Orchestra'], ['venue', 'Venue'],
  ] as const
  return (
    <form className="pwm-inline-form" data-unsaved-piece-workspace={dirty ? 'true' : undefined} onSubmit={async event => {
      event.preventDefault()
      const raw = draft.url.trim()
      if (!draft.title.trim() || !/^https:\/\//i.test(raw) || !validReference('External score', raw)) {
        setNotice(tr('Enter a title and a valid HTTPS recording link.'))
        return
      }
      const saved = await submit({ ...draft, title: draft.title.trim(), url: new URL(raw).href })
      if (saved) close()
      else setNotice(tr('Could not save this link. Check that it is not already attached.'))
    }}>
      <label>{tr('Title')}
        <input value={draft.title} required autoFocus maxLength={150} onChange={e => setDraft({ ...draft, title: e.target.value })} />
      </label>
      <label>{tr('Recording link')}
        <input type="url" required value={draft.url} maxLength={4096} onChange={e => setDraft({ ...draft, url: e.target.value })} />
      </label>
      <div className="pwm-fields">
        {fields.map(([name, label]) => <label key={name}>{tr(label)}
          <input value={draft[name] ?? ''} maxLength={200} onChange={e => setDraft({ ...draft, [name]: e.target.value })} />
        </label>)}
        <label>{tr('Recording year')}
          <input inputMode="numeric" pattern="[0-9]{4}" value={draft.year ?? ''} maxLength={4}
            onChange={e => setDraft({ ...draft, year: e.target.value })} />
        </label>
      </div>
      <label>{tr('Notes')}
        <textarea value={draft.notes ?? ''} rows={2} maxLength={8000} onChange={e => setDraft({ ...draft, notes: e.target.value })} />
      </label>
      <div className="pwm-actions">
        <button type="submit" className="btn gold" disabled={busy || !dirty}>{tr('Save')}</button>
        <button type="button" className="inline" onClick={close}>{tr('Cancel')}</button>
      </div>
      {!!notice && <small role="status">{notice}</small>}
    </form>
  )
}

function ComparisonPicker({ piece, clips, close }: { piece: Piece; clips: Clip[]; close: () => void }) {
  const { tr, fmt } = useText()
  const { open, save, busy } = useStudio()
  const [first, setFirst] = useState(clips[0].id)
  const [second, setSecond] = useState(clips[1].id)
  const [draft, setDraft] = useState<string>()
  const rows = piece.recordingComparisons ?? []
  const [a, b] = [first, second].sort()
  const saved = rows.find(row => row.first === a && row.second === b)
  const dirty = draft !== undefined && draft !== (saved?.notes ?? '')
  const valid = first !== second && clips.some(clip => clip.id === first) && clips.some(clip => clip.id === second)
  function change(set: (value: string) => void, value: string) {
    if (dirty && !window.confirm(tr('Discard unsaved changes?'))) return
    set(value); setDraft(undefined)
  }
  return <form className="pwm-inline-form" data-unsaved-piece-workspace={dirty ? 'true' : undefined}
    onSubmit={async event => {
      event.preventDefault()
      if (!valid || !dirty || busy) return
      const next = rows.filter(row => row.first !== a || row.second !== b)
      const notes = draft?.trim()
      if (notes) next.push({ first: a, second: b, notes })
      if (next.length <= 100 && await save({ ...piece, recordingComparisons: next })) setDraft(undefined)
    }}>
    <div className="pwm-fields">
      {[first, second].map((id, i) => <label key={i}>{tr(i ? 'Take B' : 'Take A')}
        <select value={id} onChange={event => change(i ? setSecond : setFirst, event.target.value)}>
          {clips.map(clip => <option key={clip.id} value={clip.id} disabled={clip.id === (i ? first : second)}>
            {clip.title} · {fmt(clip.date)}
          </option>)}
        </select>
      </label>)}
    </div>
    <label>{tr('Comparison notes')}
      <textarea value={draft ?? saved?.notes ?? ''} maxLength={8000} rows={2} onChange={e => setDraft(e.target.value)} />
    </label>
    {rows.length >= 100 && !saved && <small role="status">{tr('Up to 100 comparisons can be saved.')}</small>}
    <div className="pwm-actions">
      <button type="button" className="btn gold" disabled={!valid} onClick={() => open({ kind: 'compare', a: first, b: second })}>
        <AudioLines size={16} />{tr('Open A/B player')}
      </button>
      <button type="submit" className="inline" disabled={!dirty || !valid || busy || (!saved && rows.length >= 100)}>
        {tr('Save notes')}
      </button>
      <button type="button" className="inline" onClick={() => {
        if (!dirty || window.confirm(tr('Discard unsaved changes?'))) close()
      }}>{tr('Close')}</button>
    </div>
  </form>
}

export function PieceWorkspaceRecordings({ piece }: { piece: Piece }) {
  const { tr, fmt } = useText()
  const { data, open, busy, save } = useStudio()
  const [tab, select] = useState<Tab>('mine')
  const [active, setActive] = useState('')
  const [metadata, setMetadata] = useState('')
  const [favouritesOnly, setFavouritesOnly] = useState(false)
  const [comparing, setComparing] = useState(false)
  const [referenceDraft, setReferenceDraft] = useState<Reference | null | false>(false)
  const [confirm, setConfirm] = useState('')
  const [durations, setDurations] = useState<Record<string, number>>({})
  const clips = clipsFor(piece.id, data.sessions, data.clips)
  const isReference = (clip: Clip) => Boolean(clip.pronunciationReference || clip.phraseKey)
  const mine = clips.filter(clip => !isReference(clip))
  const attached = clips.filter(isReference)
  const references = piece.recordingReferences ?? []
  const legacyUrls = new Map<string, string>()
  const addLegacy = (url: string | undefined, platform: string) => {
    if (!url || references.some(row => row.url === url) || legacyUrls.has(url)) return
    legacyUrls.set(url, platform)
  }
  addLegacy(piece.links?.YouTube, 'YouTube')
  addLegacy(piece.links?.Spotify, 'Spotify')
  piece.extraLinks?.forEach(row => addLegacy(row.url, row.platform))
  piece.pronunciationLinks?.forEach(url => addLegacy(url, tr('Pronunciation reference')))

  function setGroup(next: Tab) {
    if (tab === next) return
    const pending = document.querySelector('.pwm-recordings [data-unsaved-piece-workspace="true"]')
    if (pending && !window.confirm(tr('Discard unsaved changes?'))) return
    setActive('')
    setMetadata('')
    setComparing(false)
    setReferenceDraft(false)
    setConfirm('')
    select(next)
  }

  function showClip(id: string) {
    const pending = document.querySelector('.pwm-recordings [data-unsaved-piece-workspace="true"]')
    if (pending && !window.confirm(tr('Discard unsaved changes?'))) return
    setMetadata('')
    setActive(active === id ? '' : id)
  }

  function renderClip(clip: Clip) {
    const video = clip.mime.startsWith('video/')
    const session = data.sessions.find(s => s.id === clip.session)
    const lesson = clip.lesson ? data.appointments.find(a => a.id === clip.lesson) : undefined
    return (
      <li key={clip.id}>
        <div className="pwm-row">
          <button type="button" className="pwm-play" onClick={() => showClip(clip.id)} aria-expanded={active === clip.id}
            aria-label={(active === clip.id ? tr('Close') : tr('Play')) + ' · ' + clip.title}>
            {active === clip.id ? <ChevronDown size={17} /> : <Play size={16} />}
          </button>
          <button type="button" className="pwm-row-label" aria-expanded={active === clip.id} onClick={() => showClip(clip.id)}>
            <strong>{clip.title}{clip.favourite && <Star size={13} fill="currentColor" aria-label={tr('Favourite')} />}</strong>
            <small>{[
              fmt(clip.date, { day: 'numeric', month: 'short', year: 'numeric' }),
              tr(video ? 'Video' : 'Audio'),
              durations[clip.id] ? formattedTime(durations[clip.id]) : '',
              isReference(clip) ? tr('Pronunciation reference') : '',
            ].filter(Boolean).join(' · ')}</small>
          </button>
          <details className="pwm-menu">
            <summary aria-label={tr('Recording actions') + ' · ' + clip.title}><Ellipsis size={18} /></summary>
            <div className="pwm-menu-actions">
              <button type="button" className="inline" disabled={busy} onClick={() => {
                void save({ ...clip, favourite: !clip.favourite })
              }}><Star size={15} />{tr(clip.favourite ? 'Remove favourite' : 'Mark as favourite')}</button>
              <button type="button" className="inline" onClick={() => {
                open({ kind: 'clip', item: clip })
              }}><Pencil size={15} />{tr('Edit recording')}</button>
              <button type="button" className="inline" onClick={() => {
                const pending = document.querySelector('.pwm-recordings [data-unsaved-piece-workspace="true"]')
                if (pending && !window.confirm(tr('Discard unsaved changes?'))) return
                setActive('')
                setMetadata(clip.id)
              }}>{tr('Tags & lesson')}</button>
              <a className="inline" href={audioSrc(clip)} download><Download size={15} />{tr('Download')}</a>
            </div>
          </details>
        </div>
        {!!clip.tags?.length && <p className="pwm-tags">{clip.tags.join(' · ')}</p>}
        {active === clip.id && <>
          <ClipPlayer clip={clip} reportDuration={seconds => setDurations(old =>
            old[clip.id] === seconds ? old : { ...old, [clip.id]: seconds })} />
          {(session || lesson) && <div className="pwm-actions">
            {session && <button type="button" className="inline" onClick={() => open({ kind: 'session', item: session })}>
              {tr('Practice session')} · {session.focus}
            </button>}
            {lesson && <button type="button" className="inline" onClick={() => open({ kind: 'appointment', item: lesson })}>
              {tr('Linked lesson')} · {lesson.title}
            </button>}
          </div>}
        </>}
        {metadata === clip.id && <ClipMetadata key={clip.id} clip={clip} close={() => setMetadata('')} />}
      </li>
    )
  }

  async function saveReference(value: Reference) {
    if (references.some(row => row.id !== value.id && row.url === value.url) || legacyUrls.has(value.url)) return false
    const next = references.some(row => row.id === value.id)
      ? references.map(row => row.id === value.id ? value : row)
      : [...references, value]
    return await save({ ...piece, recordingReferences: next })
  }

  return (
    <section className="pwm-section pwm-recordings" aria-label={tr('Recordings')}>
      <div className="pwm-toolbar">
        <div className="pwm-segment" role="group" aria-label={tr('Recording collection')}>
          <button type="button" aria-pressed={tab === 'mine'} onClick={() => setGroup('mine')}>{tr('My recordings')}</button>
          <button type="button" aria-pressed={tab === 'references'} onClick={() => setGroup('references')}>{tr('References')}</button>
        </div>
        <div className="pwm-actions">
          {tab === 'mine' ? (
            <button type="button" className="inline" onClick={() => open({ kind: 'clip', piece: piece.id })}>
              <Mic size={16} />{tr('Add audio or video')}
            </button>
          ) : (
            <button type="button" className="inline" disabled={references.length >= 40 || referenceDraft !== false} onClick={() => setReferenceDraft(null)}>
              <Plus size={16} />{tr('Add recording link')}
            </button>
          )}
        </div>
      </div>
      {tab === 'mine' ? (
        <>
          {!!mine.length && <div className="pwm-actions pwm-secondary">
            <button type="button" className="inline" aria-pressed={favouritesOnly} onClick={() => {
              if (favouritesOnly !== true && active && !mine.find(clip => clip.id === active)?.favourite) {
                if (document.querySelector('.pwm-recordings [data-unsaved-piece-workspace="true"]') &&
                    !window.confirm(tr('Discard unsaved changes?'))) return
                setActive('')
              }
              setFavouritesOnly(!favouritesOnly)
            }}><Star size={15} />{tr('Favourites')}</button>
            {mine.length >= 2 && <button type="button" className="inline" aria-expanded={comparing} onClick={() => {
              if (comparing && document.querySelector('.pwm-recordings .pwm-compare [data-unsaved-piece-workspace="true"]') &&
                  !window.confirm(tr('Discard unsaved changes?'))) return
              setComparing(!comparing)
            }}><AudioLines size={16} />{tr('Compare takes')}</button>}
          </div>}
          {comparing && mine.length >= 2 && <div className="pwm-compare">
            <ComparisonPicker piece={piece} clips={mine} close={() => setComparing(false)} />
          </div>}
          {mine.length ? (
            <>
              <ul className="pwm-list">{mine.filter(clip => !favouritesOnly || clip.favourite).map(renderClip)}</ul>
              {favouritesOnly && !mine.some(clip => clip.favourite) && <p className="pwm-empty-sub">{tr('No favourite recordings yet.')}</p>}
            </>
          ) : (
            <div className="pwm-empty">
              <Mic size={24} aria-hidden="true" />
              <h3>{tr('No recordings yet.')}</h3>
              <p>{tr('Keep a first take to compare with later rehearsals.')}</p>
            </div>
          )}
        </>
      ) : (
        <>
          {referenceDraft === null && <ReferenceEditor value={null} close={() => setReferenceDraft(false)} submit={saveReference} />}
          {references.length || legacyUrls.size || attached.length ? (
            <ul className="pwm-list">
              {references.map(row => (
                <li key={row.id}>
                  <div className="pwm-row">
                    <Link2 size={18} className="pwm-row-icon" aria-hidden="true" />
                    <div className="pwm-row-label">
                      <a href={row.url} className="inline" referrerPolicy="no-referrer">
                        <strong>{row.title}</strong><ExternalLink size={14} aria-hidden="true" />
                      </a>
                      <small>{[row.performer, row.orchestra, row.year].filter(Boolean).join(' · ') || new URL(row.url).hostname}</small>
                    </div>
                    <details className="pwm-menu">
                      <summary aria-label={tr('Recording actions') + ' · ' + row.title}><Ellipsis size={18} /></summary>
                      <div className="pwm-menu-actions">
                        <button type="button" className="inline" disabled={referenceDraft !== false} onClick={() => setReferenceDraft(row)}>
                          <Pencil size={15} />{tr('Edit recording')}
                        </button>
                        <button type="button" className="inline" disabled={referenceDraft !== false || busy} onClick={() => setConfirm(row.id)}>
                          {tr('Remove link')}
                        </button>
                      </div>
                    </details>
                  </div>
                  {(row.conductor || row.venue || row.notes) && <details className="pwm-inline-details pwm-reference-meta">
                    <summary>{tr('Details')}</summary>
                    <div>
                      {row.conductor && <p><small>{tr('Conductor')} · {row.conductor}</small></p>}
                      {row.venue && <p><small>{tr('Venue')} · {row.venue}</small></p>}
                      {row.notes && <p className="pwm-body-text">{row.notes}</p>}
                    </div>
                  </details>}
                  {referenceDraft && referenceDraft.id === row.id &&
                    <ReferenceEditor key={row.id} value={row} close={() => setReferenceDraft(false)} submit={saveReference} />}
                  {confirm === row.id && (
                    <div className="pwm-actions">
                      <span>{tr('Remove this recording link?')}</span>
                      <button type="button" className="inline" disabled={busy} onClick={async () => {
                        if (await save({ ...piece, recordingReferences: references.filter(item => item.id !== row.id) })) setConfirm('')
                      }}>{tr('Remove link')}</button>
                      <button type="button" className="inline" onClick={() => setConfirm('')}>{tr('Cancel')}</button>
                    </div>
                  )}
                </li>
              ))}
              {[...legacyUrls].map(([url, name]) => (
                <li key={url} className="pwm-row">
                  <Link2 size={18} className="pwm-row-icon" aria-hidden="true" />
                  <div className="pwm-row-label">
                    <a className="inline" href={url} referrerPolicy="no-referrer">
                      <strong>{name}</strong><ExternalLink size={14} aria-hidden="true" />
                    </a>
                    <small>{new URL(url).hostname}</small>
                  </div>
                </li>
              ))}
              {attached.map(renderClip)}
            </ul>
          ) : referenceDraft === false && (
            <div className="pwm-empty">
              <Video size={24} aria-hidden="true" />
              <h3>{tr('No reference recordings yet.')}</h3>
              <p>{tr('Save a recording you want to study again.')}</p>
            </div>
          )}
        </>
      )}
    </section>
  )
}

export function PieceWorkspaceLog({ piece, onPractice }: { piece: Piece; onPractice?: () => void }) {
  const { tr, duration, fmt } = useText()
  const { data, now, open, start } = useStudio()
  const sessions = data.sessions.filter(s => s.pieces.includes(piece.id))
  const minutes = total(sessions)
  const openNewSession = () =>
    open({ kind: 'session', item: { ...blankSession(now), pieces: [piece.id], focus: piece.title } })
  const schedule = () => open({
    kind: 'appointment',
    item: { ...newEvent(now), category: 'Individual practice', pieces: [piece.id], title: piece.title },
  })
  const prep = Object.values(piece.preparation ?? {})
  const date = (value: string) => fmt(value, { day: 'numeric', month: 'short', year: 'numeric' })
  const stats = sessions.length ? [
    [tr('Total practice time'), duration(minutes)],
    [tr('Sessions'), String(sessions.length)],
    [tr('Last practised'), date(sessions[0].date)],
    [tr('Average session'), duration(Math.round(minutes / sessions.length))],
    [tr('First practice'), date(sessions[sessions.length - 1].date)],
  ] : []
  if (prep.length > 0) stats.push([tr('Preparation'), Math.round(prep.reduce((a, b) => a + b, 0) / prep.length) + '%'])

  return (
    <section className="pwm-section pwm-log" aria-label={tr('Practice log')}>
      <div className="pwm-toolbar">
        <h3>{tr('Practice log')}</h3>
        <div className="pwm-actions">
          <button type="button" className="inline" onClick={onPractice ?? (() => start(piece.id))}>
            <Play size={15} />{tr('Start practice')}
          </button>
          <button type="button" className="inline" onClick={openNewSession}><Plus size={16} />{tr('Log session')}</button>
          <button type="button" className="inline" onClick={schedule}><CalendarPlus size={16} />{tr('Schedule practice')}</button>
        </div>
      </div>
      {!!stats.length && <dl className="pwm-stats">{stats.map(([label, value]) => (
        <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
      ))}</dl>}
      {sessions.length ? (
        <ul className="pwm-list">
          {sessions.map(session => {
            const takes = data.clips.filter(clip => clip.session === session.id)
            return (
              <li key={session.id}>
                <details className="pwm-log-row">
                  <summary className="pwm-row">
                    <time className="pwm-date" dateTime={session.date}>
                      <strong>{fmt(session.date, { day: '2-digit' })}</strong>
                      <small>{fmt(session.date, { month: 'short' })}</small>
                    </time>
                    <span className="pwm-row-label">
                      <strong>{session.focus}</strong>
                      <small>{[tr(session.type), fmt(session.date, { year: 'numeric' })].filter(Boolean).join(' · ')}</small>
                    </span>
                    <span className="pwm-duration">{duration(session.minutes)}</span>
                    <ChevronDown size={16} aria-hidden="true" className="pwm-chevron" />
                  </summary>
                  <div className="pwm-log-body">
                    {session.notes && <div><small>{tr('Notes')}</small><p className="pwm-body-text">{session.notes}</p></div>}
                    {session.next && <div><small>{tr('Next steps')}</small><p className="pwm-body-text">{session.next}</p></div>}
                    {!!takes.length && <div><small>{tr('Linked recordings')}</small><div className="pwm-actions">
                      {takes.map(clip => (
                        <a className="inline" key={clip.id} href={audioSrc(clip)}>{clip.title}</a>
                      ))}
                    </div></div>}
                    <button type="button" className="inline" onClick={() => open({ kind: 'session', item: session })}>
                      <Pencil size={15} />{tr('Edit session')}
                    </button>
                  </div>
                </details>
              </li>
            )
          })}
        </ul>
      ) : <div className="pwm-empty">
        <CalendarPlus size={24} aria-hidden="true" />
        <h3>{tr('No practice sessions yet.')}</h3>
        <p>{tr('Sessions linked to this piece will appear here.')}</p>
      </div>}
    </section>
  )
}
