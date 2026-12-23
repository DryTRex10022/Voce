'use client'
import { aiEnabled } from '@/lib/ai-availability'
import { Segmented } from './segmented'
import { preview } from '@/lib/study-model'
import { useState } from 'react'
import {
  Copy,
  Download,
  FileText,
  ExternalLink,
  Pencil,
  BookOpenText,
  Brain,
} from 'lucide-react'
import { type Piece, validDrive } from '@/lib/studio'
import {
  isDue,
  defaultLang,
  phrases,
  layerKeys,
  layers,
  notes,
  value,
  languages,
  type Phrase,
} from '@/lib/diction'
import { ModalHeader, Select, useStudio } from './context'
import { useText } from './locale'
import { PronunciationReferences } from './pronunciation-references'
import { Recall } from './recall'
import { coverSrc } from './artwork'
const tabs = ['Text', 'Recall'] as const
const icons = [BookOpenText, Brain]
export function DictionView({ piece }: { piece: Piece }) {
  const { tr } = useText()
  const { data, open } = useStudio()
  const p = data.pieces.find((v) => v.id === piece.id) || piece
  const [tab, set] = useState<(typeof tabs)[number]>('Text'),
    [language, choose] = useState('')
  const lang = language || (aiEnabled ? p.ai?.target : undefined) || defaultLang(p, data.profile.translation)
  const rows = phrases(aiEnabled ? preview(p) : p, lang)
  const original = rows.filter((r) => r.lyrics)
  const edit = () => open({ kind: 'ipa-edit', item: p })
  const translations = Object.entries(languages).filter(
    ([l]) => value(p, 'literal-' + l) || value(p, 'literary-' + l) || l === lang,
  )
  return (
    <div className="dict-studio">
      <div className="dict-title">
        <img src={coverSrc(p)} alt="" />
        <ModalHeader title={p.title} caption={tr('Diction & memorization')} />
      </div>
      {aiEnabled && !!p.ai?.drafts.length && <small>Previewing study drafts · Review under Text &amp; Diction</small>}
      <Segmented className="dict-tabs">
        {tabs.map((t, i) => {
          const Icon = icons[i]
          return (
            <button
              key={t}
              aria-pressed={tab === t}
              onClick={() => set(t)}
            >
              <Icon size={16} />
              {tr(t)}
            </button>
          )
        })}
      </Segmented>
      <div className="dict-bar">
        {translations.length > 1 ? (
          <Select
            small
            literal
            label={tr('Translation language')}
            options={translations}
            value={lang}
            onChange={choose}
          />
        ) : (
          <small>
            {p.language}
            {translations.some(([l]) => value(p, 'literal-' + l) || value(p, 'literary-' + l))
              ? ' · ' + languages[lang]
              : ''}
          </small>
        )}
        <button
          className="inline"
          onClick={edit}
        >
          <Pencil size={14} />
          {tr('Edit text')}
        </button>
      </div>
      {tab === 'Text' && (
        <>
          <Read p={aiEnabled ? preview(p) : p} rows={rows} lang={lang} />
          <PronunciationReferences p={p} />
        </>
      )}
      {!original.length && (
        <div className="dict-stage">
          <p>{tr('Add the original text to practise. Use one line per phrase.')}</p>
          <button className="btn gold" onClick={edit}>
            {tr('Add text & IPA')}
          </button>
        </div>
      )}
      {tab === 'Recall' && !!original.length && (
        <Recall key={JSON.stringify([p.lyrics, p.studyText, lang])} p={p} rows={original} />
      )}
    </div>
  )
}
function Read({ p, rows, lang }: { p: Piece; rows: Phrase[]; lang: string }) {
  const { tr } = useText()
  const { toast } = useStudio()
  const [hidden, toggle] = useState<string[]>([]),
    [busy, wait] = useState(false)
  const pdf = '/api/score?piece=' + encodeURIComponent(p.id) + '&ipa=1'
  const used = layerKeys.filter((k) => rows.some((r) => r[k]))
  const visible = used.filter((k) => !hidden.includes(k))
  const shown = visible.length ? visible : used
  const extra = Object.entries(notes).filter(([k]) => value(p, k))
  async function exportFile(columns: number, word: boolean) {
    wait(true)
    try {
      const { studySheet } = await import('@/lib/diction-export')
      const sheet = studySheet(p, lang, columns, tr)
      const blob = word
        ? new Blob([new Uint8Array(sheet.docx())], {
            type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          })
        : new Blob([sheet.html()], { type: 'text/html;charset=utf-8' })
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = p.title + ' - ' + lang + ' - ' + columns + (word ? '.docx' : '.html')
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(link.href), 30000)
    } catch {
      toast(tr('Export failed. Try again.'))
    } finally {
      wait(false)
    }
  }
  return (
    <>
      {used.length > 1 && (
        <div className="dict-layers">
          {used.map((k) => (
            <button
              key={k}
              aria-pressed={shown.includes(k)}
              disabled={shown.includes(k) && shown.length === 1}
              onClick={() =>
                toggle(
                  shown.includes(k)
                    ? used.filter((a) => !shown.includes(a) || a === k)
                    : hidden.filter((a) => a !== k),
                )
              }
            >
              {tr(layers[k])}
            </button>
          ))}
        </div>
      )}
      {!!rows.length && (
        <div
          className="dict-grid"
          style={{ gridTemplateColumns: 'repeat(' + Math.max(1, shown.length) + ',minmax(0,1fr))' }}
        >
          {shown.map((k) => (
            <small className="dict-label" key={k}>
              {tr(layers[k])}
            </small>
          ))}
          {rows.map((r) => (
            <div className="dict-row" key={r.key}>
              {r.heading && <h3>{r.heading}</h3>}
              {r.cue && <small>“{r.cue}”</small>}
              {shown.map((k) => (
                <div key={k} className={'dict-cell ' + k}>
                  <small>{tr(layers[k])}</small>
                  <p className={k === 'ipa' ? 'phonetic' : ''}>{r[k] || '—'}</p>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
      {extra.length > 0 && (
        <details className="dict-fold" open={!rows.length}>
          <summary>{tr('Analysis & interpretation')}</summary>
          {extra.map(([k, label]) => (
            <div key={k}>
              <h3>{tr(label)}</h3>
              <p className="notes">{value(p, k)}</p>
            </div>
          ))}
        </details>
      )}
      <div className="dict-bar docs">
        {p.ipaPdf && (
          <>
            <a className="inline" href={pdf} target="_blank" rel="noopener noreferrer">
              <FileText size={16} />
              {tr('Open IPA PDF')}
            </a>
            <a
              className="iconbtn"
              href={pdf + '&download=1'}
              download={p.ipaPdf.name}
              aria-label={tr('Download IPA PDF')}
            >
              <Download size={16} />
            </a>
          </>
        )}
        {p.ipaDrive && validDrive(p.ipaDrive) && (
          <a className="inline" target="_blank" rel="noopener noreferrer" href={p.ipaDrive}>
            <ExternalLink size={16} />
            {tr('IPA on Drive')}
          </a>
        )}
        {p.ipa && (
          <button
            className="inline"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(p.ipa!)
                toast('IPA copied')
              } catch {
                toast('Select the IPA text to copy it.')
              }
            }}
          >
            <Copy size={15} />
            {tr('Copy IPA')}
          </button>
        )}
      </div>
      {(rows.length > 0 || extra.length > 0) && (
        <details className="dict-fold">
          <summary>{tr('Export analysis')}</summary>
          <small>
            {tr(
              'Includes every layer in the selected language and your analysis notes. Three columns combine both translations.',
            )}
          </small>
          {[3, 4].map((n) => (
            <div key={n} className="dict-bar">
              <span>{tr(n === 3 ? 'Three columns' : 'Four columns')}</span>
              <div className="dict-nav">
                <button disabled={busy} className="btn outline" onClick={() => exportFile(n, true)}>
                  Word
                </button>
                <button disabled={busy} className="btn outline" onClick={() => exportFile(n, false)}>
                  {tr('Printable HTML')}
                </button>
              </div>
            </div>
          ))}
        </details>
      )}
    </>
  )
}
export function DictionLibrary() {
  const { tr } = useText()
  const { data, open, now } = useStudio()
  const [query, search] = useState('')
  const items = data.pieces
    .filter((p) =>
      [p.title, p.composer, p.language].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
    )
    .map((p) => {
      const original = phrases(p, 'ru').filter((r) => r.lyrics)
      const due = original.filter((r) => isDue(p, r, now)).length
      return { p, due, total: original.length }
    })
    .sort((a, b) => b.due - a.due || b.total - a.total)
  return (
    <>
      <ModalHeader title={tr('Diction & memorization')} caption={tr('Practice tools')} />
      <input
        type="search"
        aria-label={tr('Search')}
        placeholder={tr('Title, composer or language')}
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <div className="dict-picker">
        {items.map(({ p, due, total }) => (
          <button key={p.id} onClick={() => open({ kind: 'ipa', item: p })}>
            <img src={coverSrc(p)} alt="" />
            <span className="grow">
              {p.title}
              <small>
                {p.composer} · {p.language}
              </small>
            </span>
            <span>{total ? tr('Due for review') + ' · ' + due : tr('Text & IPA')}</span>
          </button>
        ))}
        {!items.length && <p className="hint">{tr('No matching pieces')}</p>}
      </div>
    </>
  )
}
