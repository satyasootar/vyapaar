import {memo,Suspense,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {Canvas,useFrame,useThree,type ThreeEvent} from '@react-three/fiber'
// Direct paths: the package index drags in dozens of unused helpers and triples build time.
import {Environment} from '@react-three/drei/core/Environment.js'
import {Lightformer} from '@react-three/drei/core/Lightformer.js'
import {OrbitControls} from '@react-three/drei/core/OrbitControls.js'
import {PerformanceMonitor} from '@react-three/drei/core/PerformanceMonitor.js'
import {EffectComposer,Bloom,HueSaturation,N8AO,SMAA,ToneMapping,Vignette} from '@react-three/postprocessing'
import {ToneMappingMode} from 'postprocessing'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import * as T from 'three'
import {boards,type Board,type Sector} from './board.ts'
import {boardOf,colors,HOP_MS,money} from './game.ts'
import {build,chimneys,GROW,kit,paint as c,plan,pose,random,turbines,vehicle} from './kit.ts'
import {DECK,DEEP,EDGE,INNER,PLOT,spots,stand,tileAt,track,TRACK,type Spot} from './layout.ts'
import {still,useGame,useGameEvents,type View} from './net.ts'
import {camera,useCameraFocus} from './camera.ts'
import {setQuality,useQuality,type Quality} from './quality.ts'
import {Case,Paint,World} from './World.tsx'
import {Fx,fx} from './fx.tsx'

/** A text label that follows a point in the scene, drawn as ordinary page text so it stays sharp. */
function Tag({text,className,color}:{text:string,className:string,color?:string}){
  const {gl}=useThree(),anchor=useRef<T.Group>(null),el=useRef<HTMLDivElement>(null as unknown as HTMLDivElement),v=useMemo(()=>new T.Vector3(),[])
  useLayoutEffect(()=>{
    const box=document.createElement('div'),label=document.createElement('div')
    box.className='tag'
    label.className=className
    if(color)label.style.setProperty('--c',color)
    label.textContent=text
    box.append(label)
    gl.domElement.parentElement!.append(box)
    el.current=box
    return ()=>box.remove()
  },[text,className,color,gl])
  useFrame(({camera:cam,size})=>{
    anchor.current!.getWorldPosition(v).project(cam)
    el.current.style.transform=`translate(${(v.x+1)*size.width/2}px,${(1-v.y)*size.height/2}px) translate(-50%,-50%)`
  })
  return <group ref={anchor}/>
}

/** Grass plots behind the tiles, with gardens that leave room for a building. */
const Gardens=memo(function Gardens({board,list}:{board:Board,list:Spot[]}){
  const geo=useMemo(()=>{
    const k=kit(),r=random(41),mid=TRACK+PLOT/2
    for(const s of [-1,1]){
      k.box(0,-.05,s*mid,EDGE*2,.09,PLOT,c.grass)
      k.box(s*mid,-.05,0,PLOT,.09,TRACK*2,c.grass)
    }
    const bush=(x:number,z:number,s:number)=>{
      k.put('ball',x,.03,z,s,s*.75,s,r()<.5?c.leaf:c.leafDark)
      if(r()<.6)for(let i=0;i<3;i++)k.put('ball',x+(r()-.5)*s*.8,.03+s*.5,z+(r()-.5)*s*.6,s*.26,s*.26,s*.26,[c.bloom,c.marigold,c.white][Math.floor(r()*3)])
    }
    list.forEach((s,i)=>{
      const t=board.tiles[i],flat=s.side%2===0
      const wide=flat?s.w:PLOT,deep=flat?PLOT:s.d
      if(s.corner){
        const out=TRACK+PLOT/2,sx=Math.sign(s.x),sz=Math.sign(s.z)
        for(let j=0;j<13;j++){
          const along=TRACK-DEEP+.2+r()*(DEEP+PLOT-.5),across=out+(r()-.5)*(PLOT-.55),turn=j%2
          const x=turn?sx*across:sx*along,z=turn?sz*along:sz*across
          if(j<8)k.tree(x,z,.3+r()*.22,r()<.35?c.bloom:r()<.5?c.leafLight:c.leaf)
          else bush(x,z,.18)
        }
        // A lamp at each corner
        k.put('cyl',sx*out,.03,sz*out,.05,.8,.05,c.dark);k.put('ball',sx*out,.8,sz*out,.18,.18,.18,c.yellow);k.put('cyl',sx*out,.03,sz*out,.42,.06,.42,c.stone)
        return
      }
      // Dividers
      const e=(flat?s.w:s.d)/2
      if(flat)k.box(s.px-e,.03,s.pz,.035,.05,PLOT,c.brass);else k.box(s.px,.03,s.pz-e,PLOT,.05,.035,c.brass)
      const edge=(a:number,b:number)=>{const x=s.px+a*(wide/2-.12),z=s.pz+b*(deep/2-.12);return [x,z] as const}
      if(!t.price){
        for(let j=0;j<5;j++){
          const x=s.px+(r()-.5)*(wide-.5),z=s.pz+(r()-.5)*(deep-.5)
          if(j<3)k.tree(x,z,.26+r()*.2,r()<.4?c.bloom:c.leaf);else bush(x,z,.17)
        }
        return
      }
      if(flat)for(const a of [-1,1]){const [x,z]=edge(a,s.side===0?-1:1);bush(x,z,.17+r()*.05);if(r()<.6)k.tree(x,z+(s.side===0?.2:-.2),.2,c.leafLight)}
      else for(const b of [-1,1]){const [x,z]=edge(s.side===1?1:-1,b);bush(x,z,.17);const [q,w]=edge(s.side===1?-.72:.72,b);bush(q,w,.13)}
    })
    return build(k.parts).geometry
  },[board,list])
  useEffect(()=>()=>geo.dispose(),[geo])
  return <mesh geometry={geo} receiveShadow castShadow><Paint/></mesh>
})

const Track=memo(function Track({board,list,quality}:{board:Board,list:Spot[],quality:Quality}){
  const [map,setMap]=useState<T.Texture>()
  useEffect(()=>{
    let stop=false,made:T.Texture|undefined
    void Promise.all([document.fonts.load('600 40px Khand','₹A'),document.fonts.load('700 40px Khand','₹A')]).catch(()=>{}).then(()=>{
      if(stop)return
      made=track(board,list,{low:120,medium:190,high:270}[quality])
      setMap(made)
    })
    return ()=>{stop=true;made?.dispose()}
  },[board,list,quality])
  // A flat ring: the painted square with its middle cut out.
  const ring=useMemo(()=>{
    const s=new T.Shape([[-TRACK,-TRACK],[TRACK,-TRACK],[TRACK,TRACK],[-TRACK,TRACK]].map(([x,y])=>new T.Vector2(x,y)))
    s.holes.push(new T.Path([[-INNER,-INNER],[-INNER,INNER],[INNER,INNER],[INNER,-INNER]].map(([x,y])=>new T.Vector2(x,y))))
    const g=new T.ShapeGeometry(s),p=g.attributes.position,uv=g.attributes.uv
    for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/TRACK/2+.5,p.getY(i)/TRACK/2+.5)
    return g.rotateX(-Math.PI/2)
  },[])
  const lines=useMemo(()=>{
    const k=kit()
    list.forEach(s=>{
      if(s.corner){
        for(const a of [-1,1]){k.box(s.x+a*s.w/2,DECK-.02,s.z,.035,.04,s.d,c.brass);k.box(s.x,DECK-.02,s.z+a*s.d/2,s.w,.04,.035,c.brass)}
      }else if(s.side%2===0)k.box(s.x-s.w/2,DECK-.02,s.z,.03,.04,DEEP,c.brass)
      else k.box(s.x,DECK-.02,s.z-s.d/2,DEEP,.04,.03,c.brass)
    })
    return build(k.parts).geometry
  },[list])
  return <>
    <mesh geometry={ring} position={[0,DECK,0]} receiveShadow><meshStandardMaterial key={map?.uuid} map={map} color={map?'#fff':'#f6ead0'} roughness={.62}/></mesh>
    <mesh geometry={lines}><meshStandardMaterial vertexColors metalness={.75} roughness={.35}/></mesh>
  </>
})

/** One plot. The building grows when its level goes up and is cleared when it is sold. */
const Site=memo(function Site({sector,level,spot}:{sector:Sector,level:number,spot:Spot}){
  const before=useRef(level),clock=useRef(Infinity),from=useRef(0),next=useRef(0),[done,setDone]=useState(level)
  const grow=level>before.current&&!still()&&!document.hidden
  const built=useMemo(()=>{
    if(!level){
      const k=kit()
      for(const x of [-.16,.16])k.box(x,.02,.28,.025,.3,.025,c.wood)
      k.box(0,.2,.285,.42,.17,.02,c.cream);k.box(0,.255,.298,.3,.022,.004,c.red);k.box(0,.3,.298,.22,.022,.004,c.dark)
      k.put('box',0,.02,.0,.7,.012,.4,'#8fb552')
      return build(k.parts)
    }
    return build(plan(sector,level,grow))
  // `grow` is read once, when the level changes.
  },[sector,level])
  useLayoutEffect(()=>{
    if(grow){from.current=before.current;clock.current=0;next.current=0;pose(built,from.current,0)}
    else{
      if(level<before.current)fx.dust(spot.px,spot.pz,16)
      clock.current=Infinity
      setDone(level)
    }
    before.current=level
    return ()=>built.geometry.dispose()
  },[built])
  const spin=useRef<T.Group>(null),smoke=useRef(Math.random()*2)
  const size=spot.size
  useFrame((_,dt)=>{
    if(clock.current<=GROW+.2){
      clock.current+=Math.min(dt,.05)
      pose(built,from.current,clock.current)
      if(clock.current>next.current&&clock.current<GROW-.8){next.current+=.28;fx.dust(spot.px,spot.pz,3)}
      if(clock.current>GROW+.2){pose(built,from.current,1e3);setDone(level);fx.petals(spot.px,spot.pz,14,1,1)}
    }
    spin.current?.children.forEach((b,i)=>{b.rotation.z-=Math.min(dt,.05)*(1.6+i*.5)})
    const pipes=sector==='Manufacturing'&&chimneys[done]
    if(pipes&&(smoke.current-=dt)<0){
      smoke.current=.55
      const [x,y,z]=pipes[Math.floor(Math.random()*pipes.length)]
      fx.puff(new T.Vector3(spot.px+x*size,y*size+.1,spot.pz+z*size),.075,'#d9d2c8',.42,1.9)
    }
  })
  return <group position={[spot.px,.04,spot.pz]} scale={size}>
    <mesh geometry={built.geometry} castShadow receiveShadow><Paint/></mesh>
    {sector==='Energy'&&done===3&&<group ref={spin}>{turbines.map((p,i)=><group key={i} position={p}>
      {[0,1,2].map(j=><group key={j} rotation={[0,0,j*Math.PI*2/3]}><mesh position={[0,.19,0]} castShadow><boxGeometry args={[.045,.38,.012]}/><meshStandardMaterial color="#fbf8ef"/></mesh></group>)}
    </group>)}</group>}
  </group>
})

/** Owner's flag and coloured edge, one brass stud per level, and a grey band when pledged. */
const Mark=memo(function Mark({spot:s,color,level,pledged}:{spot:Spot,color:string,level:number,pledged:boolean}){
  const geo=useMemo(()=>{
    const k=kit(),flat=s.side%2===0,out=s.side===0||s.side===3?-1:1
    const x=flat?s.x:out*(TRACK-.05),z=flat?out*(TRACK-.05):s.z
    if(flat)k.box(x,DECK-.02,z,s.w-.06,.085,.13,pledged?'#8b8b86':color);else k.box(x,DECK-.02,z,.13,.085,s.d-.06,pledged?'#8b8b86':color)
    for(let i=0;i<level;i++){const o=(i-(level-1)/2)*.17;k.put('dome',flat?x+o:x,DECK+.06,flat?z:z+o,.1,.05,.1,c.brass)}
    const fx=flat?s.x+s.w/2-.12:s.px-out*(PLOT/2-.12),fz=flat?s.pz-out*(PLOT/2-.12):s.z-s.d/2+.12
    k.put('cyl',fx,.03,fz,.022,.72,.022,c.brass);k.put('ball',fx,.74,fz,.06,.06,.06,c.brass)
    k.box(fx-.12,.53,fz,.22,.16,.012,color)
    k.put('gable',fx-.23,.61,fz,.16,.09,.012,color,'rise',[0,0,Math.PI/2])
    return build(k.parts).geometry
  },[s,color,level,pledged])
  useEffect(()=>()=>geo.dispose(),[geo])
  return <mesh geometry={geo} castShadow><Paint/></mesh>
})

function Token({g,p,list}:{g:View,p:number,list:Spot[]}){
  const who=g.players[p],group=useRef<T.Group>(null),trip=useRef<{from:number,steps:number,t:number,hop:number}|null>(null)
  const geo=useMemo(()=>build(vehicle(who.token,colors[who.token])).geometry,[who.token])
  useEffect(()=>()=>geo.dispose(),[geo])
  const here=g.players.flatMap((q,i)=>!q.out&&q.pos===who.pos?[i]:[])
  const rest=stand(list[who.pos],here.indexOf(p),here.length)
  const mine=g.order[g.turn]===p&&g.phase!=='results'
  useGameEvents(e=>{
    if(e.type==='sync')trip.current=null
    if(e.type==='move'&&e.p===p&&!still()){trip.current={from:e.from,steps:e.steps,t:0,hop:0};if(group.current)camera.track(group.current)}
  })
  const yaw=(i:number)=>-list[i].side*Math.PI/2
  useFrame(({clock},dt)=>{
    const o=group.current
    if(!o)return
    const step=Math.min(dt,.05),n=list.length
    let x=rest.x,z=rest.z,y=DECK,size=rest.scale,turn=yaw(who.pos),squash=1
    const go=trip.current
    if(go){
      go.t+=dt*1000/HOP_MS
      const k=Math.min(go.t,go.steps),i=Math.min(go.steps-1,Math.floor(k)),f=k-i
      const a=stand(list[(go.from+i)%n],0,1),b=stand(list[(go.from+i+1)%n],0,1),s=f*f*(3-2*f)
      x=a.x+(b.x-a.x)*s
      z=a.z+(b.z-a.z)*s
      y=DECK+Math.sin(f*Math.PI)*.42
      size=.92
      squash=1+Math.sin(f*Math.PI)*.1-(f<.12||f>.88?.12:0)
      turn=yaw((go.from+i+(f>.5?1:0))%n)
      if(go.hop<i){go.hop=i;fx.puff(new T.Vector3(a.x,.12,a.z),.09)}
      // Hold the last tile until the next snapshot says where to stand.
      if(go.t>go.steps+3)trip.current=null
      o.position.set(x,y,z)
    }else{
      o.position.x=T.MathUtils.damp(o.position.x,x,9,step)
      o.position.z=T.MathUtils.damp(o.position.z,z,9,step)
      o.position.y=T.MathUtils.damp(o.position.y,y+(mine&&!still()?Math.abs(Math.sin(clock.elapsedTime*2.6))*.07:0),14,step)
    }
    const s=T.MathUtils.damp(o.scale.x,size,9,step)
    o.scale.set(s,s*squash,s)
    const gap=Math.atan2(Math.sin(turn-o.rotation.y),Math.cos(turn-o.rotation.y))
    o.rotation.y+=gap*(1-Math.exp(-step*16))
  })
  useEffect(()=>{if(trip.current&&trip.current.t>=trip.current.steps-.2)trip.current=null},[g])
  if(who.out)return null
  return <group ref={group} position={[rest.x,DECK,rest.z]} rotation={[0,yaw(who.pos),0]} scale={rest.scale}>
    <mesh geometry={geo} castShadow><Paint/></mesh>
    <mesh position={[0,.012,0]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={mine?[.36,.44,40]:[.36,.39,40]}/><meshBasicMaterial color={mine?'#ffc93c':colors[who.token]} transparent opacity={mine?1:.65}/></mesh>
    {mine&&<group position={[0,1.05,0]}><Tag className="nameplate" color={colors[who.token]} text={who.name+(p===g.me?' (you)':'')}/></group>}
  </group>
}

const DIE=.72
const pips:Record<number,number[][]>={1:[[0,0]],2:[[-1,-1],[1,1]],3:[[-1,-1],[0,0],[1,1]],4:[[-1,-1],[-1,1],[1,-1],[1,1]],5:[[-1,-1],[-1,1],[1,-1],[1,1],[0,0]],6:[[-1,-1],[-1,0],[-1,1],[1,-1],[1,0],[1,1]]}
const normals:Record<number,T.Vector3>={1:new T.Vector3(0,1,0),6:new T.Vector3(0,-1,0),2:new T.Vector3(0,0,1),5:new T.Vector3(0,0,-1),3:new T.Vector3(1,0,0),4:new T.Vector3(-1,0,0)}
const up=new T.Vector3(0,1,0)
function dotsGeometry(){
  return mergeGeometries(Object.entries(pips).flatMap(([v,list])=>{
    const q=new T.Quaternion().setFromUnitVectors(up,normals[+v])
    return list.map(([a,b])=>new T.SphereGeometry(v==='1'?.095:.072,14,8).scale(1,.32,1).translate(a*.19,DIE/2,b*.19).applyQuaternion(q))
  }))!
}
function Dice({roll}:{roll:number[]}){
  const group=useRef<T.Group>(null),t=useRef(9),[body,dots]=useMemo(()=>[new RoundedBoxGeometry(DIE,DIE,DIE,4,.11),dotsGeometry()],[])
  const faces=roll.length?roll:[5,3]
  const ends=useMemo(()=>faces.map((v,i)=>new T.Quaternion().setFromAxisAngle(up,[.42,-.5][i]).multiply(new T.Quaternion().setFromUnitVectors(normals[v],up))),[faces.join()])
  useGameEvents(e=>{if(e.type==='roll'){t.current=0;camera.home()}if(e.type==='sync')t.current=9})
  useFrame((_,dt)=>{
    t.current+=dt
    group.current?.children.forEach((d,i)=>{
      const k=Math.min(1,t.current/(1.02+i*.12)),left=(1-k)**2,rest=[[-.85,-.55],[.85,-.35]][i]
      // A fixed path that always ends on the face the server chose.
      const bounce=Math.abs(Math.cos(k*Math.PI*3.5))*(1-k)**1.4*1.9
      d.position.set(rest[0]-left*(2.6-i),.09+DIE/2+bounce,rest[1]+left*(1.9-i*.7))
      const axis=new T.Vector3(1,.35,i?-.8:.7).normalize()
      d.quaternion.setFromAxisAngle(axis,left*(17+i*3)).multiply(ends[i])
    })
  })
  return <group ref={group}>{[0,1].map(i=><group key={i}>
    <mesh geometry={body} castShadow><meshStandardMaterial color="#fdf3dc" roughness={.28}/></mesh>
    <mesh geometry={dots}><meshStandardMaterial color="#3a1510" roughness={.4}/></mesh>
  </group>)}</group>
}

/** Coins, floating amounts, petals and camera moves that follow game events. */
function Director({g,list}:{g:View,list:Spot[]}){
  const [notes,setNotes]=useState<{id:number,x:number,z:number,text:string,good:boolean}[]>([]),serial=useRef(0)
  const bank=new T.Vector3(0,.3,.6)
  // Read the newest positions: events can arrive just before the shown state catches up.
  const live=useGame().live??g
  const at=(p:number)=>{const s=list[live.players[p]?.pos??0];return new T.Vector3(s.x,.3,s.z)}
  const plot=(i:number)=>new T.Vector3(list[i].px,.4,list[i].pz)
  function note(v:T.Vector3,amount:number){
    if(!amount)return
    const id=++serial.current
    setNotes(n=>[...n.slice(-7),{id,x:v.x,z:v.z,text:(amount>0?'+':'')+money(amount),good:amount>0}])
    window.setTimeout(()=>setNotes(n=>n.filter(x=>x.id!==id)),1700)
  }
  useGameEvents(e=>{
    switch(e.type){
      case 'turn':camera.home();break
      case 'land':camera.focus(list[e.tile].x,list[e.tile].z,17,2.2);break
      case 'buy':fx.coins(at(e.p),bank);note(at(e.p),-e.amount);camera.focus(list[e.tile].px,list[e.tile].pz,8.2,GROW+.6);break
      case 'upgrade':fx.coins(at(e.p),bank);note(plot(e.tile),-e.amount);camera.focus(list[e.tile].px,list[e.tile].pz,8.2,GROW+.6);break
      case 'rent':fx.coins(at(e.p),plot(e.tile),14);note(at(e.p),-e.amount);note(plot(e.tile),e.amount);break
      case 'paid':fx.coins(at(e.p),bank);note(at(e.p),-e.amount);break
      case 'gain':case 'loan':fx.coins(bank,at(e.p));note(at(e.p),e.amount);break
      case 'sell':fx.coins(plot(e.tile),at(e.p));note(at(e.p),e.amount);break
      case 'settle':live.owners.forEach((o,i)=>{if(o>=0)fx.coins(plot(i),at(o),2)});e.rows.forEach(r=>note(at(r.p),r.gross-r.upkeep+r.civic));camera.home();break
      case 'over':fx.petals(0,0,200,16,4)
    }
  })
  const wet=g.mods.some(m=>m.title==='Monsoon disruption'),party=g.mods.some(m=>/Festival|Wedding/.test(m.title)),next=useRef(0)
  useFrame((_,dt)=>{
    if(wet)fx.rain()
    if((party||g.phase==='results')&&(next.current-=dt)<0){next.current=.35;fx.petals(0,0,2,16)}
  })
  return notes.map(n=><group key={n.id} position={[n.x,1,n.z]}><Tag className={'float '+(n.good?'good':'')} text={n.text}/></group>)
}

function Sun({progress,wet,quality}:{progress:number,wet:boolean,quality:Quality}){
  // Morning at round one, golden hour by the last.
  const warm=useMemo(()=>new T.Color('#fff0d8').lerp(new T.Color('#ffb36b'),progress*.8),[progress])
  const low=1-progress*.42
  return <>
    <hemisphereLight args={[wet?'#b9c9d4':'#dfeaf5','#8a6a45',wet?.6:.45]}/>
    <directionalLight key={quality} position={[-9-progress*5,17*low,7]} color={wet?'#cfd8df':warm} intensity={wet?1.4:2.35} castShadow={quality!=='low'}
      shadow-mapSize={quality==='high'?[2048,2048]:[1536,1536]} shadow-bias={-.0004} shadow-normalBias={.025}
      shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={12} shadow-camera-bottom={-12} shadow-camera-near={2} shadow-camera-far={42}/>
  </>
}

/** A slideshow of the finished board for the landing page. */
function useDemo(board:Board,on:boolean){
  const [levels,set]=useState<number[]>(()=>board.tiles.map((t,i)=>t.price?t.upgrades.length?(i*7)%4:1:0))
  useEffect(()=>{
    if(!on||still())return
    const shops=board.tiles.flatMap((t,i)=>t.upgrades.length?[i]:[])
    const id=window.setInterval(()=>set(l=>{
      const n=[...l]
      for(let k=0;k<2;k++){const i=shops[Math.floor(Math.random()*shops.length)];n[i]=(n[i]+1)%4}
      return n
    }),2600)
    return ()=>clearInterval(id)
  },[board,on])
  return levels
}

function Stage({g,select,selected,quality}:{g?:View,select:(i:number)=>void,selected:number,quality:Quality}){
  const board=g?boardOf(g):boards.bharat,list=useMemo(()=>spots(board.tiles.length),[board])
  const playing=!!g?.owners.length,demo=useDemo(board,!playing),{roll}=useGame()
  useCameraFocus(!playing)
  const wet=!!g?.mods.some(m=>m.title==='Monsoon disruption')
  const hit=(e:ThreeEvent<MouseEvent>)=>{
    // A drag also ends in a click, so ignore presses that moved.
    if(e.delta>6)return
    const i=tileAt(list,e.point.x,e.point.z)
    if(i>=0){e.stopPropagation();select(i)}
  }
  const s=list[selected]
  return <>
    <Sun progress={g&&playing?Math.min(1,(g.round-1)/Math.max(1,g.settings.rounds-1)):.25} wet={wet} quality={quality}/>
    <Case/>
    <Track board={board} list={list} quality={quality}/>
    <Gardens board={board} list={list}/>
    <World/>
    {playing&&<mesh position={[0,.12,0]} rotation={[-Math.PI/2,0,0]} onClick={hit}><planeGeometry args={[EDGE*2,EDGE*2]}/><meshBasicMaterial transparent opacity={0} depthWrite={false}/></mesh>}
    {board.tiles.map((t,i)=>t.price>0&&<Site key={board.id+i} sector={t.sector!} spot={list[i]} level={playing?g!.levels[i]:demo[i]}/>)}
    {playing&&g!.owners.map((o,i)=>o>=0&&<Mark key={i} spot={list[i]} color={colors[g!.players[o].token]} level={g!.levels[i]} pledged={!!g!.players[o].loan?.tiles.includes(i)}/>)}
    {playing&&g!.players.map((_,p)=><Token key={g!.match+p} g={g!} p={p} list={list}/>)}
    {playing&&s&&[[0,-s.d/2,s.w+.08,.08],[0,s.d/2,s.w+.08,.08],[-s.w/2,0,.08,s.d],[s.w/2,0,.08,s.d]].map(([x,z,w,d],i)=><mesh key={i} position={[s.x+x,DECK+.03,s.z+z]}><boxGeometry args={[w,.07,d]}/><meshBasicMaterial color="#ffc21f"/></mesh>)}
    {playing&&g!.auction&&<Beacon spot={list[g!.auction.tile]}/>}
    <Dice roll={playing?(roll.length?roll:g!.dice):[]}/>
    {playing&&<Director g={g!} list={list}/>}
    <Fx/>
  </>
}
/** A light column over the business being auctioned. */
function Beacon({spot}:{spot:Spot}){
  const m=useRef<T.Mesh>(null)
  useFrame(({clock})=>{if(m.current)(m.current.material as T.MeshBasicMaterial).opacity=.2+Math.sin(clock.elapsedTime*4)*.07})
  return <mesh ref={m} position={[spot.px,1.6,spot.pz]}><cylinderGeometry args={[.55,.5,3.2,28,1,true]}/><meshBasicMaterial color="#ffd873" transparent opacity={.2} side={T.DoubleSide} depthWrite={false}/></mesh>
}

export function Scene({select,selected}:{select:(i:number)=>void,selected:number}){
  const {shown}=useGame(),quality=useQuality()
  return <Canvas key={quality==='low'?'low':'full'} shadows={quality==='low'?false:'percentage'} dpr={quality==='low'?1:[1,1.5]}
    camera={{fov:30,near:1,far:200,position:[0,24,20]}} gl={{antialias:quality!=='high',powerPreference:'high-performance'}}
    onCreated={({gl})=>{gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=1}} aria-hidden="true">
    <color attach="background" args={['#0a3638']}/>
    <fog attach="fog" args={['#0a3638',44,78]}/>
    <PerformanceMonitor flipflops={2} onDecline={()=>setQuality(quality==='high'?'medium':'low',true)}/>
    <Suspense fallback={null}>
      <Stage g={shown} select={select} selected={selected} quality={quality}/>
      <Environment resolution={128} frames={1} environmentIntensity={.62}>
        <color attach="background" args={['#6d6a62']}/>
        <Lightformer intensity={3} color="#ffe2b8" position={[-6,8,4]} scale={[9,6,1]} target={[0,0,0]}/>
        <Lightformer intensity={1.4} color="#bcd8ff" position={[7,6,-5]} scale={[8,5,1]} target={[0,0,0]}/>
        <Lightformer intensity={1} color="#ffffff" position={[0,10,0]} rotation={[Math.PI/2,0,0]} scale={[7,7,1]}/>
      </Environment>
    </Suspense>
    <OrbitControls makeDefault enableDamping dampingFactor={.09} minDistance={7} maxDistance={95} minPolarAngle={.02} maxPolarAngle={1.12}
      minAzimuthAngle={-.85} maxAzimuthAngle={.85} screenSpacePanning={false} enabled={!!shown?.owners.length}/>
    {quality==='high'&&<EffectComposer multisampling={0}>
      <N8AO quality="performance" aoRadius={.55} intensity={2.2} distanceFalloff={.6} halfRes color="#1c0d05"/>
      <Bloom intensity={.28} luminanceThreshold={.92} mipmapBlur/>
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC}/>
      <HueSaturation saturation={-.04}/>
      <Vignette eskil={false} offset={.22} darkness={.52}/>
      <SMAA/>
    </EffectComposer>}
  </Canvas>
}
