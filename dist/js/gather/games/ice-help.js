// Keep participation per part, independent of seat order and rounding of
// the idle clock. A replacement never counts as human input. The shared
// input loop enforces three seconds and releases control on the next press.
export function noteHands(s,keys){
  const active=s._.secret.active??=new Set()
  for(const p of s.players){
    const k=keys[p.i]
    if(!p.auto&&(k.J||k.K||k.move))active.add(p.i)
  }
}
export const teammatePlaying=(s,p)=>s.players.some(q=>q!==p&&!q.bot&&s._.secret.active?.has(q.i))
