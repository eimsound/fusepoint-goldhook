// Orthographic Blender portraits are available even on the first menu frame.
import {heads} from '../art/heads.js'
import {CAST} from '../cast.js'
export function portraits(root){
  CAST.forEach(({id},i)=>root.style.setProperty('--face'+i,'url(data:image/png;base64,'+heads[id]+')'))
}
