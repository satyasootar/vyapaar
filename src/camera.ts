import {useFrame,useThree} from '@react-three/fiber'
import {useEffect,useRef} from 'react'
import * as T from 'three'
import {still} from './net.ts'

type Goal={x:number,z:number,distance:number,polar:number,azimuth:number,until?:number,track?:T.Object3D}
const TILT=.7
let goal:Goal|null=null,following=localStorage.getItem('follow')!=='off',home=30,wide=0,low=1
const now=()=>performance.now()/1000

/** Any component can point the camera. A drag, pinch or scroll by the player always wins. */
export const camera={
  get following(){return following},
  set following(on:boolean){following=on;localStorage.setItem('follow',on?'on':'off')},
  overview(){goal={x:wide,z:low,distance:home,polar:TILT,azimuth:0}},
  top(){goal={x:wide,z:0,distance:home*1.06,polar:.02,azimuth:0}},
  look(x:number,z:number,distance=11){goal={x,z:z+distance*.06,distance,polar:.82,azimuth:0}},
  /** A short automatic look, skipped when the player turned following off. */
  focus(x:number,z:number,distance:number,seconds:number){
    if(following&&!still())goal={x:x*.86,z:z*.86+distance*.1,distance,polar:.84,azimuth:0,until:now()+seconds}
  },
  track(o:T.Object3D){if(following&&!still())goal={x:0,z:0,distance:17,polar:.72,azimuth:0,track:o}},
  home(){if(following)this.overview()},
  zoom(by:number){goal=null;push*=by}
}
let push=1

type Controls={target:T.Vector3,update():void,addEventListener(t:string,f:()=>void):void,removeEventListener(t:string,f:()=>void):void}
export function useCameraFocus(attract:boolean){
  const {camera:cam,controls,size,scene}=useThree(),first=useRef(true)
  const c=controls as unknown as Controls|null
  useEffect(()=>{
    // Fit the whole board beside the panels on wide screens, and across the width on tall ones.
    const aspect=size.width/size.height
    home=Math.max(attract?39:34.5,38/aspect)
    low=attract?.35:1.05
    if(scene.fog instanceof T.Fog){scene.fog.near=home+12;scene.fog.far=home+48}
    wide=attract&&aspect>1.15?-5.4:0
    if(first.current||attract){camera.overview()}
  },[size.width,size.height,attract])
  useEffect(()=>{
    if(!c)return
    const stop=()=>{goal=null}
    c.addEventListener('start',stop)
    return ()=>c.removeEventListener('start',stop)
  },[c])
  useFrame(({clock},step)=>{
    if(!c)return
    if(push!==1){
      cam.position.sub(c.target).multiplyScalar(push).add(c.target)
      push=1
      c.update()
    }
    if(goal?.until&&now()>goal.until)camera.overview()
    if(!goal)return
    const g=goal
    if(g.track){g.x=g.track.position.x*.72;g.z=g.track.position.z*.72}
    const k=first.current||still()?1:1-Math.exp(-Math.min(step,.05)*2.6)
    first.current=false
    const offset=new T.Spherical().setFromVector3(cam.position.clone().sub(c.target))
    const sway=attract&&!still()?Math.sin(clock.elapsedTime*.16)*.24:g.azimuth
    offset.radius+=(g.distance-offset.radius)*k
    offset.phi+=(g.polar-offset.phi)*k
    offset.theta+=(sway-offset.theta)*k
    offset.makeSafe()
    c.target.lerp(new T.Vector3(g.x,0,g.z),k)
    cam.position.setFromSpherical(offset).add(c.target)
    c.update()
    if(!attract&&!g.track&&!g.until&&Math.abs(g.distance-offset.radius)<.02&&Math.abs(g.polar-offset.phi)<.002&&c.target.distanceTo(new T.Vector3(g.x,0,g.z))<.02)goal=null
  })
}
