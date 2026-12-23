// Procedural surface library. One physically based shader draws every surface in
// the game. Its parameters come from uniforms (`material`) or from vertex
// attributes (`surface`), so a prop made of ten materials is still one draw call.
// No image is ever loaded: noise is a small generated volume, writing is a
// canvas drawn with the system font.
import * as THREE from '../../vendor/three.js'

export const NOISE=`
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vnoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float r=0.,a=.5;for(int i=0;i<4;i++){r+=a*vnoise(p);p=p*2.03+7.1;a*=.5;}return r;}`

// State shared by every kit shader. Stage fills it in.
export const KIT={quality:'high',qIdx:0,rim:{value:new THREE.Color(.5,.6,.9)},time:{value:0},noise:{value:null},ink:{value:null}}

const PATTERNS=['plain','wood','quilt','floral','puffer','knit','fur','brocade','plaid','tiger','china','brick','roof','lantern','ink','fret','skin','scales','sequin','weave','rope','teeth','snow','brushed','basket','wave','leaf','crackle','straw']
const ID=Object.fromEntries(PATTERNS.map((k,i)=>[k,i]))

// base colour, wear colour, roughness, metalness, noise scale, wear amount, bump,
// pattern, repeats per metre, subsurface amount
export const LOOK={
  lacquer:{color:'#a81f1c',wear:'#4b0d0f',rough:.24,scale:3,amount:.35,bump:.12},
  gold:{color:'#e8b04a',wear:'#8a5418',rough:.26,metal:1,scale:6,amount:.3,bump:.15,pat:'brushed',rep:6},
  wood:{color:'#7a4a2a',wear:'#3b2114',rough:.72,scale:4,amount:.4,bump:.5,pat:'wood',rep:1.6,grain:1},
  brick:{color:'#6f6660',wear:'#3d3936',rough:.88,scale:5,amount:.6,bump:.7},
  bricks:{color:'#77706a',wear:'#a9a096',rough:.9,scale:5,amount:.35,bump:.9,pat:'brick',rep:4},
  tile:{color:'#34424a',wear:'#1c2529',rough:.5,scale:5,amount:.5,bump:.4},
  roof:{color:'#46525a',wear:'#1f272c',rough:.6,scale:5,amount:.4,bump:.9,pat:'roof',rep:4},
  plaster:{color:'#e2d6c0',wear:'#a28f77',rough:.93,scale:2.4,amount:.5,bump:.35},
  snow:{color:'#e2eaf5',wear:'#a9c0dc',rough:.82,scale:1.4,amount:.45,bump:.5,pat:'snow',sss:.5},
  stone:{color:'#77787a',wear:'#43474c',rough:.84,scale:2.2,amount:.65,bump:.8},
  cloth:{color:'#c93a32',wear:'#8c1f22',rough:.92,scale:5,amount:.25,bump:.35,pat:'weave',rep:26},
  quilt:{color:'#c93a32',wear:'#7e191b',rough:.86,scale:5,amount:.18,bump:1,pat:'quilt',rep:8},
  floral:{color:'#c8283c',wear:'#f27fa6',rough:.82,scale:5,amount:.1,bump:1,pat:'floral',rep:6},
  puffer:{color:'#f0a02c',wear:'#a5601a',rough:.42,scale:6,amount:.15,bump:1,pat:'puffer',rep:8,sss:.2},
  knit:{color:'#e8e0d4',wear:'#9b8f82',rough:.95,scale:5,amount:.15,bump:1,pat:'knit',rep:22,sss:.2},
  fur:{color:'#c9a47a',wear:'#6b4a30',rough:1,scale:6,amount:.3,bump:1,pat:'fur',rep:16,sss:.5},
  brocade:{color:'#8f2430',wear:'#e8b04a',rough:.5,scale:5,amount:.1,bump:.7,pat:'brocade',rep:5},
  plaid:{color:'#b5423a',wear:'#22303f',rough:.9,scale:5,amount:.1,bump:.3,pat:'plaid',rep:7},
  tigerskin:{color:'#f0a030',wear:'#2a1510',rough:.95,scale:6,amount:.1,bump:.6,pat:'tiger',rep:7,sss:.3},
  china:{color:'#f1f5f4',wear:'#234a9c',rough:.09,scale:3,amount:0,bump:.02,pat:'china',rep:6},
  sequin:{color:'#8a56d0',wear:'#e9b8ff',rough:.3,metal:.5,scale:4,amount:.1,bump:.3,pat:'sequin',rep:26},
  scales:{color:'#e2582c',wear:'#ffc070',rough:.28,scale:5,amount:.1,bump:.7,pat:'scales',rep:14,sss:.25},
  fret:{color:'#8c1c1a',wear:'#ecb850',rough:.5,scale:5,amount:0,bump:.4,pat:'fret',rep:10},
  wave:{color:'#23507a',wear:'#ecc670',rough:.6,scale:5,amount:0,bump:.4,pat:'wave',rep:8},
  rope:{color:'#b08a54',wear:'#5b4223',rough:.95,scale:6,amount:.2,bump:1,pat:'rope',rep:12},
  basket:{color:'#c99a55',wear:'#6d4820',rough:.78,scale:6,amount:.25,bump:1,pat:'basket',rep:14},
  straw:{color:'#caa65a',wear:'#6f5322',rough:.95,scale:6,amount:.3,bump:1,pat:'straw',rep:9},
  leaf:{color:'#4f9a3c',wear:'#cfe8a0',rough:.55,scale:5,amount:.1,bump:.5,pat:'leaf',rep:6,sss:.6},
  skin:{color:'#f0bf98',wear:'#dd8f72',rough:.55,scale:3,amount:.14,bump:.02,pat:'skin',sss:1},
  porcelain:{color:'#f4f6f3',wear:'#cfd9dd',rough:.1,scale:3,amount:.15,bump:.01},
  celadon:{color:'#8fc2ad',wear:'#5f9784',rough:.09,scale:3,amount:.3,bump:.02,pat:'crackle',rep:8,sss:.2},
  steel:{color:'#8d959a',wear:'#4d4742',rough:.38,metal:.9,scale:7,amount:.5,bump:.25,pat:'brushed',rep:5},
  rubber:{color:'#22252a',wear:'#3a3d42',rough:.9,scale:12,amount:.4,bump:.3},
  dough:{color:'#f6ead2',wear:'#dcc29a',rough:.6,scale:5,amount:.3,bump:.16,sss:.85},
  paper:{color:'#f0c27a',wear:'#d98f43',rough:.95,scale:9,amount:.3,bump:.1,sss:.8},
  silk:{color:'#d92f22',wear:'#7e0f10',rough:.8,scale:4,amount:.2,bump:.2,pat:'lantern',rep:1,sss:.6},
  ice:{color:'#7cc4ee',wear:'#e4f6ff',rough:.07,scale:2.5,amount:.6,bump:.5,sss:1,glow:.1},
  ink:{color:'#b8201c',wear:'#1a1210',rough:.85,scale:5,amount:0,bump:.1,pat:'ink'},
  teeth:{color:'#fbf6ea',wear:'#c9b9a0',rough:.2,scale:3,amount:0,bump:.3,pat:'teeth',rep:1},
  glossy:{color:'#141114',wear:'#141114',rough:.08,scale:3,amount:0,bump:0},
  leather:{color:'#5a3320',wear:'#2d1710',rough:.48,scale:9,amount:.45,bump:.5}
}

// 48³ volume: fbm, a second fbm, cell distance, white noise. It tiles, so any
// scale works, and its mip chain keeps distant surfaces from shimmering.
function volume(){
  const N=48,N3=N*N*N,data=new Uint8Array(N3*4);let seed=77
  const rnd=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  const layer=(ch,cells,gain)=>{
    const L=new Float32Array(cells*cells*cells);for(let i=0;i<L.length;i++)L[i]=rnd()
    const i0=new Int32Array(N),i1=new Int32Array(N),ff=new Float32Array(N)
    for(let i=0;i<N;i++){const f=i/N*cells,a=f|0,t=f-a;i0[i]=a%cells;i1[i]=(a+1)%cells;ff[i]=t*t*(3-2*t)}
    let o=0
    for(let z=0;z<N;z++){const z0=i0[z]*cells,z1=i1[z]*cells,fz=ff[z],iz=1-fz
      for(let y=0;y<N;y++){const y0=i0[y],y1=i1[y],fy=ff[y],iy=1-fy,a=(z0+y0)*cells,b=(z0+y1)*cells,c=(z1+y0)*cells,d=(z1+y1)*cells
        for(let x=0;x<N;x++,o++){const x0=i0[x],x1=i1[x],fx=ff[x],m=1-fx
          const p=(L[a+x0]*m+L[a+x1]*fx)*iy+(L[b+x0]*m+L[b+x1]*fx)*fy
          const q=(L[c+x0]*m+L[c+x1]*fx)*iy+(L[d+x0]*m+L[d+x1]*fx)*fy
          ch[o]+=(p*iz+q*fz)*gain
        }}}
  }
  const r=new Float32Array(N3),g=new Float32Array(N3)
  layer(r,4,.54);layer(r,8,.29);layer(r,16,.17);layer(g,6,.58);layer(g,16,.42)
  const C=6,CC=C*C,P=new Float32Array(C*CC*3)
  for(let i=0;i<P.length;i++)P[i]=rnd()
  const scale=C/N
  for(let z=0,o=0;z<N;z++){
    const fz=z*scale,iz=fz|0
    const zc0=((iz-1+C)%C)*CC,zc1=iz*CC,zc2=((iz+1)%C)*CC
    const dz0=iz-1-fz,dz1=iz-fz,dz2=iz+1-fz
    for(let y=0;y<N;y++){
      const fy=y*scale,iy=fy|0
      const yc0=((iy-1+C)%C)*C,yc1=iy*C,yc2=((iy+1)%C)*C
      const dy0=iy-1-fy,dy1=iy-fy,dy2=iy+1-fy
      for(let x=0;x<N;x++,o++){
        const fx=x*scale,ix=fx|0
        const xc0=(ix-1+C)%C,xc1=ix,xc2=(ix+1)%C
        const dx0=ix-1-fx,dx1=ix-fx,dx2=ix+1-fx
        let best=9
        for(let kz=0;kz<3;kz++){
          const zc=kz===0?zc0:kz===1?zc1:zc2,dzb=kz===0?dz0:kz===1?dz1:dz2
          for(let ky=0;ky<3;ky++){
            const zy=zc+(ky===0?yc0:ky===1?yc1:yc2),dyb=ky===0?dy0:ky===1?dy1:dy2
            let idx=(zy+xc0)*3,dx=dx0+P[idx],dy=dyb+P[idx+1],dz=dzb+P[idx+2],d2=dx*dx+dy*dy+dz*dz
            if(d2<best)best=d2
            idx=(zy+xc1)*3;dx=dx1+P[idx];dy=dyb+P[idx+1];dz=dzb+P[idx+2];d2=dx*dx+dy*dy+dz*dz
            if(d2<best)best=d2
            idx=(zy+xc2)*3;dx=dx2+P[idx];dy=dyb+P[idx+1];dz=dzb+P[idx+2];d2=dx*dx+dy*dy+dz*dz
            if(d2<best)best=d2
          }
        }
        const b=o*4
        data[b]=r[o]*255;data[b+1]=g[o]*255;data[b+2]=Math.min(1,Math.sqrt(best))*255;data[b+3]=rnd()*255
      }
    }
  }
  const t=new THREE.Data3DTexture(data,N,N,N)
  t.format=THREE.RGBAFormat;t.type=THREE.UnsignedByteType;t.wrapS=t.wrapT=t.wrapR=THREE.RepeatWrapping
  t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.unpackAlignment=1;t.needsUpdate=true
  return t
}
export function ensureKitNoise(){return KIT.noise.value??=volume()}

// Brush characters share one canvas of 16 by 8 cells. `glyph` returns the cell
// as [u, v, width, height] and draws it the first time it is asked for.
const CELL=128,COLS=16,ROWS=8,cells=new Map()
let pen
function inkPad(){
  if(KIT.ink.value)return
  const c=document.createElement('canvas');c.width=CELL*COLS;c.height=CELL*ROWS;pen=c.getContext('2d')
  const t=new THREE.CanvasTexture(c);t.anisotropy=4;t.format=THREE.RedFormat;t.colorSpace=THREE.NoColorSpace;KIT.ink.value=t
}
const BRUSH='"STKaiti","KaiTi","Kaiti SC","BiauKai","DFKai-SB","FZKai-Z03","Noto Serif CJK SC","Source Han Serif SC","STSong","SimSun",serif'
export function glyph(ch){
  inkPad()
  if(!cells.has(ch)){
    const i=cells.size%(COLS*ROWS),x=i%COLS,y=Math.floor(i/COLS);cells.set(ch,[x/COLS,1-(y+1)/ROWS,1/COLS,1/ROWS])
    pen.fillStyle='#000';pen.fillRect(x*CELL,y*CELL,CELL,CELL)
    pen.fillStyle=pen.strokeStyle='#fff';pen.textAlign='center';pen.textBaseline='middle';pen.lineWidth=3;pen.lineJoin='round'
    const n=[...ch].length;pen.font=`700 ${n>1?CELL*.94/n:CELL*.84}px ${BRUSH}`
    pen.fillText(ch,(x+.5)*CELL,(y+.53)*CELL);pen.strokeText(ch,(x+.5)*CELL,(y+.53)*CELL)
    KIT.ink.value.needsUpdate=true
  }
  return cells.get(ch)
}

// Acts wrap these materials and add their own GLSL, so every global name here
// carries `Kit`, except `uTime` which acts may read without declaring it, and every three.js include they might hook stays in place.
const PARS=`
uniform highp sampler3D uKitNoise;uniform sampler2D uKitInk;uniform vec3 uKitRim;uniform vec2 uKitCover;uniform float uTime;
varying vec3 vKitObj;varying vec3 vKitUp;varying vec3 vKitObjN;
#ifdef KIT_ATTR
varying vec3 vKitWear;varying vec4 vKitMat;varying vec3 vKitPar;varying vec2 vKitRep;
#else
uniform vec3 uKitWear;uniform vec4 uKitMat;uniform vec3 uKitPar;uniform float uKitRep;uniform float uKitAxis;
#endif
#ifdef KIT_HERO
varying vec4 uKitHero;
#endif
float gKitH,gKitRough,gKitMetal,gKitGlow,gKitSss,gKitSnow,gKitFuzz,gKitSheen;
float kitHash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float kitLine(float d,float w,float px){return 1.-smoothstep(w-px*.5,w+px,d);}
const int KIT_KEY[8]=int[8](255,129,189,165,173,161,191,128);
void kitPattern(int id,vec2 u,float px,vec4 n,vec3 wear,inout vec3 c){
  float fade=1.-smoothstep(.22,.6,px);
  if(id==1){
    float g=texture(uKitNoise,vec3(u.x*.42,u.y*.05,.31)).r,k=texture(uKitNoise,vec3(u.x*2.6,u.y*.11,.7)).g;
    float r=fract(u.x*4.+g*7.),b=smoothstep(0.,.5,r)*(1.-smoothstep(.72,1.,r));
    c=mix(c,wear,(1.-b)*.5*fade+(k-.45)*.7);gKitH+=(b*.35+k*.7)*fade;gKitRough+=(1.-b)*.1;
  }else if(id==2||id==3){
    if(id==3)for(int i=0;i<2;i++){
      vec2 v=u*(i==0?.62:.95)+float(i)*3.7,gd=floor(v),p=fract(v)-.5-(vec2(kitHash(gd),kitHash(gd+5.))-.5)*.34;
      float a=atan(p.y,p.x)+kitHash(gd+9.)*6.28,l=length(p),sz=i==0?.4:.2;
      float lf=max(kitLine(abs(sin(a*1.5+1.))*l*1.1,.07,px*.5)*step(l,sz*1.28),0.);
      c=mix(c,vec3(.03,.2,.07),lf*.95);
      float pe=kitLine(l,sz*(.76+.24*abs(cos(a*2.5))),px*.6),q=kitLine(l,sz*.62*(.72+.28*abs(cos(a*2.5+1.2))),px*.6);
      vec3 petal=mix(wear,vec3(1.,.86,.88),smoothstep(sz*.25,sz,l));
      c=mix(c,petal*(.82+.18*cos(a*5.)),pe);c=mix(c,mix(wear*.8,vec3(1.,.9,.92),smoothstep(0.,sz*.6,l)),q);
      c=mix(c,vec3(1.,.68,.1),kitLine(l,sz*.17,px*.5));
    }
    vec2 d=fract(vec2(u.x+u.y,u.x-u.y)*.5);d=min(d,1.-d);float e=min(d.x,d.y);
    float puff=sqrt(clamp(d.x*d.y*4.,0.,1.));
    float along=d.x<d.y?u.x-u.y:u.x+u.y,st=kitLine(e,.022,px*.5)*step(.4,fract(along*4.));
    c*=mix(1.,.62+.42*smoothstep(0.,.42,puff),fade);c=mix(c,c*1.5+.05,st*.6*fade);gKitH+=puff*4.2*fade;
  }else if(id==4){
    float f=fract(u.y),p=sqrt(clamp(4.*f*(1.-f),0.,1.)),w=texture(uKitNoise,vec3(u.x*.9,u.y*.12,.2)).g;
    c=mix(wear*.55,c,.25+.75*smoothstep(.05,.6,p));gKitH+=p*4.+(w-.5)*3.*(1.-p*.6);gKitRough-=p*.08;
  }else if(id==5){
    float s=abs(fract(u.x)-.5),y=fract(u.y+s*.9),v=smoothstep(0.,.28,y)*(1.-smoothstep(.7,1.,y))*smoothstep(0.,.14,s)*smoothstep(.5,.38,s);
    c=mix(c,mix(wear*.7,c*1.06,v),fade);gKitH+=v*2.*fade;gKitFuzz=.7;
  }else if(id==6){
    float a=texture(uKitNoise,vec3(u.x*.55,u.y*.1,.13)).g,b=texture(uKitNoise,vec3(u.x*1.7,u.y*.22,.57)).g,s=a*.5+b*.62;
    c=mix(mix(wear,c,.35),c*1.12,smoothstep(.3,.7,s));gKitH+=s*2.2*fade;gKitFuzz=1.;
  }else if(id==7){
    vec2 v=u;v.x+=.5*mod(floor(v.y),2.);vec2 p=fract(v)-.5;float l=length(p),a=atan(p.y,p.x);
    float r=max(kitLine(abs(l-.38),.022,px*.6),kitLine(abs(l-.31),.012,px*.6));
    float sw=kitLine(abs(sin(a*2.+l*26.))*.12,.045,px*.6)*step(l,.28)*step(.09,l);
    float mid=kitLine(abs(max(abs(p.x),abs(p.y))-.055),.018,px*.5);
    vec2 k=abs(fract(v+.5)-.5);float dia=kitLine(abs(k.x+k.y-.075),.018,px*.5);
    float m=max(max(r,sw),max(mid,dia));
    c=mix(c*(1.-.14*kitLine(l,.4,px)),wear,m);gKitMetal=mix(gKitMetal,.75,m*fade);gKitRough=mix(gKitRough,.34,m);gKitH+=m*1.3*fade;
  }else if(id==8){
    vec2 s=fract(u);float a=smoothstep(.5,.5+px,s.x)*.5+smoothstep(.5,.5+px,s.y)*.5;
    float t=kitLine(abs(s.x-.25),.03,px)*.6+kitLine(abs(s.y-.25),.03,px)*.6;
    c=mix(c,wear,a*.85);c=mix(c,vec3(.95,.86,.7),t*.55);
    gKitH+=sin((u.x+u.y)*60.)*.1*fade;
  }else if(id==9){
    float w=texture(uKitNoise,vec3(u*.12,.3)).r*3.4,s=sin(u.y*3.1+w*2.2+abs(sin(u.x*1.1))*1.6),k=texture(uKitNoise,vec3(u.x*.3,u.y*1.1,.6)).g;
    c=mix(c*(.86+.28*k),wear,smoothstep(.42,.6,s+k*.2));gKitH+=k*1.4;gKitFuzz=.8;
  }else if(id==10){
    float y=fract(u.y),b=max(kitLine(abs(y-.08),.03,px*.6),kitLine(abs(y-.92),.03,px*.6));
    vec2 p=vec2(fract(u.x)-.5,(y-.5)*1.1);float a=atan(p.y,p.x),l=length(p);
    float f=kitLine(l,.17*(.7+.3*cos(a*6.)),px)*(.55+.45*cos(a*12.)),vn=kitLine(abs(p.y-.2*sin(u.x*6.283)),.018,px*.6)*step(.2,l);
    float lf=kitLine(length(vec2(abs(p.x)-.36,(p.y-.14)*2.)),.09,px);
    float m=clamp(max(max(b,f),max(vn,lf)),0.,1.);c=mix(c,wear*(.7+.6*n.g),m*.92);
  }else if(id==11){
    vec2 v=vec2(u.x,u.y*3.);float row=floor(v.y);v.x+=.5*mod(row,2.);vec2 b=floor(v),f=fract(v);
    float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y)*.36),m=smoothstep(.015,.045+px*.5,e),r=kitHash(b);
    c=mix(wear,c*(.7+.62*r)*mix(vec3(1.),vec3(1.12,.94,.86),kitHash(b+4.)),m);gKitH+=m*3.4+r*m;
  }else if(id==12){
    float x=fract(u.x),y=fract(u.y),w=x<.62?sqrt(max(0.,1.-pow(x/.31-1.,2.))):-.45*sqrt(max(0.,1.-pow((x-.62)/.19-1.,2.)));
    float r=kitHash(floor(u)+vec2(x<.62?0.:.5,0.));
    c=mix(wear,c*(.75+.5*r),smoothstep(-.35,.5,w)*smoothstep(0.,.14+px,y));gKitH+=w*5.+y*2.4;
  }else if(id==13){
    float x=abs(fract(u.x)-.5),rb=kitLine(.5-x,.045,px*.6)*(1.-.85*smoothstep(.06,.24,px)),y=u.y;
    float hot=exp(-pow((y-.47)*2.6,2.));
    c=mix(c,wear,rb*.7);c=mix(c,vec3(1.,.12,.02),hot*.22);gKitGlow*=(.35+.85*hot)*(1.-rb*.62)*(.82+.36*n.g);gKitH+=x*-2.;
  }else if(id==14){
    float a=texture(uKitInk,u).r,dry=.72+.4*n.g;a*=smoothstep(.18,.5,a*dry);
    c=mix(c*(.88+.24*n.g),wear,a);gKitMetal*=a;gKitRough=mix(gKitRough,gKitMetal>.1?.3:.5,a);gKitGlow*=a;
  }else if(id==15){
    ivec2 k=ivec2(fract(vec2(u.x,u.y))*8.);float b=float((KIT_KEY[k.y]>>k.x)&1);b=mix(.55,b,1.-smoothstep(.06,.2,px));
    c=mix(c,wear,b);gKitMetal=mix(gKitMetal,.8,b);gKitRough=mix(gKitRough,.32,b);gKitH+=b*fade;
  }else if(id==16){
    gKitRough-=(n.g-.5)*.12;
  }else if(id==17){
    vec2 v=vec2(u.x,u.y*1.6);float row=floor(v.y);v.x+=.5*mod(row,2.);vec2 f=vec2(fract(v.x)-.5,fract(v.y));
    float l=length(vec2(f.x,(f.y-1.)*.62+.02)),e=smoothstep(.62,.36,l);
    c=mix(c*.62,mix(c,wear,.42+.4*kitHash(floor(v))),e*fade+.4*(1.-fade));gKitH+=e*2.4*fade;gKitRough+=(1.-e)*.3;
  }else if(id==18){
    vec2 g=floor(u),f=fract(u)-.5;float l=length(f),r=kitHash(g),tw=pow(max(0.,sin(r*40.+dot(vViewPosition,vec3(3.1,4.7,2.3))*2.+uTime*.6)),24.);
    float d=kitLine(l,.42,px);c=mix(c*.45,c*(.7+.6*r),d);c+=wear*tw*d*1.6*max(fade,.35);gKitH+=(d-l)*1.1*fade;
  }else if(id==19){
    float f2=1.-smoothstep(.1,.26,px),w=sin(u.x*14.)*sin(u.y*14.);c*=(1.+w*.09*f2)*(.94+.12*n.g);gKitH+=w*.2*f2;gKitFuzz=.35;
  }else if(id==20){
    float f=fract(u.x+u.y),p=sqrt(4.*f*(1.-f));c=mix(wear,c,.2+.8*p);gKitH+=p*3.;
  }else if(id==21){
    float x=fract(u.x),g=min(x,1.-x),m=kitLine(abs(u.y-.5),.03,px*.6);c=mix(c,wear,max(kitLine(g,.05,px*.6),m)*.85);gKitH+=smoothstep(0.,.2,g)*1.5;
  }else if(id==22){
    float sp=step(.985,texture(uKitNoise,vKitObj*2.9).a)*pow(max(0.,sin(dot(vViewPosition,vec3(9.,13.,7.))+n.a*50.)),6.);
    gKitGlow+=sp*.9*fade;gKitRough-=n.g*.15;
  }else if(id==23){
    float s=texture(uKitNoise,vec3(u.x*.06,u.y*1.7,.4)).g;gKitRough+=(s-.5)*.34;c*=.86+.28*s;gKitH+=s*.5*fade;
  }else if(id==24){
    vec2 g=floor(u),f=fract(u);float o=mod(g.x+g.y,2.),b=o>.5?f.y:f.x,k=o>.5?f.x:f.y;
    float p=sin(b*3.1416)*(.55+.45*sin(k*3.1416)),st=texture(uKitNoise,o>.5?vec3(u.x*.1,u.y*2.,.2):vec3(u.x*2.,u.y*.1,.2)).g;
    c=mix(wear*.7,c*(.8+.4*st),smoothstep(.05,.55,p));gKitH+=p*3.*fade;
  }else if(id==25){
    vec2 v=vec2(u.x,u.y*2.);float m=0.,rw=floor(v.y*2.);
    for(int i=-2;i<=1;i++){float r=rw+float(i);vec2 p=vec2(fract(v.x+.5*mod(r,2.))-.5,(v.y-r*.5)*.5);float l=length(p);
      if(l<.5){m=kitLine(abs(fract(l*6.)-.5),.17,px*3.);m*=step(.09,l);m=max(m,kitLine(abs(l-.49),.03,px));break;}}
    c=mix(c,wear,m*fade+.25*(1.-fade));gKitMetal=mix(gKitMetal,.6,m*fade);gKitH+=m*fade;
  }else if(id==26){
    float v=abs(u.x),s=kitLine(abs(fract(u.y+v*.8)-.5),.05,px),m=kitLine(v,.06,px);c=mix(c*(.8+.4*n.g),wear,max(s*.5,m*.8));gKitH-=max(s,m)*1.4;
  }else if(id==27){
    float k=abs(texture(uKitNoise,vec3(u*.2,.3)).b-texture(uKitNoise,vec3(u*.2+.02,.32)).b);c=mix(c,wear*.7,smoothstep(.045,.0,k)*.18);
  }else if(id==28){
    float a=texture(uKitNoise,vec3(u.x*1.1,u.y*.05,.2)).g,b=texture(uKitNoise,vec3(u.x*.4,u.y*.03,.6)).g;
    c=mix(wear*.8,c*1.12,smoothstep(.34,.66,a*.7+b*.35));gKitH+=a*4.;
  }
}`

// Patterns no relative wears. Leaving them out keeps the hero shader small.
const UNWORN=['wood','china','brick','roof','lantern','scales','snow','basket','leaf','straw'].map(k=>ID[k])
const HERO_PARS=PARS.split(/(?=\}else if\(|\}\n\}$)/).filter(b=>!UNWORN.includes(+/^\}else if\(id==(\d+)\)/.exec(b)?.[1])).join('').replace('if(id==1){','if(false){')

const COLOR=`#include <color_fragment>
  vec4 kMat;vec3 kPar,kWear;vec2 kU;
  #ifdef KIT_ATTR
  kMat=vKitMat;kPar=vKitPar;kWear=vKitWear;kU=vKitRep;
  #else
  kMat=uKitMat;kPar=uKitPar;kWear=uKitWear;
  { vec3 a=abs(vKitObjN);
    if(a.y>max(a.x,a.z))kU=uKitAxis<.5?vKitObj.zx:vKitObj.xz;else if(a.x>a.z)kU=uKitAxis>1.5?vKitObj.yz:vKitObj.zy;else kU=uKitAxis<.5?vKitObj.yx:vKitObj.xy;
    kU*=uKitRep; }
  #endif
  
  #ifdef KIT_ID
  const int kId=KIT_ID;
  #else
  int kId=int(kMat.x);
  #endif
  gKitSss=max(0.,(fract(kMat.x)-.05)*1.25);
  // Tilted lookup: a slice at an odd angle through the volume never visibly repeats.
  vec3 kq=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6)*vKitObj*kPar.x*.25;vec4 kn=texture(uKitNoise,kq);
  #ifdef KIT_HIGH
  vec4 kd=texture(uKitNoise,kq*3.7+.37);kn=mix(kn,kd,vec4(.26,.4,.3,1.));
  #endif
  vec2 kfw=fwidth(kU);float kpx=clamp(max(kfw.x,kfw.y),.0005,.5);
  gKitRough=kMat.y;gKitMetal=kMat.z;gKitGlow=kMat.w;gKitH=kn.r*kPar.z*1.4;gKitFuzz=0.;
  diffuseColor.rgb=mix(diffuseColor.rgb,kWear,(kId==0||kId==1||kId==11||kId==12||kId>=20&&kId!=21?smoothstep(.44,.72,kn.r):smoothstep(.5,.8,kn.r)*.5)*kPar.y);
  kitPattern(kId,kU,kpx,kn,kWear,diffuseColor.rgb);
  gKitRough+=(kn.g-.5)*.32*kPar.y;
  { float up=normalize(vKitUp).y;
    gKitSnow=uKitCover.x*smoothstep(.42,.72,up+.42*(kn.r-.5));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.92,1.)*(.93+.12*kn.g),gKitSnow);gKitRough=mix(gKitRough,.8,gKitSnow);gKitMetal*=1.-gKitSnow;gKitH=mix(gKitH,kn.r*1.6+gKitSnow*1.4,gKitSnow);gKitGlow*=1.-gKitSnow*.8;gKitSss=max(gKitSss,gKitSnow*.4);
    float wt=uKitCover.y*(1.-gKitSnow)*smoothstep(.3,.62,kn.r+up*.22);
    diffuseColor.rgb*=1.-wt*.45;gKitRough=mix(gKitRough,.06,wt);gKitH*=1.-wt*.75; }
  // Snow, fur and cloth scatter light instead of mirroring a low sun.
  gKitSheen=1.-max(kId==22?.88:0.,max(gKitSnow*.88,min(1.,gKitFuzz)*.7));
  #ifdef KIT_HERO
  { float ic=uKitHero.x*smoothstep(.2,.65,kn.r+uKitHero.x*.5);
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.22,.55,.9),vec3(.8,.93,1.),smoothstep(.35,.7,kn.g))*(.55+.6*dot(diffuseColor.rgb,vec3(.33))),ic*.86);gKitRough=mix(gKitRough,.12,ic);gKitH+=ic*kn.b*3.;
    if(uKitHero.z>.01){ vec2 dp=mod(gl_FragCoord.xy,4.);float dt=fract(dp.x*.5+dp.y*.25+.125*mod(dp.x+dp.y,2.));if(dt<uKitHero.z*.62)discard;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.85,.7)*(.12+dot(diffuseColor.rgb,vec3(.4))),uKitHero.z*.8);gKitGlow+=uKitHero.z*.55; } }
  #endif`

const NORMAL=`#include <normal_fragment_maps>
  #ifndef KIT_LOW
  { vec3 px=dFdx(vViewPosition),py=dFdy(vViewPosition);float hx=dFdx(gKitH),hy=dFdy(gKitH);
    vec3 r1=cross(py,normal),r2=cross(normal,px);float det=dot(px,r1);
    vec3 b=(hx*r1+hy*r2)*sign(det)*.0055;float m=length(b)/max(abs(det),1e-9);
    normal=normalize(abs(det)*normal-b*min(1.,1.1/max(m,1e-4))); }
  #endif`

// Rim light and cheap subsurface scattering use the main light only.
const FINISH=`
  { float fr=pow(1.-saturate(dot(normal,geometryViewDir)),3.2),sk=.45+.55*normalize(vKitUp).y;
    outgoingLight+=uKitRim*fr*(diffuseColor.rgb*.85+.12)*max(.15,sk)*(1.+gKitFuzz*1.8)*(1.-gKitMetal*.6);
    #if NUM_DIR_LIGHTS>0
    { vec3 L=directionalLights[0].direction;float nl=dot(normal,L),wr=max(0.,(nl+.65)/1.65)-max(0.,nl);
      float bk=pow(saturate(dot(geometryViewDir,-normalize(L-normal*.35))),3.);
      outgoingLight+=diffuseColor.rgb*directionalLights[0].color*RECIPROCAL_PI*gKitSss*(wr*vec3(1.,.5,.38)*.75+bk*vec3(1.,.6,.4)*.55); }
    #endif
    #ifdef KIT_HERO
    outgoingLight=mix(outgoingLight,vec3(1.25,1.15,1.),uKitHero.y);
    outgoingLight+=vec3(1.,.12,.04)*uKitHero.w*(.12+fr*1.4);
    #endif
  }
  #include <opaque_fragment>`

const VERT=`varying vec3 vKitObj;varying vec3 vKitUp;varying vec3 vKitObjN;
#ifdef KIT_ATTR
attribute vec3 aWear;attribute vec4 aMat;attribute vec3 aPar;attribute vec2 aRep;
varying vec3 vKitWear;varying vec4 vKitMat;varying vec3 vKitPar;varying vec2 vKitRep;
#endif
#ifdef KIT_HERO
varying vec4 uKitHero;
#endif`
// A surface with one pattern compiles only that branch: the full list costs a
// third of the frame on ground and walls.
const all=new Set()
function dress(m,k,mode){
  const wear=new THREE.Color(k.wear||'#000'),cover=new THREE.Vector2(k.snow||0,k.wet||0)
  const mat=new THREE.Vector4((ID[k.pat]||0)+.05+(k.sss||0)*.8,k.rough??.7,k.metal||0,0),par=new THREE.Vector3(k.scale||4,k.amount??.3,k.bump??.3)
  m.userData.cover=cover
  m.onBeforeCompile=sh=>{
    KIT.noise.value??=volume();inkPad()
    Object.assign(sh.uniforms,{uKitNoise:KIT.noise,uKitInk:KIT.ink,uKitRim:KIT.rim,uTime:KIT.time,uKitCover:{value:cover},uKitWear:{value:wear},uKitMat:{value:mat},uKitPar:{value:par},uKitRep:{value:k.rep||1},uKitAxis:{value:{x:0,y:1,z:2}[k.axis]??1}})
    const defs=(mode?'':`#define KIT_ID ${ID[k.pat]||0}\n`)+(mode?'#define KIT_ATTR\n':'')+(mode==='hero'?`#define KIT_HERO ${moodBone}\n`:'')+(KIT.quality==='low'?'#define KIT_LOW\n':KIT.quality==='high'?'#define KIT_HIGH\n':'')
    sh.vertexShader=defs+sh.vertexShader.replace('#include <common>','#include <common>\n'+VERT)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vKitObj=position;vKitObjN=normal;vKitUp=objectNormal;
        #ifdef USE_INSTANCING
        vKitObj+=instanceMatrix[3].xyz*.37;vKitUp=mat3(instanceMatrix)*vKitUp;
        #endif
        vKitUp=normalize(mat3(modelMatrix)*vKitUp);
        #ifdef KIT_ATTR
        vKitWear=aWear;vKitMat=aMat;vKitPar=aPar;vKitRep=aRep;
        #endif
        #ifdef KIT_HERO
        uKitHero=getBoneMatrix(float(KIT_HERO))[0];
        #endif`)
    sh.fragmentShader=defs+sh.fragmentShader.replace('#include <common>','#include <common>\n'+(mode==='hero'?HERO_PARS:PARS))
      .replace('#include <color_fragment>',COLOR)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(gKitRough,.04,1.);')
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=clamp(gKitMetal,0.,1.);')
      .replace('#include <normal_fragment_maps>',NORMAL)
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*gKitGlow;')
      .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.directSpecular*=gKitSheen;')
      .replace('#include <opaque_fragment>',FINISH)
  }
  const id='kit'+(mode||ID[k.pat]||0),keys=[id,id+'M',id+'L']
  m.customProgramCacheKey=()=>keys[KIT.qIdx]
  m.userData.shared=true;all.add(m)
  return m
}
const cache=new Map()
export function material(name,options={}){
  const key=name+JSON.stringify(options)
  if(cache.has(key))return cache.get(key)
  const k={...LOOK[name]||LOOK.plaster,...options}
  const m=new THREE.MeshStandardMaterial({color:k.color,vertexColors:!!k.vertexColors,flatShading:!!k.flat,side:k.double?THREE.DoubleSide:THREE.FrontSide})
  if(k.opacity<1){m.transparent=true;m.opacity=k.opacity;m.depthWrite=k.depthWrite??false}
  if(k.glow){m.emissive=new THREE.Color(k.glow);m.emissiveIntensity=k.power??1.6}
  cache.set(key,dress(m,k))
  return m
}
// The material for geometry made by `Build`. Options: snow, wet, double, flat.
export function surface(options={}){
  const key='surface'+JSON.stringify(options)
  if(!cache.has(key))cache.set(key,dress(new THREE.MeshStandardMaterial({vertexColors:true,side:options.double?THREE.DoubleSide:THREE.FrontSide,flatShading:!!options.flat}),options,'attr'))
  return cache.get(key)
}
// Frost, flash, ghost and heat arrive in the first column of one spare bone, so
// ten relatives share one material and still look different.
let moodBone=0
export function heroSurface(bone){
  moodBone=bone
  if(!cache.has('hero'))cache.set('hero',dress(new THREE.MeshStandardMaterial({vertexColors:true}),{},'hero'))
  return cache.get('hero')
}
export function glow(color,power=2){
  const key='glow'+color+power
  if(!cache.has(key)){
    const m=new THREE.MeshBasicMaterial({color:new THREE.Color(color).multiplyScalar(power)})
    m.userData.shared=true;cache.set(key,m)
  }
  return cache.get(key)
}
// Vertex values for one part of a merged mesh.
export function recipe(look,o={}){
  // `scale` on a part is its size, so noise scale is called `freq` here.
  const k={...LOOK[look]||LOOK.plaster,...o,scale:o.freq??(LOOK[look]||LOOK.plaster).scale}
  return {color:new THREE.Color(k.color),wear:new THREE.Color(k.wear),mat:[(ID[k.pat]||0)+.05+(k.sss||0)*.8,k.rough,k.metal||0,k.glow||0],par:[k.scale,k.amount,k.bump],rep:k.rep||1,pat:k.pat}
}
// Quality is baked into the programs, so a change recompiles every kit surface.
export function setKitQuality(q){
  if(KIT.quality===q)return
  KIT.quality=q
  KIT.qIdx=q==='low'?2:q==='medium'?1:0
  for(const m of all)m.needsUpdate=true
}
