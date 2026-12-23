'use client'
import { useState } from 'react'
import { Bookmark, Check, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react'
import { useStudio, Select } from './context'
import { useText } from './locale'
import { type Piece } from '@/lib/studio'
import { type Phrase, obscure, modes, shuffle, tokens, review, isDue } from '@/lib/diction'
const textModes = modes.filter((mode) => mode !== 'Repeat phrase')
const levels = ['Gentle', 'Standard', 'Advanced']
const firstWords = 'First word hints'
const byStanza = 'Stanza recall'
export function Recall({ p, rows, workspace = false }: { p: Piece; rows: Phrase[]; workspace?: boolean }) {
  const { tr, fmt } = useText()
  const { now, busy, save, toast } = useStudio()
  const [mode, choose] = useState(modes[0]),
    [level, difficulty] = useState(levels[1]),
    [filter, scope] = useState('All phrases')
  const [key, setKey] = useState(''),
    [scene, selectScene] = useState('')
  const m = mode === firstWords ? 9 : mode === byStanza ? 10 : modes.indexOf(mode),
    d = levels.indexOf(level)
  const scenes = [...new Set(rows.map((r) => r.scene).filter(Boolean))]
  const forScene = rows.filter((r) => !scene || r.scene === scene)
  const available = forScene.filter((r) =>
    m === 4 ? r.literal || r.literary : m === 7 ? r.cue : m === 8 ? r.ipa : true,
  )
  const pool = available.filter(
    (r) => filter === 'All phrases' || (filter === 'Difficult' ? p.recall?.[r.key]?.hard : isDue(p, r, now)),
  )
  const size = m === 3 ? [3, 5, 8][d] : m === 6 ? Math.max(1, pool.length) : 1
  const found = pool.findIndex((r) => r.key === key)
  const stanzas: Phrase[][] = []
  if (m === 10) for (const phrase of pool) {
    const current = stanzas.at(-1), previous = current?.at(-1)
    if (!current || !previous || previous.line + 1 !== phrase.line || phrase.heading)
      stanzas.push([phrase])
    else current.push(phrase)
  }
  const stanza = m === 10 ? stanzas.find(s => s.some(r => r.key === key)) || stanzas[0] : undefined
  const pos = stanza ? pool.indexOf(stanza[0]) : found < 0 ? 0 : Math.floor(found / size) * size
  const batch = stanza || pool.slice(pos, m === 3 && pool.length - pos === size + 1 ? pool.length : pos + size)
  const prev = stanza ? pool.indexOf(stanzas[stanzas.indexOf(stanza) - 1]?.[0]) : pos - size
  const item = batch[0]
  const card = item && p.recall?.[item.key]
  function reset() {
    setKey('')
  }
  function move(i: number) {
    setKey(pool[i]?.key || '')
  }
  async function mark(grade: 'Again' | 'Hard' | 'Good') {
    const updated = review(p, batch, now, mode, level, grade)
    if (await save(updated)) {
      const next = updated.recall![item.key].due!
      toast(tr('Next review') + ' · ' + (next === now ? tr('Today') : fmt(next)))
      setKey(pool[pos + batch.length]?.key || '')
      return true
    }
    return false
  }
  return (
    <>
      <div className="dict-options">
        <Select
          label={tr('Exercise')}
          options={workspace ? [...textModes, firstWords, byStanza] : textModes}
          value={mode}
          onChange={(v) => {
            reset()
            choose(v)
          }}
        />
        <Select
          label={tr('Difficulty')}
          options={levels}
          value={level}
          onChange={(v) => {
            reset()
            difficulty(v)
          }}
        />
        <Select
          label={tr('Practice set')}
          options={['All phrases', 'Due for review', 'Difficult']}
          value={filter}
          onChange={(v) => {
            reset()
            scope(v)
          }}
        />
        {!!scenes.length && (
          <Select
            label={tr('Scene')}
            literal
            options={[['', tr('All scenes')], ...scenes.map((s) => [s, s] as [string, string])]}
            value={scene}
            onChange={(v) => {
              reset()
              selectScene(v)
            }}
          />
        )}
      </div>
      {!item ? (
        <p className="hint">
          {!available.length
            ? tr(
                m === 4
                  ? 'Add a translation to practise recall.'
                  : m === 7
                    ? 'Add partner cues in the text editor.'
                    : 'No phrases in this scene.',
              )
            : tr('No phrases in this set. Choose all phrases to continue.')}
        </p>
      ) : (
        <>
          <div className="dict-bar">
            <div className="dict-nav">
              <button
                className="iconbtn"
                aria-label={tr('Previous phrase')}
                disabled={!pos}
                onClick={() => move(Math.max(0, prev))}
              >
                <ChevronLeft />
              </button>
              <small>
                {pos + 1}
                {batch.length > 1 ? '–' + (pos + batch.length) : ''} / {pool.length}
              </small>
              <button
                className="iconbtn"
                aria-label={tr('Next phrase')}
                disabled={pos + batch.length >= pool.length}
                onClick={() => move(pos + size)}
              >
                <ChevronRight />
              </button>
            </div>
            {batch.length === 1 && (
              <button
                className="inline"
                disabled={busy}
                aria-pressed={!!card?.hard}
                onClick={() =>
                  save({
                    ...p,
                    recall: { ...p.recall, [item.key]: { level: 0, ...card, hard: !card?.hard } },
                  })
                }
              >
                <Bookmark fill={card?.hard ? 'currentColor' : 'none'} size={15} />
                {tr('Difficult')}
              </button>
            )}
          </div>
          {m === 3 && batch.length < 2 ? (
            <small>{tr('Choose at least two lines to reorder.')}</small>
          ) : (
            <Exercise
              key={[mode, level, scene, filter, batch.map((r) => r.key).join('.')].join('|')}
              rows={batch}
              m={m}
              d={d}
              mark={mark}
            />
          )}
          {batch.length === 1 && card?.due && (
            <small>
              {tr('Next review')} · {card.due <= now ? tr('Today') : fmt(card.due)}
            </small>
          )}
        </>
      )}
    </>
  )
}
function Exercise({
  rows,
  m,
  d,
  mark,
}: {
  rows: Phrase[]
  m: number
  d: number
  mark: (grade: 'Again' | 'Hard' | 'Good') => Promise<boolean>
}) {
  const { tr } = useText()
  const { busy } = useStudio()
  const [round, cycle] = useState(0),
    [step, advance] = useState(d),
    [show, reveal] = useState(false),
    [answer, write] = useState('')
  const [order, reorder] = useState(() => shuffle(rows)),
    [picked, pick] = useState<Phrase[]>([])
  const r = rows[0]
  const sort = m === 3 && rows.length > 1
  const match = sort
    ? picked.every((v, i) => v.lyrics === rows[i].lyrics) && picked.length === rows.length
    : answer.trim()
      ? m === 8
        ? answer.trim().normalize() === r.ipa.trim().normalize()
        : normalize(answer) === normalize(rows.map((r) => r.lyrics).join(' '))
      : null
  const prompt = [
    tr('Supply the missing words.'),
    tr('Recite the phrase, then hide more.'),
    tr('Use the initials to recall the phrase.'),
    tr('Tap the lines in their original order.'),
    tr('Sing the original from the translation.'),
    '', // Former audio mode; keep stable indices for reading saved exercise history.
    tr('Continue the scene from memory.'),
    tr('Respond to your partner.'),
    'Recall the sung IPA.',
    tr('Use the first word to recall the phrase.'),
    tr('Recall one stanza at a time.'),
  ][m]
  function again() {
    write('')
    pick([])
    reorder(shuffle(rows))
    advance(d)
    reveal(false)
    cycle(round + 1)
  }
  return (
    <>
      <div className="dict-stage">
        <small>{sort || m !== 3 ? prompt : tr('Choose at least two lines to reorder.')}</small>
        {sort ? (
          <div className="dict-order">
            {[...picked, ...order.filter((r) => !picked.includes(r))].map((a) => (
              <button
                key={a.key}
                disabled={show}
                aria-pressed={picked.includes(a)}
                onClick={() => pick(picked.includes(a) ? picked.filter((t) => t !== a) : [...picked, a])}
              >
                <b>{picked.includes(a) ? picked.indexOf(a) + 1 : '·'}</b>
                {a.lyrics}
              </button>
            ))}
          </div>
        ) : (
          <>
            {m === 4 && (
              <p className="dict-line">{d === 0 ? r.literal || r.literary : r.literary || r.literal}</p>
            )}
            {m === 7 && <p className="dict-line">“{r.cue}”</p>}
            {m === 6 && (
              <p className="eyebrow">
                {r.scene || tr('All scenes')} · {rows.length}
              </p>
            )}
            {!show &&
              rows.map((a) => (
                <p key={a.key} className="dict-line">
                  {m === 8
                    ? a.lyrics
                    : m === 0
                      ? obscure(a.lyrics, d, false, round)
                      : m === 1
                        ? step === 0
                          ? a.lyrics
                          : step === 4
                            ? '•••'
                            : obscure(a.lyrics, step - 1)
                        : m === 2
                          ? obscure(a.lyrics, d, true)
                          : m === 9
                            ? (tokens(a.lyrics).find((_, i) => i % 2) || a.lyrics.split(/\s+/)[0]) + ' …'
                            : d === 0
                            ? obscure(a.lyrics, 1, true)
                            : d === 1
                              ? a.lyrics.split(' ')[0] + ' …'
                              : '•••'}
                </p>
              ))}
            {m === 1 && !show && step < 4 && (
              <button className="inline" onClick={() => advance(step + 1)}>
                {tr('Hide more')}
              </button>
            )}
            <textarea
              placeholder={tr('Type your answer or recite aloud…')}
              aria-label={tr('Your answer')}
              value={answer}
              readOnly={show}
              rows={m === 6 || m === 10 ? 4 : 2}
              onChange={(e) => write(e.target.value)}
            />
          </>
        )}
        {show && (
          <div className="dict-answer" aria-live="polite">
            {match !== null && <small>{tr(match ? 'Text matches' : 'Compare with the original')}</small>}
            {rows.map((a) => (
              <div key={a.key}>
                <p className="dict-line">{a.lyrics}</p>
                {a.ipa && <p className="phonetic">{a.ipa}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="dict-bar">
        <button className="inline" disabled={busy} onClick={again}>
          <RotateCcw size={15} />
          {tr('Restart')}
        </button>
        {!show ? (
          <button className="btn gold" onClick={() => reveal(true)}>
            {tr('Reveal answer')}
          </button>
        ) : (
          <div className="dict-bar grades">
            {(['Again', 'Hard', 'Good'] as const).map((g) => (
              <button
                key={g}
                className={'btn ' + (g === 'Good' ? 'gold' : 'outline')}
                disabled={busy}
                onClick={async () => {
                  if (await mark(g)) again()
                }}
              >
                {g === 'Good' && <Check />}
                {tr(g)}
              </button>
            ))}
          </div>
        )}
      </div>
      {show && <small>{tr('Rate your recall to save this review and schedule the next one.')}</small>}
    </>
  )
}
function normalize(text: string) {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ')
    .trim()
}
