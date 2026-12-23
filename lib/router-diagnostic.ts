import {env} from 'cloudflare:workers'
import {db} from './server'
import {initUsage} from './study-sql'
import {models,routing,authHeader} from './router-policy'
const day='router-luna-test-v25'
const sample='Translate the German word Nacht into English. Respond with JSON containing only a translation string.'
export const diagnosticId='voce-router-luna-diagnostic'
type Report={status:string,http_status?:number,model?:string,prompt_tokens?:number,completion_tokens?:number,total_tokens?:number,cost_usd?:number,translation?:string,error?:string}
export async function runDiagnostic(owner:string):Promise<Report>{
 const key=(env as {OPENROUTER_API_KEY?:string}).OPENROUTER_API_KEY||''
 if(!key.trim())return {status:'not attempted',error:'Protected OpenRouter secret is missing.'}
 const authorization=authHeader(key)
 await db().prepare(initUsage).run()
 const claim=await db().prepare('INSERT OR IGNORE INTO voce_usage(owner,day,n,errors) VALUES(?,?,1,?)').bind(owner,day,JSON.stringify([JSON.stringify({status:'attempt claimed; response pending'})])).run()
 if(!claim.meta.changes){
   const row=await db().prepare('SELECT errors FROM voce_usage WHERE owner=? AND day=?').bind(owner,day).first<{errors:string}>()
   return row?JSON.parse(JSON.parse(row.errors)[0]):{status:'already attempted'}
 }
 let report:Report
 try{
  const res=await fetch('https://openrouter.ai/api/v1/chat/completions',{
   method:'POST',redirect:'manual',signal:AbortSignal.timeout(45000),
   headers:{Authorization:authorization,'Content-Type':'application/json',Accept:'application/json'},
   body:JSON.stringify({model:models.Economy,provider:routing('Economy'),max_tokens:128,messages:[{role:'user',content:sample}],response_format:{type:'json_schema',json_schema:{name:'translation',strict:true,schema:{type:'object',properties:{translation:{type:'string'}},required:['translation'],additionalProperties:false}}}})
  })
  const body=await res.json().catch(()=>null) as {model?:string,usage?:{prompt_tokens?:number,completion_tokens?:number,total_tokens?:number,cost?:number},choices?:{finish_reason?:string,message?:{content?:string}}[]}|null
  report={status:res.ok?'response received':'API error',http_status:res.status}
  if(body?.model&&/^[a-zA-Z0-9._:/-]{1,120}$/.test(body.model))report.model=body.model
  const u=body?.usage
  if(typeof u?.prompt_tokens==='number')report.prompt_tokens=u.prompt_tokens
  if(typeof u?.completion_tokens==='number')report.completion_tokens=u.completion_tokens
  if(typeof u?.total_tokens==='number')report.total_tokens=u.total_tokens
  if(typeof u?.cost==='number')report.cost_usd=u.cost
  if(res.ok){
    try{
      const answer=JSON.parse(body?.choices?.[0]?.message?.content||'null')
      if(typeof answer?.translation==='string'&&answer.translation.trim().toLowerCase()==='night')report.translation='night'
    }catch{}
    if(!report.translation||body?.choices?.[0]?.finish_reason!=='stop')report.error='Unexpected structured translation or incomplete response.'
    else if(report.model!==models.Economy)report.error='Response model differs from the requested model.'
    else report.status='passed'
  }else report.error='OpenRouter HTTP '+res.status+'. No retry performed.'
 }catch{report={status:'request failed',error:'Network or timeout error. No retry performed; billing unknown.'}}
 // Store only non-personal diagnostic telemetry in the existing usage ledger.
 await db().prepare('UPDATE voce_usage SET errors=? WHERE owner=? AND day=?').bind(JSON.stringify([JSON.stringify(report)]),owner,day).run()
 return report
}
