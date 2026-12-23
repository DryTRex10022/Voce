// eSpeak NG, GPL-3.0. See /voices/COPYING and /voices/README.md.
import create from './voices/espeak-ng.js'
async function load(path) {
  const response = await fetch('./voices/' + path)
  if (!response.ok) throw Error('Missing local voice')
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}
async function start(lang) {
  const [bytes, offsets] = await Promise.all([
    load('common.bin'),
    fetch('./voices/offsets.json').then((r) => r.json()),
  ])
  if (Object.hasOwn(offsets, lang))
    new Uint8Array(bytes).set(new Uint8Array(await load(lang + '.bin')), offsets[lang])
  const engineModule = await create({ getPreloadedPackage: () => bytes })
  const worker = new engineModule.eSpeakNGWorker()
  if (worker.set_voice(lang) !== 0) throw Error('Unsupported voice')
  return worker
}
let engine
self.onmessage = async ({ data: { id, lang, text, rate } }) => {
  try {
    const w = await (engine ??= start(lang))
    const clean = (s) => s.replace(/[<>\[\]]/g, ' ')
    if (!rate) {
      const result = text
        .split('\n')
        .map((line) => {
          if (!line.trim()) return ''
          const r = w.synthesize_ipa(clean(line))
          if (r.code) throw Error('Transcription failed')
          return r.ipa.trim().replaceAll('_', '')
        })
        .join('\n')
      if (!result.trim() || result.length > 18000) throw Error('Invalid length')
      postMessage({ id, ipa: result })
    } else {
      const blocks = []
      w.set_rate(Math.round(155 * rate))
      w.synthesize(clean(text), (a) => {
        blocks.push(a)
        return false
      })
      const samples = new Float32Array(blocks.reduce((n, a) => n + a.length, 0))
      let i = 0
      for (const block of blocks) for (const sample of block) samples[i++] = sample / 32768
      if (!i) throw Error('Empty sound')
      postMessage({ id, samples, hz: w.get_samplerate() }, [samples.buffer])
    }
  } catch {
    engine = null
    postMessage({ id, error: true })
  }
}
