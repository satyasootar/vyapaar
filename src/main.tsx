import {Component,lazy,Suspense,useState,type ReactNode} from 'react'
import {createRoot} from 'react-dom/client'
import '@fontsource/rozha-one/400.css'
import '@fontsource/khand/600.css'
import '@fontsource/khand/700.css'
import '@fontsource/mukta/400.css'
import '@fontsource/mukta/600.css'
import './style.css'
import {Landing,Lobby,Match,TileList} from './Hud.tsx'
import {useGame} from './net.ts'
import {useSound} from './sound.ts'

const Scene=lazy(()=>import('./Scene.tsx').then(m=>({default:m.Scene})))
const webgl=(()=>{try{return !!document.createElement('canvas').getContext('webgl2')}catch{return false}})()

/** The game stays playable from the panels if 3D is missing or fails. */
class Guard extends Component<{children:ReactNode,fallback:ReactNode},{failed:boolean}>{
  state={failed:!webgl}
  static getDerivedStateFromError(){return {failed:true}}
  componentDidCatch(e:Error){console.error('3D view stopped:',e)}
  render(){return this.state.failed?this.props.fallback:this.props.children}
}
function App(){
  const {shown:g}=useGame(),[selected,select]=useState(-1)
  useSound(g?.me??-1)
  const playing=g&&g.phase!=='lobby'
  return <>
    <div className="stage"><Guard fallback={playing?<div className="flat book"><p>3D is not available in this browser, so here is the board as a list.</p><TileList g={g} pick={select}/></div>:null}>
      <Suspense fallback={<p className="loading">Setting up the board…</p>}><Scene select={select} selected={selected}/></Suspense>
    </Guard></div>
    {!g?<Landing/>:playing?<Match g={g} selected={selected} select={select}/>:<Lobby g={g}/>}
  </>
}
createRoot(document.getElementById('root')!).render(<App/>)
