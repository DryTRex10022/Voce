'use client'

import { useId, useRef, useState } from 'react'
import { BookOpen, FileMusic, Link2, NotebookPen, Pencil, Pin, Plus, Search, Trash2 } from 'lucide-react'
import { audioSrc, pieceNoteCategories, pieceWorkspaceNotes, timecode, uid, type Clip, type Piece, type PieceWorkspaceNote } from '@/lib/studio'
import { Backlinks } from './academy-links'
import { useProtect } from './biography'
import { Field, useStudio } from './context'
import { useText } from './locale'

type Part = 'notes' | 'feedback' | 'history'
type WorkNote = PieceWorkspaceNote
type Category = WorkNote['category']
type Draft = { note: WorkNote; legacy?: Part; initial?: WorkNote }
export type PieceNoteTarget = { tab: 'Score' | 'Text'; number: number }
const legacyParts: { field: Part; title: string; category: Category }[] = [
  { field: 'notes', title: 'Study notes', category: 'General Notes' },
  { field: 'feedback', title: 'Teacher feedback', category: 'Teacher Feedback' },
  { field: 'history', title: 'Study history', category: 'General Notes' },
]
const analysisParts = [
  ['interpretation', 'Interpretation'],
  ['context', 'Historical context'],
  ['scenes', 'Scenes & partner cues'],
  ['cues', 'Partner cues'],
  ['grammar', 'Grammar'],
  ['phonetics', 'Phonetics'],
  ['stress', 'Stress'],
] as const

function mediaAt(clip: Clip, seconds: number) {
  return audioSrc(clip) + '#t=' + seconds
}
function formattedBody(body: string) {
  const spans = /\*\*([^*\n]+)\*\*|_([^_\n]+)_/g
  const content = []
  let end = 0
  for (const match of body.matchAll(spans)) {
    const start = match.index
    content.push(body.slice(end, start))
    content.push(match[1]
      ? <strong key={start}>{match[1]}</strong>
      : <em key={start}>{match[2]}</em>)
    end = start + match[0].length
  }
  return [...content, body.slice(end)]
}

export function PieceWorkspaceNotes({ piece, openReference }: {
  piece: Piece
  openReference?: (reference: PieceNoteTarget) => void
}) {
  const { data, busy, save, toast, open } = useStudio()
  const { tr, locale } = useText()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<Category | ''>('')
  const [selected, setSelected] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [deleteId, setDeleteId] = useState('')
  const [clipNoteId, setClipNoteId] = useState('')
  const [error, setError] = useState('')
  const detailsId = useId()
  const editorRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  const detailRef = useRef<HTMLElement>(null)
  const newRef = useRef<HTMLButtonElement>(null)
  const notes = piece.workspaceNotes || []
  const legacyNotes: WorkNote[] = legacyParts.flatMap(({ field, title, category }) => piece[field]?.trim() ? [{
    id: 'legacy/' + field, title: tr(title), body: piece[field]!, category,
    pinned: false, created: 0, updated: 0,
  } satisfies WorkNote] : [])
  const analyses = analysisParts.filter(([field]) => piece.studyText?.[field]?.trim())
  const combined = [...notes, ...legacyNotes].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updated - a.updated)
  const categories = pieceNoteCategories.filter((value) => combined.some((n) => n.category === value))
  const term = query.trim().toLocaleLowerCase(locale)
  const effectiveCategory = category && categories.includes(category) ? category : ''
  const filtered = combined.filter((n) => (!effectiveCategory || n.category === effectiveCategory) &&
    (!term || [n.title, n.body, tr(n.category)].some((v) => v.toLocaleLowerCase(locale).includes(term))))
  const current = filtered.find((n) => n.id === selected) ?? filtered[0]
  const confirmDelete = Boolean(current && current.id === deleteId)
  const showClip = Boolean(current && current.id === clipNoteId)
  const dirty = Boolean(draft && (draft.initial ? JSON.stringify(draft.initial) !== JSON.stringify(draft.note) : draft.note.title || draft.note.body || draft.note.scorePage || draft.note.measure || draft.note.lyricLine || draft.note.recording))
  useProtect(dirty)
  const sessions = new Set(data.sessions.filter((s) => s.pieces.includes(piece.id)).map((s) => s.id))
  const clips = data.clips.filter((c) => c.piece === piece.id || (!c.piece && sessions.has(c.session)))
  const currentClip = current?.recording ? clips.find((clip) => clip.id === current.recording?.clip) : undefined

  function edit(note?: WorkNote) {
    setError('')
    setDeleteId('')
    if (!note) {
      const now = Date.now()
      setDraft({ note: { id: uid(), title: '', body: '', category: effectiveCategory || 'General Notes', pinned: false, created: now, updated: now } })
    } else {
      const legacy = legacyParts.find((p) => note.id === 'legacy/' + p.field)?.field
      setDraft({ legacy, note: { ...note }, initial: note })
    }
    requestAnimationFrame(() => editorRef.current?.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea')?.focus())
  }
  function patch(fields: Partial<WorkNote>) {
    setDraft((prev) => prev ? { ...prev, note: { ...prev.note, ...fields } } : prev)
  }
  function format(marker: '**' | '_') {
    const field = bodyRef.current
    if (!field) return
    const { selectionStart: start, selectionEnd: end, value } = field
    const selected = value.slice(start, end)
    if (value.length + marker.length * 2 > 8000 || selected.includes('\n')) return
    patch({ body: value.slice(0, start) + marker + selected + marker + value.slice(end) })
    requestAnimationFrame(() => {
      field.focus()
      field.setSelectionRange(start + marker.length, end + marker.length)
    })
  }
  function endEditing() {
    setDraft(null)
    setError('')
    requestAnimationFrame(() => (detailRef.current ?? newRef.current)?.focus())
  }
  async function saveNote(time: number) {
    if (!draft || busy) return
    const n = { ...draft.note, title: draft.note.title.trim(), updated: Math.round(time) }
    if (!n.body.trim()) { setError(tr('Write a note before saving.')); return }
    if (draft.legacy) {
      if (await save({ ...piece, [draft.legacy]: n.body })) {
        setSelected(n.id)
        endEditing()
        toast('Note saved')
      }
      return
    }
    const next = notes.some((item) => item.id === n.id)
      ? notes.map((item) => item.id === n.id ? n : item)
      : [...notes, n]
    if (!pieceWorkspaceNotes.safeParse(next).success) {
      setError(tr('Check the title, reference values and notebook limits.'))
      return
    }
    if (await save({ ...piece, workspaceNotes: next })) {
      setCategory('')
      setQuery('')
      setSelected(n.id)
      endEditing()
      toast('Note saved')
    }
  }
  async function togglePin() {
    if (!current || busy) return
    const next = notes.map((item) => item.id === current.id ? { ...item, pinned: !item.pinned } : item)
    if (await save({ ...piece, workspaceNotes: next })) setSelected(current.id)
  }
  async function removeNote() {
    if (!current || current.id.startsWith('legacy/') || busy) return
    if (await save({ ...piece, workspaceNotes: notes.filter((item) => item.id !== current.id) })) {
      setSelected('')
      setDeleteId('')
      toast('Note deleted')
      requestAnimationFrame(() => newRef.current?.focus())
    }
  }
  function dateLabel(time: number) {
    return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, { dateStyle: 'medium' }).format(time)
  }
  function reference(tab: PieceNoteTarget['tab'], number: number, label: string) {
    return openReference
      ? <button className="btn quiet" type="button" onClick={() => openReference({ tab, number })}>{label}</button>
      : <span>{label}</span>
  }

  return (
    <section className="pwn" aria-label={tr('Study notes')} data-unsaved-piece-workspace={dirty ? 'true' : undefined}>
      <div className="pwn-bar">
        <h3>{tr('Study notebook')}</h3>
        <button type="button" ref={newRef} className="btn outline" disabled={!!draft || notes.length >= 40}
          title={notes.length >= 40 ? tr('This notebook has 40 notes.') : undefined} onClick={() => edit()}>
          <Plus aria-hidden="true" size={16} /> {tr('New note')}
        </button>
      </div>
      {!draft && combined.length > 0 && (
        <div className="pwn-filters">
          <label>
            <Search aria-hidden="true" size={15} />
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label={tr('Search notes')} placeholder={tr('Search notes')} />
          </label>
          {categories.length > 1 && <select aria-label={tr('Note category')} value={effectiveCategory}
            onChange={(event) => { setCategory(event.target.value as Category | ''); setDeleteId(''); setClipNoteId('') }}>
            <option value="">{tr('All categories')}</option>
            {categories.map((name) => <option key={name} value={name}>{tr(name)}</option>)}
          </select>}
        </div>
      )}
      {draft ? (
        <div ref={editorRef} className="pwn-editor">
          <h4>{draft.initial ? tr('Edit note') : tr('New note')}</h4>
          <div className="fields">
            {!draft.legacy && <>
              <Field title={tr('Title')}>
                <input value={draft.note.title} maxLength={150} onChange={(e) => patch({ title: e.target.value })} />
              </Field>
              <Field title={tr('Note category')}>
                <select value={draft.note.category} onChange={(e) => patch({ category: e.target.value as Category })}>
                  {pieceNoteCategories.map((name) => <option key={name} value={name}>{tr(name)}</option>)}
                </select>
              </Field>
            </>}
            <Field wide title={draft.legacy ? draft.note.title : tr('Note')}>
              <textarea ref={bodyRef} rows={9} maxLength={8000} value={draft.note.body}
                onChange={(e) => patch({ body: e.target.value })} onKeyDown={(e) => {
                  if (draft.legacy || e.altKey || !(e.ctrlKey || e.metaKey)) return
                  const key = e.key.toLowerCase()
                  if (key !== 'b' && key !== 'i') return
                  e.preventDefault()
                  format(key === 'b' ? '**' : '_')
                }} />
            </Field>
            {!draft.legacy && <div className="pwn-actions wide" role="group" aria-label={tr('Note formatting')}>
              <button type="button" className="btn quiet" onClick={() => format('**')}><strong>{tr('Bold')}</strong></button>
              <button type="button" className="btn quiet" onClick={() => format('_')}><em>{tr('Italic')}</em></button>
            </div>}
            {!draft.legacy && <details className="pwn-links wide">
              <summary>{tr('Contextual references')}</summary>
              <div className="fields">
                <Field title={tr('Score page')}>
                  <input inputMode="numeric" type="number" min={1} max={9999} value={draft.note.scorePage ?? ''} onChange={(e) => patch({ scorePage: e.target.value ? Number(e.target.value) : undefined })} />
                </Field>
                <Field title={tr('Measure')}>
                  <input value={draft.note.measure ?? ''} maxLength={80} onChange={(e) => patch({ measure: e.target.value || undefined })} />
                </Field>
                <Field title={tr('Lyric line')}>
                  <input inputMode="numeric" type="number" min={1} max={9999} value={draft.note.lyricLine ?? ''} onChange={(e) => patch({ lyricLine: e.target.value ? Number(e.target.value) : undefined })} />
                </Field>
                {(clips.length > 0 || draft.note.recording) && <Field title={tr('Recording')}>
                  <select value={draft.note.recording?.clip || ''} onChange={(e) => patch({ recording: e.target.value ? { clip: e.target.value, seconds: draft.note.recording?.seconds ?? 0 } : undefined })}>
                    <option value="">{tr('None')}</option>
                    {draft.note.recording && !clips.some((clip) => clip.id === draft.note.recording?.clip) && <option value={draft.note.recording.clip}>{tr('Entry removed')}</option>}
                    {clips.map((clip) => <option key={clip.id} value={clip.id}>{clip.title} · {clip.date}</option>)}
                  </select>
                </Field>}
                {draft.note.recording && <Field title={tr('Recording timestamp (seconds)')}>
                  <input inputMode="numeric" type="number" min={0} max={86400} value={draft.note.recording.seconds}
                    onChange={(e) => patch({ recording: { clip: draft.note.recording!.clip, seconds: Number(e.target.value) } })} />
                </Field>}
              </div>
            </details>}
          </div>
          {error && <p className="pwn-error" role="alert">{error}</p>}
          <div className="pwn-actions">
            <button type="button" className="btn quiet" disabled={busy} onClick={() => {
              if (!dirty || window.confirm(tr('Discard unsaved text changes?'))) endEditing()
            }}>{tr('Cancel')}</button>
            <button type="button" className="btn gold" disabled={busy || (!draft.legacy && !draft.note.title.trim())}
              onClick={(e) => void saveNote(performance.timeOrigin + e.timeStamp)}>{tr('Save note')}</button>
          </div>
        </div>
      ) : current ? (
        <div className="pwn-grid">
          <ul className="pwn-list" aria-label={tr('Notes')}>
            {filtered.map((note) => <li key={note.id}>
              <button type="button" aria-current={current.id === note.id ? 'true' : undefined} aria-controls={detailsId}
                onClick={() => { setSelected(note.id); setDeleteId(''); setClipNoteId('') }}>
                <b>{note.pinned && <Pin aria-label={tr('Pinned')} size={13} />}{note.title}</b>
                <small>{tr(note.category)}{note.updated > 0 && ' · ' + dateLabel(note.updated)}</small>
              </button>
            </li>)}
          </ul>
          <article id={detailsId} ref={detailRef} tabIndex={-1} className="pwn-detail">
            <div className="pwn-note-heading">
              <div>
                <small>{tr(current.category)}</small>
                <h4>{current.title}</h4>
              </div>
              <div className="pwn-actions">
                {!current.id.startsWith('legacy/') && <button type="button" className="iconbtn" aria-label={tr('Pin note')} aria-pressed={current.pinned}
                  title={tr(current.pinned ? 'Unpin note' : 'Pin note')} disabled={busy} onClick={togglePin}><Pin size={17} aria-hidden="true" /></button>}
                <button type="button" className="iconbtn" aria-label={tr('Edit note')} title={tr('Edit note')} onClick={() => edit(current)}><Pencil size={17} aria-hidden="true" /></button>
                {!current.id.startsWith('legacy/') && <button type="button" className="iconbtn" aria-label={tr('Delete note')}
                  title={tr('Delete note')} aria-expanded={confirmDelete} disabled={busy} onClick={() => setDeleteId(confirmDelete ? '' : current.id)}><Trash2 size={17} aria-hidden="true" /></button>}
              </div>
            </div>
            {confirmDelete && <div className="pwn-delete" role="group" aria-label={tr('Delete this note?')}>
              <span>{tr('Delete this note?')}</span>
              <button type="button" className="btn quiet" disabled={busy} onClick={() => setDeleteId('')}>{tr('Cancel')}</button>
              <button type="button" className="btn outline" disabled={busy} onClick={removeNote}>{tr('Delete note')}</button>
            </div>}
            {current.created > 0 && <p className="pwn-dates">{tr('Created')} · {dateLabel(current.created)}{current.updated > current.created && <>　{tr('Edited')} · {dateLabel(current.updated)}</>}</p>}
            <p className="pwn-body">{current.id.startsWith('legacy/') ? current.body : formattedBody(current.body)}</p>
            {(current.scorePage || current.measure || current.lyricLine || current.recording) && (
              <div className="pwn-context">
                <Link2 size={16} aria-hidden="true" />
                {current.scorePage && reference('Score', current.scorePage, tr('Score page') + ' ' + current.scorePage)}
                {current.measure && <span>{tr('Measure')} {current.measure}</span>}
                {current.lyricLine && reference('Text', current.lyricLine, tr('Lyric line') + ' ' + current.lyricLine)}
                {current.recording && (currentClip
                  ? <button type="button" className="btn quiet" onClick={() => setClipNoteId(showClip ? '' : current.id)} aria-expanded={showClip}>{currentClip.title} · {timecode(current.recording.seconds)}</button>
                  : <span>{tr('Recording')} · {tr('Entry removed')}</span>)}
              </div>
            )}
            {showClip && currentClip && current.recording && (currentClip.mime.startsWith('video/')
              ? <video key={current.id} className="pwn-player" controls preload="metadata" src={mediaAt(currentClip, current.recording.seconds)} />
              : <audio key={current.id} className="pwn-player" controls preload="metadata" src={mediaAt(currentClip, current.recording.seconds)} />)}
          </article>
        </div>
      ) : (
        <div className="pwn-empty">
          <NotebookPen aria-hidden="true" size={23} />
          <p>{tr(combined.length ? 'No matching notes' : 'No notes yet')}</p>
        </div>
      )}
      {!draft && analyses.length > 0 && <details className="pwn-links">
        <summary><FileMusic aria-hidden="true" size={16} /> {tr('Existing text analysis')}</summary>
        {analyses.map(([key, title]) => <section key={key} className="pwn-analysis">
          <h4>{tr(title)}</h4><p className="pwn-body">{piece.studyText?.[key]}</p>
        </section>)}
        <button type="button" className="btn quiet" onClick={() => open({ kind: 'ipa-edit', item: piece })}>
          <BookOpen aria-hidden="true" size={16} /> {tr('Edit text & IPA')}
        </button>
      </details>}
      {!draft && <Backlinks target={{ kind: 'piece', id: piece.id }} />}
    </section>
  )
}
