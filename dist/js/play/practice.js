import {step,snapshot} from '../sim.js'
import {snapshotRelay} from '../relay.js'
import {snapshotLocalFeast} from '../feast/index.js'
import {receiveInput,consumeInputs} from '../room.js'

const TICK=1/30
function cloneSnapshot(v){
  if(v===null||typeof v!=='object')return v
  if(Array.isArray(v)){
    const len=v.length,out=new Array(len)
    for(let i=0;i<len;i++)out[i]=cloneSnapshot(v[i])
    return out
  }
  if(ArrayBuffer.isView(v))return v.slice()
  const out={}
  for(const k in v)out[k]=cloneSnapshot(v[k])
  return out
}
export function practiceState(room){
  const {game,me,state}=room
  // The child keeps an immutable layout until its act or relay turn changes.
  const cached=state?.level&&room.turn===game.round?state.levelId:undefined
  const view=(s,id)=>s.mode==='feast'?snapshotLocalFeast(s,id,cached):snapshot(s,id)
  const next=game.mode==='relay'?snapshotRelay(game,me,view):view(game,me)
  // The duel renderers already handle local, mutable rule objects. Other
  // renderers compare consecutive snapshots and need separate dynamic data.
  return next.mode==='mine'||next.mode==='fuse'?next:cloneSnapshot(next)
}

// A local controller and its simulation share a frame clock. Sample just
// before stepping and consume a tap once, even when catching up several ticks.
export function practiceFrame(room,dt,enabled,now){
  const {game,me}=room
  if(room.paused||!game||game.phase==='result')return
  if(enabled&&room.child?.phase==='play')room.child.steer(dt)
  room.elapsed+=dt
  let moved=false
  while(room.elapsed>=TICK&&game.phase!=='result'){
    const child=room.child,phase=game.phase
    if(child?.active){
      receiveInput(room,me,child.input())
      child.spent()
    }
    room.tick++;step(game,room.inputs,TICK);consumeInputs(room)
    room.elapsed-=TICK;moved=true
    // A new controller must see its own phase before the next input sample.
    if(game.phase!==phase){room.accept(practiceState(room));moved=false}
  }
  if(moved)room.accept(practiceState(room))
  if(room.child?.active){
    room.child.elapsed=room.elapsed
    room.child.paint(dt,now)
  }
}
