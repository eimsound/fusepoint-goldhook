import {attach} from '../launch.js'
import {Battle,controlGuide} from '../duel.js'
const make=svc=>{
  const battle=new Battle(svc)
  if(new URLSearchParams(location.search).has('debug'))globalThis.fuse=battle
  return battle
}
attach({make,controls:(touch,mode,s)=>controlGuide(true,touch,s?.classic)})
