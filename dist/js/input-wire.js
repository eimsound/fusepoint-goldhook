// Under back pressure, redundant movement is replaceable. A button edge
// (especially a release) and an ordered shop or vote action are not.
const buttons=new WeakMap()
export function redundantInput(link,msg,buffered){
  if(msg.type!=='input')return false
  const k=msg.input||{}
  const mask=+!!k.fire|+!!k.ads<<1|+!!k.dash<<2|+!!k.use<<3|+!!k.jump<<4|+!!k.crouch<<5|+!!k.walk<<6
  const previous=buttons.get(link)||0
  if(mask!==previous){buttons.set(link,mask);return false}
  return buffered>16384&&!k.deploy&&!k.ops?.length&&!k.wrap&&
    !(k.choice>=0||k.reroll>=0||k.nextVote>=0||k.accuse>=0)
}
