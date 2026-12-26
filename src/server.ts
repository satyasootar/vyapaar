import {randomInt,randomBytes} from 'node:crypto'
import {Server} from 'socket.io'
import type {HttpServer} from 'vite'
import {active,play,player,table} from './game.ts'

export function serve(http:HttpServer){
  const io=new Server(http,{maxHttpBufferSize:4096})
  const rooms=new Map<string,{game:ReturnType<typeof table>,keys:string[]}>()
  function publish(g:ReturnType<typeof table>){
    io.to(g.code).emit('game',g)
  }
  function expire(g:ReturnType<typeof table>){
    if(!g.deadline||Date.now()<g.deadline)return
    const fallback={roll:'roll',adjust:'0',buy:'pass',auction:'',end:'end',results:'',lobby:''}
    if(play(g,active(g),fallback[g.phase],Date.now(),randomInt))publish(g)
  }
  const timer=setInterval(()=>{for(const {game} of rooms.values())expire(game)},200)
  http.once('close',()=>clearInterval(timer))
  io.on('connection',s=>{
    let g:ReturnType<typeof table>|undefined,id=-1
    const error=(msg:string)=>s.emit('problem',msg)
    s.on('enter',(name,code,key)=>{
      if(g||typeof code!=='string'||typeof name!=='string')return
      if(!key&&(!name.trim()||name.length>20))return error('Enter a name of 1-20 characters.')
      if(!code&&!key){
        do{code=randomBytes(3).toString('hex').toUpperCase()}while(rooms.has(code))
        rooms.set(code,{game:table(code),keys:[]})
      }
      const room=rooms.get(code)
      if(!room)return error('Room unavailable. Check the code or start a new table.')
      if(key){
        id=room.keys.indexOf(key)
        if(id<0)return error('Session expired.')
      }else{
        if(room.game.phase!=='lobby'||room.keys.length>=8)return error('Table full or already playing.')
        if(room.game.players.some(p=>p.name.toLowerCase()===name.trim().toLowerCase()))return error('That name is taken.')
        key=randomBytes(24).toString('hex')
        id=room.keys.push(key)-1
        room.game.players.push(player(name.trim()))
        room.game.revision++
      }
      g=room.game
      s.join(code)
      s.emit('seat',{code,key,id})
      publish(g)
    })
    s.on('act',(revision,action)=>{
      if(!g||typeof action!=='string')return
      expire(g)
      const offer=g.phase==='auction'&&action.startsWith('bid:')
      const auctionAction=offer||(g.phase==='auction'&&action==='fold')
      const validRevision=revision===g.revision||(auctionAction&&Number.isInteger(revision)&&revision>=g.auctionStart&&revision<g.revision)
      if(!validRevision||!play(g,id,action,Date.now(),randomInt)){
        s.emit('game',g)
        return error(offer?'Bid rejected. Check the new minimum and your cash.':'Action unavailable. Check the latest turn.')
      }
      publish(g)
    })
  })
  return io
}
