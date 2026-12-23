'use client'
import { ExternalLink } from 'lucide-react'
import { type Piece, aspects, references, families, validReference, pieceWorkspaceFields } from '@/lib/studio'
import { familyOf, periods, timeLabel } from '@/lib/catalogue'
import { Field, Select } from './context'
import { useText } from './locale'
const metadata = {
  work: 'Work or opera',
  role: 'Character',
  composed: 'Composition date',
  musicalKey: 'Key',
  range: 'Vocal range',
  tessitura: 'Tessitura',
}
const hints = {
  work: 'Die Zauberflöte',
  role: 'Sarastro',
  composed: '1791',
  musicalKey: 'E major',
  range: 'F2 – E4',
  tessitura: 'A2 – B3',
}
type Fields = { p: Piece; patch: (v: Partial<Piece>) => void }
export function WorkFields({
  p,
  patch,
  time,
  onTime,
}: Fields & { time: string; onTime: (v: string) => void }) {
  const { tr } = useText()
  return (
    <>
      <Field title={tr('Category')}>
        <Select
          label={tr('Category')}
          value={familyOf(p)}
          options={[...families]}
          onChange={(v) => patch({ family: v as Piece['family'] })}
        />
      </Field>
      <Field title={tr('Duration (min:sec)')}>
        <input
          type="text"
          maxLength={7}
          placeholder="3:25"
          value={time}
          onChange={(e) => onTime(e.target.value)}
        />
      </Field>
      <details className="wide ipa-details study-fold">
        <summary>{tr('Work, role & musical details')}</summary>
        <div className="fields">
          {(Object.keys(metadata) as Array<keyof typeof metadata>).map((k) => (
            <Field key={k} title={tr(metadata[k])}>
              <input
                maxLength={200}
                placeholder={hints[k]}
                value={p[k] || ''}
                onChange={(e) => patch({ [k]: e.target.value })}
              />
            </Field>
          ))}
          <Field wide title={tr('Historical period')}>
            <Select
              label={tr('Historical period')}
              value={p.period || ''}
              options={[['', 'Unknown'], ...periods]}
              onChange={(v) => patch({ period: v })}
            />
          </Field>
        </div>
      </details>
      <details className="wide ipa-details study-fold">
        <summary>{tr('Preparation & feedback')}</summary>
        {aspects.map((a) => (
          <label key={a} className="prep-slider">
            <span>{tr(a)}</span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={p.preparation?.[a] ?? 0}
              onChange={(e) => patch({ preparation: { ...p.preparation, [a]: Number(e.target.value) } })}
            />
            <output>{p.preparation?.[a] === undefined ? '—' : p.preparation[a] + '%'}</output>
          </label>
        ))}
        <Field title={tr('Teacher feedback')}>
          <textarea
            maxLength={8000}
            value={p.feedback || ''}
            onChange={(e) => patch({ feedback: e.target.value })}
          />
        </Field>
        <Field title={tr('Study history')}>
          <textarea
            maxLength={8000}
            placeholder={tr('Dates, milestones and changes…')}
            value={p.history || ''}
            onChange={(e) => patch({ history: e.target.value })}
          />
        </Field>
      </details>
    </>
  )
}
export function ReferenceFields({ p, patch }: Fields) {
  const { tr } = useText()
  return (
    <details className="wide ipa-details study-fold">
      <summary>{tr('Score & listening links')}</summary>
      {references.map((k) => (
        <Field key={k} title={tr(k)}>
          <input
            type="url"
            maxLength={4096}
            placeholder={
              k === 'forScore'
                ? 'forscore://open?…'
                : k === 'YouTube'
                  ? 'https://youtu.be/…'
                  : k === 'Spotify'
                    ? 'https://open.spotify.com/…'
                    : 'https://…'
            }
            value={p.links?.[k] || ''}
            onChange={(e) => patch({ links: { ...p.links, [k]: e.target.value } })}
          />
          {!validReference(k, p.links?.[k] || '') && (
            <small className="warning">{tr('Check this link')}</small>
          )}
        </Field>
      ))}
      {p.extraLinks?.map(({ platform, url }, i) => (
        <Field key={i} title={platform + ' · ' + (i + 2)}>
          <input
            type="url"
            maxLength={4096}
            value={url}
            onChange={(e) =>
              patch({
                extraLinks: p.extraLinks
                  ?.map((row, j) => (i === j ? { ...row, url: e.target.value } : row))
                  .filter((row) => row.url),
              })
            }
          />
        </Field>
      ))}
      <a
        className="inline"
        href="https://forscore.co/link-generator/"
        target="_blank"
        rel="noopener noreferrer"
      >
        forScore Link Generator <ExternalLink size={14} />
      </a>
    </details>
  )
}
export function StudyDetail({ p, showNotes = true }: { p: Piece; showNotes?: boolean }) {
  const { tr } = useText()
  const links = references.filter((k) => p.links?.[k] && validReference(k, p.links[k]!))
  const extra = Object.entries(p.pieceWorkspace?.metadata ?? {}).filter(([, value]) => value)
  const fields = Object.entries({ ...metadata, period: 'Historical period' }).filter(
    ([k]) => p[k as keyof Piece],
  )
  return (
    <>
      <div className="work-meta">
        {tr(familyOf(p))}
        {p.seconds ? ' · ' + timeLabel(p.seconds) : ''}
      </div>
      {(!!fields.length || !!extra.length) && (
        <dl className="work-grid">
          {fields.map(([k, label]) => (
            <div key={k}>
              <dt>{tr(label)}</dt>
              <dd>{k === 'period' ? tr(p.period!) : String(p[k as keyof Piece])}</dd>
            </div>
          ))}
          {extra.map(([key, value]) => <div key={key}><dt>{pieceWorkspaceFields[key as keyof typeof pieceWorkspaceFields]}</dt><dd>{value}</dd></div>)}

        </dl>
      )}
      {(!!links.length || !!p.extraLinks?.length) && (
        <div className="chips sources">
          {p.extraLinks?.map(({ platform, url }, i) => (
            <a key={url} className="inline" href={url} target="_blank" rel="noopener noreferrer">
              <ExternalLink size={15} />
              {platform} · {i + 2}
            </a>
          ))}
          {links.map((k) => (
            <a
              className="inline"
              key={k}
              href={p.links?.[k]}
              target={k === 'forScore' ? '_self' : '_blank'}
              rel="noopener noreferrer"
            >
              <ExternalLink size={15} />
              {tr(k)}
            </a>
          ))}
        </div>
      )}
      {p.preparation && Object.keys(p.preparation).length > 0 && (
        <div className="prep-read">
          <h3>{tr('Preparation')}</h3>
          {aspects.map((a) => (
            <div className="prep-slider" key={a}>
              <span>{tr(a)}</span>
              <span className="meter">
                <i style={{ width: (p.preparation?.[a] || 0) + '%' }} />
              </span>
              <output>{p.preparation?.[a] === undefined ? '—' : p.preparation[a] + '%'}</output>
            </div>
          ))}
        </div>
      )}
      {showNotes && p.feedback && (
        <>
          <h3>{tr('Teacher feedback')}</h3>
          <p className="notes">{p.feedback}</p>
        </>
      )}
      {showNotes && p.history && (
        <>
          <h3>{tr('Study history')}</h3>
          <p className="notes">{p.history}</p>
        </>
      )}
    </>
  )
}
