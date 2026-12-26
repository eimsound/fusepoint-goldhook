// Each pair has a separate, identical course. Once a pair finishes, each
// member may independently watch another lane. Spectating never transfers
// control. Recaps always return to the viewer's own result.
export function laneKeys(s,keys){
  if(s.players.length===2)return
  const watching=s._.watching??=new Map(),n=s.players.length/2
  for(const p of s.players){
    if(p.bot||!s._.def.pass(s,p))continue
    const k=keys[p.i]
    if(k.k){watching.delete(p.i);continue}
    if(!k.j)continue
    const current=watching.get(p.i)??p.pair
    let other=(current+1)%n
    while(other!==current&&(other===p.pair||s._.def.pass(s,s.players.find(q=>q.pair===other)))){
      other=(other+1)%n
    }
    if(other!==p.pair)watching.set(p.i,other)
  }
}
export function laneView(s,me,v){
  const pair=me&&s.phase==='play'?s._.watching?.get(me.i):null
  if(pair!=null&&pair!==me?.pair)v.watching=pair
  const current=v.watching??me?.pair
  for(const p of v.players)if(p.pair!==current)p.hidden=true
  v.events=v.events.filter(e=>e.who<0||s.players[e.who]?.pair===current)
}
