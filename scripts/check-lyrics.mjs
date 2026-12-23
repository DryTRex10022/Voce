import {build} from 'esbuild'
import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('drizzle/0000_daffy_master_mold.sql','utf8'))
const env={OPENROUTER_API_KEY:'fake',DB:{prepare(q){
 const st=db.prepare(q)
 return {run:()=>st.run(),bind(...args){return {first:()=>st.get(...args),all:()=>({results:st.all(...args)}),run:()=>({meta:st.run(...args)})}}}
}}}
const url='https://de.wikisource.org/wiki/Abend'
const report={url,author:'Poet',edition:'1880',match:true,language:'German',complete:true,evidence:'Same work and setting',rightsNote:'Review this edition'}
const body={usage:{cost:.006,total_tokens:2500,server_tool_use_details:{web_search_requests:1,tool_calls_executed:2}},choices:[{finish_reason:'stop',message:{content:JSON.stringify(report),annotations:[{type:'url_citation',url_citation:{url,title:'Abend'}}]}}]}
const lyrics='Abend, schön!\nEin Lied.\n\nÖffne dich!'
let paid=0,reads=0
globalThis.mockLyrics={env,fetch:async(u,opts)=>{
 if(u.endsWith('/models'))return Response.json({data:[{id:'openai/gpt-6-luna',pricing:{prompt:'0.0000001',completion:'0.0000005'},supported_parameters:['structured_outputs']}]})
 if(u.startsWith('https://de.wikisource.org/w/api.php?')){
   reads++
   return Response.json({query:{pages:[{ns:0,title:'Abend',revisions:[{revid:99,slots:{main:{content:'<poem>'+lyrics+'</poem>'}}}]}]}})
 }
 assert.equal(u,'https://openrouter.ai/api/v1/chat/completions')
 const p=JSON.parse(opts.body)
 assert.equal(p.model,'openai/gpt-6-luna')
 assert.equal(p.provider.allow_fallbacks,false)
 assert.deepEqual(p.tools.map(t=>t.type),['openrouter:web_search','openrouter:web_fetch'])
 assert.equal(p.max_tool_calls,2)
 assert.equal(p.tools[0].parameters.max_uses,1)
 assert.equal(p.tools[1].parameters.engine,'openrouter')
 assert(!opts.body.includes('PRIVATE'))
 paid++
 return Response.json(body)
}}
const result=await build({stdin:{contents:'export * from "./lib/lyrics-service"; export * from "./lib/lyrics-search";export {meter} from "./lib/study-openrouter";export {initial} from "./scripts/fixtures/studio"',resolveDir:process.cwd()},bundle:true,platform:'node',write:false,format:'esm',define:{fetch:'globalThis.mockLyrics.fetch'},plugins:[{name:'fixture',setup(b){
 b.onLoad({filter:/[/\\]ai-availability\.ts$/},({path})=>({contents:readFileSync(path,'utf8').replace('aiEnabled: boolean = false','aiEnabled: boolean = true'),loader:'ts'})) // mocked provider only
 b.onResolve({filter:/^(cloudflare:workers|@\/app\/chatgpt-auth)$/},a=>({path:a.path,namespace:'mock'}))
 b.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:'export const env=globalThis.mockLyrics.env, getChatGPTUser=async()=>null'}))
}}]})
const {archiveText,archivePage,initial,lyricsAction,meter,singlePoem,lyricsReport,webHold}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
const profile={...initial[0],ai:{tier:'Economy',routerConsent:true,allowPaid:true,limit:40,auto:false,profiles:[],retries:1,free:true}}
const piece={...initial[1],id:'song',title:'Abend',composer:'Composer',language:'German',notes:'PRIVATE',lyrics:''}
const write=(owner,r)=>db.prepare('INSERT OR REPLACE INTO entries(owner,kind,id,content,rev) VALUES(?,?,?,?,?)').run(owner,r.kind,r.id,JSON.stringify(r),1)
for(const owner of ['first','other']){write(owner,profile);write(owner,piece)}
const hints={poet:'Poet',catalogue:'Op. 2',edition:'1880'}
const call=(options={},owner='first',rev=1)=>lyricsAction(owner,'song',rev,hints,{missingOnly:true,rights:false,importText:false,...options})
assert.equal(archiveText('<div><pre>'+lyrics+'</pre></div>'),lyrics)
assert.equal(archiveText('<div class="poem">À<br>ô</div>'),'À\nô')
assert.throws(()=>archiveText('<pre>One</pre><pre>Two</pre>'))
assert.throws(()=>archiveText('<pre>One<sup>2</sup></pre>'))
assert.equal(archivePage({url:'https://evil.example/lyrics.html',matches:true}),'')
assert.throws(()=>singlePoem('<poem>X</poem><poem>Y</poem>'))
assert.throws(()=>singlePoem('<poem>{{edition}}</poem>'))
assert.throws(()=>singlePoem('<poem>'+'A'.repeat(18001)+'</poem>'))
assert.equal(lyricsReport(body,{language:'French'}).matches,false)
assert.equal(lyricsReport(body,{language:'German',edition:'1900'}).matches,false)
const forged=structuredClone(body)
forged.choices[0].message.content=JSON.stringify({...report,url:'https://de.wikisource.org/wiki/Fake'})
assert.equal(lyricsReport(forged,{language:'German'}).matches,false)
assert.equal((await call()).report.matches,true)
assert.equal((await call()).cached,true)
assert.equal(paid,1)
assert.equal((await meter('first')).monthly,.006)
await assert.rejects(call({importText:true,source:url}),/permission/)
assert.equal(reads,0)
const draft=await call({importText:true,rights:true,source:url})
assert.equal(draft.text,lyrics)
assert.equal(draft.url,url+'?oldid=99')
assert.equal((await call({},'other')).cached,false)
assert.equal(paid,2)
await assert.rejects(call({},'first',2),/changed/)
write('first',{...piece,lyrics:'Saved'})
await assert.rejects(call(),/already exist/)
write('first',{...piece,title:'Uncached'})
write('first',{...profile,ai:{...profile.ai,allowPaid:false}})
await assert.rejects(call(),/Allow paid/)
write('first',profile)
db.exec("UPDATE voce_usage SET tokens=4999999999 WHERE day LIKE 'budget-%'")
await assert.rejects(call(),/monthly budget/)
assert.equal(paid,2)
assert(webHold('Free',100,1600)>=5000000)
console.log('Mock search, citation and edition checks, permission, line fidelity, caching, owner isolation, paid consent and budget passed.')
