import examples from './standards/examples.json'
import {display,valid,standards,route,type Entry,type Result} from './standard'
import type {Piece} from './studio'
type Segment=Result['lines'][number]['segments'][number]
const key=(s:string)=>s.normalize().trim().replace(/[.,;:!?]+$/u,'').replace(/\s+/g,' ')
const samples=Object.entries(examples.sample)
const tokenize=(s:string)=>s.normalize().match(/[\p{L}\p{M}]+(?:['’\-][\p{L}\p{M}]+)*/gu)||[]
function sampleParts(s:string){
 return s.replace(/([̯̩]) +(?=(?:s|f|t|st|m)(?: |$)|sɡ)/g,'$1').replace('aŋst ʃva','aŋstʃva').replace(/[,;!?]/g,'').replace(/[‘’]/g,"'").trim().split(/\s+/)
}
const sampleWords=new Map<string,Map<string,number>>()
for(const [line,[page,ipa]] of samples){
 const words=tokenize(line), parts=sampleParts(String(ipa))
 if(words.length!==parts.length)continue
 words.forEach((word,i)=>{const entry=sampleWords.get(word)||new Map<string,number>();entry.set(display('de',parts[i]),Number(page));sampleWords.set(word,entry)})
}
export function transcribe(language:string,input:string,entries:Entry[]=[]):Result{
 const lang=route(language)
 if(!lang)throw Error('Unsupported language')
 const de=lang==='de'
 const chart=standards[lang].sources[de?1:0].file
 const rows=Object.entries(examples[lang])
 const lines=input.split(/\r?\n/).map(line=>{
 const words=tokenize(line)
 const sample=de?samples.find(([s])=>key(s)===key(line)):undefined
 const corrections=entries.filter(e=>e.lang===lang&&e.version==='1.0'&&e.kind==='personal'&&key(e.context)===key(line))
 const parts=sample?sampleParts(String(sample[1][1])):[]
 const segments=words.map((original,i):Segment=>{
 const w=original.normalize()
 const matches=rows.filter(([t])=>t===w||(!de&&t.toLowerCase()===w.toLowerCase()))
 const manual=corrections.filter(e=>e.word.normalize()===w)
 const verified=entries.filter(e=>de&&e.lang==='de'&&e.kind==='Duden'&&e.word.normalize()===w&&e.citation.trim()&&(!e.context||key(e.context)===key(line)))
 const review=(reason:string,source='',raw=''):Segment=>({original,ipa:null,label:'needs_review',source,raw,reason})
 const make=(raw:string,source:string,label:Segment['label'],reason=''):Segment=>{
 const ipa=display(lang,raw)
 if(!valid(lang,ipa))return review('Check notation against the standard.',source,raw)
 return {original,ipa,raw,source,label,reason}
 }
 if(manual.length){
 if(new Set(manual.map(e=>e.ipa)).size>1||words.filter(x=>x===original).length>1)return review('Ambiguous personal correction.')
 return make(manual[0].ipa,'Personal correction · '+manual[0].date,'manual_approved')
 }
 const hit=matches[0]?.[1]
 const attested=de?sampleWords.get(w):undefined
 const unique=attested?.size===1?[...attested.entries()][0]:undefined
 const exactLine=!!sample&&parts.length===words.length
 const ref=exactLine?parts[i]:unique?unique[0]:hit?String(hit[1]):''
 const source=exactLine&&sample?'Ideal german ipa.pdf · p. '+sample[1][0]:unique?'Ideal german ipa.pdf · p. '+unique[1]:hit?chart+' · p. '+hit[0]:''
 if(verified.length){
 const e=verified[0]
 if(new Set(verified.map(v=>v.ipa)).size>1||ref&&display(lang,ref)!==display(lang,e.ipa))return review('Conflict with '+source+' ['+ref+']. Compare manually.','Duden · '+e.citation,e.ipa)
 return make(e.ipa,'Duden · owner checked · '+e.citation,'dictionary_verified')
 }
 if(!exactLine&&attested&&attested.size>1)return review('Conflicting personal examples. Review the current context.','Ideal german ipa.pdf')
 if(!ref||matches.length>1)return review(de?'No verified lexical match. Check Duden or add a contextual correction.':'No unambiguous reference. Check the word and its context.')
 if(de&&/eu|äu|ig$/i.test(w)&&!exactLine&&!unique)return review('German lexical verification required.',source,ref)
 const next=words[i+1]||''
 if(lang==='fr'&&(/^(?:[aeiouyhàâéèêëîïôùûüœ])/i.test(next)||/ent$/i.test(w)||/e$/i.test(w)&&words.length>1))return review('Check liaison, grammatical ending or sung schwa.',source,ref)
 if(lang==='it'&&i&&/^(?:r|z|sc|gn|gli)/i.test(w)&&/[aeiouàèéìòù]$/i.test(words[i-1]))return review('Check doubling or r at the word boundary.',source,ref)
 return make(ref,source,unique&&!exactLine||display(lang,ref)!==ref.normalize()?'rule_derived':'exact_reference_match',de?(unique&&!exactLine?'Attested in another line; review context. Duden unverified.':'Duden unverified.'):'')
 })
 return {segments,ipa:!line.trim()?'':segments.length&&segments.every(s=>s.ipa)?'['+segments.map(s=>s.ipa).join(' ')+']':null}
 })
 return {lang,version:'1.0',input,date:new Date().toISOString(),lines,approved:false}
}
export function generateStandard(p:Piece,entries?:Entry[]){
 if(!p.lyrics?.trim()||!route(p.language))return
 p.standard=transcribe(p.language,p.lyrics,entries)
}

