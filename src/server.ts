import {randomInt,randomBytes} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import type {Server as HttpServer} from 'node:http'
import {Server,type Socket} from 'socket.io'
import {boards,validate} from './board.ts'
import {expire,play,player,table,view,worth,type Cmd,type Game} from './game.ts'

type Room={game:Game,keys:string[],seen:number[]}
const HOUR=3600000
// Commands that stay valid when someone else acted a moment earlier.
const relaxed=['ready','token','bid','lock','pass','answer','counter']

export function serve(http:HttpServer,file=':memory:'){
  for(const b of Object.values(boards)){
    const errors=validate(b)
    if(errors.length)throw Error(b.name+': '+errors.join(' '))
  }
  const db=new DatabaseSync(file)
  db.exec(`PRAGMA journal_mode=WAL;PRAGMA synchronous=NORMAL;
    CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY,data TEXT NOT NULL,updated INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS results(match TEXT PRIMARY KEY,ended INTEGER NOT NULL,data TEXT NOT NULL)`)
  const put=db.prepare('INSERT OR REPLACE INTO rooms VALUES(?,?,?)')
  const drop=db.prepare('DELETE FROM rooms WHERE code=?')
  const finish=db.prepare('INSERT OR IGNORE INTO results VALUES(?,?,?)')
  const rooms=new Map<string,Room>()
  for(const row of db.prepare('SELECT code,data FROM rooms').all()){
    const {game,keys}=JSON.parse(String(row.data))
    rooms.set(String(row.code),{game,keys,seen:keys.map(()=>Date.now())})
  }

  const io=new Server(http,{maxHttpBufferSize:8192})
  const sockets=new Map<string,Set<Socket>>()
  const online=(key:string)=>!!sockets.get(key)?.size
  const id=()=>randomBytes(12).toString('hex')

  // Save first, so a crash can never lose a move that players have already seen.
  function publish(room:Room){
    const {game,keys}=room
    put.run(game.code,JSON.stringify({game,keys}),Date.now())
    if(game.phase==='results')finish.run(game.match,Date.now(),JSON.stringify({
      settings:game.settings,winners:game.winners,ledger:game.ledger,
      players:game.players.map((p,i)=>({name:p.name,cash:p.cash,worth:worth(game,i),out:p.out}))}))
    keys.forEach((_,i)=>send(room,i))
  }
  function send(room:Room,i:number){
    const list=sockets.get(room.keys[i])
    if(list)for(const s of list)s.emit('game',{...view(room.game,i),now:Date.now(),online:room.keys.map(online)})
  }
  function leave(room:Room,i:number){
    const [key]=room.keys.splice(i,1)
    room.seen.splice(i,1)
    room.game.players.splice(i,1)
    room.game.revision++
    for(const s of sockets.get(key)??[])s.emit('left')
    if(room.keys.length)publish(room)
    else{rooms.delete(room.game.code);drop.run(room.game.code)}
  }
  function tick(){
    const now=Date.now()
    for(const room of [...rooms.values()]){
      const {game,keys,seen}=room
      try{if(expire(game,now,randomInt))publish(room)}
      catch(e){console.error('Room',game.code,e)}
      keys.forEach((k,i)=>{if(online(k))seen[i]=now})
      const idle=now-Math.max(...seen)
      if(idle>(game.phase==='lobby'?HOUR:24*HOUR)){rooms.delete(game.code);drop.run(game.code)}
      else if(game.phase==='lobby'&&keys.length>1){
        const gone=seen.findIndex(t=>now-t>60000)
        if(gone>=0)leave(room,gone)
      }
    }
  }
  const timer=setInterval(tick,200)
  http.once('close',()=>{clearInterval(timer);db.close()})

  // Joining is limited per address so room codes cannot be guessed by brute force.
  const joins=new Map<string,number>()
  const refill=setInterval(()=>joins.clear(),60000)
  http.once('close',()=>clearInterval(refill))

  io.on('connection',s=>{
    let room:Room|undefined,key='',budget=30,last=Date.now()
    const problem=(msg:string)=>s.emit('problem',msg)
    const allowed=()=>{
      const now=Date.now()
      budget=Math.min(30,budget+(now-last)/100)
      last=now
      return --budget>=0
    }
    s.on('enter',(name:unknown,code:unknown,saved:unknown)=>{
      if(room||typeof name!=='string'||typeof code!=='string'||!allowed())return
      const tries=(joins.get(s.handshake.address)??0)+1
      joins.set(s.handshake.address,tries)
      if(tries>60)return problem('Too many tries. Wait a minute, then join again.')
      name=name.replace(/[\p{C}<>]/gu,'').trim()
      let found=rooms.get(code)
      if(saved){
        if(!found||!found.keys.includes(String(saved)))return s.emit('left')
        key=String(saved)
      }else{
        if(!name||(name as string).length>20)return problem('Enter a name of 1 to 20 characters.')
        if(!code){
          if(rooms.size>=500)return problem('All tables are busy. Try again in a few minutes.')
          do code=randomBytes(3).toString('hex').toUpperCase()
          while(rooms.has(code as string))
          found={game:table(code as string,id()),keys:[],seen:[]}
          rooms.set(code as string,found)
        }
        if(!found)return problem('No table has that code. Check it, or start your own.')
        const {players,phase}=found.game
        if(phase!=='lobby')return problem('That game has already started.')
        if(players.length>=8)return problem('That table is full.')
        if(players.some(p=>p.name.toLowerCase()===(name as string).toLowerCase()))return problem('Someone at that table has that name. Pick another.')
        key=id()+id()
        const free=[0,1,2,3,4,5,6,7].find(t=>!players.some(p=>p.token===t))!
        found.keys.push(key)
        found.seen.push(Date.now())
        players.push(player(name as string,free))
        found.game.revision++
      }
      room=found!
      if(!sockets.has(key))sockets.set(key,new Set())
      sockets.get(key)!.add(s)
      s.emit('seat',{code,key})
      publish(room)
    })
    s.on('act',(revision:unknown,c:Cmd)=>{
      if(!room||!c||typeof c!=='object'||!allowed())return
      const seat=room.keys.indexOf(key),g=room.game
      if(seat<0)return
      expire(g,Date.now(),randomInt)
      const fresh=revision===g.revision||relaxed.includes(c.type)&&
        (g.phase==='lobby'||c.type==='answer'||c.type==='counter'||!!g.auction&&Number.isInteger(revision)&&(revision as number)>=g.auction.since)
      if(c.type==='rematch'&&seat===0&&g.phase==='results'){
        const next=table(g.code,id(),g.settings)
        next.players=g.players.map(p=>player(p.name,p.token))
        next.revision=g.revision+1
        room.game=next
      }else if(!fresh||!play(g,seat,c,Date.now(),randomInt)){
        publish(room)
        return problem(c.type==='bid'?'That bid no longer beats the minimum.':'That move is no longer available.')
      }
      publish(room)
    })
    s.on('leave',()=>{
      const seat=room?room.keys.indexOf(key):-1
      if(room&&seat>=0&&room.game.phase==='lobby')leave(room,seat)
    })
    s.on('kick',(target:unknown)=>{
      if(room&&room.keys[0]===key&&room.game.phase==='lobby'&&Number.isInteger(target)&&(target as number)>0&&(target as number)<room.keys.length)leave(room,target as number)
    })
    s.on('disconnect',()=>{
      sockets.get(key)?.delete(s)
      if(!online(key))sockets.delete(key)
      if(room&&room.keys.includes(key))room.keys.forEach((_,i)=>send(room!,i))
    })
  })
  return io
}
