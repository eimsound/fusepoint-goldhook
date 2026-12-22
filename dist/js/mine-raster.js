// Orthographic mesh baker for the shaft. Rasterize once, including on mobile
// without WebGL. Every opaque fragment has a depth, normal and material, so
// the same mesh can be lit from different angles without external sprites.
const {max,min,sqrt,abs,floor,ceil}=Math
export const STEEL=1,PAINT=2,LAMP=3,SHALE=4,AU=5,CRYSTAL=6,PT=7,GLASS=8
const clamp=x=>max(0,min(1,x))
const shine=x=>{x=clamp(x);x*=x;x*=x;x*=x;return x*x}
function mixHash(n){
  n=Math.imul(n^n>>>16,0x7feb352d)
  n=Math.imul(n^n>>>15,0x846ca68b)
  return ((n^n>>>16)>>>0)/4294967296
}

// Project +Z toward the lens. Model coordinates have +Y up.
function geometry(model,w,h,scale){
  const pos=model.array,n=w*h
  const depth=new Float32Array(n).fill(-999),nx=new Float32Array(n),ny=new Float32Array(n),nz=new Float32Array(n)
  const rgb=new Uint8ClampedArray(4*n)
  for(let i=0;i<pos.length;i+=30){
    const x0=w*.5+scale*pos[i],y0=h*.5-scale*pos[i+1]
    const ax=scale*(pos[i+10]-pos[i]),ay=scale*(pos[i+1]-pos[i+11])
    const bx=scale*(pos[i+20]-pos[i]),by=scale*(pos[i+1]-pos[i+21])
    const det=ax*by-bx*ay
    if(abs(det)<1e-7)continue
    const x1=max(0,ceil(x0+min(0,ax,bx)-.5)),y1=max(0,ceil(y0+min(0,ay,by)-.5))
    const x2=min(w-1,floor(x0+max(0,ax,bx)-.5)),y2=min(h-1,floor(y0+max(0,ay,by)-.5))
    const dir=det<0?1:-1
    for(let y=y1;y<=y2;y++)for(let x=x1;x<=x2;x++){
      const rx=x+.5-x0,ry=y+.5-y0
      const a=(rx*by-ry*bx)/det,b=(ry*ax-rx*ay)/det,c=1-a-b
      if(a<-.00001||b<-.00001||c<-.00001)continue
      const index=x+y*w
      const z=pos[i+2]*c+pos[i+12]*a+pos[i+22]*b
      if(z<=depth[index])continue
      depth[index]=z
      nx[index]=dir*(pos[i+3]*c+pos[i+13]*a+pos[i+23]*b)
      ny[index]=dir*(pos[i+4]*c+pos[i+14]*a+pos[i+24]*b)
      nz[index]=dir*(pos[i+5]*c+pos[i+15]*a+pos[i+25]*b)
      for(let k=0;k<3;k++)rgb[index*4+k]=255*pos[i+6+k]
      rgb[index*4+3]=pos[i+9]
    }
  }
  return {depth,nx,ny,nz,rgb}
}

function illuminate(image,buffer,scale,light){
  const {data:out,width:w,height:h}=image
  const {depth,nx,ny,nz,rgb}=buffer
  const d=max(1,Math.round(scale*1.8)),f=max(1,Math.round(scale*4))
  const around=[d,-d,d*w,-d*w,f*(1+w),f*(-1-w),f*(1-w),f*(w-1)]
  for(let i=0;i<depth.length;i++){
    const j=i*4,z=depth[i]
    if(z===-999)continue
    const type=rgb[j+3],x=i%w,y=floor(i/w)
    const salt=mixHash(i+347),grain=mixHash(i+85935),slag=mixHash((x>>2)+(y>>2)*w)
    const rock=type===SHALE,metal=type===AU||type===PT,ruby=type===CRYSTAL
    const fleck=metal?.29:rock?.36:ruby?.12:.055
    let a=nx[i]+(salt-.5)*fleck,b=ny[i]+(grain-.5)*fleck,c=abs(nz[i])
    const length=sqrt(a*a+b*b+c*c)||1
    a/=length;b/=length;c/=length
    // Local occlusion in seams and a contact shadow cast into the shaft.
    let occlusion=0
    for(const step of around){
      const dz=depth[i+step]-z
      if(dz>.4)occlusion+=min(1,dz*.21)
    }
    const shadow=depth[i-d-f*w]>z+3||depth[i-f-f*w*2]>z+7
    const ao=max(.28,1-occlusion*.087)*(shadow?.78:1)
    const lx=a*light
    const key=max(0,-.46*lx+.76*b+.465*c),fill=max(0,.74*lx+.44*b+.27*c)
    const rim=1-c,edge=rim*rim,lamp=max(0,-.35*lx-.8*b+.45*c)
    // Reflection of a cool overhead strip, an amber work lamp and the
    // hard horizon of the gallery floor in wet metal.
    const rx=2*c*lx,ry=2*c*b,rz=2*c*c-1
    const panel=clamp(3.9-abs(ry-.47+rx*.35)*18-abs(rx+.45)*2.6+rz*.3)
    const skylight=clamp((ry-.12)*3)*(.54+.46*ry)
    const warm=shine(-.66*rx-.46*ry+.59*rz)
    const right=shine(.88*rx+.04*ry+.47*rz)
    const glint=shine(-.32*rx+.69*ry+.65*rz)
    const speck=shine(max(panel*.995,salt)*(.76+.25*grain))
    let r=rgb[j],g=rgb[j+1],bl=rgb[j+2]
    let diffuse=.24+.73*key+.28*fill+.11*lamp
    let glossy=.39*panel+.81*glint+.14*skylight+.24*edge
    let cold=right*.75+edge*.12,heat=warm*.83
    if(metal){
      diffuse=.27+key*.7+fill*.27+skylight*.47+panel*.58+lamp*.14+(slag-.5)*.26
      glossy=glint*1.34+panel*.24+speck*.23+edge*.22
      cold=right*1.47+edge*.2
      heat=warm*1.32+min(1,abs(rx+.14))*max(0,-ry)*.17
      if(type===PT){cold+=skylight*.09;glossy*=.65;cold*=.62;heat*=.64}
    }else if(ruby){
      diffuse=.39+fill*.33+key*.59+edge*.97+max(0,-ry)*.25
      glossy=panel*.25+glint*1.05+edge*.21
      heat=warm*.68+.09*fill
      cold=right*.54
      g*=.92;bl*=.89
    }else if(rock){
      diffuse=.43+key*.78+fill*.33+(slag-.5)*.42+(grain-.5)*.35
      glossy=.055*panel+.43*glint+.03*skylight+edge*.096
      cold=right*.35+edge*.13
      heat=warm*.27
    }else if(type===PAINT){
      diffuse=.53+key*.66+fill*.27+lamp*.09
      glossy=panel*.07+glint*.34+edge*.24
      cold*=.43;heat*=.41
      if(salt>.80&&slag<.49){r=76;g=67;bl=58}
    }else if(type===GLASS){
      diffuse=.42+key*.4;glossy*=1.43
    }
    const wear=1+(grain-.5)*(type===STEEL?.31:.13)
    const p=ao*wear
    if(type===LAMP){
      out[j]=r;out[j+1]=g;out[j+2]=bl
    }else{
      out[j]=(r*diffuse+glossy*228+cold*106+heat*255)*p
      out[j+1]=(g*diffuse+glossy*243+cold*189+heat*149)*p
      out[j+2]=(bl*diffuse+glossy*255+cold*255+heat*63)*p
    }
    out[j+3]=255
  }
}
export function bake(model,width,height,scale=2,light=1){
  const canvas=document.createElement('canvas')
  const w=canvas.width=Math.ceil(width*scale),h=canvas.height=Math.ceil(height*scale)
  const c=canvas.getContext('2d'),image=c.createImageData(w,h)
  illuminate(image,geometry(model,w,h,scale),scale,light)
  c.putImageData(image,0,0)
  return {canvas,width,height}
}
