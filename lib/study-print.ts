import type { Piece } from './studio'
import { wordFile, xml } from './publish-programme'
import { phrases, layers, layerKeys } from './diction'
export const formatsAI = [[0], [0, 1], [0, 2], [0, 3], [0, 1, 2], [0, 1, 2, 3]]
export function notebook(
  p: Piece,
  lang: string,
  index: number,
  parallel: boolean,
  info: boolean,
  profile: string,
) {
  const keys = formatsAI[index].map((i) => layerKeys[i])
  const rows: string[][] = []
  const heading = [p.title, p.composer, p.language, p.ai?.review].filter(Boolean).join(' · ')
  const source = p.ai?.source
  const foot = info
    ? ([
        profile,
        source &&
          [source.title, source.author, source.edition, source.url, source.rights, source.when]
            .filter(Boolean)
            .join(' · '),
      ].filter(Boolean) as string[])
    : []
  let last = 0
  for (const r of phrases(p, lang)) {
    const line = keys.map((k) => r[k] || '')
    if (r.line - last > 1 || r.heading)
      rows.push(parallel ? keys.map((_, i) => (i ? '' : r.heading)) : [r.heading])
    last = r.line
    if (parallel) rows.push(line)
    else rows.push([line.join('\n') + '\n'])
  }
  const count = parallel ? keys.length : 1
  const labels = keys.map((k) => layers[k])
  const title = info ? heading : p.title
  const table = [parallel ? labels : [labels.join('  ·  ')], ...rows]
  const para = (s: string, size = 21) =>
    '<w:p><w:r><w:rPr><w:rFonts w:ascii="DejaVu Sans" w:hAnsi="DejaVu Sans"/><w:sz w:val="' +
    size +
    '"/></w:rPr>' +
    s
      .split('\n')
      .map((l) => '<w:t xml:space="preserve">' + xml(l) + '</w:t>')
      .join('<w:br/>') +
    '</w:r></w:p>'
  function docx() {
    const w = Math.floor(9250 / count)
    return wordFile(
      para(title, 32) +
        '<w:tbl><w:tblPr><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>' +
        ('<w:gridCol w:w="' + w + '"/>').repeat(count) +
        '</w:tblGrid>' +
        table
          .map(
            (row) =>
              '<w:tr>' +
              row
                .map(
                  (s) => '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/></w:tcPr>' + para(s) + '</w:tc>',
                )
                .join('') +
              '</w:tr>',
          )
          .join('') +
        '</w:tbl>' +
        foot.map((t) => para(t, 18)).join(''),
    )
  }
  async function pdf(bytes: Uint8Array) {
    const { PDFDocument, rgb, fontkit } = await import('./pdf-runtime')
    const doc = await PDFDocument.create()
    doc.registerFontkit(fontkit)
    const font = await doc.embedFont(bytes, { subset: true })
    const width = count >= 3 ? 842 : 595,
      height = count >= 3 ? 595 : 842
    let page = doc.addPage([width, height]),
      y = height - 50
    const write = (row: string[], size: number, accent = false) => {
      const col = (width - 84) / row.length
      const columns = row.map((s) =>
        s.split('\n').flatMap((line) => {
          let run = ''
          const lines: string[] = []
          for (const chunk of line.split(/(\s+)/)) {
            if (font.widthOfTextAtSize(run + chunk, size) > col - 12 && run) {
              lines.push(run)
              run = ''
            }
            for (const c of chunk) {
              if (font.widthOfTextAtSize(run + c, size) > col - 12) {
                lines.push(run)
                run = ''
              }
              run += c
            }
          }
          return [...lines, run]
        }),
      )
      const n = Math.max(...columns.map((c) => c.length))
      if (n * (size + 5) > y - 45 && n * (size + 5) < height - 100) y = 0
      for (let i = 0; i < n; i++) {
        if (y < 45) {
          page = doc.addPage([width, height])
          y = height - 50
        }
        columns.forEach((ls, j) =>
          page.drawText(ls[i] || '', {
            x: 42 + col * j,
            y,
            size,
            font,
            color: accent ? rgb(0.48, 0.33, 0.15) : rgb(0.15, 0.14, 0.13),
          }),
        )
        y -= size + 5
      }
      y -= 8
    }
    write([title], 16, true)
    table.forEach((r, i) => write(r, 10.5, i === 0))
    foot.forEach((s) => write([s], 9, true))
    return doc.save()
  }
  return { docx, pdf }
}
