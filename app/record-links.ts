import type { Data } from '@/lib/studio'
import type { Modal, Page } from './context'
import { medals } from '@/lib/yearbook'
export const recordPages: Partial<Record<string, Page>> = {
  piece: 'Repertoire',
  programme: 'Repertoire',
  character: 'Opera Lab',
  session: 'Practice log',
  appointment: 'Planner',
  application: 'Career',
  resource: 'Academy',
  exercise: 'Exercises',
  goal: 'Planner',
  day: 'Planner',
  cv: 'Private CV',
  routine: 'Exercises',
  voiceEntry: 'Voice biography',
  clip: 'Recordings',
  medal: 'Achievements',
  milestone: 'Achievements',
}
export function privateLink(m?: Modal) {
  if (!m || m.kind === 'delete') return
  if (m.kind === 'medal') return '#record/medal/' + m.id
  if (
    !('item' in m) ||
    !m.item ||
    !('kind' in m.item) ||
    !recordPages[m.item.kind] ||
    (!m.item.rev && m.item.kind !== 'piece')
  )
    return
  return '#record/' + m.item.kind + '/' + m.item.id
}
export function linked(d: Data, source?: string): Modal | undefined {
  const [kind, id] = source?.split('/') || []

  if (kind === 'medal' && medals.some((a) => a.id === id)) return { kind, id }
  if (kind === 'exercise') {
    const item = d.exercises.find((x) => x.id === id)
    if (item) return { kind, item }
  }
  if (kind === 'goal') {
    const item = d.goals.find((x) => x.id === id)
    if (item) return { kind, item }
  }
  if (kind === 'day') {
    const item = d.days.find((x) => x.id === id)
    if (item) return { kind, item }
  }
  if (kind === 'cv') {
    const item = d.cvs.find((x) => x.id === id)
    if (item) return { kind, item }
  }
  if (kind === 'routine') {
    const item = d.routines.find((x) => x.id === id)
    if (item) return { kind, item }
  }
  if (kind === 'milestone') {
    const item = d.milestones.find((x) => x.id === id)
    if (item) return { kind, item }
  }
  if (kind === 'session') {
    const item = d.sessions.find((x) => x.id === id)
    if (item) return { kind, item }
  }
  if (kind === 'voiceEntry') {
    const item = d.voiceEntries.find((x) => x.id === id)
    if (item) return { kind, item }
  }
  if (kind === 'piece') {
    const item = d.pieces.find((x) => x.id === id)
    if (item) return { kind: 'detail', item }
  }
  if (kind === 'character') {
    const item = d.characters.find((x) => x.id === id)
    if (item) return { kind, item }
  }
  if (kind === 'application') {
    const item = d.applications.find((x) => x.id === id)
    if (item) return { kind, item }
  }
  if (kind === 'appointment') {
    const item = d.appointments.find((x) => x.id === id)
    if (item) return { kind, item }
  }
  if (kind === 'programme') {
    const item = d.programmes.find((x) => x.id === id)
    if (item) return { kind, item }
  }
  if (kind === 'resource') {
    const item = d.resources.find((x) => x.id === id)
    if (item) return { kind, item }
  }
  if (kind === 'clip') {
    const item = d.clips.find((x) => x.id === id)
    if (item) return { kind, item }
  }
}
