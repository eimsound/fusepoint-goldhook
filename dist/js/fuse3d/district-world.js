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
  let vCap=16384,iCap=24576,vLen=0,iLen=0
  let xyz=new Float32Array(vCap*3),attr=new Float32Array(vCap*4),index=new Uint32Array(iCap)
  const roofs=new Float32Array(t.w*t.h),levels=new Float32Array(t.w*t.h),w=t.w
  for(let ci=0;ci<t.cells.length;ci++){
    const n=t.cells[ci],L=n.links,floor=n.elev/20
    let observed=n.roof
    if(L[0]&&L[0].roof>observed)observed=L[0].roof
    if(L[1]&&L[1].roof>observed)observed=L[1].roof
    if(L[2]&&L[2].roof>observed)observed=L[2].roof
    if(L[3]&&L[3].roof>observed)observed=L[3].roof
    if(floor>levels[n.k])levels[n.k]=floor
    const r=Math.max(floor+3.15,Math.min(observed,floor+12))
    if(r>roofs[n.k])roofs[n.k]=r
  }
  // Bake soft occlusion once in map space. Heights are measured from the
  // actual scene fragments, so nearby towers shadow the lower streets.
  const light=new Float32Array(w*t.h)
  for(let ci=0;ci<t.cells.length;ci++){
    const n=t.cells[ci],base=n.elev/20
    let value=1
    for(let i=1;i<=9;i++){
      const k=n.k+i+Math.round(i*.55)*w
      if(!roofs[k]||levels[k]>base+1.24*i){
        value*=.68+.032*i;break
      }
    }
    light[n.k]=value
  }
  const cornerLight=k=>((light[k]||.34)+(light[k-1]||.34)+(light[k-w]||.34)+(light[k-w-1]||.34))*.25
  function quad(ax,ay,az,bx,by,bz,cx,cy,cz,dx,dy,dz,side,site,sa,sb,sc,sd){
    if(vLen+4>vCap){
      vCap*=2
      const nX=new Float32Array(vCap*3);nX.set(xyz);xyz=nX
      const nA=new Float32Array(vCap*4);nA.set(attr);attr=nA
    }
    if(iLen+6>iCap){
      iCap*=2
      const nI=new Uint32Array(iCap);nI.set(index);index=nI
    }
    const i=vLen,p=i*3,q=i*4
    xyz[p]=ax;xyz[p+1]=ay;xyz[p+2]=az
    xyz[p+3]=bx;xyz[p+4]=by;xyz[p+5]=bz
    xyz[p+6]=cx;xyz[p+7]=cy;xyz[p+8]=cz
    xyz[p+9]=dx;xyz[p+10]=dy;xyz[p+11]=dz
    attr[q]=side;attr[q+1]=site;attr[q+2]=sa;attr[q+3]=0
    attr[q+4]=side;attr[q+5]=site;attr[q+6]=sb;attr[q+7]=0
    attr[q+8]=side;attr[q+9]=site;attr[q+10]=sc;attr[q+11]=1
    attr[q+12]=side;attr[q+13]=site;attr[q+14]=sd;attr[q+15]=1
    index[iLen]=i;index[iLen+1]=i+1;index[iLen+2]=i+3
    index[iLen+3]=i;index[iLen+4]=i+3;index[iLen+5]=i+2
    vLen+=4;iLen+=6
  }
  // Close the reconstructed facades with shallow cornices, frames and
  // louvres. They stay inside the wall margin, above the playable volume.
  const industrial=['de_cache','de_nuke','de_train','de_vertigo'].includes(t.id)
  const ruins=['de_ancient','de_anubis'].includes(t.id)
  function facade(ax,az,bx,bz,k,base,top,factor){
    if(top-base<2.8)return
    const axis=k<2?1:2,dx=DIR[k][0],dz=DIR[k][1],ex=bx-ax,ez=bz-az
    const u=k<2?az:ax,v=k<2?ax:az,bay=(u+v*7+500)%4
    function frame(left,right,bottom,cap,out,value,depth){
      const px=ax+ex*left-dx*out,pz=az+ez*left-dz*out
      const qx=ax+ex*right-dx*out,qz=az+ez*right-dz*out
      const l=factor*value,lb=l*.87
      quad(px,bottom,pz,qx,bottom,qz,px,cap,pz,qx,cap,qz,axis,0,lb,lb,l,l)
      if(depth){
        const ox=ax+ex*left,oz=az+ez*left,rx=ax+ex*right,rz=az+ez*right
        quad(px,bottom,pz,qx,bottom,qz,ox,bottom,oz,rx,bottom,rz,0,0,l*.54,l*.54,l*.38,l*.38)
        quad(px,cap,pz,qx,cap,qz,ox,cap,oz,rx,cap,rz,0,0,l,l,l,l)
      }
    }
    frame(0,1,top-.19,top+.015,.085,1.09,true)
    if(top-base>3.5)frame(0,1,base+2.62,base+2.76,.054,.74,true)
    if(ruins){
      if(bay===1)for(let y=base+.06;y<top-.7;y+=.65)frame(.02,.58,y,y+.62,.067,.76,false)
      return
    }
    if((industrial?bay<3:bay===1||bay===2)&&top-base>4.3){
      const start=Math.round(base*2)*.5+2.99
      for(let y=start;y<top-1.24;y+=3.02){
        frame(.01,.99,y-.06,y+1.06,.032,.48,false)
        frame(.09,.91,y+.05,y+.95,.036,industrial?.24:.15,false)
        frame(0,1,y-.07,y+.035,.11,1.16,true)
        if(industrial){frame(.48,.53,y,y+1,.05,.8,false);frame(.04,.96,y+.48,y+.54,.05,.8,false)}
        else for(let j=1;j<5;j++)frame(.09,.91,y+j*.18,y+j*.18+.058,.052,.34,false)
      }
    }
  }
  const coverNodes=t.coverNodes,factors=[.74,1,.64,.93],dk=[-1,1,-w,w]
  const block=(x,z)=>{
    const k=x+z*w
    const cv=x>=0&&x<w&&z>=0&&z<t.h?coverNodes?.[k]:t.cover.get(k)
    return cv?cv.top/20:t.block(x,z)
  }
  const px=new Float64Array(4),py=new Float64Array(4),pz=new Float64Array(4)
  for(let ci=0;ci<t.cells.length;ci++){
    const n=t.cells[ci],x=n.x/20-.5,z=n.y/20-.5,c=n.corners,nk=n.k
    px[0]=x;py[0]=c[0]/20;pz[0]=z
    px[1]=x+1;py[1]=c[1]/20;pz[1]=z
    px[2]=x;py[2]=c[2]/20;pz[2]=z+1
    px[3]=x+1;py[3]=c[3]/20;pz[3]=z+1
    quad(px[0],py[0],pz[0],px[1],py[1],pz[1],px[2],py[2],pz[2],px[3],py[3],pz[3],0,n.site||0,
      cornerLight(nk),cornerLight(nk+1),cornerLight(nk+w),cornerLight(nk+1+w))
    const above=n.above!==undefined?n.above:t.columns[nk].find(q=>q.elev>n.elev+35)
    if(above){
      const ac=above.corners
      quad(px[0],ac[0]/20-.21,pz[0],px[1],ac[1]/20-.21,pz[1],px[2],ac[2]/20-.21,pz[2],px[3],ac[3]/20-.21,pz[3],0,0,.45,.45,.45,.45)
    }
    const baseElev=n.elev/20
    for(let k=0;k<4;k++){
      if(n.links[k])continue
      const e=EDGES[k],li=e[0],ri=e[1],next=nk+dk[k],step=k<2?w:1
      const dx=DIR[k][0],dz=DIR[k][1],building=block(x+dx,z+dz)
      const hasCov=t.cover.has(next)
      const top=hasCov?building:above?above.elev/20+.01:building?Math.max(building,baseElev+2.5):
        Math.max(roofs[nk],roofs[nk-step],roofs[nk+step],Math.min(levels[next]+.15,baseElev+6))
      const factor=factors[k],fLow=factor*.45
      quad(px[li],py[li],pz[li],px[ri],py[ri],pz[ri],px[li],top,pz[li],px[ri],top,pz[ri],k<2?1:2,0,fLow,fLow,factor,factor)
      if(!above&&!hasCov)facade(px[li],pz[li],px[ri],pz[ri],k,baseElev,top,factor)
    }
  }
  // Back the upper stories and roof trim in the repair meshes. No volume
  // is ever added to a traversable column, including below bridges.
  for(let z=-12;z<t.h+12;z++)for(let x=-12;x<w+12;x++){
    const y=block(x,z)
    if(!y)continue
    quad(x,y,z,x+1,y,z,x,y,z+1,x+1,y,z+1,0,0,.94,.94,.94,.94)
    px[0]=x;pz[0]=z;px[1]=x+1;pz[1]=z;px[2]=x;pz[2]=z+1;px[3]=x+1;pz[3]=z+1
    for(let k=0;k<4;k++){
      const dx=DIR[k][0],dz=DIR[k][1],bottom=block(x+dx,z+dz)
      if(bottom>=y||!bottom)continue
      const e=EDGES[k],li=e[0],ri=e[1],factor=factors[k],fLow=factor*.76
      quad(px[li],bottom,pz[li],px[ri],bottom,pz[ri],px[li],y,pz[li],px[ri],y,pz[ri],k<2?1:2,0,fLow,fLow,factor,factor)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(xyz.subarray(0,vLen*3),3))
  g.setAttribute('layers',new T.BufferAttribute(attr.subarray(0,vLen*4),4))
  g.setIndex(new T.BufferAttribute(index.subarray(0,iLen),1))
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
const SCALES=[1,.84,.7,.6]
export class DistrictWorld{
  constructor(canvas,{map,quality}){
    const t=this.t=district(map)
    const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance',stencil:false})
    if(!gl)throw Error('WebGL 2 unavailable')
    // Reused canvases can inherit the previous renderer's 2D texture state.
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
    const r=this.renderer=new T.WebGLRenderer({canvas,context:gl})
    const pick=pickTier()
    this.tier=pick.fixed||!['low','medium','high'].includes(quality)?pick.tier:quality
    this.fixed=pick.fixed||['low','medium','high'].includes(quality)
    this.look={lean:this.tier!=='high',cast:false,rain:0}
    r.autoClear=false;r.info.autoReset=false;r.toneMapping=T.ACESFilmicToneMapping
    r.debug.checkShaderErrors=!!globalThis.location?.search?.includes('debug')
    this.junk=[];this.canvas=canvas;this.scale=1;this.rate=1/60;this.slow=this.fast=this.load=0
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
    this.shell.matrixAutoUpdate=false
    scene.add(this.shell)
    this.ready=decorate(this).catch(error=>{
      if(this.disposed)return
      this.missing=true
      console.warn('场景细节未加载',error)
    })
  }
  keep(o){this.junk.push(o);return o}
  size(w,h,force){
    if(!w||!h||!force&&this.w===w&&this.h===h)return
    this.w=w;this.h=h
    const d=pixelRatio(this.canvas,w,h,this.tier,this.scale)
    this.renderer.setSize(Math.round(w*d),Math.round(h*d),false)
  }
  watch(dt){
    if(this.fixed||dt>.3||globalThis.document?.hidden)return
    this.rate+=(Math.min(dt,.08)-this.rate)*Math.min(1,dt*4)
    this.slow=this.rate>1/46?this.slow+dt:Math.max(0,this.slow-dt*2)
    this.fast=this.rate<1/55?this.fast+dt:0
    if(this.slow>1.2&&this.load<SCALES.length-1)this.load++
    else if(this.fast>8&&this.load>0)this.load--
    else return
    this.slow=this.fast=0
    const scale=SCALES[this.load]
    if(this.scale!==scale){this.scale=scale;this.size(this.w,this.h,true)}
  }
  get pixels(){return this.canvas.height}
  render(dt,{gun=true}={}){
    const r=this.renderer
    r.info.reset();this.shared.uTime.value+=dt;this.watch(dt)
    r.clear();r.render(this.scene,this.camera)
    if(gun){r.clearDepth();r.render(this.gun,this.gunCamera)}
    this.stats={calls:r.info.render.calls,triangles:r.info.render.triangles}
  }
  dispose(){
    this.disposed=true
    for(const o of this.junk)o?.dispose()
    this.renderer.dispose()
  }
}
