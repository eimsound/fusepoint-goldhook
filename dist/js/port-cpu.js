// CPU rendering for browsers without a usable WebGL 2 context. This uses the
// same geometry, poses and first-person camera as the hardware renderer.
import {Model,shipyard,relay} from './port.js'
import {gun,fighter} from './fuse-models.js'
import {W,H,WALLS,SITES,clear} from './fuse-map.js'
import {renderHUD} from './fuse-view.js'

const {sin,cos,tan,atan2,asin,PI,sqrt,hypot,abs,min,max,ceil,floor,round,exp,imul}=Math
const sat=n=>min(1,max(0,n)),near=.5
const smooth=x=>x*x*(3-2*x)
const frac=x=>x-floor(x)
function hash(i,j){
  let v=imul(i,236887691)^imul(j,472882027)
  v=imul(v^(v>>>16),128873327)
  return ((v^(v>>>13))&65535)/65535
}
function noise(x,y){
  const i=floor(x),j=floor(y),a=smooth(x-i),b=smooth(y-j)
  return (1-b)*((1-a)*hash(i,j)+a*hash(i+1,j))+b*((1-a)*hash(i,j+1)+a*hash(i+1,j+1))
}
function offscreen(cv,w,h){
  const doc=cv.ownerDocument||globalThis.document
  const tmp=doc?.createElement?doc.createElement('canvas'):new cv.constructor(w,h)
  tmp.width=w;tmp.height=h
  return tmp
}
let horizon,textures,stencils
function request(cv,image,url,ready){
  const read=image=>{
    try{
      const w=min(2048,image.width),h=round(w*image.height/image.width)
      if(!w||!h)return
      const c=offscreen(cv,w,h).getContext('2d')
      c.drawImage(image,0,0,w,h)
      ready({w,h,rgb:c.getImageData(0,0,w,h).data})
    }catch{/* Some file: origins forbid reading pixels. Procedural shading still works. */}
  }
  if(image)read(image)
  else if(globalThis.Image){
    const img=new Image()
    img.onload=()=>read(img)
    img.src=url
  }
}
function readMaterials(cv){
  if(!horizon)request(cv,globalThis.skyDome,'assets/skydome.jpg',img=>{horizon=img})
  if(!stencils)request(cv,globalThis.stencilAtlas,'assets/stencil.jpg',img=>{stencils=img})
  if(textures)return
  request(cv,globalThis.materialAtlas,'assets/surfaces.jpg',img=>{
    const {rgb,w,h}=img
    if(w!==h||w%2)return
    // Match the average exposure for the four scanned materials.
    const size=w/2
    for(let j=0;j<4;j++){
      const offset=((j&1)*size+(j>>1)*size*w)*4
      let mean=0
      for(let y=0;y<size;y++)for(let i=offset+w*4*y;i<offset+w*4*y+size*4;i+=4)mean+=rgb[i]+rgb[i+1]+rgb[i+2]
      const gain=128*3*size*size/max(1,mean)
      for(let y=0;y<size;y++)for(let i=offset+w*4*y;i<offset+w*4*y+size*4;i+=4){
        rgb[i]*=gain;rgb[i+1]*=gain;rgb[i+2]*=gain
      }
    }
    if(w===1024)textures=rgb
    else{
      const scaled=new Uint8ClampedArray(1024*1024*4)
      const source=new Uint32Array(rgb.buffer,rgb.byteOffset,rgb.length/4),dest=new Uint32Array(scaled.buffer)
      for(let y=0;y<1024;y++)for(let x=0;x<1024;x++)dest[y*1024+x]=source[floor(y*w/1024)*w+floor(x*w/1024)]
      textures=scaled
    }
  })
}

// The static diffuse occlusion, lane paint and puddle coverage form a single
// reusable atlas. Alpha stores reflectivity, never transparency.
let pavement
function surface(){
  if(pavement)return pavement
  const map=new Uint8ClampedArray(W*H*4)
  for(let z=0,i=0;z<H;z++){
    const lane=abs(z-360),band=abs(lane-50)<2||lane===45
    for(let x=0;x<W;x++,i+=4){
      const n=hash(x,z),grit=.82+.36*n
      const wet=smooth(sat((noise(x*.033,z*.033)+noise(x*.16,z*.16)*.17-.25)*1.87))
      const seam=(x+59)%78===0||(z+37)%51===0
      let r=41,g=48,b=51
      if(band||abs(lane-37)<5&&(x+z)%20>9){
        const used=.54+.4*n
        r=204*used;g=140*used;b=54*used
      }else if(abs(lane-86)<5&&x%4<2){
        r=9;g=20;b=26
      }
      const shade=grit*(seam?.58:1)*(1-wet*.22)
      r*=shade;g*=shade;b*=shade
      if(abs(x-850)<116&&abs(lane-205)<116){
        const d=sqrt((x-850)**2+(lane-205)**2)
        const light=(d<78?.10:0)+.18*exp(-abs(d-78)*.095)+(abs(d-78)<1.7?.95:abs(d-71)<.63?.6:0)
        r+=(z<360?226:210)*light;g+=(z<360?154:203)*light;b+=(z<360?65:185)*light
      }
      map[i]=r;map[i+1]=g;map[i+2]=b;map[i+3]=70+182*wet
    }
  }
  // Bake the contact shadow and a broader, offset cast shadow under cover.
  for(const w of WALLS){
    for(let z=max(0,w.y-72);z<min(H,w.y+w.h+36);z++){
      for(let x=max(0,w.x-87);x<min(W,w.x+w.w+36);x++){
        const wall=max(w.x-x,x-w.x-w.w,w.y-z,z-w.y-w.h)
        const cast=max(w.x-40-x,x-w.x-w.w+40,w.y-z+12,z-w.y-w.h-12)
        const ao=(.36+.64*smooth(sat(wall/32)))*(.66+.34*smooth(sat(cast/39)))
        const k=(x+z*W)*4
        map[k]*=ao;map[k+1]*=ao;map[k+2]*=ao;map[k+3]*=ao
      }
    }
  }
  pavement=map
  return map
}

class Frame {
  constructor(w,h){
    this.w=w;this.h=h
    this.depth=new Float32Array(w*h)
    this.face=new Int32Array(w*h)
    this.rgb=new Uint8ClampedArray(w*h*4)
    this.clipIn=new Float64Array(9)
    this.clipOut=new Float64Array(12)
  }
  camera(x,y,z,angle,pitch,f){
    this.x=x;this.y=y;this.z=z;this.f=f
    this.c=cos(angle);this.s=sin(angle);this.a=cos(pitch);this.b=sin(pitch)
    this.depth.fill(0);this.face.fill(-1)
  }
  // Attribute reconstruction uses reciprocal depth, which interpolates
  // linearly on screen. Fragments are shaded only once after visibility.
  scan(id,x0,y0,q0,x1,y1,q1,x2,y2,q2){
    const w=this.w,h=this.h
    if(max(x0,x1,x2)<0||min(x0,x1,x2)>=w||max(y0,y1,y2)<0||min(y0,y1,y2)>=h)return
    const dx1=x1-x0,dy1=y1-y0,dx2=x2-x0,dy2=y2-y0
    const det=dx1*dy2-dx2*dy1
    if(det>=-.005)return
    const dq1=q1-q0,dq2=q2-q0
    const ax=(dq1*dy2-dq2*dy1)/det,ay=(dx1*dq2-dx2*dq1)/det
    const start=q0+ax*(.5-x0)+ay*(.5-y0)
    let t
    if(y0>y1){t=y0;y0=y1;y1=t;t=x0;x0=x1;x1=t}
    if(y1>y2){t=y1;y1=y2;y2=t;t=x1;x1=x2;x2=t}
    if(y0>y1){t=y0;y0=y1;y1=t;t=x0;x0=x1;x1=t}
    const ab=(x1-x0)/(y1-y0||1),bc=(x2-x1)/(y2-y1||1),ac=(x2-x0)/(y2-y0||1)
    const first=max(0,ceil(y0-.5)),end=min(h,ceil(y2-.5))
    const depth=this.depth,face=this.face
    for(let y=first;y<end;y++){
      const u=y+.5
      const i=x0+ac*(u-y0),j=u<y1?x0+ab*(u-y0):x1+bc*(u-y1)
      const left=max(0,ceil(min(i,j)-.5)),right=min(w,ceil(max(i,j)-.5))
      let q=start+y*ay+left*ax
      for(let k=y*w+left,stop=y*w+right;k<stop;k++,q+=ax){
        if(q>depth[k]){depth[k]=q;face[k]=id}
      }
    }
  }
  // Clip triangles crossing the near plane in camera space, before division.
  clip(id,x0,y0,d0,x1,y1,d1,x2,y2,d2,f,bias){
    const src=this.clipIn,out=this.clipOut
    src[0]=x0;src[1]=y0;src[2]=d0;src[3]=x1;src[4]=y1;src[5]=d1;src[6]=x2;src[7]=y2;src[8]=d2
    let j=0
    for(let a=6,i=0;i<9;a=i,i+=3){
      const da=src[a+2],db=src[i+2]
      if((da<near)!==(db<near)){
        const t=(near-da)/(db-da)
        out[j++]=this.w*.5+f*(src[a]+(src[i]-src[a])*t)/near
        out[j++]=this.h*.5+f*(src[a+1]+(src[i+1]-src[a+1])*t)/near
        out[j++]=bias+1/near
      }
      if(db>=near){
        out[j++]=this.w*.5+f*src[i]/db;out[j++]=this.h*.5+f*src[i+1]/db;out[j++]=bias+1/db
      }
    }
    for(let i=3;i<j-3;i+=3)this.scan(id,out[0],out[1],out[2],out[i],out[i+1],out[i+2],out[i+3],out[i+4],out[i+5])
  }
  mesh(m,base=0,first=0,gunF=0){
    const d=m.data,w=this.w*.5,h=this.h*.5,held=gunF>0
    const c=held?1:this.c,s=held?0:this.s,a=held?1:this.a,b=held?0:this.b
    const X=held?0:this.x,Y=held?0:this.y,Z=held?0:this.z,f=gunF||this.f,bias=held?4:0
    for(let i=first;i<m.n;i+=30){
      const v0=d[i]-X,u0=d[i+1]-Y,t0=d[i+2]-Z
      const v1=d[i+10]-X,u1=d[i+11]-Y,t1=d[i+12]-Z
      const v2=d[i+20]-X,u2=d[i+21]-Y,t2=d[i+22]-Z
      const r0=c*v0+s*t0,r1=c*v1+s*t1,r2=c*v2+s*t2
      const z0=a*r0+b*u0,z1=a*r1+b*u1,z2=a*r2+b*u2
      if(max(z0,z1,z2)<near)continue
      const x0=c*t0-s*v0,x1=c*t1-s*v1,x2=c*t2-s*v2
      const y0=b*r0-a*u0,y1=b*r1-a*u1,y2=b*r2-a*u2
      if(min(z0,z1,z2)<near){
        this.clip(base+i,x0,y0,z0,x1,y1,z1,x2,y2,z2,f,bias)
        continue
      }
      const q0=1/z0,q1=1/z1,q2=1/z2
      this.scan(base+i,w+x0*f*q0,h+y0*f*q0,q0+bias,w+x1*f*q1,h+y1*f*q1,q1+bias,w+x2*f*q2,h+y2*f*q2,q2+bias)
    }
  }
}

const haze=new Float32Array(4096)
for(let i=0;i<haze.length;i++)haze[i]=1-exp(-.00054*i-.00000027*i*i)
const paint=new Float32Array(256)
for(let i=0;i<256;i++)paint[i]=.29+.71*i/128

function shade(view,frame,mirror,gunId,gunF,flash){
  const {w,h,face,depth,rgb,x:X,y:Y,z:Z,f,c:C,s:S,a:A,b:B}=frame
  const scene=view.city.data,split=view.city.n,actors=view.m.data,ground=view.map,feet=view.feet
  const atlas=textures,sky=horizon,heldF=1/(gunF||1),plane=1/f,main=!!mirror
  const mx=main?mirror.w/w:0,my=main?mirror.h/h:0,reflection=mirror?.rgb
  const flicker=(view.now*17)|0
  for(let y=0,cell=0;y<h;y++){
    const v=(h*.5-y-.5)*plane,dir=A-B*v,up=A*v+B
    const planeD=main&&up<0?-Y/up:Infinity
    const vignette=main?1.044-.53*(y/h-.5)**2:1
    const gv=(h*.5-y-.5)*heldF
    const offset=(h-1-y)*my
    for(let x=0;x<w;x++,cell++){
      let id=face[cell]
      const held=id>=gunId,at=cell*4
      const u=(x+.5-w*.5)*plane
      const dx=held?1:C*dir-S*u,dy=held?gv:up,dz=held?(x+.5-w*.5)*heldF:S*dir+C*u
      const d=1/(depth[cell]-(held?4:0)),norm=sqrt(dx*dx+dy*dy+dz*dz)
      let fog=0,r,g,b
      if(!held&&planeD<d){
        const wx=X+dx*planeD,wz=Z+dz*planeD
        const ix=max(0,min(W-1,floor(wx))),iz=max(0,min(H-1,floor(wz)))
        const p=(ix+iz*W)*4,wet=ground[p+3]/255
        const grit=hash(floor(wx*2),floor(wz*2))
        const wobble=(1-wet)*3+.65
        const col=max(0,min(mirror.w-1,floor(x*mx+(grit-.5)*wobble)))
        const row=max(0,min(mirror.h-1,floor(offset+(hash(ix,flicker+iz)-.5)*wobble*1.6)))
        const k=(row*mirror.w+col)*4
        const glide=1+dy/norm
        const reflect=(.20+.49*glide*glide*glide)*wet
        const shade=(1-feet[(ix>>1)+(iz>>1)*(W>>1)]/255)
        const grain=.87+.26*grit
        r=ground[p];g=ground[p+1];b=ground[p+2]
        if(atlas){
          const j=((floor(wx*4)&511)+(floor(wz*4)&511)*1024)*4
          r*=paint[atlas[j]];g*=paint[atlas[j+1]];b*=paint[atlas[j+2]]
        }
        const base=(1-reflect)*grain
        r=shade*(base*r+reflection[k]*reflect*.85)
        g=shade*(base*g+reflection[k+1]*reflect*.93)
        b=shade*(base*b+reflection[k+2]*reflect)
        fog=haze[min(4095,floor(planeD*norm))]
      }else if(id===-1){
        if(sky){
          const col=(atan2(dz,dx)/(PI*2)+.5)*sky.w
          const row=(.594-asin(max(-1,min(1,dy/norm)))*.33)*sky.h
          const k=(min(sky.w-1,floor(col))+min(sky.h-1,floor(row))*sky.w)*4
          r=sky.rgb[k];g=sky.rgb[k+1];b=sky.rgb[k+2]
        }else{
          const qx=dx/(abs(dy)+.25),qy=dz/(abs(dy)+.25)
          const cloud=.65*noise(qx*1.6,qy*1.6)+.35*noise(qx*7,qy*7)
          const a=sat(dy/norm),sun=sat((.86*dx+.38*dy+.337*dz)/norm)
          const flame=216*sun**20+141*sun**320
          r=(99-89*a)*cloud+flame;g=(155-129*a)*cloud+.59*flame;b=(207-145*a)*cloud+.21*flame
        }
      }else{
        const arr=id>=split?actors:scene
        if(id>=split)id-=split
        const mat=arr[id+9]
        const wx=(held?0:X)+dx*d,wy=(held?0:Y)+dy*d,wz=(held?0:Z)+dz*d
        let nx=arr[id+3],ny=arr[id+4],nz=arr[id+5]
        let stencil=-1
        if(mat===12||nx!==arr[id+13]||ny!==arr[id+14]||nz!==arr[id+15]||nx!==arr[id+23]||ny!==arr[id+24]||nz!==arr[id+25]){
          // Barycentric coordinates in object space are perspective correct
          // even when part of the triangle was clipped at the near plane.
          const ax=arr[id],ay=arr[id+1],az=arr[id+2]
          const ux=arr[id+10]-ax,uy=arr[id+11]-ay,uz=arr[id+12]-az
          const vx=arr[id+20]-ax,vy=arr[id+21]-ay,vz=arr[id+22]-az
          const rx=wx-ax,ry=wy-ay,rz=wz-az
          const uu=ux*ux+uy*uy+uz*uz,vv=vx*vx+vy*vy+vz*vz,uv=ux*vx+uy*vy+uz*vz
          const ru=rx*ux+ry*uy+rz*uz,rv=rx*vx+ry*vy+rz*vz
          const inv=1/(uu*vv-uv*uv||1)
          const u=(ru*vv-rv*uv)*inv,v=(rv*uu-ru*uv)*inv
          if(mat===12&&stencils){
            const s=arr[id+6],t=arr[id+7]
            const sx=sat(s+u*(arr[id+16]-s)+v*(arr[id+26]-s))
            const sy=sat(t+u*(arr[id+17]-t)+v*(arr[id+27]-t))
            const col=round(sx*(stencils.w-1)),row=round(sy*(stencils.h/4-1)+round(arr[id+8])*stencils.h/4)
            stencil=(row*stencils.w+col)*4
          }
          nx+=(arr[id+13]-nx)*u+(arr[id+23]-nx)*v
          ny+=(arr[id+14]-ny)*u+(arr[id+24]-ny)*v
          nz+=(arr[id+15]-nz)*u+(arr[id+25]-nz)*v
          const length=1/(sqrt(nx*nx+ny*ny+nz*nz)||1)
          nx*=length;ny*=length;nz*=length
        }
        r=255*arr[id+6];g=255*arr[id+7];b=255*arr[id+8]
        if(mat===12){
          if(stencil>=0){
            r=stencils.rgb[stencil];g=stencils.rgb[stencil+1];b=stencils.rgb[stencil+2]
          }else{r=153;g=151;b=143}
        }
        if(mat===2){
          r=1.50*r+19;g=1.50*g+19;b=1.50*b+19
        }else{
          const tx=abs(nx)>.6?wz:wx,ty=abs(ny)>.6?wz:wy
          let rough=.955+.09*hash(floor(tx*3),floor(ty*3))
          if(mat===8){
            const wave=frac(tx/6)
            rough*=.72+.27*smooth(sat(min(wave-.015,.87-wave)*6))
            const slope=(wave<.24?.18:wave>.62&&wave<.84?-.18:0)
            if(abs(nx)>.6)nz+=slope
            else nx+=slope
          }
          if(atlas&&(mat===8||mat===10||mat===11||held&&mat===1)){
            const scale=held?32:mat===10?3:5
            const px=(mat===10?0:512)+(floor(tx*scale)&511)
            const py=(mat===8?0:512)+(floor(-ty*scale)&511)
            const k=(px+py*1024)*4
            const strength=held?.38:.82
            r*=1+strength*(paint[atlas[k]]-1)
            g*=1+strength*(paint[atlas[k+1]]-1)
            b*=1+strength*(paint[atlas[k+2]]-1)
          }
          if(mat===6){
            const stripe=frac((tx+ty)*.086)>.46
            r=stripe?240:22;g=stripe?153:31;b=stripe?35:40
          }
          const bounced=1-sat(-(dx*nx+dy*ny+dz*nz)/norm)
          const edge=bounced*bounced*bounced
          const dot=nx*.882+ny*.406-nz*.238,key=max(0,dot)
          const rim=max(0,-nx*.429+ny*.304-nz*.858)
          const metallic=mat===1||mat===8||mat===11
          const reflection=(dx*.882+dy*.406-dz*.238-2*dot*(dx*nx+dy*ny+dz*nz))/norm
          let spec=sat(reflection)
          spec*=spec;spec*=spec;spec*=spec;spec*=spec
          if(metallic)spec*=spec
          const hot=spec*(metallic?136:47)+flash*max(0,1-d/89)*53
          const ao=held?1:.66+.34*sat(wy/21)
          const cool=rim*(.13+.49*edge)+edge*(metallic?.22:.11)
          const fill=(held?.92:.79)+.32*ny
          r=(r*(.78*fill+key*.84)*rough+cool*79+hot)*ao
          g=(g*(.82*fill+key*.64)*rough+cool*105+hot*.55)*ao
          b=(b*(.86*fill+key*.46)*rough+cool*128+hot*.28)*ao
          if(mat===7){
            const x=tx*.12,y=ty*.081,k=hash(floor(x),floor(y))
            const lit=k>.72&&frac(x)>.2&&frac(y)>.23&&frac(y)<.8
            r=r*.59+(lit?k>.91?207:166:0)
            g=g*.59+(lit?k>.91?138:178:0)
            b=b*.59+(lit?k>.91?61:188:0)
          }
          if(mat===4){r+=11;g+=46;b+=60}
        }
        if(!held)fog=haze[min(4095,floor(d*norm))]*(mat===2?.67:1)
      }
      const film=main?vignette-.52*(x/w-.5)**2:1
      rgb[at]=(r+(141-r)*fog)*film
      rgb[at+1]=(g+(129-g)*fog)*film
      rgb[at+2]=(b+(120-b)*fog)*film
      rgb[at+3]=255
    }
  }
}

function contact(field,p){
  const x=p.x*.5,z=p.y*.5
  const r=(p.giant||1)*10
  // A tight contact patch and a softer penumbra pointing away from the sun.
  for(let v=max(0,floor(z-r));v<min(H/2,z+2*r);v++){
    for(let u=max(0,floor(x-4.5*r));u<min(W/2,x+r*1.5);u++){
      const dx=(x-u)/r,dz=(v-z)/r,along=sat((dx+.27*dz)/4.1)
      const d=sat(1-dx*dx*.48-dz*dz)
      const spread=sat(1-(dx-3.8*along)**2-(dz-1.03*along)**2)
      const i=u+v*(W>>1)
      field[i]=max(field[i],196*d*d,(111-52*along)*spread*spread)
    }
  }
}

export class SoftPort {
  constructor(canvas){
    this.canvas=canvas;this.ctx=canvas.getContext('2d')
    this.city=shipyard();this.m=new Model()
    this.pops=[];this.prev=new Map();this.last=-1
    this.feet=new Uint8Array((W>>1)*(H>>1));this.map=surface()
    this.now=0;this.zoom=0;this.timing=0;this.samples=0;this.scale=1
    readMaterials(canvas)
  }
  fit(w,h,touch){
    const cv=this.canvas
    const dpi=min(globalThis.devicePixelRatio||1,2,2070/max(w,h))
    if(cv.width!==round(w*dpi)||cv.height!==round(h*dpi)){
      cv.width=round(w*dpi);cv.height=round(h*dpi)
    }
    this.ctx.setTransform(dpi,0,0,dpi,0,0)
    const capture=globalThis.portCaptureScale
    const ratio=Number.isFinite(capture)&&capture>0?min(2,capture):min(dpi,sqrt((touch?151200:201600)/(w*h))*this.scale)
    const width=max(8,round(w*ratio)),height=max(8,round(h*ratio))
    if(this.main?.w===width&&this.main.h===height)return
    this.main=new Frame(width,height)
    this.mirror=new Frame(round(width/3),round(height/3))
    this.small=offscreen(cv,width,height)
    this.low=this.small.getContext('2d')
    this.image=this.low.createImageData(width,height)
    this.main.rgb=this.image.data
  }
  effects(s,p){
    const {now,m,main:f}=this
    this.pops=this.pops.filter(q=>now-q.t<.28)
    for(const e of s.events||[]){
      if(e.id<=this.last)continue
      this.last=e.id
      if((e.type==='fire'&&Number.isFinite(e.tx))||e.type==='burst')this.pops.push({t:now,e})
    }
    let kick=0
    for(const {t,e} of this.pops){
      const age=now-t,shot=e.type==='fire'
      if(shot&&age>.17)continue
      const end=shot?[e.tx,e.tz??32,e.ty]:[e.x,21,e.y]
      if(!end.every(Number.isFinite))continue
      const color=e.kind==='arc'?'#ffeccc':'#e7a051'
      if(shot&&age<.11){
        let start=[e.x,29,e.y]
        if(e.pid===p.id&&hypot(e.x-p.x,e.y-p.y)<55){
          const off=1-this.zoom,down=2.7+4*off,z=37*f.a+f.b*down
          start=[f.x+f.c*z-4.6*f.s*off,f.y+f.b*37-f.a*down,f.z+f.s*z+4.6*f.c*off]
          kick=max(kick,(1-age/.11)**2)
        }
        // A hit can terminate at the viewer's eye. Keep tracers out of
        // the foreground so one incoming shot cannot hide the whole view.
        const forward=q=>(q[0]-f.x)*f.a*f.c+(q[1]-f.y)*f.b+(q[2]-f.z)*f.a*f.s
        const from=forward(start),to=forward(end)
        if(max(from,to)>22){
          const t=(22-from)/(to-from||1)
          const cut=(from<22||to<22)?start.map((x,i)=>x+(end[i]-x)*t):null
          m.beam(from<22?cut:start,to<22?cut:end,(.138-age*.64)*(to<22?.34:1),color,2,4)
        }
      }
      for(let j=0;j<(shot?3:13);j++){
        const a=j*2.4+e.id,t=j*1.63,d=age*(shot?66:142)
        const x=end[0]+cos(a)*d,y=end[1]+(sin(t)+.75)*d-216*age**2,z=end[2]+sin(a)*d
        if(hypot(x-f.x,y-f.y,z-f.z)<22)continue
        m.beam([x,y,z],[x+cos(a)*4,y+sin(t)*4,z+sin(a)*4],shot?.21:.49,color,2,3)
      }
    }
    for(const t of s.raid.trails||[])m.beam([t.x,1,t.y],[t.tx,1,t.ty],2+sin(now*15),t.team===p.team?'#dbd6c2':'#d49353',2,5)
    if(s.raid.planted>=0){
      const {x,y}=SITES[s.raid.planted]
      relay(m,x,y,s.raid.fuse,now)
    }
    return kick
  }
  overlay(s,p,players,w,h,f,touch,dt,a,b){
    const c=this.ctx,cam=this.main
    c.save()
    c.lineWidth=.72;c.strokeStyle='rgba(233,232,223,.18)'
    c.beginPath()
    for(let i=0;i<min(310,90+w*.11);i++){
      const y=frac(hash(i,87)+this.now*(.88+hash(i,23)*.86))
      const x=w*frac(hash(i,31)-.103*y),length=4+hash(i,12)*13
      c.moveTo(x,y*h);c.lineTo(x-length*.16,y*h+length)
    }
    c.stroke()
    c.textAlign='center';c.font='bold 12px system-ui';c.shadowColor='black';c.shadowBlur=3
    for(const q of players){
      if(q.id===p.id||q.dead||!clear(p,q))continue
      const x=q.x-p.x,y=49*(q.giant||1)-cam.y,z=q.y-p.y,d=x*cam.c+z*cam.s
      const depth=cam.a*d+cam.b*y
      if(depth<24||depth>590)continue
      const sx=w/2+(z*cam.c-x*cam.s)*f/depth,sy=h/2+(cam.b*d-cam.a*y)*f/depth
      if(sx<0||sx>w||sy<0||sy>h)continue
      const team=q.team===p.team
      c.fillStyle=team?'#ede9d9':'#e8ad61'
      const chestY=cam.b*d-cam.a*(31*(q.giant||1)-cam.y)
      const focus=hypot(sx-w*.5,chestY*f/depth)<min(w*.20,h*.13)
      const left=focus?sx-.5*c.measureText(q.name).width-8:sx
      c.beginPath();c.moveTo(left,sy)
      c.lineTo(left-4,sy-(team?4:8));if(team)c.lineTo(left,sy-8)
      c.lineTo(left+4,sy-(team?4:8));c.closePath();c.fill()
      if(!focus)continue
      c.fillText(q.name,sx,sy)
      c.fillStyle='#11181d';c.fillRect(sx-18,sy+3,36,4)
      c.fillStyle=team?'#e2ddce':'#d79954';c.fillRect(sx-17,sy+4,34*sat(q.hp/q.maxHp),2)
    }
    c.restore()
    renderHUD(c,s,p.id,w,h,a,touch,dt,{pitch:b,f})
  }
  render(s,id,dt=1/60,angle,touch=false,pitch,ads){
    if(!s?.raid||!s.players?.length)return
    const start=performance.now()
    const {canvas:cv,m,city}=this
    const w=cv.clientWidth||globalThis.innerWidth||cv.width,h=cv.clientHeight||globalThis.innerHeight||cv.height
    if(!w||!h)return
    this.fit(w,h,touch)
    const {main,mirror}=this
    dt=max(.001,min(dt,.1));this.now+=dt
    if(this.deal!==s.deal||this.lastT>s.t+.25){
      this.last=-1;this.deal=s.deal;this.pops=[];this.prev.clear();this.zoom=0
    }
    this.lastT=s.t
    const players=s.players.map(q=>{
      const k=this.prev.get(q.id)
      const t=!k||k.dead||q.dead||hypot(k.x-q.x,k.y-q.y)>97||!clear(k,q)?1:1-exp(-dt*(q.id===id?65:35))
      const np={...q}
      if(t<1){np.x=k.x+(q.x-k.x)*t;np.y=k.y+(q.y-k.y)*t}
      this.prev.set(q.id,np);return np
    })
    const p=players.find(q=>q.id===id)||players[0]
    const a=Number.isFinite(angle)?angle:p.angle||0,b=Number.isFinite(pitch)?pitch:p.pitch||0
    this.zoom+=(((ads??p.ads)&&!p.dead&&!p.reload?1:0)-this.zoom)*(1-exp(-dt*20))
    const eye=p.dead?16:32
    const lens=.5*(1+this.zoom*.55)/tan((w<h?80:65)*PI/360)/(p.dashing>0?1.12:1)
    main.camera(p.x,eye,p.y,a,b,main.h*lens)
    mirror.camera(p.x,-eye,p.y,a,-b,mirror.h*lens)
    this.feet.fill(0)
    m.n=0
    for(const q of players){
      if(q.dead)continue
      contact(this.feet,q)
      if(q.id===p.id)continue
      const dx=q.x-p.x,dz=q.y-p.y,d=dx*main.c+dz*main.s
      const reach=45*(q.giant||1)
      if(d< -reach||abs(dz*main.c-dx*main.s)>reach+(max(d,0)+reach)*w/(2*h*lens))continue
      m.push(q.x,0,q.y,q.angle,0,0,q.giant||1)
      fighter(m,q,this.now,q.team!==p.team);m.pop()
    }
    const kick=this.effects(s,p)
    if(b<atan2(.5,lens)){
      mirror.mesh(city);mirror.mesh(m,city.n)
      shade(this,mirror,null,Infinity,0,0)
    }
    main.mesh(city);main.mesh(m,city.n)
    const first=m.n,gunF=main.h*.5*min(.5+min(w/h,1)*1.07,1.57)
    gun(m,p,this.now,this.zoom,kick)
    main.mesh(m,city.n,first,gunF)
    shade(this,main,mirror,first+city.n,gunF,kick)
    this.low.putImageData(this.image,0,0)
    this.ctx.drawImage(this.small,0,0,w,h)
    this.overlay(s,p,players,w,h,h*lens,touch,dt,a,b)
    // Vary the raster resolution independently of the full-size HUD.
    this.timing+=performance.now()-start
    if(++this.samples>=24){
      const ms=this.timing/this.samples
      if(ms>29)this.scale=max(.55,this.scale*.85)
      else if(ms<17)this.scale=min(1.48,this.scale*1.12)
      this.timing=this.samples=0
    }
  }
}
