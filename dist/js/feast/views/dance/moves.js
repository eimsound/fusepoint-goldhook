// Group choreography. Each move is a pose for the shared hero rig, registered under a
// private name, so Hero blends in and out of it like any other animation.
import {DANCES,POSES} from '../../../kit/poses.js'

const mix=(a,b,k)=>a+(b-a)*k,near=a=>Math.atan2(Math.sin(a),Math.cos(a))
const ease=x=>x<0?0:x>1?1:x*x*(3-2*x)
const HEADING={L:Math.PI,R:0,U:-Math.PI/2,D:Math.PI/2}
// Grooves that stay on their own tile and never hide a called move.
const GROOVE=['sway','clap','yangge','hips','wave','chicken'].filter(n=>DANCES.includes(n))
const both=(T,k,l,r=l)=>{T[k+'L']=l;T[k+'R']=r}
const CALL={
  J(T,age){both(T,'az',2.75);T.axL=-.1;T.axR=.1;both(T,'e',.2);both(T,'lz',.7);both(T,'k',-1.45);T.lxL=.35;T.lxR=-.35;T.nz=.2;T.y=.05;T.mouth='laugh';T.eyes='joy'},
  S(T,age){T.tz=-1.3;T.hz=-.15;T.nz=.12;both(T,'az',-.75);T.axL=.28;T.axR=-.28;both(T,'e',.1);both(T,'lz',.12);both(T,'k',-.12);T.bum=1.6;T.y=-.03;T.lid=.85;T.mouth='smile'},
  F(T,age){const w=Math.sin(age*32)*.3;both(T,'az',2.95);T.axL=.28+w;T.axR=-.28+w;both(T,'e',.05);T.nz=.3;T.y=.1*Math.abs(Math.sin(age*9));T.lxL=.3;T.lxR=-.3;T.mouth='laugh';T.eyes='joy';T.brow=1},
  // rel is where the step goes, seen from the dancer. Negative is the left hand side.
  step(T,age,rel){
    const s=Math.sin(rel),c=Math.cos(rel),hop=Math.sin(Math.PI*Math.min(1,age/.3))
    if(Math.abs(s)>.5){const a=s<0?'L':'R',o=s<0?'R':'L',k=s<0?1:-1;T['ax'+a]=1.6*k;T['az'+a]=.15;T['e'+a]=0;T['ax'+o]=k*.55;T['az'+o]=1.9;T['e'+o]=1.1;T['lx'+a]=.75*k;T['k'+o]=-.5;T.roll=.26*s;T.nx=-.2*s;T.px=.8*s}
    else{T.tz=c>0?-.3:.28;T.lzL=c>0?1.15:-.7;T.kL=c>0?-.5:-.9;T.lzR=c>0?-.35:.3;T.azL=c>0?-.8:2.3;T.azR=c>0?1.7:2.3;both(T,'e',.6);T.nz=c>0?.15:-.2}
    T.y=.2*hop;T.mouth='laugh'
  }
}
POSES.dcDance=(T,beat,time,h)=>{
  const g=h.gala,e=g.code&&g.age>=0&&g.age<.58?ease(g.age/.05)*(1-ease((g.age-.32)/.26)):0
  POSES[GROOVE[g.style%GROOVE.length]](T,beat,time);T.turn=g.turn
  if(!e)return
  const base={...T},to={...T,roll:0,tx:0,ty:0,tz:0,nx:0,ny:0,hx:0,hy:0,y:0,bum:1,squash:0,lxL:.12,lxR:-.12,lzL:0,lzR:0,kL:-.05,kR:-.05,eyes:'',lid:0,px:0}
  if(CALL[g.code])CALL[g.code](to,g.age);else CALL.step(to,g.age,near(HEADING[g.code]-g.facing))
  for(const k in to)T[k]=typeof to[k]==='number'?mix(base[k]||0,to[k],e):e>.4?to[k]:base[k]
  T.turn=g.turn;T.fast=34
}
// The lights are back: everybody freezes in the middle of whatever they were doing.
POSES.dcCaught=(T,beat,time,h)=>{
  const g=h.gala;[POSES.eat,POSES.panic,POSES.sneak][g.style%3](T,0,g.style*1.7)
  T.turn=g.turn;T.tx=Math.sin(time*46)*.03;T.mouth='wavy';T.eyes='';T.pupil=.45;T.lid=0;T.brow=1.1;T.tilt=-.8;T.px=Math.sin(time*5)*1.1;T.y=0;T.stiff=1
}
POSES.dcPoint=(T,beat,time,h)=>{POSES.accuse(T,beat,time);T.turn=h.gala.turn}
// Head first in the barrel: kicking legs are all the audience still sees.
POSES.dcStuffed=(T,beat,time)=>{
  both(T,'az',3);T.axL=-.25;T.axR=.25;both(T,'e',.2);T.lzL=Math.sin(time*17)*.75;T.lzR=-Math.sin(time*17)*.75;T.lxL=.45;T.lxR=-.45;T.kL=-.35-.3*Math.sin(time*17);T.kR=-.35+.3*Math.sin(time*17);T.legs=1.25;T.bum=1.25;T.fast=40
}
function strike(h,pose,facing,dt,more){
  const g=h.gala??={turn:0};if(h.pose!==pose&&!/^dc/.test(h.pose||''))g.turn=0
  g.turn+=near((h.at.a||0)-facing-g.turn)*(1-Math.exp(-dt*13));Object.assign(g,more,{facing});h.pose=pose
}
export function rest(h){
  // Hand the leftover turn to Hero, which unwinds it smoothly.
  if(/^dc/.test(h.pose||'')&&h.gala)h.turn=near(h.gala.turn)
  h.pose=null;h.beat=undefined
}
export function dancer(h,{beat,facing,code,age,style,dt}){h.beat=beat;strike(h,'dcDance',facing,dt,{code,age,style})}
export function caught(h,facing,style,dt){strike(h,'dcCaught',facing,dt,{style})}
export function point(h,facing,dt){strike(h,'dcPoint',facing,dt,{})}
export function act(h,pose,beat){rest(h);h.pose=pose;h.beat=beat}
export function stuffed(h,at,tilt){
  h.pose='dcStuffed';h.gala={turn:0};h.group.visible=true;h.blob.visible=false
  h.group.position.set(at.x,at.y,at.z);h.group.rotation.set(0,0,tilt);h.body.position.set(0,0,0);h.body.rotation.set(0,0,0);h.body.scale.set(.74,1,.74)
}