import {useEffect,useRef,useState,type CSSProperties} from 'react'
import {active,canBid,colors,money,nextBid,rates,worth,type Game} from './game'
import {tiles} from './board'
import {xy} from './Landscape'

// Source rectangles in the supplied 1536 × 1024 board illustration.
function art(x:number,y:number,w:number,h:number):CSSProperties{
  return {backgroundSize:153600/w+'% '+102400/h+'%',backgroundPosition:100*x/(1536-w)+'% '+100*y/(1024-h)+'%'}
}
const homes=[[79,295],[79,350],[870,296],[868,352],[869,463],[79,518],[79,632],[869,741]]
const stages=[[1033,155],[1033,430],[1033,705],[1292,705]]
export function Property({i,level=0,large=false}:{i:number,level?:number,large?:boolean}){
  const t=tiles[i]
  const [x,y]=homes[i%homes.length], [sx,sy]=stages[level]
  const pic=t.kind==='Transport'?art(867,629,70,91)
    :t.kind==='Business'?large||level?art(sx,sy,198,158):art(x,y,59,50)
    :i===0?art(132,185,82,56):i===24?art(799,845,78,43):art(788,108,56,69)
  return <span aria-hidden className="art" style={pic}/>
}
export function Deed({i,g}:{i:number,g?:Game}){
  const t=tiles[i],owner=g?.owners[i]??-1,level=g?.levels[i]??0
  const values=g?rates(g,i):{rent:t.rent,net:t.income-t.upkeep}
  return <section className="deed">
    <div className="portrait"><Property i={i} level={level} large/></div>
    <div><small>{t.price?owner<0?'FOR SALE · '+money(t.price):g!.players[owner].name+' · LEVEL '+level:t.kind}</small>
      <h3>{t.name}</h3>
      {!!t.price&&<div>Rent {money(values.rent)} · Net {money(values.net)}/round</div>}
    </div>
  </section>
}

export function Portfolios({g,me,inspect}:{g:Game,me:number,inspect:(i:number)=>void}){
  return <section className="portfolios" aria-label="Player portfolios">
    {g.players.map((player,id)=>{
      const owned=g.owners.flatMap((owner,i)=>owner===id?[i]:[])
      const income=owned.reduce((total,i)=>total+rates(g,i).net,0)
      const turn=active(g)===id&&g.phase!=='results'&&g.phase!=='auction'
      return <section key={id} className="portfolio" aria-label={player.name}>
        <header style={{borderLeftColor:colors[id]}}>
          <i style={{background:colors[id]}}>{id+1}</i>
          <h2>{player.name}{id===me?' (you)':''}</h2>
          {turn&&<small>Playing</small>}
        </header>
        <dl>
          <div><dt>Cash</dt><dd>{money(player.cash)}</dd></div>
          <div><dt>Net worth</dt><dd>{money(worth(g,id))}</dd></div>
          <div><dt>Net / round</dt><dd>{money(income)}</dd></div>
        </dl>
        <div className="holdings">{owned.length} {owned.length===1?'property':'properties'}{player.permit&&<span>Travel permit</span>}</div>
        {owned.map(i=><button className="asset" key={i} onClick={()=>inspect(i)}>
          <Property i={i} level={g.levels[i]}/>
          <span>{tiles[i].name}</span>
          <b>{tiles[i].kind==='Transport'?'Transport':'Level '+g.levels[i]}</b>
        </button>)}
      </section>
    })}
  </section>
}

export function BidList({g,me}:{g:Game,me:number}){
  const settled=g.phase==='end'
  const winner=settled?g.owners[g.players[active(g)].pos]:g.leader
  return (
    <ul className="bidders" aria-live="polite" aria-label="Bidders">
      {g.players.map((player,id)=>{
        const bid=g.bids[id]
        const status=bid===null?!settled&&canBid(g,id)?'Deciding':'Cannot bid':bid===0?'Folded':id===winner?(settled?'Won':'Leading'):'Outbid'
        return <li key={id} className={winner===id?'leader':''}>
          <i style={{background:colors[id]}}>{id+1}</i>
          <span>{player.name}{id===me?' (you)':''}</span>
          <span>{status}</span><b>{bid?money(bid):'—'}</b>
        </li>
      })}
    </ul>
  )
}

export function Auction({g,me,act,error}:{g:Game,me:number,error:string,act:(action:string)=>void}){
  const popup=useRef<HTMLDialogElement>(null)
  useEffect(()=>{popup.current?.showModal()},[])
  const [amount,set]=useState('')
  const min=nextBid(g),max=Math.min(g.players[me].cash,tiles[g.players[active(g)].pos].price*3)
  const offer=amount?Number(amount):min
  const eligible=canBid(g,me)
  const waiting=g.players.filter((_,id)=>canBid(g,id)).length
  return <>
    <button onClick={()=>popup.current?.showModal()}>View auction · {waiting} pending</button>
    <dialog className="auction" ref={popup} aria-labelledby="auctionTitle">
    <header><h2 id="auctionTitle">Live auction</h2><b>{waiting} pending</b></header>
    <Deed i={g.players[active(g)].pos} g={g}/>
    <p>One bid per player. Bid or fold once. The highest bid wins when everyone has decided.</p>
    <BidList g={g} me={me}/>
    {eligible&&<>
    <form onSubmit={e=>{e.preventDefault();act('bid:'+offer);set('')}}>
      <label>Bid amount in ₹<input type="number" min={min} max={max} step="500" placeholder={String(min)} value={amount} onChange={e=>set(e.target.value)}/></label>
      <button disabled={offer<min||offer>max||offer%500!==0}>Bid {money(offer)}</button>
    </form>
    <div>Minimum {money(min)} · Maximum {money(max)}</div>
    <button className="fold" onClick={()=>act('fold')}>Fold</button>
    </>}
    {error&&<p role="alert">{error}</p>}
    <button className="alt" onClick={()=>popup.current?.close()}>Back to board</button>
    </dialog>
  </>
}

const faces=['','5','19','159','1379','13579','134679']
const angles=[[0,0],[0,0],[90,0],[0,90],[0,-90],[-90,0],[0,180]]
export function Dice({g,rolling}:{g?:Game,rolling:boolean}){
  return <div className="dice" aria-label={'Dice '+(g?.dice.join(' and ')||'ready')}>
    {(g?.dice.length?g.dice:[5,3]).map((n,j)=>{
      const [rx,ry]=angles[n]
      return <div key={j} className="shadow">
        <div className={'cube '+(rolling?'rolling':'')} style={{'--rx':-rx+'deg','--ry':-ry+'deg'} as CSSProperties}>
          {faces.slice(1).map((pattern,k)=>{
            const [x,y]=angles[k+1]
            return <div className="face" key={k} style={{transform:'rotateX('+x+'deg) rotateY('+y+'deg) translateZ(var(--half))'}}>
              {[...pattern].map(v=><b key={v} style={{gridColumn:(+v-1)%3+1,gridRow:Math.ceil(+v/3)}}/>)}
            </div>
          })}
        </div>
      </div>
    })}
  </div>
}

export function useMotion(g?:Game){
  const previous=useRef<Game|undefined>(undefined)
  const [motion,set]=useState<{id:number,pos:number,rolling:boolean}>()
  const id=g?active(g):-1,destination=g?.players[id]?.pos
  useEffect(()=>{
    const old=previous.current
    previous.current=g
    set(undefined)
    if(!g||!old||destination===undefined||id!==active(old)||document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches)return
    const start=old.players[id].pos,steps=(destination-start+tiles.length)%tiles.length
    const delay=g.rollId!==old.rollId?950:0
    if(!steps&&!delay)return
    set({id,pos:start,rolling:!!delay})
    const timers=Array.from({length:steps+1},(_,step)=>window.setTimeout(()=>{
      set(step===steps?undefined:{id,pos:(start+step+1)%tiles.length,rolling:false})
    },delay+135*step))
    return ()=>timers.forEach(clearTimeout)
  },[id,destination,g?.rollId,g?.round])
  return motion
}

export function Tokens({g,motion}:{g:Game,motion:ReturnType<typeof useMotion>}){
  const positions=g.players.map((a,j)=>motion?.id===j?motion.pos:a.pos)
  return positions.map((pos,j)=>{
    const [x,y]=xy(pos)
    const group=positions.flatMap((p,i)=>p===pos?[i]:[])
    const slot=group.indexOf(j),focus=j===active(g)
    const center=(n:number)=>n===0?1:n===12?14:n+1.5
    const cols=Math.min(3,group.length)
    const dx=(slot%cols-(cols-1)/2)*.36,dy=(Math.floor(slot/cols)-Math.floor((group.length-1)/3)/2)*.36
    return <div key={j} className={'token '+(focus?'focus ':'')+(group.length>1?'group':'')} style={{
      left:(center(x)+dx)*100/15+'%',top:(center(y)+dy)*100/15+'%',color:colors[j]}}>
      {focus&&<label>{g.players[j].name}</label>}
      <svg viewBox="0 0 64 52" aria-label={g.players[j].name}>
        <path d="M5 40V13Q5 5 13 5H40L55 23L60 27V40Z" fill="currentColor" stroke="white" strokeWidth="3"/>
        <path d="M8 13Q8 7 15 7H39L43 13Z" fill="#ffc249"/>
        <path d="M37 15H43L51 24H37Z" fill="#b6eceb"/>
        <text x="20" y="34" textAnchor="middle" fontSize="22" fontWeight="bold" fill="white">{j+1}</text>
        {[16,49].map(cx=><circle key={cx} cx={cx} cy="41" r="7" fill="#211916" stroke="#e9bd6f" strokeWidth="3"/>)}
      </svg>
    </div>
  })
}



