// Triangle collision for the imported maps: bullets are rays, bodies are boxes.
// Everything here is in metres with Y up. No rendering dependencies.
export const PLAYER=1,BULLET=2,GRENADE=4,SIGHT=8
export const FLOOR=.7
// A swept box stops this far off a surface, so the next sweep never starts in it.
const SKIN=.002
const LEAF=6,{abs,min,max,sqrt}=Math
const stack=new Int32Array(128)

export class Solid{
  // tri holds nine floats per face, mask the channels each face stops, mat its
  // surface and part the pane or panel it belongs to. Part 0 cannot break.
  constructor(tri,mask,mat=null,part=null){
    const n=mask.length
    this.gone=null;this.extra=null;this.back=false;this.stuff=this.piece=0
    this.count=n;this.t=1;this.nx=this.ny=this.nz=0;this.stuck=false;this.face=-1
    const order=new Uint32Array(n),mid=new Float32Array(n*3)
    for(let i=0;i<n;i++){
      order[i]=i
      for(let a=0;a<3;a++){
        const x=tri[i*9+a],y=tri[i*9+3+a],z=tri[i*9+6+a]
        mid[i*3+a]=(min(x,y,z)+max(x,y,z))*.5
      }
    }
    const box=[],link=[]
    const build=(from,to)=>{
      const id=link.length/2
      link.push(0,0)
      const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity],a=lo.slice(),b=hi.slice()
      for(let i=from;i<to;i++){
        const k=order[i]
        for(let c=0;c<3;c++){
          for(let v=0;v<9;v+=3){const q=tri[k*9+v+c];if(q<lo[c])lo[c]=q;if(q>hi[c])hi[c]=q}
          const m=mid[k*3+c];if(m<a[c])a[c]=m;if(m>b[c])b[c]=m
        }
      }
      box.push(...lo,...hi)
      if(to-from<=LEAF){link[id*2]=-from-1;link[id*2+1]=to-from;return id}
      let axis=0
      for(let c=1;c<3;c++)if(b[c]-a[c]>b[axis]-a[axis])axis=c
      const cut=(a[axis]+b[axis])*.5
      let i=from,j=to-1
      while(i<=j){
        if(mid[order[i]*3+axis]<cut)i++
        else{const q=order[i];order[i]=order[j];order[j--]=q}
      }
      if(i===from||i===to)i=(from+to)>>1
      link[id*2]=build(from,i);link[id*2+1]=build(i,to)
      return id
    }
    if(n)build(0,n)
    this.order=order
    this.box=new Float32Array(box);this.link=new Int32Array(link)
    this.tri=new Float32Array(n*9);this.mask=new Uint8Array(n);this.mat=new Uint8Array(n);this.part=new Uint8Array(n)
    for(let i=0;i<n;i++){
      const k=order[i];this.mask[i]=mask[k];if(mat)this.mat[i]=mat[k];if(part)this.part[i]=part[k]
      for(let c=0;c<9;c++)this.tri[i*9+c]=tri[k*9+c]
    }
    // Grow the node boxes past float rounding once instead of testing with slack.
    for(let i=0;i<this.box.length;i+=6)for(let c=0;c<3;c++){this.box[i+c]-=1e-4;this.box[i+3+c]+=1e-4}
  }
  // Distance to the first face on a unit ray, or limit when nothing is there.
  ray(ox,oy,oz,dx,dy,dz,limit,channel=BULLET){
    const {box,link,tri,mask,part,gone,extra}=this,ix=1/dx,iy=1/dy,iz=1/dz
    let best=limit,face=-1,top=0
    if(this.count)stack[top++]=0
    while(top){
      const id=stack[--top],b=id*6
      let near=0,far=best
      if(dx){const p=(box[b]-ox)*ix,q=(box[b+3]-ox)*ix;near=max(near,min(p,q));far=min(far,max(p,q))}else if(ox<box[b]||ox>box[b+3])continue
      if(dy){const p=(box[b+1]-oy)*iy,q=(box[b+4]-oy)*iy;near=max(near,min(p,q));far=min(far,max(p,q))}else if(oy<box[b+1]||oy>box[b+4])continue
      if(dz){const p=(box[b+2]-oz)*iz,q=(box[b+5]-oz)*iz;near=max(near,min(p,q));far=min(far,max(p,q))}else if(oz<box[b+2]||oz>box[b+5])continue
      if(near>far)continue
      const l=link[id*2],r=link[id*2+1]
      if(l>=0){
        // Visit the nearer child first. Node order follows the split axis.
        const c=l*6,d=r*6
        const s=(box[c]+box[c+3]-box[d]-box[d+3])*dx+(box[c+1]+box[c+4]-box[d+1]-box[d+4])*dy+(box[c+2]+box[c+5]-box[d+2]-box[d+5])*dz
        if(s<0){stack[top++]=r;stack[top++]=l}else{stack[top++]=l;stack[top++]=r}
        continue
      }
      for(let i=-l-1,end=i+r;i<end;i++){
        if(!(mask[i]&channel)||gone!==null&&gone[part[i]])continue
        const k=i*9,ax=tri[k],ay=tri[k+1],az=tri[k+2]
        const ux=tri[k+3]-ax,uy=tri[k+4]-ay,uz=tri[k+5]-az,vx=tri[k+6]-ax,vy=tri[k+7]-ay,vz=tri[k+8]-az
        const px=dy*vz-dz*vy,py=dz*vx-dx*vz,pz=dx*vy-dy*vx,det=ux*px+uy*py+uz*pz
        if(abs(det)<1e-12)continue
        const inv=1/det,tx=ox-ax,ty=oy-ay,tz=oz-az,u=(tx*px+ty*py+tz*pz)*inv
        if(u<-1e-6||u>1.000001)continue
        const qx=ty*uz-tz*uy,qy=tz*ux-tx*uz,qz=tx*uy-ty*ux,v=(dx*qx+dy*qy+dz*qz)*inv
        if(v<-1e-6||u+v>1.000001)continue
        const d=(vx*qx+vy*qy+vz*qz)*inv
        if(d>1e-6&&d<best){best=d;face=i}
      }
    }
    this.face=face;this.piece=0
    if(face>=0){
      const k=face*9,ax=tri[k],ay=tri[k+1],az=tri[k+2]
      const ux=tri[k+3]-ax,uy=tri[k+4]-ay,uz=tri[k+5]-az,vx=tri[k+6]-ax,vy=tri[k+7]-ay,vz=tri[k+8]-az
      let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx
      this.back=nx*dx+ny*dy+nz*dz>0
      const s=(this.back?-1:1)/(sqrt(nx*nx+ny*ny+nz*nz)||1)
      this.nx=nx*s;this.ny=ny*s;this.nz=nz*s;this.stuff=this.mat[face];this.piece=part[face]
    }
    // Doors are little solids of their own that swing with the match.
    if(extra!==null)for(const e of extra){
      const d=e.ray(ox,oy,oz,dx,dy,dz,best,channel)
      if(e.face>=0){best=d;this.face=this.count;this.nx=e.nx;this.ny=e.ny;this.nz=e.nz;this.back=e.back;this.stuff=e.stuff;this.piece=0}
    }
    return best
  }
  // Moves a box with its centre at c and half size h along m. Returns the safe
  // fraction of the way and leaves the surface normal in nx, ny, nz.
  sweep(cx,cy,cz,hx,hy,hz,mx,my,mz,channel=PLAYER){
    const {box,link,mask,part,gone,extra}=this,s=SKIN
    const x0=cx-hx+min(0,mx)-s,x1=cx+hx+max(0,mx)+s,y0=cy-hy+min(0,my)-s,y1=cy+hy+max(0,my)+s,z0=cz-hz+min(0,mz)-s,z1=cz+hz+max(0,mz)+s
    let top=0
    this.t=1;this.stuck=false;this.face=-1
    if(this.count)stack[top++]=0
    while(top){
      const id=stack[--top],b=id*6
      if(box[b]>x1||box[b+3]<x0||box[b+1]>y1||box[b+4]<y0||box[b+2]>z1||box[b+5]<z0)continue
      const l=link[id*2],r=link[id*2+1]
      if(l>=0){stack[top++]=l;stack[top++]=r;continue}
      for(let i=-l-1,end=i+r;i<end;i++)if(mask[i]&channel&&(gone===null||!gone[part[i]]))this.touch(i,cx,cy,cz,hx,hy,hz,mx,my,mz)
    }
    if(this.face>=0){
      const into=abs(this.nx*mx+this.ny*my+this.nz*mz)
      this.t=max(0,this.t-(into>1e-9?SKIN/into:0))
    }
    if(extra!==null)for(const e of extra){
      const f=e.sweep(cx,cy,cz,hx,hy,hz,mx,my,mz,channel)
      if(e.stuck)this.stuck=true
      if(f<this.t){this.t=f;this.nx=e.nx;this.ny=e.ny;this.nz=e.nz;this.face=this.count}
    }
    return this.t
  }
  // Separating axis test of one face against the moving box.
  touch(i,cx,cy,cz,hx,hy,hz,mx,my,mz){
    const {tri}=this,k=i*9
    const ax=tri[k]-cx,ay=tri[k+1]-cy,az=tri[k+2]-cz,bx=tri[k+3]-cx,by=tri[k+4]-cy,bz=tri[k+5]-cz,dx=tri[k+6]-cx,dy=tri[k+7]-cy,dz=tri[k+8]-cz
    let enter=-Infinity,exit=Infinity,nx=0,ny=0,nz=0
    const ux=bx-ax,uy=by-ay,uz=bz-az,vx=dx-bx,vy=dy-by,vz=dz-bz,wx=ax-dx,wy=ay-dy,wz=az-dz
    for(let a=0;a<13;a++){
      let x=0,y=0,z=0
      if(a===0)x=1
      else if(a===1)y=1
      else if(a===2)z=1
      else if(a===3){x=uy*vz-uz*vy;y=uz*vx-ux*vz;z=ux*vy-uy*vx}
      else{
        const e=(a-4)/3|0,c=(a-4)%3,ex=e===0?ux:e===1?vx:wx,ey=e===0?uy:e===1?vy:wy,ez=e===0?uz:e===1?vz:wz
        if(c===0){y=ez;z=-ey}else if(c===1){x=-ez;z=ex}else{x=ey;y=-ex}
      }
      if(a>2){
        const len=x*x+y*y+z*z
        if(len<1e-12)continue
        const q=1/sqrt(len);x*=q;y*=q;z*=q
      }
      const radius=abs(x)*hx+abs(y)*hy+abs(z)*hz,p=x*ax+y*ay+z*az,q=x*bx+y*by+z*bz,r=x*dx+y*dy+z*dz
      const lo=min(p,q,r)-radius,hi=max(p,q,r)+radius,speed=x*mx+y*my+z*mz
      if(abs(speed)<1e-9){if(lo>=0||hi<=0)return;continue}
      const inv=1/speed,first=speed>0?lo*inv:hi*inv,last=speed>0?hi*inv:lo*inv
      if(first>enter){enter=first;const g=speed>0?-1:1;nx=x*g;ny=y*g;nz=z*g}
      if(last<exit)exit=last
      if(enter>=exit||enter>this.t||exit<=0)return
    }
    // Overlapping before the move: let the body leave, and tell the caller.
    if(enter<0){if(exit>0)this.stuck=true;return}
    if(enter<this.t){this.t=enter;this.nx=nx;this.ny=ny;this.nz=nz;this.face=i}
  }
  // Smallest push that frees an overlapping box, as [x,y,z], or null when clear.
  push(cx,cy,cz,hx,hy,hz,channel=PLAYER){
    const {box,link,mask,tri,part,gone,extra}=this
    let top=0,out=null,deep=0
    if(this.count)stack[top++]=0
    while(top){
      const id=stack[--top],b=id*6
      if(box[b]>cx+hx||box[b+3]<cx-hx||box[b+1]>cy+hy||box[b+4]<cy-hy||box[b+2]>cz+hz||box[b+5]<cz-hz)continue
      const l=link[id*2],r=link[id*2+1]
      if(l>=0){stack[top++]=l;stack[top++]=r;continue}
      face:for(let i=-l-1,end=i+r;i<end;i++){
        if(!(mask[i]&channel)||gone!==null&&gone[part[i]])continue
        const k=i*9,v=[];for(let c=0;c<9;c+=3)v.push([tri[k+c]-cx,tri[k+c+1]-cy,tri[k+c+2]-cz])
        const e=[0,1,2].map(j=>v[(j+1)%3].map((q,c)=>q-v[j][c]))
        const axes=[[1,0,0],[0,1,0],[0,0,1],[e[0][1]*e[1][2]-e[0][2]*e[1][1],e[0][2]*e[1][0]-e[0][0]*e[1][2],e[0][0]*e[1][1]-e[0][1]*e[1][0]]]
        for(const q of e)axes.push([0,q[2],-q[1]],[-q[2],0,q[0]],[q[1],-q[0],0])
        let least=Infinity,way=null
        for(const a of axes){
          const len=Math.hypot(...a);if(len<1e-6)continue
          const x=a[0]/len,y=a[1]/len,z=a[2]/len,radius=abs(x)*hx+abs(y)*hy+abs(z)*hz,p=v.map(q=>q[0]*x+q[1]*y+q[2]*z)
          const up=max(...p)+radius,down=radius-min(...p)
          if(up<=0||down<=0)continue face
          const d=min(up,down);if(d<least-1e-7){least=d;const g=up<down?d:-d;way=[x*g,y*g,z*g]}
        }
        if(way&&least>deep){deep=least;out=way}
      }
    }
    if(extra!==null)for(const e of extra){const p=e.push(cx,cy,cz,hx,hy,hz,channel);if(p&&Math.hypot(...p)>deep){deep=Math.hypot(...p);out=p}}
    return out
  }
  // How thick the thing is that a ray just entered at distance d, or null when
  // it has no far side within reach. Leaves the far surface in far.
  thickness(ox,oy,oz,dx,dy,dz,d,reach){
    let at=d+.001,depth=1
    for(let i=0;i<24;i++){
      const left=d+reach-at;if(left<=0)return null
      const step=this.ray(ox+dx*at,oy+dy*at,oz+dz*at,dx,dy,dz,left,BULLET)
      if(this.face<0)return null
      at+=step;depth+=this.back?-1:1
      if(depth<=0){this.far=this.stuff;return at-d}
      at+=.0005
    }
    return null
  }
}
