import assert from 'node:assert/strict'
import {normalizeDraft} from '../lib/ipa-draft'
import {eligibleJob,manualTask} from '../lib/router-review'
const raw={lines:[[{word:'Die',ipa:'diː'},{word:'Nacht',ipa:'naxt'}],[],[{word:'ist',ipa:'ɪst'},{word:'still',ipa:'ʃtɪl'}]]}
const lyrics='Die Nacht,\n\nist still.'
const result=normalizeDraft('German',lyrics,raw)
assert.equal(result.ipa,'[di: naxt,]\n\n[ɪst ʃtɪl.]')
assert.equal(result.normalization[0].to,'di:')
assert(result.referenceReview.flat().find(x=>x.word==='Nacht')?.status==='Unverified pronunciation')
assert.throws(()=>normalizeDraft('German',lyrics,{lines:[raw.lines[0]]}))
assert.throws(()=>normalizeDraft('German',lyrics,{lines:[[{word:'wrong',ipa:'di:'}],[],raw.lines[2]]}))
const correction={lang:'de',word:'Nacht',context:'Die Nacht,',ipa:'naxt',version:'1.0',kind:'personal',date:'2026-01-01',citation:'fixture'}
const c=normalizeDraft('German',lyrics,{lines:[[{word:'Die',ipa:'di:'},{word:'Nacht',ipa:'naçt'}],[],raw.lines[2]]},[correction] as never)
assert(c.normalization.some(x=>x.reason==='Approved correction retained'))
assert(c.ipa.includes('naxt'))
assert(manualTask('literal')&&manualTask('literary')&&!manualTask('opera'))
assert(!eligibleJob({state:'Queued',auto:true,manualRelease:28,todo:['literal']}))
assert(!eligibleJob({state:'Queued',todo:['literal']}))
assert(eligibleJob({state:'Queued',auto:false,manualRelease:28,todo:['literal','validate']}))
// Exact payload from the Italian retest. No additional inference required.
const it=normalizeDraft('Italian','Bella, cara, canto.\nLa notte è bella.',{lines:[[{word:'Bella,',ipa:'ˈbɛl.la'},{word:'cara,',ipa:'ˈkaː.ɾa'},{word:'canto.',ipa:'ˈkan.to'}],[{word:'La',ipa:'la'},{word:'notte',ipa:'ˈnɔt.te'},{word:'è',ipa:'ˈɛː'},{word:'bella.',ipa:'ˈbɛl.la'}]]})
assert.equal(it.ipa,'[ˈbɛl.la, ˈkaː.ɾa, ˈkan.to.]\n[la ˈnɔt.te ɛ ˈbɛl.la.]')
assert.equal(it.referenceReview[1][3].status,'Reference-guided transcription')
assert.throws(()=>normalizeDraft('Italian','Bella.',{lines:[[{word:'Bella!',ipa:'ˈbɛl.la'}]]}))
console.log('IPA normalization, alignment, punctuation, uncertain words, manual corrections and explicit job gate passed.')
