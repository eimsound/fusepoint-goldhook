import * as THREE from '../../vendor/three.js'
import {joints,meshes} from '../art/cast.js'
import {decode,pixels} from './library.js'
import {CAST} from '../cast.js'
const index=Object.fromEntries(joints.map(([name],i)=>[name,i]))
export const MOUTHS=['smile','laugh','gasp','grit','wavy','smirk']
export const RELATIVES=CAST.length
export const MOOD_BONE=index.mood
const textures=new Map()
// The elevation sheets split vertices at every painted seam. Recover a
// continuous lighting normal across neighbouring panels of the same bone.
// Keep the original topology, face paint and hard breaks at hems and cuffs.
function soften(g){
  if(g.userData.draped)return
  const {position:p,normal:n,skinIndex:joint}=g.attributes
  const starts=new Map(),next=new Int32Array(p.count),src=n.array.slice()
  for(let i=0;i<p.count;i++){
    // The exporter stores 1/4096 metre positions. Pack the three coordinates
    // and the joint into an exact JS integer instead of strings per vertex.
    const key=(((p.getX(i)*32768+p.getY(i))*32768+p.getZ(i))*4096)*64+joint.getX(i)
    next[i]=starts.get(key)??-1
    starts.set(key,i)
  }
  for(const first of starts.values()){
    if(next[first]<0)continue
    for(let i=first;i>=0;i=next[i]){
      const k=i*3,x=src[k],y=src[k+1],z=src[k+2]
      let a=x,b=y,c=z
      for(let j=first;j>=0;j=next[j]){
        if(i===j)continue
        const p=j*3,cos=x*src[p]+y*src[p+1]+z*src[p+2]
        if(cos<.42)continue
        a+=src[p]*cos;b+=src[p+1]*cos;c+=src[p+2]*cos
      }
      const w=1/Math.sqrt(a*a+b*b+c*c||1)
      n.setXYZ(i,a*w,b*w,c*w)
    }
  }
  n.needsUpdate=true;g.userData.draped=true
}
export function relative(i){
  const g=decode(meshes[(CAST[i]||CAST[0]).id])
  soften(g)
  // Include lifted hands and the largest side curl while tumbling.
  g.boundingSphere.set(new THREE.Vector3(0,.95,0),2.1)
  return g
}
export function rig(i=0){
  const bone={},inverses=[]
  const anchors=meshes[CAST[i].id].anchors
  const rest=joints.map(j=>anchors?.[j[0]]?[j[0],j[1],...anchors[j[0]]]:j)
  const bones=rest.map(([name,parent,x,y,z])=>{
    const o=new THREE.Bone(),p=parent&&rest[index[parent]]
    o.name=name;o.position.set(x-(p?p[2]:0),y-(p?p[3]:0),z-(p?p[4]:0))
    if(parent)bone[parent].add(o)
    inverses.push(new THREE.Matrix4().makeTranslation(-x,-y,-z))
    o.userData.rest=o.position.clone();bone[name]=o
    return o
  })
  return {bone,skeleton:new THREE.Skeleton(bones,inverses)}
}
// A single skin draw per player. The same packed paint is used in Blender.
// The expression state is per player so duplicate costumes can blink independently.
export function costume(i){
  const {paint,eyes,sheetWidth}=meshes[CAST[i].id]
  if(!textures.has(i)){
    const ready={value:false}
    const t=pixels(typeof document==='undefined'?new THREE.Texture():
      new THREE.TextureLoader().load('data:image/png;base64,'+paint,()=>{ready.value=true}))
    // Blend minified paint between mip levels. Keep the nearest magnifier
    // so a gallery close-up still shows the original pixels.
    t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter
    t.userData.ready=ready
    textures.set(i,t)
  }
  const m=new THREE.MeshBasicMaterial({map:textures.get(i),vertexColors:true,side:THREE.DoubleSide,toneMapped:false})
  const state=m.userData.state=new THREE.Vector4(0,0,0,0),expression=m.userData.expression=new THREE.Vector2()
  const squad=m.userData.squad=new THREE.Color(0)
  const eyeSpec=new THREE.Vector4(eyes[0],eyes[1],eyes[2],sheetWidth)
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{paintReady:m.map.userData.ready,squad:{value:squad},status:{value:state},face:{value:expression},eyes:{value:eyeSpec}})
    shader.vertexShader='varying vec2 seam;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      seam=vec2(position.y,0.);
      #ifdef USE_SKINNING
        seam.y=skinIndex.x;
      #endif
    `)
    shader.fragmentShader='uniform bool paintReady; uniform vec3 squad; varying vec2 seam; uniform vec4 status; uniform vec2 face; uniform vec4 eyes;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      // The embedded atlas may still be decoding on a direct room join.
      // Keep vertex paint visible during this first frame.
      if(paintReady){
        #include <map_fragment>
      }else diffuseColor.rgb=vec3(.48,.51,.58);
      vec2 px=vec2(vMapUv.x,1.-vMapUv.y)*vec2(eyes.w,750.);
      vec2 d=vec2(min(abs(px.x-eyes.x),abs(px.x-eyes.y)),px.y-eyes.z);
      if(face.x>.5 && d.x<35. && abs(d.y)<31. && eyes.z>200.) {
        float brow=abs(d.y-0.4*d.x+7.);
        if(face.y>.5)brow=abs(abs(d.y)-d.x*.8);
        diffuseColor.rgb=mix(vec3(1.,.727,.634),vec3(.032,.014,.031),step(brow,5.5));
      }
      if(dot(squad,squad)>.001){
        float sleeve=step(${index.armL-.5},seam.y)*step(seam.y,${index.handR+.5});
        float band=step(abs(seam.x-.588),.046)*sleeve;
        diffuseColor.rgb=mix(diffuseColor.rgb,squad,.022+band*.8);
      }
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.82,1.),status.x*.65);
      // A hit lifts the existing paint in a warm accent. The old additive
      // white flash flattened dark hair and white costumes into one value.
      vec3 accent=vec3(.19,.109,.058)+.17*diffuseColor.rgb;
      diffuseColor.rgb+=accent*min(1.,status.y)+vec3(.49,.08,.01)*status.w;
      if(status.z>.05){
        vec2 cell=mod(floor(gl_FragCoord.xy),2.);
        if(mod(cell.x+cell.y,2.)<status.z*.8)discard;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.53,.98,.95),status.z*.6);
      }
    `)
  }
  m.customProgramCacheKey=()=>'cast-costume'
  return m
}
