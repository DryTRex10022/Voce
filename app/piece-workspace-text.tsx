'use client'

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Brain, Ellipsis, Layers3, LineChart, ScanLine, Type, X } from 'lucide-react'
import { isDue, defaultLang, languages, notes, phrases, speechLanguage, tokens, value, type Phrase } from '@/lib/diction'
import { validDrive, type Piece } from '@/lib/studio'
import { useStudio } from './context'
import { useText } from './locale'
import { PronunciationReferences } from './pronunciation-references'
import { Recall } from './recall'
import { Sources } from './study-source'

const labels = {
  lyrics: 'Original text',
  ipa: 'IPA',
  literal: 'Word by word',
  translation: 'Literal translation',
  literary: 'Poetic translation',
} as const
type Layer = keyof typeof labels
const layers = Object.keys(labels) as Layer[]
const settings = { scale: 100, original: 28, ipa: 17, translation: 17, leading: 1.48, stanza: 28, width: 660, center: false, numbers: false }
type Settings = typeof settings
const defaults = { layers: ['lyrics'] as Layer[], lang: '', settings }

function useReadingPreferences(id: string) {
  const [prefs, setPrefs] = useState(() => {
    try {
      const match = JSON.parse(localStorage.getItem('voce-reading:' + id) || 'null')
      if (match) {
        const chosen = Array.isArray(match.layers) ? layers.filter(l => match.layers.includes(l)) : []
        const safe = { ...settings }
        const keys = Object.keys(settings) as (keyof Settings)[]
        for (const key of keys) {
          const v = match.settings?.[key]
          if (typeof v === 'boolean' && (key === 'center' || key === 'numbers')) safe[key] = v
          if (typeof v === 'number' && Number.isFinite(v) && key !== 'center' && key !== 'numbers')
            safe[key] = Math.min(key === 'leading' ? 2 : key === 'width' ? 930 : key === 'scale' ? 150 : 56,
              Math.max(key === 'leading' ? 1.15 : key === 'width' ? 360 : key === 'scale' ? 75 : 12, v))
        }
        return { layers: chosen.length ? chosen : defaults.layers, lang: languages[match.lang] ? match.lang : '', settings: safe }
      }
    } catch {}
    return defaults
  })
  useEffect(() => {
    try { localStorage.setItem('voce-reading:' + id, JSON.stringify(prefs)) } catch {}
  }, [prefs, id])
  return [prefs, setPrefs] as const
}

type Line = Phrase & { translation: string }
function readingLines(piece: Piece, lang: string): Line[] {
  const byLine = new Map<number, Line>()
  const rows = phrases(piece, lang)
  for (const row of rows) byLine.set(row.line, { ...row, translation: '' })
  value(piece, 'translation-' + lang).split(/\r?\n/).forEach((raw, index) => {
    const translation = raw.trim()
    if (!translation) return
    const line = index + 1
    const existing = byLine.get(line)
    byLine.set(line, existing ? { ...existing, translation } : {
      line, key: 'translation-' + line, translation, scene: '', heading: '', lyrics: '', ipa: '', literal: '', literary: '', cue: '',
    })
  })
  return [...byLine.values()].sort((a, b) => a.line - b.line)
}
export function PieceWorkspaceText({ piece, rehearsal, setRehearsal, jumpLine }: {
  piece: Piece
  rehearsal: boolean
  setRehearsal: (x: boolean) => void
  jumpLine?: { line: number; nonce: number }
}) {
  const { data, now, open, toast } = useStudio()
  const { tr } = useText()
  const [prefs, setPrefs] = useReadingPreferences(piece.id)
  const [screen, setScreen] = useState<'read' | 'recall' | 'sources' | 'references' | 'export' | 'analysis'>('read')
  const [advancing, setAdvancing] = useState(false)
  const [highlight, setHighlight] = useState(false)
  const [revealTranslations, setRevealTranslations] = useState(false)
  const [line, setLine] = useState(0)
  const [exporting, setExporting] = useState(false)
  const [sourceDirty, setSourceDirty] = useState(false)
  const toolbar = useRef<HTMLDivElement>(null)
  const reading = useRef<HTMLElement>(null)
  const lang = prefs.lang || defaultLang(piece, data.profile.translation)
  const rows = useMemo(() => readingLines(piece, lang), [piece, lang])
  const original = useMemo(() => rows.filter(r => r.lyrics), [rows])
  const due = original.filter(r => isDue(piece, r, now)).length
  const practiced = original.filter(r => piece.recall?.[r.key]?.due).length
  const savedLangs = Object.entries(languages).filter(([l]) => l === lang || ['literal', 'literary', 'translation'].some(k => value(piece, k + '-' + l)))
  const hasSaved = (layer: Layer) => rows.some(r => r[layer])
  const visible = prefs.layers
  const populated = rows.some(r => visible.some(k => !!r[k]))
  const analysis = Object.entries(notes).filter(([key]) => value(piece, key))
  const ipaPdf = '/api/score?piece=' + encodeURIComponent(piece.id) + '&ipa=1'
  const edit = () => open({ kind: 'ipa-edit', item: piece })
  const choose = (next: Layer[]) => setPrefs(p => ({ ...p, layers: next }))
  const change = <K extends keyof Settings>(key: K, v: Settings[K]) => setPrefs(p => ({ ...p, settings: { ...p.settings, [key]: v } }))
  function toggleLayer(k: Layer) {
    if (visible.includes(k)) {
      if (visible.length > 1) choose(visible.filter(l => l !== k))
    } else choose(layers.filter(l => l === k || visible.includes(l)))
  }
  function focusLine(next: number) {
    if (!rows.length) return
    const i = Math.max(0, Math.min(next, rows.length - 1))
    setLine(i)
    reading.current?.querySelector('[data-reading-line="' + rows[i].line + '"]')?.scrollIntoView({ block: 'center', behavior: 'instant' })
  }
  const lastJump = useRef<number | null>(null)
  useEffect(() => {
    if (!jumpLine || lastJump.current === jumpLine.nonce || !rows.some(r => r.line === jumpLine.line)) return
    const id = requestAnimationFrame(() => {
      lastJump.current = jumpLine.nonce
      setScreen('read')
      setLine(rows.findIndex(r => r.line === jumpLine.line))
      if (rows.some(r => r.line === jumpLine.line && r.lyrics)) setPrefs(p => p.layers.includes('lyrics') ? p : ({ ...p, layers: ['lyrics', ...p.layers] }))
      requestAnimationFrame(() => {
        const row = reading.current?.querySelector<HTMLElement>('[data-reading-line="' + jumpLine.line + '"]')
        row?.scrollIntoView({ block: 'center', behavior: 'instant' })
        row?.focus({ preventScroll: true })
      })
    })
    return () => cancelAnimationFrame(id)
  }, [jumpLine, rows, setPrefs])
  function enterRehearsal() {
    setScreen('read')
    setRehearsal(true)
  }
  function exitRehearsal() {
    setAdvancing(false)
    if (document.fullscreenElement?.contains(reading.current)) void document.exitFullscreen().catch(() => {})
    setRehearsal(false)
  }
  async function fullscreen() {
    const target = reading.current?.closest('.piece-workspace') || reading.current
    if (!target || (!document.fullscreenElement && !target.requestFullscreen)) return
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await target.requestFullscreen()
    } catch {
      toast(tr('Full screen is unavailable in this browser.'))
    }
  }
  useEffect(() => {
    if (!rehearsal && document.fullscreenElement?.contains(reading.current)) void document.exitFullscreen().catch(() => {})
  }, [rehearsal])
  useEffect(() => {
    if (!rehearsal || !advancing) return
    const id = window.setInterval(() => {
      const scroller = document.fullscreenElement || reading.current?.closest<HTMLElement>('.workspace-scroll') || reading.current?.closest('dialog')
      if (!scroller) return
      if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2) {
        setAdvancing(false)
        return
      }
      scroller.scrollTop += 1
    }, 45)
    return () => clearInterval(id)
  }, [advancing, rehearsal])
  useEffect(() => {
    function closePopovers(e: PointerEvent) {
      toolbar.current?.querySelectorAll<HTMLDetailsElement>('details[open]').forEach(x => {
        if (!x.contains(e.target as Node)) x.open = false
      })
    }
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape' || toolbar.current?.closest('[hidden]')) return
      const expanded = toolbar.current?.querySelector<HTMLDetailsElement>('details[open]')
      if (expanded) {
        e.preventDefault()
        e.stopPropagation()
        expanded.open = false
        expanded.querySelector('summary')?.focus()
      }
    }
    document.addEventListener('pointerdown', closePopovers)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('pointerdown', closePopovers)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [])

  async function exportFile(columns: number, word: boolean) {
    setExporting(true)
    try {
      const { studySheet } = await import('@/lib/diction-export')
      const sheet = studySheet(piece, lang, columns, tr)
      const blob = word ? new Blob([new Uint8Array(sheet.docx())], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })
        : new Blob([sheet.html()], { type: 'text/html;charset=utf-8' })
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = piece.title + ' - ' + lang + ' - ' + columns + (word ? '.docx' : '.html')
      document.body.appendChild(link); link.click(); link.remove()
      window.setTimeout(() => URL.revokeObjectURL(link.href), 30000)
    } catch { toast(tr('Export failed. Try again.')) }
    finally { setExporting(false) }
  }
  const filters = <details className="workspace-reading-menu"><summary>{tr('Layers')}</summary><div>
    <span className="workspace-reading-caption">{tr('Presets')}</span>
    <div className="workspace-reading-presets">
      {[['lyrics'], ['lyrics', 'ipa'], ['lyrics', 'literal'], ['lyrics', 'translation'], ['lyrics', 'literary'], layers].map((x, i) => {
        const preset = x as Layer[]
        return <button type="button" key={i} aria-pressed={preset.length === visible.length && preset.every(k => visible.includes(k))} onClick={() => choose(preset)}>
          {tr(i === 5 ? 'All layers' : i === 0 ? 'Original only' : 'Original')} {i > 0 && i < 5 ? ' + ' + tr(labels[preset[1]]) : ''}
        </button>
      })}
    </div>
    <div className="workspace-reading-layer-list">{layers.map(k => <label key={k}>
      <input type="checkbox" checked={visible.includes(k)} disabled={visible.length === 1 && visible.includes(k)} onChange={() => toggleLayer(k)} />
      <span>{tr(labels[k])}</span>{!hasSaved(k) && <small>{tr('Not saved')}</small>}
    </label>)}</div>
    {savedLangs.length > 1 && <label className="workspace-reading-select">{tr('Translation language')}
      <select value={lang} onChange={e => setPrefs(p => ({ ...p, lang: e.target.value }))}>
        {savedLangs.map(([k, label]) => <option value={k} key={k}>{label}</option>)}
      </select>
    </label>}
  </div></details>
  const prefsFields = (
    <details className="workspace-reading-menu workspace-reading-right">
      <summary aria-label={tr('Reading settings')} title={tr('Reading settings')}>Aa</summary>
      <div>
        <span className="workspace-reading-caption">{tr('Reading settings')}</span>
        {([
          ['scale', 'Font scale', 80, 150, 5], ['original', 'Original size', 18, 44, 1],
          ['ipa', 'IPA size', 13, 30, 1], ['translation', 'Translation size', 13, 30, 1],
          ['leading', 'Line spacing', 1.15, 2, .05], ['stanza', 'Stanza spacing', 12, 56, 2],
          ['width', 'Reading width', 360, 900, 20],
        ] as const).map(([k, label, min, max, step]) => (
          <label className="workspace-reading-range" key={k}><span>{tr(label)}</span><output>{Number(prefs.settings[k].toFixed(2))}</output>
            <input type="range" min={min} max={max} step={step} value={prefs.settings[k]} onChange={e => change(k, +e.target.value)} />
          </label>
        ))}
        <div className="workspace-reading-layer-list">
          <label><input type="checkbox" checked={prefs.settings.center} onChange={e => change('center', e.target.checked)} />{tr('Center text')}</label>
          <label><input type="checkbox" checked={prefs.settings.numbers} onChange={e => change('numbers', e.target.checked)} />{tr('Line numbers')}</label>
        </div>
        <button type="button" onClick={() => setPrefs(p => ({ ...p, settings }))}>{tr('Reset reading settings')}</button>
        {!rehearsal && <button type="button" onClick={enterRehearsal}>{tr('Rehearsal mode')}</button>}
      </div>
    </details>
  )
  const activeSettings = prefs.settings
  const scale = activeSettings.scale / 100 * (rehearsal ? 1.21 : 1)
  const css = {
    '--reading-original': (activeSettings.original * scale / 16) + 'rem',
    '--reading-ipa': (activeSettings.ipa * scale / 16) + 'rem',
    '--reading-translation': (activeSettings.translation * scale / 16) + 'rem',
    '--reading-leading': activeSettings.leading,
    '--reading-stanza': activeSettings.stanza + 'px',
    '--reading-width': activeSettings.width + 'px',
  } as CSSProperties

  return <section className={'workspace-piece-text' + (rehearsal ? ' is-rehearsal' : '')} aria-label={tr('Text & Diction')}>
    <div className="workspace-reading-toolbar" ref={toolbar}>
      {screen === 'read' || rehearsal ? <>
        {rehearsal && <button type="button" className="inline" onClick={exitRehearsal}><X size={16} aria-hidden="true" />{tr('Exit rehearsal')}</button>}
        <div className="workspace-reading-toolbar-start"><Layers3 size={16} aria-hidden="true" />{filters}</div>
        <div className="workspace-reading-spacer" />
        {!rehearsal && <button type="button" className="inline" onClick={() => setScreen('recall')} disabled={!original.length}>
          <Brain size={16} aria-hidden="true" />{tr('Memorize')}{due > 0 && <span className="workspace-reading-due" aria-label={due + ' ' + tr('Due for review')}>{due}</span>}
        </button>}
        {prefsFields}
        {rehearsal ? <details className="workspace-reading-menu workspace-reading-right">
          <summary aria-label={tr('Rehearsal controls')} title={tr('Rehearsal controls')}><Ellipsis size={18} /></summary>
          <div>
            <button type="button" onClick={fullscreen}><ScanLine size={15} aria-hidden="true" /> {tr('Toggle full screen')}</button>
            <button type="button" aria-pressed={advancing} onClick={() => setAdvancing(!advancing)}>{tr('Automatic scroll')}</button>
            <button type="button" aria-pressed={highlight} onClick={() => setHighlight(!highlight)}>{tr('Highlight current line')}</button>
            <button type="button" aria-pressed={revealTranslations} onClick={() => setRevealTranslations(!revealTranslations)}>{tr('Reveal translations for current line')}</button>
          </div>
        </details> : <details className="workspace-reading-menu workspace-reading-right">
          <summary aria-label={tr('Text options')} title={tr('Text options')}><Ellipsis size={18} /></summary>
          <div>
            <button type="button" onClick={edit}>{tr('Edit text, IPA & translations')}</button>
            <button type="button" onClick={() => setScreen('sources')}>{tr('Sources & import')}</button>
            <button type="button" onClick={() => setScreen('references')}>{tr('Pronunciation references')}</button>
            <button type="button" onClick={() => setScreen('export')} disabled={!rows.length && !analysis.length}>{tr('Export text')}</button>
            {!!analysis.length && <button type="button" onClick={() => setScreen('analysis')}>{tr('Analysis & interpretation')}</button>}
            <button type="button" onClick={enterRehearsal}><Type size={15} aria-hidden="true" />{tr('Rehearsal mode')}</button>
          </div>
        </details>}
      </> : <button type="button" className="inline" onClick={() => { if (!sourceDirty || window.confirm(tr('Discard unsaved text changes?'))) { setSourceDirty(false); setScreen('read') } }}>{tr('Back to text')}</button>}
    </div>

    {(screen === 'read' || rehearsal) && <>
      {!populated && <div className="workspace-reading-empty">
        <h3>{tr(rows.length ? 'Nothing saved in the selected layers' : 'No text added')}</h3>
        {!rehearsal && <div><button type="button" className="btn gold" onClick={edit}>{tr('Add text & IPA')}</button>
          <button type="button" className="inline" onClick={() => setScreen('sources')}>{tr('Import text')}</button>
        </div>}
      </div>}
      {(rehearsal && (highlight || revealTranslations)) && <nav className="workspace-reading-navigation" aria-label={tr('Current line')}>
        <button type="button" className="inline" disabled={!line} onClick={() => focusLine(line - 1)}>{tr('Previous line')}</button>
        <span aria-live="polite">{rows[line]?.line ?? '—'}</span>
        <button type="button" className="inline" disabled={line >= rows.length - 1} onClick={() => focusLine(line + 1)}>{tr('Next line')}</button>
      </nav>}
      <article ref={reading} className="workspace-reading-poem" style={css} data-center={activeSettings.center}
        tabIndex={rehearsal ? 0 : undefined}
        onKeyDown={e => {
          if (!rehearsal || (!highlight && !revealTranslations) || !['ArrowUp', 'ArrowDown'].includes(e.key)) return
          e.preventDefault()
          focusLine(line + (e.key === 'ArrowDown' ? 1 : -1))
        }}>
        {rows.map((r, i) => {
          const extra = rehearsal && revealTranslations && i === line
          const shown = layers.filter(k => r[k] && (visible.includes(k) || (extra && ['literal', 'translation', 'literary'].includes(k))))
          const code = speechLanguage(piece.language) || undefined
          const alignedWords = (r.literal.includes('|') ? r.literal.split('|').map(v => v.trim()) : [])
          const split = tokens(r.lyrics)
          const aligned = visible.includes('lyrics') && shown.includes('literal') && alignedWords.length > 1 && (split.length - 1) / 2 === alignedWords.length
          if (!shown.length && !r.heading && !r.cue) return null
          return <div key={r.key} data-reading-line={r.line} className="workspace-reading-line" tabIndex={-1} data-stanza={i > 0 && r.line - rows[i - 1].line > 1}
            data-current={rehearsal && highlight && i === line} onClick={rehearsal ? () => setLine(i) : undefined}>
            {activeSettings.numbers && <span aria-hidden="true" className="workspace-reading-number">{r.line}</span>}
            {r.heading && <h4>{r.heading}</h4>}
            {r.cue && <small>{r.cue}</small>}
            {shown.map(k => k === 'literal' && aligned ? <div key={k} className="workspace-reading-gloss" aria-label={tr(labels.literal)}>
              {alignedWords.map((word, n) => <span key={n}><small lang={code}>{split[n * 2 + 1]}</small><span lang={lang}>{word}</span></span>)}
            </div> : <p key={k} data-layer={k} lang={k === 'lyrics' ? code : k === 'ipa' ? undefined : lang}>{r[k]}</p>)}
          </div>
        })}
      </article>
    </>}
    {!rehearsal && screen !== 'read' && <div className="workspace-reading-panel" data-unsaved-piece-workspace={sourceDirty || undefined}>
      {screen === 'recall' && <>
        <div className="workspace-reading-section-head"><h3>{tr('Memorize')}</h3>
          {!!original.length && <small><LineChart size={15} aria-hidden="true" /> {practiced}/{original.length} {tr('reviewed')} · {due} {tr('due')}</small>}
        </div>
        {original.length > 0 && <Recall key={piece.id + lang + (piece.lyrics || '')} p={piece} rows={original} workspace />}
      </>}
      {screen === 'sources' && <><h3>{tr('Sources & import')}</h3><Sources p={piece} onDirty={setSourceDirty} /></>}
      {screen === 'references' && <><h3>{tr('Pronunciation & references')}</h3>
        <PronunciationReferences p={piece} />
        <div className="dict-bar">
          {piece.ipaPdf && <><a className="inline" href={ipaPdf} target="_blank" rel="noopener noreferrer">{tr('Open IPA PDF')}</a>
            <a className="inline" href={ipaPdf + '&download=1'} download={piece.ipaPdf.name}>{tr('Download IPA PDF')}</a></>}
          {piece.ipaDrive && validDrive(piece.ipaDrive) && <a className="inline" href={piece.ipaDrive} target="_blank" rel="noopener noreferrer">{tr('IPA on Drive')}</a>}
          {piece.ipa && <button type="button" className="inline" onClick={async () => {
            try { await navigator.clipboard.writeText(piece.ipa!); toast('IPA copied') }
            catch { toast('Select the IPA text to copy it.') }
          }}>{tr('Copy IPA')}</button>}
        </div>
      </>}
      {screen === 'export' && <><h3>{tr('Export text')}</h3>
        {[3, 4, 5].map(n => <div key={n} className="dict-bar"><span>{n} {tr('columns')}</span>
          <div className="dict-nav"><button type="button" className="btn outline" disabled={exporting} onClick={() => void exportFile(n, true)}>Word</button>
            <button type="button" className="btn outline" disabled={exporting} onClick={() => void exportFile(n, false)}>{tr('Printable HTML')}</button></div>
        </div>)}
      </>}
      {screen === 'analysis' && <><h3>{tr('Analysis & interpretation')}</h3>{analysis.map(([k, label]) =>
        <div key={k}><h4>{tr(label)}</h4><p className="notes">{value(piece, k)}</p></div>)}</>}
    </div>}
  </section>
}
