// The party menu doubles as a small winter stage. All miniatures use the
// playfield pivots and meshes. Picking a character or joining a room clears
// the stage and hands the existing menu camera back to the cast.
import * as THREE from '../../../vendor/three.js'
import {Props} from './workshop.js'
import {Sheets,glyph} from './sheets.js'
import {clamp} from '../rules.js'
import {isGather} from '../cards.js'

const PI=Math.PI,GOLD='#ffbd4a',RED='#db4131',JADE='#28948b'
function pose(id,kit,t){
  const put=kit.put.bind(kit),rock=Math.sin(t*1.33),hop=Math.sin(t*2.35)
  const bowl=(x=0,y=0,z=0,r=1)=>{
    put('bowl',x,y,z,r)
    put('soup',x,y+r*.269,z,r,0,undefined,.041*hop)
  }
  const stand=(k=1)=>put('pedestal',0,0,0,k)
  switch(id){
    case 'album':put('camera',0,0,0,1,-.35+rock*.12);break
    case 'minds':
      stand(.77);bowl(0,.93,0,2.36)
      for(let j=-1;j<2;j++)put('p/tangyuan',j*.422,1.59+.043*Math.sin(t+j),j?.05:.39,.269)
      break
    case 'mime':put('mirror',.15,0,-.47,1,.18);put('fan',-.39,.67,.17,1.19,0,RED,0,.48+.1*hop);break
    case 'thread':
      put('mirror',.13,0,-.1,1,-.16)
      put('ruyi',-.66,.682,.46,.77,-.51,RED,0,-.073*rock)
      break
    case 'seats':
      put('feastTable',0,0,0,.76);bowl(0,1.105,0,2.15)
      for(const k of [-1,1])put('stool',k*1.34,0,1.99,1,-.17*k,k===1?RED:GOLD)
      break
    case 'carry':
      put('carryTable',0,0,0)
      for(let i=-1;i<=1;i++)bowl(1.11*i,1.07,0,1.045)
      break
    case 'lion':
      stand(.76)
      put('lionHead',0,1.77,0,1,0,undefined,.06*rock)
      put('lionJaw',0,1.44,.19,1,0,undefined,.24+hop*.19)
      break
    case 'kite':
      put('windmill',0,.04,0,.97,t*.78)
      kit.rod({x:0,y:.03,z:0},{x:.22*rock,y:2.31+.12*hop,z:0},.037,'#984a2d')
      put('swallow',.22*rock,2.33+.12*hop,0,1,0,undefined,-.13,.155*rock)
      break
    case 'boat':
      put('ferry',0,1.02,0,1,1.11,undefined,.036*rock,.08*hop)
      put('paddle',0,2.16,.41,2.1,.53,undefined,.14,.25*rock)
      break
    case 'snowball':put('snow',-.24,.99,0);put('shovel',.76,.31,.12,1.74,0,undefined,0,-.17);break
    case 'fog':put('laneWall',0,0,0);put('wayflag',-.57,1.36,0,1.14,.12*hop,RED);break
    case 'couplet':
      put('letter',-.13,.93,-.1,1.03,0,RED,1.19)
      put('brush',.51,.072,.44,1.13,0,undefined,.1,-.22)
      break
    case 'shadow':put('paperLamp',-.32,0,0);put('fan',.38,.47,.34,1.02,.16,GOLD,0,-.53+.15*rock);break
    case 'weigh':
      put('balance',0,0,0);put('beam',0,3.08,0,1,0,undefined,0,.093*rock)
      for(const k of [-1,1]){
        const y=.54+k*.353*rock
        put('pan',3.8*k,y,0)
        put('sachet',3.8*k,y+.25,0,1.09,0,k<0?JADE:RED)
      }
      break
    case 'print':put('seal',0,0,0,1,-.48);put('brush',.39,.03,-.16,.79,.21,undefined,.11,-.16);break
    case 'kitchen':
      put('stove',0,0,0);bowl(0,1.021,0,1.85)
      put('ladle',.08,1.56,.24,1.34,.43+rock*.35,undefined,.41)
      break
    case 'leaks':put('ladder',-.31,0,-.48,1,.2,undefined,0,.17);put('basin',.21,0,.3,1.25);put('water',.21,.41,.3,1.19);break
    case 'tracks':put('switch',.44,.01,-.28);put('lever',.44,.408,-.28,1,0,RED,0,-.53+.19*rock);put('parcel',-.5,0,.18,1,-.44,JADE);break
    case 'lids':{
      const arc=t*1.21%1
      stand(.635);put('lid',0,.89,0,1,0,undefined,.19,.1*rock)
      put('p/tangyuan',.31*rock,1.74+3.31*arc*(1-arc),0,.44,t*.83)
      break
    }
    case 'lamps':
      put('sconce',-.49,0,-.42,.87,0,GOLD)
      kit.rod({x:-.49,y:2.12,z:-.32},{x:.294,y:1.88,z:.35},.025,'#ffc863')
      put('silkFish',.294,1.87+.077*hop,.35,1,1.02+.12*rock,undefined,.065*hop)
      break
    case 'ink':
      put('stoneTile',0,2,0,1,0,'#f9ddb2',1.23)
      for(let j=0;j<4;j++){
        const angle=j*PI/2
        put('petal',0,2,.25,[.64,1,1],0,RED).rotation.set(1.23,-angle,PI/2,'XYZ')
      }
      put('brush',1.38,.27,.81,1.88,-.21,undefined,.068,-.217)
      break
    case 'volley':{
      const arc=t*1.33%1
      stand(.47);put('silkBall',0,1.28+3.06*arc*(1-arc),0,1,t*1.43,undefined,.48,.24*rock)
      break
    }
    case 'curling':put('curlingStone',-.13,0,.1,1,t*.48,RED);put('broom',.59,.026,-.15,.98,.33,undefined,0,.14);break
    case 'bridge':
      put('plank',0,.3,0)
      put('magpie',0,1.06,0,1.21,.53)
      for(const d of [-1,1])put('wing',d*.14,1.06,0,1.24,.53+(d>0?0:PI),undefined,0,.26+.31*hop)
      break
    case 'dragon':stand(.814);put('dragonMask',0,1.78,0,1,.23*rock,JADE,-.16);break
    case 'auction':stand(.61);put('luckyCat',0,.76,0,1,.24*rock);put('coin',-.78,.075,.95);break
    case 'harvest':
      put('safe',0,.03,0);put('fortuneCard',.14,1.53,0,.96,-.29,RED,1.07+.11*hop)
      put('coin',-.54,.076,.95,.87)
      break
    case 'gifts':
      put('present',-.36,.03,.07,.98,-.34,RED);put('present',.54,.03,-.36,.74,.27,JADE)
      put('present',.54,.88,-.36,.48,-.34+.12*rock,GOLD)
      break
    case 'stalls':put('stall',0,0,0,1,0,JADE);put('sachet',.63,1.01,.59,.83,0,RED);break
    case 'windows':
      put('lampTower',0,0,0,1,0,GOLD)
      put('towerLight',0,0,0,1,0,GOLD)
      break
  }
}

// Sample the moving parts once for a stable fit. Resizing changes the space
// beside the costume, but a bouncing ball never pumps the camera.
export function exhibit(id){
  if(!isGather(id))return
  return parent=>{
    const kit=new Props(parent),bounds=new THREE.Box3(),size=new THREE.Vector3(),centre=new THREE.Vector3()
    for(const t of [0,.44,1.16,2.24]){
      kit.begin();pose(id,kit,t);kit.end();bounds.expandByObject(kit.root)
    }
    bounds.getSize(size);bounds.getCenter(centre)
    const scale=Math.min(1.79/Math.max(size.x,size.z*.76),1.93/size.y)
    if(id==='couplet'){
      const sheets=new Sheets(kit.root)
      sheets.put('couplet',{x:-.13,y:1.02,z:.091},1.31,1.41,'春',
        (c,w,h)=>glyph(c,w/2,h/2,'春',w*.91,'#ffce76',870),{angle:1.19-PI/2})
    }
    const pedestal=new THREE.Group()
    parent.add(pedestal);pedestal.add(kit.root)
    kit.root.position.set(-centre.x,-bounds.min.y,-centre.z)
    return (poseName,t,w,h)=>{
      pedestal.visible=poseName==='home'
      if(!pedestal.visible)return
      const aspect=w/h,tall=aspect<1
      const k=tall?clamp(aspect*1.42,.54,.965):clamp(aspect*.54,.58,1.0)
      pedestal.scale.setScalar(scale*k)
      pedestal.position.set(tall?Math.min(1.47,aspect*2.48):Math.min(1.78,1.16*aspect),.036,tall?-1.28:-.64)
      pedestal.rotation.y=id==='boat'?-.11:-.29+.051*Math.sin(t*.89)
      kit.begin();pose(id,kit,t);kit.end()
    }
  }
}
