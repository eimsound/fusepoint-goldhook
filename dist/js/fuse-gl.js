import {Model,shipyard,relay} from './port.js'
import {vertex,fragment} from './port-shaders.js'
import {fighter,gun} from './fuse-models.js'
import {WALLS,SITES,clear} from './fuse-map.js'
import {renderHUD} from './fuse-view.js'
const {min,max,sin,cos,round,tan,PI,hypot,exp}=Math
const basis=(a,b)=>[-sin(a),0,cos(a),-cos(a)*sin(b),cos(b),-sin(a)*sin(b),cos(a)*cos(b),sin(b),sin(a)*cos(b)]
function program(g){
  const p=g.createProgram()
  for(const [kind,src] of [[g.VERTEX_SHADER,vertex],[g.FRAGMENT_SHADER,fragment]]){
    const sh=g.createShader(kind)
    g.shaderSource(sh,src);g.compileShader(sh)
    if(!g.getShaderParameter(sh,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(sh))
    g.attachShader(p,sh);g.deleteShader(sh)
  }
  g.linkProgram(p)
  if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p))
  g.useProgram(p)
  const u={}
  for(const name of ['basis','eye','focal','flip','pass','clockT','flash','size','puddle','dome','surfaces','sunDepth','stencils','worldView','viewModel','walls[0]','players[0]'])u[name]=g.getUniformLocation(p,name)
  g.uniform4fv(u['walls[0]'],WALLS.flatMap(b=>[b.x+b.w*.5,b.y+b.h*.5,b.w*.5,b.h*.5]))
  g.uniform1i(u.puddle,0)
  g.uniform1i(u.dome,1);g.uniform1i(u.surfaces,2);g.uniform1i(u.sunDepth,3);g.uniform1i(u.stencils,4)
  return u
}
function batch(g,mesh){
  const vao=g.createVertexArray(),buf=g.createBuffer()
  g.bindVertexArray(vao);g.bindBuffer(g.ARRAY_BUFFER,buf)
  for(let i=0;i<4;i++){
    g.vertexAttribPointer(i,i===3?1:3,g.FLOAT,false,40,12*i);g.enableVertexAttribArray(i)
  }
  if(mesh)g.bufferData(g.ARRAY_BUFFER,mesh.array,g.STATIC_DRAW)
  let count=mesh?mesh.n/10:0
  return {set(m){g.bindBuffer(g.ARRAY_BUFFER,buf);g.bufferData(g.ARRAY_BUFFER,m.array,g.DYNAMIC_DRAW);count=m.n/10},
    draw(){g.bindVertexArray(vao);if(count)g.drawArrays(g.TRIANGLES,0,count)}}
}
function target(g,w,h){
  const fb=g.createFramebuffer(),tex=g.createTexture(),z=g.createRenderbuffer()
  g.bindTexture(g.TEXTURE_2D,tex)
  for(const key of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,key,g.LINEAR)
  for(const key of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,key,g.CLAMP_TO_EDGE)
  g.texImage2D(g.TEXTURE_2D,0,g.RGBA,w,h,0,g.RGBA,g.UNSIGNED_BYTE,null)
  g.bindFramebuffer(g.FRAMEBUFFER,fb);g.bindRenderbuffer(g.RENDERBUFFER,z)
  g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT24,w,h)
  g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,z)
  g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,tex,0)
  if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('无法建立离屏缓冲')
  return {fb,tex,w,h,free(){g.deleteRenderbuffer(z);g.deleteTexture(tex);g.deleteFramebuffer(fb)}}
}
// All maps begin with a neutral pixel. Asynchronous loading never blocks input.
function imageMap(g,unit,url,placeholder){
  const t=g.createTexture()
  function bind(){g.activeTexture(g.TEXTURE0+unit);g.bindTexture(g.TEXTURE_2D,t)}
  bind()
  g.texImage2D(g.TEXTURE_2D,0,g.RGBA,1,1,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array([...placeholder,255]))
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR)
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR)
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE)
  g.activeTexture(g.TEXTURE0)
  if(typeof Image!=='undefined'){
    const img=new Image()
    img.onload=()=>{
      if(g.isContextLost())return
      bind()
      try{
        g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,img)
        g.generateMipmap(g.TEXTURE_2D)
        g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR)
      }finally{g.activeTexture(g.TEXTURE0)}
    }
    img.src=url
  }
  return t
}
function shadowMap(g,w,h){
  const fb=g.createFramebuffer(),tex=g.createTexture()
  g.bindTexture(g.TEXTURE_2D,tex)
  for(const k of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,k,g.NEAREST)
  for(const k of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,k,g.CLAMP_TO_EDGE)
  g.texImage2D(g.TEXTURE_2D,0,g.DEPTH_COMPONENT24,w,h,0,g.DEPTH_COMPONENT,g.UNSIGNED_INT,null)
  g.bindFramebuffer(g.FRAMEBUFFER,fb)
  g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,tex,0)
  g.drawBuffers([g.NONE]);g.readBuffer(g.NONE)
  if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('无法建立深度贴图')
  g.bindFramebuffer(g.FRAMEBUFFER,null)
  return {fb,tex,w,h}
}
export class PortView{
  constructor(cv,hud){
    const g=cv.getContext('webgl2',{alpha:false,antialias:false,depth:true,powerPreference:'high-performance'})
    if(!g)throw Error('WebGL 2 不可用')
    this.canvas=cv;this.field=hud;this.ctx=hud.getContext('2d')
    this.g=g;this.u=program(g);this.city=batch(g,shipyard())
    this.sky=imageMap(g,1,'assets/skydome.jpg',[110,126,137])
    this.plates=imageMap(g,2,'assets/surfaces.jpg',[122,122,119])
    this.stencils=imageMap(g,4,'assets/stencil.jpg',[124,120,106])
    const low=(globalThis.navigator?.maxTouchPoints||0)>0
    this.shadows=shadowMap(g,low?1024:2048,low?768:1536)
    const ground=new Model()
    ground.box(600,-1,360,1220,2,740,'#1d2734',5)
    this.ground=batch(g,ground);this.actor=batch(g);this.arm=batch(g)
    this.m=new Model();this.now=0;this.zoom=0;this.scale=1;this.slow=0;this.last=-1;this.pops=[];this.prev=new Map()
    this.loading=g.createTexture();g.bindTexture(g.TEXTURE_2D,this.loading)
    g.texImage2D(g.TEXTURE_2D,0,g.RGBA,1,1,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array([20,35,51,255]))
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR)
    cv.addEventListener('webglcontextlost',()=>{this.lost=true})
  }
  fit(w,h,dt,touch){
    const {g,canvas:cv,field}=this
    this.slow=min(26,max(0,this.slow+(dt>.036?1:-.45)))
    if(this.slow>=26){this.scale=max(.58,this.scale-.12);this.slow=0}
    const dpi=min(2,globalThis.devicePixelRatio||1,2280/max(w,h)),r=min(dpi,(touch?1310:1810)/max(w,h))*this.scale
    if(field.width!==round(w*dpi)||field.height!==round(h*dpi)){field.width=round(w*dpi);field.height=round(h*dpi)}
    if(!this.scene||cv.width!==round(w*r)||cv.height!==round(h*r)){
      cv.width=max(2,round(w*r));cv.height=max(2,round(h*r));this.scene?.free();this.mirror?.free()
      this.scene=target(g,cv.width,cv.height);this.mirror=target(g,max(1,cv.width>>1),max(1,cv.height>>1))
    }
    this.ctx.setTransform(dpi,0,0,dpi,0,0)
  }
  effects(s,p,eye,B){
    const {m,now}=this,r=s.raid
    this.pops=this.pops.filter(x=>now-x.t<.26)
    for(const e of s.events){
      if(e.id<=this.last)continue
      this.last=e.id
      if(e.type==='fire'&&Number.isFinite(e.tx)||e.type==='burst')this.pops.push({t:now,e})
    }
    let kick=0
    for(const {t,e} of this.pops){
      const age=now-t,local=e.pid===p.id,shot=e.type==='fire'
      const color=e.kind==='arc'||e.kind==='hex'?'#d2d6cb':'#ebb66d'
      const end=shot?[e.tx,e.tz??32,e.ty]:[e.x,21,e.y]
      if(!end.every(Number.isFinite))continue
      if(shot&&age<.11){
        const offset=1-this.zoom
        const start=local&&hypot(e.x-p.x,e.y-p.y)<55?eye.map((x,i)=>x+B[6+i]*37+B[i]*4.6*offset-B[3+i]*(2.8+4*offset)):[e.x,29,e.y]
        // Stop hostile tracers short of the near plane so a hit cannot fill the viewport.
        const len=hypot(end[0]-start[0],end[1]-start[1],end[2]-start[2])
        const near=hypot(end[0]-eye[0],end[1]-eye[1],end[2]-eye[2])
        const stop=!local&&near<22&&len>0?end.map((v,i)=>v+(start[i]-v)*min(1,22/len)):end
        if(len>2)m.beam(start,stop,max(.06,.138-age*.64),color,2,4)
        if(local)kick=max(kick,(1-age/.11)**2)
      }
      const n=shot?3:13
      if(shot&&age>.16)continue
      for(let i=0;i<n;i++){
        const a=i*2.4+e.id,b=i*1.6,d=(shot?76:162)*age
        const x=end[0]+cos(a)*d,y=end[1]+(sin(b)+.7)*d-220*age*age,z=end[2]+sin(a)*d
        if(hypot(x-eye[0],y-eye[1],z-eye[2])<22)continue
        m.beam([x,y,z],[x+cos(a)*4,y+sin(b)*5,z+sin(a)*4],shot?.21:.49,color,2,4)
      }
    }
    for(const t of r.trails||[])m.beam([t.x,1,t.y],[t.tx,1,t.ty],2+sin(now*15),t.team===p.team?'#d5d4bf':'#da883b',2,6)
    if(r.planted>=0){
      const {x,y}=SITES[r.planted]
      relay(m,x,y,s.raid.fuse,now)
    }
    return kick
  }
  render(s,id,dt,a,touch,b,ads){
    const {g,u,canvas,field,ctx:c,m}=this
    if(this.lost||g.isContextLost())throw Error('图形上下文已中断')
    const w=field.clientWidth||innerWidth,h=field.clientHeight||innerHeight
    this.fit(w,h,dt,touch)
    this.now+=dt
    if(this.deal!==s.deal||this.lastT>s.t+.25){
      this.last=-1;this.deal=s.deal;this.pops=[];this.prev.clear();this.zoom=0
    }
    this.lastT=s.t
    const players=s.players.map(q=>{
      const k=this.prev.get(q.id)
      const v=!k||k.dead||q.dead||hypot(k.x-q.x,k.y-q.y)>97||!clear(k,q)?1:1-exp(-dt*(q.id===id?65:35))
      const np=v===1?q:{...q,x:k.x+(q.x-k.x)*v,y:k.y+(q.y-k.y)*v}
      this.prev.set(q.id,np);return np
    })
    const p=players.find(q=>q.id===id)
    this.zoom+=((ads&&!p.dead&&!p.reload?1:0)-this.zoom)*(1-exp(-dt*20))
    const B=basis(a,b),eye=[p.x,p.dead?16:32,p.y]
    const f=(1+this.zoom*.55)/tan((w<h?80:65)*PI/360)/(p.dashing>0?1.12:1)
    m.n=0
    const loc=new Float32Array(20).fill(-1000)
    players.forEach((q,i)=>{
      if(q.dead)return
      loc[i*2]=q.x;loc[i*2+1]=q.y
      if(q.id===p.id)return
      const d=(q.x-p.x)*cos(a)+(q.y-p.y)*sin(a)
      if(d< -62)return
      m.push(q.x,0,q.y,q.angle,0,0,q.giant||1);fighter(m,q,this.now,q.team!==p.team);m.pop()
    })
    const kick=this.effects(s,p,eye,B)
    this.actor.set(m);m.n=0;gun(m,p,this.now,this.zoom,kick);this.arm.set(m)
    g.uniform2fv(u['players[0]'],loc);g.uniform1f(u.flash,kick);g.uniform1f(u.clockT,this.now)
    g.uniform2f(u.focal,f*h/w,f);g.uniform3fv(u.eye,eye);g.uniformMatrix3fv(u.basis,false,B)
    const screen=pass=>{g.bindVertexArray(null);g.disable(g.DEPTH_TEST);g.uniform1i(u.pass,pass);g.drawArrays(g.TRIANGLES,0,3);g.enable(g.DEPTH_TEST);g.uniform1i(u.pass,0)}
    // A small orthographic depth prepass casts grounded shadows in both views.
    const shadow=this.shadows
    g.uniformMatrix3fv(u.worldView,false,B)
    g.uniform1i(u.viewModel,0)
    g.activeTexture(g.TEXTURE0+3);g.bindTexture(g.TEXTURE_2D,this.loading)
    g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,this.loading)
    g.bindFramebuffer(g.FRAMEBUFFER,shadow.fb)
    g.viewport(0,0,shadow.w,shadow.h);g.enable(g.DEPTH_TEST)
    g.clear(g.DEPTH_BUFFER_BIT);g.uniform1i(u.pass,3)
    this.city.draw();this.actor.draw()
    g.bindFramebuffer(g.FRAMEBUFFER,null)
    g.activeTexture(g.TEXTURE0+3);g.bindTexture(g.TEXTURE_2D,shadow.tex);g.activeTexture(g.TEXTURE0)
    for(let k=0;k<2;k++){
      const target=k===0?this.mirror:this.scene
      g.bindFramebuffer(g.FRAMEBUFFER,target.fb)
      g.bindTexture(g.TEXTURE_2D,k===0?this.loading:this.mirror.tex)
      g.viewport(0,0,target.w,target.h);g.uniform2f(u.size,target.w,target.h)
      g.uniform1f(u.flip,k===0?-1:1);g.clear(g.DEPTH_BUFFER_BIT)
      screen(1);this.city.draw();this.actor.draw()
      if(k)this.ground.draw()
    }
    g.clear(g.DEPTH_BUFFER_BIT)
    g.uniform1i(u.viewModel,1);g.uniformMatrix3fv(u.basis,false,basis(0,0));g.uniform3f(u.eye,0,0,0)
    const fGun=min(.5+min(w/h,1)*1.07,1.57)
    g.uniform2f(u.focal,fGun*h/w,fGun);this.arm.draw()
    g.bindFramebuffer(g.FRAMEBUFFER,null);g.bindTexture(g.TEXTURE_2D,this.scene.tex)
    g.viewport(0,0,canvas.width,canvas.height);screen(2)
    c.clearRect(0,0,w,h)
    c.save();c.textAlign='center';c.font='bold 12px system-ui';c.shadowColor='black';c.shadowBlur=4
    for(const q of players){
      if(q.id===id||q.dead||!clear(p,q))continue
      const off=[q.x-p.x,50*(q.giant||1)-eye[1],q.y-p.y]
      const dot=i=>off[0]*B[i]+off[1]*B[i+1]+off[2]*B[i+2]
      const z=dot(6)
      if(z<24||z>590)continue
      const x=w/2+dot(0)*h*f/(2*z),y=h/2-dot(3)*h*f/(2*z)
      const friend=q.team===p.team
      const hue=q.inv>0?'#fff2cd':friend?'#d4dcdb':'#edaf65'
      c.fillStyle=hue;c.beginPath()
      if(friend){c.moveTo(x-3.5,y);c.lineTo(x,y-3.5);c.lineTo(x+3.5,y);c.lineTo(x,y+3.5)}
      else{c.moveTo(x-4,y-4);c.lineTo(x+4,y-4);c.lineTo(x,y+3)}
      c.closePath();c.fill()
      if(Math.abs(x-w/2)>w*.16||z>390)continue
      c.fillText(q.name,x,y-13)
      c.fillStyle='#151819';c.fillRect(x-19,y-10,38,3);c.fillStyle=hue;c.fillRect(x-18,y-10,36*max(0,q.hp/q.maxHp),1.6)
    }
    c.restore()
    renderHUD(c,s,id,w,h,a,touch,dt,{pitch:b,f:h*f*.5})
  }
}
