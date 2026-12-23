import { StudyIssue } from './study-checks'
import { z } from 'zod/v4'
export const tiers=['Economy','Professional','Advanced','Free'] as const
export type Tier=typeof tiers[number]
export const jobs=['identify','literal','literary','ipa','context','opera','character','dramaturgy'] as const
export const models={
 Economy:'openai/gpt-6-luna',Professional:'openai/gpt-6.2-sol',Advanced:'openai/gpt-6.3-astra',Free:'openai/gpt-oss-120b:free'
}
// USD per million tokens, including a separate upper bound for cache writes.
export const rates={Economy:[0.1,0.5,0.125],Professional:[2,10,2.5],Advanced:[8,40,10],Free:[0,0,0]}
export function estimate(t:Tier,input=1000,output=500){return (input*rates[t][0]+output*rates[t][1])/1e6}
export const tierSchema=z.enum(tiers)
export function selectTier(cfg:{tier?:Tier,byTask?:Partial<Record<string,Tier>>},name:string){
 return tierSchema.parse(cfg.byTask?.[z.enum(jobs).parse(name)]??cfg.tier??'Economy')
}
export function routing(t:Tier){
 const [prompt,completion]=rates[t]
 return {allow_fallbacks:false,require_parameters:true,ignore:['Groq'],max_price:{prompt,completion,request:0}}
}
const price=z.string().regex(/^\d+(\.\d+)?$/).transform(Number)
const listing=z.object({id:z.string(),pricing:z.object({prompt:price,completion:price,request:price.optional(),input_cache_write:price.optional(),input_cache_read:price.optional()}),supported_parameters:z.array(z.string())})
export function available(body:unknown,t:Tier){
 const catalog=z.object({data:z.array(z.unknown())}).safeParse(body)
 const [p,c,w]=rates[t]
 return catalog.success&&catalog.data.data.some(row=>{
 const m=listing.safeParse(row)
 if(!m.success||m.data.id!==models[t]||!m.data.supported_parameters.includes('structured_outputs'))return false
 const a=m.data.pricing
 return a.prompt<=p/1e6&&a.completion<=c/1e6&&!a.request&&(a.input_cache_write||0)<=w/1e6&&(a.input_cache_read||0)<=p/1e6
 })
}
export const cap=5_000_000_000
export const reserveMonth="UPDATE voce_usage SET tokens=tokens+?,n=n+1 WHERE owner=? AND day=? AND tokens+?<=5000000000"
export function hold(t:Tier,bytes:number,max:number){
 if(bytes>96000)throw new StudyIssue('Split the text into shorter sections.')
 return Math.ceil(((bytes+4096)*rates[t][2]+max*rates[t][1])*1000)
}
export function authHeader(key:string){
 if(!key.trim()||/\s/.test(key.trim()))throw new StudyIssue('Missing or invalid protected OpenRouter secret.')
 return 'Bearer '+key.trim()
}
export function cachedCatalog(){
 let saved:{until:number,value:unknown}|undefined
 return async (get:()=>Promise<unknown>,fresh=false)=>{
 if(!fresh&&saved&&saved.until>Date.now())return saved.value
 const value=await get()
 if(!z.object({data:z.array(z.unknown())}).safeParse(value).success)throw new StudyIssue('Invalid OpenRouter catalogue.')
 saved={until:Date.now()+60000,value}
 return value
 }
}
export function unpack<T extends z.ZodType>(format:T,body:unknown):z.output<T>{
 const parsed=z.object({choices:z.array(z.object({finish_reason:z.literal('stop'),message:z.object({content:z.string()})})).min(1)}).safeParse(body)
 if(parsed.success)try{return format.parse(JSON.parse(parsed.data.choices[0].message.content)) as z.output<T>}catch{}
 throw new StudyIssue('Incomplete or invalid structured response. Review before retrying.')
}
