import {build} from 'esbuild'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {PDFDocument} from 'pdf-lib'
// Retired one-use diagnostics must stay unreachable through deployed handlers.
for (const path of ['app/api/enrich/route.ts','lib/mcp-storage.ts','lib/mcp-tools.ts']) {
 assert.doesNotMatch(readFileSync(path,'utf8'), /lunaDiagnostic|runDiagnostic|runValidation|voce-router-luna-diagnostic|voce-validation-|voce-retest-/)
}
const sql=new DatabaseSync(':memory:')
sql.exec(readFileSync('drizzle/0000_daffy_master_mold.sql','utf8'))
const files=new Map()
const env={DB:{prepare(q){const st=sql.prepare(q);return {run:()=>({meta:st.run()}),bind(...args){return {
 run:()=>({meta:st.run(...args)}),all:()=>({results:st.all(...args)}),first:()=>st.get(...args)
}}}}},BUCKET:{
 async put(k,v){files.set(k,await new Response(v).arrayBuffer())},
 get(k){if(files.has(k))return {body:files.get(k),size:files.get(k).byteLength}},
 async delete(keys){for(const k of [keys].flat())files.delete(k)}
}}
let owner=''
globalThis.fixture={env,identity:async()=>owner?{userId:owner}:null}
const result=await build({stdin:{contents:['studio','score','audio','character'].map(n=>'export * as '+n+' from "./app/api/'+n+'/route.ts"').join('\n')+'\nexport {meter} from "./lib/study-openrouter"; export {nextReady} from "./lib/router-review"; export {initial} from "./scripts/fixtures/studio.ts"; export {processStep} from "./lib/study-engine.ts"; export {queueManual as queue,preview} from "./lib/study-model.ts"',resolveDir:process.cwd()},bundle:true,platform:'node',write:false,format:'esm',define:{fetch:'globalThis.fixture.fetch','process.env.NODE_ENV':'"production"'},plugins:[{name:'isolated',setup(b){
 // The model simulation below belongs to test-a. Preserve production authorization logic.
 b.onLoad({filter:/[/\\]mcp\.ts$/},async({path})=>({
   contents:readFileSync(path,'utf8').replace(/const ownerHash = '[a-f0-9]+'/,"const ownerHash = '"+(await import('node:crypto')).createHash('sha256').update('test-a').digest('hex')+"'"),
   loader:'ts',
 }))
 // Exercise the retained enabled code with stubbed fetch, never with a real provider.
 b.onLoad({filter:/[/\\]ai-availability\.ts$/},({path})=>({
   contents:readFileSync(path,'utf8').replace('aiEnabled: boolean = false','aiEnabled: boolean = true'),
   loader:'ts',
 }))
 b.onResolve({filter:/^(cloudflare:workers|@\/app\/chatgpt-auth)$/},a=>({path:a.path,namespace:'fixture'}))
 b.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:'export const env=globalThis.fixture.env,getChatGPTUser=globalThis.fixture.identity'}))
}}]})
const {studio,score,audio,character,initial,queue,meter,nextReady,processStep}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
const req=(body,headers={})=>new Request('https://example.invalid/',{method:'POST',headers:{'x-voce':'studio',...headers},body})
const save=(entry,remove=false)=>studio.POST(req(JSON.stringify({entry,remove})))
const p={...initial[1],id:'fixture',title:'Aria',lyrics:'Sternenlicht',seconds:120}
assert.equal((await studio.GET()).status,401)
assert.equal((await save(p)).status,403)
owner='test-a'
assert.equal((await studio.POST(req('{}',{'sec-fetch-site':'cross-site'}))).status,403)
for(const route of [studio,score,audio,character]){
 for(const body of ['null','{',new FormData()])assert.equal((await route.POST(req(body))).status,400)
}
assert.equal((await save(p,'false')).status,400)
const created=await (await save(p)).json()
assert.equal(created.rev,1)
const race=await Promise.all(['One','Two'].map(title=>save({...created,title})))
assert.deepEqual(race.map(r=>r.status).sort(),[200,409])
const edited=await race.find(r=>r.ok).json()
const doc=await PDFDocument.create();doc.addPage()
const form=new FormData()
form.set('entry',JSON.stringify(edited))
form.set('score',new Blob([await doc.save()],{type:'application/pdf'}),'aria.pdf')
form.set('photo',new Blob(['fake'],{type:'image/png'}),'bad.png')
assert.equal((await score.POST(req(form))).status,400)
const png=await sharp({create:{width:16,height:16,channels:3,background:'black'}}).png().toBuffer()
form.set('photo',new Blob([png],{type:'image/png'}),'ok.png')
const stored=await (await score.POST(req(form))).json()
assert.equal(stored.rev,3)
assert.equal(files.size,2)
assert.equal((await score.POST(req(form))).status,409)
assert.equal(files.size,2)
owner='test-b'
assert.deepEqual(await (await studio.GET()).json(),[])
const getScore=()=>score.GET(new Request('https://example.invalid/?piece=fixture'))
assert.equal((await getScore()).status,404)
owner='test-a'
const pdf=await getScore()
assert.equal(pdf.status,200)
assert.equal(pdf.headers.get('cache-control'),'private, no-store')
assert.equal((await pdf.text()).slice(0,5),'%PDF-')
const image=await score.GET(new Request('https://example.invalid/?piece=fixture&photo'))
assert.equal(image.headers.get('Content-Type'),'image/png')
assert.deepEqual(Buffer.from(await image.arrayBuffer()),png)
const broken=new FormData()
broken.set('entry',JSON.stringify({...p,id:'interrupted'}))
broken.set('score',form.get('score'))
broken.set('photo',form.get('photo'))
const put=env.BUCKET.put
let written=0
env.BUCKET.put=async(...args)=>{if(++written===2)throw Error('fixture outage');return put(...args)}
const failed=await score.POST(req(broken))
assert.equal(failed.status,500)
assert.ok(!(await failed.text()).includes('fixture outage'))
assert.equal(files.size,2)
env.BUCKET.put=put
const translation={...stored,studyText:{'literary-ru':'Свет звёзд'}}
const updated=await (await save(translation)).json()
assert.equal(updated.studyText['literary-ru'],'Свет звёзд')
assert.equal((await save({...updated,hidden:true})).status,200)
assert.equal(files.size,0)
assert.equal((await (await studio.GET()).json())[0].hidden,true)
const recording=new FormData()
const wave=Buffer.alloc(2044)
wave.write('RIFF');wave.writeUInt32LE(2036,4);wave.write('WAVEfmt ',8)
wave.writeUInt32LE(16,16);wave.writeUInt16LE(1,20);wave.writeUInt16LE(1,22)
wave.writeUInt32LE(8000,24);wave.writeUInt32LE(16000,28);wave.writeUInt16LE(2,32);wave.writeUInt16LE(16,34)
wave.write('data',36);wave.writeUInt32LE(2000,40)
recording.append('file',new Blob([wave],{type:'audio/wav'}),'test.wav')
recording.set('clip','{')
assert.equal((await audio.POST(req(recording))).status,400)
recording.set('clip',JSON.stringify({title:'Test',date:'2027-01-03',created:1,notes:'',piece:'',session:''}))
// A rejected insert must not leave the uploaded audio behind.
sql.exec("CREATE TRIGGER reject_clip BEFORE INSERT ON entries WHEN NEW.kind='clip' BEGIN SELECT RAISE(IGNORE); END")
assert.equal((await audio.POST(req(recording))).status,409)
assert.equal(files.size,0)
sql.exec("DROP TRIGGER reject_clip")
const clip=await (await audio.POST(req(recording))).json()
assert.equal(clip.kind,'clip')
assert.equal(clip.pronunciationReference,undefined)
const dictionReference = new FormData()
dictionReference.append('file', new Blob([wave], {type:'audio/wav'}), 'pronunciation.wav')
const refMeta = {title:'Pronunciation reference',date:'2027-01-03',created:2,notes:'',piece:'fixture',session:'',pronunciationReference:true}
dictionReference.set('clip',JSON.stringify({...refMeta,piece:''}))
assert.equal((await audio.POST(req(dictionReference))).status,400)
dictionReference.set('clip',JSON.stringify(refMeta))
const reference = await (await audio.POST(req(dictionReference))).json()
assert.equal(reference.pronunciationReference,true)
assert.equal(reference.piece,'fixture')
assert.deepEqual(Buffer.from(await (await audio.GET(new Request('https://example.invalid/?id='+reference.id))).arrayBuffer()),wave)
assert.equal((await save(reference,true)).status,200)
const track=()=>audio.GET(new Request('https://example.invalid/?id='+clip.id))
assert.deepEqual(Buffer.from(await (await track()).arrayBuffer()),wave)
owner='test-b'
assert.equal((await track()).status,404)
owner='test-a'
assert.equal(files.size,1)
assert.equal((await save(clip,true)).status,200)
assert.equal(files.size,0)
env.OPENROUTER_API_KEY='fixture'
let calls=0,mode='stop'
const samples={'Die Nacht':['diː','naxt'],'La nuit':['la','nɥi'],'La notte':['la','ˈnɔt.te']}
globalThis.fixture.fetch=async(url,options)=>{
 if(url.endsWith('/models'))return Response.json({data:[{id:'openai/gpt-6-luna',pricing:{prompt:'0.0000001',completion:'0.0000005'},supported_parameters:['structured_outputs']}]})
 calls++
 const body=JSON.parse(options.body),name=body.response_format.json_schema.name
 assert.equal(body.provider.allow_fallbacks,false)
 assert.equal(body.model,'openai/gpt-6-luna')
 const {lines,lyrics}=JSON.parse(body.messages[1].content)
 const result=name==='ipa'?[lyrics.split(' ').map((word,i)=>({word,ipa:samples[lyrics][i]}))]:
 lines.map(({id,tokens})=>name==='literal'?{id,words:tokens.map((original,i)=>({original,meaning:i?'ночь':'артикль',grammar:i?'noun':'article'}))}:{id,poetic:'Ночь'})
 return Response.json({model:body.model,usage:{cost:0.0001,total_tokens:10},choices:[{finish_reason:mode,message:{content:JSON.stringify({lines:result})}}]})
}
const profile={...initial[0],ai:{routerConsent:true,allowPaid:true,auto:false,free:true,limit:40,retries:1,profiles:[]}}
let config=await (await save(profile)).json()
assert.equal(config.rev,1)
async function run(id,language,lyrics,tasks){
 const work={...p,id,language,lyrics}
 let row=await (await save({...work,ai:queue(work,'ru',tasks)})).json()
 for(let n=0;n<6&&row.ai?.state==='Queued';n++){
   await processStep(owner,id,row.rev)
   row=(await (await studio.GET()).json()).find(r=>r.id===id)
 }
 console.log(id,row.ai?.state,row.ai?.message,row.drafts?.ipa)
 return row
}
for(const [i,lang] of ['German','French','Italian'].entries()){
 const row=await run('mock'+i,lang,Object.keys(samples)[i],['ipa','literal','literary'])
 assert.ok(row.drafts?.ipa)
 const line=Object.values(row.ai.rows)[0]
 assert.equal(line.literary,'Ночь')
 assert.equal(line.words[1].meaning,'ночь')
}
assert.equal(calls,9)
mode='length'
assert.ok(!(await run('truncated','German','Die Nacht',['ipa'])).drafts?.ipa)
assert.equal(calls,10)
config=await (await save({...config,ai:{...config.ai,routerConsent:false}})).json()
const paused=await run('noconsent','German','Die Nacht',['ipa'])
assert.equal(paused.ai.state,'Paused')
assert.ok(paused.ai.todo.includes('ipa'))
assert.equal(calls,10)
const job={...p,language:'German',ai:queue({...p,language:'German'},'ru',['ipa'])}
assert.equal(nextReady([{...job,ai:{...job.ai,after:500}},job],100),job)
assert.equal(nextReady([{...job,ai:{...job.ai,auto:true}}],100),undefined)
config=await (await save({...config,ai:profile.ai})).json()
sql.prepare("INSERT INTO voce_usage(owner,day,errors) VALUES(?,?,?)").run(owner,'router-validation-v26-de','["old diagnostic"]')
sql.exec("UPDATE voce_usage SET tokens=5000000000 WHERE day LIKE 'budget-%'")
const before=await meter(owner)
assert.ok(!before.errors.includes('old diagnostic'))
const refused=await run('budget','German','Die Nacht',['ipa'])
assert.match(refused.ai.message,/monthly budget/)
assert.equal((await meter(owner)).n,before.n)
assert.equal(calls,10)
assert.equal(sql.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
console.log('Route checks passed')
