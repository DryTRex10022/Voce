import { uid, type Data, type Routine, type VoiceEntry, type Exercise, type Step, type Clip } from './studio'
export type Translate = (key: string) => string
export function newNote(date: string, category: VoiceEntry['category'] = 'Observation'): VoiceEntry {
  return {
    kind: 'voiceEntry',
    id: uid(),
    rev: 0,
    date,
    created: Date.now(),
    category,
    title: '',
    voice: '',
    low: null,
    high: null,
    comfortableLow: null,
    comfortableHigh: null,
    notes: '',
    sensations: '',
    tension: '',
    fatigue: '',
    recovery: '',
    feedback: '',
    lesson: '',
    next: '',
    pieces: [],
    exercises: [],
    sessions: [],
    goals: [],
    clips: [],
    productions: [],
  }
}
export const noteLabels = {
  notes: 'Technical observations',
  sensations: 'Vocal sensations',
  tension: 'Tension',
  fatigue: 'Fatigue',
  recovery: 'Recovery',
  feedback: 'Teacher feedback',
  lesson: 'Lesson notes',
  next: 'Technical goals',
}
export const linkLabels = {
  pieces: 'Repertoire',
  exercises: 'Exercises',
  sessions: 'Sessions',
  goals: 'Goals',
  clips: 'Recordings',
  productions: 'Productions',
}
export type LinkKey = keyof typeof linkLabels
export function libraryLinks(d: Data, tr: Translate): Record<LinkKey, { id: string; title: string }[]> {
  return {
    pieces: d.pieces,
    exercises: d.exercises,
    sessions: d.sessions.map((s) => ({ id: s.id, title: [s.date, tr(s.type), s.focus].join(' · ') })),
    goals: d.goals,
    clips: d.clips.map((c) => ({ id: c.id, title: c.date + ' · ' + c.title })),
    productions: d.characters
      .filter((c) => c.parent)
      .map((c) => ({ id: c.id, title: c.name + ' · ' + c.title })),
  }
}
export function linkedNames(n: VoiceEntry, links: ReturnType<typeof libraryLinks>) {
  return (Object.keys(linkLabels) as LinkKey[]).flatMap((k) =>
    links[k].filter((row) => n[k].includes(row.id)).map((row) => row.title),
  )
}
export function journalText(n: VoiceEntry, links: ReturnType<typeof libraryLinks>, tr: Translate) {
  return [
    n.title,
    n.date,
    n.voice,
    tr(n.category),
    ...Object.keys(noteLabels).map((k) => n[k as keyof typeof noteLabels]),
    ...linkedNames(n, links),
  ].join(' · ')
}
export const prompts = [
  [
    'Grounding',
    'Feel the floor',
    45,
    'Notice the floor under each foot. Let your gaze settle on a point in the room.',
  ],
  [
    'Body awareness',
    'A quiet scan',
    45,
    'Notice your shoulders, ribs and jaw. What feels different from yesterday?',
  ],
  [
    'Physical release',
    'Let the hands rest',
    30,
    'Let your arms hang comfortably. Notice the weight of each hand.',
  ],
  [
    'Feldenkrais-inspired',
    'Small shifts',
    45,
    'Try a tiny, comfortable shift of weight. Return to the middle and notice what changed.',
  ],
  [
    'Gentle breathing',
    'Follow one breath',
    45,
    'Follow the natural movement of a few breaths without changing their length.',
  ],
  [
    'Vocal warm-up',
    'Your opening phrase',
    90,
    'Choose a familiar warm-up from your teacher. Keep it within your comfortable range.',
  ],
  [
    'Concentration',
    'Find the first cue',
    30,
    'Recall the tempo, the first orchestral sound and your entrance.',
  ],
  [
    'Visualization',
    'Picture the entrance',
    45,
    'Imagine walking onstage and noticing your partner before the first phrase.',
  ],
  [
    'Performance anxiety',
    'One thing to do',
    45,
    'Name the feeling, then choose one concrete action to focus on in the opening phrase.',
  ],
  [
    'Character preparation',
    'Meet your partner',
    60,
    'Who needs to hear your first line? Pick one action verb and direct it toward them.',
  ],
  ['Resonance', 'Humming', 60, 'Use a familiar hummed pattern. Notice where you feel vibration.'],
  [
    'Legato',
    'Connect the vowels',
    90,
    'Choose a short phrase. Sing the vowel line, then bring back the words.',
  ],
  [
    'Diction',
    'Text in rhythm',
    60,
    'Speak a line in rhythm. Mark the stressed syllables and repeat the line.',
  ],
  ['SOVT', 'Straw phonation', 60, 'Use the straw exercise from your lesson. Notice the ease of each onset.'],
] as const
export const categories = [...new Set([...prompts.map((p) => p[0]), 'Breath support', 'Passaggio', 'Other'])]
export function starterExercises(tr: Translate): Exercise[] {
  return prompts.map(([category, title, seconds, instructions], i) => ({
    kind: 'exercise',
    id: 'starter-' + i,
    rev: 0,
    title: tr(title),
    instructions: tr(instructions),
    seconds,
    category,
    goals: [],
  }))
}
export function step(e: Exercise): Step {
  return {
    source: e.rev ? e.id : undefined,
    title: e.title,
    instructions: e.instructions,
    seconds: e.seconds,
    category: e.category,
  }
}
export const buildRoutine = (stage: boolean, title: string, steps: Step[]): Routine => ({
  kind: 'routine',
  id: uid(),
  rev: 0,
  stage,
  title,
  steps,
})
export function starterRoutine(stage: boolean, tr: Translate) {
  const exercises = starterExercises(tr)
  return buildRoutine(
    stage,
    tr(stage ? 'From wings to stage' : 'A quiet warm-up'),
    (stage ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] : [1, 10, 11, 12]).map((i) => step(exercises[i])),
  )
}
export const secondsOf = (steps: Step[]) => steps.reduce((n, s) => n + s.seconds, 0)
export function pairFor(clips: Clip[]) {
  const latest = clips.find(
    (c) => c.piece && clips.some((other) => other.id !== c.id && other.piece === c.piece),
  )
  if (!latest) return [clips[1], clips[0]]
  const matching = clips.filter((c) => c.piece === latest.piece)
  return [matching[matching.length - 1], latest]
}
export type Run = {
  index: number
  limits: number[]
  elapsed: number[]
  anchor: number | null
  done: boolean
  auto: boolean
}
export function begin(steps: Step[]): Run {
  return {
    index: 0,
    limits: steps.map((s) => s.seconds * 1000),
    elapsed: steps.map(() => 0),
    anchor: null,
    done: false,
    auto: false,
  }
}
export function advance(r: Run, now: number): Run {
  if (r.anchor === null || r.done) return r
  let ms = Math.max(0, now - r.anchor),
    index = r.index
  const elapsed = r.elapsed.slice()
  while (true) {
    const remaining = Math.max(0, r.limits[index] - elapsed[index])
    if (ms < remaining) {
      elapsed[index] += ms
      return { ...r, elapsed, index, anchor: now }
    }
    elapsed[index] += remaining
    ms -= remaining
    if (!r.auto || index === elapsed.length - 1) return { ...r, elapsed, index, anchor: null, done: r.auto }
    index++
  }
}
export function moveStep(r: Run, direction: number): Run {
  const index = Math.max(0, r.index + direction)
  return { ...r, anchor: null, index: Math.min(index, r.limits.length - 1), done: index >= r.limits.length }
}
export function adjust(r: Run, delta: number): Run {
  const limits = r.limits.slice(),
    i = r.index
  limits[i] = Math.max(1000, Math.min(3600000, limits[i] + delta * 1000))
  return { ...r, limits, anchor: r.elapsed[i] >= limits[i] ? null : r.anchor }
}
