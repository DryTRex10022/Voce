import { z } from 'zod'
import { monitorEntry } from './career-monitor-schema'
import { aiSchema, config } from './study-schema.ts'
const id = z.string().regex(/^[A-Za-z0-9_-]{1,70}$/)
const note = z.number().int().min(24).max(95)
const date = z.string().regex(/^\d{4}-\d\d-\d\d$/)
const label = z.string().trim().min(1).max(150)
const memo = z.string().max(8000)
const min = z.number().int().min(1).max(1440)
export const skills = ['Breath support', 'Legato', 'Passaggio', 'Resonance', 'Diction', 'Vocal ease'] as const
const version = { id, rev: z.number().int().nonnegative() }
const standardEntry=z.object({stress:z.string().max(120).optional(),variants:z.array(z.string().max(200)).max(8).optional(),lang:z.enum(['de','fr','it']),word:label,context:z.string().max(18000),ipa:z.string().max(200),citation:z.string().max(500),date:z.string(),version:z.literal('1.0'),kind:z.enum(['personal','Duden'])})
const segment=z.object({original:z.string(),ipa:z.string().nullable(),raw:z.string(),source:z.string(),label:z.enum(['manual_approved','dictionary_verified','exact_reference_match','rule_derived','needs_review']),reason:z.string()})
const standardResult=z.object({lang:z.enum(['de','fr','it']),version:z.literal('1.0'),input:z.string(),date:z.string(),lines:z.array(z.object({segments:z.array(segment),ipa:z.string().nullable()})),approved:z.boolean()})
const profile = z.object({
  rangeUnset:z.boolean().optional(),
  dictionEntries:z.array(standardEntry).max(500).optional(),
  dashboard: z.array(z.object({id:z.number().int().min(0).max(7),visible:z.boolean()})).length(8).refine(rows=>new Set(rows.map(r=>r.id)).size===8&&rows.some(r=>r.visible)).optional(),
  ai: config.optional(),
  ...version,
  kind: z.literal('profile'),
  id: z.literal('me'),
  locale: z.enum(['en', 'ru', 'de']).optional(),
  translation: z.enum(['en', 'ru', 'de', 'it', 'fr', 'uk']).optional(),
  appearance: z.enum(['obsidian', 'charcoal']).optional(),
  reducedMotion: z.boolean().optional(),
  name: label,
  voice: label,
  low: note,
  high: note,
  week: z.array(z.number().int().min(0).max(200)).length(7),
  tuning: z.number().int().min(415).max(466),
})
export const scoreLimit = 30 * 1024 * 1024
export function validDrive(link: string) {
  try {
    const u = new URL(link)
    return (
      u.protocol === 'https:' &&
      ['drive.google.com', 'docs.google.com'].includes(u.hostname) &&
      !u.username &&
      !u.password &&
      u.pathname.length > 1
    )
  } catch {
    return false
  }
}
const asset = z.object({ key: id, name: z.string().min(1).max(255), mime: z.literal('image/png').optional() })
const artwork = {
  photo: asset.optional(),
  autoArt: z.boolean().optional(),
  cover: z.number().int().min(0).max(12).optional(),
}
export type Uploads = {
  document?: File | null
  certificate?: File | null
  photo?: File | null
  score?: File | null
  ipaPdf?: File | null
}
const programme = z.object({
  ...artwork,
  ...version,
  kind: z.literal('programme'),
  title: label,
  description: memo.optional(),
  event: z.enum(['Concert', 'Competition', 'Audition', 'Recital', 'Exam', 'Erasmus', 'Project', 'Other']),
  date: z.union([date, z.literal('')]),
  notes: memo,
  pieces: z
    .array(id)
    .max(400)
    .refine((ids) => new Set(ids).size === ids.length),
})
export type Programme = z.infer<typeof programme>
export const families = ['Opera', 'Lied & Art Song', 'Oratorio & Sacred Music', 'Other'] as const
export const aspects = ['Music', 'Diction', 'Memorization', 'Vocal preparation', 'Interpretation'] as const
export const references = ['External score', 'forScore', 'YouTube', 'Spotify'] as const
export function validReference(key: (typeof references)[number], raw: string) {
  if (!raw.trim()) return true
  try {
    const u = new URL(raw.trim())
    if (u.username || u.password || !u.hostname) return false
    if (key === 'forScore')
      return u.protocol === 'forscore:' && u.hostname.toLowerCase() === 'open' && u.search.length > 1
    if (!['http:', 'https:'].includes(u.protocol)) return false
    if (key === 'External score') return true
    const domains =
      key === 'YouTube'
        ? ['youtube.com', 'youtu.be', 'youtube-nocookie.com']
        : ['spotify.com', 'spotify.link']
    return domains.some((d) => u.hostname === d || u.hostname.endsWith('.' + d))
  } catch {
    return false
  }
}
export function validPronunciationLink(raw: string) {
  return raw.length <= 2048 && /^https:\/\//i.test(raw) && validReference('YouTube', raw)
}
const detail = z.string().trim().max(200).optional()
const studyKey = z
  .string()
  .regex(
    /^(?:grammar|phonetics|stress|context|interpretation|cues|scenes|(?:literal|literary|translation)-(?:ru|en|de|it|fr|uk))$/,
  )
const phraseKey = z.string().regex(/^p[0-9a-z]+-\d+$/)
export const pieceNoteCategories = [
  'General Notes', 'Musical Analysis', 'Vocal Technique', 'Interpretation', 'Diction',
  'Historical Context', 'Character', 'Teacher Feedback', 'Performance Notes',
] as const
const pieceWorkspaceNote = z.object({
  id,
  title: label,
  body: memo,
  category: z.enum(pieceNoteCategories),
  pinned: z.boolean(),
  created: z.number().int().nonnegative(),
  updated: z.number().int().nonnegative(),
  scorePage: z.number().int().min(1).max(9999).optional(),
  measure: z.string().max(80).optional(),
  lyricLine: z.number().int().min(1).max(9999).optional(),
  recording: z.object({ clip: id, seconds: z.number().int().min(0).max(86400) }).optional(),
})
export type PieceWorkspaceNote = z.infer<typeof pieceWorkspaceNote>
export const pieceWorkspaceNotes = z.array(pieceWorkspaceNote).max(40)
  .refine(rows => new Set(rows.map(row => row.id)).size === rows.length)
  .refine(rows => JSON.stringify(rows).length <= 100000)
export const pieceWorkspaceFields = {
  alternateTitle: 'Alternative title', poet: 'Poet', librettist: 'Librettist',
  catalogueNumber: 'Catalogue number', country: 'Country', performingKey: 'Performing key',
  tempo: 'Tempo', timeSignature: 'Time signature', accompaniment: 'Accompaniment',
  voiceType: 'Voice type', difficulty: 'Difficulty', edition: 'Edition',
  transposition: 'Transposition', tags: 'Tags',
} as const
const pieceWorkspaceMetadata = z.record(
  z.enum(Object.keys(pieceWorkspaceFields) as [keyof typeof pieceWorkspaceFields, ...(keyof typeof pieceWorkspaceFields)[]]),
  z.string().trim().max(200),
)
const piece = z.object({
  canonicalId:id.optional(),
  pieceWorkspace: z.object({
    priorStage: z.string().max(150).optional(),
    metadata: pieceWorkspaceMetadata.optional(),
    checklist: z.array(z.object({ id, title: label, done: z.boolean() })).max(60)
      .refine(rows => new Set(rows.map(row => row.id)).size === rows.length).optional(),
  }).optional(),
  workspaceNotes: pieceWorkspaceNotes.optional(),
  regenerateStandard:z.boolean().optional(),standard:standardResult.optional(),
  ai: aiSchema.optional(),
  autoStudy: z.boolean().optional(),
  ipaDraftSource: z.enum(['Local rules','ChatGPT','OpenRouter']).optional(),
  drafts: z.record(z.enum(['ipa', 'literal-ru', 'literary-ru']), z.string().max(18000)).optional(),
  extraLinks: z
    .array(
      z
        .object({ platform: z.enum(['YouTube', 'Spotify']), url: z.string().min(1).max(4096) })
        .refine((v) => validReference(v.platform, v.url)),
    )
    .max(40)
    .optional(),
  recordingComparisons: z.array(z.object({ first: id, second: id, notes: memo }))
    .max(100).refine(rows => rows.every(row => row.first < row.second) &&
      new Set(rows.map(row => row.first + '/' + row.second)).size === rows.length).optional(),
  recordingReferences: z.array(z.object({
    id, title: label, url: z.string().trim().min(1).max(4096)
      .refine((value) => /^https:\/\//i.test(value) && validReference('External score', value)),
    performer: detail, conductor: detail, orchestra: detail, venue: detail,
    year: z.string().regex(/^(?:[0-9]{4})?$/).optional(), notes: memo.optional(),
  })).max(40).refine(rows => new Set(rows.map(row => row.id)).size === rows.length).optional(),
  pronunciationLinks: z.array(z.string().trim().refine(validPronunciationLink))
    .max(20).refine(links => new Set(links).size === links.length).optional(),
  studyText: z.record(studyKey, z.string().max(18000)).optional(),
  revisions: z
    .array(
      z.object({
        field: z.union([studyKey, z.enum(['lyrics', 'ipa'])]),
        text: z.string().max(18000),
        time: z.number(),
      }),
    )
    .max(80)
    .optional(),
  recall: z
    .record(
      phraseKey,
      z.object({ due: date.optional(), level: z.number().int().min(0).max(6), hard: z.boolean() }),
    )
    .optional(),
  attempts: z
    .array(
      z.object({
        date,
        mode: label,
        grade: z.enum(['Again', 'Hard', 'Good']),
        excerpt: z.string().max(120),
        count: z.number().int().positive(),
        level: label,
      }),
    )
    .max(250)
    .optional(),
  family: z.enum(families).optional(),
  work: detail,
  role: detail,
  composed: detail,
  period: detail,
  musicalKey: detail,
  range: detail,
  tessitura: detail,
  seconds: z.number().int().positive().max(86400).optional(),
  feedback: memo.optional(),
  history: memo.optional(),
  preparation: z.record(z.enum(aspects), z.number().int().min(0).max(100)).optional(),
  links: z
    .record(z.enum(references), z.string().trim().max(4096))
    .refine((v) => references.every((k) => validReference(k, v[k] || '')))
    .optional(),
  ...version,
  kind: z.literal('piece'),
  addedOn: date.optional(),
  memorizedOn: date.optional(),
  preparedOn: date.optional(),
  ...artwork,
  score: asset.optional(),
  scoreWorkspace: z.object({
    primary: id.optional(),
    metadata: z.record(z.enum(['upload', 'drive', 'external']), z.object({
      title: label.optional(), credit: detail,
    })).optional(),
    editions: z.array(z.object({
      id, title: label, credit: detail,
      url: z.string().trim().min(1).max(4096)
        .refine((v) => /^https:\/\//i.test(v) && validReference('External score', v)),
    })).max(16).refine((rows) => new Set(rows.map((entry) => entry.id)).size === rows.length &&
      !rows.some((entry) => ['upload', 'drive', 'external', 'forscore'].includes(entry.id))).optional(),
    marks: z.array(z.object({
      id, asset: id, page: z.number().int().min(1).max(100000),
      label: z.string().trim().min(1).max(500),
      type: z.enum(['bookmark', 'note', 'highlight']),
      region: z.object({
        x: z.number().min(0).max(1), y: z.number().min(0).max(1),
        w: z.number().positive().max(1), h: z.number().positive().max(1),
      }).refine(({ x, y, w, h }) => x + w <= 1.000001 && y + h <= 1.000001).optional(),
    }).refine((mark) => (mark.type === 'highlight') === Boolean(mark.region)))
      .max(180).refine((rows) => new Set(rows.map((entry) => entry.id)).size === rows.length).optional(),
  }).optional(),
  ipaPdf: asset.optional(),
  ipaDrive: z
    .string()
    .trim()
    .max(4096)
    .refine((v) => !v || validDrive(v))
    .optional(),
  lyrics: z.string().max(18000).optional(),
  ipa: z.string().max(18000).optional(),
  drive: z
    .string()
    .trim()
    .max(4096)
    .refine((v) => !v || validDrive(v))
    .optional(),
  title: label,
  composer: z.string().trim().max(150),
  category: z.string().trim().max(150),
  language: z.string().trim().max(150),
  stage: z.string().trim().max(150),

  notes: memo,
  order: z.number(),
  hidden: z.boolean().optional(),
  target: z.union([date, z.literal('')]),
})
export const conditions = ['Not rated', 'Very tired', 'Tired', 'Neutral', 'Fresh', 'Very fresh']
const condition = z.number().int().min(0).max(5).optional()
const session = z.object({
  exercises: z.array(id).max(100).optional(),
  before: condition,
  after: condition,
  ...version,
  kind: z.literal('session'),
  date,
  focus: label,
  type: label,
  minutes: min,
  low: note.nullable(),
  high: note.nullable(),
  ratings: z.array(z.number().int().min(0).max(5)).length(skills.length),
  notes: memo,
  next: memo,
  pieces: z.array(id).max(60),
  created: z.number(),
})
const day = z.object({
  ...version,
  kind: z.literal('day'),
  id: date,
  tasks: z.array(z.object({ title: label, minutes: min, done: z.boolean() })).max(25),
})
const clip = z.object({
  ...version,
  kind: z.literal('clip'),
  pronunciationReference: z.literal(true).optional(),
  favourite: z.boolean().optional(),
  tags: z.array(z.string().trim().min(1).max(48)).max(15).optional(),
  lesson: id.optional(),
  timeNotes: z.array(z.object({
    id, seconds: z.number().finite().min(0).max(86400),
    text: z.string().trim().min(1).max(2000),
  })).max(100).refine(rows => new Set(rows.map(row => row.id)).size === rows.length).optional(),

  phraseKey: phraseKey.optional(),
  date,
  title: label,
  piece: z.union([id, z.literal('')]),
  session: z.union([id, z.literal('')]),
  notes: memo,
  created: z.number(),
  size: z.number().int().positive(),
  mime: label,
})
const goal = z.object({
  ...version,
  kind: z.literal('goal'),
  title: label,
  date,
  notes: memo,
  done: z.boolean(),
})
const reference = z.object({
  name: label,
  url: z
    .string()
    .url()
    .max(4096)
    .refine((v) => {
      try {
        const u = new URL(v)
        return u.protocol === 'https:' && !u.username && !u.password
      } catch {
        return false
      }
    }),
})
const personalWork = z.object({
  title: label,
  translation: z.string().max(150),
  composer: label,
  librettist: z.string().max(250),
  language: z.string().trim().max(150),
  period: z.string().trim().max(150),
  composed: z.string().max(120),
  premiere: z.string().max(250),
  duration: z.number().int().min(0).max(1440),
  setting: memo,
  context: memo,
  plot: memo,
  edition: memo,
  roles: z.array(z.object({ name: label, voices: z.array(label).min(1).max(5) })).max(150),
  scenes: z.array(z.object({ act: label, summary: memo })).max(150),
})
const study = z.object({
  ...version,
  kind: z.literal('operaStudy'),
  work: personalWork.optional(),
  notes: memo,
  sources: z.array(reference).max(50),
  connections: z
    .array(z.object({ piece: id, role: z.string().max(150), omit: z.boolean().optional() }))
    .max(500),
})
const studyList = z.object({
  ...version,
  kind: z.literal('studyList'),
  title: label,
  items: z.array(z.string().max(225)).max(2000),
})
export type Study = z.infer<typeof study>
export type StudyList = z.infer<typeof studyList>
const answers = z.array(memo).length(6)
const notesByLabel = z.record(z.string().max(120), memo)
const mapNode = z.object({ id, name: label, x: z.number().min(0).max(100), y: z.number().min(0).max(100) })
const edge = z.object({ id, from: id, to: id, type: label, notes: memo, power: memo })
const scene = z.object({
  id,
  name: label,
  fields: notesByLabel,
  questions: answers.optional(),
  answers,
  beats: z.array(z.object({ id, fields: notesByLabel })).max(400),
})
const actingTemplate = z.object({
  ...version,
  kind: z.literal('actingTemplate'),
  id: z.literal('six'),
  questions: answers,
})
const character = z.object({
  ...version,
  kind: z.literal('character'),
  startedOn: date.optional(),
  name: label,
  opera: id,
  role: z.string().max(150),
  title: z.string().max(150),
  parent: id.optional(),
  updated: z.number().nonnegative(),
  archived: z.boolean().optional(),
  fields: notesByLabel,
  questions: answers.optional(),
  answers,
  nodes: z.array(mapNode).max(100),
  edges: z.array(edge).max(500),
  scenes: z.array(scene).max(200),
  pictures: z
    .array(z.object({ id, src: z.string().regex(/^(?:[a-f0-9]{64}|art(?:[0-9]|1[0-2]))$/), caption: memo }))
    .max(50),
  journal: z.array(z.object({ id, date, fields: notesByLabel })).max(500),
})
export type Character = z.infer<typeof character>
export type Scene = z.infer<typeof scene>
export const voiceKinds = [
  'Observation',
  'Voice milestone',
  'Lesson notes',
  'Performance notes',
  'Monthly reflection',
] as const
const voiceEntry = z.object({
  ...version,
  kind: z.literal('voiceEntry'),
  date,
  created: z.number(),
  category: z.enum(voiceKinds),
  title: label,
  voice: z.string().max(150),
  low: note.nullable(),
  high: note.nullable(),
  comfortableLow: note.nullable(),
  comfortableHigh: note.nullable(),
  notes: memo,
  sensations: memo,
  tension: memo,
  fatigue: memo,
  recovery: memo,
  feedback: memo,
  lesson: memo,
  next: memo,
  pieces: z.array(id).max(100),
  exercises: z.array(id).max(100),
  sessions: z.array(id).max(100),
  goals: z.array(id).max(100),
  clips: z.array(id).max(100),
  productions: z.array(id).max(100),
})
const drill = z.object({
  title: label,
  category: label,
  seconds: z.number().int().min(1).max(3600),
  instructions: memo,
})
const exercise = drill.extend({ ...version, kind: z.literal('exercise'), goals: z.array(id).max(100) })
const routine = z.object({
  ...version,
  kind: z.literal('routine'),
  title: label,
  stage: z.boolean(),
  steps: z
    .array(drill.extend({ source: id.optional() }))
    .min(1)
    .max(60),
})
export type VoiceEntry = z.infer<typeof voiceEntry>
export type Exercise = z.infer<typeof exercise>
export type Routine = z.infer<typeof routine>
export type Step = Routine['steps'][number]
export const callTypes = [
  'Auditions',
  'Competitions',
  'Summer Academies',
  'Opernstudios',
  'Masterclasses',
  'Erasmus',
  'Professional Projects',
] as const
export const phases = [
  'Interested',
  'Preparing',
  'Submitted',
  'Invited',
  'Accepted',
  'Rejected',
  'Completed',
] as const
export const eventTypes = [
  'Exam','Deadline',
  'Singing lesson',
  'Individual practice',
  'Acting lesson',
  'Conducting lesson',
  'Rehearsal',
  'Performance',
  'Audition',
  'Competition',
  'Application deadline',
  'Educational activity',
  'Repertoire revision',
  'Personal task',
  'Other',
] as const
export const cvFields = [
  'Personal details',
  'Biography',
  'Education',
  'Teachers',
  'Performed roles',
  'Concerts',
  'Productions',
  'Competitions',
  'Masterclasses',
  'Awards',
  'Languages',
  'Recording links',
] as const
export const requirements = [
  'Eligibility',
  'Age requirements',
  'Voice type requirements',
  'Language requirements',
  'Repertoire requirements',
  'Required documents',
  'Participation cost',
  'Contact information',
  'Personal notes',
  'Audition feedback',
] as const
const realDate = date.refine((v) => {
  const d = new Date(v + 'T12:00Z')
  return Number.isFinite(+d) && d.toISOString().slice(0, 10) === v && v >= '1900-01-01' && v <= '9998-12-31'
})
const optionalDate = z.union([z.literal(''), realDate])
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$|^$/)
const delay = z.number().int().min(-1).max(525600)
const application = z.object({
  ...version,
  kind: z.literal('application'),
  title: label,
  category: z.enum(callTypes),
  status: z.enum(phases),
  organization: memo,
  country: memo,
  city: memo,
  deadline: optionalDate,
  time,
  reminder: delay,
  start: optionalDate,
  end: optionalDate,
  source: z
    .string()
    .max(4096)
    .refine((v) => validReference('External score', v)),
  verified: optionalDate,
  fields: z.record(z.enum(requirements), memo),
  tasks: z.array(z.object({ title: label, done: z.boolean() })).max(100),
  lists: z.array(id).max(100),
  clips: z.array(id).max(100),
  minimum: z.number().int().min(0).max(400),
  limit: z.number().min(0).max(1440),
  languages: memo,
})
const appointment = z.object({
  ...version,
  kind: z.literal('appointment'),
  title: label,
  category: z.enum(eventTypes),
  date: realDate,
  time,
  end: optionalDate,
  until: time,
  location: memo,
  notes: memo,
  course: memo,
  courseId: id.optional(),
  production: z.union([id, z.literal('')]),
  application: z.union([id, z.literal('')]),
  pieces: z.array(id).max(200),
  reminder: delay,
})
const cv = z.object({
  ...version,
  kind: z.literal('cv'),
  title: label,
  name: label,
  voice: z.string().max(150),
  language: z.enum(['en', 'ru', 'de']),
  fields: z.record(z.enum(cvFields), memo),
  pictures: z.array(z.object({ src: z.string().regex(/^[a-f0-9]{64}$/) })).max(5),
  updated: z.number(),
})
export type Application = z.infer<typeof application>
export type Appointment = z.infer<typeof appointment>
export type CV = z.infer<typeof cv>
export const formats = [
  'Book',
  'Article',
  'Interview',
  'Discussion',
  'Performance',
  'Video',
  'Masterclass',
  'PDF',
  'External link',
  'Personal document',
  'Course',
] as const
export const subjects = [
  'Lyric Diction','Musicality','Music History',
  'Vocal Technique',
  'Vocal Pedagogy',
  'Acting',
  'Dramaturgy',
  'Directing',
  'Psychology',
  'Philosophy',
  'Music',
  'Conducting',
  'Art & History',
] as const
export const learningStates = ['Planned', 'In progress', 'Completed'] as const
const webLink = z
  .string()
  .trim()
  .max(4096)
  .refine((v) => validReference('External score', v))
const studyLink = z.object({
  kind: z.enum(['resource', 'piece', 'character', 'scene', 'exercise']),
  id,
  scene: id.optional(),
})
const refs = z.array(studyLink).max(100)
const lecture = z.object({
  id,
  title: label,
  url: webLink,
  done: z.boolean(),
  notes: memo,
  assignment: memo,
  submitted: z.boolean(),
  practice: memo,
})
const unit = z.object({ id, title: label, lectures: z.array(lecture).max(500) })
const annotation = z.object({
  id,
  location: z.string().max(180),
  quote: memo,
  notes: memo,
  practice: memo,
  links: refs,
})
export const phoneticSources = [
  'Reference',
  'Language profile',
  'Dictionary',
  'Teacher correction',
  'Primary reference',
  'Secondary reference',
  'Approved example',
  'Personal rule',
] as const
const resource = z.object({
  ipaReference: z
    .object({
      language: label,
      profile: id.optional(),
      type: z.enum(phoneticSources),
      excerpt: z.string().trim().min(1).max(8000),
    })
    .optional(),
  ...version,
  kind: z.literal('resource'),
  finishedOn: realDate.optional(),
  title: label,
  author: z.string().max(240),
  format: z.enum(formats),
  subject: z.enum(subjects),
  tags: z.string().max(1000),
  url: webLink,
  status: z.enum(learningStates),
  progress: z.number().int().min(0).max(100),
  notes: memo,
  practice: memo,
  links: refs,
  marks: z.array(annotation).max(300),
  modules: z.array(unit).max(100),
  photo: asset.optional(),
  document: asset.optional(),
  certificate: asset.optional(),
  updated: z.number(),
  published: optionalDate.optional(),
  source: z.string().max(200).optional(),
})
const reader = z.object({
  ...version,
  kind: z.literal('reader'),
  id: z.literal('preferences'),
  interests: z.string().max(500),
  language: z.string().max(100),
  country: z.string().max(100),
  topic: z.string().max(100),
})
export type Resource = z.infer<typeof resource>
export type Reader = z.infer<typeof reader>
export type StudyLink = z.infer<typeof studyLink>
export type Unit = z.infer<typeof unit>
export type Lecture = z.infer<typeof lecture>
export const milestoneTypes = [
  'Performance',
  'Opera production',
  'Role studied',
  'Role performed',
  'Full role completed',
  'Character analysis',
  'Audition',
  'Competition',
  'New repertoire',
  'Memorized piece',
  'Prepared piece',
  'Vocal development',
  'Book completed',
  'Course completed',
  'Article read',
  'Favorite recording',
  'Artistic discovery',
  'Reflection',
  'Photograph',
  'Milestone',
] as const
const imageRef = z.string().regex(/^(?:[a-f0-9]{64}|art(?:[0-9]|1[0-2]))$/)
const yearImage = z.object({ src: imageRef, caption: memo })
const refKey = z
  .string()
  .regex(/^[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*$/)
  .max(200)
const milestone = z.object({
  ...version,
  kind: z.literal('milestone'),
  title: label,
  date: realDate,
  category: z.enum(milestoneTypes),
  notes: memo,
  source: refKey.optional(),
  discipline: z.enum(subjects).optional(),
  language: z.string().max(150).optional(),
  pictures: z.array(yearImage).max(6),
})
export const chapters = [
  'On stage',
  'Roles & repertoire',
  'The voice',
  'Study & discovery',
  'Personal archive',
  'Achievements',
] as const
const art = z.number().int().min(0).max(13)
const chapter = z.object({ key: z.enum(chapters), art, heading: z.string().max(100) })
const bookMeta = {
  ...version,
  title: label,
  byline: label,
  year: z.string().regex(/^\d{4}$/),
  intro: memo,
  closing: memo,
  art,
  chapters: z
    .array(chapter)
    .length(chapters.length)
    .refine((a) => new Set(a.map((c) => c.key)).size === chapters.length),
}
const draft = z.object({
  ...bookMeta,
  kind: z.literal('yearDraft'),
  order: z.array(refKey).max(6000),
  changes: z.record(
    refKey,
    z.object({
      title: z.string().trim().min(1).max(400).optional(),
      body: z.string().max(18000).optional(),
      omit: z.boolean().optional(),
      noImages: z.boolean().optional(),
    }),
  ),
})
const bookItem = z.object({
  key: refKey,
  date: realDate,
  chapter: z.enum(chapters),
  category: label,
  title: z.string().trim().min(1).max(400),
  body: z.string().max(18000),
  pictures: z.array(yearImage).max(50),
  minutes: min.optional(),
  recording: id.optional(),
  source: refKey.optional(),
})
const edition = z.object({
  ...bookMeta,
  kind: z.literal('yearEdition'),
  created: z.number().int().positive(),
  locale: z.enum(['en', 'ru', 'de']),
  items: z.array(bookItem).max(6000),
})
export type Milestone = z.infer<typeof milestone>
export type YearDraft = z.infer<typeof draft>
export type YearEdition = z.infer<typeof edition>
export type BookItem = z.infer<typeof bookItem>

export const recordSchema = z
  .discriminatedUnion('kind', [
    profile,
    milestone,
    draft,
    edition,
    piece,
    session,
    day,
    clip,
    goal,
    programme,
    study,
    studyList,
    character,
    application,
    monitorEntry,
    appointment,
    resource,
    reader,
    cv,
    actingTemplate,
    voiceEntry,
    exercise,
    routine,
  ])
  .superRefine((el, ctx) => {
    if (
      (el.kind === 'yearDraft' && el.id !== el.year) ||
      (el.kind === 'yearEdition' && el.items.some((i) => i.date.slice(0, 4) !== el.year))
    )
      ctx.addIssue({ code: 'custom', message: 'Check the year.' })
    if (
      el.kind === 'milestone' &&
      ((el.category === 'Prepared piece' && !el.language?.trim()) ||
        (el.category === 'Course completed' && !el.discipline) ||
        (el.category === 'Photograph' && !el.pictures.length))
    )
      ctx.addIssue({ code: 'custom', message: 'Check the milestone.' })
    if (el.kind === 'clip' && el.pronunciationReference &&
      (!el.piece || !el.mime.startsWith('audio/')))
      ctx.addIssue({ code: 'custom', message: 'A pronunciation reference must be an audio file linked to a piece.' })
    if (
      el.kind === 'application' &&
      ((el.end && (!el.start || el.end < el.start)) || (!el.deadline && el.time))
    )
      ctx.addIssue({ code: 'custom', message: 'Check dates.' })
    if (
      el.kind === 'appointment' &&
      ((el.end && el.end < el.date) ||
        (!el.time && el.until) ||
        (el.time && !el.until) ||
        (el.time && (!el.end || el.date === el.end) && el.until <= el.time))
    )
      ctx.addIssue({ code: 'custom', message: 'Check times.' })
    if (el.kind === 'voiceEntry') {
      const { comfortableLow: a, comfortableHigh: b, low, high } = el
      if (
        (a === null) !== (b === null) ||
        (a !== null && b !== null && (a > b || (low !== null && a < low) || (high !== null && b > high)))
      )
        ctx.addIssue({ code: 'custom', message: 'Check the tessitura.' })
    }
    if (
      ('low' in el && (el.low == null) !== (el.high == null)) ||
      ('low' in el && el.low !== null && el.high !== null && el.high < el.low)
    )
      ctx.addIssue({ code: 'custom', message: 'Check the range.' })
  })
export type Entry = z.infer<typeof recordSchema>
export type Profile = z.infer<typeof profile>
export type Piece = z.infer<typeof piece>
export type Session = z.infer<typeof session>
export type Day = z.infer<typeof day>
export type Clip = z.infer<typeof clip>
export type Goal = z.infer<typeof goal>
export const blankProfile: Profile = {
  id: 'me',
  kind: 'profile',
  rev: 0,
  name: 'My studio',
  voice: 'Voice',
  rangeUnset: true,
  low: 48,
  high: 72,
  week: [0, 0, 0, 0, 0, 0, 0],
  tuning: 440,
}
// An unconfigured workspace starts empty; no personal seed records.
export const initial: Entry[] = [blankProfile]
export function merge<T extends Entry>(entries: Entry[], record: T, remove = false) {
  const clean = entries.filter((e) => e.kind !== record.kind || e.id !== record.id)
  return remove ? clean : [...clean, record]
}
export function readEntries(entries: Entry[]) {
  const of = <K extends Entry['kind']>(kind: K) =>
    entries.filter((e): e is Extract<Entry, { kind: K }> => e.kind === kind)
  const recent = (a: Session | Clip | VoiceEntry, b: Session | Clip | VoiceEntry) =>
    b.date.localeCompare(a.date) || b.created - a.created
  const pieces = of('piece')
    .filter((p) => !p.hidden)
    .sort((a, b) => a.order - b.order)
  return {
    milestones: of('milestone').sort((a, b) => b.date.localeCompare(a.date)),
    drafts: of('yearDraft'),
    editions: of('yearEdition').sort((a, b) => b.created - a.created),
    applications: of('application').sort(
      (a, b) => (a.deadline || 'z').localeCompare(b.deadline || 'z') || a.title.localeCompare(b.title),
    ),
    resources: of('resource').sort((a, b) => b.updated - a.updated),
    reader: of('reader')[0],
    careerMonitor: of('careerMonitor')[0],
    appointments: of('appointment'),
    cvs: of('cv').sort((a, b) => b.updated - a.updated),
    profile: of('profile')[0] || blankProfile,
    pieces,
    characters: of('character').sort((a, b) => b.updated - a.updated),
    actingTemplate: of('actingTemplate')[0],
    voiceEntries: of('voiceEntry').sort(recent),
    exercises: of('exercise').sort((a, b) => a.title.localeCompare(b.title)),
    routines: of('routine').sort((a, b) => a.title.localeCompare(b.title)),
    studies: of('operaStudy'),
    studyLists: of('studyList').sort((a, b) => a.title.localeCompare(b.title)),
    allPieces: of('piece'),
    programmes: of('programme').sort(
      (a, b) => (a.date || 'z').localeCompare(b.date || 'z') || a.title.localeCompare(b.title),
    ),
    days: of('day'),
    sessions: of('session').sort(recent),
    clips: of('clip').sort(recent),
    goals: of('goal').sort((a, b) => Number(a.done) - Number(b.done) || a.date.localeCompare(b.date)),
  }
}
export type Data = ReturnType<typeof readEntries>
export const zone = 'Europe/Brussels'
export const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: zone }).format(new Date())
export const hour = () =>
  Number(
    new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', hourCycle: 'h23' }).format(
      new Date(),
    ),
  )
export const at = (d: string) => new Date(d + 'T12:00:00Z')
export const shift = (d: string, num: number) =>
  new Date(at(d).getTime() + num * 86400000).toISOString().slice(0, 10)
export const weekDay = (d: string) => (at(d).getUTCDay() + 6) % 7
export const monday = (d: string) => shift(d, -weekDay(d))
export const fmt = (d: string, opt: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) =>
  at(d).toLocaleDateString('en-GB', { timeZone: 'UTC', ...opt })
export const fullDay = (d: string) =>
  fmt(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
export const shortDay = (d: string) => fmt(d, { weekday: 'short' })
export function dayFor(d: string, { days, profile }: Pick<Data, 'days' | 'profile'>): Day {
  const found = days.find((day) => day.id === d)
  if (found) return found
  const len = profile.week[weekDay(d)]
  const round = (v: number) => (len >= 20 && len % 5 === 0 ? Math.round(v / 5) * 5 : Math.round(v))
  const times = [0, round(len * 0.15), round(len * 0.4), round(len * 0.65), len]
  const titles = ['SOVT warm-up', 'Breath & legato', 'Passaggio work', 'Repertoire study']
  return {
    id: d,
    kind: 'day',
    rev: 0,
    tasks: titles
      .map((title, i) => ({ title, minutes: times[i + 1] - times[i], done: false }))
      .filter((t) => t.minutes > 0),
  }
}
export const total = (list: { minutes: number }[]) => list.reduce((s, t) => s + t.minutes, 0)
export const duration = (m: number) =>
  m < 60 ? m + ' min' : Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : '')
export const notes = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
export const noteName = (n: number) => notes[n % 12] + (Math.floor(n / 12) - 1)
export const uid = () => crypto.randomUUID()
export const audioSrc = (c: Clip) => '/api/audio?id=' + encodeURIComponent(c.id)
export const audioLimit = 50 * 1024 * 1024
export const stages = [
  'To learn',
  'In study',
  'Memorising',
  'Memorized',
  'Polishing',
  'Performance ready',
  'Performed',
  'Archived',
  'Wishlist',
  'Planned',
  'On hold',
]
export const types = ['Practice', 'Lesson', 'Coaching', 'Rehearsal', 'Performance', 'Audition']
export const timecode = (s: number) =>
  [Math.floor(s / 60), Math.floor(s % 60)].map((n) => ('' + n).padStart(2, '0')).join(':')
export const blankSession = (d: string, minutes = 30): Session => ({
  kind: 'session',
  rev: 0,
  id: uid(),
  date: d,
  focus: 'Vocal practice',
  type: 'Practice',
  minutes,
  pieces: [],
  low: null,
  high: null,
  ratings: skills.map(() => 0),
  notes: '',
  next: '',
  created: Date.now(),
})
export function voiceHistory(data: Data) {
  return [...data.voiceEntries, ...data.sessions].sort(
    (a, b) => b.date.localeCompare(a.date) || b.created - a.created,
  )
}
export function rangeHistory(data: Data) {
  return voiceHistory(data).filter((s) => s.low !== null && s.high !== null)
}
export function latestRange(data: Data) {
  const latest = rangeHistory(data)[0]
  return latest ? { low: latest.low!, high: latest.high!, date: latest.date } : { ...data.profile, date: '' }
}
