import data from './opera-performances.json' with { type: 'json' }

export const performanceTypes = ['stage', 'concert', 'film', 'audio', 'excerpt'] as const
export const performanceAccess = ['free', 'registration', 'subscription', 'rental', 'purchase'] as const

export type OperaPerformance = {
  operaId: string
  id: string
  title: string
  url: string
  source: string
  type: typeof performanceTypes[number]
  access: typeof performanceAccess[number]
  year?: number
  production?: string
  conductor?: string
  director?: string
  cast?: string
  duration?: string
  language?: string
  subtitles?: string
  edition?: string
  expiresAt?: string
  evidenceUrl?: string
  extraUrls?: string[]
  historic?: boolean
  note?: string
  verifiedAt: string
}

export const performances = data as OperaPerformance[]
const byOpera = new Map<string, OperaPerformance[]>()
const byTarget = new Map<string, OperaPerformance>()
for (const record of performances) {
  const values = byOpera.get(record.operaId) ?? []
  values.push(record)
  byOpera.set(record.operaId, values)
  byTarget.set(performanceTarget(record.operaId, record.id), record)
}

export function performanceTarget(operaId: string, id: string) {
  return `recording:${operaId}:${id}`
}

export const findPerformance = (target: string) => byTarget.get(target)
export const forOpera = (operaId: string) => byOpera.get(operaId) ?? []
export const performanceExpired = (entry: OperaPerformance, now = Date.now()) =>
  !!entry.expiresAt && Date.parse(entry.expiresAt) <= now
export const isYouTube = (url: string) =>
  ['www.youtube.com', 'youtube.com', 'youtu.be'].includes(new URL(url).hostname)
