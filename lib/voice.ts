export const supported = (code: string) => /^(ru|uk|de|it|fr|en|es|cs|pl|pt|la|nl|sv|hu)$/.test(code)
let instance: Worker | undefined,
  language = '',
  serial = 0
type Output = { samples: Float32Array; hz: number; ipa: string }
const pending = new Map<number, { resolve: (r: Output) => void; reject: () => void }>()
function clear() {
  instance?.terminate()
  instance = undefined
  for (const request of pending.values()) request.reject()
  pending.clear()
}
export async function voice(lang: string, text: string, rate?: number) {
  if (!supported(lang)) throw Error('Unsupported language')
  if (!instance || language !== lang) {
    clear()
    instance = new Worker('/voice-worker.js', { type: 'module' })
    language = lang
    instance.onerror = clear
    instance.onmessage = ({ data }) => {
      const listener = pending.get(data.id)
      pending.delete(data.id)
      if (data.error) listener?.reject()
      else listener?.resolve(data)
    }
  }
  const id = ++serial
  return new Promise<Output>((resolve, reject) => {
    pending.set(id, { resolve, reject })
    instance!.postMessage({ id, lang, text, rate })
    window.setTimeout(() => {
      if (pending.has(id)) clear()
    }, 30000)
  })
}
