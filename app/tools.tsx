'use client'
import { useText } from './locale'
import { useEffect, useRef, useState } from 'react'
import {
  Play,
  Pause,
  Plus,
  Minus,
  Check,
  Mic,
  MicOff,
  AudioLines,
  RotateCcw,
  Piano,
  Timer,
  Disc,
} from 'lucide-react'
import { useStudio, ModalHeader, Select, type Clock } from './context'
import { noteName, blankSession, dayFor, total, timecode, latestRange } from '@/lib/studio'
import { estimatePitch } from '@/lib/pitch'
import { Tasks } from './overview'

let context: AudioContext | undefined
function getAudio() {
  if (!context || context.state === 'closed') context = new AudioContext()
  if (context.state === 'suspended') void context.resume()
  return context
}
function tone(hz: number, tick = false) {
  const audio = getAudio(),
    now = audio.currentTime
  const gain = audio.createGain()
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(tick ? 0.24 : 0.19, now + 0.009)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + (tick ? 0.085 : 1.55))
  gain.connect(audio.destination)
  const harmonics = tick ? [1] : [1, 0.34, 0.15, 0.06, 0.02]
  harmonics.forEach((v, i) => {
    const wave = audio.createOscillator(),
      amp = audio.createGain()
    wave.frequency.value = hz * (i + 1)
    amp.gain.value = v
    wave.connect(amp)
    amp.connect(gain)
    wave.start(now)
    wave.stop(now + (tick ? 0.1 : 1.65))
  })
}
export function Keyboard({
  low,
  high,
  onPlay,
  wide = false,
}: {
  low: number
  high: number
  onPlay?: (n: number) => void
  wide?: boolean
}) {
  const { tr } = useText()

  const { data, toast } = useStudio()
  const [active, setActive] = useState(0)
  const end = useRef<ReturnType<typeof setTimeout> | null>(null)
  const startKey = wide ? 24 : Math.min(36, Math.floor(low / 12) * 12)
  const endKey = wide ? 95 : Math.min(95, Math.max(72, Math.ceil(high / 12) * 12))
  const keys = Array.from({ length: 1 + endKey - startKey }, (_, i) => i + startKey)
  const isBlack = (n: number) => [1, 3, 6, 8, 10].includes(n % 12)
  const naturals = keys.filter((k) => !isBlack(k))
  const width = 100 / naturals.length
  function play(key: number) {
    try {
      tone(data.profile.tuning * Math.pow(2, (key - 69) / 12))
    } catch {
      toast('Sound is unavailable in this browser.')
    }
    onPlay?.(key)
    setActive(key)
    if (end.current) clearTimeout(end.current)
    end.current = setTimeout(() => setActive(0), 450)
  }
  return (
    <div className={'piano-scroll ' + (wide ? 'wide-piano' : '')}>
      <div className="keyboard" role="group" aria-label={tr('Reference piano')}>
        {keys.map((n) => {
          const black = isBlack(n),
            inside = n >= low && n <= high,
            idx = naturals.filter((w) => w < n).length
          return (
            <button
              type="button"
              className={
                'pkey ' +
                (black ? 'black' : 'white') +
                (inside ? ' in' : '') +
                (n === active ? ' ringing' : '')
              }
              aria-label={'Play ' + noteName(n)}
              title={noteName(n)}
              key={n}
              style={{
                width: width * (black ? 0.6 : 1) + '%',
                left: (idx - (black ? 0.3 : 0)) * width + '%',
              }}
              onClick={() => play(n)}
            >
              {!black && (n % 12 === 0 || n === low || n === high) ? <span>{noteName(n)}</span> : null}
            </button>
          )
        })}
      </div>
    </div>
  )
}
export function PianoTool() {
  const { tr } = useText()

  const { data } = useStudio()
  const { low, high } = latestRange(data)
  const [n, setN] = useState(0)
  return (
    <>
      <ModalHeader title={tr('Reference piano')} caption={tr('Practice tools')} />
      <div className="tool-read">
        {n ? noteName(n) : '♪'}
        <small>
          {n
            ? (data.profile.tuning * Math.pow(2, (n - 69) / 12)).toFixed(1) + ' Hz'
            : tr('Tap a key to hear the note')}
        </small>
      </div>
      <Keyboard low={low} high={high} onPlay={setN} wide />
      <p className="hint">
        {tr('A4 =')} {data.profile.tuning}{' '}
        {tr('Hz · Your range is highlighted in gold. Swipe along the keys to explore all six octaves.')}
      </p>
    </>
  )
}
export function Metronome() {
  const { tr } = useText()

  const [tempo, setTempo] = useState(72),
    [count, setCount] = useState(4)
  const [beat, setBeat] = useState(-1),
    [running, setRunning] = useState(false)
  const taps = useRef<number[]>([])
  useEffect(() => {
    if (!running) return
    let i = 0,
      due = performance.now(),
      id: ReturnType<typeof setTimeout>
    function play() {
      tone(i === 0 ? 1190 : 810, true)
      setBeat(i)
      i = (i + 1) % count
      due += 60000 / tempo
      id = setTimeout(play, Math.max(10, due - performance.now()))
    }
    play()
    return () => clearTimeout(id)
  }, [running, tempo, count])
  function change(n: number) {
    setTempo(Math.min(220, Math.max(30, n)))
  }
  function tap() {
    const time = Date.now(),
      a = taps.current
    if (time - a[a.length - 1] > 2200) taps.current = []
    const b = taps.current
    b.push(time)
    if (b.length > 6) b.shift()
    if (b.length > 1) change(Math.round((60000 * (b.length - 1)) / (time - b[0])))
  }
  return (
    <>
      <ModalHeader title={tr('Metronome')} caption={tr('Practice tools')} />
      <div className="beat-display">
        {Array.from({ length: count }, (_, i) => (
          <span key={i} className={running && beat === i ? 'on' : ''} />
        ))}
      </div>
      <div className="tempo-control">
        <button className="round" onClick={() => change(tempo - 1)} aria-label={tr('Slower')}>
          <Minus />
        </button>
        <div className="tool-read">
          {tempo}
          <small>{tr('BPM')}</small>
        </div>
        <button className="round" onClick={() => change(tempo + 1)} aria-label={tr('Faster')}>
          <Plus />
        </button>
      </div>
      <input
        aria-label={tr('Tempo')}
        type="range"
        min="30"
        max="220"
        value={tempo}
        onChange={(e) => change(+e.target.value)}
      />
      <div className="tool-buttons">
        <Select
          label={tr('Beats per bar')}
          value={String(count)}
          options={[1, 2, 3, 4, 5, 6, 7, 8].map((n) => [String(n), n + ' beat' + (n > 1 ? 's' : '')])}
          onChange={(v) => setCount(+v)}
        />
        <button className="btn outline" onClick={tap}>
          {tr('Tap tempo')}
        </button>
        <button
          className="btn gold"
          onClick={() => {
            getAudio()
            setRunning((r) => !r)
          }}
        >
          {running ? <Pause /> : <Play />}
          {running ? tr('Stop') : tr('Start')}
        </button>
      </div>
    </>
  )
}
export function microphoneError(e: unknown) {
  if (!navigator.mediaDevices?.getUserMedia)
    return 'Microphone access is unavailable here. Open Voce directly in Safari or Chrome.'
  if (e instanceof Error && e.name === 'NotAllowedError')
    return 'Microphone access is off. Allow it in your browser’s site settings and try again.'
  return 'Couldn’t open the microphone. Check the input and try again.'
}
export function stopStream(s: MediaStream | null) {
  s?.getTracks().forEach((t) => t.stop())
}
export function PitchMonitor() {
  const { tr } = useText()

  const { data, now, open, clock, changeClock, close, toast } = useStudio()
  const [status, setStatus] = useState<'idle' | 'starting' | 'live'>('idle')
  const [error, setError] = useState('')
  const [pitch, setPitch] = useState({ key: 0, hz: 0, cents: 0 })
  const [range, setRange] = useState<number[]>([])
  const stream = useRef<MediaStream | null>(null),
    source = useRef<MediaStreamAudioSourceNode | null>(null),
    loop = useRef(0),
    token = useRef(0)
  function clean() {
    token.current++
    cancelAnimationFrame(loop.current)
    source.current?.disconnect()
    stopStream(stream.current)
    stream.current = null
  }
  useEffect(() => () => clean(), [])
  function stop() {
    clean()
    setStatus('idle')
    setPitch({ key: 0, hz: 0, cents: 0 })
  }
  async function start() {
    setError('')
    setStatus('starting')
    const id = ++token.current
    try {
      const audio = getAudio()
      const s = await navigator.mediaDevices.getUserMedia({
        audio: { autoGainControl: false, noiseSuppression: false, echoCancellation: false },
      })
      if (token.current !== id) {
        stopStream(s)
        return
      }
      stream.current = s
      const analyser = audio.createAnalyser()
      analyser.fftSize = 4096
      source.current = audio.createMediaStreamSource(s)
      source.current.connect(analyser)
      const frame = new Float32Array(analyser.fftSize)
      let last = 0,
        previous = 0,
        num = 0
      function measure(t: number) {
        if (token.current !== id) return
        loop.current = requestAnimationFrame(measure)
        if (t - last < 65) return
        last = t
        analyser.getFloatTimeDomainData(frame)
        const hz = estimatePitch(frame, audio.sampleRate),
          exact = hz ? 69 + 12 * Math.log2(hz / data.profile.tuning) : 0
        const key = Math.round(exact)
        if (key < 24 || key > 95) {
          num = 0
          setPitch({ key: 0, hz: 0, cents: 0 })
          return
        }
        const cents = Math.round((exact - key) * 100)
        setPitch({ key, hz, cents })
        num = key === previous ? num + 1 : 1
        previous = key
        if (num === 4) setRange((r) => (r.length ? [Math.min(key, r[0]), Math.max(key, r[1])] : [key, key]))
      }
      setStatus('live')
      loop.current = requestAnimationFrame(measure)
    } catch (e) {
      if (token.current === id) {
        stop()
        setError(microphoneError(e))
      }
    }
  }
  return (
    <>
      <ModalHeader title={tr('Pitch monitor')} caption={tr('Practice tools')} />
      <div className="tool-read">
        {pitch.key ? noteName(pitch.key) : '–'}
        <small>
          {pitch.key
            ? pitch.hz.toFixed(1) + ' Hz · ' + (pitch.cents > 0 ? '+' : '') + pitch.cents + ' cents'
            : status === 'live'
              ? tr('Listening for a sustained note…')
              : 'A4 = ' + data.profile.tuning + ' Hz'}
        </small>
      </div>
      <div className="tuner">
        <span style={{ left: 50 + pitch.cents + '%' }} />
      </div>
      <div className="key-info">
        <span>−50</span>
        <span>{tr('In tune')}</span>
        <span>+50</span>
      </div>
      <p className="hint">
        {tr(
          'Sing a single note at a time without accompaniment. Four steady readings add a note to the estimated range. Check the result before saving. Audio stays on this device.',
        )}
      </p>
      {error && <p className="warning">{error}</p>}
      <div className="tool-buttons">
        <button className="btn gold" onClick={() => (status === 'idle' ? start() : stop())}>
          {status !== 'idle' ? <MicOff /> : <Mic />}
          {status === 'idle'
            ? tr('Enable microphone')
            : status === 'starting'
              ? tr('Cancel')
              : tr('Stop listening')}
        </button>
      </div>
      {!!range.length && (
        <div className="capture">
          <strong>
            {noteName(range[0])} – {noteName(range[1])}
          </strong>
          <button className="inline" onClick={() => setRange([])}>
            <RotateCcw size={15} />
            {tr('Reset')}
          </button>
          <button
            className="btn outline"
            onClick={() => {
              stop()
              if (clock) {
                changeClock({ ...clock, range })
                close()
                toast('Range added to this practice session')
              } else
                open({
                  kind: 'session',
                  item: { ...blankSession(now, 5), focus: 'Range check', low: range[0], high: range[1] },
                })
            }}
          >
            {clock ? tr('Use in session') : tr('Log range')}
          </button>
        </div>
      )}
    </>
  )
}
export const clockMs = (clock: Clock) =>
  clock.elapsed + (clock.start ? Math.max(0, Date.now() - clock.start) : 0)
export function PracticeTimer() {
  const { tr, duration } = useText()

  const { clock, changeClock, open, close, data, finish } = useStudio()
  const [ms, setMs] = useState(clock ? clockMs(clock) : 0),
    [confirm, setConfirm] = useState(false)
  useEffect(() => {
    if (!clock) return
    if (clock.start) {
      const t = setInterval(() => setMs(clockMs(clock)), 250)
      return () => clearInterval(t)
    }
  }, [clock])
  if (!clock) return null
  const plan = dayFor(clock.day, data)
  const pause = () => changeClock({ ...clock, elapsed: clockMs(clock), start: 0 })
  const log = () => {
    const length = Math.min(1440, Math.max(1, Math.round(clockMs(clock) / 60000)))
    pause()
    const cues = plan.tasks.filter((t) => t.done).map((t) => t.title)
    open({
      kind: 'session',
      timed: true,
      item: {
        ...blankSession(clock.day, length),
        id: clock.id,
        pieces: clock.pieces,
        low: clock.range?.[0] ?? null,
        high: clock.range?.[1] ?? null,
        notes: cues.join(' · '),
      },
    })
  }
  const chosen = data.pieces.find((p) => p.id === clock.pieces[0])
  return (
    <>
      <ModalHeader title={tr('Practice session')} caption={clock.start ? tr('In progress') : tr('Paused')} />
      <div className="tool-read clock">
        {timecode((clock.start ? ms : clock.elapsed) / 1000)}
        <small>
          {chosen?.title || 'Plan · ' + duration(total(plan.tasks))}
          {clock.range ? ' · ' + noteName(clock.range[0]) + ' – ' + noteName(clock.range[1]) : ''}
        </small>
      </div>
      <div className="tool-buttons">
        <button
          className="btn outline"
          onClick={() => (clock.start ? pause() : changeClock({ ...clock, start: Date.now() }))}
        >
          {clock.start ? <Pause /> : <Play />}
          {clock.start ? tr('Pause') : tr('Resume')}
        </button>
        <button className="btn gold" onClick={log}>
          <Check />
          {tr('Finish & log')}
        </button>
      </div>
      <div className="quick-tools">
        <button onClick={() => open({ kind: 'clip', piece: chosen?.id, session: clock.id })}>
          <Disc />
          {tr('Record')}
        </button>
        <button onClick={() => open({ kind: 'pitch' })}>
          <AudioLines />
          {tr('Pitch')}
        </button>
        <button onClick={() => open({ kind: 'metronome' })}>
          <Timer />
          {tr('Tempo')}
        </button>
        <button onClick={() => open({ kind: 'piano' })}>
          <Piano />
          {tr('Piano')}
        </button>
      </div>
      <div className="card-head">
        <h3>{tr('Practice plan')}</h3>
        <button className="inline" onClick={() => open({ kind: 'day', item: plan })}>
          {tr('Edit')}
        </button>
      </div>
      <Tasks day={plan} />
      <div className="actions">
        {confirm ? (
          <>
            <span>{tr('Discard timer?')}</span>
            <button
              className="inline delete"
              onClick={() => {
                changeClock(null)
                finish()
              }}
            >
              {tr('Discard')}
            </button>
            <button className="inline" onClick={() => setConfirm(false)}>
              {tr('Keep')}
            </button>
          </>
        ) : (
          <>
            <button className="inline muted" onClick={() => setConfirm(true)}>
              {tr('Discard timer')}
            </button>
            <span className="grow" />
            <button className="inline" onClick={close}>
              {tr('Minimize')}
            </button>
          </>
        )}
      </div>
    </>
  )
}
