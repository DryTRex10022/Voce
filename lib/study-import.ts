import { unzipSync, strFromU8 } from 'fflate'
export async function readDocument(file: Blob, name: string) {
  if (file.size > 31457280) throw Error('Choose a document under 30 MiB.')
  let text = ''
  if (/\.docx$/i.test(name)) {
    const zip = unzipSync(new Uint8Array(await file.arrayBuffer()), {
      filter: (e) => e.name === 'word/document.xml' && e.originalSize < 10000000,
    })
    if (!zip['word/document.xml']) throw Error('No readable Word document.')
    const doc = new DOMParser().parseFromString(strFromU8(zip['word/document.xml']), 'application/xml')
    text = Array.from(doc.getElementsByTagNameNS('*', 'p'), (p) =>
      Array.from(p.getElementsByTagNameNS('*', 't'), (t) => t.textContent).join(''),
    ).join('\n')
  } else if (/\.pdf$/i.test(name)) {
    const pdf = await import('pdfjs-dist/legacy/build/pdf.mjs')
    pdf.GlobalWorkerOptions.workerSrc = '/pdf-runtime/pdf.worker.min.mjs'
    const task = pdf.getDocument({
      data: new Uint8Array(await file.arrayBuffer()),
      isEvalSupported: false,
      useWorkerFetch: false,
    })
    try {
      const doc = await task.promise
      for (let i = 1; i <= Math.min(doc.numPages, 200) && text.length < 150000; i++) {
        const page = await doc.getPage(i)
        const content = await page.getTextContent()
        text += content.items.map((x) => ('str' in x ? x.str + (x.hasEOL ? '\n' : '') : '')).join('') + '\n'
        page.cleanup()
      }
    } finally {
      await task.destroy()
    }
  } else if (/\.(txt|md)$/i.test(name)) text = await file.text()
  if (!/\p{L}/u.test(text) || text.includes('�') || text.includes('\x00'))
    throw Error('No reliable text. Type a verified excerpt manually.')
  return text.trim()
}
