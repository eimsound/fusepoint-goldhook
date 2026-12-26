// The game supplies placement, team colours and timing. All silhouettes are in party.blend.
import * as THREE from '../../vendor/three.js'
import {decode,pixels} from '../kit/library.js'
import {meshes,swatches} from '../art/party.js'

export const geometry=key=>decode(meshes[key])
// Mutable copies are only for glyphs, stage masks or effect UVs.
export function surface(key,x=1,y=1,z=1){
  const g=geometry(key).clone();g.userData={};return g.scale(x,y,z)
}
// Keep the painted swatches. A single interpolated highlight gives rounded
// lacquer, polished metal and cloth different responses without an environment
// lookup for each pixel of the mesh.
export const keyLight={value:new THREE.Vector3(-.5,.8,.3)}
let map,shared
export function lacquer(){
  map??=pixels(typeof document==='undefined'?new THREE.Texture():new THREE.TextureLoader().load('data:image/png;base64,'+swatches))
  const m=new THREE.MeshBasicMaterial({map,vertexColors:true,side:THREE.DoubleSide,toneMapped:false})
  m.userData.shared=true
  m.onBeforeCompile=shader=>{
    shader.uniforms.uKey=keyLight
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nuniform vec3 uKey;varying vec3 vGlaze;')
      .replace('#include <color_vertex>',`#include <color_vertex>
        #ifdef USE_INSTANCING_COLOR
          if(uv.x<.75||uv.y<.75)vColor.rgb=color.rgb;else vMapUv=vec2(.125);
        #endif`)
      .replace('#include <project_vertex>',`#include <project_vertex>
        vec3 N=normal;
        #ifdef USE_INSTANCING
          mat3 M=mat3(instanceMatrix);
          N=M*(N/vec3(max(.0001,dot(M[0],M[0])),max(.0001,dot(M[1],M[1])),max(.0001,dot(M[2],M[2]))));
        #endif
        N=normalize(normalMatrix*N);
        vec3 L=mat3(viewMatrix)*uKey,V=normalize(-mvPosition.xyz);
        float gloss=max(0.,dot(N,normalize(L+V))),rim=1.-abs(dot(N,V));
        vGlaze=vec3(dot(N,L),gloss*gloss,rim*rim);`)
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nvarying vec3 vGlaze;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 enamel=diffuseColor.rgb;
        float metal=smoothstep(.09,.37,enamel.g-enamel.b)*smoothstep(.25,.62,enamel.r);
        float gloss=vGlaze.y*vGlaze.y;
        gloss*=gloss;gloss*=gloss;
        vec3 silk=mix(vec3(.69,.73,.84),vec3(1.16,1.12,1.045),smoothstep(-.55,1.,vGlaze.x));
        diffuseColor.rgb=enamel*silk+vec3(1.,.87,.62)*gloss*(.052+.31*metal)
          +vec3(.032,.046,.075)*vGlaze.z*max(0.,vGlaze.x+.18);`)
  }
  m.customProgramCacheKey=()=>'party-glaze'
  return m
}
export function prop(key,material=shared??=lacquer()){
  const o=new THREE.Mesh(geometry(key),material)
  o.name='Blender / '+key;o.castShadow=true;return o
}
export function batch(key,capacity){
  const m=new THREE.InstancedMesh(geometry(key),shared??=lacquer(),capacity)
  m.name='Blender / '+key;m.castShadow=true;m.frustumCulled=false;m.count=0
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  return m
}

export const clock={value:0}
// Ending for premultiplied glow shaders. The kit's film curve lifts pure black, which
// would draw a faint square around every glow, so that lift is taken off again.
export const TONE=`
#ifdef TONE_MAPPING
gl_FragColor.rgb=max(vec3(0.),toneMapping(gl_FragColor.rgb*.66)-toneMapping(vec3(0.)));
#endif
#include <colorspace_fragment>
`
const _c=new THREE.Color()
export const seeded=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
// Writes one transform into an instanced mesh.
const dummy=new THREE.Object3D()
export function place(mesh,i,x,y,z,{rx=0,ry=0,rz=0,s=1,c}={}){
  dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz,'YXZ');Array.isArray(s)?dummy.scale.set(...s):dummy.scale.setScalar(s)
  dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);if(c)mesh.setColorAt(i,c.isColor?c:_c.set(c))
}
export {commitInstances as commit} from '../kit/buffer.js'
