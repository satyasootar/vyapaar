import {useEffect,useSyncExternalStore} from 'react'
import {useGameEvents} from './net.ts'

// Every sound here is synthesised, so there are no audio files to license or download.
export type Bus='master'|'music'|'effects'|'ambience'
const saved=(()=>{try{return JSON.parse(localStorage.getItem('sound')??'{}')}catch{return {}}})()
let levels:Record<Bus,number>&{muted:boolean}={master:.8,music:.45,effects:.8,ambience:.4,muted:false,...saved}
const watchers=new Set<()=>void>()
let ctx:AudioContext|undefined,noise:AudioBuffer,voices=0
const buses={} as Record<Bus,GainNode>

function apply(){
  if(!ctx)return
  for(const b of ['master','music','effects','ambience'] as Bus[])
    buses[b].gain.setTargetAtTime(b==='master'&&levels.muted?0:levels[b]**1.6,ctx.currentTime,.05)
}
export function setLevel(change:Partial<typeof levels>){
  levels={...levels,...change}
  localStorage.setItem('sound',JSON.stringify(levels))
  apply()
  watchers.forEach(f=>f())
}
export const useLevels=()=>useSyncExternalStore(f=>{watchers.add(f);return ()=>{watchers.delete(f)}},()=>levels)

/** Browsers only allow sound after a click or key press, so this runs on the first one. */
function wake(){
  if(ctx){if(ctx.state==='suspended'&&!document.hidden)void ctx.resume();return}
  try{ctx=new AudioContext()}catch{return}
  const limiter=ctx.createDynamicsCompressor()
  limiter.connect(ctx.destination)
  for(const b of ['master','music','effects','ambience'] as Bus[]){
    buses[b]=ctx.createGain()
    buses[b].gain.value=0
    buses[b].connect(b==='master'?limiter:buses.master)
  }
  noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
  const data=noise.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  apply()
  air()
  music()
}

type Tone={f:number,to?:number,at?:number,len?:number,vol?:number,wave?:OscillatorType,bus?:Bus,attack?:number}
function tone({f,to,at=0,len=.2,vol=.2,wave='sine',bus='effects',attack=.004}:Tone){
  if(!ctx||ctx.state!=='running'||voices>40)return
  const t=ctx.currentTime+at,o=ctx.createOscillator(),g=ctx.createGain()
  o.type=wave
  o.frequency.setValueAtTime(f,t)
  if(to)o.frequency.exponentialRampToValueAtTime(to,t+len)
  g.gain.setValueAtTime(0,t)
  g.gain.linearRampToValueAtTime(vol,t+attack)
  g.gain.exponentialRampToValueAtTime(.0001,t+len)
  o.connect(g).connect(buses[bus])
  voices++
  o.onended=()=>{voices--;g.disconnect()}
  o.start(t)
  o.stop(t+len+.02)
}
function hiss(f:number,at=0,len=.08,vol=.3,q=1.2,type:BiquadFilterType='bandpass'){
  if(!ctx||ctx.state!=='running'||voices>40)return
  const t=ctx.currentTime+at,s=ctx.createBufferSource(),b=ctx.createBiquadFilter(),g=ctx.createGain()
  s.buffer=noise
  b.type=type
  b.frequency.value=f
  b.Q.value=q
  g.gain.setValueAtTime(vol,t)
  g.gain.exponentialRampToValueAtTime(.0001,t+len)
  s.connect(b).connect(g).connect(buses.effects)
  voices++
  s.onended=()=>{voices--;g.disconnect()}
  s.start(t,Math.random())
  s.stop(t+len+.02)
}

// Raag Bhupali: Sa Re Ga Pa Dha. Every melody in the game stays inside it.
const SA=146.83,scale=[0,2,4,7,9]
const note=(n:number)=>SA*2**((scale[((n%5)+5)%5]+12*Math.floor(n/5))/12)
const run=(notes:number[],gap=.09,vol=.12,len=.5,wave:OscillatorType='triangle')=>
  notes.forEach((n,i)=>{tone({f:note(n),at:i*gap,len,vol,wave});tone({f:note(n)*2,at:i*gap,len:len*.6,vol:vol*.35})})
const coin=(at=0,vol=.09)=>{tone({f:1980+Math.random()*160,at,len:.16,vol});tone({f:3120+Math.random()*200,at:at+.03,len:.22,vol:vol*.7})}

export const sfx={
  tap:()=>{tone({f:520,to:380,len:.06,vol:.1,wave:'triangle'})},
  dice:()=>[0,.12,.3,.44,.62,.72,.84,.96].forEach((t,i)=>{
    const v=.5*(1-i*.09)
    hiss(1700+Math.random()*900,t,.045,v,2.5)
    tone({f:260+Math.random()*90,to:150,at:t,len:.06,vol:v*.35,wave:'triangle'})
  }),
  hop:(i:number)=>{const at=i;hiss(900,at,.03,.16,2);tone({f:330+Math.random()*30,to:210,at,len:.07,vol:.15,wave:'triangle'})},
  land:()=>{tone({f:170,to:80,len:.2,vol:.28});hiss(500,0,.09,.16)},
  coins:(n=4)=>{for(let i=0;i<n;i++)coin(i*.07)},
  pay:()=>{coin(0,.06);coin(.09,.05);tone({f:note(7),to:note(4),at:.05,len:.3,vol:.08,wave:'triangle'})},
  build:()=>{
    for(let i=0;i<13;i++){
      const at=.35+i*.24+Math.random()*.05
      hiss(2400+Math.random()*1200,at,.05,.2,4)
      tone({f:i%3?640:480,to:300,at,len:.05,vol:.1,wave:'square'})
    }
    hiss(300,.1,1.1,.1,.7,'lowpass')
    ;[2.9,3.15].forEach(t=>tone({f:150,to:70,at:t,len:.22,vol:.26}))
    window.setTimeout(()=>run([5,7,8,10],.1,.1),3500)
  },
  buy:()=>{run([5,7,9,10],.08,.11);sfx.coins(3)},
  bell:()=>[1,2.76,5.4].forEach((m,i)=>tone({f:587*m,len:1.5-i*.4,vol:.13/(i+1)})),
  bid:()=>{hiss(1100,0,.05,.35,2);tone({f:note(9),len:.18,vol:.1,wave:'triangle'})},
  gavel:()=>[0,.17].forEach(t=>{hiss(700,t,.06,.5,1.5);tone({f:190,to:90,at:t,len:.12,vol:.3})}),
  card:()=>{hiss(3200,0,.16,.16,.8);run([7,9],.12,.07)},
  turn:()=>run([5,9,12],.11,.12,.7),
  warn:()=>tone({f:880,len:.07,vol:.07}),
  bad:()=>{tone({f:220,to:150,len:.4,vol:.14,wave:'sawtooth'});tone({f:233,to:155,len:.4,vol:.09,wave:'sawtooth'})},
  bankrupt:()=>run([5,3,1,-1,-3],.22,.13,.9),
  whistle:()=>[0,.32].forEach((t,i)=>{tone({f:620,at:t,len:.3+i*.3,vol:.025,wave:'square',attack:.05});tone({f:780,at:t,len:.3+i*.3,vol:.02,wave:'square',attack:.05})}),
  win:()=>{run([0,2,4,5,7,9,10,12,14,15],.13,.14,1.1);for(let i=0;i<8;i++)coin(.9+i*.11)}
}

/** Soft wind and birds. */
function air(){
  if(!ctx)return
  const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain(),sway=ctx.createOscillator(),depth=ctx.createGain()
  s.buffer=noise
  s.loop=true
  f.type='lowpass'
  f.frequency.value=420
  g.gain.value=.07
  sway.frequency.value=.09
  depth.gain.value=.03
  sway.connect(depth).connect(g.gain)
  s.connect(f).connect(g).connect(buses.ambience)
  s.start()
  sway.start()
  const chirp=()=>{
    if(!document.hidden){
      const base=2300+Math.random()*1500,n=2+Math.floor(Math.random()*4)
      for(let i=0;i<n;i++)tone({f:base,to:base*(1.15+Math.random()*.2),at:i*.13,len:.09,vol:.035,bus:'ambience',attack:.02})
    }
    window.setTimeout(chirp,4000+Math.random()*9000)
  }
  chirp()
}

/** A tanpura drone, a wandering plucked melody and a light tabla pulse, composed as it plays. */
function music(){
  if(!ctx)return
  const c=ctx
  const pluck=(f:number,at:number,vol:number,len:number)=>{
    // Karplus-Strong: a noise burst circulating in a short delay sounds like a string.
    const size=Math.floor(c.sampleRate*len),buf=c.createBuffer(1,size,c.sampleRate),d=buf.getChannelData(0),period=Math.round(c.sampleRate/f)
    for(let i=0;i<size;i++)d[i]=i<period?Math.random()*2-1:(d[i-period]+d[Math.max(0,i-period-1)])*.4985
    const s=c.createBufferSource(),g=c.createGain(),soft=c.createBiquadFilter()
    s.buffer=buf
    soft.type='lowpass'
    soft.frequency.value=2600
    g.gain.setValueAtTime(vol,at)
    g.gain.linearRampToValueAtTime(0,at+len)
    s.connect(soft).connect(g).connect(buses.music)
    s.start(at)
  }
  const tabla=(at:number,deep:boolean)=>{
    const o=c.createOscillator(),g=c.createGain()
    o.frequency.setValueAtTime(deep?125:330,at)
    o.frequency.exponentialRampToValueAtTime(deep?68:290,at+.16)
    g.gain.setValueAtTime(deep?.24:.09,at)
    g.gain.exponentialRampToValueAtTime(.0001,at+(deep?.34:.12))
    o.connect(g).connect(buses.music)
    o.start(at)
    o.stop(at+.4)
  }
  const beat=.36
  let next=c.currentTime+.4,step=0,n=5
  window.setInterval(()=>{
    if(c.state!=='running'||document.hidden){next=Math.max(next,c.currentTime+.3);return}
    while(next<c.currentTime+.6){
      const bar=Math.floor(step/16)%8,s=step%16
      if(s%4===0)pluck([SA*.75,SA,SA,SA/2][s/4],next,.2,3.2)
      if(bar>1&&(s%2===0?Math.random()<.62:Math.random()<.18)){
        n=Math.min(12,Math.max(3,n+Math.floor(Math.random()*5)-2))
        pluck(note(n),next,.27,1.9)
      }
      if(bar>3){
        if([0,6,10].includes(s))tabla(next,true)
        else if(s%2===0||Math.random()<.2)tabla(next,false)
      }
      next+=beat*(s%2?.92:1.08)
      step++
    }
  },200)
}

/** Plays a cue for each game event. Nothing here is needed to follow the game. */
export function useSound(me:number){
  useEffect(()=>{
    const pause=()=>{if(document.hidden)void ctx?.suspend();else wake()}
    const tap=(e:Event)=>{if((e.target as Element).closest?.('button:not(:disabled)'))sfx.tap()}
    addEventListener('pointerdown',wake)
    addEventListener('keydown',wake)
    addEventListener('click',tap)
    document.addEventListener('visibilitychange',pause)
    return ()=>{
      removeEventListener('pointerdown',wake)
      removeEventListener('keydown',wake)
      removeEventListener('click',tap)
      document.removeEventListener('visibilitychange',pause)
    }
  },[])
  useGameEvents(e=>{
    switch(e.type){
      case 'turn':if(e.p===me)sfx.turn();break
      case 'roll':sfx.dice();break
      case 'move':for(let i=1;i<=e.steps;i++)sfx.hop(i*.26);break
      case 'land':sfx.land();break
      case 'buy':if(e.won)sfx.gavel();sfx.buy();sfx.build();break
      case 'upgrade':sfx.build();break
      case 'rent':if(e.to===me)sfx.coins(6);else sfx.pay();break
      case 'gain':case 'trade':case 'loan':sfx.coins();break
      case 'paid':case 'repay':case 'sell':sfx.pay();break
      case 'card':case 'round':sfx.card();break
      case 'auction':sfx.bell();break
      case 'bid':sfx.bid();break
      case 'offer':if(e.to===me)sfx.bell();break
      case 'unsold':case 'refused':case 'distress':sfx.bad();break
      case 'civicDone':if(e.ok)sfx.coins(5);else sfx.bad();break
      case 'settle':sfx.coins(7);break
      case 'bankrupt':sfx.bankrupt();break
      case 'over':sfx.win()
    }
  })
}
