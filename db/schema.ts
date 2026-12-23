import { integer, sqliteTable, text, primaryKey } from 'drizzle-orm/sqlite-core'

export const entries = sqliteTable(
  'entries',
  {
    owner: text('owner').notNull(),
    kind: text('kind').notNull(),
    id: text('id').notNull(),
    content: text('content').notNull(),
    rev: integer('rev').notNull().default(1),
  },
  (table) => [primaryKey({ columns: [table.owner, table.kind, table.id] })],
)
