import { db } from './server'
import { excerpt, type Edition } from './edition'
export const tables = [
  'CREATE TABLE IF NOT EXISTS library_releases (digest TEXT PRIMARY KEY, opera TEXT, edition TEXT, metadata TEXT, state TEXT, created INTEGER, previous TEXT, UNIQUE(opera,edition,digest))',
  'CREATE TABLE IF NOT EXISTS library_parts (digest TEXT, seq INTEGER, body TEXT, search TEXT, PRIMARY KEY(digest,seq))',
  'CREATE TABLE IF NOT EXISTS library_live (opera TEXT,edition TEXT,digest TEXT,PRIMARY KEY(opera,edition))',
  'CREATE TABLE IF NOT EXISTS library_marks (owner TEXT,opera TEXT,edition TEXT,line TEXT,value TEXT,rev INTEGER,PRIMARY KEY(owner,opera,edition,line))',
]
export const setup = () => db().batch(tables.map((q) => db().prepare(q)))
export const stmt = (sql: string, ...args: (string | number | null)[]) =>
  db()
    .prepare(sql)
    .bind(...args)
export async function releases(opera: string) {
  const rows = await stmt(
    'SELECT metadata,r.digest FROM library_live l JOIN library_releases r ON l.digest=r.digest WHERE l.opera=?',
    opera,
  ).all<{ metadata: string; digest: string }>()
  return [
    ...(opera === 'tosca' ? [{ ...excerpt, lines: undefined, digest: 'builtin' }] : []),
    ...rows.results.map((r) => ({ ...JSON.parse(r.metadata), digest: r.digest })),
  ]
}
export async function content(digest: string): Promise<Edition> {
  if (digest === 'builtin') return excerpt
  const row = await stmt('SELECT metadata FROM library_releases WHERE digest=?', digest).first<{
    metadata: string
  }>()
  if (!row) throw Error('Missing edition')
  const parts = await stmt('SELECT body FROM library_parts WHERE digest=? ORDER BY seq', digest).all<{
    body: string
  }>()
  return { ...JSON.parse(row.metadata), lines: parts.results.flatMap((r) => JSON.parse(r.body)) }
}
