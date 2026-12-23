'use client'
import { useEffect, useRef, useState } from 'react'
import { Plus, Download, Copy, FileText, LockKeyhole, ImagePlus, Pencil, Trash2 } from 'lucide-react'
import { cvFields, uid, type CV } from '@/lib/studio'
import { newCV, saveFile } from '@/lib/career'
import { Actions, Field, ModalHeader, Select, useStudio } from './context'
import { formatter, useText } from './locale'
import { useProtect } from './biography'
import { prepare } from './prepare-photo'
const langs = { en: 'English', de: 'Deutsch', ru: 'Русский' }
const photoURL = (src: string) => '/api/character?image=' + src
async function portrait(src: string) {
  const res = await fetch(photoURL(src))
  if (!res.ok) throw Error()
  const img = await createImageBitmap(await res.blob()),
    canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 800
  const s = Math.max(640 / img.width, 800 / img.height)
  canvas
    .getContext('2d')!
    .drawImage(img, (640 - s * img.width) / 2, (800 - s * img.height) / 2, s * img.width, s * img.height)
  img.close()
  const jpg = await new Promise<Blob>((ok, no) =>
    canvas.toBlob((blob) => (blob ? ok(blob) : no()), 'image/jpeg', 0.91),
  )
  return new Uint8Array(await jpg.arrayBuffer())
}
function Export({ item }: { item: CV }) {
  const { toast } = useStudio(),
    { tr } = useText()
  const [busy, wait] = useState(false)
  async function save(pdf: boolean) {
    wait(true)
    try {
      const { wordCV, pdfCV } = await import('@/lib/cv-export')
      const t = formatter(item.language).tr
      const image = item.pictures.length ? await portrait(item.pictures[0].src) : undefined
      const fonts = pdf
        ? await Promise.all(
            ['Cormorant', 'Inter'].map(
              async (name) => new Uint8Array(await (await fetch('/fonts/' + name + '.ttf')).arrayBuffer()),
            ),
          )
        : []
      const data = pdf ? await pdfCV(item, t, fonts, image) : wordCV(item, t, image)
      saveFile(
        data,
        item.name + '-' + item.language + (pdf ? '.pdf' : '.docx'),
        pdf ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      )
    } catch {
      toast(tr('Export failed. Try again.'))
    } finally {
      wait(false)
    }
  }
  return (
    <div className="cr-tools">
      {['PDF', 'DOCX'].map((k) => (
        <button key={k} className="btn outline" disabled={busy} onClick={() => save(k === 'PDF')}>
          <Download />
          {k}
        </button>
      ))}
    </div>
  )
}
export function CVEditor({ initial }: { initial: CV }) {
  const { save, toast, closeSaved } = useStudio(),
    { tr } = useText()
  const [c, set] = useState(initial),
    [loading, wait] = useState(false)
  const urls = useRef<string[]>([]), [blobs,updateURLs] = useState<Record<string, string>>({}),
    files = useRef<Record<string, File>>({})
  const patch = (p: Partial<CV>) => set((prev) => ({ ...prev, ...p }))
  const dirty = c !== initial
  useProtect(dirty)
  useEffect(
    () => () => {
      urls.current.forEach((url) => URL.revokeObjectURL(url))
    },
    [],
  )
  async function add(file: File) {
    wait(true)
    try {
      const result = await prepare(file)
      if (c.pictures.some((p) => p.src === result.src)) return
      const url=URL.createObjectURL(result.file)
      urls.current.push(url)
      updateURLs(old=>({...old,[result.src]:url}))
      files.current[result.src] = result.file
      patch({ pictures: [...c.pictures, { src: result.src }] })
    } catch {
      toast(tr('Choose a different image.'))
    } finally {
      wait(false)
    }
  }
  return (
    <form
      data-unsaved-career={dirty || undefined}
      onSubmit={async (e) => {
        e.preventDefault()
        if (loading || !c.title.trim() || !c.name.trim()) return
        const uploads = Object.fromEntries(
          c.pictures.filter((p) => files.current[p.src]).map((p) => [p.src, files.current[p.src]]),
        )
        if (await save({ ...c, updated: Date.now() }, false, uploads)) {
          closeSaved()
          toast(tr('Saved'))
        }
      }}
    >
      <ModalHeader title={tr(c.rev ? 'Edit CV' : 'New CV')} caption={tr('Private · Only you')} />
      <div className="fields">
        <Field title={tr('Version name')}>
          <input
            required
            maxLength={150}
            value={c.title}
            placeholder="Erasmus · 2028"
            onChange={(e) => patch({ title: e.target.value })}
          />
        </Field>
        <Field title={tr('Document language')}>
          <Select
            literal
            label={tr('Document language')}
            options={Object.entries(langs)}
            value={c.language}
            onChange={(v) => patch({ language: v as CV['language'] })}
          />
        </Field>
        <small className="wide">
          {tr(
            'The document language sets the headings. Write the text in that language or duplicate a CV to translate it.',
          )}
        </small>
        <Field title={tr('Name')}>
          <input required value={c.name} maxLength={150} onChange={(e) => patch({ name: e.target.value })} />
        </Field>
        <Field title={tr('Voice type')}>
          <input value={c.voice} maxLength={150} onChange={(e) => patch({ voice: e.target.value })} />
        </Field>
      </div>
      <div className="cr-pics">
        {c.pictures.map(({ src }, i) => (
          <div key={src}>
            <button
              type="button"
              aria-pressed={!i}
              aria-label={tr('Use as portrait') + ' ' + (i + 1)}
              onClick={() => patch({ pictures: [{ src }, ...c.pictures.filter((p) => p.src !== src)] })}
            >
              <img alt="" src={blobs[src] || photoURL(src)} />
            </button>
            <button
              type="button"
              aria-label={tr('Remove') + ' ' + (i + 1)}
              className="iconbtn"
              onClick={() => patch({ pictures: c.pictures.filter((p) => p.src !== src) })}
            >
              <Trash2 size={15} />
            </button>
          </div>
        ))}
        {c.pictures.length < 5 && (
          <label className="inline">
            <ImagePlus size={18} />
            {tr(loading ? 'Reading…' : 'Add portrait')}
            <input
              hidden
              disabled={loading}
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) add(f)
                e.target.value = ''
              }}
            />
          </label>
        )}
      </div>
      <small>{tr('Tap a photo to select it for PDF and DOCX. Empty sections are omitted.')}</small>
      {cvFields.map((k, i) => (
        <details className="cr-fold" key={k} open={i < 2}>
          <summary>
            {tr(k)}
            {c.fields[k]?.trim() ? ' · ✓' : ''}
          </summary>
          <textarea
            aria-label={tr(k)}
            rows={i === 1 ? 6 : 3}
            maxLength={8000}
            value={c.fields[k] || ''}
            onChange={(e) => patch({ fields: { ...c.fields, [k]: e.target.value } })}
          />
        </details>
      ))}
      {initial.rev > 1 && (
        <details className="cr-fold">
          <summary>{tr('Version history')}</summary>
          <p>{tr('Load a previous version into the editor. Save to keep the change.')}</p>
          <Select
            literal
            label={tr('Version history')}
            value=""
            options={[
              ['', tr('Select version')],
              ...Array.from({ length: initial.rev - 1 }, (_, i): [string, string] => [
                String(initial.rev - i - 1),
                'v' + (initial.rev - i - 1),
              ]),
            ]}
            onChange={async (v) => {
              if (!v || loading || (dirty && !confirm(tr('Discard unsaved text changes?')))) return
              wait(true)
              try {
                const res = await fetch('/api/character?type=cv&id=' + initial.id + '&rev=' + v)
                if (!res.ok) throw Error()
                set({ ...((await res.json()) as CV), rev: initial.rev })
              } catch {
                toast(tr('Revision unavailable.'))
              } finally {
                wait(false)
              }
            }}
          />
        </details>
      )}
      <Actions name={tr('Save CV')} remove={initial.rev ? initial : undefined} />
    </form>
  )
}
export function CVShelf() {
  const { data, open } = useStudio(),
    { tr, locale } = useText()
  const create = () => open({ kind: 'cv', item: newCV(data, locale) })
  return (
    <>
      <div className="cr-flex">
        <span className="cr-tools">
          <LockKeyhole size={16} />
          {tr('Private · Only you')}
        </span>
        <button className="btn gold" onClick={create}>
          <Plus />
          {tr('New CV')}
        </button>
      </div>
      {!data.cvs.length && (
        <section className="card cr-feature">
          <FileText />
          <h2>{tr('Your artistic CV')}</h2>
          <p>
            {tr(
              'Keep separate versions for auditions and applications. Export your biography, credits and portrait in PDF or Word.',
            )}
          </p>
        </section>
      )}
      {data.cvs.map((c) => (
        <section className="card" key={c.id}>
          <div className="cr-cv">
            {c.pictures.length > 0 && <img src={photoURL(c.pictures[0].src)} alt={c.name} />}
            <div>
              <small>
                {langs[c.language]} · v{c.rev} · {c.title}
              </small>
              <h2>{c.name}</h2>
              <p>{c.voice}</p>
            </div>
          </div>
          <details className="cr-fold">
            <summary>{tr('Preview')}</summary>
            {cvFields.map(
              (k) =>
                c.fields[k]?.trim() && (
                  <div className="cr-preview" key={k}>
                    <h3>{formatter(c.language).tr(k)}</h3>
                    <p className="notes">{c.fields[k]}</p>
                  </div>
                ),
            )}
          </details>
          <div className="cr-flex">
            <div className="cr-tools">
              <button className="btn gold" onClick={() => open({ kind: 'cv', item: c })}>
                <Pencil />
                {tr('Edit CV')}
              </button>
              <button
                className="btn quiet"
                onClick={() =>
                  open({
                    kind: 'cv',
                    item: { ...c, id: uid(), title: (c.title + ' · ' + tr('Copy')).slice(0, 150), rev: 0 },
                  })
                }
              >
                <Copy />
                {tr('Duplicate')}
              </button>
            </div>
            <Export item={c} />
          </div>
        </section>
      ))}
    </>
  )
}
