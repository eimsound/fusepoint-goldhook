import {teammatePlaying} from './ice-help.js'

// The shared input loop calls critical after three idle seconds. Fill one
// seat in a vacant role, leaving the rest free for people to take back.
// A reserved object (a letter or a sack) still needs its own carrier.
export function coverRole(s,p,same,reserved=false){
  if(!teammatePlaying(s,p))return false
  if(reserved)return true
  const crew=s.players.filter(same)
  // Waiting for a first clue should not require someone to keep moving.
  // Preserve the last position of a staffed crew while both sides pause.
  if(crew.some(q=>s._.secret.active.has(q.i))&&!s.players.some(q=>!q.bot&&s._.idle[q.i]<3-1e-6))return false
  return crew[0]===p&&!crew.some(q=>q.bot||s._.idle[q.i]<3-1e-6)
}
