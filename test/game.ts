import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {io} from 'socket.io-client'
import {serve} from '../src/server.ts'
import {active,canBid,play,player,table,worth,winners,cost,rates} from '../src/game.ts'
import {tiles} from '../src/board.ts'

function start(size:number){
  const g=table('TEST')
  g.players=Array.from({length:size},(_,i)=>({...player(String(i)),ready:true}))
  assert.ok(play(g,0,'start',0,n=>n-1))
  return g
}

test('auction closes once, upgrades affect book value, rent and settlement',()=>{
  const g=start(2)
  const act=(id:number,action:string,time=1)=>play(g,id,action,time,()=>0)
  assert.equal(act(1,'roll'),false)
  assert.ok(act(0,'roll'))
  assert.ok(g.players[0].permit)
  assert.ok(act(0,'pass'))
  assert.ok(act(1,'bid'))
  const winningBid=g.bid+500
  assert.ok(act(0,'bid'))

  assert.equal(act(1,'bid',g.deadline),false)
  assert.equal(g.phase,'end')
  assert.equal(act(0,'close'),false)
  const price=cost(g,2)
  assert.ok(act(0,'upgrade:2'))
  assert.equal(act(0,'upgrade:2'),false)
  assert.equal(worth(g,0),55000-winningBid-price+tiles[2].price+price*.6)
  const {rent,net}=rates(g,2)
  assert.equal(rent,tiles[2].rent*1.7)
  act(0,'end')
  act(1,'roll')
  assert.equal(g.players[1].cash,55000-rent)
  act(1,'end')
  assert.equal(g.players[0].cash,55000-winningBid-price+rent+net)
  assert.equal(g.round,2)
})

for(const size of [2,4,6,8])test(size+' players complete 50 quick matches',()=>{
  for(let seed=1;seed<=50;seed++){
    let state=seed
    const random=(n:number)=>(state=state*16807%2147483647)%n
    const g=start(size)
    let turns=0,now=0
    while(g.phase!=='results'){
      const who=active(g)
      const apply=(action:string)=>assert.ok(play(g,who,action,now,random),action)
      if(g.phase==='roll'){turns++;apply('roll')}
      else if(g.phase==='adjust')apply(String(random(3)-1))
      else if(g.phase==='buy')apply(random(2)?'buy':'pass')
      else if(g.phase==='auction'){
        const id=g.players.findIndex((_,i)=>canBid(g,i))
        assert.ok(play(g,id,random(2)?'bid':'fold',now,random))
      }else{
        const i=g.owners.findIndex((o,i)=>o===who&&cost(g,i)<=g.players[who].cash)
        if(i>=0)apply('upgrade:'+i)
        apply('end')
      }
      assert.ok(g.players.every(p=>Number.isInteger(p.cash)&&p.cash>=0&&p.pos<48))
      assert.ok(turns<=6*size)
    }
    assert.equal(turns,6*size)
    assert.ok(winners(g).length)
    assert.equal(play(g,0,'end',now,random),false)
  }
})

test('two guests, duplicate command, seat recovery and start', {timeout:5000},async t=>{
  const http=createServer()
  const server=serve(http)
  http.listen(0,'127.0.0.1')
  await once(http,'listening')
  const address=http.address()
  assert.ok(address&&typeof address!=='string')
  const connect=()=>io('http://127.0.0.1:'+address.port,{forceNew:true})
  const receive=(socket:ReturnType<typeof connect>,event:string)=>new Promise<any[]>(resolve=>socket.once(event,(...args)=>resolve(args)))
  const a=connect(),b=connect(),c=connect()
  t.after(()=>{a.close();b.close();c.close();server.close()})
  a.emit('enter','Satya','')
  const [{code,key}]=await receive(a,'seat')
  b.emit('enter','Meera',code)
  let [g]=await receive(b,'game')
  b.emit('act',g.revision,'ready')
  b.emit('act',g.revision,'ready')
  await receive(b,'problem')
  a.close()
  c.emit('enter','',code,key)
  ;[g]=await receive(c,'game')
  assert.ok(g.players[1].ready)
  c.emit('act',g.revision,'ready')
  ;[g]=await receive(c,'game')
  c.emit('act',g.revision,'start')
  ;[g]=await receive(c,'game')
  assert.equal(g.phase,'roll')
  assert.equal(g.players.length,2)
})


test('untimed auction accepts one decision per player and pays only the highest bid',()=>{
  const g=start(4)
  const act=(id:number,action:string,time=1)=>play(g,id,action,time,()=>0)
  act(0,'roll')
  act(0,'pass')
  assert.equal(g.deadline,0)
  assert.equal(act(1,'bid:10999'),false)
  assert.equal(act(1,'bid:10000'),false)
  assert.equal(act(1,'bid:55500'),false)
  assert.ok(act(1,'bid:12000'))
  assert.equal(act(1,'fold'),false)
  assert.ok(act(2,'fold'))
  assert.equal(act(2,'bid:12500'),false)
  assert.equal(act(0,'bid:12000'),false)
  assert.ok(act(0,'bid:13500'))
  assert.equal(act(1,'bid:14000'),false)
  assert.deepEqual(g.bids,[13500,12000,0,null])
  assert.equal(g.deadline,0)
  assert.equal(act(0,'close',86400000),false)
  assert.ok(act(3,'fold',86400001))
  assert.equal(g.phase,'end')
  assert.equal(g.owners[2],0)
  assert.deepEqual(g.players.map(p=>p.cash),[41500,55000,55000,55000])
})

test('all folds keep the property with the bank and the next sale starts fresh',()=>{
  const g=start(2)
  const act=(id:number,action:string)=>play(g,id,action,1,()=>0)
  act(0,'roll')
  act(0,'pass')
  act(0,'fold')
  assert.equal(g.phase,'auction')
  act(1,'fold')
  assert.equal(g.owners[2],-1)
  act(0,'end')
  act(1,'roll')
  act(1,'pass')
  assert.deepEqual(g.bids,[null,null])
  act(0,'fold')
  act(1,'bid')
  assert.equal(g.owners[2],1)
})

test('unaffordable landing has no auction deadline and skips players without funds',()=>{
  const g=start(2)
  g.players[0].cash=100
  play(g,0,'roll',1,()=>0)
  assert.equal(g.phase,'auction')
  assert.equal(g.deadline,0)
  assert.equal(canBid(g,0),false)
  assert.ok(play(g,1,'bid',100000,()=>0))
  assert.equal(g.owners[2],1)
  assert.equal(g.phase,'end')
})
