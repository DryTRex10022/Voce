import { z } from 'zod'
const tier=z.enum(['Economy','Professional','Advanced','Free'])
export const conventions = [
  'General rules',
  'Vowels',
  'Consonants',
  'Stress',
  'Vowel length',
  'Syllabification',
  'Word linking',
  'Singing',
  'Exceptions',
  'Dictionary',
  'Teacher corrections',
  'Approved examples',
] as const
const short = z.string().max(300)
const block = z.string().max(18000)
export const dialect = z.object({
  id: short,
  name: short,
  language: short,
  version: z.number().int().positive(),
  primary: z.boolean(),
  rules: z.record(z.enum(conventions), z.string().max(4000)),
})
export type Dialect = z.infer<typeof dialect>
export const config = z.object({
  tier:tier.optional(),
  byTask:z.record(z.string().max(30),tier).optional(),
  allowPaid:z.boolean().optional(),
  routerConsent: z.boolean().optional(),
  consent:z.boolean().optional(),
  auto: z.boolean(),
  limit: z.number().int().min(1).max(900),
  retries: z.number().int().min(0).max(3),
  free: z.boolean(),
  profiles: z.array(dialect).max(70),
})
export type Config = z.infer<typeof config>
export const defaultsAI: Config = { auto: true, limit: 40, retries: 1, free: true, profiles: [] }
export const tasks = [
  'identify',
  'source',
  'references',
  'ipa',
  'literal',
  'literary',
  'context',
  'validate',
] as const
export type Task = (typeof tasks)[number]
export const titles: Record<Task, string> = {
  identify: 'Identifying composition',
  source: 'Finding original text',
  references: 'Retrieving IPA references',
  ipa: 'Generating IPA',
  literal: 'Generating translations · Word by word',
  literary: 'Generating translations · Poetic',
  context: 'Generating historical context',
  validate: 'Validating results',
}
export const workSchema = z.object({
  parent: short,
  role: short,
  language: short,
  edition: short,
  author: short,
  scene: short,
  query: short,
  uncertainty: short,
})
export const citation = z.object({
  title: short,
  url: z
    .string()
    .max(2500)
    .refine((u) => !u || /^https?:\/\//i.test(u)),
  author: short,
  edition: short,
  composer: short,
  when: short,
  rights: short,
  verified: z.boolean(),
})
const word = z.object({
  original: short,
  ipa: short.optional(),
  meaning: short.optional(),
  grammar: short.optional(),
  rule: short.optional(),
  uncertain: z.boolean().optional(),
})
const line = z.object({
  original: block,
  words: z.array(word).max(500),
  ipa: block.optional(),
  literary: block.optional(),
  notes: z.string().max(1500).optional(),
  references: z.array(short).optional(),
})
export type Line = z.infer<typeof line>
export const aiSchema = z.object({
  state: z.enum(['Queued', 'Paused', 'Failed', 'Completed', 'Needs review', 'Cancelled']),
  target: z.enum(['en', 'ru', 'de', 'it', 'fr', 'uk']),
  todo: z.array(z.enum(tasks)),
  attempt: z.number(),
  message: z.string().max(1200),
  auto: z.boolean().optional(),
  manualRelease: z.number().optional(),
  after: z.number().optional(),
  selection: z.array(short).optional(),
  pending: z.array(short).optional(),
  profile: short.optional(),
  version: z.number().optional(),
  work: workSchema.optional(),
  sources: z.array(citation).max(12).optional(),
  source: citation.optional(),
  references: z.array(short).optional(),
  rows: z.record(z.string().regex(/^p[0-9a-z]+-\d+$/), line),
  context: block.optional(),
  review: z.enum(['AI Draft', 'Reviewed', 'Approved']).optional(),
  drafts: z.array(z.enum(tasks)),
  history: z
    .array(z.object({ date: short, field: short, text: block }))
    .max(15)
    .optional(),
  changed: z.record(z.enum(tasks), z.array(short)).optional(),
  missing: z.boolean().optional(),
  identity: short.optional(),
  sourceKey: short.optional(),
})
export type StudyAI = z.infer<typeof aiSchema>
