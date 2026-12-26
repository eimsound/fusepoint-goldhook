import * as THREE from '../../../vendor/three.js'
import {stencil,WIDTH,HEIGHT,comparePapers,projectPaper,U} from '../stencil.js'

// One texel per referee sample. R is ink, G the local piece's four edges,
// B a seam between cuts and A the corner holding a registration mark.
// The outline straddles both cells, even when this cut covers another.
const SIZE=WIDTH*HEIGHT
const vertexShader=`
  varying vec2 cell;
  void main(){
    cell=vec2(uv.x,1.-uv.y)*vec2(${WIDTH}.,${HEIGHT}.);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
const fragmentShader=`
  uniform sampler2D stencilMap;
  uniform vec2 pin,home;
  uniform bool hints;
  varying vec2 cell;
  float edge(int flags,vec2 f){
    vec4 d=mix(vec4(2.),vec4(f,1.-f),notEqual(ivec4(flags)&ivec4(1,2,4,8),ivec4(0)));
    return min(min(d.x,d.z),min(d.y,d.w));
  }
  void main(){
    ivec4 ink=ivec4(texelFetch(stencilMap,ivec2(cell),0)*255.+.5);
    vec2 f=fract(cell),q=cell-vec2(${WIDTH/2}.,${HEIGHT/2}.);
    float aa=clamp(fwidth(cell.x)*.55,.06,.23);
    // Backlit mulberry paper. Keep the broad gradient away from the ink.
    float light=smoothstep(0.,1.,dot(q,q)*.00026);
    vec3 col=mix(vec3(1.,.935,.724),vec3(.644,.308,.187),light);
    if(ink.r==1)col=vec3(.23,.145,.215);           // fixed scenery in a duet
    if(ink.r==2)col=vec3(1.,.784,.438);           // empty cut
    if(ink.r==3)col=vec3(1.,.99,.88);             // my empty cut
    if(ink.r==4)col=vec3(.155,.125,.212);         // filled
    if(ink.r==5)col=vec3(.035,.387,.356);         // my ink
    if(ink.r==6)col=mix(vec3(.641,.241,.149),vec3(.96,.56,.315),step(2.,mod(floor(cell.x)+floor(cell.y),4.)));
    if(ink.b!=0)col=mix(vec3(.34,.16,.155),col,.35+.65*smoothstep(.04,.16+aa,edge(ink.b,f)));
    if(ink.g!=0){
      float d=edge(ink.g,f);
      vec3 rim=mix(vec3(1.,.99,.796),vec3(.117,.069,.162),smoothstep(.222-aa,.222+aa,d));
      col=mix(rim,col,smoothstep(.46-aa,.46+aa,d));
    }
    if(hints){
      if(ink.a!=0){
        vec2 center=vec2(float(ink.a&1),float((ink.a>>1)&1));
        float r=length(f-center);
        col=mix(mix(vec3(.42,.2,.147),vec3(.98,.9,.702),smoothstep(.52-aa,.52+aa,r)),col,smoothstep(.85-aa,.85+aa,r));
      }
      vec2 d=abs(q-home);
      float ring=abs(length(d)-2.3),crosshair=max(min(d.x,d.y),max(d.x,d.y)-2.85);
      col=mix(vec3(.827,.174,.11),col,smoothstep(.18-aa,.18+aa,min(ring,crosshair)));
    }
    vec2 rel=q-pin;
    if(abs(pin.x)>${7.15*U}||abs(pin.y)>${4.55*U}){
      vec2 dir=normalize(-pin);
      float x=dot(rel,dir),y=abs(dot(rel,vec2(-dir.y,dir.x)));
      col=mix(vec3(.044,.317,.275),col,smoothstep(-aa,aa,max(3.35-x,y+(x-6.)*.455)));
    }
    float r=length(rel);
    col=mix(mix(vec3(.024,.533,.475),vec3(1.,.958,.716),smoothstep(.92-aa,.92+aa,r)),col,smoothstep(1.45-aa,1.45+aa,r));
    gl_FragColor=vec4(col,1.);
  }`

function createCloth(root,s){
  // The public patterns are deterministic for this cast size. Prepare
  // them with the set so the first physics tick of an act does not also
  // rasterise 7,072 sample cells. No player poses or solutions are drawn.
  for(let part=s.part+1;part<=s.parts;part++)stencil(part,s.players.length)
  const data=new Uint8Array(4*SIZE),map=new THREE.DataTexture(data,WIDTH,HEIGHT)
  const uniforms={stencilMap:{value:map},pin:{value:new THREE.Vector2()},home:{value:new THREE.Vector2()},hints:{value:false}}
  const material=new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms,toneMapped:false})
  material.map=map // owned by this mesh and released with the set
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(WIDTH/U,HEIGHT/U),material)
  mesh.name='Village / shadow screen';mesh.position.set(0,6.17,-5.62)
  root.add(mesh)
  // Back the red side curtains with pleated, unlit velvet. The open
  // wings otherwise reveal the sky and the cut edge of the floor.
  const curtain=new THREE.PlaneGeometry(76,38,284,2)
  const pos=curtain.attributes.position,tint=new THREE.Color(),colors=[]
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),fold=Math.cos(x*4.11)*.19+Math.sin(x*8.22)*.059
    pos.setZ(i,fold)
    const shade=Math.max(.12,1-Math.abs(x)*.032)
    tint.set('#562335').multiplyScalar((.8+fold*2)*shade)
    colors.push(tint.r,tint.g,tint.b)
  }
  curtain.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
  const velvet=new THREE.Mesh(curtain,new THREE.MeshBasicMaterial({vertexColors:true,fog:false,toneMapped:false}))
  velvet.position.set(0,13,-6.28);root.add(velvet)
  return {mesh,uniforms,map,data,mask:new Uint16Array(SIZE),poses:[]}
}
function project(q,out){
  const t=projectPaper(q.x,q.z)
  return out.set(t.x*U,t.z*U)
}
function edges(array,i,x,val,mask){
  const l=x===0?0:array[i-1],r=x===WIDTH-1?0:array[i+1]
  return ((l&mask)!==val?1:0)|((array[i-WIDTH]&mask)!==val?2:0)|
    ((r&mask)!==val?4:0)|((array[i+WIDTH]&mask)!==val?8:0)
}
export function shadowCloth(v){
  const {p,s,f}=v,art=stencil(s.part,s.players.length)
  // Persist across acts. Switching the cut resets the marks, not the GPU mesh.
  const cloth=v.land.cloth??=createCloth(v.root,s)
  const {uniforms,map,mask,data,poses}=cloth
  uniforms.hints.value=s.time>=19
  const changed=cloth.art!==art||cloth.me!==p.i
  let moved=changed
  for(const a of s.players){
    const i=a.i,q=poses[i]??={}
    if(a.x===q.x&&a.z===q.z&&q.rotation===f.rotation[i]&&q.flip===f.flip[i])continue
    q.x=a.x;q.z=a.z;q.rotation=f.rotation[i];q.flip=f.flip[i];moved=true
  }
  if(!moved)return
  if(changed){
    cloth.art=art;cloth.me=p.i;data.fill(0)
    for(let i=0;i<SIZE;i++)if(art.target[i])data[i*4+2]=edges(art.target,i,i%WIDTH,art.target[i],255)
    const point=uniforms.home.value
    for(const [i,cut] of art.parts.entries())if(i!==p.i){
      project(cut.home,point)
      const j=WIDTH/2+Math.round(point.x)+(HEIGHT/2+Math.round(point.y))*WIDTH
      for(let k=0;k<4;k++)data[(j-(k&1)-(k>>1)*WIDTH)*4+3]=4+k
    }
    project(art.parts[p.i].home,point)
  }
  project(p,uniforms.pin.value)
  comparePapers(s,mask)
  let dirty=changed
  const bit=1<<p.i
  for(let i=0;i<SIZE;i++){
    const cover=mask[i],mine=cover&bit,req=art.target[i]
    const ink=cover?(req?(mine?5:4):6):req?(req===p.i+1?3:2):art.back[i]
    const edge=edges(mask,i,i%WIDTH,mine,bit)
    if(data[i*4]!==ink||data[i*4+1]!==edge){
      data[i*4]=ink;data[i*4+1]=edge;dirty=true
    }
  }
  if(dirty)map.needsUpdate=true
}
