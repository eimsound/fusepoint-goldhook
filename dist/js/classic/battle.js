// The seven original party rules. This first version draws a plain board so the
// rules are reachable; the 3D scenes replace `draw`.
import {BaseBattle} from '../play/base.js'
import {createGame,step,snapshot,MODES,CARDS} from '../sim.js'
import {modeHint} from '../modes.js'
import {icon} from '../icons.js'
const $=id=>document.getElementById(id)
const set=(id,s)=>{const e=$(id);if(e&&e.textContent!==String(s))e.textContent=s}
export const classicGuide=touch=>touch?'左侧移动，右侧开火和冲刺。':'WASD 移动　左键或 J 开火　右键或 Shift 冲刺　炮塔争夺按 1、2 派兵'
export class ClassicBattle extends BaseBattle{
  constructor(svc){super(svc,{create:createGame,step,snapshot});this.freeLook=false}
  input(){const k=super.input();if(!this.fire&&!this.tapFire)k.ax=k.ay=0;else if(!this.touchMode&&this.mouse){k.ax=this.mouse[0];k.ay=this.mouse[1]}return k}
  build(s){
    const m=MODES[s.mode],ph=$('phase');this.drawKey=''
    if(s.phase==='intro')ph.innerHTML=`<div class="brief"><small>第 ${s.round} / ${s.total} 局</small><b>${m.name}</b><p>${m.desc}</p><em>${classicGuide(this.touchMode)}</em><i id="count"></i></div>`
    if(s.phase==='play')$('hud').innerHTML=`<div class="matchBar"><button class="matchSide" data-act="scores"><span>第 ${s.round} / ${s.total} 局 · ${m.name}</span><b id="personal"></b></button><div class="matchCenter"><strong id="timer"></strong><b id="hint"></b></div><div class="matchTools"><button data-act="pause" aria-label="暂停">${icon('pause')}</button></div></div>`
  }
  update(s,p){
    const sec=Math.ceil(s.left);set('count',sec)
    if(s.phase==='draft'&&this.drawKey!==s.round+':'+p.choice){
      this.drawKey=s.round+':'+p.choice
      $('phase').innerHTML=`<section class="draftShell"><header><div><small>下一局之前</small><h1>选一张强化</h1></div><div class="draftTime"><b id="count"></b></div></header><div class="draftCards">${p.offers.map((id,i)=>`<article class="rune ${p.choice===i?'picked':''}"><button class="rCard" data-act="card:${i}"><span class="rInfo"><b>${CARDS[id].name}</b><em>${CARDS[id].desc}</em></span></button></article>`).join('')}</div></section>`
    }
    if(s.phase!=='play')return
    set('timer',sec+'s');set('personal',p.score+' 分');set('hint',modeHint(s,p))
  }
  draw(s){
    const cv=this.canvas,w=cv.clientWidth,h=cv.clientHeight;if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
    this.glCanvas.hidden=true
    const c=cv.getContext('2d'),k=Math.min(w/1200,h/720);c.setTransform(1,0,0,1,0,0);c.fillStyle='#1b1512';c.fillRect(0,0,w,h);c.setTransform(k,0,0,k,(w-1200*k)/2,(h-720*k)/2)
    const disc=(o,r,f)=>{c.fillStyle=f;c.beginPath();c.arc(o.x,o.y,r,0,7);c.fill()}
    for(const z of s.zones||[])disc(z,z.r,'#ffffff22')
    for(const o of s.items)disc(o,9,'#e23b2e');for(const o of s.shots)disc(o,7,'#ffd27a')
    if(s.ball)disc(s.ball,s.ball.r,'#fff');if(s.boss)disc(s.boss,s.boss.r,'#b8332a')
    for(const p of s.players){disc(p,24,p.id===this.me?'#ffd45c':p.team===1?'#5a8fd8':'#d86a5a');c.fillStyle='#fff';c.font='18px sans-serif';c.textAlign='center';c.fillText(p.name,p.x,p.y-32)}
    const p=this.person;if(this.pointer&&p){const x=(this.pointer[0]-(w-1200*k)/2)/k-p.x,y=(this.pointer[1]-(h-720*k)/2)/k-p.y,n=Math.hypot(x,y)||1;this.mouse=[x/n,y/n]}
  }
  bind(){super.bind();$('battle').addEventListener('pointermove',e=>{if(e.pointerType==='mouse')this.pointer=[e.clientX,e.clientY]})}
}
