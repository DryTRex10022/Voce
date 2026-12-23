import {z} from 'zod/v4'
import {guidance,inspectDraft} from './guided-ipa'
import {reviewableIPADraft} from './standard'
import {schemas} from './router-formats'
import {alignment} from './study-checks'
export const caseIds=['de','fr','it','literal','poetic'] as const
export type CaseId=typeof caseIds[number]
export function validationCase(id:CaseId){
 if(id==='de'||id==='fr'||id==='it'){
   const [lang,lyrics]={de:['German','Das ist mein Geld, das ist mein Schatz,\nDie Nacht ist still.'],fr:['French','Paris, là, gai.\nLa nuit tombe.'],it:['Italian','Bella, cara, canto.\nLa notte è bella.']}[id]
   const {instructions,...data}=guidance(lang,lyrics,[])
   const format=z.strictObject({ipa:z.string(),uncertain:z.array(z.strictObject({word:z.string(),reason:z.string()}))})
   return {data,instructions:instructions+' Return JSON with ipa and uncertain. List every word with unresolved lexical or contextual evidence; do not claim dictionary verification. Keep one space-separated IPA token per word for review. Ignore punctuation in IPA. Use the specified reference notation.',format,verify:(raw:unknown)=>{
    const v=format.parse(raw)
    if(!reviewableIPADraft(lyrics,v.ipa))throw Error('Invalid IPA line structure')
    return {lyrics,...v,referenceReview:inspectDraft(lang,lyrics,v.ipa)}
   }}
 }
 const lines=[{id:'one',original:'Die Nacht ist still',tokens:['Die','Nacht','ist','still']},{id:'two',original:'Der Wind singt leise',tokens:['Der','Wind','singt','leise']}]
 if(id==='literal'){
  return {data:{target:'en',lines},instructions:'Translate each token into English in order with grammar. Return one row per supplied id; copy every original token. Use contextual meanings.',format:schemas.literal,verify:(raw:unknown)=>{
   const v=schemas.literal.parse(raw);alignment(lines,v.lines,true);return v
  }}
 }
 const format=z.strictObject({en:schemas.literary,ru:schemas.literary})
 return {data:{languages:['en','ru'],lines},instructions:'Provide poetic translations into English and Russian separately. Preserve imagery and line order without inventing meaning. Return the two language objects with one row per supplied id.',format,verify:(raw:unknown)=>{
  const v=format.parse(raw);alignment(lines,v.en.lines,false);alignment(lines,v.ru.lines,false);return v
 }}
}
