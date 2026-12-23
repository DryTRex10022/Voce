'use client'
import { Segmented } from './segmented'
import {Reading} from './ai-reading'
import { Backlinks } from './academy-links'
import { useEffect, useRef, useState, useContext, createContext, useId, type ReactNode } from 'react'
import {
  ArrowUp,
  ArrowDown,
  Plus,
  ChevronRight,
  Download,
  ImagePlus,
  Trash2,
  Theater,
  Check,
  Archive,
  History,
  UsersRound,
} from 'lucide-react'
import { Field, Select, ModalHeader, useStudio } from './context'
import { useText, formatter, type Locale } from './locale'
import { type Character, type Scene, uid } from '@/lib/studio'
import { connections, library, fold, type Opera } from '@/lib/opera'
import {
  branch,
  templates,
  verbs,
  profileGroups,
  sceneGroups,
  productionGroups,
  beatFields,
  journalFields,
  newCharacter,
  newScene,
  visuals,
  removeNode,
  picturePath,
  move,
  report,
  exportText,
} from '@/lib/character'
import { Art } from './opera-art'
type Patch = (changes: Partial<Character>) => void
type Values = Record<string, string>
const sections = ['Profile', 'Scenes', 'Map', 'Moodboard', 'Productions', 'Compare']
const relationTypes = ['Conflict', 'Alliance', 'Affection', 'Authority', 'Family', 'Other']
export function Characters() {
  const { data, open } = useStudio(),
    { tr } = useText()
  const works = library(data)
  const [q, type] = useState(''),
    [archived, archive] = useState(false)
  const records = data.characters.filter((c) => !!c.archived === archived)
  const results = records.filter((c) =>
    fold(
      [
        works.find((o) => o.id === c.opera)?.title,
        c.name,
        c.title,
        c.role,
        ...c.scenes.map((s) => s.name),
      ].join(' '),
    ).includes(fold(q)),
  )
  const links = works.flatMap((o) =>
    connections(data, o).flatMap((l) => (l.role ? [{ o, role: l.role, title: l.piece.title }] : [])),
  )
  const suggestions = links.filter(
    ({ o, role }, i) =>
      links.findIndex((l) => l.o === o && l.role === role) === i &&
      !data.characters.some((c) => c.opera === o.id && c.role === role) &&
      fold(o.title + ' ' + role).includes(fold(q)),
  )
  return (
    <div className="ch-library">
      <div className="ch-row">
        <input
          type="search"
          aria-label={tr('Search characters')}
          placeholder={tr('Search characters')}
          value={q}
          onChange={(e) => type(e.target.value)}
        />
        <button className="btn outline" aria-pressed={archived} onClick={() => archive(!archived)}>
          <Archive />
          {tr('Archive')}
        </button>
      </div>
      {!archived && !!suggestions.length && (
        <>
          <h2>{tr('From your repertoire')}</h2>
          <div className="ch-pairs">
            {suggestions.map(({ o, role, title }) => (
              <button
                className="ch-suggest"
                key={o.id + role}
                onClick={() => open({ kind: 'character', item: newCharacter(o, role) })}
              >
                <Art index={o.art} />
                <span>
                  <b>{role}</b>
                  <small>{title}</small>
                </span>
                <Plus size={19} />
              </button>
            ))}
          </div>
        </>
      )}
      <h2>
        {tr(archived ? 'Archive' : 'Character studies')} · {results.length}
      </h2>
      {results.map((c) => {
        const o = works.find((w) => w.id === c.opera)
        return (
          <button key={c.id} className="ch-item" onClick={() => open({ kind: 'character', item: c })}>
            <Art index={o?.art ?? -1} />
            <span>
              <b>{c.name}</b>
              <small>
                {o?.title} · {c.title || tr('Original study')}
              </small>
            </span>
            <small>
              {tr('Scenes')} · {c.scenes.length}
            </small>
            <ChevronRight size={17} />
          </button>
        )
      })}
      {!results.length && (
        <p className="hint">
          {tr(q || archived ? 'No matches' : 'Choose a role from an opera or start a character study here.')}
        </p>
      )}
    </div>
  )
}
function Group({
  title,
  children,
  expanded = false,
}: {
  title: string
  children: ReactNode
  expanded?: boolean
}) {
  const { tr } = useText()
  return (
    <details className="ch-group" open={expanded}>
      <summary>{tr(title)}</summary>
      <div>{children}</div>
    </details>
  )
}
function Dates({ title, values, change }: { title: string; values: Values; change: (v: Values) => void }) {
  const { tr } = useText()
  const dates = (values[title] || '').split(', ').filter(Boolean)
  const replace = (xs: string[]) => change({ ...values, [title]: xs.sort().join(', ') })
  return (
    <div>
      <Field title={tr(title)}>
        <input
          type="date"
          value=""
          onChange={(e) => {
            const v = e.target.value
            if (v && !dates.includes(v)) replace([...dates, v])
          }}
        />
      </Field>
      <div className="ch-cast">
        {dates.map((d) => (
          <button
            key={d}
            aria-label={tr('Remove') + ' · ' + d}
            onClick={() => replace(dates.filter((v) => v !== d))}
          >
            {d} ×
          </button>
        ))}
      </div>
    </div>
  )
}

const ListId = createContext('')
function Fields({
  labels,
  values,
  change,
}: {
  labels: string[]
  values: Values
  change: (v: Values) => void
}) {
  const { tr } = useText()
  const key = useContext(ListId)
  return (
    <div className="ch-pairs">
      {labels.map((k) => {
        if (k === 'Rehearsal dates' || k === 'Performance dates')
          return <Dates key={k} title={k} values={values} change={change} />
        const input = [
          'Age',
          'Social status',
          'Story date & time',
          'Act & scene',
          'Location',
          'Characters present',
          'Director',
          'Conductor',
          'Venue',
          'Acting verb',
          'Target character',
          'Score page & measures',
          'Acting verbs',
        ].includes(k)
        const props = {
          value: values[k] || '',
          maxLength: 8000,
          onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
            change({ ...values, [k]: e.target.value }),
        }
        return (
          <Field key={k} title={tr(k)} wide={labels.length === 1 || k === 'Libretto text'}>
            {input ? (
              <input
                {...props}
                list={
                  k === 'Acting verb' || k === 'Acting verbs'
                    ? key + '-verbs'
                    : k === 'Target character'
                      ? key + '-cast'
                      : undefined
                }
              />
            ) : (
              <textarea rows={2} {...props} />
            )}
          </Field>
        )
      })}
    </div>
  )
}
function Groups({
  groups,
  values,
  change,
  first = false,
}: {
  groups: Record<string, string[]>
  values: Values
  change: (v: Values) => void
  first?: boolean
}) {
  return (
    <>
      {Object.entries(groups).map(([k, labels], i) => (
        <Group key={k} title={k} expanded={first && i === 0}>
          <Fields labels={labels} values={values} change={change} />
        </Group>
      ))}
    </>
  )
}
function Orders({
  index,
  length,
  moveTo,
  remove,
  label,
}: {
  index: number
  length: number
  moveTo: (i: number) => void
  remove: () => void
  label: string
}) {
  const { tr } = useText()
  return (
    <div className="ch-orders">
      {[-1, 1].map((n) => (
        <button
          key={n}
          className="iconbtn"
          aria-label={tr(n === 1 ? 'Move down' : 'Move up') + ' · ' + label}
          disabled={index + n < 0 || index + n >= length}
          onClick={() => moveTo(index + n)}
        >
          {n === 1 ? <ArrowDown size={16} /> : <ArrowUp size={16} />}
        </button>
      ))}
      <button
        className="iconbtn delete"
        aria-label={tr('Remove') + ' · ' + label}
        onClick={() => {
          if (confirm(tr('Remove this item from the draft?'))) remove()
        }}
      >
        <Trash2 size={16} />
      </button>
    </div>
  )
}
function Questions({
  c,
  scene,
  patch,
}: {
  c: Character
  scene?: Scene
  patch: (p: { questions?: string[]; answers?: string[] }) => void
}) {
  const { tr } = useText(),
    { data, save, toast, busy } = useStudio()
  const [edit, setEdit] = useState(false)
  const subject = scene || c,
    prompts = subject.questions || c.questions || data.actingTemplate?.questions || templates.map(tr)
  const replace = (xs: string[], i: number, v: string) => xs.map((x, j) => (i === j ? v : x))
  return (
    <Group title="Six Questions">
      <div className="op-flex">
        <small>
          {tr(
            subject.questions
              ? scene
                ? 'Scene template'
                : 'Character template'
              : scene && c.questions
                ? 'Character template'
                : 'Studio template',
          )}
        </small>
        <button className="inline" onClick={() => setEdit(!edit)}>
          {tr(edit ? 'Done' : 'Edit questions')}
        </button>
      </div>
      {prompts.map((q, i) => (
        <div className="ch-question" key={i}>
          {edit && (
            <input
              maxLength={300}
              aria-label={tr('Question') + ' ' + (i + 1)}
              value={q}
              onChange={(e) => patch({ questions: replace(prompts, i, e.target.value) })}
            />
          )}
          <Field title={String(i + 1).padStart(2, '0') + '   ' + q}>
            <textarea
              maxLength={8000}
              value={subject.answers[i]}
              onChange={(e) => patch({ answers: replace(subject.answers, i, e.target.value) })}
            />
          </Field>
        </div>
      ))}
      {edit && (
        <div className="op-flex">
          <button className="inline" onClick={() => patch({ questions: undefined })}>
            {tr('Use inherited questions')}
          </button>
          <button className="inline" onClick={() => patch({ questions: templates.map(tr) })}>
            {tr('Reset questions')}
          </button>
          <button
            className="btn outline"
            disabled={busy || prompts.some((q) => !q.trim())}
            onClick={async () => {
              if (
                confirm(tr('Apply these questions to all studies without custom prompts?')) &&
                (await save({
                  kind: 'actingTemplate',
                  id: 'six',
                  rev: data.actingTemplate?.rev || 0,
                  questions: prompts,
                }))
              ) {
                patch({ questions: scene && c.questions ? prompts : undefined })
                toast(tr('Saved'))
              }
            }}
          >
            {tr('Set studio default')}
          </button>
        </div>
      )}
    </Group>
  )
}
function Scenes({
  c,
  o,
  patch,
  download,
  id,
  choose,
}: {
  c: Character
  o?: Opera
  patch: Patch
  download: (s?: Scene) => void
  id: string
  choose: (id: string) => void
}) {
  const { tr } = useText()
  const [source, setSource] = useState('')
  const index = Math.max(
      0,
      c.scenes.findIndex((s) => s.id === id),
    ),
    s = c.scenes[index]
  const sources = [...(o?.scenes || []), ...(o?.alternate || [])]
  const change = (p: Partial<Scene>) => patch({ scenes: c.scenes.map((r) => (r === s ? { ...r, ...p } : r)) })
  const add = () => {
    const src = source ? sources[Number(source)] : null
    const name = src
      ? ((o?.alternate ? (Number(source) < o.scenes.length ? '1872 · ' : '1869 · ') : '') + src.act).slice(
          0,
          150,
        )
      : tr('Scene') + ' ' + (c.scenes.length + 1)
    const next = newScene(c, name, src ? name : '', src?.summary)
    patch({ scenes: [...c.scenes, next] })
    choose(next.id)
    setSource('')
  }
  return (
    <>
      <div className="ch-row">
        <Select
          label={tr('Scene source')}
          value={source}
          onChange={setSource}
          literal
          options={[
            ['', tr('Blank scene')],
            ...sources.map(
              (r, i) =>
                [String(i), (o?.alternate ? (i < o.scenes.length ? '1872 · ' : '1869 · ') : '') + r.act] as [
                  string,
                  string,
                ],
            ),
          ]}
        />
        <button className="btn outline" onClick={add}>
          <Plus />
          {tr('Add scene')}
        </button>
      </div>
      {!s ? (
        <p className="hint">{tr('Start with an act from Opera Lab or create your own scene.')}</p>
      ) : (
        <div key={s.id}>
          <div className="ch-row">
            <Select
              label={tr('Scene')}
              value={s.id}
              onChange={choose}
              literal
              options={c.scenes.map((r, i) => [r.id, i + 1 + ' · ' + r.name])}
            />
            <Orders
              label={s.name}
              index={index}
              length={c.scenes.length}
              moveTo={(to) => {
                choose(s.id)
                patch({ scenes: move(c.scenes, index, to) })
              }}
              remove={() => {
                choose('')
                patch({ scenes: c.scenes.filter((v) => v !== s) })
              }}
            />
          </div>
          <Field title={tr('Scene title')}>
            <input maxLength={150} value={s.name} onChange={(e) => change({ name: e.target.value })} />
          </Field>
          <Backlinks target={{ kind: 'scene', id: c.id, scene: s.id }} />
          <Groups groups={sceneGroups} values={s.fields} change={(fields) => change({ fields })} />
          <Questions c={c} scene={s} patch={change} />
          <div className="op-flex ch-sub">
            <h3>
              {tr('Beats')} · {s.beats.length}
            </h3>
            <button className="inline" onClick={() => download(s)}>
              <Download size={15} />
              {tr('Export scene')}
            </button>
          </div>
          {s.beats.map((b, i) => (
            <div className="ch-beat" key={b.id}>
              <div className="op-flex">
                <span className="eyebrow">
                  {tr('Beat')} {i + 1}
                </span>
                <Orders
                  label={tr('Beat') + ' ' + (i + 1)}
                  index={i}
                  length={s.beats.length}
                  moveTo={(to) => change({ beats: move(s.beats, i, to) })}
                  remove={() => change({ beats: s.beats.filter((x) => x !== b) })}
                />
              </div>
              <Fields
                labels={beatFields.slice(0, 2)}
                values={b.fields}
                change={(fields) => change({ beats: s.beats.map((v) => (v === b ? { ...v, fields } : v)) })}
              />
              <div className="ch-cast ch-verbs">
                {verbs.map((v) => (
                  <button
                    key={v}
                    aria-pressed={b.fields['Acting verb'] === v}
                    onClick={() =>
                      change({
                        beats: s.beats.map((t) =>
                          t === b ? { ...t, fields: { ...t.fields, 'Acting verb': v } } : t,
                        ),
                      })
                    }
                  >
                    {tr(v)}
                  </button>
                ))}
              </div>
              <Group title="Text, action & cues">
                <Fields
                  labels={beatFields.slice(2)}
                  values={b.fields}
                  change={(fields) => change({ beats: s.beats.map((v) => (v === b ? { ...v, fields } : v)) })}
                />
              </Group>
            </div>
          ))}
          <button
            className="inline ch-add"
            onClick={() => change({ beats: [...s.beats, { id: uid(), fields: {} }] })}
          >
            <Plus size={16} />
            {tr('Add beat')}
          </button>
        </div>
      )}
    </>
  )
}
function RelationshipMap({ c, patch }: { c: Character; patch: Patch }) {
  const { tr } = useText()
  const [selected, select] = useState(''),
    [name, type] = useState(''),
    [target, setTarget] = useState('')
  const board = useRef<HTMLDivElement>(null)
  const key = useContext(ListId)
  const n = c.nodes.find((x) => x.id === selected) || c.nodes[0]
  const others = c.nodes.filter((v) => v !== n)
  const partner = others.find((x) => x.id === target) || others[0]
  const update = (id: string, v: Partial<Character['nodes'][number]>) =>
    patch({ nodes: c.nodes.map((x) => (id === x.id ? { ...x, ...v } : x)) })
  const add = () => {
    const id = uid(),
      i = c.nodes.length
    const [x, y] = [
      [17, 18],
      [83, 82],
      [83, 18],
      [17, 82],
      [50, 50],
      [6, 50],
      [94, 50],
      [50, 1],
      [50, 99],
    ][i] || [50 + 43 * Math.cos(i * 2.4), 50 + 43 * Math.sin(i * 2.4)]
    patch({ nodes: [...c.nodes, { id, name: name.trim() || c.name, x, y }] })
    select(id)
    type('')
  }
  const clamp = (n: number) => Math.max(0, Math.min(100, n))
  const position = (v: Character['nodes'][number]) => ({ left: v.x + '%', top: v.y + '%' })
  return (
    <>
      <div className="ch-row">
        <input
          maxLength={150}
          aria-label={tr('Character name')}
          placeholder={c.nodes.length ? tr('Character name') : c.name || tr('Character name')}
          list={key + '-cast'}
          value={name}
          onChange={(e) => type(e.target.value)}
        />
        <button
          className="btn outline"
          disabled={!name.trim() && (!c.name.trim() || !!c.nodes.length)}
          onClick={add}
        >
          <Plus />
          {tr('Add node')}
        </button>
      </div>
      <div className="ch-map">
        <div ref={board}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            {c.edges.map((e) => {
              const a = c.nodes.find((x) => x.id === e.from),
                b = c.nodes.find((x) => x.id === e.to)
              return (
                a &&
                b && (
                  <line
                    key={e.id}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={e.type === 'Conflict' ? '#d57f76' : e.type === 'Alliance' ? '#9dbfa4' : '#c6a674'}
                    strokeWidth={2}
                    vectorEffect="non-scaling-stroke"
                    strokeDasharray={e.type === 'Conflict' ? '5 4' : undefined}
                  />
                )
              )
            })}
          </svg>
          {!n && (
            <div className="ch-center">
              <UsersRound size={32} />
              <p>{tr('Add two characters to draw a relationship.')}</p>
            </div>
          )}
          {c.edges.map((e) => {
            const a = c.nodes.find((x) => x.id === e.from),
              b = c.nodes.find((x) => x.id === e.to)
            return (
              a &&
              b && (
                <span key={e.id} style={{ left: (a.x + b.x) / 2 + '%', top: (a.y + b.y) / 2 + '%' }}>
                  {tr(e.type)}
                </span>
              )
            )
          })}
          {c.nodes.map((v) => (
            <button
              key={v.id}
              aria-pressed={v === n}
              style={position(v)}
              title={v.name}
              onPointerDown={(e) => {
                select(v.id)
                e.currentTarget.setPointerCapture(e.pointerId)
              }}
              onClick={() => select(v.id)}
              onPointerMove={(e) => {
                if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
                const r = board.current!.getBoundingClientRect()
                update(v.id, {
                  x: clamp(((e.clientX - r.left) * 100) / r.width),
                  y: clamp(((e.clientY - r.top) * 100) / r.height),
                })
              }}
              onKeyDown={(e) => {
                if (!e.key.startsWith('Arrow')) return
                e.preventDefault()
                update(v.id, {
                  x: clamp(v.x + (e.key === 'ArrowRight' ? 3 : e.key === 'ArrowLeft' ? -3 : 0)),
                  y: clamp(v.y + (e.key === 'ArrowDown' ? 3 : e.key === 'ArrowUp' ? -3 : 0)),
                })
              }}
            >
              {v.name}
            </button>
          ))}
        </div>
      </div>
      {n && (
        <>
          <small>{tr('Drag a character or use the arrow keys.')}</small>
          <div className="ch-row">
            <input
              aria-label={tr('Selected character')}
              value={n.name}
              maxLength={150}
              onChange={(e) => update(n.id, { name: e.target.value })}
            />
            <button
              className="iconbtn delete"
              aria-label={tr('Remove node')}
              onClick={() => {
                if (confirm(tr('Remove this character and its connections from the map?')))
                  patch(removeNode(c, n.id))
              }}
            >
              <Trash2 size={17} />
            </button>
          </div>
        </>
      )}
      {partner && (
        <div className="ch-row">
          <Select
            label={tr('Target character')}
            literal
            value={partner.id}
            options={others.map((v) => [v.id, v.name])}
            onChange={setTarget}
          />
          <button
            className="btn outline"
            onClick={() =>
              patch({
                edges: [
                  ...c.edges,
                  { id: uid(), from: n.id, to: partner.id, type: 'Alliance', notes: '', power: '' },
                ],
              })
            }
          >
            <Plus />
            {tr('Connect')}
          </button>
        </div>
      )}
      {c.edges.map((e) => {
        const edit = (v: Partial<typeof e>) =>
          patch({ edges: c.edges.map((x) => (x === e ? { ...x, ...v } : x)) })
        return (
          <div key={e.id} className="ch-beat">
            <div className="ch-row ch-relation">
              <strong>
                {c.nodes.find((x) => x.id === e.from)?.name} → {c.nodes.find((x) => x.id === e.to)?.name}
              </strong>
              <Select
                label={tr('Relationship')}
                value={e.type}
                options={relationTypes}
                onChange={(type) => edit({ type })}
              />
              <button
                aria-label={tr('Remove relationship')}
                className="iconbtn delete"
                onClick={() => patch({ edges: c.edges.filter((v) => v !== e) })}
              >
                <Trash2 size={16} />
              </button>
            </div>
            <Fields
              labels={['Emotional connection', 'Shifts in power']}
              values={{ 'Emotional connection': e.notes, 'Shifts in power': e.power }}
              change={(v) => edit({ notes: v['Emotional connection'], power: v['Shifts in power'] })}
            />
          </div>
        )
      })}
    </>
  )
}

import { prepare } from './prepare-photo'
function Board({
  c,
  patch,
  previews,
  upload,
}: {
  c: Character
  patch: Patch
  previews: Values
  upload: (files: File[]) => void
}) {
  const { tr } = useText()
  const file = useRef<HTMLInputElement>(null)
  const [gallery, show] = useState(false)
  const addArt = (src: string) =>
    c.pictures.length < 50 && patch({ pictures: [...c.pictures, { id: uid(), src, caption: '' }] })
  return (
    <>
      <div className="op-flex ch-sub">
        <button className="btn outline" onClick={() => file.current?.click()}>
          <ImagePlus />
          {tr('Upload images')}
        </button>
        <input
          type="file"
          ref={file}
          hidden
          multiple
          accept="image/*"
          onChange={(e) => {
            upload(Array.from(e.target.files || []))
            e.target.value = ''
          }}
        />
        <button className="inline" onClick={() => show(!gallery)}>
          {tr(gallery ? 'Close gallery' : 'Studio paintings')}
        </button>
      </div>
      {gallery && (
        <div className="ch-gallery">
          {Array.from({ length: 13 }, (_, i) => (
            <button
              key={i}
              disabled={c.pictures.length >= 50}
              aria-label={tr('Add painting') + ' ' + (i + 1)}
              onClick={() => addArt('art' + i)}
            >
              <img alt="" src={picturePath('art' + i)} />
            </button>
          ))}
        </div>
      )}
      <div className="ch-mood">
        {c.pictures.map((p, i) => (
          <div key={p.id}>
            <img alt={p.caption} src={previews[p.src] || picturePath(p.src)} />
            <input
              aria-label={tr('Caption') + ' ' + (i + 1)}
              placeholder={tr('Caption')}
              maxLength={8000}
              value={p.caption}
              onChange={(e) =>
                patch({ pictures: c.pictures.map((v) => (v === p ? { ...v, caption: e.target.value } : v)) })
              }
            />
            <Orders
              label={tr('Image') + ' ' + (i + 1)}
              index={i}
              length={c.pictures.length}
              moveTo={(to) => patch({ pictures: move(c.pictures, i, to) })}
              remove={() => patch({ pictures: c.pictures.filter((v) => v !== p) })}
            />
          </div>
        ))}
      </div>
      <Fields labels={visuals} values={c.fields} change={(fields) => patch({ fields })} />
    </>
  )
}

function Productions({ c, patch }: { c: Character; patch: Patch }) {
  const { data, open, now } = useStudio(),
    { tr } = useText()
  const related = data.characters.filter((v) => v.parent === c.id && !v.archived)
  if (!c.parent)
    return (
      <>
        <p className="hint">{tr('Each production starts as a separate copy of the saved study.')}</p>
        <button
          className="btn outline ch-add"
          disabled={!c.rev}
          onClick={() => open({ kind: 'character', item: branch(c) })}
        >
          <Plus />
          {tr('New production')}
        </button>
        {!c.rev && <p className="hint">{tr('Save the character first.')}</p>}
        {related.map((v) => (
          <button key={v.id} className="ch-item" onClick={() => open({ kind: 'character', item: v })}>
            <Theater />
            <span>
              <b>{v.title}</b>
              <small>{[v.fields.Director, v.fields.Venue].filter(Boolean).join(' · ')}</small>
            </span>
            <ChevronRight size={17} />
          </button>
        ))}
      </>
    )
  return (
    <>
      <Field title={tr('Production title')}>
        <input maxLength={150} value={c.title} onChange={(e) => patch({ title: e.target.value })} />
      </Field>
      <Groups groups={productionGroups} first values={c.fields} change={(fields) => patch({ fields })} />
      <h3 className="ch-sub">{tr('Rehearsal journal')}</h3>
      {c.journal.map((j, i) => (
        <div key={j.id} className="ch-beat">
          <div className="ch-row">
            <input
              type="date"
              aria-label={tr('Date')}
              value={j.date}
              onChange={(e) =>
                patch({ journal: c.journal.map((x) => (x === j ? { ...x, date: e.target.value } : x)) })
              }
            />
            <Orders
              label={j.date}
              index={i}
              length={c.journal.length}
              moveTo={(to) => patch({ journal: move(c.journal, i, to) })}
              remove={() => patch({ journal: c.journal.filter((x) => x !== j) })}
            />
          </div>
          <Fields
            labels={journalFields}
            values={j.fields}
            change={(fields) => patch({ journal: c.journal.map((x) => (x === j ? { ...x, fields } : x)) })}
          />
        </div>
      ))}
      <button
        className="inline ch-add"
        onClick={() => patch({ journal: [...c.journal, { id: uid(), date: now, fields: {} }] })}
      >
        <Plus size={16} />
        {tr('Add rehearsal')}
      </button>
    </>
  )
}
function Compare({
  c,
  restore,
  previews,
}: {
  c: Character
  restore: (v: Character) => void
  previews: Values
}) {
  const { data } = useStudio(),
    { tr } = useText()
  const group = c.parent || c.id
  const others = data.characters.filter((v) => (v.parent || v.id) === group && v.id !== c.id)
  const [key, select] = useState(others[0]?.id || (c.rev > 1 ? 'rev:' + (c.rev - 1) : '')),
    [past, set] = useState<Character>(),
    [error, fail] = useState(false),
    [diff, filter] = useState(true)
  const history = key.startsWith('rev:')
  const selected = history ? past : data.characters.find((v) => v.id === key)
  const revisions = Array.from({ length: Math.max(c.rev - 1, 0) }, (_, i) => c.rev - i - 1)
  useEffect(() => {
    if (!history) return
    const abort = new AbortController()
    fetch('/api/character?id=' + c.id + '&rev=' + key.slice(4), { signal: abort.signal, cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw Error()
        const row = await response.json()
        if (!abort.signal.aborted) set(row as Character)
      })
      .catch(() => {
        if (!abort.signal.aborted) fail(true)
      })
    return () => abort.abort()
  }, [key, c.id, history])
  const baseline = data.actingTemplate?.questions
  const a = report(c, baseline, tr),
    b = selected ? report(selected, baseline, tr) : {}
  const labels = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => !diff || a[k] !== b[k])
  const cell = (value?: string) => {
    const [first, ...rest] = (value || '').split('\n')
    if (/^\/api\/character\?image=[a-f0-9]{64}$|^\/cover-\d+\.webp$/.test(first))
      return (
        <>
          <img src={previews[first.split('=')[1]] || first} alt="" />
          {rest.join('\n')}
        </>
      )
    return value || '—'
  }
  return (
    <>
      <Select
        label={tr('Compare with')}
        literal
        value={key}
        onChange={(v) => {
          set(undefined)
          fail(false)
          select(v)
        }}
        options={[
          ['', tr('Compare with')],
          ...others.map((v) => [v.id, v.title || tr('Original study')] as [string, string]),
          ...revisions.map((v) => ['rev:' + v, tr('Version') + ' ' + v] as [string, string]),
        ]}
      />
      {!key && (
        <p className="hint">{tr('Save another version or create a production to compare changes.')}</p>
      )}
      {history && !selected && <p role="status">{tr(error ? 'Revision unavailable.' : 'Loading…')}</p>}
      {selected && (
        <>
          <div className="op-flex ch-sub">
            <label>
              <input type="checkbox" checked={diff} onChange={(e) => filter(e.target.checked)} />{' '}
              {tr('Differences only')}
            </label>
            {history && (
              <button
                className="inline"
                onClick={() => {
                  if (confirm(tr('Replace this draft with the selected version?')))
                    restore({ ...selected, rev: c.rev })
                }}
              >
                <History size={15} />
                {tr('Restore to draft')}
              </button>
            )}
          </div>
          <div className="ch-compare">
            <strong>
              {c.title || tr('Original study')} · {tr('Current')}
            </strong>
            <strong>
              {selected.title || tr('Original study')} · {tr('Version')} {selected.rev}
            </strong>
          </div>
          {!labels.length && <p>{tr('No differences')}</p>}
          {labels.map((k) => (
            <div key={k} className="ch-compare">
              <small>{k}</small>
              <div>{cell(a[k])}</div>
              <div>{cell(b[k])}</div>
            </div>
          ))}
        </>
      )}
    </>
  )
}
export function CharacterEditor({ initial, scene }: { initial: Character; scene?: string }) {
  const { data, save, toast, closeSaved, busy } = useStudio(),
    { tr, locale } = useText()
  const [c, set] = useState(() => data.characters.find((v) => v.id === initial.id) || initial),
    [tab, show] = useState(scene ? 'Scenes' : initial.parent ? 'Productions' : 'Profile'),
    [dirty, flag] = useState(false),
    [method, type] = useState(''),
    [processing, wait] = useState(false),
    [lang, setLang] = useState<Locale>(locale)
  const pending = useRef<Record<string, File>>({}),
    urls = useRef<string[]>([]), [previews,updateURLs] = useState<Values>({})
  const works = library(data)
  const o = works.find((v) => v.id === c.opera)
  const patch: Patch = (p) => {
    flag(true)
    set((old) => ({ ...old, ...p }))
  }
  const [sceneId, pickScene] = useState(scene || '')
  const key = useId()
  const root = useRef<HTMLDivElement>(null)
  useEffect(
    () => () => {
      urls.current.forEach((url) => URL.revokeObjectURL(url))
    },
    [],
  )
  useEffect(() => {
    if (!dirty) return
    const protect = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', protect)
    return () => window.removeEventListener('beforeunload', protect)
  }, [dirty])
  async function upload(files: File[]) {
    if (c.pictures.length + files.length > 50) {
      toast(tr('Up to 50 images per board.'))
      return
    }
    wait(true)
    try {
      const pictures = c.pictures.slice()
      for (const f of files) {
        const { src, file } = await prepare(f)
        const url=URL.createObjectURL(file)
      urls.current.push(url)
      updateURLs(old=>({...old,[src]:url}))
        pending.current[src] = file
        pictures.push({ id: uid(), src, caption: '' })
      }
      patch({ pictures })
    } catch {
      toast(tr('Choose a different image.'))
    } finally {
      wait(false)
    }
  }
  async function submit() {
    if (!c.name.trim() || (c.parent && !c.title.trim())) {
      toast(tr('Enter a character and a production title where applicable.'))
      show(!c.name.trim() ? 'Profile' : 'Productions')
      return
    }
    if (c.scenes.some((s) => !s.name.trim())) {
      show('Scenes')
      toast(tr('Name every scene.'))
      return
    }
    if (c.nodes.some((n) => !n.name.trim())) {
      show('Map')
      toast(tr('Name every character.'))
      return
    }
    if (c.journal.some((j) => !j.date)) {
      show('Productions')
      toast(tr('Enter a rehearsal date.'))
      return
    }
    const files = Object.fromEntries(
      Object.entries(pending.current).filter(([src]) => c.pictures.some((p) => p.src === src)),
    )
    if (Object.values(files).reduce((a, b) => a + b.size, 0) > 24000000) {
      toast(tr('Save fewer images at once.'))
      return
    }
    const next = { ...c, name: c.name.trim(), title: c.title.trim(), updated: Date.now() }
    if (await save(next, false, files)) {
      pending.current = {}
      set({ ...next, rev: c.rev + 1 })
      flag(false)
      toast(tr('Saved'))
    }
  }
  function download(s?: Scene) {
    const text = exportText(c, o?.title || c.opera, data.actingTemplate?.questions, formatter(lang).tr, s)
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob(['\ufeff', text], { type: 'text/plain;charset=utf-8' }))
    a.download = [c.name || c.role, c.title, s?.name].filter(Boolean).join(' - ') + '.txt'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 30000)
  }
  const editFields = (fields: Values) => patch({ fields })
  const methods = Object.keys(c.fields).filter((k) => k.startsWith('✦ '))
  const tabs = sections.map((k) => (c.parent && k === 'Productions' ? 'Production' : k))
  return (
    <div ref={root} className="ch-editor" data-unsaved-character={dirty || processing ? 'true' : undefined}>
      <div className="ch-head">
        <Art index={o?.art ?? -1} />
        <ModalHeader
          title={c.name || tr('New character')}
          caption={[o?.title, c.title || tr(c.parent ? 'Production' : 'Original study')]
            .filter(Boolean)
            .join(' · ')}
        />
      </div>
      <Reading key={c.id+c.name} task="character" subject={[o?.composer,o?.title,c.name,c.title].filter(Boolean).join(' · ')}/>
      <ListId.Provider value={key}>
        <fieldset disabled={busy || processing}>
          <Segmented className="ch-tabs">
            {sections.map((k, i) => (
              <button
                key={k}
                aria-pressed={tab === k}
                onClick={() => {
                  show(k)
                  root.current?.closest('dialog')?.scrollTo(0, 0)
                }}
              >
                {tr(tabs[i])}
              </button>
            ))}
          </Segmented>
          <datalist id={key + '-verbs'}>
            {verbs.map((v) => (
              <option key={v} value={v} label={tr(v)} />
            ))}
          </datalist>
          <datalist id={key + '-cast'}>
            {[...new Set([...(o?.roles || []).map((r) => r.name), ...c.nodes.map((n) => n.name)])].map(
              (n) => (
                <option key={n} value={n} />
              ),
            )}
          </datalist>
          {(tab === 'Profile' || tab === 'Productions') && (
            <Backlinks target={{ kind: 'character', id: c.id }} />
          )}
          {tab === 'Profile' && (
            <>
              <div className="ch-pairs">
                <Field title={tr('Opera')}>
                  <Select
                    literal
                    label={tr('Opera')}
                    value={c.opera}
                    options={[
                      ...(!o ? [[c.opera, tr('Entry removed')] as [string, string]] : []),
                      ...works.map((w) => [w.id, w.title] as [string, string]),
                    ]}
                    onChange={(id) => patch({ opera: id, name: '', role: '' })}
                  />
                </Field>
                <Field title={tr('Character name')}>
                  <input
                    maxLength={150}
                    list={key + '-cast'}
                    placeholder={tr('Choose or type a role')}
                    value={c.name}
                    onChange={(e) =>
                      patch({
                        name: e.target.value,
                        role: o?.roles.find((r) => r.name === e.target.value)?.name || '',
                      })
                    }
                  />
                </Field>
              </div>
              {o && (
                <div className="ch-cast">
                  {!c.name &&
                    o.roles.map((r) => (
                      <button key={r.name} onClick={() => patch({ name: r.name, role: r.name })}>
                        {r.name}
                      </button>
                    ))}
                  {c.name && (
                    <small>
                      {[
                        o.composer,
                        ...(o.roles.find((v) => v.name === c.role)?.voices || []).map(tr),
                        ...connections(data, o)
                          .filter((v) => v.role === c.name)
                          .map((v) => v.piece.title),
                      ].join(' · ')}
                    </small>
                  )}
                </div>
              )}
              <Groups groups={profileGroups} first values={c.fields} change={editFields} />
              <Group title="Custom methods">
                {methods.map((k) => (
                  <div key={k} className="ch-row">
                    <Field title={k.slice(2)}>
                      <textarea
                        maxLength={8000}
                        value={c.fields[k]}
                        onChange={(e) => editFields({ ...c.fields, [k]: e.target.value })}
                      />
                    </Field>
                    <button
                      className="iconbtn delete"
                      aria-label={tr('Remove') + ' · ' + k}
                      onClick={() => {
                        const copy = { ...c.fields }
                        delete copy[k]
                        editFields(copy)
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
                <div className="ch-row">
                  <input
                    maxLength={110}
                    aria-label={tr('Method name')}
                    placeholder={tr('Method name')}
                    value={method}
                    onChange={(e) => type(e.target.value)}
                  />
                  <button
                    className="btn outline"
                    disabled={!method.trim() || methods.includes('✦ ' + method.trim())}
                    onClick={() => {
                      editFields({ ...c.fields, ['✦ ' + method.trim()]: '' })
                      type('')
                    }}
                  >
                    <Plus />
                    {tr('Add method')}
                  </button>
                </div>
              </Group>
              <Questions c={c} patch={patch} />
            </>
          )}
          {tab === 'Scenes' && (
            <Scenes c={c} o={o} id={sceneId} choose={pickScene} patch={patch} download={download} />
          )}
          {tab === 'Map' && <RelationshipMap c={c} patch={patch} />}
          {tab === 'Moodboard' && <Board c={c} patch={patch} upload={upload} previews={previews} />}
          {tab === 'Productions' &&
            (!c.parent && dirty ? (
              <p className="hint">{tr('Save changes before creating a production.')}</p>
            ) : (
              <Productions c={c} patch={patch} />
            ))}
          {tab === 'Compare' && (
            <Compare
              c={c}
              previews={previews}
              restore={(v) => {
                patch(v)
                show('Profile')
              }}
            />
          )}
          <div className="ch-tools">
            <button className="inline" onClick={() => download()}>
              <Download size={15} />
              {tr('Export study')}
            </button>
            <Select
              label={tr('Export language')}
              value={lang}
              small
              literal
              options={[
                ['en', 'English'],
                ['ru', 'Русский'],
                ['de', 'Deutsch'],
              ]}
              onChange={(v) => setLang(v as Locale)}
            />
            {!!c.rev && (
              <button
                className="inline muted"
                onClick={async () => {
                  if (
                    confirm(tr(c.archived ? 'Restore this study?' : 'Archive this study?')) &&
                    (await save({ ...c, archived: !c.archived }, false))
                  )
                    closeSaved()
                }}
                disabled={dirty}
              >
                <Archive size={15} />
                {tr(c.archived ? 'Restore' : 'Archive')}
              </button>
            )}
          </div>
        </fieldset>
      </ListId.Provider>
      <div className="ch-foot">
        <small role="status">
          {tr(
            processing
              ? 'Preparing images…'
              : dirty
                ? 'Unsaved changes'
                : c.rev
                  ? 'Saved'
                  : c.parent
                    ? 'New production'
                    : 'New character',
          )}
          {c.rev ? ' · ' + tr('Version') + ' ' + c.rev : ''}
        </small>
        {!dirty && !!c.rev ? (
          <button className="btn gold" disabled={processing || busy} onClick={closeSaved}>
            <Check />
            {tr('Done')}
          </button>
        ) : (
          <button className="btn gold" disabled={processing || busy} onClick={submit}>
            <Check />
            {tr('Save')}
          </button>
        )}
      </div>
    </div>
  )
}
