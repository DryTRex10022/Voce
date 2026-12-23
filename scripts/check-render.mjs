import { build } from 'esbuild'
import { createRequire } from 'node:module'
const source = await build({
  stdin: {
    resolveDir: process.cwd(),
    loader: 'tsx',
    contents: `
import {renderToStaticMarkup as render} from 'react-dom/server'
import {Context} from './app/context'
import {Language} from './app/locale'
import {Dashboard} from './app/overview'
import {Repertoire,Journal,Planner,Progress} from './app/sections'
import {Career} from './app/career'
import {Academy} from './app/academy'
import {OperaLab,OperaDetail} from './app/opera-lab'
import {Editor} from './app/editor'
import {operas} from './lib/opera'
import {readEntries} from './lib/studio'
import { initial } from './scripts/fixtures/studio'
import assert from 'node:assert/strict'
const data=readEntries(initial)
const wrap=(child,lang='en',owner=true)=>render(<Language.Provider value={lang}><Context.Provider value={{data,now:'2026-12-01',owner,ready:true}}>{child}</Context.Provider></Language.Provider>)
for(const lang of ['en','ru','de']){
 for(const page of [<Dashboard/>,<OperaLab/>,<Repertoire/>,<Journal/>,<Academy/>,<Career/>,<Planner/>,<Progress/>]){
 assert.ok(wrap(page,lang).length>300)
 }
 for(const o of operas){
 const page=wrap(<OperaDetail id={o.id}/>,lang)
 assert.ok(page.includes('opera-name')&&page.includes('op-tabs')&&!page.includes('role-strip')&&!page.includes('triptych'))
 }
}
assert.match(wrap(<Editor/>),/Generate draft/)
assert.doesNotMatch(wrap(<Editor/>,'en',false),/Generate draft/)
assert.match(wrap(<Editor manager/>),/Dry run/)
console.log('PASS React static rendering for 8 sections and 30 opera overviews in EN, RU and DE, and owner editor visibility')
`,
  },
  write: false,
  bundle: true,
  jsx: 'automatic',
  minify: false,
  platform: 'node',
  format: 'cjs',
  packages: 'external',
  loader: { '.css': 'empty' },
  plugins: [
    {
      name: 'files',
      setup(b) {
        b.onResolve({ filter: /\?url$/ }, (args) => ({ path: args.path, namespace: 'stub' }))
        b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export default ""' }))
      },
    },
  ],
})
new Function('require', source.outputFiles[0].text)(createRequire(import.meta.url))
