'use client'
import { useText } from './locale'
import { useEffect, useRef, useState } from 'react'
import {
  Mic,
  Square,
  AudioLines,
  Upload,
  Play,
  Pause,
  Plus,
  Pencil,
  Download,
  Headphones,
  Repeat,
} from 'lucide-react'
import { Field, Actions, Select, useStudio, ModalHeader, Empty } from './context'
import { timecode, uid, fmt, audioLimit, audioSrc, type Clip } from '@/lib/studio'
import { pairFor } from '@/lib/vocal'
import { microphoneError, stopStream } from './tools'

function clipDay(c: Clip) {
  return fmt(c.date, { year: 'numeric', day: 'numeric', month: 'short' })
}
function extension(c: Clip) {
  if (c.mime.startsWith('video/')) return c.mime === 'video/quicktime' ? 'mov' : c.mime.slice(6)
  return c.mime.includes('mp4') || c.mime.includes('m4a')
    ? 'm4a'
    : c.mime.includes('mpeg')
      ? 'mp3'
      : c.mime.split('/')[1].replace('x-', '')
}
export function TakeRow({ clip: c }: { clip: Clip }) {
  const { tr } = useText()
  const { data, open } = useStudio()
  const [play, set] = useState(false)
  const piece = data.allPieces.find((p) => p.id === c.piece)
  return (
    <div className="take">
      <div className="take-title">
        <button
          type="button"
          className="round"
          aria-label={(play ? 'Close ' : 'Listen to ') + c.title}
          onClick={() => set(!play)}
        >
          {play ? <Square size={15} /> : <Play className="fill" size={16} />}
        </button>
        <button type="button" className="grow cut" onClick={() => set(!play)}>
          <b>
            {c.title}
            {c.mime.startsWith('video/') ? ' · ' + tr('Video') : ''}
          </b>
          <small>
            {clipDay(c)}
            {piece ? ' · ' + piece.title : ''}
          </small>
        </button>
        <a
          className="iconbtn"
          aria-label={'Download ' + c.title}
          href={audioSrc(c)}
          download={c.title + '.' + extension(c)}
        >
          <Download size={18} />
        </a>
        <button
          type="button"
          aria-label={'Edit ' + c.title}
          className="iconbtn"
          onClick={() => open({ kind: 'clip', item: c })}
        >
          <Pencil size={17} />
        </button>
      </div>
      {play && (
        <>
          {c.mime.startsWith('video/') ? (
            <video controls playsInline autoPlay preload="metadata" src={audioSrc(c)} />
          ) : (
            <audio controls autoPlay preload="metadata" src={audioSrc(c)} />
          )}
          {c.notes && <p className="notes">{c.notes}</p>}
        </>
      )}
    </div>
  )
}
export function RecordingLibrary() {
  const { tr } = useText()

  const { data, open } = useStudio()
  const [filter, set] = useState('all')
  const [query, search] = useState(''),
    [format, choose] = useState('')
  const clips = data.clips.filter(
    (c) =>
      (filter === 'all' || filter === c.piece) &&
      (!format || c.mime.startsWith(format)) &&
      [c.title, c.date, c.notes, data.allPieces.find((p) => p.id === c.piece)?.title]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  const [a, b] = pairFor(clips)
  const add = () => open({ kind: 'clip', piece: filter === 'all' ? '' : filter })
  return (
    <div className="page-block">
      <div className="toolbar v-record">
        <input
          type="search"
          aria-label={tr('Search recordings')}
          value={query}
          placeholder={tr('Search recordings')}
          onChange={(e) => search(e.target.value)}
        />
        <Select
          label={tr('Media type')}
          value={format}
          onChange={choose}
          options={[
            ['', 'All media'],
            ['audio/', 'Audio'],
            ['video/', 'Video'],
          ]}
        />
        <Select
          literal
          label={tr('Filter recordings by piece')}
          options={[
            ['all', tr('All repertoire')],
            ['', tr('No piece')],
            ...data.allPieces
              .filter((p) => data.clips.some((c) => c.piece === p.id))
              .map<[string, string]>((p) => [p.id, p.title]),
          ]}
          value={filter}
          onChange={set}
        />
        <div className="grow" />
        {clips.length >= 2 && (
          <button className="btn outline" onClick={() => open({ kind: 'compare', a: a.id, b: b.id })}>
            <Headphones />
            {tr('Compare')}
          </button>
        )}
        <button className="btn gold" onClick={add}>
          <Plus />
          {tr('Add recording')}
        </button>
      </div>
      <section className="card">
        {clips.length ? (
          <>
            <div className="card-head">
              <h2>{tr('Listening library')}</h2>
              <small>
                {clips.length} {tr(clips.length === 1 ? 'take' : 'takes')}
              </small>
            </div>
            {clips.map((c) => (
              <TakeRow clip={c} key={c.id} />
            ))}
            {clips.length === 1 && (
              <p className="hint">{tr('Add another take to compare recordings side by side.')}</p>
            )}
          </>
        ) : data.clips.length ? (
          <Empty icon={<AudioLines />} heading={tr('No matches')}>
            <button
              className="inline"
              onClick={() => {
                set('all')
                search('')
                choose('')
              }}
            >
              {tr('Clear filters')}
            </button>
          </Empty>
        ) : (
          <Empty icon={<AudioLines />} heading={tr('Listen to your progress')}>
            <p>{tr('Record a phrase or upload a take. Save two versions to compare them side by side.')}</p>
            <button className="btn outline" onClick={add}>
              <Mic />
              {tr('Record or upload')}
            </button>
          </Empty>
        )}
      </section>
    </div>
  )
}
export function ClipForm({
  initial,
  piece,
  session,
  phrase,
}: {
  initial?: Clip
  piece?: string
  session?: string
  phrase?: { key: string; text: string }
}) {
  const { tr, fmt } = useText()

  const { data, save, toast, closeSaved, now, busy } = useStudio()
  const name = data.allPieces.find((p) => p.id === piece)?.title
  const [c, set] = useState<Clip>(
    () =>
      initial || {
        kind: 'clip',
        id: uid(),
        rev: 0,
        phraseKey: phrase?.key,
        title: phrase ? (tr('Diction') + ' · ' + phrase.text).slice(0, 150) : name || 'Practice take',
        date: now,
        notes: '',
        piece: piece || '',
        session: session || '',
        size: 1,
        created: Date.now(),
        mime: 'audio/webm',
      },
  )
  const [file, setFile] = useState<Blob | null>(null),
    [url, setUrl] = useState(''),
    [error, setError] = useState('')
  const [state, setState] = useState<'idle' | 'opening' | 'recording' | 'finishing'>('idle'),
    [seconds, setSec] = useState(0)
  const audio = useRef<MediaRecorder | null>(null),
    stream = useRef<MediaStream | null>(null),
    mounted = useRef(false),
    timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined)
  const patch = (v: Partial<Clip>) => set((old) => ({ ...old, ...v }))
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      clearInterval(timer.current)
      if (audio.current?.state === 'recording') audio.current.stop()
      stopStream(stream.current)
    }
  }, [])
  useEffect(() => {
    const blob=file
    const link=blob ? URL.createObjectURL(blob) : ''
    const frame=requestAnimationFrame(()=>setUrl(link))
    return ()=>{cancelAnimationFrame(frame);if(link)URL.revokeObjectURL(link)}
  }, [file])
  function stop() {
    if (audio.current?.state === 'recording') {
      setState('finishing')
      audio.current.stop()
    }
    clearInterval(timer.current)
  }
  async function record() {
    setError('')
    setState('opening')
    try {
      if (typeof MediaRecorder === 'undefined') {
        setError('Live recording is unavailable in this browser. You can upload a file.')
        setState('idle')
        return
      }
      const s = await navigator.mediaDevices.getUserMedia({
        audio: { autoGainControl: false, noiseSuppression: false, echoCancellation: false },
      })
      if (!mounted.current) {
        stopStream(s)
        return
      }
      stream.current = s
      const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/webm'].find((t) =>
        MediaRecorder.isTypeSupported(t),
      )
      const r = new MediaRecorder(s, type ? { mimeType: type } : undefined)
      const chunks: Blob[] = []
      let size = 0
      r.ondataavailable = (ev) => {
        if (ev.data.size) {
          chunks.push(ev.data)
          size += ev.data.size
          if (size > audioLimit - 1024 * 1024 && r.state === 'recording') stop()
        }
      }
      r.onstop = () => {
        stopStream(s)
        clearInterval(timer.current)
        if (!mounted.current) return
        setState('idle')
        if (!size || size > audioLimit) {
          setError('Couldn’t keep this take. Try a shorter recording.')
          return
        }
        const type = (r.mimeType || chunks[0].type).split(';')[0]
        setFile(new Blob(chunks, { type }))
        patch({ mime: type, size })
      }
      r.onerror = () => {
        stopStream(s)
        setError('Recording stopped unexpectedly. Check the preview and try again.')
        setState('idle')
        clearInterval(timer.current)
      }
      r.start(1000)
      audio.current = r
      setSec(0)
      setState('recording')
      const start = Date.now()
      timer.current = setInterval(() => setSec(Math.floor((Date.now() - start) / 1000)), 250)
    } catch (e) {
      stopStream(stream.current)
      setError(microphoneError(e))
      setState('idle')
    }
  }
  function choose(f?: File) {
    if (!f) return
    if (!f.size || f.size > audioLimit) {
      setError('Choose a recording up to 50 MB.')
      return
    }
    const ext = f.name.split('.').pop()?.toLowerCase()
    const mime =
      f.type ||
      (
        {
          mp4: 'video/mp4',
          mov: 'video/quicktime',
          m4a: 'audio/mp4',
          mp3: 'audio/mpeg',
          wav: 'audio/wav',
          ogg: 'audio/ogg',
          webm: 'video/webm',
        } as Record<string, string>
      )[ext || '']
    if (!mime || !/^(audio\/|video\/(mp4|webm|quicktime))/.test(mime)) {
      setError('Choose audio, MP4, MOV or WebM.')
      return
    }
    setError('')
    setFile(f.type ? f : f.slice(0, f.size, mime))
    patch({ title: f.name.replace(/\.[^.]+$/, '').slice(0, 150) || 'Uploaded take', mime, size: f.size })
  }
  const missingSession = c.session && !data.sessions.some((s) => s.id === c.session)
  return (
    <form
      data-unsaved-audio={file || state !== 'idle' ? 'true' : undefined}
      onSubmit={async (e) => {
        e.preventDefault()
        if (state !== 'idle') {
          toast('Stop recording before saving.')
          return
        }
        if (!initial && !file) {
          toast('Record or select a file first.')
          return
        }
        if (await save(c, false, file || undefined)) {
          closeSaved()
          toast('Recording saved')
        }
      }}
    >
      <ModalHeader
        title={initial ? tr('Edit recording') : tr('Add recording')}
        caption={tr('Listening library')}
      />
      {!initial && !file && (
        <div className="recorder">
          {state === 'idle' ? (
            <>
              <div className="tool-buttons">
                <button type="button" className="btn gold" onClick={record}>
                  <Mic />
                  {tr('Record')}
                </button>
                <button type="button" className="btn outline" onClick={() => input.current?.click()}>
                  <Upload />
                  {tr('Upload audio or video')}
                </button>
              </div>
              <input
                hidden
                ref={input}
                type="file"
                accept="audio/*,video/mp4,video/webm,video/quicktime,.mov,.mp4,.m4a,.mp3,.wav,.webm"
                onChange={(e) => {
                  choose(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
              <small>{tr('Audio, MP4, MOV or WebM · Up to 50 MB')}</small>
            </>
          ) : state === 'recording' ? (
            <div className="tool-buttons">
              <span className="red-dot" />
              <strong>{timecode(seconds)}</strong>
              <button className="btn outline" type="button" onClick={stop}>
                <Square />
                {tr('Stop recording')}
              </button>
            </div>
          ) : (
            <small>{state === 'opening' ? tr('Opening microphone…') : tr('Preparing preview…')}</small>
          )}
        </div>
      )}
      {error && <p className="warning">{tr(error)}</p>}
      {(initial || url) && (
        <>
          {c.mime.startsWith('video/') ? (
            <video controls playsInline src={initial ? audioSrc(initial) : url} preload="metadata" />
          ) : (
            <audio controls src={initial ? audioSrc(initial) : url} preload="metadata" />
          )}
          <div className="key-info">
            <span>
              {c.size < 10486 ? Math.ceil(c.size / 1024) + ' KB' : (c.size / 1048576).toFixed(2) + ' MB'}
            </span>
            {!initial && (
              <button type="button" className="inline" onClick={() => setFile(null)}>
                {tr('Discard & retry')}
              </button>
            )}
          </div>
        </>
      )}
      <div className="fields">
        <Field wide title={tr('Recording title')}>
          <input
            required
            maxLength={150}
            value={c.title}
            onChange={(e) => patch({ title: e.target.value })}
          />
        </Field>
        <Field title={tr('Date')}>
          <input
            required
            type="date"
            max={now}
            value={c.date}
            onChange={(e) => patch({ date: e.target.value })}
          />
        </Field>
        <Field title={tr('Piece')}>
          <Select
            literal
            label={tr('Piece')}
            options={[
              ['', tr('Exercise / other')],
              ...data.allPieces
                .filter((p) => !p.hidden || p.id === c.piece)
                .map<[string, string]>((p) => [p.id, p.title]),
            ]}
            value={c.piece}
            onChange={(v) => patch({ piece: v })}
          />
        </Field>
        <Field title={tr('Linked session')} wide>
          <Select
            literal
            label={tr('Linked session')}
            options={[
              ['', tr('No session')],
              ...(missingSession
                ? [[c.session, session ? tr('Current session') : tr('Unlinked session')] as [string, string]]
                : []),
              ...data.sessions.map<[string, string]>((s) => [s.id, fmt(s.date) + ' · ' + s.focus]),
            ]}
            value={c.session}
            onChange={(v) => patch({ session: v })}
          />
        </Field>
        <Field title={tr('Listening notes')} wide>
          <textarea
            rows={3}
            value={c.notes}
            maxLength={8000}
            onChange={(e) => patch({ notes: e.target.value })}
            placeholder={tr('At 0:27, listen to the vowel on the high note…')}
          />
        </Field>
      </div>
      <Actions name={busy ? tr('Saving…') : tr('Save recording')} remove={initial} />
    </form>
  )
}
export function Compare({ first, second }: { first?: string; second?: string }) {
  const { tr } = useText()

  const { data, open, toast } = useStudio()
  const [ids, set] = useState([first || data.clips[1]?.id, second || data.clips[0]?.id])
  const [active, setActive] = useState(-1),
    [loop, setLoop] = useState(false)
  const players = useRef<(HTMLMediaElement | null)[]>([])
  const current = data.clips.find((c) => c.id === ids[0])
  const [scope, setScope] = useState(() =>
    current?.piece && current.piece === data.clips.find((c) => c.id === ids[1])?.piece ? current.piece : '',
  )
  const works = data.allPieces.filter((p) => data.clips.filter((c) => c.piece === p.id).length > 1)
  const options = data.clips
    .filter((c) => !scope || c.piece === scope || ids.includes(c.id))
    .map<
      [string, string]
    >((c, i) => [c.id, c.title + ' · ' + clipDay(c) + ' · ' + (data.clips.length - data.clips.indexOf(c))])
  function pause() {
    players.current.forEach((p) => p?.pause())
    setActive(-1)
  }
  async function listen(i: number, synced = false) {
    const next = players.current[i],
      last = players.current[1 - i]
    if (!next) return
    if (next.paused) {
      last?.pause()
      if (synced && last) next.currentTime = last.currentTime >= next.duration ? 0 : last.currentTime
      try {
        await next.play()
        setActive(i)
      } catch {
        toast('Couldn’t play the audio. Download it to listen on your device.')
      }
    } else pause()
  }
  return (
    <>
      <ModalHeader title={tr('Compare takes')} caption={tr('A / B listening')} />
      {!!works.length && (
        <Field title={tr('Compare by piece')}>
          <Select
            literal
            label={tr('Compare by piece')}
            options={[['', tr('All repertoire')], ...works.map<[string, string]>((p) => [p.id, p.title])]}
            value={scope}
            onChange={(k) => {
              pause()
              setScope(k)
              if (k) set(pairFor(data.clips.filter((c) => c.piece === k)).map((c) => c.id))
            }}
          />
        </Field>
      )}
      {ids.map((id, i) => {
        const c = data.clips.find((x) => x.id === id)
        const Player = c?.mime.startsWith('video/') ? 'video' : 'audio'
        return !c ? null : (
          <div className="listen" key={i}>
            <div>
              <b>{i ? tr('B') : tr('A')}</b>
              <Select
                literal
                label={i ? tr('Take B') : tr('Take A')}
                value={id}
                onChange={(v) => {
                  pause()
                  set(i ? [ids[0], v] : [v, ids[1]])
                }}
                options={options.filter((o) => o[0] !== ids[1 - i])}
              />
            </div>
            <small>
              {[
                data.allPieces.find((p) => p.id === c.piece)?.title,
                clipDay(c),
                tr(c.mime.startsWith('video/') ? 'Video' : 'Audio'),
              ]
                .filter(Boolean)
                .join(' · ')}
            </small>
            <Player
              playsInline
              key={id}
              controls
              loop={loop}
              ref={(el) => {
                players.current[i] = el
              }}
              src={audioSrc(c)}
              preload="metadata"
              onPlay={() => {
                players.current[1 - i]?.pause()
                setActive(i)
              }}
              onPause={() => setActive((a) => (a === i ? -1 : a))}
            />
            <div>
              <button className="inline" onClick={() => listen(i)}>
                {active === i ? <Pause size={15} /> : <Play size={15} />}
                {active === i ? tr('Pause') : tr('Play')} {i ? tr('B') : tr('A')}
              </button>
              <button
                className="inline"
                onClick={() => {
                  pause()
                  open({ kind: 'clip', item: c })
                }}
              >
                <Pencil size={14} />
                {tr('Notes')}
              </button>
            </div>
            {c.notes && <p className="notes">{c.notes}</p>}
          </div>
        )
      })}
      <div className="tool-buttons">
        <button className="btn outline" aria-pressed={loop} onClick={() => setLoop(!loop)}>
          <Repeat />
          {tr('Loop')} {loop ? tr('on') : tr('off')}
        </button>
        <button className="btn gold" onClick={() => listen(active === 0 ? 1 : 0, true)}>
          {tr('Switch to')} {active === 0 ? tr('B') : tr('A')}
        </button>
      </div>
      <p className="hint">
        {tr(
          'Switch to hear the other recording at the same timestamp. Use each player’s timeline to compare different cuts.',
        )}
      </p>
    </>
  )
}
