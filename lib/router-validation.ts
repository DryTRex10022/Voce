import {env} from 'cloudflare:workers'
import {db} from './server'
import {initUsage} from './study-sql'
import {authHeader,models,routing,hold,unpack} from './router-policy'
import {caseIds,validationCase,type CaseId} from './router-validation-cases'
import {retestIds,retestCase,type RetestId} from './router-retest-cases'
import {z} from 'zod/v4'
const limitPerCase=2_000_000 // nanodollars; $0.002 maximum reservation, five cases
export async function runValidation(owner:string,id:CaseId,retest=false):Promise<Record<string,unknown>>{
 if(!caseIds.includes(id)||retest&&!retestIds.includes(id as RetestId))throw Error('Unknown validation case')
 const raw=(env as {OPENROUTER_API_KEY?:string}).OPENROUTER_API_KEY||''
 if(!raw.trim())return {status:'not attempted',error:'Protected key absent'}
 const authorization=authHeader(raw)
 const c=retest?retestCase(id as RetestId):validationCase(id)
 const day=(retest?'router-retest-v27-':'router-validation-v26-')+id
 const max=retest?2048:512
 const payload={model:models.Economy,provider:routing('Economy'),max_tokens:max,...(retest?{reasoning:{effort:'low'}}:{}),messages:[{role:'system',content:c.instructions},{role:'user',content:JSON.stringify(c.data)}],
 response_format:{type:'json_schema',json_schema:{name:'validation',strict:true,schema:z.toJSONSchema(c.format,{target:'draft-7',reused:'inline'})}}}
 const reservation=hold('Economy',new TextEncoder().encode(JSON.stringify(payload)).length,max)
 if(reservation>(retest?3_333_333:limitPerCase))return {status:'not attempted',error:'Case exceeds authorized budget'}
 await db().prepare(initUsage).run()
 const claim=await db().prepare('INSERT OR IGNORE INTO voce_usage(owner,day,n,errors) VALUES(?,?,1,?)').bind(owner,day,JSON.stringify([JSON.stringify({status:'attempt claimed; response pending'})])).run()
 if(!claim.meta.changes){
  const row=await db().prepare('SELECT errors FROM voce_usage WHERE owner=? AND day=?').bind(owner,day).first<{errors:string}>()
  return row?JSON.parse(JSON.parse(row.errors)[0]):{status:'already attempted'}
 }
 const report:Record<string,unknown>={case:id,status:'request failed',reserved_usd:reservation/1e9}
 try{
  const res=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',redirect:'manual',signal:AbortSignal.timeout(60000),
    headers:{Authorization:authorization,'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(payload)})
  report.http_status=res.status
  const body=await res.json().catch(()=>null) as {model?:string,usage?:{prompt_tokens?:number,completion_tokens?:number,total_tokens?:number,cost?:number},choices?:{message?:{content?:string}}[]}|null
  report.model=body?.model
  report.usage=body?.usage&&{prompt_tokens:body.usage.prompt_tokens,completion_tokens:body.usage.completion_tokens,total_tokens:body.usage.total_tokens,cost:body.usage.cost}
  if(!res.ok){report.error='HTTP '+res.status+'; no retry';report.status='API error'}
  else{
   try{
    report.output=c.verify(unpack(c.format,body))
    report.status=body?.model===models.Economy?'response validated':'unexpected model'
   }catch{report.status='validation failed';report.error='Incomplete or invalid structured response';report.raw=body?.choices?.[0]?.message?.content?.slice(0,6000)}
  }
 }catch{report.error='Network/timeout failure; no retry; billing unknown'}
 await db().prepare('UPDATE voce_usage SET errors=? WHERE owner=? AND day=?').bind(JSON.stringify([JSON.stringify(report)]),owner,day).run()
 return report
}
