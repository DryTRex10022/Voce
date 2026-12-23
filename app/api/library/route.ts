import { env } from 'cloudflare:workers'
import { identity, allowed, respond, fail } from '@/lib/server'
import { setup, stmt, releases, content } from '@/lib/edition-storage'
import { key, excerpt, searchable } from '@/lib/edition'
import { fold } from '@/lib/opera'
import { z } from 'zod/v4'
export const dynamic = 'force-dynamic'
export async function GET(request: Request) {
  const who = await identity()
  if (!who) return fail('Sign in.', 401)
  const p = new URL(request.url).searchParams
  await setup()
  if (p.has('progress')) {
    const { results } = await stmt(
      `SELECT l.opera,l.edition,json_extract(r.metadata,'$.title') as title,
      json_extract(j.value,'$.speaker') as speaker,count(*) as total,
      sum(coalesce(json_extract(m.value,'$.learned'),0)) as learned
      FROM library_live l JOIN library_releases r ON l.digest=r.digest
      JOIN library_parts s ON s.digest=l.digest JOIN json_each(s.body) j
      LEFT JOIN library_marks m ON m.owner=? AND m.opera=l.opera AND m.edition=l.edition AND m.line=json_extract(j.value,'$.id')
      WHERE EXISTS(SELECT 1 FROM library_marks x WHERE x.owner=? AND x.opera=l.opera AND x.edition=l.edition)
      GROUP BY l.opera,l.edition,speaker HAVING learned>0`,
      who,
      who,
    ).all()
    const sample = await stmt(
      "SELECT count(*) AS learned FROM library_marks WHERE owner=? AND opera=? AND edition=? AND json_extract(value,'$.learned')=1",
      who,
      excerpt.opera,
      excerpt.edition,
    ).first<{ learned: number }>()
    if (sample?.learned)
      results.push({
        opera: excerpt.opera,
        edition: excerpt.edition,
        title: excerpt.title,
        speaker: excerpt.lines[0].speaker,
        total: excerpt.lines.length,
        learned: sample.learned,
      })
    return respond(results)
  }
  if (p.has('q')) {
    const q = fold((p.get('q') || '').slice(0, 200))
    if (!q) return respond([])
    const { results } = await stmt(
      'SELECT DISTINCT l.opera FROM library_live l JOIN library_parts s ON l.digest=s.digest WHERE instr(s.search,?)>0',
      q,
    ).all<{ opera: string }>()
    return respond([
      ...new Set([
        ...results.map((r) => r.opera),
        ...(excerpt.lines.some((l) => searchable(l).includes(q)) ? ['tosca'] : []),
      ]),
    ])
  }
  const opera = p.get('opera') || '',
    edition = p.get('edition')
  const versions = await releases(opera)
  if (!edition) return respond(versions)
  const live = versions.find((v) => v.edition === edition)
  if (!live) return fail('Unavailable edition.', 404)
  const image = p.get('media')
  if (image) {
    if (!live.media?.includes(image)) return fail('Unavailable image.', 404)
    const file = await env.BUCKET!.get('voce-library/' + live.digest + '/' + image)
    if (!file) return fail('Unavailable image.', 404)
    const type = image.endsWith('.jpg') ? 'image/jpeg' : image.endsWith('.webp') ? 'image/webp' : 'image/png'
    return new Response(file.body, {
      headers: {
        'Content-Type': type,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, no-store',
      },
    })
  }
  const rows = await stmt(
    'SELECT line,value,rev FROM library_marks WHERE owner=? AND opera=? AND edition=?',
    who,
    opera,
    edition,
  ).all<{ line: string; value: string; rev: number }>()
  return respond({
    book: await content(live.digest),
    marks: Object.fromEntries(rows.results.map((r) => [r.line, { ...JSON.parse(r.value), rev: r.rev }])),
  })
}
const change = z.strictObject({
  opera: key,
  edition: key,
  line: key,
  rev: z.number().int().min(0),
  value: z.strictObject({
    learned: z.boolean().optional(),
    bookmark: z.boolean().optional(),
    note: z.string().max(4000).optional(),
    position: key.optional(),
  }),
})
export async function POST(request: Request) {
  const who = await identity()
  if (!who) return fail('Sign in.', 401)
  if (!allowed(request)) return fail('Invalid origin.', 403)
  const parsed = change.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return fail('Invalid line mark.')
  const { opera, edition, line, rev, value } = parsed.data
  await setup()
  const current = (await releases(opera)).find((v) => v.edition === edition)
  if (!current) return fail('Unavailable edition.', 404)
  const target = value.position || line
  const exists =
    current.digest === 'builtin'
      ? excerpt.lines.some((l) => l.id === target)
      : await stmt(
          "SELECT 1 FROM library_parts p JOIN json_each(p.body) l WHERE p.digest=? AND json_extract(l.value,'$.id')=? LIMIT 1",
          current.digest,
          target,
        ).first()
  if (!exists) return fail('Unknown line.', 404)
  if ((line === '_resume') !== Boolean(value.position) || Object.hasOwn(Object.prototype, line))
    return fail('Invalid reference.')
  const data = JSON.stringify(value)
  const result = await (
    rev
      ? stmt(
          'UPDATE library_marks SET value=?,rev=rev+1 WHERE owner=? AND opera=? AND edition=? AND line=? AND rev=?',
          data,
          who,
          opera,
          edition,
          line,
          rev,
        )
      : stmt('INSERT OR IGNORE INTO library_marks VALUES(?,?,?,?,?,1)', who, opera, edition, line, data)
  ).run()
  return result.meta.changes
    ? respond({ ...value, rev: rev + 1 })
    : fail('Changed in another window. Reopen this edition.', 409)
}
