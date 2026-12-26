// Camera-space gloves. Each hand is a single skinned draw, with three
// independently articulated phalanges per digit and a continuous wrist cuff.
// Local glove axes: +X runs down the fingers, +Y towards the index. Mirror
// the dorsal surface (Z) for the other hand. Authoring dimensions are mm.
import * as T from '../../vendor/three.js'
import {CAST} from '../cast.js'

const {PI,cos,sin,sqrt,abs,min,max,sign,pow}=Math
const RAD=PI/180
const vector=()=>new T.Vector3(),X=new T.Vector3(1,0,0)
const tone=new T.Color()
const mix=(a,b,t)=>a+(b-a)*t
const BASE=0x303847,SEAM=0x17202c,KNIT=0x465267,PAD=0x6c7a89,HIDE=0x394457,
  SAND=0xb6a582,BRASS=0xcd9651,STEEL=0x77828d
const COAT=-1,TRIM=-2

// The knit follows the rest surface as joints move. A one-pixel cutoff
// keeps the cross weave from sparkling when the player turns or runs.
export function gloveMaterial(){
  // A fixed key on the viewmodel matches the near-camera armoury light.
  // It also keeps the grip legible when looking down in an unlit passage.
  const m=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
  m.userData.flash={value:0}
  m.customProgramCacheKey=()=>'woven-glove'
  m.onBeforeCompile=shader=>{
    const header='varying vec3 gloveRest; varying vec3 glovePoint;\n'
    shader.vertexShader=header+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\ngloveRest=position*1000.; glovePoint=mvPosition.xyz;')
    shader.uniforms.muzzleGlow=m.userData.flash
    shader.fragmentShader='uniform float muzzleGlow;\n'+header+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      {
        vec2 strand=vec2(dot(gloveRest,vec3(2.46,1.8,.95)),dot(gloveRest,vec3(-1.31,1.95,2.29)));
        float twist=.115*sin(strand.y)*sin(strand.x)+.042*cos(strand.x-.24*strand.y);
        float fade=1.-smoothstep(1.1,4.,max(fwidth(strand.x),fwidth(strand.y)));
        vec3 n=normalize(cross(dFdx(glovePoint),dFdy(glovePoint)));
        vec3 eye=normalize(-glovePoint),light=normalize(vec3(-.47,.79,.56));
        float sun=clamp(dot(n,light),0.,1.);
        float edge=pow(1.-clamp(abs(dot(n,eye)),0.,1.),3.);
        float sheen=pow(max(0.,dot(n,normalize(eye+light))),14.);
        diffuseColor.rgb*=mix(vec3(.58,.64,.78),vec3(1.47,1.42,1.31),sun)*(1.+twist*fade);
        diffuseColor.rgb+=vec3(.18,.07,.025)*muzzleGlow+vec3(.006,.009,.014)+vec3(.076,.107,.141)*edge+vec3(.044,.047,.051)*sheen;
      }
    `)
  }
  return m
}

class Cloth{
  constructor(){
    this.v=[];this.c=[];this.idx=[];this.joints=[];this.w=[];this.bone=0
    this.accent=[]
  }
  vertex(x,y,z,c,light=1){
    if(c<0)this.accent.push(this.v.length/3,c,light)
    tone.setHex(c===COAT?0x465479:c===TRIM?0xc5d1dc:c)
    this.v.push(x*.001,y*.001,z*.001)
    this.c.push(tone.r*light,tone.g*light,tone.b*light)
    this.joints.push(this.bone,0,0,0);this.w.push(1,0,0,0)
  }
  // Rounded rectangular sections. Varying the centre, tilt and radius
  // along the loft keeps the palm and fingers from looking cylindrical.
  loft(rows,c,n=10,power=.8){
    const start=this.v.length/3
    for(let row=0;row<rows.length;row++){
      const [x,y,z,w,h,tilt=0,shade=1]=rows[row]
      for(let i=0;i<n;i++){
        const a=i*PI*2/n,v=cos(a),t=sin(a)
        const dy=w*sign(v)*pow(abs(v),power),dz=h*sign(t)*pow(abs(t),power)
        this.vertex(x,y+dy,z+dz+dy*tilt,c,shade)
        if(!row)continue
        const j=start+row*n+i,k=start+row*n+(i+1)%n
        this.idx.push(j-n,k-n,k,j-n,k,j)
      }
    }
    const end=start+(rows.length-1)*n
    for(let i=1;i<n-1;i++)this.idx.push(start,start+i+1,start+i,end,end+i,end+i+1)
  }
  panel(x,y,z,l,w,h,c,n=8){
    const e=min(1.8,l*.26)
    this.loft([[x-l/2,y,z,w*.34,h*.34,0,.69],[x-l/2+e,y,z,w*.5,h*.5],
      [x+l/2-e,y,z,w*.5,h*.5],[x+l/2,y,z,w*.34,h*.34,0,.72]],c,n,.6)
  }
  finish(skin=true){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.v,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
    if(skin){
      g.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.joints,4))
      g.setAttribute('skinWeight',new T.Float32BufferAttribute(this.w,4))
    }
    g.setIndex(this.idx);g.computeVertexNormals()
    g.userData.trim=this.accent
    return g
  }
}
function personalize(g,skin){
  const look=CAST[skin]||CAST[0],list=g.userData.trim,a=g.attributes.color
  // Dye only the woven inserts. The leather, pads and buckles keep their
  // own finish, even for a character in a very bright coat.
  const coat=new T.Color(look.coat).lerp(new T.Color(KNIT),.55)
  const trim=new T.Color(look.trim).lerp(new T.Color(0xd7b586),.23)
  for(let j=0;j<list.length;j+=3){
    const v=list[j+1]===COAT?coat:trim,k=list[j+2]
    a.setXYZ(list[j],v.r*k,v.g*k,v.b*k)
  }
  a.needsUpdate=true
}

const digits=[
  // Name, metacarpal socket, segment lengths and radius
  ['index',[34,30,-1],[40,24,18],10.8],
  ['middle',[38,10,-2],[43,26,19],11.25],
  ['ring',[36,-11,-1],[40,25,18],10.8],
  ['little',[29,-30,1],[34,20,16],9.9],
  ['thumb',[-19,25,-8],[35,29,23],12.6]
]
function glove(side){
  const g=new Cloth(),s=side
  g.loft([[-56,1,0,22,17,0,.55],[-48,0,0,30,20,0,.88],[-30,-1,0,35,21],
    [-12,0,s*1,40,20],[7,0,s*2,43,17],[25,0,s,42,14],[38,3,0,34,10,0,.7]],HIDE,16,.72)
  g.loft([[-29,21,-s*6,9,8],[-15,24,-s*7,19,15],[2,22,-s*6,17,13],[13,17,-s*8,9,8]],BASE,12)
  // Palm tread and a padded heel. The heel rolls in around a backstrap
  // with its own bone, leaving the thumb free for the lever or slide.
  g.panel(-13,-11,-18*s,44,41,6,BASE,10)
  for(let j=0;j<6;j++)g.panel(-29+j*6.9,-11,-21*s,4.7,33,2.4,j===4?COAT:KNIT,6)
  g.bone=16
  g.loft([[-59,0,-s*17,19,19],[-53,0,-s*23,28,29],[-44,0,-s*25,34,38],
    [-35,0,-s*26,36,41],[-29,0,-s*24,34,36],[-21,0,-s*16,26,24]],HIDE,16,.79)
  g.loft([[-61,0,-s*24,11,15],[-57,0,-s*28,18,22],[-52,0,-s*28,19,24]],KNIT,12)
  for(const y of [-10,0,10])g.panel(-61,y,-s*21,2.6,4.8,24,BASE,7)
  g.bone=0
  g.panel(-8,1,18*s,47,60,7,KNIT,12)
  g.panel(10,0,16.8*s,12,77,7,PAD,12)
  // Segmented knuckle guards, contrast piping and a stamped diamond.
  for(let i=0;i<4;i++){
    const y=30-i*20
    g.panel(23-(i===3?5:0),y,15*s,24,18.6,9,SEAM)
    g.panel(22-(i===3?5:0),y,18*s,18,16,7,i===0?COAT:PAD)
    g.panel(25-(i===3?5:0),y,21.6*s,1.8,11,1.6,STEEL,6)
    g.panel(-2,y,20*s,17,2.5,2,SEAM,6)
  }
  g.panel(-18,0,s*22,18,34,4,COAT)
  g.loft([[-25,0,s*24.5,.45,.7],[-18,0,s*24.5,10,1.2],[-11,0,s*24.5,.45,.7]],BRASS,8)
  g.loft([[-22,0,s*26,.4,.4],[-18,0,s*26,5,.6],[-14,0,s*26,.4,.4]],SEAM,8)
  for(const y of [-25,25]){
    g.panel(-13,y,20*s,39,2,3,BASE)
    for(let j=0;j<6;j++)g.panel(-28+j*5.8,y,21.4*s,3.3,1,1.2,SAND,5)
  }
  for(const [i,[,,lengths,w]] of digits.entries()){
    for(const [j,l] of lengths.entries()){
      g.bone=1+i*3+j
      const r=w*(1-.075*j),tip=j===2
      g.loft([[-.88*r,0,0,.38*r,.35*r,0,.55],[-.49*r,0,0,.87*r,.83*r,0,.82],
        [1,0,0,r,r],[l*.34,0,.32*s,r*.96,r*.97],[l-4,0,0,r*.95,r*.94],
        [l,0,0,r*(tip?.83:.91),r*(tip?.8:.91),0,.85],
        [l+(tip?4:5),0,0,.58*r,.59*r,0,.68],[l+(tip?5.4:6),0,0,.28*r,.29*r,0,.58]],tip?BASE:HIDE,10,.88)
      // A leather reinforcement sits on the back of each phalanx. The
      // palm side uses rubber dots and a separate rib at the joint fold.
      g.panel(l*.47,0,s*r*.86,l*.71,r*1.45,r*.53,j?KNIT:PAD)
      if(!tip){
        for(const f of [.78,.91])g.panel(l*f,0,s*r*.89,2.1,r*1.4,2.2,SEAM)
        g.panel(2,0,s*r*.97,3.2,r*1.39,2.8,BASE)
        for(const edge of [-1,1]){
          g.panel(l*.45,edge*r*.91,s*r*.24,l*.59,2.1,r*.72,BASE,4)
          g.panel(l*.45,edge*r*.97,s*r*.42,l*.47,.95,1.05,i===4?TRIM:STEEL,4)
        }
      }else{
        g.panel(l*.52,0,-s*r*.82,l*.8,r*1.42,r*.46,SEAM)
        for(let k=0;k<3;k++)g.panel(4+k*4.1,0,-s*r,1.55,r*1.1,1.8,KNIT,6)
      }
    }
  }
  return g.finish()
}
function sleeve(side){
  const g=new Cloth(),s=side
  // The last two rings run behind the film gate. They are never an
  // exposed cap, including in portrait during a far forward reach.
  g.loft([[-590,0,0,68,68],[-385,1,3,75,72],[-300,2,2,76,69],[-258,1,4,71,63],
    [-216,4,-1,69,66],[-182,0,0,63,59],[-166,2,1,67,62,0,.78],
    [-137,-1,s*2,59,56],[-108,-2,2,57,53],[-79,1,s,51,49],[-34,0,0,41,38],[-7,0,0,28,25]],KNIT,16,.82)
  for(const [j,x] of [-252,-197,-148,-112,-81].entries()){
    const r=69-j*4
    g.loft([[x-17,0,0,r*.92,r*.91,0,.8],[x-5,-1,1,r+3,r+2],[x,-2,1,r+3,r+2,0,.86],
      [x+9,0,0,r*.9,r*.87,0,.6]],j===1?COAT:KNIT,14)
  }
  const band=(x,l,w,h,c)=>g.loft([[x-l/2,0,0,w-2,h-2,0,.72],[x-l/2+1.5,0,0,w,h],
    [x+l/2-1.5,0,0,w,h],[x+l/2,0,0,w-2,h-2,0,.7]],c,16,.8)
  band(-57,40,52,50,COAT)
  band(-71,4,53,51,TRIM)
  band(-43,4,53,51,BASE)
  band(-23,37,42,39,SEAM)
  for(let i=0;i<6;i++)band(-34+i*4.5,3.5,42.7,39.8,KNIT)
  band(-7,10,36,33,HIDE)
  band(-49,13,53,51,SEAM)
  g.panel(-49,3,51*s,22,32,5,PAD)
  g.panel(-49,3,54*s,14,26,3,BRASS)
  g.panel(-49,3,56*s,9,17,3,SEAM)
  for(const y of [-8,13])g.panel(-49,y,55*s,4,3,2,STEEL)
  // The long reinforcement uses the coat palette. Stitches wrap over
  // the tapered sleeve instead of floating above a constant-radius tube.
  for(const [a,b,ra,rb] of [[-345,-267,73,68],[-262,-205,68,64],[-187,-132,65,57],[-128,-86,57,53]]){
    const row=(x,r,w)=>[x,0,r*s,w,2.7]
    g.loft([row(a,ra,12),row(a+6,ra,18),row(b-6,rb,18),row(b,rb,12)],COAT,8,.55)
    for(let x=a+7;x<b-4;x+=9){
      const r=mix(ra,rb,(x-a)/(b-a))
      for(const y of [-11,11])g.panel(x,y,(r+2.6)*s,5.1,1.35,1.15,x%2?SAND:TRIM,5)
    }
  }
  return g.finish(false)
}

// Cumulative bend at the three joints, plus spread across the hand.
// A grasp closes from the little finger in. Release leads with the index.
const SHAPES={
  grip:[[9,55,118,26],[45,101,145,2],[46,95,135,-2],[39,85,113,-5]],
  fore:[[31,85,136,4],[32,87,141,1],[31,91,143,-2],[27,88,147,-6]],
  press:[[0,0,5,3],[45,106,155,3],[51,122,173,-3],[54,124,176,-9]],
  pinch:[[21,63,97,4],[44,95,145,1],[49,112,155,-5],[58,123,168,-8]],
  hook:[[9,61,147,4],[50,101,147,0],[53,109,153,-1],[56,120,158,-3]],
  latch:[[9,61,147,4],[7,32,50,2],[9,36,52,-4],[12,39,55,-9]],
  wide:[[19,63,95,4],[19,66,101,1],[20,69,105,-2],[22,73,108,-5]],
  open:[[5,12,18,11],[4,17,26,4],[6,20,32,-4],[10,27,43,-15]],
  rest:[[24,56,85,1],[28,63,97,0],[31,73,105,-1],[35,79,110,-3]],
  fist:[[44,115,163,4],[47,116,169,2],[48,118,166,-2],[50,119,166,-5]]
}
const THUMBS={
  grip:[[-39,34,-34],[-33,43,-61],[-13,47,-74]],
  fore:[[-9,37,-38],[12,39,-57],[34,40,-59]],
  press:[[-6,41,-35],[19,43,-49],[40,43,-55]],
  pinch:[[2,34,-33],[24,33,-49],[46,32,-50]],
  hook:[[-2,50,-20],[24,52,-27],[44,49,-29]],
  latch:[[-2,50,-20],[24,52,-27],[44,49,-29]],
  wide:[[-21,42,-38],[-5,48,-62],[16,48,-71]],
  open:[[2,51,-14],[24,69,-20],[44,81,-27]],
  rest:[[-5,50,-26],[18,62,-40],[39,64,-48]],
  fist:[[-7,34,-40],[15,31,-56],[36,19,-59]]
}
const direction=vector(),bend=vector(),sideward=vector(),end=vector(),axis=vector(),temp=vector()
const start=vector(),joint=vector(),normal=vector(),basis=new T.Matrix4()
const qa=new T.Quaternion()
const clamp=t=>max(0,min(1,t))
export class Glove extends T.Group{
  constructor(side,material){
    super()
    this.side=side;this.name=side>0?'右手':'左手'
    this.visible=true
    this.bones=[new T.Bone()];this.bones[0].name='palm'
    this.digits=digits.map(([name,base,lengths])=>{
      const root=new T.Vector3(base[0]*.001,base[1]*.001,base[2]*side*.001)
      const bones=Array.from({length:lengths.length},(_,i)=>{
        const b=new T.Bone();b.name=name+'-'+(i+1)
        this.bones.push(b);return b
      })
      return {name,root,lengths,bones,tip:vector()}
    })
    this.heel=new T.Bone();this.heel.name='thenar'
    this.bones.push(this.heel)
    this.saved=this.bones.map(()=>new T.Quaternion())
    this.lengths=new Float32Array(this.bones.length)
    this.mesh=new T.SkinnedMesh(glove(side),material)
    for(const b of this.bones)this.mesh.add(b)
    this.mesh.bind(new T.Skeleton(this.bones))
    this.wrap(0)
    this.mesh.frustumCulled=false
    this.add(this.mesh)
    this.sleeve=new T.Mesh(sleeve(side),material)
    this.sleeve.scale.set(1,.85,.85)
    this.sleeve.frustumCulled=false
    this.sleeve.name=side>0?'右袖':'左袖'
    this.wrist=vector();this.elbow=vector()
  }
  wrap(amount){
    this.heel.scale.set(.59+.41*amount,.55+.45*amount,.145+.855*amount)
    this.heel.position.set(-.01*(1-amount),-.003*amount,0)
  }
  dye(skin){
    if(this.skin===skin)return
    this.skin=skin
    personalize(this.mesh.geometry,skin);personalize(this.sleeve.geometry,skin)
  }
  // One transform per segment. A bone's origin is its proximal joint,
  // leaving the tip available for contact tests and prop attachments.
  segment(digit,i,from,to){
    const b=digit.bones[i]
    direction.subVectors(to,from)
    const length=max(.0001,direction.length())
    b.position.copy(from)
    b.quaternion.setFromUnitVectors(X,direction.multiplyScalar(1/length))
    b.scale.x=length*1000/digit.lengths[i]
  }
  // Blend joint rotations rather than interpolating two fingertip
  // positions through the palm. Rebuild the chain at its authored length.
  remember(){
    for(let i=1;i<this.bones.length;i++){
      this.saved[i].copy(this.bones[i].quaternion)
      this.lengths[i]=this.bones[i].scale.x
    }
  }
  blend(t){
    if(t>=1)return
    let j=0
    for(const d of this.digits){
      start.copy(d.root)
      for(let i=0;i<3;i++){
        const b=d.bones[i]
        b.position.copy(start)
        b.quaternion.slerp(this.saved[++j],1-t)
        b.scale.x=mix(this.lengths[j],b.scale.x,t)
        start.add(temp.set(d.lengths[i]*.001*b.scale.x,0,0).applyQuaternion(b.quaternion))
      }
      d.tip.copy(start)
    }
  }
  flex(shape,next=shape,weight=0,release=0){
    const s=this.side,a=SHAPES[shape],b=SHAPES[next],thumbA=THUMBS[shape],thumbB=THUMBS[next]
    this.pose=shape
    for(let i=0;i<5;i++){
      const f=this.digits[i],open=clamp(release*1.4-.1*i)
      start.copy(f.root)
      if(i===4){
        for(let j=0;j<3;j++){
          const u=thumbA[j],v=thumbB[j],o=THUMBS.open[j]
          joint.set(mix(mix(u[0],v[0],weight),o[0],open),mix(mix(u[1],v[1],weight),o[1],open),s*mix(mix(u[2],v[2],weight),o[2],open)).multiplyScalar(.001)
          this.segment(f,j,start,joint);start.copy(joint)
        }
      }else{
        const u=a[i],v=b[i],o=SHAPES.open[i]
        const spread=mix(mix(u[3],v[3],weight),o[3],open)*RAD
        for(let j=0;j<3;j++){
          const angle=mix(mix(u[j],v[j],weight),o[j],open)*RAD,l=f.lengths[j]*.001
          joint.set(cos(angle)*cos(spread)*l,sin(spread)*l,-s*sin(angle)*cos(spread)*l).add(start)
          this.segment(f,j,start,joint);start.copy(joint)
        }
      }
      f.tip.copy(start)
    }
  }
  // A two-link solve after the distal pad is oriented against a button,
  // trigger or split ring. Target and terminal direction use the same
  // camera coordinates as the glove. No gun-space transform is assumed.
  touch(index,target,terminal,pole,amount=1){
    const f=this.digits[index],len=f.lengths
    qa.copy(this.quaternion).invert()
    end.copy(target).sub(this.position).applyQuaternion(qa)
    axis.copy(terminal).applyQuaternion(qa).normalize()
    joint.copy(end).addScaledVector(axis,-len[2]*.001)
    direction.subVectors(joint,f.root)
    const n=direction.length()
    if(n<.0001)return
    direction.multiplyScalar(1/n)
    const a=len[0]*.001,b=len[1]*.001,d=max(abs(a-b)+.0001,min(a+b-.00005,n))
    const x=(a*a-b*b+d*d)/(2*d)
    bend.copy(pole).applyQuaternion(qa)
    bend.addScaledVector(direction,-bend.dot(direction)).normalize()
    start.copy(f.root).addScaledVector(direction,x).addScaledVector(bend,sqrt(max(0,a*a-x*x)))
    joint.copy(f.root).addScaledVector(direction,d)
    end.copy(joint).addScaledVector(axis,len[2]*.001)
    if(amount<1){
      start.lerp(f.bones[1].position,1-amount)
      joint.lerp(f.bones[2].position,1-amount)
      end.lerp(f.tip,1-amount)
    }
    this.segment(f,0,f.root,start);this.segment(f,1,start,joint);this.segment(f,2,joint,end)
    f.tip.copy(end)
  }
  tip(index,out){
    return out.copy(this.digits[index].tip).applyQuaternion(this.quaternion).add(this.position)
  }
  // The shoulders are on the torso, independent of recoil. Solve a bent
  // elbow with a downward pole; the glove and cuff meet at one anchor.
  sleevePose(narrow,crouch=0){
    const s=this.side
    this.wrist.set(-.044,-.003,0).applyQuaternion(this.quaternion).add(this.position)
    start.set(s*(narrow?.157:.223),-.232+.024*crouch,s===-1?-.111:-.026)
    direction.subVectors(this.wrist,start)
    const d=max(.04,direction.length())
    direction.normalize()
    const upper=.357,fore=.324,r=min(upper+fore-.004,max(.06,d))
    // A rifle turns the leading shoulder forward. Advance that shoulder
    // at full reach rather than stretching the elbow-to-cuff length.
    if(d>r)start.addScaledVector(direction,d-r)
    bend.set(s*.62,-1,.17)
    bend.addScaledVector(direction,-direction.dot(bend)).normalize()
    const x=(upper*upper-fore*fore+r*r)/(2*r)
    this.elbow.copy(start).addScaledVector(direction,x).addScaledVector(bend,sqrt(max(.001,upper*upper-x*x)))
    direction.subVectors(this.wrist,this.elbow).normalize()
    normal.set(0,0,s).applyQuaternion(this.quaternion)
    temp.set(0,1,0);normal.addScaledVector(temp,.33)
    normal.addScaledVector(direction,-normal.dot(direction))
    if(normal.lengthSq()<1e-5)normal.set(s,0,0)
    normal.normalize()
    sideward.crossVectors(normal,direction).normalize()
    normal.crossVectors(direction,sideward).normalize()
    this.sleeve.position.copy(this.wrist)
    this.sleeve.quaternion.setFromRotationMatrix(basis.makeBasis(direction,sideward,normal))
    this.sleeve.visible=this.visible
  }
  dispose(){
    this.sleeve.geometry.dispose();this.mesh.geometry.dispose()
    this.mesh.skeleton.dispose();this.mesh.dispose()
  }
}
