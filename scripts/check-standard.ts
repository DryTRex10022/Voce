import assert from 'node:assert/strict'
import {transcribe,generateStandard} from '../lib/standard-engine'
import {route,valid,display,reviewableIPADraft,type Entry} from '../lib/standard'
import examples from '../lib/standards/examples.json'
import {readEntries,recordSchema} from '../lib/studio'
import { initial } from './fixtures/studio'
import {archiveChanges} from '../lib/diction'
import {profileFor,dictionary,preview} from '../lib/study-model'
const one=(lang:string,input:string)=>transcribe(lang,input).lines[0].ipa
assert.equal(one('Deutsch','Xyzabc'),null)
assert.equal(one('de-DE','ich Bach'), '[ɪç bax]')
assert.equal(one('German','Stein'),'[ʃtaɪ̯n]')
assert.equal(one('French','Paris'),'[pa.ɾi]')
assert.equal(one('français','champ'),'[ʃɑ̃]'.normalize())
assert.equal(one('Italian','cara'),'[ˈkaː.ɾa]')
assert.equal(one('it','bella'),'[ˈbɛl.la]')
for(const [lang,w] of [['de','Träume'],['fr','que'],['fr','les amis'],['it','mai'],['it','babbo'],['it','un zero']])assert.equal(one(lang,w),null)
const correction:Entry={lang:'de',word:'ich',context:'ich Bach',kind:'personal',date:'2026-12-14',version:'1.0',ipa:'ɪç',citation:''}
assert.equal(transcribe('German','ich Bach',[correction]).lines[0].segments[0].label,'manual_approved')
assert.notEqual(transcribe('German','ich',[correction]).lines[0].segments[0].label,'manual_approved')
assert.equal(transcribe('de','unbekannt',[{...correction,word:'unbekannt',context:'',kind:'Duden'}]).lines[0].ipa,null)
assert.equal(route('English'),undefined)
let count=0,review=0
for(const [k,words] of Object.entries(examples)){
 const lang=route(k==='sample'?'German':k)!
 assert(!valid(lang,'\uf04f'))
 for(const w of Object.keys(words)){
 const line=transcribe(lang,w).lines[0]
 if(line.ipa)assert(reviewableIPADraft(w,line.ipa))
 if(!line.ipa)review++
 else count++
 for(const s of line.segments){
 assert.notEqual(s.label,'dictionary_verified')
 if(s.ipa)assert(valid(lang,s.ipa))
 else assert(s.reason)
 }
 }
}
assert.equal(count+review,Object.values(examples).reduce((n,rows)=>n+Object.keys(rows).length,0))
assert.equal(one('de','Ach Gott, wie graust mir vor dem Tod'), '[ax ɡɔt vi: ɡraʊ̯st mi:ɐ̯ fo:ɐ̯ de:m to:t]'.normalize())
assert(reviewableIPADraft('ich\n\nBach','[ɪç]\n\n[bax]'))
assert(!reviewableIPADraft('ich\nBach','[ɪç]'))
assert(!reviewableIPADraft('ich','⟨ich ?⟩'))
assert.equal(display('de','ˈfaː.tɐ'),"'fa:tɐ")
const data=readEntries(initial)
for(const language of ['German','French','Italian']){
 const p={...data.pieces[0],language,lyrics:'ich\n\nParis\ncara',ipa:'manual',studyText:{'literal-ru':'original'}}
 generateStandard(p)
 assert.equal(preview(p).ipa,'manual')
 assert.equal(profileFor(p,data),undefined)
 assert.deepEqual(dictionary(data,p,'ich'),[])
 const changed=archiveChanges(p,{...p,ipa:'edited'})
 assert.equal(changed.revisions?.[0].text,'manual')
 assert.equal(changed.studyText?.['literal-ru'],'original')
 assert(recordSchema.safeParse(changed).success)
}
console.log(count,'resolved examples,',review,'held for review. Routing, evidence, corrections, versioning and isolation passed.')


import {localDraft,inspectDraft} from '../lib/guided-ipa'
assert.equal(localDraft('German','ich Bach',[correction]),'[ɪç bax]')
assert.match(inspectDraft('German','ich Bach','[ix bax]',[correction])[0][0].reason,/correction/)
assert.equal(localDraft('German','\nSchnee\n\n'),'\n[ʃne:]\n\n')
assert(!reviewableIPADraft('\nich','[ɪç]'))
assert.equal(count,322)
assert.equal(review,5)
assert(reviewableIPADraft('singen','[zɪŋən]'))
