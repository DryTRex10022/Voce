import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { performances, performanceTypes, performanceAccess, performanceTarget, performanceExpired, findPerformance, forOpera } from '../lib/opera-performances.ts'
const op = JSON.parse(readFileSync('lib/operas.json'))
const baseline = JSON.parse(readFileSync('app/translations.json'))
const scope = new Set(op.map(o => o.id))
assert.equal(op.length, 30)
const seen = new Set()
const locators = new Set()
const byWork = new Map()
const validLink = raw => {
  const u = new URL(raw)
  assert.equal(u.protocol, 'https:')
  assert.equal(u.username + u.password, '')
  assert.ok(u.pathname !== '/')
  if (u.hostname === 'www.youtube.com') {
    assert.equal(u.pathname, '/watch')
    assert.match(u.searchParams.get('v') ?? '', /^[A-Za-z0-9_-]{11}$/)
    assert.equal(u.searchParams.get('list'), null)
  }
  return u
}
for (const r of performances) {
  assert.ok(scope.has(r.operaId))
  assert.match(r.id, /^[a-z0-9-]+$/)
  assert.ok(r.title && r.source)
  assert.ok(performanceTypes.includes(r.type) && performanceAccess.includes(r.access))
  assert.match(r.verifiedAt, /^\d{4}-\d{2}-\d{2}$/)
  assert.ok(Number.isFinite(Date.parse(r.verifiedAt)))
  if (r.year) assert.ok(Number.isInteger(r.year) && r.year > 1880 && r.year <= 2026)
  assert.ok(!seen.has(performanceTarget(r.operaId, r.id)), r.id)
  assert.ok(!locators.has(r.operaId + ':' + r.url), r.url)
  assert.ok(performanceTarget(r.operaId, r.id).length <= 225)
  seen.add(performanceTarget(r.operaId, r.id))
  locators.add(r.operaId + ':' + r.url)
  for (const raw of [r.url, ...(r.extraUrls ?? []), ...(r.evidenceUrl ? [r.evidenceUrl] : [])]) validLink(raw)
  assert.equal(new Set([r.url, ...(r.extraUrls ?? [])]).size, 1 + (r.extraUrls?.length ?? 0))
  assert.equal(findPerformance(performanceTarget(r.operaId, r.id)), r)
  if (r.expiresAt) {
    const t = Date.parse(r.expiresAt)
    assert.ok(t > Date.parse(r.verifiedAt))
    assert.ok(!performanceExpired(r, t - 10))
    assert.ok(performanceExpired(r, t))
  }
  if (r.type !== 'excerpt') byWork.set(r.operaId, (byWork.get(r.operaId) ?? 0) + 1)
}
for (const o of op) {
  assert.ok(byWork.get(o.id), 'No full source for ' + o.id)
  assert.ok(forOpera(o.id).length)
  assert.ok(existsSync(o.id === 'tosca' ? 'public/tenebris/tosca.webp' : 'public/tenebris/opera-art/' + o.id + '.webp'), o.id)
}
assert.equal(findPerformance('boris-godunov#Varlaam'), undefined)
assert.equal(findPerformance('unknown'), undefined)
assert.ok(baseline['Performances & Films'].filter(Boolean).length === 2)
console.log('Coverage, data integrity, URL shape, expiry, private-list keys and artwork passed:', performances.length, 'records for', byWork.size, 'operas.')
console.log('Only link structure is tested by this script; provider availability is checked separately.')
