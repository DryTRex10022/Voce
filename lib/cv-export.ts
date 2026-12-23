import { type CV, cvFields } from './studio'
import { wordFile, xml } from './publish-programme'
import type { PDFFont, PDFPage } from 'pdf-lib'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
type Translate = (s: string) => string
export function wordCV(c: CV, tr: Translate, photo?: Uint8Array) {
  function para(s: string, style: 'title' | 'head' | 'body') {
    const size = style === 'title' ? 46 : style === 'head' ? 24 : 21
    return (
      '<w:p><w:pPr>' +
      (style !== 'body' ? '<w:keepNext/>' : '') +
      '<w:spacing w:before="' +
      (style === 'head' ? 230 : 35) +
      '" w:after="55"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="' +
      (style === 'title' ? 'Georgia' : 'Calibri') +
      '" w:hAnsi="' +
      (style === 'title' ? 'Georgia' : 'Calibri') +
      '"/><w:sz w:val="' +
      size +
      '"/><w:color w:val="' +
      (style === 'head' ? '885F30' : '222126') +
      '"/></w:rPr>' +
      s
        .split(/\r?\n/)
        .map((x) => '<w:t xml:space="preserve">' + xml(x) + '</w:t>')
        .join('<w:br/>') +
      '</w:r></w:p>'
    )
  }
  const image = photo
    ? '<w:p><w:r><w:drawing xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><wp:inline><wp:extent cx="1143000" cy="1428750"/><wp:docPr id="1" name="Portrait"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="1" name="Portrait"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rPhoto"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="1143000" cy="1428750"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>'
    : ''
  const body =
    image +
    para(c.name, 'title') +
    para(c.voice, 'head') +
    cvFields
      .filter((k) => c.fields[k]?.trim())
      .map((k) => para(tr(k), 'head') + para(c.fields[k]!, 'body'))
      .join('')
  const file = wordFile(body)
  if (!photo) return file
  const files = unzipSync(file)
  files['word/media/photo.jpg'] = photo
  files['[Content_Types].xml'] = strToU8(
    strFromU8(files['[Content_Types].xml']).replace(
      '</Types>',
      '<Default Extension="jpg" ContentType="image/jpeg"/></Types>',
    ),
  )
  files['word/_rels/document.xml.rels'] = strToU8(
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rPhoto" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/photo.jpg"/></Relationships>',
  )
  return zipSync(files)
}
export async function pdfCV(c: CV, tr: Translate, fonts: Uint8Array[], photo?: Uint8Array) {
  const { PDFDocument, rgb, fontkit } = await import('./pdf-runtime')
  const file = await PDFDocument.create()
  file.registerFontkit(fontkit)
  file.setTitle(c.name)
  const [serif, sans] = await Promise.all(fonts.map((f) => file.embedFont(f)))
  const gold = rgb(0.5, 0.34, 0.16),
    ink = rgb(0.13, 0.12, 0.15)
  let page: PDFPage,
    y = 0
  function start() {
    page = file.addPage([595, 842])
    y = 783
    page.drawLine({ start: { x: 52, y: 798 }, end: { x: 543, y: 798 }, thickness: 1, color: gold })
    page.drawText(String(file.getPageCount()), { font: sans, x: 530, y: 30, size: 9, color: gold })
  }
  function lines(s: string, size: number, font: PDFFont, width = 490, color = ink) {
    const write = (text: string) => {
      if (y - size * 1.45 < 50) start()
      y -= size
      page.drawText(text, { x: 52, y, size, font, color })
      y -= size * 0.45
    }
    for (const p of s.replace(/\t/g, ' ').split(/\r?\n/)) {
      let line = ''
      for (const w of p.split(/\s+/)) {
        const candidate = line ? line + ' ' + w : w
        if (font.widthOfTextAtSize(candidate, size) <= width) {
          line = candidate
          continue
        }
        if (line) write(line)
        line = ''
        for (const x of w) {
          if (font.widthOfTextAtSize(line + x, size) > width) {
            write(line)
            line = ''
          }
          line += x
        }
      }
      write(line)
    }
  }
  start()
  if (photo) page!.drawImage(await file.embedJpg(photo), { x: 449, y: 665, width: 94, height: 117.5 })
  lines(c.name, 34, serif, photo ? 380 : 490)
  lines(c.voice, 13, sans, photo ? 380 : 490, gold)
  if (photo) y = Math.min(665, y)
  for (const k of cvFields) {
    if (!c.fields[k]?.trim()) continue
    if (y < 115) start()
    y -= 13
    lines(tr(k), 19, serif, 490, gold)
    lines(c.fields[k]!, 10.5, sans)
  }
  return file.save()
}
