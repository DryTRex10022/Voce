import {
  type Data,
  type Application,
  type Appointment,
  type CV,
  uid,
  shift,
  at,
  monday,
  zone,
  phases,
} from './studio'
export function newCall(): Application {
  return {
    kind: 'application',
    id: uid(),
    rev: 0,
    title: '',
    organization: '',
    city: '',
    country: '',
    status: 'Interested',
    category: 'Auditions',
    deadline: '',
    time: '',
    start: '',
    end: '',
    reminder: 10080,
    source: '',
    verified: '',
    tasks: [],
    fields: {},
    lists: [],
    clips: [],
    minimum: 0,
    limit: 0,
    languages: '',
  }
}
export function newCV(d: Data, language: CV['language']): CV {
  return {
    kind: 'cv',
    id: uid(),
    rev: 0,
    title: '',
    name: d.profile.name,
    voice: d.profile.voice,
    language,
    fields: {},
    pictures: [],
    updated: Date.now(),
  }
}
export function newEvent(date: string): Appointment {
  return {
    kind: 'appointment',
    id: uid(),
    rev: 0,
    title: '',
    category: 'Singing lesson',
    date,
    time: '',
    end: '',
    until: '',
    location: '',
    notes: '',
    course: '',
    production: '',
    application: '',
    pieces: [],
    reminder: -1,
  }
}
export const pending = (a: Application) => phases.indexOf(a.status) < 2
export function checkList(a: Application, d: Data, id: string) {
  const ids = d.programmes.find((l) => l.id === id)?.pieces || []
  const pieces = d.pieces.filter((p) => ids.includes(p.id))
  const seconds = pieces.reduce((v, p) => v + (p.seconds || 0), 0)
  const languages = [...new Set(pieces.map((p) => p.language.trim()))]
  const missing = a.languages
    .split(/[,;\n]+/)
    .map((x) => x.trim())
    .filter((x) => x && !languages.some((y) => y.toLowerCase() === x.toLowerCase()))
  const unknown = pieces.length !== ids.length || pieces.some((p) => !p.seconds)
  return {
    pieces,
    seconds,
    languages,
    missing,
    unknown,
    short: Math.max(0, a.minimum - pieces.length),
    over: !!a.limit && seconds > a.limit * 60,
  }
}
type Source =
  | Application
  | Appointment
  | Data['programmes'][number]
  | Data['pieces'][number]
  | Data['goals'][number]
export type Slot = {
  key: string
  title: string
  category: string
  location: string
  date: string
  end: string
  time: string
  until: string
  reminder: number
  source: Source
}
export function agenda(d: Data) {
  const slots: Slot[] = []
  function add(source: Source, date: string, category: string, patch: Partial<Slot> = {}) {
    if (!date) return
    slots.push({
      source,
      date,
      category,
      key: source.kind + '-' + source.id,
      title: source.title,
      location: '',
      end: date,
      time: '',
      until: '',
      reminder: -1,
      ...patch,
    })
  }
  for (const v of d.appointments)
    add(v, v.date, v.category, {
      end: v.end || v.date,
      time: v.time,
      until: v.until,
      location: v.location,
      reminder: v.reminder,
    })
  for (const a of d.applications) {
    if (a.status === 'Rejected') continue
    add(a, a.deadline, 'Application deadline', {
      time: a.time,
      reminder: pending(a) ? a.reminder : -1,
      key: 'deadline-' + a.id,
    })
    add(a, a.start, a.category, {
      end: a.end || a.start,
      location: [a.city, a.country].filter(Boolean).join(', '),
    })
  }
  for (const l of d.programmes) add(l, l.date, l.event)
  for (const p of d.pieces) if (p.stage !== 'Archived') add(p, p.target, 'Repertoire revision')
  for (const g of d.goals) if (!g.done) add(g, g.date, 'Goal')
  return slots.sort(
    (a, b) => (a.date + a.time).localeCompare(b.date + b.time) || a.title.localeCompare(b.title),
  )
}
export function monthShift(d: string, delta: number) {
  const first = at(d.slice(0, 7) + '-01')
  first.setUTCMonth(first.getUTCMonth() + delta + 1, 0)
  first.setUTCDate(Math.min(first.getUTCDate(), at(d).getUTCDate()))
  return first.toISOString().slice(0, 10)
}
export function dateWindow(date: string, view: string) {
  const month = view === 'Month',
    week = view === 'Week'
  const first = month ? date.slice(0, 7) + '-01' : week ? monday(date) : date
  const start = month ? monday(first) : first
  const end = month ? shift(monthShift(first, 1), -1) : week ? shift(first, 6) : date
  return { first, start, end }
}
const local = new Intl.DateTimeFormat('sv-SE', {
  timeZone: zone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
// The repeated autumn hour uses its first occurrence. Reject spring clock gaps.
export function instant(date: string, time: string) {
  const expected = date + ' ' + (time || '09:00')
  const base = Date.parse(expected.replace(' ', 'T') + ':00Z')
  for (const offset of [2, 1, 0]) {
    const ms = base - offset * 3600000
    if (!Number.isFinite(ms)) return NaN
    const parts = Object.fromEntries(local.formatToParts(ms).map((p) => [p.type, p.value]))
    if ([parts.year, parts.month, parts.day].join('-') + ' ' + parts.hour + ':' + parts.minute === expected)
      return ms
  }
  return NaN
}
export function due(s: Slot, now: number) {
  if (s.reminder < 0) return false
  const start = instant(s.date, s.time)
  return now >= start - s.reminder * 60000 && now <= (s.time ? start : instant(s.date, '23:59'))
}
const esc = (x: string) =>
  x
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n|\r/g, '\\n')
    .replace(/[,;]/g, '\\$&')
const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
const day = (d: string) => d.replaceAll('-', '')
function fold(line: string) {
  let out = '',
    length = 0
  const encoder = new TextEncoder()
  for (const c of line) {
    const n = encoder.encode(c).length
    if (length + n > 75) {
      out += '\r\n '
      length = 1
    }
    out += c
    length += n
  }
  return out
}
export function calendarFile(slots: Slot[], tr: (s: string) => string) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//VOCE//Artist Studio//EN', 'CALSCALE:GREGORIAN']
  const now = stamp(Date.now())
  for (const s of slots) {
    const name = tr(s.category) + ' · ' + s.title,
      start = instant(s.date, s.time)
    lines.push(
      'BEGIN:VEVENT',
      'UID:' + s.key + '@voce',
      'DTSTAMP:' + now,
      'SEQUENCE:' + s.source.rev,
      'CLASS:PRIVATE',
      'SUMMARY:' + esc(name),
    )
    if (s.time)
      lines.push(
        'DTSTART:' + stamp(start),
        'DTEND:' + stamp(s.until ? instant(s.end, s.until) : start + 60000),
      )
    else lines.push('DTSTART;VALUE=DATE:' + day(s.date), 'DTEND;VALUE=DATE:' + day(shift(s.end, 1)))
    if (s.location) lines.push('LOCATION:' + esc(s.location))
    if (s.reminder >= 0)
      lines.push(
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        'DESCRIPTION:' + esc(name),
        'TRIGGER;VALUE=DATE-TIME:' + stamp(start - s.reminder * 60000),
        'END:VALARM',
      )
    lines.push('END:VEVENT')
  }
  return [...lines, 'END:VCALENDAR', ''].map(fold).join('\r\n')
}
export function saveFile(data: string | Uint8Array, name: string, mime: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([typeof data === 'string' ? data : new Uint8Array(data)], { type: mime }),
  )
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}
