// Portraits for every list and label are photographs of the real models, one per frame,
// taken in a corner of the visible canvas just before it is painted over.
import * as THREE from '../../vendor/three.js'
import {Hero} from '../kit/character.js'
import {CAST} from '../cast.js'
const KEY='club:faces',SIZE=132
const hang=(i,url)=>document.documentElement.style.setProperty('--face'+i,`url(${url})`)
let taken=[]
// A tab keeps its photos, so a reload in the middle of a match still shows faces.
try{taken=JSON.parse(sessionStorage.getItem(KEY))||[]}catch{}
taken.forEach((url,i)=>url&&hang(i,url))

export class Booth{
  constructor(stage){this.stage=stage}
  get next(){return CAST.findIndex((c,i)=>!taken[i])}
  shoot(){
    const i=this.next;if(i<0)return
    const r=this.stage.renderer,k=r.getPixelRatio(),el=r.domElement,cut=SIZE/k
    if(el.height<SIZE||el.width<SIZE)return
    if(!this.scene){
      this.scene=new THREE.Scene();this.scene.environment=this.stage.scene.environment;this.scene.environmentIntensity=.5
      const key=new THREE.DirectionalLight('#fff1dc',2.6);key.position.set(-2,3,4);const rim=new THREE.DirectionalLight('#ffb36a',1.8);rim.position.set(3,2,-3)
      this.scene.add(key,rim,new THREE.HemisphereLight('#dfe6ff','#8a5a44',1.3));this.lens=new THREE.PerspectiveCamera(27,1,.1,20)
      this.lens.position.set(-.55,1.62,3.15);this.lens.lookAt(0,1.42,0)
    }
    const h=new Hero(i);h.update({x:0,y:0,z:0,a:Math.PI/2,vx:0,vz:0,ground:true,size:1,stack:[]},.016,1)
    this.scene.add(h.group);this.scene.background=new THREE.Color(CAST[i].trim).lerp(new THREE.Color('#ffe2b0'),.35)
    const shadows=r.shadowMap.autoUpdate;r.shadowMap.autoUpdate=false;r.setRenderTarget(null)
    r.setViewport(0,0,cut,cut);r.setScissor(0,0,cut,cut);r.setScissorTest(true);r.render(this.scene,this.lens)
    r.setScissorTest(false);r.setViewport(0,0,el.width/k,el.height/k);r.shadowMap.autoUpdate=shadows
    const c=document.createElement('canvas');c.width=c.height=SIZE;c.getContext('2d').drawImage(el,0,el.height-SIZE,SIZE,SIZE,0,0,SIZE,SIZE);h.dispose()
    taken[i]=c.toDataURL('image/jpeg',.86);hang(i,taken[i])
    if(this.next<0)try{sessionStorage.setItem(KEY,JSON.stringify(taken))}catch{}
  }
}
