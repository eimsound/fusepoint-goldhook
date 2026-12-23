// Decode the indexed mesh as exported by art/studio.py. A model is immediately
// available even from a file:// bundle. There is no network loader or primitive fallback.
import * as THREE from '../../vendor/three.js'
// Decode directly into a typed array. Array.from on a long string builds an
// intermediate list of individual characters for every mesh on first use.
function bytes(s){
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(s)
  const raw=atob(s),out=new Uint8Array(raw.length)
  for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i)
  return out
}
const geometries=new WeakMap()
// Packed colour channels have just 256 possible values. Apply exactly the
// same Three colour transform once per value instead of once per vertex.
const linear=new Float32Array(256),channel=new THREE.Color()
for(let i=0;i<256;i++)linear[i]=channel.setRGB(i/255,0,0,THREE.SRGBColorSpace).r
const littleEndian=new Uint16Array(new Uint8Array([1,0]).buffer)[0]===1
export function decode(record){
  if(geometries.has(record))return geometries.get(record)
  const data=bytes(record.v),n=data.length>>4,invScale=1/record.scale,inv255=1/255
  const position=new Float32Array(n*3),uv=new Uint16Array(n*2),rgb=new Float32Array(n*3)
  const ids=record.paint&&new Uint8Array(n*4),weight=record.paint&&new Float32Array(n*4)
  const tags=record.poseTags&&new Uint8Array(n*3)
  if(littleEndian&&(data.byteOffset&1)===0){
    const s16=new Int16Array(data.buffer,data.byteOffset,data.byteLength>>1)
    const u16=new Uint16Array(data.buffer,data.byteOffset,data.byteLength>>1)
    for(let i=0,p=0,h=0,o3=0,o2=0,o4=0;i<n;i++,p+=16,h+=8,o3+=3,o2+=2,o4+=4){
      position[o3]=s16[h]*invScale;position[o3+1]=s16[h+1]*invScale;position[o3+2]=s16[h+2]*invScale
      uv[o2]=u16[h+3];uv[o2+1]=u16[h+4]
      rgb[o3]=linear[data[p+10]];rgb[o3+1]=linear[data[p+11]];rgb[o3+2]=linear[data[p+12]]
      if(ids){
        const w=data[p+15]*inv255
        ids[o4]=data[p+13];ids[o4+1]=data[p+14];weight[o4]=w;weight[o4+1]=1-w
      }
      if(tags){tags[o3]=data[p+13];tags[o3+1]=data[p+14];tags[o3+2]=data[p+15]}
    }
  }else{
    const view=new DataView(data.buffer,data.byteOffset,data.byteLength)
    for(let i=0;i<n;i++){
      const p=i*16,o3=i*3
      position[o3]=view.getInt16(p,true)*invScale;position[o3+1]=view.getInt16(p+2,true)*invScale;position[o3+2]=view.getInt16(p+4,true)*invScale
      uv[2*i]=view.getUint16(p+6,true);uv[2*i+1]=view.getUint16(p+8,true)
      rgb[o3]=linear[data[p+10]];rgb[o3+1]=linear[data[p+11]];rgb[o3+2]=linear[data[p+12]]
      if(ids){
        const w=data[p+15]*inv255
        ids[4*i]=data[p+13];ids[4*i+1]=data[p+14];weight[4*i]=w;weight[4*i+1]=1-w
      }
      if(tags){tags[o3]=data[p+13];tags[o3+1]=data[p+14];tags[o3+2]=data[p+15]}
    }
  }
  const idxBytes=bytes(record.i)
  const g=new THREE.BufferGeometry()
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(idxBytes.buffer,idxBytes.byteOffset,idxBytes.byteLength>>1),1))
  g.setAttribute('position',new THREE.BufferAttribute(position,3))
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2,true))
  g.setAttribute('color',new THREE.BufferAttribute(rgb,3))
  if(tags)g.setAttribute('aTag',new THREE.BufferAttribute(tags,3))
  if(ids){
    g.setAttribute('skinIndex',new THREE.BufferAttribute(ids,4))
    g.setAttribute('skinWeight',new THREE.BufferAttribute(weight,4))
  }
  g.computeVertexNormals();g.computeBoundingSphere();g.userData.shared=true
  g.userData.tris=g.index.count/3;geometries.set(record,g)
  return g
}
export function pixels(texture){
  texture.generateMipmaps=false;texture.magFilter=texture.minFilter=THREE.NearestFilter
  texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=1
  return texture
}
