'use client'
import { aiEnabled } from '@/lib/ai-availability'
import { Segmented } from './segmented'
import { useEffect, useRef, useState } from 'react'
import {
  Plus,
  Bookmark,
  BookOpen,
  ExternalLink,
  Upload,
  GraduationCap,
  Search,
  ImagePlus,
  Trash2,
  X,
  Check,
} from 'lucide-react'
import {
  phoneticSources,
  formats,
  learningStates,
  subjects,
  validReference,
  uid,
  scoreLimit,
  type Resource,
} from '@/lib/studio'
import {
  createResource,
  normalize,
  lectures,
  courseProgress,
  cover,
  resourceURL,
  seek,
  searchBody,
} from '@/lib/academy'
import { selections, normalizeText, identify } from '@/lib/world'
import { useText } from './locale'
import { useStudio, Select, Field, Actions, ModalHeader } from './context'
import { useProtect } from './biography'
import { Backlinks, Connections } from './academy-links'
import { Syllabus } from './courses'
import { prepare } from './prepare-photo'

type Patch = (changes: Partial<Resource>) => void
type FileSlot = 'photo' | 'certificate' | 'document'
function Marks({ r, patch, focus }: { r: Resource; patch: Patch; focus?: string }) {
  const { tr } = useText()
  const [selected, select] = useState(focus || '')
  const update = (id: string, v: Partial<Resource['marks'][number]>) =>
    patch({ marks: r.marks.map((m) => (m.id === id ? { ...m, ...v } : m)) })
  function add() {
    const id = uid()
    patch({ marks: [{ id, location: '', notes: '', practice: '', quote: '', links: [] }, ...r.marks] })
    select(id)
  }
  return (
    <div className="ac-marks">
      <div className="ac-between">
        <h3>
          {tr('Bookmarks')} · {r.marks.length}
        </h3>
        <button type="button" className="inline" disabled={r.marks.length >= 300} onClick={add}>
          <Bookmark size={16} />
          {tr('New bookmark')}
        </button>
      </div>
      {r.marks.map((m) => {
        const url = seek(r.url, m.location)
        return (
          <div className="ac-unit" key={m.id}>
            <button
              className="ac-mark"
              type="button"
              aria-expanded={m.id === selected}
              onClick={() => select(m.id === selected ? '' : m.id)}
            >
              <Bookmark size={15} />
              <span>
                {m.location || tr('Bookmark')}
                {(m.notes || m.quote) && <small>{m.notes || m.quote}</small>}
              </span>
              {selected === m.id ? '−' : '+'}
            </button>
            {selected === m.id && (
              <div className="ac-stack">
                <Field title={tr('Page or timestamp')}>
                  <input
                    maxLength={180}
                    placeholder="p. 47 · 12:30"
                    value={m.location}
                    onChange={(e) => update(m.id, { location: e.target.value })}
                  />
                </Field>
                {url && (
                  <a className="inline" href={url} target="_blank" rel="noreferrer">
                    <ExternalLink size={16} />
                    {tr('Play from here')}
                  </a>
                )}
                {(['quote', 'notes', 'practice'] as const).map((key, i) => (
                  <Field key={key} title={tr(['Quote', 'Personal notes', 'Practical exercise'][i])}>
                    <textarea
                      rows={2}
                      maxLength={8000}
                      value={m[key]}
                      onChange={(e) => update(m.id, { [key]: e.target.value })}
                    />
                  </Field>
                ))}
                <Connections links={m.links} omit={r.id} set={(links) => update(m.id, { links })} />
                <button
                  className="inline"
                  type="button"
                  onClick={() => {
                    if (confirm(tr('Remove this bookmark and its notes?')))
                      patch({ marks: r.marks.filter((x) => x.id !== m.id) })
                  }}
                >
                  <Trash2 size={15} />
                  {tr('Remove bookmark')}
                </button>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
export function ResourceEditor({
  initial,
  mark,
  lesson,
}: {
  initial: Resource
  mark?: string
  lesson?: string
}) {
  const { save, toast, closeSaved, busy } = useStudio(),
    { tr } = useText()
  const [r, set] = useState(initial),
    [files, stash] = useState<Partial<Record<FileSlot, File>>>({}),
    [working, wait] = useState(false)
  const [preview, image] = useState(''),
    [page, show] = useState(mark ? 'Bookmarks' : lesson ? 'Syllabus' : 'Details')
  const [error, warn] = useState('')
  const picker = useRef<HTMLInputElement>(null)
  const course = r.format === 'Course',
    dirty = r !== initial || Object.keys(files).length > 0
  useProtect(dirty)
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview)
    },
    [preview],
  )
  const patch: Patch = (v) => {
    warn('')
    set((old) => normalize({ ...old, ...v }))
  }
  const auto = course && lectures(r).length > 0
  const media = (slot: FileSlot, label: string) => {
    const file = files[slot],
      stored = r[slot]
    return (
      <div className="ac-file">
        {stored && !file && (
          <a className="inline" href={resourceURL(r, slot)} target="_blank" rel="noreferrer">
            <ExternalLink size={16} />
            {stored.name}
          </a>
        )}
        {file && <small>{file.name}</small>}
        <div className="ac-between">
          <label className="inline">
            <Upload size={15} />
            {tr(file || stored ? 'Replace file' : label)}
            <input
              hidden
              type="file"
              accept={slot === 'certificate' ? '.pdf' : '.pdf,.docx,.odt,.epub,.txt,.md'}
              onChange={(e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (!f) return
                if (!f.size || f.size > scoreLimit) {
                  toast(tr('Choose a file up to 30 MB.'))
                  return
                }
                stash({ ...files, [slot]: f })
              }}
            />
          </label>
          {(file || stored) && (
            <button
              type="button"
              className="iconbtn"
              aria-label={tr('Remove') + ' · ' + tr(label)}
              onClick={() => {
                const pending = { ...files }
                delete pending[slot]
                stash(pending)
                if (!file) patch({ [slot]: undefined })
              }}
            >
              <X size={15} />
            </button>
          )}
        </div>
      </div>
    )
  }
  function progress(n: number) {
    patch({ progress: n, status: n === 100 ? 'Completed' : n ? 'In progress' : 'Planned' })
  }
  const panels = ['Details', ...(course ? ['Syllabus'] : []), 'Bookmarks', 'Notes', 'Connections']
  return (
    <form
      data-unsaved-academy={dirty || undefined}
      onSubmit={async (e) => {
        e.preventDefault()
        if (working || busy) return
        if (r.ipaReference && (!r.ipaReference.language.trim() || !r.ipaReference.excerpt.trim())) {
          show('Notes')
          toast('Complete the IPA reference or clear its approval.')
          return
        }
        if (!r.title.trim()) {
          show('Details')
          warn('Enter a title.')
          return
        }
        if (Object.values(files).reduce((sum, f) => sum + (f?.size || 0), 0) > 50 * 1024 * 1024) {
          show('Details')
          warn('Please upload files over 50 MB combined in separate saves.')
          return
        }
        if (!validReference('External score', r.url)) {
          show('Details')
          warn('Enter a valid source URL.')
          return
        }
        if (
          r.modules.some(
            (m) =>
              !m.title.trim() ||
              m.lectures.some((l) => !l.title.trim() || !validReference('External score', l.url)),
          )
        ) {
          show('Syllabus')
          warn('Check module titles, lecture titles and links.')
          return
        }
        if (await save(normalize({ ...r, updated: Date.now() }), false, files)) {
          closeSaved()
          toast(tr('Saved'))
        }
      }}
    >
      <ModalHeader
        title={r.rev ? initial.title : tr(course ? 'New course' : 'New resource')}
        caption={tr('Academy')}
      />
      <div className="ac-edit">
        <img src={preview || cover(r)} alt="" />
        <div>
          <div className="ac-between">
            <small>{tr(r.status)}</small>
            <b>{r.progress}%</b>
          </div>
          <progress value={r.progress} max={100} />
          <div className="ac-between">
            {r.url && validReference('External score', r.url) && (
              <a className="inline" target="_blank" rel="noreferrer" href={r.url}>
                <ExternalLink size={16} />
                {tr('Open source')}
              </a>
            )}
            {r.document && (
              <a className="inline" href={resourceURL(r, 'document')} target="_blank" rel="noreferrer">
                <BookOpen size={16} />
                {tr('Open file')}
              </a>
            )}
          </div>
        </div>
      </div>
      <Segmented className="ac-switch">
        {panels.map((k) => (
          <button type="button" aria-pressed={page === k} key={k} onClick={() => show(k)}>
            {tr(k)}
          </button>
        ))}
      </Segmented>
      {error && (
        <p role="alert" className="hint">
          {tr(error)}
        </p>
      )}
      {page === 'Details' && (
        <div className="fields">
          {r.source && <small className="wide">{[r.source, r.published].filter(Boolean).join(' · ')}</small>}
          <Field title={tr('Title')} wide>
            <input value={r.title} maxLength={150} onChange={(e) => patch({ title: e.target.value })} />
          </Field>
          <Field title={tr(course ? 'Teacher or institution' : 'Author or artist')} wide>
            <input value={r.author} maxLength={240} onChange={(e) => patch({ author: e.target.value })} />
          </Field>
          {!course && (
            <Field title={tr('Format')}>
              <Select
                label={tr('Format')}
                value={r.format}
                options={formats.filter((k) => k !== 'Course')}
                onChange={(v) => patch({ format: v as Resource['format'] })}
              />
            </Field>
          )}
          <Field title={tr('Subject')} wide={course}>
            <Select
              label={tr('Subject')}
              value={r.subject}
              options={[...subjects]}
              onChange={(v) => patch({ subject: v as Resource['subject'] })}
            />
          </Field>
          <Field title={tr('Source link')} wide>
            <input
              value={r.url}
              maxLength={4096}
              placeholder="https://…"
              onChange={(e) => patch({ url: e.target.value })}
            />
          </Field>
          <Field title={tr('Tags')} wide>
            <input
              maxLength={1000}
              value={r.tags}
              placeholder="Legato, Wagner, bass"
              onChange={(e) => patch({ tags: e.target.value })}
            />
          </Field>
          {auto ? (
            <small className="wide">{tr('Course progress follows completed lectures.')}</small>
          ) : (
            <>
              <Field title={tr('Status')}>
                <Select
                  label={tr('Status')}
                  value={r.status}
                  options={[...learningStates]}
                  onChange={(v) =>
                    v === 'In progress'
                      ? patch({ status: v, progress: r.progress === 100 ? 0 : r.progress })
                      : progress(v === 'Completed' ? 100 : 0)
                  }
                />
              </Field>
              <Field title={tr('Progress') + ' · ' + r.progress + '%'}>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={r.progress}
                  onChange={(e) => progress(+e.target.value)}
                />
              </Field>
            </>
          )}
          <div className="wide ac-between">
            <button
              type="button"
              className="inline"
              disabled={working}
              onClick={() => picker.current?.click()}
            >
              <ImagePlus size={16} />
              {tr(working ? 'Reading…' : 'Upload cover')}
            </button>
            <input
              hidden
              ref={picker}
              type="file"
              accept="image/*"
              onChange={async (e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (!f) return
                wait(true)
                try {
                  const img = await prepare(f)
                  image(URL.createObjectURL(img.file))
                  stash((old) => ({ ...old, photo: img.file }))
                } catch {
                  toast(tr('Choose a different image.'))
                } finally {
                  wait(false)
                }
              }}
            />
            {(preview || r.photo) && (
              <button
                type="button"
                className="inline"
                onClick={() => {
                  const copy = { ...files }
                  delete copy.photo
                  stash(copy)
                  image('')
                  patch({ photo: undefined })
                }}
              >
                {tr('Remove cover')}
              </button>
            )}
          </div>
          <div className="wide">
            {media('document', 'Attach document')}
            {course && media('certificate', 'Attach certificate (PDF)')}
            <small>{tr('PDF, DOCX, ODT, EPUB, TXT or MD · 30 MB per file')}</small>
          </div>
        </div>
      )}
      {course && (
        <div hidden={page !== 'Syllabus'}>
          <Syllabus r={r} patch={patch} focus={lesson} />
        </div>
      )}
      <div hidden={page !== 'Bookmarks'}>
        <Marks r={r} patch={patch} focus={mark} />
      </div>
      {page === 'Notes' && (
        <div className="ac-stack">
          <label className="confirm-loss">
            <input
              type="checkbox"
              checked={!!r.ipaReference}
              onChange={(e) =>
                patch({
                  ipaReference: e.target.checked
                    ? { language: '', type: 'Reference', excerpt: '' }
                    : undefined,
                })
              }
            />
            {aiEnabled ? tr('Approve an IPA reference for ChatGPT') : tr('Mark as a pronunciation reference')}
          </label>
          {r.ipaReference && (
            <>
              <Field title={tr('Language')}>
                <input
                  required
                  maxLength={150}
                  value={r.ipaReference.language}
                  onChange={(e) => patch({ ipaReference: { ...r.ipaReference!, language: e.target.value } })}
                />
              </Field>
              <Select
                label={tr('Reference type')}
                options={[...phoneticSources]}
                value={r.ipaReference.type}
                onChange={(v) =>
                  patch({ ipaReference: { ...r.ipaReference!, type: v as (typeof phoneticSources)[number] } })
                }
              />
              <Field title={tr('Approved excerpt or correction')}>
                <textarea
                  required
                  rows={5}
                  maxLength={8000}
                  value={r.ipaReference.excerpt}
                  onChange={(e) => patch({ ipaReference: { ...r.ipaReference!, excerpt: e.target.value } })}
                />
              </Field>
              <small>
                {aiEnabled
                  ? tr('Only the excerpt, language, type, title, author and source link are shared as a reference.')
                  : tr('Save an excerpt or a correction alongside this source.')}
              </small>
            </>
          )}
          {(['notes', 'practice'] as const).map((k) => (
            <Field key={k} title={tr(k === 'notes' ? 'Personal notes' : 'Apply in practice')}>
              <textarea
                rows={6}
                maxLength={8000}
                value={r[k]}
                onChange={(e) => patch({ [k]: e.target.value })}
              />
            </Field>
          ))}
        </div>
      )}
      {page === 'Connections' && (
        <>
          <Connections links={r.links} omit={r.id} set={(links) => patch({ links })} />
          <Backlinks target={{ kind: 'resource', id: r.id }} />
        </>
      )}
      <Actions
        name={tr(working ? 'Reading…' : course ? 'Save course' : 'Save resource')}
        remove={r.rev ? initial : undefined}
      />
    </form>
  )
}
const books = [
  {
    format: 'Book',
    title: 'How to Sing',
    author: 'Lilli Lehmann',
    url: 'https://www.gutenberg.org/ebooks/19116',
    subject: 'Vocal Technique',
    art: 10,
  },
  {
    format: 'Interview',
    title: selections[5].title,
    author: selections[5].source,
    url: selections[5].url,
    subject: 'Acting',
    art: 12,
  },
  {
    format: 'Book',
    title: 'On Conducting',
    author: 'Richard Wagner',
    url: 'https://www.gutenberg.org/ebooks/4523',
    subject: 'Conducting',
    art: 6,
  },
] as const
function Reading() {
  const { data, open } = useStudio(),
    { tr } = useText()
  return (
    <section className="ac-reading">
      <h2>{tr('Suggested reading')}</h2>
      <div className="ac-suggestions">
        {books.map(({ art, ...book }) => {
          const found = data.resources.find((x) => identify(x.url) === identify(book.url))
          return (
            <article
              className="card"
              key={book.url}
              style={{
                backgroundImage:
                  'linear-gradient(180deg,#13131610 0%,#121214e0 54%,#121214 100%),url(/cover-' +
                  art +
                  '.webp)',
              }}
            >
              <span>{tr(book.subject)}</span>
              <h3>
                <a target="_blank" rel="noreferrer" href={book.url}>
                  {book.title}
                </a>
              </h3>
              <small>{book.author}</small>
              <div className="ac-between">
                <a className="inline" href={book.url} target="_blank" rel="noreferrer">
                  <ExternalLink size={16} />
                  {tr('Read')}
                </a>
                <button
                  className="inline"
                  onClick={() =>
                    open({ kind: 'resource', item: found || { ...createResource(book.format), ...book } })
                  }
                >
                  {found ? <Check size={16} /> : <Plus size={16} />}
                  {tr(found ? 'Saved' : 'Add to library')}
                </button>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
export function Academy({ courses }: { courses: boolean }) {
  const { data, open, go, save, busy } = useStudio(),
    { tr } = useText()
  const [query, search] = useState(''),
    [subject, filter] = useState(''),
    [state, choose] = useState(''),
    [format, type] = useState('')
  const collection = data.resources.filter((r) => (r.format === 'Course') === courses)
  const list = collection.filter(
    (r) =>
      (!subject || subject === r.subject) &&
      (!format || format === r.format) &&
      (!state || r.status === state) &&
      normalizeText(r.title + ' ' + searchBody(r, tr)).includes(normalizeText(query.trim())),
  )
  const clear = () => {
    search('')
    filter('')
    choose('')
    type('')
  }
  const add = () => {
    clear()
    open({ kind: 'resource', item: createResource(courses ? 'Course' : 'Book') })
  }
  const current = list.find((r) => r.status === 'In progress')
  return (
    <div className="page-block">
      <div className="ac-between">
        <Segmented className="cr-tabs">
          {['Library', 'Courses'].map((k, i) => (
            <button
              key={k}
              aria-pressed={i === Number(courses)}
              onClick={() => go(i ? 'Courses' : 'Academy')}
            >
              {tr(k)}
            </button>
          ))}
        </Segmented>
        <button className="btn gold" onClick={add}>
          <Plus />
          {tr(courses ? 'New course' : 'New resource')}
        </button>
      </div>
      {!collection.length && (
        <section className={'card ac-banner ' + (courses ? 'course' : '')}>
          <div className="eyebrow">{tr(courses ? 'Courses' : 'Private · Only you')}</div>
          <h2>{tr(courses ? 'Your study plan' : 'Your study library')}</h2>
          <p>
            {tr(
              courses
                ? 'Break a course into modules, track lectures and bring assignments into your practice.'
                : 'Collect books, interviews and masterclasses. Connect a passage or a video moment to the music you’re studying.',
            )}
          </p>
          <button className="btn outline" onClick={courses ? add : () => go('Opera World')}>
            {courses ? <GraduationCap /> : <BookOpen />}
            {tr(courses ? 'Start a course' : 'Explore Opera World')}
          </button>
        </section>
      )}
      {!!collection.length && (
        <>
          <div className="ac-filters">
            <label>
              <Search size={16} />
              <input
                aria-label={tr('Search Academy')}
                placeholder={tr('Search Academy')}
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <Select
              label={tr('Subject')}
              options={[['', 'All subjects'], ...subjects]}
              value={subject}
              onChange={filter}
            />
            {!courses && (
              <Select
                label={tr('Format')}
                options={[['', 'All formats'], ...formats.filter((k) => k !== 'Course')]}
                value={format}
                onChange={type}
              />
            )}
            <Select
              label={tr('Status')}
              options={[['', 'All statuses'], ...learningStates]}
              value={state}
              onChange={choose}
            />
          </div>
          {current && !query && (
            <button
              className="card ac-resume"
              onClick={() =>
                open({
                  kind: 'resource',
                  item: current,
                  lesson: courseProgress(current).next?.id,
                  mark: current.marks[0]?.id,
                })
              }
            >
              <img src={cover(current)} alt="" />
              <span>
                <small>
                  {tr('Continue studying')} · {current.progress}%
                </small>
                <h2>{current.title}</h2>
                <span>
                  {courseProgress(current).next?.title || current.marks[0]?.location || current.author}
                </span>
              </span>
              <BookOpen />
            </button>
          )}
          <section className="card">
            <div className="ac-between">
              <h2>
                {tr(courses ? 'Courses' : 'Library')} · {list.length}
              </h2>
              {(state || format || query || subject) && (
                <button className="inline" onClick={clear}>
                  {tr('Clear filters')}
                </button>
              )}
            </div>
            {list.length === 0 && <p className="hint">{tr('No matches')}</p>}
            {list.map((r) => {
              const { next, count, done, tasks } = courseProgress(r)
              return (
                <div key={r.id} className="ac-item">
                  <button className="ac-main" onClick={() => open({ kind: 'resource', item: r })}>
                    <img src={cover(r)} alt="" />
                    <span>
                      <small>{[tr(r.format), tr(r.subject)].join(' · ')}</small>
                      <b>{r.title}</b>
                      <small>{[r.author, r.tags].filter(Boolean).join(' · ')}</small>
                    </span>
                  </button>
                  <div className="ac-stat">
                    <small>
                      {tr(r.status)} · {r.progress}%
                    </small>
                    <progress value={r.progress} max={100} />
                  </div>
                  {courses ? (
                    <div className="ac-between wide">
                      <span>
                        {tr('Lectures')} · {done}/{count}
                        {tasks.length ? '　' + tr('Open assignments') + ' · ' + tasks.length : ''}
                      </span>
                      {next && (
                        <button
                          className="inline"
                          onClick={() => open({ kind: 'resource', item: r, lesson: next.id })}
                        >
                          {tr('Next')} · {next.title}
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="ac-between wide">
                      <button
                        className="inline"
                        onClick={() => open({ kind: 'resource', item: r, mark: r.marks[0]?.id || 'new' })}
                      >
                        <Bookmark size={15} />
                        {tr('Bookmarks')} · {r.marks.length}
                      </button>
                      {r.url && (
                        <a className="inline" href={r.url} target="_blank" rel="noreferrer">
                          <ExternalLink size={15} />
                          {tr('Open source')}
                        </a>
                      )}
                      {r.document && (
                        <a
                          className="inline"
                          href={resourceURL(r, 'document')}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <BookOpen size={15} />
                          {tr('Open file')}
                        </a>
                      )}
                      {r.status !== 'Completed' && (
                        <button
                          className="inline"
                          disabled={busy}
                          onClick={() =>
                            save({ ...r, progress: 100, status: 'Completed', updated: Date.now() })
                          }
                        >
                          <Check size={15} />
                          {tr('Mark complete')}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </section>
        </>
      )}
      {!courses && !query && !subject && !format && !state && <Reading />}
    </div>
  )
}
