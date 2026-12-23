import {z} from 'zod/v4'
const str=z.string()
const position = { id: str }
const token = { original: str }
export const schemas = {
  ipa: z.strictObject({
    lines: z.array(
      z.strictObject({
        ...position,
        ipa: str,
        notes: str,
        words: z.array(z.strictObject({ ...token, ipa: str, rule: str, uncertain: z.boolean() })),
        used: z.array(z.number()),
      }),
    ),
    conflict: str,
  }),
  literal: z.strictObject({
    lines: z.array(
      z.strictObject({
        ...position,
        words: z.array(z.strictObject({ ...token, meaning: str, grammar: str })),
      }),
    ),
  }),
  literary: z.strictObject({ lines: z.array(z.strictObject({ ...position, poetic: str })) }),
}
