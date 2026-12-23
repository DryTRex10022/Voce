import {createRequire} from 'node:module'
import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import {retestIds} from '../lib/router-retest-cases'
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
 const {runValidation}=require('../lib/router-validation')
 mod._load=original
 let hits=0
 global.fetch=async (url,init)=>{
 hits++
 const p=JSON.parse(String(init?.body))
 assert.equal(p.model,'openai/gpt-6-luna')
 assert.equal(p.max_tokens,2048)
 assert.equal(p.reasoning.effort,'low')
 assert.equal(p.provider.allow_fallbacks,false)
 return Response.json({model:p.model,usage:{prompt_tokens:100,completion_tokens:10,total_tokens:110,cost:0.000015},choices:[{finish_reason:'length',message:{content:'{}'}}]})
 }
 const reports=await Promise.all(retestIds.map(id=>runValidation('mock',id,true)))
 assert.equal(hits,3)
 assert(reports.every(r=>r.status==='validation failed'))
 assert(reports.reduce((sum,r)=>sum+Number(r.reserved_usd),0)<=0.01)
 assert.deepEqual(await Promise.all(retestIds.map(id=>runValidation('mock',id,true))),reports)
 assert.equal(hits,3)
 console.log('Three replay-safe 2048-token retests, capped cost and truncation checks passed.')
}
main().catch(e=>{console.error(e);process.exitCode=1})
