// Objective kit: the lantern cube above each pad and the giant festival
// firework that gets lit there, with a real burning fuse and a red countdown.
import * as THREE from '../../vendor/three.js'
import {prop,ornament,lacquer} from '../kit/lantern.js'
import {HASH} from './surface.js'
import {mapFor} from '../fuse-map.js'
import {spotsFor} from './yard.js'
import {sign} from './signs.js'

const {PI,sin,cos,max,min}=Math
const SEG=['abcdef','bc','abged','abgcd','fgbc','afgcd','afgedc','abc','abcdefg','abcdfg']
// Waxed cord from the ground up to the crown; the flame walks along it.
const cord=t=>{const a=-.4+t*7.2,r=.95-.42*t;return [cos(a)*r,.06+t*1.08+sin(t*PI)*.08,sin(a)*r]}
export class Charge{
  constructor(scene,shared,signs){
    this.shared=shared;this.root=new THREE.Group();this.root.visible=false;scene.add(this.root)
    this.material=lacquer();this.junk=[this.material]
    this.root.add(ornament('hexCharge',this.material))
    this.spots=spotsFor(shared.mapId?.value)
    this.panel=new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,uniforms:{on:{value:new Float32Array(16)}},
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 v;uniform float on[16];
        float bar(vec2 p,vec2 a,vec2 b){vec2 d=b-a;float t=clamp(dot(p-a,d)/dot(d,d),0.,1.);return smoothstep(.052,.03,length(p-a-d*t));}
        void main(){vec3 c=vec3(0.);for(int k=0;k<2;k++){vec2 p=(v-vec2(k==0?.3:.73,.5))*vec2(1.6,1.);p.x-=p.y*.08;float x=.19,y=.34;vec2 A=vec2(-x,y),B=vec2(x,y),C=vec2(-x,0.),D=vec2(x,0.),E=vec2(-x,-y),F=vec2(x,-y);
            float s=0.;int o=k*7;s+=bar(p,A,B)*on[o]+bar(p,B,D)*on[o+1]+bar(p,D,F)*on[o+2]+bar(p,E,F)*on[o+3]+bar(p,C,E)*on[o+4]+bar(p,A,C)*on[o+5]+bar(p,C,D)*on[o+6];
            float g=bar(p,A,B)+bar(p,B,D)+bar(p,D,F)+bar(p,E,F)+bar(p,C,E)+bar(p,A,C)+bar(p,C,D);c+=vec3(6.,.5,.12)*min(s,1.)+vec3(.12,.01,.005)*min(g,1.);}
          float dot1=smoothstep(.05,.03,length((v-vec2(.52,.17))*vec2(1.6,1.)));c+=vec3(6.,.5,.12)*dot1;gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,blending:THREE.AdditiveBlending});this.junk.push(this.panel)
    for(const s of [-1,1]){const o=new THREE.Mesh(this.junk[this.junk.push(new THREE.PlaneGeometry(.38,.2))-1],this.panel);o.position.set(s*.575,.54,0);o.rotation.y=s*PI/2;this.root.add(o)}
    // Paper lantern cubes. Colour follows the state of the pad.
    const g=prop('paperLight')
    this.cubes=this.spots.map((spot,i)=>{
      const [u,v,U,V]=sign(spot.name),m=new THREE.ShaderMaterial({uniforms:{map:{value:signs},cell:{value:new THREE.Vector4(u,V,U-u,v-V)},heat:{value:0},uTime:shared.uTime},vertexShader:'varying vec2 q;varying vec3 n;void main(){q=uv;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:`varying vec2 q;varying vec3 n;uniform sampler2D map;uniform vec4 cell;uniform float heat,uTime;${HASH}void main(){vec2 p=q-.5;float ink=abs(n.y)>.5?0.:texture2D(map,cell.xy+q*cell.zw).a;float warm=1.-dot(p,p)*1.7,rib=.9+.1*sin(q.y*70.);
          vec3 a=mix(vec3(1.5,.82,.34),vec3(2.7,.3,.1),heat)*warm*rib*(1.+heat*.35*sin(uTime*9.));vec3 b=mix(vec3(.25,.02,.012),vec3(3.4,2.5,1.2),heat);gl_FragColor=vec4(mix(a,b,ink),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`});this.junk.push(m)
      const o=new THREE.Mesh(g,m);o.position.set(spot.x,(spot.height||0)+5.95,spot.z);o.updateMatrix();o.visible=!mapFor(shared.mapId?.value).imported;scene.add(o);return o})
    this.rise=0;this.site=-1;this.shown=''
  }
  // Returns the flame position while the fuse burns.
  update(raid,dt,now,ground,fx){
    const on=raid.planted,alarm=this.shared.uAlarm.value,plant=ground.u.uPlant.value
    raid.sites.forEach((z,i)=>{const live=on===i&&raid.winner<0;plant[i].set(on<0?z.plant||0:0,live?1:0,raid.defuse||0,raid.fuse<3?15:7);const h=this.cubes[i].material.uniforms.heat;h.value+=((live?1:min(.6,(z.plant||0)*.6))-h.value)*(1-Math.exp(-dt*6))})
    const show=on>=0&&!(raid.winner>=0&&raid.fuse<=.05)
    const point=raid.charge?{x:raid.charge.x/20,height:raid.charge.elev/20,z:raid.charge.y/20}:this.spots[on]
    if(show){
      if(this.site!==on){this.site=on;this.rise=0}
      this.root.position.set(point.x,point.height||0,point.z)
    }
    if(!show)this.site=-1;this.rise=min(1,this.rise+dt*3.4);const pop=1-(1-this.rise)**3+sin(this.rise*PI)*.16;this.root.visible=show;alarm.w=0
    if(!show)return
    const hot=raid.winner<0,shake=hot&&raid.fuse<3?(3-raid.fuse)*.006:0;this.root.scale.setScalar(max(.01,pop));this.root.rotation.set(sin(now*71)*shake,0,sin(now*83)*shake)
    const beat=.5+.5*sin(now*(raid.fuse<3?15:7));alarm.set(this.spots[on].x,(this.spots[on].height||0)+1.5,this.spots[on].z,hot?.35+.65*beat:0)
    const text=String(Math.ceil(raid.fuse)).padStart(2,'0');if(text!==this.shown){this.shown=text;const v=this.panel.uniforms.on.value;[...text].forEach((c,k)=>[...'abcdefg'].forEach((s,i)=>{v[k*7+i]=SEG[+c]?.includes(s)?1:0}))}
    if(!hot)return
    const p=cord(1-raid.fuse/(raid.charge?40:8)),x=point.x+p[0],z=point.z+p[2];p[1]+=point.height||0
    fx.sprites.put(5,x,p[1],z,.9,0,0,0,.42+.1*sin(now*50),4,2,.6);fx.sprites.put(2,x,p[1],z,1,now*20,0,0,.12+.04*sin(now*60),8,4.5,1.6,(now*7)%1)
    if(Math.random()<dt*70)fx.spark(1,x,p[1],z,(Math.random()-.5)*2.6,1+Math.random()*2.4,(Math.random()-.5)*2.6,.35,.008,[6,3.4,1.1],{gravity:7,stretch:.02,floor:point.height||0})
    if(Math.random()<dt*9)fx.spark(0,x,p[1],z,(Math.random()-.5)*.2,.9,(Math.random()-.5)*.2,1.3,.07,[.4,.36,.33],{grow:.4,alpha:.42})
  }
  dispose(){for(const o of this.junk)o.dispose()}
}
