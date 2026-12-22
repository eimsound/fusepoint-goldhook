// Which game a room number belongs to when there is no server to ask. A plain web
// host only hands out files, so a direct room carries its game in the number itself.
const DOORS=['feast','party','fuse','mine']
export const doorOf=code=>DOORS[code%DOORS.length]
export function numberFor(game){
  const n=100000+Math.floor(Math.random()*225000)*DOORS.length,at=DOORS.indexOf(game)
  return String(n+Math.max(0,at))
}
// The room server answers this in JSON, a plain web host with its own "not found" page.
export const served=()=>fetch('./api/room/',{cache:'no-store'}).then(r=>/json/.test(r.headers.get('content-type')||''),()=>true)
