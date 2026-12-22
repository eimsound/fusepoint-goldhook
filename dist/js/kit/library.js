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
export function decode(record){
  if(geometries.has(record))return geometries.get(record)
  const data=bytes(record.v),view=new DataView(data.buffer),n=data.length/16
  const position=new Float32Array(n*3),uv=new Uint16Array(n*2),rgb=new Float32Array(n*3)
  const ids=record.paint&&new Uint8Array(n*4),weight=record.paint&&new Float32Array(n*4)
  const tags=record.poseTags&&new Uint8Array(n*3)
  for(let i=0;i<n;i++){
    const p=i*16
    for(let j=0;j<3;j++)position[i*3+j]=view.getInt16(p+j*2,true)/record.scale
    uv[2*i]=view.getUint16(p+6,true);uv[2*i+1]=view.getUint16(p+8,true)
    rgb[i*3]=linear[data[p+10]];rgb[i*3+1]=linear[data[p+11]];rgb[i*3+2]=linear[data[p+12]]
    if(ids){
      ids[4*i]=data[p+13];ids[4*i+1]=data[p+14];weight[4*i]=data[p+15]/255;weight[4*i+1]=1-weight[4*i]
    }
    if(tags){tags[3*i]=data[p+13];tags[3*i+1]=data[p+14];tags[3*i+2]=data[p+15]}
  }
  const g=new THREE.BufferGeometry()
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(record.i).buffer),1))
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
