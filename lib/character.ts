import { uid, type Character, type Scene } from './studio'
import type { Opera } from './opera'
export const templates = [
  'Who am I?',
  'What are my circumstances?',
  'What are my relationships?',
  'What do I want?',
  'What is my obstacle?',
  'What do I do to get what I want?',
]
export const verbs = [
  'Beg',
  'Dominate',
  'Ridicule',
  'Worship',
  'Lecture',
  'Amuse',
  'Shame',
  'Hypnotize',
  'Negotiate',
  'Soothe',
]
export const profileGroups = {
  Objectives: ['Life objective', 'Super objective'],
  Identity: ['Age', 'Social status', 'Background', 'Biography'],
  'Evidence & interpretation': ['Evidence from the work', 'Inference', 'My interpretation', 'Sources'],
  Psychology: [
    'Motivation',
    'Fears',
    'Desires',
    'Beliefs',
    'Psychological conflicts',
    'Internal contradictions',
    'Emotional needs',
    'Character development',
  ],
  Dramaturgy: [
    'Dramatic function',
    'Conflict',
    'Stakes',
    'Obstacles',
    'Character arc',
    'Relationships',
    'Subtext',
    'Intertextuality',
    'Historical & cultural references',
    'Philosophical & literary references',
  ],
  'Acting methods': [
    'Laban movement',
    'Weight, time, space & flow',
    'Michael Chekhov technique',
    'Psychological gesture',
    'Imaginary body',
    'Atmosphere',
    'Commedia dell’arte archetype',
  ],
  'Musical characterization': [
    'Vocal writing',
    'Musical motifs',
    'Harmony',
    'Rhythm',
    'Orchestration',
    'Music and dramatic action',
  ],
}
export const visuals = [
  'Costume references',
  'Visual symbolism',
  'Artistic references',
  'Colors & textures',
  'Aesthetic concept',
]
export const sceneGroups = {
  'Given circumstances': [
    'Act & scene',
    'Location',
    'Story date & time',
    'Characters present',
    'Given circumstances',
    'Preceding events',
  ],
  Objectives: ['Life objective', 'Super objective', 'Scene objective', 'Obstacles', 'Stakes', 'Acting verbs'],
  Performance: ['Subtext', 'Emotional trajectory', 'Laban movement', 'Psychological gesture', 'Musical cues'],
  'Rehearsal notes': ['Director’s notes', 'Conductor’s notes', 'Stage blocking', 'Personal notes'],
}
export const productionGroups = {
  'Production team': ['Director', 'Conductor', 'Venue', 'Production concept'],
  Dates: ['Rehearsal dates', 'Performance dates'],
  Staging: ['Stage blocking', 'Director’s feedback', 'Conductor’s notes', 'Personal observations'],
}
export const beatFields = [
  'Acting verb',
  'Target character',
  'Libretto text',
  'Score page & measures',
  'Immediate objective',
  'Obstacle',
  'Tactic',
  'Subtext',
  'Physical action',
  'Musical cues',
]
export const journalFields = [
  'Rehearsal journal',
  'Director’s feedback',
  'Conductor’s notes',
  'Personal observations',
]
export const emptySix = () => templates.map(() => '')
export function newCharacter(o: Opera, role = ''): Character {
  return {
    kind: 'character',
    id: uid(),
    rev: 0,
    name: role,
    role,
    opera: o.id,
    title: '',
    updated: 0,
    fields: {},
    answers: emptySix(),
    nodes: [],
    edges: [],
    pictures: [],
    scenes: [],
    journal: [],
  }
}
export const branch = (c: Character): Character => ({
  ...structuredClone(c),
  id: uid(),
  rev: 0,
  parent: c.parent || c.id,
  title: '',
  updated: 0,
  journal: [],
})
export function newScene(c: Character, name: string, act = '', summary = ''): Scene {
  return {
    id: uid(),
    name,
    fields: {
      'Act & scene': act,
      'Given circumstances': summary,
      'Life objective': c.fields['Life objective'] || '',
      'Super objective': c.fields['Super objective'] || '',
    },
    answers: emptySix(),
    beats: [],
  }
}
export function move<T>(rows: T[], from: number, to: number) {
  const result = rows.slice()
  if (from >= 0 && from < rows.length && to >= 0 && to < rows.length)
    result.splice(to, 0, ...result.splice(from, 1))
  return result
}
export function removeNode(c: Character, id: string) {
  return {
    nodes: c.nodes.filter((n) => n.id !== id),
    edges: c.edges.filter((e) => e.from !== id && e.to !== id),
  }
}
export const picturePath = (src: string) =>
  src.startsWith('art') ? '/cover-' + src.slice(3) + '.webp' : '/api/character?image=' + src
type Translate = (k: string) => string
export function report(c: Character, global: string[] | undefined, tr: Translate, only?: Scene) {
  const lines: Record<string, string> = {}
  const add = (prefix: string, fields: Record<string, string>) => {
    for (const [k, v] of Object.entries(fields)) if (v.trim()) lines[prefix + tr(k)] = v
  }
  const six = (prefix: string, subject: Scene | Character) => {
    const qs = subject.questions || c.questions || global || templates
    qs.forEach((q, i) => {
      lines[prefix + tr('Six Questions') + ' · ' + (i + 1)] = [
        qs === templates ? tr(q) : q,
        subject.answers[i],
      ]
        .filter(Boolean)
        .join('\n')
    })
  }
  lines[tr('Character')] = c.name
  lines[tr('Interpretation')] = c.title || tr('Original study')
  if (!only) {
    add('', c.fields)
    six('', c)
    c.nodes.forEach((n, i) => {
      lines[tr('Character') + ' ' + (i + 1)] =
        n.name + ' · ' + Math.round(n.x) + '%, ' + Math.round(n.y) + '%'
    })
    c.edges.forEach((e, i) => {
      const label = (id: string) => c.nodes.find((n) => n.id === id)?.name
      lines[tr('Relationship') + ' ' + (i + 1)] = [
        label(e.from) + ' → ' + label(e.to),
        tr(e.type),
        e.notes,
        e.power,
      ]
        .filter(Boolean)
        .join('\n')
    })
    c.journal.forEach((j, i) => {
      const p = tr('Rehearsal') + ' ' + (i + 1) + ' · '
      lines[p + tr('Date')] = j.date
      add(p, j.fields)
    })
    c.pictures.forEach((pic, i) => {
      lines[tr('Moodboard') + ' ' + (i + 1)] = picturePath(pic.src) + '\n' + pic.caption
    })
  }
  ;(only ? [only] : c.scenes).forEach((scene, i) => {
    const p =
      tr('Scene') +
      ' ' +
      (only ? Math.max(1, c.scenes.findIndex((s) => s.id === only.id) + 1) : i + 1) +
      ' · '
    lines[p + tr('Title')] = scene.name
    add(p, scene.fields)
    six(p, scene)
    scene.beats.forEach((b, j) => add(p + tr('Beat') + ' ' + (j + 1) + ' · ', b.fields))
  })
  return lines
}
export function exportText(
  c: Character,
  o: string,
  global: string[] | undefined,
  tr: Translate,
  scene?: Scene,
) {
  return [
    'VOCE   /   ' + o,
    ...Object.entries(report(c, global, tr, scene)).map(([k, v]) => k + '\n' + v),
  ].join('\n\n')
}
