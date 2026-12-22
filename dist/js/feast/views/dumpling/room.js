// The living room around the table, painted out of focus: the players are tiny, so
// grandma is a warm blur the size of a mountain.
import * as THREE from '../../../../vendor/three.js'
import {NOISE} from '../../../kit/materials.js'

export const INDOOR={top:'#3a1a12',mid:'#6d3520',low:'#a85a30',fog:'#25100a',near:52,far:175,sun:'#ffe2b4',sunPower:1.5,sunAt:[-13,27,10],sky:'#ffdcb4',ground:'#8a3a28',fill:.4,exposure:1.42}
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
// Ten relatives of the relatives, drawn with soft distance fields on one mesh.
const FOLK=[
  // x, y, z, width, face, shirt, hair, skin
  [47,-8,-3,30,0,'#7a2f63','#dcd6d0','#f1bf98'],[-47,-8,3,31,1,'#2f4a68','#e8e4de','#e9b088'],
  [-23,-8,-32,26,2,'#c43a2e','#231713','#efb78d'],[3,-8,-34,26,3,'#d98a2c','#4a2318','#f4c39f'],[27,-8,-31,24,4,'#2f8a72','#1f1512','#f6caa6'],
  [-27,-8,31,24,4,'#d2476e','#2a1a14','#f6caa6'],[-3,-8,34,26,2,'#4a5f3a','#2a1c15','#e6ac82'],[23,-8,32,26,3,'#b52a3a','#6b3420','#f3c09c']
]
function folk(time,joy){
  const g=new THREE.InstancedBufferGeometry(),src=new THREE.PlaneGeometry(1,1),n=FOLK.length;g.index=src.index;g.attributes.position=src.attributes.position;g.attributes.uv=src.attributes.uv
  const put=(name,size,fn)=>g.setAttribute(name,new THREE.InstancedBufferAttribute(Float32Array.from(FOLK.flatMap(fn)),size)),rgb=c=>new THREE.Color(c).toArray()
  put('aAt',4,o=>o.slice(0,4));put('aKind',1,o=>[o[4]]);put('aCoat',3,o=>rgb(o[5]));put('aHair',3,o=>rgb(o[6]));put('aSkin',3,o=>rgb(o[7]));g.instanceCount=n
  const mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,fog:false,uniforms:{time,joy},
    vertexShader:`attribute vec4 aAt;attribute float aKind;attribute vec3 aCoat,aHair,aSkin;varying vec2 vP;varying float vK,vS;varying vec3 vCoat,vHair,vSkin;uniform float time,joy;
      void main(){vP=vec2(position.x*2.,(position.y+.5)*2.);vK=aKind;vCoat=aCoat;vHair=aHair;vSkin=aSkin;vS=aAt.x+aAt.z;vec3 at=aAt.xyz;vec3 r=normalize(vec3(at.z,0.,-at.x));if(dot(r,vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]))<0.)r=-r;
        float sway=sin(time*.7+vS)*.5*position.y;vec3 p=at+r*(position.x*aAt.w+sway)+vec3(0.,(position.y+.5)*aAt.w*1.05+sin(time*1.2+vS)*.18+joy*abs(sin(time*9.+vS))*1.6,0.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec2 vP;varying float vK,vS;varying vec3 vCoat,vHair,vSkin;uniform float time,joy;${NOISE}${SOFT}
      void main(){vec2 p=vP;float w=.030;vec4 o=vec4(0.);
        #define LAY(c,d) {float a_=soft(d,w);o.rgb=mix(o.rgb,c,a_);o.a=max(o.a,a_);}
        float tilt=sin(time*.6+vS)*.05;vec2 h=p-vec2(tilt,1.30);h=mat2(cos(tilt),-sin(tilt),sin(tilt),cos(tilt))*h;
        vec3 knit=vCoat*(.86+.16*sin(p.x*46.)*sin(p.y*40.));float yoke=smoothstep(.02,.0,abs(fract(p.y*5.)-.5)-.13);knit=mix(knit,mix(vCoat*1.5+.1,vec3(1.,.88,.66),.5),yoke*step(.62,p.y)*(.5+.5*sin(p.x*30.)));
        if(vK<.5){LAY(vHair*.8,length(h-vec2(0.,.42))-.15)} if(vK>2.5&&vK<3.5){LAY(vHair*.85,length(h*vec2(.92,.88)-vec2(0.,.02))-.41-.025*sin(atan(h.y,h.x)*13.))}
        LAY(knit*.92,box(p-vec2(0.,.28),vec2(.58-.16*smoothstep(.3,.9,p.y),.66),.3)) LAY(knit*.8,abs(p.x)-.008-step(vK,1.5)*.012+step(.86,p.y)*2.)
        LAY(vSkin*.8,box(p-vec2(0.,.93),vec2(.12,.12),.05)) LAY(mix(vCoat*1.3,vec3(1.,.93,.82),.45),box(p-vec2(0.,.875),vec2(.2,.045),.04))
        LAY(vSkin,length(h*vec2(1.,.93))-.31) LAY(vSkin*.95,length(vec2(abs(h.x)-.31,h.y+.02))-.065)
        float hair=vK<.5?max(length(h*vec2(.96,.9)-vec2(0.,.03))-.335,-(h.y-.15+.6*h.x*h.x)):vK<1.5?max(length(vec2(abs(h.x)-.27,h.y-.05)*vec2(1.2,.8))-.11,-1.):vK<2.5?max(length(h*vec2(.95,.9)-vec2(0.,.03))-.34,-(h.y-.17-.05*sin(h.x*19.))):vK<3.5?max(length(h*vec2(.93,.86)-vec2(0.,.04))-.36,-(h.y-.12+.9*h.x*h.x-.03*sin(h.x*25.))):max(length(h*vec2(.95,.88)-vec2(0.,.03))-.34,-(h.y-.12-.06*abs(sin(h.x*15.))));LAY(vHair,hair)
        float blink=step(.965,fract(time*.23+vS*.13));vec2 e=vec2(abs(h.x)-.115,h.y-.035);float happy=max(joy,blink);
        float open=length(e*vec2(1.,.8))-.037,shut=max(abs(length(e+vec2(0.,.035))-.055)-.011,-(e.y+.012));LAY(vec3(.13,.06,.045),mix(open,shut,step(.4,happy)))
        LAY(vHair*.75,max(abs(length(e-vec2(0.,-.02))-.115)-.012,-(e.y-.075)))
        if(vK<1.5){LAY(vec3(.85,.62,.24),abs(length(e)-.093)-.009) LAY(vec3(.85,.62,.24),box(h-vec2(0.,.045),vec2(.03,.007),.004))}
        LAY(mix(vSkin,vec3(.95,.38,.3),.5),length(vec2(abs(h.x)-.19,h.y+.075)*vec2(1.,1.4))-.05) LAY(mix(vSkin,vec3(.8,.35,.25),.35),length((h+vec2(0.,.05))*vec2(1.,1.2))-.042)
        float m=.035+.075*joy;vec2 q=h+vec2(0.,.125);LAY(vec3(.45,.09,.07),max(length(q*vec2(.115/m*.62,1.)*vec2(m/.09,.9))-.095,q.y-.0)) 
        if(vK>1.5&&vK<2.5){LAY(vHair,length(vec2(abs(h.x)-.055,h.y+.105)*vec2(.62,1.7))-.043)} if(vK>.5&&vK<1.5){LAY(vHair,max(length(h*vec2(1.2,.8)+vec2(0.,.2))-.13,h.y+.17))}
        // Sleeves on the table edge, with hands ready to clap.
        vec2 a=vec2(abs(p.x)-.4+.12*joy*sin(time*15.),p.y-.7-.1*joy-.012*sin(time*1.3+vS+sign(p.x)));LAY(knit*.7,box(mat2(.96,.28,-.28,.96)*a+vec2(0.,.015),vec2(.27,.115),.11)) LAY(knit*1.12,box(mat2(.96,.28,-.28,.96)*a,vec2(.27,.095),.095)) LAY(vSkin*1.04,length((a+vec2(.27,.07))*vec2(.86,1.12))-.085) LAY(vSkin*.86,abs(length((a+vec2(.31,.075))*vec2(.6,1.4))-.05)-.004)
        o.rgb*=.55+.5*smoothstep(0.,1.5,p.y)+.12*smoothstep(-.4,.5,p.x);o.rgb+=vec3(.6,.3,.12)*.18*smoothstep(.4,1.6,p.y);o.rgb=mix(o.rgb*.42,vec3(.17,.07,.035),.16);if(o.a<.004)discard;gl_FragColor=o;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}))
  mesh.frustumCulled=false;return mesh
}
export class Room{
  constructor({stage,root,time}){
    this.joy={value:0};this.time=time
    this.shell=backdrop(time,this.joy);this.shell.renderOrder=-20;this.people=folk(time,this.joy);this.people.renderOrder=-10
    root.add(this.shell,this.people);stage.setMood(INDOOR);this.env=stage.scene.environmentIntensity;stage.scene.environmentIntensity=.2;stage.sky.visible=false;this.stage=stage
  }
  cheer(n){this.joy.value=Math.min(1,Math.max(this.joy.value,n))}
  // White china fills half the picture here, so only real light sources may bloom.
  update(dt){this.joy.value=Math.max(0,this.joy.value-dt*.55);const b=this.stage.bloom;if(b){b.threshold=1.3;b.strength=.32}}
  dispose(){const b=this.stage.bloom;if(b){b.threshold=.92;b.strength=.42}this.stage.sky.visible=true;this.stage.scene.environmentIntensity=this.env}
}
