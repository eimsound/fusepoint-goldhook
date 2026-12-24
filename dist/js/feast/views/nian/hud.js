// Act-specific overlay: beast health, battery progress, who is still standing,
// the beast's three attacks, big callouts and pointers to things off screen.
import * as THREE from '../../../../vendor/three.js'
import {CAST} from '../../../cast.js'
import {beastPay} from '../../acts/nian.js'

const CSS=`
.nian{position:absolute;inset:0;pointer-events:none;overflow:hidden;color:#fff6e4;font-weight:700;z-index:2;text-shadow:0 1px 3px #000a}
.nian .top{position:absolute;left:50%;top:var(--y,78px);transform:translateX(-50%);width:min(56vw,520px);display:grid;gap:5px;justify-items:center}
.nian .bar{position:relative;width:100%;height:17px;border-radius:9px;background:#170a0ecc;border:2px solid #f0b85a;box-shadow:0 2px 10px #0008;overflow:hidden}
.nian .bar i,.nian .bar u{position:absolute;inset:0;transform-origin:0 50%;border-radius:6px}
.nian .bar u{background:#ffe9b8;transition:transform .7s .18s cubic-bezier(.3,0,.2,1)}.nian .bar i{background:linear-gradient(#ff7a4c,#d01f1a 55%,#8f1016)}
.nian.rage .bar{border-color:#ff5b2e;animation:nianBeat .42s infinite alternate}.nian .bar b{position:absolute;inset:0;display:grid;place-content:center;line-height:1;font-size:11px;letter-spacing:2px;text-shadow:0 0 3px #000,0 0 3px #000}
.nian .row{display:flex;gap:10px;align-items:center;font-size:12px;white-space:nowrap}
.nian .load{position:relative;width:min(27vw,190px);height:15px;border-radius:8px;background:#170f0acc;border:1.5px solid #c99343;overflow:hidden}
.nian .load i{position:absolute;inset:0;transform-origin:0 50%;background:linear-gradient(#ffe08a,#e9962b)}.nian .load b{position:absolute;inset:0;display:grid;place-content:center;line-height:1;font-size:10.5px;color:#fff8e2}
.nian .load.hot{border-color:#fff1b0;animation:nianBeat .2s infinite alternate}
.nian .folk{display:flex;gap:4px}.nian .folk s{width:13px;height:13px;border-radius:50%;border:2px solid #fff3d8;text-decoration:none;box-sizing:border-box}.nian .folk s.gone{background:#122a3f!important;border-color:#69cdf2;opacity:.8;border-radius:40% 40% 50% 50%}
.nian .skills{position:absolute;left:50%;bottom:max(16px,env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;gap:10px}
.nian .skills span{position:relative;width:88px;padding:7px 0 6px;text-align:center;border-radius:11px;background:#2a0d10d9;border:2px solid #f0b85a;font-size:15px;overflow:hidden;line-height:1.25}.nian .skills small{display:block;font-size:10.5px;color:#ffd9a0;font-weight:600}
.nian .skills .answerNow{color:#40180a;background:#ffe173;border-color:#fff5bf}.nian .skills .answerNow small{color:#922018}
.nian .skills i{position:absolute;inset:0;background:#0b0508c4;transform-origin:50% 100%}
.nian .call{position:absolute;left:50%;top:31%;transform:translate(-50%,-50%);font-size:clamp(34px,8.4vw,86px);font-weight:900;white-space:nowrap;color:#ffe48f;-webkit-text-stroke:clamp(1.5px,.35vw,4px) #7d1010;paint-order:stroke fill;text-shadow:0 .06em 0 #5b0a0c,0 .12em .3em #000b;opacity:0}
.nian .call.go{animation:nianCall var(--t,1.3s) cubic-bezier(.2,1.5,.4,1) forwards}
.nian .tip{position:absolute;left:0;top:0;padding:4px 9px;border-radius:14px;font-size:12.5px;background:#a31715e0;border:1.5px solid #ffd58a;white-space:nowrap;will-change:transform}.nian .tip.gold{background:#8f5b10e0}
.nian.cine>:not(.call){opacity:0}
.nian .edge{position:absolute;inset:0;opacity:0;transition:opacity .25s;box-shadow:inset 0 0 90px 26px #ff3a12b8}
@keyframes nianBeat{to{filter:brightness(1.45)}}
@keyframes nianCall{0%{opacity:0;transform:translate(-50%,-50%) scale(2.6) rotate(-7deg)}16%{opacity:1;transform:translate(-50%,-50%) scale(1) rotate(-3deg)}76%{opacity:1;transform:translate(-50%,-54%) scale(1.03) rotate(-3deg)}100%{opacity:0;transform:translate(-50%,-74%) scale(.94) rotate(-3deg)}}
@media(max-width:560px){.nian .top{width:88vw}.nian .skills{display:none}.nian .row{gap:7px}.nian .call{top:27%}}
@media(max-height:480px){.nian .top{width:min(43vw,400px);gap:3px}.nian .bar{height:15px}.nian .bar b{font-size:10px}.nian .load{height:13px}.nian .skills{display:none}.nian .row{font-size:10.5px}.nian .load b{font-size:9px}}
`
const SKILL=[['吼 / 喷火','左键'],['蛮牛冲撞','右键 / K'],['泰山压顶','空格']]
export class NianHud{
  constructor(canvas){
    this.el=document.createElement('div');this.el.className='nian';this.el.hidden=true
    this.el.innerHTML=`<style>${CSS}</style><div class="edge"></div><div class="top"><div class="bar"><u></u><i></i><b></b></div><div class="row"><div class="load"><i></i><b></b></div><div class="folk"></div><span class="lives"></span></div></div><div class="skills">${SKILL.map(([a,b])=>`<span>${a}<small>${b}</small><i></i></span>`).join('')}</div><div class="call"></div><div class="tip a"></div><div class="tip gold b"></div>`
    canvas.after(this.el);this.q=Object.fromEntries(['edge','top','bar u','bar i','bar b','load','load i','load b','folk','lives','skills','call','tip.a','tip.b'].map(k=>[k,this.el.querySelector('.'+k)]));this.cool=[...this.el.querySelectorAll('.skills i')];this.v=new THREE.Vector3()
  }
  set(k,text){const e=this.q[k];if(e.textContent!==text)e.textContent=text}
  call(text,t=1.3){const e=this.q.call;e.textContent=text;e.style.setProperty('--t',t+'s');e.classList.remove('go');void e.offsetWidth;e.classList.add('go')}
  update(s,me,camera,w,h,beast,danger){
    const a=s.act,on=s.phase==='play';this.el.hidden=!on;if(!on)return
    const own=me===a.beast,now=performance.now(),k=a.hp/a.max
    this.el.classList.toggle('rage',a.rage&&!a.over);this.el.classList.toggle('cine',a.morph<1);this.q['bar i'].style.transform=this.q['bar u'].style.transform=`scaleX(${k})`
    this.set('bar b',own?'你的血':a.move==='perch'?'年兽 · 门楼':a.loot?'年兽 · 抢零件':a.rage?'年兽 · 暴怒':'年兽');this.q['load i'].style.transform=`scaleX(${Math.min(1,a.load/a.need)})`;this.q.load.classList.toggle('hot',a.fuse>0)
    this.set('load b',a.fuse>0?'点火！':a.over?'':(a.super?'超级烟花 ':'大炮台 ')+a.load+' / '+a.need)
    this.set('lives',own&&!a.over?`撑过 ${Math.floor(s.t)} 秒，已得 ${a.pay??beastPay(s)} 分`:a.lives>0?'土地公 ×'+a.lives:'')
    const folk=s.players.filter(p=>p.id!==a.beast).map(p=>p.skin+(p.down?'x':'')).join();if(folk!==this.folk){this.folk=folk;this.q.folk.innerHTML=s.players.filter(p=>p.id!==a.beast).map(p=>`<s class="${p.down?'gone':''}" style="background:${(CAST[p.skin]||CAST[0]).coat}"></s>`).join('')}
    if(now>(this.measure||0)){
      this.measure=now+400;const box=document.querySelector('.matchCenter')?.getBoundingClientRect(),base=this.el.getBoundingClientRect();if(box?.height)this.el.style.setProperty('--y',Math.round(box.bottom-base.top+7)+'px')
      this.q.skills.style.display=own&&!document.getElementById('fireKey')?'':'none'
    }
    if(own){
      const alt=this.cool[1].parentElement
      const p=s.players.find(q=>q.id===me)
      const name=a.snack?'吐回炮料':SKILL[1][0]
      if(alt.firstChild.nodeValue!==name)alt.firstChild.nodeValue=name
      alt.classList.toggle('answerNow',!!a.snack&&p.dashCd<=.05)
      ;[p.fireCd/(p.fireMax||1),(p.dashCd-.04)/(p.dashMax||1),a.jump].forEach((v,i)=>{this.cool[i].style.transform=`scaleY(${Math.max(0,Math.min(1,v))})`})}
    this.q.edge.style.opacity=danger?1:0
    const p=s.players.find(q=>q.id===me);this.point('tip.a',!own&&!a.over&&a.morph>=1&&beast,beast,camera,w,h,'年兽 ')
    this.point('tip.b',!own&&!a.over&&p&&!p.down&&p.stack.length>1,{x:0,y:1,z:0},camera,w,h,'炮台 ',p)
    if(own&&!a.over){const near=s.players.filter(q=>q!==p&&!q.down).sort((m,n)=>Math.hypot(m.x-p.x,m.z-p.z)-Math.hypot(n.x-p.x,n.z-p.z))[0];if(near)this.point('tip.a',true,near,camera,w,h,'猎物 ',p)}
  }
  // A label sits on the screen edge while its target is out of view.
  point(key,show,at,camera,w,h,name,from){
    const e=this.q[key];let on=!!show&&!!at
    if(on){
      const v=this.v.set(at.x,(at.y||0)+1.5,at.z).project(camera),behind=v.z>1;if(!behind&&Math.abs(v.x)<.94&&Math.abs(v.y)<.9)on=false
      else{let x=v.x,y=v.y;if(behind){x=-x;y=-Math.abs(y)-.4}const k=1/Math.max(Math.abs(x)/.86,Math.abs(y)/.62,.001);x*=Math.min(1,k);y*=Math.min(1,k);const me=from||this.me||{x:0,z:0},angle=Math.atan2(-y,x),arrow='→↘↓↙←↖↑↗'[(Math.round(angle/(Math.PI/4))+8)%8]
        const text=arrow+' '+name+Math.round(Math.hypot(at.x-me.x,at.z-me.z))+' 米';if(e.textContent!==text)e.textContent=text;e.style.transform=`translate(${Math.round((x*.5+.5)*w)}px,${Math.round((-y*.5+.5)*h)}px) translate(-50%,-50%)`}
    }
    if(e.hidden===on)e.hidden=!on
  }
  dispose(){this.el.remove()}
}
