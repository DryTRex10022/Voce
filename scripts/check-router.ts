import {createRequire} from "node:module"
const require=createRequire(import.meta.url)
import {schemas} from '../lib/router-formats'
import {alignment} from '../lib/study-checks'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {config,defaultsAI} from '../lib/study-schema'
import {models,selectTier,tiers,available,hold,cap,reserveMonth} from '../lib/router-policy'
import {guidance,inspectDraft} from '../lib/guided-ipa'
import {reviewableIPADraft} from '../lib/standard'
import {z} from 'zod/v4'
import {readFileSync} from 'node:fs'
async function check(){
assert(!config.parse({...defaultsAI,consent:true}).routerConsent)
assert.equal(selectTier({},'ipa'),'Economy')
assert.equal(selectTier({byTask:{ipa:'Advanced'}},'ipa'),'Advanced')
assert.throws(()=>hold('Economy',96001,10))
const database=new DatabaseSync(':memory:')
const db=()=>({prepare:(query:string)=>({bind:(...args:string[])=>({
 first:()=>database.prepare(query).get(...args),
 run:()=>({meta:database.prepare(query).run(...args)})
}),run:()=>database.exec(query)})})
const env={OPENROUTER_API_KEY:''}
delete process.env.OPENROUTER_API_KEY
const mod=require('node:module')
const original=mod._load
mod._load=function(id:string,...args:unknown[]){
 if(id==='cloudflare:workers')return {env}
 if(id==='./server')return {db}
 if(id==='./ai-availability')return {aiEnabled:true,aiDisabledMessage:'AI disabled'} // mock only
 return original.call(this,id,...args)
}
const {generate,testModel,lease}=require('../lib/study-openrouter')
mod._load=original
let catalogs=0,posts=0,status=200,answer:unknown={}
const catalog={data:[{id:models.Economy,pricing:{prompt:'0.0000001',completion:'0.0000005'},supported_parameters:['structured_outputs']}]}
global.fetch=async (url,init)=>{
 assert.equal(new Headers(init?.headers).get('authorization'),'Bearer mock')
 if(status!==200)return new Response('private error',{status})
 if(String(url).endsWith('/key'))return Response.json({data:{label:'mock'}})
 if(String(url).endsWith('/models')){catalogs++;return Response.json(catalog)}
 assert.equal(String(url),'https://openrouter.ai/api/v1/chat/completions')
 const p=JSON.parse(String(init?.body))
 assert.equal(p.model,models.Economy)
 assert.equal(p.provider.allow_fallbacks,false)
 assert(p.response_format.json_schema.strict)
 posts++
 return Response.json({usage:{cost:0.0001,total_tokens:10},choices:[{finish_reason:'stop',message:{content:JSON.stringify(answer)}}]})
}
await assert.rejects(testModel(),/not configured/)
env.OPENROUTER_API_KEY='mock'
for(status of [401,403,429,500])await assert.rejects(testModel(),/401|403|quota|500/)
status=200
assert.match(await testModel(),/Key verified/)
const cfg={...defaultsAI,routerConsent:true,allowPaid:true}
const unlock=await lease('fixture')
const format=z.strictObject({text:z.string()})
const run=(name:string,opts=cfg)=>generate('fixture',opts,name,format,'fixture',{})
await assert.rejects(run('literal',{...cfg,allowPaid:false}),/paid/)
await assert.rejects(run('ipa',{...cfg,tier:'Free'} as typeof cfg),/unavailable/)
await assert.rejects(run('opera'),/invalid structured/)
for(const [lang,lyrics,ipa] of [['German','Nacht','[naxt]'],['French','nuit','[nɥi]'],['Italian','notte','[ˈnɔt.te]']]){
 const g=guidance(lang,lyrics,[])
 answer={ipa}
 const draft=await generate('fixture',cfg,'ipa',z.strictObject({ipa:z.string()}),g.instructions,g)
 assert(reviewableIPADraft(lyrics,draft.ipa))
 assert(!reviewableIPADraft(lyrics+'\n'+lyrics,draft.ipa))
 assert.equal(inspectDraft(lang,lyrics,draft.ipa).length,1)
}
for(const [target,text] of [['en','night'],['ru','ночь']])for(const task of ['literal','literary'] as const){
 const batch=[{id:'a',original:'Nacht',tokens:['Nacht']}]
 answer={lines:[task==='literal'?{id:'a',words:[{original:'Nacht',meaning:text,grammar:'noun'}]}:{id:'a',poetic:text}]}
 const result=await generate('fixture',cfg,task,schemas[task],'translation',{target,lines:batch})
 alignment(batch,result.lines,task==='literal')
 assert.deepEqual(result,answer)
 assert.throws(()=>alignment(batch,[{id:'b'}],false))
}
for(const task of ['character','dramaturgy','opera']){
 answer={text:'Draft'}
 assert.deepEqual(await run(task),answer)
}
assert.equal(catalogs,1)
const month=database.prepare("SELECT day FROM voce_usage WHERE day LIKE 'budget-%'").get()!.day
database.prepare("UPDATE voce_usage SET tokens=? WHERE day=?").run(cap-1,month)
assert.equal(database.prepare(reserveMonth).run(1,'fixture',month,1).changes,1)
const before=posts
await assert.rejects(run('character'),/monthly budget/)
assert.equal(posts,before)
await unlock()
if(process.argv[2]){
 const data=JSON.parse(readFileSync(process.argv[2],'utf8'))
 for(const t of tiers)console.log(models[t],available(data,t))
}
console.log('Mock transport, auth, schema, cache, language fixtures and budget passed.')
}
check().catch(e=>{console.error(e);process.exitCode=1})
