import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import zlib from 'node:zlib'
import {createGame,step,snapshot} from '../dist/js/sim.js'
import {MAPS,mapPool,clear,raycast} from '../dist/js/fuse-map.js'
import {DISTRICTS,bytes,district,packet,onSite,walkOn,wayPoint,watchPosts,areaOf} from '../dist/js/fuse-terrain.js'
import {Solid} from '../dist/js/solid.js'
import {stride,floorUnder,fits,drive,fallDamage} from '../dist/js/fuse-motion.js'
import {readScene,cell} from '../dist/js/fuse3d/district-art.js'
import {FEEL,kicks,calm,kickOff,rest,cone,afterWall,WALL_REACH} from '../dist/js/fuse-guns.js'
import {arrange,crossings,turnDoor,swingDoors,fresh} from '../dist/js/fuse-terrain.js'
import {typed} from '../dist/js/fuse3d/handiwork.js'
import {pickMap} from '../dist/js/fuse-ready.js'
import {payRound,lossPay,price,GUNS} from '../dist/js/fuse-arms.js'
import {settings} from '../dist/js/room.js'

const NINE=['de_ancient','de_anubis','de_cache','de_dust2','de_inferno','de_mirage','de_nuke','de_train','de_vertigo']
const roster=(n,bot=false)=>Array.from({length:n},(_,i)=>({id:'p'+i,name:'P'+i,skin:i,bot}))
const run=(s,n,keys={})=>{for(let i=0;i<n;i++)step(s,keys,1/30)}

// A floor of 40 m with a box, a stair of 40 cm and a wall.
function room(){
  const tri=[],quad=(a,b,c,d)=>tri.push(...a,...b,...c,...a,...c,...d)
  const block=(x,y,z,w,h,d)=>{
    const p=(i,j,k)=>[x+i*w,y+j*h,z+k*d]
    quad(p(0,1,0),p(0,1,1),p(1,1,1),p(1,1,0));quad(p(0,0,0),p(0,1,0),p(1,1,0),p(1,0,0));quad(p(0,0,1),p(1,0,1),p(1,1,1),p(0,1,1))
    quad(p(0,0,0),p(0,0,1),p(0,1,1),p(0,1,0));quad(p(1,0,0),p(1,1,0),p(1,1,1),p(1,0,1))
  }
  quad([-20,0,-20],[-20,0,20],[20,0,20],[20,0,-20])
  block(4,0,-2,3,1.55,4);block(-7,0,-2,3,.4,4);block(-2,0,8,4,3,1)
  return new Solid(new Float32Array(tri),new Uint8Array(tri.length/9).fill(7))
}
const stand=(x,z)=>({x,y:.002,z,vx:0,vy:0,vz:0,ground:true,crouch:0})
const still={wx:0,wz:0,speed:6.35,brake:1}

test('jumps reach the height of the original game and a crouch in the air adds the rest',()=>{
  const S=room(),top=duck=>{const b=stand(0,0);let up=0;for(let i=0;i<40;i++){stride(S,b,{...still,jump:i===0,duck:duck&&i>0},1/30);up=Math.max(up,b.y)}assert.ok(b.ground);return up}
  // 55.83 and 64.83 inches, measured in the original.
  assert.ok(Math.abs(top(false)-55.83*.0254)<.02,'jump '+top(false))
  assert.ok(Math.abs(top(true)-64.83*.0254)<.02,'crouch jump '+top(true))
  // A crate of 1.55 m needs the crouch, a step of 40 cm needs nothing at all.
  const onto=duck=>{
    const b=stand(2.6,0);let i=0
    do stride(S,b,{...still,wx:1,jump:i===2,duck:duck&&i>2&&!b.ground},1/30);while(++i<5||!b.ground&&i<60)
    return b
  }
  assert.ok(onto(false).y<.1);const b=onto(true);assert.ok(Math.abs(b.y-1.55)<.05&&b.ground,'on the crate '+b.y)
  const c=stand(-3,0);for(let i=0;i<16;i++)stride(S,c,{...still,wx:-1},1/30);assert.ok(Math.abs(c.y-.4)<.05,'on the step '+c.y)
})
test('crouching with a heavy gun still moves at the full crouched speed',()=>{
  for(const speed of [.9,1.3,1.87]){const S=room(),b={...stand(0,-6),crouch:1};for(let i=0;i<70;i++)stride(S,b,{...still,wx:1,speed,duck:true},1/30);assert.ok(Math.abs(Math.hypot(b.vx,b.vz)-speed)<.02,speed+' became '+Math.hypot(b.vx,b.vz))}
})
test('speed builds up, bleeds off and a jump keeps its momentum',()=>{
  const S=room(),b=stand(0,-6),speed=()=>Math.hypot(b.vx,b.vz)
  stride(S,b,{...still,wx:1},1/30);assert.ok(speed()<2)
  for(let i=0;i<20;i++)stride(S,b,{...still,wx:1},1/30)
  assert.ok(speed()>6&&speed()<6.4,'full speed '+speed())
  // Sideways keys only nudge a jump, and nobody runs off the other way.
  stride(S,b,{...still,wz:1,jump:true},1/30)
  for(let i=0;i<6;i++)stride(S,b,{...still,wz:1},1/30)
  assert.ok(b.vx>6&&b.vz>.5&&b.vz<.8,'drift '+b.vx+' '+b.vz)
  for(let i=0;i<8;i++)stride(S,b,{...still,wx:-1},1/30)
  assert.ok(b.vx>-.8,'turned in the air: '+b.vx)
  const v={x:6.35,z:0};let n=0;while(Math.hypot(v.x,v.z)>.3&&n<60){drive(v,0,0,6.35,true,1/30);n++}
  assert.ok(n>8&&n<18,'stops after '+n+' ticks')
  assert.equal(fallDamage(14),0);assert.ok(fallDamage(20)>40&&fallDamage(27)>=100)
})
test('walls stop a body at any speed and rays agree with them',()=>{
  const S=room()
  for(const speed of [3,12,60]){const b=stand(0,5);for(let i=0;i<60;i++){b.vz=speed;stride(S,b,{...still,wz:1,speed},1/30)}assert.ok(b.z<7.61&&b.z>7.5,'z '+b.z)}
  assert.ok(Math.abs(S.ray(0,1,0,0,0,1,30)-8)<1e-4);assert.equal(S.ray(0,3.5,0,0,0,1,30),30)
  assert.ok(fits(S,0,0,0)&&!fits(S,0,0,7.9))
})
test('all nine maps load whole: seats, zones, posts, channels and scenery that matches the walls',()=>{
  assert.deepEqual(Object.keys(DISTRICTS).sort(),NINE)
  for(const id of NINE){
    const t=district(id)
    assert.ok(t.solid.count>40000&&t.areas.length>1900,id)
    assert.equal(t.spawns.flat().length,10)
    for(const s of t.spawns.flat())assert.ok(fits(t.solid,s.x/20,s.elev/20,s.y/20),id+' blocked seat')
    for(const [i,z] of t.sites.entries()){
      assert.ok(onSite(z,z),id+' marker outside its zone');assert.ok(!onSite(z,t.sites[1-i]))
      for(const side of [0,1]){const posts=watchPosts(t,i,side);assert.ok(posts.length>=3,id+' '+z.name+' posts '+posts.length);assert.ok(posts.every(p=>Number.isFinite(p.look)))}
    }
    const text=fs.readFileSync(new URL('../dist/fuse-maps/'+id+'.js',import.meta.url),'utf8')
    const [name,scene,sky,radar,tones,meta,lower]=JSON.parse(text.slice(text.indexOf('{detail:')+8,text.lastIndexOf('})')))
    assert.equal(name,id);assert.ok(sky.length>9000&&radar.length>90000&&tones.length>1e5&&meta.length===2)
    assert.equal(!!lower,['de_nuke','de_train','de_vertigo'].includes(id));assert.equal(t.split!=null,!!lower)
    // Fences let bullets through, so they do not count as walls here.
    const {parts,sight}=readScene(new Uint8Array(zlib.gunzipSync(bytes(scene))),id),tri=[],owner=[]
    for(const [n,p] of parts.entries())if(p.kind!==1)for(const [i,v] of p.index.entries()){for(let c=0;c<3;c++)tri.push(p.pos[v*3+c]/65535*p.k+p.t[c]);if(i%3===0)owner.push(n)}
    assert.ok(tri.length/9>250000,id+' has only '+tri.length/9+' faces')
    const seen=new Solid(new Float32Array(tri),new Uint8Array(tri.length/9).fill(7));let n=0,ok=0,hidden=0
    for(let i=0;i<t.areas.length;i+=7){const a=t.areas[i];if(a.stand)continue
      for(let k=0;k<3;k++){const an=i+k*2.1,x=Math.cos(an),z=Math.sin(an);n++;const d=seen.ray(a.x,a.y+1.4,a.z,x,0,z,60)
        // Whatever a player looks at has to be on the list of its cell.
        if(seen.face>=0){const row=sight.get(cell(a.x,a.y+1.4,a.z)),o=owner[seen.order[seen.face]];if(row&&parts[o].kind<3&&!(row[o>>3]&1<<(o&7)))hidden++}
        if(Math.abs(t.solid.ray(a.x,a.y+1.4,a.z,x,0,z,60)-d)<.4)ok++}}
    assert.ok(hidden/n<.002,id+' leaves out '+hidden+' of '+n+' visible spots')
    assert.ok(ok/n>.93,id+' picture and walls agree on '+(ok/n*100).toFixed(0)+'%')
  }
})
test('every seat walks to both sites on real floors',()=>{
  for(const id of NINE){
    const t=district(id)
    for(const [k,start] of t.spawns.flat().entries())for(const site of t.sites){
      const p={...start,air:0,crouch:0},u={};let hop=null,i=0,still=0,care=-1
      for(;i<2400&&!(onSite(p,site)&&!p.air);i++){
        // Whoever stands still for half a second keeps to the tested line, as the game does.
        const pace=Math.hypot(p.x-(p.ox??p.x-9),p.y-(p.oy??p.y));p.ox=p.x;p.oy=p.y;still=pace<.6?still+1:0;if(still>13&&care<i){care=i+120;u.steps={i:-1,leg:0}}
        let w=wayPoint(t,p,site,0,care>i?u.steps:null)
        if(hop&&(p.air||i-hop.at<5))w={...hop,duck:p.air>0,jump:!p.air&&p.crouch<.05}
        else{hop=null;if(w.jump&&!p.air)hop={...w.over,at:i}}
        const dx=w.x-p.x,dy=w.y-p.y,d=Math.hypot(dx,dy)||1
        walkOn(t,p,u,{wx:dx/d,wz:dy/d,speed:w.duck?50:110,jump:!!w.jump&&!p.air,duck:!!w.duck,brake:1},1/30)
      }
      assert.ok(onSite(p,site),id+' seat '+k+' never reaches '+site.name+', stuck at '+[p.x/20,p.elev/20,p.y/20].map(v=>v.toFixed(1)))
      assert.ok(i>90,'too close to be true')
    }
  }
})
test('ladders carry a player up and down',()=>{
  let climbed=0
  for(const id of NINE)for(const l of district(id).ladders){
    const S=district(id).solid,x=l.x+l.nx*.5,z=l.z+l.nz*.5,y=floorUnder(S,x,l.low+.6,z,2)
    if(y===null||!fits(S,x,y,z))continue
    const b={x,y,z,vx:0,vy:0,vz:0,ground:true,crouch:0},ladders=[l]
    let top=0;for(let i=0;i<30*6;i++){stride(S,b,{wx:-l.nx,wz:-l.nz,speed:6,ahead:1,pitch:.5,ladders,brake:1},1/30);top=Math.max(top,b.y)}
    if(top>l.top-.35)climbed++
  }
  assert.ok(climbed>=8,'only '+climbed+' ladders work')
})
test('sight lines and shots respect storeys and walls',()=>{
  const t=district('de_nuke'),[a,b]=t.sites
  assert.ok(!clear({...a,hp:100},{...b,hp:100},0,t))
  const s=t.spawns[0][0],hit=raycast(s.x,s.y,1,0,0,t,s.elev)
  assert.ok(hit.d>0&&hit.d<5500&&hit.index>=0)
  assert.equal(areaOf(t,a).stand,0)
})

test('sprays follow the known patterns and settle afterwards',()=>{
  const spray=(id,n)=>{const w=GUNS[id],p={recoil:0,crouch:0},k=calm(),out=[];let t=0,next=0,last=-9;while(out.length<n){rest(p,k,w,t-last,1/120);if(t>=next-1e-9){out.push([p.recoilX,p.recoilY].map(v=>v*180/Math.PI));kickOff(p,k,w);last=t;next+=60/w.rpm}t+=1/120}return {out,p,k}}
  const {out,p,k}=spray('ak',30)
  // Up first, then right, over to the left and back.
  assert.ok(Math.abs(out[4][0])<.6&&out[8][1]>8,'climb '+out[8]);assert.ok(out[14][0]>3.5,'right '+out[14]);assert.ok(out[19][0]<-1.5,'left '+out[19]);assert.ok(out[29][0]>2,'back '+out[29])
  assert.ok(out.every(([,y])=>y<12.5));assert.deepEqual(spray('ak',30).out,out)
  // The Negev climbs in one straight line, a pistol kicks the same every time.
  assert.ok(spray('negev',30).out.every(([x])=>Math.abs(x)<1e-6));assert.equal(kicks('usp').length,64)
  for(let i=0;i<240;i++)rest(p,k,GUNS.ak,1+i/120,1/120);assert.ok(Math.abs(p.recoilY)<.002&&p.recoil<.05&&k.heat<.001)
  for(const id of Object.keys(FEEL))for(const [x,y] of kicks(id))assert.ok(Number.isFinite(x+y),id)
})
test('spread rewards standing still, crouching, scopes and short bursts',()=>{
  const w=GUNS.ak,k=calm(),miss=(p,o)=>cone({crouch:0,...p},k,w,o).miss
  assert.ok(miss({crouch:1})<miss({}));assert.equal(miss({},{pace:.3}),miss({}));assert.ok(miss({},{pace:1})>.17);assert.ok(miss({walk:true},{pace:.52})<.07)
  assert.ok(miss({air:9},{rise:290})>.09&&miss({air:9},{rise:0})<miss({air:9},{rise:290}))
  assert.ok(cone({ads:true},k,GUNS.awp).miss<.003&&cone({},k,GUNS.awp).miss>.07)
  assert.ok(miss({},{pace:1,easy:.4})<.09)
})
test('bullets lose strength in walls by material, thickness and calibre',()=>{
  const left=(id,cm,a,b=a)=>afterWall(GUNS[id],GUNS[id].damage,cm/100,a,b)
  assert.ok(left('ak',10,5)>25);assert.ok(left('ak',10,1)>5&&left('ak',10,1)<left('ak',10,5));assert.equal(left('ak',60,1),0)
  assert.ok(left('awp',30,1)>left('ak',30,1));assert.equal(left('glock',25,1),0);assert.ok(left('ak',1,11)>32);assert.equal(left('ak',5,14),0);assert.equal(left('knife',1,5),0)
})
test('a shot passes a thin board, not a thick wall, and counts both faces once',()=>{
  const tri=[],quad=(a,b,c,d)=>tri.push(...a,...b,...c,...a,...c,...d),mat=[]
  const slab=(x,t,m)=>{const p=(i,j,k)=>[x+i*t,j*3,k*4-2];const n=tri.length/9;quad(p(0,0,0),p(0,0,1),p(0,1,1),p(0,1,0));quad(p(1,0,0),p(1,1,0),p(1,1,1),p(1,0,1));quad(p(0,1,0),p(0,1,1),p(1,1,1),p(1,1,0));quad(p(0,0,0),p(1,0,0),p(1,0,1),p(0,0,1));quad(p(0,0,0),p(0,1,0),p(1,1,0),p(1,0,0));quad(p(0,0,1),p(1,0,1),p(1,1,1),p(0,1,1));for(let i=n;i<tri.length/9;i++)mat.push(m)}
  slab(2,.05,5);slab(4,.2,1);slab(6,3,1)
  const solid=new Solid(new Float32Array(tri),new Uint8Array(tri.length/9).fill(15),new Uint8Array(mat)),list=crossings({solid},0,0,20,1,0,0,400,2.3)
  assert.equal(list.length,3);assert.ok(Math.abs(list[0].d-40)<.01&&Math.abs(list[0].thick-.05)<.01&&list[0].front===5);assert.ok(Math.abs(list[1].thick-.2)<.01);assert.equal(list[2].thick,null)
})
test('a shot that still has damage after five walls still meets later solid walls',()=>{
  const tri=[],quad=(a,b,c,d)=>tri.push(...a,...b,...c,...a,...c,...d),mat=[]
  const slab=(x,t,m)=>{const p=(i,j,k)=>[x+i*t,j*3,k*4-2];const n=tri.length/9;quad(p(0,0,0),p(0,0,1),p(0,1,1),p(0,1,0));quad(p(1,0,0),p(1,1,0),p(1,1,1),p(1,0,1));quad(p(0,1,0),p(0,1,1),p(1,1,1),p(1,1,0));quad(p(0,0,0),p(1,0,0),p(1,0,1),p(0,0,1));quad(p(0,0,0),p(0,1,0),p(1,1,0),p(1,0,0));quad(p(0,0,1),p(1,0,1),p(1,1,1),p(0,1,1));for(let i=n;i<tri.length/9;i++)mat.push(m)}
  for(let i=0;i<5;i++)slab(1+i*.4,.04,5)
  slab(4,3,1)
  const solid=new Solid(new Float32Array(tri),new Uint8Array(tri.length/9).fill(15),new Uint8Array(mat)),boards=crossings({solid},0,0,20,1,0,0,400,2.3)
  assert.equal(boards.length,6);assert.ok(boards.slice(0,5).every(c=>c.thick!==null));assert.equal(boards[5].thick,null)

  const t=district('de_nuke');arrange(t,fresh(t))
  const angle=.5781704266,list=crossings(t,118.06*20,82.29*20,15.04*20,Math.cos(angle),Math.sin(angle),0,1800,WALL_REACH)
  assert.ok(list.length>5,'only '+list.length+' walls')
  const w=GUNS.awp;let left=1,range=1800
  for(const c of list){
    const full=w.damage*w.falloff**(c.d/254),rest=c.thick===null?0:afterWall(w,full*left,c.thick,c.front,c.back)
    if(rest<1){range=c.d;break}
    left=rest/full
  }
  assert.ok(list[5].thick===null||range<1800)
  assert.ok(range<400&&range>list[4].d,'stopped at '+range)
})
test('doors swing, stop shots while shut, never crush anybody and stay with their match',()=>{
  for(const id of ['de_nuke','de_cache','de_inferno','de_vertigo'])for(const [n,d] of district(id).doors.entries()){
    const t=district(id),raid=fresh(t),through=()=>{arrange(t,raid);const c=Math.cos(d.yaw),s=Math.sin(d.yaw),x=d.c[0]+s*.6,z=d.c[2]+c*.6;return t.solid.ray(x,d.c[1],z,-s,0,-c,1.2,2)}
    assert.ok(through()<.7,id+' door '+n+' is not there')
    const p={x:(d.c[0]+Math.sin(d.yaw)*.9)*20,y:(d.c[2]+Math.cos(d.yaw)*.9)*20,elev:(d.c[1]-d.h[1])*20,air:0}
    assert.ok(turnDoor(t,raid,n,p));for(let i=0;i<60;i++)swingDoors(t,raid,[],1/30)
    assert.equal(Math.abs(raid.doors[n].f),1);assert.ok(through()>1.1,id+' door '+n+' still in the way')
    // Somebody in the doorway keeps it open.
    turnDoor(t,raid,n,p);for(let i=0;i<60;i++)swingDoors(t,raid,[{...p,x:d.c[0]*20,y:d.c[2]*20}],1/30);assert.notEqual(raid.doors[n].f,0)
    arrange(t,fresh(t));assert.ok(through()>0&&t.solid.extra.length===t.doors.length)
  }
})
test('windows let eyes through at once and bodies only after they break',()=>{
  let panes=0
  for(const id of ['de_inferno','de_nuke','de_cache','de_mirage']){
    const t=district(id),S=t.solid;arrange(t,fresh(t))
    for(let i=0;i<S.count;i++){const n=S.part[i];if(!n)continue;assert.ok(S.mask[i]&1&&S.mask[i]&2);assert.equal(!!(S.mask[i]&8),!t.things[n-1][0],id+' '+n)}
    for(const n of t.things.keys()){
      // Some faces sit flush against the frame, but one side at least is out in the open.
      const looks=[...S.part.keys()].filter(i=>S.part[i]===n+1).map(f=>{
        const v=[0,1,2].map(a=>(S.tri[f*9+a]+S.tri[f*9+3+a]+S.tri[f*9+6+a])/3),u=[0,1,2].map(a=>S.tri[f*9+3+a]-S.tri[f*9+a]),w=[0,1,2].map(a=>S.tri[f*9+6+a]-S.tri[f*9+a]),c=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=Math.hypot(...c),q=c.map(x=>x/l)
        return ()=>{S.ray(...v.map((x,a)=>x+q[a]*.1),...q.map(x=>-x),.15,1);return S.piece===n+1}
      })
      if(!looks.length)continue
      const open=looks.find(f=>f());assert.ok(open,id+' piece '+(n+1)+' cannot be touched');arrange(t,{...fresh(t),broken:[n+1]});assert.ok(!looks.some(f=>f()));arrange(t,fresh(t));panes++
    }
  }
  assert.ok(panes>40,'only '+panes)
})
function classic(n=10,extra={}){return createGame(roster(n),{...settings({modes:['fuse'],rules:'classic',map:'de_mirage',rounds:12,...extra}),seed:9})}
test('classic rules open the shop at once, without cards, dash or sonar',()=>{
  const s=classic()
  assert.equal(s.phase,'intro');assert.equal(s.classic,true);assert.equal(s.left,15)
  assert.ok(s.players.every(p=>p.money===800&&!p.augments.length&&!p.scan))
  const keys=Object.fromEntries(s.players.map(p=>[p.id,{deal:s.deal,ops:['ready']}]))
  run(s,25,keys);assert.equal(s.phase,'play');assert.equal(Math.ceil(s.left),115)
  const p=s.players[0],x=p.x,y=p.y;run(s,1,{p0:{dash:true,x:1}})
  assert.equal(p.dashing,0);assert.ok(Math.hypot(p.x-x,p.y-y)<6)
  assert.doesNotThrow(()=>JSON.stringify(snapshot(s,'p0')))
})
test('classic draws only the nine maps, the card game all twelve',()=>{
  assert.deepEqual(mapPool(true).sort(),NINE);assert.equal(mapPool(false).length,Object.keys(MAPS).length)
  for(let seed=1;seed<30;seed++)assert.ok(NINE.includes(createGame(roster(2),{modes:['fuse'],rules:'classic',map:'random',seed}).map))
  assert.ok(NINE.includes(pickMap({modes:['fuse'],rules:'classic',map:'deck'}).map))
  assert.equal(pickMap({modes:['fuse'],map:'deck'}).map,'deck')
  const relay={modes:['relay'],pool:['fuse'],map:'random'};assert.ok(MAPS[pickMap(relay).map])
  const plain={modes:['loot']};assert.equal(pickMap(plain),plain)
  assert.equal(settings({modes:['fuse'],rules:'classic'}).rules,'classic');assert.equal(settings({modes:['fuse'],rules:'x'}).rules,'hex')
})
test('round money follows the competitive configuration',()=>{
  const s=classic(4),T=s.players.filter(p=>p.team===s.raid.attacker),CT=s.players.filter(p=>p.team!==s.raid.attacker)
  const settle=(winner,reason,{planted=-1,dead=[]}={})=>{for(const p of s.players){p.money=0;p.dead=dead.includes(p)?1:0}s.raid.planted=planted;payRound(s,winner,reason);return [T[0].earned,CT[0].earned]}
  // The pistol loser gets 1900, guards share 50 for each fallen attacker.
  assert.deepEqual(settle(CT[0].team,'全歼攻方',{dead:T}),[1900,3350])
  assert.deepEqual(settle(CT[0].team,'拆除成功',{planted:0}),[2400+600,3500])
  assert.deepEqual(settle(T[0].team,'引爆成功',{planted:0}),[3500,1400])
  // One win takes one step off the ladder.
  assert.deepEqual(settle(CT[0].team,'全歼攻方',{dead:T}),[2400,3350])
  // Attackers alive at the whistle get nothing, the fallen do.
  T[0].dead=0;assert.deepEqual(settle(CT[0].team,'守住阵地',{dead:[T[1]]}),[0,3300]);assert.equal(T[1].earned,2900)
  assert.deepEqual([0,1,2,3,4,9].map(lossPay),[1400,1900,2400,2900,3400,3400])
  assert.equal(price(CT[0],'fire'),500);assert.equal(price(T[0],'fire'),400)
  assert.deepEqual(['ak','m4s','awp','famas','mp7','bizon'].map(id=>GUNS[id].cost),[2700,2900,4750,1950,1400,1300])
  assert.deepEqual(['xm','nova','mac','awp','zeus','knife'].map(id=>GUNS[id].reward),[600,900,600,100,100,1500])
})
test('the core hurts whoever stays, and a drop hurts too',()=>{
  const s=classic(4),[a]=s.players.filter(p=>p.team===s.raid.attacker),[b]=s.players.filter(p=>p.team!==s.raid.attacker)
  run(s,25,Object.fromEntries(s.players.map(p=>[p.id,{deal:s.deal,ops:['ready']}])))
  const z=s.raid.sites[0];s.raid.carrier=a.id
  Object.assign(a,{x:z.x,y:z.y,elev:z.elev,air:0});run(s,2);run(s,48,{[a.id]:{use:true}})
  // Halfway in: on one knee, half the code typed, and it shows to everybody.
  assert.equal(a.work,1);assert.ok(a.crouch===1&&a.done>.4&&a.done<.6&&typed(a.done)>=3);assert.equal(snapshot(s,b.id).players.find(p=>p.id===a.id).work,1)
  run(s,1);assert.equal(a.work,0);assert.equal(typed(0),0);assert.equal(typed(1),7)
  run(s,100,{[a.id]:{use:true}})
  assert.equal(s.raid.planted,0)
  Object.assign(b,district(s.map).spawns[0][0]);const far=b.hp
  s.raid.fuse=.02;run(s,1)
  assert.equal(s.raid.winner,a.team);assert.ok(a.dead&&!a.survived&&!a.guns[1]);assert.equal(b.hp,far)
  const g=classic(2,{map:'de_dust2'});run(g,25,Object.fromEntries(g.players.map(p=>[p.id,{deal:g.deal,ops:['ready']}])))
  const p=g.players.find(p=>p.team===g.raid.attacker);p.air=170;run(g,60);assert.equal(p.air,0);assert.ok(p.hp<p.maxHp&&p.hp>0,'hp '+p.hp)
})
test('ten computer players finish a classic match on every map with money, kills and plants',()=>{
  for(const id of NINE){
    const s=createGame(roster(10,true),{modes:['fuse'],rules:'classic',map:id,rounds:12,seed:404}),cash=new Set();let i=0
    for(;i<150000&&s.phase!=='result';i++){
      step(s,{},1/30)
      if(s.phase==='play'&&i%30===0)for(const p of s.players){
        assert.ok([p.x,p.y,p.elev,p.air,p.hp].every(Number.isFinite)&&p.elev>-20,id)
        cash.add(p.money)
      }
    }
    assert.equal(s.phase,'result',id);assert.ok(Math.max(...s.raid.teams)>=7)
    assert.ok(s.players.reduce((n,p)=>n+p.plants,0)>0,id+' nobody planted');assert.ok(s.players.reduce((n,p)=>n+p.kills,0)>25,id);assert.ok(cash.size>20)
  }
})

test('standalone maps use sibling packets even over HTTP and the hosted build keeps its fallback',async t=>{
  const server=[],files=[],events=new EventTarget()
  let offline=true,ok=true
  const env={
    location:{protocol:'http:'},
    document:{
      body:{hasAttribute:key=>offline&&key==='data-standalone'},
      createElement:()=>({remove(){}}),
      head:{append(tag){
        files.push(tag.src)
        events.dispatchEvent(Object.assign(new Event('ready'),{detail:['deck','local']}))
      }}
    },
    fetch:async url=>{server.push(url);return {ok,json:async()=>['deck','hosted']}},
    addEventListener:events.addEventListener.bind(events),
    removeEventListener:events.removeEventListener.bind(events)
  }
  for(const [name,value] of Object.entries(env)){
    const old=Object.getOwnPropertyDescriptor(globalThis,name)
    Object.defineProperty(globalThis,name,{value,configurable:true})
    t.after(()=>old?Object.defineProperty(globalThis,name,old):delete globalThis[name])
  }
  for(const file of ['deck-solid','deck'])assert.equal((await packet(file,'ready','deck'))[1],'local')
  assert.deepEqual(server,[])
  assert.deepEqual(files,['fuse-maps/deck-solid.js','fuse-maps/deck.js'])
  offline=false
  assert.equal((await packet('deck','ready','deck'))[1],'hosted')
  assert.deepEqual(server,['/__cursor/assets/fuse-maps/deck.json'])
  ok=false
  assert.equal((await packet('deck','ready','deck'))[1],'local')
  assert.equal(files.length,3)
})
