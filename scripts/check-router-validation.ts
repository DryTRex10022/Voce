import {createRequire} from 'node:module'
import {DatabaseSync} from 'node:sqlite'
import {z} from 'zod/v4'
import assert from 'node:assert/strict'
import {caseIds,validationCase} from '../lib/router-validation-cases'
import {inspectDraft} from '../lib/guided-ipa'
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
 assert.equal(url,'https://openrouter.ai/api/v1/chat/completions')
 const p=JSON.parse(String(init?.body))
 assert.equal(p.model,'openai/gpt-6-luna')
 assert.equal(p.provider.allow_fallbacks,false)
 return Response.json({model:p.model,usage:{prompt_tokens:100,completion_tokens:10,total_tokens:110,cost:0.000015},choices:[{finish_reason:'stop',message:{content:'{}'}}]})
 }
 const reports=await Promise.all(caseIds.map(id=>runValidation('mock',id)))
 assert.equal(hits,5)
 assert(reports.every(r=>r.status==='validation failed'))
 assert(reports.reduce((sum,r)=>sum+Number(r.reserved_usd),0)<=0.01)
 assert.deepEqual(await Promise.all(caseIds.map(id=>runValidation('mock',id))),reports)
 assert.equal(hits,5)
 assert(inspectDraft('German','Nacht','[nax]',[{lang:'de',word:'Nacht',context:'Nacht',ipa:'naxt',version:'1.0',kind:'personal',date:'2026-01-01',citation:'test correction'}] as never).flat()[0].reason.includes('approved correction'))
 for(const id of caseIds)assert(z.toJSONSchema(validationCase(id).format))
 console.log('Five fixed cases, total reservation, replay protection, schema and manual correction passed.')
}
main().catch(e=>{console.error(e);process.exitCode=1})
