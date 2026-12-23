'use client'
import { useState } from 'react'
import { ExternalLink, Plus } from 'lucide-react'
import { monitorKey, monitorTypes, normalizedMonitorUrl, type MonitorListing } from '@/lib/career-monitor-schema'
import seed from '@/lib/career-monitor-initial.json'
import { newCall } from '@/lib/career'
import { Select, useStudio } from './context'
import { useText } from './locale'

export function CareerMonitor() {
  const { data, open, now } = useStudio()
  const { tr, fmt } = useText()
  const [filter, setFilter] = useState('')
  const snapshot = data.careerMonitor || seed
  const rows = (snapshot.listings as MonitorListing[]).filter(r => r.deadline >= now && (!filter || r.category === filter))
    .sort((a, b) => a.deadline.localeCompare(b.deadline) || a.title.localeCompare(b.title))
  const stale = Date.now() - Date.parse(snapshot.checked_at) > 9 * 86400000
  return <section className="card cr-monitor">
    <div className="cr-flex">
      <div>
        <h2>{tr('Weekly opportunity monitor')}</h2>
        <p>{tr('European opera calls for basses and young singers. Saved applications stay separate.')}</p>
      </div>
      <Select label={tr('Category')} options={[[ '', 'All categories' ], ...monitorTypes]} value={filter} onChange={setFilter} />
    </div>
    <p role="status" className="hint">{tr('Last source check')}: {fmt(snapshot.checked_at.slice(0, 10), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Brussels' })}.
      {stale && ' ' + tr('No fresh check in the last nine days. Verify deadlines at the source.')}
    </p>
    <details className="cr-monitor-sources">
      <summary>{tr('Sources')}</summary>
      <ul>{snapshot.sources.map(source => <li key={source.url}>
        <a href={source.url} referrerPolicy="no-referrer">{source.name}</a>
        {' · '}{tr(source.status === 'checked' ? 'Checked' : source.status === 'blocked' ? 'Automatic access blocked' : 'Not reachable in last check')}
      </li>)}</ul>
    </details>
    {!rows.length && <p>{tr('No verified open calls in this category.')}</p>}
    <ul className="cr-monitor-list">{rows.map(row => {
      const saved = data.applications.some(app => monitorKey(app) === monitorKey(row) || normalizedMonitorUrl(app.source) === normalizedMonitorUrl(row.url))
      return <li key={monitorKey(row)}>
        <span className="eyebrow">{tr(row.category)}</span>
        <h3>{row.title}</h3>
        <p>{[row.organization, row.city, row.country].filter(Boolean).join(' · ')}</p>
        <p>{tr('Deadline')}: <time dateTime={row.deadline}>{fmt(row.deadline, { day: 'numeric', month: 'long', year: 'numeric' })}</time></p>
        {row.notes && <p>{row.notes}</p>}
        <div className="cr-tools">
          <a className="btn outline" href={row.url} referrerPolicy="no-referrer">{tr('Open source')} <ExternalLink size={16} aria-hidden="true" /></a>
          {saved ? <span>{tr('Already saved')}</span> : <button className="btn outline" type="button" onClick={() => open({
            kind: 'application',
            item: { ...newCall(), title: row.title, organization: row.organization, city: row.city || '', country: row.country, category: row.category, deadline: row.deadline, source: row.url, verified: snapshot.checked_at.slice(0, 10), fields: row.notes ? { 'Personal notes': row.notes } : {} },
          })}><Plus size={16} aria-hidden="true" />{tr('Review and save')}</button>}
        </div>
      </li>
    })}</ul>
  </section>
}
