import {useEffect,useMemo,useRef} from 'react'
import {useFrame} from '@react-three/fiber'
import * as T from 'three'
import {build,kit,paint as c,random,vehicle} from './kit.ts'
import {EDGE,INNER,TRACK,paintCanvas,wood} from './layout.ts'
import {fx} from './fx.tsx'
import {still} from './net.ts'

// The miniature India inside the track: snow peaks north, desert west, tea hills east, sea south.
const RAIL={x:3.5,z:3.0,r:.7}
const smooth=T.MathUtils.smoothstep
const wave=(x:number,z:number)=>Math.sin(x*2.1+z*.7)*.5+Math.sin(x*4.7-z*3.1+1)*.3+Math.sin(x*9.1+z*7.3)*.2
export function height(x:number,z:number){
  const ax=Math.abs(x),az=Math.abs(z)
  const clear=smooth(Math.max(ax-RAIL.x,az-RAIL.z),.18,.75)*smooth(INNER-Math.max(ax,az),0,.4)
  if(!clear)return 0
  const north=smooth(-z,2.9,3.8),south=smooth(z,2.7,3.5)*smooth(3.6-ax,-.6,.4)
  const west=smooth(-x,3.2,4)*(1-north),east=smooth(x,3.2,4)*(1-north)
  const peaks=Math.max(0,1-Math.abs(((x+6.1)%1.75)-.875)/.95)*(.62+.42*Math.sin(x*1.9+1))*(1-Math.abs(z+4.2)/1.35)
  const hills=Math.floor((.16+.2*Math.max(0,wave(x*.55,z*.6)))*14)/14
  return clear*(north*Math.max(.05,peaks*1.02+wave(x*2,z*2)*.07)+west*(.06+.05*Math.sin(x*3+z*5))+east*hills-south*.28)
}
function ground(){
  const n=96,geo=new T.PlaneGeometry(INNER*2,INNER*2,n,n).rotateX(-Math.PI/2).toNonIndexed()
  const p=geo.attributes.position,color=new Float32Array(p.count*3),r=random(5),rgb=new T.Color()
  for(let i=0;i<p.count;i++)p.setY(i,height(p.getX(i),p.getZ(i)))
  for(let i=0;i<p.count;i+=3){
    const x=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3,z=(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3,y=(p.getY(i)+p.getY(i+1)+p.getY(i+2))/3
    const pick=y<-.04?'#e8cf94':z<-3&&y>.5?'#ffffff':z<-3&&y>.24?'#8b8478':x<-3.55&&z>-3.2?'#e3b468':x>3.55&&z>-3.2?(Math.floor(y*14)%2?'#4c8740':'#639a48'):z>2.95&&Math.abs(x)<4.4?'#ead6a0':'#7a9a4c'
    rgb.set(pick).offsetHSL(0,0,(r()-.5)*.05)
    for(let k=0;k<3;k++)rgb.toArray(color,(i+k)*3)
  }
  geo.setAttribute('color',new T.BufferAttribute(color,3))
  geo.computeVertexNormals()
  return geo
}
function scenery(){
  const k=kit(),r=random(23),y=(x:number,z:number)=>height(x,z)-.01
  const at=(x:number,z:number,fn:()=>void)=>{
    const from=k.parts.length
    fn()
    for(const p of k.parts.slice(from))p.p=[p.p[0]+x,p.p[1]+y(x,z),p.p[2]+z]
  }
  // Railway sleepers and rails
  const loop=railPath(),len=loop.getLength(),count=Math.round(len/.17)
  for(let i=0;i<count;i++){
    const p=loop.getPointAt(i/count),d=loop.getTangentAt(i/count),yaw=-Math.atan2(d.y,d.x)
    k.put('box',p.x,.005,p.y,.055,.03,.3,c.wood,'rise',[0,yaw,0])
    for(const s of [-.085,.085])k.put('box',p.x-d.y*s,.035,p.y+d.x*s,.175,.022,.018,'#77706a','rise',[0,yaw,0])
  }
  // Deodars on the lower slopes
  for(let i=0;i<90;i++){
    const x=r()*10.4-5.2,z=-3.5-r()*1.7,h=height(x,z)
    if(h>.34||h<.02)continue
    const s=.7+r()*.6
    k.put('cone',x,h,z,.13*s,.2*s,.13*s,c.leafDark)
    k.put('cone',x,h+.1*s,z,.1*s,.18*s,.1*s,'#2f7540')
  }
  // Desert fort, west
  at(-4.55,-1.2,()=>{
    k.box(0,0,0,.95,.34,.8,c.stone)
    for(const a of [-1,1])for(const b of [-1,1]){k.put('taper',a*.47,0,b*.4,.26,.52,.26,c.sand);k.put('dome',a*.47,.52,b*.4,.17,.1,.17,c.tile)}
    for(let i=0;i<7;i++)k.box(-.36+i*.12,.34,.38,.06,.05,.04,c.sand)
    k.house(0,-.08,.42,.34,1,c.pink,{y:.34,door:false})
    k.chhatri(-.1,.56,-.08,.18,c.cream);k.chhatri(.12,.56,-.08,.18,c.cream)
    k.box(0,0,.41,.16,.22,.03,c.door)
  })
  for(let i=0;i<9;i++)at(-4.9+(i%3)*.33,.2+Math.floor(i/3)*.36,()=>{k.box(0,0,0,.02,.09,.02,c.steel);k.put('box',0,.08,0,.27,.015,.18,c.panel,'rise',[.5,0,0])})
  for(let i=0;i<5;i++)k.palm(-4.95+r()*.9,1.5+r()*.8,.3+r()*.15)
  // Tea hills and a stepped temple, east
  for(let i=0;i<190;i++){
    const x=3.95+r()*1.3,z=-2.7+r()*5
    if(Math.abs(z)<.75)continue
    k.put('ball',x,height(x,z)-.02,z,.11,.09,.11,r()<.5?c.leaf:c.leafLight)
  }
  at(4.55,0,()=>{
    k.box(0,0,0,1.02,.09,1.02,c.stone)
    for(let i=0;i<7;i++)k.box(-.12,.09+i*.13,0,.52-i*.055,.135,.52-i*.055,i%2?c.stone:c.sand)
    k.put('cyl',-.12,1,0,.2,.07,.2,c.sand);k.put('cone',-.12,1.06,0,.07,.18,.07,c.brass)
    k.box(.27,.09,0,.3,.24,.36,c.sand);k.roof(.27,.33,0,.3,.15,.36,c.stone)
    for(const z of [-.42,.42]){k.put('wheel',.2,.09,z*.72,.18,.18,.03,c.tileDark)}
  })
  // White marble monument and a lighthouse by the sea
  at(4.6,3.75,()=>{
    k.box(0,0,0,.95,.06,.8,c.white);k.box(0,.06,0,.46,.28,.4,c.white)
    k.put('cyl',0,.34,0,.24,.08,.24,c.white);k.put('ball',0,.38,0,.3,.32,.3,c.white);k.put('cone',0,.66,0,.05,.14,.05,c.brass)
    for(const a of [-1,1])for(const b of [-1,1]){k.put('taper',a*.4,.06,b*.33,.07,.5,.07,c.white);k.put('dome',a*.4,.56,b*.33,.07,.06,.07,c.white)}
    k.box(0,.06,.2,.13,.2,.02,'#b9c4c9')
  })
  at(-4.6,3.7,()=>{
    k.put('ball',0,-.08,0,.7,.22,.6,'#8b8478')
    for(let i=0;i<4;i++)k.put('cyl',0,.1+i*.16,0,.26-i*.03,.16,.26-i*.03,i%2?c.white:c.red)
    k.put('cyl',0,.74,0,.22,.02,.22,c.dark);k.put('cyl',0,.76,0,.12,.1,.12,c.yellow);k.put('cone',0,.86,0,.18,.1,.18,c.red)
  })
  for(let i=0;i<12;i++){const x=r()*6.8-3.4;k.palm(x,3.32+r()*.12,.3+r()*.16)}
  // Villages and trees on the plain around the tray
  for(let i=0;i<34;i++){
    const side=i%4,u=r()*2-1,x=side<2?u*2.6:(side===2?-1:1)*(4.0+r()*.2),z=side<2?(side?-3.35:-3.42):u*2.2
    if(side<2||Math.abs(z)<.8)continue
    k.tree(x,z,.17+r()*.1,r()<.25?c.bloom:c.leaf)
  }
  return build(k.parts).geometry
}
function railPath(){
  const {x,z,r}=RAIL,s=new T.Shape()
  s.moveTo(-x+r,-z);s.lineTo(x-r,-z);s.absarc(x-r,-z+r,r,-Math.PI/2,0,false)
  s.lineTo(x,z-r);s.absarc(x-r,z-r,r,0,Math.PI/2,false)
  s.lineTo(-x+r,z);s.absarc(-x+r,z-r,r,Math.PI/2,Math.PI,false)
  s.lineTo(-x,-z+r);s.absarc(-x+r,-z+r,r,Math.PI,Math.PI*1.5,false)
  return s
}
function Train(){
  const cars=useRef<(T.Mesh|null)[]>([]),path=useMemo(railPath,[]),t=useRef(0),puff=useRef(0)
  const geos=useMemo(()=>{
    const coach=(color:string)=>{
      const k=kit()
      k.box(0,.07,0,.44,.05,.2,c.dark);k.box(0,.11,0,.44,.2,.22,color);k.box(0,.19,0,.4,.07,.226,c.cream);k.box(0,.31,0,.45,.03,.24,c.white)
      for(const x of [-.14,.14])for(const z of [-.09,.09])k.put('wheel',x,.02,z,.09,.09,.03,c.dark)
      return build(k.parts).geometry
    }
    return [build(vehicle(3,c.leafDark)).geometry,coach(c.red),coach(c.blue),coach(c.red),coach(c.blue)]
  },[])
  useFrame((_,dt)=>{
    if(still())return
    const len=path.getLength()
    t.current=(t.current+Math.min(dt,.05)*.62/len)%1
    cars.current.forEach((m,i)=>{
      if(!m)return
      const u=(t.current-i*.5/len+1)%1,p=path.getPointAt(u),d=path.getTangentAt(u)
      m.position.set(p.x,.03,p.y)
      m.rotation.y=-Math.atan2(d.y,d.x)
    })
    puff.current-=dt
    const engine=cars.current[0]
    if(engine&&puff.current<0){
      puff.current=.32
      fx.puff(new T.Vector3(.16,.45,0).applyQuaternion(engine.quaternion).add(engine.position),.09,'#f4efe6',.5,1.6)
    }
  })
  const start=(i:number)=>{const p=path.getPointAt((1-i*.5/path.getLength())%1);return [p.x,.03,p.y] as const}
  return geos.map((g,i)=><mesh key={i} ref={m=>{cars.current[i]=m}} geometry={g} position={start(i)} scale={.85} castShadow><Paint/></mesh>)
}
function Sea(){
  const geo=useMemo(()=>new T.PlaneGeometry(9.2,2.2,56,14).rotateX(-Math.PI/2),[]),boats=useRef<T.Group>(null)
  const fleet=useMemo(()=>[c.teal,c.red,c.marigold].map(p=>build(vehicle(4,p)).geometry),[])
  useFrame(({clock})=>{
    if(still())return
    const t=clock.elapsedTime,p=geo.attributes.position
    for(let i=0;i<p.count;i++)p.setY(i,Math.sin(p.getX(i)*3+t*1.3)*.012+Math.sin(p.getZ(i)*7-t*1.7)*.01)
    p.needsUpdate=true
    geo.computeVertexNormals()
    boats.current?.children.forEach((b,i)=>{
      const a=t*.12+i*2.1
      b.position.set(Math.cos(a)*(2.5-i*.35),-.09+Math.sin(t*1.6+i)*.012,4.3+Math.sin(a)*.34)
      b.rotation.set(Math.sin(t*1.3+i)*.05,-Math.atan2(Math.cos(a)*.34,-Math.sin(a)*(2.5-i*.35)),0)
    })
  })
  return <>
    <mesh geometry={geo} position={[0,-.07,4.25]} receiveShadow><meshStandardMaterial color="#1fa3b5" roughness={.18} metalness={.1} transparent opacity={.9}/></mesh>
    <group ref={boats}>{fleet.map((g,i)=><mesh key={i} geometry={g} scale={.8} position={[i*1.5-1.5,-.09,4.3]} castShadow><Paint/></mesh>)}</group>
  </>
}
/** The one material every painted model shares its settings with. */
export const Paint=()=><meshStandardMaterial vertexColors roughness={.72} side={T.DoubleSide}/>

const brass={color:'#e8b04a',metalness:.7,roughness:.34,emissive:'#5a3300',emissiveIntensity:.35}
export const TRAY={x:5.5,z:4.5}
function Tray(){
  const top=useMemo(()=>paintCanvas(1100,900,g=>{
    wood(g,1100,900,'#4a2212',3)
    const glow=g.createRadialGradient(550,430,80,550,450,640)
    glow.addColorStop(0,'rgba(190,96,44,.42)')
    glow.addColorStop(1,'rgba(20,6,2,.5)')
    g.fillStyle=glow
    g.fillRect(0,0,1100,900)
    // Cusped border, after the arches on the reference board
    const line=(inset:number,width:number)=>{
      const a=inset,b=inset,w=1100-inset*2,h=900-inset*2,r=74
      g.strokeStyle='#e4b65c'
      g.lineWidth=width
      g.beginPath()
      g.moveTo(a+r*2,b)
      g.lineTo(a+w/2-90,b);g.quadraticCurveTo(a+w/2-40,b,a+w/2,b-26);g.quadraticCurveTo(a+w/2+40,b,a+w/2+90,b)
      g.lineTo(a+w-r*2,b);g.arc(a+w-r,b+0,r,Math.PI,Math.PI/2,true);g.arc(a+w,b+r,r,Math.PI,Math.PI/2,true)
      g.lineTo(a+w,b+h-r*2);g.arc(a+w,b+h-r,r,-Math.PI/2,Math.PI,true);g.arc(a+w-r,b+h,r,-Math.PI/2,Math.PI,true)
      g.lineTo(a+w/2+90,b+h);g.quadraticCurveTo(a+w/2+40,b+h,a+w/2,b+h+26);g.quadraticCurveTo(a+w/2-40,b+h,a+w/2-90,b+h)
      g.lineTo(a+r*2,b+h);g.arc(a+r,b+h,r,0,-Math.PI/2,true);g.arc(a,b+h-r,r,0,-Math.PI/2,true)
      g.lineTo(a,b+r*2);g.arc(a,b+r,r,Math.PI/2,0,true);g.arc(a+r,b,r,Math.PI/2,0,true)
      g.stroke()
    }
    line(62,5)
    line(78,1.6)
    g.fillStyle='#f0c874'
    g.textAlign='center'
    g.font='142px "Rozha One", serif'
    g.fillText('Vyapaar',550,745)
    for(const x of [-1,1])for(let i=0;i<3;i++){
      g.beginPath()
      g.ellipse(550+x*(330+i*34),700,11-i*3,5,0,0,7)
      g.fill()
    }
  }),[])
  useEffect(()=>()=>top.dispose(),[top])
  const {x,z}=TRAY
  return <group position={[0,.02,0]}>
    <mesh position={[0,.05,0]} rotation={[-Math.PI/2,0,0]} receiveShadow><planeGeometry args={[x,z]}/><meshStandardMaterial map={top} roughness={.45}/></mesh>
    {[[0,-z/2,x+.2,.16],[0,z/2,x+.2,.16],[-x/2,0,.16,z+.2],[x/2,0,.16,z+.2]].map(([a,b,w,d],i)=>
      <mesh key={i} position={[a,.1,b]} castShadow receiveShadow><boxGeometry args={[w,.2,d]}/><meshStandardMaterial {...brass}/></mesh>)}
  </group>
}

/** Walnut case, brass corners, and the block-printed cloth it stands on. */
export function Case(){
  const [grain,cloth]=useMemo(()=>[
    paintCanvas(1024,128,g=>wood(g,1024,128,'#5e2f1a',7)),
    paintCanvas(1400,1400,g=>{
      g.fillStyle='#0d4a4c'
      g.fillRect(0,0,1400,1400)
      const r=random(9)
      // Fine warp and weft
      for(let i=0;i<1400;i+=2){g.fillStyle=`rgba(${r()<.5?'255,255,255':'0,0,0'},${r()*.05})`;g.fillRect(0,i,1400,1);g.fillRect(i,0,1,1400)}
      g.translate(700,700)
      const ring=(n:number,radius:number,draw:()=>void)=>{for(let i=0;i<n;i++){g.save();g.rotate(i/n*Math.PI*2);g.translate(0,-radius);draw();g.restore()}}
      const petal=(w:number,h:number,color:string)=>{g.fillStyle=color;g.beginPath();g.moveTo(0,h);g.quadraticCurveTo(w,0,0,-h);g.quadraticCurveTo(-w,0,0,h);g.fill()}
      ring(44,438,()=>{petal(24,30,'#c98f2f');petal(12,18,'#0d4a4c')})
      ring(88,482,()=>petal(7,10,'#b2322c'))
      ring(66,520,()=>{petal(15,24,'#2f8583')})
      ring(132,556,()=>petal(4,6,'#c98f2f'))
      g.strokeStyle='#c98f2f'
      g.lineWidth=2.500
      for(const q of [398,472,496,546]){g.beginPath();g.arc(0,0,q,0,7);g.stroke()}
    })
  ],[])
  const rail=.42,mid=EDGE+rail/2
  return <>
    <mesh position={[0,-.62,0]} rotation={[-Math.PI/2,0,0]} receiveShadow><circleGeometry args={[34,64]}/><meshStandardMaterial map={cloth} color="#ffffff" roughness={.95}/></mesh>
    <mesh position={[0,-.35,0]} receiveShadow castShadow><boxGeometry args={[EDGE*2+.6,.5,EDGE*2+.6]}/><meshStandardMaterial map={grain} roughness={.5}/></mesh>
    {[0,1,2,3].map(i=><group key={i} rotation={[0,i*Math.PI/2,0]}>
      <mesh position={[0,.02,mid]} castShadow receiveShadow><boxGeometry args={[EDGE*2+rail*2,.34,rail]}/><meshStandardMaterial map={grain} roughness={.42}/></mesh>
      <mesh position={[0,.12,EDGE+.015]}><boxGeometry args={[EDGE*2,.1,.05]}/><meshStandardMaterial {...brass}/></mesh>
      <mesh position={[mid-.42,.05,mid]} castShadow><boxGeometry args={[1.35,.38,rail+.09]}/><meshStandardMaterial {...brass}/></mesh>
      <mesh position={[mid,.05,mid-.42]} castShadow><boxGeometry args={[rail+.09,.38,1.35]}/><meshStandardMaterial {...brass}/></mesh>
      <mesh position={[mid,.24,mid]} castShadow><sphereGeometry args={[.13,20,12]}/><meshStandardMaterial {...brass}/></mesh>
      <mesh position={[0,.05,TRACK+.02]}><boxGeometry args={[TRACK*2,.12,.05]}/><meshStandardMaterial {...brass}/></mesh>
      <mesh position={[0,.06,INNER]}><boxGeometry args={[INNER*2+.05,.13,.06]}/><meshStandardMaterial {...brass}/></mesh>
    </group>)}
  </>
}
export function World(){
  const [land,things]=useMemo(()=>[ground(),scenery()],[])
  return <group position={[0,.02,0]}>
    <mesh geometry={land} receiveShadow castShadow><meshStandardMaterial vertexColors roughness={.95}/></mesh>
    <mesh geometry={things} castShadow receiveShadow><Paint/></mesh>
    <Train/><Sea/><Tray/>
  </group>
}
