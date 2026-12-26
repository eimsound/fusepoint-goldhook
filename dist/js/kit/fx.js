// One pooled cloud of billboards: every spark, puff, flake, flame and shockwave in
// a single draw call. Floating words use a few extra cards.
import * as THREE from '../../vendor/three.js'
import {KIT} from './materials.js'

const MAX=1100,MAX_WORDS=10,TAU=Math.PI*2
const SHAPE={glow:0,streak:1,star:2,puff:3,paper:4,flame:5,ring:6,flake:7,drop:8,heart:9}
// n particles, outward speed, upward speed, gravity, life, size, colours, hot = brightness,
// drag, grow = size at the end, spin, from = spawn radius. `also` chains other kinds.
const KIND={
  spark:{n:16,speed:7,up:3.4,gravity:11,life:.5,size:.085,colors:['#ffd27a','#ff8a3a','#fff3cf'],hot:3,shape:'streak',drag:1.6,also:[['flash',.5]]},
  boom:{n:34,speed:10,up:6,gravity:9,life:.85,size:.11,colors:['#ffcf66','#ff5a3c','#ff9ad0','#8fd8ff'],hot:3.2,shape:'streak',drag:2,also:[['flash',1.5],['ring',1.1],['smoke',.7],['paper',.8]]},
  dust:{n:9,speed:2.4,up:1.1,gravity:-.5,life:.62,size:.2,colors:['#eef3fb','#d3dcec'],hot:1,shape:'puff',drag:3.2,grow:2.4,alpha:.62,from:.25},
  gold:{n:11,speed:2.6,up:4.4,gravity:9,life:.62,size:.13,colors:['#ffdf80','#ffb52e','#fff1b8'],hot:1.7,shape:'star',drag:1,spin:7,also:[['flash',.32]]},
  star:{n:11,speed:5.6,up:4.4,gravity:7,life:.72,size:.24,colors:['#fff6cf','#ffe27a','#ffc23a'],hot:1.5,shape:'star',drag:2,spin:8,also:[['ring',.8],['flash',1]]},
  flash:{n:1,speed:0,up:0,gravity:0,life:.16,size:1.3,colors:['#ffe9c0'],hot:1.6,shape:'glow',grow:1.5},
  ring:{n:1,speed:0,up:0,gravity:0,life:.42,size:.35,colors:['#fff0cf'],hot:1.1,shape:'ring',grow:6,alpha:.55},
  puff:{n:14,speed:3,up:2.2,gravity:.8,life:.85,size:.26,colors:['#f4f8ff','#dbe6f7'],hot:1,shape:'puff',drag:3,grow:2.6,alpha:.8,from:.2,also:[['flakes',.8]]},
  flakes:{n:14,speed:3.4,up:4,gravity:9,life:.7,size:.055,colors:['#ffffff','#dfeaff'],hot:1.1,shape:'flake',drag:1},
  paper:{n:20,speed:5,up:5.5,gravity:5,life:1.5,size:.075,colors:['#e2301f','#c61d14','#ff5b38','#f7c04a'],hot:1,shape:'paper',drag:2.4,spin:10},
  confetti:{n:44,speed:5.5,up:8,gravity:5.5,life:2.1,size:.09,colors:['#ff4a3c','#ffd24a','#ff7fb5','#58d4a0','#5fb0ff','#fff4d6'],hot:1.05,shape:'paper',drag:2.1,spin:11},
  smoke:{n:9,speed:1.5,up:2,gravity:-1.2,life:1.25,size:.32,colors:['#8d8a92','#b7b2b6','#6d6a74'],hot:.8,shape:'puff',drag:2,grow:2.7,alpha:.42,from:.25},
  steam:{n:3,speed:.35,up:1.1,gravity:-.5,life:1.3,size:.2,colors:['#ffffff'],hot:1,shape:'puff',drag:.8,grow:3,alpha:.26,from:.14},
  fire:{n:5,speed:.45,up:1.5,gravity:-2.4,life:.55,size:.24,colors:['#ff9a2e','#ffcf55','#ff5a1c'],hot:2.4,shape:'flame',drag:1,grow:.35,from:.16},
  ember:{n:2,speed:.6,up:1.8,gravity:-1.2,life:1.3,size:.035,colors:['#ffb44a','#ff7a2a'],hot:3.4,shape:'glow',drag:.5,from:.25},
  trail:{n:2,speed:.7,up:.3,gravity:.5,life:.36,size:.1,colors:['#ffd68a','#ff8a3a'],hot:2.6,shape:'glow',grow:.2,from:.05},
  sweat:{n:3,speed:1.8,up:2.6,gravity:9,life:.5,size:.075,colors:['#bfe6ff'],hot:1.3,shape:'drop'},
  heart:{n:5,speed:1,up:2.4,gravity:-.4,life:1.1,size:.17,colors:['#ff5b8a','#ff8fb0'],hot:1.2,shape:'heart',drag:1.6},
  splash:{n:18,speed:3.6,up:5.4,gravity:13,life:.7,size:.085,colors:['#d8f0ff','#ffffff'],hot:1.1,shape:'drop',drag:.5},
  coins:{n:14,speed:3.2,up:7,gravity:14,life:1,size:.1,colors:['#ffd257','#ffb021'],hot:1.6,shape:'paper',spin:16,drag:.4},
  slam:{n:0,also:[['star',1.1],['puff',.8]]}
}
export const FX=Object.keys(KIND)
// Decoration has an independent budget. Geometry used for a rule or a
// confirmed hit lives outside this cloud, even at maximum GPU pressure.
const rates={low:[.23,72],medium:[.38,144],high:[.50,224]}
const embers=['#ffad58','#ff7640','#ffe6ab']
const tones=new Map(),tone=c=>{if(!tones.has(c))tones.set(c,new THREE.Color(c));return tones.get(c)}
export class Fx{
  constructor(scene,stage){
    this.stage=stage
    this.live=[];this.free=[];this.scratch=[];this.head=0
    const g=this.geometry=new THREE.InstancedBufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);g.instanceCount=0
    this.data={at:new Float32Array(MAX*4),tone:new Float32Array(MAX*4),way:new Float32Array(MAX*4),misc:new Float32Array(MAX*2)}
    for(const k in this.data)g.setAttribute(k,new THREE.InstancedBufferAttribute(this.data[k],k==='misc'?2:4).setUsage(THREE.DynamicDrawUsage))
    this.mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
      uniforms:{light:KIT.rim},
      // at: position, size. tone: colour, alpha. way: velocity, spin angle. misc: shape, seed.
      vertexShader:`attribute vec4 at,tone,way;attribute vec2 misc;varying vec2 q;varying vec4 c;varying float shape,seed;
        void main(){q=position.xy;c=tone;shape=misc.x;seed=misc.y;vec4 m=viewMatrix*vec4(at.xyz,1.);float s=at.w;
          if(shape>5.5&&shape<6.5){m=viewMatrix*vec4(at.xyz+vec3(position.x*s,.06,position.y*s),1.);}
          else if(shape>.5&&shape<1.5||shape>7.5&&shape<8.5){vec3 v=mat3(viewMatrix)*way.xyz;float l=length(v.xy);vec2 u=l>.01?v.xy/l:vec2(0.,1.);m.xy+=u*position.y*(s+l*(shape<2.?.045:.015))+vec2(u.y,-u.x)*position.x*s;}
          else{float a=way.w;vec2 p=position.xy;if(shape>3.5&&shape<4.5)p*=vec2(.7,cos(a*1.7+seed*9.));if(shape>4.5&&shape<5.5)p.y*=1.5;float k=cos(a),n=sin(a);m.xy+=mat2(k,n,-n,k)*p*s;}
          gl_Position=projectionMatrix*m;}`,
      fragmentShader:`precision highp sampler3D;varying vec2 q;varying vec4 c;varying float shape,seed;uniform vec3 light;
        float h21(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
        float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
        void main(){float d=length(q),a=0.;vec3 t=c.rgb;float add=0.;
          #ifdef TONE_MAPPING
          t/=max(1.,max(t.r,max(t.g,t.b))*1.1);t=max(mix(vec3(dot(t,vec3(.33))),t,1.35),0.);
          #endif
          if(shape<.5){a=pow(max(0.,1.-d),2.);add=1.;}
          else if(shape<1.5){a=pow(max(0.,1.-d),1.4);t=t*(1.+a*.6)+a*a*.35;add=.9;}
          else if(shape<2.5){float u=abs(fract(atan(q.x,q.y)*.79577+.5)-.5)*2.,r=mix(.97,.47,pow(u,.62));a=smoothstep(r+.03,r-.05,d);t=mix(t*1.35,t*.72,smoothstep(r-.3,r-.06,d));}
          else if(shape<3.5){float n=vn(q*1.9+seed*37.)*.65+vn(q*4.3+seed*11.)*.35;a=smoothstep(1.,.25,d+(n-.5)*.75);a*=a*smoothstep(1.,.72,d);t*=mix(.62,1.12,smoothstep(-.8,.7,q.y+(n-.5)*1.4));t+=light*.16*smoothstep(.2,.9,d);}
          else if(shape<4.5){a=1.;t*=.75+.5*step(0.,q.x*q.y+.2);}
          else if(shape<5.5){float n=vn(vec2(q.x*1.7,q.y*1.4-seed*20.));float w=(.62-q.y*.42)*(.7+.6*n);a=smoothstep(w,w*.25,abs(q.x))*smoothstep(1.,.35,abs(q.y));t=mix(t*vec3(1.,.72,.5),t*vec3(1.1,1.15,1.2)+vec3(.3,.2,0.),smoothstep(.55,.0,length(q-vec2(0.,-.35))));add=.3;}
          else if(shape<6.5){a=smoothstep(1.,.93,d)*smoothstep(.62,.95,d);a*=a;add=.6;
            #ifdef TONE_MAPPING
            a*=.5;
            #endif
          }
          else if(shape<7.5){a=smoothstep(1.,.35,d);}
          else if(shape<8.5){vec2 p=vec2(q.x*(1.25+q.y*.55),q.y);a=smoothstep(1.,.75,length(p));t+=smoothstep(.45,.1,length(q-vec2(-.25,-.25)))*.9;}
          else{vec2 p=vec2(q.x,q.y+.1)*1.25;p.y-=sqrt(abs(p.x))*.55;a=smoothstep(1.,.88,length(p*vec2(1.,1.1)));t*=1.+.3*smoothstep(.5,.0,length(q-vec2(-.3,.3)));}
          a*=c.a;if(a<.004)discard;gl_FragColor=vec4(t,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor=vec4(gl_FragColor.rgb*a,a*(1.-add));
        }`}))
    this.mesh.name='Decoration / particles';this.mesh.frustumCulled=false;this.mesh.renderOrder=15;scene.add(this.mesh);this.scene=scene;this.words=[]
  }
  // `color` replaces the kind's own palette.
  burst(kind,x,y,z,scale=1,color){
    const k=KIND[kind]||KIND.spark,L=this.live,size=k.size*(k.n===1?scale:Math.sqrt(scale))
    let count=k.n
    const play=this.inPlay
    if(play){
      const pressure=this.stage?.pressure||0
      const [factor,limit]=rates[pressure>=2?'low':this.stage?.quality]||rates.medium
      if(kind==='flash'||L.length>=limit)return
      count=Math.min(limit-L.length,Math.ceil(count*factor))
    }
    const palette=play&&kind==='boom'?embers:k.colors
    for(let j=0;j<count;j++){
      // When full, overwrite the oldest slot without shifting the rest of the cloud.
      let p
      if(L.length===MAX){p=L[this.head];this.head=(this.head+1)%MAX}
      else{p=this.free.pop()||{};L.push(p)}
      const a=count>6?(j+Math.random())/count*TAU:Math.random()*TAU,dx=Math.cos(a),dz=Math.sin(a)
      const s=k.speed*(.35+Math.random()*.65)*scale,r=(k.from||0)*Math.sqrt(Math.random())*scale
      p.k=k;p.c=tone(color||palette[Math.floor(Math.random()*palette.length)])
      p.x=x+dx*r;p.y=y+(k.from?Math.random()*r:0);p.z=z+dz*r
      p.vx=dx*s;p.vy=k.up*(k.n===1?0:.25+Math.random()*.9)*scale;p.vz=dz*s
      p.age=0;p.life=k.life*(k.n===1?1:.65+Math.random()*.6);p.size=size*(k.n===1?1:.65+Math.random()*.7)*(play?.74:1)
      if(play&&k.n!==1){
        p.life*=k.shape==='paper'||k.shape==='puff'?.55:.76
        p.vx*=.78;p.vz*=.78
      }
      p.rot=k.shape==='heart'?Math.random()*.6-.3:Math.random()*TAU;p.spin=(k.spin||0)*(Math.random()-.5)*2;p.seed=Math.random()
    }
    if(k.also)for(const [name,f] of k.also){
      if(play&&['flash','paper','ring'].includes(name))continue
      this.burst(name,x,y,z,scale*f,name==='flash'||name==='ring'?color:undefined)
    }
  }
  // Prepare distinct pickup values without repainting the same hidden card.
  primeText(renderer,words,color='#ffe07a'){
    if(this.words.length<MAX_WORDS||this.words.some(w=>!w.mesh.visible))renderer.initTexture(this.card(words,color,true).map)
  }
  card(words,color,prime=false){
    let w
    for(const o of this.words)if(!o.mesh.visible){
      if(o.words===words&&o.color===color)return o
      if(!w||w.primed&&!o.primed)w=o
    }
    if(this.words.length<MAX_WORDS&&(prime||w?.primed))w=null
    if(!w){
      if(this.words.length>=MAX_WORDS)w=this.words.reduce((a,b)=>a.age/a.life>b.age/b.life?a:b)
      else{
        const c=document.createElement('canvas');c.width=320;c.height=96;const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace
        map.generateMipmaps=false;map.minFilter=THREE.LinearFilter
        w={c,map,mesh:new THREE.Sprite(new THREE.SpriteMaterial({map,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,fog:false}))}
        w.mesh.visible=false;w.mesh.renderOrder=30;this.scene.add(w.mesh);this.words.push(w)
      }
    }
    if(w.words===words&&w.color===color)return w
    const g=w.c.getContext('2d');g.clearRect(0,0,320,96);g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';let px=66;g.font=`900 ${px}px "PingFang SC","Microsoft YaHei",sans-serif`
    const wide=g.measureText(words).width;if(wide>296)g.font=`900 ${px=Math.floor(px*296/wide)}px "PingFang SC","Microsoft YaHei",sans-serif`
    g.lineWidth=15;g.strokeStyle='#3a0d10';g.strokeText(words,160,50);g.lineWidth=5;g.strokeStyle='#fff7e0';g.strokeText(words,160,49);g.fillStyle=color;g.fillText(words,160,49);w.map.needsUpdate=true
    w.words=words;w.color=color;w.primed=prime
    return w
  }
  // Floating words such as "+3" or "撞!". Up to ten at once.
  text(words,x,y,z,{color='#ffe07a',size=.62,life=1.1,rise=1.5}={}){
    const w=this.card(words,color)
    w.x=x;w.y=y;w.z=z;w.age=0;w.life=life;w.rise=rise;w.size=size;w.mesh.visible=true
  }
  update(dt){
    // Compact in place unless the cloud wrapped. Preserve the original blend order.
    const {at,tone:col,way,misc}=this.data,L=this.live,out=this.head?this.scratch:L
    let n=0,last,drag,j=this.head
    for(let i=0;i<L.length;i++){
      const p=L[j++],k=p.k;if(j===MAX)j=0
      p.age+=dt;if(p.age>=p.life){this.free.push(p);continue}
      if(k!==last){drag=k.drag?Math.exp(-k.drag*dt):1;last=k}
      const f=p.age/p.life;p.vx*=drag;p.vz*=drag;p.vy=(p.vy-k.gravity*dt)*(k.gravity<6?drag:1)
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.rot+=p.spin*dt
      const grow=k.grow?1+(k.grow-1)*(1-(1-f)*(1-f)):1,fade=(k.alpha??1)*(k.shape==='puff'?Math.min(1,f*9)*(1-f):k.shape==='paper'||k.shape==='star'||k.shape==='heart'?Math.min(1,(1-f)*4):1-f*f)
      const o=n*4,h=this.inPlay?Math.min(k.hot,1.65):k.hot
      at[o]=p.x;at[o+1]=p.y;at[o+2]=p.z;at[o+3]=p.size*grow*(k.shape==='star'?Math.min(1,f*8)*(1-f*.5):1)
      col[o]=p.c.r*h;col[o+1]=p.c.g*h;col[o+2]=p.c.b*h;col[o+3]=fade
      way[o]=p.vx;way[o+1]=p.vy;way[o+2]=p.vz;way[o+3]=p.rot;misc[n*2]=SHAPE[k.shape];misc[n*2+1]=p.seed
      out[n++]=p
    }
    if(this.head){this.head=0;this.live=out;this.scratch=L}
    out.length=n;this.geometry.instanceCount=n;this.mesh.visible=n>0
    if(n)for(const k in this.data){const a=this.geometry.attributes[k];a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true}
    for(const w of this.words){
      if(!w.mesh.visible)continue
      w.age+=dt;const f=w.age/w.life;if(f>=1){w.mesh.visible=false;continue}
      const pop=f<.14?f/.14*1.25:1+.25*Math.max(0,1-(f-.14)*7),s=w.size*pop
      w.mesh.position.set(w.x,w.y+w.rise*(1-(1-f)*(1-f)),w.z);w.mesh.scale.set(s*3.33,s,1);w.mesh.material.opacity=Math.min(1,(1-f)*3.5)
    }
  }
  clear(){
    while(this.live.length)this.free.push(this.live.pop())
    this.head=0;this.mesh.visible=false;this.geometry.instanceCount=0
    for(const w of this.words)w.mesh.visible=false
  }
  dispose(){
    this.live.length=this.free.length=this.scratch.length=0
    this.geometry.dispose();this.mesh.material.dispose();this.mesh.removeFromParent()
    for(const w of this.words){w.map.dispose();w.mesh.material.dispose();w.mesh.removeFromParent()}this.words=[]
  }
}
