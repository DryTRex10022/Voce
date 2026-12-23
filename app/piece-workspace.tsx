'use client'

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Archive, CalendarDays, Check, ChevronDown, ChevronUp, Copy, Download, Ellipsis, FileMusic, Link2, ListMusic, ListPlus, Pause, Pencil, Play, Trash2, X } from 'lucide-react'
import { blankSession, dayFor, stages, timecode, uid, type Piece } from '@/lib/studio'
import { newEvent } from '@/lib/career'
import { timeLabel } from '@/lib/catalogue'
import { coverSrc } from './artwork'
import { useStudio } from './context'
import { OperaConnections } from './opera-lab'
import { Backlinks } from './academy-links'
import { StudyDetail } from './piece-study'
import { clockMs } from './tools'
import { PieceWorkspaceScore } from './piece-workspace-score'
import { PieceWorkspaceText } from './piece-workspace-text'
import { PieceWorkspaceNotes } from './piece-workspace-notes'
import { PieceWorkspaceLog, PieceWorkspaceRecordings } from './piece-workspace-media'

const tabs = ['Text', 'Score', 'Notes', 'Recordings', 'Log'] as const
type Tab = typeof tabs[number]
type Tool = 'Lists' | 'More' | 'Preparation' | 'Checklist' | 'Piece details'
type ChecklistItem = NonNullable<NonNullable<Piece['pieceWorkspace']>['checklist']>[number]
const setupItems = [
  'Original text studied', 'Translation studied', 'IPA prepared', 'Musical analysis completed',
  'Notes and rhythms learned', 'Text memorized', 'Vocal difficulties addressed', 'Interpretation developed',
  'Rehearsed with pianist', 'Trial recording completed', 'Performance ready',
]
const storageKey = (piece: string, setting: string) => 'voce-piece-workspace-v1/' + piece + '/' + setting
function readSetting(piece: string, setting: string) {
  try { return window.localStorage.getItem(storageKey(piece, setting)) } catch { return null }
}
function writeSetting(piece: string, setting: string, value: string) {
  try { window.localStorage.setItem(storageKey(piece, setting), value) } catch {}
}
function pieceLabel(title: string, prefix: string) {
  return (prefix + title).slice(0, 150)
}
function exportPiece(piece: Piece) {
  const blob = new Blob([JSON.stringify({ version: 1, piece }, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = (piece.title.replace(/[^\p{L}\p{N}\s._-]/gu, '').trim() || 'piece') + '.json'
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
function Action({ children, onClick, danger, disabled }: { children: ReactNode; onClick: () => void; danger?: boolean; disabled?: boolean }) {
  return <button type="button" className={'pw-menu-action' + (danger ? ' pw-danger' : '')} onClick={onClick} disabled={disabled}>{children}</button>
}
function Checklist({ piece }: { piece: Piece }) {
  const { busy, save } = useStudio()
  const rows = piece.pieceWorkspace?.checklist ?? []
  const [label, setLabel] = useState('')
  const [edit, setEdit] = useState<ChecklistItem>()
  const persist = (checklist: ChecklistItem[]) => save({ ...piece, pieceWorkspace: { ...piece.pieceWorkspace, checklist } })
  function move(i: number, offset: number) {
    const next = [...rows]
    const [item] = next.splice(i, 1)
    next.splice(i + offset, 0, item)
    void persist(next)
  }
  return <div className="pw-checklist" data-unsaved-piece-workspace={label.trim() || edit ? '' : undefined}>
    {!!rows.length && <p className="pw-muted">{rows.filter(row => row.done).length} of {rows.length} complete</p>}
    {!rows.length && <Action disabled={busy} onClick={() => void persist(setupItems.map(title => ({ id: uid(), title, done: false })))}><ListPlus size={16}/> Use suggested checklist</Action>}
    <ul>
      {rows.map((row, i) => <li key={row.id}>
        <label><input disabled={busy} type="checkbox" checked={row.done} onChange={(e) => void persist(rows.map(item => item.id === row.id ? { ...item, done: e.currentTarget.checked } : item))}/><span>{row.title}</span></label>
        <div className="pw-check-tools">
          <button type="button" className="pw-icon" title="Move up" aria-label={'Move up: ' + row.title} disabled={busy || i === 0} onClick={() => move(i, -1)}><ChevronUp size={15}/></button>
          <button type="button" className="pw-icon" title="Move down" aria-label={'Move down: ' + row.title} disabled={busy || i === rows.length - 1} onClick={() => move(i, 1)}><ChevronDown size={15}/></button>
          <button type="button" className="pw-icon" title="Edit item" aria-label={'Edit ' + row.title} disabled={busy} onClick={() => setEdit(row)}><Pencil size={14}/></button>
          <button type="button" className="pw-icon pw-danger" title="Remove item" aria-label={'Remove ' + row.title} disabled={busy} onClick={() => void persist(rows.filter(item => item.id !== row.id))}><Trash2 size={14}/></button>
        </div>
      </li>)}
    </ul>
    <form className="pw-check-add" onSubmit={async (e) => {
      e.preventDefault()
      const title = (edit?.title ?? label).trim()
      if (!title) return
      if (await persist(edit ? rows.map(item => item.id === edit.id ? { ...item, title } : item) : [...rows, { id: uid(), done: false, title }])) {
        setEdit(undefined)
        setLabel('')
      }
    }}>
      <input maxLength={150} aria-label={edit ? 'Edit checklist item' : 'New checklist item'} placeholder="New checklist item" value={edit?.title ?? label} onChange={(e) => edit ? setEdit({ ...edit, title: e.currentTarget.value }) : setLabel(e.currentTarget.value)}/>
      <button type="submit" className="pw-quiet" disabled={busy || (!edit && rows.length >= 60) || !(edit?.title ?? label).trim()}>{edit ? 'Save' : 'Add'}</button>
      {edit && <button type="button" className="pw-quiet" onClick={() => setEdit(undefined)}>Cancel</button>}
    </form>
  </div>
}
function ListPicker({ piece }: { piece: Piece }) {
  const { data, busy, save, open, toast } = useStudio()
  const [query, setQuery] = useState('')
  return <>
    {data.programmes.length > 7 && <input className="pw-list-search" type="search" aria-label="Find a repertoire list" placeholder="Find a list" value={query} onChange={(e) => setQuery(e.currentTarget.value)}/>}
    <div className="pw-list-picker">
      {data.programmes.filter(x => x.title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).map(list => {
        const selected = list.pieces.includes(piece.id)
        return <label key={list.id} className="pw-list-option"><input type="checkbox" checked={selected} disabled={busy || (!selected && list.pieces.length >= 400)} onChange={async () => {
          if (await save({ ...list, pieces: selected ? list.pieces.filter(id => id !== piece.id) : [...list.pieces, piece.id] }))
            toast(selected ? 'Removed from list' : 'Added to list')
        }}/><span>{list.title}</span></label>
      })}
    </div>
    {!data.programmes.length && <p className="pw-muted">Use lists for concerts, exams, and auditions.</p>}
    <Action onClick={() => open({ kind: 'programme', pieceId: piece.id })}><ListPlus size={17}/> New list</Action>
  </>
}
function PracticeControl({ piece, begin }: { piece: Piece; begin: () => void }) {
  const { clock, changeClock, open, data } = useStudio()
  const associated = clock?.pieces.includes(piece.id)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!associated || !clock?.start) return
    const handle = window.setInterval(() => setTick(x => x + 1), 500)
    return () => window.clearInterval(handle)
  }, [clock?.start, associated])
  function finish() {
    if (!clock) return
    const elapsed = clockMs(clock)
    const plan = dayFor(clock.day, data)
    changeClock({ ...clock, elapsed, start: 0 })
    open({ kind: 'session', timed: true, returnToPiece: true, item: {
      ...blankSession(clock.day, Math.min(1440, Math.max(1, Math.round(elapsed / 60000)))),
      id: clock.id, pieces: clock.pieces, focus: piece.title,
      low: clock.range?.[0] ?? null, high: clock.range?.[1] ?? null,
      notes: plan.tasks.filter(t => t.done).map(t => t.title).join(' · '),
    } })
  }
  if (!clock || !associated) return <button className="pw-practice" onClick={begin}><Play size={16} aria-hidden="true"/> {clock ? 'Join practice' : 'Practice'}</button>
  return <div className="pw-clock" data-ticked={tick > 0 ? '' : undefined}>
    <span className="pw-clock-time" aria-label={clock.start ? 'Practice in progress' : 'Practice paused'}>{timecode(clockMs(clock) / 1000)}</span>
    <button className="pw-icon" type="button" title={clock.start ? 'Pause' : 'Resume'} aria-label={clock.start ? 'Pause practice' : 'Resume practice'} onClick={() => changeClock(clock.start ? { ...clock, elapsed: clockMs(clock), start: 0 } : { ...clock, start: Date.now() })}>
      {clock.start ? <Pause size={17}/> : <Play size={17}/>}
    </button>
    <button className="pw-quiet pw-finish" type="button" title="Finish & log" aria-label="Finish & log" onClick={finish}><Check size={17}/><span>Finish</span></button>
  </div>
}
export function PieceWorkspace({ initial }: { initial: Piece }) {
  const { data, busy, save, open, close, now, clock, changeClock, toast } = useStudio()
  const p = data.pieces.find(item => item.id === initial.id) || initial
  const root = useRef<HTMLDivElement>(null)
  const hero = useRef<HTMLElement>(null)
  const popover = useRef<HTMLDivElement>(null)
  const anchor = useRef<HTMLElement | null>(null)
  const [menu, setMenu] = useState<Tool | null>(null)
  const [manualLink, setManualLink] = useState('')
  const [imageError, setImageError] = useState('')
  const [rehearsal, setRehearsal] = useState(false)
  const [textJump, setTextJump] = useState<{line: number; nonce: number}>()
  const [scoreJump, setScoreJump] = useState<number>()
  const [compact, setCompact] = useState(false)
  const [tab, setTab] = useState<Tab>(() => {
    const stored = readSetting(p.id, 'tab')
    if (tabs.includes(stored as Tab)) return stored as Tab
    return (p.lyrics?.trim() || p.ipa?.trim()) ? 'Text' : (p.score || p.drive || p.links?.['External score'] || p.links?.forScore || p.scoreWorkspace?.editions?.length) ? 'Score' : 'Text'
  })
  const baseId = useId()
  const headingId = baseId + '-heading'
  const art = p.photo || p.cover !== undefined || p.autoArt ? coverSrc(p) : ''
  const firstLetters = (p.composer || p.title).split(/\s+/).slice(0, 2).map(word => word[0]).join('')
  const listCount = data.programmes.filter(list => list.pieces.includes(p.id)).length
  const checkDone = p.pieceWorkspace?.checklist?.filter(item => item.done).length ?? 0
  const longMeta = [p.work, p.pieceWorkspace?.metadata?.catalogueNumber].filter(Boolean).join(' · ')
  useEffect(() => {
    const dialog = root.current?.closest('dialog')
    if (!dialog) return
    writeSetting(p.id, 'tab', tab)
    const key = 'scroll/' + tab
    const saved = Number(readSetting(p.id, key)) || 0
    const pane = root.current?.querySelector<HTMLElement>('.pw-content')
    const scrollTarget = pane && saved > 0 ? Math.max(0, dialog.scrollTop + pane.getBoundingClientRect().top - dialog.getBoundingClientRect().top + saved - 104) : 0
    const frame = requestAnimationFrame(() => { if (dialog.open && !(tab === 'Text' && textJump) && !(tab === 'Score' && scoreJump)) dialog.scrollTop = scrollTarget })
    const record = () => {
      if (!root.current?.getClientRects().length || rehearsal) return
      const top = pane ? dialog.getBoundingClientRect().top - pane.getBoundingClientRect().top + 104 : 0
      writeSetting(p.id, key, String(Math.max(0, Math.round(top))))
    }
    dialog.addEventListener('scroll', record, { passive: true })
    return () => { cancelAnimationFrame(frame); dialog.removeEventListener('scroll', record) }
  }, [p.id, tab, rehearsal, scoreJump, textJump])
  useEffect(() => {
    const dialog = root.current?.closest('dialog')
    if (!dialog) return
    const update = () => {
      if (!hero.current?.getClientRects().length) return
      setCompact(hero.current.getBoundingClientRect().bottom <= dialog.getBoundingClientRect().top + 57)
    }
    dialog.addEventListener('scroll', update, { passive: true })
    return () => dialog.removeEventListener('scroll', update)
  }, [])
  useEffect(() => {
    if (!menu) return
    const check = (e: PointerEvent) => {
      if (!(e.target instanceof Element) || popover.current?.contains(e.target) || e.target.closest('[data-pw-trigger]')) return
      if (popover.current?.querySelector('[data-unsaved-piece-workspace]') && !window.confirm('Discard unsaved checklist changes?')) {
        e.preventDefault()
        return
      }
      setMenu(null)
    }
    const focus = requestAnimationFrame(() => popover.current?.focus({ preventScroll: true }))
    document.addEventListener('pointerdown', check)
    return () => { cancelAnimationFrame(focus); document.removeEventListener('pointerdown', check) }
  }, [menu])
  function toggleMenu(tool: Tool, target: HTMLElement) {
    if (menu && popover.current?.querySelector('[data-unsaved-piece-workspace]') && !window.confirm('Discard unsaved checklist changes?')) return
    anchor.current = target
    setManualLink('')
    setMenu(menu === tool ? null : tool)
  }
  function dismissMenu() {
    setMenu(null)
    requestAnimationFrame(() => (anchor.current?.isConnected ? anchor.current : root.current?.querySelector<HTMLElement>('.pw-close'))?.focus({ preventScroll: true }))
  }
  function pick(value: Tab) {
    if (tab === value) return true
    if (busy) return false
    if (root.current?.querySelector('[data-unsaved-piece-workspace]') && !window.confirm('Discard unsaved changes in this tab?')) return false
    setMenu(null)
    setTextJump(undefined)
    setScoreJump(undefined)
    setTab(value)
    return true
  }
  function handleKeys(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape' && (menu || rehearsal)) {
      if (e.defaultPrevented) return
      e.preventDefault()
      e.stopPropagation()
      if (menu) {
        if (!popover.current?.querySelector('[data-unsaved-piece-workspace]') || window.confirm('Discard unsaved checklist changes?')) dismissMenu()
      } else setRehearsal(false)
    }
    if (!menu && e.key.toLowerCase() === 'f' && !e.metaKey && !e.ctrlKey && !e.altKey &&
       !(e.target as HTMLElement).closest('input,textarea,select,[contenteditable=true],button')) {
      e.preventDefault()
      setRehearsal(v => !v)
    }
  }
  function begin() {
    const current = clock || { id: uid(), day: now, start: Date.now(), elapsed: 0, pieces: [] }
    if (!current.pieces.includes(p.id)) changeClock({ ...current, pieces: [...current.pieces, p.id] })
  }
  function event(category: 'Individual practice' | 'Performance' | 'Personal task') {
    const title = category === 'Individual practice' ? 'Practice · ' : category === 'Performance' ? 'Performance · ' : ''
    open({ kind: 'appointment', item: { ...newEvent(now), category, title: pieceLabel(p.title, title), pieces: [p.id] } })
  }
  async function copyLink() {
    const link = window.location.origin + window.location.pathname + '#record/piece/' + encodeURIComponent(p.id)
    try { await navigator.clipboard.writeText(link); dismissMenu(); toast('Private link copied') }
    catch { setManualLink(link) }
  }
  async function setStage(stage: string) {
    if (stage === p.stage) { dismissMenu(); return }
    if (stage === 'Performance ready' && !window.confirm('Mark this piece Performance ready?')) return
    const priorStage = stage === 'Archived' ? p.stage : undefined
    if (await save({ ...p, stage, pieceWorkspace: { ...p.pieceWorkspace, priorStage } })) {
      toast(stage === 'Archived' ? 'Piece archived' : 'Preparation status saved')
      dismissMenu()
    }
  }
  async function duplicate(clickTime: number) {
    if (!window.confirm('Create a separate copy of the metadata and text? Files, personal notes, recordings, lists and practice history will stay with the original.')) return
    const { composer, language, category, family, cover, work, role, composed, period, musicalKey, range, tessitura, seconds, lyrics, ipa, studyText, drive, ipaDrive, links, extraLinks } = p
    if (await save({
      kind: 'piece', rev: 0, id: uid(), title: p.title.slice(0, 141) + ' (copy)', stage: 'To learn',
      order: -clickTime, target: '', notes: '', composer, language, category, family, cover, work, role,
      composed, period, musicalKey, range, tessitura, seconds, lyrics, ipa, studyText, drive, ipaDrive, links, extraLinks,
      pieceWorkspace: { metadata: p.pieceWorkspace?.metadata },
    })) { toast('Piece duplicated'); dismissMenu() }
  }
  const cover = (tiny = false) => tiny ?
    <span className="pw-tiny-art" aria-hidden="true">{!art || imageError === art ? firstLetters : <img src={art} alt=""/>}</span> :
    !art || imageError === art ? <span className="pw-art" aria-label="No artwork">{firstLetters}</span> :
    <button className="pw-art" type="button" aria-label="View artwork" onClick={() => open({ kind: 'cover', item: p })}>
      <img src={art} alt="" onError={() => setImageError(art)}/>
    </button>
  const showCompact = compact || rehearsal
  return <div ref={root} className={'piece-workspace' + (rehearsal ? ' pw-rehearsal' : '')} onKeyDown={handleKeys} data-workspace-tab={tab}>
    <div className="pw-top">
      <div className="pw-top-inner">
        <div className="pw-top-label">{showCompact ? <>{cover(true)}<span className="pw-short-title">{p.title}</span></> : <><img src="/favicon.svg" alt="" className="pw-halo"/><span>Repertoire</span></>}</div>
        {showCompact && <PracticeControl piece={p} begin={begin}/>}
        {!showCompact && <button className="pw-quiet pw-lists-button" type="button" data-pw-trigger="" aria-label={'Lists' + (listCount ? ' · ' + listCount : '')} aria-expanded={menu === 'Lists'} onClick={(e) => toggleMenu('Lists', e.currentTarget)}>
          <ListMusic size={17}/><span>Lists{listCount ? ' · ' + listCount : ''}</span>
        </button>}
        {!rehearsal && <button className="pw-icon" data-pw-trigger="" type="button" title="More options" aria-label="More options" aria-expanded={menu === 'More'} onClick={(e) => toggleMenu('More', e.currentTarget)}><Ellipsis size={22}/></button>}
        {(!rehearsal || tab === 'Score') && <button className="pw-icon pw-close" type="button" aria-label={rehearsal ? 'Exit rehearsal' : 'Close piece'} title={rehearsal ? 'Exit rehearsal' : 'Close piece'} onClick={() => rehearsal ? setRehearsal(false) : close()}><X size={20}/></button>}
      </div>
      {menu && <div className={'pw-popover' + (menu === 'Checklist' || menu === 'Piece details' ? ' pw-popover-wide' : '')} ref={popover} role="dialog" aria-modal="false" aria-labelledby={baseId + '-menu'} tabIndex={-1}>
        <div className="pw-popover-head"><h3 id={baseId + '-menu'}>{menu === 'More' ? 'Piece options' : menu}</h3><button className="pw-icon" type="button" aria-label="Close options" onClick={() => {
          if (!popover.current?.querySelector('[data-unsaved-piece-workspace]') || window.confirm('Discard unsaved checklist changes?')) dismissMenu()
        }}><X size={16}/></button></div>
        {menu === 'Lists' && <ListPicker piece={p}/>}
        {menu === 'Preparation' && <>
          <div className="pw-stage-picks" role="group" aria-label="Preparation stage">
            {stages.map(stage => <button key={stage} type="button" className="pw-menu-action" aria-pressed={p.stage === stage} disabled={busy} onClick={() => void setStage(stage)}>{p.stage === stage && <Check size={15}/>} {stage}</button>)}
          </div>
          <hr/><Action onClick={() => setMenu('Checklist')}><ListPlus size={16}/> Preparation checklist{checkDone ? ' · ' + checkDone : ''}</Action>
        </>}
        {menu === 'Checklist' && <Checklist piece={p}/>}
        {menu === 'Piece details' && <div className="pw-context-info"><StudyDetail p={p} showNotes={false}/><OperaConnections piece={p}/><Backlinks target={{ kind: 'piece', id: p.id }}/></div>}
        {menu === 'More' && <>
          <Action onClick={() => open({ kind: 'piece', item: p })}><Pencil size={16}/> Edit piece</Action>
          <Action onClick={() => open({ kind: 'piece', item: p, section: 'artwork' })}>Change artwork</Action>
          <Action onClick={() => setMenu('Piece details')}>Piece details & connections</Action>
          <Action onClick={() => setMenu('Lists')}><ListMusic size={16}/> Manage lists</Action>
          <Action onClick={() => setMenu('Checklist')}>Preparation checklist</Action>
          <hr/>
          <Action onClick={() => event('Personal task')}><CalendarDays size={16}/> Add to calendar</Action>
          <Action onClick={() => event('Performance')}>Add to performance</Action>
          <Action onClick={() => event('Individual practice')}>Schedule practice</Action>
          <Action onClick={() => void copyLink()}><Link2 size={16}/> Copy private link</Action>
          {manualLink && <input aria-label="Private link" value={manualLink} readOnly onFocus={(e) => e.currentTarget.select()}/>}
          <hr/>
          <Action onClick={() => exportPiece(p)}><Download size={16}/> Export piece metadata</Action>
          <Action disabled={busy} onClick={() => void duplicate(performance.timeOrigin + performance.now())}><Copy size={16}/> Duplicate metadata and text</Action>
          <Action disabled={busy} onClick={() => void setStage(p.stage === 'Archived' ? p.pieceWorkspace?.priorStage || 'In study' : 'Archived')}><Archive size={16}/> {p.stage === 'Archived' ? 'Restore from archive' : 'Archive piece'}</Action>
          <hr/>
          <Action danger onClick={() => open({ kind: 'delete', item: p })}><Trash2 size={16}/> Delete piece</Action>
        </>}
      </div>}
    </div>
    <div className="pw-inner">
      <header ref={hero} className="pw-hero modal-head" inert={rehearsal}>
        {cover()}
        <div className="pw-identity">
          {p.composer && <p className="pw-composer">{p.composer}</p>}
          <h2 id={headingId} tabIndex={-1}>{p.title}</h2>
          {longMeta && <p className="pw-work">{longMeta}</p>}
          <div className="pw-meta">
            <button type="button" className="pw-stage" data-pw-trigger="" aria-expanded={menu === 'Preparation'} onClick={(e) => toggleMenu('Preparation', e.currentTarget)}><span aria-hidden="true"/> {p.stage || 'Set status'}</button>
            {[p.language, p.category, p.seconds ? timeLabel(p.seconds) : ''].filter(Boolean).map((text, i) => <span className="pw-meta-text" key={text + i}>{text}</span>)}
          </div>
        </div>
        <div className="pw-hero-action">
          <PracticeControl piece={p} begin={begin}/>
        </div>
      </header>
      <nav className="pw-tabs" aria-label="Piece workspace">
        <div role="tablist">
          {tabs.filter(value => !rehearsal || value === 'Text' || value === 'Score').map((value, i, shown) => <button
            key={value} type="button" id={baseId + '-' + value} role="tab" aria-selected={value === tab}
            aria-controls={baseId + '-panel-' + value} tabIndex={value === tab ? 0 : -1}
            onClick={() => pick(value)}
            onKeyDown={(e) => {
              const next = e.key === 'Home' ? 0 : e.key === 'End' ? shown.length - 1 : e.key === 'ArrowRight' ? (i + 1) % shown.length : e.key === 'ArrowLeft' ? (i + shown.length - 1) % shown.length : -1
              if (next < 0) return
              e.preventDefault()
              if (pick(shown[next])) document.getElementById(baseId + '-' + shown[next])?.focus({ preventScroll: true })
            }}>{value}</button>)}
        </div>
      </nav>
      {!rehearsal && !p.lyrics?.trim() && !p.ipa?.trim() && !p.score && !p.drive && !p.links?.['External score'] && !p.scoreWorkspace?.editions?.length && tab === 'Text' && <div className="pw-setup"><button className="pw-quiet" type="button" onClick={() => pick('Score')}><FileMusic size={17}/> Go to score</button></div>}
      <section className="pw-content" key={tab} role="tabpanel" id={baseId + '-panel-' + tab} aria-labelledby={baseId + '-' + tab}>
        {tab === 'Text' && <PieceWorkspaceText piece={p} rehearsal={rehearsal} setRehearsal={setRehearsal} jumpLine={textJump}/>}
        {tab === 'Score' && <PieceWorkspaceScore piece={p} openAt={scoreJump}/>}
        {tab === 'Notes' && <PieceWorkspaceNotes piece={p} openReference={({ tab: target, number }) => {
          if (!pick(target)) return
          if (target === 'Text') setTextJump({ line: number, nonce: Date.now() })
          if (target === 'Score') setScoreJump(number)
        }}/>}
        {tab === 'Recordings' && <PieceWorkspaceRecordings piece={p}/>}
        {tab === 'Log' && <PieceWorkspaceLog piece={p} onPractice={begin}/>}
      </section>
    </div>
  </div>
}
