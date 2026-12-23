'use client'
import { useState } from 'react'
import { Link2, X, BookOpen } from 'lucide-react'
import { type StudyLink, type Data } from '@/lib/studio'
import { destinations, referring, keyFor } from '@/lib/academy'
import { useStudio, Select, type Modal } from './context'
import { useText } from './locale'
function resolve(d: Data, ref: StudyLink): Modal | undefined {
  if (ref.kind === 'piece') {
    const item = d.pieces.find((x) => x.id === ref.id)
    if (item) return { kind: 'detail', item }
  }
  if (ref.kind === 'exercise') {
    const item = d.exercises.find((x) => x.id === ref.id)
    if (item) return { kind: 'exercise', item }
  }
  if (ref.kind === 'resource') {
    const item = d.resources.find((x) => x.id === ref.id)
    if (item) return { kind: 'resource', item }
  }
  if (ref.kind === 'character' || ref.kind === 'scene') {
    const item = d.characters.find((x) => x.id === ref.id)
    if (item && (!ref.scene || item.scenes.some((x) => x.id === ref.scene)))
      return { kind: 'character', item, scene: ref.scene }
  }
}
export function Connections({
  omit,
  links,
  set,
}: {
  omit: string
  links: StudyLink[]
  set: (v: StudyLink[]) => void
}) {
  const { data, open } = useStudio(),
    { tr } = useText()
  const [group, show] = useState('Repertoire')
  const rows = destinations(data, omit)
  const choices = rows.filter((x) => x.group === group && !links.some((y) => keyFor(x.ref) === keyFor(y)))
  return (
    <div className="ac-links">
      <div className="ac-pair">
        <Select
          options={['Repertoire', 'Academy', 'Characters', 'Scenes', 'Productions', 'Exercises']}
          label={tr('Link to')}
          value={group}
          onChange={show}
        />
        <Select
          literal
          options={[
            ['', tr(choices.length ? 'Choose an item' : 'No items available')],
            ...choices.map<[string, string]>((x) => [keyFor(x.ref), x.title]),
          ]}
          label={tr('Choose an item')}
          value=""
          onChange={(v) => {
            const x = choices.find((row) => keyFor(row.ref) === v)
            if (x) set([...links, x.ref])
          }}
        />
      </div>
      {links.map((ref) => {
        const row = rows.find((x) => keyFor(x.ref) === keyFor(ref)),
          m = resolve(data, ref)
        return (
          <div key={keyFor(ref)} className="ac-between">
            <button type="button" className="inline" disabled={!m} onClick={() => m && open(m)}>
              <Link2 size={15} />
              {row ? tr(row.group) + ' · ' + row.title : tr('Entry removed')}
            </button>
            <button
              type="button"
              className="iconbtn"
              aria-label={tr('Unlink') + ' ' + (row?.title || '')}
              onClick={() => set(links.filter((x) => x !== ref))}
            >
              <X size={15} />
            </button>
          </div>
        )
      })}
    </div>
  )
}
export function Backlinks({ target }: { target: StudyLink }) {
  const { data, open } = useStudio(),
    { tr } = useText()
  const rows = referring(data, target)
  if (!rows.length) return null
  return (
    <section className="ac-back">
      <h3>{tr('From Academy')}</h3>
      {rows.map(({ item, marks }) => (
        <button
          type="button"
          className="inline"
          key={item.id}
          onClick={() => open({ kind: 'resource', item, mark: marks[0]?.id })}
        >
          <BookOpen size={16} />
          {item.title}
          {marks.length ? ' · ' + marks.map((m) => m.location || tr('Bookmark')).join(', ') : ''}
        </button>
      ))}
    </section>
  )
}
