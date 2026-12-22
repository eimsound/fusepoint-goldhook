// One pooled particle cloud: a single draw call for every spark, puff and flake.
import * as THREE from '../../vendor/three.js'
const MAX=900
const KIND={
  spark:{n:16,speed:6,up:3,gravity:9,life:.5,size:.16,colors:['#ffd27a','#ff8a3a','#fff3cf'],hot:2.4},
  boom:{n:46,speed:9,up:5,gravity:8,life:.85,size:.24,colors:['#ffcf66','#ff5a3c','#ff9ad0','#8fd8ff'],hot:2.6},
  dust:{n:9,speed:2.2,up:1.2,gravity:-.6,life:.55,size:.5,colors:['#e6e9f2','#c9cfdd'],hot:.8},
  gold:{n:12,speed:3,up:4,gravity:8,life:.6,size:.15,colors:['#ffdf80','#ffb52e'],hot:2},
  star:{n:14,speed:5,up:4,gravity:6,life:.6,size:.26,colors:['#fff6cf','#ffe27a'],hot:2.2}
}
export class Fx{
  constructor(scene){
    this.i=0;this.live=[];const g=new THREE.BufferGeometry()
    this.pos=new Float32Array(MAX*3).fill(-999);this.col=new Float32Array(MAX*3);this.size=new Float32Array(MAX)
    g.setAttribute('position',new THREE.BufferAttribute(this.pos,3));g.setAttribute('color',new THREE.BufferAttribute(this.col,3));g.setAttribute('size',new THREE.BufferAttribute(this.size,1))
    this.mesh=new THREE.Points(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{h:{value:700}},
      vertexShader:'attribute float size;attribute vec3 color;varying vec3 c;uniform float h;void main(){c=color;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=size*h/max(.5,-m.z);}',
      fragmentShader:'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*smoothstep(1.,.0,d),1.);}'}))
    this.mesh.frustumCulled=false;scene.add(this.mesh);this.slots=Array(MAX).fill(null)
  }
  burst(kind,x,y,z,scale=1){
    const k=KIND[kind]||KIND.spark
    for(let j=0;j<k.n;j++){
      const a=Math.random()*6.283,s=k.speed*(.35+Math.random()*.65)*scale
      const c=new THREE.Color(k.colors[j%k.colors.length]).multiplyScalar(k.hot)
      this.slots[this.i]={x,y,z,vx:Math.cos(a)*s,vy:k.up*(Math.random()*1.2-.15)*scale,vz:Math.sin(a)*s,g:k.gravity,age:0,life:k.life*(.6+Math.random()*.6),size:k.size*(.6+Math.random()*.8)*scale,c}
      this.i=(this.i+1)%MAX
    }
  }
  update(dt,height){
    this.mesh.material.uniforms.h.value=height
    for(let i=0;i<MAX;i++){
      const p=this.slots[i];if(!p)continue
      p.age+=dt
      if(p.age>=p.life){this.slots[i]=null;this.pos[i*3+1]=-999;this.size[i]=0;continue}
      p.vy-=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt
      const f=1-p.age/p.life
      this.pos.set([p.x,p.y,p.z],i*3);this.col.set([p.c.r*f,p.c.g*f,p.c.b*f],i*3);this.size[i]=p.size
    }
    for(const k of ['position','color','size'])this.mesh.geometry.attributes[k].needsUpdate=true
  }
  clear(){this.slots.fill(null);this.pos.fill(-999)}
  dispose(){this.mesh.geometry.dispose();this.mesh.material.dispose();this.mesh.removeFromParent()}
}
