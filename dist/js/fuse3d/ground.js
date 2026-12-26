// Wet concrete apron: slabs, cracks, tyre marks, painted lanes, firecracker
// litter, puddles with rain rings, and a blurred planar reflection.
import * as THREE from '../../vendor/three.js'
import {HASH,SKY,LIGHTS,AFTER} from './surface.js'
import {SIZE,spotsFor} from './yard.js'
import {sign} from './signs.js'

const LAMPS=`
vec3 lampAt(vec3 w,vec3 n,out float open){vec2 u=(w.xz-uArea.xy)/uArea.zw;vec4 t=texture2D(uLamp,u);open=t.a;return t.rgb*4.*uLampPower;}`
const uvOf=k=>{const [a,b,c,d]=sign(k);return new THREE.Vector4(a,d,c-a,b-d)}
export function createGround(shared,signs){
  const g=new THREE.PlaneGeometry(SIZE[0]+16,SIZE[1]+16,1,1).rotateX(-Math.PI/2).translate(SIZE[0]/2,0,SIZE[1]/2)
  const own={uMirror:{value:null},uMirrorOn:{value:0},uMirrorM:{value:new THREE.Matrix4()},uSigns:{value:signs},uFog:{value:1},
    uSpots:{value:spotsFor(shared.mapId?.value).map(s=>new THREE.Vector3(s.x,s.z,s.r))},uPlant:{value:[new THREE.Vector4(),new THREE.Vector4()]},uCells:{value:[uvOf('A'),uvOf('B'),uvOf('arrow')]}}
  const m=new THREE.MeshStandardMaterial({color:'#fff',roughness:1,metalness:0})
  m.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,shared,own)
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;varying vec4 vM;uniform mat4 uMirrorM;')
      .replace('#include <fog_vertex>','#include <fog_vertex>\nvec4 wq=modelMatrix*vec4(transformed,1.);vW=wq.xyz;vM=uMirrorM*wq;')
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 vW;varying vec4 vM;uniform sampler2D uGrit,uRust,uNoise,uBump,uLamp,uMirror,uSigns;uniform float uDistrict;uniform vec3 uSun,uSpots[2];
      uniform vec4 uArea,uAlarm,uBlast,uPlant[2],uCells[3];uniform float uTime,uWet,uFog,uMirrorOn,uLampPower;float openS=1.;
      ${HASH}${SKY}${LAMPS}
      vec2 rings(vec2 p,float rate){vec2 i=floor(p),f=fract(p)-.5;vec2 k=hs2(i);float t=fract(uTime*rate+k.x*7.),r=t*.42;
        vec2 c=f-(k-.5)*.45;float d=length(c);return c/max(d,.01)*sin((d-r)*75.)*smoothstep(.05,0.,abs(d-r))*(1.-t);}
      float stripe(float x,float w){float a=fwidth(x)*.75+.004;return 1.-smoothstep(w-a,w+a,abs(x));}
      float glyph(vec2 q,vec4 c){if(abs(q.x)>=.49||abs(q.y)>=.49)return 0.;return texture2D(uSigns,c.xy+(q+.5)*c.zw).a;}`)
      .replace('#include <color_fragment>',`
        vec2 g=vW.xz;float far=length(vViewPosition);
        vec4 ga=texture2D(uGrit,g*.24),gb=texture2D(uGrit,g.yx*.083+.37),mac=texture2D(uNoise,g*.031),mid=texture2D(uNoise,g*.11+.2);
        vec4 bp=texture2D(uBump,g*.24)*2.-1.;
        vec2 slab=g/vec2(5.,4.5),sf=abs(fract(slab)-.5);float tone=hs(floor(slab)+3.);
        float seam=max(smoothstep(.494,.4985,sf.x),smoothstep(.4925,.4982,sf.y));
        vec3 base=mix(vec3(.06,.066,.072),vec3(.19,.188,.18),ga.r*.65+gb.r*.45);base*=.78+.36*tone;base*=.8+.4*mac.g;
        if(uDistrict>.5){
          vec2 brick=vec2(g.x+mod(floor(g.y*1.6),2.)*.55,g.y*1.6);
          vec2 edgeUV=abs(fract(brick)-.5);
          base*=uDistrict>1.5?vec3(2.6,1.6,1.4):vec3(4.3,2.7,1.4);
          base*=1.-.22*smoothstep(.44,.5,max(edgeUV.x,edgeUV.y));
        }
        base*=1.-.24*ga.b;base*=1.-.42*gb.b;base*=1.-.7*seam;
        float oil=smoothstep(.6,.74,mid.g)*smoothstep(.5,.6,mac.r);base*=1.-.6*oil;
        float tyre=smoothstep(.56,.7,texture2D(uNoise,vec2(g.x*.012,g.y*.33)).a)*smoothstep(3.6,2.6,abs(abs(g.y-18.)-4.8));base*=1.-.42*tyre;
        // Painted markings, chipped by the same scan that chips the containers.
        float worn=smoothstep(.36,.62,ga.r*.6+texture2D(uRust,g*.19).a*.55),lane=abs(g.y-18.);
        vec3 ochre=vec3(.64,.36,.055),chalk=vec3(.62,.6,.54);
        float road=max(stripe(lane-2.75,.065),stripe(lane-6.9,.05)*step(.42,fract(g.x*.25)));
        base=mix(base,ochre,road*worn*.85);
        float edge=min(min(g.x,60.-g.x),min(g.y,36.-g.y));
        float haz=step(.5,fract((g.x+g.y)*.62))*stripe(edge-1.15,.17);base=mix(base,ochre,haz*worn*.8);
        for(int i=0;i<3;i++){vec2 q=(g-vec2(12.5+float(i)*13.,18.))/vec2(2.6,1.3);float a=glyph(q.yx,uCells[2]);base=mix(base,chalk,a*worn*.7);}
        vec3 beacon=vec3(0.);
        for(int i=0;i<2;i++){vec2 q=g-uSpots[i].xy;float r=length(q),R=uSpots[i].z,a=atan(q.y,q.x)/6.2831853+.5;vec4 st=uPlant[i];
          vec3 mark=vec3(.75,.5,.12);
          float band=stripe(r-R,.063),inner=stripe(r-R+.37,.027),dash=stripe(r-R+.21,.064)*step(.5,fract(a*24.));
          float al=max(max(band,inner),dash*.8);base=mix(base,mark,al*worn*.9);
          float L=glyph(q.yx/2.9,i==0?uCells[0]:uCells[1]);base=mix(base,chalk,L*worn*.82);
          // Live state: arming sweep, then a hot pulsing ring.
          float glow=exp(-abs(r-R)*11.)*.34+band;
          float sweep=step(a,st.x)*step(.001,st.x);
          beacon+=st.y*vec3(3.2,.55,.12)*glow*(.74+.13*sin(uTime*st.w))+vec3(2.6,1.3,.3)*glow*sweep*(1.-st.y)+vec3(.95,.55,.2)*glow*.24*(1.-st.y)*(1.-sweep);
          beacon+=st.y*vec3(.3,1.6,1.2)*stripe(r-R+.23,.055)*step(a,st.z);
          if(far<26.&&r<R+3.4){
            float litter=smoothstep(R+3.4,R*.3,r);
            vec2 lp=g*9.+gb.rg*2.,li=floor(lp),lf=fract(lp)-.5;vec2 lk=hs2(li);float an=lk.x*6.3;lf=mat2(cos(an),-sin(an),sin(an),cos(an))*(lf-(lk-.5)*.4);
            float bit=step(abs(lf.x),.17)*step(abs(lf.y),.085)*step(1.-litter*.34,hs(li+9.));
            base=mix(base,mix(vec3(.42,.02,.018),vec3(.62,.12,.05),lk.y),bit*smoothstep(26.,9.,far));
          }
        }
        float lamp0=texture2D(uLamp,(g-uArea.xy)/uArea.zw).a;
        float low=.62*mac.r+.38*mid.r-.09*ga.g+seam*.05-.045*(1.-lamp0);
        float pud=smoothstep(.448,.485,low)*uWet,film=smoothstep(.33,.46,low)*uWet;
        base*=mix(1.,.5,.35*uWet+.5*film);base=mix(base,base*.45,pud);
        vec2 rip=vec2(0.),wob=vec2(0.);
        if(uWet>.01){
          if(far<30.)rip=(rings(g*2.3,1.1)+rings(g*3.7+4.1,.9)+.6*rings(g*6.1+1.7,1.35))*smoothstep(30.,4.,far)*uWet;
          wob=(texture2D(uNoise,g*.42+uTime*.021).ga+texture2D(uNoise,g*.33-uTime*.017).ag-1.)*.35;
        }
        diffuseColor.rgb=base;totalEmissiveRadiance+=beacon;`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(mix(.74-.2*ga.r*uWet,.34,film),.055,pud);')
      .replace('#include <normal_fragment_maps>',`
        vec2 tilt=mix(bp.xy*mix(.42,.16,film),wob*.055+rip*.17,pud);
        vec3 nW=normalize(vec3(-tilt.x,1.,-tilt.y));normal=normalize((viewMatrix*vec4(nW,0.)).xyz);`)
      .replace('#include <lights_fragment_begin>',LIGHTS)
      .replace('#include <opaque_fragment>',`
        {vec3 vd=normalize(vW-cameraPosition);float fr=pow(1.-saturate(-vd.y),5.);
         if(uMirrorOn>.5){
           vec2 at=vM.xy/vM.w,off=mix(bp.xy*.012,wob*.013+rip*.03,pud);
           float lod=mix(mix(4.2,3.,film),.2,pud);vec3 mir=vec3(0.);float tw=0.;
           // Wet concrete stretches highlights towards the viewer.
           for(int i=0;i<4;i++){float k=float(i)-1.5;float w=1.-abs(k)*.22;mir+=w*textureLod(uMirror,at+off+vec2(0.,k*mix(.028,.0015,pud)),lod).rgb;tw+=w;}
           mir=min(mir/tw,vec3(6.));
           float k=mix(mix(.07,.17,film)+fr*.62*uWet,.1+fr*.9,pud)*(1.-seam*.6);
           outgoingLight=reflectedLight.directSpecular*.8+(totalDiffuse+totalEmissiveRadiance)*(1.-k*.75)+mir*k*mix(1.15,1.25,pud);
         }else{
           vec3 rd=reflect(vd,nW);outgoingLight+=dusk(normalize(rd+vec3(0.,.04,0.)),0.)*(.03+fr*.6)*pud*(.35+.65*lamp0);
           outgoingLight-=reflectedLight.indirectSpecular*(1.-openS)*.7;
         }}
        #include <opaque_fragment>
        ${AFTER}`)
  }
  m.customProgramCacheKey=()=>'apron'
  const mesh=new THREE.Mesh(g,m);mesh.receiveShadow=true;mesh.name='ground'
  return {mesh,u:own}
}
// Renders the yard from under the floor. The result is mip-mapped so rough
// concrete can read a blurred level and puddles a sharp one.
export class Mirror{
  constructor(scale){
    this.scale=scale;this.cam=new THREE.PerspectiveCamera();this.cam.layers.set(0);this.cam.layers.enable(3)
    this.rt=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter})
    this.bias=new THREE.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1)
  }
  resize(w,h){this.last=-Infinity;this.rt.setSize(Math.max(64,Math.round(w*this.scale)),Math.max(64,Math.round(h*this.scale)))}
  // The last reflection retains its own world-to-texture matrix. Reproject
  // it during small steps. A fast turn, zoom, cut or visibility change
  // must be reflected immediately, even on a high refresh display.
  due(camera,time,hide){
    const c=this.cam,p=camera.position,r=camera.rotation,age=time-this.last
    if(!hide.length&&!this.hidden&&age>=0&&age<1/30-.0001&&c.fov===camera.fov&&c.aspect===camera.aspect){
      const dx=c.position.x-p.x,dy=c.position.y+p.y,dz=c.position.z-p.z
      const movement=dx*dx+dy*dy+dz*dz
      const turn=Math.abs(c.rotation.x+r.x)+Math.abs(c.rotation.y-r.y)+Math.abs(c.rotation.z+r.z)
      if(movement<1e-7&&turn<.0001)return false
      if(age<1/60-.0001&&movement<.018&&turn<.022)return false
    }
    this.last=time;this.hidden=hide.length>0;return true
  }
  render(renderer,scene,camera,ground,hide=[]){
    const c=this.cam,e=camera.rotation
    c.fov=camera.fov;c.aspect=camera.aspect;c.near=.15;c.far=camera.far;c.updateProjectionMatrix()
    c.position.set(camera.position.x,-camera.position.y,camera.position.z);c.rotation.set(-e.x,e.y,-e.z,'YXZ');c.updateMatrixWorld()
    ground.u.uMirrorM.value.copy(this.bias).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse)
    const shown=this.shown??=[],visible=ground.mesh.visible
    const auto=renderer.shadowMap.autoUpdate,target=renderer.getRenderTarget?.()||null
    try{
      for(let i=0;i<hide.length;i++){shown[i]=hide[i].visible;hide[i].visible=false}
      renderer.shadowMap.autoUpdate=false;ground.mesh.visible=false
      renderer.setRenderTarget(this.rt);renderer.clear();renderer.render(scene,c)
    }finally{
      renderer.setRenderTarget(target);renderer.shadowMap.autoUpdate=auto;ground.mesh.visible=visible
      for(let i=0;i<hide.length;i++)hide[i].visible=shown[i]
    }
    ground.u.uMirror.value=this.rt.texture
  }
  dispose(){this.rt.dispose()}
}
