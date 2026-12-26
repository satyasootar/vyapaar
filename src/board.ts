export type Sector='Retail'|'Energy'|'Technology'|'Hospitality'|'Manufacturing'|'Agriculture'|'Logistics'|'Transport'
export type Kind='gate'|'business'|'transport'|'market'|'opportunity'|'levy'|'grant'|'civic'|'exchange'|'transit'|'forum'|'rest'
export type Civic={needs:Sector[][],fee:number,reward:number,brief:string}
export type Tile={
  id:string,name:string,label:string,kind:Kind,sector?:Sector,
  price:number,rent:number,income:number,upkeep:number,upgrades:number[],
  amount:number,civic?:Civic
}
export type Board={
  id:string,name:string,tiles:Tile[],cash:number,circuit:number,
  goal:{assets:number,sectors:number,worth:number}
}

const slug=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-')
const blank=(name:string,label:string,kind:Kind):Tile=>
  ({id:slug(name),name,label,kind,price:0,rent:0,income:0,upkeep:0,upgrades:[],amount:0})

// PRD 7.2 bands: price, rent, income, upkeep, first upgrade, second upgrade.
const bands={
  local:[[5000,9000],[350,650],[350,700],[100,200],[2500,4000],[4000,6000]],
  regional:[[10000,15000],[700,1050],[800,1300],[250,400],[4500,6000],[6500,9000]],
  premium:[[16000,24000],[1100,1700],[1350,2200],[450,700],[7000,10000],[10000,14000]],
  transport:[[9000,14000],[550,950],[550,1000],[150,300]]
}
function priced(tile:Tile,band:number[][],price:number):Tile{
  const [lo,hi]=band[0],f=(price-lo)/(hi-lo)
  const [rent,income,upkeep,...upgrades]=band.slice(1).map(([a,b])=>Math.round((a+(b-a)*f)/50)*50)
  return {...tile,price,rent,income,upkeep,upgrades}
}
const biz=(name:string,label:string,sector:Sector,price:number)=>
  priced({...blank(name,label,'business'),sector},price<10000?bands.local:price<16000?bands.regional:bands.premium,price)
const link=(name:string,label:string,price:number)=>
  priced({...blank(name,label,'transport'),sector:'Transport'},bands.transport,price)
const money=(name:string,label:string,kind:'levy'|'grant',amount:number)=>({...blank(name,label,kind),amount})
const civic=(name:string,label:string,needs:Sector[][],brief:string)=>
  ({...blank(name,label,'civic'),civic:{needs,fee:500,reward:1800,brief}})

const bharat:Tile[]=[
  // North
  blank('Bazaar Gate','Bazaar Gate','gate'),
  biz('Capital Craft Arcade','Dilli Haat','Retail',6000),
  biz('Jaipur Solar Workshop','Jaipur','Energy',7500),
  blank('Trade Winds','Trade Winds','market'),
  biz('Delhi Cloud Campus','Delhi','Technology',12000),
  biz('Himalayan Tea House','Shimla','Hospitality',8000),
  link('North Rail Link','North Rail',11000),
  money('Regional Infrastructure Levy','Road Levy','levy',1500),
  biz('Lucknow Textile Studio','Lucknow','Manufacturing',9000),
  biz('Srinagar Orchard Collective','Srinagar','Agriculture',11000),
  blank('Opportunity Desk','Chance Desk','opportunity'),
  biz('Amritsar Food Hall','Amritsar','Retail',12500),
  // East
  blank('Trade Exchange','Trade Exchange','exchange'),
  biz('Puri Coast Hospitality','Puri','Hospitality',13000),
  biz('Bhubaneswar Digital Services','Bhubaneswar','Technology',14000),
  money('Coastal Development Grant','Coast Grant','grant',2000),
  biz('Paradip Freight Depot','Paradip','Logistics',12000),
  biz('Bengal Loom Works','Shantipur','Manufacturing',10000),
  link('Bay Maritime Link','Bay Port',12000),
  civic('Eastern Export Project','Export Project',[['Logistics','Transport'],['Agriculture','Manufacturing']],
    'Own a logistics or transport business and a farm or factory when the round ends.'),
  biz('Assam Tea Collective','Assam','Agriculture',11500),
  blank('Monsoon Outlook','Monsoon Outlook','market'),
  biz('Kolkata Food Market','Kolkata','Retail',15000),
  biz('Chilika Eco Lodges','Chilika','Hospitality',9000),
  // South
  blank('Transit Interchange','Transit Hub','transit'),
  biz('Bengaluru Cloud Studios','Bengaluru','Technology',22000),
  biz('Mysuru Design Workshop','Mysuru','Manufacturing',13500),
  blank('Innovation Opportunity','Bright Idea','opportunity'),
  biz('Deccan Solar Park','Deccan','Energy',16000),
  biz('Chennai Export Works','Chennai','Manufacturing',18000),
  link('Southern Transit Link','South Metro',12000),
  money('Civic Services Levy','Civic Levy','levy',2000),
  biz('Kochi Spice Exchange','Kochi','Agriculture',14500),
  biz('Backwater Resort Group','Alappuzha','Hospitality',17500),
  blank('Festival Demand','Festival Mela','market'),
  biz('Hyderabad Digital Lab','Hyderabad','Technology',19000),
  // West
  blank('Investment Forum','Investor Forum','forum'),
  biz('Mumbai Trade Centre','Mumbai','Retail',24000),
  biz('Konkan Coastal Stays','Konkan','Hospitality',16500),
  money('Market Modernization Grant','Bazaar Grant','grant',2500),
  biz('Pune Software Works','Pune','Technology',17000),
  biz('Surat Textile Network','Surat','Manufacturing',15000),
  link('Western Cargo Link','West Cargo',13000),
  civic('Green Energy Challenge','Green Project',[['Energy'],['Technology']],
    'Own an energy business and a technology business when the round ends.'),
  biz('Kutch Wind Collective','Kutch','Energy',14000),
  blank('Enterprise Opportunity','Big Break','opportunity'),
  biz('Ahmedabad Logistics Yard','Ahmedabad','Logistics',13000),
  biz('Goan Food Collective','Goa','Retail',20000)
]
const pick=(names:string)=>names.split(',').map(l=>bharat.find(t=>t.label===l)!)

export const boards:Record<string,Board>={
  bharat:{id:'bharat',name:'Bharat, 48 tiles',tiles:bharat,cash:55000,circuit:3500,goal:{assets:8,sectors:4,worth:150000}},
  chhota:{id:'chhota',name:'Chhota Bazaar, 24 tiles',cash:55000,circuit:3500,goal:{assets:6,sectors:4,worth:110000},
    tiles:pick('Bazaar Gate,Jaipur,Trade Winds,Delhi,North Rail,Lucknow,Trade Exchange,Puri,Paradip,Coast Grant,Assam,Kolkata,'+
      'Transit Hub,Bengaluru,Bright Idea,Chennai,Kochi,Alappuzha,Investor Forum,Mumbai,Civic Levy,Kutch,West Cargo,Goa')}
}

/** PRD 3.1: single square loop, 24 to 72 tiles, one gate at the start, every reference legal. */
export function validate(b:Board){
  const errors:string[]=[],n=b.tiles.length
  if(n<24||n>72||n%4)errors.push('A board needs 24 to 72 tiles, in a multiple of four.')
  if(new Set(b.tiles.map(t=>t?.id)).size!==n)errors.push('Every tile needs its own ID.')
  if(b.tiles.filter(t=>t?.kind==='gate').length!==1||b.tiles[0]?.kind!=='gate')errors.push('The board needs exactly one gate, on the first tile.')
  for(const t of b.tiles){
    if(!t){errors.push('Unknown tile.');continue}
    const ownable=t.kind==='business'||t.kind==='transport'
    if([t.price,t.rent,t.income,t.upkeep,t.amount,...t.upgrades].some(v=>!Number.isSafeInteger(v)||v<0))errors.push(t.name+': amounts must be whole rupees, zero or more.')
    if(ownable&&(!t.sector||t.price<500))errors.push(t.name+': needs a sector and a price.')
    if(t.kind==='business'&&t.upgrades.length!==2)errors.push(t.name+': needs two upgrade prices.')
    if((t.kind==='levy'||t.kind==='grant')&&!t.amount)errors.push(t.name+': needs an amount.')
    if(t.kind==='civic'&&!t.civic)errors.push(t.name+': needs a project.')
  }
  const assets=b.tiles.filter(t=>t?.price)
  if(assets.length<b.goal.assets||new Set(assets.map(t=>t.sector)).size<b.goal.sectors)errors.push('The Regional Dominance goal cannot be reached on this board.')
  return errors
}
