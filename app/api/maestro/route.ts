import { z } from 'zod/v4'
import { authorized } from '@/lib/mcp'
import { identity, respond, fail, allowed, db, loadAll } from '@/lib/server'
import { maestro, lease, StudyIssue, meter } from '@/lib/study-openrouter'
import { defaultsAI } from '@/lib/study-schema'
import { standards } from '@/lib/standard'
import { guarded } from '@/lib/request-checks'
export const dynamic = 'force-dynamic'
const setup = () =>
  db()
    .prepare(
      'CREATE TABLE IF NOT EXISTS maestro_drafts (owner TEXT,id TEXT,created INTEGER,task TEXT,body TEXT,PRIMARY KEY(owner,id))',
    )
    .run()
export async function GET() {
  return guarded(async () => {
    const who = await identity()
    if (!who) return fail('Sign in.', 401)
    if (!(await authorized(who))) return fail('Owner only.', 403)
    await setup()
    const { results } = await db()
      .prepare('SELECT id,task,body,created FROM maestro_drafts WHERE owner=? ORDER BY created DESC LIMIT 50')
      .bind(who)
      .all()
    const users = await db()
      .prepare(
        'SELECT DISTINCT owner AS account, EXISTS(SELECT 1 FROM studio_blocks WHERE account=entries.owner) AS blocked FROM entries WHERE owner<>?',
      )
      .bind(who)
      .all()
    return respond({ drafts: results, users: users.results, meter: await meter(who) })
  })
}
const task = z.enum(['context', 'opera', 'character', 'ipa', 'literal', 'literary', 'dramaturgy'])
const requestSchema = z.discriminatedUnion('action', [
  z.strictObject({
    action: z.literal('generate'),
    task,
    subject: z.string().trim().min(1).max(10000),
    lang: z.enum(['it', 'fr', 'de']),
    target: z.enum(['ru', 'en']),
    consent: z.literal(true),
  }),
  z.strictObject({ action: z.literal('save'), task, text: z.string().trim().min(1).max(24000) }),
  z.strictObject({ action: z.literal('access'), account: z.string().min(1).max(200), blocked: z.boolean() }),
])
export async function POST(request: Request) {
  return guarded(async () => {
    const who = await identity()
    if (!who) return fail('Sign in.', 401)
    if (!allowed(request) || !(await authorized(who))) return fail('Owner only.', 403)
    const input = requestSchema.safeParse(await request.json().catch(() => null))
    if (!input.success) return fail('Check draft and permissions.')
    const x = input.data
    if (x.action === 'access') {
      if (
        x.account === who ||
        !(await db().prepare('SELECT 1 FROM entries WHERE owner=? LIMIT 1').bind(x.account).first())
      )
        return fail('Unknown account.')
      await db()
        .prepare(
          x.blocked
            ? 'INSERT OR IGNORE INTO studio_blocks VALUES(?)'
            : 'DELETE FROM studio_blocks WHERE account=?',
        )
        .bind(x.account)
        .run()
      return respond({ ok: true })
    }
    await setup()
    let text = ''
    if (x.action === 'generate') {
      const profile = (await loadAll(who)).find((p) => p.kind === 'profile')
      const cfg = (profile?.kind === 'profile' && profile.ai) || defaultsAI
      const unlock = await lease(who)
      if (!unlock) return fail('A request is in progress.', 409)
      try {
        const instruction = {
          context: 'Analyse language, grammar and word meanings.',
          opera: 'Prepare an opera study note. Flag claims that need evidence.',
          character: 'Study this character’s objectives and actions.',
          ipa: 'Prepare unverified contextual sung IPA. Preserve lines, flag uncertain words and follow the provided standard including liaison, elision and assimilation.',
          literal: 'Translate literally, word by word.',
          literary: 'Provide a literary translation. Preserve line breaks.',
          dramaturgy: 'Analyse dramatic stakes and scene structure.',
        }
        const result = await maestro(
          who,
          { ...cfg, routerConsent: x.consent },
          x.task,
          instruction[x.task] + ' Output in ' + x.target + '.',
          {
            subject: x.subject,
            language: x.lang,
            standard: x.task === 'ipa' ? standards[x.lang] : undefined,
          },
        )
        text = result.text
      } catch (e) {
        return fail(e instanceof StudyIssue ? e.message : 'Draft could not be generated.', 422)
      } finally {
        await unlock()
      }
    } else text = x.text
    const id = crypto.randomUUID()
    await db()
      .prepare('INSERT INTO maestro_drafts VALUES(?,?,?,?,?)')
      .bind(who, id, Date.now(), x.task, text)
      .run()
    return respond({ id, text })
  })
}
