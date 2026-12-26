// Shaders used only by the dinner table: cloth, soup, fire, steam and floor marks.
import * as THREE from '../../../../vendor/three.js'
import {KIT,ensureKitNoise} from '../../../kit/materials.js'
import {uploadUsed} from '../../../kit/buffer.js'
import {SEE_FROM} from '../../acts/dumpling.js'

const NOISE=`uniform highp sampler3D mealNoise;
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float fbm(vec3 p){return texture(mealNoise,p*.175).r;}
float vnoise(vec3 p){return texture(mealNoise,p*.16).g;}`

const BUMP=`{ vec3 px=dFdx(vViewPosition),py=dFdy(vViewPosition);float hx=dFdx(gH),hy=dFdy(gH);
  vec3 r1=cross(py,normal),r2=cross(normal,px);float det=dot(px,r1);
  normal=normalize(abs(det)*normal-sign(det)*(hx*r1+hy*r2)*BUMPK);}`
// Thins out whatever stands between the lens and the player. `hero` holds the
// player's chest and, in w, how much of this is wanted. `at` is in view space.
export const THIN=`uniform vec4 hero;
float clearing(vec3 at,vec2 wide){
  vec3 h=(viewMatrix*vec4(hero.xyz,1.)).xyz;
  float far=max(.01,length(h)),k=dot(at,h)/far,ratio=k/far;
  // Keep a completely clear core around the player. A short feather at the
  // edge preserves a dish's silhouette without dithering its entire surface.
  float radius=length(at-h*ratio)/clamp(ratio,.36,1.);
  return mix(1.,smoothstep(wide.x,wide.y,radius),smoothstep(.05,.36,far-k)*hero.w);
}`
export const SCREEN='fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))'
// Kit materials are shared by all acts, so those are copied. `own` changes a private one in place.
export function seeThrough(base,hero,own){
  const m=own?base:base.clone(),build=base.onBeforeCompile,key=base.customProgramCacheKey
  if(!own)m.userData.shared=false
  m.onBeforeCompile=(sh,r)=>{
    build.call(base,sh,r);sh.uniforms.hero=hero
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vSee;').replace('#include <project_vertex>','#include <project_vertex>\nvSee=mvPosition.xyz;')
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vSee;'+THIN)
      .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
        {float high=smoothstep(${(SEE_FROM/2).toFixed(2)},${SEE_FROM.toFixed(2)},cameraPosition.y+dot(viewMatrix[1].xyz,vSee));
        float away=min(mix(1.,smoothstep(3.,5.5,length(vSee)),hero.w),clearing(vSee,vec2(.99,1.51)));if(smoothstep(.37,.63,mix(1.,away,high))<${SCREEN})discard;}`)
  }
  m.customProgramCacheKey=()=>key.call(base)+'see';return m
}
function patch(m,key,{uniforms={},vertex='',varyings='',head='',color='',rough='',metal='',glow='',bump=0}){
  m.onBeforeCompile=sh=>{
    ensureKitNoise();Object.assign(sh.uniforms,uniforms,{mealNoise:KIT.noise})
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vAt;'+varyings)
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvAt=(modelMatrix*vec4(position,1.)).xyz;'+vertex)
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vAt;float gH;'+varyings+NOISE+head)
      .replace('#include <color_fragment>','#include <color_fragment>\n'+color)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+rough)
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n'+metal)
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+glow)
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+(bump?BUMP.replace('BUMPK',bump.toFixed(3)):''))
  }
  m.customProgramCacheKey=()=>'dumpling-'+key
  return m
}
export function clothMaterial(maps,fine){
  const m=new THREE.MeshStandardMaterial({color:'#fff',roughness:.9})
  m.userData.maps=[maps.color,maps.data]
  return patch(m,'cloth'+fine,{bump:.24,
    uniforms:{tC:{value:maps.color},tD:{value:maps.data}},
    head:'uniform sampler2D tC,tD;float gCloth,gGold;',
    color:`vec2 w=vAt.xz,uv=w/vec2(32.,20.);vec3 C=texture2D(tC,uv).rgb,D=texture2D(tD,uv).rgb;
      float edge=clamp(fwidth(D.b)*.75,.15,.5);gCloth=smoothstep(.5-edge,.5+edge,D.b);gGold=D.g*gCloth;
      float px=max(fwidth(w.x),fwidth(w.y)),near=1.-smoothstep(.006,.03,px);
      float grain=.5;vec3 wood=vec3(0.);if(gCloth<.99){grain=fbm(vec3(w.x*.32,2.,w.y*3.6));wood=mix(vec3(.19,.052,.026),vec3(.36,.115,.05),smoothstep(.25,.75,grain))*(.86+.2*vnoise(vec3(w.x*2.,5.,w.y*42.)));}
      float weave=sin(w.x*126.)*sin(w.y*126.),thread=sin((w.x*.7+w.y)*83.+D.r*5.),sewn=smoothstep(.5,.7,D.r);
      float worn=fbm(vec3(w*.41,3.));
      vec3 silk=C*(.84+.26*worn)*(1.+near*(.1*weave*(1.-sewn)+.2*thread*sewn));
      // Tone-on-tone brocade in the playing area, bright silk only on the hem.
      float hem=smoothstep(.78,.97,max(abs(w.x)/32.,abs(w.y)/20.));
      float threadValue=dot(silk,vec3(.2126,.7152,.0722));
      vec3 dyed=mix(vec3(.127,.042,.037),vec3(.28,.105,.071),.46*worn+.2*threadValue);
      silk=mix(dyed,silk,.072+hem*.31);gGold*=.08+.39*hem;
      float bevel=smoothstep(8.91,9.44,length(w));
      diffuseColor.rgb=mix(wood,silk,gCloth)*mix(.72,1.,bevel)*(1.-hem*.17);
      gH=gCloth*(.036+D.r*(.034+.022*hem)+near*(.006*weave*(1.-sewn)+.012*thread*sewn))+(1.-gCloth)*grain*.022;`,
    rough:'roughnessFactor=mix(.33+.2*grain,mix(.81,.42,gGold),gCloth);',
    metal:'metalnessFactor=gGold*.72;'})
}
export function soupMaterial(time,{base,oil,deep,boil=.5,scale=1}){
  const u={time,uBase:{value:new THREE.Color(base)},uOil:{value:new THREE.Color(oil)},uDeep:{value:new THREE.Color(deep)},uBoil:{value:boil}}
  const m=patch(new THREE.MeshStandardMaterial({roughness:.12}),'soup'+scale,{bump:.5,uniforms:u,
    head:`uniform float time,uBoil;uniform vec3 uBase,uOil,uDeep;
      vec3 cell(vec2 p,float k){vec2 i=floor(p),f=fract(p);vec3 best=vec3(9.,0.,0.);
        for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(float(x),float(y));vec3 s=vec3(i+g,k);vec2 o=vec2(h31(s),h31(s+7.3));
          o=.5+.36*sin(time*(.35+uBoil*.5)+6.28*o);float d=length(g+o-f);if(d<best.x)best=vec3(d,h31(s+3.1),0.);}return best;}`,
    color:`vec2 w=vAt.xz*${scale.toFixed(2)};float swirl=fbm(vec3(w*.9+vec2(time*.05,-time*.04),time*.06));
      vec3 a=cell(w*1.35+swirl,1.),b=cell(w*3.1-swirl*.7,5.);
      float drop=smoothstep(.36,.3,a.x)*step(.35,a.y),rim=smoothstep(.06,.0,abs(a.x-.33))*step(.35,a.y);
      float tiny=1.-smoothstep(.12,.45,fwidth(w.x)*3.1+fwidth(w.y)*3.1);float life=fract(time*(.5+uBoil)+b.y*9.),pop=smoothstep(.1+.3*life,.05+.3*life,b.x)*(1.-smoothstep(.75,1.,life))*step(1.-uBoil,b.y);
      diffuseColor.rgb=mix(mix(uDeep,uBase,smoothstep(.25,.7,swirl)),uOil,drop*.55);diffuseColor.rgb*=1.-rim*.28;
      diffuseColor.rgb=mix(diffuseColor.rgb,uOil*1.15+.12,pop*.7*tiny);
      gH=pop*.3*tiny+drop*.03+swirl*.12*uBoil;`,
    rough:'roughnessFactor=.1+swirl*.14;',glow:'totalEmissiveRadiance+=diffuseColor.rgb*.16;'})
  m.userData.u=u;return m
}
// Glazed enamel that cracks and glows once the pot takes a beating.
export function enamelMaterial(map,env){
  const u={uHurt:{value:0},uHit:{value:0},time:{value:0}}
  const m=patch(new THREE.MeshStandardMaterial({map,vertexColors:true,roughness:.24,metalness:.35,envMap:env,envMapIntensity:.6}),'enamel',{bump:.4,uniforms:u,
    varyings:'varying vec3 vIn;',vertex:'vIn=position;float dent=uHurt*smoothstep(.5,.85,vnoise(position*1.1+3.));transformed-=normal*dent*.3*smoothstep(.95,1.3,position.y)*smoothstep(2.35,2.1,position.y);',
    head:`uniform float uHurt,uHit,time;
      vec2 crack(vec3 p){vec3 i=floor(p),f=fract(p);float a=9.,b=9.;
        for(int z=-1;z<2;z++)for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec3 g=vec3(float(x),float(y),float(z)),s=i+g;vec3 o=vec3(h31(s),h31(s+4.7),h31(s+9.1));float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(b-a,a);}`,
    color:`float ck=uHurt>.02?crack(vIn*1.25).x:1.,area=smoothstep(1.02-uHurt*1.05,1.12-uHurt*.95,vnoise(vIn*.55+1.7)+.25*uHurt);
      float seam=smoothstep(.075,.012,ck)*area,soot=smoothstep(.45,.8,fbm(vIn*.9))*uHurt;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.02,.015),max(seam,soot*.72));gH=-seam*.4;`,
    rough:'roughnessFactor=clamp(roughnessFactor+soot*.5+seam*.5,.05,1.);',metal:'metalnessFactor*=1.-soot;',
    glow:'totalEmissiveRadiance+=vec3(1.1,.17,.015)*smoothstep(.04,.0,ck)*area*smoothstep(.3,.8,uHurt)*(.75+.35*sin(time*5.+vIn.y*3.))+uHit*vec3(.55,.3,.18);'})
  m.onBeforeCompile=(f=>sh=>{f(sh);sh.vertexShader=sh.vertexShader.replace('varying vec3 vAt;','varying vec3 vAt;uniform float uHurt;'+NOISE)})(m.onBeforeCompile)
  m.userData.u=u;return m
}

const QUAD=()=>{const g=new THREE.PlaneGeometry(1,1);g.translate(0,.5,0);return g}
function cloudOf(geometry,count,attributes,material){
  const g=new THREE.InstancedBufferGeometry();g.index=geometry.index;g.attributes.position=geometry.attributes.position;g.attributes.uv=geometry.attributes.uv
  const out={}
  for(const [k,n] of Object.entries(attributes)){out[k]=new THREE.InstancedBufferAttribute(new Float32Array(count*n),n).setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,out[k])}
  g.instanceCount=count;const mesh=new THREE.Mesh(g,material);mesh.frustumCulled=false;mesh.data=out;return mesh
}
export function flames(time,list){
  const mesh=cloudOf(QUAD(),list.length,{aAt:4,aTint:4},new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{time},
    vertexShader:`attribute vec4 aAt,aTint;varying vec2 vUv;varying vec4 vT;uniform float time;
      void main(){vUv=uv;vT=aTint;float f=sin(time*17.+aAt.w*9.)*.5+.5,h=aTint.w*(.78+.3*f);
        vec3 r=normalize(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]));
        vec3 p=aAt.xyz+r*position.x*(.2+aTint.w*.32)+vec3(0.,position.y*h,0.);p+=r*sin(time*9.+aAt.w*5.+position.y*3.)*.05*position.y;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec2 vUv;varying vec4 vT;
      void main(){float x=(vUv.x-.5)*2.,y=vUv.y,w=pow(1.-y,.65)*smoothstep(-.02,.22,y);float b=smoothstep(w,w*.15,abs(x));
        vec3 c=mix(vT.rgb,vec3(1.,.96,.9),smoothstep(.75,1.,b)*(1.-y)*.22);gl_FragColor=vec4(c*b*.8*step(.01,vT.w),1.);}`}))
  list.forEach((o,i)=>mesh.data.aAt.setXYZW(i,...o,i*.37));return mesh
}
export function steam(time,list,hero){
  ensureKitNoise()
  const mesh=cloudOf(new THREE.PlaneGeometry(1,1),list.length,{aAt:4,aBig:3},new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time,hero,mealNoise:KIT.noise},
    vertexShader:`attribute vec4 aAt;attribute vec3 aBig;varying vec2 vUv;varying float vA,vS;uniform float time;${THIN}
      void main(){float t=fract(time*(.16+.05*fract(aAt.w*3.7))+aAt.w);vUv=uv;vS=aAt.w*17.;vA=aBig.z*smoothstep(0.,.18,t)*(1.-t)*(1.-t);
        vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
        float s=aBig.x*(.45+t*1.25);vec3 p=aAt.xyz+vec3(sin(t*4.+vS)*.5*aBig.x*t,t*aBig.y,cos(t*3.+vS)*.35*aBig.x*t)+(r*position.x+u*position.y)*s;
        vA*=clearing((viewMatrix*vec4(p,1.)).xyz,vec2(1.8,4.5));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec2 vUv;varying float vA,vS;uniform float time;${NOISE}
      void main(){vec2 p=vUv-.5;if(vA<.01)discard;float d=length(p)*2.,n=vnoise(vec3(p*3.4+vS,time*.35))*.65+vnoise(vec3(p*7.5-vS,time*.5))*.35;
        gl_FragColor=vec4(vec3(1.,.95,.87),vA*(1.-smoothstep(.0,1.,d+(n-.5)*.7))*(.35+.65*n));
        #include <colorspace_fragment>
      }`}))
  list.forEach((o,i)=>{mesh.data.aAt.setXYZW(i,o[0],o[1],o[2],(i*.618)%1);mesh.data.aBig.setXYZ(i,o[3],o[4],o[5])});return mesh
}
// One draw call for every contact shadow, squad ring, stove dial and warning.
// Modes: 0 shadow, 1 squad ring, 2 own squad ring, 3 stove dial, 4 chopstick target, 5 recruiting plate.
export class Marks{
  constructor(time,max=190){
    this.max=max;const g=new THREE.PlaneGeometry(2,2);g.rotateX(-Math.PI/2)
    this.mesh=cloudOf(g,max,{aAt:4,aTint:4,aMode:2},new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,uniforms:{time},
      vertexShader:'attribute vec4 aAt,aTint;attribute vec2 aMode;varying vec2 vP;varying vec4 vT;varying vec2 vM;void main(){vP=position.xz;vT=aTint;vM=aMode;gl_Position=projectionMatrix*viewMatrix*vec4(aAt.xyz+position*aAt.w,1.);}',
      fragmentShader:`varying vec2 vP;varying vec4 vT;varying vec2 vM;uniform float time;
        float band(float d,float r,float w){float f=max(.001,fwidth(d));return 1.-smoothstep(w-f,w+f,abs(d-r));}
        void main(){float d=length(vP),a=vT.a;vec4 o=vec4(0.);
          if(vM.x<2.5){float s=smoothstep(1.,.2,d)*.62*a;o=vec4(0.,0.,0.,s);
            if(vM.x>.5){
              float own=step(1.5,vM.x),r=band(d,.84,.049+own*.009);
              float arc=smoothstep(.11,.27,abs(vP.y));
              o=mix(o,vec4(vT.rgb,.82),r*a*mix(.31,1.,arc));
              if(own>.5)o=mix(o,vec4(1.1,.78,.36,1.),band(d,.965,.033)*step(.88,abs(vP.x))*a);
            }}
          else if(vM.x<3.5){float t=atan(vP.y,vP.x)/6.2832+.5,on=step(t,vM.y);float r=band(d,.93,.028),q=band(d,.84,.045);
            o=vec4(vT.rgb*(r*.8+q*on*1.5),r*.7+q*mix(.35,.9,on));o+=vec4(vT.rgb,.0)*smoothstep(1.,.0,d)*.1*step(d,.96);}
          else if(vM.x<4.5){float k=vM.y;float f=.55+.45*sin(time*22.);o=vec4(0.,0.,0.,smoothstep(1.,.15,d)*(.25+.5*k));
            float r=band(d,.93,.05),q=band(d,.93*(1.-k),.04),x=max(smoothstep(.05,.03,abs(vP.x-vP.y)),smoothstep(.05,.03,abs(vP.x+vP.y)))*step(d,.5);o+=vec4(vec3(2.2,.24,.1)*(r+q+x)*f,(r+q+x)*.8);o+=vec4(.7,.04,.0,.1)*step(d,.93)*f;}
          else{float r=band(d,.94,.03),s=step(0.,sin(atan(vP.y,vP.x)*12.-time*2.5));float q=band(d,.84,.03)*s;o=vec4(vT.rgb*(r+q)*(.8+.5*vM.y*sin(time*5.)),(r+q)*.8)*a;}
          if(o.a<.003&&o.r+o.g+o.b<.003)discard;gl_FragColor=o;
          #include <colorspace_fragment>
        }`}))
    this.mesh.renderOrder=2;this.n=0
  }
  begin(){this.n=0}
  put(x,y,z,r,color,alpha,mode=0,value=0){
    if(this.n>=this.max)return
    const i=this.n++,d=this.mesh.data;d.aAt.setXYZW(i,x,y+.02+mode*.004,z,r);d.aTint.setXYZW(i,color?.r||0,color?.g||0,color?.b||0,alpha);d.aMode.setXY(i,mode,value)
  }
  end(){this.mesh.visible=this.n>0;this.mesh.geometry.instanceCount=this.n;for(const a of Object.values(this.mesh.data))uploadUsed(a,this.n)}
}
// Health bars float above the few units that matter.
export class Bars{
  constructor(max=24){
    this.max=max;this.n=0
    this.mesh=cloudOf(new THREE.PlaneGeometry(1,1),max,{aAt:4,aTint:4},new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,
      vertexShader:'attribute vec4 aAt,aTint;varying vec2 vUv;varying vec4 vT;void main(){vUv=uv;vT=aTint;vec4 p=viewMatrix*vec4(aAt.xyz,1.);p.xy+=position.xy*vec2(aAt.w,.2+aAt.w*.05);gl_Position=projectionMatrix*p;}',
      fragmentShader:`varying vec2 vUv;varying vec4 vT;void main(){vec2 e=min(vUv,1.-vUv)*vec2(9.,1.6);float edge=step(.28,min(e.x,e.y));vec3 c=mix(vec3(.12,.02,.02),vT.rgb*(1.05-.35*vUv.y),step(vUv.x,vT.a));gl_FragColor=vec4(mix(vec3(.05,.01,.01),c,edge),.92);
        #include <colorspace_fragment>
      }`}))
    this.mesh.renderOrder=9
  }
  begin(){this.n=0}
  put(x,y,z,w,color,hp){if(this.n>=this.max)return;const i=this.n++,d=this.mesh.data;d.aAt.setXYZW(i,x,y,z,w);d.aTint.setXYZW(i,color.r,color.g,color.b,hp)}
  end(){this.mesh.visible=this.n>0;this.mesh.geometry.instanceCount=this.n;for(const a of Object.values(this.mesh.data))uploadUsed(a,this.n)}
}
export const freeMaterial=m=>{for(const t of m.userData.maps||[])t.dispose();m.map?.dispose();m.dispose()}
