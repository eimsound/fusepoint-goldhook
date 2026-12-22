// Everything beyond the fence: storm sunset, sea, moored ship, quay cranes,
// stacked yard, the city across the bay and its distant fireworks.
import * as THREE from '../../vendor/three.js'
import {Build,dice} from './build.js'
import {HASH,SKY,SUN} from './surface.js'
import {container} from './yard.js'

const {PI,cos,sin,max}=Math
export function createSky(shared){
  const m=new THREE.Mesh(new THREE.SphereGeometry(1,40,24),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,depthTest:false,uniforms:{...shared,uDetail:{value:1}},
    vertexShader:'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 v;uniform sampler2D uNoise;uniform vec3 uSun;uniform float uTime,uDetail;${HASH}${SKY}
      void main(){vec3 d=normalize(v);vec3 c=dusk(d,uDetail);
        // Sheet lightning far inside the cloud, never bright enough to hide a player.
        float beat=floor(uTime*.31),on=step(.8,hs(vec2(beat,3.)))*exp(-fract(uTime*.31)*9.)*(.6+.4*sin(uTime*47.));
        vec2 at=vec2(hs(vec2(beat,8.))*2.-1.,hs(vec2(beat,5.))*2.-1.);
        c+=vec3(.35,.45,.7)*on*pow(max(0.,dot(normalize(d.xz),normalize(at+.01))),14.)*smoothstep(.62,.1,d.y)*texture2D(uNoise,d.xz/(d.y+.2)*.2).r*1.6;
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}))
  m.frustumCulled=false;m.renderOrder=-10;m.name='sky';m.layers.enable(3);return m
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
function tower(b,x,z,w,d,h,r,lit){
  const hue=['#28323c','#313a42','#3a3f46','#2b2f3d'][Math.floor(r()*4)]
  b.use(hue,'window',{wear:lit});b.at(x,0,z,0,Math.atan2(-(z-18),x-30))
  b.box(0,h/2,0,d,h,w,0)
  if(r()<.4)b.box(0,h+h*.06,0,d*.6,h*.12,w*.6,0)
  if(r()<.3){b.use('#22282e','steel');b.box(0,h*1.2,0,.6,h*.2,.6,0);b.use('#ff3018','glow',{rough:.75}).box(0,h*1.31,0,1.1,1.1,1.1,0)}
  b.end()
}
function city(b,r){
  for(let row=0;row<3;row++)for(let a=-1.06;a<1.1;a+=.034+r()*.022){
    const R=300+row*95+r()*40,h=(22+r()**2.2*105)*(1-row*.05)*(1.15-Math.abs(a)*.38),w=11+r()*15
    tower(b,30+cos(a)*R,18+sin(a)*R,w,w*.8,h,r,.35+r()*.5)
  }
  // A stepped landmark that opens like stacked gift boxes.
  const T=[30+cos(.2)*330,18+sin(.2)*330]
  b.at(T[0],0,T[1],0,-.2);b.use('#2d4a4c','window',{wear:.8}).box(0,20,0,24,40,24,0)
  for(let i=0;i<8;i++){b.use('#2d4a4c','window',{wear:.95});b.loft([[40+i*13,9.5],[52.4+i*13,12.4]],4,2);b.use('#ffb35a','glow',{rough:.16}).loft([[52.4+i*13,12.6],[53+i*13,12.6]],4,2)}
  b.use('#2d4a4c','window',{wear:.9}).loft([[144,7],[158,5],[170,2]],8);b.use('#8fa09c','steel').tube([0,170,0],[0,196,0],1,.2,6);b.use('#ff5a2a','glow',{rough:.8}).ball(0,196,0,1.6,1.6,1.6,8,6)
  b.end()
  // Ferris wheel
  const F=[30+cos(-.42)*255,18+sin(-.42)*255];b.at(F[0],38,F[1],0,PI/2+.42)
  b.use('#ff6a8a','glow',{rough:.13}).torus(0,0,0,31,.42,44,4);b.use('#7fe0ff','glow',{rough:.1}).torus(0,0,0,28,.3,40,4)
  b.use('#56606a','steel');for(let i=0;i<14;i++){const t=i/14*PI*2;b.tube([0,0,0],[cos(t)*31,sin(t)*31,0],.16,.16,3,{cap:false});b.use(i%2?'#ffd27a':'#ff7a5a','glow',{rough:.2}).box(cos(t)*33,sin(t)*33-1,0,2.4,2.6,2.4,0);b.use('#56606a','steel')}
  for(const s of [-1,1])b.beam([0,0,s*2],[s*14,-39,s*5],1.4);b.end()
  // Cable-stayed bridge leaving to the north-east.
  b.at(150,0,-150,0,.5);b.use('#4a545c','steel').box(60,17,0,420,2.2,11,0);b.use('#ffcf8a','glow',{rough:.12}).box(60,18.4,5.4,420,.3,.3,0)
  for(const t of [-40,110]){b.use('#6a747b','paint');for(const s of [-1,1])b.beam([t,0,s*8],[t,78,0],3.4,3.4)
    b.use('#8a949a','steel');for(let i=1;i<9;i++)for(const s of [-1,1])b.tube([t,74-i*3,0],[t+s*i*9,18,0],.17,.17,3,{cap:false});b.use('#ff3018','glow',{rough:.8}).ball(t,79,0,1,1,1,6,4)}
  b.end()
}
function quayCrane(b,x,z,yaw,boom){
  b.at(x,0,z,0,yaw);const paint=c=>b.use(c,'paint',{wear:.4})
  for(const s of [-1,1]){
    paint('#b03a24');for(const l of [0,14])b.beam([l,0,s*7],[l,31,s*7],1.1,1.1,.05);b.beam([0,15,s*7],[14,15,s*7],.8,.9);b.beam([0,16,s*7],[14,30,s*7],.55)
    b.beam([14,31,s*4],[8,47,0],.8);b.beam([0,31,s*4],[8,47,0],.8)
    b.box(boom/2-6,31.6,s*3,boom+26,1.5,.8,.04)
    b.use('#8d9493','steel');for(let i=0;i<=12;i++)b.box(-18+i*(boom+22)/12,33.1,s*3.3,.07,1.6,.07,0);b.box(boom/2-6,33.9,s*3.3,boom+26,.07,.07,0)
    b.tube([8,47,0],[boom*.55,32.4,s*3],.13,.13,4);b.tube([8,47,0],[boom,32.4,s*3],.13,.13,4);b.tube([8,47,0],[-17,32.4,s*3],.13,.13,4)
  }
  paint('#b03a24');for(const l of [0,14]){b.box(l,31,0,1.2,1.4,15,.05);b.box(l,.9,0,2,1.8,17,.1)}
  paint('#d9d4c4').box(-9,34.8,0,9,4.6,7,.1);b.use('#ffd49a','glow',{rough:.1}).box(-9,35.4,3.52,7,1,.05,0)
  paint('#d9d4c4').box(boom*.42,28.6,0,3,2.6,3,.1);b.use('#ffe0b0','glow',{rough:.14}).box(boom*.42+1.52,28.4,0,.05,1.3,2.4,0)
  b.use('#ff2a14','glow',{rough:.95});for(const p of [[8,47.8,0],[boom+6,33,0],[-18,33,0]])b.ball(...p,.4,.4,.4,8,6)
  b.use('#fff0d0','glow',{rough:.7});for(const p of [4,16,boom*.7])b.box(p,30.6,0,1.6,.2,2.4,0)
  b.end()
}
function ship(b,d,r){
  // Bow points east; the deck stack leaves the eastern bay open to the city.
  b.at(4,-1.7,57);const hull=(y,k,z)=>[[-58*k,y,-9*z],[-60*k,y,0],[-58*k,y,9*z],[20,y,11*z],[37*k,y,7*z],[47*k,y,0],[37*k,y,-7*z],[20,y,-11*z]]
  b.use('#7c1f18','paint',{wear:.6}).grid([hull(-.5,.93,.9),hull(2.4,.96,.97)],true,false);b.use('#1d3550','paint',{wear:.5}).grid([hull(2.4,.96,.97),hull(11.5,1,1)],true,false)
  b.use('#c9c4b5','paint',{wear:.4}).grid([hull(11.5,1,1),hull(12.4,1.003,1.01)],true,false);b.use('#4a4f50','steel');b.box(-10,11.6,0,96,.5,19,0)
  b.use('#dcd8ca','paint',{wear:.35}).box(-45,20,0,10,17,17,.1);b.box(-45,30,0,8,3.6,21,.1);b.use('#ffc36e','glow',{rough:.11})
  for(let f=0;f<5;f++)for(let i=0;i<6;i++)if(r()<.7)b.box(-39.95,14+f*3,-6.5+i*2.6,.1,1,1.3,0)
  for(let f=0;f<5;f++)for(let i=0;i<3;i++)if(r()<.75)b.box(-48+i*2.8,14+f*3,-8.55,1.3,1,.1,0)
  b.use('#9fd8ff','glow',{rough:.08}).box(-40.95,30.3,0,.1,1.5,19,0)
  b.use('#b8431f','paint').loft([[28,2.4,3.4],[37,2.1,3]],14).tube([-45,33,0],[-45,44,0],.24,.12,6);b.use('#ff2a14','glow',{rough:.9}).ball(-45,44.2,0,.4,.4,.4,8,6)
  b.end()
  for(let i=0;i<9;i++)for(let j=0;j<4;j++){
    const top=2+Math.floor(r()*3.4);for(let k=0;k<top;k++)if(j===0||k===top-1)container(b,d,{x:-27+i*6.5,y:10.2+k*2.62,z:49.4+j*2.6,L:6.2,W:2.5,H:2.6,color:HULLS[Math.floor(r()*HULLS.length)],plain:true,pitch:.62,wear:.35})
  }
}
const HULLS=['#a8261f','#1c5e6e','#b4691c','#24487a','#8c1d1a','#3f6146','#9a9587','#a3401d','#4b4f52']
export function skyline(){
  const b=new Build(true),d=new Build(true),far=new Build(true),r=dice(991)
  // Yard stacks behind the inland walls.
  const stack=(x,z,yaw,n)=>{for(let k=0;k<n;k++)container(b,d,{x,y:k*2.62,z,L:6.1,W:2.5,H:2.6,yaw,color:HULLS[Math.floor(r()*HULLS.length)],plain:true,pitch:.5,wear:.45})}
  for(let i=0;i<13;i++){const x=-9+i*6.5;stack(x,-3.6-r()*.5,0,2+Math.floor(r()*2.6));if(i%3)stack(x+1,-8.4,0,3+Math.floor(r()*3))}
  for(let i=0;i<8;i++){const z=-1+i*5.8;if(i===3||i===5)continue;stack(-3.7,z,PI/2,2+Math.floor(r()*2));stack(-8.6,z+1.5,PI/2,3+Math.floor(r()*3))}
  // Low sheds with warm clerestory windows close the western horizon.
  for(const [x,z,w,l,h] of [[-34,4,18,46,13],[-38,52,22,40,15],[14,-38,60,20,12],[74,-44,44,20,14]]){
    b.use('#4d585c','paint',{wear:.5}).box(x,h/2,z,w,h,l,.05);b.use('#2f383b','steel').box(x,h+.3,z,w+1,.6,l+1,.05)
    b.use('#ffbe72','glow',{rough:.07});const s=w>l?0:1,run=s?l:w;for(let i=0;i<run/3.2-1;i++)if(r()<.75)b.box(s?x+w/2+.03:x-run/2+3+i*3.2,h-2.2,s?z-run/2+3+i*3.2:z+l/2+.03,s?.06:2.2,1.3,s?2.2:.06,0)
  }
  // Quay apron and bollards on the two seaward sides.
  b.use('#66675f','concrete',{wear:.6}).box(26,-.95,38.7,102,1.86,5.2,.06);b.box(63.2,-.95,12,6,1.86,58,.06)
  b.use('#c98a16','paint',{wear:.6}).box(26,.09,41.1,102,.22,.3,.03);b.box(66,.09,12,.3,.22,58,.03)
  for(let i=0;i<12;i++){b.use('#2a2f31','steel',{wear:.6});b.at(-14+i*8,0,40.2);b.loft([[0,.24],[.1,.2],[.38,.2],[.44,.32],[.54,.3],[.58,.1]],12);b.end();b.at(65.2,0,-10+i*4.4);b.loft([[0,.24],[.1,.2],[.38,.2],[.44,.32],[.54,.3],[.58,.1]],12);b.end()}
  quayCrane(b,70,-22,-.12,44);quayCrane(b,70,64,.1,46);quayCrane(b,-26,-26,2.2,34)
  ship(b,d,r);city(far,r)
  return {near:b,far}
}
// Two hundred sparks per shell, moved entirely by the vertex shader.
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
        float a=b<0.?step(.985,dir.y+.02)*.7:exp(-e*1.35)*(.7+.3*sin(e*40.+dir.x*20.))*step(e,2.8);
        c=hue*a*2.4;vec4 q=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=uPx*a*(1.4+500./-q.z);}`,
    fragmentShader:`varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*pow(max(0.,1.-d),1.6),1.);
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
