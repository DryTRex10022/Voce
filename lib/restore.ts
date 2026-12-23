import type { RestoreRow } from './backup'
export type Write = { sql: string; values: (string | number)[] }
const insert = 'INSERT INTO entries(owner,kind,id,content,rev) '
// Every revision check runs inside the same transaction as the write. A stale
// version fails the NOT NULL guard on rev, rolling back the whole D1 batch.
export function restoreWrites(owner: string, rows: RestoreRow[]): Write[] {
  const writes: Write[] = []
  for (const { entry: e, history, expected } of rows) {
    const { id, kind } = e
    if (!expected) {
      for (const old of history)
        writes.push({
          sql: insert + 'VALUES(?,?,?,?,?)',
          values: [owner, kind + 'Version', id + '/' + old.rev, JSON.stringify(old), old.rev],
        })
      writes.push({ sql: insert + 'VALUES(?,?,?,?,?)', values: [owner, kind, id, JSON.stringify(e), e.rev] })
      continue
    }
    if (kind === 'yearEdition' || (kind === 'piece' && e.hidden)) throw Error('Protected record')
    if (kind === 'character' || kind === 'cv') {
      writes.push({
        sql: insert + 'SELECT owner,?,?,content,rev FROM entries WHERE owner=? AND kind=? AND id=? AND rev=?',
        values: [kind + 'Version', id + '/' + expected, owner, kind, id, expected],
      })
    }
    const rev = expected + 1
    writes.push({
      sql:
        insert +
        'VALUES(?,?,?,?,(SELECT ? FROM entries WHERE owner=? AND kind=? AND id=? AND rev=?)) ON CONFLICT(owner,kind,id) DO UPDATE SET content=excluded.content,rev=excluded.rev',
      values: [owner, kind, id, JSON.stringify({ ...e, rev }), rev, owner, kind, id, expected],
    })
  }
  return writes
}
