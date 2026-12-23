'use client'

import { Continue, TeacherNotes, RoleProgress } from './studio-bridges'
import { Characters } from './character-lab'
import { Segmented } from './segmented'
import { Editor } from './editor'
import { Language, formatter, useText } from './locale'
import { SearchStudio, Roadmap } from './foundation'
import { linked, privateLink, recordPages } from './record-links'
import { Backup } from './backup'
import { CalendarDays as DateIcon, Award } from 'lucide-react'
import { withDates } from '@/lib/yearbook'
import { Achievements, MedalDetail, MilestoneEditor, UnlockNotice } from './achievements'
import { Yearbook, YearDesign, YearItem } from './yearbook'
import { Academy, ResourceEditor } from './academy'
import { lazy, Suspense } from 'react'
import { GraduationCap, Newspaper } from 'lucide-react'
import { Career, ApplicationEditor } from './career'
import { CVEditor } from './cv'
import { AppointmentEditor, ReminderWatch } from './calendar'
import { BriefcaseBusiness, PanelLeftClose, PanelLeftOpen, Search } from 'lucide-react'
import { CoverView } from './artwork'
import { Biography, VoiceEditor } from './biography'
import { Exercises, Stage, ExerciseEditor, RoutineEditor, StepPlayer } from './routines'
import { Feather, ListMusic, Theater } from 'lucide-react'
import { CharacterEditor } from './character-lab'
import {operaUrl} from '@/lib/opera'
import { OperaLab, OperaDetail, BookmarkDialog, OperaEditor } from './opera-lab'
import { DictionLibrary } from './diction-studio'
import { DictionView, DictionEditor } from './diction'
import { ModalHeader } from './context'
import { PieceWorkspace } from './piece-workspace'
import { ProgrammeForm } from './programmes'
import { useState, useRef, useEffect, useLayoutEffect, useMemo, useCallback, type MouseEvent } from 'react'
import {
  Landmark,
  LayoutGrid,
  BookOpen,
  BookOpenText,
  AudioLines,
  ChartNoAxesCombined,
  CalendarDays,
  LibraryBig,
  Menu,
  Play,
  Plus,
  ChevronRight,
  Piano,
  AudioWaveform,
  RefreshCw,
  Settings,
  Timer,
  TriangleAlert,
} from 'lucide-react'
import { initial, merge, readEntries, today, blankSession, uid, type Entry } from '@/lib/studio'
import { Context, pages, type Page, type Modal, type Clock } from './context'
import { Dashboard, StudioProgress } from './overview'
import { RecordingLibrary, ClipForm, Compare } from './recordings'
import {
  SettingsForm,
  DeleteDialog,
  SessionForm,
  DayForm,
  GoalForm,
  PieceForm,
  RangeForm,
} from './forms'
import { PracticeTimer, Metronome, PitchMonitor, PianoTool } from './tools'

const Journal = lazy(() => import('./sections').then(m => ({ default: m.Journal })))
const Repertoire = lazy(() => import('./sections').then(m => ({ default: m.Repertoire })))
const Progress = lazy(() => import('./sections').then(m => ({ default: m.Progress })))
const Planner = lazy(() => import('./sections').then(m => ({ default: m.Planner })))
const OperaWorld = lazy(() => import('./world').then(m => ({ default: m.OperaWorld })))

const tools = [
  ['Pitch monitor', 'pitch', AudioWaveform],
  ['Metronome', 'metronome', MetronomeIcon],
  ['Piano', 'piano', Piano],
  ['Diction', 'diction', BookOpenText],
] as const
function MetronomeIcon({ size }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d="M20 21H3L8 3h6l1.5 5m2.1 6L20 21M7 17h9m-5 0L21 4m-5 3 3 2" />
    </svg>
  )
}
function Brand() {
  return (
    <span className="brand">
      <img src="/favicon.svg" height="46" width="43" alt="" />
      VOCE
    </span>
  )
}
function Panel({ m }: { m: Modal }) {
  const { tr } = useText()
  switch (m.kind) {
    case 'editor':return <Editor manager={m.manager}/>
    case 'backup':
      return <Backup />
    case 'medal':
      return <MedalDetail id={m.id} />
    case 'milestone':
      return <MilestoneEditor initial={m.item} />
    case 'yearDesign':
      return <YearDesign initial={m.draft} />
    case 'yearItem':
      return <YearItem initial={m.draft} item={m.item} />
    case 'resource':
      return <ResourceEditor initial={m.item} mark={m.mark} lesson={m.lesson} />
    case 'application':
      return <ApplicationEditor initial={m.item} />
    case 'appointment':
      return <AppointmentEditor initial={m.item} />
    case 'cv':
      return <CVEditor initial={m.item} />
    case 'search':
      return <SearchStudio />
    case 'roadmap':
      return <Roadmap />
    case 'settings':
      return <SettingsForm maestro={m.maestro} />
    case 'voiceEntry':
      return <VoiceEditor initial={m.item} />
    case 'exercise':
      return <ExerciseEditor initial={m.item} />
    case 'routine':
      return <RoutineEditor initial={m.item} onSaved={m.onSaved} />
    case 'runSteps':
      return <StepPlayer routine={m.item} />
    case 'session':
      return <SessionForm initial={m.item} timed={m.timed} returnToPiece={m.returnToPiece} />
    case 'cover':
      return (
        <>
          <ModalHeader title={m.item.title} caption={tr('Cover')} />
          <CoverView work={m.item} />
        </>
      )
    case 'character':
      return <CharacterEditor initial={m.item} scene={m.scene} />
    case 'opera':
      return <OperaDetail key={m.id} id={m.id} />
    case 'operaEdit':
      return <OperaEditor id={m.id} />
    case 'bookmark':
      return <BookmarkDialog id={m.id} role={m.role} recording={m.recording} />
    case 'diction':
      return <DictionLibrary />
    case 'ipa':
      return <DictionView piece={m.item} />
    case 'ipa-edit':
      return <DictionEditor piece={m.item} />
    case 'piece':
      return <PieceForm initial={m.item} onAdded={m.onAdded} section={m.section} />
    case 'programme':
      return <ProgrammeForm initial={m.item} onSaved={m.onSaved} pieceId={m.pieceId} />
    case 'detail':
      return <PieceWorkspace key={m.item.id} initial={m.item} />
    case 'range':
      return <RangeForm />
    case 'day':
      return <DayForm initial={m.item} />
    case 'goal':
      return <GoalForm initial={m.item} />
    case 'delete':
      return <DeleteDialog item={m.item} />
    case 'timer':
      return <PracticeTimer />
    case 'piano':
      return <PianoTool />
    case 'pitch':
      return <PitchMonitor />
    case 'metronome':
      return <Metronome />
    case 'clip':
      return <ClipForm initial={m.item} piece={m.piece} session={m.session} phrase={m.phrase} />
    case 'compare':
      return <Compare first={m.a} second={m.b} />
  }
}
const guest:Entry={...readEntries(initial).profile,name:'My studio',voice:'Voice',week:[0,0,0,0,0,0,0],rangeUnset:true}
function pageFromHash():Page {
  if(location.hash==='#library')return 'Opera Lab'
  if(location.hash==='#practice')return 'Practice log'
  if(location.hash==='#home')return 'Overview'
  if (location.hash === '#characters' || location.hash.startsWith('#opera-lab/')) return 'Opera Lab'
  if (location.hash === '#calendar') return 'Planner'
  if (location.hash === '#vocal-studio') return 'Practice log'
  return pages.find((p) => p.toLowerCase().replaceAll(' ', '-') === location.hash.slice(1)) || 'Overview'
}
function pathFor(p: Page) {
  if (p === 'Planner') return '#calendar'
  if (p === 'Practice log') return '#practice'
  if(p==='Overview')return '#home'
  return '#' + p.toLowerCase().replaceAll(' ', '-')
}
export default function Studio({ initialDate }: { initialDate: string }) {
  const [recent,setRecent]=useState<string[]>([])
  const [owner,setOwner]=useState(false)
  const [entries, setEntries] = useState<Entry[]>([guest])
  const [page, setPage] = useState<Page>('Overview')
  const [now, setNow] = useState(initialDate)
  const [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const [collapsed, setCollapsed] = useState(false)
  const [menu, setMenu] = useState(false),
    [modals, setModals] = useState<Modal[]>([])
  const [clock, setClock] = useState<Clock | null>(null)
  const [msg, setMsg] = useState(''),
    toastId = useRef<ReturnType<typeof setTimeout> | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const menuButton = useRef<HTMLButtonElement>(null)
  const menuTrigger = useRef<HTMLButtonElement | null>(null)
  const rail = useRef<HTMLElement>(null)
  const main = useRef<HTMLElement>(null)
  const nestedFocus = useRef<{ target: HTMLElement | null; scroll: number }[]>([])
  const operaReturn = useRef<{
    from: string
    to: string
    top: number
    link: HTMLAnchorElement
    scrollRestoration: ScrollRestoration
  } | null>(null)
  const lastDepth = useRef(0)
  const [record, setRecord] = useState('')
  const wasMenu = useRef(false)
  const pageFocus = useRef(false)
  const lock = useRef(false),
    seq = useRef(0)
  const data = useMemo(() => readEntries(entries), [entries])
  const toast = useCallback((text: string) => {
    if (toastId.current) clearTimeout(toastId.current)
    setMsg(text)
    toastId.current = setTimeout(() => setMsg(''), 3900)
  }, [])
  const load = useCallback(async () => {
    if (lock.current) return
    const i = ++seq.current
    try {
      const r = await fetch('/api/studio', { cache: 'no-store' })
      if (!r.ok) throw Error('Sign in or reload to reconnect.')
      const rows: Entry[] = await r.json()
      if (seq.current !== i) return
      const editor=r.headers.get('X-Studio-Role')==='owner'
      setOwner(editor)
      const index = new Map((editor?initial:[guest]).map((r) => [r.kind + '/' + r.id, r]))
      rows.forEach((r) => index.set(r.kind + '/' + r.id, r))
      setEntries([...index.values()])
      setReady(true)
      setError('')
    } catch {
      if (i === seq.current) setError('Couldn’t sync your studio. Check your connection and try again.')
    }
  }, [])
  useEffect(() => {
    const restore=()=>{
    void load()
    try {
      setCollapsed(localStorage.getItem('voce-sidebar') === 'compact')
    } catch {}
    try {
      const c = sessionStorage.getItem('voce-active')
      if (c) setClock(JSON.parse(c))
    } catch {}
    updateTime()
    change()
    }
    function shortcut(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && !dialog.current?.open) {
        e.preventDefault()
        setMenu(false)
        setModals([{ kind: 'search' }])
      }
    }
    window.addEventListener('keydown', shortcut)
    function updateTime() {
      setNow(today())
    }
    const t = setInterval(updateTime, 30000)
    const change = (event?: HashChangeEvent) => {
      const returning = operaReturn.current
      const backToCatalogue = !!(event && returning && location.hash === returning.from &&
        new URL(event.oldURL).hash === returning.to)
      if (!backToCatalogue && returning) {
        history.scrollRestoration = returning.scrollRestoration
        operaReturn.current = null
      }
      const match = location.hash.match(/^#record\/([A-Za-z]+)\/([a-zA-Z0-9_-]{1,70})$/)
      if (match && Object.hasOwn(recordPages, match[1])) {
        setPage(recordPages[match[1]] || 'Overview')
        setRecord(match[1] + '/' + match[2])
        setMenu(false)
        return
      }
      setRecord('')
      setPage(pageFromHash())
      const opera = location.hash.match(/^#opera-lab\/([a-zA-Z0-9_-]+)$/)
      if (opera) setModals([{ kind: 'opera', id: opera[1] }])
      else setModals((old) => (old.length === 1 && old[0].kind === 'opera' ? [] : old))
      setMenu(false)
      if (!opera && !backToCatalogue) window.scrollTo(0, 0)
    }
    const frame=requestAnimationFrame(restore)
    const focus = () => {
      updateTime()
      if (!dialog.current?.open) load()
    }
    window.addEventListener('hashchange', change)
    window.addEventListener('focus', focus)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('keydown', shortcut)
      clearInterval(t)
      window.removeEventListener('hashchange', change)
      window.removeEventListener('focus', focus)
    }
  }, [load])
  useEffect(() => {
    if (!record || !ready) return
    const id=requestAnimationFrame(()=>{
    const target = linked(data, record)
    if (target) setModals([target])
    else {
      toast('This record is no longer available.')
      history.replaceState(null, '', pathFor(page))
    }
    setRecord('')
    })
    return ()=>cancelAnimationFrame(id)
  }, [record, ready, data, page, toast])
  useEffect(() => {
    if (!menu) return
    const desktop = window.matchMedia('(min-width:951px)')
    const dismiss = () => {
      if (desktop.matches) setMenu(false)
    }
    desktop.addEventListener('change', dismiss)
    return () => desktop.removeEventListener('change', dismiss)
  }, [menu])
  useEffect(() => {
    if (pageFocus.current) {
      main.current?.focus({ preventScroll: true })
      pageFocus.current = false
    }
  }, [page, menu])
  useEffect(() => {
    const d = dialog.current!
    if (modals.length) {
      document.querySelectorAll<HTMLMediaElement>('audio,video').forEach((player) => player.pause())
      const heading = d.querySelector<HTMLElement>('.panel:not([hidden]) .modal-head h2')
      if (heading) d.setAttribute('aria-labelledby', heading.id)
      else d.removeAttribute('aria-labelledby')
      if (!d.open) d.showModal()
      const back = lastDepth.current > modals.length ? nestedFocus.current.pop() : null
      d.scrollTop = back?.scroll || 0
      const next = back?.target?.isConnected ? back.target : heading || d
      next.focus({ preventScroll: true })
    } else if (d.open) {
      d.close()
      nestedFocus.current = []
      if (document.activeElement === document.body && menuButton.current?.offsetWidth)
        menuButton.current.focus({ preventScroll: true })
    }
    lastDepth.current = modals.length
    const focusMenu = menu ? requestAnimationFrame(() => {
      rail.current?.querySelector<HTMLButtonElement>('.aside-head > button')?.focus({ preventScroll: true })
    }) : null
    if (!menu && wasMenu.current && !modals.length && document.activeElement !== main.current)
      (menuTrigger.current || menuButton.current)?.focus({ preventScroll: true })
    wasMenu.current = menu
    document.body.style.overflow = modals.length || menu ? 'hidden' : ''
    const returning = operaReturn.current
    if (!modals.length && returning && location.hash === returning.from) {
      operaReturn.current = null
      history.scrollRestoration = returning.scrollRestoration
      if (returning.link.isConnected) returning.link.focus({ preventScroll: true })
      if (window.scrollY !== returning.top) window.scrollTo({ top: returning.top, behavior: 'instant' })
    }
    function esc(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenu(false)
      if (menu && e.key === 'Tab' && rail.current) {
        const nodes = Array.from(
          rail.current.querySelectorAll<HTMLElement>('a,button:not([disabled])'),
        ).filter((x) => x.offsetWidth > 0)
        const edge = e.shiftKey ? nodes[0] : nodes[nodes.length - 1]
        if (document.activeElement === edge) {
          e.preventDefault()
          ;(e.shiftKey ? nodes[nodes.length - 1] : nodes[0])?.focus()
        }
      }
    }
    window.addEventListener('keydown', esc)
    return () => {
      if (focusMenu !== null) cancelAnimationFrame(focusMenu)
      document.body.style.overflow = ''
      window.removeEventListener('keydown', esc)
    }
  }, [modals.length, menu])
  async function save(
    entry: Entry,
    remove = false,
    media?: Blob | import('@/lib/studio').Uploads | Record<string, File>,
  ) {
    if (lock.current) return false
    if (!ready) {
      toast('Waiting for your studio to connect. Try again shortly.')
      load()
      return false
    }
    entry = withDates(entry, data, now)
    lock.current = true
    seq.current++
    setBusy(true)
    try {
      const headers: Record<string, string> = { 'x-voce': 'studio' }
      let body: FormData | string
      let url = '/api/studio'
      if (media instanceof Blob) {
        url = '/api/audio'
        body = new FormData()
        body.append('clip', JSON.stringify(entry))
        body.append('file', media, 'take')
      } else if (media && Object.values(media).some(Boolean)) {
        url =
          entry.kind === 'character' || entry.kind === 'cv' || entry.kind === 'milestone'
            ? '/api/character'
            : '/api/score'
        body = new FormData()
        body.append('entry', JSON.stringify(entry))
        for (const [name, file] of Object.entries(media)) if (file) body.append(name, file, file.name)
      } else {
        headers['Content-Type'] = 'application/json'
        body = JSON.stringify({ entry, remove })
      }
      const r = await fetch(url, {
        method: 'POST',
        headers,
        body,
      })
      const result = (await r.json().catch(() => null)) as (Entry & { message?: string }) | null
      if (!r.ok || !result?.kind) {
        toast(tr(result?.message || 'Could not save your changes. Try again.'))
        return false
      }
      setEntries((old) => merge(old, result, remove))
      setError('')
      return true
    } catch {
      toast('Couldn’t save. Check your connection and try again.')
      return false
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  function changeClock(c: Clock | null) {
    setClock(c)
    try {
      if (c) sessionStorage.setItem('voce-active', JSON.stringify(c))
      else sessionStorage.removeItem('voce-active')
    } catch {}
  }
  function close() {
    if (dialog.current?.querySelector('.panel:not([hidden]) [data-transferring]')) {
      toast('Wait for the transfer to finish or cancel it.')
      return
    }
    if (lock.current) return
    if (
      dialog.current?.querySelector('.panel:not([hidden]) [data-unsaved-audio]') &&
      !window.confirm(tr('Discard this unsaved recording?'))
    )
      return
    if (
      dialog.current?.querySelector(
        '.panel:not([hidden]) :is([data-unsaved-piece-workspace],[data-unsaved-diction],[data-unsaved-opera],[data-unsaved-character],[data-unsaved-academy],[data-unsaved-career],[data-unsaved-vocal],[data-unsaved-year],[data-unsaved-settings])',
      ) &&
      !window.confirm(tr('Discard unsaved text changes?'))
    )
      return
    closeSaved()
  }
  function closeSaved() {
    if (modals.length === 1 && location.hash.startsWith('#record/'))
      history.replaceState(null, '', pathFor(page))
    if (modals.length === 1 && modals[0].kind === 'opera' && location.hash.startsWith('#opera-lab/'))
      history.replaceState(history.state, '', operaReturn.current?.from || '#opera-lab')
    setModals((s) => s.slice(0, -1))
  }
  function openOpera(event: MouseEvent<HTMLAnchorElement>, id: string) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
      event.altKey || event.shiftKey) return
    event.preventDefault()
    const link = event.currentTarget
    // Native fragment navigation can reset the viewport before hashchange runs.
    operaReturn.current = {
      from: location.hash,
      to: link.hash,
      top: window.scrollY,
      link,
      scrollRestoration: history.scrollRestoration,
    }
    history.scrollRestoration = 'manual'
    history.pushState(history.state, '', link.hash)
    open({ kind: 'opera', id })
  }
  function open(m: Modal) {
    const link=m.kind==='opera'?operaUrl(m.id):privateLink(m)
    if(link)setRecent(old=>[link,...old.filter(x=>x!==link)].slice(0,6))
    if (dialog.current?.open)
      nestedFocus.current.push({
        target: document.activeElement instanceof HTMLElement ? document.activeElement : null,
        scroll: dialog.current.scrollTop,
      })
    setMenu(false)
    setModals((s) => [...s, m])
  }
  function finish() {
    if (operaReturn.current) {
      history.scrollRestoration = operaReturn.current.scrollRestoration
      operaReturn.current = null
    }
    if (location.hash.startsWith('#record/')) history.replaceState(null, '', pathFor(page))
    setModals([])
    setMenu(false)
  }
  function go(p: Page) {
    if (lock.current) return
    finish()
    pageFocus.current = true
    if (page === p && !menu) {
      main.current?.focus({ preventScroll: true })
      pageFocus.current = false
    }
    setPage(p)
    if (location.hash !== pathFor(p)) location.hash = pathFor(p)
    window.scrollTo(0, 0)
  }
  function start(piece?: string) {
    const c = clock || { id: uid(), day: now, start: Date.now(), elapsed: 0, pieces: [] }
    if (piece && !c.pieces.includes(piece)) c.pieces = [...c.pieces, piece]
    changeClock({ ...c })
    setMenu(false)
    setModals([{ kind: 'timer' }])
  }
  const { profile } = data
  const locale = profile.locale || 'en'
  const { tr, fullDay } = useMemo(() => formatter(locale), [locale])
  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])
  const isVoice = ['Practice log','Recordings','Voice biography','Exercises','Before the Stage','Teacher notes','Role preparation'].includes(page)
  const isProgress=['Progress','Achievements','Artist Yearbook'].includes(page)
  const pageTitle = isVoice ? 'Practice' : isProgress ? 'Progress' :
    page==='Overview'?'Overview':page==='Planner'?'Calendar':page==='Courses'?'Academy':page==='Private CV'?'Career':page
  const scene = isVoice?'Vocal Studio':isProgress?(page==='Progress'?'Achievements':page):pageTitle
  useEffect(() => {
    document.title = tr(pageTitle) + ' · VOCE'
  }, [pageTitle, tr])
  // One moving highlight across all groups, in the scrollable body's coordinates.
  useLayoutEffect(() => {
    const body = rail.current?.querySelector<HTMLElement>('.aside-body')
    if (!body) return
    const active = body.querySelector<HTMLElement>('a[aria-current="page"]')
    if (!active) {
      body.style.removeProperty('--capsule-y')
      return
    }
    const position = () => body.style.setProperty('--capsule-y', active.offsetTop + 'px')
    position()
    const observer = new ResizeObserver(position)
    observer.observe(body)
    return () => observer.disconnect()
  }, [pageTitle, collapsed, menu, tr])
  function collapse() {
    try {
      localStorage.setItem('voce-sidebar', collapsed ? 'full' : 'compact')
    } catch {}
    setCollapsed(!collapsed)
  }
  const isHome = page === 'Overview'
  const initials = profile.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p.charAt(0))
    .join('')
    .toUpperCase()
  const info = msg && (
    <div className="toast" role="status">
      {tr(msg)}
    </div>
  )
  return (
    <Language.Provider value={locale}>
      <Context.Provider
        value={{
          data, owner,
          now,
          ready,
          refresh: load,
          dialogLink: privateLink(modals.at(-1)),
          busy,
          go,
          open,
          close,
          closeSaved,
          save,
          toast,
          start,
          clock,
          changeClock,
          finish,
        }}
      >
        <div
          className={'shell tenebris-edition tenebris-glass nocturne ' + (collapsed ? 'compact-rail' : '')}
          data-appearance={profile.appearance || 'obsidian'}
          data-reduce={!!profile.reducedMotion}
        >
          <a
            className="skip"
            href="#studio-main"
            hidden={menu}
            onClick={(e) => {
              e.preventDefault()
              main.current?.focus()
            }}
          >
            {tr('Skip to content')}
          </a>
          <header className="mobile-header" inert={menu}>
            <button
              className="iconbtn"
              ref={menuButton}
              aria-controls="studio-nav"
              aria-expanded={menu}
              aria-label={tr('Open menu')}
              onClick={e => { menuTrigger.current = e.currentTarget; setMenu(true) }}
            >
              <Menu />
            </button>
            <button aria-label={tr('Voce home')} onClick={() => go('Overview')}>
              <Brand />
            </button>
            <div className="mobile-controls">
              <button
                className="iconbtn"
                aria-label={tr('Search studio')}
                onClick={() => open({ kind: 'search' })}
              >
                <Search size={20} />
              </button>
              <button
                aria-label={tr('Settings')}
                className="avatar"
                onClick={() => open({ kind: 'settings' })}
              >
                {initials}
              </button>
            </div>
          </header>
          {menu && (
            <button
              tabIndex={-1}
              aria-label={tr('Close navigation')}
              className="scrim"
              onClick={() => setMenu(false)}
            />
          )}
          <aside ref={rail} id="studio-nav" className={menu ? 'open' : ''} aria-label={tr('Studio')}>
            <div className="aside-head">
              <button aria-label={tr('Voce home')} onClick={() => go('Overview')}>
                <Brand />
              </button>
              <button
                className="iconbtn fold"
                onClick={collapse}
                aria-expanded={!collapsed}
                aria-label={tr(collapsed ? 'Expand sidebar' : 'Collapse sidebar')}
              >
                {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
              </button>
            </div>
            <div className="aside-body">
              <button
                className="finder"
                title={tr('Search studio')}
                aria-label={tr('Search studio')}
                onClick={() => open({ kind: 'search' })}
              >
                <Search size={18} />
                <span>{tr('Search')}</span>
                <kbd>{tr('⌘ K')}</kbd>
              </button>
              <div className="tools-label">{tr('Studio')}</div>
              {([
 ['Studio',[
 ['Overview','Overview',LayoutGrid], ['Opera Lab','Opera Lab',Landmark],
 ['Repertoire','Repertoire',LibraryBig], ['Practice log','Practice',AudioLines],
 ['Academy','Academy',GraduationCap], ['Career','Career',BriefcaseBusiness],
 ['Planner','Calendar',CalendarDays], ['Progress','Progress',ChartNoAxesCombined],
 ['Opera World','Opera World',Newspaper],
 ]] ] as const).map(([group,items])=><div key={group} style={{display:'contents'}}>{group!=='Studio'&&<div className="tools-label">{tr(group)}</div>}<nav aria-label={tr(group)}>{items.map(([p, label, Icon]) => {
                  const active = pageTitle === label
                  return (
                    <a
                      key={p}
                      title={tr(String(label))}
                      aria-label={tr(String(label))}
                      aria-current={active ? 'page' : undefined}
                      className={active ? 'active' : ''}
                      href={pathFor(p)}
                      onClick={(e) => {
                        e.preventDefault()
                        go(p)
                      }}
                    >
                      <Icon size={18} />
                      <span>{tr(String(label))}</span>
                    </a>
                  )
                })}
              </nav></div>)}
              <div className="tools-label">{tr('Practice tools')}</div>
              <nav aria-label={tr('Practice tools')}>
                {tools.map(([title, kind, Icon]) => (
                  <button key={title} title={tr(title)} aria-label={tr(title)} onClick={() => open({ kind })}>
                    <Icon size={18} />
                    <span>{tr(title)}</span>
                  </button>
                ))}
              </nav>
            </div>
            <div className="aside-gap" />
            <div className="sidebar-bottom">
              <nav aria-label={tr('System')}>
                {owner&&<button onClick={()=>open({kind:'editor',manager:true})} title="Library Manager"><LibraryBig size={18}/><span>Library Manager</span></button>}
                {owner && <button className="maestro"  aria-label="Maestro" title="Maestro" onClick={()=>open({kind:'editor'})}>
                  <span aria-hidden className="maestro-mark">◐</span><span>Maestro</span>
                </button>}
                <button
                  aria-label={tr('Settings')}
                  title={tr('Settings')}
                  onClick={() => open({ kind: 'settings' })}
                >
                  <Settings size={18} />
                  <span>{tr('Settings')}</span>
                </button>
              </nav>
              <button
                aria-label={tr('My studio')}
                className="user"
                onClick={() => open({ kind: 'settings' })}
              >
                <span className="avatar">{initials}</span>
                <span className="profile">
                  <b>{profile.name}</b>
                  <small>{profile.voice}</small>
                </span>
                <ChevronRight size={16} />
              </button>
            </div>
          </aside>
          <main id="studio-main" ref={main} inert={menu} tabIndex={-1}>
            <div className="edition-strip">
              <div className="studio-path">
                <button onClick={() => go('Overview')}>{tr('Studio')}</button>
                <ChevronRight size={14} aria-hidden="true" />
                <b>{tr(pageTitle)}</b>
              </div>
              <div className="studio-utilities">
                <button onClick={() => go('Planner')} aria-label={tr('Calendar') + ' · ' + fullDay(now)}>
                  <DateIcon size={16} aria-hidden="true" />{fullDay(now)}
                </button>
                <button className="iconbtn" aria-label={tr('Settings')} onClick={() => open({ kind: 'settings' })}>
                  <Settings size={19} />
                </button>
              </div>
            </div>
            <div key={page} className={'banner ' + (isHome ? 'home' : 'inner')}>
              <div className="backdrop" data-section={isHome ? undefined : scene} />
              <div className="wrap">
                <div className="eyebrow date">{isHome ? tr('Personal Artist Studio') : fullDay(now)}</div>
                <h1>
                  {isHome ? (
                    <>
                      The art of<br />becoming<br /><em>an artist.</em>
                    </>
                  ) : (
                    tr(pageTitle)
                  )}
                </h1>
                {isHome && <p className="edition-intro">{tr('Shape your repertoire, rehearse with intent and see your progress.')}</p>}
                {isHome && (
                  <div className="hero-actions">
                    <button className="btn gold" onClick={() => start()}>
                      {clock ? <Timer /> : <Play className="fill" />}
                      {clock ? tr('Resume practice') : tr('Start practice')}
                    </button>
                    <button
                      className="btn outline"
                      onClick={() => open({ kind: 'session', item: blankSession(now) })}
                    >
                      <Plus />
                      {tr('Log session')}
                    </button>
                  </div>
                )}
              </div>
            </div>
            <div className="wrap content">
              {error && (
                <div role="alert" className="warning">
                  <TriangleAlert size={18} />
                  {tr(error)}
                  <button onClick={load} className="inline">
                    <RefreshCw size={15} />
                    {tr('Retry')}
                  </button>
                </div>
              )}
              {isHome && ready && <StudioProgress />}
              {isVoice && (
                <Segmented className="voice-tabs">
                  {(
                    [
                      ['Practice log', BookOpen],
                      ['Voice biography', Feather],
                      ['Teacher notes', BookOpen],['Role preparation', Theater],
                      ['Recordings', AudioLines],
                      ['Exercises', ListMusic],
                      ['Before the Stage', Theater],
                    ] as const
                  ).map(([p, Icon]) => (
                    <button key={p} aria-pressed={page === p} onClick={() => go(p)}>
                      <Icon size={17} />
                      {tr(p==='Practice log'?'Practice sessions':p==='Voice biography'?'Vocal journal':p)}
                    </button>
                  ))}
                </Segmented>
              )}
              {isProgress && <Segmented className="voice-tabs">{(['Progress','Achievements','Artist Yearbook'] as const).map(p=><button key={p} aria-pressed={page===p} onClick={()=>go(p)}>{tr(p==='Progress'?'Statistics':p)}</button>)}</Segmented>}
              <Suspense fallback={<div className="loading" role="status">{tr('Opening your studio…')}</div>}>
              {!ready ? (
                !error && (
                  <div className="loading" role="status">
                    {tr('Opening your studio…')}
                  </div>
                )
              ) : isHome ? (
                <Dashboard />
              ) : page === 'Teacher notes' ? <TeacherNotes/> : page==='Role preparation'? <Characters/> : page === 'Practice log' ? (
                <Journal />
              ) : page === 'Voice biography' ? (
                <Biography />
              ) : page === 'Exercises' ? (
                <Exercises />
              ) : page === 'Before the Stage' ? (
                <Stage />
              ) : page === 'Progress' ? (
                <><RoleProgress/><Progress /></>
              ) : page === 'Opera Lab' ? (
                <OperaLab openOpera={openOpera} />
              ) : page === 'Career' || page === 'Private CV' ? (
                <Career cv={page === 'Private CV'} />
              ) : page === 'Academy' || page === 'Courses' ? (
                <Academy courses={page === 'Courses'} key={page} />
              ) : page === 'Achievements' ? (
                <Achievements />
              ) : page === 'Artist Yearbook' ? (
                <Yearbook />
              ) : page === 'Opera World' ? (
                <OperaWorld />
              ) : page === 'Repertoire' ? (
                <Repertoire />
              ) : page === 'Recordings' ? (
                <RecordingLibrary />
              ) : (
                <Planner />
              )}
              </Suspense>
              {isHome && ready && <Continue recent={recent}/>}
              {isHome && <section className="edition-shortcuts">
              <header className="edition-section-heading"><h2>{tr('Your studio')}</h2></header>
              <div className="ten-cards">
                {(['Repertoire', 'Opera Lab', 'Academy', 'Career'] as const).map((page, i) =>
                  <button key={page} onClick={() => go(page)}>
                    <img alt="" src={`/tenebris/nocturne/art-${[1,3,6,7][i]}.webp`} />
                    <span>{tr(page)}</span>
                    <small>{tr(['Arias · Roles · Programs','Operas · Characters · Context','Study · Research · Sources','Auditions · Applications · Plans'][i])}</small>
                  </button>
                )}
              </div></section>}
            </div>
            <UnlockNotice quiet={!!modals.length} />
            <ReminderWatch quiet={modals.some((m) => m.kind === 'runSteps')} />
          </main>
          <nav className="nocturne-mobile-nav" aria-label={tr('Studio')} inert={menu}>
            {([['Overview','Overview',LayoutGrid],['Repertoire','Repertoire',LibraryBig],['Opera Lab','Opera Lab',Landmark],['Practice log','Practice',AudioLines]] as const).map(([p,label,Icon]) => (
              <a key={p} href={pathFor(p)} aria-current={pageTitle===label?'page':undefined}
                onClick={e=>{e.preventDefault();go(p)}}><Icon size={18}/><span>{tr(label)}</span></a>
            ))}
            <button aria-controls="studio-nav" aria-expanded={menu} aria-label={tr('Open menu')} onClick={e=>{menuTrigger.current=e.currentTarget;setMenu(true)}}><Menu size={18}/><span>{tr('More')}</span></button>
          </nav>
          {clock && !menu && !modals.length && (
            <button className="btn gold clock-float" onClick={() => start()}>
              <Timer />
              {tr('Practice')} {clock.start ? tr('in progress') : tr('paused')}
            </button>
          )}
          {!modals.length && info}
          <dialog
            ref={dialog}
            onCancel={(e) => {
              e.preventDefault()
              close()
            }}
            onClick={(e) => {
              if (e.target === dialog.current) {
                const r = dialog.current.getBoundingClientRect()
                if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
                  close()
              }
            }}
            aria-label={tr('Studio tools')}
          >
            {modals.map((m, i) => (
              <div className="panel" key={m.kind + i} hidden={i !== modals.length - 1}>
                <Panel m={m} />
              </div>
            ))}
            {modals.length > 0 && info}
          </dialog>
        </div>
      </Context.Provider>
    </Language.Provider>
  )
}
