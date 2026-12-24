// The players are tiny figures on the dining table, watched by the full-size cast.
import {Hero} from '../../../kit/character.js'
import {place} from '../../../kit/town.js'
import * as THREE from '../../../../vendor/three.js'
import {NOISE} from '../../../kit/materials.js'

export const INDOOR={top:'#3a1a12',mid:'#6d3520',low:'#a85a30',fog:'#25100a',near:19,far:78,sun:'#ffe5bd',sunPower:1.84,sunAt:[-20,24,15],sky:'#cddffc',ground:'#84513e',fill:.48,exposure:1.18}
const SOFT='float soft(float d,float w){return smoothstep(w,-w,d);}float box(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}'
function backdrop(time,joy){
  return new THREE.Mesh(new THREE.SphereGeometry(165,48,28),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{time,joy},
    vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 v;uniform float time,joy;${NOISE}${SOFT}
      vec3 spark(vec2 p,float k){float t=fract(time*.21+k),s=floor(time*.21+k);vec2 c=vec2(h31(vec3(s,k,1.))-.5,h31(vec3(s,k,2.))*.5)*vec2(.32,.24);vec2 q=p-c;float d=length(q),a=atan(q.y,q.x);
        float ray=.55+.45*cos(a*14.);vec3 col=.5+.5*cos(6.28*(h31(vec3(s,k,3.))+vec3(0.,.33,.67)));return col*ray*smoothstep(.05,.0,abs(d-.17*sqrt(t)))*(1.-t)*2.2;}
      void main(){vec3 d=normalize(v);float az=atan(d.z,d.x),el=asin(clamp(d.y,-1.,1.));vec3 c;
        float paper=.5+.5*sin(az*46.)*sin(el*52.);
        c=mix(vec3(.60,.27,.13),vec3(.74,.39,.18),smoothstep(-.2,.7,el));c*=.93+.09*paper;
        c=mix(c,vec3(.30,.11,.055),soft(el+.085,.025));c+=vec3(.5,.28,.1)*exp(-pow((el+.075)*60.,2.))*.5;
        if(d.y<-.02){vec2 p=d.xz/d.y*-42.;vec2 g=p/17.;float ch=smoothstep(-.35,.35,sin(g.x*3.14)*sin(g.y*3.14));vec3 f=mix(vec3(.30,.13,.07),vec3(.44,.23,.13),ch);
          float rug=soft(box(p,vec2(74.,58.),8.),7.);f=mix(f,mix(vec3(.46,.07,.06),vec3(.62,.34,.13),smoothstep(.2,.8,.5+.5*sin(length(p)*.32))),rug);c=mix(c,f*(1.1-.4*smoothstep(20.,150.,length(p))),smoothstep(.17,.25,-el));}
        // Night window with fireworks, and the New Year gala on television.
        vec2 w=vec2(abs(abs(az)-1.571)-.0,el-.29);float side=step(0.,az);w.x=(abs(az)-1.571);
        if(side<.5){float f=box(w,vec2(.42,.23),.02);vec3 night=mix(vec3(.02,.035,.12),vec3(.10,.10,.28),smoothstep(.2,-.2,w.y));
            night+=spark(w-vec2(-.18,0.),.1)+spark(w-vec2(.17,.03),.55)+spark(w,.8);night+=vec3(1.,.7,.35)*smoothstep(.62,.9,vnoise(vec3(w*46.,2.)))*soft(w.y+.13,.03)*.7;
            c=mix(c,night,soft(f,.012));c=mix(c,vec3(.36,.12,.06),soft(abs(f)-.018,.01)+soft(abs(w.x)-.012,.008)*soft(f,.01)+soft(abs(w.y)-.01,.008)*soft(f,.01));
            vec2 r=(abs(w)-vec2(.2,.0));float cut=length(r*vec2(1.,1.))-.075;c=mix(c,vec3(.86,.09,.07),soft(cut,.015)*(.6+.3*sin(atan(r.y,r.x)*8.)));}
        else{float f=box(w+vec2(0.,.06),vec2(.34,.19),.02);vec3 tv=mix(vec3(.75,.08,.08),vec3(1.,.55,.15),.5+.5*sin(w.x*9.+time*.9));
            for(int i=0;i<5;i++){float k=float(i);vec2 q=w-vec2(-.22+k*.11,-.13+.02*abs(sin(time*3.6+k*1.3)));tv=mix(tv,.55+.45*cos(vec3(0.,2.,4.)+k*1.7),soft(length(q*vec2(1.6,1.))-.05,.02));}
            tv+=vec3(.9,.85,.6)*soft(length(w-vec2(sin(time*.7)*.2,.0))-.08,.09)*.5;c=mix(c,tv*1.25,soft(f,.012));c=mix(c,vec3(.03,.025,.03),soft(abs(f)-.016,.008));c+=vec3(.5,.18,.08)*exp(-max(f,0.)*9.)*.35;}
        // Couplets beside the doors at both ends of the table.
        float e=min(abs(az),3.14159-abs(az));c=mix(c,vec3(.27,.10,.05),soft(box(vec2(e,el-.17),vec2(.26,.36),.01),.012));c=mix(c,vec3(.19,.06,.035),soft(abs(e)-.006,.006)*step(el,.52));
        float scroll=box(vec2(e-.36,el-.2),vec2(.05,.29),.01);c=mix(c,vec3(.83,.07,.06),soft(scroll,.012));c=mix(c,vec3(1.,.74,.26),soft(scroll+.02,.012)*smoothstep(.45,.8,vnoise(vec3((e-.36)*40.,el*24.,az>0.?3.:9.)))*.8);
        vec2 fu=mat2(.707,-.707,.707,.707)*vec2(e-.13,el-.25);float q=box(fu,vec2(.062),.005);c=mix(c,vec3(.86,.07,.06),soft(q,.01));c=mix(c,vec3(1.,.76,.3),soft(length(fu)-.03,.015));
        // Lantern strings and their bokeh. Only the nearest of each is drawn, a loop costs too much on phones.
        if(el>.25){float k=floor((az+3.0216)/.3927+.5),a=-3.0216+k*.3927;k=mod(k,16.);float dx=atan(sin(az-a),cos(az-a))*cos(el);vec2 p=vec2(dx+.008*sin(time+k),el-.55-.05*sin(k*2.1));float r=length(p*vec2(1.,1.18));
          c=mix(c,vec3(1.25,.20,.08)*(1.25-r*5.),soft(r-.075,.016));c+=vec3(1.,.42,.14)*exp(-r*9.)*.42;}
        if(el>.25){float k=floor((az+3.14159)/.2094),a=-3.14159+(k+.2+.6*h31(vec3(k,1.,2.)))*.2094;float dx=atan(sin(az-a),cos(az-a));float y=.40+.09*h31(vec3(k,4.,2.))-.05*sin(k);float r=length(vec2(dx*cos(el),el-y));float tw=.55+.45*sin(time*1.7+k*2.3);
          c+=mix(vec3(1.,.66,.24),vec3(1.,.36,.2),h31(vec3(k,7.,7.)))*soft(r-.021,.004)*tw*.55;}
        c*=(.27+.11*smoothstep(-.1,.5,el))*(1.+.12*joy);gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}))
}
const seats=[[47,-3,10],[-47,3,11],[-23,-32,1],[3,-34,2],[27,-31,4],[-27,31,7],[-3,34,3],[23,32,5]]
export class Room{
  constructor({stage,root,time}){
    this.joy={value:0};this.time=time;this.acc=0;this.phase=0
    this.shell=backdrop(time,this.joy);this.shell.renderOrder=900;this.people=seats.map(([x,z,id])=>{
      const h=new Hero(id)
      h.mesh.castShadow=false
      root.add(h.group)
      return {x,z,h,a:Math.atan2(-z,-x)}
    })
    // A full-size dining room beyond the miniature battleground.
    for(const s of [-1,1]){
      for(const x of [-43,-21.5,0,21.5,43])place(root,'arcade',x,-7,44*s,s>0?Math.PI:0,[2.56,5.6,2.6]).castShadow=false
      for(const z of [-28,0,28])place(root,'theatre',s*61,-7,z,-s*Math.PI/2,[1.17,3.65,2.25]).castShadow=false
    }
    root.add(this.shell);stage.setMood(INDOOR);this.env=stage.scene.environmentIntensity;stage.scene.environmentIntensity=.2;stage.sky.visible=false;this.stage=stage
  }
  cheer(n){this.joy.value=Math.min(1,Math.max(this.joy.value,n))}
  update(dt){
    this.joy.value=Math.max(0,this.joy.value-dt*.55)
    this.acc+=dt
    const step=this.phase===0||this.acc>=1/24
    if(!step)return
    const d=this.phase===0?dt:this.acc;this.acc=0;this.phase++
    for(const {x,z,h,a} of this.people){
      h.pose=this.joy.value>.38?'cheer':null
      h.update({x,y:-9.7,z,a,size:11.3,ground:true},d,this.time.value)
      h.mesh.castShadow=false
      h.head.rotation.z-=.21
      h.blob.visible=false
    }
  }
  dispose(){for(const {h} of this.people){h.group.removeFromParent();h.dispose()}this.stage.sky.visible=true;this.stage.scene.environmentIntensity=this.env}
}
