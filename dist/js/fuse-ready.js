// Browser matches need the collision file before the first tick, so a random map
// is drawn here and handed to the game by name.
import {mapChoice,mapPool} from './fuse-map.js'
import {loadDistrict,missing} from './fuse-terrain.js'
import {poolFor,turnsFor} from './relay.js'

function usesMap(settings){
  const mode=settings.modes?.[0]
  if(mode!=='relay')return mode==='fuse'
  const pool=poolFor(settings.pool)
  const reachable=settings.order==='fixed'?pool.slice(0,turnsFor(pool,settings.turns)):pool
  return reachable.includes('fuse')
}
export function pickMap(settings){
  if(!usesMap(settings))return settings
  const mode=settings.modes[0]
  const id=mapChoice(settings.map),pool=mapPool(mode==='fuse'&&settings.rules==='classic')
  return {...settings,map:id==='random'||!pool.includes(id)?pool[Math.floor(Math.random()*pool.length)]:id}
}
const prepare=id=>missing(id)?loadDistrict(id):undefined
export async function readyMap(settings,load=prepare){
  // A saved district can outlive the user's choice to remove the shooter
  // from the playlist. Other single-file games must open without its files.
  if(!usesMap(settings))return settings
  const chosen=pickMap(settings)
  await load(chosen.map)
  return chosen
}
