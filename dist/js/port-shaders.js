// The direct light, reflection probe and shadow projection share a sun direction.
// .46 rise for 1 unit east and .27 units towards the northern boundary.
const projectSun=`vec3 sunCoords(vec3 point) {
  vec2 land=point.xz-point.y*vec2(1.,-.27)/.46;
  return vec3((land+vec2(90.,76.))/vec2(1380.,872.),1.-(point.y+5.)/380.);
}`
export const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 P;
layout(location=1) in vec3 N;
layout(location=2) in vec3 C;
layout(location=3) in float T;
uniform mat3 basis;
uniform vec3 eye;
uniform vec2 focal;
uniform float flip;
uniform int pass;
out vec3 p,normal,tint;
flat out int mat;
out vec2 uv;
${projectSun}
void main(){
  mat=int(T+0.5); normal=N; tint=C; p=P; uv=vec2(0.);
  if(pass==3){
    gl_Position=vec4(sunCoords(P)*2.-1.,1.);
  }else if(pass>0){
    uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
    vec2 ndc=uv*2.-1.;
    gl_Position=vec4(ndc,.99999,1.);
    p=basis*vec3(ndc/focal,1.);
    p.y*=flip;
  }else{
    vec3 v=(P*vec3(1.,flip,1.)-eye)*basis;
    gl_Position=vec4(v.xy*focal,v.z*1.00018-1.,v.z);
  }
}`
export const fragment=`#version 300 es
precision highp float;
precision highp int;
in vec3 p,normal,tint;
in vec2 uv;
flat in int mat;
out vec4 pixel;
uniform vec3 eye;
uniform float flip,clockT,flash;
uniform int pass;
uniform vec2 size;
uniform sampler2D puddle,dome,surfaces,sunDepth,stencils;
uniform vec4 walls[12];
uniform vec2 players[10];
uniform bool viewModel;
uniform mat3 worldView;
${projectSun}
const vec3 hot=vec3(1.,.664,.373);
const vec3 diffuseSky=vec3(.56,.65,.76);
const float PI=3.14159265;
float hash(vec2 q){vec3 h=fract(q.xyx*vec3(.1031,.1030,.0973));h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);}
float noise(vec2 q){
  vec2 i=floor(q),u=fract(q);u=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}
float sat(float x){return clamp(x,0.,1.);}
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec3 sky(vec3 v,float level){
  vec2 a=vec2(atan(v.z,v.x)*.15915494+.5,.594-.33*asin(clamp(v.y,-1.,1.)));
  vec3 t=textureLod(dome,a,level).rgb;
  return mix(vec3(luma(t)),t,.815);
}
float visibility(vec3 pt){
  vec3 q=sunCoords(pt);
  if(min(q.x,q.y)<.001||max(q.x,q.y)>.999)return 1.;
  vec2 dp=1./vec2(textureSize(sunDepth,0));
  float depth=q.z-.0018;
  float light=0.;
  for(int i=0;i<3;i++)for(int j=0;j<3;j++){
    vec2 tc=q.xy+vec2(float(i)-1.,float(j)-1.)*dp;
    light+=smoothstep(-.0012,.0012,texture(sunDepth,tc).r-depth);
  }
  return light/9.;
}
// Mirrored tiles avoid discontinuities in the four quadrants of the material scan.
vec3 grain(vec2 offset,vec2 q){
  vec2 stretch=abs(fract(q*.5)*2.-1.);
  return texture(surfaces,offset+.006+stretch*.488).rgb;
}
float lineMask(float coord,float w){return 1.-smoothstep(w,w+max(fwidth(coord),.21),abs(coord));}
float contact(vec2 d){
  float shadow=1.;
  for(int i=0;i<12;i++){
    vec2 b=abs(d-walls[i].xy)-walls[i].zw;
    shadow=min(shadow,.35+.65*smoothstep(0.,34.,max(b.x,b.y)));
  }
  for(int i=0;i<10;i++){
    vec2 a=(d-players[i])*vec2(.76,1.);
    shadow=min(shadow,.19+.81*smoothstep(1.,18.,length(a)));
  }
  return shadow;
}
vec3 road(vec3 v,float exposure){
  vec2 d=p.xz;
  vec3 scan=grain(vec2(0.),d*.017);
  float fine=luma(scan);
  float wet=smoothstep(.32,.74,.83*noise(d*.033)+.36*noise(d*.187)-.21*fine);
  float bump=noise(d*.95);
  vec2 ripple=vec2(fine-.25,bump-.5)+.27*vec2(noise(d*.54+clockT*.24)-.5,noise(d*.47-clockT*.53)-.5);
  vec2 tc=gl_FragCoord.xy/size+ripple*mix(.047,.008,wet);
  vec3 r=texture(puddle,tc).rgb;
  float fres=pow(sat(1.-abs(v.y)),3.);
  vec3 base=scan*.47+vec3(.032,.045,.061);
  float lanes=abs(d.y-360.);
  float border=max(lineMask(lanes-50.,1.1),lineMask(lanes-46.,.51));
  float caution=step(.53,fract((d.x+d.y)*.053))*lineMask(lanes-40.,3.);
  float scratch=smoothstep(.14,.34,fine+.12*bump);
  base=mix(base,vec3(.70,.50,.24),max(border,caution)*(.18+.69*scratch));
  float drain=lineMask(lanes-86.,4.);
  base=mix(base,vec3(.08,.094,.103)+.11*step(.51,fract(d.x*.34)),drain*.83);
  float ring=length(vec2(d.x-850.,abs(d.y-360.)-205.));
  base=mix(base,vec3(.93,.68,.33),(.5+scratch*.37)*lineMask(ring-78.,1.35));
  base*=mix(vec3(.58,.71,.84),vec3(1.39,1.24,1.11),exposure);
  base=mix(base,r*vec3(.90,.94,.98),(.14+.6*fres)*(.4+.6*wet));
  float flare=pow(max(0.,dot(normalize(vec3(1.,.46,-.27)),reflect(-v,vec3(0,1,0)))),24.);
  base+=hot*.27*flare*exposure*(wet+.22);
  return base*contact(d);
}
vec3 finish(vec2 tc){
  vec2 px=1./size;
  vec3 col=texture(puddle,tc).rgb;
  vec3 glow=vec3(0.);
  for(int i=0;i<8;i++){
    float a=float(i)*2.4;
    vec2 disp=vec2(cos(a),sin(a))*(1.5+float(i)*1.42)*px;
    vec3 src=texture(puddle,tc+disp).rgb;
    glow+=src*smoothstep(.70,1.,luma(src));
  }
  vec2 q=tc-.5;
  col+=glow*.022;
  col=(col-.31)*1.091+.308;
  col*=1.045-dot(q,q)*.59;
  vec2 rain=vec2((tc.x-.13*tc.y)*size.x*.73,(tc.y+clockT*1.29)*29.);
  float streak=step(.991,hash(floor(rain)))*(1.-abs(fract(rain.y)*2.-1.));
  col+=vec3(.8,.86,.94)*(streak*.16+(hash(gl_FragCoord.xy+clockT)-.5)*.016);
  return mix(vec3(luma(col)),col,.93);
}
// Cook-Torrance specular response, lit by the low sun and a rough sky reflection.
vec3 surface(vec3 n,vec3 v,vec3 albedo,float roughness,float metallic,float exposure){
  vec3 l=normalize(vec3(1.,.46,-.27));
  if(viewModel){
    v=worldView*v.zyx;n=worldView*n.zyx;
  }
  vec3 h=normalize(v+l);
  float nl=sat(dot(n,l)),nv=max(.035,dot(n,v)),nh=sat(dot(n,h)),lh=sat(dot(l,h));
  float a=roughness*roughness,a2=a*a,b=nh*nh*(a2-1.)+1.;
  float D=a2/(PI*b*b+.00001);
  float k=(roughness+1.)*(roughness+1.)*.125;
  float G=nv/(nv*(1.-k)+k)*nl/(nl*(1.-k)+k);
  vec3 base=albedo*albedo;
  vec3 F0=mix(vec3(.042),base,metallic);
  vec3 F=F0+(1.-F0)*pow(1.-lh,5.);
  vec3 sheen=(D*G)*F/(4.*nl*nv+.002);
  vec3 ambient=diffuseSky*(.42+.23*n.y);
  float rim=pow(sat(1.-nv),4.);
  vec3 probe=sky(reflect(-v,n),2.+roughness*4.);
  vec3 env=probe*probe*(F0+rim*.28)*(.91-roughness*.46);
  vec3 direct=hot*2.6*nl*exposure;
  vec3 colour=base*(ambient+direct*.59)+min(vec3(1.5),sheen)*direct+env;
  if(viewModel)colour+=base*.29+vec3(.15,.18,.22)*rim*.21;
  return sqrt(max(colour,vec3(0.)));
}
void main(){
  if(pass==3){pixel=vec4(1.);return;}
  if(pass==2){pixel=vec4(finish(uv),1.);return;}
  if(pass==1){pixel=vec4(sky(normalize(p),0.),1.);return;}
  vec3 delta=eye*vec3(1.,flip,1.)-p;
  vec3 v=normalize(delta),n=normalize(normal);
  float d=length(delta);
  float lit=viewModel?.57:visibility(p+n*.67);
  vec3 color=tint;
  if(mat==5){color=road(v,lit);}
  else if(mat==2){color=tint*1.31+.05;}
  else{
    vec2 q=vec2(abs(n.x)>.6?p.z:p.x,abs(n.y)>.6?p.z:-p.y);
    float rough=.64,metal=.09;
    if(mat==12){
      color=texture(stencils,vec2(tint.r,(tint.b+.008+tint.g*.984)*.25)).rgb;
      rough=.49;metal=.24;
    }else if(mat==8||mat==11){
      vec3 t=grain(vec2(.5,0.),q/68.);
      float rust=smoothstep(.048,.35,t.r-t.b);
      color*=.50+.98*luma(t);
      color=mix(color,t*vec3(.70,.68,.61),rust*.8);
      if(mat==8){
        float wave=fract(q.x/5.2);
        float rib=smoothstep(.09,.27,wave)*(1.-smoothstep(.64,.84,wave));
        color*=.79+.21*rib;
        float side=sin(wave*6.283);
        n=normalize(n+vec3(abs(n.z),0.,abs(n.x))*(.37*side));
      }
      rough=.36+.47*rust;metal=.3;
    }else if(mat==10){
      vec3 t=grain(vec2(0.,.5),q/41.);
      color*=.37+1.42*t;
      rough=.86;metal=0.;
    }else{
      vec3 t=grain(vec2(.5),q*(viewModel?.22:.06));
      color*=.63+luma(t)*.83;
      if(mat==1){rough=.24+.28*luma(t);metal=.69;}
      if(mat==4){rough=.16;metal=.8;}
      if(mat==3||mat==0)color*=.91+.17*hash(floor(q*13.));
      if(mat==6)color=mix(vec3(.11,.115,.107),vec3(.79,.54,.19),step(.47,fract((q.x+q.y)*.09)))*(.6+.82*luma(t));
    }
    color=surface(n,v,color,rough,metal,lit);
    if(!viewModel)color*=.64+.36*smoothstep(0.,10.,p.y);
    if(mat==7){
      vec2 j=q*vec2(.137,.107);vec2 win=fract(j);
      float hh=hash(floor(j));
      float pane=step(.11,win.x)*step(.17,win.y);
      color=color*.55+pane*(hh>.84?hot*(.34+.46*hh):sky(reflect(-v,n),3.)*.33);
    }
    color+=hot*flash*(viewModel?.26:.18)*exp(-d*.027);
  }
  float fog=viewModel?0.:1.-exp(-.00054*d-.00000023*d*d);
  if(mat==2)fog*=.65;
  vec3 haze=mix(vec3(.37,.417,.45),vec3(.735,.59,.455),pow(max(0.,-v.x),3.));
  color=mix(color,haze,fog);
  pixel=vec4(color,1.);
}`
