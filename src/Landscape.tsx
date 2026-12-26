import {useEffect,useRef} from 'react'
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
export function xy(i:number){
  const n=i%12
  return [[n,0],[12,n],[12-n,12],[0,12-n]][Math.floor(i/12)]
}

export function Landscape(){
  const ref=useRef<HTMLCanvasElement>(null)

  useEffect(()=>{
    const canvas=ref.current!
    if(!canvas.getContext('webgl2'))return
    const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-6.5,6.5,6.5,-6.5,.1,80)
    camera.position.set(0,22,12)
    camera.lookAt(0,0,0)
    const sun=new T.DirectionalLight(0xffedce,2.1)
    sun.position.set(-8,14,5)
    scene.add(sun,new T.HemisphereLight(0xfff8ef,0xac8358,1.75))
    const pieces:T.BufferGeometry[]=[]
    function shape(x:number,z:number,y:number,w:number,d:number,h:number,color:string,sides=0,top=0){
      const geo=sides?new T.CylinderGeometry(top,1,1,sides):new T.BoxGeometry()
      const rgb=new T.Color(color)
      const attr=new Float32Array(geo.attributes.position.count*3)
      for(let i=0;i<attr.length;i+=3)rgb.toArray(attr,i)
      geo.setAttribute('color',new T.BufferAttribute(attr,3))
      geo.scale(w,h,d*1.139).translate(x,y+h/2,z*1.139)
      pieces.push(geo)
    }
    function house(x:number,z:number,c:string,size:number){
      const s=size
      shape(x,z,.02,.52*s,.42*s,.38*s,'#ffdda2')
      shape(x,z+.217*s,.02,.13*s,.02,.25*s,'#54301f')
      shape(x,z,.4*s,.45*s,.38*s,.32*s,c,4,.18)
    }
    const roofs=['#bb4625','#17606d','#c67a2d','#8e3722']
    shape(0,0,-.18,10.95,10.95,.16,'#92a552')
    for(let i=0;i<84;i++){
      const z=i/8-5.17
      shape(3.67+Math.sin(z*1.6)*.61,z,0,.93,.35,.012,'#3f9b9e')
    }
    let seed=57
    const rand=()=> (seed=seed*16807%2147483647)/2147483647
    for(let i=0;i<470;i++){
      const x=rand()*10-5,z=rand()*9.8-4.7
      if(Math.abs(x)<3.08&&Math.abs(z)<2.4||Math.abs(x-3.67-Math.sin(z*1.6)*.61)<.6||Math.abs(z+3.4)<.56||Math.abs(z-3.5)<.38)continue
      if(i%7===0)house(x,z,roofs[i%4],.85)
      else{
        const s=.09+rand()*.15
        shape(x,z,0,.045,.045,.28,'#704021')
        shape(x,z,.18,s,s,2.6*s,['#206444','#4c802d','#88a432','#356228'][i%4],7,.24)
      }
    }
    for(const z of [-3.4,3.5]){
      shape(0,z,.03,10.92,.49,.08,'#cfa365')
      for(let i=-24;i<=24;i++)shape(i*.22,z,.12,.075,.33,.04,'#654728')
      for(const offset of [-.1,.1])shape(0,z+offset,.16,10.9,.035,.025,'#403f3a')
      for(let i=0;i<5;i++)shape((z>0?1:-1)*(i*.61+.58),z,.19,.56,.32,.36,i?'#b13720':'#173633')
    }
    for(const x of [-1.2,-.6,0,.6,1.2]){
      const h=x===0?1.1:.65
      shape(x,-2.85,0,.52,.48,h,'#ffeec5')
      shape(x,-2.85,h,.34,.34,.55,'#19827d',12,.12)
      shape(x,-2.85,h+.55,.04,.04,.2,'#ffb428',8)
    }
    const mesh=new T.Mesh(mergeGeometries(pieces),new T.MeshStandardMaterial({vertexColors:true}))
    scene.add(mesh)
    const resize=new ResizeObserver(()=>{
      const w=Math.min(1800,canvas.clientWidth*devicePixelRatio)
      renderer.setSize(w,w,false)
      renderer.render(scene,camera)
    })
    resize.observe(canvas)
    return ()=>{resize.disconnect();mesh.geometry.dispose();mesh.material.dispose();renderer.dispose()}
  },[])
  return <canvas ref={ref} aria-hidden="true"/>
}
