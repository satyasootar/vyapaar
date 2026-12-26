import type {Sector} from './board.ts'

/** Every effect is typed. A card can never carry code. */
export type Effect=
  |{type:'market',sectors:Sector[],factor:number,rounds:number}
  |{type:'credit'|'debit',amount:number}
  |{type:'permit'}|{type:'voucher'}
  |{type:'move',steps:number}
  |{type:'none'}
export type Card={title:string,text:string,weight:number,effect:Effect}

const market=(title:string,text:string,sectors:Sector[],factor:number,rounds:number,weight=2):Card=>
  ({title,text,weight,effect:{type:'market',sectors,factor,rounds}})
const cash=(title:string,text:string,amount:number,weight=1):Card=>
  ({title,text,weight,effect:{type:amount>0?'credit':'debit',amount:Math.abs(amount)}})

export const decks={
  // Opens each round.
  round:[
    market('Festival retail rush','Crowds fill shops and hotels.',['Retail','Hospitality'],1.2,1),
    market('Monsoon disruption','Flooded roads slow every shipment.',['Transport','Logistics'],.85,1),
    market('Digital demand','New contracts for every software team.',['Technology'],1.25,2),
    market('Solar incentive','Clean power pays more.',['Energy'],1.2,2),
    market('Textile slowdown','Mills run below capacity.',['Manufacturing'],.85,1),
    market('Harvest season','A strong crop reaches the mandi.',['Agriculture'],1.2,1),
    {title:'Stable market',text:'No change this round.',weight:2,effect:{type:'none'}}
  ],
  // Drawn on landing. Starts at once and lasts through next round.
  market:[
    market('Wedding season','Halls, sweets and saris sell out.',['Retail','Hospitality'],1.15,2),
    market('Port congestion','Ships queue outside the harbour.',['Logistics','Transport'],.85,2,1),
    market('Export orders','Overseas buyers want Indian goods.',['Manufacturing','Agriculture'],1.15,2),
    market('Heatwave','Power demand climbs and tourists stay home.',['Energy'],1.25,2,1),
    market('Startup boom','Investors chase every new app.',['Technology'],1.2,2),
    market('Dry spell','Fields need more water than they get.',['Agriculture'],.85,2,1),
    market('New freight corridor','Goods move faster across the country.',['Logistics','Transport'],1.2,2)
  ],
  opportunity:[
    cash('Festival bonus','Diwali sales beat every forecast.',2000,2),
    cash('Repairs','The monsoon found the hole in your roof.',-1000,2),
    cash('Loyal customers','A regular pays a year in advance.',1500),
    cash('Lost shipment','Two crates never arrived.',-800),
    cash('Award night','Your brand wins best newcomer.',1200),
    {title:'Travel permit',text:'Move one tile more or less on a later roll.',weight:2,effect:{type:'permit'}},
    {title:'Builder’s discount',text:'15% off one upgrade this turn.',weight:2,effect:{type:'voucher'}},
    {title:'Express train',text:'Ride ahead two tiles.',weight:1,effect:{type:'move',steps:2}},
    {title:'Open highway',text:'Drive ahead three tiles.',weight:1,effect:{type:'move',steps:3}}
  ]
} satisfies Record<string,Card[]>
export type Deck=keyof typeof decks
export const card=(deck:Deck,i:number):Card=>decks[deck][i]
