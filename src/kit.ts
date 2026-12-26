import * as T from 'three'
import type {Sector} from './board.ts'

// Everything standing on the board is assembled from these unit shapes.
// Each fills x and z from -0.5 to 0.5 and y from 0 to 1, so a part is just a position and a size.
type Shape='box'|'cyl'|'cone'|'roof'|'gable'|'dome'|'ball'|'saw'|'taper'|'wheel'
type Vec=[number,number,number]
/** rise: grows from its base. drop: lands from above. pop: swells into place. prop: only there while building. */
type How='rise'|'drop'|'pop'|'prop'
export type Part={g:Shape,p:Vec,s:Vec,c:string,r?:Vec,lvl:number,how:How}

function prism(points:number[][]){
  // Extrudes a front outline (x, y) through z.
  const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
  return new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false}).translate(0,0,-.5)
}
const unit:Record<Shape,()=>T.BufferGeometry>={
  box:()=>new T.BoxGeometry().translate(0,.5,0),
  cyl:()=>new T.CylinderGeometry(.5,.5,1,14).translate(0,.5,0),
  cone:()=>new T.ConeGeometry(.5,1,12).translate(0,.5,0),
  taper:()=>new T.CylinderGeometry(.32,.5,1,12).translate(0,.5,0),
  roof:()=>new T.CylinderGeometry(.18,.7071,1,4).rotateY(Math.PI/4).translate(0,.5,0),
  gable:()=>prism([[-.5,0],[.5,0],[0,1]]),
  saw:()=>prism([[-.5,0],[.5,0],[.5,1]]),
  dome:()=>new T.SphereGeometry(.5,16,8,0,Math.PI*2,0,Math.PI/2).scale(1,2,1),
  ball:()=>new T.IcosahedronGeometry(.5,1).translate(0,.5,0),
  wheel:()=>new T.CylinderGeometry(.5,.5,1,14).rotateX(Math.PI/2).translate(0,.5,0)
}
const shapes=new Map<Shape,T.BufferGeometry>()
function shapeOf(g:Shape){
  let geo=shapes.get(g)
  if(!geo){
    geo=unit[g]()
    if(geo.index)geo=geo.toNonIndexed()
    if(g==='ball')geo.computeVertexNormals()
    shapes.set(g,geo)
  }
  return geo
}

export type Built={geometry:T.BufferGeometry,final:Float32Array,ranges:{part:Part,from:number,to:number}[]}
/** Merges parts into one geometry with painted vertices, so each building is a single draw call. */
export function build(parts:Part[]):Built{
  const geos=parts.map(p=>shapeOf(p.g))
  const total=geos.reduce((n,g)=>n+g.attributes.position.count,0)
  const position=new Float32Array(total*3),normal=new Float32Array(total*3),color=new Float32Array(total*3)
  const m=new T.Matrix4(),nm=new T.Matrix3(),q=new T.Quaternion(),e=new T.Euler(),v=new T.Vector3(),rgb=new T.Color()
  let at=0
  const ranges=parts.map((part,k)=>{
    const from=at,{position:p,normal:n}=geos[k].attributes
    m.compose(v.fromArray(part.p),q.setFromEuler(e.set(...(part.r??[0,0,0]))),new T.Vector3(...part.s))
    nm.getNormalMatrix(m)
    rgb.set(part.c)
    for(let i=0;i<p.count;i++,at++){
      v.fromBufferAttribute(p,i).applyMatrix4(m).toArray(position,at*3)
      v.fromBufferAttribute(n,i).applyMatrix3(nm).normalize().toArray(normal,at*3)
      rgb.toArray(color,at*3)
    }
    return {part,from,to:at}
  })
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(position,3))
  geometry.setAttribute('normal',new T.BufferAttribute(normal,3))
  geometry.setAttribute('color',new T.BufferAttribute(color,3))
  geometry.computeBoundingSphere()
  // Falling roofs start above the finished building.
  geometry.boundingSphere!.radius+=1.5
  return {geometry,final:position.slice(),ranges}
}

/** Seconds from the first brick to the last flag. */
export const GROW=4.4
const clamp=(t:number)=>Math.min(1,Math.max(0,t))
const over=(t:number)=>{const c=1.9;return 1+(c+1)*(t-1)**3+c*(t-1)**2}
/** Poses a building `t` seconds into construction from level `from`. */
export function pose({geometry,final,ranges}:Built,from:number,t:number){
  const out=geometry.attributes.position.array as Float32Array
  const fresh=ranges.filter(r=>r.part.how!=='prop'&&r.part.lvl>from).length||1
  let n=0
  for(const {part,from:a,to:b} of ranges){
    const [px,py,pz]=part.p
    let k=1,lift=0
    if(part.how==='prop'){
      const start=.1+(part.p[0]+.5)*.35
      k=Math.min(clamp((t-start)/.35),clamp((GROW-.75-start*.4-t)/.35))
      if(k>0)k=over(k)
    }else if(part.lvl>from){
      const start=.75+n++/fresh*(GROW-1.6)
      const f=clamp((t-start)/.55)
      k=part.how==='rise'?1-(1-f)**3:over(f)
      if(part.how==='drop'){k=f>0?1:0;lift=(1-f)**2*1.1+Math.abs(Math.sin(f*Math.PI*2))*(1-f)*.12}
    }
    const flat=part.how==='rise'?1:k
    for(let i=a*3;i<b*3;i+=3){
      out[i]=k<=0?px:px+(final[i]-px)*flat
      out[i+1]=k<=0?-.3:py+(final[i+1]-py)*k+lift
      out[i+2]=k<=0?pz:pz+(final[i+2]-pz)*flat
    }
  }
  geometry.attributes.position.needsUpdate=true
}

// Colours: lime plaster, Mangalore tile, sandstone, peacock, brass, marigold.
const c={
  plaster:'#f4e3c1',cream:'#fff1d6',tile:'#c4512d',tileDark:'#a03c20',stone:'#d9a066',sand:'#e3bd84',pink:'#e58f7b',
  teal:'#1b7f86',glass:'#4fa9bd',glassDark:'#26667e',steel:'#8e9aa3',dark:'#3a3d42',wood:'#8a5a33',door:'#5b2f1c',
  brass:'#e0a93b',leaf:'#3f8a3a',leafLight:'#6fa53a',leafDark:'#24602f',marigold:'#f59a23',red:'#c8322b',white:'#fbf8ef',
  water:'#33b6c4',soil:'#8b5e3c',concrete:'#b9b4a8',blue:'#2f62a8',yellow:'#f4bd2c',grass:'#648a40',panel:'#1d3f77',bloom:'#e0609a'
}
type Kit=ReturnType<typeof kit>
function kit(){
  const parts:Part[]=[]
  let lvl=1
  const put=(g:Shape,x:number,y:number,z:number,w:number,h:number,d:number,color:string,how:How='rise',r?:Vec)=>{
    parts.push({g,p:[x,y,z],s:[w,h,d],c:color,r,lvl,how})
  }
  const k={
    parts,put,level(n:number){lvl=n},
    box:(x:number,y:number,z:number,w:number,h:number,d:number,color:string,how?:How)=>put('box',x,y,z,w,h,d,color,how),
    /** Walls with a plinth, windows on three sides and a cornice for every floor. */
    house(x:number,z:number,w:number,d:number,floors:number,wall:string,o:{y?:number,fh?:number,win?:string,trim?:string,door?:boolean}={}){
      const {y=0,fh=.22,win=c.glassDark,trim=c.cream,door=true}=o
      for(let f=0;f<floors;f++){
        const b=y+f*fh,n=Math.max(1,Math.round(w/.13)),m=Math.max(1,Math.round(d/.15))
        k.box(x,b,z,w,fh,d,wall)
        for(let i=0;i<n;i++){
          const wx=x+((i+.5)/n-.5)*w*.9
          if(door&&!f&&i===Math.floor(n/2))k.box(wx,b,z+d/2,.075,.15,.016,c.door,'pop')
          else k.box(wx,b+.075,z+d/2,.055,.09,.014,win,'pop')
        }
        for(let i=0;i<m;i++)for(const s of [-1,1])k.box(x+s*w/2,b+.075,z+((i+.5)/m-.5)*d*.9,.014,.09,.055,win,'pop')
        k.box(x,b+fh-.018,z,w+.035,.026,d+.035,trim)
      }
      return y+floors*fh
    },
    gable(x:number,y:number,z:number,w:number,h:number,d:number,color:string,along:'x'|'z'='x'){
      put('gable',x,y,z,along==='x'?d+.08:w+.08,h,along==='x'?w+.06:d+.06,color,'drop',along==='x'?[0,Math.PI/2,0]:undefined)
    },
    roof:(x:number,y:number,z:number,w:number,h:number,d:number,color:string)=>put('roof',x,y,z,w+.09,h,d+.09,color,'drop'),
    /** A domed rooftop pavilion. */
    chhatri(x:number,y:number,z:number,s:number,color:string){
      for(const a of [-1,1])for(const b of [-1,1])k.box(x+a*s*.36,y,z+b*s*.36,s*.13,s*.55,s*.13,c.cream)
      k.box(x,y+s*.55,z,s,s*.09,s,c.cream,'drop')
      put('dome',x,y+s*.63,z,s*.86,s*.52,s*.86,color,'drop')
      put('cone',x,y+s*1.12,z,s*.12,s*.3,s*.12,c.brass,'drop')
    },
    palm(x:number,z:number,h=.42){
      put('taper',x,0,z,.035,h,.035,c.wood)
      for(let i=0;i<7;i++){
        const a=i/7*Math.PI*2
        put('ball',x+Math.cos(a)*.075,h-.03,z+Math.sin(a)*.075,.19,.03,.05,i%2?c.leaf:c.leafLight,'pop',[0,-a,-.35])
      }
    },
    tree(x:number,z:number,s=.2,color=c.leaf){
      put('cyl',x,0,z,.03,s*.6,.03,c.wood)
      put('ball',x,s*.35,z,s,s,s,color,'pop')
    },
    /** Goods stacked by the gate, scaffolding, and a tower crane. They leave when the work is done. */
    works(){
      const prop=(g:Shape,x:number,y:number,z:number,w:number,h:number,d:number,color:string,r?:Vec)=>put(g,x,y,z,w,h,d,color,'prop',r)
      for(const x of [-.44,-.15,.15,.44])for(const z of [.45,-.4])prop('cyl',x,0,z,.02,.72,.02,'#c99a55')
      for(const y of [.22,.46,.7])prop('box',0,y,.45,.94,.018,.07,'#b98546')
      prop('cone',-.36,0,.6,.2,.11,.18,'#dcb979')
      prop('cone',-.18,0,.63,.13,.07,.13,'#8d8d8d')
      for(let i=0;i<3;i++)prop('box',.18,.03*i,.61,.22-.03*i,.028,.07,i%2?'#b7472a':'#c9573a')
      prop('box',.43,0,-.44,.07,1.18,.07,c.yellow)
      prop('box',.12,1.18,-.44,.9,.05,.055,c.yellow)
      prop('box',.52,1.08,-.44,.13,.12,.1,c.dark)
      prop('box',.43,1.1,-.38,.1,.1,.08,c.white)
      prop('cyl',-.2,.86,-.44,.01,.33,.01,c.dark)
      prop('box',-.2,.8,-.44,.16,.06,.07,'#b7472a')
    }
  }
  return k
}

const designs:Record<Sector,(k:Kit)=>void>={
  // A coastal inn that becomes a hotel, then a resort around a pool.
  Hospitality(k){
    k.box(0,0,0,.94,.03,.94,c.stone)
    let top=k.house(-.27,-.18,.34,.46,2,c.plaster)
    k.gable(-.27,top,-.18,.34,.17,.46,c.tile,'z')
    for(let i=0;i<4;i++)k.put('cyl',-.41+i*.093,.03,.1,.024,.17,.024,c.cream)
    k.box(-.27,.2,.1,.36,.022,.1,c.tileDark,'drop')
    k.palm(.1,.32)
    k.level(2)
    top=k.house(.2,-.27,.5,.3,2,c.cream)
    k.gable(.2,top,-.27,.5,.16,.3,c.tile)
    for(let i=0;i<5;i++)k.put('cyl',.0+i*.1,.03,-.08,.022,.17,.022,c.cream)
    k.box(.2,.2,-.08,.48,.022,.09,c.tileDark,'drop')
    k.box(-.02,.03,.02,.09,.44+.12,.09,c.plaster)
    k.level(3)
    top=k.house(-.03,-.33,.22,.22,1,c.plaster,{y:.44,door:false})
    k.roof(-.03,top+.02,-.33,.22,.18,.22,c.tile)
    k.put('cone',-.03,top+.17,-.33,.03,.12,.03,c.brass,'drop')
    k.box(.16,.03,.23,.48,.025,.32,c.cream)
    k.box(.16,.045,.23,.4,.018,.24,c.water,'pop')
    for(const [x,z,col] of [[-.16,.38,c.marigold],[.4,.4,c.red],[-.18,.22,c.white]] as const){
      k.put('cyl',x,.03,z,.012,.15,.012,c.wood)
      k.put('cone',x,.15,z,.17,.06,.17,col,'drop')
    }
    k.palm(.43,.08,.5)
    k.palm(-.42,.4,.36)
  },
  // A market stall, then an arcade of shops, then a domed trade hall.
  Retail(k){
    const awning=(x:number,y:number,z:number,w:number,a:string)=>{
      const n=Math.round(w/.075)
      for(let i=0;i<n;i++)k.put('box',x+((i+.5)/n-.5)*w,y,z,w/n,.02,.16,i%2?c.white:a,'drop',[.42,0,0])
    }
    k.box(0,0,0,.94,.03,.94,c.sand)
    k.house(-.22,-.1,.4,.34,1,c.pink,{fh:.27})
    k.box(-.22,.27,-.1,.46,.03,.4,c.cream,'drop')
    awning(-.22,.2,.14,.42,c.red)
    for(let i=0;i<4;i++){k.box(-.38+i*.11,.03,.2,.09,.05,.08,c.wood);k.put('ball',-.38+i*.11,.06,.2,.08,.05,.07,[c.marigold,c.leaf,c.red,c.yellow][i],'pop')}
    k.level(2)
    let top=k.house(.18,-.14,.48,.44,2,c.stone,{fh:.24})
    k.box(.18,top,-.14,.52,.05,.48,c.cream,'drop')
    awning(.18,.2,.15,.46,c.teal)
    k.box(.18,.27,.09,.3,.08,.02,c.red,'pop')
    k.house(-.22,-.1,.4,.34,1,c.pink,{y:.3,fh:.22,door:false})
    k.level(3)
    top=k.house(0,-.2,.5,.34,1,c.cream,{y:.53,fh:.24,door:false})
    k.put('cyl',0,top,-.2,.3,.07,.3,c.cream)
    k.put('dome',0,top+.07,-.2,.32,.24,.32,c.teal,'drop')
    k.put('cone',0,top+.29,-.2,.04,.13,.04,c.brass,'drop')
    for(const x of [-.36,.36])k.chhatri(x,.53,.0,.17,c.teal)
    for(const x of [-.42,.42]){k.box(x,0,.42,.02,.36,.02,c.brass);k.box(x+.05,.24,.42,.09,.11,.01,c.marigold,'pop')}
  },
  // Rooftop panels, then a solar field, then wind turbines.
  Energy(k){
    const panel=(x:number,z:number)=>{
      k.box(x,0,z,.02,.1,.02,c.steel)
      k.put('box',x,.1,z,.24,.016,.17,c.panel,'drop',[.5,0,0])
      k.put('box',x,.117,z+.004,.225,.004,.012,c.white,'drop',[.5,0,0])
    }
    k.box(0,0,0,.94,.025,.94,c.grass)
    let top=k.house(-.28,-.28,.3,.28,1,c.cream)
    k.put('saw',-.28,top,-.28,.34,.1,.32,c.panel,'drop',[0,Math.PI,0])
    for(const x of [-.3,-.02])panel(x,.12)
    k.level(2)
    for(const x of [-.3,-.02,.26])panel(x,.34)
    panel(.26,.12)
    k.box(.12,.02,-.3,.26,.22,.2,c.teal)
    for(let i=0;i<3;i++)k.box(.03+i*.09,.06,-.195,.05,.13,.01,c.leafLight,'pop')
    k.put('cyl',.38,.02,-.12,.1,.26,.1,c.white)
    k.put('dome',.38,.28,-.12,.1,.05,.1,c.white,'drop')
    k.level(3)
    for(const [x,z,h] of [[.36,-.36,1.15],[-.08,-.4,.95]]){
      k.put('taper',x,0,z,.06,h,.06,c.white)
      k.box(x,h-.02,z+.02,.055,.055,.12,c.white,'drop')
    }
  },
  // A small glass studio, then an office tower, then a campus with a sky bridge.
  Technology(k){
    const tower=(x:number,z:number,w:number,d:number,h:number,y=.03)=>{
      const n=Math.round(h/.11)
      for(let i=0;i<n;i++){
        k.box(x,y+i*.11,z,w,.085,d,i%2?c.glass:c.glassDark)
        k.box(x,y+i*.11+.085,z,w+.022,.025,d+.022,c.white)
      }
      return y+n*.11
    }
    k.box(0,0,0,.94,.03,.94,c.concrete)
    let top=tower(-.25,-.1,.36,.4,.33)
    k.box(-.25,top,-.1,.22,.05,.2,c.leafLight,'pop')
    k.box(-.25,.03,.14,.12,.12,.06,c.white)
    k.tree(-.36,.36,.17)
    k.level(2)
    top=tower(.2,-.18,.34,.34,.88)
    k.box(.2,top,-.18,.16,.06,.16,c.steel)
    k.put('cyl',.2,top+.06,-.18,.012,.24,.012,c.red,'drop')
    k.tree(.05,.36,.16,c.leafLight)
    k.level(3)
    top=tower(-.25,-.12,.28,.3,.66,.41)
    k.box(-.03,.68,-.15,.24,.09,.13,c.glass,'pop')
    k.box(-.03,.77,-.15,.26,.02,.15,c.white,'pop')
    k.put('dome',-.25,top,-.12,.2,.1,.2,c.white,'drop')
    k.box(.24,.03,.25,.36,.02,.28,c.water,'pop')
    k.put('ball',.24,.04,.25,.13,.13,.13,c.brass,'pop')
    k.tree(.41,.42,.14)
  },
  // One saw-tooth shed, then a full mill, then a works with chimneys.
  Manufacturing(k){
    const shed=(x:number,z:number,teeth:number,w:number,d:number,wall:string,roof:string)=>{
      const top=k.house(x,z,w,d,1,wall,{fh:.25})
      for(let i=0;i<teeth;i++)k.put('saw',x+((i+.5)/teeth-.5)*w,top,z,w/teeth,.13,d+.04,roof,'drop')
    }
    const chimney=(x:number,z:number,h:number)=>{
      k.put('taper',x,0,z,.12,h,.12,c.tileDark)
      k.put('cyl',x,h*.72,z,.1,.06,.1,c.white,'pop')
      k.put('cyl',x,h*.88,z,.095,.05,.095,c.white,'pop')
    }
    k.box(0,0,0,.94,.025,.94,c.concrete)
    shed(-.2,-.18,2,.46,.4,c.stone,c.tileDark)
    for(let i=0;i<3;i++)k.put('cyl',-.36+i*.12,.02,.24,.1,.12,.1,[c.blue,c.marigold,c.red][i],'pop')
    k.level(2)
    shed(.27,-.18,2,.36,.4,c.sand,c.teal)
    chimney(.4,.16,.74)
    k.box(.12,.02,.28,.2,.09,.14,c.wood)
    k.level(3)
    chimney(.24,.2,1.02)
    for(const x of [-.35,-.13]){
      k.put('cyl',x,.02,.32,.19,.3,.19,c.white)
      k.put('dome',x,.32,.32,.19,.07,.19,c.steel,'drop')
    }
    k.box(-.24,.24,.32,.2,.03,.03,c.steel)
    k.box(-.2,.38,-.18,.3,.16,.22,c.cream,'drop')
    k.roof(-.2,.54,-.18,.3,.08,.22,c.tileDark)
  },
  // Crop rows, then a glasshouse, then a barn, silo and tractor.
  Agriculture(k){
    const row=(x:number,z:number,w:number,color:string)=>{
      k.box(x,0,z,w,.035,.07,c.soil)
      const n=Math.round(w/.085)
      for(let i=0;i<n;i++)k.put('ball',x+((i+.5)/n-.5)*w,.03,z,.07,.09,.07,color,'pop')
    }
    k.box(0,0,0,.94,.02,.94,c.grass)
    let top=k.house(-.28,-.27,.3,.28,1,c.plaster)
    k.gable(-.28,top,-.27,.3,.15,.28,'#c79a4b')
    row(-.2,.08,.46,c.leaf)
    row(-.2,.22,.46,c.leafLight)
    row(-.2,.36,.46,c.leaf)
    k.level(2)
    for(let i=0;i<5;i++)k.put('cyl',.25,.02,-.36+i*.09,.34,.3,.075,i%2?'#d8f0ea':'#a9dcd2','drop',[0,0,0])
    row(.27,.22,.32,c.marigold)
    row(.27,.36,.32,c.red)
    k.level(3)
    top=k.house(-.02,-.32,.28,.3,1,c.red,{fh:.34,trim:c.white})
    k.gable(-.02,top,-.32,.28,.2,.3,c.tileDark,'z')
    for(const x of [-.4,.42]){k.put('cyl',x,0,-.4,.15,.62,.15,c.steel);k.put('dome',x,.62,-.4,.15,.1,.15,c.white,'drop')}
    k.box(.1,.06,.1,.14,.08,.08,c.leafDark,'pop')
    k.box(.06,.13,.1,.06,.07,.075,c.leafDark,'pop')
    for(const [x,s] of [[.05,.1],[.16,.06]])for(const z of [.05,.15])k.put('wheel',x,0,z,s,s,.03,c.dark,'pop')
  },
  // A depot, then a container yard, then a gantry crane.
  Logistics(k){
    const boxes=(x:number,z:number,stack:string[],base=0)=>stack.forEach((col,n)=>{
      const i=n+base
      k.box(x,.02+i*.11,z,.28,.105,.12,col,'drop')
      for(let j=0;j<5;j++)k.box(x-.11+j*.055,.03+i*.11,z+.062,.012,.085,.004,c.white,'drop')
    })
    k.box(0,0,0,.94,.02,.94,c.concrete)
    let top=k.house(-.18,-.26,.52,.34,1,c.steel,{fh:.3,door:false})
    k.gable(-.18,top,-.26,.52,.12,.34,c.blue)
    for(const x of [-.32,-.1])k.box(x,.02,-.085,.15,.2,.014,c.yellow,'pop')
    boxes(-.28,.2,[c.red])
    k.level(2)
    boxes(-.28,.2,[c.blue,c.marigold],1)
    boxes(-.28,.36,[c.leaf,c.blue])
    boxes(.06,.36,[c.marigold,c.red,c.teal])
    k.box(.3,.05,-.02,.13,.13,.32,c.yellow)
    k.box(.3,.05,.19,.13,.11,.09,c.white)
    for(const x of [.24,.36])for(const z of [-.12,.18])k.put('wheel',x,0,z,.07,.07,.03,c.dark,'pop',[0,Math.PI/2,0])
    k.level(3)
    top=k.house(.3,-.32,.3,.24,2,c.cream)
    k.box(.3,top,-.32,.34,.04,.28,c.blue,'drop')
    for(const x of [-.46,.26])for(const z of [.12,.45])k.box(x,0,z,.035,.72,.035,c.red)
    for(const z of [.12,.45])k.box(-.1,.72,z,.8,.045,.045,c.red,'drop')
    k.box(-.1,.765,.285,.06,.05,.4,c.yellow,'drop')
    k.box(-.1,.5,.285,.012,.24,.012,c.dark,'drop')
    k.box(-.1,.43,.285,.24,.09,.11,c.teal,'drop')
  },
  // A railway station with a clock tower. Transport has no upgrades.
  Transport(k){
    k.box(0,0,0,.96,.05,.94,c.concrete)
    let top=k.house(0,-.24,.8,.3,1,c.tile,{y:.05,fh:.28})
    k.box(0,top,-.24,.84,.04,.34,c.cream,'drop')
    for(const x of [-.34,.34])k.chhatri(x,top+.04,-.24,.17,c.cream)
    top=k.house(0,-.24,.2,.2,2,c.cream,{y:.37,fh:.2,door:false})
    k.put('wheel',0,.6,-.135,.13,.13,.02,c.white,'pop')
    k.box(0,.665,-.12,.012,.05,.008,c.dark,'pop')
    k.put('dome',0,top,-.24,.2,.15,.2,c.teal,'drop')
    k.put('cone',0,top+.13,-.24,.03,.13,.03,c.brass,'drop')
    for(const z of [.1,.22])k.box(0,.05,z,.96,.018,.02,c.steel)
    for(let i=0;i<9;i++)k.box(-.42+i*.105,.05,.16,.04,.008,.2,c.wood)
    k.box(.05,.08,.16,.3,.14,.12,c.blue,'drop')
    k.box(.05,.13,.222,.24,.05,.006,c.white,'drop')
    k.box(-.27,.08,.16,.28,.14,.12,c.blue,'drop')
    k.box(-.27,.13,.222,.22,.05,.006,c.white,'drop')
    for(const x of [-.4,-.13,.13,.4])k.put('cyl',x,.05,.36,.02,.24,.02,c.teal)
    k.box(0,.29,.36,.9,.025,.16,c.red,'drop')
  }
}

const plans=new Map<string,Part[]>()
/** All parts of a business up to a level. Scaffolding is included only when it is about to grow. */
export function plan(sector:Sector,level:number,works=false){
  const key=sector+level+works
  let parts=plans.get(key)
  if(!parts){
    const k=kit()
    designs[sector](k)
    k.level(level)
    if(works)k.works()
    // Build from the ground up within each level.
    parts=k.parts.filter(p=>p.lvl<=level).sort((a,b)=>a.lvl-b.lvl||Number(a.how==='pop')-Number(b.how==='pop')||a.p[1]-b.p[1])
    plans.set(key,parts)
  }
  return parts
}
/** Where the turbine blades turn, in plot units. */
export const turbines:Vec[]=[[.36,1.16,-.28],[-.08,.96,-.32]]
/** Chimney mouths, by level. */
export const chimneys:Record<number,Vec[]>={2:[[.4,.78,.16]],3:[[.4,.78,.16],[.24,1.06,.2]]}

/** Player tokens face +x. */
export function vehicle(index:number,paint:string):Part[]{
  const k=kit(),{put,box}=k
  const wheels=(xs:number[],z:number,s=.13,color=c.dark)=>xs.forEach(x=>[-z,z].forEach(w=>{put('wheel',x,0,w,s,s,.05,color);put('wheel',x,s*.3,w,s*.4,s*.4,.056,c.brass)}))
  switch(index){
    case 0: // Rickshaw
      box(-.06,.07,0,.4,.16,.28,paint)
      box(.2,.07,0,.16,.13,.16,paint)
      put('box',.17,.2,0,.02,.2,.25,c.glass,'rise',[0,0,.35])
      for(const x of [-.24,.1])for(const z of [-.12,.12])box(x,.22,z,.018,.22,.018,c.dark)
      box(-.08,.42,0,.42,.05,.32,c.yellow)
      put('ball',-.08,.43,0,.36,.09,.28,c.yellow)
      box(-.18,.22,0,.06,.16,.24,c.dark)
      wheels([-.16],.15);put('wheel',.23,0,0,.12,.12,.05,c.dark);put('ball',.29,.13,0,.05,.05,.06,c.white)
      break
    case 1: // Scooter
      put('ball',-.13,.1,0,.28,.2,.16,paint)
      box(.02,.07,0,.26,.035,.13,paint)
      put('box',.15,.08,0,.03,.3,.17,paint,'rise',[0,0,.22])
      box(-.12,.28,0,.24,.05,.12,c.wood)
      box(.09,.38,0,.03,.03,.28,c.dark)
      put('ball',.13,.34,0,.08,.08,.1,c.white)
      put('wheel',-.18,0,0,.16,.16,.06,c.dark);put('wheel',.22,0,0,.16,.16,.06,c.dark)
      box(-.26,.28,0,.1,.12,.14,c.red)
      break
    case 2: // Cargo truck
      box(-.02,.08,0,.62,.05,.26,c.dark)
      box(.22,.12,0,.18,.27,.28,paint);box(.315,.24,0,.012,.1,.22,c.glass)
      box(.22,.39,0,.2,.06,.3,c.yellow)
      box(-.12,.13,0,.44,.24,.3,paint)
      for(let i=0;i<5;i++)box(-.3+i*.09,.16,0,.02,.16,.31,i%2?c.marigold:c.white)
      for(let i=0;i<3;i++)put('ball',-.24+i*.13,.32,0,.15,.13,.24,c.sand)
      wheels([-.22,-.08,.22],.14)
      break
    case 3: // Locomotive
      box(0,.08,0,.62,.05,.24,c.dark)
      put('cyl',.29,.23,0,.2,.4,.2,paint,'rise',[0,0,Math.PI/2])
      box(-.2,.12,0,.2,.3,.27,paint);box(-.2,.42,0,.26,.035,.32,c.red)
      box(-.2,.28,0,.1,.09,.275,c.glass)
      put('taper',.2,.32,0,.08,.17,.08,c.dark);put('cyl',.2,.47,0,.11,.03,.11,c.brass)
      put('dome',.04,.32,0,.1,.08,.1,c.brass)
      put('ball',.31,.2,0,.06,.06,.08,c.white)
      wheels([-.2,-.04,.12,.26],.12,.12,c.red)
      break
    case 4: // Sailboat
      put('gable',0,.17,0,.3,.17,.6,paint,'rise',[Math.PI,Math.PI/2,0])
      box(0,.16,0,.62,.035,.3,c.wood)
      put('cyl',.02,.18,0,.025,.55,.025,c.wood)
      put('saw',-.12,.24,0,.24,.44,.015,c.white);put('saw',.13,.24,0,.18,.34,.015,c.marigold,'rise',[0,Math.PI,0])
      box(.02,.72,0,.1,.05,.01,c.red)
      break
    case 5: // Merchant cart
      box(-.05,.17,0,.44,.05,.28,c.wood)
      for(const z of [-.14,.14])box(-.05,.2,z,.44,.08,.02,paint)
      for(let i=0;i<3;i++)put('ball',-.19+i*.14,.21,0,.14,.12,.22,[c.marigold,c.leaf,c.red][i])
      for(const x of [-.24,.14])for(const z of [-.12,.12])box(x,.2,z,.018,.26,.018,c.wood)
      put('gable',-.05,.45,0,.36,.13,.5,paint,'rise',[0,Math.PI/2,0])
      box(.27,.18,0,.22,.025,.03,c.wood)
      wheels([-.05],.17,.26,c.wood)
      break
    case 6: // Delivery van
      box(-.07,.08,0,.44,.28,.28,paint)
      box(.2,.08,0,.14,.17,.27,paint);put('box',.17,.24,0,.02,.14,.24,c.glass,'rise',[0,0,.5])
      box(-.07,.18,0,.45,.05,.285,c.white)
      box(-.07,.36,0,.4,.03,.24,c.white)
      box(-.12,.39,0,.16,.08,.14,c.wood)
      wheels([-.2,.16],.13)
      break
    default: // Electric bus
      box(0,.07,0,.66,.3,.27,paint)
      box(0,.2,0,.62,.1,.278,c.glassDark);box(.332,.18,0,.008,.14,.22,c.glass)
      box(0,.37,0,.6,.03,.24,c.white);box(-.1,.4,0,.24,.04,.16,c.leafLight)
      box(0,.11,0,.665,.03,.276,c.white)
      wheels([-.2,.2],.12)
  }
  return k.parts
}

export type Rand=()=>number
export const random=(seed:number):Rand=>()=>(seed=seed*16807%2147483647)/2147483647
export {c as paint,kit}
