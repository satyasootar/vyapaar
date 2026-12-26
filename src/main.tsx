import {useState,useEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {io} from 'socket.io-client'
import {tiles} from './board'
import {Landscape,xy} from './Landscape'
import {active,colors,cost,markets,money,rates,winners,type Game} from './game'
import {Auction,BidList,Deed,Dice,Portfolios,Property,Tokens,useMotion} from './Table'
import './style.css'

const socket=io({autoConnect:false})
function App(){
  const [game,setGame]=useState<Game>(),[me,seat]=useState(-1),[error,warn]=useState('')
  const [joining,join]=useState(false),[selected,select]=useState(0),[now,time]=useState(Date.now)
  useEffect(()=>{
    socket.on('connect',()=>{
      warn('')
      const saved=JSON.parse(sessionStorage.getItem('seat')||'null')
      if(saved)socket.emit('enter','',saved.code,saved.key)
    }).on('disconnect',()=>warn('Reconnecting…')).on('connect_error',()=>warn('Connecting to table…'))
      .on('problem',msg=>{warn(msg);if(msg.startsWith('Room unavailable')||msg==='Session expired.')sessionStorage.removeItem('seat')})
      .on('seat',s=>{sessionStorage.setItem('seat',JSON.stringify(s));seat(s.id);warn('')})
      .on('game',g=>{setGame(g);time(Date.now())})
    socket.connect()
    const timer=setInterval(()=>time(Date.now()),300)
    return ()=>{clearInterval(timer);socket.removeAllListeners();socket.disconnect()}
  },[])
  const g=game,current=g?active(g):-1,p=g?.players[current],mine=current===me
  const motion=useMotion(g)
  const inspection=useRef<HTMLDialogElement>(null)
  const upgrades=useRef<HTMLDialogElement>(null)
  const bids=useRef<HTMLDialogElement>(null)
  function inspect(i:number){
    select(i)
    inspection.current?.showModal()
  }
  useEffect(()=>{inspection.current?.close();upgrades.current?.close();bids.current?.close()},[g?.phase,current])
  const seconds=g?Math.max(0,Math.ceil((g.deadline-now)/1000)):0
  function act(action:string){
    warn('')
    if(socket.connected)socket.emit('act',g?.revision,action)
  }
  const landing=p&&tiles[p.pos]
  const playing=g&&p&&g.phase!=='results'
  const options=g&&mine&&g.phase==='end'?g.owners.flatMap((o,i)=>o===me&&Number.isFinite(cost(g,i))?[i]:[]):[]
  return <main>
    <section className="frame" aria-label="Vyapaar board">
      <div className="board">
        <Landscape/>
        {tiles.map((tile,i)=>{
          const [x,y]=xy(i),owner=g?.owners[i]??-1
          return <button key={i} className={'tile side'+Math.floor(i/12)+(i%12?'':' corner')+((motion?.pos??p?.pos)===i?' chosen':'')} title={tile.name}
            style={{gridColumn:x+1,gridRow:y+1,borderBottomColor:owner<0?['#c67923','#097977','#b63931','#6158ac'][Math.floor(i/12)]:colors[owner]}}
            onClick={()=>inspect(i)} aria-label={tile.name}>
            <Property i={i} level={g?.levels[i]}/>
            <span className="name">{tile.name.split(' ')[0]}</span>
            {owner>=0&&<b style={{background:colors[owner]}}>{owner+1} · L{g!.levels[i]}</b>}
          </button>
        })}
        {g&&<Tokens g={g} motion={motion}/>}
        <div className="tray">
          {(!playing||motion||g.phase==='roll')&&<div>{g?.players.map((a,j)=><i key={j} title={a.name} style={{background:colors[j],outline:j===current?'2px solid gold':''}}>{j+1}</i>)}</div>}
          {playing&&g.phase==='roll'?<>
            <div className="turnName">{p.name}{mine?' (you)':''}</div>
            <button className="trayRoll" disabled={!mine} onClick={()=>act('roll')}>
              <Dice g={g} rolling={false}/>
              <span>{mine?'Roll dice':'Waiting for roll'} · {seconds}s</span>
            </button>
          </>:playing&&!motion?<div className="decision">
            <div className="turnName">{g.phase==='auction'?'Live auction':(mine?'Your turn':p.name+'’s turn')+' · '+seconds+'s'}</div>
            <div>{g.phase==='adjust'?'Travel permit · '+g.dice.join(' + '):landing!.name}</div>
            {g.phase==='auction'&&<Auction g={g} me={me} act={act} error={error}/>}
            {mine&&g.phase==='adjust'&&<div className="choices">{[-1,0,1].map(n=><button key={n} onClick={()=>act(String(n))}>{n===0?'Keep':n<0?'−1':'+1'}</button>)}</div>}
            {g.phase==='buy'&&<>
              <div>Rent {money(rates(g,p.pos).rent)} · Net {money(rates(g,p.pos).net)}/round</div>
              {mine&&<div className="choices">
                <button onClick={()=>confirm('Buy '+landing!.name+' for '+money(landing!.price)+'?')&&act('buy')}>Buy {money(landing!.price)}</button>
                <button onClick={()=>act('pass')}>Auction</button>
              </div>}
            </>}
            {g.phase==='end'&&<>
              <div aria-live="polite">{g.log[0]}</div>
              <div className="choices">
                {g.bids.length>0&&<button onClick={()=>bids.current?.showModal()}>Bids</button>}
                {options.length>0&&<button onClick={()=>upgrades.current?.showModal()}>Upgrade</button>}
                {mine&&<button onClick={()=>act('end')}>End turn</button>}
              </div>
            </>}
          </div>:<>
            <strong>VYAPAAR</strong>
            <Dice g={g} rolling={!!motion?.rolling}/>
            <small>{motion?.rolling?'Rolling…':motion?tiles[motion.pos].name:g?.phase==='auction'?'Live auction':p?p.name+' · '+tiles[p.pos].name:'The Indian Business Empire'}</small>
          </>}
        </div>
      </div>
    </section>
    <article className={playing?"playing":""}>
      {!playing&&<><small>{g?'PRIVATE TABLE / '+g.code:'THE INDIAN BUSINESS EMPIRE'}</small>
      <h1>Vyapaar</h1></>}
      {!g?<><h2>Build your business empire</h2>
        <p>Travel across India, buy businesses and outbid your rivals. Highest net worth after six rounds wins.</p>
        <form onSubmit={e=>{
          e.preventDefault()
          const data=new FormData(e.currentTarget)
          socket.emit('enter',data.get('name'),String(data.get('code')||'').trim().toUpperCase())
        }}>
          <label>Your name<input name="name" required maxLength={20} placeholder="Enter a guest name"/></label>
          {joining&&<label>Room code<input required name="code" pattern="[a-fA-F0-9]{6}" placeholder="6 characters"/></label>}
          <button>{joining?'Join room':'Create private room'}　→</button>
          <button type="button" className="alt" onClick={()=>join(!joining)}>{joining?'Create a new room':'Join with a code'}</button>
        </form>
        <small>2–8 PLAYERS　 ·　 6 ROUNDS　 ·　 48 TILES</small>
      </>:<>
        {g.phase==='lobby'&&<><h2>Room {g.code}</h2><p>Open this site in another tab and enter the code. Everyone starts with ₹55,000.</p></>}
        {playing&&<>
          <div className="market">Round {g.round} of 6 <span>{markets[g.market].name}</span></div>
          <Portfolios g={g} me={me} inspect={inspect}/>
        </>}
        {g.phase==='results'&&<h2>Winner · {winners(g).map(i=>g.players[i].name).join(' & ')}</h2>}
        {g.phase==='lobby'?g.players.map((a,i)=><div className="row" key={i}><i style={{background:colors[i]}}>{i+1}</i>{a.name}{me===i?' (you)':''}<b>{a.ready?'Ready':'Waiting'}</b></div>):g.phase==='results'&&<Portfolios g={g} me={me} inspect={inspect}/>}
        {g.phase==='lobby'&&<><button onClick={()=>act('ready')}>{g.players[me]?.ready?'Cancel ready':'Ready to play'}</button>
          {me===0&&<button className="alt" disabled={g.players.length<2||!g.players.every(a=>a.ready)} onClick={()=>act('start')}>Start game</button>}</>}
        {g.phase==='results'&&<button onClick={()=>{sessionStorage.removeItem('seat');location.reload()}}>New table</button>}
      </>}
      {error&&<p role="alert">{error}</p>}
      {playing&&<>
        <dialog ref={upgrades} aria-label="Upgrade a business">
          <header><h2>Upgrade</h2><b>{seconds}s</b></header>
          {options.map(i=><button className="alt" key={i} disabled={p.cash<cost(g,i)} onClick={()=>{
            if(confirm('Upgrade '+tiles[i].name+' for '+money(cost(g,i))+'?')){
              act('upgrade:'+i)
              upgrades.current?.close()
            }
          }}>{tiles[i].name} · Level {g.levels[i]+1} · {money(cost(g,i))}</button>)}
          <button onClick={()=>upgrades.current?.close()}>Back to board</button>
        </dialog>
        <dialog ref={bids} aria-label="Auction results">
          <h2>Auction results</h2>
          {g.bids.length>0&&<BidList g={g} me={me}/>}
          <button onClick={()=>bids.current?.close()}>Close</button>
        </dialog>
      </>}
      <dialog ref={inspection} aria-label="Property details">
        <Deed i={selected} g={g}/>
        <button className="alt" onClick={()=>inspection.current?.close()}>Close</button>
      </dialog>

    </article>
  </main>
}
createRoot(document.getElementById('root')!).render(<App/>)




