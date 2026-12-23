// Synthetic test workspace. Public-domain composition metadata, not imported owner records.
import { blankProfile, type Piece, type Entry } from '../../lib/studio'
const starters = [
  ['hallen', 'In diesen heil’gen Hallen', 'W. A. Mozart', 'Aria', 'German', 'Sarastro · Die Zauberflöte'],
  ['atlas', 'Der Atlas', 'Franz Schubert', 'Lied', 'German', 'Schwanengesang, D 957'],
  ['stadt', 'Die Stadt', 'Franz Schubert', 'Lied', 'German', 'Schwanengesang, D 957'],
  ['varlaam', 'Varlaam’s Song', 'Modest Mussorgsky', 'Aria', 'Russian', 'Boris Godunov'],
]
export const initial: Entry[] = [
  { ...blankProfile, rangeUnset: false, low: 48, high: 72 },
  ...starters.map(
    ([id, title, composer, category, language, notes], i): Piece => ({
      id,
      title,
      composer,
      category,
      language,
      notes,
      order: i,
      stage: 'In study',
      target: '',
      kind: 'piece',
      rev: 0,
      cover: i,
    }),
  ),
]
