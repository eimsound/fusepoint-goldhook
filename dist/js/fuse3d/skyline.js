// Everything beyond the fence: storm sunset, sea, moored ship, quay cranes,
// stacked yard, the city across the bay and its distant fireworks.
import * as THREE from '../../vendor/three.js'
import {Build,dice} from './build.js'
import {HASH,SKY,SUN} from './surface.js'
import {place} from './yard.js'

const {PI,cos,sin,max}=Math
export function createSky(shared){
  const m=new THREE.Mesh(new THREE.SphereGeometry(1,32,20),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,depthTest:true,uniforms:{...shared,uDetail:{value:1}},
    vertexShader:'varying vec3 v;void main(){v=normalize(position);vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=vec4(p.xy,p.w*.99999,p.w);}',
    fragmentShader:`varying vec3 v;uniform sampler2D uNoise;uniform vec3 uSun;uniform float uTime,uDetail,uDistrict;${HASH}${SKY}
      void main(){vec3 d=normalize(v);vec3 c=dusk(d,uDetail);
        // Sheet lightning far inside the cloud, never bright enough to hide a player.
        float beat=floor(uTime*.31),on=step(.8,hs(vec2(beat,3.)))*exp(-fract(uTime*.31)*9.)*(.6+.4*sin(uTime*47.));
        vec2 at=vec2(hs(vec2(beat,8.))*2.-1.,hs(vec2(beat,5.))*2.-1.);
        c+=vec3(.35,.45,.7)*on*pow(max(0.,dot(normalize(d.xz),normalize(at+.01))),14.)*smoothstep(.62,.1,d.y)*texture2D(uNoise,d.xz/(d.y+.2)*.2).r*1.6;
        if(uDistrict>.5){
          vec3 horizon=uDistrict>1.5?vec3(2.1,1.04,.54):vec3(2.5,1.86,1.12);
          vec3 top=uDistrict>1.5?vec3(.4,.29,.78):vec3(.13,.66,1.4);
          c=mix(horizon,top,smoothstep(-.11,.65,d.y))+.27*c;
        }else c+=vec3(.08,.075,.18);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}))
  m.frustumCulled=false;m.renderOrder=900;m.name='sky';m.layers.enable(3);return m
}
export function createSea(shared){
  const g=new THREE.RingGeometry(24,900,72,10).rotateX(-PI/2).translate(30,-1.7,18)
  const m=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:{...shared},
    vertexShader:'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader:`varying vec3 w;uniform sampler2D uNoise;uniform vec3 uSun;uniform float uTime;${HASH}${SKY}
      void main(){vec3 vd=w-cameraPosition;float dist=length(vd);vd/=dist;vec2 p=w.xz;
        vec2 a=texture2D(uNoise,p*.021+uTime*vec2(.006,.003)).ga-.5,b=texture2D(uNoise,p*.083-uTime*vec2(.009,.012)).ag-.5,c=texture2D(uNoise,p*.31+uTime*vec2(-.02,.017)).ga-.5;
        float calm=1./(1.+dist*.012);vec3 n=normalize(vec3(a.x*.5+(b.x*.45+c.x*.3)*calm,1.,a.y*.5+(b.y*.45+c.y*.3)*calm));
        vec3 r=reflect(vd,n);r.y=abs(r.y)+.015;float f=.03+.97*pow(1.-max(0.,dot(-vd,n)),5.);
        vec3 col=mix(vec3(.006,.021,.028),dusk(normalize(r),0.),clamp(f,0.,.92));
        // City light smeared down the water in broken columns.
        float ang=atan(p.y-18.,p.x-30.),city=smoothstep(1.25,.9,abs(ang-.05));
        float col1=pow(texture2D(uNoise,vec2(ang*2.3,.2)).a,2.)*2.2,glit=smoothstep(.48,.75,texture2D(uNoise,vec2(ang*17.,dist*.012-uTime*.03)).a+c.x*.3);
        col+=mix(vec3(1.,.55,.2),vec3(.35,.7,1.),step(.6,hs(vec2(floor(ang*30.),1.))))*city*col1*glit*.34*smoothstep(30.,130.,dist);
        col+=vec3(3.,1.5,.55)*pow(max(0.,dot(normalize(r+vec3(0.,.06,0.)),uSun)),90.)*1.4;
        col=mix(col,haze(vd),1.-exp(-dist*.0034));
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}))
  m.name='sea';m.layers.set(1);return m
}
export function skyline(id='deck',layout){
  const near=new Build(),far=new Build(),sites=[],r=dice(800)
  near.layout=far.layout=layout
  const deck=id==='deck',desert=id==='oasis'
  const tower=deck?'pilotHouse':desert?'observatory':'campanile'
  const border=deck?'hold':desert?'souk':'villa'
  for(const side of [-1,1]){
    for(let i=0;i<8;i++){
      const x=i*9-2,z=18+side*(25+r()*5)
      if(!deck||i%3)place(far,border,x,-2,z,1.9,1.35+r()*1.45,1.6)
      if(!deck)place(near,desert?'palm':'cypress',x+2,0,18+side*19.8,1+r()*.42)
    }
    for(const z of [5,18,31]){
      if(deck&&z===18)place(near,'sailboat',30+side*48,-2.18,z,1.56,1.63,1.46,-side*1.31)
      else place(near,tower,30+side*38,-1,z,1.1+r()*.35,1.05+r()*.4,1.1,-side*PI/2)
      if(!deck)place(near,desert?'palm':'cypress',30+side*32,0,z+3,1.3)
    }
    if(deck){
      for(const x of [6,52])sites.push(['crane',x,-1,18+side*27,side*.5,1.9])
    }else for(const x of [14,41])place(far,tower,x,1,18+side*36,1.38)
  }
  return {near,far,sites}
}
export function createFireworks(shared,n=9,k=70){
  const g=new THREE.BufferGeometry(),r=dice(77),p=[],s=[],c=[]
  for(let i=0;i<n;i++){
    const a=-.8+i/(n-1)*1.55,R=225+r()*60,hue=new THREE.Color(['#ff5a3a','#ffd36a','#7fe8ff','#ff7ac8','#9dff9a'][i%5]),seed=r()
    for(let j=0;j<k;j++){const u=r()*2-1,t=r()*PI*2,q=Math.sqrt(1-u*u);p.push(30+cos(a)*R,64+r()*0+(i*37%5)*13,18+sin(a)*R);s.push(q*cos(t),u,q*sin(t),seed);const h=.6+r()*.8;c.push(hue.r*h,hue.g*h,hue.b*h)}
  }
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('dir',new THREE.Float32BufferAttribute(s,4));g.setAttribute('hue',new THREE.Float32BufferAttribute(c,3))
  const m=new THREE.Points(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uTime:shared.uTime,uPx:{value:1}},
    vertexShader:`attribute vec4 dir;attribute vec3 hue;varying vec3 c;uniform float uTime,uPx;
      void main(){float life=6.5+dir.w*4.,t=fract(uTime/life+dir.w)*life,b=t-1.1,e=max(b,0.);
        vec3 p=position;float grow=1.-exp(-e*2.1);
        if(b<0.)p.y-=(1.-pow(1.+b/1.1,.7))*58.;else p+=dir.xyz*grow*(17.+dir.w*12.)-vec3(0.,e*e*2.6,0.);
        // A single launch point opens into the shell. The rasterizer
        // clamps zero-size points to a pixel, so clip idle stars here.
        float i=float(gl_VertexID%${k});
        float a=b<0.?(i<.5?.59:0.):exp(-e*1.35)*(.72+.28*sin(e*21.+dir.x*20.))*step(e,2.8);
        vec4 q=modelViewMatrix*vec4(p,1.);
        if(a<.014||q.z>=0.||i>e*${k}.*6.){
          c=vec3(0.);gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;
        }
        c=hue*a*1.72;gl_Position=projectionMatrix*q;gl_PointSize=uPx*a*(1.4+500./-q.z);}`,
    fragmentShader:`varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>=1.)discard;gl_FragColor=vec4(c*pow(max(0.,1.-d),1.6),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`}))
  m.frustumCulled=false;m.name='fireworks';m.layers.set(1);return m
}
// Reflection probe: the same sky plus bright cards where the floodlights hang.
export function probe(renderer,shared,lamps){
  const scene=new THREE.Scene(),sky=createSky(shared),made=[]
  sky.scale.setScalar(60);scene.add(sky)
  const floor=new THREE.Mesh(new THREE.CircleGeometry(50,24).rotateX(-PI/2),new THREE.MeshBasicMaterial({color:new THREE.Color(.05,.055,.06)}));floor.position.y=-1.6;scene.add(floor);made.push(floor)
  for(const l of lamps){
    if(l.kind==='string'||l.kind==='door')continue
    const o=new THREE.Mesh(new THREE.SphereGeometry(max(.8,l.power*.42),10,8),new THREE.MeshBasicMaterial({color:new THREE.Color(l.color).multiplyScalar(9)}))
    o.position.set((l.x-30)*.55,l.y-1,(l.z-18)*.75);scene.add(o);made.push(o)
  }
  const pm=new THREE.PMREMGenerator(renderer),rt=pm.fromScene(scene,.02,.1,100);pm.dispose()
  sky.geometry.dispose();sky.material.dispose();for(const o of made){o.geometry.dispose();o.material.dispose()}
  return rt
}
export {SUN}
