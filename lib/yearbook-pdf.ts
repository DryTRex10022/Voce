import type { PDFImage, PDFFont, PDFPage } from 'pdf-lib'
import type { YearEdition } from './studio'
import { artPath, picturePath, statistics, chronology } from './yearbook'
type Text = {
  tr: (s: string) => string
  duration: (n: number) => string
  fmt: (s: string, opts?: Intl.DateTimeFormatOptions) => string
}
async function jpeg(url: string) {
  const response = await fetch(url)
  if (!response.ok) throw Error('Missing image')
  if (url.startsWith('/api/')) return new Uint8Array(await response.arrayBuffer())
  const img = await createImageBitmap(await response.blob())
  const canvas = document.createElement('canvas')
  canvas.width = img.width
  canvas.height = img.height
  canvas.getContext('2d')!.drawImage(img, 0, 0)
  img.close()
  const jpg = await new Promise<Blob>((ok, no) =>
    canvas.toBlob((b) => (b ? ok(b) : no()), 'image/jpeg', 0.95),
  )
  return new Uint8Array(await jpg.arrayBuffer())
}
export async function printYear(book: YearEdition, text: Text) {
  const fonts = await Promise.all(
    ['Cormorant', 'Inter'].map(
      async (name) => new Uint8Array(await (await fetch('/fonts/' + name + '.ttf')).arrayBuffer()),
    ),
  )
  return renderYear(book, text, fonts, jpeg)
}
export async function renderYear(
  book: YearEdition,
  { tr, duration, fmt }: Text,
  fonts: Uint8Array[],
  image: (url: string) => Promise<Uint8Array>,
) {
  const { PDFDocument, rgb, fontkit, pushGraphicsState, popGraphicsState, rectangle, clip, endPath } = await import('./pdf-runtime')
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit)
  doc.setTitle(book.title + ' · ' + book.year)
  doc.setAuthor(book.byline)
  doc.setCreator('VOCE')
  const [serif, sans] = await Promise.all(
    fonts.map((f) => doc.embedFont(f, { features: { liga: false, clig: false } })),
  )
  const images = new Map<string, PDFImage>()
  async function photo(url: string) {
    const saved = images.get(url)
    if (saved) return saved
    const bytes = await image(url)
    const img = await doc.embedJpg(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
    )
    images.set(url, img)
    return img
  }
  const w = 595.28,
    h = 841.89,
    left = 54,
    width = w - left * 2
  const ink = rgb(0.13, 0.11, 0.105),
    gold = rgb(0.51, 0.32, 0.13),
    light = rgb(0.92, 0.8, 0.58),
    ivory = rgb(1, 0.977, 0.93),
    dim = rgb(0.34, 0.32, 0.3)
  let page: PDFPage,
    y = 0
  const sets = new Map([serif, sans].map((f) => [f, new Set(f.getCharacterSet())]))
  const clean = (line: string, font: PDFFont) =>
    Array.from(line, (c) => (sets.get(font)!.has(c.codePointAt(0)!) ? c : '?')).join('')
  const line = (y: number, x = left, end = w - left, color = gold) =>
    page.drawLine({ start: { x, y }, end: { x: end, y }, color, thickness: 0.45, opacity: 0.67 })
  function draw(value: string, x: number, base: number, size: number, font = sans, color = ink) {
    page.drawText(clean(value, font), { x, y: base, size, font, color })
  }
  function lines(raw: string, font: PDFFont, size: number, max: number) {
    const result: string[] = []
    const measure = (s: string) => font.widthOfTextAtSize(s, size)
    for (const p of raw.replace(/\r\n?/g, '\n').split('\n')) {
      let s = ''
      for (const token of clean(p.trim().replace(/\s+/gu, ' '), font).split(' ')) {
        const join = s ? s + ' ' + token : token
        if (measure(join) <= max) {
          s = join
          continue
        }
        if (s) result.push(s)
        s = ''
        for (const ch of token) {
          if (s && measure(s + ch) > max) {
            result.push(s)
            s = ''
          }
          s += ch
        }
      }
      result.push(s)
    }
    return result
  }
  function sheet() {
    page = doc.addPage([w, h])
    draw('V O C E     /     ' + book.year, left, h - 42, 8, sans, gold)
    line(h - 53)
    line(48)
    draw(tr('Artist Yearbook'), left, 30, 8, sans, gold)
    draw(String(doc.getPageCount()).padStart(2, '0'), w - left - 13, 30, 8, sans, gold)
    y = h - 87
  }
  const ensure = (size: number) => {
    if (y - size < 55) sheet()
  }
  function write(raw: string, font = sans, size = 11, step = 17, color = ink, x = left, max = width) {
    for (const s of lines(raw, font, size, max)) {
      ensure(step)
      draw(s, x, y, size, font, color)
      y -= step
    }
  }
  function fit(raw: string, font: PDFFont, size: number, max: number, n: number) {
    while (size > 9 && lines(raw, font, size, max).length > n) size -= 1
    return { size, rows: lines(raw, font, size, max) }
  }
  async function picture(art: number, x: number, bottom: number, width: number, height: number) {
    const img = await photo(artPath(art))
    const scale = Math.max(width / img.width, height / img.height)
    page.pushOperators(pushGraphicsState(), rectangle(x, bottom, width, height), clip(), endPath())
    page.drawImage(img, {
      x: x + (width - img.width * scale) / 2,
      y: bottom + (height - img.height * scale) / 2,
      width: img.width * scale,
      height: img.height * scale,
    })
    page.pushOperators(popGraphicsState())
  }
  page = doc.addPage([w, h])
  page.drawRectangle({ x: 0, y: 0, width: w, height: h, color: ink })
  await picture(book.art, 0, 388, w, h - 388)
  page.drawRectangle({ x: 26, y: 26, width: w - 52, height: h - 52, borderWidth: 0.6, borderColor: light })
  draw('V O C E     /     ' + book.year, left, 345, 11, sans, light)
  line(322, left, w - left, light)
  const title = fit(book.title, serif, 49, width, 3)
  y = 258
  for (const s of title.rows) {
    draw(s, left, y, title.size, serif, ivory)
    y -= title.size * 1.03
  }
  const author = fit(book.byline, sans, 15, width, 2)
  y = Math.min(106, y - 9)
  for (const s of author.rows) {
    draw(s, left, y, author.size, sans, light)
    y -= author.size * 1.35
  }
  sheet()
  write(tr('My Year in Music'), serif, 35, 48)
  write(book.year + '   /   ' + book.byline, sans, 11, 18, gold)
  y -= 21
  Object.entries(statistics(book.items)).forEach(([name, count], index) => {
    const x = left + (index % 2) * (width / 2 + 8)
    const value = name === 'Practice time' ? duration(count) : String(count)
    line(y + 7, x, x + width / 2 - 16)
    draw(tr(name), x, y - 11, 9, sans, dim)
    draw(value, x, y - 37, 23, serif)
    if (index % 2 === 1) y -= 64
  })
  y -= 22
  if (book.intro.trim()) {
    write(tr('Opening reflection'), serif, 25, 32, gold)
    write(book.intro, sans, 11, 18)
  }
  const chapters = book.chapters.filter((c) => book.items.some((i) => i.chapter === c.key))
  for (const [index, c] of chapters.entries()) {
    sheet()
    await picture(c.art, left, 566, width, 207)
    draw(
      tr('Chapter').toUpperCase() + '    /    ' + ['I', 'II', 'III', 'IV', 'V', 'VI'][index],
      left,
      536,
      9,
      sans,
      gold,
    )
    y = 492
    write(c.heading || tr(c.key), serif, 33, 38)
    y -= 8
    for (const i of book.items.filter((i) => i.chapter === c.key)) {
      ensure(92)
      line(y + 4)
      y -= 15
      write(
        fmt(i.date, { day: 'numeric', month: 'long' }) +
          '    /    ' +
          tr(i.category) +
          (i.minutes ? '    /    ' + duration(i.minutes) : ''),
        sans,
        9,
        24,
        gold,
      )
      write(i.title, serif, 22, 26)
      if (i.body) {
        y -= 2
        write(i.body)
      }
      for (const p of i.pictures) {
        const img = await photo(picturePath(p.src))
        const size = img.scaleToFit(width, Math.max(210, Math.min(326, y - 107)))
        ensure(size.height + 44)
        y -= size.height + 6
        page.drawImage(img, { x: left + (width - size.width) / 2, y, ...size })
        y -= 17
        if (p.caption) write(p.caption, sans, 9, 14, dim)
      }
      y -= 20
    }
  }
  if (book.closing.trim()) {
    sheet()
    write(tr('Closing reflection'), serif, 34, 48)
    write(book.closing, sans, 12, 20)
  }
  if (book.items.length) {
    sheet()
    write(tr('Annual timeline'), serif, 34, 52)
    for (const item of [...book.items].sort(chronology)) {
      ensure(40)
      line(y + 13)
      draw(fmt(item.date), left, y - 3, 9, sans, gold)
      y -= 3
      write(item.title, sans, 10, 14, ink, left + 78, width - 78)
      write(tr(item.category), sans, 8, 13, dim, left + 78, width - 78)
      y -= 16
    }
  }
  return doc.save()
}
