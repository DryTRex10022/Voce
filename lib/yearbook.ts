import {
  chapters,
  initial,
  uid,
  type Entry,
  type Data,
  type BookItem,
  type Milestone,
  type YearDraft,
  type YearEdition,
  type Piece,
} from './studio'
export type Category = Milestone['category']
type Translate = (s: string) => string
export type Moment = BookItem & { language?: string; discipline?: string; unique?: string }
export const artPath = (v: number) => (v === 13 ? '/theatre.webp' : '/cover-' + v + '.webp')
export const picturePath = (v: string) =>
  v.startsWith('art') ? artPath(Number(v.slice(3))) : '/api/character?image=' + v
const memorized = (p: Piece) => p.stage === 'Memorized' || p.preparation?.Memorization === 100
const prepared = (p: Piece) => ['Performance ready', 'Performed'].includes(p.stage)
const keyOf = (e: { kind: string; id: string }) => e.kind + '/' + e.id
// Record a date at the transition. A due date, a later edit or an old undated state cannot establish it.
export function withDates(entry: Entry, d: Data, now: string): Entry {
  if (entry.kind === 'piece') {
    const old = d.allPieces.find((p) => p.id === entry.id)
    return {
      ...entry,
      addedOn:
        old?.addedOn ??
        entry.addedOn ??
        (!old && !entry.rev && !initial.some((e) => e.id === entry.id) ? now : undefined),
      memorizedOn:
        old?.memorizedOn ??
        entry.memorizedOn ??
        (memorized(entry) && (!old || !memorized(old)) ? now : undefined),
      preparedOn:
        old?.preparedOn ??
        entry.preparedOn ??
        (prepared(entry) && (!old || !prepared(old)) ? now : undefined),
    }
  }
  if (entry.kind === 'resource') {
    const old = d.resources.find((r) => r.id === entry.id)
    return {
      ...entry,
      finishedOn:
        entry.status !== 'Completed'
          ? undefined
          : (old?.finishedOn ?? entry.finishedOn ?? (old?.status !== 'Completed' ? now : undefined)),
    }
  }
  if (entry.kind === 'character')
    return {
      ...entry,
      startedOn:
        d.characters.find((c) => c.id === entry.id)?.startedOn ?? (!entry.rev ? now : entry.startedOn),
    }
  return entry
}
export function blankMoment(date: string, category: Category = 'Milestone'): Milestone {
  return { kind: 'milestone', id: uid(), rev: 0, date, category, title: '', notes: '', pictures: [] }
}
const books = { Book: 'Book completed', Course: 'Course completed', Article: 'Article read' } as const
const calls = { Auditions: 'Audition', Competitions: 'Competition' } as const
function shelf(c: string): BookItem['chapter'] {
  if (['Performance', 'Role performed', 'Opera production', 'Audition', 'Competition'].includes(c))
    return chapters[0]
  if (
    [
      'Role studied',
      'New repertoire',
      'Character analysis',
      'Full role completed',
      'Memorized piece',
      'Prepared piece',
      'Role journal',
    ].includes(c)
  )
    return chapters[1]
  if (['Course completed', 'Book completed', 'Article read', 'Artistic discovery'].includes(c))
    return chapters[3]
  if (['Photograph', 'Monthly reflection', 'Milestone', 'Reflection', 'Favorite recording'].includes(c))
    return chapters[4]
  return chapters[2]
}
export type LinkChoice = {
  source: string
  title: string
  detail?: string
  language?: string
  discipline?: Milestone['discipline']
  date?: string
}
export function sources(d: Data, category: Category): LinkChoice[] {
  const out: LinkChoice[] = []
  function add(e: { kind: string; id: string }, title: string, detail?: string, more?: Partial<LinkChoice>) {
    out.push({ source: keyOf(e), title, detail, ...more })
  }
  if (
    [
      'New repertoire',
      'Memorized piece',
      'Prepared piece',
      'Performance',
      'Artistic discovery',
      'Milestone',
    ].includes(category)
  )
    for (const p of d.pieces) add(p, p.title, p.composer, { language: p.language })
  if (
    [
      'Role studied',
      'Role performed',
      'Full role completed',
      'Character analysis',
      'Opera production',
      'Milestone',
    ].includes(category)
  )
    for (const c of d.characters) add(c, c.name, c.title || c.role)
  for (const r of d.resources)
    if (
      books[r.format as keyof typeof books] === category ||
      ['Artistic discovery', 'Milestone'].includes(category)
    )
      add(r, r.title, r.author, { discipline: r.subject })
  if (['Favorite recording', 'Vocal development', 'Milestone'].includes(category))
    for (const r of d.clips) add(r, r.title, r.date, { date: r.date })
  if (
    ['Performance', 'Competition', 'Audition', 'Milestone', 'Opera production', 'Role performed'].includes(
      category,
    )
  ) {
    for (const e of d.appointments)
      if (
        e.category === category ||
        category === 'Milestone' ||
        (e.category === 'Performance' && ['Role performed', 'Opera production'].includes(category))
      )
        add(e, e.title, e.date, { date: e.date })
    for (const a of d.applications)
      if (calls[a.category as keyof typeof calls] === category || category === 'Milestone')
        add(a, a.title, a.organization, { date: a.start })
    for (const p of d.programmes)
      if (p.event === category || ['Milestone', 'Performance', 'Role performed'].includes(category))
        add(p, p.title, p.date, { date: p.date })
  }
  return out
}
export type Pending = Omit<Milestone, 'kind' | 'id' | 'rev' | 'pictures' | 'notes'>
export function catalogue(d: Data, now: string, tr: Translate = (x) => x) {
  const items: Moment[] = []
  const pending: Pending[] = []
  const valid = (date?: string) =>
    !!date &&
    date <= now &&
    date >= '1900-01-01' &&
    Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().slice(0, 10) === date
  const confirmed = new Set(
    d.milestones.filter((m) => valid(m.date) && m.source).map((m) => m.source + ':' + m.category),
  )
  const add = (
    source: string,
    category: string,
    date: string | undefined,
    title: string,
    body = '',
    more: Partial<Moment> = {},
    suffix = '',
  ) => {
    if (!date || !valid(date) || confirmed.has(source + ':' + category)) return
    items.push({
      key: source + suffix,
      source,
      category,
      chapter: shelf(category),
      date,
      title,
      body,
      pictures: [],
      ...more,
    })
  }
  const suggest = (
    source: string,
    category: Category,
    title: string,
    date = '',
    more: Partial<Pending> = {},
  ) => {
    if (!confirmed.has(source + ':' + category) && (!date || valid(date)))
      pending.push({ source, category, title, date, ...more })
  }
  for (const m of d.milestones) {
    const meta =
      m.category === 'Course completed' && m.discipline
        ? tr(m.discipline)
        : m.category === 'Prepared piece'
          ? m.language
          : ''
    add(keyOf(m), m.category, m.date, m.title, [meta, m.notes].filter(Boolean).join('\n'), {
      pictures: m.pictures.length
        ? m.pictures
        : ['Role studied', 'Opera production'].includes(m.category)
          ? d.characters
              .find((c) => keyOf(c) === m.source)
              ?.pictures.map(({ src, caption }) => ({ src, caption })) || []
          : [],
      recording:
        m.category === 'Favorite recording' && m.source?.startsWith('clip/') ? m.source.slice(5) : undefined,
      unique: m.source,
      language: m.language,
      discipline: m.discipline,
    })
  }
  for (const s of d.sessions) add(keyOf(s), s.type, s.date, s.focus, s.notes, { minutes: s.minutes })
  for (const v of d.voiceEntries) add(keyOf(v), v.category, v.date, v.title, v.notes)
  for (const p of d.pieces) {
    if (!p.rev) continue
    const ref = keyOf(p),
      meta = [p.composer, p.language].filter(Boolean).join(' · ')
    if (!p.addedOn && !initial.some((e) => e.id === p.id)) suggest(ref, 'New repertoire', p.title)
    add(ref, 'New repertoire', p.addedOn, p.title, meta, {}, '/added')
    add(ref, 'Memorized piece', p.memorizedOn, p.title, meta, {}, '/memorized')
    add(ref, 'Prepared piece', p.preparedOn, p.title, meta, { language: p.language }, '/prepared')
    if (!p.memorizedOn && memorized(p)) suggest(ref, 'Memorized piece', p.title)
    if (!p.preparedOn && prepared(p)) suggest(ref, 'Prepared piece', p.title, '', { language: p.language })
  }
  for (const r of d.resources) {
    const c = books[r.format as keyof typeof books]
    if (!c || r.status !== 'Completed') continue
    if (!r.finishedOn) suggest(keyOf(r), c, r.title, '', { discipline: r.subject })
    else
      add(keyOf(r), c, r.finishedOn, r.title, [r.author, tr(r.subject)].filter(Boolean).join(' · '), {
        discipline: r.subject,
      })
  }
  for (const c of d.characters) {
    const ref = keyOf(c),
      category = c.parent ? 'Opera production' : 'Role studied'
    const first = c.journal.map((j) => j.date).sort()[0]
    const date = c.startedOn || first
    if (!date) suggest(ref, category, c.name)
    add(ref, category, date, c.name, c.title, {
      pictures: c.pictures.map(({ src, caption }) => ({ src, caption })),
    })
    for (const j of c.journal)
      add(
        ref,
        'Role journal',
        j.date,
        c.name,
        Object.values(j.fields).filter(Boolean).join('\n').slice(0, 18000),
        {},
        '/journal/' + j.id,
      )
  }
  for (const a of d.applications) {
    const cat = calls[a.category as keyof typeof calls]
    if (!cat) continue
    const date = a.end || a.start
    if (a.status === 'Completed' && date)
      add(keyOf(a), cat, date, a.title, [a.organization, a.city].filter(Boolean).join(' · '))
    else if (a.status === 'Completed' || (date && a.status === 'Invited'))
      suggest(keyOf(a), cat, a.title, date)
  }
  for (const e of d.appointments)
    if (e.category === 'Performance' || e.category === 'Competition' || e.category === 'Audition')
      suggest(keyOf(e), e.category, e.title, e.date)
  for (const p of d.programmes)
    if (p.date && ['Audition', 'Competition', 'Concert', 'Recital'].includes(p.event))
      suggest(
        keyOf(p),
        p.event === 'Competition' || p.event === 'Audition' ? p.event : 'Performance',
        p.title,
        p.date,
      )
  items.sort(chronology)
  return { items, pending }
}
export const chronology = (a: BookItem, b: BookItem) =>
  a.date.localeCompare(b.date) || a.key.localeCompare(b.key)
export const houses = {
  Vox: 'Vocal Development',
  Musica: 'Repertoire',
  Persona: 'Character and Acting',
  Sapientia: 'Knowledge and Education',
  Scaena: 'Performance',
  Hereditas: 'Artistic Legacy',
}
type Medal = {
  id: string
  name: string
  house: keyof typeof houses
  description: string
  target: number
  categories: string[]
  hidden?: boolean
  distinct?: 'work' | 'language' | 'discipline'
}
export const medals: Medal[] = [
  {
    id: 'prima',
    house: 'Scaena',
    name: 'Prima Voce',
    description: 'Document a first performance.',
    target: 1,
    categories: ['Performance', 'Role performed'],
  },
  {
    id: 'vox',
    house: 'Vox',
    name: 'Vox Nova',
    description: 'Record a milestone in your vocal development.',
    target: 1,
    categories: ['Voice milestone', 'Vocal development'],
  },
  {
    id: 'memory',
    house: 'Musica',
    name: 'Memoria I',
    description: 'Memorize ten pieces.',
    target: 10,
    categories: ['Memorized piece'],
    distinct: 'work',
  },
  {
    id: 'character',
    house: 'Persona',
    name: 'Magister Personae',
    description: 'Complete ten character analyses.',
    target: 10,
    categories: ['Character analysis'],
    distinct: 'work',
  },
  {
    id: 'books',
    house: 'Sapientia',
    name: 'Humanista',
    description: 'Finish twenty-five books.',
    target: 25,
    categories: ['Book completed'],
    distinct: 'work',
  },
  {
    id: 'legacy',
    house: 'Hereditas',
    name: 'Testimonium',
    description: 'Save a personal reflection.',
    target: 1,
    categories: ['Reflection', 'Monthly reflection'],
  },
  {
    id: 'languages',
    house: 'Musica',
    name: 'Polyglotta',
    description: 'Prepare repertoire in five languages.',
    target: 5,
    categories: ['Prepared piece'],
    distinct: 'language',
  },
  {
    id: 'role',
    house: 'Persona',
    name: 'Magnum Opus',
    description: 'Complete a full opera role.',
    target: 1,
    categories: ['Full role completed'],
  },
  {
    id: 'courses',
    house: 'Sapientia',
    name: 'Renaissance Artist',
    description: 'Complete courses in five artistic disciplines.',
    target: 5,
    categories: ['Course completed'],
    distinct: 'discipline',
  },
  {
    id: 'memory2',
    house: 'Musica',
    name: 'Memoria II',
    description: 'Memorize twenty-five pieces.',
    target: 25,
    categories: ['Memorized piece'],
    distinct: 'work',
  },
  {
    id: 'lesson',
    house: 'Vox',
    name: 'Bel Canto',
    description: 'Document ten singing lessons.',
    target: 10,
    categories: ['Lesson'],
  },
  {
    id: 'echo',
    house: 'Hereditas',
    name: 'Echo',
    description: 'Choose a favorite recording.',
    target: 1,
    categories: ['Favorite recording'],
    hidden: true,
  },
]
const normalize = (s: string) => s.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ')
export function collection(items: Moment[]) {
  return medals.map((m) => {
    const seen = new Set<string>()
    const works = new Set<string>()
    const evidence = items
      .filter((i) => m.categories.includes(i.category))
      .sort(chronology)
      .filter((i) => {
        const ref = i.unique || (!i.source?.startsWith('milestone/') ? i.source : undefined)
        const raw =
          m.distinct === 'language'
            ? i.language
            : m.distinct === 'discipline'
              ? i.discipline
              : m.distinct === 'work'
                ? ref || i.title
                : i.key
        const key = normalize(raw || '')
        if (!key || seen.has(key)) return false
        if (ref && m.distinct && works.has(ref)) return false
        if (ref) works.add(ref)
        seen.add(key)
        return true
      })
      .slice(0, m.target)
    return { ...m, evidence, date: evidence[m.target - 1]?.date }
  })
}
export function studioArchive(d: Data, now: string, tr: Translate = (x) => x) {
  const { items, pending } = catalogue(d, now, tr)
  const awards = collection(items)
  const events: BookItem[] = items.map(({ unique, language, discipline, ...item }) => item)
  for (const a of awards)
    if (a.date)
      events.push({
        key: 'medal/' + a.id,
        source: 'medal/' + a.id,
        date: a.date,
        title: a.name,
        category: a.house,
        chapter: 'Achievements',
        body: tr(a.description),
        pictures: [],
      })
  return { awards, events: events.sort(chronology), pending }
}
export function newDraft(year: string, byline: string, tr: Translate = (x) => x): YearDraft {
  return {
    kind: 'yearDraft',
    id: year,
    rev: 0,
    year,
    title: tr('My Year in Music'),
    art: 13,
    byline,
    intro: '',
    closing: '',
    order: [],
    changes: {},
    chapters: chapters.map((key, i) => ({ key, heading: '', art: [10, 0, 6, 7, 4, 9][i] })),
  }
}
export function arranged(d: YearDraft, events: BookItem[], showOmitted = false) {
  const order = new Map(d.order.map((key, i) => [key, i]))
  const result: BookItem[] = []
  for (const c of d.chapters) {
    const group = events
      .filter(
        (i) =>
          i.chapter === c.key && i.date.startsWith(d.year + '-') && (showOmitted || !d.changes[i.key]?.omit),
      )
      .sort((a, b) => (order.get(a.key) ?? Infinity) - (order.get(b.key) ?? Infinity) || chronology(a, b))
    for (const item of group) {
      const change = d.changes[item.key]
      result.push({
        ...item,
        title: change?.title ?? item.title,
        body: change?.body ?? item.body,
        pictures: change?.noImages ? [] : item.pictures,
      })
    }
  }
  return result
}
export function editionOf(d: YearDraft, items: BookItem[], locale: YearEdition['locale']): YearEdition {
  const { changes, order, ...meta } = d
  return structuredClone({
    ...meta,
    kind: 'yearEdition',
    id: uid(),
    rev: 0,
    created: Date.now(),
    locale,
    items,
  })
}
export function shiftItem<T>(list: T[], index: number, delta: number) {
  const result = [...list]
  if (index + delta >= 0 && index + delta < list.length)
    result.splice(index + delta, 0, ...result.splice(index, 1))
  return result
}
export function statistics(items: BookItem[]) {
  const total = (...values: string[]) =>
    items.filter((i) => i.chapter !== 'Achievements' && values.includes(i.category)).length
  return {
    Performances: total('Performance', 'Role performed'),
    'Practice time': items.filter((i) => i.category === 'Practice').reduce((n, i) => n + (i.minutes || 0), 0),
    'New repertoire': total('New repertoire'),
    Achievements: items.filter((i) => i.chapter === 'Achievements').length,
    'Auditions & competitions': total('Competition', 'Audition'),
    'Roles studied': total('Role studied'),
    Courses: total('Course completed'),
    'Books & articles': total('Book completed', 'Article read'),
  }
}
