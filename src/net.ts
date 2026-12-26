import {useEffect,useRef,useSyncExternalStore} from 'react'
import {io} from 'socket.io-client'
import {HOP_MS,ROLL_MS,view,type Cmd,type GameEvent} from './game.ts'

export type View=ReturnType<typeof view>&{now:number,online:boolean[]}
/** `live` is what the server last said. `shown` waits for the dice and token to finish, so results are not spoiled. */
type Store={live?:View,shown?:View,busy:boolean,roll:number[],problem:string,connected:boolean,skew:number}
let store:Store={busy:false,roll:[],problem:'',connected:false,skew:0}
const watchers=new Set<()=>void>()
const listeners=new Set<(e:GameEvent|{type:'sync'})=>void>()
function set(change:Partial<Store>){store={...store,...change};watchers.forEach(f=>f())}
const fire=(e:GameEvent|{type:'sync'})=>listeners.forEach(f=>f(e))
export const still=()=>matchMedia('(prefers-reduced-motion: reduce)').matches

let queue:GameEvent[]=[],timer=0
function pump(){
  timer=0
  for(let e=queue.shift();e;e=queue.shift()){
    if(e.type==='roll')set({roll:e.dice})
    fire(e)
    const ms=still()?0:e.type==='roll'?ROLL_MS:e.type==='move'?e.steps*HOP_MS+150:0
    if(ms){set({busy:true});timer=window.setTimeout(pump,ms);return}
  }
  set({shown:store.live,busy:false})
}
/** Drop pending animation and show the current state. */
export function skip(){
  clearTimeout(timer)
  timer=0
  queue=[]
  set({shown:store.live,busy:false})
  fire({type:'sync'})
}

const seat={
  read:()=>{try{return JSON.parse(sessionStorage.getItem('seat')??'null')}catch{return null}},
  write:(s:unknown)=>sessionStorage.setItem('seat',JSON.stringify(s)),
  clear:()=>sessionStorage.removeItem('seat')
}
const socket=io({autoConnect:false})
socket.on('connect',()=>{
  set({connected:true,problem:''})
  const s=seat.read()
  if(s)socket.emit('enter','',s.code,s.key)
})
socket.on('disconnect',()=>set({connected:false}))
socket.on('seat',s=>{seat.write(s);history.replaceState(null,'','?table='+s.code)})
socket.on('left',()=>{
  const had=!!store.live
  seat.clear()
  history.replaceState(null,'',location.pathname)
  set({live:undefined,shown:undefined,problem:had?'You are no longer at that table.':''})
  // The server ties one connection to one seat, so take a fresh one.
  socket.disconnect().connect()
})
let warning=0
socket.on('problem',(problem:string)=>{
  set({problem})
  clearTimeout(warning)
  warning=window.setTimeout(()=>set({problem:''}),5000)
})
socket.on('game',(g:View)=>{
  const old=store.live
  set({live:g,skew:g.now-Date.now()})
  const fresh=old?g.events.filter(e=>e.id>old.eventId):[]
  if(!old||old.match!==g.match||document.hidden||fresh.length>60)return skip()
  if(timer&&fresh.some(e=>e.type==='roll')){
    // The table has moved on. Finish the old animation now.
    clearTimeout(timer)
    timer=0
    queue=[]
    set({shown:old})
    fire({type:'sync'})
  }
  queue.push(...fresh)
  if(!timer)pump()
})
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&store.live)skip()})
socket.connect()

export const enter=(name:string,code='')=>socket.emit('enter',name,code.trim().toUpperCase())
export const act=(c:Cmd)=>{if(socket.connected&&store.live)socket.emit('act',store.live.revision,c)}
export const leaveLobby=()=>socket.emit('leave')
export const kick=(p:number)=>socket.emit('kick',p)
export function quit(){seat.clear();location.assign(location.pathname)}
export const serverNow=()=>Date.now()+store.skew

export const useGame=()=>useSyncExternalStore(f=>{watchers.add(f);return ()=>{watchers.delete(f)}},()=>store)
export function useGameEvents(handler:(e:GameEvent|{type:'sync'})=>void){
  const latest=useRef(handler)
  latest.current=handler
  useEffect(()=>{
    const f=(e:GameEvent|{type:'sync'})=>latest.current(e)
    listeners.add(f)
    return ()=>{listeners.delete(f)}
  },[])
}
