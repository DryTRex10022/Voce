import type { ProgrammeDocument } from './programme-data'
import { zipSync, strToU8 } from 'fflate'
import type { PDFFont, PDFPage } from 'pdf-lib'
export const xml = (s: string) =>
  s
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
export function docx(doc: ProgrammeDocument) {
  const para = (
    text: string,
    size: number,
    before: number,
    colour = '252329',
    keep = false,
    serif = false,
  ) => {
    const font = serif ? 'Georgia' : 'Calibri'
    return (
      '<w:p><w:pPr>' +
      (keep ? '<w:keepNext/>' : '') +
      '<w:spacing w:before="' +
      before +
      '" w:after="55"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="' +
      font +
      '" w:hAnsi="' +
      font +
      '" w:cs="' +
      font +
      '"/><w:color w:val="' +
      colour +
      '"/><w:sz w:val="' +
      size +
      '"/></w:rPr>' +
      text
        .split(/\r?\n/)
        .map((s) => '<w:t xml:space="preserve">' + xml(s) + '</w:t>')
        .join('<w:br/>') +
      '</w:r></w:p>'
    )
  }
  const body =
    para('V O C E', 20, 0, '846536', true) +
    para(doc.title, 48, 180, '32272C', true, true) +
    para(doc.caption, 21, 80, '846536', true) +
    (doc.description ? para(doc.description, 21, 120) : '') +
    doc.rows
      .map(
        (r) =>
          para(r.title, 28, 270, '33252A', true, true) +
          para(r.byline, 22, 10, '27252A', true) +
          para(r.detail, 20, 0, '625D58'),
      )
      .join('') +
    para(doc.total, 24, 360, '846536')
  return wordFile(body)
}
export function wordFile(body: string) {
  const prefix = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  return zipSync({
    '[Content_Types].xml': strToU8(
      prefix +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    ),
    '_rels/.rels': strToU8(
      prefix +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    ),
    'word/document.xml': strToU8(
      prefix +
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
        body +
        '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1100" w:right="1250" w:bottom="1100" w:left="1250"/></w:sectPr></w:body></w:document>',
    ),
  })
}
export async function pdf(doc: ProgrammeDocument, fonts: Uint8Array[]) {
  const { PDFDocument, rgb, fontkit } = await import('./pdf-runtime')
  const file = await PDFDocument.create()
  file.registerFontkit(fontkit)
  file.setTitle(doc.title)
  const [serif, sans] = await Promise.all(fonts.map((f) => file.embedFont(f, { subset: false })))
  const ink = rgb(0.14, 0.12, 0.14),
    gold = rgb(0.5, 0.37, 0.19),
    grey = rgb(0.32, 0.31, 0.32)
  let page: PDFPage,
    y = 0
  function start() {
    page = file.addPage([595, 842])
    page.drawText('V O C E', { x: 52, y: 786, font: sans, size: 10, color: gold })
    page.drawText(String(file.getPageCount()), { x: 522, y: 786, font: sans, size: 10, color: gold })
    page.drawLine({ start: { x: 52, y: 771 }, end: { x: 543, y: 771 }, thickness: 0.65, color: gold })
    y = 751
  }
  function lines(text: string, font: PDFFont, size: number, color = ink) {
    const result: { text: string; font: PDFFont; size: number; color: typeof ink }[] = []
    const push = (text: string) => result.push({ text, font, size, color })
    for (const para of text.replace(/\t/g, ' ').split(/\r?\n/)) {
      let line = ''
      for (const word of para.split(/\s+/)) {
        const candidate = line ? line + ' ' + word : word
        if (font.widthOfTextAtSize(candidate, size) <= 488) {
          line = candidate
          continue
        }
        if (line) push(line)
        line = ''
        for (const ch of word) {
          if (font.widthOfTextAtSize(line + ch, size) > 488) {
            push(line)
            line = ''
          }
          line += ch
        }
      }
      if (line) push(line)
    }
    return result
  }
  function draw(block: ReturnType<typeof lines>) {
    const needed = block.reduce((n, r) => n + r.size * 1.4, 0)
    if (y < needed + 52 && needed < 680) start()
    for (const r of block) {
      if (y - r.size * 1.4 < 52) start()
      y -= r.size
      page.drawText(r.text, { x: 52, y, font: r.font, size: r.size, color: r.color })
      y -= r.size * 0.4
    }
  }
  start()
  draw([...lines(doc.title, serif, 34), ...lines(doc.caption, sans, 10, gold)])
  y -= 8
  draw(lines(doc.description, sans, 10, grey))
  for (const row of doc.rows) {
    y -= 15
    draw([
      ...lines(row.title, serif, 19),
      ...lines(row.byline, sans, 11),
      ...lines(row.detail, sans, 9, grey),
    ])
  }
  y -= 20
  draw(lines(doc.total, sans, 12, gold))
  return file.save()
}
