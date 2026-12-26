// A practice partner can set up a play, but the one person at the controls
// must get to make it. A reconnect or bot replacement can change this mid-game.
export function soloPlayer(s){
  let human=null
  for(const p of s.players)if(!p.bot){
    if(human)return null
    human=p
  }
  return human
}
