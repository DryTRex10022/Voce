'use client'
import { aiEnabled } from '@/lib/ai-availability'
import {DictionStandards} from './standards'
import { AISettings } from './study-settings'
import { defaultsAI } from '@/lib/study-model'
import { useText, formatter } from './locale'
import { DatabaseBackup, ChevronRight } from 'lucide-react'
import { PrivateSettings } from './foundation'
import { useArtwork } from './artwork'
import { archiveChanges } from '@/lib/diction'
import { DictionFields, hasText } from './diction'
import { ScoreFields } from './programmes'
import { WorkFields, ReferenceFields } from './piece-study'
import { parseTime, timeLabel } from '@/lib/catalogue'
import { validDrive, validReference, references } from '@/lib/studio'
import React, { useState } from 'react'
import { Plus, X, Check, Download, Trash2, FileText } from 'lucide-react'
import { Field, Actions, Select, useStudio, ModalHeader } from './context'
import {
  uid,
  skills,
  types,
  stages,
  pieceWorkspaceFields,
  conditions,
  shift,
  noteName,
  total,
  latestRange,
  rangeHistory,
  blankSession,
  type Session,
  type Entry,
  type Piece,
  type Goal,
  type Day,
  type Profile,
} from '@/lib/studio'
import { TakeRow } from './recordings'
import { Keyboard } from './tools'
import { LinkPicker, NoteLinks } from './biography'

export function NoteFields({
  low,
  high,
  onChange,
  optional = false,
  comfortable = false,
}: {
  low: number | null
  high: number | null
  onChange: (low: number | null, high: number | null) => void
  optional?: boolean
  comfortable?: boolean
}) {
  const { tr } = useText()

  const options: [string, string][] = Array.from({ length: 72 }, (_, i) => ['' + (i + 24), noteName(i + 24)])
  if (optional) options.unshift(['', 'Not logged'])
  return (
    <>
      <Field title={tr(comfortable ? 'Comfortable low' : 'Lowest note')}>
        <Select
          label={tr(comfortable ? 'Comfortable low' : 'Lowest note')}
          value={String(low ?? '')}
          options={options}
          onChange={(v) => onChange(v ? +v : null, high)}
        />
      </Field>
      <Field title={tr(comfortable ? 'Comfortable high' : 'Highest note')}>
        <Select
          label={tr(comfortable ? 'Comfortable high' : 'Highest note')}
          value={String(high ?? '')}
          options={options}
          onChange={(v) => onChange(low, v ? +v : null)}
        />
      </Field>
    </>
  )
}
function validRange(low: number | null, high: number | null) {
  return low === null ? high === null : high !== null && low <= high
}
export function SessionForm({ initial, timed, returnToPiece }: { initial: Session; timed?: boolean; returnToPiece?: boolean }) {
  const { tr, duration } = useText()

  const [x, set] = useState(initial)
  const { data, save, open, close, closeSaved, toast, now, finish, changeClock } = useStudio()
  const patch = (val: Partial<Session>) => set({ ...x, ...val })
  const edit = !!initial.rev
  const clips = data.clips.filter((c) => c.session === x.id)
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!validRange(x.low, x.high)) {
      toast('Choose both notes, with the lower one first.')
      return
    }
    if (!x.focus.trim()) {
      toast('Add a focus for this session.')
      return
    }
    if (await save(x)) {
      if (timed) {
        changeClock(null)
        if (returnToPiece) closeSaved()
        else finish()
      } else close()
      toast(edit ? 'Session updated' : tr('Session logged') + ' · ' + duration(x.minutes))
    }
  }
  return (
    <form data-unsaved-piece-workspace={returnToPiece && JSON.stringify(x) !== JSON.stringify(initial) ? '' : undefined} onSubmit={submit}>
      <ModalHeader
        title={edit ? tr('Edit session') : tr('Log session')}
        caption={timed ? tr('Practice complete') : tr('Practice log')}
      />
      <div className="fields">
        <Field title={tr('Date')}>
          <input
            required
            type="date"
            value={x.date}
            max={now}
            onChange={(e) => patch({ date: e.target.value })}
          />
        </Field>
        <Field title={tr('Duration (min)')}>
          <input
            required
            type="number"
            inputMode="numeric"
            min="1"
            max="1440"
            value={x.minutes || ''}
            onChange={(e) => patch({ minutes: +e.target.value })}
          />
        </Field>
        <Field title={tr('Session type')}>
          <Select
            label={tr('Session type')}
            value={x.type}
            options={types}
            onChange={(v) => patch({ type: v })}
          />
        </Field>
        <Field title={tr('Focus')}>
          <input
            value={x.focus}
            maxLength={150}
            onChange={(e) => patch({ focus: e.target.value })}
            required
            onFocus={(e) => {
              if (x.focus === 'Vocal practice') e.currentTarget.select()
            }}
          />
        </Field>
        <NoteFields optional low={x.low} high={x.high} onChange={(low, high) => patch({ low, high })} />
        {!!data.pieces.length && (
          <div className="wide">
            <div className="form-label">{tr('Repertoire')}</div>
            <div className="chips">
              {data.pieces
                .filter((p) => p.stage !== 'Archived' || x.pieces.includes(p.id))
                .map((p) => (
                  <button
                    type="button"
                    className="pill"
                    key={p.id}
                    aria-pressed={x.pieces.includes(p.id)}
                    onClick={() =>
                      patch({
                        pieces: x.pieces.includes(p.id)
                          ? x.pieces.filter((id) => id !== p.id)
                          : [...x.pieces, p.id],
                      })
                    }
                  >
                    {x.pieces.includes(p.id) && <Check size={14} />}
                    {p.title}
                  </button>
                ))}
            </div>
          </div>
        )}
      </div>
      {(data.exercises.length > 0 || !!x.exercises?.length) && (
        <LinkPicker
          label="Exercises"
          selected={x.exercises || []}
          rows={data.exercises}
          change={(exercises) => patch({ exercises })}
        />
      )}
      <div className="subhead">
        <h3>{tr('Technique')}</h3>
        <span>{tr('1 · Difficult – 5 · Effortless')}</span>
      </div>
      <div className="ratings">
        {skills.map((title, i) => (
          <div key={title}>
            <span>{tr(title)}</span>
            <div>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  type="button"
                  key={n}
                  className={x.ratings[i] >= n ? 'lit' : ''}
                  aria-label={title + ' ' + n}
                  aria-pressed={x.ratings[i] === n}
                  onClick={() =>
                    patch({ ratings: x.ratings.map((v, k) => (k === i ? (v === n ? 0 : n) : v)) })
                  }
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="fields">
        <Field title={tr('Voice before practice')}>
          <Select
            label={tr('Voice before practice')}
            value={String(x.before || 0)}
            options={conditions.map((v, i) => [String(i), v])}
            onChange={(v) => patch({ before: +v })}
          />
        </Field>
        <Field title={tr('Voice after practice')}>
          <Select
            label={tr('Voice after practice')}
            value={String(x.after || 0)}
            options={conditions.map((v, i) => [String(i), v])}
            onChange={(v) => patch({ after: +v })}
          />
        </Field>
        <Field title={tr('Notes & teacher feedback')} wide>
          <textarea
            value={x.notes}
            maxLength={8000}
            onChange={(e) => patch({ notes: e.target.value })}
            placeholder={tr('What changed? Which phrase felt easier?')}
          />
        </Field>
        <Field title={tr('Next practice')} wide>
          <textarea
            rows={2}
            value={x.next}
            maxLength={8000}
            onChange={(e) => patch({ next: e.target.value })}
            placeholder={tr('One thing to try next time…')}
          />
        </Field>
      </div>
      <div className="subhead">
        <h3>{tr('Recordings')}</h3>
        <button
          type="button"
          className="inline"
          onClick={() => open({ kind: 'clip', piece: x.pieces[0], session: x.id })}
        >
          <Plus size={16} />
          {tr('Add take')}
        </button>
      </div>
      {clips.map((c) => (
        <TakeRow key={c.id} clip={c} />
      ))}
      {edit && <NoteLinks session={initial} />}
      <Actions name={edit ? tr('Save changes') : tr('Save session')} remove={edit ? initial : undefined} />
    </form>
  )
}
export function PieceForm({ initial, onAdded, section }: { initial?: Piece; onAdded?: (id: string) => void; section?: 'artwork' | 'score' }) {
  const { tr } = useText()

  const [file, setFile] = useState<File | null>(null)
  const { save, toast, closeSaved } = useStudio()
 const automatic=false
  const [p, set] = useState<Piece>(
    () =>
      initial || {
        id: uid(),
        kind: 'piece',
        rev: 0,
        title: '',
        composer: '',
        language: '',
        category: '',
        stage: 'To learn',
        cover: 0,
        order: -Date.now(),
        notes: '',
        target: '',
      },
  )
  const [time, onTime] = useState(initial?.seconds ? timeLabel(initial.seconds) : '')
  const [ipaFile, setIpaFile] = useState<File | null>(null)
  const art = useArtwork(p, initial)
  const patch = (v: Partial<Piece>) => set(prev => ({ ...prev, ...v }))
  const dirty = file || ipaFile || time !== (initial?.seconds ? timeLabel(initial.seconds) : '') ||
    (initial ? JSON.stringify(p) !== JSON.stringify(initial) : !!p.title.trim())
  const additional = (keys: Array<keyof typeof pieceWorkspaceFields>) => keys.map(k =>
    <Field key={k} title={pieceWorkspaceFields[k]}><input maxLength={200} value={p.pieceWorkspace?.metadata?.[k] || ''} onChange={(e) => patch({ pieceWorkspace: { ...p.pieceWorkspace, metadata: { ...p.pieceWorkspace?.metadata, [k]: e.currentTarget.value } } })}/></Field>
  )
  return (
    <form className="pw-edit" data-unsaved-piece-workspace={dirty ? '' : undefined}
      onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
          e.preventDefault()
          e.currentTarget.requestSubmit()
        }
      }}
      onSubmit={async (e) => {
        e.preventDefault()
        if (!p.title.trim()) {
          toast('Enter a title for this piece.')
          return
        }
        if ((p.drive && !validDrive(p.drive)) || (p.ipaDrive && !validDrive(p.ipaDrive))) {
          toast('Use a Google Drive or Google Docs link.')
          return
        }
        const seconds = parseTime(time)
        if (Number.isNaN(seconds)) {
          toast('Enter a duration like 3:25 or leave it blank.')
          return
        }
        const invalid = references.find((k) => !validReference(k, p.links?.[k] || ''))
        if (invalid) {
          toast(tr('Check this link') + ' · ' + tr(invalid))
          return
        }
        const result = await art.resolve()
        if (!result) return
        if (
          await save(archiveChanges(initial, { ...p, seconds, ...result.values }), false, {
            score: file,
            ipaPdf: ipaFile,
            photo: result.photo,
          })
        ) {
          onAdded?.(p.id)
          toast(initial ? 'Piece updated' : 'Added to repertoire')
          closeSaved()
        }
      }}
    >
      <ModalHeader title={initial ? tr('Edit piece') : tr('Add piece')} caption={tr('Repertoire')} />
      <details className="pw-edit-group" open={section === undefined}>
        <summary>Basic information</summary>
        <div className="fields">
        <Field wide title={tr('Piece title')}>
          <input
            aria-required="true"
            value={p.title}
            onChange={(e) => patch({ title: e.target.value })}
            maxLength={150}
          />
        </Field>
        <Field title={tr('Composer')}>
          <input value={p.composer} maxLength={150} onChange={(e) => patch({ composer: e.target.value })} />
        </Field>
        <Field title={tr('Language')}>
          <input value={p.language} maxLength={150} onChange={(e) => patch({ language: e.target.value })} />
        </Field>
        <Field title={tr('Genre')}>
          <Select
            label={tr('Genre')}
            value={p.category}
            options={[
              ['', 'Unknown'],
              'Aria',
              'Lied',
              'Mélodie',
              'Art song',
              'Oratorio',
              'Role',
              'Ensemble',
              'Vocalise',
              'Recitative',
              'Opera scene',
              'Romance',
              'Song cycle',
              'Mass',
              'Cantata',
              'Motet',
              'Sacred song',
              'Other',
            ]}
            onChange={(v) => patch({ category: v })}
          />
        </Field>
        {additional(['alternateTitle', 'poet', 'librettist', 'catalogueNumber', 'country'])}
        </div>
      </details>
      <details className="pw-edit-group">
        <summary>Musical information</summary>
        <div className="fields">
          <WorkFields p={p} patch={patch} time={time} onTime={onTime} />
          {additional(['performingKey', 'tempo', 'timeSignature', 'accompaniment', 'voiceType', 'difficulty', 'edition', 'transposition'])}
        </div>
      </details>
      <details className="pw-edit-group" open={section === 'artwork'}>
        <summary>Organization & artwork</summary>
        <div className="fields">
        <Field title={tr('Stage')}>
          <Select
            label={tr('Study stage')}
            value={p.stage}
            options={[['', 'Unknown'], ...stages]}
            onChange={(v) => patch({ stage: v })}
          />
        </Field>
        <Field wide title={tr('Target date')}>
          <input type="date" value={p.target} onChange={(e) => patch({ target: e.target.value })} />
        </Field>
        {aiEnabled && !initial && (
          <label className="wide ai-opt">
            <input
              type="checkbox"
              disabled={!automatic} checked={automatic&&p.autoStudy !== false}
              onChange={(e) => patch({ autoStudy: e.target.checked })}
            />{' '}
            {automatic?tr('Automatic study with OpenRouter'):tr('Automatic study is off. Enable it in AI Settings.')}
          </label>
        )}
        {additional(['tags'])}
        {art.editor}
        </div>
      </details>
      <details className="pw-edit-group" open={section === 'score'}>
        <summary>Score, text & links</summary>
        <div className="fields">
        <ScoreFields p={p} patch={patch} file={file} setFile={setFile} />
        <ReferenceFields p={p} patch={patch} />
        <details className="wide ipa-details">
          <summary>
            {tr('Text & IPA ·')} {hasText(p) || ipaFile ? tr('Edit') : tr('Add transcription or PDF')}
          </summary>
          <DictionFields p={p} patch={patch} file={ipaFile} setFile={setIpaFile} />
        </details>
        <Field wide title={tr('Study notes')}>
          <textarea
            rows={4}
            value={p.notes}
            maxLength={8000}
            placeholder={tr('Role, translation, diction, bars to revisit…')}
            onChange={(e) => patch({ notes: e.target.value })}
          />
        </Field>
        </div>
      </details>
      <Actions name={tr('Save piece')} remove={initial} />
    </form>
  )
}
export function GoalForm({ initial }: { initial?: Goal }) {
  const { tr } = useText()

  const { close, save, toast, now } = useStudio()
  const [g, set] = useState<Goal>(
    () =>
      initial || { kind: 'goal', id: uid(), rev: 0, title: '', date: shift(now, 30), notes: '', done: false },
  )
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        if (await save(g)) {
          toast('Goal saved')
          close()
        }
      }}
    >
      <ModalHeader title={initial ? tr('Edit goal') : tr('New goal')} caption={tr('Planner')} />
      <div className="fields">
        <Field wide title={tr('Goal')}>
          <input
            required
            value={g.title}
            maxLength={150}
            onChange={(e) => set({ ...g, title: e.target.value })}
            placeholder={tr('Sing through Der Atlas from memory')}
          />
        </Field>
        <Field title={tr('Due date')}>
          <input type="date" required value={g.date} onChange={(e) => set({ ...g, date: e.target.value })} />
        </Field>
        <Field title={tr('Status')}>
          <Select
            label={tr('Goal status')}
            options={['In progress', 'Complete']}
            value={g.done ? 'Complete' : 'In progress'}
            onChange={(v) => set({ ...g, done: v === 'Complete' })}
          />
        </Field>
        <Field title={tr('How will you know you’ve reached it?')} wide>
          <textarea value={g.notes} maxLength={8000} onChange={(e) => set({ ...g, notes: e.target.value })} />
        </Field>
      </div>
      <Actions name={tr('Save goal')} remove={initial} />
    </form>
  )
}
export function DayForm({ initial }: { initial: Day }) {
  const { tr, fullDay, duration } = useText()

  const { close, save, toast } = useStudio()
  const [tasks, set] = useState(initial.tasks)
  function update(i: number, v: Partial<Day['tasks'][number]>) {
    set(tasks.map((t, k) => (i === k ? { ...t, ...v } : t)))
  }
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        if (total(tasks) > 1440) {
          toast('Choose durations that fit in a day.')
          return
        }
        if (await save({ ...initial, tasks })) {
          toast('Plan updated')
          close()
        }
      }}
    >
      <ModalHeader title={tr('Practice plan')} caption={fullDay(initial.id)} />
      <div className="subhead">
        <h3>{tasks.length ? duration(total(tasks)) : tr('Rest day')}</h3>
        {!!tasks.length && (
          <button type="button" className="inline" onClick={() => set([])}>
            {tr('Set rest day')}
          </button>
        )}
      </div>
      <div className="day-edit">
        <div>
          <span>{tr('Exercise or piece')}</span>
          <span>{tr('Minutes')}</span>
          <span />
        </div>
        {tasks.map((t, i) => (
          <div key={i}>
            <input
              aria-label={'Exercise ' + (i + 1)}
              required
              maxLength={150}
              value={t.title}
              onChange={(e) => update(i, { title: e.target.value })}
            />
            <input
              aria-label={'Minutes ' + (i + 1)}
              required
              type="number"
              value={t.minutes || ''}
              min={1}
              max={1440}
              inputMode="numeric"
              onChange={(e) => update(i, { minutes: +e.target.value })}
            />
            <button
              type="button"
              className="iconbtn"
              aria-label={'Remove ' + t.title}
              onClick={() => set(tasks.filter((_, k) => k !== i))}
            >
              <X size={18} />
            </button>
          </div>
        ))}
      </div>
      {tasks.length < 25 && (
        <button
          className="inline add-ex"
          type="button"
          onClick={() => set([...tasks, { title: '', minutes: 10, done: false }])}
        >
          <Plus size={16} />
          {tr('Add exercise')}
        </button>
      )}
      <Actions name={tr('Save plan')} />
    </form>
  )
}
export function DeleteDialog({ item }: { item: Entry }) {
  const { tr } = useText()

  const { toast, save, finish, close, busy, data } = useStudio()
  const [confirmLoss, confirm] = useState(false)
  const sensitive =
    item.kind === 'clip' ||
    item.kind === 'cv' ||
    (item.kind === 'piece' && (item.score || item.ipaPdf || item.photo)) ||
    (item.kind === 'programme' && item.photo) ||
    (item.kind === 'resource' && (item.document || item.certificate || item.photo))
  const programmes =
    item.kind === 'piece' ? data.programmes.filter((p) => p.pieces.includes(item.id)).map((p) => p.title) : []
  const title =
    ('title' in item && item.title) || ('focus' in item && item.focus) || ('name' in item && item.name)
  const type =
    item.kind === 'milestone'
      ? 'milestone'
      : item.kind === 'resource'
        ? item.format === 'Course'
          ? 'course'
          : 'resource'
        : item.kind === 'application'
          ? 'application'
          : item.kind === 'appointment'
            ? 'event'
            : item.kind === 'cv'
              ? 'CV'
              : item.kind === 'voiceEntry'
                ? 'journal entry'
                : item.kind === 'routine'
                  ? 'routine'
                  : item.kind === 'exercise'
                    ? 'exercise'
                    : item.kind === 'clip'
                      ? 'recording'
                      : item.kind === 'session'
                        ? 'session'
                        : item.kind === 'piece'
                          ? 'piece'
                          : item.kind === 'programme'
                            ? 'list'
                            : 'goal'
  return (
    <>
      <ModalHeader title={tr('Delete') + ' ' + tr(type) + '?'} />
      {title && <strong className="delete-title">{title}</strong>}
      {!!programmes.length && (
        <p className="hint delete-title">
          {tr('Lists')} · {programmes.join(' · ')}
        </p>
      )}
      <p className="hint">
        {item.kind === 'milestone'
          ? tr(
              'This removes the milestone from your live collection. Archived editions and their photos stay intact.',
            )
          : item.kind === 'resource'
            ? tr('This deletes the item, its files and its notes. Linked studio records are kept.')
            : item.kind === 'cv'
              ? tr(
                  'This deletes the CV and its revision history. Uploaded photos may remain in private storage.',
                )
              : ['application', 'appointment', 'voiceEntry', 'exercise', 'routine'].includes(item.kind)
                ? tr('This permanently deletes this item. Other entries and recordings are kept.')
                : item.kind === 'clip'
                  ? tr('The recording and its notes will be permanently deleted.')
                  : item.kind === 'piece'
                    ? tr(
                        'This removes the piece, score, IPA and cover from your collection and all lists. Your past sessions and recordings will be kept.',
                      )
                    : item.kind === 'session'
                      ? tr(
                          'This will remove the session from your log and progress. Your audio will be kept.',
                        )
                      : item.kind === 'programme'
                        ? tr(
                            'Only this list will be removed. Your pieces and scores will stay in your collection.',
                          )
                        : tr('This goal will be removed from your planner.')}
      </p>
      {!!sensitive && (
        <label className="confirm-loss">
          <input type="checkbox" checked={confirmLoss} onChange={(e) => confirm(e.target.checked)} />
          {tr('I understand this deletion cannot be undone without a backup.')}
        </label>
      )}
      <div className="actions">
        <span className="grow" />
        <button onClick={close} className="btn quiet">
          {tr('Cancel')}
        </button>
        <button
          disabled={busy || (!!sensitive && !confirmLoss)}
          className="btn danger"
          onClick={async () => {
            if (await (item.kind === 'piece' ? save({ ...item, hidden: true }) : save(item, true))) {
              toast('Deleted')
              finish()
            }
          }}
        >
          <Trash2 />
          {tr('Delete')} {tr(type)}
        </button>
      </div>
    </>
  )
}
export function RangeForm() {
  const { tr, fmt } = useText()

  const { data, close, open, save, toast, now } = useStudio()
  const last = latestRange(data)
  const recent = rangeHistory(data)[0]
  const [low, setLow] = useState(last.low),
    [high, setHigh] = useState(last.high)
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        if (!validRange(low, high)) {
          toast('Choose the lower note first.')
          return
        }
        if (
          recent?.kind === 'voiceEntry' &&
          recent.comfortableLow !== null &&
          recent.comfortableHigh !== null &&
          (recent.comfortableLow < low || recent.comfortableHigh > high)
        ) {
          toast(tr('Choose both comfortable notes in order and within the recorded range.'))
          return
        }
        if (await save(recent ? { ...recent, low, high } : { ...data.profile, low, high,rangeUnset:false })) {
          toast('Range saved')
          close()
        }
      }}
    >
      <ModalHeader
        title={tr('Vocal range')}
        caption={
          recent
            ? tr(recent.kind === 'voiceEntry' ? 'Voice biography' : 'Session') + ' · ' + fmt(recent.date)
            : tr('Starting range')
        }
      />
      <div className="fields">
        <NoteFields
          low={low}
          high={high}
          onChange={(l, h) => {
            setLow(l!)
            setHigh(h!)
          }}
        />
      </div>
      <p className="hint">
        {recent?.kind === 'voiceEntry'
          ? tr('This edits your latest journal range. Keep the comfortable notes inside it.')
          : recent
            ? tr('This edits the notes in your most recent session with a recorded range.')
            : tr('Set your starting range. Future sessions with notes will update the overview.')}
      </p>
      <Keyboard low={low} high={high} />
      <button
        type="button"
        className="inline add-ex"
        onClick={() =>
          open({ kind: 'session', item: { ...blankSession(now, 5), low, high, focus: 'Range check' } })
        }
      >
        {tr('Log a new range check')}
      </button>
      <Actions name={tr('Save range')} />
    </form>
  )
}
function download(text: string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type })),
    a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
export function SettingsForm({maestro = false}: {maestro?: boolean}) {
  const { tr, duration } = useText()

  const { owner,data, save, closeSaved, toast, now, ready, open } = useStudio()
  const [draft, set] = useState<Profile | null>(null)
  const p = draft ?? data.profile

  const dirty = JSON.stringify(p) !== JSON.stringify(data.profile)
  const patch = (v: Partial<Profile>) => set({ ...p, ...v })
  function csv() {
    const quote = (s: string | number) => {
      const str = String(s)
      return '"' + (/^[=+@-]/.test(str) ? "'" : '') + str.replaceAll('"', '""') + '"'
    }
    const lines = [
      [
        'Date',
        'Minutes',
        'Type',
        'Focus',
        'Repertoire',
        'Low',
        'High',
        ...skills,
        'Voice before',
        'Voice after',
        'Notes',
        'Next',
      ],
      ...data.sessions.map((s) => [
        s.date,
        s.minutes,
        s.type,
        s.focus,
        s.pieces.map((id) => data.allPieces.find((p) => p.id === id)?.title).join(' / '),
        s.low ? noteName(s.low) : '',
        s.high ? noteName(s.high) : '',
        ...s.ratings.map((v) => v || ''),
        conditions[s.before || 0],
        conditions[s.after || 0],
        s.notes,
        s.next,
      ]),
    ]
    download(
      '\ufeff' + lines.map((r) => r.map(quote).join(',')).join('\r\n'),
      'voce-sessions-' + now + '.csv',
      'text/csv',
    )
  }
  return (
    <form
      data-unsaved-settings={dirty || undefined}
      onSubmit={async (e) => {
        e.preventDefault()
        if (!validRange(p.low, p.high)) {
          toast('Check your starting range.')
          return
        }
        if (await save(p)) {
          toast(formatter(p.locale || 'en').tr('Settings saved'))
          closeSaved()
        }
      }}
    >
      <ModalHeader title={aiEnabled && maestro ? 'Maestro' : tr('Settings')} caption={tr('My studio')} />
      {aiEnabled && maestro && <AISettings expanded cfg={p.ai || defaultsAI} patch={(ai) => patch({ ai })} />}
      <PrivateSettings />
      <DictionStandards p={p} patch={patch}/>
      {aiEnabled && !maestro && <AISettings cfg={p.ai || defaultsAI} patch={(ai) => patch({ ai })} />}
      {owner&&<button
        className="vault-link"
        type="button"
        disabled={!ready}
        onClick={() =>
          dirty ? toast('Save your settings before opening backups.') : open({ kind: 'backup' })
        }
      >
        <DatabaseBackup size={21} />
        <span>
          <b>{tr('Backup & restore')}</b>
          <small>{tr('Records, files and revision history')}</small>
        </span>
        <ChevronRight size={17} />
      </button>}
      <div className="fields preferences">
        <Field title={tr('Interface language')}>
          <Select
            label={tr('Interface language')}
            value={p.locale || 'en'}
            options={[
              ['en', 'English'],
              ['ru', 'Русский'],
              ['de', 'Deutsch'],
            ]}
            onChange={(v) => patch({ locale: v as Profile['locale'] })}
          />
        </Field>
        <Field title={tr('Translation language')}>
          <Select
            label={tr('Translation language')}
            value={p.translation || 'ru'}
            options={[
              ['ru', 'Русский'],
              ['en', 'English'],
              ['de', 'Deutsch'],
              ['it', 'Italiano'],
              ['fr', 'Français'],
              ['uk', 'Українська'],
            ]}
            onChange={(v) => patch({ translation: v as Profile['translation'] })}
          />
        </Field>
        <Field title={tr('Appearance')}>
          <Select
            label={tr('Appearance')}
            value={p.appearance || 'obsidian'}
            options={[
              ['obsidian', 'Obsidian'],
              ['charcoal', 'Charcoal'],
            ]}
            onChange={(v) => patch({ appearance: v as Profile['appearance'] })}
          />
        </Field>
        <label className="motion">
          <input
            type="checkbox"
            checked={!!p.reducedMotion}
            onChange={(e) => patch({ reducedMotion: e.target.checked })}
          />
          {tr('Reduce motion')}
        </label>
      </div>
      <p className="hint">{tr('Sets the preferred translation in the diction studio.')}</p>
      <div className="subhead">
        <h3>{tr('Profile')}</h3>
      </div>
      <div className="fields">
        <Field title={tr('Display name')}>
          <input maxLength={70} required value={p.name} onChange={(e) => patch({ name: e.target.value })} />
        </Field>
        <Field title={tr('Voice type')}>
          <input
            maxLength={100}
            required
            value={p.voice}
            onChange={(e) => patch({ voice: e.target.value })}
          />
        </Field>
        <Field title={tr('Tuning · A4 (Hz)')}>
          <input
            type="number"
            min={415}
            max={466}
            required
            value={p.tuning || ''}
            onChange={(e) => patch({ tuning: +e.target.value })}
          />
        </Field>
        <div className="field">
          <span>{tr('Time zone')}</span>
          <p className="read-value">{tr('Europe / Brussels')}</p>
        </div>
      </div>
      <div className="subhead">
        <h3>{tr('Starting range')}</h3>
      </div>
      <div className="fields">
        <NoteFields low={p.low} high={p.high} onChange={(low, high) => patch({ low: low!, high: high!,rangeUnset:false })} />
      </div>
      <div className="subhead">
        <h3>{tr('Weekly practice plan')}</h3>
        <span>{duration(p.week.reduce((r, n) => r + n, 0))}</span>
      </div>
      <div className="weekly">
        {p.week.map((minutes, i) => (
          <Field key={i} title={tr(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i])}>
            <input
              type="number"
              min={0}
              max={200}
              required
              value={minutes}
              onChange={(e) => patch({ week: p.week.map((v, k) => (i === k ? +e.target.value : v)) })}
            />
          </Field>
        ))}
      </div>
      <p className="hint">
        {tr('Minutes per day. Use 0 for rest days. This template fills dates without a custom plan.')}
      </p>
      <div className="subhead">
        <h3>{tr('Export')}</h3>
      </div>
      <div className="chips">
        <button type="button" onClick={csv} className="inline">
          <FileText size={17} />
          {tr('Sessions CSV')}
        </button>
        <button
          type="button"
          className="inline"
          onClick={() =>
            download(
              JSON.stringify({ ...data, pieces: undefined }, null, 2),
              'voce-' + now + '.json',
              'application/json',
            )
          }
        >
          <Download size={17} />
          {tr('Studio data JSON')}
        </button>
      </div>
      <p className="hint">
        {tr('JSON contains text and file references. Choose Backup & restore to include the files.')}
      </p>
      <Actions name={tr('Save settings')} />
    </form>
  )
}
