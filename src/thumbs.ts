import * as T from 'three'
import type {Sector} from './board.ts'
import {colors} from './game.ts'
import {build,plan,vehicle,type Part} from './kit.ts'

// Interface pictures are photographs of the real board models, taken once and kept.
const shots=new Map<string,string>()
let studio:{gl:T.WebGLRenderer,scene:T.Scene,cam:T.PerspectiveCamera,mesh:T.Mesh}|null|undefined
function shoot(key:string,parts:()=>Part[],eye:[number,number,number],aim:number){
  let url=shots.get(key)
  if(url!==undefined)return url
  if(studio===undefined)try{
    const gl=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
    gl.setSize(200,200)
    gl.toneMapping=T.ACESFilmicToneMapping
    gl.toneMappingExposure=1.15
    const scene=new T.Scene(),sun=new T.DirectionalLight('#fff0d8',3.4)
    sun.position.set(-3,6,4)
    const mesh=new T.Mesh(undefined,new T.MeshStandardMaterial({vertexColors:true,roughness:.7,side:T.DoubleSide}))
    scene.add(sun,new T.HemisphereLight('#e8f1ff','#a58258',1.5),mesh)
    studio={gl,scene,cam:new T.PerspectiveCamera(26,1,.1,20),mesh}
  }catch{studio=null}
  if(!studio)return ''
  const {gl,scene,cam,mesh}=studio
  mesh.geometry=build(parts()).geometry
  cam.position.set(...eye)
  cam.lookAt(0,aim,0)
  gl.render(scene,cam)
  url=gl.domElement.toDataURL()
  mesh.geometry.dispose()
  shots.set(key,url)
  return url
}
export const photo=(sector:Sector,level:number)=>shoot(sector+level,()=>plan(sector,level),[1.15,1.9,2.5],.32)
export const portrait=(token:number)=>shoot('v'+token,()=>vehicle(token,colors[token]),[.75,.75,1.35],.2)
