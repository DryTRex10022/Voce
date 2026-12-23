import assert from 'node:assert/strict'
import { build } from 'esbuild'

let calls = 0
let envReads = 0
let owner = 'local-studio'
globalThis.aiOffFixture = {
  identity: async () => ({userId:owner}),
  env: new Proxy({}, {get() { envReads++; throw Error('Disabled paths must not access the provider or data store') }}),
  fetch: async () => { calls++; throw Error('Disabled paths must never make a network request') },
}
const result = await build({
  stdin: {contents: `
    export {POST} from './app/api/enrich/route.ts'
    export {processStep} from './lib/study-engine.ts'
    export {testModel} from './lib/study-openrouter.ts'
    export {lyricsAction} from './lib/lyrics-service.ts'
    export {studyActionAvailable, aiEnabled} from './lib/ai-availability.ts'
  `,resolveDir:process.cwd()},
  bundle:true,platform:'node',write:false,format:'esm',
  define:{ fetch:'globalThis.aiOffFixture.fetch', 'process.env.NODE_ENV':'"development"' },
  plugins:[{name:'offline',setup(b) {
    b.onResolve({filter:/^(cloudflare:workers|@\/app\/chatgpt-auth)$/},a=>({path:a.path,namespace:'fixture'}))
    b.onLoad({filter:/.*/,namespace:'fixture'},()=>({
      contents:'export const env=globalThis.aiOffFixture.env,getChatGPTUser=globalThis.aiOffFixture.identity',
    }))
  }}],
})
const {POST,processStep,testModel,lyricsAction,studyActionAvailable,aiEnabled} = await import(
  'data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64')
)
if (aiEnabled) {
  console.log('The disabled-release test only applies when AI is off.')
} else {
  const call = (action,headers={}) => POST(new Request('https://example.invalid/api/enrich',{
    method:'POST',headers:{'x-voce':'studio',...headers},body:JSON.stringify({action}),
  }))
  for (const action of ['test','meter','step','reading','lyricsSearch','lyricsImport']) {
    assert.equal(studyActionAvailable(action),false)
    const result = await call(action)
    assert.equal(result.status,403)
    assert.match(await result.text(),/Private owner access required/)
  }
  assert.ok(['search','source'].every(studyActionAvailable))
  assert.equal((await call('source')).status,403)
  const crossSite = await call('test',{'sec-fetch-site':'cross-site'})
  assert.equal(crossSite.status,403)
  assert.match(await crossSite.text(),/Private owner access required/)
  owner = 'wrong-owner'
  assert.match(await (await call('test')).text(),/Private owner access required/)
  assert.deepEqual(await processStep('local-studio','queued-fixture',1),{wait:true})
  await assert.rejects(testModel(),/turned off/)
  await assert.rejects(lyricsAction('local-studio','fixture',1,{},{}),/turned off/)
  assert.equal(calls,0)
  assert.equal(envReads,0)
  console.log('AI-off route, queued work, provider and lyrics requests blocked before any network or storage access; direct source tools remain available.')
}
