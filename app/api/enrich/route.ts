import { aiDisabledMessage, studyActionAvailable } from '@/lib/ai-availability'
import {lyricsAction} from '@/lib/lyrics-service'
import {hintsSchema} from '@/lib/lyrics-search'
import { z } from 'zod/v4'
import { identity, allowed, respond, fail, loadAll } from '@/lib/server'
import { getChatGPTUser } from '@/app/chatgpt-auth'
import { authorized } from '@/lib/mcp'
import { processStep } from '@/lib/study-engine'
import { candidates, fetchSource } from '@/lib/study-sources'
import { meter, lease, testModel, StudyIssue, recordError } from '@/lib/study-openrouter'
import {generate} from '@/lib/study-openrouter'
import {initial,readEntries} from '@/lib/studio'
import {reviewHold} from '@/lib/router-review'
export const dynamic = 'force-dynamic'
const input = z.object({
  action: z.enum(['meter', 'test', 'step', 'search', 'source','reading','lyricsSearch','lyricsImport']),
  hints:hintsSchema.optional(),
  rights:z.boolean().optional(),
  missingOnly:z.boolean().optional(),
  source:z.string().max(2500).optional(),
  task:z.enum(['opera','character','dramaturgy']).optional(),
  subject:z.string().trim().min(1).max(14000).optional(),
  piece: z.string().max(70).optional(),
  revision: z.number().int().optional(),
  code: z.string().max(2).optional(),
  query: z.string().max(300).optional(),
})
export async function POST(request: Request) {
  const owner = (await getChatGPTUser())?.userId
  if (
    !owner ||
    !allowed(request) ||
    !(await authorized(owner))
  )
    return fail('Private owner access required.', 403)
  const parsed = input.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return fail('Invalid request.')
  const { action, piece, revision, query, code } = parsed.data
  if (!studyActionAvailable(action)) return fail(aiDisabledMessage, 403)
  try {
    if ((action==='lyricsSearch'||action==='lyricsImport')&&piece&&revision!==undefined&&parsed.data.hints){
      const {hints,rights,missingOnly,source}=parsed.data
      return respond(await lyricsAction(owner,piece,revision,hints,{importText:action==='lyricsImport',rights:rights===true,missingOnly:missingOnly===true,source}))
    }
    if (action === 'meter') return respond(await meter(owner))
    if(action==='reading'&&parsed.data.task&&parsed.data.subject){
      if(reviewHold)return fail('AI requests paused until review approval.',403)
      const {task,subject}=parsed.data
      const cfg=readEntries([...await loadAll(owner),...initial]).profile.ai
      if(!cfg?.routerConsent)return fail('Enable OpenRouter in AI Settings.',403)
      const unlock=await lease(owner)
      if(!unlock)return fail('Studio busy.',409)
      try{
        const instruction={opera:'Write a concise opera synopsis.',character:'Analyse this role, its objectives and playable actions.',dramaturgy:'Analyse dramatic turns, conflicts and scene objectives.'}[task]
        return respond(await generate(owner,cfg,task,z.strictObject({text:z.string()}),instruction+' Separate factual material from interpretive proposals. Flag uncertainty.',{subject}))
      }finally{await unlock()}
    }
    if (action === 'test') {
      const unlock = await lease(owner)
      if (!unlock) return fail('Studio busy. Try again shortly.', 409)
      try {
        return respond({ message: await testModel() })
      } catch (e) {
        if (e instanceof StudyIssue) await recordError(owner, e)
        throw e
      } finally {
        await unlock()
      }
    }
    if (action === 'step' && piece && revision !== undefined)
      return respond(await processStep(owner, piece, revision))
    if (action === 'source' && query && code) return respond({ text: await fetchSource(code, query) })
    if (action === 'search') {
      const row = [...initial, ...(await loadAll(owner))]
        .reverse()
        .find((x) => x.id === piece && x.kind === 'piece')
      if (row?.kind === 'piece' && !row.hidden)
        return respond({ items: await candidates({ ...row, language: code || row.language }, query) })
    }
    return fail('Select a piece.')
  } catch (e) {
    return fail(e instanceof StudyIssue ? e.message : 'Service unavailable. Saved work is unchanged.', 503)
  }
}
