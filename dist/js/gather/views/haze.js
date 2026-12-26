// One veil over the street. The client receives only the tiles in its
// square of sight. The feathered edge reveals no hidden walls or actors.
import * as THREE from '../../../vendor/three.js'
import {cellOf,cellPos,sight,MAZE} from '../games/fog.js'

const mist=`
  varying vec2 ground;
  uniform vec2 centre;
  uniform float span,sec;
  float hash(vec2 p){
    vec3 a=fract(p.xyx*vec3(.1277,.1031,.11369));
    a+=dot(a,a.yzx+27.13);
    return fract((a.x+a.y)*a.z);
  }
  float noise(vec2 a){
    vec2 t=fract(a),b=floor(a);
    t=t*t*(3.-2.*t);
    return mix(mix(hash(b),hash(b+vec2(1,0)),t.x),
      mix(hash(b+vec2(0,1)),hash(b+1.),t.x),t.y);
  }
  void main(){
    vec2 d=abs(ground-centre);
    float r=max(d.x,d.y)-span;
    if(r< -1.)discard;
    vec2 q=ground*vec2(.38,.72)+vec2(-sec*.112,sec*.05);
    float t=noise(q)*.59+noise(q*2.08-vec2(0.,sec*.2))*.29+noise(q*4.2)*.12;
    float blend=smoothstep(-.76,.68,r+(t-.5)*1.34);
    float fall=smoothstep(1.,9.,r);
    vec3 sky=mix(vec3(.056,.095,.15),vec3(.38,.568,.593),t);
    gl_FragColor=vec4(sky*(1.-fall*.54),blend*(.89+.11*t));
    #include <colorspace_fragment>
  }`
export function mistAt(v,guide){
  if(guide){if(v.land.haze)v.land.haze.visible=false;return}
  if(!v.land.haze){
    const g=new THREE.PlaneGeometry(43,43).rotateX(-Math.PI/2)
    const material=new THREE.ShaderMaterial({
      uniforms:{sec:v.land.sec,centre:{value:new THREE.Vector2()},span:{value:0}},
      vertexShader:'varying vec2 ground;void main(){ground=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:mist,transparent:true,depthWrite:false,toneMapped:false})
    const veil=new THREE.Mesh(g,material)
    veil.name='Village / fog bank';veil.renderOrder=2;veil.position.y=.224
    v.root.add(veil);v.land.haze=veil
  }
  const veil=v.land.haze,at=cellPos(cellOf(v.p)),u=veil.material.uniforms
  veil.visible=true
  u.centre.value.set(at.x,at.z);u.span.value=(sight(v.s)+.5)*MAZE.step
}
