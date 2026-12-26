import {useSyncExternalStore} from 'react'
export type Quality='low'|'medium'|'high'
const phone=matchMedia('(pointer: coarse)').matches
let quality=(localStorage.getItem('quality') as Quality|null)??(phone?'low':'medium'),chosen=!!localStorage.getItem('quality')
const watchers=new Set<()=>void>()
export function setQuality(q:Quality,auto=false){
  // The automatic step down never overrides a choice the player made.
  if(auto&&chosen)return
  quality=q
  if(!auto){chosen=true;localStorage.setItem('quality',q)}
  watchers.forEach(f=>f())
}
export const useQuality=()=>useSyncExternalStore(f=>{watchers.add(f);return ()=>{watchers.delete(f)}},()=>quality)
