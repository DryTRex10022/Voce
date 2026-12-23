import type { Piece } from './studio'
import { type StudyAI, original, splitWords } from './study-model'
export class StudyIssue extends Error {
  constructor(
    message: string,
    public delay = 0,
    public review = false,
  ) {
    super(message)
  }
}
export class Pace extends StudyIssue {}
export const review = (m: string) => {
  throw new StudyIssue(m, 0, true)
}
export const invalid = () => {
  throw new StudyIssue('Incomplete or misaligned words. Only this batch needs retrying.', 12000)
}
export function batchFor(p: Piece, a: StudyAI) {
  const out: { id: string; original: string; tokens: string[] }[] = []
  let n = 0
  for (const r of original(p)) {
    if (!a.pending?.includes(r.key)) continue
    const tokens = splitWords(r.lyrics)
    if (out.length && (n + tokens.length > 24 || out.length >= 5)) break
    if (tokens.length > 65 || r.lyrics.length > 1000)
      review('Divide long lines in the text editor before generating.')
    out.push({ id: r.key, original: r.lyrics, tokens })
    n += tokens.length
  }
  return out
}
export function alignment(
  batch: ReturnType<typeof batchFor>,
  rows: { id: string; words?: { original: string }[] }[],
  words: boolean,
) {
  if (!batch.length || rows.length !== batch.length) invalid()
  rows.forEach((r, i) => {
    if (
      r.id !== batch[i].id ||
      (words && JSON.stringify(r.words?.map((w) => w.original)) !== JSON.stringify(batch[i].tokens))
    )
      invalid()
  })
}
