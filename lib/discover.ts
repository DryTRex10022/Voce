import { newCall } from './career'
import { validReference, type Application } from './studio'
const clean = (v: unknown) =>
  typeof v === 'string'
    ? v
        .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
        .replace(/<[^>]*>/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .trim()
        .slice(0, 8000)
    : ''
const date = (v: unknown) => {
  const s = clean(v).slice(0, 10)
  return /^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) ? s : ''
}
export function discover(text: string, url = '') {
  const results: Application[] = []
  function add(
    title: string,
    source: string,
    notes: string,
    deadline = '',
    start = '',
    end = '',
    organization = '',
  ) {
    if (!title || results.length >= 100 || results.some((r) => r.title === title && r.start === start)) return
    const a = newCall()
    const link = source && validReference('External score', source) ? source : url
    const category = /competition|wettbewerb|concours|конкурс/i.test(title)
      ? 'Competitions'
      : /masterclass|meisterkurs/i.test(title)
        ? 'Masterclasses'
        : /opernstudio|opera studio/i.test(title)
          ? 'Opernstudios'
          : /erasmus/i.test(title)
            ? 'Erasmus'
            : /academy|akademie/i.test(title)
              ? 'Summer Academies'
              : 'Auditions'
    results.push({
      ...a,
      title: title.slice(0, 150),
      source: link,
      category,
      organization,
      deadline,
      start,
      end: start && end >= start ? end : '',
      fields: { 'Personal notes': notes },
    })
  }
  function read(v: unknown, level = 0) {
    if (!v || typeof v !== 'object' || level > 10 || results.length >= 100) return
    if (Array.isArray(v)) {
      for (const row of v) read(row, level + 1)
      return
    }
    const j = v as Record<string, unknown>
    if (/event|jobposting|course|scholarship/i.test(String(j['@type'])) || j.validThrough || j.startDate) {
      const org = (j.organizer || j.hiringOrganization || j.provider) as { name?: string }
      add(
        clean(j.name || j.title),
        clean(j.url),
        clean(j.description),
        date(j.validThrough || j.applicationDeadline),
        date(j.startDate),
        date(j.endDate),
        clean(org?.name),
      )
    }
    for (const key of ['@graph', 'itemListElement', 'item', 'mainEntity', 'events', 'jobs', 'subEvent'])
      read(j[key], level + 1)
  }
  if (/^[\[{]/.test(text.trim())) read(JSON.parse(text))
  for (const m of text.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script\s*>/gi)) {
    try {
      read(JSON.parse(m[1]))
    } catch {}
  }
  for (const m of text.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const field = (k: string) =>
      clean(m[2].match(new RegExp('<' + k + '\\b[^>]*>([\\s\\S]*?)</' + k + '>', 'i'))?.[1])
    add(
      field('title'),
      field('link') || clean(m[2].match(/<link[^>]*href=["']([^"']+)/i)?.[1]),
      field('description') || field('summary'),
    )
  }
  return results
}
