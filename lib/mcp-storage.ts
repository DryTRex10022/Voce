import { StudyIssue } from './study-checks'
import { db, persist, saveWork } from './server'
import { StudioError } from './mcp-media'
import type { Store } from './mcp-tools'
export function storage(owner: string): Store {
  return {
    step: async (id, revision) => (await import('./study-engine')).processStep(owner, id, revision),
    probe: async () => {
      try {
        return await (await import('./study-openrouter')).testModel()
      } catch (error) {
        return error instanceof StudyIssue ? error.message : 'Unable to verify the OpenRouter model catalogue.'
      }
    },
    async read() {
      const { results } = await db()
        .prepare(
          "SELECT content,rev FROM entries WHERE owner=? AND kind IN ('piece','programme','character','operaStudy','application','appointment','resource','profile','careerMonitor')",
        )
        .bind(owner)
        .all<{ content: string; rev: number }>()
      return results.map((r) => ({ ...JSON.parse(r.content), rev: r.rev }))
    },
    async write(e, uploads) {
      const response =
        e.kind === 'piece' || e.kind === 'programme' || e.kind === 'resource'
          ? await saveWork(owner, e, false, uploads)
          : await persist(owner, e)
      if (!response.ok)
        throw new StudioError('Record changed or unavailable. Read the current version before trying again.')
      return (await response.json()) as typeof e
    },
  }
}
