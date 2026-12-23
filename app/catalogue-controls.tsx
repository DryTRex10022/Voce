'use client'
import { useState } from 'react'
import { SlidersHorizontal, Clock, Download, Printer, ArrowDownAZ, ArrowUpZA } from 'lucide-react'
import { type Piece, type Programme, families, stages } from '@/lib/studio'
import {
  timeLabel,
  timing,
  distribution,
  facets,
  facetLabel,
  sorts,
  lengths,
  type Filters,
} from '@/lib/catalogue'
import { Field, Select, useStudio } from './context'
import { formatter, useText, type Locale } from './locale'
import { documentData, csvData } from '@/lib/programme-data'

export function FilterBar({
  items,
  f,
  change,
}: {
  items: Piece[]
  f: Filters
  change: (f: Filters) => void
}) {
  const { tr } = useText()
  const [expanded, toggle] = useState(false)
  const active = facets.filter((k) => f[k]).length + Number(!!f.length) + Number(!!f.stage)
  return (
    <>
      <div className="families">
        {['', ...families].map((k) => (
          <button
            type="button"
            key={k}
            aria-pressed={k === f.family}
            onClick={() => change({ ...f, family: k })}
          >
            {tr(k || 'All')}
          </button>
        ))}
      </div>
      <div className="filter-line">
        <button className="inline" aria-expanded={expanded} onClick={() => toggle(!expanded)}>
          <SlidersHorizontal size={16} />
          {tr('Filters')}
          {active ? ' · ' + active : ''}
        </button>
        <Select
          small
          label={tr('Study stage')}
          options={[['', 'All stages'], ...stages]}
          value={f.stage}
          onChange={(stage) => change({ ...f, stage })}
        />
        <span className="grow" />
        <Select
          small
          label={tr('Sort by')}
          options={[['', 'Sort by'], ...sorts]}
          value={f.sort}
          onChange={(sort) => change({ ...f, sort, reverse: false })}
        />
        {f.sort && (
          <button
            className="iconbtn"
            aria-label={tr('Reverse order')}
            aria-pressed={f.reverse}
            onClick={() => change({ ...f, reverse: !f.reverse })}
          >
            {f.reverse ? <ArrowUpZA size={17} /> : <ArrowDownAZ size={17} />}
          </button>
        )}
      </div>
      {expanded && (
        <div className="facet-grid">
          {facets.map((k) => {
            const label = tr(facetLabel[k])
            const values = Array.from(new Set(items.map((p) => p[k] || '—'))).sort((a, b) =>
              a.localeCompare(b),
            )
            if (f[k] && !values.includes(f[k])) values.push(f[k])
            return (
              <Field key={k} title={label}>
                <Select
                  literal
                  label={label}
                  options={[
                    ['', tr('All')],
                    ...values.map((v): [string, string] => [
                      v,
                      v === '—' ? tr('Unknown') : k === 'period' || k === 'category' ? tr(v) : v,
                    ]),
                  ]}
                  value={f[k]}
                  onChange={(v) => change({ ...f, [k]: v })}
                />
              </Field>
            )
          })}
          <Field title={tr('Duration')}>
            <Select
              label={tr('Duration')}
              value={f.length}
              options={[['', 'All'], ...lengths]}
              onChange={(length) => change({ ...f, length })}
            />
          </Field>
        </div>
      )}
    </>
  )
}
export function ProgrammeSummary({ items }: { items: Piece[] }) {
  const { tr } = useText()
  const { total, missing } = timing(items)
  if (!items.length) return null
  return (
    <div className="programme-summary">
      <div>
        <Clock size={17} />
        <span>{tr(missing ? 'Known duration' : 'Total duration')}</span>
        <b>{timeLabel(total)}</b>
        {missing > 0 && (
          <small>
            · {missing} {tr('untimed')}
          </small>
        )}
      </div>
      <details>
        <summary>{tr('Programme breakdown')}</summary>
        <div className="distribution">
          {(['language', 'composer', 'period'] as const).map((k) => (
            <section key={k}>
              <h3>{tr(facetLabel[k])}</h3>
              {distribution(items, k).map(([v, n]) => (
                <div key={v}>
                  <span>{v ? (k === 'period' ? tr(v) : v) : tr('Unknown')}</span>
                  <b>{n}</b>
                </div>
              ))}
            </section>
          ))}
        </div>
      </details>
    </div>
  )
}
function download(bytes: string | Uint8Array, type: string, name: string) {
  const src = URL.createObjectURL(
    new Blob([typeof bytes === 'string' ? bytes : new Uint8Array(bytes).buffer], { type }),
  )
  const a = document.createElement('a')
  a.download = name
  a.href = src
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(src), 60000)
}
export function ExportPanel({ items, programme }: { items: Piece[]; programme?: Programme }) {
  const { tr, locale } = useText()
  const { toast } = useStudio()
  const [lang, change] = useState<Locale>(locale)
  const [working, set] = useState(false)
  const [privateFields, include] = useState(false)
  const T = formatter(lang).tr
  const doc = documentData(items, programme, T)
  const fileName = ('VOCE - ' + doc.title).replace(/[\\/:*?"<>|]/g, '-').slice(0, 125)
  async function save(kind: 'PDF' | 'CSV' | 'DOCX') {
    set(true)
    try {
      if (kind === 'CSV')
        download(csvData(items, programme, T, privateFields), 'text/csv;charset=utf-8', fileName + '.csv')
      else if (kind === 'DOCX')
        download(
          (await import('@/lib/publish-programme')).docx(doc),
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          fileName + '.docx',
        )
      else {
        const { pdf } = await import('@/lib/publish-programme')
        const fonts = await Promise.all(
          ['Cormorant', 'Inter'].map(async (name) => {
            const r = await fetch('/fonts/' + name + '.ttf')
            if (!r.ok) throw Error()
            return new Uint8Array(await r.arrayBuffer())
          }),
        )
        download(await pdf(doc, fonts), 'application/pdf', fileName + '.pdf')
      }
    } catch {
      toast('Export failed. Try again or use Print.')
    } finally {
      set(false)
    }
  }
  return (
    <>
      <section className="export-options">
        <div className="filter-line">
          <b>
            {tr(programme ? 'Entire programme' : 'Entire library')} · {items.length}
          </b>
          <span className="grow" />
          <Select
            small
            label={tr('Document language')}
            value={lang}
            options={[
              ['en', 'English'],
              ['ru', 'Русский'],
              ['de', 'Deutsch'],
            ]}
            onChange={(v) => change(v as Locale)}
          />
        </div>
        <p>{tr('Exports include all pieces in saved order, regardless of filters.')}</p>
        <label className="motion">
          <input type="checkbox" checked={privateFields} onChange={(e) => include(e.target.checked)} />
          {tr('Include study notes, feedback and links in CSV')}
        </label>
        <div className="chips">
          {(['PDF', 'DOCX', 'CSV'] as const).map((k) => (
            <button key={k} disabled={working} className="btn outline" onClick={() => save(k)}>
              <Download />
              {k}
            </button>
          ))}
          <button disabled={working} className="btn outline" onClick={() => window.print()}>
            <Printer />
            {tr('Print')}
          </button>
          {working && <small role="status">{tr('Preparing…')}</small>}
        </div>
      </section>
      <section className="programme-print">
        <div>VOCE</div>
        <h1>{doc.title}</h1>
        <p>{doc.caption}</p>
        <p>{doc.description}</p>
        {doc.rows.map((r, i) => (
          <article key={i}>
            <strong>{r.title}</strong>
            <p>{r.byline}</p>
            <p>{r.detail}</p>
          </article>
        ))}
        <footer>{doc.total}</footer>
      </section>
    </>
  )
}
