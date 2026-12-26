// A queued link may skip similar samples, never changes of intent. Refresh
// a held control well before the room's 21-tick (~700ms) expiry, even on
// the way into a long burst, a scoped turn or a charged jump.
const lastSent=new WeakMap()
export function redundantInput(link,msg,buffered,now=performance.now()){
  if(msg.type!=='input')return false
  const k=msg.input||{}
  const mask=+!!k.fire|+!!k.ads<<1|+!!k.dash<<2|+!!k.use<<3|+!!k.jump<<4|+!!k.crouch<<5|+!!k.walk<<6
  const x=k.x||0,y=k.y||0,ax=k.ax||0,ay=k.ay||0,pitch=k.pitch||0
  const prev=lastSent.get(link)
  if(buffered>16384&&prev&&mask===prev.mask&&now-prev.at<250&&
      k.matchId===prev.matchId&&k.turn===prev.turn&&k.deal===prev.deal&&k.poll===prev.poll&&
      !k.deploy&&!k.ops?.length&&!k.wrap&&!(k.choice>=0||k.reroll>=0||k.nextVote>=0||k.accuse>=0)){
    const moving=(x*x+y*y)>.08**2,was=(prev.x*prev.x+prev.y*prev.y)>.08**2
    if(moving===was&&Math.hypot(x-prev.x,y-prev.y)<.32&&
      Math.hypot(ax-prev.ax,ay-prev.ay,pitch-prev.pitch)<.36)return true
  }
  lastSent.set(link,{mask,x,y,ax,ay,pitch,matchId:k.matchId,turn:k.turn,deal:k.deal,poll:k.poll,at:now})
  return false
}
