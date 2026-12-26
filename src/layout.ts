import * as T from 'three'
import type {Board} from './board.ts'
import {icons,iconFor,kindColor,sectorColor} from './icons.ts'
import {money} from './game.ts'
import {random} from './kit.ts'

// Board units. The loop always fills the same square, so tiles get wider when a board has fewer of them.
export const INNER=5.5,DEEP=1.7,PLOT=1.55,TRACK=INNER+DEEP,EDGE=TRACK+PLOT,DECK=.09
export type Spot={side:number,corner:boolean,x:number,z:number,w:number,d:number,px:number,pz:number,size:number}

export function spots(n:number):Spot[]{
  const m=n/4,wide=INNER*2/(m-1),mid=INNER+DEEP/2,out=TRACK+PLOT/2
  return Array.from({length:n},(_,i)=>{
    const side=Math.floor(i/m),k=i%m,corner=k===0
    const along=corner?-mid:-INNER+(k-.5)*wide
    const turn=(a:number,b:number):[number,number]=>[[a,-b],[b,a],[-a,b],[-b,-a]][side] as [number,number]
    const [x,z]=turn(along,mid),[px,pz]=turn(corner?-out:along,out),flat=side%2===0
    return {side,corner,x,z,px,pz,w:corner||!flat?DEEP:wide,d:corner||flat?DEEP:wide,size:Math.min(wide,1.35)}
  })
}
/** The tile, or the plot behind it, under a point on the board. */
export function tileAt(list:Spot[],x:number,z:number){
  const a=Math.max(Math.abs(x),Math.abs(z))
  if(a<INNER||a>EDGE)return -1
  return list.findIndex(s=>{
    if(s.corner)return Math.abs(x)>INNER&&Math.abs(z)>INNER&&Math.sign(x)===Math.sign(s.x)&&Math.sign(z)===Math.sign(s.z)
    const [u,v,e]=s.side%2?[z-s.z,x*Math.sign(s.x),s.d]:[x-s.x,z*Math.sign(s.z),s.w]
    return Math.abs(u)<=e/2&&v>INNER
  })
}
/** Room for up to eight tokens on one tile, below the name. */
export function stand(s:Spot,slot:number,count:number){
  const flat=s.w<s.d,cols=count<2?1:flat||count<3?2:3,rows=Math.ceil(count/cols)
  const w=Math.min(s.w*.92,1.3),h=flat?.95:s.corner?1:.62
  const cx=s.x+(flat||s.corner?0:.12),cz=s.z+(flat?.26:s.corner?.3:.16)
  return {x:cx+((slot%cols+.5)/cols-.5)*w,z:cz+((Math.floor(slot/cols)+.5)/rows-.5)*h,scale:count<2?.92:count<5?.62:.48}
}

export function paintCanvas(w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void){
  const canvas=document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  draw(canvas.getContext('2d')!)
  const t=new T.CanvasTexture(canvas)
  t.colorSpace=T.SRGBColorSpace
  t.anisotropy=8
  return t
}
export function wood(c:CanvasRenderingContext2D,w:number,h:number,base='#5a2d18',seed=11){
  const r=random(seed)
  c.fillStyle=base
  c.fillRect(0,0,w,h)
  for(let i=0;i<h/2.2;i++){
    const y=r()*h,a=r()*6.28,amp=2+r()*9
    c.strokeStyle=r()<.55?`rgba(30,10,3,${.05+r()*.2})`:`rgba(214,128,70,${.03+r()*.1})`
    c.lineWidth=.6+r()*2.6
    c.beginPath()
    for(let x=0;x<=w;x+=24)c.lineTo(x,y+Math.sin(x/w*7+a)*amp+Math.sin(x/w*19+a*2)*amp*.25)
    c.stroke()
  }
}
export function icon(c:CanvasRenderingContext2D,name:keyof typeof icons,x:number,y:number,size:number,color:string,weight=2){
  c.save()
  c.translate(x-size/2,y-size/2)
  c.scale(size/24,size/24)
  c.strokeStyle=color
  c.lineWidth=weight
  c.lineCap=c.lineJoin='round'
  c.stroke(new Path2D(icons[name]))
  c.restore()
}

/** Paints the whole track into one texture: one draw call, and any board size works. */
export function track(board:Board,list:Spot[],scale:number){
  const px=TRACK*2*scale
  return paintCanvas(px,px,c=>{
    c.scale(scale,scale)
    c.translate(TRACK,TRACK)
    c.fillStyle='#f6ead0'
    c.fillRect(-TRACK,-TRACK,TRACK*2,TRACK*2)
    c.textAlign='center'
    c.textBaseline='middle'
    const text=(s:string,x:number,y:number,size:number,max:number,color:string,font='600')=>{
      // Canvas rounds tiny fonts, so draw at 100 px and scale down.
      c.save()
      c.translate(x,y)
      c.font=`${font} 100px Khand, sans-serif`
      const k=Math.min(size/100,max/c.measureText(s).width)
      c.scale(k,k)
      c.fillStyle=color
      c.fillText(s,0,0)
      c.restore()
    }
    list.forEach((s,i)=>{
      const t=board.tiles[i],x=s.x-s.w/2,y=s.z-s.d/2,ink='#2b1a10'
      const special=kindColor[t.kind]
      const shade=c.createLinearGradient(x,y,x+s.w,y+s.d)
      const [from,to]=t.kind==='opportunity'?['#ffd34f','#f1ad16']:s.corner?['#fff4d9','#f1d9a4']:special?['#fff6e0','#f3e2bd']:['#fffaf0','#f5e8cc']
      shade.addColorStop(0,from)
      shade.addColorStop(1,to)
      c.fillStyle=shade
      c.fillRect(x,y,s.w,s.d)
      if(s.corner){
        c.strokeStyle='#c8953a'
        c.lineWidth=.028
        const r=.16,a=x+.1,b=y+.1,q=s.w-.2
        c.beginPath()
        // Notched corners, as on the reference board.
        c.moveTo(a+r,b);c.lineTo(a+q-r,b);c.arc(a+q,b,r,Math.PI,Math.PI/2,true)
        c.lineTo(a+q,b+q-r);c.arc(a+q,b+q,r,-Math.PI/2,Math.PI,true)
        c.lineTo(a+r,b+q);c.arc(a,b+q,r,0,-Math.PI/2,true)
        c.lineTo(a,b+r);c.arc(a,b,r,Math.PI/2,0,true)
        c.stroke()
        const [first,...rest]=t.label.split(' ')
        text(first,s.x,y+.36,.33,1.2,'#7d1c1b','700')
        text(rest.join(' '),s.x,y+.63,.27,1.2,ink)
        icon(c,iconFor(t),s.x,y+1.13,.66,'#0e5a54',1.7)
        return
      }
      const flat=s.side%2===0,band=.15,color=t.sector?sectorColor[t.sector]:special!
      c.fillStyle=color
      if(s.side===0)c.fillRect(x,y+s.d-band,s.w,band)
      if(s.side===2)c.fillRect(x,y,s.w,band)
      if(s.side===1)c.fillRect(x,y,band,s.d)
      if(s.side===3)c.fillRect(x+s.w-band,y,band,s.d)
      const cx=s.x+(s.side===1?band/2:s.side===3?-band/2:0),top=y+(s.side===2?band:.09)
      const room=(flat?s.w:s.w-band-.13)-.1
      if(flat){
        text(t.label,cx,top+.24,.3,room,ink,'700')
        if(t.price)text(money(t.price),cx,top+.5,.22,room,'#6a4a2c')
        else if(t.amount)text((t.kind==='levy'?'Pay ':'Get ')+money(t.amount),cx,top+.5,.22,room,color)
        c.globalAlpha=t.price?.32:1
        icon(c,iconFor(t),cx,top+1.0,t.price?.5:.62,t.kind==='opportunity'?'#6b3b00':color,2)
      }else{
        text(t.label,cx,y+.24,.31,room,ink,'700')
        const left=s.x-(s.side===1?.32:.44)
        if(t.price)text(money(t.price),left,y+.62,.23,.6,'#6a4a2c')
        else if(t.amount)text((t.kind==='levy'?'Pay ':'Get ')+money(t.amount),left+.04,y+.62,.21,.7,color)
        c.globalAlpha=t.price?.32:1
        icon(c,iconFor(t),t.price||t.amount?cx+.42:cx,y+.66,.46,t.kind==='opportunity'?'#6b3b00':color,2)
      }
      c.globalAlpha=1
    })
  })
}
