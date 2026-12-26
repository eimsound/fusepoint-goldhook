import {CLASSICS,poolFor} from './relay.js'
import {mapChoice} from './fuse-map.js'
import {ruleRounds} from './fuse-arms.js'
import {actionTopic,boardTurn} from './gather/decision-input.js'
import {dancePoll} from './feast/acts/dance-night.js'
// Shared by the Node room server and browser-hosted matches.
import { MODES } from './sim.js';
import { sanitizeCourse } from './course.js';
import { CAST } from './cast.js';

export const CAP = 10;
export const PARTY_MODES = CLASSICS;
const DEFAULTS = {modes:['loot','bomb','ball'], difficulty:'normal', bots:5};
const limit = (n,lo,hi) => Math.max(lo, Math.min(hi, n));
const axis = x => Number.isFinite(x) ? limit(x,-1,1) : 0;
export const profile = (msg,p={}) => ({
  name: (typeof msg.name === 'string' && [...msg.name.replace(/[<>\x00-\x1F\x7F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/gu, '').trim()].slice(0,10).join('')) || p.name || '玩家',
  skin: Number.isInteger(msg.skin) ? limit(msg.skin, 0, CAST.length-1) : (p.skin ?? 0)
});
const orderOf=v=>v==='random'||v==='fixed'?v:'vote'
export function settings(raw, previous = DEFAULTS) {
  const modes = Array.isArray(raw?.modes)
    ? ['feast','relay'].includes(raw.modes[0]) ? [raw.modes[0]]
      : raw.modes.filter(m => typeof m === 'string' && Object.hasOwn(MODES, m)).slice(0, 9) : [];
  const list=modes.length?modes:previous.modes
  const order=orderOf(raw?.order??previous.order)
  return {
    modes:list,
    ...(['relay','fuse'].includes(list[0])?{map:mapChoice(raw?.map??previous.map)}:{}),
    ...(list[0]==='fuse'?{rules:(raw?.rules??previous.rules)==='classic'?'classic':'hex',rounds:ruleRounds(raw?.rounds??previous.rounds??((raw?.rules??previous.rules)==='classic'?12:4)),
      teams:Object.fromEntries(Object.entries(raw?.teams??previous.teams??{}).filter(([id,v])=>/^[a-z0-9_-]{1,64}$/i.test(id)&&(v===0||v===1)).slice(0,10))}:{}),
    ...(list[0]==='relay'?{pool:poolFor(raw?.pool??previous.pool,order),order,
      turns:[0,3,5,7].includes(Number(raw?.turns??previous.turns))?Number(raw?.turns??previous.turns):5}:{}),
    course: sanitizeCourse(raw?.course === undefined ? previous.course : raw.course),
    difficulty: ['easy','normal','hard'].includes(raw?.difficulty) ? raw.difficulty : previous.difficulty,
    bots: Number.isInteger(raw?.bots) ? limit(raw.bots,0,CAP-1) : previous.bots,
    ...(list[0]==='feast'?{length:(raw?.length??previous.length)==='quick'?'quick':'full'}:{})
  };
}
// Playing seats belong to their original players until settlement.
// Results admit new players, so a disconnected guest no longer reserves
// a second seat after a substitute has joined. Bots never consume a seat.
export function canSeat(room,id){
  if(room.game&&room.game.phase!=='result')
    return !!id&&room.game.players.some(p=>p.id===id&&!p.helper)
  let taken=0
  for(const p of room.people.values())if(p.ws&&p.id!==id)taken++
  return taken<CAP
}
export function roster(room) {
  // Reserve seats for reconnects in an active match. Between matches, friends can
  // always take bot seats, even when the host's chosen bot count fills the table.
  if (room.game && room.game.phase !== 'result') return room.game.players.map(({id,name,skin,bot}) => ({id,name,skin,bot}));
  const list = [...room.people.values()].filter(p => p.ws).map(({id,name,skin}) => ({id,name,skin,bot:false}));
  const available = Array.from({length:CAST.length}, (_,i) => i).filter(n => !list.some(p => p.skin===n));
  for (let i=0; i < room.settings.bots && list.length < CAP; i++) {
    const skin = available[i] ?? i;
    list.push({id:'b'+i, name:CAST[skin].name, skin, bot:true});
  }
  return list;
}

export function receiveInput(room,id,v) {
  if (!v || !room.game || room.game.phase === 'result') return;
  // The first offer of a rematch can have the same deal and turn as a
  // late emote in the previous game. Only accept the displayed match.
  if(v.matchId!=null&&room.matchId!=null&&v.matchId!==room.matchId)return
  const relay=room.game.mode==='relay',turn=room.game.round
  // A release left in flight by the previous controller cannot erase a
  // ballot or steer the next game. Old clients may omit the turn number.
  if(relay&&v.turn>0&&v.turn!==turn)return
  const vote=Number.isInteger(v.nextVote)&&v.nextVote>=0&&v.nextVote<3?v.nextVote:-1
  if(relay&&room.game.phase==='intermission'&&!v.wrap&&(vote<0||v.turn!==turn))return
  const current=relay?room.game._?.game:room.game;
  const poll=dancePoll(current)
  if(v.poll>0&&v.poll!==poll)return
  const last=room.inputs[id]
  const prev=(relay&&last?.turn>0&&last.turn!==turn||last?.poll&&last.poll!==poll)?undefined:last
  const topic=actionTopic(current);
  const stage=topic?current.part:boardTurn(current)
  if(stage&&v.deal>0&&v.deal!==stage)return;
  if(current?.deal>0&&v.deal>0&&v.deal!==current.deal)return
  const deal=stage||(Number.isInteger(v.deal)?v.deal:0)
  // Preserve quick button taps even when press and release arrive in the same tick.
  const latch = prev?.pending&&(!stage||prev.deal===deal);
  const ax=axis(v.ax),ay=axis(v.ay)
  // A touch release normally clears the right stick. Keep the direction
  // of a coalesced pass or steal just for the tick that consumes the tap.
  const aimTap=!!(latch&&prev.deal===deal&&(prev.fire||prev.dash)&&!v.fire&&!v.dash&&
    !ax&&!ay&&(prev.ax||prev.ay)&&['ball','loot','bomb'].includes(current?.mode))
  const ops=latch&&prev.deal===deal?(prev.ops||[]):[]
  if(Array.isArray(v.ops))for(const cmd of v.ops.slice(0,8)){
    if(ops.length<8&&typeof cmd==='string'&&/^[a-z0-9:]{1,24}$/.test(cmd))ops.push(cmd)
  }
  // Old clients send plain down/up packets. Preserve their edges too,
  // without adding another tap to a packet already carrying commands.
  if(topic&&!v.ops?.length){
    if(v.fire===true&&!prev?.heldFire&&ops.length<8)ops.push(topic+'j')
    if(v.dash===true&&!prev?.heldDash&&ops.length<8)ops.push(topic+'k')
  }
  room.inputs[id] = {
    x:axis(v.x), y:axis(v.y), ax:aimTap?prev.ax:ax, ay:aimTap?prev.ay:ay,aimTap,
    pitch:Number.isFinite(v.pitch)?limit(v.pitch,-1.15,1.15):0, ads:v.ads===true||!!(latch&&prev.deal===deal&&prev.ads),
    fire:v.fire === true || !!(latch && prev.fire), dash:v.dash === true || !!(latch && prev.dash),
    jump:v.jump === true || !!(latch && prev.jump),
    walk:v.walk===true,crouch:v.crouch===true,use:v.use===true,ops,
    deploy:v.deploy === 1 || v.deploy === 2 ? v.deploy : latch ? prev.deploy : 0,
    accuse:Number.isInteger(v.accuse)&&v.accuse>=0&&v.accuse<10?v.accuse:latch?prev.accuse:-1,
    ...(poll?{poll}:{}),
    nextVote:vote,
    wrap:v.wrap===true||!!prev?.wrap,
    turn:Number.isInteger(v.turn)?v.turn:0,
    deal,
    reroll:Number.isInteger(v.reroll)&&v.reroll>=0&&v.reroll<=2?v.reroll:latch?prev.reroll:-1,
    choice:Number.isInteger(v.choice) && v.choice>=0 && v.choice<=3 ? v.choice : latch ? prev.choice : -1,
    pending:true, heldAds:v.ads===true, heldFire:v.fire === true, heldDash:v.dash === true, heldJump:v.jump === true, at:room.tick
  };
}

export function expireInputs(room) {
  for (const [id,input] of Object.entries(room.inputs)) {
    if (room.tick - input.at > 21) delete room.inputs[id];
  }
}

export function consumeInputs(room) {
  for (const input of Object.values(room.inputs)) {
    input.pending = false;
    if(input.aimTap){input.ax=input.ay=0;input.aimTap=false}
    input.ads = input.heldAds;
    input.fire = input.heldFire;
    input.dash = input.heldDash;
    input.jump = input.heldJump;
    input.deploy = 0;
    input.accuse = -1;
    input.ops = [];
    input.choice = -1;
    input.reroll = -1;
    input.wrap = false;
  }
}

// Subpixel aiming matters even more under a scope. Keep compact world
// coordinates, but transmit angles and angular offsets to ten microradians.
const aimKeys=new Set(['angle','pitch','recoilX','recoilY','cone','ax','ay'])
export function trimFloats(key,v){
  if(typeof v!=='number'||Number.isInteger(v))return v
  const precision=aimKeys.has(key)?100000:100
  return Math.round(v*precision)/precision
}

// Every playlist belongs to one page. Clients may omit the mode when joining.
export function edition(config) {
  const modes = config?.modes;
  if (!Array.isArray(modes) || !modes.length) return null;
  if (modes.length===1&&modes[0]==='relay'||modes.every(m => PARTY_MODES.includes(m))) return 'party';
  return modes.length === 1 && ['fuse','mine','feast'].includes(modes[0]) ? modes[0] : null;
}
export function roomPath(config, fallback='/') {
  const mode=edition(config);
  return mode ? '/'+mode+'.html' : fallback;
}
export function editionError(hostConfig,guestConfig) {
  const mode=edition(hostConfig), requested=edition(guestConfig);
  if (!mode || !requested || mode===requested) return '';
  return '这是《'+({party:'年味派对',feast:'开席！'}[mode] || MODES[mode].name)+'》的房间，请用对应的游戏加入';
}
