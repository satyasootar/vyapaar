import test from 'node:test'
import assert from 'node:assert/strict'
import {boards} from '../src/board.ts'
import {active,actor,canBid,cost,expire,loanCap,nextBid,owned,play,player,table,topBid,type Cmd,type Game,type Mode} from '../src/game.ts'

function choose(g:Game,id:number,r:(n:number)=>number):Cmd{
  const mine=owned(g,id),p=g.players[id]
  switch(g.phase){
    case 'roll':return {type:'roll'}
    case 'adjust':return {type:'adjust',delta:r(3)-1}
    case 'buy':return r(4)?{type:'buy'}:{type:'pass'}
    case 'exchange':return r(4)?{type:'nominate',tile:g.listed[r(g.listed.length)]}:{type:'pass'}
    case 'transit':return r(2)?{type:'hop',steps:r(4)+1}:{type:'pass'}
    case 'civic':return r(4)?{type:'accept'}:{type:'pass'}
    case 'distress':{
      const free=mine.filter(i=>!p.loan?.tiles.includes(i))
      return free.length&&r(3)?{type:'sell',tile:free[r(free.length)]}:{type:'pass'}
    }
    default:{
      if(!p.loan&&!p.borrowed&&mine.length&&!r(5)&&loanCap(g,mine)>=500)return {type:'borrow',amount:loanCap(g,mine),tiles:mine}
      if(p.loan&&p.cash>30000&&!r(3))return {type:'repay',amount:p.loan.principal}
      const up=mine.find(i=>cost(g,i)<=p.cash-5000)
      if(up!==undefined)return {type:'upgrade',tile:up}
      const other=r(g.players.length),theirs=owned(g,other)
      if(!g.trade&&!g.traded&&g.offers<2&&other!==id&&!g.players[other].out&&mine[0]!==undefined&&theirs[0]!==undefined&&!p.loan&&!g.players[other].loan&&!r(4))
        return {type:'offer',to:other,give:{cash:Math.min(500,p.cash),tiles:[mine[0]]},get:{cash:0,tiles:[theirs[0]]}}
      return {type:'end'}
    }
  }
}
function match(size:number,seed:number,mode:Mode,board='bharat',poor=false){
  let state=seed*7919+1,now=0,steps=0
  const r=(n:number)=>(state=state*48271%2147483647)%n
  const g=table('SIM','m',{mode,rounds:{capital:10,quick:6,empire:16,regional:12}[mode],board,limit:0})
  g.players=Array.from({length:size},(_,i)=>({...player('P'+i,i),ready:true}))
  play(g,0,{type:'start'},now,r)
  if(poor)g.players.forEach(p=>{g.bank+=p.cash-6000;p.cash=6000})
  const total=g.bank+g.players.reduce((v,p)=>v+p.cash,0)
  while(g.phase!=='results'){
    assert.ok(++steps<20000,'match must end')
    now+=100
    const who=actor(g)
    if(!r(25)){now=g.deadline;assert.ok(expire(g,now,r))}
    else if(g.phase==='auction'||g.phase==='sealed'){
      const id=g.players.findIndex((_,i)=>i!==g.auction!.leader&&canBid(g,i)&&g.players[i].missed<2)
      const cmd:Cmd=g.auction!.kind==='sealed'&&g.auction!.bids[id]!==null?{type:'lock'}:r(2)?{type:'bid',amount:Math.min(topBid(g,id),nextBid(g)+500*r(4))}:{type:'pass'}
      assert.ok(play(g,id,cmd,now,r),JSON.stringify(cmd))
    }else if(g.trade&&r(2)){
      assert.ok(play(g,g.trade.to,{type:'answer',id:g.trade.id,yes:!!r(2)},now,r))
    }else{
      const cmd=choose(g,who,r)
      assert.ok(play(g,who,cmd,now,r),g.phase+JSON.stringify(cmd))
    }
    assert.equal(g.bank+g.players.reduce((v,p)=>v+p.cash,0),total,'money is conserved')
    g.players.forEach((p,i)=>{
      assert.ok(Number.isSafeInteger(p.cash)&&p.cash>=0&&p.debt>=0)
      if(p.out)assert.equal(owned(g,i).length,0)
      p.loan?.tiles.forEach(t=>assert.equal(g.owners[t],i,'collateral stays with the borrower'))
    })
  }
  assert.ok(g.players.every(p=>!p.loan)&&!g.auction&&!g.dues.length)
  assert.ok(g.winners.every(w=>!g.players[w].out))
  assert.equal(play(g,0,{type:'end'},now,r),false)
  assert.equal(expire(g,now+1e9,r),false)
  return {g,steps}
}

for(const size of [2,4,6,8])test(size+' players finish every mode with all money accounted for',()=>{
  let bankrupt=0
  for(const mode of ['capital','quick','empire','regional'] as Mode[])for(let seed=1;seed<=30;seed++){
    const {g}=match(size,seed,mode,seed%3?'bharat':'chhota',seed%5===0)
    bankrupt+=g.players.filter(p=>p.out).length
    assert.ok(g.winners.length||g.players.every(p=>p.out))
    assert.ok(active(g)>=-1&&boards[g.settings.board])
  }
  assert.ok(bankrupt>0,'simulations should reach bankruptcy')
})
