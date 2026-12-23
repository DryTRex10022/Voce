// Package the unmodified eSpeak NG runtime for local use. Keep the original data
// offsets intact while avoiding the download of unrelated large dictionaries.
import { mkdirSync, copyFileSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
const path = 'node_modules/@echogarden/espeak-ng-emscripten/'
const out = 'public/voices/'
mkdirSync(out, { recursive: true })
for (const f of ['espeak-ng.js', 'COPYING', 'README.md']) copyFileSync(path + f, out + f)
const source = readFileSync(path + 'espeak-ng.js', 'utf8')
const data = readFileSync(path + 'espeak-ng.data')
const offsets = {}
for (const [, lang, start, end] of source.matchAll(
  /\{filename:"\/usr\/share\/espeak-ng-data\/([a-z-]+)_dict",start:(\d+),end:(\d+)\}/g,
)) {
  if (+end - Number(start) < 450000) continue
  offsets[lang] = Number(start)
  writeFileSync(out + lang + '.bin', gzipSync(data.subarray(Number(start), Number(end))))
  data.fill(0, Number(start), Number(end))
}
writeFileSync(out + 'offsets.json', JSON.stringify(offsets))
writeFileSync(out + 'common.bin', gzipSync(data))
