import * as THREE from '../../../vendor/three.js'
import {KIT} from '../../kit/materials.js'

// A sloping face and overhanging lip break towards the boat. The same
// cross-section is mirrored for a port or starboard wave. Reuse it across
// gates: only the two time uniforms and the mesh's transform change.
function crestMesh(){
  const ridge=[[-.92,0],[-.61,.16],[-.32,.44],[-.36,.705],[-.56,.8],[-.47,.94],
    [-.176,1],[.07,.96],[.27,.83],[.46,.58],[.81,.285],[1.49,0]]
  const geometry=new THREE.PlaneGeometry(1,10.57,ridge.length-1,40)
  const {position}=geometry.attributes
  for(let i=0;i<position.count;i++){
    const [x,h]=ridge[i%ridge.length]
    position.setXYZ(i,x,h,position.getY(i))
  }
  const material=new THREE.ShaderMaterial({
    side:THREE.DoubleSide,toneMapped:false,
    uniforms:{time:{value:0},rise:{value:0},uWater:KIT.noise},
    vertexShader:`
      uniform float time,rise;
      varying vec3 v;
      void main(){
        float z=position.z;
        float swell=sin(z*2.235+time*3.)*.11+cos(z*5.38-time*3.84)*.059;
        float h=position.y*rise*(1.-smoothstep(4.22,5.29,abs(z)));
        vec3 pt=vec3(position.x+swell,-.683+h*(1.39+swell),z);
        v=vec3(uv.x,position.y,z);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(pt,1.);
      }`,
    fragmentShader:`
      uniform highp sampler3D uWater;
      uniform float time;
      varying vec3 v;
      void main(){
        vec2 n=texture(uWater,vec3(v.z*.383,v.x*.98+time*.319,time*.073)).rg;
        vec3 water=mix(vec3(.044,.283,.39),vec3(.142,.715,.692),v.y*.83+(n.g-.5)*.39);
        water*=.78+.22*smoothstep(.16,.48,v.x);
        float foam=smoothstep(.794,.943,v.y+(n.r-.5)*.633+(n.g-.5)*.37);
        gl_FragColor=vec4(mix(water,vec3(.806,.937,.914),foam),1.);
      }`
  })
  const mesh=new THREE.Mesh(geometry,material)
  mesh.name='Village / breaking wave';mesh.frustumCulled=false
  return mesh
}
export function breaker(v,d,seconds){
  let mesh=v.land.breaker
  if(!mesh){mesh=v.land.breaker=crestMesh();v.root.add(mesh)}
  // Create during the opening shader warmup, before the first hazard.
  mesh.visible=d!==0
  if(!mesh.visible)return
  mesh.position.x=d*(2.35+Math.max(seconds,0)*1.52)
  mesh.scale.x=d
  mesh.material.uniforms.time.value=v.t
  mesh.material.uniforms.rise.value=Math.max(0,Math.min(1,(3.52-seconds)*4,(.56+seconds)*1.786))
}
