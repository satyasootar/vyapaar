import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {io,type Socket} from 'socket.io-client'
import {serve} from '../src/server.ts'

async function host(file?:string){
  const http=createServer(),server=serve(http,file)
  http.listen(0,'127.0.0.1')
  await once(http,'listening')
  const {port}=http.address() as {port:number}
  const open:Socket[]=[]
  return {
    connect(){const s=io('http://127.0.0.1:'+port,{forceNew:true});open.push(s);return s},
    async stop(){open.forEach(s=>s.close());await server.close()}
  }
}
/** Resolves with the first message that passes the check. */
const wait=(s:Socket,event:string,ok:(x:any)=>boolean=()=>true)=>new Promise<any>(done=>{
  const on=(x:any)=>{if(ok(x)){s.off(event,on);done(x)}}
  s.on(event,on)
})

test('join, start, hidden data, stale commands, seat recovery and restart',{timeout:15000},async()=>{
  const dir=mkdtempSync(join(tmpdir(),'vyapaar-')),file=join(dir,'t.db')
  let h=await host(file)
  const a=h.connect(),b=h.connect()
  const seated=wait(a,'seat')
  a.emit('enter','Asha','')
  const {code,key}=await seated
  const problem=wait(b,'problem')
  b.emit('enter','asha',code)
  assert.match(await problem,/that name/)
  const joined=wait(b,'game')
  b.emit('enter','Ravi',code)
  let g=await joined
  assert.equal(g.me,1)
  assert.ok(!JSON.stringify(g).includes(key),'seat keys never leave the server')
  const ready=wait(a,'game',x=>x.players.length===2&&x.players.every((p:any)=>p.ready))
  a.emit('act',g.revision,{type:'ready',value:true})
  b.emit('act',g.revision,{type:'ready',value:true})
  g=await ready
  const started=wait(a,'game',x=>x.phase==='roll')
  a.emit('act',g.revision,{type:'start'})
  g=await started
  assert.deepEqual([g.ledger,g.decks.round],[[],[]])
  const first=g.order[0]===0?a:b,other=first===a?b:a
  const refused=wait(other,'problem')
  other.emit('act',g.revision,{type:'roll'})
  await refused
  const rolled=wait(first,'game',x=>x.dice.length===2),stale=wait(first,'problem')
  first.emit('act',g.revision,{type:'roll'})
  first.emit('act',g.revision,{type:'roll'})
  g=await rolled
  await stale
  assert.equal(g.events.filter((e:any)=>e.type==='roll').length,1)
  await h.stop()

  h=await host(file)
  const c=h.connect(),back=wait(c,'game')
  c.emit('enter','',code,key)
  const again=await back
  assert.equal(again.me,0)
  assert.deepEqual(again.dice,g.dice)
  assert.deepEqual(again.players.map((p:any)=>p.pos),g.players.map((p:any)=>p.pos))
  await h.stop()
  rmSync(dir,{recursive:true,force:true})
})

test('the host role passes on when the host leaves the lobby',{timeout:10000},async()=>{
  const h=await host(),a=h.connect(),b=h.connect()
  const seated=wait(a,'seat')
  a.emit('enter','Asha','')
  const {code}=await seated
  const joined=wait(b,'game')
  b.emit('enter','Ravi',code)
  await joined
  const promoted=wait(b,'game',x=>x.players.length===1),gone=wait(a,'left')
  a.emit('leave')
  await gone
  assert.equal((await promoted).me,0)
  await h.stop()
})
