import {at,fx,go,near,pick,place,pose,range,rowOf,shuffle,walk} from '../rules.js'
import {soloPlayer} from './solo.js'
import {noteHands} from './ice-help.js'
import {coverRole} from './puzzle-help.js'
const TEXTS=[
  [['春回大地'],['五福临门','平安是福','福到万家'],['年年有余','万事如意','花开富贵']],
  [['春回大地人欢','金龙送福到家'],['梅开五福临门','四季平安有福'],['年年有余满仓','家家喜迎新春']]
]
export const LOOKALIKES={福:'褔',余:'佘',意:'音',花:'化',家:'冢',喜:'善',年:'午',春:'舂',季:'李',四:'囚',安:'字'}
export const letterSpot=(i,n)=>at(rowOf(i,n,Math.min(3.2,14/n)),-2.9)
export const tileSpot=(i,n)=>at(rowOf(i,n,Math.min(2.91,15/n)),2.9)
export function closestLetter(s,p,top,limit=2){
  const f=s.field,m=top?f.filled.length:f.tiles.length
  const list=range(m,i=>({...((top?letterSpot:tileSpot)(i,m)),i}))
  const empty=f.hands[p.i]<0
  return near(list,p,limit,({i})=>top?!f.filled[i]:!empty||!!f.tiles[i]&&!f.hands.includes(i))
}
// A courier can follow a glyph as soon as it is public. Repeated
// characters point to the nearest open match; the draft stays private.
export function hintedLetter(f,p){
  const hand=f.hands[p.i],word=f.tiles[hand]
  if(hand<0||!word||f.readers[p.i])return null
  const matches=[]
  f.hints.forEach((hint,i)=>{
    if(hint===word&&!f.filled[i])matches.push({...letterSpot(i,f.filled.length),i})
  })
  return near(matches,p)
}
export const canSwap=(f,i,rack)=>rack&&f.hands[i]>=0&&!!f.tiles[rack.i]&&!f.hands.includes(rack.i)
export const couplet={
  pace:.66,
  start(s){
    const f=s.field,n=s.players.length,phrase=pick(s,TEXTS[+(n>=6)][s.part-1])
    s._.secret.draft=[...phrase]
    const other=[...phrase].filter(k=>LOOKALIKES[k])
    const decoys=s.part>1&&other.length?[LOOKALIKES[pick(s,other)]]:[]
    if(s.part===3)decoys.push('丰')
    f.tiles=shuffle(s,[...phrase,...decoys])
    f.filled=range(phrase.length,()=>null);f.hints=f.filled.slice()
    f.hands=range(n,()=>-1);f.ask=range(n,()=>0)
    const solo=soloPlayer(s)
    // One person reads the whole strip or carries the tiles. The other
    // half of the room can help without snatching every tile first.
    f.readers=range(n,i=>solo?(i===solo.i)===(s.part===2):(i+s.part)%2===0)
    f.error=null;s._.secret.errors=range(n,()=>null)
    for(const p of s.players)place(p,at(rowOf(p.i,n,Math.min(2.2,12/n)),f.readers[p.i]?-1.7:1.6),-Math.PI/2)
  },
  critical:(s,p)=>coverRole(s,p,q=>s.field.readers[q.i]===s.field.readers[p.i],s.field.hands[p.i]>=0),
  tick(s,keys,dt){
    noteHands(s,keys)
    const f=s.field,{draft,errors}=s._.secret
    // Helpers may show clues while the room is getting ready. An actual
    // hint or pick starts deliveries, not a button held from the last poem.
    const waiting=!s._.secret.started&&s.players.some(q=>!q.bot)
    if(f.error?.until<s.time)f.error=null
    // Aim at the displayed hook before anyone takes a tile. On a full
    // eight-tile rack the neighbouring hook is also inside the grab radius.
    const actions=[]
    for(const p of s.players){
      const i=p.i,c=keys[i]
      walk(p,c,dt,[-8.2,8.2,-4.5,4.6],8.3)
      if(!c.j&&!c.k||waiting&&p.auto&&!f.readers[i])continue
      const top=closestLetter(s,p,true),tile=closestLetter(s,p,false)
      actions.push({p,top,tile,swap:canSwap(f,i,tile)})
    }
    actions.sort((a,b)=>Number(a.p.auto)-Number(b.p.auto))
    for(const {p,top,tile,swap} of actions){
      const i=p.i,c=keys[i],read=f.readers[i],hand=f.hands[i]
      if(read){
        if(top&&!f.filled[top.i]&&(c.j||c.k)){
          if(c.j&&!p.auto)s._.secret.started=true
          f.hints[top.i]=c.j?draft[top.i]:null
          pose(p,'point');fx(s,'write',top,top.i,i)
        }
      }else if(hand<0){
        if(c.j&&tile&&f.tiles[tile.i]&&!f.hands.includes(tile.i)){
          if(!p.auto)s._.secret.started=true
          f.hands[i]=tile.i;pose(p,'bend');fx(s,'pick',p,tile.i,i)
        }
      }else{
        if(c.k){f.ask[i]=s.time+2.4;pose(p,'raise',1.5)}
        if(c.j&&top&&!f.filled[top.i]){
          const have=f.tiles[hand],need=draft[top.i]
          if(have===need){
            f.filled[top.i]=have;f.hints[top.i]=null;f.tiles[hand]=null;f.hands[i]=-1;f.ask[i]=0
            errors[i]=null
            if(f.error?.i===i)f.error=null
            fx(s,'join',top,top.i,i);pose(p,'clap')
          }else{
            errors[i]=f.error={i,have,need,at:top.i,until:s.time+1.75}
            fx(s,'mismatch',top,top.i,i);pose(p,'sad')
          }
        }else if(c.j&&tile){
          // Its own hook puts it back. A different full hook swaps the
          // tile atomically, leaving the returned tile at its original spot.
          if(swap&&!canSwap(f,i,tile))continue
          f.hands[i]=swap?tile.i:-1;f.ask[i]=0
          errors[i]=null
          if(f.error?.i===i)f.error=null
          fx(s,swap?'swap':'step',p,tile.i,i)
        }
      }
    }
    if(f.filled.every(Boolean))s._.skip=true
  },
  end:s=>s.field.filled.every(Boolean),
  view(s,me,v){
    const f=v.field,reader=me&&f.readers[me.i]
    const mine=me&&s._.secret.errors[me.i]
    if(mine?.until>s.time&&!f.filled[mine.at])f.error=mine
    // A wrong guess cannot serve as a free reveal. The reader knows
    // the draft but only sees the carried glyph after a raised hand.
    if(f.error){
      const {at,i,have,need}=f.error
      f.error=f.filled[at]?null:{...f.error,
        need:reader||f.hints[at]?need:null,
        have:me&&!reader||f.ask[i]>s.time?have:null}
    }
    if(!me||reader){
      if(me)f.draft=s._.secret.draft
      f.tiles=f.tiles.map((letter,j)=>{
        if(!letter)return null
        const who=f.hands.indexOf(j)
        return who>=0&&f.ask[who]>s.time?letter:'？'
      })
    }
  },
  bot(s,p){
    const f=s.field,i=p.i,reader=f.readers[i],self=s.players.filter(q=>f.readers[q.i]===reader).indexOf(p)
    if(s.time<.56+.23*i)return {}
    const eligible=f.filled.map((v,j)=>j).filter(j=>!f.filled[j])
    if(reader){
      const missing=eligible.filter(j=>!f.hints[j])
      if(!missing.length)return {}
      const wanted=missing.find(k=>f.hands.some((h,j)=>h>=0&&f.ask[j]>s.time&&f.draft[k]===f.tiles[h]))
      const slot=wanted??missing[self%missing.length]
      return go(p,letterSpot(slot,f.filled.length),.79,{fire:true})
    }
    const j=f.hands[i]
    if(j>=0){
      const needs=eligible.filter(k=>f.hints[k]===f.tiles[j])
      if(!needs.length)return f.hints.every((v,k)=>v||f.filled[k])?
        go(p,tileSpot(j,f.tiles.length),.6,{fire:true}):{dash:f.ask[i]<s.time,goal:p}
      const k=needs[self%needs.length]
      return go(p,letterSpot(k,f.filled.length),.69,{fire:true})
    }
    const tiles=range(f.tiles.length).filter(k=>f.tiles[k]&&f.hints.includes(f.tiles[k])&&!f.hands.includes(k))
    if(!tiles.length)return {}
    return go(p,tileSpot(tiles[self%tiles.length],f.tiles.length),.63,{fire:true})
  }
}
