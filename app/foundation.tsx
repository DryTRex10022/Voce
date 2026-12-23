'use client'
import { aiEnabled } from '@/lib/ai-availability'
import { useMemo, useState, useEffect, useRef } from 'react'
import {
  Search,
  BookOpen,
  Disc3,
  ListMusic,
  LibraryBig,
  CalendarDays,
  Target,
  CheckCircle2,
  CircleDashed,
  CircleDot,
  ShieldCheck,
  NotebookPen,
} from 'lucide-react'
import { ModalHeader, useStudio, type Modal } from './context'
import { useText } from './locale'
import { library, lookup, searchBody } from '@/lib/opera'
import { libraryLinks, journalText } from '@/lib/vocal'
import { searchBody as academyText, cover } from '@/lib/academy'
import { coverSrc } from './artwork'
import type { Data } from '@/lib/studio'

const phases = [
  ['Foundation', 'Navigation, private storage, search and language settings.', 'Complete'],
  [
    'Repertoire 2.0',
    aiEnabled ? 'Catalogue, preparation, recordings, programme timing and exports are available. AI artwork still requires a provider.' : 'Catalogue, preparation, recordings, programme timing and exports are available.',
    'Partial',
  ],
  [
    'Diction & memorization',
    aiEnabled ? 'Open Text & Diction for IPA, translations and source review. Verify OpenRouter in AI Settings.' : 'Open Text & Diction for IPA, translations and source review.',
    'Partial',
  ],
  [
    'Opera Lab',
    aiEnabled ? 'Sourced works, scenes, roles and study lists are available. AI expansion needs a provider.' : 'Sourced works, scenes, roles and study lists are available.',
    'Partial',
  ],
  [
    'Characters & productions',
    aiEnabled ? 'Character studies, scenes, maps and productions are available. AI images and analysis need a provider.' : 'Character studies, scenes, maps and productions are available.',
    'Partial',
  ],
  [
    'Vocal Studio',
    'Voice history, journal, exercises, recordings and preparation routines are available.',
    'Complete',
  ],
  [
    'Career & calendar',
    aiEnabled ? 'Applications, programme checks, CVs, events and reminders are available. AI review needs a provider.' : 'Applications, programme checks, CVs, events and reminders are available.',
    'Partial',
  ],
  ['Academy & Opera World', 'News sources, course tracking and linked resources. Live feed availability varies.', 'Partial'],
  ['Achievements & Artist Yearbook', 'Personal milestones and a printable annual archive.', 'Complete'],
  [
    'Final review',
    'Backups with files, restore previews, private record links and browser accessibility checks are available. Physical iPhone and iPad testing remains open.',
    'Partial',
  ],
]
export function Roadmap() {
  const { tr } = useText()
  return (
    <>
      <ModalHeader title={tr('Development checklist')} caption="VOCE" />
      <p className="hint">
        {aiEnabled ? tr('OpenRouter can prepare diction and translation drafts. Covers use studio artwork or your photos.') : tr('Covers use studio artwork or your photos.')}
      </p>
      <ol className="phase-list">
        {phases.map(([title, details, status], i) => {
          const Icon = status === 'Complete' ? CheckCircle2 : status === 'Partial' ? CircleDot : CircleDashed
          return (
            <li key={title}>
              <Icon size={18} />
              <div className="grow">
                <b>
                  {i + 1}. {tr(title)}
                </b>
                <small>{tr(details)}</small>
              </div>
              <span>{tr(status)}</span>
            </li>
          )
        })}
      </ol>
    </>
  )
}
export function PrivateSettings() {
  const { tr } = useText()
  const { open } = useStudio()
  return (
    <div className="privacy-line">
      <ShieldCheck size={18} />
      <small>{tr('Private · Only you')}</small>
      <button type="button" className="inline" onClick={() => open({ kind: 'roadmap' })}>
        {tr('Development checklist')}
      </button>
    </div>
  )
}
type Result = { title: string; kind: string; body: string; panel: Modal; icon: typeof Search; img?: string }
function indexData(d: Data, tr: (s: string) => string) {
  const names = new Map(d.pieces.map((p) => [p.id, p.title]))
  const rows: Result[] = []
  for (const item of d.milestones)
    rows.push({
      kind: 'Personal archive',
      title: item.title,
      body: [tr(item.category), item.date, item.notes].join(' · '),
      panel: { kind: 'milestone', item },
      icon: NotebookPen,
    })
  for (const item of d.resources)
    rows.push({
      kind: item.format === 'Course' ? 'Courses' : 'Academy',
      title: item.title,
      body: academyText(item, tr),
      panel: { kind: 'resource', item },
      icon: BookOpen,
      img: cover(item),
    })
  for (const p of d.pieces)
    rows.push({
      kind: 'Repertoire',
      title: p.title,
      body: [
        p.composer,
        p.work,
        p.role,
        p.period,
        p.composed,
        p.family,
        p.feedback,
        p.history,
        p.musicalKey,
        p.range,
        p.tessitura,
        p.language,
        p.category,
        p.stage,
        tr(p.stage),
        p.notes,
        p.lyrics,
        p.ipa,
        ...Object.values(p.studyText || {}),
        p.score?.name,
        p.ipaPdf?.name,
      ]
        .filter(Boolean)
        .join(' · '),
      panel: { kind: 'detail', item: p },
      icon: LibraryBig,
      img: coverSrc(p),
    })
  for (const l of d.programmes)
    rows.push({
      kind: 'Lists',
      title: l.title,
      body: [l.event, l.date, l.description, l.notes, ...l.pieces.map((i) => names.get(i))]
        .filter(Boolean)
        .join(' · '),
      panel: { kind: 'programme', item: l },
      icon: ListMusic,
      img: coverSrc(l),
    })
  for (const item of d.applications)
    rows.push({
      kind: 'Career',
      title: item.title,
      body: [
        tr(item.category),
        tr(item.status),
        item.organization,
        item.country,
        item.city,
        item.deadline,
        ...Object.values(item.fields),
        ...item.tasks.map((t) => t.title),
      ].join(' · '),
      panel: { kind: 'application', item },
      icon: NotebookPen,
    })
  for (const item of d.appointments)
    rows.push({
      kind: 'Calendar',
      title: item.title,
      body: [tr(item.category), item.date, item.location, item.course, item.notes].join(' · '),
      panel: { kind: 'appointment', item },
      icon: CalendarDays,
    })
  for (const item of d.cvs)
    rows.push({
      kind: 'Private CV',
      title: item.title,
      body: [item.name, item.voice, ...Object.values(item.fields)].join(' · '),
      panel: { kind: 'cv', item },
      icon: NotebookPen,
    })
  const links = libraryLinks(d, tr)
  for (const item of d.voiceEntries)
    rows.push({
      kind: 'Voice biography',
      title: item.title,
      body: journalText(item, links, tr),
      panel: { kind: 'voiceEntry', item },
      icon: NotebookPen,
    })
  for (const item of d.exercises)
    rows.push({
      kind: 'Exercises',
      title: item.title,
      body: [
        tr(item.category),
        item.instructions,
        ...d.goals.filter((g) => item.goals.includes(g.id)).map((g) => g.title),
      ].join(' · '),
      panel: { kind: 'exercise', item },
      icon: Target,
    })
  for (const item of d.routines)
    rows.push({
      kind: item.stage ? 'Before the Stage' : 'Warm-ups',
      title: item.title,
      body: item.steps.map((s) => s.title + ' ' + s.instructions).join(' · '),
      panel: { kind: 'routine', item },
      icon: ListMusic,
    })
  for (const s of d.sessions)
    rows.push({
      kind: 'Practice log',
      title: s.focus,
      body: [s.date, tr(s.type), s.notes, s.next, ...s.pieces.map((i) => names.get(i))]
        .filter(Boolean)
        .join(' · '),
      panel: { kind: 'session', item: s },
      icon: BookOpen,
    })
  for (const c of d.clips)
    rows.push({
      kind: 'Recordings',
      title: c.title,
      body: [c.date, names.get(c.piece), c.notes].filter(Boolean).join(' · '),
      panel: { kind: 'clip', item: c },
      icon: Disc3,
    })
  for (const g of d.goals)
    rows.push({
      kind: 'Goals',
      title: g.title,
      body: g.date + ' ' + g.notes,
      panel: { kind: 'goal', item: g },
      icon: Target,
    })
  for (const day of d.days)
    rows.push({
      kind: 'Calendar',
      title: day.id,
      body: day.tasks.map((t) => t.title).join(' · '),
      panel: { kind: 'day', item: day },
      icon: CalendarDays,
    })
  for (const o of library(d)) {
    const study = lookup(d, o.id)
    rows.push({
      kind: 'Opera Lab',
      title: o.title,
      body: [searchBody(o, tr), study.notes, ...study.sources.map((s) => s.name)].join(' · '),
      panel: { kind: 'opera', id: o.id },
      icon: BookOpen,
    })
  }
  for (const item of d.characters) {
    if (!item.archived)
      rows.push({
        kind: 'Characters',
        title: [item.name, item.title].filter(Boolean).join(' · '),
        body: [
          library(d).find((o) => o.id === item.opera)?.title,
          ...Object.values(item.fields),
          ...item.answers,
          ...item.scenes.flatMap((s) => [
            s.name,
            ...Object.values(s.fields),
            ...s.answers,
            ...s.beats.flatMap((b) => Object.values(b.fields)),
          ]),
          ...item.journal.flatMap((j) => Object.values(j.fields)),
          ...item.edges.flatMap((e) => [e.notes, e.power]),
        ]
          .filter(Boolean)
          .join(' · '),
        panel: { kind: 'character', item },
        icon: NotebookPen,
      })
  }
  return rows
}
function fold(s: string) {
  return s
    .toLowerCase()
    .replace(/ё/g, 'е')
    .normalize('NFD')
    .replace(/[\u0300-\u036f’'‘]/g, '')
    .replace(/ß/g, 'ss')
}
export function SearchStudio() {
  const { tr } = useText()
  const { data, open } = useStudio()
  const [q, set] = useState('')
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const n = requestAnimationFrame(() => input.current?.focus())
    return () => cancelAnimationFrame(n)
  }, [])
  const rows = useMemo(() => indexData(data, tr), [data, tr])
  const terms = fold(q.trim()).split(/\s+/)
  const matches = q.trim()
    ? rows
        .filter((r) => {
          const s = fold([tr(r.kind), r.title, r.body].join(' '))
          return terms.every((v) => s.includes(v))
        })
        .sort(
          (a, b) => Number(fold(b.title).startsWith(terms[0])) - Number(fold(a.title).startsWith(terms[0])),
        )
    : []
  return (
    <>
      <ModalHeader title={tr('Search studio')} caption="VOCE" />
      <input
        className="studio-query"
        type="search"
        ref={input}
        value={q}
        aria-label={tr('Search studio')}
        onChange={(e) => set(e.target.value)}
        placeholder={tr('Title, composer, text or notes')}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && matches.length && !e.nativeEvent.isComposing) open(matches[0].panel)
        }}
      />
      <div className="query-results">
        <small role="status">
          {!q.trim()
            ? tr('Search pieces, lists, sessions, recordings, goals and saved plans.')
            : matches.length
              ? tr('Results') + ' · ' + matches.length
              : tr('No matches')}
        </small>
        {matches.map(({ title, kind, body, panel, icon: Icon, img }, i) => {
          const start = Math.max(0, fold(body).indexOf(terms[0]) - 20)
          return (
            <button key={i} onClick={() => open(panel)}>
              {img ? <img alt="" src={img} loading="lazy" /> : <Icon size={20} />}
              <span className="grow cut">
                <b>{title}</b>
                <small>
                  {tr(kind)} · {start ? '…' : ''}
                  {body.slice(start, start + 115)}
                </small>
              </span>
            </button>
          )
        })}
      </div>
    </>
  )
}
