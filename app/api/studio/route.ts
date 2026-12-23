import { authorized } from '@/lib/mcp'
import { guarded, objectValue } from '@/lib/request-checks'
import { allowed, fail, identity, loadAll, persist, respond, saveWork } from '@/lib/server'
import { recordSchema } from '@/lib/studio'
export const dynamic = 'force-dynamic'
export async function GET() {
  return guarded(async () => {
    const owner = await identity()
    if (!owner) return fail('Sign in to open your studio.', 401)
    const editor = await authorized(owner)
    const result = respond(
      (await loadAll(owner)).map((row) => {
        if (!editor && row.kind === 'profile') delete row.ai
        return row
      }),
    )
    result.headers.set('X-Studio-Role', editor ? 'owner' : 'user')
    return result
  })
}
export async function POST(request: Request) {
  return guarded(async () => {
    const owner = await identity()
    if (!owner || !allowed(request)) return fail('Please sign in again.', 403)
    const payload = objectValue(await request.json().catch(() => null))
    if (!payload || ('remove' in payload && typeof payload.remove !== 'boolean'))
      return fail('Invalid request.')
    const { entry, remove } = payload
    const data = recordSchema.safeParse(entry)
    if (!data.success || JSON.stringify(entry).length > 500000)
      return fail('Check the text, dates, range and duration.')
    if (data.data.kind === 'profile' && remove) return fail('Profiles cannot be removed.')
    if (data.data.kind === 'profile' && !(await authorized(owner))) {
      if (data.data.ai) return fail('Owner configuration only.', 403)
      const prev = (await loadAll(owner)).find((e) => e.kind === 'profile')
      if (prev?.kind === 'profile' && prev.ai) {
        data.data.ai = prev.ai
        const saved = await persist(owner, data.data, !!remove)
        if (!saved.ok) return saved
        const privateResult = JSON.parse(await saved.text())
        delete privateResult.ai
        return respond(privateResult)
      }
    }
    if (data.data.kind === 'yearEdition' && (remove || data.data.rev))
      return fail('Archived editions cannot be changed.')
    if (remove && ['profile', 'piece'].includes(data.data.kind))
      return fail('This item cannot be removed here.')
    if (data.data.kind === 'clip' && !data.data.rev) return fail('Upload a recording first.')
    if (data.data.kind === 'piece' || data.data.kind === 'programme' || data.data.kind === 'resource')
      return saveWork(owner, data.data, !!remove)
    return persist(owner, data.data, !!remove)
  })
}
