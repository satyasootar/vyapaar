import {tiles} from './board.ts'

export const money = (n:number) => '₹'+n.toLocaleString('en-IN')
export const colors=['#087a56','#c34326','#3156a3','#8c498b','#da8408','#128da0','#614028','#bc2358']
export const markets=[
  {name:'Festival Retail Rush',sectors:['Retail','Hospitality'],factor:1.2},
  {name:'Monsoon Disruption',sectors:['Transport','Logistics'],factor:0.85},
  {name:'Textile Slowdown',sectors:['Manufacturing'],factor:0.85},
  {name:'Agricultural Season',sectors:['Agriculture'],factor:1.2}
]
export const book=(g:Game,i:number)=>tiles[i].price+Math.round(g.spent[i]*0.6)
export function cost(g:Game,i:number){
  const t=tiles[i],level=g.levels[i]
  if(t?.kind!=='Business'||!level||level>=3||g.developed)return Infinity
  const prices=t.price<10000?[3250,5000]:t.price<16000?[5500,8000]:[8500,12000]
  return Math.round(prices[level-1]*(tiles[g.players[active(g)].pos].kind==='Investment forum'?0.85:1))
}
export function rates(g:Game,i:number){
  const t=tiles[i],level=Math.max(0,g.levels[i]-1),owner=g.owners[i],market=markets[g.market]
  const sectorSet=new Set<string>()
  let links=0,competition=0
  g.owners.forEach((o,j)=>{
    if(o<0)return
    if(tiles[j].kind==='Transport'){if(o===owner)links++;return}
    if(Math.floor(i/12)!==Math.floor(j/12))return
    if(o===owner)sectorSet.add(tiles[j].sector)
    if(t.sector===tiles[j].sector)competition++
  })
  const bonus=t.kind==='Transport'?[1,1,1.15,1.3,1.5][links]:sectorSet.size>=3?1.12:1
  const factor=bonus*(market.sectors.includes(t.sector)?market.factor:1)
  const rent=Math.round(t.rent*[1,1.7,2.6][level]*factor)
  const gross=Math.round(t.income*[1,1.4,1.9][level]*factor*Math.max(.75,1-.08*Math.max(0,competition-1)))
  return {rent,net:gross-Math.round(t.upkeep*[1,1.25,1.6][level])}
}

export function canBid(g:Game,id:number){
  const minimum=nextBid(g)
  return g.bids[id]===null&&g.players[id].cash>=minimum&&minimum<=tiles[g.players[active(g)].pos].price*3
}

export function player(name:string){
  return {name,cash:55000,pos:0,profit:0,ready:false,permit:false}
}
const seconds={lobby:0,roll:5,adjust:5,buy:10,auction:0,end:8,results:0}
export function table(code:string){
  return {code,players:[] as ReturnType<typeof player>[],phase:'lobby' as keyof typeof seconds,
    order:[] as number[],turn:0,round:1,revision:0,deadline:0,rollId:0,auctionStart:0,bids:[] as (number|null)[],dice:[] as number[],
    levels:tiles.map(()=>0),spent:tiles.map(()=>0),developed:false,market:0,owners:tiles.map(()=>-1),bid:0,leader:-1,log:[] as string[]}
}
export type Game=ReturnType<typeof table>
export const active=(g:Game)=>g.order[g.turn]
export function worth(g:Game,id:number){
  return g.owners.reduce((v,o,i)=>o===id?v+book(g,i):v,g.players[id].cash)
}
export function winners(g:Game){
  const compare=(a:number,b:number)=>worth(g,b)-worth(g,a)||g.players[b].cash-g.players[a].cash||g.players[b].profit-g.players[a].profit
  const first=[...g.order].sort(compare)[0]
  return g.order.filter(i=>compare(i,first)===0)
}
export function nextBid(g:Game){
  const price=tiles[g.players[active(g)].pos].price
  return g.bid?g.bid+500:Math.max(500,Math.floor(price*0.6/500)*500)
}

export function play(g:Game,id:number,action:string,now:number,random:(max:number)=>number){
  const ps=g.players, actor=ps[id], current=active(g), p=ps[current]
  const log=(s:string)=>{g.log=[s,...g.log].slice(0,12)}
  function phase(next:Game['phase']){
    if(next==='auction'){
      g.auctionStart=g.revision+1
      g.bids=ps.map(()=>null)
      log('Bidding open to everyone for '+tiles[p.pos].name)
    }
    g.phase=next
    g.deadline=seconds[next]?now+seconds[next]*1000:0
  }
  function sell(buyer:number,price:number){
    ps[buyer].cash-=price
    g.owners[p.pos]=buyer
    g.levels[p.pos]=1
    log(ps[buyer].name+' bought '+tiles[p.pos].name+' for '+money(price))
    phase('end')
  }
  function move(delta:number){
    const [a,b]=g.dice
    p.permit=(!delta&&p.permit)||a===b
    const steps=a+b+delta
    p.pos+=steps
    if(p.pos>=tiles.length){p.cash+=3500;p.pos-=tiles.length;log(p.name+' collected ₹3,500')}
    const t=tiles[p.pos], owner=g.owners[p.pos]
    log(p.name+' landed on '+t.name)
    if(t.price&&owner===-1){
      phase(p.cash>=t.price?'buy':'auction')
      if(g.deadline)g.deadline+=steps*135
      return
    }
    const due=owner>=0&&owner!==current?rates(g,p.pos).rent:t.kind==='Levy'?2000:0
    if(due){
      // shortcut: automatic bank sales until the interactive distress phase ships
      for(let i=0;p.cash<due&&i<tiles.length;i++){
        if(g.owners[i]!==current)continue
        g.owners[i]=-1
        p.cash+=Math.round(book(g,i)*0.6)
        g.levels[i]=g.spent[i]=0
        log(p.name+' liquidated '+tiles[i].name)
      }
      const paid=Math.min(p.cash,due)
      p.cash-=paid
      if(owner>=0)ps[owner].cash+=paid
      log(p.name+' paid '+money(paid)+' to '+(ps[owner]?.name??'the bank'))
    }
    if(t.kind==='Grant'){p.cash+=2000;log(p.name+' received ₹2,000')}
    phase('end')
    g.deadline+=steps*135
  }
  if(!actor)return false
  if(g.phase==='lobby'){
    if(action==='ready')actor.ready=!actor.ready
    else if(action==='start'&&id===0&&ps.length>=2&&ps.every(x=>x.ready)){
      g.order=ps.map((_,i)=>i)
      for(let i=ps.length-1;i>0;i--){
        const j=random(i+1)
        ;[g.order[i],g.order[j]]=[g.order[j],g.order[i]]
      }
      g.market=random(markets.length)
      phase('roll')
    }else return false
  }else if(g.phase==='auction'){
    if(!canBid(g,id))return false
    if(action==='fold'){
      g.bids[id]=0
      log(actor.name+' folded')
    }else if(action==='bid'||/^bid:[0-9]+$/.test(action)){
      const amount=action==='bid'?nextBid(g):Number(action.slice(4))
      if(amount<nextBid(g)||amount%500!==0||amount>actor.cash||amount>tiles[p.pos].price*3)return false
      g.bids[id]=g.bid=amount
      g.leader=id
      log(actor.name+' bid '+money(amount))
    }else return false
  }else if(id!==current)return false
  else if(g.phase==='roll'&&action==='roll'){
    g.rollId++
    g.dice=[random(6)+1,random(6)+1]
    if(p.permit)phase('adjust')
    else move(0)
    if(g.deadline)g.deadline+=950
  }else if(g.phase==='adjust'&&['-1','0','1'].includes(action))move(Number(action))
  else if(g.phase==='buy'&&action==='buy')sell(id,tiles[p.pos].price)
  else if(g.phase==='buy'&&action==='pass')phase('auction')
  else if(g.phase==='end'&&action.startsWith('upgrade:')){
    const i=Number(action.slice(8)),price=cost(g,i)
    if(g.owners[i]!==id||price>p.cash)return false
    p.cash-=price
    g.spent[i]+=price
    g.levels[i]++
    g.developed=true
    log(p.name+' upgraded '+tiles[i].name+' for '+money(price))
  }
  else if(g.phase==='end'&&action==='end'){
    g.bids=[]
    g.developed=false
    phase('roll')
    if(++g.turn===ps.length){
      g.turn=0
      g.owners.forEach((o,i)=>{
        if(o<0)return
        const {net}=rates(g,i)
        ps[o].cash+=net
        ps[o].profit+=net
      })
      log('Round '+g.round+' settled')
      if(g.round===6)phase('results')
      else{g.market=random(markets.length);g.round++;g.order.push(g.order.shift()!)}
    }
  }else return false
  if(g.phase==='auction'&&!ps.some((_,i)=>canBid(g,i))){
    if(g.leader>=0){
      sell(g.leader,g.bid)
      log(ps[g.leader].name+' won the auction for '+money(g.bid))
    }else{
      log('No bids · '+tiles[p.pos].name+' stays with the bank')
      phase('end')
    }
    g.bid=0
    g.leader=-1

  }
  g.revision++
  return true
}

