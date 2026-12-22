// Blender reads the same transforms and site coordinates the game uses.
import {MAPS} from '../dist/js/fuse-map.js'
import {spotsFor,yard} from '../dist/js/fuse3d/yard.js'
import {skyline} from '../dist/js/fuse3d/skyline.js'

const layouts=[]
for(const [id,{name}] of Object.entries(MAPS)){
  const playable=[],horizon=[]
  yard(false,id,p=>playable.push(p))
  const {sites}=skyline(id,p=>horizon.push(p))
  for(const [name,x,y,z,yaw,s] of sites)horizon.push({name,x,y,z,yaw,sx:s,sy:s,sz:s})
  layouts.push({id,name,playable,horizon,sites:spotsFor(id)})
}
process.stdout.write(JSON.stringify(layouts))
