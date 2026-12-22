// Soft shapes that fake light on every quality tier: contact shadows, the ring
// under your own relative, lantern halos and warm pools of light on the ground.
// Each is a tiny mesh; Stage merges all of one kind into a single draw call.
import * as THREE from '../../vendor/three.js'

export const SHADE={value:.55}
const flat=new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2),card=new THREE.PlaneGeometry(2,2)
flat.userData.shared=card.userData.shared=true
const matrix='mat4 M=modelMatrix;\n#ifdef USE_INSTANCING\nM=M*instanceMatrix;\n#endif\nvec3 tone=vec3(1.);\n#ifdef USE_INSTANCING_COLOR\ntone=instanceColor;\n#endif\n'
// Colours are graded first and faded afterwards, or the black corners of every
// card would pick up the shadow tint of the grade and show as squares.
const tail='\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n'
const shared=m=>{m.userData.shared=true;m.userData.decal=true;return m}
// The unused y scale of the flat quad carries the strength of the shadow, the
// tint carries the ring colour (black means no ring).
const shadeM=shared(new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
  blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
  uniforms:{shade:SHADE,time:{value:0}},
  vertexShader:`varying vec2 q;varying vec3 r;varying float k;void main(){${matrix}q=position.xz;r=tone;k=length(M[1].xyz);gl_Position=projectionMatrix*viewMatrix*M*vec4(position,1.);}`,
  fragmentShader:`varying vec2 q;varying vec3 r;varying float k;uniform float shade,time;void main(){float d=length(q),a=smoothstep(.72,.06,d);a*=a*shade*k;
    float on=step(.02,r.r+r.g+r.b),an=atan(q.y,q.x),px=fwidth(d);
    float g=(smoothstep(.045+px,.02,abs(d-.84))*(.72+.28*step(.0,sin(an*12.)))+smoothstep(.2,0.,abs(d-.84))*.25)*on;
    gl_FragColor=vec4(r*1.5,1.);${tail}gl_FragColor=vec4(gl_FragColor.rgb*g,max(a,g*.85));}`}))
// Without post-processing the halo is added on top of graded colours, so its
// centre is thinned to keep a red lantern red.
const haloM=shared(new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  vertexShader:`varying vec2 q;varying vec3 r;void main(){${matrix}q=position.xy;float s=length(M[0].xyz);vec4 m=viewMatrix*vec4(M[3].xyz,1.);float d=-m.z;m.xyz*=1.-min(.4,s*.45/max(d,.1));
    r=tone*smoothstep(.6,2.5,d)*exp(-max(0.,d-12.)*.018);m.xy+=position.xy*s;gl_Position=projectionMatrix*m;}`,
  fragmentShader:`varying vec2 q;varying vec3 r;void main(){float d=length(q);float a=pow(max(0.,1.-d),2.6);
    #ifdef TONE_MAPPING
    a*=.3+.7*smoothstep(.08,.42,d);
    #endif
    gl_FragColor=vec4(r,1.);${tail}gl_FragColor.rgb*=a;}`}))
const poolM=shared(new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,blending:THREE.AdditiveBlending,
  vertexShader:`varying vec2 q;varying vec3 r;void main(){${matrix}q=position.xz;r=tone;gl_Position=projectionMatrix*viewMatrix*M*vec4(position,1.);}`,
  fragmentShader:`varying vec2 q;varying vec3 r;void main(){float d=length(q);float a=pow(max(0.,1.-d),1.7);gl_FragColor=vec4(r,1.);${tail}gl_FragColor.rgb*=a;}`}))
const make=(g,m,tint,order)=>{const o=new THREE.Mesh(g,m);o.userData.batch=true;o.userData.tint=new THREE.Color(tint);o.renderOrder=order;return o}
// Contact shadow, w by d metres. Put it at ground level.
export function shade(w=1,d=w,strength=1){const o=make(flat,shadeM,'#000',2);o.scale.set(w*.72,strength,d*.72);o.position.y=.02;return o}
export function halo(color='#ff8a3a',size=1.6,power=.55){const o=make(card,haloM,color,12);o.userData.tint.multiplyScalar(power);o.scale.setScalar(size);return o}
export function pool(color='#ff9a4a',size=3,power=.35){const o=make(flat,poolM,color,1);o.userData.tint.multiplyScalar(power);o.scale.set(size,1,size);o.position.y=.03;return o}
