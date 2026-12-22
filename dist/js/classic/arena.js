// Each round shares the cast, spectator batches and lens. Modes own their live props.
import * as THREE from '../../vendor/three.js'
import {release} from '../kit/engine.js'
import {place,commit,seeded,clock,surface} from './sculpt.js'
import {Ground} from './ground.js'
import {Decal,Beam} from './decals.js'
import {arrange} from './pieces.js'
import {relative,costume,RELATIVES} from '../kit/relatives.js'
import {pixels} from '../kit/library.js'
import {S,mx,mz,near,mix,clamp} from './actors.js'
export {S,mx,mz,near,mix,clamp}
// Tilted diorama view: fog begins behind the pitch so rules stay crisp.
const mood=o=>({hills:'#231c48',cloud:.45,rim:'#9db4ff',rimPower:.7,top:'#0b1533',mid:'#2b3b68',low:'#7a4f63',fog:'#243155',near:56,far:92,sun:'#ffe2bd',sunPower:2.3,sunAt:[-15,27,13],sky:'#8fa9ea',ground:'#6a4034',fill:1.05,exposure:1.12,...o})
export {mood}
export class Arena{
  constructor(ctx,s){
    Object.assign(this,ctx);this.root=new THREE.Group();this.live=new THREE.Group();this.root.add(this.live);this.stage.scene.add(this.root)
    this.rich=this.stage.quality!=='low';this.rng=seeded(s.round*97+13);this.decals=[];this.cheer=0;this.mats=[];this.fanOffset=(s.round*3)%RELATIVES
    if(this.stage.mood!==this.constructor.mood)this.stage.setMood(this.constructor.mood)
    else this.stage.fresh=true
    if(this.stage.sky?.material.uniforms?.stars)this.stage.sky.material.uniforms.stars.value=this.constructor.stars??1
    const lights=arrange(this,s),{ground,groundUniforms,warm,drop}=this.constructor
    this.ground=new Ground(this.stage,ground,lights,{warm,drop,uniforms:groundUniforms?.(s)})
    this.root.add(this.ground.group)
    this.build(s)
  }
  // Camera target between a player and what matters, never losing the player.
  lean(p,t,wide){const a=this.actors.pos(p.id);return a&&t?{x:a.x+clamp((t.x-a.x)*.5,-wide*.3,wide*.3),z:a.z+clamp((t.z-a.z)*.4,-3.4,3.4)}:null}
  build(){} update(){} event(){} targets(){return []}
  decal(size,body,o){const d=new Decal(this.live,size,body,o);this.decals.push(d);return d}
  beam(color,h){const d=new Beam(this.live,color,h);this.decals.push(d);return d}
  // One draw per costume. Only the roots hop, so spectators need no individual rigs.
  crowd(spots){
    const groups=new Map()
    for(const [i,[x,z,a=0,y=0]] of spots.entries()){
      if(!this.rich&&i%2)continue
      const skin=(i+this.fanOffset)%RELATIVES
      if(!groups.has(skin))groups.set(skin,[])
      groups.get(skin).push({x,y,z,ry:a-Math.PI/2,s:.62+.105*this.rng(),beat:this.rng()*6.283})
    }
    this.fans=[]
    for(const [skin,list] of groups){
      const m=costume(skin);m.userData.shared=true;this.mats.push(m)
      const mesh=new THREE.InstancedMesh(relative(skin),m,list.length)
      mesh.name='Cast / '+skin;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      mesh.castShadow=this.stage.quality==='high'
      this.fans.push({mesh,list});this.root.add(mesh)
    }
  }
  tick(dt){
    this.cheer=Math.max(0,this.cheer-dt*.7)
    // The background crowd moves only a few centimetres between cheers.
    if(!this.cheer&&clock.value<this.nextHop)return
    this.nextHop=clock.value+1/30
    const height=.032+.38*Math.min(1,this.cheer)
    for(const {mesh,list} of this.fans){
      for(const [i,p] of list.entries()){
        const hop=height*Math.max(0,Math.sin(clock.value*8+p.beat))
        place(mesh,i,p.x,p.y+hop,p.z,p)
      }
      commit(mesh,list.length)
      if(!mesh.boundingSphere){mesh.computeBoundingSphere();mesh.boundingSphere.radius+=.5}
    }
  }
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
    this.map=pixels(new THREE.CanvasTexture(cv));this.n=n;this.words=words
    this.mat=new THREE.MeshBasicMaterial({map:this.map,transparent:!back,side:THREE.DoubleSide,alphaTest:back?0:.08});this.quads=[]
  }
  put(word,x,y,z,w,{rx=0,ry=0,rz=0,h=w}={}){
    const i=Math.max(0,this.words.indexOf(word)),n=this.n,g=surface('slate',w,h),uv=g.attributes.uv
    for(let k=0;k<4;k++)uv.setXY(k,(i%n+uv.getX(k))/n,1-((i/n|0)+1-uv.getY(k))/n)
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')));g.translate(x,y,z);this.quads.push(g);return this
  }
  mesh(bright=1.5){const g=THREE.BufferGeometryUtils.mergeGeometries(this.quads);this.mat.color.setScalar(bright);return new THREE.Mesh(g,this.mat)}
}
// A waving banner. `raise` slides it up its pole, colours fade when owners change.
export class Banner{
  constructor(parent,w,h,{color='#c0b8ae',x=0,y=0,z=0,ry=0}={}){
    this.u={T:clock,uC:{value:new THREE.Color(color)},uP:{value:Math.random()*9}};this.want=new THREE.Color(color)
    const g=surface('banner',w,h),m=new THREE.MeshStandardMaterial({side:THREE.DoubleSide,roughness:.85})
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
