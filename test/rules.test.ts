import test from 'node:test'
import assert from 'node:assert/strict'
import {boards,validate} from '../src/board.ts'
import {active,book,cost,expire,loanCap,play,player,qualifies,rates,table,view,worth,type Cmd,type Game,type Mode} from '../src/game.ts'

/** Always rolls 1+1, keeps seat order, and draws the first card. */
export function start(size:number,mode:Mode='capital'){
  const g=table('TEST','m',{mode,rounds:10,board:'bharat',limit:0})
  g.players=Array.from({length:size},(_,i)=>({...player('P'+i,i),ready:true}))
  assert.ok(play(g,0,{type:'start'},0,n=>n-1))
  g.mods=[]
  return g
}
const at=(name:string)=>boards.bharat.tiles.findIndex(t=>t.label===name)
const act=(g:Game,id:number,c:Cmd,now=1)=>play(g,id,c,now,()=>0)
/** Put the active player `steps` before a tile so a 1+1 roll lands on it. */
function landOn(g:Game,label:string){
  const p=g.players[active(g)]
  p.pos=(at(label)+46)%48
  p.permit=false
  assert.ok(act(g,active(g),{type:'roll'}))
}
const give=(g:Game,p:number,...labels:string[])=>labels.forEach(l=>{g.owners[at(l)]=p;g.levels[at(l)]=1})

test('shipped boards are valid and broken boards are explained',()=>{
  for(const b of Object.values(boards))assert.deepEqual(validate(b),[])
  assert.equal(boards.bharat.tiles.length,48)
  const {bharat}=boards
  assert.equal(validate({...bharat,tiles:bharat.tiles.slice(1)}).length,2)
  assert.ok(validate({...bharat,tiles:[...bharat.tiles.slice(0,47),bharat.tiles[1]]}).some(e=>/own ID/.test(e)))
})

test('buying, rent, one upgrade per turn, and the gate reward',()=>{
  const g=start(2)
  assert.equal(act(g,1,{type:'roll'}),false)
  landOn(g,'Puri')
  const puri=at('Puri'),{price}=boards.bharat.tiles[puri]
  assert.ok(act(g,0,{type:'buy'}))
  assert.equal(g.players[0].cash,55000-price)
  const up=cost(g,puri)
  assert.ok(act(g,0,{type:'upgrade',tile:puri}))
  assert.equal(act(g,0,{type:'upgrade',tile:puri}),false)
  assert.equal(book(g,puri),price+Math.round(up*.6))
  act(g,0,{type:'end'})
  landOn(g,'Puri')
  assert.equal(g.players[1].cash,55000-rates(g,puri).rent)
  assert.equal(rates(g,puri).rent,Math.round(boards.bharat.tiles[puri].rent*1.7))
  g.phase='roll';g.players[1].pos=47;g.players[1].permit=false
  const before=g.players[1].cash
  assert.ok(act(g,1,{type:'roll'}))
  assert.equal(g.players[1].pos,1)
  assert.equal(g.players[1].cash,before+3500)
})

test('permits move one tile, are spent, and never stack',()=>{
  const g=start(2),p=g.players[0]
  p.permit=true
  act(g,0,{type:'roll'})
  assert.equal(g.phase,'adjust')
  assert.equal(act(g,0,{type:'adjust',delta:2}),false)
  act(g,0,{type:'adjust',delta:-1})
  assert.equal(p.pos,1)
  assert.equal(p.permit,true)
})

test('open auction: increments, one extension, timeout sale',()=>{
  const g=start(3)
  landOn(g,'Delhi')
  act(g,0,{type:'pass'})
  assert.equal(g.phase,'auction')
  assert.equal(act(g,1,{type:'bid',amount:7100}),false)
  assert.equal(act(g,1,{type:'bid',amount:6500}),false)
  assert.ok(act(g,1,{type:'bid',amount:7000}))
  assert.equal(act(g,1,{type:'pass'}),false)
  const end=g.deadline
  assert.ok(act(g,2,{type:'bid',amount:9000},end-1000))
  assert.ok(act(g,1,{type:'bid',amount:9500},end+4000))
  assert.equal(g.deadline,end+5000)
  assert.ok(expire(g,g.deadline,()=>0))
  assert.equal(g.owners[at('Delhi')],1)
  assert.deepEqual(g.players.map(p=>p.cash),[55000,45500,55000])
})

test('open auction ends at once when everyone passes',()=>{
  const g=start(2)
  landOn(g,'Delhi')
  act(g,0,{type:'pass'})
  act(g,0,{type:'pass'})
  act(g,1,{type:'pass'})
  assert.equal(g.phase,'manage')
  assert.equal(g.owners[at('Delhi')],-1)
})

test('sealed bids stay private and ties go to the earlier player',()=>{
  const g=start(3)
  landOn(g,'Trade Exchange')
  assert.equal(g.phase,'exchange')
  const [tile]=g.listed,ask=boards.bharat.tiles[tile].price
  const bid=Math.ceil(ask/500)*500+1000
  act(g,0,{type:'nominate',tile})
  assert.equal(act(g,2,{type:'lock'}),false)
  act(g,2,{type:'bid',amount:bid-500})
  act(g,2,{type:'bid',amount:bid})
  act(g,1,{type:'bid',amount:bid})
  assert.deepEqual(view(g,0).auction!.bids,[null,null,null])
  assert.deepEqual(view(g,2).auction!.bids,[null,null,bid])
  assert.ok(!view(g,0).events.some(e=>e.type==='bid'))
  act(g,0,{type:'pass'})
  act(g,1,{type:'lock'})
  assert.equal(act(g,1,{type:'bid',amount:bid+500}),false)
  act(g,2,{type:'lock'})
  assert.equal(g.owners[tile],1)
  assert.equal(g.players[1].cash,55000-bid)
})

test('trades are private, atomic, and never gifts',()=>{
  const g=start(3)
  give(g,0,'Delhi');give(g,1,'Puri')
  g.phase='manage'
  const none={cash:0,tiles:[]}
  assert.equal(act(g,0,{type:'offer',to:1,give:{cash:0,tiles:[at('Delhi')]},get:none}),false)
  assert.equal(act(g,0,{type:'offer',to:1,give:{cash:99999,tiles:[]},get:{cash:0,tiles:[at('Puri')]}}),false)
  assert.ok(act(g,0,{type:'offer',to:1,give:{cash:2000,tiles:[at('Delhi')]},get:{cash:0,tiles:[at('Puri')]}}))
  assert.equal(view(g,2).trade,null)
  assert.ok(!view(g,2).events.some(e=>e.type==='offer'))
  assert.ok(act(g,1,{type:'counter',id:g.trade!.id,give:{cash:0,tiles:[at('Puri')]},get:{cash:3000,tiles:[at('Delhi')]}}))
  assert.equal(act(g,1,{type:'answer',id:g.trade!.id,yes:true}),false)
  assert.ok(act(g,0,{type:'answer',id:g.trade!.id,yes:true}))
  assert.equal(g.owners[at('Puri')],0)
  assert.equal(g.owners[at('Delhi')],1)
  assert.equal(g.players[0].cash,52000)
})

test('loans are capped, block upgrades, charge interest, and foreclose',()=>{
  const g=start(2)
  give(g,0,'Delhi','Mumbai')
  g.phase='manage'
  const tiles=[at('Delhi')],cap=loanCap(g,tiles)
  assert.equal(cap,4800)
  assert.equal(act(g,0,{type:'borrow',amount:cap+1,tiles}),false)
  assert.ok(act(g,0,{type:'borrow',amount:cap,tiles}))
  assert.equal(act(g,0,{type:'borrow',amount:500,tiles:[at('Mumbai')]}),false)
  assert.equal(cost(g,at('Delhi')),Infinity)
  assert.equal(worth(g,0),55000+12000+24000)
  const run=()=>{for(const id of [...g.order]){g.phase='roll';g.turn=g.order.indexOf(id);g.phase='manage';g.players.forEach(p=>{p.pos=0});act(g,id,{type:'end'})}}
  g.turn=0
  run()
  assert.ok(!g.ledger.some(l=>l.why==='interest'))
  run()
  assert.equal(g.ledger.filter(l=>l.why==='interest')[0].amount,240)
  g.players[0].loan!.due=g.round
  g.players[0].cash=0
  g.owners[at('Mumbai')]=-1
  g.mods=[]
  run()
  assert.equal(g.phase,'distress')
  assert.ok(act(g,0,{type:'pass'}))
  assert.equal(g.players[0].loan,null)
  assert.equal(g.owners[at('Delhi')],-1)
  assert.equal(g.players[0].out,false)
})

test('rent beyond every asset bankrupts, pays what exists, and ends Last Empire',()=>{
  const g=start(2,'empire')
  give(g,1,'Mumbai');give(g,0,'Shimla')
  g.levels[at('Mumbai')]=3
  g.players[0].cash=10
  g.owners[at('Shimla')]=-1
  const due=rates(g,at('Mumbai')).rent
  landOn(g,'Mumbai')
  assert.equal(g.players[0].out,true)
  assert.equal(g.players[0].debt,due-10)
  assert.equal(g.players[1].cash,55010)
  assert.equal(g.phase,'results')
  assert.deepEqual(g.winners,[1])
})

test('selling in distress pays the debt and keeps the player in',()=>{
  const g=start(2)
  give(g,1,'Mumbai');give(g,0,'Shimla','Goa')
  g.players[0].cash=0
  landOn(g,'Mumbai')
  assert.equal(g.phase,'distress')
  assert.ok(act(g,0,{type:'sell',tile:at('Shimla')}))
  assert.equal(g.phase,'manage')
  assert.equal(g.owners[at('Goa')],0)
})

test('civic project pays only while its businesses are still owned',()=>{
  for(const keep of [true,false]){
    const g=start(2)
    give(g,0,'Jaipur','Pune')
    landOn(g,'Green Project')
    assert.equal(g.phase,'civic')
    act(g,0,{type:'accept'})
    if(!keep)g.owners[at('Pune')]=-1
    act(g,0,{type:'end'})
    g.phase='manage'
    act(g,1,{type:'end'})
    assert.equal(g.ledger.some(l=>l.why==='civic'&&l.amount===1800),keep)
  }
})

test('transit moves once and the investor discount applies once',()=>{
  const g=start(2)
  landOn(g,'Transit Hub')
  assert.equal(act(g,0,{type:'hop',steps:5}),false)
  assert.ok(act(g,0,{type:'hop',steps:1}))
  assert.equal(g.players[0].pos,at('Bengaluru'))
  assert.equal(g.players[0].cash,54250)
  act(g,0,{type:'buy'})
  const full=cost(g,at('Bengaluru'))
  g.players[0].voucher=true
  assert.equal(cost(g,at('Bengaluru')),Math.round(full*.85))
})

test('corridor bonus, transport network and crowding',()=>{
  const g=start(2)
  give(g,0,'Delhi','Jaipur')
  assert.equal(rates(g,at('Delhi')).bonus,1)
  give(g,0,'Shimla')
  assert.equal(rates(g,at('Delhi')).bonus,1.12)
  give(g,0,'North Rail','Bay Port')
  assert.equal(rates(g,at('Bay Port')).bonus,1.15)
  give(g,1,'Dilli Haat','Amritsar')
  assert.equal(rates(g,at('Amritsar')).crowd,.92)
  assert.equal(qualifies(g,0),false)
})

test('hostile command payloads never throw or change the game',()=>{
  const g=start(2)
  g.phase='manage'
  give(g,0,'Delhi')
  const before=JSON.stringify(g)
  const bad:any[]=[null,1,'roll',{},{type:'toString'},{type:'upgrade',tile:'__proto__'},{type:'upgrade',tile:1.5},{type:'offer',to:1},
    {type:'offer',to:1,give:{cash:-5,tiles:[]},get:{cash:0,tiles:[4]}},{type:'offer',to:1,give:{cash:1,tiles:'x'},get:null},
    {type:'borrow',amount:NaN,tiles:[4]},{type:'borrow',amount:1000,tiles:[4,4]},{type:'repay',amount:1},{type:'bid',amount:1e9},{type:'answer',id:0,yes:true}]
  for(const c of bad)assert.equal(play(g,0,c,1,()=>0),false,JSON.stringify(c))
  assert.equal(JSON.stringify(g),before)
})
