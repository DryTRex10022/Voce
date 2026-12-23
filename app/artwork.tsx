'use client'
import { useText } from './locale'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ImagePlus, Shuffle, Sparkles, Download } from 'lucide-react'
import { useStudio } from './context'
import type { Piece, Programme } from '@/lib/studio'

type Work = Piece | Programme
const themes = [
  'Temple',
  'Atlas',
  'Harbour',
  'Rider',
  'Wanderer',
  'Rose',
  'Storm',
  'Cathedral',
  'Raven',
  'Crown',
  'Garden',
  'Castle',
  'Masquerade',
]
const painting = (i: number) => '/cover-' + i + '.webp'
function hash(s: string) {
  let h = 2166136261
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return h >>> 0
}
function match(work: Work) {
  const title = work.title.toLowerCase()
  const motifs = [
    /temp(el|le)|isis|osiris|hallen|sarastro/,
    /atlas|titan/,
    /stadt|city|hafen|порт/,
    /варлаам|varlaam|taras|козак|тáрас|horse|reit(er|en)/,
    /wander|berg|mountain|alp(en|s)|reise|tal\b/,
    /ros(e|a)|fleur|blum|цвет|роза/,
    /storm|meer|ocea|schiff|segel|welle|море|tempest|sea\b|\bmer\b/,
    /requiem|ave maria|kirche|church|sacred|agnus|dies irae|oratorio|credo|tuba mirum|prayer|молитв|gott|gebet/,
    /winter|krähe|kraehe|raven|corbeau|ворон|schnee|snow|tod|death|зима/,
    /boris|king|tsar|царь|борис|krone|crown|filippo|macbeth|könig|re di/,
    /liebe|amor|love|amour|любов|кущ|bacio|kuss/,
    /mond|nacht|night|lune|luna|ноч|ніч|castle|schloss|nocturn|moon/,
    /masque|maschera|venezia|carnival|mask|figaro|giovanni/,
  ]
  const index = motifs.findIndex((r) => r.test(title))
  return index >= 0 ? index : hash(title + work.id) % themes.length
}
export function coverSrc(work: Work) {
  return work.photo
    ? '/api/score?' +
        work.kind +
        '=' +
        encodeURIComponent(work.id) +
        '&photo=' +
        encodeURIComponent(work.photo.key)
    : painting(work.cover ?? match(work))
}
function image(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Cannot open this image. Try JPEG, PNG or WebP.'))
    img.src = src
  })
}
const wrap = (ctx: CanvasRenderingContext2D, s: string) => {
  const lines: string[] = []
  let line = ''
  for (const w of s.split(/\s+/)) {
    if (line && ctx.measureText(line + ' ' + w).width > 850) {
      lines.push(line)
      line = ''
    }
    line += (line ? ' ' : '') + w
  }
  return [...lines, line]
}
async function compose(src: string, title: string, artist: string, design: boolean, position: number) {
  const img = await image(src)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1000
  const c = canvas.getContext('2d')!
  const side = Math.min(img.naturalWidth, img.naturalHeight)
  c.fillStyle = '#151313'
  c.fillRect(0, 0, 1000, 1000)
  c.drawImage(
    img,
    ((img.naturalWidth - side) * position) / 100,
    ((img.naturalHeight - side) * position) / 100,
    side,
    side,
    0,
    0,
    1000,
    1000,
  )
  if (design) {
    await Promise.all([document.fonts.load('500 95px Voce'), document.fonts.load('400 28px DM')]).catch(
      () => {},
    )
    const shadow = c.createLinearGradient(0, 100, 0, 1000)
    shadow.addColorStop(0, 'rgba(8,6,6,.01)')
    shadow.addColorStop(0.43, 'rgba(8,6,6,.08)')
    shadow.addColorStop(0.79, 'rgba(10,8,7,.82)')
    shadow.addColorStop(1, '#0e0b0b')
    c.fillStyle = shadow
    c.fillRect(0, 0, 1000, 1000)
    c.strokeStyle = 'rgba(239,204,147,.82)'
    c.lineWidth = 2
    c.strokeRect(29, 29, 942, 942)
    c.lineWidth = 1
    c.strokeRect(36, 36, 928, 928)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    let size = 110,
      lines: string[] = []
    while (size >= 32) {
      c.font = '500 ' + size + 'px Voce, Georgia, serif'
      lines = wrap(c, title)
      if (lines.length <= 3 && lines.length * size < 235 && lines.every((l) => c.measureText(l).width <= 850))
        break
      size -= 2
    }
    c.fillStyle = '#fff5df'
    c.shadowColor = '#100c08'
    c.shadowBlur = 15
    const gap = size * 1.03,
      first = 810 - gap * (lines.length - 1) - size * 0.18
    lines.forEach((s, i) => c.fillText(s, 500, first + i * gap, 856))
    const y = first - size * 0.67 - 18
    c.fillStyle = '#edcd91'
    c.fillRect(386, y, 92, 2)
    c.fillRect(522, y, 92, 2)
    c.save()
    c.translate(500, y)
    c.rotate(Math.PI / 4)
    c.fillRect(-6, -6, 12, 12)
    c.restore()
    c.shadowBlur = 3
    c.font = '400 29px DM, sans-serif'
    c.letterSpacing = '5px'
    c.fillText(artist.toUpperCase(), 500, 899, 855)
  }
  return new Promise<File>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(new File([blob], 'Voce-cover.jpg', { type: 'image/jpeg' }))
          : reject(Error('Could not prepare your cover.')),
      'image/jpeg',
      0.93,
    ),
  )
}
function useURL(file: File | null) {
  const [url, set] = useState('')
  useEffect(() => {
    const blob=file
    const link=blob ? URL.createObjectURL(blob) : ''
    const frame=requestAnimationFrame(()=>set(link))
    return ()=>{cancelAnimationFrame(frame);if(link)URL.revokeObjectURL(link)}
  }, [file])
  return url
}
export function useArtwork(work: Work, initial?: Work) {
  const { tr } = useText()

  const { toast } = useStudio()
  const [mode, setMode] = useState<'automatic' | 'gallery' | 'photo'>(
    !initial || initial.autoArt ? 'automatic' : initial.photo ? 'photo' : 'gallery',
  )
  const [choice, choose] = useState<number | undefined>(initial?.cover)
  const [file, setFile] = useState<File | null>(null),
    [position, pan] = useState(50)
  const url = useURL(file)
  const input = useRef<HTMLInputElement>(null)
  const index = choice ?? match(work)
  const src = mode === 'photo' ? (file ? url : initial ? coverSrc(initial) : '') : painting(index)
  const title = work.title.trim() || (work.kind === 'piece' ? 'Untitled' : 'Programme')
  const artist = work.kind === 'piece' ? work.composer.trim() || 'Voce' : work.event
  const create = mode === 'automatic' || (mode === 'photo' && !!file)
  const [preview, setPreview] = useState<File | null>(null)
  const previewSrc = useURL(preview)
  const [error, setError] = useState('')
  const key = JSON.stringify([
    src,
    mode,
    position,
    mode === 'automatic' ? title : '',
    mode === 'automatic' ? artist : '',
  ])
  const render = useRef<{ key: string; job: Promise<File> } | null>(null)
  const prepare=useCallback(()=>{
    if (render.current?.key === key) return render.current.job
    const job = compose(src, title, artist, mode === 'automatic', position)
    render.current = { key, job }
    return job
  },[key,src,title,artist,mode,position])
  useEffect(() => {
    let active = true
    const timer = setTimeout(
      () => {
        setError('')
        if(!create||!src){setPreview(null);return}
        prepare()
          .then((f) => {
            if (active) setPreview(f)
          })
          .catch((e) => {
            if (active) {
              setPreview(null)
              setError(e.message)
            }
          })},
      120,
    )
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [create,src,prepare])
  async function resolve() {
    try {
      if (create && !src) throw Error('Please wait for the image to load.')
      const photo = create ? await prepare() : null
      return {
        photo,
        values: {
          autoArt: mode === 'automatic',
          cover: index,
          photo: mode === 'photo' && !file ? initial?.photo : undefined,
        },
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Try another image.')
      return null
    }
  }
  const editor = (
    <div className="art-editor wide">
      <div className="form-label">{work.kind === 'piece' ? tr('Piece cover') : tr('List cover')}</div>
      <div className="art-body">
        <img src={(create && previewSrc ? previewSrc : src) || painting(index)} alt={tr('Cover preview')} />
        <div className="art-options">
          <button
            className="inline"
            type="button"
            aria-pressed={mode === 'automatic'}
            onClick={() => {
              choose(undefined)
              setMode('automatic')
            }}
          >
            <Sparkles size={16} />
            {tr('Auto design')}
          </button>
          <button
            type="button"
            className="inline"
            onClick={() => {
              choose((index + 1) % themes.length)
              if (mode === 'photo') setMode('automatic')
            }}
          >
            <Shuffle size={16} />
            {tr('Try another')}
          </button>
          <button type="button" className="inline" onClick={() => input.current?.click()}>
            <ImagePlus size={16} />
            {mode === 'photo' ? tr('Replace photo') : tr('Upload photo')}
          </button>
          <input
            hidden
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              if (!f.size || f.size > 20 * 1024 * 1024 || !/^image\/(jpeg|png|webp)$/.test(f.type)) {
                toast('Choose a JPEG, PNG or WebP image up to 20 MB.')
                return
              }
              setFile(f)
              setMode('photo')
              pan(50)
            }}
          />
        </div>
      </div>
      {error && <p className="warning">{error}</p>}
      {mode === 'photo' && file && (
        <label className="pan">
          <small>{tr('Crop position')}</small>
          <input type="range" min="0" max="100" value={position} onChange={(e) => pan(+e.target.value)} />
        </label>
      )}
      <small>
        {mode === 'automatic'
          ? tr('Your title and artwork are composed here in Voce.')
          : mode === 'gallery'
            ? tr('Artwork only. Choose Auto design to add lettering.')
            : tr('Square crop · JPEG, PNG or WebP up to 20 MB')}
      </small>
      <details className="gallery">
        <summary>{tr('Choose artwork')}</summary>
        <div>
          {themes.map((name, i) => (
            <button
              type="button"
              key={name}
              title={name}
              aria-label={name}
              aria-pressed={mode !== 'photo' && index === i}
              onClick={() => {
                choose(i)
                if (mode === 'photo') setMode('gallery')
              }}
            >
              <img src={painting(i)} alt="" />
            </button>
          ))}
        </div>
        <button
          className="inline"
          type="button"
          onClick={() => {
            choose(index)
            setMode(mode === 'automatic' ? 'gallery' : 'automatic')
          }}
        >
          {mode === 'automatic' ? tr('Use painting without lettering') : tr('Add title and lettering')}
        </button>
      </details>
    </div>
  )
  return { editor, resolve }
}

export function CoverView({ work }: { work: Work }) {
  const { tr } = useText()

  const src = coverSrc(work)
  return (
    <>
      <img className="cover-view" src={src} alt={work.title} />
      <div className="actions">
        <a href={src} download={work.title + (work.photo ? '.jpg' : '.webp')} className="inline">
          <Download size={16} />
          {tr('Download cover')}
        </a>
      </div>
    </>
  )
}
