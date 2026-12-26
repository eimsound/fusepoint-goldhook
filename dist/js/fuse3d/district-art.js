// The full scenes of the imported maps: baked vertex colours, wire fences, the
// original sky and the radar image. Packed by scripts/fuse-maps.mjs.
import * as T from '../../vendor/three.js'
import {bytes,unzip,unfold,readCorners,packet,DOOR_STEPS} from '../fuse-terrain.js'

// Eye positions fall into cells of four metres and storeys of three.
export const cell=(x,y,z)=>Math.floor(x/4)+Math.floor(z/4)*128+Math.floor(y/3)*16384
// Kinds: 0 solid, 1 wire fence, 2 glass, 3 a thing that breaks, 4 a door.
export function readScene(raw,id){
  const {head,body}=unfold(raw)
  if(head.id!==id)throw Error('地图标识不符')
  let at=0
  const undo=z=>(z>>>1)^-(z&1)
  const parts=head.parts.map(({f,g,n,i,t,k})=>{
    const pos=new Uint16Array(n*3),col=new Uint8Array(n*4),m=n*3
    for(let c=0;c<3;c++)for(let j=0,last=0;j<n;j++){const q=at+c*n+j;last=last+undo(body[q]|body[q+m]<<8)&65535;pos[j*3+c]=last}
    at+=m*2
    for(let c=0;c<4;c++)for(let j=0,last=0;j<n;j++){last=last+undo(body[at+c*n+j])&255;col[j*4+c]=last}
    at+=n*4
    const wide=n>65535,idx=readCorners(body,at,i,wide?3:2);at+=i*(wide?3:2)
    return {kind:f,tag:g,pos,col,index:wide?idx:Uint16Array.from(idx),t,k}
  })
  const {size,keys}=head.sight,sight=new Map();for(const key of keys){sight.set(key,body.subarray(at,at+size));at+=size}
  if(at!==body.length)throw Error('地图数据不完整')
  return {parts,sight}
}
// Preserve the authored light map, adding a soft bounce on the side away
// from the sun. Dust, coastal air and cool factory shade have different tints.
const DAYLIGHT={
  de_dust2:   [.74,.68,-.22,0xffdda9,0xbed0e1],
  de_mirage:  [-.49,.77,.56,0xffddad,0xadcde4],
  de_inferno: [.24,.83,.61,0xffd39a,0xb2c5d1],
  de_nuke:    [-.49,.75,-.53,0xffeed5,0xbad6e8],
  de_ancient: [.38,.91,-.24,0xffe8c0,0xa3c8bd],
  de_anubis:  [.55,.82,.26,0xffd79f,0x9fc9d6],
  de_cache:   [.42,.73,-.71,0xffe5bf,0xb5cddd],
  de_train:   [-.57,.83,.33,0xffe0bb,0xa8bfd5],
  de_vertigo: [-.32,.89,.47,0xffebcf,0xb7d1ea]
}
function daylight(m,tones,meta,id){
  const [x,y,z,sun,sky]=DAYLIGHT[id]||DAYLIGHT.de_mirage
  m.customProgramCacheKey=()=>tones?'district-grain':'district-day'
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{dayKey:{value:new T.Vector3(x,y,z).normalize()},daySun:{value:new T.Color(sun)},daySky:{value:new T.Color(sky)}})
    if(tones)Object.assign(s.uniforms,{plaster:{value:tones[0]},stone:{value:tones[1]},grain:{value:new T.Vector4(1/meta[0][0],meta[0][1],1/meta[1][0],meta[1][1])}})
    s.vertexShader='varying vec3 spot;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nspot=(modelMatrix*vec4(transformed,1.)).xyz;')
    s.fragmentShader='varying vec3 spot;uniform vec3 dayKey,daySun,daySky;uniform sampler2D plaster,stone;uniform vec4 grain;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 n=normalize(cross(dFdx(spot),dFdy(spot)));
      float dist=distance(spot,cameraPosition);
      float sun=smoothstep(-.29,.88,dot(n,dayKey));
      float level=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
      float open=smoothstep(.029,.64,level);
      vec3 bounce=mix(vec3(.76,.79,.85),daySky,.18);
      vec3 lit=mix(bounce,vec3(.93)+daySun*.20,sun);
      vec3 paper=mix(vec3(level),diffuseColor.rgb,1.074);
      vec3 c=max(vec3(0.),paper*(lit+vec3(.118*open-.076)));
      ${tones?`
        float up=abs(n.y),near=1.-smoothstep(14.,48.,dist);
        vec2 wall=vec2(abs(n.x)>abs(n.z)?spot.z:spot.x,-spot.y);
        float tone=up>.6?(texture2D(stone,spot.xz*grain.z).r-.5)*grain.w:(texture2D(plaster,wall*grain.x).r-.5)*grain.y;
        c*=1.+tone*1.95*near;
      `:''}
      // Haze stays behind players and the reticle. No new transparency pass.
      diffuseColor.rgb=mix(c,daySky*.64,smoothstep(18.,102.,dist)*.23);
    `)
  }
  return m
}
function pane(){
  // Barely there head on, brighter at a slant, with a few long streaks.
  const m=new T.MeshBasicMaterial({color:0xc4dfe8,side:T.DoubleSide,transparent:true,depthWrite:false,toneMapped:false,fog:false,forceSinglePass:true})
  m.customProgramCacheKey=()=>'district-pane'
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 spot;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nspot=(modelMatrix*vec4(transformed,1.)).xyz;')
    s.fragmentShader='varying vec3 spot;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 n=normalize(cross(dFdx(spot),dFdy(spot))),e=normalize(cameraPosition-spot);float slant=1.-abs(dot(n,e));
      float line=spot.x+spot.z+spot.y*1.4,streak=smoothstep(.82,.95,sin(line*2.1)*.5+.5)*.10;
      diffuseColor.a=.10+streak+.34*slant*slant*slant;`)
  }
  return m
}
function paint(fence,tones,meta,id){
  const m=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false,fog:false})
  if(!fence)return daylight(m,tones,meta,id)
  m.transparent=true;m.depthWrite=false;m.forceSinglePass=true
  m.customProgramCacheKey=()=>'district-fence'
  m.onBeforeCompile=s=>{
    s.vertexShader='attribute vec2 grid;varying vec2 q;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nq=grid;')
    s.fragmentShader='varying vec2 q;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 g=vec2(q.x+q.y,q.x-q.y)*7.,d=.5-abs(fract(g)-.5),w=clamp(fwidth(g),.0001,1.);
      // Far away the wires blend into an even veil instead of sparkling.
      vec2 line=1.-smoothstep(vec2(.05),vec2(.05)+w,d);
      diffuseColor.a*=mix(max(line.x,line.y),.3,smoothstep(.35,.9,max(w.x,w.y)));`)
  }
  return m
}
// Diamonds of wire need a direction along each panel, worked out once in metres.
function panels(g,p){
  const flat=g.toNonIndexed(),pos=flat.attributes.position,grid=new Float32Array(pos.count*2),v=[0,1,2].map(()=>new T.Vector3()),n=new T.Vector3(),k=new T.Vector3().setScalar(p.k),t=new T.Vector3().fromArray(p.t)
  for(let i=0;i<pos.count;i+=3){
    for(let c=0;c<3;c++)v[c].fromBufferAttribute(pos,i+c).multiply(k).add(t)
    n.subVectors(v[1],v[0]).cross(new T.Vector3().subVectors(v[2],v[0])).normalize()
    const lying=Math.abs(n.y)>.9,l=Math.hypot(n.x,n.z)||1
    let x=n.z/l,z=-n.x/l;if(x<0||x===0&&z<0){x=-x;z=-z}
    for(let c=0;c<3;c++){grid[(i+c)*2]=lying?v[c].x:v[c].x*x+v[c].z*z;grid[(i+c)*2+1]=lying?v[c].z:v[c].y}
  }
  flat.setAttribute('grid',new T.BufferAttribute(grid,2))
  return flat
}
const SKY=`varying vec3 way;uniform sampler2D map;uniform float turn;
  void main(){vec3 r=normalize(way);float u=atan(r.z,r.x)*.15915494309+turn,v=acos(clamp(r.y,-1.,1.))*.31830988618;
  gl_FragColor=vec4(texture2D(map,vec2(u,v)).rgb,1.);
  #include <colorspace_fragment>
  }`
function dome(texture,yaw){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  const u={back:{value:new T.Matrix4()},view:{value:new T.Matrix4()},map:{value:texture},turn:{value:yaw/360}}
  const m=new T.ShaderMaterial({uniforms:u,toneMapped:false,depthWrite:false,depthFunc:T.LessEqualDepth,fragmentShader:SKY,
    vertexShader:'uniform mat4 back,view;varying vec3 way;void main(){way=mat3(view)*(back*vec4(position.xy,1.,1.)).xyz;gl_Position=vec4(position.xy,1.,1.);}'})
  const o=new T.Mesh(g,m)
  o.name='sky';o.frustumCulled=false;o.renderOrder=999
  o.onBeforeRender=(_,scene,camera)=>{u.back.value.copy(camera.projectionMatrixInverse);u.view.value.copy(camera.matrixWorld)}
  return o
}
async function grains(packed){
  const pixels=await unzip(bytes(packed)),side=512
  if(pixels.length!==2*side*side)throw Error('材质尺寸不符')
  for(let i=0;i<pixels.length;i+=side)for(let j=i,last=0;j<i+side;j++){last=last+pixels[j]&255;pixels[j]=Math.round(last*255/63)}
  return [0,1].map(i=>{
    const t=new T.DataTexture(pixels.subarray(i*side*side,(i+1)*side*side),side,side,T.RedFormat)
    t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=4
    t.generateMipmaps=t.needsUpdate=true
    return t
  })
}
const picture=(data,type,options)=>createImageBitmap(new Blob([bytes(data)],{type}),options)

const spin=new T.Matrix4(),shift=new T.Matrix4()
// Doors turn and broken panes vanish with the match.
export function dress(world,raid,dt=1/60){
  if(!world.loaded)return
  for(const [n,list] of world.things){
    const gone=!!raid?.broken?.includes(n)
    for(const o of list)o.gone=gone
  }
  for(const [n,list] of world.leaves){
    const d=world.t.doors[n],f=raid?.doors?.[n]?.f||0;world.swing||=[]
    // Snapshots come in steps, the eye wants one motion.
    if(world.swing[n]===f)continue
    // A moving gate never drifts outside the current collision sample's
    // half-step, even when two network updates are far apart.
    const step=Math.round(f*DOOR_STEPS),at=Math.max((step-.5)/DOOR_STEPS,
      Math.min((step+.5)/DOOR_STEPS,world.swing[n]??f))
    const to=at+(f-at)*(1-.65**(dt*60))
    world.swing[n]=Math.abs(f-to)<.004?f:to
    spin.makeTranslation(d.x,0,d.z).multiply(shift.makeRotationY(world.swing[n]*d.turn)).multiply(shift.makeTranslation(-d.x,0,-d.z))
    for(const o of list){o.matrix.multiplyMatrices(spin,o.rest);o.matrixWorldNeedsUpdate=true}
  }
}
// Leaves out every block that nobody standing here could see.
export function cull(world,{x,y,z}){
  if(!world.loaded)return
  const key=cell(x,y,z)
  let row=world.sight.get(key)||world.sight.get(key-16384)||world.sight.get(key+16384)
  if(world.showAll)row=null
  EYE.set(x,y,z)
  for(let i=0;i<world.blocks.length;i++){
    const o=world.blocks[i]
    o.visible=!o.gone&&(o.loose||!row||(row[i>>3]&1<<(i&7))!==0||o.box.distanceToPoint(EYE)<5)
  }
}
const EYE=new T.Vector3()

export async function decorate(world){
  const {id}=world.t,[,scene,panorama,radar,packed,meta,lower]=await packet(id,'fuse-district',id)
  if(world.disposed)return
  const [raw,tones,sky,chart,cellar]=await Promise.all([unzip(bytes(scene)),world.tier==='low'?[]:grains(packed),
    picture(panorama,'image/webp',{premultiplyAlpha:'none',colorSpaceConversion:'none'}),world.t.picture||picture(radar,'image/png'),world.t.cellar||lower&&picture(lower,'image/png')])
  world.t.picture=chart;world.t.cellar=cellar||null
  if(world.disposed){sky.close();for(const t of tones)t.dispose();return}
  for(const t of tones)world.keep(t)
  // Weak devices skip the grain, it costs a texture read on every pixel.
  const mats=[paint(false,tones.length?tones:null,meta,id),paint(true),pane(),paint(false,null,null,id)].map(m=>world.keep(m)),{parts,sight}=readScene(raw,id)
  world.blocks=[];world.sight=sight;world.things=new Map();world.leaves=new Map()
  for(const p of parts){
    let g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(p.pos,3,true));g.setAttribute('color',new T.BufferAttribute(p.col,4,true))
    g.setIndex(new T.BufferAttribute(p.index,1))
    if(p.kind===1)g=panels(g,p)
    world.keep(g).computeBoundingBox();g.computeBoundingSphere()
    const glass=p.kind===3&&world.t.things[p.tag-1]?.[0],o=new T.Mesh(g,mats[p.kind===1?1:p.kind===2||glass?2:p.kind?3:0])
    o.position.fromArray(p.t);o.scale.setScalar(p.k);o.updateMatrix();o.matrixAutoUpdate=false;o.name=['tile','fence','glass','thing','door'][p.kind]
    o.box=g.boundingBox.clone().applyMatrix4(o.matrix)
    world.blocks.push(o);world.scene.add(o)
    const list=p.kind===3?world.things:p.kind===4?world.leaves:null
    if(list){if(!list.has(p.tag))list.set(p.tag,[]);list.get(p.tag).push(o);o.rest=o.matrix.clone();o.loose=true}
  }
  const map=world.keep(new T.Texture(sky))
  map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping;map.flipY=map.generateMipmaps=false;map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true
  world.keep({dispose(){sky.close()}})
  const o=dome(map,world.t.yaw);world.keep(o.geometry);world.keep(o.material);world.scene.add(o)
  world.loaded=true
}
