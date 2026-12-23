'use client'
import { Bookmark, ExternalLink, Film, Headphones } from 'lucide-react'
import { useText } from './locale'
import { useStudio } from './context'
import {
  type OperaPerformance, forOpera, isYouTube, performanceExpired, performanceTarget, performanceTypes,
} from '@/lib/opera-performances'

const kinds = {
  stage: 'Complete staged performances',
  concert: 'Complete concert performances',
  film: 'Opera films & television',
  audio: 'Complete audio recordings',
  excerpt: 'Selected singer excerpts',
} as const
const access = {
  free: 'Free to access',
  registration: 'Registration required',
  subscription: 'Subscription required',
  rental: 'Rental',
  purchase: 'Purchase',
} as const

function watchText(r: OperaPerformance) {
  return isYouTube(r.url) ? (r.type === 'audio' ? 'Listen on YouTube' : 'Watch on YouTube') : (r.type === 'audio' ? 'Open audio recording' : 'Open provider')
}

export function PerformanceCard({ record: r }: { record: OperaPerformance }) {
  const { tr, fmt } = useText()
  const { data, open } = useStudio()
  const saved = data.studyLists.some(l => l.items.includes(performanceTarget(r.operaId, r.id)))
  const expired = performanceExpired(r)
  const label = tr(saved ? 'Manage study lists' : 'Save to study list')
  const details = [
    [tr('Production'), r.production],
    [tr('Conductor'), r.conductor],
    [tr('Director'), r.director],
    [tr('Principal cast'), r.cast],
    [tr('Duration'), r.duration],
    [tr('Language'), r.language],
    [tr('Subtitles'), r.subtitles],
    [tr('Edition'), r.edition],
  ].filter((entry): entry is [string, string] => !!entry[1])
  return (
    <article className="opera-performance-card" data-recording-id={r.id}>
      <div className="opera-performance-art" aria-hidden="true">
        <img src={r.operaId === 'tosca' ? '/tenebris/tosca.webp' : '/tenebris/opera-art/' + r.operaId + '.webp'}
          alt="" loading="lazy" decoding="async" width={720} height={405} />
        {r.type === 'audio' ? <Headphones size={18} /> : <Film size={18} />}
      </div>
      <div className="opera-performance-body">
        <div className="opera-performance-labels">
          <span>{expired ? tr('Streaming window ended') : tr(access[r.access])}</span>
          {r.historic && <span>{tr('Historical recording')}</span>}
          {r.type === 'excerpt' && <span>{tr('Excerpt — not the complete opera')}</span>}
        </div>
        <h4>{r.title}</h4>
        <p className="opera-performance-source">{[r.source, r.year].filter(Boolean).join(' · ')}</p>
        {!!details.length && <dl className="opera-performance-details">
          {details.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
        </dl>}
        {r.note && <p className="opera-performance-note">{r.note}</p>}
        {r.expiresAt && !expired && <p className="opera-performance-note">
          {tr('Streaming until')}: <time dateTime={r.expiresAt}>{fmt(r.expiresAt, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Brussels' })}</time>
        </p>}
        <div className="opera-performance-actions">
          {!expired && <a className="btn outline" href={r.url} referrerPolicy="no-referrer">
            {tr(watchText(r))}{r.extraUrls?.length ? ' · ' + tr('Part') + ' 1' : ''}<ExternalLink size={16} aria-hidden="true" />
          </a>}
          {!expired && r.extraUrls?.map((url, i) => <a className="btn outline" href={url} key={url} referrerPolicy="no-referrer">
            {tr('Part')} {i + 2}<ExternalLink size={16} aria-hidden="true" />
          </a>)}
          <button type="button" className="btn outline" aria-label={label + ' · ' + r.title}
            aria-pressed={saved} onClick={() => open({kind:'bookmark', id:r.operaId, recording:r.id})}>
            <Bookmark size={16} aria-hidden="true" fill={saved ? 'currentColor' : 'none'} />{label}
          </button>
        </div>
        {!expired && <details className="opera-performance-direct">
          <summary>{tr('Direct link')}</summary>
          <p>{tr('Copy the link and open it in your browser if the button does not work.')}</p>
          {[r.url, ...(r.extraUrls ?? [])].map((url, i) => <label key={url}>
            <span>{r.extraUrls?.length ? tr('Part') + ' ' + (i + 1) : tr('Recording URL')}</span>
            <input type="text" readOnly value={url} dir="ltr" spellCheck={false}
              onFocus={event => event.currentTarget.select()} />
          </label>)}
        </details>}
        {r.evidenceUrl && r.evidenceUrl !== r.url && <a className="opera-performance-evidence" href={r.evidenceUrl} referrerPolicy="no-referrer">{tr('Production source')}<span className="sr-only"> · {r.title}</span></a>}
      </div>
    </article>
  )
}

export function OperaPerformances({ id }: { id: string }) {
  const { tr } = useText()
  const list = forOpera(id)
  return <>
    <h3>{tr('Performances & Films')}</h3>
    <p className="opera-performance-note">{tr('Editorially checked sources. Playback and availability can vary by country and provider. Card artwork represents the opera, not the recording.')}</p>
    {!list.length && <p>{tr('No verified recordings are listed yet.')}</p>}
    {performanceTypes.map(kind => {
      const records = list.filter(r => r.type === kind)
      if (!records.length) return null
      return <section className="opera-performance-group" key={kind} aria-labelledby={'perf-' + id + '-' + kind}>
        <h4 id={'perf-' + id + '-' + kind}>{tr(kinds[kind])}</h4>
        <div className="opera-performance-grid">
          {records.map(record => <PerformanceCard key={record.id} record={record} />)}
        </div>
      </section>
    })}
  </>
}
