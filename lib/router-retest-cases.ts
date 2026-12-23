import {ipaRequest,normalizeDraft,draftFormat} from './ipa-draft'
export const retestIds=['de','fr','it'] as const
export type RetestId=typeof retestIds[number]
export function retestCase(id:RetestId){
 const [language,lyrics]={de:['German','Das ist mein Geld, das ist mein Schatz,\nDie Nacht ist still.'],fr:['French','Paris, là, gai.\nLa nuit tombe.'],it:['Italian','Bella, cara, canto.\nLa notte è bella.']}[id]
 return {...ipaRequest(language,lyrics),format:draftFormat,verify:(raw:unknown)=>normalizeDraft(language,lyrics,raw)}
}
