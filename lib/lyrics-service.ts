import { aiEnabled, aiDisabledMessage } from './ai-availability'
import { db, loadAll } from './server'
import { initial, readEntries } from './studio'
import { speechLanguage } from './diction'
import { selectTier } from './router-policy'
import { findLyrics, lease, StudyIssue } from './study-openrouter'
import { wiki } from './study-sources'
import { archivePage, archiveText, metadata, singlePoem, wikiTitle, type Hints, type LyricsReport } from './lyrics-search'

export async function lyricsAction(owner:string,id:string,revision:number,hints:Hints,options:{importText:boolean,rights:boolean,missingOnly:boolean,source?:string}){
  if (!aiEnabled) throw new StudyIssue(aiDisabledMessage)
  const entries=new Map(initial.map(r=>[r.kind+'/'+r.id,r]))
  for(const row of await loadAll(owner))entries.set(row.kind+'/'+row.id,row)
  const data=readEntries([...entries.values()])
  const p=data.pieces.find(item=>item.id===id)
  if(!p||p.rev!==revision)throw new StudyIssue('Piece changed. Refresh before searching.')
  if(options.missingOnly&&p.lyrics?.trim())throw new StudyIssue('Skipped — lyrics already exist.')
  const cfg=data.profile.ai
  if(!cfg?.routerConsent)throw new StudyIssue('Enable OpenRouter processing in AI Settings first.')
  const identity=metadata(p,hints)
  if(!identity.language.trim()||!identity.composer.trim())throw new StudyIssue('Add a composer and original language before searching.')
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([1,selectTier(cfg,'identify'),identity])))
  const key=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')
  const unlock=await lease(owner)
  if(!unlock)throw new StudyIssue('Studio busy. Try again shortly.')
  try{
    const database=db()
    await database.prepare('CREATE TABLE IF NOT EXISTS voce_lyrics_cache(owner TEXT, fingerprint TEXT, result TEXT NOT NULL, expires INTEGER NOT NULL, PRIMARY KEY(owner,fingerprint))').run()
    const hit=await database.prepare('SELECT result FROM voce_lyrics_cache WHERE owner=? AND fingerprint=? AND expires>?').bind(owner,key,Date.now()).first<{result:string}>()
    if(options.importText){
      if(!hit||!options.rights)throw new StudyIssue('Review the source and confirm permission first.')
      const report=JSON.parse(hit.result) as LyricsReport
      const title=wikiTitle(report,p.language)
      const archive=archivePage(report)
      if((!title&&!archive)||options.source!==report.url)throw new StudyIssue('The source could not be verified. Use manual entry.')
      if(archive){
        const res=await fetch(archive,{redirect:'error',signal:AbortSignal.timeout(9000),headers:{Accept:'text/html'}})
        const mime=res.headers.get('content-type')||''
        if(!res.ok||!res.body||!/^text\/html/i.test(mime)||(/charset=/i.test(mime)&&!/charset=["']?utf-8/i.test(mime)))
          throw new StudyIssue('Unsupported archive format. Enter the text manually.')
        const reader=res.body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true})
        let html='',size=0
        for(;;){
          const {value,done}=await reader.read()
          if(done)break
          size+=value.length
          if(size>1500000){
            await reader.cancel()
            throw new StudyIssue('Archive too large to validate. Enter the text manually.')
          }
          html+=decoder.decode(value,{stream:true})
        }
        return {text:archiveText(html+decoder.decode()),url:archive}
      }
      const page=(await wiki(speechLanguage(p.language),{titles:title,prop:'revisions',rvprop:'content|ids',rvslots:'main'})).pages?.[0]
      const revision=page?.revisions?.[0]
      if(!revision?.slots?.main?.content||!revision.revid||page?.ns!==0||page.title!==title)
        throw new StudyIssue('No exact original revision. Use the source link and manual entry.')
      return {text:singlePoem(revision.slots.main.content),url:report.url+'?oldid='+revision.revid}
    }
    if(hit)return {report:JSON.parse(hit.result) as LyricsReport,cached:true}
    if(!cfg.allowPaid)throw new StudyIssue('Allow paid requests in AI Settings before web search.')
    const report=await findLyrics(owner,cfg,identity)
    await database.prepare('INSERT OR REPLACE INTO voce_lyrics_cache(owner,fingerprint,result,expires) VALUES(?,?,?,?)').bind(owner,key,JSON.stringify(report),Date.now()+30*86400000).run()
    return {report,cached:false}
  }finally{await unlock()}
}
