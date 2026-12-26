// World-space rule geometry. The edge is always the tested distance, including
// while a timer is running. The keyline is in pixels, so a distant hazard and a
// nearby one still read as the same action. No light, bloom or texture needed.
import * as THREE from '../../vendor/three.js'
import {uploadUsed} from '../kit/buffer.js'

export const HAZARD='#ff6842',ACTION='#ffce66',READY='#78efce',AIM='#fff3c6',BLOCKED='#c1c5d3'
export const EDGE_PAD=.16
const styles={range:0,target:1,charge:2,warn:3,live:4,impact:5,arrow:6,route:7}
const sat=x=>Math.max(0,Math.min(1,x))
const vertex=`
  attribute vec3 origin, hue;
  attribute vec4 axes, cue;
  attribute vec4 profile;
  #ifdef COVER_COUNT
    uniform vec2 platform;
    varying vec4 ray;
    flat varying vec2 direction;
  #endif
  #ifdef SURFACE_GRID
    uniform highp sampler2D surfaceMap;
    varying vec2 ground;
  #endif
  uniform float xScale;
  varying vec2 p, halfSize;
  varying vec4 section;
  varying vec4 signal;
  varying vec3 ink;
  void main(){
    ink=hue;signal=cue;section=profile;halfSize=axes.xy;
    // Leave room for the dark outline outside the measured area.
    p=position.xy*(halfSize+${EDGE_PAD});
    vec2 shift=mat2(axes.z,axes.w,-axes.w,axes.z)*p;
    vec3 pt=origin+(profile.w<0.?vec3(shift.x,-shift.y,0.):vec3(shift.x,0.,shift.y));
    #ifdef ROOF_SLOPE
      pt.y-=ROOF_SLOPE*(abs(pt.x)-abs(origin.x));
    #endif
    #ifdef COVER_COUNT
      pt.y+=step(max(abs(pt.x),abs(pt.z)),platform.x)*platform.y;
      ray=vec4(origin.xz,shift);direction=axes.zw;
    #endif
    #ifdef SURFACE_GRID
      // Surface samples live in a separate row block per instance. xy maps
      // directly to the vertices, with no filtering between floors.
      ivec2 cell=ivec2(round((position.xy*.5+.5)*float(SURFACE_GRID)));
      cell.y+=gl_InstanceID*(SURFACE_GRID+1);
      vec3 height=texelFetch(surfaceMap,cell,0).xyz;
      pt.y+=height.x;ground=height.yz;
    #endif
    pt.x*=xScale;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(pt,1.);
  }`
const fragment=`
  varying vec2 p, halfSize;
  varying vec4 section;
  varying vec4 signal;
  varying vec3 ink;
  #ifdef COVER_COUNT
    varying vec4 ray;
    flat varying vec2 direction;
    uniform int coverCount;
    uniform vec4 walls[COVER_COUNT];
    // Slab intersection mirrors the shelter rule. A wave only shelters
    // someone close to the first obstacle, unlike a roar.
    bool sheltered(){
      vec2 start=ray.xy,delta=ray.zw;
      #ifdef BARRIERS
        // Capsule attacks test visibility from the closest point on the path.
        if(floor(signal.w+.5)==2.){
          vec2 off=direction*clamp(p.x,-section.x,section.x);
          start+=off;delta-=off;
        }
        float first=1.,skip=0.;
      #else
        if(length(delta)<1.1)return false;
        float first=.98,skip=.02;
      #endif
      vec2 inv=1./(mix(vec2(-1.),vec2(1.),step(vec2(0.),delta))*max(abs(delta),vec2(.000001)));
      vec2 wall=vec2(0.);
      for(int i=0;i<COVER_COUNT;i++){
        if(i>=coverCount)break;
        vec4 box=walls[i];vec2 mid=box.xy-start;
        vec2 l=mid*inv-box.zw*abs(inv),h=mid*inv+box.zw*abs(inv);
        float t=max(l.x,l.y);
        if(t>skip&&t<first&&t<=min(h.x,h.y)){first=t;wall=mid;}
      }
      #ifdef BARRIERS
        return first<1.;
      #else
        return first<.98&&(section.w<1.5||length(delta-wall)<section.w);
      #endif
    }
  #endif
  #ifdef SURFACE_GRID
    varying vec2 ground;
  #endif
  const vec3 paper=vec3(1.,.90,.64), dark=vec3(.018,.015,.027);
  float stroke(float d,float halfWidth){return 1.-smoothstep(halfWidth-.6,halfWidth+.6,abs(d));}
  void main(){
    float kind=signal.x, k=signal.y, a=signal.z, shape=floor(signal.w+.5);
    float radius=halfSize.x;
    vec2 extent=abs(p)-halfSize;
    float d=length(p)-radius;
    #ifdef SURFACE_GRID
      if(ground.x<.5)discard;
      d=length(vec3(p,ground.y))-radius;
    #endif
    if(shape==1.)d=max(extent.x,extent.y);
    if(shape==2.)d=length(vec2(max(abs(p.x)-section.x,0.),p.y))-halfSize.y;
    if(shape==3.)d=min(max(d,dot(vec2(p.x,abs(p.y)),section.xy)),length(p)-section.z);
    if(shape==4.)d=max(d,section.x-length(p));
    if(shape==5.)d=max(d,section.x-p.x);
    // One end at the tail, one at the actual tip. The taper shows direction
    // even when a head is briefly occluded by a model.
    float u=(p.x+radius)/(2.*radius), w=halfSize.y, tip=radius-p.x;
    if(kind>=6.){
      float head=min(radius*.84,w*1.9);
      float neck=w*(.16+.28*u);
      float wing=w*tip/head;
      d=max(extent.x,abs(p.y)-neck);
      d=min(d,max(max(abs(p.y)-wing,tip-head),-tip));
    }
    float aa=clamp(fwidth(d),.003,.18);
    float sd=d/aa;
    if(sd>3.4)discard;
    #ifdef COVER_COUNT
      if(section.w>0.&&sheltered())discard;
    #endif
    float phase=fract(atan(p.x,-p.y+.00001)*.15915494+1.);
    float dash=step(.27,fract(phase*12.+.13));
    float four=abs(fract(phase*4.+.5)-.5);
    float inside=1.-smoothstep(-1.,.25,sd);
    float cover=0.,key=0.,fill=0.;
    vec3 face=ink, wash=ink;
    if(kind<.5){
      // Reach / prediction. Broken hairline, no filled danger area.
      cover=stroke(sd,.97)*dash;key=stroke(sd,2.06)*dash;
    }else if(kind<1.5){
      float corner=shape==1.?step(-min(halfSize.x,halfSize.y)*.42,min(extent.x,extent.y)):step(.21,four);
      cover=stroke(sd,1.31)*corner;key=stroke(sd,2.58)*corner;
      fill=inside*.075;
    }else if(kind<2.5){
      float done=1.-step(k,phase);
      cover=stroke(sd,.83+done*.43)*(.28+.72*done);
      key=stroke(sd,1.98+done*.48)*(.63+.37*done);
      fill=inside*(.032+.069*k);
      if(k>=.999)face=mix(ink,paper,.15);
    }else if(kind<4.5){
      // A fixed striped footprint and a clockwise rim. Four inward teeth
      // and a solid seam replace the ticking rim on activation.
      float hot=step(3.5,kind),lit=max(hot,1.-step(k,phase));
      float v=(p.x+p.y)*1.41;
      float stripe=(1.-smoothstep(.072,.15,abs(fract(v)-.5)))*(1.-smoothstep(.22,.65,fwidth(v)));
      // Alternate dark paint and bright hatching, not two opacities of
      // the same colour. The marks remain legible on snow and grey stone.
      wash=mix(dark,ink,.23+.69*stripe);
      fill=inside*(.26+.085*stripe+.112*k);
      float notch=sd+2.+(2.+lit+5.*hot)*max(0.,1.-four*10.);
      float tooth=step(sd,-1.)*smoothstep(-.5,.55,notch);
      cover=max(tooth,stroke(sd,1.38+.58*lit+.28*hot));
      key=max(step(sd,-1.)*smoothstep(-1.72,-.65,notch),stroke(sd,2.65+.64*lit+.29*hot));
      // Even without hue, the inset seam separates an active hazard
      // from the last instant of its countdown.
      cover=max(cover,hot*stroke(sd+5.35,.84));
      key=max(key,hot*stroke(sd+5.35,1.65));
      face=mix(ink,paper,max(.72*lit,.61*tooth));
    }else if(kind<5.5){
      // Contact. Brief segmented imprint, no second expanding blast.
      cover=stroke(sd+1.,1.6-1.1*k)*mix(1.,dash,k);
      key=stroke(sd+1.,2.8-1.7*k);
      face=mix(ink,paper,(1.-k)*(1.-k));
      fill=inside*.29*(1.-k);
    }else{
      float dashed=kind>6.5?step(.26,fract(u*ceil(radius*2.2))):1.;
      float tail=mix(.23,1.,clamp(u,0.,1.))*max(dashed,step(.7,u));
      cover=inside*tail;key=(1.-smoothstep(.5,1.8,sd))*tail;
      face=mix(ink,paper,.5*smoothstep(.76,1.,u));
    }
    float alpha=max(fill,max(cover,key*.86));
    if(alpha*a<.008)discard;
    vec3 c=mix(wash,dark,min(1.,key/max(.001,alpha)));
    gl_FragColor=vec4(mix(c,face,cover/max(alpha,.001)),a*alpha);
    #include <colorspace_fragment>
  }`

export class Telegraphs{
  constructor(parent,capacity=96,terrain=null){
    this.capacity=capacity
    const g=this.geometry=new THREE.InstancedBufferGeometry()
    // Most levels are flat. Subdivide only where a raised platform can
    // otherwise obscure an attack crossing its rim.
    this.surface=terrain?.surface
    const grid=this.surface?this.surface.grid:terrain?.slope?12:terrain?.platform?.y?32:1,plane=new THREE.PlaneGeometry(2,2,grid,grid)
    g.setAttribute('position',plane.attributes.position)
    const index=plane.index.array
    for(let i=0;i<index.length;i+=3){const j=index[i];index[i]=index[i+1];index[i+1]=j}
    g.setIndex(plane.index)
    for(const [key,n] of Object.entries({origin:3,hue:3,axes:4,cue:4,profile:4})){
      g.setAttribute(key,new THREE.InstancedBufferAttribute(new Float32Array(capacity*n),n).setUsage(THREE.DynamicDrawUsage))
    }
    this.buffers=Object.values(g.attributes).filter(a=>a.isInstancedBufferAttribute)
    this.scale={value:1};this.color=new THREE.Color()
    const material=new THREE.ShaderMaterial({uniforms:{xScale:this.scale},vertexShader:vertex,fragmentShader:fragment,
      transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
    if(this.surface){
      material.defines.SURFACE_GRID=grid
      material.uniforms.surfaceMap={value:this.surface.texture}
    }
    if(terrain?.slope)material.defines.ROOF_SLOPE=terrain.slope
    if(terrain?.max){
      const {max,platform}=terrain
      material.defines.COVER_COUNT=max
      if(terrain.barriers)material.defines.BARRIERS=1
      this.walls=Array.from({length:max},()=>new THREE.Vector4())
      Object.assign(material.uniforms,{walls:{value:this.walls},coverCount:{value:0},platform:{value:platform}})
    }
    this.mesh=new THREE.Mesh(g,material)
    this.mesh.name='Gameplay / boundaries'
    this.mesh.frustumCulled=false;this.mesh.renderOrder=6
    parent.add(this.mesh);this.pulses=[];this.clear()
  }
  cover(solids,enabled){
    let i=0
    for(const o of solids)if(enabled(o)&&i<this.walls.length)this.walls[i++].set(o.x,o.z,o.w/2,o.d/2)
    this.mesh.material.uniforms.coverCount.value=i
  }
  clear(){this.pulses.length=0;this.begin();this.end(0)}
  begin(xScale=1){this.n=0;this.scale.value=xScale}
  // Absolute height: animated props can be elevated without lifting a floor cue.
  put(q,r,depth,shape,{style='range',color=ACTION,y=.079,angle=0,progress=1,alpha=1,core=0,cover=0,upright=false,surface}={},m=0,n=0){
    if(!(r>0&&depth>0&&alpha>0)||this.n>=this.capacity)return
    const i=this.n++,v=this.geometry.attributes,c=this.color.set(color)
    v.origin.setXYZ(i,q.x,y,q.z)
    v.axes.setXYZW(i,r,depth,Math.cos(angle),Math.sin(angle))
    v.hue.setXYZ(i,c.r,c.g,c.b)
    v.cue.setXYZW(i,styles[style],sat(progress),sat(alpha),shape)
    v.profile.setXYZW(i,m,n,core,upright?-1:cover)
    this.surface?.write(i,v,surface)
  }
  disc(q,r,opt){this.put(q,r,r,0,opt)}
  band(q,inner,outer,opt){this.put(q,outer,outer,4,opt,Math.max(0,inner))}
  box(q,halfWidth,halfDepth,opt){this.put(q,halfWidth,halfDepth,1,opt)}
  sector(q,r,angle,halfAngle,opt){
    this.put(q,r,r,3,{...opt,angle},-Math.sin(halfAngle),Math.cos(halfAngle))
  }
  cap(q,r,angle,offset,opt){this.put(q,r,r,5,{...opt,angle},offset)}
  lane(a,b,r,opt){
    const x=b.x-a.x,z=b.z-a.z,len=Math.hypot(x,z)/2
    this.put({x:a.x+x/2,z:a.z+z/2},len+r,r,2,{...opt,angle:Math.atan2(z,x)},len)
  }
  arrow(a,b,{width=.19,style='arrow',...opt}={}){
    const x=b.x-a.x,z=b.z-a.z,len=Math.hypot(x,z)
    if(len<.08)return
    this.put({x:a.x+x/2,z:a.z+z/2},len/2,Math.min(width,len*.36),1,{style,...opt,angle:Math.atan2(z,x)})
  }
  // Only real contacts may enqueue an imprint. Never derive one by expiring a
  // preview: warnings can be cancelled, a pass intercepted or a target missed.
  impact(q,r,{age=0,life=.24,color=ACTION,alpha=1,y=.086,depth,angle=0,halfAngle,core,cover,upright,end,surface}={}){
    if(age>=life||age<0)return
    if(this.pulses.length>=24)this.pulses.shift()
    this.pulses.push({x:q.x,z:q.z,r,depth,color,alpha,y,angle,age,life,halfAngle,core,cover,upright,end,surface})
  }
  end(dt){
    let count=0
    for(const h of this.pulses){
      const progress=h.age/h.life
      if(progress>=1)continue
      const opt={style:'impact',y:h.y,angle:h.angle,surface:h.surface,core:h.core,cover:h.cover,upright:h.upright,color:h.color,progress,alpha:h.alpha*(1-progress)**1.45}
      if(h.end)this.lane(h,h.end,h.r,opt)
      else if(h.halfAngle)this.sector(h,h.r,h.angle,h.halfAngle,opt)
      else if(h.depth)this.box(h,h.r,h.depth,opt)
      else this.disc(h,h.r,opt)
      h.age+=dt
      if(h.age<h.life)this.pulses[count++]=h
    }
    this.pulses.length=count
    this.geometry.instanceCount=this.n;this.mesh.visible=this.n>0
    if(this.n)for(const buffer of this.buffers)uploadUsed(buffer,this.n)
  }
  dispose(){this.surface?.texture.dispose();this.mesh.removeFromParent();this.mesh.material.dispose();this.geometry.dispose()}
}
