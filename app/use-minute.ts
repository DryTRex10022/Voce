import {useEffect,useState} from 'react'
export function useMinute(){
  const [stamp,set]=useState(0)
  useEffect(()=>{
    const update=()=>set(Date.now())
    const first=requestAnimationFrame(update)
    const timer=setInterval(update,30000)
    return ()=>{cancelAnimationFrame(first);clearInterval(timer)}
  },[])
  return stamp
}
