import * as T from '../../vendor/three.js'
import {district} from '../fuse-terrain.js'
import {createShared} from './surface.js'
import {signTexture} from './signs.js'
import {pickTier} from './engine.js'
import {pixelRatio} from '../kit/pixel.js'
import {decorate} from './district-art.js'

// Base surfaces fill only the missing parts of the survey. Horizontal
// dimensions, original render fragments and the sky share one metre scale.
const PALETTE={
  de_dust2:[0xe4bb89,0xc5ab87],de_mirage:[0xe4ac81,0xc6ac92],de_inferno:[0xe0af87,0xa8a29b],
  de_nuke:[0x95b7cc,0x939a9f],de_ancient:[0x9f9b79,0x999584],de_anubis:[0xdebd89,0xd0b37d],
  de_cache:[0x9da997,0x93978d],de_train:[0xa88e84,0x918780],de_vertigo:[0xaab4bf,0x9da5a9]
}
const EDGES=[[0,2],[1,3],[0,1],[2,3]]
const DIR=[[-1,0],[1,0],[0,-1],[0,1]]
export function baseSurfaces(t){
  const xyz=[],attr=[],index=[]
  const roofs=new Float32Array(t.w*t.h),levels=new Float32Array(t.w*t.h)
  for(const n of t.cells){
    const floor=n.elev/20
    const observed=Math.max(n.roof,...n.links.map(q=>q?.roof||0))
    levels[n.k]=Math.max(levels[n.k],floor)
    roofs[n.k]=Math.max(floor+3.15,Math.min(observed,floor+12))
  }
  // Bake soft occlusion once in map space. Heights are measured from the
  // actual scene fragments, so nearby towers shadow the lower streets.
  const light=new Float32Array(t.w*t.h)
  for(const n of t.cells){
    let value=1
    for(let i=1;i<=9;i++){
      const k=n.k+i+Math.round(i*.55)*t.w
      if(!roofs[k]||levels[k]>n.elev/20+1.24*i){
        value*=.68+.032*i;break
      }
    }
    light[n.k]=value
  }
  const cornerLight=(k)=>((light[k]||.34)+(light[k-1]||.34)+(light[k-t.w]||.34)+(light[k-t.w-1]||.34))*.25
  function quad(a,b,c,d,side,site,shade){
    const i=xyz.length/3
    for(const [j,v] of [a,b,c,d].entries()){
      xyz.push(...v);attr.push(side,site,shade[j],j<2?0:1)
    }
    index.push(i,i+1,i+3,i,i+3,i+2)
  }
  // Close the reconstructed facades with shallow cornices, frames and
  // louvres. They stay inside the wall margin, above the playable volume.
  const industrial=['de_cache','de_nuke','de_train','de_vertigo'].includes(t.id)
  const ruins=['de_ancient','de_anubis'].includes(t.id)
  function facade(a,b,k,base,top,factor){
    const axis=k<2?1:2,[dx,dz]=DIR[k]
    const u=k<2?a[2]:a[0],v=k<2?a[0]:a[2]
    const bay=(u+v*7+500)%4
    const point=(along,y,out)=>[a[0]+(b[0]-a[0])*along-dx*out,y,a[2]+(b[2]-a[2])*along-dz*out]
    function frame(left,right,bottom,cap,out,value,depth=false){
      const p=point(left,bottom,out),q=point(right,bottom,out)
      const r=point(left,cap,out),s=point(right,cap,out),l=factor*value
      quad(p,q,r,s,axis,0,[l*.87,l*.87,l,l])
      if(depth){
        quad(p,q,point(left,bottom,0),point(right,bottom,0),0,0,[l*.54,l*.54,l*.38,l*.38])
        quad(r,s,point(left,cap,0),point(right,cap,0),0,0,[l,l,l,l])
      }
    }
    if(top-base<2.8)return
    frame(0,1,top-.19,top+.015,.085,1.09,true)
    if(top-base>3.5)frame(0,1,base+2.62,base+2.76,.054,.74,true)
    if(ruins){
      if(bay===1)for(let y=base+.06;y<top-.7;y+=.65)frame(.02,.58,y,y+.62,.067,.76)
      return
    }
    if((industrial?bay<3:bay===1||bay===2)&&top-base>4.3){
      const start=Math.round(base*2)*.5+2.99
      for(let y=start;y<top-1.24;y+=3.02){
        frame(.01,.99,y-.06,y+1.06,.032,.48)
        frame(.09,.91,y+.05,y+.95,.036,industrial?.24:.15)
        frame(0,1,y-.07,y+.035,.11,1.16,true)
        if(industrial){frame(.48,.53,y,y+1,.05,.8);frame(.04,.96,y+.48,y+.54,.05,.8)}
        else for(let j=1;j<5;j++)frame(.09,.91,y+j*.18,y+j*.18+.058,.052,.34)
      }
    }
  }
  const block=(x,z)=>t.cover.get(x+z*t.w)?.top/20||t.block(x,z)
  for(const n of t.cells){
    const x=n.x/20-.5,z=n.y/20-.5
    const p=n.corners.map((h,i)=>[x+(i%2),h/20,z+(i>>1)])
    const ao=p.map((_,i)=>cornerLight(n.k+i%2+(i>>1)*t.w))
    quad(...p,0,n.site||0,ao)
    const col=t.columns[n.k],above=col.find(q=>q.elev>n.elev+35)
    if(above)quad(...p.map(([x,,z],i)=>[x,above.corners[i]/20-.21,z]),0,0,[.45,.45,.45,.45])
    for(let k=0;k<4;k++){
      if(n.links[k])continue
      const [l,r]=EDGES[k],a=p[l],b=p[r]
      const next=n.k+[-1,1,-t.w,t.w][k],step=k<2?t.w:1
      const [dx,dz]=DIR[k],building=block(x+dx,z+dz)
      const top=t.cover.has(next)?building:above?above.elev/20+.01:building?Math.max(building,n.elev/20+2.5):
        Math.max(roofs[n.k],roofs[n.k-step],roofs[n.k+step],Math.min(levels[next]+.15,n.elev/20+6))
      const factor=[.74,1,.64,.93][k]
      quad(a,b,[a[0],top,a[2]],[b[0],top,b[2]],k<2?1:2,0,[factor*.45,factor*.45,factor,factor])
      if(!above&&!t.cover.has(next))facade(a,b,k,n.elev/20,top,factor)
    }
  }
  // Back the upper stories and roof trim in the repair meshes. No volume
  // is ever added to a traversable column, including below bridges.
  for(let z=-12;z<t.h+12;z++)for(let x=-12;x<t.w+12;x++){
    const y=block(x,z)
    if(!y)continue
    const p=[[x,y,z],[x+1,y,z],[x,y,z+1],[x+1,y,z+1]]
    quad(...p,0,0,[.94,.94,.94,.94])
    for(let k=0;k<4;k++){
      const [dx,dz]=DIR[k],bottom=block(x+dx,z+dz)
      if(bottom>=y||!bottom)continue
      const [l,r]=EDGES[k],a=p[l],b=p[r],factor=[.74,1,.64,.93][k]
      quad([a[0],bottom,a[2]],[b[0],bottom,b[2]],a,b,k<2?1:2,0,[factor*.76,factor*.76,factor,factor])
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('layers',new T.Float32BufferAttribute(attr,4))
  g.setIndex(index)
  return g
}
function surfaceMaterial(t){
  const [wall,ground]=PALETTE[t.id]
  const u=v=>({value:v})
  return new T.ShaderMaterial({side:T.DoubleSide,toneMapped:false,
    uniforms:{walls:u(new T.Color(wall)),floorColor:u(new T.Color(ground)),plaster:u(null),stone:u(null),
      scale:u(new T.Vector2(1,1)),contrast:u(new T.Vector2(0,0))},
    vertexShader:`
    attribute vec4 layers;
    varying vec4 tile; varying vec3 p;
    void main(){p=position;tile=layers;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
    varying vec4 tile;varying vec3 p;
    uniform vec3 walls,floorColor;
    uniform sampler2D plaster,stone;
    uniform vec2 scale,contrast;
    void main(){
      vec3 col;
      if(tile.x<.5){
        float value=texture2D(stone,p.xz/scale.y).r;
        col=floorColor*(1.+(value-.5)*contrast.y*2.);
        if(tile.y>.5){
          float stripe=smoothstep(.44,.46,fract((p.x+p.z)*1.35))*.13;
          col=mix(col,tile.y<1.5?vec3(1.,.44,.055):vec3(.08,.78,.7),.24+stripe);
        }
      }else{
        vec2 uv=vec2(tile.x<1.5?p.z:p.x,p.y);
        float value=texture2D(plaster,uv/scale.x).r;
        float shade=sin(floor(uv.x*.14)*4.+floor((tile.x<1.5?p.x:p.z)*.25));
        col=walls*(1.+(value-.5)*contrast.x*2.+shade*.11);
        col*=.65+.35*smoothstep(.0,.3,tile.w);
        if(tile.w<.052||tile.w>.98)col*=.59;
      }
      float fog=smoothstep(12.,115.,distance(p,cameraPosition));
      gl_FragColor=vec4(mix(col*tile.z,vec3(.75,.82,.9),fog*.49),1.);
      #include <colorspace_fragment>
    }`})
}
export class DistrictWorld{
  constructor(canvas,{map,quality}){
    const t=this.t=district(map)
    const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance',stencil:false})
    if(!gl)throw Error('WebGL 2 unavailable')
    // Reused canvases can inherit the previous renderer's 2D texture state.
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
    const r=this.renderer=new T.WebGLRenderer({canvas,context:gl})
    this.tier=['low','medium','high'].includes(quality)?quality:pickTier().tier
    this.look={lean:this.tier!=='high',cast:false,rain:0}
    r.autoClear=false;r.toneMapping=T.ACESFilmicToneMapping
    this.junk=[];this.canvas=canvas;this.scale=1
    const scene=this.scene=new T.Scene()
    scene.background=new T.Color(0xa2cde4)
    scene.fog=new T.Fog(0xdadbd8,37,160)
    this.gun=new T.Scene()
    this.camera=new T.PerspectiveCamera(65,1,.05,700)
    this.camera.layers.enable(1);this.camera.layers.enable(3)
    this.gunCamera=new T.PerspectiveCamera(50,1,.02,12)
    this.lamps=[];this.signs=this.keep(signTexture())
    this.shared={...createShared(),mapId:{value:map}}
    const sun=new T.DirectionalLight(0xffedce,2.2)
    sun.position.set(5,8,3);scene.add(sun,new T.HemisphereLight(0xfffbf3,0xcebbad,1.8))
    this.gun.add(sun.clone(),new T.HemisphereLight(0xfff9ed,0xb7bed7,2.05))
    this.ground={u:{uPlant:{value:[new T.Vector4(),new T.Vector4()]}}}
    this.shell=new T.Mesh(this.keep(baseSurfaces(t)),this.keep(surfaceMaterial(t)))
    scene.add(this.shell)
    this.ready=decorate(this).catch(error=>{
      if(this.disposed)return
      this.missing=true
      console.warn('场景细节未加载',error)
    })
  }
  keep(o){this.junk.push(o);return o}
  size(w,h){
    if(this.w===w&&this.h===h)return
    this.w=w;this.h=h
    const d=pixelRatio(this.canvas,w,h,this.tier,this.scale)
    this.renderer.setSize(Math.round(w*d),Math.round(h*d),false)
  }
  get pixels(){return this.canvas.height}
  render(dt,{gun=true}={}){
    const r=this.renderer
    this.shared.uTime.value+=dt
    r.clear();r.render(this.scene,this.camera)
    if(gun){r.clearDepth();r.render(this.gun,this.gunCamera)}
  }
  dispose(){
    this.disposed=true
    for(const o of this.junk)o?.dispose()
    this.renderer.dispose()
  }
}
