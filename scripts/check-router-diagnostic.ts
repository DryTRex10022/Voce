import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
async function main(){
 const database=new DatabaseSync(':memory:')
 const env={OPENROUTER_API_KEY:'mock'}
 const db=()=>({prepare:(query:string)=>({bind:(...args:string[])=>({
 first:()=>database.prepare(query).get(...args),
 run:()=>({meta:database.prepare(query).run(...args)})
 }),run:()=>database.exec(query)})})
 const mod=require('node:module'),original=mod._load
 mod._load=function(id:string,...args:unknown[]){
 if(id==='cloudflare:workers')return {env}
 if(id==='./server')return {db}
 return original.call(this,id,...args)
 }
 const {runDiagnostic}=require('../lib/router-diagnostic')
 mod._load=original
 let hits=0
 global.fetch=async (url,init)=>{
 hits++
 assert.equal(url,'https://openrouter.ai/api/v1/chat/completions')
 assert.equal(new Headers(init?.headers).get('authorization'),'Bearer mock')
 const p=JSON.parse(String(init?.body))
 assert.equal(p.model,'openai/gpt-6-luna')
 assert.equal(p.max_tokens,128)
 assert.equal(p.provider.allow_fallbacks,false)
 return Response.json({model:p.model,usage:{prompt_tokens:85,completion_tokens:10,total_tokens:95,cost:0.000014},choices:[{finish_reason:'stop',message:{content:'{"translation":"night"}'}}]})
 }
 const first=await runDiagnostic('test')
 assert.equal(first.status,'passed')
 assert.deepEqual(await runDiagnostic('test'),first)
 assert.equal(hits,1)
 env.OPENROUTER_API_KEY=''
 assert.equal((await runDiagnostic('missing')).status,'not attempted')
 assert.equal(hits,1)
 console.log('One-use Luna diagnostic, fixed payload, response telemetry and missing key checks passed.')
}
main().catch(e=>{console.error(e);process.exitCode=1})
