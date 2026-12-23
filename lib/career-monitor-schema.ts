import { z as stored } from 'zod'
import { z } from 'zod/v4'

export const monitorTypes = ['Auditions', 'Opernstudios', 'Summer Academies'] as const
const text = (max: number) => z.string().trim().min(1).max(max)
function httpsOnly(raw: string) {
  try {
    const u = new URL(raw)
    return u.protocol === 'https:' && !u.username && !u.password && !u.port && u.hostname.includes('.')
  } catch {
    return false
  }
}
const https = z.string().trim().max(2048).refine(httpsOnly, 'Use a direct HTTPS source link.')
export const monitorListing = z.strictObject({
  category: z.enum(monitorTypes),
  title: text(150),
  organization: text(160),
  city: text(100).optional(),
  country: text(100),
  deadline: z.iso.date(),
  url: https,
  notes: text(850).optional(),
})
export const monitorSource = z.strictObject({
  name: text(100),
  url: https,
  status: z.enum(['checked', 'blocked', 'unavailable']),
})
export const monitorPayload = z.strictObject({
  checked_at: z.iso.datetime(),
  listings: z.array(monitorListing).max(60),
  sources: z.array(monitorSource).min(1).max(25),
})
// The studio storage union is still on Zod 3; the MCP registry uses Zod 4.
const sText = (max: number) => stored.string().trim().min(1).max(max)
const sUrl = stored.string().trim().max(2048).refine(httpsOnly)
export const monitorEntry = stored.object({
  kind: stored.literal('careerMonitor'),
  id: stored.literal('weekly'),
  rev: stored.number().int().nonnegative(),
  checked_at: stored.string().datetime(),
  listings: stored.array(stored.object({
    category: stored.enum(monitorTypes), title: sText(150), organization: sText(160),
    city: sText(100).optional(), country: sText(100), deadline: stored.string().date(),
    url: sUrl, notes: sText(850).optional(),
  })).max(60),
  sources: stored.array(stored.object({
    name: sText(100), url: sUrl, status: stored.enum(['checked', 'blocked', 'unavailable']),
  })).min(1).max(25),
})
export type Monitor = stored.infer<typeof monitorEntry>
export type MonitorListing = z.infer<typeof monitorListing>

export function monitorKey(row: Pick<MonitorListing, 'organization' | 'title'>) {
  return [row.organization, row.title].map(v => v.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '')).join(':')
}
export function normalizedMonitorUrl(raw: string) {
  try {
    const u = new URL(raw)
    u.hash = ''
    for (const k of Array.from(u.searchParams.keys())) if (k.startsWith('utm_')) u.searchParams.delete(k)
    return u.href.replace(/\/$/, '')
  } catch {
    return ''
  }
}
