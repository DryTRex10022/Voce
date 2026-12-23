'use client'

import { useEffect, useRef, useState, type PointerEvent } from 'react'
import {
  Bookmark, ChevronLeft, ChevronRight, Download, ExternalLink, FileMusic, Highlighter,
  Maximize, Minus, Plus, X,
} from 'lucide-react'
import type { PDFDocumentProxy, PDFDocumentLoadingTask, RenderTask } from 'pdfjs-dist'
import { defaultLang, value } from '@/lib/diction'
import { type Piece, uid, validDrive, validReference } from '@/lib/studio'
import { useStudio } from './context'

type ScoreState = NonNullable<Piece['scoreWorkspace']>
type Mark = NonNullable<ScoreState['marks']>[number]
type Edition = { id: string; title: string; credit?: string; url: string; asset?: string }

const scorePath = (id: string) => '/api/score?piece=' + encodeURIComponent(id)
const baseIds = ['upload', 'drive', 'external'] as const
const baseTitles = { upload: 'Uploaded PDF', drive: 'Google Drive', external: 'External score' }
const viewModes = ['Score only', 'Original text', 'IPA', 'Translation', 'Notes', 'Compare editions'] as const
type ViewMode = typeof viewModes[number]

function collectEditions(p: Piece): Edition[] {
  const metadata = p.scoreWorkspace?.metadata
  const result: Edition[] = []
  if (p.score) result.push({
    id: 'upload', title: metadata?.upload?.title ?? p.score.name,
    credit: metadata?.upload?.credit, url: scorePath(p.id), asset: p.score.key,
  })
  if (p.drive && validDrive(p.drive)) result.push({
    id: 'drive', title: metadata?.drive?.title ?? baseTitles.drive,
    credit: metadata?.drive?.credit, url: p.drive,
  })
  const external = p.links?.['External score']
  if (external && validReference('External score', external)) result.push({
    id: 'external', title: metadata?.external?.title ?? baseTitles.external,
    credit: metadata?.external?.credit, url: external,
  })
  return result.concat(p.scoreWorkspace?.editions ?? [])
}

const newEdition = { title: '', url: '', credit: '' }
const clamp = (n: number, min: number, max: number) => Math.min(Math.max(min, n), max)

export function PieceWorkspaceScore({ piece, openAt }: { piece: Piece; openAt?: number }) {
  const { open, save, busy, toast, data } = useStudio()
  const [selected, setSelected] = useState<{ id: string; requested?: number }>({ id: '' })
  const setPicked = (id: string) => setSelected({ id, requested: openAt })
  const [other, setOther] = useState('')
  const [layout, setLayout] = useState<ViewMode>('Score only')
  const [split, setSplit] = useState(57)
  const [side, setSide] = useState<'score' | 'companion'>('score')
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState(newEdition)
  const [error, setError] = useState('')
  const [uploadOpen, setUploadOpen] = useState(false)
  const state = piece.scoreWorkspace ?? {}
  const editions = collectEditions(piece)
  const current = (selected.requested === openAt ? editions.find((edition) => edition.id === selected.id) : undefined)
    ?? (openAt ? editions.find((edition) => edition.id === 'upload') : undefined)
    ?? editions.find((edition) => edition.id === state.primary) ?? editions[0]
  const alternatives = editions.filter((edition) => edition.id !== current?.id)
  const comparison = alternatives.find((edition) => edition.id === other) ?? alternatives[0]
  const currentMode = layout === 'Compare editions' && !comparison ? 'Score only' : layout
  const forscore = piece.links?.forScore
  const openEditor = () => open({ kind: 'piece', item: piece, section: 'score' })
  const write = (change: Partial<ScoreState>) => save({ ...piece, scoreWorkspace: { ...state, ...change } })
  const savedLink = (url: string) => [...editions].find((item) => item.url === url.trim() && item.id !== editing)
  const addOrEdit = (edition?: Edition) => {
    setError('')
    setEditing(edition?.id ?? '')
    setDraft(edition ? { title: edition.title, credit: edition.credit ?? '', url: edition.url } : newEdition)
  }

  return (
    <section className="piece-score-workspace" aria-label="Score workspace">
      {!current ? (
        <div className="score-workspace-empty">
          <FileMusic size={28} aria-hidden="true" />
          <h3>No score yet</h3>
          <p>Upload a PDF or add an edition by link.</p>
          <div className="score-workspace-actions">
            <button type="button" className="btn gold" onClick={openEditor}><Plus /> Add Score</button>
            <button type="button" className="btn outline" onClick={openEditor}>Link from Google Drive</button>
            <button type="button" className="btn quiet" onClick={() => addOrEdit()}>Add edition link</button>
          </div>
          {forscore && validReference('forScore', forscore) && <a className="inline" href={forscore}>Open in forScore</a>}
        </div>
      ) : (
        <>
          <div className="score-edition-bar">
            <label>
              <span className="score-caption">Edition</span>
              <select aria-label="Score edition" value={current.id} onChange={(e) => setPicked(e.target.value)}>
                {editions.map((edition) => <option key={edition.id} value={edition.id}>
                  {edition.title}{edition.id === state.primary ? ' · Primary' : ''}
                </option>)}
              </select>
            </label>
            <label>
              <span className="score-caption">View</span>
              <select aria-label="Score view" value={currentMode} onChange={(e) => { setLayout(e.target.value as ViewMode); setSide('score') }}>
                {viewModes.map((mode) => <option key={mode} disabled={mode === 'Compare editions' && !alternatives.length}>{mode}</option>)}
              </select>
            </label>
            <details className="score-disclosure" open={uploadOpen} onToggle={(e) => setUploadOpen(e.currentTarget.open)}>
              <summary aria-label="Manage score editions">Editions</summary>
              <div className="score-disclosure-content">
                <button type="button" className="inline" onClick={openEditor}>Manage PDF and Drive</button>
                <button type="button" className="inline" onClick={() => { addOrEdit(current); setUploadOpen(false) }}>Edit edition details</button>
                <button type="button" className="inline" onClick={() => { addOrEdit(); setUploadOpen(false) }}>Add edition link</button>
                {state.primary !== current.id && (
                  <button type="button" className="inline" disabled={busy} onClick={async () => {
                    if (await write({ primary: current.id })) toast('Primary edition saved')
                  }}>Set current edition as primary</button>
                )}
                {!baseIds.some((id) => id === current.id) && (
                  <button type="button" className="inline" disabled={busy} onClick={async () => {
                    if (!window.confirm('Remove this edition link? The score at the source will not change.')) return
                    if (await write({
                      editions: (state.editions ?? []).filter((item) => item.id !== current.id),
                      primary: state.primary === current.id ? undefined : state.primary,
                    })) { setPicked(''); toast('Edition link removed') }
                  }}>Remove edition link</button>
                )}
                {forscore && validReference('forScore', forscore) && <a className="inline" href={forscore}>Open in forScore</a>}
              </div>
            </details>
          </div>
          {current.credit && <p className="score-credit">{current.credit}</p>}
        </>
      )}

      {editing !== null && (
        <div className="score-edition-form" data-unsaved-piece-workspace={draft.title || draft.url || draft.credit ? '' : undefined} aria-label={editing ? 'Edit edition details' : 'Add score edition'}>
          <h3>{editing ? 'Edit edition details' : 'Link a score edition'}</h3>
          <div className="score-edition-inputs">
            <label className="field"><span>Edition title</span>
              <input value={draft.title} maxLength={150} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
            </label>
            <label className="field"><span>Editor, publisher or year (optional)</span>
              <input value={draft.credit} maxLength={200} onChange={(e) => setDraft({ ...draft, credit: e.target.value })} />
            </label>
            {!baseIds.some((id) => id === editing) && (
              <label className="field"><span>Direct HTTPS link</span>
                <input type="url" maxLength={4096} value={draft.url} onChange={(e) => setDraft({ ...draft, url: e.target.value })} />
              </label>
            )}
          </div>
          {error && <p className="score-error" role="alert">{error}</p>}
          <div className="score-workspace-actions">
            <button type="button" className="btn gold" disabled={busy} onClick={async () => {
              const base = baseIds.find((id) => id === editing)
              const title = draft.title.trim()
              const credit = draft.credit.trim() || undefined
              const url = draft.url.trim()
              const id = editing || uid()
              if (!title) { setError('Enter an edition title.'); return }
              if (!base && (!url.startsWith('https://') || !validReference('External score', url))) {
                setError('Enter a secure HTTPS score link.'); return
              }
              if (!base && savedLink(url)) { setError('This score link is already in the list.'); return }
              if (!editing && (state.editions?.length ?? 0) >= 16) { setError('Up to 16 linked editions can be stored.'); return }
              const next = { id, title, credit, url }
              if (await write(base ? {
                metadata: { ...state.metadata, [base]: { title, credit } },
              } : {
                editions: editing ? (state.editions ?? []).map((item) => item.id === editing ? next : item)
                  : [...(state.editions ?? []), next],
              })) { setPicked(id); setEditing(null); toast('Edition saved') }
            }}>Save edition</button>
            <button type="button" className="btn quiet" onClick={() => { setEditing(null); setError('') }}>Cancel</button>
          </div>
        </div>
      )}

      {current && (
        <>
          {currentMode !== 'Score only' && (
            <div className="score-split-controls">
              <label className="score-split-width"><span>Score panel width</span>
                <input aria-label="Score panel width" type="range" min={40} max={66} value={split} onChange={(e) => setSplit(+e.target.value)} />
              </label>
              <div className="score-mobile-switch" aria-label="Switch score panel">
                <button type="button" className="btn quiet" aria-pressed={side === 'score'} onClick={() => setSide('score')}>Score</button>
                <button type="button" className="btn quiet" aria-pressed={side === 'companion'} onClick={() => setSide('companion')}>{currentMode}</button>
              </div>
            </div>
          )}
          <div className={'score-split' + (currentMode === 'Score only' ? '' : ' is-split')}
            style={{ '--score-width': split + '%' } as React.CSSProperties} data-visible={side}>
            <div className="score-primary-pane">
              <EditionViewer key={(current.asset ?? current.id) + ':' + (openAt ?? '')} edition={current} piece={piece} write={write} openAt={openAt} />
            </div>
            {currentMode !== 'Score only' && (
              <div className="score-companion-pane">
                {currentMode === 'Compare editions' && comparison ? (
                  <>
                    <label className="field score-compare-select"><span>Compare with</span>
                      <select value={comparison.id} onChange={(e) => setOther(e.target.value)}>
                        {alternatives.map((edition) => <option key={edition.id} value={edition.id}>{edition.title}</option>)}
                      </select>
                    </label>
                    <EditionViewer key={comparison.asset ?? comparison.id} edition={comparison} piece={piece} write={write} />
                  </>
                ) : <ScoreCompanion piece={piece} mode={currentMode} lang={defaultLang(piece, data.profile.translation)} />}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  )
}

function ScoreCompanion({ piece, mode, lang }: { piece: Piece; mode: ViewMode; lang: string }) {
  const values = mode === 'Notes' ? [piece.notes, ...(piece.workspaceNotes || []).slice().sort((a, b) => Number(b.pinned) - Number(a.pinned)).map((note) => note.title + '\n' + note.body)]
    : [mode === 'IPA' ? piece.ipa : mode === 'Translation'
      ? value(piece, 'translation-' + lang) || value(piece, 'literary-' + lang) || value(piece, 'literal-' + lang)
      : piece.lyrics]
  return <section className="score-companion-content" aria-label={mode} tabIndex={0}>
    <h3>{mode}</h3>
    {values.some(Boolean) ? values.map((value, i) => value && <p key={i}>{value}</p>) : <p>No {mode.toLowerCase()} has been added.</p>}
  </section>
}

function externalPreview(url: string) {
  try {
    const source = new URL(url)
    if (source.protocol !== 'https:' || source.username || source.password) return null
    if (source.hostname === 'drive.google.com') {
      const match = source.pathname.match(/^\/file\/d\/([A-Za-z0-9_-]+)(?:\/|$)/)
      const id = match?.[1] ?? (source.pathname === '/open' ? source.searchParams.get('id') : null)
      if (id && /^[A-Za-z0-9_-]{1,160}$/.test(id)) {
        const preview = new URL('https://drive.google.com/file/d/' + id + '/preview')
        const key = source.searchParams.get('resourcekey')
        if (key && /^[A-Za-z0-9_-]{1,160}$/.test(key)) preview.searchParams.set('resourcekey', key)
        return { kind: 'drive' as const, url: preview.href }
      }
    }
    if (/\.pdf$/i.test(source.pathname)) return { kind: 'pdf' as const, url: source.href }
  } catch { /* Invalid legacy links are not previewed. */ }
  return null
}

function EditionViewer({ piece, edition, write, openAt }: {
  piece: Piece; edition: Edition; write: (change: Partial<ScoreState>) => Promise<boolean>; openAt?: number
}) {
  const [previewOpen, setPreviewOpen] = useState(false)
  if (edition.asset) return <PdfScore edition={edition} piece={piece} write={write} openAt={openAt} />
  const preview = externalPreview(edition.url)
  const sourceLink = <a className="btn outline" href={edition.url} target="_blank" rel="noopener noreferrer">
    <ExternalLink size={16} aria-hidden="true" /> Open at source
  </a>
  if (previewOpen && preview) return <section className="score-linked-preview" aria-label={edition.title}>
    {preview.kind === 'pdf'
      ? <PdfScore edition={edition} piece={piece} write={write} />
      : <iframe src={preview.url} title={edition.title + ' · Google Drive preview'} referrerPolicy="no-referrer"
          allowFullScreen />}
    <div className="score-workspace-actions">
      <button type="button" className="btn quiet" onClick={() => setPreviewOpen(false)}>Close preview</button>
      {sourceLink}
    </div>
  </section>
  return <section className="score-workspace-empty score-external-edition" aria-label={edition.title}>
    <FileMusic size={26} aria-hidden="true" />
    <h3>{edition.title}</h3>
    {edition.credit && <p>{edition.credit}</p>}
    <p>This edition is hosted outside VOCE.</p>
    <div className="score-workspace-actions">
      {preview && <button type="button" className="btn outline" onClick={() => setPreviewOpen(true)}>Try preview</button>}
      {sourceLink}
    </div>
  </section>
}

function PdfScore({ piece, edition, write, openAt }: {
  piece: Piece; edition: Edition; write: (change: Partial<ScoreState>) => Promise<boolean>; openAt?: number
}) {
  const { busy } = useStudio()
  const shell = useRef<HTMLDivElement>(null)
  const reader = useRef<HTMLDivElement>(null)
  const paper = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const drag = useRef<{ x: number; y: number } | null>(null)
  const cacheKey = 'voce:score-page:' + piece.id + ':' + (edition.asset ?? edition.id)
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [renderError, setRenderError] = useState(false)
  const [page, setPage] = useState(1)
  const [jump, setJump] = useState('1')
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [dimensions, setDimensions] = useState({ w: 1, h: 1, page: 0 })
  const [fit, setFit] = useState<'page' | 'width'>('width')
  const [zoom, setZoom] = useState(1)
  const [drawing, setDrawing] = useState(false)
  const [drawPreview, setDrawPreview] = useState<Mark['region']>()
  const [region, setRegion] = useState<Mark['region']>()
  const [markType, setMarkType] = useState<Mark['type'] | null>(null)
  const [label, setLabel] = useState('')
  const [markError, setMarkError] = useState('')
  const [fullAvailable, setFullAvailable] = useState(false)
  const [full, setFull] = useState(false)
  const marks = piece.scoreWorkspace?.marks ?? []
  const ourMarks = edition.asset ? marks.filter((mark) => mark.asset === edition.asset) : []
  const rows = ourMarks.filter((mark) => mark.page === page)
  const highlights = rows.filter((mark) => mark.type === 'highlight' && mark.region)
    .map(({ id, region }) => ({ id, region }))
  const currentOverlay = region ?? drawPreview
  const overlays = currentOverlay ? [...highlights, { id: 'preview', region: currentOverlay }] : highlights

  useEffect(() => {
    const element = reader.current
    if (!element) return
    const resize = new ResizeObserver(() => setSize({ w: element.clientWidth, h: element.clientHeight }))
    resize.observe(element)
    const updateFull = () => setFull(document.fullscreenElement === shell.current)
    document.addEventListener('fullscreenchange', updateFull)
    setFullAvailable(Boolean(document.fullscreenEnabled && shell.current?.requestFullscreen))
    return () => { resize.disconnect(); document.removeEventListener('fullscreenchange', updateFull) }
  }, [])

  useEffect(() => {
    let active = true
    let task: PDFDocumentLoadingTask | undefined
    const abort = new AbortController()
    async function prepare() {
      try {
        const [response, pdf] = await Promise.all([
          fetch(edition.url, edition.asset
            ? { credentials: 'same-origin', signal: abort.signal }
            : { credentials: 'omit', referrerPolicy: 'no-referrer', signal: abort.signal }),
          import('pdfjs-dist/legacy/build/pdf.mjs'),
        ])
        if (!response.ok || !response.headers.get('content-type')?.toLowerCase().includes('application/pdf')) throw Error()
        const declaredSize = Number(response.headers.get('content-length'))
        if (!edition.asset && declaredSize > 30 * 1024 * 1024) throw Error()
        let bytes: ArrayBuffer
        if (!edition.asset && response.body) {
          const reader = response.body.getReader()
          const chunks: Uint8Array[] = []
          let total = 0
          try {
            for (;;) {
              const { value, done } = await reader.read()
              if (done) break
              total += value.byteLength
              if (total > 30 * 1024 * 1024) { await reader.cancel(); throw Error() }
              chunks.push(value)
            }
          } finally { reader.releaseLock() }
          const buffer = new Uint8Array(total)
          let offset = 0
          for (const chunk of chunks) { buffer.set(chunk, offset); offset += chunk.byteLength }
          bytes = buffer.buffer
        } else bytes = await response.arrayBuffer()
        const data = new Uint8Array(bytes)
        if (!active) return
        pdf.GlobalWorkerOptions.workerSrc = '/pdf-runtime/pdf.worker.min.mjs'
        task = pdf.getDocument({ data, isEvalSupported: false, useWorkerFetch: false, enableXfa: false })
        const loaded = await task.promise
        if (!active) return
        let stored = 1
        try { stored = Number(localStorage.getItem(cacheKey)) || 1 } catch { /* Device storage may be blocked. */ }
        const start = clamp(openAt && Number.isInteger(openAt) ? openAt : Math.trunc(stored), 1, loaded.numPages)
        if (openAt) try { localStorage.setItem(cacheKey, String(start)) } catch { /* Optional device state. */ }
        setPage(start)
        setJump(String(start))
        setDoc(loaded)
      } catch {
        if (active) setLoadError(true)
      }
    }
    void prepare()
    return () => { active = false; abort.abort(); void task?.destroy().catch(() => undefined) }
  }, [edition.url, edition.asset, cacheKey, openAt])

  useEffect(() => {
    if (!doc || !size.w || !size.h) return
    let active = true
    let task: RenderTask | undefined
    async function render(loaded: PDFDocumentProxy) {
      try {
        const sheet = await loaded.getPage(page)
        if (!active || !canvas.current) return
        const base = sheet.getViewport({ scale: 1 })
        const width = Math.max(100, size.w - 24)
        const height = Math.max(100, size.h - 24)
        const scale = Math.max(.08, (fit === 'page' ? Math.min(width / base.width, height / base.height) : width / base.width) * zoom)
        const viewport = sheet.getViewport({ scale })
        // Bound backing pixels while retaining readable, zoomable CSS dimensions.
        const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(5000000 / (viewport.width * viewport.height)))
        const target = document.createElement('canvas')
        target.width = Math.max(1, Math.floor(viewport.width * ratio))
        target.height = Math.max(1, Math.floor(viewport.height * ratio))
        task = sheet.render({ canvas: target, viewport, transform: [ratio, 0, 0, ratio, 0, 0] })
        await task.promise
        if (!active || !canvas.current) return
        canvas.current.width = target.width
        canvas.current.height = target.height
        canvas.current.getContext('2d')?.drawImage(target, 0, 0)
        setDimensions({ w: viewport.width, h: viewport.height, page })
        setRenderError(false)
        sheet.cleanup()
      } catch {
        if (active) setRenderError(true)
      }
    }
    void render(doc)
    return () => { active = false; task?.cancel() }
  }, [doc, page, fit, zoom, size.w, size.h])

  function goTo(next: number) {
    if (!doc || !Number.isInteger(next)) { setJump(String(page)); return }
    const p = clamp(next, 1, doc.numPages)
    setPage(p)
    setJump(String(p))
    setDrawing(false)
    setRegion(undefined)
    setDrawPreview(undefined)
    setMarkType(null)
    setMarkError('')
    reader.current?.scrollTo({ top: 0, left: 0 })
    try { localStorage.setItem(cacheKey, String(p)) } catch { /* Optional device state. */ }
  }

  const point = (e: PointerEvent<HTMLDivElement>) => {
    const rect = paper.current?.getBoundingClientRect()
    if (!rect || !rect.width || !rect.height) return null
    return { x: clamp((e.clientX - rect.left) / rect.width, 0, 1), y: clamp((e.clientY - rect.top) / rect.height, 0, 1) }
  }
  function measuredRegion(e: PointerEvent<HTMLDivElement>) {
    const start = drag.current
    const end = point(e)
    if (!start || !end) return
    const w = Math.abs(start.x - end.x)
    const h = Math.abs(start.y - end.y)
    if (w < .005 || h < .005) return
    return { x: Math.min(start.x, end.x), y: Math.min(start.y, end.y), w, h }
  }

  function startMark(type: Mark['type']) {
    drag.current = null
    setRegion(undefined)
    setDrawPreview(undefined)
    setMarkError('')
    setLabel(type === 'bookmark' ? 'Page ' + page : '')
    setDrawing(type === 'highlight')
    setMarkType(type === 'highlight' ? null : type)
  }

  return <div ref={shell} className="score-pdf-view">
    <div className="score-pdf-toolbar" role="group" aria-label="Score viewer controls">
      <div className="score-toolbar-group" role="group" aria-label="Score pages">
        <button type="button" className="iconbtn" aria-label="Previous page" disabled={!doc || page <= 1} onClick={() => goTo(page - 1)}><ChevronLeft size={17} /></button>
        <input aria-label="Score page number" type="text" inputMode="numeric" pattern="[0-9]*" value={jump} disabled={!doc} onChange={(e) => setJump(e.target.value.slice(0, 6))}
          onBlur={() => { if (jump !== String(page)) goTo(jump.trim() ? +jump : page) }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); goTo(jump.trim() ? +jump : page) } }} />
        <span aria-live="polite">/ {doc?.numPages ?? '–'}</span>
        <button type="button" className="iconbtn" aria-label="Next page" disabled={!doc || page >= doc.numPages} onClick={() => goTo(page + 1)}><ChevronRight size={17} /></button>
      </div>
      <div className="score-toolbar-group" role="group" aria-label="Score zoom">
        <button type="button" className="iconbtn" aria-label="Zoom out" disabled={!doc || zoom <= .5} onClick={() => setZoom((z) => clamp(z - .25, .5, 3))}><Minus size={16} /></button>
        <select aria-label="Score fit" value={fit} disabled={!doc} onChange={(e) => { setFit(e.target.value === 'page' ? 'page' : 'width'); setZoom(1) }}>
          <option value="width">Fit width</option><option value="page">Fit page</option>
        </select>
        <button type="button" className="iconbtn" aria-label="Zoom in" disabled={!doc || zoom >= 3} onClick={() => setZoom((z) => clamp(z + .25, .5, 3))}><Plus size={16} /></button>
        {fullAvailable && <button type="button" className="iconbtn" aria-label={full ? 'Exit full screen' : 'Full-screen score'} onClick={() => {
          void (full ? document.exitFullscreen() : shell.current?.requestFullscreen())?.catch(() => undefined)
        }}>{full ? <X size={16} /> : <Maximize size={16} />}</button>}
      </div>
      <div className="score-toolbar-group score-file-group" role="group" aria-label="PDF file">
        <a className="iconbtn" href={edition.url} target="_blank" rel="noopener noreferrer" aria-label="Open separate PDF"><ExternalLink size={16} /></a>
        {edition.asset && <a className="iconbtn" href={edition.url + '&download=1'} download aria-label="Download PDF"><Download size={16} /></a>}
      </div>
    </div>

    <div ref={reader} className="score-paper-window" tabIndex={0} aria-label="Score page"
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); goTo(page + (e.key === 'ArrowLeft' ? -1 : 1)) }
      }}>
      {(loadError || renderError) ? <p className="score-status" role="alert">This PDF could not be displayed here. Try opening the separate PDF.</p>
        : !doc || dimensions.page !== page ? <p className="score-status" role="status">Loading score…</p> : null}
      <div className="score-paper" ref={paper} style={{ width: dimensions.w, height: dimensions.h }}
        data-drawing={drawing} hidden={loadError || renderError || dimensions.page !== page}
        onPointerDown={(e) => {
          if (!drawing || !e.isPrimary || e.button !== 0) return
          e.preventDefault()
          drag.current = point(e)
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          if (drawing && drag.current && e.isPrimary) setDrawPreview(measuredRegion(e))
        }}
        onPointerUp={(e) => {
          if (!drawing || !e.isPrimary) return
          const next = measuredRegion(e)
          drag.current = null
          setDrawPreview(undefined)
          if (next) { setRegion(next); setDrawing(false); setMarkType('highlight') }
        }}
        onPointerCancel={() => { drag.current = null; setDrawPreview(undefined) }}
      >
        <canvas ref={canvas} role="img" aria-label={edition.title + ', page ' + page} />
        {overlays.map((mark) => (
          <span key={mark.id} aria-hidden="true" className="score-highlight"
            style={{ left: (mark.region?.x ?? 0) * 100 + '%', top: (mark.region?.y ?? 0) * 100 + '%',
              width: (mark.region?.w ?? 0) * 100 + '%', height: (mark.region?.h ?? 0) * 100 + '%' }} />
        ))}
      </div>
    </div>

    {doc && edition.asset && <div className="score-mark-tools">
      <button type="button" className="inline" onClick={() => startMark('bookmark')}><Bookmark size={15} /> Bookmark page</button>
      <button type="button" className="inline" onClick={() => startMark('note')}>Add page note</button>
      <button type="button" className="inline" aria-pressed={drawing} onClick={() => { if (drawing) { drag.current = null; setDrawPreview(undefined); setDrawing(false) } else startMark('highlight') }}><Highlighter size={15} /> {drawing ? 'Cancel highlight' : 'Highlight'}</button>
      {ourMarks.length > 0 && <details className="score-marks">
        <summary>Bookmarks and annotations ({ourMarks.length})</summary>
        <ul>{[...ourMarks].sort((a, b) => a.page - b.page).map((mark) => (
          <li key={mark.id}>
            <button type="button" className="inline" onClick={() => goTo(mark.page)}>{mark.label} <small> · Page {mark.page}</small></button>
            <button type="button" className="iconbtn" aria-label={'Remove ' + mark.label} disabled={busy} onClick={() => {
              if (window.confirm('Remove this score annotation?')) void write({ marks: marks.filter((m) => m.id !== mark.id) })
            }}><X size={15} /></button>
          </li>
        ))}</ul>
      </details>}
      {drawing && <p className="score-status" role="status">Drag over the score to highlight a region. Use Add page note for a keyboard alternative.</p>}
      {markType && <div className="score-mark-editor" data-unsaved-piece-workspace={label || region ? '' : undefined}>
        <label className="field"><span>{markType === 'note' ? 'Page note' : 'Label'}</span>
          <input value={label} maxLength={markType === 'note' ? 500 : 150} placeholder={markType === 'highlight' ? 'Highlight label (optional)' : ''} onChange={(e) => setLabel(e.target.value)} />
        </label>
        <button type="button" className="btn outline" disabled={busy} onClick={async () => {
          const content = label.trim() || (markType === 'highlight' ? 'Highlight · Page ' + page : '')
          if (!content) { setMarkError('Enter a label or note.'); return }
          if (marks.length >= 180) { setMarkError('Up to 180 score annotations can be stored.'); return }
          if (!edition.asset || (markType === 'highlight' && !region)) return
          if (await write({ marks: [...marks, { id: uid(), asset: edition.asset, page, label: content, type: markType, region }] })) {
            setMarkType(null); setRegion(undefined); setMarkError('')
          }
        }}>Save</button>
        <button type="button" className="btn quiet" onClick={() => { setMarkType(null); setRegion(undefined); setMarkError('') }}>Cancel</button>
        {markError && <p className="score-error" role="alert">{markError}</p>}
      </div>}
    </div>}
  </div>
}
