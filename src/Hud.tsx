import {useEffect,useMemo,useRef,useState,type CSSProperties,type ReactNode} from 'react'
import {boards} from './board.ts'
import {card} from './cards.ts'
import {active,actor,away,boardOf,book,canBid,climb,colors,cost,limits,loanCap,meets,modes,money,nextBid,owned,pledged,ranking,rates,resale,topBid,vehicles,worth,type Mode,type Side} from './game.ts'
import {icons,iconFor,kindColor,sectorColor,type Icon} from './icons.ts'
import {act,enter,kick,leaveLobby,quit,serverNow,skip,useGame,useGameEvents,type View} from './net.ts'
import {camera} from './camera.ts'
import {setQuality,useQuality,type Quality} from './quality.ts'
import {setLevel,sfx,useLevels,type Bus} from './sound.ts'
import {describe} from './text.ts'
import {spots} from './layout.ts'
import {photo,portrait} from './thumbs.ts'

const Glyph=({name}:{name:Icon})=><svg viewBox="0 0 24 24" aria-hidden="true"><path d={icons[name]}/></svg>
const tint=(token:number)=>({'--c':colors[token]} as CSSProperties)
const tileTint=(g:View|undefined,i:number)=>{const t=(g?boardOf(g):boards.bharat).tiles[i];return t.sector?sectorColor[t.sector]:kindColor[t.kind]??'#0e5a54'}
const title=(s:string)=>s[0].toUpperCase()+s.slice(1)

function useSeconds(deadline:number){
  const [,tick]=useState(0)
  useEffect(()=>{
    if(!deadline)return
    const id=setInterval(()=>tick(n=>n+1),250)
    return ()=>clearInterval(id)
  },[deadline])
  return deadline?Math.max(0,Math.ceil((deadline-serverNow())/1000)):0
}
function Timer({g,warn}:{g:View,warn:boolean}){
  const left=useSeconds(g.deadline)
  useEffect(()=>{if(warn&&left>0&&left<=3)sfx.warn()},[left,warn])
  return g.deadline?<span className={'timer'+(left<=3?' late':'')} role="timer">{left}s</span>:null
}
function Dialog({name,close,children,wide}:{name:string,close?:()=>void,children:ReactNode,wide?:boolean}){
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{ref.current?.showModal()},[])
  return <dialog ref={ref} className={wide?'wide':''} aria-label={name} onCancel={e=>{e.preventDefault();close?.()}} onClick={e=>{if(e.target===ref.current)close?.()}}>
    <div className="book"><header><h2>{name}</h2>{close&&<button className="icon" onClick={close} aria-label="Close"><Glyph name="close"/></button>}</header>{children}</div>
  </dialog>
}

export function Landing(){
  const invited=new URLSearchParams(location.search).get('table')??''
  const [joining,join]=useState(!!invited),[help,setHelp]=useState(false),{problem,connected}=useGame()
  return <main className="landing">
    <h1>Vyapaar</h1>
    <p className="lead">Buy businesses across India, build them up from bare ground, and outlast your friends.</p>
    <form className="book" onSubmit={e=>{
      e.preventDefault()
      const data=new FormData(e.currentTarget),name=String(data.get('name'))
      localStorage.setItem('name',name)
      enter(name,joining?String(data.get('code')):'')
    }}>
      <label>Your name<input name="name" required maxLength={20} defaultValue={localStorage.getItem('name')??''} autoComplete="nickname"/></label>
      {joining&&<label>Table code<input name="code" required pattern="\s*[a-fA-F0-9]{6}\s*" title="Six letters and numbers" defaultValue={invited} autoCapitalize="characters" autoComplete="off"/></label>}
      <button className="main" disabled={!connected}>{joining?'Join table':'Start a new table'}</button>
      <button type="button" className="quiet" onClick={()=>join(!joining)}>{joining?'Start a new table instead':'I have a table code'}</button>
      <p role="alert" className="alert">{problem||(!connected?'Connecting to the server…':'')}</p>
    </form>
    <button className="quiet light" onClick={()=>setHelp(true)}>How to play</button>
    {help&&<Help close={()=>setHelp(false)}/>}
  </main>
}
const Help=({close}:{close:()=>void})=><Dialog name="How to play" close={close} wide>
  <ol className="steps">
    <li><b>Roll and move.</b> Passing Bazaar Gate pays ₹3,500. Doubles earn a travel permit, which lets you move one tile more or less on a later roll.</li>
    <li><b>Buy or auction.</b> Land on a free business to buy it. If you pass, everyone can bid for it.</li>
    <li><b>Collect.</b> Rivals who land on your business pay rent. Every business also earns income at the end of each round.</li>
    <li><b>Build.</b> Upgrade one business each turn, up to level 3, for higher rent and income.</li>
    <li><b>Combine.</b> Three different sectors on one side of the board earn 12% more. Transport links earn more together.</li>
    <li><b>Deal.</b> Trade with other players or borrow against your businesses on your own turn.</li>
  </ol>
  <p>Net worth is your cash plus the value of your businesses, minus what you owe. Each table shows how it is won.</p>
</Dialog>

export function Lobby({g}:{g:View}){
  const me=g.players[g.me],host=g.me===0,m=modes[g.settings.mode],[copied,copy]=useState(false),{problem}=useGame()
  const ready=g.players.every(p=>p.ready),change=(value:Partial<View['settings']>)=>act({type:'settings',value})
  const link=location.origin+location.pathname+'?table='+g.code
  return <main className="lobby book">
    <header><h1>Table {g.code}</h1>
      <button onClick={()=>navigator.clipboard?.writeText(link).then(()=>{copy(true);setTimeout(()=>copy(false),2000)},()=>prompt('Copy this link',link))}>{copied?'Link copied':'Copy invite link'}</button>
    </header>
    <section aria-label="Players"><ul className="seats">
      {Array.from({length:8},(_,i)=>g.players[i]).map((p,i)=>p?
        <li key={i} style={tint(p.token)}><img src={portrait(p.token)} alt={vehicles[p.token]}/><span><b>{p.name}{i===g.me?' (you)':''}</b><small>{!g.online[i]?'Disconnected':p.ready?'Ready':i===0?'Host, not ready':'Not ready'}</small></span>
          {host&&i>0&&<button className="icon" onClick={()=>kick(i)} aria-label={'Remove '+p.name}><Glyph name="close"/></button>}</li>
        :<li key={i} className="empty">Open seat</li>)}
    </ul></section>
    <fieldset className="tokens"><legend>Your vehicle</legend>
      {vehicles.map((v,i)=><button key={i} type="button" title={v} aria-label={v} aria-pressed={me.token===i} disabled={me.token!==i&&g.players.some(p=>p.token===i)} style={tint(i)} onClick={()=>act({type:'token',value:i})}><img src={portrait(i)} alt=""/></button>)}
    </fieldset>
    <fieldset className="rules" disabled={!host}><legend>{host?'Game rules':'Game rules, chosen by the host'}</legend>
      <label>Mode<select value={g.settings.mode} onChange={e=>change({mode:e.target.value as Mode})}>{Object.entries(modes).map(([k,v])=><option key={k} value={k}>{v.name}</option>)}</select></label>
      <label>Board<select value={g.settings.board} onChange={e=>change({board:e.target.value})}>{Object.values(boards).map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
      <label>Rounds<select value={g.settings.rounds} onChange={e=>change({rounds:+e.target.value})}>{Array.from({length:m.max-m.min+1},(_,i)=><option key={i}>{i+m.min}</option>)}</select></label>
      <label>Time limit<select value={g.settings.limit} onChange={e=>change({limit:+e.target.value})}>{limits.map(l=><option key={l} value={l}>{l?l+' minutes':'None'}</option>)}</select></label>
      <p>{m.brief}{g.settings.mode==='regional'&&` You need ${boardOf(g).goal.assets} businesses in ${boardOf(g).goal.sectors} sectors and ${money(boardOf(g).goal.worth)} net worth.`}</p>
    </fieldset>
    <p role="alert" className="alert">{problem}</p>
    <footer>
      <button className="quiet" onClick={leaveLobby}>Leave table</button>
      <button className={me.ready?'':'main'} onClick={()=>act({type:'ready',value:!me.ready})}>{me.ready?'Not ready':'Ready'}</button>
      {host&&<button className="main" disabled={g.players.length<2||!ready} onClick={()=>act({type:'start'})}>{g.players.length<2?'Waiting for a second player':ready?'Start game':'Waiting for everyone'}</button>}
    </footer>
  </main>
}

function Players({g}:{g:View}){
  const order=useMemo(()=>g.phase==='results'?ranking(g):g.order.concat(g.players.flatMap((_,i)=>g.order.includes(i)?[]:[i])),[g])
  const [open,set]=useState(-1)
  return <ol className="players" aria-label="Players in turn order">{order.map(i=>{
    const p=g.players[i],mine=owned(g,i),turn=active(g)===i&&g.phase!=='results'
    return <li key={i} className={'player'+(turn?' turn':'')+(p.out?' out':'')} style={tint(p.token)}>
      <button onClick={()=>set(open===i?-1:i)} aria-expanded={open===i}>
        <img src={portrait(p.token)} alt=""/>
        <span className="who">{p.name}{i===g.me?' (you)':''}</span>
        <span className="cash">{p.out?'Bankrupt':money(p.cash)}</span>
        <small>{!g.online[i]?'Disconnected':away(p)?'Away, playing on autopilot':'Net worth '+money(worth(g,i))}</small>
        <span className="dots" aria-label={mine.length+' businesses'}>{mine.map(t=><i key={t} style={{background:tileTint(g,t)}} className={'l'+g.levels[t]}/>)}{p.permit&&<Glyph name="permit"/>}</span>
      </button>
      {open===i&&<div className="more">{mine.length?mine.map(t=><span key={t}>{boardOf(g).tiles[t].label} <b>level {g.levels[t]}</b></span>):'No businesses yet.'}{p.loan&&<span>Loan <b>{money(p.loan.principal)}</b></span>}</div>}
    </li>
  })}</ol>
}

function Deed({g,i,brief}:{g:View,i:number,brief?:boolean}){
  const b=boardOf(g),t=b.tiles[i],owner=g.owners[i],level=g.levels[i],r=t.price?rates(g,i):null
  const about:Partial<Record<typeof t.kind,string>>={
    gate:`Collect ${money(b.circuit)} each time you pass or land here.`,market:'Draw a market card. It changes income and rent for whole sectors.',
    opportunity:'Draw a card that affects only you.',levy:`Pay ${money(t.amount)} to the bank.`,grant:`Receive ${money(t.amount)} from the bank.`,
    exchange:'Put one of three free businesses up for sealed bids.',transit:'Pay ₹750 to travel one to four tiles further.',
    forum:'Get 15% off one upgrade this turn.',rest:'Nothing happens here.',
    civic:t.civic&&`Pay ${money(t.civic.fee)} to join. ${t.civic.brief} If you do, receive ${money(t.civic.reward)}.`
  }
  return <section className="deed" style={{'--c':tileTint(g,i)} as CSSProperties}>
    <header><Glyph name={iconFor(t)}/><div><h3>{t.label}</h3><p>{t.price?`${t.name}, ${t.sector!.toLowerCase()}`:t.name}</p></div></header>
    {!r?<p>{about[t.kind]}</p>:<>
      {!brief&&t.upgrades.length>0&&<ol className="stages">{[1,2,3].map(l=><li key={l} aria-current={level===l||undefined} className={level>=l?'built':''}><img src={photo(t.sector!,l)} alt={'Level '+l}/><span>{l===1?'Level 1':`Level ${l}, ${money(t.upgrades[l-2])}`}</span><small>Rent {money(rates(g,i,l).rent)}</small></li>)}</ol>}
      {!brief&&!t.upgrades.length&&<img className="solo" src={photo(t.sector!,1)} alt=""/>}
      <dl>
        <div><dt>{owner<0?'Price':'Owner'}</dt><dd>{owner<0?money(t.price):g.players[owner].name+(pledged(g,i)?', pledged to the bank':'')}</dd></div>
        <div><dt>Rent now</dt><dd>{money(r.rent)}</dd></div>
        <div><dt>Income each round</dt><dd>{money(r.net)}</dd></div>
        {!brief&&<>
          {r.market!==1&&<div><dt>Market</dt><dd>{Math.round((r.market-1)*100)}%</dd></div>}
          {r.bonus>1&&<div><dt>{t.kind==='transport'?'Network bonus':'Corridor bonus'}</dt><dd>+{Math.round((r.bonus-1)*100)}%</dd></div>}
          {r.crowd<1&&<div><dt>Crowded sector</dt><dd>−{Math.round((1-r.crowd)*100)}% income</dd></div>}
          {climb(g)>1&&<div><dt>Rent rise</dt><dd>×{climb(g).toFixed(1)}</dd></div>}
          <div><dt>Book value</dt><dd>{money(book(g,i))}</dd></div>
        </>}
      </dl>
    </>}
  </section>
}

function AuctionPanel({g}:{g:View}){
  const a=g.auction!,min=nextBid(g),max=topBid(g,g.me),can=canBid(g,g.me),sealed=a.kind==='sealed',mine=a.bids[g.me],leading=a.leader===g.me
  const [raise,set]=useState(0),amount=Math.min(max,Math.max(min,raise))
  return <div className="act auction">
    <header><h2>{sealed?'Sealed bids':'Auction'}</h2><Timer g={g} warn={can}/></header>
    <Deed g={g} i={a.tile} brief/>
    {sealed?<p>Each bid stays hidden until everyone is done. The highest one pays and wins.{mine!==null&&<b> Your bid is {money(mine)}.</b>}</p>
      :<p aria-live="polite">{a.leader<0?`Bidding opens at ${money(min)}.`:<><b>{leading?'You lead':g.players[a.leader].name+' leads'}</b> with {money(a.bid)}.</>}</p>}
    <ul className="bidders">{g.players.map((p,i)=>!p.out&&<li key={i} style={tint(p.token)} className={a.leader===i?'lead':a.done[i]?'done':''}>{p.name}<small>{sealed?(a.done[i]?'Done':'Thinking'):a.leader===i?money(a.bid):a.done[i]?'Passed':a.bids[i]?money(a.bids[i]!):'In'}</small></li>)}</ul>
    {can&&(!leading||sealed)?<>
      <div className="bidder">
        <button onClick={()=>set(amount-500)} disabled={amount<=min} aria-label="Lower by ₹500">−</button>
        <label><span className="sr">Your bid</span><input type="range" min={min} max={max} step={500} value={amount} onChange={e=>set(+e.target.value)}/><output>{money(amount)}</output></label>
        <button onClick={()=>set(amount+500)} disabled={amount>=max} aria-label="Raise by ₹500">+</button>
      </div>
      <div className="row">
        <button className="main" onClick={()=>{act({type:'bid',amount});set(0)}}>{sealed&&mine!==null?'Change bid to ':'Bid '}{money(amount)}</button>
        {sealed&&mine!==null?<button onClick={()=>act({type:'lock'})}>Lock {money(mine)}</button>:<button onClick={()=>act({type:'pass'})}>Pass</button>}
      </div>
    </>:<p className="note">{leading&&!sealed?'Waiting for the others.':a.done[g.me]?'You are done. Waiting for the others.':'You need at least '+money(min)+' to bid.'}</p>}
  </div>
}

const sideText=(g:View,s:Side)=>[s.cash?money(s.cash):'',...s.tiles.map(i=>boardOf(g).tiles[i].label+(g.levels[i]>1?' (level '+g.levels[i]+')':''))].filter(Boolean).join(', ')||'Nothing'
type Tab='tile'|'mine'|'trade'|'bank'|'log'|'all'

function Action({g,open}:{g:View,open:(t:Tab)=>void}){
  const {busy,roll,live}=useGame(),b=boardOf(g),me=g.players[g.me],who=actor(g),mine=who===g.me&&!me.out,p=g.players[who]
  const here=p?p.pos:0,total=g.dice[0]+g.dice[1],n=b.tiles.length
  if(busy){
    const current=live&&live.players[active(live)]
    return <div className="act slim"><p>{roll.length>0&&<b>{roll[0]} + {roll[1]} = {roll[0]+roll[1]}</b>} {current?.name} is on the move</p><button onClick={skip}>Skip</button></div>
  }
  if(g.auction)return <AuctionPanel key={g.auction.tile} g={g}/>
  if(g.trade&&g.trade.to===g.me){
    const t=g.trade,from=g.players[t.from]
    return <div className="act"><header><h2>{from.name} offers a trade</h2><Timer g={g} warn/></header>
      <dl className="swap"><div><dt>You get</dt><dd>{sideText(g,t.give)}</dd></div><div><dt>You give</dt><dd>{sideText(g,t.get)}</dd></div></dl>
      <div className="row"><button className="main" onClick={()=>act({type:'answer',id:t.id,yes:true})}>Accept trade</button>{!t.countered&&<button onClick={()=>open('trade')}>Counter</button>}<button onClick={()=>act({type:'answer',id:t.id,yes:false})}>Decline</button></div></div>
  }
  if(!mine)return <div className="act slim" style={p&&tint(p.token)}><p>{g.trade?<>Waiting for <b>{g.players[g.trade.to].name}</b> to answer your trade</>:p?<><b>{p.name}</b> {({roll:'is about to roll',adjust:'may use a travel permit',buy:'is looking at '+b.tiles[here].label,exchange:'is choosing a business to auction',transit:'may travel further',civic:'is considering a project',distress:'is raising money',manage:'is managing their businesses'} as Record<string,string>)[g.phase]}</>:''}</p><Timer g={g} warn={false}/></div>
  const head=(h:string)=><header><h2>{h}</h2><Timer g={g} warn/></header>
  const go=(k:number)=>b.tiles[(here+k)%n]
  switch(g.phase){
    case 'roll':return <div className="act slim yours"><p><b>Your turn</b>{me.permit&&' You hold a travel permit.'}</p><Timer g={g} warn/><button className="main big" autoFocus onClick={()=>act({type:'roll'})}>Roll dice</button></div>
    case 'adjust':return <div className="act">{head(`You rolled ${total}`)}<p>Spend your travel permit to stop one tile earlier or later.</p>
      <div className="choices">{([-1,0,1] as const).map(d=><button key={d} className={d?'':'main'} onClick={()=>act({type:'adjust',delta:d})}><b>{go(total+d).label}</b><small>{d?(d<0?'One less, ':'One more, ')+'uses permit':'Keep '+total}</small></button>)}</div></div>
    case 'buy':{
      const t=b.tiles[here]
      return <div className="act">{head(t.label+' is for sale')}<Deed g={g} i={here} brief/>
        <p>You would have {money(me.cash-t.price)} left.</p>
        <div className="row"><button className="main" onClick={()=>act({type:'buy'})}>Buy for {money(t.price)}</button><button onClick={()=>act({type:'pass'})}>Send to auction</button></div></div>
    }
    case 'exchange':return <div className="act">{head('Trade Exchange')}<p>Pick a business. Everyone then makes one hidden bid.</p>
      <div className="choices">{g.listed.map(i=><button key={i} onClick={()=>act({type:'nominate',tile:i})}><img src={photo(b.tiles[i].sector!,1)} alt=""/><b>{b.tiles[i].label}</b><small>From {money(Math.ceil(b.tiles[i].price/500)*500)}</small></button>)}</div>
      <button className="quiet" onClick={()=>act({type:'pass'})}>Skip</button></div>
    case 'transit':return <div className="act">{head('Travel further for ₹750')}
      <div className="choices">{[1,2,3,4].map(k=>{const i=(here+k)%n,o=g.owners[i];return <button key={k} onClick={()=>act({type:'hop',steps:k})}><b>{b.tiles[i].label}</b><small>{o>=0?o===g.me?'Yours':'Rent '+money(rates(g,i).rent):b.tiles[i].price?money(b.tiles[i].price):k+(k>1?' tiles':' tile')}</small></button>})}</div>
      <button className="quiet" onClick={()=>act({type:'pass'})}>Stay here</button></div>
    case 'civic':return <div className="act">{head(b.tiles[here].label)}<p>{b.tiles[here].civic!.brief} {meets(g,g.me,here)&&'You qualify today.'}</p>
      <div className="row"><button className="main" onClick={()=>act({type:'accept'})}>Join for {money(b.tiles[here].civic!.fee)}, win {money(b.tiles[here].civic!.reward)}</button><button onClick={()=>act({type:'pass'})}>Skip</button></div></div>
    case 'distress':{
      const d=g.dues[0],free=owned(g,g.me).filter(i=>!pledged(g,i))
      return <div className="act">{head(`Raise ${money(d.amount-me.cash)}`)}<p>You owe {money(d.amount)} {d.to>=0?'to '+g.players[d.to].name:'to the bank'} and have {money(me.cash)}. Sell a business{!me.loan&&!me.borrowed?' or take a loan':''}.</p>
        <div className="choices">{free.map(i=><button key={i} onClick={()=>act({type:'sell',tile:i})}><b>Sell {b.tiles[i].label}</b><small>{money(resale(g,i))}</small></button>)}</div>
        <div className="row">{!me.loan&&!me.borrowed&&free.length>0&&<button onClick={()=>open('bank')}>Take a loan</button>}<button className="quiet" onClick={()=>act({type:'pass'})}>Let the bank sell for me</button></div></div>
    }
  }
  const ups=owned(g,g.me).filter(i=>Number.isFinite(cost(g,i))).sort((x,y)=>Number(y===here)-Number(x===here)||cost(g,x)-cost(g,y))
  return <div className="act yours">{head(g.developed?'Anything else?':ups.length?'Build something':'Your turn')}
    {ups.length>0&&<div className="choices scroll">{ups.map(i=><button key={i} disabled={cost(g,i)>me.cash} onClick={()=>act({type:'upgrade',tile:i})}><img src={photo(b.tiles[i].sector!,g.levels[i]+1)} alt=""/><b>{b.tiles[i].label} to level {g.levels[i]+1}</b><small>{money(cost(g,i))}{me.voucher&&', 15% off'}</small></button>)}</div>}
    <div className="row"><button onClick={()=>open('trade')} disabled={g.traded||g.offers>1||!!g.trade}>Trade</button><button onClick={()=>open('bank')}>Bank</button><button className="main" onClick={()=>act({type:'end'})}>End turn</button></div></div>
}

function Picker({g,p,value,set,label}:{g:View,p:number,value:Side,set:(s:Side)=>void,label:string}){
  const tiles=owned(g,p).filter(i=>!pledged(g,i))
  return <fieldset className="picker"><legend>{label}</legend>
    <label>Cash<input type="number" inputMode="numeric" min={0} max={g.players[p].cash} step={500} value={value.cash||''} placeholder="0" onChange={e=>set({...value,cash:Math.max(0,Math.min(g.players[p].cash,Math.floor(+e.target.value)))})}/></label>
    {tiles.map(i=><label key={i} className="check"><input type="checkbox" checked={value.tiles.includes(i)} onChange={e=>set({...value,tiles:e.target.checked?[...value.tiles,i]:value.tiles.filter(t=>t!==i)})}/><i style={{background:tileTint(g,i)}}/>{boardOf(g).tiles[i].label}<small>{money(book(g,i))}</small></label>)}
    {!tiles.length&&<p className="note">No businesses to trade.</p>}
  </fieldset>
}
function TradeTab({g,done}:{g:View,done:()=>void}){
  const counter=g.trade&&g.trade.to===g.me&&!g.trade.countered?g.trade:null
  const rivals=g.players.flatMap((p,i)=>i!==g.me&&!p.out?[i]:[]),none={cash:0,tiles:[]}
  const [to,setTo]=useState(counter?.from??rivals[0]),[give,setGive]=useState<Side>(counter?.get??none),[get,setGet]=useState<Side>(counter?.give??none)
  const can=counter||g.phase==='manage'&&active(g)===g.me&&!g.trade&&!g.traded&&g.offers<2
  const filled=(s:Side)=>s.cash>0||s.tiles.length>0,legal=filled(give)&&filled(get)&&give.tiles.length+get.tiles.length>0
  if(to===undefined)return <p>Nobody is left to trade with.</p>
  const value=(s:Side)=>s.cash+s.tiles.reduce((v,i)=>v+book(g,i),0)
  return <form className="stack" onSubmit={e=>{e.preventDefault();act(counter?{type:'counter',id:counter.id,give,get}:{type:'offer',to,give,get});done()}}>
    {!counter&&<label>Trade with<select value={to} onChange={e=>{setTo(+e.target.value);setGet(none)}}>{rivals.map(i=><option key={i} value={i}>{g.players[i].name}</option>)}</select></label>}
    <Picker g={g} p={g.me} value={give} set={setGive} label="You give"/>
    <Picker g={g} p={to} value={get} set={setGet} label={'You get from '+g.players[to].name}/>
    <p>At book value you give {money(value(give))} and get {money(value(get))}.</p>
    <button className="main" disabled={!can||!legal}>{counter?'Send counter-offer':'Send offer'}</button>
    <p className="note">{!can?'You can offer trades at the end of your own turn.':!legal?'Both sides must give something, and at least one business must change hands.':''}</p>
  </form>
}
function BankTab({g}:{g:View}){
  const me=g.players[g.me],b=boardOf(g),mine=owned(g,g.me),[tiles,setTiles]=useState<number[]>([]),[want,setWant]=useState(0),[back,setBack]=useState(0)
  const turn=actor(g)===g.me&&(g.phase==='manage'||g.phase==='distress')
  if(me.loan){
    const most=Math.min(me.cash,me.loan.principal),amount=Math.min(most,back||most)
    return <div className="stack"><h3>Your loan</h3><dl><div><dt>You owe</dt><dd>{money(me.loan.principal)}</dd></div><div><dt>Interest each round</dt><dd>{money(Math.round(me.loan.principal*.05))}</dd></div><div><dt>Due</dt><dd>End of round {Math.min(me.loan.due,g.settings.rounds)}</dd></div></dl>
      <p>Pledged: {me.loan.tiles.map(i=>b.tiles[i].label).join(', ')}. Pledged businesses still earn, but you cannot upgrade or trade them.</p>
      <label>Repay<input type="range" min={1} max={Math.max(1,most)} value={amount} onChange={e=>setBack(+e.target.value)}/></label>
      <button className="main" disabled={!turn||g.phase!=='manage'||amount<1} onClick={()=>act({type:'repay',amount})}>Repay {money(amount)}</button>
      {!turn&&<p className="note">You can repay at the end of your own turn.</p>}</div>
  }
  const chosen=tiles.filter(i=>mine.includes(i)),cap=loanCap(g,chosen),amount=Math.min(cap,want||cap)
  return <div className="stack"><h3>Borrow from the bank</h3><p>Pledge businesses to borrow up to 40% of their value, and no more than ₹20,000. Interest is 5% a round for four rounds.</p>
    {mine.map(i=><label key={i} className="check"><input type="checkbox" checked={chosen.includes(i)} onChange={e=>setTiles(e.target.checked?[...chosen,i]:chosen.filter(t=>t!==i))}/><i style={{background:tileTint(g,i)}}/>{b.tiles[i].label}<small>{money(book(g,i))}</small></label>)}
    {!mine.length&&<p className="note">Buy a business first. The bank needs something to hold.</p>}
    {cap>=500&&<label>Amount<input type="range" min={500} max={cap} step={100} value={amount} onChange={e=>setWant(+e.target.value)}/></label>}
    <button className="main" disabled={!turn||me.borrowed||cap<500} onClick={()=>act({type:'borrow',amount,tiles:chosen})}>{cap>=500?'Borrow '+money(amount):'Pick a business to pledge'}</button>
    <p className="note">{!turn?'You can borrow at the end of your own turn.':me.borrowed?'You already borrowed this turn.':''}</p></div>
}
export function TileList({g,pick}:{g:View,pick:(i:number)=>void}){
  const [find,set]=useState(''),b=boardOf(g)
  return <div className="stack"><label>Find a tile<input type="search" value={find} onChange={e=>set(e.target.value)}/></label>
    <ul className="tiles">{b.tiles.map((t,i)=>(t.label+t.name+(t.sector??'')).toLowerCase().includes(find.toLowerCase())&&<li key={i}><button onClick={()=>pick(i)} style={{'--c':tileTint(g,i)} as CSSProperties}><Glyph name={iconFor(t)}/><span>{t.label}<small>{g.owners[i]>=0?g.players[g.owners[i]].name+', level '+g.levels[i]:t.price?money(t.price):t.name}</small></span><span className="here">{g.players.map((p,j)=>p.pos===i&&!p.out&&<i key={j} style={{background:colors[p.token]}} title={p.name}/>)}</span></button></li>)}</ul></div>
}
function Mine({g,pick}:{g:View,pick:(i:number)=>void}){
  const mine=owned(g,g.me),total=mine.reduce((v,i)=>v+rates(g,i).net,0),me=g.players[g.me],turn=g.phase==='manage'&&active(g)===g.me
  return <div className="stack"><dl><div><dt>Net worth</dt><dd>{money(worth(g,g.me))}</dd></div><div><dt>Income each round</dt><dd>{money(total)}</dd></div>{me.civic>=0&&<div><dt>Project</dt><dd>{boardOf(g).tiles[me.civic].label}, {meets(g,g.me,me.civic)?'on track':'needs a business'}</dd></div>}</dl>
    {mine.map(i=>{const t=boardOf(g).tiles[i],price=cost(g,i);return <div className="holding" key={i}><button onClick={()=>pick(i)}><img src={photo(t.sector!,g.levels[i])} alt=""/><span><b>{t.label}</b><small>Level {g.levels[i]}, rent {money(rates(g,i).rent)}</small></span></button>
      {Number.isFinite(price)&&<button disabled={!turn||price>me.cash} onClick={()=>act({type:'upgrade',tile:i})}>Upgrade {money(price)}</button>}</div>})}
    {!mine.length&&<p>You own nothing yet. Land on a free business to buy it.</p>}</div>
}

function Settings({close}:{close:()=>void}){
  const levels=useLevels(),quality=useQuality(),[follow,setFollow]=useState(camera.following),[help,setHelp]=useState(false)
  if(help)return <Help close={()=>setHelp(false)}/>
  return <Dialog name="Settings" close={close}><div className="stack">
    <label className="check"><input type="checkbox" checked={levels.muted} onChange={e=>setLevel({muted:e.target.checked})}/>Mute all sound</label>
    {(['master','music','effects','ambience'] as Bus[]).map(b=><label key={b}>{title(b)} volume<input type="range" min={0} max={1} step={.05} value={levels[b]} onChange={e=>setLevel({[b]:+e.target.value})}/></label>)}
    <label>Graphics<select value={quality} onChange={e=>setQuality(e.target.value as Quality)}><option value="low">Low, for phones and older laptops</option><option value="medium">Medium</option><option value="high">High</option></select></label>
    <label className="check"><input type="checkbox" checked={follow} onChange={e=>{camera.following=e.target.checked;setFollow(e.target.checked)}}/>Camera follows the action</label>
    <div className="row"><button onClick={()=>setHelp(true)}>How to play</button><button onClick={()=>void (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.())}>Full screen</button></div>
    <button className="quiet" onClick={quit}>Leave this game on this device</button>
  </div></Dialog>
}

/** Cards and round statements appear for a few seconds and never block play. */
function Notices({g}:{g:View}){
  const [now,set]=useState<{id:number,head:string,title:string,body:ReactNode,color:string}|null>(null),timer=useRef(0)
  const show=(n:Omit<NonNullable<typeof now>,'id'>,ms:number)=>{clearTimeout(timer.current);set({...n,id:Math.random()});timer.current=window.setTimeout(()=>set(null),ms)}
  useEffect(()=>()=>clearTimeout(timer.current),[])
  useGameEvents(e=>{
    if(e.type==='card'){const c=card(e.deck,e.card);show({head:g.players[e.p].name+' drew a card',title:c.title,body:<><p>{c.text}</p><Effect c={c}/></>,color:e.deck==='market'?'#0e7c86':'#a56a00'},5200)}
    if(e.type==='round'){const c=card('round',e.card);window.setTimeout(()=>show({head:'Round '+e.round,title:c.title,body:<><p>{c.text}</p><Effect c={c}/></>,color:'#0e7c86'},4500),e.round>1?4800:0)}
    if(e.type==='settle')show({head:'End of round '+e.round,title:'Earnings',color:'#7d1c1b',body:<table><tbody>{e.rows.map(r=><tr key={r.p}><th scope="row">{g.players[r.p].name}</th><td>{money(r.gross-r.upkeep)}</td><td>{r.civic?'+'+money(r.civic)+' project':''}{r.interest?' '+money(-r.interest)+' interest':''}</td></tr>)}</tbody></table>},4800)
  })
  return <div aria-live="polite" className="notices">{now&&<button key={now.id} className="notice" style={{'--c':now.color} as CSSProperties} onClick={()=>set(null)}><small>{now.head}</small><strong>{now.title}</strong>{now.body}</button>}</div>
}
function Effect({c}:{c:ReturnType<typeof card>}){
  const e=c.effect
  return e.type==='market'?<p className="effect">{e.sectors.join(' and ')} {e.factor>1?'+':'−'}{Math.round(Math.abs(e.factor-1)*100)}% rent and income, {e.rounds>1?e.rounds+' rounds':'this round'}</p>
    :e.type==='credit'?<p className="effect">Receive {money(e.amount)}</p>:e.type==='debit'?<p className="effect bad">Pay {money(e.amount)}</p>:null
}
function Results({g}:{g:View}){
  const [open,set]=useState(true),names=g.winners.map(i=>g.players[i].name)
  if(!open)return <button className="main reopen" onClick={()=>set(true)}>Show results</button>
  return <Dialog name={names.length?names.join(' and ')+(names.length>1?' share the win':' wins'):'Everyone went bankrupt'} close={()=>set(false)} wide>
    <p>{modes[g.settings.mode].name}, {g.round} {g.round===1?'round':'rounds'}.</p>
    <div className="scroller"><table className="ranks"><thead><tr><th>Player</th><th>Cash</th><th>Businesses</th><th>Debt</th><th>Net worth</th></tr></thead>
      <tbody>{ranking(g).map(i=>{const p=g.players[i],debt=p.debt+(p.loan?.principal??0);return <tr key={i} className={g.winners.includes(i)?'won':''}><th scope="row"><img src={portrait(p.token)} alt=""/>{p.name}</th><td>{money(p.cash)}</td><td>{money(worth(g,i)-p.cash+debt)}</td><td>{money(debt)}</td><td><b>{p.out?'Bankrupt':money(worth(g,i))}</b></td></tr>})}</tbody></table></div>
    <div className="row">{g.me===0?<button className="main" onClick={()=>act({type:'rematch'})}>Play again</button>:<p className="note">The host can start a rematch.</p>}<button onClick={quit}>Leave table</button></div>
  </Dialog>
}

export function Match({g,selected,select}:{g:View,selected:number,select:(i:number)=>void}){
  const [tab,setTab]=useState<Tab|null>(null),[settings,setSettings]=useState(false),{problem,connected}=useGame(),levels=useLevels()
  useEffect(()=>{if(selected>=0)setTab('tile')},[selected])
  const close=()=>{setTab(null);select(-1)}
  const pick=(i:number)=>{select(i);setTab('tile');camera.look(boardSpot(g,i).x,boardSpot(g,i).z)}
  const show=(t:Tab)=>{if(tab===t)close();else{setTab(t);if(t!=='tile')select(-1)}}
  useEffect(()=>{const f=(e:KeyboardEvent)=>{if(e.key==='Escape')close()};addEventListener('keydown',f);return ()=>removeEventListener('keydown',f)},[])
  const log=g.events.map(e=>({id:e.id,text:describe(e,g)})).filter(e=>e.text).reverse()
  const names:Record<Exclude<Tab,'tile'>,string>={mine:'My businesses',trade:'Trade',bank:'Bank',all:'All tiles',log:'Activity'}
  return <>
    <header className="bar">
      <b>Round {g.round} of {g.settings.rounds}</b>
      {g.mods.map((m,i)=><span key={i} className={m.factor<1?'bad':'good'} title={'Through round '+m.until}>{m.title}: {m.sectors.join(', ').toLowerCase()} {m.factor>1?'+':'−'}{Math.round(Math.abs(m.factor-1)*100)}%</span>)}
      {climb(g)>1&&<span className="bad">Rent ×{climb(g).toFixed(1)}</span>}
    </header>
    <Players g={g}/>
    <nav className="tabs" aria-label="Panels">{(Object.keys(names) as (keyof typeof names)[]).map(t=><button key={t} aria-pressed={tab===t} onClick={()=>show(t)}>{names[t]}</button>)}</nav>
    {tab&&<aside className="drawer book" aria-label={tab==='tile'?'Tile details':names[tab]}>
      <button className="icon shut" onClick={close} aria-label="Close panel"><Glyph name="close"/></button>
      {tab==='tile'?selected>=0&&<Deed g={g} i={selected}/>:<h2>{names[tab]}</h2>}
      {tab==='mine'&&<Mine g={g} pick={pick}/>}
      {tab==='trade'&&<TradeTab key={g.trade?.id??0} g={g} done={close}/>}
      {tab==='bank'&&<BankTab g={g}/>}
      {tab==='all'&&<TileList g={g} pick={pick}/>}
      {tab==='log'&&<ol className="log">{log.map(l=><li key={l.id}>{l.text}</li>)}</ol>}
    </aside>}
    <div className="tools" role="toolbar" aria-label="View and sound">
      <button className="icon" onClick={()=>camera.overview()} aria-label="Show the whole board" title="Show the whole board"><Glyph name="home"/></button>
      <button className="icon" onClick={()=>camera.top()} aria-label="View from above" title="View from above"><Glyph name="top"/></button>
      <button className="icon" onClick={()=>camera.zoom(.82)} aria-label="Zoom in" title="Zoom in">+</button>
      <button className="icon" onClick={()=>camera.zoom(1.22)} aria-label="Zoom out" title="Zoom out">−</button>
      <button className="icon" onClick={()=>setLevel({muted:!levels.muted})} aria-label={levels.muted?'Turn sound on':'Mute sound'} title={levels.muted?'Turn sound on':'Mute sound'}><Glyph name={levels.muted?'mute':'sound'}/></button>
      <button className="icon" onClick={()=>setSettings(true)} aria-label="Settings" title="Settings"><Glyph name="settings"/></button>
    </div>
    {g.phase!=='results'&&<section className="dock" aria-label="Your move"><Action g={g} open={t=>{setTab(t);select(-1)}}/></section>}
    <Notices g={g}/>
    <ol className="ticker" aria-live="polite" aria-label="Latest">{log.slice(0,4).reverse().map(l=><li key={l.id}>{l.text}</li>)}</ol>
    <p role="alert" className="alert toast">{!connected?'Connection lost. Reconnecting…':problem}</p>
    {settings&&<Settings close={()=>setSettings(false)}/>}
    {g.phase==='results'&&<Results g={g}/>}
  </>
}
const boardSpot=(g:View,i:number)=>spots(boardOf(g).tiles.length)[i]
