import './voice-assets.mjs'
import create from '@echogarden/espeak-ng-emscripten'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const data = Uint8Array.from(gunzipSync(readFileSync('public/voices/common.bin')))
const offsets = JSON.parse(readFileSync('public/voices/offsets.json'))
data.set(gunzipSync(readFileSync('public/voices/ru.bin')), offsets.ru)
const runtime = await create({ getPreloadedPackage: () => data.buffer })
const worker = new runtime.eSpeakNGWorker()
for (const [lang, text] of Object.entries({
  ru: 'Ночь',
  uk: 'Ніч',
  de: 'Nacht',
  it: 'Notte',
  fr: 'Nuit',
  en: 'Night',
  es: 'Noche',
  cs: 'Noc',
  pl: 'Noc',
  pt: 'Noite',
  la: 'Nox',
  nl: 'Nacht',
  sv: 'Natt',
  hu: 'Éj',
})) {
  assert.equal(worker.set_voice(lang), 0, lang)
  let n = 0
  worker.synthesize(text, (a) => {
    n += a.filter((x) => x !== 0).length
    return false
  })
  assert(n > 500, lang)
  assert(worker.synthesize_ipa(text).ipa.trim(), lang)
}
console.log('14 local voices returned non-silent audio samples and IPA.')
