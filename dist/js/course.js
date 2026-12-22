// Track coordinates are world coordinates; the six gates retain their numbering.
const W=1200,H=720, PAD_X=110,PAD_Y=100, MIN_DIST=170;
const DEFAULT=[[160,385],[395,134],[820,117],[1040,356],[780,596],[407,571]];
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const point=(x,y)=>({x:Math.round(clamp(x,PAD_X,W-PAD_X)),y:Math.round(clamp(y,PAD_Y,H-PAD_Y))});
const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);

// A gate has radius 79. Reject overlaps, out-of-bounds points and malformed
// input on both the authoritative server and in standalone games.
export function sanitizeCourse(value) {
  if (!Array.isArray(value) || value.length!==6) return null;
  const result=[];
  for(const p of value) {
    if (!Number.isFinite(p?.x)||!Number.isFinite(p?.y)||
      p.x<PAD_X||p.x>W-PAD_X||p.y<PAD_Y||p.y>H-PAD_Y) return null;
    const q=point(p.x,p.y);
    if (result.some(o=>dist(o,q)<MIN_DIST)) return null;
    result.push(q);
  }
  return result;
}

function nearestSlot(points,selected,x,y) {
  const target=point(x,y),others=points.filter((_,i)=>i!==selected);
  const available=q=>others.every(o=>dist(q,o)>=MIN_DIST);
  if(available(target)) return target;
  // Snap to the nearest unoccupied rim, so dragging through a gate does not
  // displace another player's checkpoint or leave an invalid layout.
  let best=points[selected],gap=dist(target,best);
  for(const o of others) {
    if(dist(target,o)>MIN_DIST+gap) continue;
    for(let k=0;k<72;k++) {
      const a=k*Math.PI/36, r=MIN_DIST+1;
      const q=point(o.x+Math.cos(a)*r,o.y+Math.sin(a)*r);
      const d=dist(target,q);
      if(d<gap&&available(q)){best=q;gap=d;}
    }
  }
  return best;
}

function drawCourse(c,points,selected) {
  const ring=(x,y,r,fill,stroke,width=1)=>{
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);
    if(fill){c.fillStyle=fill;c.fill();}
    if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke();}
  };
  const gradient=c.createLinearGradient(0,0,0,H);
  gradient.addColorStop(0,'#362251');
  gradient.addColorStop(1,'#70214a');
  c.fillStyle=gradient;c.fillRect(0,0,W,H);
  c.lineJoin=c.lineCap='round';
  c.beginPath();c.roundRect(19,19,W-38,H-38,63);
  c.lineWidth=6;c.strokeStyle='#ec96646e';c.stroke();
  for(let j=60;j<H;j+=60)for(let i=60;i<W;i+=60) {
    ring(i,j,3,'#ffc48638');
  }
  c.beginPath();
  points.forEach(({x,y},i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  c.closePath();
  for(const [color,width,dash] of [['#301836',44,[]],['#b35550',32,[]],['#ffda8e',5,[13,21]]]){
    c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dash);c.stroke();
  }
  c.setLineDash([]);
  points.forEach((p,i)=>{
    const q=points[(i+1)%6];
    c.save();
    c.translate((p.x+q.x)/2,(p.y+q.y)/2);
    c.rotate(Math.atan2(q.y-p.y,q.x-p.x));
    c.beginPath();c.moveTo(-13,-18);c.lineTo(11,0);c.lineTo(-13,18);
    c.lineWidth=19;c.strokeStyle='#7c2c41';c.stroke();
    c.lineWidth=10;c.strokeStyle='#fff8ba';c.stroke();c.restore();
  });
  points.forEach(({x,y},i)=>{
    const active=i===selected;
    c.save();c.translate(x,y);
    if(active){
      ring(0,0,86,'#29ecde3b','#8cfcdf',8);
      ring(0,0,76,null,'#ffffff90',3);
    }
    // Lacquered lantern with brass top, tassel and a glowing numbered face.
    c.fillStyle='#ffc853';
    c.beginPath();c.roundRect(-25,-65,50,127,8);c.fill();
    c.beginPath();c.roundRect(-7,59,14,18,5);c.fill();
    ring(0,4,59,'#401933');
    const fill=c.createLinearGradient(0,-58,0,58);
    fill.addColorStop(0,active?'#65efc4':'#ff9e33');
    fill.addColorStop(.58,active?'#07988e':'#f3382b');
    fill.addColorStop(1,active?'#005d72':'#a61339');
    ring(0,0,55,fill,'#ffdc70',7);
    c.beginPath();c.ellipse(0,0,36,53,0,0,Math.PI*2);c.strokeStyle='#fffbbb5c';c.lineWidth=4;c.stroke();
    c.font='900 76px system-ui, sans-serif';c.textAlign='center';c.textBaseline='middle';
    c.lineWidth=9;c.strokeStyle=active?'#02615e':'#9d2033';c.strokeText(String(i+1),0,0);
    c.fillStyle='#fffbe1';c.fillText(String(i+1),0,0);
    c.restore();
  });
}

export class Course {
  constructor(container,initialCourse=null) {
    this.points=sanitizeCourse(initialCourse) || DEFAULT.map(([x,y])=>({x,y}));
    this.selected=0;
    const root=this.root=document.createElement('div');
    container.style.minWidth='0';
    root.style.cssText='display:grid;grid-template-columns:minmax(0,1fr);gap:10px;min-width:0;width:100%';
    const canvas=this.canvas=document.createElement('canvas');
    canvas.width=W;canvas.height=H;canvas.tabIndex=0;
    canvas.style.cssText='width:100%;height:auto;aspect-ratio:5/3;border-radius:17px;touch-action:none;cursor:grab;user-select:none';
    canvas.setAttribute('aria-label','赛道编辑区。按数字选灯，方向键移动。');
    const controls=document.createElement('div');
    controls.className='group';
    controls.setAttribute('role','group');
    controls.setAttribute('aria-label','选择要移动的花灯');
    this.buttons=this.points.map((_,i)=>{
      const b=document.createElement('button');
      b.type='button';
      b.textContent=String(i+1);
      b.setAttribute('aria-label','选择第 '+(i+1)+' 盏花灯');
      b.addEventListener('click',()=>{this.selected=i;this.render();});
      controls.appendChild(b);
      return b;
    });
    root.append(canvas,controls);container.appendChild(root);
    const coords=e=>{
      const rect=canvas.getBoundingClientRect();
      return {x:W*(e.clientX-rect.left)/rect.width,y:H*(e.clientY-rect.top)/rect.height};
    };
    let drag=null;
    canvas.addEventListener('pointerdown',e=>{
      if(drag||e.button!==0)return;
      e.preventDefault();
      const q=coords(e), hit=Math.max(82,21*W/canvas.getBoundingClientRect().width);
      let near=-1, min=hit;
      this.points.forEach((p,i)=>{ const d=dist(q,p); if(d<min){near=i;min=d;} });
      if(near>=0) this.selected=near;
      const origin=this.points[this.selected];
      drag={id:e.pointerId,dx:near<0?0:origin.x-q.x,dy:near<0?0:origin.y-q.y};
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor='grabbing';
      if(near<0) this.move(q.x,q.y);
      else this.render();
    });
    canvas.addEventListener('pointermove',e=>{
      if(e.pointerId!==drag?.id)return;
      const p=coords(e);this.move(p.x+drag.dx,p.y+drag.dy);
    });
    const finish=e=>{
      if(e.pointerId!==drag?.id)return;
      drag=null;canvas.style.cursor='grab';
    };
    for(const type of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(type,finish);
    root.addEventListener('keydown',e=>{
      if(/^[1-6]$/.test(e.key)) {this.selected=Number(e.key)-1;this.render();}
      else {
        const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
        if(!dir)return;
        const p=this.points[this.selected],amount=e.shiftKey?50:12;
        this.move(p.x+amount*dir[0],p.y+amount*dir[1]);
      }
      e.stopPropagation();e.preventDefault();
    });
    this.render();
  }
  move(x,y) {
    this.points[this.selected]=nearestSlot(this.points,this.selected,x,y);
    this.render();
  }
  render() {
    drawCourse(this.canvas.getContext('2d'),this.points,this.selected);
    this.buttons.forEach((b,i)=>{
      b.classList.toggle('selected',this.selected===i);
      b.setAttribute('aria-pressed',String(this.selected===i));
    });
  }
  value(){ return sanitizeCourse(this.points); }
  destroy(){ this.root.remove(); }
}
