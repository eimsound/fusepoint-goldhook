import {at,fx,go,near,pick,place,pose,range,rowOf,shuffle,walk} from '../rules.js'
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
  return near(list,p,limit)
}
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
    f.readers=range(n,i=>(i+s.part)%2===0)
    f.error=null
    for(const p of s.players)place(p,at(rowOf(p.i,n,Math.min(2.2,12/n)),f.readers[p.i]?-1.7:1.6),-Math.PI/2)
  },
  critical:(s,p)=>s.field.readers.filter(v=>v===s.field.readers[p.i]).length===1,
  tick(s,keys,dt){
    const f=s.field,draft=s._.secret.draft
    if(f.error?.until<s.time)f.error=null
    for(const p of s.players){
      const i=p.i,c=keys[i],read=f.readers[i],hand=f.hands[i]
      walk(p,c,dt,[-8.2,8.2,-4.5,4.6],8.3)
      const top=closestLetter(s,p,true),tile=closestLetter(s,p,false)
      if(read){
        if(top&&!f.filled[top.i]&&(c.j||c.k)){
          f.hints[top.i]=c.j?draft[top.i]:null
          pose(p,'point');fx(s,'write',top,top.i,i)
        }
      }else if(hand<0){
        if(c.j&&tile&&f.tiles[tile.i]&&!f.hands.includes(tile.i)){
          f.hands[i]=tile.i;pose(p,'bend');fx(s,'pick',p,tile.i,i)
        }
      }else{
        if(c.k){f.ask[i]=s.time+2.4;pose(p,'raise',1.5)}
        if(c.j&&top&&!f.filled[top.i]){
          const have=f.tiles[hand],need=draft[top.i]
          if(have===need){
            f.filled[top.i]=have;f.hints[top.i]=null;f.tiles[hand]=null;f.hands[i]=-1
            fx(s,'join',top,top.i,i);pose(p,'clap')
          }else{
            f.error={i,have,need,at:top.i,until:s.time+1.75}
            fx(s,'mismatch',top,top.i,i);pose(p,'sad')
          }
        }else if(c.j&&tile){
          // Return it to its rack. A courier can immediately take a different tile.
          f.hands[i]=-1;f.ask[i]=0;fx(s,'step',p)
        }
      }
    }
    if(f.filled.every(Boolean))s._.skip=true
  },
  end:s=>s.field.filled.every(Boolean),
  view(s,me,v){
    const f=v.field
    if(!me||f.readers[me.i]){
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
      const ask=f.hands.findIndex((h,j)=>h>=0&&f.ask[j]>s.time&&missing.includes(f.draft.indexOf(f.tiles[h])))
      const slot=ask<0?missing[self%missing.length]:f.draft.indexOf(f.tiles[f.hands[ask]])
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
