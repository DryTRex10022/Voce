'use client'
import {useEffect,useRef,useState} from 'react'
import {useStudio} from './context'
import type {Piece} from '@/lib/studio'
import {archiveChanges} from '@/lib/diction'
import {emptyAI} from '@/lib/study-model'
import {archivePage,wikiTitle,type Hints,type LyricsReport} from '@/lib/lyrics-search'
import {selectTier} from '@/lib/router-policy'

type Result={piece:Piece,hints:Hints,report?:LyricsReport,cached?:boolean,error?:string}
async function request(action:'lyricsSearch'|'lyricsImport',p:Piece,hints:Hints,missingOnly:boolean,signal?:AbortSignal,source?:string){
  const res=await fetch('/api/enrich',{method:'POST',headers:{'Content-Type':'application/json','x-voce':'studio'},signal,
    body:JSON.stringify({action,piece:p.id,revision:p.rev,hints,missingOnly,source,rights:action==='lyricsImport'})})
  const body=await res.json().catch(()=>null) as {message?:string,report?:LyricsReport,cached?:boolean,text?:string,url?:string}|null
  if(!res.ok||!body)throw Error(body?.message||'Could not read the response. No text was saved.')
  if(action==='lyricsImport'&&(!body.text||!body.url))throw Error('Missing source revision. Use manual entry.')
  if(action==='lyricsSearch'&&!body.report?.links?.length)throw Error('No cited sources found.')
  return body
}

function Draft({result,batch}:{result:Result,batch:boolean}){
  const {data,save,busy}=useStudio()
  const {piece:p,report:r,hints}=result
  const [text,write]=useState(''),[permission,allow]=useState(''),[approved,confirm]=useState(false)
  const [url,link]=useState(r?.url||''),[edition,edit]=useState(r?.edition||hints.edition)
  const [status,tell]=useState(''),[loading,wait]=useState(false),[saved,done]=useState(false)
  const stale=data.pieces.find(x=>x.id===p.id)?.rev!==p.rev
  const author=hints.poet||p.ai?.work?.author||(url.split('?oldid=')[0]===r?.url?r?.author:'')||''
  const a=p.ai||emptyAI(data.profile.translation)
  async function load(){
    wait(true)
    try{
      const response=await request('lyricsImport',p,hints,batch,undefined,r?.url)
      write(response.text!);link(response.url!);confirm(false);tell('Check every line, stanza, cut and repetition against your score.')
    }catch(e){tell((e as Error).message)}finally{wait(false)}
  }
  async function store(){
    if(!approved||!permission||!text.trim()||stale||loading||busy)return
    if(p.lyrics?.trim()&&p.lyrics!==text&&!window.confirm('Replace the original and archive the previous version? Review existing IPA and translations for alignment.'))return
    const source={url,title:p.title.slice(0,300),author,edition,composer:p.composer,rights:permission,when:new Date().toISOString(),verified:true}
    wait(true)
    try{
      const next=archiveChanges(p,{...p,lyrics:text,ai:{...a,source}})
      if(await save(next))done(true)
      else tell('Unable to save. Keep your draft and refresh the piece.')
    }finally{wait(false)}
  }
  return <details className="dict-fold" open={!batch}>
    <summary>{p.title} · {saved?'Saved':result.error?'Needs review':r?.matches?'Candidate match':'Source review'}{result.cached?' · Cached':''}</summary>
    {saved?<p>Saved to Text &amp; Diction. IPA and translations remain unchanged.</p>:<div className="study-stack">
      <small>{[p.composer,p.work,p.role,p.language].filter(Boolean).join(' · ')}</small>
      {result.error&&<p role="alert">{result.error}</p>}
      {r&&<>
        <p>{r.matches?'AI match · Verify the edition and rights.':r.checked?'Incomplete or uncertain match · Manual entry only.':'Unverified citations · Manual entry only.'}</p>
        <small>{[r.author,r.language,r.edition||'Edition unknown',r.evidence,r.rightsNote].filter(Boolean).join(' · ')}</small>
        {r.links.map(l=><div key={l.url}>
          <a className="inline" style={{whiteSpace:'normal',overflowWrap:'anywhere'}} href={l.url} target="_blank" rel="noopener noreferrer">{l.title}</a>
          <div style={{overflowWrap:'anywhere'}}><small>{l.url}</small></div>
          {url!==l.url&&!text&&<button type="button" className="inline" onClick={()=>{link(l.url);edit(l.url===r.url?r.edition:'');allow('');confirm(false)}}>Use this source</button>}
        </div>)}
      </>}
      <label>Source URL<input type="url" maxLength={2500} value={url} onChange={e=>{link(e.target.value);allow('');confirm(false)}}/></label>
      <label>Edition<input maxLength={300} value={edition} onChange={e=>{edit(e.target.value);confirm(false);allow('')}}/></label>
      <label>Rights for this edition<select value={permission} onChange={e=>{allow(e.target.value);confirm(false)}}>
        <option value="">Not established</option><option>Public domain confirmed by owner</option><option>I have permission or a licence</option>
      </select></label>
      {r&&(wikiTitle(r,p.language)||archivePage(r))&&url===r.url&&!text?
        <button type="button" className="btn outline" disabled={!permission||!edition.trim()||loading||stale} onClick={load}>Import from this edition as draft</button>
        :!text&&<small>For scores, libretti and other sources, enter the permitted sung text below.</small>}
      <label>Original lyrics · Editable draft<textarea rows={9} lang={r?.language?.length===2?r.language:undefined} value={text} maxLength={18000} disabled={loading} onChange={e=>{write(e.target.value);confirm(false)}}/></label>
      {p.lyrics&&<details><summary>Compare saved lyrics</summary><p style={{whiteSpace:'pre-wrap'}}>{p.lyrics}</p></details>}
      <label><input type="checkbox" checked={approved} onChange={e=>confirm(e.target.checked)}/>I checked the composition, edition, language and complete sung text against one source and have permission to use it.</label>
      {stale&&<small>Piece changed. Reopen the result before saving.</small>}
      {!!a.todo.length&&<small>Finish or cancel pending generation before changing the text.</small>}
      <button type="button" className="btn gold" disabled={!approved||!permission||!text.trim()||stale||!!a.todo.length||loading||busy||!!url&&!/^https?:\/\/[^\s]+$/i.test(url)} onClick={store}>Confirm sung text</button>
      <small role="status">{loading?'Working…':status}</small>
    </div>}
  </details>
}
export function LyricsFinder({pieces,batch=false}:{pieces:Piece[],batch?:boolean}){
  const {data}=useStudio()
  const cfg=data.profile.ai
  const [notice,notify]=useState('')
  const [open,show]=useState(false),[results,set]=useState<Result[]>([]),[progress,tell]=useState('')
  const [hints,change]=useState<Hints>({poet:'',catalogue:'',edition:''})
  const controller=useRef<AbortController|null>(null)
  useEffect(()=>()=>controller.current?.abort(),[])
  const candidates=pieces.filter(p=>!batch||!p.lyrics?.trim())
  async function search(){
    if(controller.current||!candidates.length)return
    if(results.length&&!window.confirm('Start another search? Unsaved drafts in this panel will be discarded.'))return
    const ctrl=new AbortController()
    controller.current=ctrl
    set([]);notify('')
    try{
      for(const [index,p] of candidates.entries()){
        if(ctrl.signal.aborted)break
        tell('Searching '+(index+1)+' / '+candidates.length+' · '+p.title)
        try{
          const {report,cached}=await request('lyricsSearch',p,hints,batch,ctrl.signal)
          set(old=>[...old,{piece:p,hints,report,cached}])
        }catch(e){
          if(ctrl.signal.aborted)break
          const error=(e as Error).message
          set(old=>[...old,{piece:p,hints,error}])
          if(!/No usable archive|Add a composer|Skipped/.test(error)){
            if(index+1<candidates.length)notify('Stopped after an error. '+(candidates.length-index-1)+' unsearched.')
            break
          }
        }
      }
    }finally{if(ctrl.signal.aborted)notify('Stopped. An in-flight request may still be charged.');controller.current=null;tell('')}
  }
  return <div className="study-stack">
    <div className="dict-bar"><button type="button" className="btn outline" aria-expanded={open} onClick={()=>show(!open)} disabled={!!progress}>{batch?'Search for missing lyrics':'Find Original Lyrics'}</button></div>
    <div hidden={!open}>
      <div className="study-stack">
        {!batch&&<div className="study-grid">{(['poet','catalogue','edition'] as const).map((field,i)=><label key={field}>{['Poet or librettist','Catalogue number','Edition'][i]} (optional)<input maxLength={field==='catalogue'?120:180} disabled={!!progress} value={hints[field]} onChange={e=>change({...hints,[field]:e.target.value})}/></label>)}</div>}
        <small>OpenRouter · {selectTier(cfg||{},'identify')} · Paid search ($0.005) plus model usage within your $5 monthly limit. Only work details are shared with OpenRouter and search providers. Cached matches are reused for 30 days. No automatic saving.</small>
        {batch&&<small>{candidates.length} selected without lyrics · {pieces.length-candidates.length} already have text</small>}
        {(!cfg?.routerConsent||!cfg.allowPaid)&&<small>Enable OpenRouter processing and paid requests in AI Settings for new searches.</small>}
        <div className="dict-bar">
          <button type="button" className="btn gold" disabled={!cfg?.routerConsent||!candidates.length||!!progress} onClick={search}>Search archives ({candidates.length})</button>
          {progress&&<button type="button" className="btn outline" onClick={()=>controller.current?.abort()}>Stop search</button>}
        </div>
        <small role="status">{progress||notice}</small>
        {results.map(r=><Draft key={r.piece.id+'-'+r.piece.rev} result={r} batch={batch}/>)}
      </div>
    </div>
  </div>
}
