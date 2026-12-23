import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step} from '../dist/js/sim.js'
import {HARBOURS,R,W,H,clear} from '../dist/js/fuse-map.js'
import {holds} from '../dist/js/fuse-posts.js'
import {Footsteps,shotFx,markFx} from '../dist/js/port-sound.js'

const seats=(n,bot=true)=>Array.from({length:n},(_,i)=>({id:'p'+i,name:'P'+i,skin:i,bot}))
const middle=a=>[...a].sort((x,y)=>x-y)[a.length>>1]
// Skips the draft and the shop, then hands back the first live round.
function play(map,n,{bots=true,seed=5,rounds=12}={}){
  const s=createGame(seats(n,bots),{modes:['fuse'],map,seed,rounds})
  const keys=()=>Object.fromEntries(s.players.map(p=>[p.id,{choice:0,deal:s.deal,ops:['ready']}]))
  for(let i=0;i<900&&s.phase!=='play';i++)step(s,keys(),1/30)
  assert.equal(s.phase,'play')
  return s
}

test('no start of one side can see a start of the other on the original maps',()=>{
  for(const [id,{walls}] of Object.entries(HARBOURS))for(let n=1;n<=5;n++)for(let i=1;i<=n;i++)for(let j=1;j<=n;j++){
    const a={x:86,y:H*i/(n+1)},b={x:W-86,y:H*j/(n+1)}
    assert.ok(!clear(a,b,0,walls),id+' '+JSON.stringify([a,b]))
  }
})
test('sentries get separate open corners that can see their site',()=>{
  for(const [id,{walls,sites}] of Object.entries(HARBOURS))for(const [i,z] of sites.entries())for(const side of [0,1]){
    const posts=holds(id,i,side)
    assert.ok(posts.length>=3,id+' '+z.name+' has '+posts.length)
    for(const [k,p] of posts.entries()){
      assert.ok(clear(p,p,R,walls)&&clear(p,z,0,walls)&&Number.isFinite(p.look))
      assert.ok(posts.every((q,j)=>j===k||Math.hypot(p.x-q.x,p.y-q.y)>=85))
    }
  }
})
test('a round of six gives both sides time to reach the sites and the core gets armed',()=>{
  for(const map of Object.keys(HARBOURS)){
    const first=[],length=[];let armed=0
    for(let g=0;g<4;g++){
      const s=createGame(seats(6),{modes:['fuse'],map,seed:900+g*53,rounds:12});let stage=0,blood=false,over=false
      for(let i=0;i<60000&&s.phase!=='result';i++){
        step(s,{},1/30)
        if(s.phase!=='play')continue
        if(stage!==s.stage){stage=s.stage;blood=over=false}
        if(!blood&&s.players.some(p=>p.dead)){blood=true;first.push(s.t)}
        if(!over&&s.raid.winner>=0){over=true;length.push(s.t);armed+=s.raid.planted>=0}
      }
      assert.equal(s.phase,'result')
    }
    assert.ok(middle(first)>3.5,map+' first takedown at '+middle(first).toFixed(1))
    assert.ok(middle(length)>10,map+' rounds last '+middle(length).toFixed(1))
    assert.ok(armed/length.length>.2,map+' armed '+armed+' of '+length.length)
  }
})
test('a computer player out of every round falls back to the knife',()=>{
  const s=play('deck',2)
  for(const p of s.players){for(const k of [1,2])if(p.guns[k])Object.assign(p.guns[k],{ammo:0,reserve:0});p.ammo=p.reserve=0}
  for(let i=0;i<30&&s.raid.winner<0;i++)step(s,{},1/30)
  assert.ok(s.players.every(p=>p.slot===3))
})
test('a silent walk from behind goes unnoticed, running feet do not',()=>{
  for(const quiet of [true,false]){
    const s=play('deck',2,{bots:false}),[a,b]=s.players
    a.bot=true
    Object.assign(a,{x:320,y:300,angle:Math.PI/2});Object.assign(b,{x:320,y:110})
    s.raid.carrier=null;s.raid.planted=-1
    const m=[];for(let i=0;i<14;i++){step(s,{[b.id]:{y:1,walk:quiet,deal:s.deal}},1/30);m.push(Math.sin(a.angle))}
    if(quiet)assert.ok(b.hp===b.maxHp)
    else assert.ok(m.some(v=>v<-.8),'the sentry never turned round: '+m)
  }
})

function ears(){
  const played=[],param=()=>({value:0}),node=extra=>({connect(){},...extra})
  const ctx={state:'running',currentTime:1,sampleRate:8000,
    createBuffer:(_,n)=>{const d=new Float32Array(n);return {d,getChannelData:()=>d}},
    createGain:()=>node({gain:param()}),createStereoPanner:()=>node({pan:param()}),createBiquadFilter:()=>node({frequency:param()}),
    createBufferSource(){const n=node({playbackRate:param(),start(){played.push(this.buffer)}});return n}}
  const gains=[],make=ctx.createGain;ctx.createGain=()=>{const g=make();gains.push(g.gain);return g}
  return {sound:{sfx:true,ctx,bank:Object.create(null),last:Object.create(null),fx:{}},played,gains}
}
test('only running rivals within earshot leave footsteps',()=>{
  const run=(extra,x)=>{
    const {sound,played}=ears(),feet=new Footsteps(),me={id:'me',team:0,x:100,y:100,vx:0,vy:0},q={id:'q',team:1,x,y:60,vx:122,vy:0,crouch:0,air:0,...extra},s={map:'deck',t:0,players:[me,q]}
    for(let i=0;i<60;i++){s.t+=1/30;sound.ctx.currentTime+=1/30;q.x+=122/30;feet.update(sound,s,me,0)}
    return played.length
  }
  const steps=run({},60)
  assert.ok(steps>=4&&steps<=6,'steps '+steps)
  assert.equal(run({walk:true,vx:60},60),0)
  assert.equal(run({crouch:1},60),0)
  assert.equal(run({air:12},60),0)
  assert.equal(run({},700),0)
})
test('shots carry across the map, fade with distance and landed rounds answer the shooter',()=>{
  const {sound,played}=ears(),me={id:'me',x:0,y:0}
  shotFx(sound,{pid:'q',x:1200,y:0,gun:'ak',kind:'normal'},me,0);assert.equal(played.length,1)
  sound.ctx.currentTime+=1;shotFx(sound,{pid:'q',x:2700,y:0,gun:'ak',kind:'normal'},me,0);assert.equal(played.length,1)
  for(const name of ['tick','dink','down']){sound.ctx.currentTime+=1;markFx(sound,name)}
  assert.equal(played.length,4)
  for(const b of played){let top=0;for(const v of b.d){assert.ok(Number.isFinite(v));top=Math.max(top,Math.abs(v))}assert.ok(top>.2&&top<=1,'peak '+top)}
})
test('a rival behind a wall stays audible for as long as computer players can hear one',()=>{
  const {sound,gains}=ears(),feet=new Footsteps(),me={id:'me',team:0,x:545,y:235}
  feet.play(sound,{map:'deck'},{id:'q',team:1,x:545-170,y:235+155},me,0)
  assert.ok(gains[0].value>.2,'gain '+gains[0]?.value)
})
