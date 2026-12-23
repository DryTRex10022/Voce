'use client'
import { aiEnabled } from '@/lib/ai-availability'
import {inspectDraft} from '@/lib/guided-ipa'
import {route as standardRoute,reviewableIPADraft} from '@/lib/standard'

import { voice, supported } from '@/lib/voice'
import { speechLanguage } from '@/lib/diction'
import { useText } from './locale'
import { useRef, useState } from 'react'
import { Upload, X } from 'lucide-react'
import { Select, Field, ModalHeader, Actions, useStudio } from './context'
import { type Piece, scoreLimit, validDrive } from '@/lib/studio'
import {
  archiveChanges,
  changeText,
  defaultLang,
  fieldName,
  labels,
  languages,
  notes,
  value,
} from '@/lib/diction'
export { DictionView } from './diction-studio'
export function hasText(p: Piece) {
  return !!(p.lyrics || p.ipa || p.ipaPdf || p.ipaDrive || Object.keys(p.studyText || {}).length)
}
export function DictionFields({
  p,
  patch,
  file,
  setFile,
}: {
  p: Piece
  patch: (s: Partial<Piece>) => void
  file: File | null
  setFile: (file: File | null) => void
}) {
  const { tr } = useText()

  const { toast, data } = useStudio()
  const [lang, setLang] = useState(() => defaultLang(p, data.profile.translation))
  const [byLine, setByLine] = useState(false)
  function area(key: string, rows = 3) {
    const k = fieldName(key, lang)
    return (
      <Field key={k} wide title={tr(labels[key])}>
        <textarea
          rows={rows}
          maxLength={18000}
          value={value(p, k)}
          onChange={(e) => patch(changeText(p, k, e.target.value))}
        />
      </Field>
    )
  }
  const lines = p.lyrics?.split('\n').length || 0
  const mismatch = ['ipa', 'literal-' + lang, 'translation-' + lang, 'literary-' + lang].filter(
    (k) => value(p, k) && value(p, k).split('\n').length !== lines,
  )
  const ref = useRef<HTMLTextAreaElement>(null),
    input = useRef<HTMLInputElement>(null)
  function insert(char: string) {
    const el = ref.current
    if (!el) return
    const i = el.selectionStart,
      j = el.selectionEnd
    patch({ ipa: el.value.slice(0, i) + char + el.value.slice(j) })
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(i + char.length, i + char.length)
    })
  }
  return (
    <div className="diction-fields">
      {!!Object.keys(p.drafts || {}).length && (
        <div className="dict-draft">
          <h3>{'Review drafts'}</h3>
          <small>{tr('Review each draft, then save the editor to keep your changes.')}</small>
          {(['ipa', 'literal-ru', 'literary-ru'] as const).map((k) => {
            if (p.drafts?.[k] === undefined) return null
            const label =
              k === 'ipa'
                ? 'IPA'
                : tr(k === 'literal-ru' ? 'Word by word' : 'Literary translation') + ' · Русский'
            const resolve = (use: boolean) => {
              const drafts = { ...p.drafts }
              if(use&&k==='ipa'&&standardRoute(p.language)){
                if(!reviewableIPADraft(p.lyrics||'',p.drafts![k]!))return
                if(!confirm('Use this unverified IPA draft? Confirm pronunciation and sources yourself. This does not certify Duden or chart verification.'))return
              }else if (use && value(p, k) && !confirm(tr('Replace this text in the editor?'))) return
              delete drafts[k]
              if (k !== 'ipa' && use) setLang('ru')
              patch({ ...(k==='ipa'?{ipaDraftSource:undefined}:{}), ...(use ? changeText(p, k, p.drafts![k]!) : {}), ...(use&&k==='ipa'&&p.standard?{standard:{...p.standard,approved:false}}:{}), drafts })
            }
            return (
              <div key={k}>
                {k==='ipa'&&standardRoute(p.language)&&<div className="study-stack">
 <small>{aiEnabled ? p.ipaDraftSource || 'IPA' : 'IPA'} · VOCE 1.0 · Unverified. Check stress, vowels and sung syllables.</small>
 {!reviewableIPADraft(p.lyrics||'',p.drafts[k]||'')&&<small role="alert">Check IPA symbols and match every lyric line, including blank lines.</small>}
 <details open><summary>Compare with lyrics and saved IPA</summary>
 {inspectDraft(p.language,p.lyrics||'',p.drafts[k]||'',data.profile.dictionEntries).map((line,i)=>line.length?<article key={i}>
 <b>{p.lyrics?.split(/\r?\n/)[i]}</b>
 {p.ipa&&<small>Saved · {p.ipa.split(/\r?\n/)[i]}</small>}
 <p className="phonetic">{p.drafts?.ipa?.split(/\r?\n/)[i]}</p>
 {line.some(x=>x.reason)&&<details><summary style={{color:'#dfbd85'}}>Review · {line.filter(x=>x.reason).map(x=>x.word).join(', ')}</summary>
 {line.map((x,j)=><p key={j}>{x.word} · {x.status}{x.reason?' · '+x.reason:''}{x.source?' · '+x.source:''}</p>)}</details>}
 </article>:null)}
 </details></div>}
                <Field wide title={label}>
                  <textarea
                    rows={4}
                    maxLength={18000}
                    value={p.drafts[k]}
                    onChange={(e) => patch({ drafts: { ...p.drafts, [k]: e.target.value } })}
                  />
                </Field>
                <div className="dict-bar">
                  <button type="button" className="inline" onClick={() => resolve(false)}>
                    {tr('Discard draft')}
                  </button>
                  <button
                    type="button"
                    className="btn outline"
                    disabled={!p.drafts[k]?.trim()||!!(k==='ipa'&&standardRoute(p.language)&&!reviewableIPADraft(p.lyrics||'',p.drafts[k]||''))}
                    onClick={() => resolve(true)}
                  >
                    {tr('Use draft')}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
      <Field wide title={tr('Original text')}>
        <textarea
          maxLength={18000}
          value={p.lyrics || ''}
          rows={4}
          onChange={(e) => patch({ lyrics: e.target.value })}
          placeholder={tr('One line of the poem or libretto per line…')}
        />
      </Field>
      <Field wide title={tr('IPA transcription')}>
        <textarea
          ref={ref}
          className="phonetic"
          spellCheck={false}
          autoCorrect="off"
          autoCapitalize="off"
          maxLength={18000}
          value={p.ipa || ''}
          rows={4}
          onChange={(e) => patch({ ipa: e.target.value })}
          placeholder={tr('Paste or type the corresponding IPA lines…')}
        />
      </Field>
      {aiEnabled && !standardRoute(p.language) && p.lyrics?.trim() && supported(speechLanguage(p.language)) && (
        <DraftIPA key={JSON.stringify([p.language, p.lyrics])} p={p} patch={patch} />
      )}
      <div className="symbols">
        {'ˈ ˌ ː ‿ ̃ ɑ ɐ ɒ æ ɛ ə ɜ ɪ ɔ œ ø ʊ ʏ ɯ ʁ ɾ ʀ ʃ ʒ ç ŋ ɲ ʎ ʔ ʲ'.split(' ').map((ch) => (
          <button
            type="button"
            className="phonetic"
            key={ch}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => insert(ch)}
          >
            {ch === '̃' ? '◌̃' : ch}
          </button>
        ))}
      </div>
      <small>{tr('Keep line breaks aligned to see each phrase with its pronunciation.')}</small>
      <div className="dict-bar">
        <h3>{tr('Translations')}</h3>
        <Select
          label={tr('Translation language')}
          options={Object.entries(languages)}
          value={lang}
          onChange={setLang}
          literal
          small
        />
      </div>
      <button type="button" className="inline" aria-pressed={byLine} onClick={() => setByLine(!byLine)}>
        {tr('Edit by line')}
      </button>
      {byLine ? <AlignedTranslations p={p} lang={lang} patch={patch} /> : <>
        {area('literal')}
        {area('translation')}
        {area('literary')}
      </>}
      {!!mismatch.length && (
        <small className="dict-warn">
          {tr('Line counts differ. Leave a blank line for each missing phrase.')}
        </small>
      )}
      <details className="dict-fold">
        <summary>{tr('Analysis & interpretation')}</summary>
        {Object.keys(notes).map((k) => area(k))}
      </details>
      <details className="dict-fold">
        <summary>{tr('Scenes & partner cues')}</summary>
        <small>
          {tr(
            'Enter a scene name on its first line. Add partner cues on the lines you answer. Keep other lines blank.',
          )}
        </small>
        {area('scenes')}
        {area('cues')}
      </details>
      {!!p.revisions?.length && (
        <details className="dict-fold">
          <summary>
            {tr('Previous versions')} · {p.revisions.length}
          </summary>
          <small>{tr('Restoring changes the draft only. Save to keep it.')}</small>
          {p.revisions.map((r, i) => {
            const [k, l] = r.field.split('-')
            return (
              <details key={r.time + r.field} className="dict-version">
                <summary>
                  {tr(labels[k])} {languages[l]} · {new Date(r.time).toLocaleString()}
                </summary>
                <p className="notes">{r.text}</p>
                <div className="dict-bar">
                  <button
                    type="button"
                    className="inline"
                    onClick={() => {
                      patch(changeText(p, r.field, r.text))
                      if (l) setLang(l)
                      toast(tr('Restored to draft'))
                    }}
                  >
                    {tr('Restore')}
                  </button>
                  <button
                    type="button"
                    className="inline"
                    onClick={() => patch({ revisions: p.revisions?.filter((_, j) => j !== i) })}
                  >
                    {tr('Remove version')}
                  </button>
                </div>
              </details>
            )
          })}
        </details>
      )}
      <input
        type="file"
        accept=".pdf,application/pdf"
        hidden
        ref={input}
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          if (!f.size || f.size > scoreLimit || !f.name.toLowerCase().endsWith('.pdf')) {
            toast('Select an IPA PDF up to 30 MB.')
            return
          }
          setFile(f)
        }}
      />
      <div className="score-tools">
        <button className="btn outline" type="button" onClick={() => input.current?.click()}>
          <Upload />
          {file || p.ipaPdf ? tr('Replace IPA PDF') : tr('Upload IPA PDF')}
        </button>
        {file || p.ipaPdf ? (
          <>
            <small className="grow">{file?.name || p.ipaPdf?.name}</small>
            <button
              type="button"
              className="iconbtn"
              aria-label={tr('Remove IPA PDF')}
              onClick={() => (file ? setFile(null) : patch({ ipaPdf: undefined }))}
            >
              <X size={17} />
            </button>
          </>
        ) : (
          <small>{tr('Up to 30 MB')}</small>
        )}
      </div>
      <Field wide title={tr('IPA Google Drive link')}>
        <input
          type="url"
          maxLength={4096}
          placeholder="https://drive.google.com/…"
          value={p.ipaDrive || ''}
          onChange={(e) => patch({ ipaDrive: e.target.value })}
        />
      </Field>
      {p.ipaDrive && !validDrive(p.ipaDrive) && (
        <small>{tr('Use a link from drive.google.com or docs.google.com.')}</small>
      )}
    </div>
  )
}
function AlignedTranslations({p, lang, patch}: {p: Piece; lang: string; patch: (s: Partial<Piece>) => void}) {
  const {tr} = useText()
  const keys = ['lyrics', 'ipa', 'literal', 'translation', 'literary'] as const
  const original = (p.lyrics || '').split(/\r?\n/)
  const lines = keys.map(key => value(p, fieldName(key, lang)).split(/\r?\n/))
  const length = Math.max(original.length, ...lines.map(list => list.length))
  const [limit, setLimit] = useState(36)
  return <div className="workspace-aligned-editor">
    {Array.from({length: Math.min(length, limit)}, (_, index) => (
      <fieldset key={index}>
        <legend>{index + 1} · {original[index] || tr('Blank line')}</legend>
        {keys.map((key, layer) => <label key={key}>
          <span>{tr(labels[key])}</span>
          <textarea rows={2} maxLength={18000} spellCheck={key === 'ipa' ? false : undefined} className={key === 'ipa' ? 'phonetic' : undefined} value={lines[layer][index] || ''} onChange={(event) => {
            const next = [...lines[layer]]
            while (next.length <= index) next.push('')
            next[index] = event.currentTarget.value.replace(/\r?\n/g, ' ')
            const result = next.join('\n')
            if (result.length <= 18000) patch(changeText(p, fieldName(key, lang), result))
          }} />
        </label>)}
      </fieldset>
    ))}
    {length > limit && <button type="button" className="btn outline" onClick={() => setLimit(limit + 36)}>{tr('Show more lines')}</button>}
  </div>
}
export function DictionEditor({ piece }: { piece: Piece }) {
  const { tr } = useText()

  const { toast, save, closeSaved } = useStudio()
  const [p, set] = useState(piece)
  const [file, setFile] = useState<File | null>(null)
  return (
    <form
      data-unsaved-diction={file || p !== piece ? 'true' : undefined}
      onSubmit={async (e) => {
        e.preventDefault()
        if (p.ipaDrive && !validDrive(p.ipaDrive)) {
          toast('Use a Google Drive or Google Docs link.')
          return
        }
        if (await save(archiveChanges(piece, p), false, { ipaPdf: file })) {
          closeSaved()
          toast('Text & IPA saved')
        }
      }}
    >
      <ModalHeader title={tr('Text & IPA')} caption={p.title} />
      <DictionFields p={p} patch={(v) => set({ ...p, ...v })} file={file} setFile={setFile} />
      <Actions name={tr('Save text')} />
    </form>
  )
}
function DraftIPA({ p, patch }: { p: Piece; patch: (s: Partial<Piece>) => void }) {
  const { tr } = useText()
  const [draft, setDraft] = useState(''),
    [loading, wait] = useState(false),
    [error, fail] = useState(false)
  const seq = useRef(0)
  async function generate() {
    const id = ++seq.current
    wait(true)
    fail(false)
    try {
      const result = await voice(speechLanguage(p.language), p.lyrics!)
      if (seq.current === id) setDraft(result.ipa)
    } catch {
      if (seq.current === id) fail(true)
    } finally {
      if (seq.current === id) wait(false)
    }
  }
  return (
    <div className="dict-draft">
      <button
        type="button"
        className="inline"
        onClick={() => (loading ? (seq.current++, wait(false)) : generate())}
      >
        {tr(loading ? 'Cancel' : draft ? 'Regenerate draft' : 'Draft IPA locally')}
      </button>
      <small>{tr('Spoken IPA from eSpeak NG. Check stress, vowels and consonants for singing.')}</small>
      {loading && <small role="status">{tr('Preparing draft…')}</small>}
      {error && <small role="alert">{tr('Could not transcribe. Try a shorter passage or retry.')}</small>}
      {draft && (
        <>
          <textarea
            className="phonetic"
            aria-label={tr('IPA draft')}
            rows={4}
            maxLength={18000}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <div className="dict-bar">
            <button type="button" className="inline" onClick={() => setDraft('')}>
              {tr('Discard draft')}
            </button>
            <button
              type="button"
              className="btn outline"
              onClick={() => {
                if (!p.ipa || confirm(tr('Replace the IPA in this editor with the draft?'))) {
                  patch({ ipa: draft })
                  setDraft('')
                }
              }}
            >
              {tr('Use draft')}
            </button>
          </div>
        </>
      )}
    </div>
  )
}
