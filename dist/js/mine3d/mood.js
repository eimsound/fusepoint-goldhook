import {DIST} from './space.js'
import {SEAMS} from '../mine-field.js'
// Cold light down the shaft, warm lamps below, and fog that swallows the far wall.
export const MOOD={top:'#05070c',mid:'#05070c',low:'#05070c',fog:'#0c1322',near:DIST+1.2,far:DIST+13,sun:'#cfdcff',sunPower:1.35,sunAt:[-8,13,17],sky:'#8ea4d8',ground:'#4a2c1c',fill:.5,exposure:1.16}
export function moodFor(profile){
  const look=typeof profile==='object'&&profile?profile:SEAMS[(profile||1)-1]||SEAMS[0]
  return {...MOOD,fog:look.fog,sun:look.sun,ground:look.ground,sky:look.lamp}
}
