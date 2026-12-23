'use client'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Download,
  FolderOpen,
  HardDriveDownload,
  LoaderCircle,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react'
import { recordTitle, rowId, type BackupRow } from '@/lib/backup'
import { prepareBackup, reviewFile, restore, TransferError, type Review } from '@/lib/backup-client'
import { useProtect } from './biography'
import { useStudio, ModalHeader } from './context'
import { useText } from './locale'
const kinds: Record<string, string> = {
  profile: 'Settings',
  piece: 'Repertoire',
  programme: 'Lists',
  clip: 'Recordings',
  day: 'Calendar',
  session: 'Vocal Studio',
  goal: 'Goals',
  voiceEntry: 'Voice biography',
  routine: 'Routines',
  exercise: 'Exercises',
  operaStudy: 'Opera Lab',
  studyList: 'Opera Lab',
  character: 'Characters',
  actingTemplate: 'Characters',
  cv: 'Private CV',
  resource: 'Academy',
  reader: 'Opera World',
  application: 'Career',
  appointment: 'Calendar',
  milestone: 'Milestones',
  yearDraft: 'Artist Yearbook',
  yearEdition: 'Archived edition',
}
function RecordList({
  rows,
  selected,
  toggle,
}: {
  rows: BackupRow[]
  selected?: Set<string>
  toggle?: (id: string) => void
}) {
  const { tr } = useText()
  return (
    <div className="vault-records">
      {rows.map(({ entry: e }) => {
        const id = rowId(e)
        const name = (
          <span>
            <b>{recordTitle(e)}</b>
            <small>
              {tr(kinds[e.kind] || e.kind)} · {tr('Version')} {e.rev}
            </small>
          </span>
        )
        return toggle ? (
          <label key={id}>
            <input type="checkbox" checked={selected?.has(id)} onChange={() => toggle(id)} />
            {name}
          </label>
        ) : (
          <div key={id}>{name}</div>
        )
      })}
    </div>
  )
}
export function Backup() {
  const { tr, locale } = useText()
  const { now, closeSaved, refresh } = useStudio()
  const [made, setMade] = useState<Awaited<ReturnType<typeof prepareBackup>> | null>(null)
  const [review, setReview] = useState<Review | null>(null)
  const [url, setUrl] = useState('')
  const [checked, select] = useState<Set<string>>(new Set())
  const [agreed, agree] = useState(false)
  const [error, fail] = useState('')
  const [job, busy] = useState(''),
    [progress, advance] = useState([0, 0])
  const [done, finish] = useState<number | null>(null)
  const controller = useRef<AbortController | null>(null)
  const picker = useRef<HTMLInputElement>(null)
  const section = useRef<HTMLDivElement>(null)

  const count = checked.size + (review?.plan.missing.length || 0)
  const repairs = review?.repair.length || 0
  useProtect(!!job)
  useEffect(() => () => controller.current?.abort(), [])
  useEffect(() => {
    const blob=made?.blob
    const link=blob ? URL.createObjectURL(blob) : ''
    const frame=requestAnimationFrame(()=>setUrl(link))
    return ()=>{cancelAnimationFrame(frame);if(link)URL.revokeObjectURL(link)}
  }, [made])
  useEffect(() => {
    if (job || done !== null || review || error || made) {
      section.current?.scrollIntoView({ block: 'start' })
      section.current?.focus({ preventScroll: true })
    }
  }, [job, done, review, error, made])
  function reset() {
    setMade(null)
    setUrl('')
    setReview(null)
    finish(null)
    fail('')
    select(new Set())
    agree(false)
  }
  async function run(action: 'create' | 'review' | 'restore', file?: Blob) {
    if (controller.current) return
    const c = new AbortController()
    controller.current = c
    advance([0, 0])
    fail('')
    const report = (i: number, n: number) => advance([i, n])
    try {
      if (action === 'restore' && review) {
        busy('Restoring studio…')
        const rows = [
          ...review.plan.missing,
          ...review.plan.changed.filter((r) => checked.has(rowId(r.entry))),
        ]
        await restore(review, rows, report)
        finish(rows.length)
      } else if (action === 'review' && file) {
        reset()
        busy('Checking backup…')
        const data = await reviewFile(file, c.signal, report)
        if (!c.signal.aborted) setReview(data)
      } else {
        reset()
        busy('Preparing backup…')
        const data = await prepareBackup(c.signal, report)
        if (!c.signal.aborted) setMade(data)
      }
    } catch (e) {
      if (!c.signal.aborted) {
        fail(
          e instanceof TransferError
            ? e.message
            : action === 'restore'
              ? 'Restore stopped. Review the current records and try again.'
              : 'Could not reach your studio. Check your connection and try again.',
        )
        if (action === 'restore') setReview(null)
      }
    } finally {
      if (action === 'restore') await refresh()
      controller.current = null
      busy('')
    }
  }
  const display = (n: number, u: string) => n.toLocaleString(locale) + ' ' + tr(u)
  return (
    <div data-transferring={job || undefined}>
      <ModalHeader title={tr('Backup & restore')} caption={tr('Private · Only you')} />
      <div className="vault" tabIndex={-1} ref={section}>
        {job ? (
          <div className="vault-state" role="status">
            <LoaderCircle className="spin" size={26} />
            <h3>{tr(job)}</h3>
            {!!progress[1] && (
              <>
                <progress aria-label={tr(job)} value={progress[0]} max={progress[1]} />
                <small>
                  {progress[0]} / {progress[1]}
                </small>
              </>
            )}
            {job !== 'Restoring studio…' ? (
              <button className="btn outline" onClick={() => controller.current?.abort()}>
                {tr('Cancel')}
              </button>
            ) : (
              <p>{tr('Keep VOCE open until this finishes.')}</p>
            )}
          </div>
        ) : done !== null ? (
          <div className="vault-state" role="status">
            <ShieldCheck size={30} />
            <h3>{tr('Restore complete')}</h3>
            <span>
              {tr('Records restored')} · {done}
            </span>
            {!!repairs && (
              <small>
                {tr('Files repaired')} · {repairs}
              </small>
            )}
            <button className="btn gold" onClick={closeSaved}>
              <Check />
              {tr('Done')}
            </button>
          </div>
        ) : made ? (
          <div className="vault-state">
            <ShieldCheck size={30} />
            <h3>{tr('Backup ready')}</h3>
            <span>
              {tr('Records')} · {made.count} &nbsp; {tr('Files')} · {made.files} &nbsp; {tr('Revisions')} ·{' '}
              {made.versions}
            </span>
            <p>{tr('Save this file somewhere private. Anyone with the file can read its contents.')}</p>
            {url && (
              <a href={url} download={'VOCE-' + now + '.voce'} className="btn gold">
                <Download />
                {tr('Save backup')} ·{' '}
                {made.blob.size < 1048576
                  ? display(Math.ceil(made.blob.size / 1024), 'KB')
                  : display(Math.round(made.blob.size / 104857.6) / 10, 'MB')}
              </a>
            )}
            <button className="inline" onClick={() => run('review', made.blob)}>
              {tr('Check this backup')}
              <ChevronRight size={15} />
            </button>
            <button className="inline" onClick={reset}>
              <ArrowLeft size={14} />
              {tr('Back')}
            </button>
          </div>
        ) : review ? (
          <div className="vault-review">
            <span className="eyebrow">{tr('Restore preview')}</span>
            <h3>
              {review.bundle.legacy
                ? tr('Studio data JSON')
                : new Date(review.bundle.created).toLocaleString(locale, {
                    dateStyle: 'long',
                    timeStyle: 'short',
                  })}
            </h3>
            <p>
              {tr('Nothing has been written. Current records are kept unless you choose a version below.')}
            </p>
            {review.bundle.legacy && (
              <p className="vault-info">
                {tr(
                  'Older JSON exports have no files or history. Records that need attachments are skipped.',
                )}
              </p>
            )}
            <div className="vault-stats">
              {[
                [tr('To add'), review.plan.missing.length],
                [tr('Unchanged'), review.plan.unchanged],
                [tr('Different'), review.plan.changed.length],
                [tr('Skipped'), review.plan.protectedCount],
              ].map(([label, n]) => (
                <span key={label}>
                  <strong>{n}</strong>
                  {label}
                </span>
              ))}
            </div>
            <small>
              {tr('Verified files')} · {review.bundle.files.size} &nbsp; {tr('Files to repair')} · {repairs}
            </small>
            {!!review.plan.missing.length && (
              <details>
                <summary>{tr('Records to add')}</summary>
                <RecordList rows={review.plan.missing} />
              </details>
            )}
            {!!review.plan.changed.length && (
              <details open>
                <summary>{tr('Choose records to replace')}</summary>
                <p>
                  {tr(
                    'Only select a record if you want its backup version to replace the current one. Existing CV and character histories are kept.',
                  )}
                </p>
                <RecordList
                  rows={review.plan.changed}
                  selected={checked}
                  toggle={(id) => {
                    const next = new Set(checked)
                    if (next.has(id)) next.delete(id)
                    else next.add(id)
                    select(next)
                    agree(false)
                  }}
                />
              </details>
            )}
            {count + repairs > 0 ? (
              <>
                <label className="vault-confirm">
                  <input type="checkbox" checked={agreed} onChange={(e) => agree(e.target.checked)} />
                  <span>
                    {tr(
                      checked.size
                        ? 'I confirm the selected replacements and additions.'
                        : 'I want to restore the missing records and files.',
                    )}
                  </span>
                </label>
                <div className="cr-flex">
                  <button className="btn outline" onClick={reset}>
                    {tr('Cancel')}
                  </button>
                  <button disabled={!agreed} className="btn gold" onClick={() => run('restore')}>
                    <HardDriveDownload />
                    {tr('Restore')} · {count || repairs}
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="vault-info">{tr('There is nothing to restore with this selection.')}</p>
                <button className="btn outline" onClick={reset}>
                  {tr('Back')}
                </button>
              </>
            )}
          </div>
        ) : (
          <>
            {error && (
              <div role="alert" className="vault-error">
                <TriangleAlert size={20} />
                <span>{tr(error)}</span>
              </div>
            )}
            <div className="vault-actions">
              <section>
                <HardDriveDownload size={25} />
                <h3>{tr('Full backup')}</h3>
                <p>
                  {tr(
                    'Save your studio records, scores, recordings, photos, documents and earlier character and CV versions in one .voce file.',
                  )}
                </p>
                <button type="button" className="btn gold" onClick={() => run('create')}>
                  <Download />
                  {tr('Create backup')}
                </button>
              </section>
              <section>
                <FolderOpen size={25} />
                <h3>{tr('Restore from a file')}</h3>
                <p>
                  {tr(
                    'Check a .voce backup or an older studio JSON file. Review any differences before saving changes.',
                  )}
                </p>
                <input
                  hidden
                  ref={picker}
                  type="file"
                  aria-label={tr('Choose backup')}
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ''
                    if (file) run('review', file)
                  }}
                />
                <button type="button" className="btn outline" onClick={() => picker.current?.click()}>
                  <FolderOpen />
                  {tr('Choose backup')}
                </button>
              </section>
            </div>
            <p className="vault-note">
              {tr(
                'External links stay links. Device preferences and unsaved work are excluded. Backups are unencrypted.',
              )}
            </p>
            <button className="inline" onClick={closeSaved}>
              <ArrowLeft size={15} />
              {tr('Settings')}
            </button>
          </>
        )}
      </div>
    </div>
  )
}
