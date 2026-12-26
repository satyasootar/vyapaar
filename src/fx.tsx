import {useLayoutEffect,useMemo,useRef} from 'react'
import {useFrame} from '@react-three/fiber'
import * as T from 'three'
import {still} from './net.ts'

// Small pooled particles. Each kind is one instanced mesh, so effects cost at most four draw calls.
type Kind='coin'|'puff'|'petal'|'rain'
type Bit={from:T.Vector3,to?:T.Vector3,speed:T.Vector3,age:number,life:number,size:number,color?:string,spin:number}
const caps:Record<Kind,number>={coin:90,puff:160,petal:220,rain:260}
const pools:Record<Kind,Bit[]>={coin:[],puff:[],petal:[],rain:[]}
function add(kind:Kind,b:Partial<Bit>&{from:T.Vector3}){
  if(still()||document.hidden)return
  if(pools[kind].length>=caps[kind])pools[kind].shift()
  pools[kind].push({speed:new T.Vector3(),age:0,life:1,size:.1,spin:Math.random()*6,...b})
}
const spread=(n:number)=>(Math.random()-.5)*n
export const fx={
  /** Coins arc from one place to another. */
  coins(a:T.Vector3,b:T.Vector3,n=9){
    for(let i=0;i<n;i++)add('coin',{from:a.clone().add(new T.Vector3(spread(.3),.2,spread(.3))),to:b.clone().add(new T.Vector3(spread(.3),.15,spread(.3))),age:-i*.06,life:.8,size:.13})
  },
  puff(at:T.Vector3,size=.12,color='#e9dcc0',rise=.35,life=.9){
    add('puff',{from:at.clone(),speed:new T.Vector3(spread(.25),rise,spread(.25)),life,size,color})
  },
  dust(x:number,z:number,n=10,wide=.9){
    for(let i=0;i<n;i++)this.puff(new T.Vector3(x+spread(wide),.12,z+spread(wide)),.1+Math.random()*.1)
  },
  petals(x:number,z:number,n:number,wide:number,high=3){
    for(let i=0;i<n;i++)add('petal',{from:new T.Vector3(x+spread(wide),high+Math.random()*2.5,z+spread(wide)),speed:new T.Vector3(spread(.5),-1.1-Math.random()*.6,spread(.5)),life:4.5,size:.09+Math.random()*.06,color:['#f59a23','#f4bd2c','#e0609a','#fbf8ef'][Math.floor(Math.random()*4)]})
  },
  rain(){
    for(let i=0;i<5;i++)add('rain',{from:new T.Vector3(spread(17),6.5,spread(17)),speed:new T.Vector3(-.8,-11,0),life:.6,size:1})
  }
}
const shape:Record<Kind,()=>T.BufferGeometry>={
  coin:()=>new T.CylinderGeometry(1,1,.22,14),
  puff:()=>new T.IcosahedronGeometry(1,1),
  petal:()=>new T.CircleGeometry(1,6),
  rain:()=>new T.BoxGeometry(.012,.42,.012)
}
const dummy=new T.Object3D(),tint=new T.Color()
function Pool({kind}:{kind:Kind}){
  const mesh=useRef<T.InstancedMesh>(null),geo=useMemo(shape[kind],[kind])
  useLayoutEffect(()=>{mesh.current!.count=0;mesh.current!.frustumCulled=false},[])
  useFrame((_,step)=>{
    const m=mesh.current!,list=pools[kind],dt=Math.min(step,.05)
    let n=0
    for(let i=list.length-1;i>=0;i--){
      const b=list[i]
      b.age+=dt
      if(b.age>b.life){list.splice(i,1);continue}
      if(b.age<0)continue
      const t=b.age/b.life
      dummy.rotation.set(0,0,0)
      let size=b.size
      if(b.to){
        dummy.position.lerpVectors(b.from,b.to,t*t*(3-2*t))
        dummy.position.y+=Math.sin(t*Math.PI)*1.7
        dummy.rotation.set(b.spin+b.age*9,0,b.spin+b.age*5)
        size*=Math.min(1,t*8,(1-t)*8)
      }else{
        dummy.position.copy(b.from).addScaledVector(b.speed,b.age)
        if(kind==='puff')size*=Math.sin(Math.min(1,t*1.15+.12)*Math.PI)
        if(kind==='petal'){dummy.rotation.set(b.spin+b.age*3,b.age*2,b.spin);if(dummy.position.y<.1)dummy.position.y=.1;size*=Math.min(1,(1-t)*4)}
      }
      dummy.scale.setScalar(Math.max(.0001,size))
      dummy.updateMatrix()
      m.setMatrixAt(n,dummy.matrix)
      if(b.color)m.setColorAt(n,tint.set(b.color))
      n++
    }
    m.count=n
    m.instanceMatrix.needsUpdate=true
    if(m.instanceColor)m.instanceColor.needsUpdate=true
  })
  return <instancedMesh ref={mesh} args={[geo,undefined,caps[kind]]} castShadow={kind==='coin'}>
    {kind==='coin'?<meshStandardMaterial color="#f2b73a" metalness={.85} roughness={.28}/>
      :kind==='rain'?<meshBasicMaterial color="#cfe8f2" transparent opacity={.5}/>
      :<meshStandardMaterial roughness={1} side={T.DoubleSide} transparent={kind==='puff'} opacity={kind==='puff'?.75:1}/>}
  </instancedMesh>
}
export const Fx=()=><><Pool kind="coin"/><Pool kind="puff"/><Pool kind="petal"/><Pool kind="rain"/></>
