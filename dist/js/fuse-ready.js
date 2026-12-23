// Browser matches need the collision file before the first tick, so a random map
// is drawn here and handed to the game by name.
import {mapChoice,mapPool} from './fuse-map.js'
import {loadDistrict,missing} from './fuse-terrain.js'
import {poolFor} from './relay.js'

export function pickMap(settings){
  const mode=settings.modes?.[0]
  if(mode!=='fuse'&&!(mode==='relay'&&poolFor(settings.pool).includes('fuse')))return settings
  const id=mapChoice(settings.map),pool=mapPool(mode==='fuse'&&settings.rules==='classic')
  return {...settings,map:id==='random'||!pool.includes(id)?pool[Math.floor(Math.random()*pool.length)]:id}
}
export async function readyMap(settings){
  const chosen=pickMap(settings)
  if(chosen.map&&missing(chosen.map))await loadDistrict(chosen.map)
  return chosen
}
