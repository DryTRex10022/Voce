import { uid, type Resource, type Lecture, type StudyLink, type Data, type Unit } from './studio'
export function createResource(format: Resource['format'] = 'Book'): Resource {
  return {
    kind: 'resource',
    id: uid(),
    rev: 0,
    title: '',
    author: '',
    subject: 'Music',
    format,
    tags: '',
    url: '',
    notes: '',
    practice: '',
    progress: 0,
    status: 'Planned',
    marks: [],
    links: [],
    modules: [],
    updated: Date.now(),
  }
}
export const lecture = (title: string): Lecture => ({
  id: uid(),
  title,
  url: '',
  notes: '',
  practice: '',
  assignment: '',
  submitted: false,
  done: false,
})
export const unit = (title: string): Unit => ({ id: uid(), title, lectures: [] })
export const lectures = (r: Resource) => r.modules.flatMap((m) => m.lectures)
export function courseProgress(r: Resource) {
  const all = lectures(r),
    done = all.filter((l) => l.done).length
  const tasks = all.filter((l) => l.assignment.trim() && !l.submitted)
  const next = all.find((l) => !l.done)
  return { done, count: all.length, next, tasks }
}
export function normalize(r: Resource): Resource {
  const { done, count } = courseProgress(r)
  const progress = r.format === 'Course' && count ? Math.floor((done * 100) / count) : r.progress
  const status =
    progress === 100
      ? 'Completed'
      : progress || r.status === 'In progress' || r.status === 'Completed'
        ? 'In progress'
        : 'Planned'
  return { ...r, progress, status }
}
export const keyFor = (x: StudyLink) => [x.kind, x.id, x.scene].join('/')
export function destinations(d: Data, omit: string) {
  const rows: { ref: StudyLink; title: string; group: string }[] = []
  for (const r of d.resources)
    if (r.id !== omit) rows.push({ ref: { kind: 'resource', id: r.id }, title: r.title, group: 'Academy' })
  for (const p of d.pieces)
    rows.push({ ref: { kind: 'piece', id: p.id }, title: p.title, group: 'Repertoire' })
  for (const c of d.characters) {
    const name = [c.name, c.title].filter(Boolean).join(' · ')
    rows.push({
      ref: { kind: 'character', id: c.id },
      title: name,
      group: c.parent ? 'Productions' : 'Characters',
    })
    for (const s of c.scenes)
      rows.push({
        ref: { kind: 'scene', id: c.id, scene: s.id },
        title: name + ' · ' + s.name,
        group: 'Scenes',
      })
  }
  for (const e of d.exercises)
    rows.push({ ref: { kind: 'exercise', id: e.id }, title: e.title, group: 'Exercises' })
  return rows
}
export function referring(d: Data, ref: StudyLink) {
  const hit = (x: StudyLink) =>
    keyFor(x) === keyFor(ref) || (ref.kind === 'character' && x.kind === 'scene' && x.id === ref.id)
  return d.resources.flatMap((item) => {
    const marks = item.marks.filter((m) => m.links.some(hit))
    return marks.length || item.links.some(hit) ? [{ item, marks }] : []
  })
}
export function searchBody(r: Resource, tr: (s: string) => string) {
  return [
    r.author,
    tr(r.format),
    tr(r.subject),
    r.tags,
    r.notes,
    r.practice,
    r.source,
    r.document?.name,
    ...r.marks.flatMap((m) => [m.location, m.notes, m.quote, m.practice]),
    ...r.modules.flatMap((m) => [
      m.title,
      ...m.lectures.flatMap((l) => [l.title, l.notes, l.assignment, l.practice]),
    ]),
  ]
    .filter(Boolean)
    .join(' · ')
}
export const resourceURL = (r: Resource, slot: string) =>
  '/api/score?resource=' + encodeURIComponent(r.id) + '&' + slot + '=1&v=' + r.rev
export function cover(r: Resource) {
  if (r.photo) return resourceURL(r, 'photo')
  let n = 0
  for (const c of r.title) n = (n * 31 + c.charCodeAt(0)) % 13
  return '/cover-' + n + '.webp'
}
export function seek(link: string, location: string) {
  const stamp = /^(?:(\d{1,3}):)?(\d{1,3}):([0-5]\d)$/.exec(location.trim())
  if (!stamp || !link) return ''
  try {
    const u = new URL(link)
    if (!/^(?:www\.|m\.)?(?:youtube\.com|youtu\.be)$/.test(u.hostname) || u.protocol !== 'https:') return ''
    u.searchParams.set(
      't',
      String(Number(stamp[1] || 0) * 3600 + Number(stamp[2]) * 60 + Number(stamp[3])) + 's',
    )
    return u.href
  } catch {
    return ''
  }
}
