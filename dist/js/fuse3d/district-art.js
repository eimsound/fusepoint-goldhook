// Local MRF1 scene chunks, texture sheets and finishes from dust2-web.
// Only the selected level is decoded. The packets are classic scripts so
// double-clicking the offline game works without file:// fetch permissions.
import * as T from '../../vendor/three.js'
import {DISTRICTS} from '../fuse-terrain.js'

function scriptPacket(id){
  return new Promise((resolve,reject)=>{
    const tag=document.createElement('script')
    const done=()=>{window.removeEventListener('fuse-district',accept);tag.onload=tag.onerror=null;tag.remove()}
    function accept({detail}){if(detail[0]===id){done();resolve(detail)}}
    window.addEventListener('fuse-district',accept)
    tag.src='fuse-maps/'+id+'.js'
    tag.onload=tag.onerror=()=>{done();reject(Error('未找到有效的本地地图资源 '+id))}
    document.head.append(tag)
  })
}
export async function packet(id){
  if(!Object.hasOwn(DISTRICTS,id))throw Error('未知地图')
  // Published copies keep the heavy map packets in app storage, because the
  // script files are too large for the site upload. Offline pages still use
  // the classic scripts beside the HTML.
  if(location.protocol==='http:'||location.protocol==='https:'){
    try{
      const res=await fetch('/__cursor/assets/fuse-maps/'+id+'.json',{cache:'no-cache'})
      if(res.ok){
        const detail=await res.json()
        if(Array.isArray(detail)&&detail[0]===id)return detail
      }
    }catch{}
  }
  return scriptPacket(id)
}
const bytes=b64=>Uint8Array.fromBase64?Uint8Array.fromBase64(b64):Uint8Array.from(atob(b64),c=>c.charCodeAt(0))
async function unzip(data){
  const result=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Uint8Array(await new Response(result).arrayBuffer())
}
function u32(b,i){return new DataView(b.buffer,b.byteOffset).getUint32(i,true)}
export function parseDistrict(raw,id){
  const size=u32(raw,0)
  if(size>3000000||raw.length>36*1024*1024)throw Error('地图数据长度不符')
  const h=JSON.parse(new TextDecoder().decode(raw.subarray(4,size+4)))
  if(h.id!==id)throw Error('地图标识不符')
  let at=4+((size+3)&~3)
  function take(Type,count){
    const start=at
    at+=count*Type.BYTES_PER_ELEMENT
    if(at>raw.length)throw Error('地图数据不完整')
    return start%Type.BYTES_PER_ELEMENT?new Type(raw.slice(start,at).buffer):new Type(raw.buffer,start,count)
  }
  // Only the index removals and colour edits require the base export.
  for(const [,nv,,deleted,paint] of h.edits)at+=deleted*2+paint*nv*4
  const props=(h.paint||[]).map(([,,,nv,nf])=>{
    const pos=take(Int32Array,nv*3)
    take(Float32Array,nv*2) // original UVs reference an absent base texture
    const colors=take(Uint8Array,nv*4),faces=take(Uint16Array,nf*3)
    return {kind:0,x:0,y:0,z:0,step:1,nv,pos,colors,faces,prop:true}
  })
  const cells=h.cells.map(([kind,x,y,z,step,nv,nf])=>{
    const pos=take(step?Uint16Array:Float32Array,nv*3),colors=take(Uint8Array,nv*4)
    const faces=take(Uint16Array,nf*3),uv=kind>=4?take(Uint16Array,nv*3):null
    return {kind,x,y,z,step,nv,pos,colors,faces,uv}
  })
  at+=(h.zones?.length||0)*Math.ceil(cells.length/8)
  const [side,layers,n]=h.sheets||[0,0,0],sheets=take(Uint8Array,n)
  if(at!==raw.length)throw Error('地图库索引错位')
  return {cells:cells.concat(props),sheets,side,layers}
}
const bitmap=data=>createImageBitmap(new Blob([data],{type:'image/webp'}),{colorSpaceConversion:'none',premultiplyAlpha:'none'})
async function propAtlas({sheets,side,layers}){
  if(!layers)return null
  const img=await bitmap(sheets),page=document.createElement('canvas')
  page.width=img.width;page.height=img.height
  const ctx=page.getContext('2d',{willReadFrequently:true})
  ctx.drawImage(img,0,0)
  const src=ctx.getImageData(0,0,img.width,img.height).data
  const cols=img.width/side,rowBytes=side*4,stride=img.width*4
  const data=new Uint8Array(4*side*side*layers)
  for(let i=0;i<layers;i++){
    const sx=(i%cols)*rowBytes,sy=Math.floor(i/cols)*side
    let dst=i*side*rowBytes
    for(let y=0;y<side;y++){
      const off=(sy+y)*stride+sx
      data.set(src.subarray(off,off+rowBytes),dst)
      dst+=rowBytes
    }
  }
  img.close()
  const atlas=new T.DataArrayTexture(data,side,side,layers)
  atlas.colorSpace=T.SRGBColorSpace;atlas.wrapS=atlas.wrapT=T.RepeatWrapping
  atlas.minFilter=T.LinearMipmapLinearFilter;atlas.magFilter=T.LinearFilter
  atlas.generateMipmaps=atlas.needsUpdate=true
  return atlas
}
function paint(kind,atlas,finishes){
  const glass=kind===2,overlay=kind===5
  const m=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false,
    transparent:glass||overlay,opacity:glass?.29:1,depthWrite:!glass&&!overlay})
  if(kind===1||overlay){
    m.polygonOffset=true;m.polygonOffsetFactor=m.polygonOffsetUnits=overlay?-1:1
  }
  if(kind===-1){
    // Props in the replacement stream have a light mask but their original
    // diffuse map is external. Reuse this district's own two finish sheets.
    m.customProgramCacheKey=()=>'district-replacement-surface'
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,finishes)
      s.vertexShader='varying vec3 surfacePoint;\n'+s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nsurfacePoint=position;')
      s.fragmentShader=`varying vec3 surfacePoint;
        uniform vec3 walls,floorColor; uniform sampler2D plaster,stone;
        uniform vec2 scale,contrast;\n`+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 direction=normalize(cross(dFdx(surfacePoint),dFdy(surfacePoint)));
        vec2 uv=vec2(abs(direction.x)>.6?surfacePoint.z:surfacePoint.x,surfacePoint.y);
        vec3 pigment=abs(direction.y)>.68?
          floorColor*(1.+(texture2D(stone,surfacePoint.xz/scale.y).r-.5)*2.*contrast.y):
          walls*(1.+(texture2D(plaster,uv/scale.x).r-.5)*2.*contrast.x);
        float shading=.74+.25*dot(direction,normalize(vec3(.6,1.,.3)));
        diffuseColor.rgb=pigment*(diffuseColor.rgb*.77+.18)*shading;
        `)
    }
  }
  if(kind>=4){
    m.customProgramCacheKey=()=>'district-'+kind
    m.onBeforeCompile=s=>{
      s.uniforms.sheet={value:atlas}
      s.vertexShader='attribute vec3 localUV; varying vec3 coord;\n'+s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\ncoord=vec3(localUV.xy/4096.,localUV.z);')
      s.fragmentShader='uniform highp sampler2DArray sheet; varying vec3 coord;\n'+s.fragmentShader.replace('#include <map_fragment>',
        'vec4 pigment=texture(sheet,coord); diffuseColor.rgb*=pigment.rgb;'+(overlay?'diffuseColor.a*=pigment.a;':''))
    }
  }
  return m
}

// Partition in world space. Three can reject entire buildings behind the
// camera without recompiling or allocating a new index buffer each frame.
function buildings(world,chunks,atlas){
  const groups=new Map(),mats=new Map(),[ox,oy,oz]=world.t.origin
  for(const c of chunks){
    const x=c.prop?c.pos[0]*.001:c.step?c.x*.001:c.pos[0],z=c.prop?c.pos[2]*.001:c.step?c.z*.001:c.pos[2]
    const key=(c.prop?-1:c.kind)+':'+Math.floor(x/18)+':'+Math.floor(z/18)
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(c)
  }
  for(const list of groups.values()){
    const kind=list[0].prop?-1:list[0].kind,n=list.reduce((v,c)=>v+c.nv,0)
    if(!mats.has(kind))mats.set(kind,world.keep(paint(kind,atlas,world.shell.material.uniforms)))
    const pos=new Float32Array(n*3),col=new Uint8Array(n*4),uv=kind>=4?new Uint16Array(n*3):null
    const idx=new (n>=65535?Uint32Array:Uint16Array)(list.reduce((v,c)=>v+c.faces.length,0))
    let head=0,base=0
    for(const c of list){
      const k=c.step ? .001*c.step : 1,x=c.x*.001-ox,y=c.y*.001-oy,z=c.z*.001-oz
      for(let i=0,j=base*3;i<c.pos.length;i+=3,j+=3){
        pos[j]=x+c.pos[i]*k;pos[j+1]=y+c.pos[i+1]*k;pos[j+2]=z+c.pos[i+2]*k
      }
      col.set(c.colors,base*4)
      if(uv)uv.set(c.uv,base*3)
      const faces=c.faces
      for(let i=0,len=faces.length;i<len;i++)idx[head++]=faces[i]+base
      base+=c.nv
    }
    const g=world.keep(new T.BufferGeometry())
    g.setAttribute('position',new T.BufferAttribute(pos,3))
    g.setAttribute('color',new T.BufferAttribute(col,4,true))
    if(uv)g.setAttribute('localUV',new T.BufferAttribute(uv,3))
    g.setIndex(new T.BufferAttribute(idx,1));g.computeBoundingSphere()
    const mesh=new T.Mesh(g,mats.get(kind))
    mesh.name='district-'+kind;mesh.matrixAutoUpdate=false;world.scene.add(mesh)
  }
}
async function surfaces(input){
  const pixels=await unzip(bytes(input))
  if(pixels.length!==2*512*512)throw Error('材质尺寸不符')
  for(let i=0;i<pixels.length;i+=512){
    let prev=0
    for(let j=i;j<i+512;j++){prev=(prev+pixels[j])&255;pixels[j]=Math.round(prev*255/63)}
  }
  return [0,1].map(i=>{
    const a=new T.DataTexture(pixels.subarray(i*262144,(i+1)*262144),512,512,T.RedFormat)
    a.wrapS=a.wrapT=T.RepeatWrapping;a.magFilter=T.LinearFilter;a.minFilter=T.LinearMipmapLinearFilter
    a.generateMipmaps=a.needsUpdate=true
    return a
  })
}
export async function decorate(world){
  const [id,encoded,tones,meta,panorama]=await packet(world.t.id)
  if(world.disposed)return
  const packetBytes=bytes(encoded)
  if(u32(packetBytes,0)!==0x3146524d)throw Error('地图资源格式无效')
  const raw=await unzip(packetBytes.subarray(8))
  if(raw.length!==u32(packetBytes,4))throw Error('地图库文件缺失')
  const parsed=parseDistrict(raw,id)
  const [atlas,detail,img]=await Promise.all([propAtlas(parsed),surfaces(tones),
    createImageBitmap(new Blob([bytes(panorama)],{type:'image/webp'}),{imageOrientation:'flipY',colorSpaceConversion:'none'})])
  if(world.disposed){atlas?.dispose();for(const tex of detail)tex.dispose();img.close();return}
  if(atlas)world.keep(atlas)
  for(let i=0;i<2;i++){
    const u=world.shell.material.uniforms
    u[i?'stone':'plaster'].value=world.keep(detail[i])
    u.scale.value.setComponent(i,meta[i][1]);u.contrast.value.setComponent(i,meta[i][2])
  }
  const sky=world.keep(new T.Texture(img))
  sky.colorSpace=T.SRGBColorSpace;sky.mapping=T.EquirectangularReflectionMapping;sky.needsUpdate=true
  world.keep({dispose(){img.close()}})
  world.scene.background=sky
  world.scene.backgroundRotation.y=-Math.PI*world.t.yaw/180
  buildings(world,parsed.cells,atlas)
  world.loaded=true
}
