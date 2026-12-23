'use client'
import { aiEnabled } from '@/lib/ai-availability'
import {useState} from 'react'
import {ask} from './study-settings'
export function Reading({task,subject}:{task:'opera'|'character'|'dramaturgy',subject:string}){
 const [text,set]=useState(''),[busy,wait]=useState(false)
 if (!aiEnabled) return null
 return <details><summary>{({opera:'Opera summary',character:'Character analysis',dramaturgy:'Dramaturgical analysis'})[task]} · AI draft</summary>
 <small>Only the following text is sent for this draft. Copy any passages you want to keep.</small>
 <p>{subject}</p>
 <button type="button" className="inline" disabled={busy||!subject.trim()} onClick={async()=>{
 wait(true)
 try{set((await ask('reading',{task,subject})).text)}catch(e){set((e as Error).message)}finally{wait(false)}
 }}>{busy?'Preparing…':'Generate draft'}</button>
 <p role="status">{text}</p></details>
}
