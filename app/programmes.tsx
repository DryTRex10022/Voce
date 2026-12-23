'use client'
import { Notebook } from './notebook'
import { timeLabel, timing } from '@/lib/catalogue'
import { useText } from './locale'
import { useArtwork, coverSrc } from './artwork'
import { useState, useRef } from 'react'
import {
  GripVertical,
  ChevronUp,
  ChevronDown,
  X,
  Plus,
  FileText,
  Download,
  ExternalLink,
  Upload,
  ListPlus,
} from 'lucide-react'
import { Actions, Field, ModalHeader, Select, useStudio } from './context'
import { type Piece, type Programme, uid, scoreLimit, validDrive } from '@/lib/studio'

export function ProgrammeForm({
  initial,
  onSaved,
  pieceId,
}: {
  initial?: Programme
  onSaved?: (id: string) => void
  pieceId?: string
}) {
  const { tr } = useText()

  const { data, save, open, toast, close } = useStudio()
  const [draft, set] = useState<Programme>(
    () =>
      initial || {
        kind: 'programme',
        id: uid(),
        rev: 0,
        title: '',
        date: '',
        event: 'Concert',
        notes: '',
        pieces: pieceId ? [pieceId] : [],
      },
  )
  const art = useArtwork(draft, initial)
  const [search, query] = useState('')
  const ordered = draft.pieces.flatMap((id) => data.pieces.filter((p) => p.id === id))
  const { total, missing } = timing(ordered)
  const [drag, dragTo] = useState<{ from: number; to: number } | null>(null)
  const available = data.pieces.filter(
    (p) =>
      !draft.pieces.includes(p.id) &&
      (p.title + ' ' + p.composer).toLowerCase().includes(search.trim().toLowerCase()),
  )
  function add(id: string) {
    set((prev) => ({ ...prev, pieces: [...prev.pieces, id] }))
    query('')
  }
  function move(i: number, j: number) {
    const ids = ordered.map((p) => p.id)
    ids.splice(j, 0, ...ids.splice(i, 1))
    set({ ...draft, pieces: ids })
  }
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        if (!draft.title.trim()) {
          toast('Enter a list name.')
          return
        }
        const result = await art.resolve()
        if (!result) return
        if (
          await save({ ...draft, ...result.values, pieces: ordered.map((p) => p.id) }, false, {
            photo: result.photo,
          })
        ) {
          onSaved?.(draft.id)
          close()
          toast('List saved')
        }
      }}
    >
      <ModalHeader title={initial ? tr('Edit list') : tr('New list')} caption={tr('Repertoire')} />
      <div className="fields">
        <Field wide title={tr('List name')}>
          <input
            required
            maxLength={150}
            placeholder={tr('Spring concert · Antwerp')}
            value={draft.title}
            onChange={(e) => set({ ...draft, title: e.target.value })}
          />
        </Field>
        <Field title={tr('Event type')}>
          <Select
            value={draft.event}
            label={tr('Event type')}
            options={['Concert', 'Competition', 'Audition', 'Recital', 'Exam', 'Erasmus', 'Project', 'Other']}
            onChange={(v) => set({ ...draft, event: v as Programme['event'] })}
          />
        </Field>
        <Field title={tr('Date (optional)')}>
          <input type="date" value={draft.date} onChange={(e) => set({ ...draft, date: e.target.value })} />
        </Field>
        <Field title={tr('Description')} wide>
          <textarea
            rows={2}
            maxLength={8000}
            value={draft.description || ''}
            onChange={(e) => set({ ...draft, description: e.target.value })}
          />
        </Field>
        {art.editor}
      </div>
      <div className="subhead">
        <h3>{tr('Performance order')}</h3>
        <span>
          {ordered.length} {tr('selected')} · {timeLabel(total)}
          {missing ? ' · ' + missing + ' ' + tr('untimed') : ''}
        </span>
      </div>
      {!ordered.length && <small>{tr('Choose pieces below in the order you plan to sing them.')}</small>}
      {ordered.map((p, i) => (
        <div data-position={i} className={'order-line' + (drag?.to === i ? ' drop-target' : '')} key={p.id}>
          <span
            className="grip"
            title={tr('Drag to reorder')}
            onPointerDown={(e) => {
              if (e.button !== 0) return
              e.currentTarget.setPointerCapture(e.pointerId)
              dragTo({ from: i, to: i })
            }}
            onPointerMove={(e) => {
              if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
              const d = e.currentTarget.closest('dialog')
              if (d) {
                const box = d.getBoundingClientRect()
                if (e.clientY < box.top + 48) d.scrollTop -= 14
                else if (e.clientY > box.bottom - 48) d.scrollTop += 14
              }
              const pos = document
                .elementFromPoint(e.clientX, e.clientY)
                ?.closest('[data-position]')
                ?.getAttribute('data-position')
              if (pos != null) dragTo({ from: i, to: Number(pos) })
            }}
            onPointerUp={() => {
              if (drag && drag.from !== drag.to) move(drag.from, drag.to)
              dragTo(null)
            }}
            onLostPointerCapture={() => dragTo(null)}
          >
            <GripVertical size={18} />
          </span>
          <small>{i + 1}.</small>
          <span className="grow cut">
            <b>{p.title}</b>
            <small>
              {p.composer}
              {p.seconds ? ' · ' + timeLabel(p.seconds) : ''}
            </small>
          </span>
          <button
            type="button"
            className="iconbtn"
            aria-label={'Move ' + p.title + ' up'}
            disabled={!i}
            onClick={() => move(i, i - 1)}
          >
            <ChevronUp size={18} />
          </button>
          <button
            type="button"
            className="iconbtn"
            aria-label={'Move ' + p.title + ' down'}
            disabled={i === ordered.length - 1}
            onClick={() => move(i, i + 1)}
          >
            <ChevronDown size={18} />
          </button>
          <button
            type="button"
            className="iconbtn"
            aria-label={'Remove ' + p.title}
            onClick={() => set({ ...draft, pieces: draft.pieces.filter((id) => id !== p.id) })}
          >
            <X size={17} />
          </button>
        </div>
      ))}
      <div className="subhead">
        <h3>{tr('My collection')}</h3>
        <button type="button" className="inline" onClick={() => open({ kind: 'piece', onAdded: add })}>
          <Plus size={16} />
          {tr('New piece')}
        </button>
      </div>
      {data.pieces.length > 6 && (
        <input
          type="search"
          aria-label={tr('Find pieces')}
          placeholder={tr('Title or composer')}
          value={search}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.preventDefault()
          }}
          onChange={(e) => query(e.target.value)}
        />
      )}
      <div className="pick-list">
        {available.map((p) => (
          <button type="button" key={p.id} className="order-line" onClick={() => add(p.id)}>
            <img alt="" src={coverSrc(p)} />
            <span className="cut grow">
              <b>{p.title}</b>
              <small>
                {p.composer}
                {p.seconds ? ' · ' + timeLabel(p.seconds) : ''}
              </small>
            </span>
            <Plus size={18} />
          </button>
        ))}
        {!available.length && (
          <small>
            {search
              ? tr('No matching pieces.')
              : data.pieces.length
                ? tr('All pieces added.')
                : tr('Add your first piece above.')}
          </small>
        )}
      </div>
      <Field wide title={tr('Programme notes')}>
        <textarea
          rows={2}
          placeholder={tr('Round requirements, keys, cuts or accompanist notes')}
          maxLength={8000}
          value={draft.notes}
          onChange={(e) => set({ ...draft, notes: e.target.value })}
        />
      </Field>
      <Actions name={tr('Save list')} remove={initial} />
    </form>
  )
}

export function ScoreFields({
  p,
  patch,
  file,
  setFile,
}: {
  p: Piece
  patch: (v: Partial<Piece>) => void
  file: File | null
  setFile: (f: File | null) => void
}) {
  const { tr } = useText()

  const picker = useRef<HTMLInputElement>(null)
  const { toast } = useStudio()
  return (
    <div className="wide score-input">
      <div className="form-label">{tr('Sheet music')}</div>
      <input
        hidden
        type="file"
        accept=".pdf,application/pdf"
        ref={picker}
        onChange={(e) => {
          const pdf = e.target.files?.[0]
          e.target.value = ''
          if (!pdf) return
          if (!pdf.size || pdf.size > scoreLimit || !pdf.name.toLowerCase().endsWith('.pdf')) {
            toast('Select a PDF up to 30 MB.')
            return
          }
          setFile(pdf)
        }}
      />
      <div className="score-tools">
        <button className="btn outline" type="button" onClick={() => picker.current?.click()}>
          <Upload />
          {file || p.score ? tr('Replace PDF') : tr('Upload PDF')}
        </button>
        {file || p.score ? (
          <>
            <small className="grow">{file?.name || p.score?.name}</small>
            <button
              type="button"
              aria-label={tr('Remove PDF')}
              className="iconbtn"
              onClick={() => (file ? setFile(null) : patch({ score: undefined }))}
            >
              <X size={17} />
            </button>
          </>
        ) : (
          <small>{tr('Up to 30 MB')}</small>
        )}
      </div>
      <Field wide title={tr('Google Drive link')}>
        <input
          type="url"
          maxLength={4096}
          placeholder="https://drive.google.com/…"
          value={p.drive || ''}
          onChange={(e) => patch({ drive: e.target.value })}
        />
      </Field>
      {p.drive && !validDrive(p.drive) && (
        <small>{tr('Use a link from drive.google.com or docs.google.com.')}</small>
      )}
    </div>
  )
}

export function ScoreLinks({ p, compact = false }: { p: Piece; compact?: boolean }) {
  const { tr } = useText()

  const src = '/api/score?piece=' + encodeURIComponent(p.id)
  return (
    <div className="score-links">
      {p.score && (
        <>
          <a
            className="inline"
            target="_blank"
            rel="noopener noreferrer"
            href={src}
            title={p.score.name}
            aria-label={'Open score for ' + p.title}
          >
            <FileText size={17} />
            {!compact && tr('Open PDF')}
          </a>
          {!compact && (
            <a
              className="iconbtn"
              href={src + '&download=1'}
              download={p.score.name}
              aria-label={tr('Download PDF')}
            >
              <Download size={17} />
            </a>
          )}
        </>
      )}
      {p.drive && validDrive(p.drive) && (
        <a
          className="inline"
          target="_blank"
          rel="noopener noreferrer"
          href={p.drive}
          title={tr('Open Google Drive')}
          aria-label={'Open Drive for ' + p.title}
        >
          <ExternalLink size={17} />
          {!compact && 'Google Drive'}
        </a>
      )}
    </div>
  )
}
export function PieceLists({ p }: { p: Piece }) {
  const { tr } = useText()

  const { data, open, save, toast, busy } = useStudio()
  return (
    <>
      <section className="piece-score-card" aria-label={tr('Sheet music')}>
        <div className="piece-score-main">
          <span className="piece-file-symbol" aria-hidden="true"><FileText size={20} /></span>
          <div className="piece-score-copy">
            <h3>{tr('Sheet music')}</h3>
            {p.score || (p.drive && validDrive(p.drive)) ? <ScoreLinks p={p} /> :
              <p>{tr('Upload a PDF or paste a Google Drive link.')}</p>}
          </div>
        </div>
        <button className="btn outline" type="button" onClick={() => open({ kind: 'piece', item: p })}>
          {p.score || p.drive ? tr('Manage') : tr('Add score')}
        </button>
      </section>
      <Notebook key={p.id} p={p} />
      <div className="subhead">
        <h3>{tr('Repertoire lists')}</h3>
        <button className="inline" onClick={() => open({ kind: 'programme', pieceId: p.id })}>
          <ListPlus size={17} />
          {tr('New list')}
        </button>
      </div>
      {data.programmes.length ? (
        <div className="chips">
          {data.programmes.map((l) => {
            const has = l.pieces.includes(p.id)
            return (
              <button
                key={l.id}
                className="pill"
                aria-pressed={has}
                disabled={busy}
                onClick={async () => {
                  if (
                    await save({
                      ...l,
                      pieces: has ? l.pieces.filter((id) => id !== p.id) : [...l.pieces, p.id],
                    })
                  )
                    toast((has ? 'Removed from ' : 'Added to ') + l.title)
                }}
              >
                {has ? <X size={14} /> : <Plus size={14} />}
                {l.title}
              </button>
            )
          })}
        </div>
      ) : (
        <small>{tr('Create a concert or competition list with this piece.')}</small>
      )}
    </>
  )
}
