'use client'
import {Art} from './opera-art'
import {useEffect,useState} from 'react'

type Hero = {title:string,composer:string,metadata:string[],synopsis:string,art:{index?:number,src?:string,dust:number,light:string}}
export function OperaDetailHero({title,composer,metadata,synopsis,art}:Hero){
 const longest = Math.max(...title.split(/\s+/).map(word => word.length))
 const fit = longest > 12 ? ' fit-wide' : longest > 9 ? ' fit-medium' : longest > 7 || title.length > 16 ? ' fit-compact' : ''
 const [enabled,toggle]=useState(false)
 const [hidden,pause]=useState(true)
 useEffect(()=>{
   const sync=()=>pause(document.hidden)
   const frame = requestAnimationFrame(() => {
     sync()
     try { toggle(localStorage.getItem('voce-atmosphere') !== 'off') } catch {}
   })
   document.addEventListener('visibilitychange',sync)
   return () => { cancelAnimationFrame(frame); document.removeEventListener('visibilitychange', sync) }
 },[])
 return <header className="opera-world">
   <div aria-hidden className="opera-sky" data-panoramic={art.src?.startsWith("/tenebris/opera-art/") || undefined} style={art.src ? {backgroundImage:'url('+art.src+')'} : undefined}>
   {art.index !== undefined && <Art index={art.index} />}
   {enabled && <div className="embers" data-paused={hidden}>
    <b style={{background:'radial-gradient(circle at '+art.light+',#ffad3d44,transparent 16%)'}}/>
    {Array.from({length:art.dust},(_,i)=><i key={i} style={{left:(i*37%100)+'%',top:(i*43%93+6)+'%',animationDuration:(10+i%9)+'s',animationDelay:-i*2.7+'s'}}/>)}
   </div>}
   </div>
   <div className="opera-copy">
    <strong>{composer}</strong>
    <div className={'opera-name' + fit} aria-hidden>{title}</div>
    <div className="opera-facts">{metadata.map(x=><span key={x}>{x}</span>)}</div>
    <p>{synopsis}</p>
   </div>
   <button type="button" className="air" aria-pressed={enabled} onClick={()=>{
      toggle(!enabled)
      try{localStorage.setItem('voce-atmosphere',enabled?'off':'on')}catch{}
   }}>Atmosphere {enabled?'on':'off'}</button>
 </header>
}
