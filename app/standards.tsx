'use client'
import { aiEnabled } from '@/lib/ai-availability'
import {useState} from 'react'
import {type Piece,type Profile} from '@/lib/studio'
import {type Entry,type Lang,standards,route,current,display,valid} from '@/lib/standard'
import {archiveChanges} from '@/lib/diction'
import {useStudio} from './context'

export function DictionStandards({p,patch}:{p:Profile;patch:(v:Partial<Profile>)=>void}){
 const [lang,choose]=useState<Lang>('de'),[word,w]=useState(''),[context,c]=useState(''),[ipa,set]=useState(''),[citation,ref]=useState(''),[verified,check]=useState(false),[duden,mode]=useState(false)
 const [stress,accent]=useState(''),[variants,alternates]=useState('')
 const cfg=standards[lang],entries=p.dictionEntries||[]
 const ready=!!word.trim()&&valid(lang,display(lang,ipa))&&(duden?verified&&!!citation.trim():context.trim().split(/[^\p{L}’'-]+/u).includes(word.trim()))
 return <details className="ai-fold"><summary>Diction Standards <small>VOCE · 1.0</small></summary>
 <div className="study-stack"><small>Automatic by work language · Local processing. Configuration {cfg.version}. Disputed forms require review. Existing profiles for these languages are inactive.</small>
 <select aria-label="Inspect standard" value={lang} onChange={e=>{choose(e.target.value as Lang);accent('');alternates('');check(false);mode(false);w('');c('');set('');ref('')}}>{Object.entries(standards).map(([k,v])=><option key={k} value={k}>{v.language}</option>)}</select>
 {cfg.sources.map(x=><small key={x.id}>{x.file||'Duden · manually checked entries only'} · {x.role}</small>)}
 <details><summary>Conventions & open questions</summary>{cfg.rules.map(([k,n,s],i)=><p key={i}>{k} · p. {n} · {s}</p>)}{cfg.review_queue.map(q=><p key={q}>{q}</p>)}</details>
 <h3>Approved corrections</h3>
 {entries.map((x,i)=>x.lang===lang&&<div key={i}>{x.word} [{display(lang,x.ipa)}] · {x.kind} · {x.context} {x.citation} {x.stress} {x.variants?.join(' / ')}
 <button type="button" className="inline" onClick={()=>patch({dictionEntries:entries.filter(y=>y!==x)})}>Remove</button></div>)}
 {lang==='de'&&<label><input type="checkbox" checked={duden} onChange={e=>{mode(e.target.checked);check(false)}}/> Record a Duden entry</label>}
 <label>Word as sung<input maxLength={150} value={word} onChange={e=>{w(e.target.value);check(false)}}/></label>
 <label>Exact sung line {duden?'(optional for an unambiguous entry)':'(required)'}<input value={context} onChange={e=>{c(e.target.value);check(false)}}/></label>
 <label>Word IPA<input maxLength={200} value={ipa} onChange={e=>{set(e.target.value);check(false)}}/></label>
 <label>Stress or sung accent<input maxLength={120} value={stress} onChange={e=>accent(e.target.value)}/></label>
 <label>Variants for review, separated by commas<input maxLength={500} value={variants} onChange={e=>alternates(e.target.value)}/></label>
 {!duden&&<label>Reference<input maxLength={500} value={citation} onChange={e=>ref(e.target.value)}/></label>}
 {ipa&&<small>{valid(lang,display(lang,ipa))?'Display · ['+display(lang,ipa)+']':'Check symbols and notation.'}</small>}
 {duden&&<><label>Duden entry URL or edition and page<input maxLength={500} value={citation} onChange={e=>{ref(e.target.value);check(false)}}/></label><label><input type="checkbox" checked={verified} onChange={e=>check(e.target.checked)}/> I checked this exact pronunciation in Duden.</label></>}
 <button type="button" disabled={!ready} className="btn outline" onClick={()=>{
 const values=variants.split(',').map(x=>x.trim()).filter(Boolean)
 if(values.length>8||values.some(v=>!valid(lang,display(lang,v)))){alert('Check variant notation. Up to eight variants.');return}
 if(entries.some(x=>x.lang===lang&&x.kind===(duden?'Duden':'personal')&&x.word===word.trim()&&x.context===context.trim())&&!confirm('Replace the approved entry for this exact context?'))return
 accent('');alternates('')
 const entry:Entry={lang,stress,variants:values,version:'1.0',word:word.trim(),context:context.trim(),ipa,citation:citation.trim(),kind:duden?'Duden':'personal',date:new Date().toISOString().slice(0,10)}
 patch({dictionEntries:[...entries.filter(x=>!(x.lang===lang&&x.kind===entry.kind&&x.word===entry.word&&x.context===entry.context)),entry]})
 w('');c('');set('');ref('');check(false)
 }}>Approve entry</button><small>Save settings to apply changes.{aiEnabled&&' Regenerate a piece to compare it with your saved IPA.'}</small>
 </div></details>
}

export function Compare({p}:{p:Piece}){
 const {save,busy,open,toast,data}=useStudio()
 const [show,toggle]=useState(false)
 const a=current(p),lang=route(p.language)
 if(!lang)return null
 const unresolved=a?.lines.some(l=>l.ipa===null)
 const text=a?.lines.map(l=>l.ipa).join('\n')||''
 const saved=p.ipa?.split(/\r?\n/)||[]
 const total=a?.lines.reduce((n,l)=>n+l.segments.length,0)||0
 const resolved=a?.lines.reduce((n,l)=>n+l.segments.filter(s=>s.ipa!==null).length,0)||0
 const prompt='Use the connected VOCE plugin to retrieve repertoire piece ID '+p.id+', consult get_ipa_references, then create a complete reference-guided IPA draft in '+p.language+'. Preserve original lines and blank lines. Do not claim Duden verification without evidence. Explain uncertainties in chat, not in the IPA draft. Save the editable draft via save_ipa without replacing existing IPA.'
 return <div className="study-stack"><small>VOCE Lyric Diction Standard 1.0 · {standards[lang].language} {lang==='de'?'· Duden only where explicitly marked':''}</small>
 <button className="inline" disabled={!p.lyrics?.trim()||busy||(aiEnabled&&p.ai?.state==='Queued')} onClick={async()=>{if(await save({...p,regenerateStandard:true}))toggle(true)}}>Strict reference check</button>
 {p.drafts?.ipa===undefined&&<button type="button" className="btn outline" disabled={!p.lyrics?.trim()||busy} onClick={async()=>{
 const {localDraft}=await import('@/lib/guided-ipa')
 const ipa=localDraft(p.language,p.lyrics!,data.profile.dictionEntries)
 if(ipa.length>18000)return toast('Draft exceeds the editor limit. Review in sections.')
 open({kind:'ipa-edit',item:{...p,ipaDraftSource:'Local rules',drafts:{...p.drafts,ipa}}})
 }}>Regenerate IPA with VOCE Standard</button>}
 {aiEnabled&&<button type="button" className="inline" onClick={async()=>{try{await navigator.clipboard.writeText(prompt);toast('Copied. Paste into ChatGPT with VOCE connected.')}catch{toast('Clipboard unavailable. Ask ChatGPT to create a reference-guided IPA draft for this piece.')}}}>Copy ChatGPT IPA request</button>}
 <small>Local drafts estimate unfamiliar words from spelling. Review highlighted words before use.{aiEnabled&&' For connected singing, copy the request into ChatGPT with VOCE connected.'}</small>
 {p.drafts?.ipa!==undefined&&<button type="button" className="inline" onClick={()=>open({kind:'ipa-edit',item:p})}>Review IPA draft</button>}
 {a&&<details open={show} onToggle={e=>toggle(e.currentTarget.open)}><summary>{unresolved?'Needs review':a.approved&&p.ipa===text?'Approved':'Compare IPA'} · {a.date.slice(0,10)}</summary>
 <small>{resolved} of {total} words matched locally. Missing matches are not pronunciation errors.</small>
 <small>Saved IPA stays in place until you approve the full replacement. Check phrasing and score syllables.</small>
 {a.lines.map((l,i)=>l.segments.length?<article key={i} style={{marginBlock:16}}>
 <b>{a.input.split(/\r?\n/)[i]}</b><div className="study-grid"><div><small>Saved</small><p className="phonetic">{saved[i]||'—'}</p></div><div><small>VOCE 1.0</small><p className="phonetic">{l.ipa||l.segments.map(x=>x.ipa||'⟨'+x.original+' ?⟩').join(' ')}</p></div></div>
 <details><summary>Evidence · {l.segments.filter(s=>!s.ipa).length} unresolved</summary>{l.segments.map((x,j)=><p key={j}>{x.original} · {x.raw&&'['+x.raw+']'} · {x.label.replaceAll('_',' ')} · {x.source} {x.reason}</p>)}</details></article>:null)}
 {saved.length>a.lines.length&&<p className="notes">{saved.slice(a.lines.length).join('\n')}</p>}
 {unresolved?<small>Add contextual corrections{aiEnabled&&', or request a full ChatGPT draft and review it in the manual editor'}. This partial local check cannot replace saved text.</small>:<button className="btn gold" disabled={busy||text===p.ipa||!text.trim()||text.length>18000} onClick={async()=>{
 if(p.ipa&&!confirm('Replace the saved IPA? Your previous transcription will remain in Previous versions.'))return
 if(await save(archiveChanges(p,{...p,ipa:text,standard:{...a,approved:true}})))toggle(false)
 }}>Approve and replace IPA</button>}
 <button className="inline" onClick={()=>open({kind:'ipa-edit',item:p})}>Manual editor & history</button>
 </details>}
 </div>
}

