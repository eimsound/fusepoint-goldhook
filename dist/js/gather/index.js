// The registry is shared by the server and both local room hosts. Views
// are registered independently so no simulation depends on WebGL.
export {createGather,stepGather,gatherSnapshot} from './round.js'
export {isGather} from './cards.js'
import {album} from './games/album.js'
import {minds} from './games/minds.js'
import {mime} from './games/mime.js'
import {thread} from './games/thread.js'
import {seats} from './games/seats.js'
import {carry} from './games/carry.js'
import {lion} from './games/lion.js'
import {kite} from './games/kite.js'
import {boat} from './games/boat.js'
import {snowball} from './games/snowball.js'
import {fog} from './games/fog.js'
import {couplet} from './games/couplet.js'
import {shadow} from './games/shadow.js'
import {weigh} from './games/weigh.js'
import {print} from './games/print.js'
import {kitchen} from './games/kitchen.js'
import {leaks} from './games/leaks.js'
import {tracks} from './games/tracks.js'
import {lids} from './games/lids.js'
import {lamps} from './games/lamps.js'
import {ink} from './games/ink.js'
import {volley} from './games/volley.js'
import {curling} from './games/curling.js'
import {bridge} from './games/bridge.js'
import {dragon} from './games/dragon.js'
import {auction} from './games/auction.js'
import {harvest} from './games/harvest.js'
import {gifts} from './games/gifts.js'
import {stalls} from './games/stalls.js'
import {windows} from './games/windows.js'

export const GAMES={
  album,minds,mime,thread,seats,
  carry,lion,kite,boat,snowball,
  fog,couplet,shadow,weigh,print,
  kitchen,leaks,tracks,lids,lamps,
  ink,volley,curling,bridge,dragon,
  auction,harvest,gifts,stalls,windows
}
