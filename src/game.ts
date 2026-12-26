import {boards,type Board,type Sector} from './board.ts'
import {card,decks,type Deck,type Effect} from './cards.ts'

export const money=(n:number)=>(n<0?'−':'')+'₹'+Math.abs(n).toLocaleString('en-IN')
export const vehicles=['Rickshaw','Scooter','Cargo truck','Locomotive','Sailboat','Merchant cart','Delivery van','Electric bus']
export const colors=['#1f9d55','#d8402f','#2f62c9','#8d4bb8','#e08a12','#128f9e','#7a4a2b','#d13b7d']
export const modes={
  capital:{name:'Capital Race',brief:'Highest net worth after the last round wins.',rounds:10,min:6,max:20},
  quick:{name:'Quick table',brief:'Capital Race with fewer rounds and shorter timers.',rounds:6,min:4,max:8},
  empire:{name:'Last Empire',brief:'Rents rise 40% every round. Be the last one who can pay.',rounds:16,min:8,max:24},
  regional:{name:'Regional Dominance',brief:'First to own a large, varied empire at the end of a round.',rounds:12,min:8,max:24}
}
export type Mode=keyof typeof modes
export type Settings={mode:Mode,rounds:number,board:string,limit:number}
export const limits=[0,30,45,60,90,120]

// Seconds per decision. PRD 2.2, except manage: 12 s was too short to read and answer a trade.
const pace={
  standard:{roll:8,adjust:7,buy:15,auction:25,sealed:25,exchange:15,transit:15,civic:15,distress:25,manage:25},
  quick:{roll:5,adjust:5,buy:10,auction:18,sealed:18,exchange:10,transit:10,civic:10,distress:15,manage:18}
}
type Timed=keyof typeof pace.standard
export type Phase='lobby'|Timed|'results'
/** Time clients spend showing a roll and each tile hop. Added to deadlines so nobody loses thinking time. */
export const ROLL_MS=1500,HOP_MS=260

// PRD prices alone never bankrupt anyone in simulation, so Last Empire raises rent 40% each round.
export const climb=(g:Game)=>g.settings.mode==='empire'?1.4**Math.max(0,g.round-1):1

export type Side={cash:number,tiles:number[]}
export type Trade={id:number,from:number,to:number,give:Side,get:Side,countered:boolean}
export type Loan={principal:number,due:number,tiles:number[]}
export type Mod={title:string,sectors:Sector[],factor:number,until:number}
type Reason='rent'|'levy'|'card'|'interest'|'principal'
export type Due={p:number,to:number,amount:number,why:Reason,tile:number}
export type Auction={tile:number,kind:'open'|'sealed',since:number,bid:number,leader:number,extended:boolean,bids:(number|null)[],done:boolean[]}
export type Row={p:number,gross:number,upkeep:number,civic:number,interest:number}
type Happening=
  |{type:'start'}|{type:'round',round:number,card:number}|{type:'turn',p:number}
  |{type:'roll',p:number,dice:number[]}
  |{type:'move',p:number,from:number,steps:number,gate:boolean}
  |{type:'land',p:number,tile:number}
  |{type:'buy',p:number,tile:number,amount:number,won:boolean}
  |{type:'rent',p:number,to:number,amount:number,tile:number}
  |{type:'paid',p:number,amount:number,why:Reason}
  |{type:'gain',p:number,amount:number,why:'gate'|'grant'|'card'}
  |{type:'card',p:number,deck:Deck,card:number}
  |{type:'permit'|'voucher',p:number}
  |{type:'auction',tile:number,kind:'open'|'sealed'}|{type:'bid',p:number,amount:number}|{type:'unsold',tile:number}
  |{type:'upgrade',p:number,tile:number,level:number,amount:number}
  |{type:'offer',p:number,to:number,only:number[]}|{type:'refused',p:number,to:number,only:number[]}
  |{type:'trade',p:number,to:number,give:Side,get:Side}
  |{type:'loan'|'repay',p:number,amount:number}
  |{type:'sell',p:number,tile:number,amount:number,forced:boolean}
  |{type:'civic',p:number,tile:number}|{type:'civicDone',p:number,ok:boolean}
  |{type:'settle',rows:Row[]}|{type:'distress',p:number,amount:number}|{type:'bankrupt',p:number}|{type:'over'}
export type GameEvent=Happening&{id:number,round:number}

export type Cmd=
  |{type:'ready',value:boolean}|{type:'token',value:number}|{type:'settings',value:Partial<Settings>}
  |{type:'start'}|{type:'rematch'}
  |{type:'roll'}|{type:'adjust',delta:number}|{type:'buy'}|{type:'pass'}|{type:'accept'}
  |{type:'bid',amount:number}|{type:'lock'}|{type:'nominate',tile:number}|{type:'hop',steps:number}
  |{type:'upgrade',tile:number}|{type:'end'}
  |{type:'offer',to:number,give:Side,get:Side}|{type:'counter',id:number,give:Side,get:Side}|{type:'answer',id:number,yes:boolean}
  |{type:'borrow',amount:number,tiles:number[]}|{type:'repay',amount:number}|{type:'sell',tile:number}

export const player=(name:string,token:number)=>({
  name,token,cash:0,pos:0,profit:0,debt:0,ready:false,permit:false,voucher:false,borrowed:false,out:false,
  missed:0,civic:-1,loan:null as Loan|null
})
export function table(code:string,match='',settings:Settings={mode:'capital',rounds:10,board:'bharat',limit:0}){
  return {
    code,match,settings,players:[] as ReturnType<typeof player>[],phase:'lobby' as Phase,revision:0,deadline:0,started:0,
    order:[] as number[],turn:0,round:0,dice:[] as number[],second:false,developed:false,offers:0,traded:false,
    owners:[] as number[],levels:[] as number[],spent:[] as number[],
    mods:[] as Mod[],gloom:0,drawn:-1,decks:{round:[],market:[],opportunity:[]} as Record<Deck,number[]>,
    listed:[] as number[],auction:null as Auction|null,trade:null as Trade|null,
    dues:[] as Due[],after:'manage' as 'manage'|'round',
    winners:[] as number[],
    // Money leaves or enters play only through the bank, so bank + all cash never changes.
    bank:0,ledger:[] as {round:number,from:number,to:number,amount:number,why:string}[],
    events:[] as GameEvent[],eventId:0
  }
}
export type Game=ReturnType<typeof table>
export type Player=Game['players'][number]

export const boardOf=(g:Game):Board=>boards[g.settings.board]
export const active=(g:Game)=>g.order[g.turn]??-1
/** Who the game is waiting for. Auctions wait for everyone, so they return -1. */
export const actor=(g:Game)=>g.phase==='distress'?g.dues[0].p:g.phase==='auction'||g.phase==='sealed'||g.phase==='lobby'||g.phase==='results'?-1:active(g)
export const owned=(g:Game,p:number)=>g.owners.flatMap((o,i)=>o===p?[i]:[])
export const pledged=(g:Game,i:number)=>!!g.players[g.owners[i]]?.loan?.tiles.includes(i)
export const book=(g:Game,i:number)=>boardOf(g).tiles[i].price+Math.round(g.spent[i]*.6)
export const resale=(g:Game,i:number)=>Math.round(book(g,i)*.6)
export const worth=(g:Game,p:number)=>{
  const who=g.players[p]
  return owned(g,p).reduce((v,i)=>v+book(g,i),who.cash)-(who.loan?.principal??0)-who.debt
}
export const away=(p:Player)=>p.missed>=2
export const corridor=(g:Game,i:number)=>Math.floor(i/(boardOf(g).tiles.length/4))
export const market=(g:Game,sector?:Sector)=>
  Math.min(1.6,Math.max(.65,g.mods.reduce((f,m)=>sector&&m.sectors.includes(sector)?f*m.factor:f,1)))

/** PRD 7.3 and 7.4. */
export function rates(g:Game,i:number,level=g.levels[i]){
  const {tiles}=boardOf(g),t=tiles[i],owner=g.owners[i],step=Math.max(0,level-1)
  const sectors=new Set<Sector>()
  let links=0,rivals=0
  g.owners.forEach((o,j)=>{
    if(o<0)return
    const other=tiles[j]
    if(other.kind==='transport'){if(o===owner)links++;return}
    if(corridor(g,i)!==corridor(g,j))return
    if(o===owner)sectors.add(other.sector!)
    if(other.sector===t.sector&&j!==i)rivals++
  })
  const bonus=owner<0?1:t.kind==='transport'?[1,1,1.15,1.3,1.5][Math.min(4,links)]:sectors.size>=3?1.12:1
  const factor=bonus*market(g,t.sector)
  const crowd=t.kind==='transport'?1:Math.max(.75,1-.08*rivals)
  const rent=Math.round(t.rent*[1,1.7,2.6][step]*factor*climb(g))
  const gross=Math.round(t.income*[1,1.4,1.9][step]*factor*crowd)
  const upkeep=Math.round(t.upkeep*[1,1.25,1.6][step])
  return {rent,gross,upkeep,net:gross-upkeep,bonus,crowd,market:market(g,t.sector)}
}
/** Upgrade price, or Infinity when the rules forbid it. */
export function cost(g:Game,i:number){
  const price=boardOf(g).tiles[i].upgrades[g.levels[i]-1]
  if(!price||g.developed||pledged(g,i))return Infinity
  return Math.round(price*(g.players[g.owners[i]]?.voucher?.85:1))
}
export const loanCap=(g:Game,tiles:number[])=>Math.min(20000,Math.floor(tiles.reduce((v,i)=>v+book(g,i),0)*.4))
export function nextBid(g:Game){
  const a=g.auction!,{price}=boardOf(g).tiles[a.tile]
  if(a.kind==='sealed')return Math.ceil(price/500)*500
  return a.leader>=0?a.bid+500:Math.max(500,Math.floor(price*.6/500)*500)
}
export const topBid=(g:Game,p:number)=>Math.floor(Math.min(g.players[p].cash,boardOf(g).tiles[g.auction!.tile].price*3)/500)*500
export const canBid=(g:Game,p:number)=>!g.players[p].out&&!g.auction!.done[p]&&topBid(g,p)>=nextBid(g)
export const meets=(g:Game,p:number,tile:number)=>
  boardOf(g).tiles[tile].civic!.needs.every(any=>owned(g,p).some(i=>any.includes(boardOf(g).tiles[i].sector!)))
export function qualifies(g:Game,p:number){
  const {goal,tiles}=boardOf(g),mine=owned(g,p)
  return !g.players[p].out&&mine.length>=goal.assets&&new Set(mine.map(i=>tiles[i].sector)).size>=goal.sectors&&worth(g,p)>=goal.worth
}
export function ranking(g:Game){
  const special=(p:number)=>g.settings.mode==='regional'&&qualifies(g,p)?1:0
  return g.players.map((_,i)=>i).sort((a,b)=>
    Number(g.players[a].out)-Number(g.players[b].out)||special(b)-special(a)||worth(g,b)-worth(g,a)||
    g.players[b].cash-g.players[a].cash||g.players[b].profit-g.players[a].profit)
}

type Random=(max:number)=>number
const int=(n:unknown,lo:number,hi:number):n is number=>Number.isInteger(n)&&(n as number)>=lo&&(n as number)<=hi

function rules(g:Game,now:number,random:Random){
  const ps=g.players
  let lag=0
  const tiles=()=>boardOf(g).tiles
  const solvent=()=>ps.filter(p=>!p.out).length

  function emit(e:Happening){
    g.events.push({...e,id:++g.eventId,round:g.round})
    if(g.events.length>120)g.events.splice(0,g.events.length-120)
  }
  /** The only place money moves. -1 is the bank. */
  function pay(from:number,to:number,amount:number,why:string){
    if(!amount)return
    if(from<0)g.bank-=amount
    else ps[from].cash-=amount
    if(to<0)g.bank+=amount
    else ps[to].cash+=amount
    g.ledger.push({round:g.round,from,to,amount,why})
  }
  function phase(next:Phase){
    g.phase=next
    if(next==='lobby'||next==='results'){g.deadline=0;return}
    const who=actor(g)
    const seconds=who>=0&&away(ps[who])?1.5:pace[g.settings.mode==='quick'?'quick':'standard'][next]
    g.deadline=now+seconds*1000+lag
  }

  // Cards
  function draw(deck:Deck){
    const pool=g.decks[deck]
    if(!pool.length)decks[deck].forEach((c,i)=>{for(let n=0;n<c.weight;n++)pool.push(i)})
    const gloomy=(i:number)=>{const e:Effect=card(deck,i).effect;return e.type==='market'&&e.factor<1}
    let at=random(pool.length)
    // PRD 10.1: never more than two gloomy rounds in a row.
    if(deck==='round'){
      if(g.gloom>=2&&gloomy(pool[at]))at=pool.findIndex(i=>!gloomy(i))
      if(at<0)return decks.round.length-1
      g.gloom=gloomy(pool[at])?g.gloom+1:0
    }
    return pool.splice(at,1)[0]
  }
  function apply(title:string,e:Effect){
    if(e.type==='market')g.mods.push({title,sectors:e.sectors,factor:e.factor,until:g.round+e.rounds-1})
  }

  // Movement
  function move(steps:number){
    const id=active(g),p=ps[id],from=p.pos,n=tiles().length
    const gate=from+steps>=n
    p.pos=(from+steps)%n
    lag+=steps*HOP_MS
    emit({type:'move',p:id,from,steps,gate})
    if(gate){pay(-1,id,boardOf(g).circuit,'gate');emit({type:'gain',p:id,amount:boardOf(g).circuit,why:'gate'})}
    land()
  }
  function roll(){
    const id=active(g)
    g.dice=[random(6)+1,random(6)+1]
    lag+=ROLL_MS
    emit({type:'roll',p:id,dice:g.dice})
    if(ps[id].permit)phase('adjust')
    else travel(0)
  }
  function travel(delta:number){
    const p=ps[active(g)],[a,b]=g.dice
    if(delta)p.permit=false
    if(a===b&&!p.permit){p.permit=true;emit({type:'permit',p:active(g)})}
    move(a+b+delta)
  }
  function land(){
    const id=active(g),p=ps[id],i=p.pos,t=tiles()[i],owner=g.owners[i]
    emit({type:'land',p:id,tile:i})
    if(t.price){
      if(owner===id)return phase('manage')
      if(owner>=0)return owe({p:id,to:owner,amount:rates(g,i).rent,why:'rent',tile:i})
      return p.cash>=t.price?phase('buy'):open(i,'open')
    }
    switch(t.kind){
      case 'levy':return owe({p:id,to:-1,amount:t.amount,why:'levy',tile:i})
      case 'grant':pay(-1,id,t.amount,'grant');emit({type:'gain',p:id,amount:t.amount,why:'grant'});break
      case 'market':case 'opportunity':return chance(t.kind)
      case 'forum':p.voucher=true;emit({type:'voucher',p:id});break
      case 'transit':if(!g.second&&p.cash>=750)return phase('transit');break
      case 'civic':if(p.civic<0&&p.cash>=t.civic!.fee&&meets(g,id,i))return phase('civic');break
      case 'exchange':{
        const free=tiles().flatMap((x,j)=>x.price&&g.owners[j]<0?[j]:[])
        g.listed=[]
        while(free.length&&g.listed.length<3)g.listed.push(free.splice(random(free.length),1)[0])
        if(g.listed.length)return phase('exchange')
      }
    }
    phase('manage')
  }
  function chance(deck:'market'|'opportunity'){
    const id=active(g),i=draw(deck),{title,effect:e}=card(deck,i)
    emit({type:'card',p:id,deck,card:i})
    if(e.type==='market')apply(title,e)
    else if(e.type==='debit')return owe({p:id,to:-1,amount:e.amount,why:'card',tile:ps[id].pos})
    else if(e.type==='move'&&!g.second){g.second=true;return move(e.steps)}
    else if(e.type==='permit'){ps[id].permit=true;emit({type:'permit',p:id})}
    else if(e.type==='voucher'){ps[id].voucher=true;emit({type:'voucher',p:id})}
    else{
      // A second move in one turn is not allowed, so the card pays a small sum instead.
      const amount=e.type==='credit'?e.amount:500
      pay(-1,id,amount,'card');emit({type:'gain',p:id,amount,why:'card'})
    }
    phase('manage')
  }

  // Ownership
  function take(p:number,tile:number,amount:number,won:boolean){
    pay(p,-1,amount,won?'auction':'purchase')
    g.owners[tile]=p
    g.levels[tile]=1
    emit({type:'buy',p,tile,amount,won})
  }
  function release(p:number,tile:number,forced:boolean){
    const amount=resale(g,tile)
    pay(-1,p,amount,'resale')
    g.owners[tile]=-1
    g.levels[tile]=g.spent[tile]=0
    emit({type:'sell',p,tile,amount,forced})
    return amount
  }

  // Auctions. Only one runs at a time and nothing else can spend cash meanwhile,
  // so checking each bid against cash is the same as reserving it.
  function open(tile:number,kind:'open'|'sealed'){
    g.auction={tile,kind,since:g.revision+1,bid:0,leader:-1,extended:false,bids:ps.map(()=>null),done:ps.map(p=>p.out)}
    emit({type:'auction',tile,kind})
    phase(kind==='open'?'auction':'sealed')
    settled()
  }
  /** Close early once nobody still in the room can change the result. */
  function settled(){
    const a=g.auction!
    if(!ps.some((p,i)=>i!==a.leader&&canBid(g,i)&&!away(p)))close()
  }
  function close(){
    const a=g.auction!
    if(a.kind==='sealed')for(const i of g.order){
      const bid=a.bids[i]
      if(bid!==null&&bid>a.bid){a.bid=bid;a.leader=i}
    }
    if(a.leader>=0)take(a.leader,a.tile,a.bid,true)
    else emit({type:'unsold',tile:a.tile})
    g.auction=null
    phase('manage')
  }

  // Debt
  function owe(d:Due){
    g.dues.push(d)
    g.after='manage'
    nextDue()
  }
  function clear(d:Due){
    pay(d.p,d.to,d.amount,d.why)
    if(d.why==='principal')ps[d.p].loan=null
    emit(d.why==='rent'?{type:'rent',p:d.p,to:d.to,amount:d.amount,tile:d.tile}:{type:'paid',p:d.p,amount:d.amount,why:d.why})
  }
  function nextDue(){
    while(g.dues.length){
      const d=g.dues[0],p=ps[d.p]
      if(p.out||d.why==='principal'&&!p.loan)g.dues.shift()
      else if(p.cash>=d.amount){g.dues.shift();clear(d)}
      else if(!owned(g,d.p).length)force()
      else{
        if(g.phase!=='distress')emit({type:'distress',p:d.p,amount:d.amount-p.cash})
        phase('distress')
        return
      }
    }
    if(g.after==='round')endRound()
    else if(ps[active(g)].out)nextTurn()
    else phase('manage')
  }
  /** The bank sells pledged businesses until the loan is covered, then frees the rest. */
  function foreclose(id:number){
    const p=ps[id],loan=p.loan
    if(!loan)return
    for(const i of [...loan.tiles].sort((a,b)=>book(g,a)-book(g,b)||a-b)){
      if(!loan.principal)break
      const part=Math.min(release(id,i,true),loan.principal)
      pay(id,-1,part,'principal')
      loan.principal-=part
    }
    p.debt+=loan.principal
    p.loan=null
  }
  /** PRD 9.3 default: sell the cheapest first, then call in the loan, then go bankrupt. */
  function force(){
    const d=g.dues.shift()!,p=ps[d.p]
    if(d.why==='principal'){
      foreclose(d.p)
      if(!p.debt)return
      d.amount=p.debt
      p.debt=0
    }
    const sellable=()=>owned(g,d.p).filter(i=>!pledged(g,i)).sort((a,b)=>book(g,a)-book(g,b)||a-b)
    while(p.cash<d.amount&&sellable().length)release(d.p,sellable()[0],true)
    if(p.cash<d.amount)foreclose(d.p)
    while(p.cash<d.amount&&sellable().length)release(d.p,sellable()[0],true)
    const short=d.amount-Math.min(p.cash,d.amount)
    clear({...d,amount:d.amount-short})
    if(short){
      p.debt+=short
      p.out=true
      p.permit=p.voucher=false
      emit({type:'bankrupt',p:d.p})
    }
  }

  // Turns and rounds
  function startTurn(){
    Object.assign(g,{dice:[],second:false,developed:false,offers:0,traded:false,trade:null,listed:[]})
    ps.forEach(p=>{p.voucher=p.borrowed=false})
    emit({type:'turn',p:active(g)})
    phase('roll')
  }
  function nextTurn(){
    g.trade=null
    if(solvent()<=1)return g.settings.mode==='empire'?finish():closeRound()
    do g.turn++
    while(g.turn<g.order.length&&ps[active(g)].out)
    if(g.turn<g.order.length)startTurn()
    else closeRound()
  }
  function startRound(){
    g.round++
    g.turn=0
    g.mods=g.mods.filter(m=>m.until>=g.round)
    g.drawn=draw('round')
    const c=card('round',g.drawn)
    apply(c.title,c.effect)
    emit({type:'round',round:g.round,card:g.drawn})
    startTurn()
  }
  function closeRound(){
    // Read every rate before paying anyone, so order cannot change the result.
    const rows=g.order.filter(p=>!ps[p].out).map(p=>{
      const each=owned(g,p).map(i=>rates(g,i)),loan=ps[p].loan
      return {p,gross:each.reduce((v,r)=>v+r.gross,0),upkeep:each.reduce((v,r)=>v+r.upkeep,0),civic:0,
        interest:loan?Math.round(loan.principal*.05):0}
    })
    for(const row of rows){
      const p=ps[row.p]
      pay(-1,row.p,row.gross,'income')
      pay(row.p,-1,row.upkeep,'upkeep')
      p.profit+=row.gross-row.upkeep
      if(p.civic>=0){
        const ok=meets(g,row.p,p.civic)
        if(ok){row.civic=tiles()[p.civic].civic!.reward;pay(-1,row.p,row.civic,'civic')}
        emit({type:'civicDone',p:row.p,ok})
        p.civic=-1
      }
      if(p.loan){
        // Interest starts the round after the loan was taken.
        if(p.loan.due-4===g.round)row.interest=0
        if(row.interest)g.dues.push({p:row.p,to:-1,amount:row.interest,why:'interest',tile:-1})
        if(p.loan.due<=g.round)g.dues.push({p:row.p,to:-1,amount:p.loan.principal,why:'principal',tile:-1})
      }
    }
    emit({type:'settle',rows})
    g.after='round'
    nextDue()
  }
  function endRound(){
    const {mode,rounds,limit}=g.settings
    const late=limit>0&&now-g.started>=limit*60000
    if(solvent()<=1||g.round>=rounds||late||mode==='regional'&&ps.some((_,i)=>qualifies(g,i)))return finish()
    g.order=g.order.filter(p=>!ps[p].out)
    g.order.push(g.order.shift()!)
    startRound()
  }
  function finish(){
    ps.forEach((p,i)=>{
      if(p.out||!p.loan)return
      if(p.cash>=p.loan.principal){pay(i,-1,p.loan.principal,'principal');p.loan=null}
      else foreclose(i)
    })
    const [first,...rest]=ranking(g)
    const key=(i:number)=>[worth(g,i),ps[i].cash,ps[i].profit].join()
    g.winners=ps[first].out?[]:[first,...rest.filter(i=>!ps[i].out&&key(i)===key(first)&&(g.settings.mode!=='regional'||qualifies(g,i)===qualifies(g,first)))]
    emit({type:'over'})
    phase('results')
  }
  function begin(){
    const n=tiles().length
    g.owners=Array(n).fill(-1)
    g.levels=Array(n).fill(0)
    g.spent=Array(n).fill(0)
    g.started=now
    ps.forEach(p=>{p.cash=boardOf(g).cash})
    g.order=ps.map((_,i)=>i)
    for(let i=ps.length-1;i>0;i--){
      const j=random(i+1)
      ;[g.order[i],g.order[j]]=[g.order[j],g.order[i]]
    }
    emit({type:'start'})
    startRound()
  }

  // Trades
  const legalSide=(p:number,s:Side)=>!!s&&int(s.cash,0,ps[p].cash)&&Array.isArray(s.tiles)&&s.tiles.length<=40&&
    new Set(s.tiles).size===s.tiles.length&&s.tiles.every(i=>int(i,0,g.owners.length-1)&&g.owners[i]===p&&!pledged(g,i))
  /** Both sides must give something: no gifts. */
  const legalTrade=(from:number,to:number,give:Side,get:Side)=>legalSide(from,give)&&legalSide(to,get)&&
    (give.cash>0||give.tiles.length>0)&&(get.cash>0||get.tiles.length>0)&&give.tiles.length+get.tiles.length>0
  function propose(from:number,to:number,give:Side,get:Side,countered:boolean){
    const plain=(s:Side)=>({cash:s.cash,tiles:[...s.tiles]})
    g.trade={id:g.eventId+1,from,to,give:plain(give),get:plain(get),countered}
    emit({type:'offer',p:from,to,only:[from,to]})
    g.deadline=Math.max(g.deadline,now+25000)
  }

  function command(id:number,c:Cmd):boolean{
    const p=ps[id],current=active(g)
    if(g.phase==='lobby'){
      if(c.type==='ready')p.ready=c.value===true
      else if(c.type==='token'){
        if(!int(c.value,0,7)||ps.some(x=>x.token===c.value))return false
        p.token=c.value
      }else if(c.type==='settings'&&id===0){
        const s={...g.settings,...c.value}
        if(!Object.hasOwn(modes,s.mode)||!Object.hasOwn(boards,s.board)||!limits.includes(s.limit))return false
        const m=modes[s.mode]
        if(s.mode!==g.settings.mode)s.rounds=m.rounds
        if(!int(s.rounds,m.min,m.max))return false
        g.settings={mode:s.mode,board:s.board,limit:s.limit,rounds:s.rounds}
        ps.forEach(x=>{x.ready=false})
      }else if(c.type==='start'&&id===0&&ps.length>=2&&ps.every(x=>x.ready))begin()
      else return false
      return true
    }
    if(p.out||g.phase==='results')return false
    if(g.phase==='auction'||g.phase==='sealed'){
      const a=g.auction!
      if(!canBid(g,id))return false
      if(c.type==='bid'){
        if(!int(c.amount,nextBid(g),topBid(g,id))||c.amount%500)return false
        a.bids[id]=c.amount
        if(a.kind==='open'){
          a.bid=c.amount
          a.leader=id
          emit({type:'bid',p:id,amount:c.amount})
          if(!a.extended&&g.deadline-now<3000){a.extended=true;g.deadline+=5000}
        }
      }else if(c.type==='pass'&&a.leader!==id){a.done[id]=true;a.bids[id]=null}
      else if(c.type==='lock'&&a.kind==='sealed'&&a.bids[id]!==null)a.done[id]=true
      else return false
      settled()
      return true
    }
    if(g.trade&&g.phase==='manage'&&id===g.trade.to){
      const t=g.trade
      if(c.type==='answer'&&c.id===t.id){
        g.trade=null
        // Cash or ownership may have changed since the offer, so check again.
        if(c.yes!==true||!legalTrade(t.from,t.to,t.give,t.get))emit({type:'refused',p:id,to:t.from,only:[id,t.from]})
        else{
          pay(t.from,t.to,t.give.cash,'trade')
          pay(t.to,t.from,t.get.cash,'trade')
          t.give.tiles.forEach(i=>{g.owners[i]=t.to})
          t.get.tiles.forEach(i=>{g.owners[i]=t.from})
          g.traded=true
          emit({type:'trade',p:t.from,to:t.to,give:t.give,get:t.get})
        }
        return true
      }
      if(c.type==='counter'&&c.id===t.id&&!t.countered&&legalTrade(id,t.from,c.give,c.get)){
        propose(id,t.from,c.give,c.get,true)
        return true
      }
    }
    if(id!==actor(g))return false
    if(c.type==='borrow'&&(g.phase==='manage'||g.phase==='distress')){
      const legal=!p.loan&&!p.borrowed&&Array.isArray(c.tiles)&&c.tiles.length>0&&new Set(c.tiles).size===c.tiles.length&&
        c.tiles.every(i=>int(i,0,g.owners.length-1)&&g.owners[i]===id)
      if(!legal||!int(c.amount,500,loanCap(g,c.tiles)))return false
      p.loan={principal:c.amount,due:g.round+4,tiles:[...c.tiles]}
      p.borrowed=true
      pay(-1,id,c.amount,'loan')
      g.trade=null
      emit({type:'loan',p:id,amount:c.amount})
      if(g.phase==='distress')nextDue()
      return true
    }
    switch(g.phase){
      case 'roll':if(c.type!=='roll')return false;roll();return true
      case 'adjust':if(c.type!=='adjust'||![-1,0,1].includes(c.delta))return false;travel(c.delta);return true
      case 'buy':
        if(c.type==='buy'){take(id,p.pos,tiles()[p.pos].price,false);phase('manage')}
        else if(c.type==='pass')open(p.pos,'open')
        else return false
        return true
      case 'exchange':
        if(c.type==='pass')phase('manage')
        else if(c.type==='nominate'&&g.listed.includes(c.tile))open(c.tile,'sealed')
        else return false
        return true
      case 'transit':
        if(c.type==='pass')phase('manage')
        else if(c.type==='hop'&&int(c.steps,1,4)){
          pay(id,-1,750,'transit')
          g.second=true
          move(c.steps)
        }else return false
        return true
      case 'civic':
        if(c.type==='accept'){
          pay(id,-1,tiles()[p.pos].civic!.fee,'civic')
          p.civic=p.pos
          emit({type:'civic',p:id,tile:p.pos})
        }else if(c.type!=='pass')return false
        phase('manage')
        return true
      case 'distress':
        if(c.type==='sell'){
          if(!int(c.tile,0,g.owners.length-1)||g.owners[c.tile]!==id||pledged(g,c.tile))return false
          release(id,c.tile,false)
        }else if(c.type==='pass')force()
        else return false
        nextDue()
        return true
      case 'manage':
        if(c.type==='end')nextTurn()
        else if(c.type==='upgrade'){
          if(!int(c.tile,0,g.owners.length-1)||g.owners[c.tile]!==id)return false
          const amount=cost(g,c.tile)
          if(amount>p.cash)return false
          pay(id,-1,amount,'upgrade')
          p.voucher=false
          g.spent[c.tile]+=amount
          g.levels[c.tile]++
          g.developed=true
          emit({type:'upgrade',p:id,tile:c.tile,level:g.levels[c.tile],amount})
        }else if(c.type==='offer'){
          if(g.trade||g.traded||g.offers>=2||!int(c.to,0,ps.length-1)||c.to===id||ps[c.to].out||!legalTrade(id,c.to,c.give,c.get))return false
          g.offers++
          propose(id,c.to,c.give,c.get,false)
        }else if(c.type==='repay'){
          if(!p.loan||!int(c.amount,1,Math.min(p.cash,p.loan.principal)))return false
          pay(id,-1,c.amount,'principal')
          p.loan.principal-=c.amount
          if(!p.loan.principal)p.loan=null
          emit({type:'repay',p:id,amount:c.amount})
        }else return false
        return id===current
    }
    return false
  }
  function expired(){
    const who=actor(g)
    if(g.phase==='roll')ps[who].missed++
    if(g.phase==='auction'||g.phase==='sealed')close()
    else command(who,g.phase==='roll'?{type:'roll'}:g.phase==='adjust'?{type:'adjust',delta:0}:g.phase==='manage'?{type:'end'}:{type:'pass'})
  }
  return {command,expired}
}

/** Runs one command. Returns false, with nothing changed, when it is not legal right now. */
export function play(g:Game,id:number,c:Cmd,now:number,random:Random){
  if(!g.players[id]||!c||typeof c!=='object')return false
  if(!rules(g,now,random).command(id,c))return false
  g.players[id].missed=0
  g.revision++
  return true
}
/** Applies the default action when time is up. */
export function expire(g:Game,now:number,random:Random){
  if(!g.deadline||now<g.deadline)return false
  rules(g,now,random).expired()
  g.revision++
  return true
}

/** What one player may see. Sealed bids, private offers, card order and the ledger stay on the server. */
export function view(g:Game,me:number){
  const {auction:a,trade:t}=g
  return {...g,me,ledger:[],decks:{round:[],market:[],opportunity:[]},
    auction:a?.kind==='sealed'?{...a,bids:a.bids.map((b,i)=>i===me?b:null)}:a,
    trade:t&&(t.from===me||t.to===me)?t:null,
    events:g.events.filter(e=>!('only' in e)||e.only.includes(me))}
}
