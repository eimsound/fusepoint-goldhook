// Base of all seven arenas: static scenery in one mesh, a baked ground, dynamic
// props in `live`, and shared onlookers. Subclasses fill in the hooks below.
import * as THREE from '../../vendor/three.js'
import {release} from '../kit/engine.js'
import {Sculpt,uber,place,commit,seeded,clock,box,rod,ball} from './sculpt.js'
import {Ground} from './ground.js'
import {Decal,Beam} from './decals.js'
import {folk,lanternLine} from './pieces.js'
import {S,mx,mz,near,mix,clamp} from './actors.js'
export {S,mx,mz,near,mix,clamp}
// Tilted diorama view: fog begins behind the pitch so rules stay crisp.
const mood=o=>({hills:'#231c48',cloud:.45,rim:'#9db4ff',rimPower:.7,top:'#0b1533',mid:'#2b3b68',low:'#7a4f63',fog:'#243155',near:56,far:92,sun:'#ffe2bd',sunPower:2.3,sunAt:[-15,27,13],sky:'#8fa9ea',ground:'#6a4034',fill:1.05,exposure:1.12,...o})
export {mood}
const COATS=['#d8432f','#3f74b5','#e0a02c','#7c4fc0','#4f8a4a','#d8467f','#5b6470','#c98f3c']
export class Arena{
  constructor(ctx,s){
    Object.assign(this,ctx);this.root=new THREE.Group();this.live=new THREE.Group();this.root.add(this.live);this.stage.scene.add(this.root)
    this.rich=this.stage.quality!=='low';this.rng=seeded(s.round*97+13);this.decals=[];this.cheer=0;this.mats=[]
    this.stage.setMood(this.constructor.mood);if(this.stage.sky?.material.uniforms?.stars)this.stage.sky.material.uniforms.stars.value=this.constructor.stars??1
    const b=new Sculpt();this.scenery(b,s);this.front(b)
    this.solid=this.material({ao:1});this.root.add(b.mesh(this.solid))
    const glsl=this.constructor.ground;this.ground=new Ground(this.stage,typeof glsl==='function'?glsl(s):glsl,b.lights,{warm:this.constructor.warm,drop:this.constructor.drop});this.root.add(this.ground.group)
    this.paint=this.material();this.build(s)
  }
  // Phones held upright see past the near edge, so more relatives watch from there.
  front(b){
    const {deck}=this.constructor;if(deck)b.add(box(33,.5,6.4),'plank',0,-.26,14.4,{c:deck,snow:.35}).add(box(33,5,.4),'beam',0,-3,17.4,{c:'#4a2c1c'})
    for(const x of [-15,-7.5,0,7.5,15])b.add(rod(.08,.11,3.3,8),'red',x,1.65,14.9).add(ball(.15,8),'gold',x,3.36,14.9)
    for(const x of [-15,-7.5,0,7.5])lanternLine(b,[x,3.2,14.9],[x+7.5,3.2,14.9],5,{sag:.6,s:.56,light:2.2})
    this.near=[];for(let i=0;i<34;i++){const row=i%2;this.near.push([(i-16.5)*.88,12.3+row*1.05+(this.rng()-.5)*.3,Math.PI+(this.rng()-.5)*.5])}
  }
  // Camera target between a player and what matters, never losing the player.
  lean(p,t,wide){const a=this.actors.pos(p.id);return a&&t?{x:a.x+clamp((t.x-a.x)*.5,-wide*.3,wide*.3),z:a.z+clamp((t.z-a.z)*.4,-3.4,3.4)}:null}
  scenery(){} build(){} update(){} event(){} targets(){return []}
  material(o){const m=uber(o);this.mats.push(m);return m}
  decal(size,body,o){const d=new Decal(this.live,size,body,o);this.decals.push(d);return d}
  beam(color,h){const d=new Beam(this.live,color,h);this.decals.push(d);return d}
  // spots: [x, z, heading]. Heading 0 faces the camera.
  crowd(spots){
    const list=this.rich?spots:spots.filter((_,i)=>i%2===0);if(!list.length)return
    const b=new Sculpt();folk(b);this.fans=this.material({crowd:true});const m=b.instanced(this.fans,list.length,{cast:this.stage.quality==='high'})
    const fill=(m,list)=>{list.forEach(([x,z,a=0,y=0],i)=>place(m,i,x,y,z,{ry:a,s:.95+this.rng()*.3,c:COATS[(i*5+(i>>2))%COATS.length]}));commit(m,list.length);this.root.add(m)}
    fill(m,list);this.back=new THREE.InstancedMesh(m.geometry,this.fans,this.near.length);this.back.frustumCulled=false;this.back.setColorAt(0,new THREE.Color());fill(this.back,this.near)
  }
  tick(dt){this.cheer=Math.max(0,this.cheer-dt*.7);if(this.back)this.back.visible=this.stage.h>this.stage.w
    if(this.fans)this.fans.userData.u.uHop.value=.05+.3*Math.min(1,this.cheer)}
  // Pool of identical decals for lists such as warning circles.
  pool(key,n,make){const a=this[key]??=[];while(a.length<n)a.push(make());for(let i=n;i<a.length;i++)a[i].hide();return a}
  dispose(){
    for(const d of this.decals)d.free();this.ground.dispose();release(this.root)
    for(const m of this.mats)m.dispose()
  }
}
// Flat glyphs on one canvas texture, for signs and plaques.
export class Signs{
  constructor(words,{color='#ffe39a',back=null,size=128}={}){
    const n=Math.ceil(Math.sqrt(words.length)),cv=document.createElement('canvas');cv.width=cv.height=n*size
    const c=cv.getContext('2d');c.textAlign='center';c.textBaseline='middle'
    words.forEach((w,i)=>{
      const x=(i%n+.5)*size,y=((i/n|0)+.5)*size;if(back){c.fillStyle=back;c.fillRect(x-size/2,y-size/2,size,size)}
      c.font=`900 ${size*Math.min(.78,.94/w.length)}px "STKaiti","KaiTi","Kaiti SC","PingFang SC","Microsoft YaHei",serif`;c.fillStyle=color;c.fillText(w,x,y+size*.04)
    })
    this.map=new THREE.CanvasTexture(cv);this.map.colorSpace=THREE.SRGBColorSpace;this.map.anisotropy=4;this.n=n;this.words=words
    this.mat=new THREE.MeshBasicMaterial({map:this.map,transparent:!back,side:THREE.DoubleSide,alphaTest:back?0:.08});this.quads=[]
  }
  put(word,x,y,z,w,{rx=0,ry=0,rz=0,h=w}={}){
    const i=Math.max(0,this.words.indexOf(word)),n=this.n,g=new THREE.PlaneGeometry(w,h),uv=g.attributes.uv
    for(let k=0;k<4;k++)uv.setXY(k,(i%n+uv.getX(k))/n,1-((i/n|0)+1-uv.getY(k))/n)
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')));g.translate(x,y,z);this.quads.push(g);return this
  }
  mesh(bright=1.5){const g=THREE.BufferGeometryUtils.mergeGeometries(this.quads);this.mat.color.setScalar(bright);return new THREE.Mesh(g,this.mat)}
}
// A waving banner. `raise` slides it up its pole, colours fade when owners change.
export class Banner{
  constructor(parent,w,h,{color='#c0b8ae',x=0,y=0,z=0,ry=0}={}){
    this.u={T:clock,uC:{value:new THREE.Color(color)},uP:{value:Math.random()*9}};this.want=new THREE.Color(color)
    const g=new THREE.PlaneGeometry(w,h,10,8).translate(w/2,0,0),m=new THREE.MeshStandardMaterial({side:THREE.DoubleSide,roughness:.85})
    m.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,this.u)
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float T,uP;varying vec2 vF;varying float vS;')
        .replace('#include <begin_vertex>',`vec3 transformed=position;float k=position.x/${w.toFixed(2)};float a=position.x*2.6-T*5.+uP+position.y*.8;transformed.z+=sin(a)*.24*k;transformed.y-=k*k*.16;vS=cos(a)*k;vF=vec2(k,position.y/${h.toFixed(2)}+.5);`)
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uC;varying vec2 vF;varying float vS;')
        .replace('#include <color_fragment>',`vec2 e=min(vF,1.-vF);float trim=step(min(e.x*${(w/h).toFixed(2)},e.y),.055);float star=step(length((vF-.5)*vec2(${(w/h).toFixed(2)},1.)),.27)-step(length((vF-.5)*vec2(${(w/h).toFixed(2)},1.)),.21);
          diffuseColor.rgb=mix(uC,vec3(1.,.7,.2),max(trim,star))*(1.+vS*.32);`)
        .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=diffuseColor.rgb*.22;')
    }
    m.customProgramCacheKey=()=>'banner'+w+h
    this.mesh=new THREE.Mesh(g,m);this.mesh.position.set(x,y,z);this.mesh.rotation.y=ry;this.mesh.castShadow=true;parent.add(this.mesh)
  }
  tint(c,dt){this.want.set(c);this.u.uC.value.lerp(this.want,near(6,dt))}
}
