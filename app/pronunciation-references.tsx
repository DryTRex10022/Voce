'use client'

import { useState } from 'react'
import { AudioLines, ChevronDown, Upload } from 'lucide-react'
import { audioLimit, audioSrc, uid, validPronunciationLink, type Piece } from '@/lib/studio'
import { Field, useStudio } from './context'
import { useText } from './locale'

const audioFormats: Record<string, string> = {
  mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav',
  ogg: 'audio/ogg', oga: 'audio/ogg', flac: 'audio/flac', webm: 'audio/webm',
}
const acceptedAudio = /^audio\/(ogg|webm|wav|x-wav|wave|mpeg|mp3|aac|mp4|m4a|x-m4a|flac|x-flac)$/

export function PronunciationReferences({ p }: { p: Piece }) {
  const { tr } = useText()
  const { data, save, busy, now } = useStudio()
  const [url, setUrl] = useState('')
  const [message, setMessage] = useState('')
  const links = p.pronunciationLinks ?? []
  const clips = data.clips.filter(c => c.piece === p.id && c.mime.startsWith('audio/') &&
    (c.pronunciationReference || c.phraseKey))

  async function attach(file?: File) {
    if (!file || busy) return
    const name = file.name.trim()
    const mime = file.type.split(';')[0].toLowerCase()
    const type = acceptedAudio.test(mime) ? mime :
      (!mime || mime === 'application/octet-stream') ? audioFormats[name.split('.').pop()?.toLowerCase() || ''] : ''
    if (!file.size || file.size > audioLimit || !type) {
      setMessage(tr('Choose an audio file up to 50 MB.'))
      return
    }
    setMessage('')
    const saved = await save({
      id: uid(), kind: 'clip', rev: 0, pronunciationReference: true,
      title: name.replace(/\.[^.]+$/, '').slice(0, 150) || tr('Pronunciation reference'),
      date: now, notes: '', piece: p.id, session: '', size: file.size, created: Date.now(), mime: type,
    }, false, file.slice(0, file.size, type))
    if (saved) setMessage(tr('Audio file attached.'))
  }
  async function addLink() {
    const raw = url.trim()
    if (!validPronunciationLink(raw)) {
      setMessage(tr('Enter a valid HTTPS YouTube link.'))
      return
    }
    const link = new URL(raw).href
    if (!validPronunciationLink(link)) {
      setMessage(tr('Enter a valid HTTPS YouTube link.'))
      return
    }
    if (links.includes(link)) {
      setMessage(tr('This link is already attached.'))
      return
    }
    setMessage('')
    if (await save({ ...p, pronunciationLinks: [...links, link] })) {
      setUrl('')
      setMessage(tr('YouTube link attached.'))
    }
  }

  return (
    <details className="piece-pronunciation">
      <summary>
        <AudioLines size={17} aria-hidden="true" />
        <span>{tr('Pronunciation references')}</span>
        {!!(links.length + clips.length) && <small>{links.length + clips.length}</small>}
        <ChevronDown className="piece-disclosure-icon" size={17} aria-hidden="true" />
      </summary>
      <div className="study-stack piece-pronunciation-body">
        {clips.map(c => (
          <a key={c.id} href={audioSrc(c)} className="inline">
            {tr('Open audio file')} · {c.title}
          </a>
        ))}
        {links.map((link, index) => (
          <div className="dict-bar" key={link}>
            <a className="inline" href={link} referrerPolicy="no-referrer">
              {tr('Open on YouTube')} · {index + 1}
            </a>
            <button type="button" className="inline" disabled={busy}
              aria-label={tr('Remove link') + ' ' + (index + 1)}
              onClick={() => void save({ ...p, pronunciationLinks: links.filter(x => x !== link) })}>
              {tr('Remove link')}
            </button>
          </div>
        ))}
        <label className="piece-audio-upload">
          <Upload size={17} aria-hidden="true" />
          <span>{tr('Attach an audio file')}</span>
          <input type="file" accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.flac,.webm"
            disabled={busy} onChange={(e) => {
              const file = e.currentTarget.files?.[0]
              e.currentTarget.value = ''
              void attach(file)
            }} />
        </label>
        <Field title={tr('YouTube link')}>
          <input type="url" value={url} placeholder="https://youtu.be/…" maxLength={2048}
            onChange={(e) => setUrl(e.target.value)} />
        </Field>
        <div className="dict-bar">
          <button type="button" className="btn outline" disabled={busy || !url.trim() || links.length >= 20}
            onClick={() => void addLink()}>{tr('Attach link')}</button>
          {links.length >= 20 && <small>{tr('Up to 20 YouTube links per piece.')}</small>}
          {busy && <small>{tr('Saving…')}</small>}
          <small role="status">{message}</small>
        </div>
      </div>
    </details>
  )
}
