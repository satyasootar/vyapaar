import {card} from './cards.ts'
import {boardOf,money,type Game,type GameEvent} from './game.ts'

const reasons={rent:'rent',levy:'a levy',card:'a card',interest:'loan interest',principal:'a loan',gate:'passing Bazaar Gate',grant:'a grant'}
/** One line for the activity list, or an empty string when the event is only for animation. */
export function describe(e:GameEvent,g:Game):string{
  const who=(i:number)=>g.players[i]?.name??'The bank',tile=(i:number)=>boardOf(g).tiles[i]?.label??''
  switch(e.type){
    case 'round':return 'Round '+e.round+' opens. '+card('round',e.card).title+'.'
    case 'roll':return who(e.p)+' rolled '+e.dice.join(' and ')
    case 'land':return who(e.p)+' reached '+tile(e.tile)
    case 'buy':return who(e.p)+(e.won?' won ':' bought ')+tile(e.tile)+' for '+money(e.amount)
    case 'rent':return who(e.p)+' paid '+who(e.to)+' '+money(e.amount)+' rent'
    case 'paid':return who(e.p)+' paid '+money(e.amount)+' for '+reasons[e.why]
    case 'gain':return who(e.p)+' received '+money(e.amount)+' for '+reasons[e.why]
    case 'card':return who(e.p)+' drew '+card(e.deck,e.card).title
    case 'permit':return who(e.p)+' earned a travel permit'
    case 'voucher':return who(e.p)+' gets 15% off one upgrade this turn'
    case 'auction':return (e.kind==='open'?'Auction':'Sealed bids')+' opened for '+tile(e.tile)
    case 'bid':return who(e.p)+' bid '+money(e.amount)
    case 'unsold':return tile(e.tile)+' stays with the bank'
    case 'upgrade':return who(e.p)+' upgraded '+tile(e.tile)+' to level '+e.level
    case 'offer':return who(e.p)+' offered '+who(e.to)+' a trade'
    case 'refused':return 'The trade between '+who(e.p)+' and '+who(e.to)+' did not go through'
    case 'trade':return who(e.p)+' and '+who(e.to)+' traded'
    case 'loan':return who(e.p)+' borrowed '+money(e.amount)
    case 'repay':return who(e.p)+' repaid '+money(e.amount)
    case 'sell':return who(e.p)+(e.forced?' had to sell ':' sold ')+tile(e.tile)+' for '+money(e.amount)
    case 'civic':return who(e.p)+' joined '+tile(e.tile)
    case 'civicDone':return who(e.p)+(e.ok?' completed':' missed')+' a civic project'
    case 'settle':return 'Businesses paid their owners'
    case 'distress':return who(e.p)+' must raise '+money(e.amount)
    case 'bankrupt':return who(e.p)+' is bankrupt'
    default:return ''
  }
}
