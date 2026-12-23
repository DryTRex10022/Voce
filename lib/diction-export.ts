import type { Piece } from './studio'
import { layers, layerKeys, notes, phrases, languages, value, type Phrase } from './diction'
import { wordFile, xml } from './publish-programme'
export function studySheet(p: Piece, lang: string, columns: number, tr: (s: string) => string) {
  const keys = columns === 5 ? ['lyrics', 'ipa', 'literal', 'translation', 'literary'] as const : layerKeys.slice(0, columns)
  const lines = value(p, 'translation-' + lang).split(/\r?\n/)
  const rows = phrases(p, lang)
  if (columns === 5) {
    const seen = new Set(rows.map(r => r.line))
    lines.forEach((s, i) => {
      if (s.trim() && !seen.has(i + 1)) rows.push({line: i + 1, lyrics: '', ipa: '', literal: '', literary: '', cue: '', heading: '', scene: '', key: 'translation-' + (i + 1)})
    })
    rows.sort((a, b) => a.line - b.line)
  }
  const heading = p.composer + ' · ' + p.language + ' / ' + languages[lang]
  const labels = keys.map((k) => tr(k === 'translation' ? 'Literal translation' : layers[k]))
  const extra = Object.entries(notes)
    .map(([k, label]) => [tr(label), value(p, k)])
    .filter((a) => a[1])
  const details = (r: Phrase) =>
    [r.heading, r.cue && tr('Partner cues') + ' · ' + r.cue].filter(Boolean).join(' — ')
  const cells = (r: Phrase) =>
    keys.map((k) =>
      k === 'translation' ? lines[r.line - 1] || '' : k === 'literal' && columns === 3 ? [r.literal, lines[r.line - 1], r.literary].filter(Boolean).join('\n\n') : r[k],
    )
  if (columns === 3) labels[2] = tr('Translations')
  function docx() {
    const para = (text: string, size = 21, gold = false) =>
      '<w:p><w:pPr><w:spacing w:before="75" w:after="95"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:color w:val="' +
      (gold ? '85602F' : '211C19') +
      '"/><w:sz w:val="' +
      size +
      '"/></w:rPr>' +
      text
        .split('\n')
        .map((l) => '<w:t xml:space="preserve">' + xml(l) + '</w:t>')
        .join('<w:br/>') +
      '</w:r></w:p>'
    const w = Math.floor(9300 / columns)
    function row(items: string[], header = false, span = false) {
      return (
        '<w:tr>' +
        (header ? '<w:trPr><w:tblHeader/></w:trPr>' : '') +
        items
          .map(
            (t) =>
              '<w:tc><w:tcPr><w:tcW w:w="' +
              (span ? w * columns : w) +
              '" w:type="dxa"/>' +
              (span ? '<w:gridSpan w:val="' + columns + '"/>' : '') +
              '</w:tcPr>' +
              para(t, header ? 19 : 21, header || span) +
              '</w:tc>',
          )
          .join('') +
        '</w:tr>'
      )
    }
    return wordFile(
      para('V O C E', 19, true) +
        para(p.title, 38) +
        para(heading, 21, true) +
        '<w:tbl><w:tblPr><w:tblW w:w="9300" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>' +
        keys.map(() => '<w:gridCol w:w="' + w + '"/>').join('') +
        '</w:tblGrid>' +
        row(labels, true) +
        rows.map((r) => (details(r) ? row([details(r)], false, true) : '') + row(cells(r))).join('') +
        '</w:tbl>' +
        extra.map(([a, b]) => para(a, 25, true) + para(b)).join(''),
    )
  }
  function html() {
    return (
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' +
      xml(p.title) +
      '</title><style>body{max-width:1080px;margin:4% auto;padding:0 3%;color:#29231f;font:16px/1.5 Georgia,serif}h1{font-weight:400;margin:8px 0}th,small,h2{color:#855e2b;font:normal 14px Arial,sans-serif}table{width:100%;table-layout:fixed;margin:24px 0;border-collapse:collapse}th,td{text-align:left;vertical-align:top;padding:10px 6px;border-bottom:1px solid #d6cec0}td:nth-child(2){font-family:Arial,sans-serif}td,p,th{white-space:pre-wrap;overflow-wrap:anywhere}tr{break-inside:avoid}@media print{body{font-size:11pt;margin:0;padding:0}th{font-size:10pt}}</style><small>V O C E</small><h1>' +
      xml(p.title) +
      '</h1><small>' +
      xml(heading) +
      '</small><table><thead><tr>' +
      labels.map((a) => '<th>' + xml(a) + '</th>').join('') +
      '</tr></thead><tbody>' +
      rows
        .map(
          (r) =>
            (details(r) ? '<tr><th colspan="' + columns + '">' + xml(details(r)) + '</th></tr>' : '') +
            '<tr>' +
            cells(r)
              .map((t) => '<td>' + xml(t) + '</td>')
              .join('') +
            '</tr>',
        )
        .join('') +
      '</tbody></table>' +
      extra.map(([a, b]) => '<h2>' + xml(a) + '</h2><p>' + xml(b) + '</p>').join('')
    )
  }
  return { docx, html }
}
