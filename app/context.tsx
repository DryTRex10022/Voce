'use client'
import { useText } from './locale'
import { createContext, useContext, useState, useId, type ReactNode } from 'react'
import { Link2, X, LoaderCircle, ChevronDown, Trash2 } from 'lucide-react'
import type { Data, Entry, Session, Piece, Clip, Day, Goal, Programme } from '@/lib/studio'
export const pages = [
  'Overview', 'Teacher notes', 'Role preparation',
  'Practice log',
  'Voice biography',
  'Exercises',
  'Before the Stage',
  'Progress',
  'Repertoire',
  'Recordings',
  'Opera Lab',
  'Planner',
  'Career',
  'Private CV',
  'Academy',
  'Courses',
  'Opera World',
  'Achievements',
  'Artist Yearbook',
] as const
export type Page = (typeof pages)[number]
export type Modal =
  | { kind: 'backup' }
  | { kind: 'medal'; id: string }
  | { kind: 'milestone'; item: import('@/lib/studio').Milestone }
  | { kind: 'yearDesign'; draft: import('@/lib/studio').YearDraft }
  | { kind: 'yearItem'; draft: import('@/lib/studio').YearDraft; item: import('@/lib/studio').BookItem }
  | { kind: 'resource'; item: import('@/lib/studio').Resource; mark?: string; lesson?: string }
  | { kind: 'application'; item: import('@/lib/studio').Application }
  | { kind: 'appointment'; item: import('@/lib/studio').Appointment }
  | { kind: 'cv'; item: import('@/lib/studio').CV }
  | { kind: 'voiceEntry'; item: import('@/lib/studio').VoiceEntry }
  | { kind: 'exercise'; item: import('@/lib/studio').Exercise }
  | { kind: 'routine'; item: import('@/lib/studio').Routine; onSaved?: (id: string) => void }
  | { kind: 'runSteps'; item: import('@/lib/studio').Routine }
  | { kind: 'character'; item: import('@/lib/studio').Character; scene?: string }
  | { kind:'editor'; manager?:boolean }
  | { kind: 'opera'; id: string }
  | { kind: 'operaEdit'; id?: string }
  | { kind: 'bookmark'; id: string; role?: string; recording?: string }
  | { kind: 'search' | 'roadmap' | 'diction' }
  | { kind: 'session'; item: Session; timed?: boolean; returnToPiece?: boolean }
  | { kind: 'piece'; item?: Piece; section?: 'artwork' | 'score'; onAdded?: (id: string) => void }
  | { kind: 'programme'; item?: Programme; onSaved?: (id: string) => void; pieceId?: string }
  | { kind: 'detail'; item: Piece }
  | { kind: 'cover'; item: Piece | Programme }
  | { kind: 'ipa' | 'ipa-edit'; item: Piece }
  | { kind: 'clip'; item?: Clip; piece?: string; session?: string; phrase?: { key: string; text: string } }
  | { kind: 'compare'; a?: string; b?: string }
  | { kind: 'day'; item: Day }
  | { kind: 'goal'; item?: Goal }
  | { kind: 'delete'; item: Entry }
  | { kind: 'settings'; maestro?: boolean }
  | { kind: 'timer' | 'piano' | 'metronome' | 'pitch' | 'range' }
export type Clock = {
  range?: number[]
  start: number
  elapsed: number
  id: string
  day: string
  pieces: string[]
}
export type Store = {
  owner:boolean
  data: Data
  now: string
  dialogLink?: string
  ready: boolean
  refresh: () => Promise<void>
  busy: boolean
  go: (page: Page) => void
  open: (m: Modal) => void
  close: () => void
  closeSaved: () => void
  save: (
    entry: Entry,
    remove?: boolean,
    media?: Blob | import('@/lib/studio').Uploads | Record<string, File>,
  ) => Promise<boolean>
  toast: (s: string) => void
  start: (piece?: string) => void
  clock: Clock | null
  changeClock: (c: Clock | null) => void
  finish: () => void
}
export const Context = createContext<Store>(null!)
export const useStudio = () => useContext(Context)
export function Select({
  value,
  onChange,
  label,
  options,
  small = false,
  literal = false,
}: {
  value: string
  onChange: (value: string) => void
  label: string
  options: (string | [string, string])[]
  small?: boolean
  literal?: boolean
}) {
  const { tr } = useText()

  return (
    <span className={'select ' + (small ? 'compact' : '')}>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => {
          const [key, label] = typeof o === 'string' ? [o, o] : o
          return (
            <option value={key} key={key}>
              {literal ? label : tr(label)}
            </option>
          )
        })}
      </select>
      <ChevronDown size={15} />
    </span>
  )
}
export function Field({
  title,
  children,
  wide = false,
}: {
  title: string
  children: ReactNode
  wide?: boolean
}) {
  return (
    <label className={wide ? 'field wide' : 'field'}>
      <span>{title}</span>
      {children}
    </label>
  )
}
export function ModalHeader({ title, caption }: { title: string; caption?: string }) {
  const { tr } = useText()

  const { close, toast, dialogLink } = useStudio()
  const headingId = useId()
  const [url, setUrl] = useState('')
  async function copy() {
    const link = location.origin + location.pathname + dialogLink
    try {
      await navigator.clipboard.writeText(link)
      toast('Private link copied')
    } catch {
      setUrl(link)
    }
  }
  return (
    <div className="modal-head">
      <div>
        {caption && <span className="eyebrow">{caption}</span>}
        <h2 id={headingId} tabIndex={-1}>
          {title}
        </h2>
        {url && (
          <input
            autoFocus
            aria-label={tr('Private link')}
            readOnly
            value={url}
            onFocus={(e) => e.target.select()}
          />
        )}
      </div>
      {dialogLink && (
        <button
          type="button"
          className="iconbtn private-link"
          onClick={copy}
          title={tr('Copy private link')}
          aria-label={tr('Copy private link')}
        >
          <Link2 size={18} />
        </button>
      )}
      <button type="button" className="iconbtn" aria-label={tr('Close dialog')} onClick={close}>
        <X size={21} />
      </button>
    </div>
  )
}
export function Actions({ name, remove, children }: { name: string; remove?: Entry; children?: ReactNode }) {
  const { tr } = useText()

  const { busy, open, close } = useStudio()
  return (
    <div className="actions">
      {remove && (
        <button
          type="button"
          className="iconbtn delete"
          onClick={() => open({ kind: 'delete', item: remove })}
          aria-label={tr('Delete')}
        >
          <Trash2 size={18} />
        </button>
      )}
      {children}
      <span className="grow" />
      <button type="button" className="btn quiet" onClick={close}>
        {tr('Cancel')}
      </button>
      <button type="submit" className="btn gold" disabled={busy}>
        {busy && <LoaderCircle className="spin" size={16} />}
        {name}
      </button>
    </div>
  )
}
export function Empty({
  major = false,
  icon,
  heading,
  children,
}: {
  icon: ReactNode
  major?: boolean
  heading: string
  children?: ReactNode
}) {
  return (
    <div className="empty">
      <div className="empty-icon">{icon}</div>
      {major ? <h2>{heading}</h2> : <h3>{heading}</h3>}
      {children}
    </div>
  )
}
