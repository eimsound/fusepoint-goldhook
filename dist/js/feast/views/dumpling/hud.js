// Score strip and loud banners. The strip lives inside #hud, which the shell
// clears between phases, so nothing here can outlive the act.
import {KINDS,TEAMS} from '../../acts/dumpling.js'

const CSS=`
.dw{position:absolute;left:50%;top:64px;transform:translateX(-50%);width:min(94vw,620px);display:grid;gap:5px;justify-items:center;pointer-events:none;font-weight:800;color:#fff6e4;text-shadow:0 1px 3px #000b}
.dwBar{display:grid;grid-template-columns:1fr auto 1fr;gap:8px;align-items:center;width:100%}
.dwPot{position:relative;height:26px;border-radius:14px;background:#1c0806d9;border:2px solid #ffd58a;overflow:hidden;box-shadow:0 3px 10px #0007}
.dwPot i{position:absolute;inset:0;transform-origin:left;transition:transform .25s ease-out}
.dwPot i.lag{background:#fff3d0;transition:transform .9s .25s ease-out}
.dwPot.r i.now{background:linear-gradient(#ff7a4e,#d3201a 60%,#a11212)}.dwPot.b i.now{background:linear-gradient(#7fdcff,#1b8fd8 60%,#0f5fa3)}
.dwPot.r i{transform-origin:right}.dwPot span{position:absolute;inset:0;display:flex;align-items:center;justify-content:space-between;padding:0 10px;font-size:13px;white-space:nowrap}
.dwPot.b span{flex-direction:row-reverse}.dwPot.us{box-shadow:0 0 0 2px #fff6,0 0 14px #ffc65a99}.dwPot.hit{animation:dwHit .22s}
@keyframes dwHit{40%{transform:translateY(3px) scaleY(1.12)}}
.dwStoves{display:flex;gap:4px}.dwStoves b{width:15px;height:19px;border-radius:50% 50% 46% 46%/64% 64% 36% 36%;background:#5d4a40;border:1.5px solid #ffe2b066;transition:background .2s,transform .2s}
.dwStoves b.t0{background:#ff4326;transform:scale(1.14)}.dwStoves b.t1{background:#26a5f5;transform:scale(1.14)}.dwStoves b.heat{animation:dwBlink .4s infinite alternate}@keyframes dwBlink{to{filter:brightness(1.7)}}
.dwMine{display:flex;gap:6px;align-items:center;background:#1b0907c9;border:1px solid #ffc65a55;border-radius:16px;padding:3px 10px;font-size:13px}
.dwMine u{text-decoration:none;display:flex;gap:3px;align-items:center;padding:0 3px}.dwMine u em{font-style:normal;width:19px;height:19px;border-radius:50%;display:grid;place-items:center;font-size:12px;color:#fff}
.dwMine s{width:7px;height:7px;border-radius:50%;background:#ffffff2e;text-decoration:none}.dwMine s.on{background:#ffe9a8;box-shadow:0 0 6px #ffc65a}.dwMine u.star em{outline:2px solid #ffd45c;box-shadow:0 0 9px #ffc65a}
.dwMine strong{color:#fff;font-size:15px;min-width:1.4em;text-align:right}.dwMine .help{color:#ffd45c}
.dwCall{position:absolute;left:50%;top:31%;transform:translate(-50%,-50%);text-align:center;pointer-events:none;white-space:nowrap;font-family:"STKaiti","KaiTi","Kaiti SC",serif;font-weight:900;color:#fff3cf;-webkit-text-stroke:.045em #6b0d0a;paint-order:stroke fill;text-shadow:0 .07em 0 #6b0d0a,0 .16em .3em #000a;animation:dwCall var(--t,1.5s) both}
.dwCall b{display:block;font-size:clamp(34px,8.2vmin,76px);line-height:1.12;letter-spacing:.04em}.dwCall small{display:block;font-size:clamp(15px,2.7vmin,24px);-webkit-text-stroke:.09em #6b0d0a}
.dwCall.t1 b,.dwCall.t1 small{-webkit-text-stroke-color:#0b3f70;text-shadow:0 .07em 0 #0b3f70,0 .16em .3em #000a}.dwCall.gold b{color:#ffd95e}.dwCall.low{top:26%}.dwCall.low b{font-size:clamp(20px,4.4vmin,34px)}
@keyframes dwCall{0%{opacity:0;transform:translate(-50%,-50%) scale(2.5) rotate(-7deg)}13%{opacity:1;transform:translate(-50%,-50%) scale(.94) rotate(1deg)}20%{transform:translate(-50%,-50%) scale(1.05)}27%,80%{opacity:1;transform:translate(-50%,-50%) scale(1)}100%{opacity:0;transform:translate(-50%,-62%) scale(.96)}}
.dwName{position:absolute;left:0;top:0;pointer-events:none}
@media(max-width:760px) and (orientation:portrait){.dw{gap:4px}.dwPot{height:22px}.dwPot span{font-size:11px;padding:0 7px}.dwStoves b{width:12px;height:15px}.dwMine{font-size:11px;padding:2px 7px;gap:3px}.dwMine u em{width:17px;height:17px;font-size:11px}.dwCall{top:33%}}
@media(max-height:480px){.dw{width:min(48vw,430px);gap:3px}.dwPot{height:19px}.dwPot span{font-size:10px;padding:0 7px}.dwStoves b{width:11px;height:14px}.dwMine{font-size:11px;padding:1px 7px}.dwMine u em{width:16px;height:16px;font-size:10px}.dwCall{top:42%}}
`
const LOOK=[['猪','#c5525c'],['虾','#ee7a3d'],['椒','#d6201a']]
const SHOW={gold:['金饺子来了','揍它！爆面粉'],spin:['姥爷转桌了','抓稳别飞'],chop:['姥姥夹菜了','躲开红圈'],rain:['天上掉面粉了','谁捡到是谁的'],steam:['蒸笼开锅了','全员加一只兵'],packet:['桌角红包开了','快去捡面粉'],rush:['最后十五秒','面粉翻倍，全军推锅']}
export class Hud{
  constructor(){
    this.el=document.createElement('div');this.el.className='dw';this.style=document.createElement('style');this.style.textContent=CSS
    const pot=t=>`<div class="dwPot ${t?'b':'r'}"><i class="lag"></i><i class="now"></i><span><em></em><b></b></span></div>`
    this.el.innerHTML=`<div class="dwBar">${pot(0)}<div class="dwStoves">${'<b></b>'.repeat(5)}</div>${pot(1)}</div><div class="dwMine">面粉<strong></strong>${LOOK.map(([c,k])=>`<u><em style="background:${k}">${c}</em><s></s><s></s><s></s></u>`).join('')}<span class="help"></span></div>`
    const q=s=>[...this.el.querySelectorAll(s)];this.pots=q('.dwPot');this.stoves=q('.dwStoves b');this.kinds=q('.dwMine u');this.flour=q('.dwMine strong')[0];this.help=q('.help')[0];this.seen={};this.calls=[];this.layDirty=true
    this._onResize=()=>{this.layDirty=true}
    globalThis.addEventListener?.('resize',this._onResize,{passive:true})
  }
  set(key,value,fn){if(this.seen[key]!==value){this.seen[key]=value;fn(value)}}
  update(s,p,slot,units,dt){
    const host=document.getElementById('hud');if(!host||s.phase!=='play')return
    if(this.el.parentNode!==host){host.append(this.style,this.el);this.layDirty=true}
    if(this.layDirty){
      this.layDirty=false
      const c=host.querySelector('.matchCenter')?.getBoundingClientRect(),h=host.getBoundingClientRect()
      if(c)this.el.style.top=Math.round(c.bottom-h.top+6)+'px'
    }
    const a=s.act;if(!a.hp)return
    this.pots.forEach((e,t)=>{
      this.set('hp'+t,a.hp[t],v=>{const old=e.dataset.hp;e.dataset.hp=v;for(const i of e.querySelectorAll('i'))i.style.transform=`scaleX(${v/100})`;e.querySelector('b').textContent=v;if(old!==undefined&&v<old){e.classList.remove('hit');requestAnimationFrame(()=>{if(e.isConnected)e.classList.add('hit')})}})
      this.set('us'+t,p.team===t,v=>{e.classList.toggle('us',v);e.querySelector('em').textContent=TEAMS[t]+(v?' · 我方':'')})
    })
    this.stoves.forEach((e,i)=>this.set('st'+i,a.st[i][0]+(Math.abs(a.st[i][1])<20&&a.st[i][1]?'h':''),v=>{e.className=(v[0]==='-'?'':'t'+v[0])+(v.endsWith('h')?' heat':'')}))
    this.set('fl',a.fl[p.team],v=>this.flour.textContent=v)
    const mine=units.filter(u=>u.o===slot);this.kinds.forEach((e,k)=>{this.set('k'+k,mine.filter(u=>u.k===k).length+(mine.some(u=>u.k===k+4)?'*':''),v=>{const n=parseInt(v);e.querySelectorAll('s').forEach((d,i)=>d.classList.toggle('on',i<n));e.classList.toggle('star',String(v).endsWith('*'))})})
    this.set('help',a.rush?'面粉翻倍':a.help===p.team?'姥姥偏心 +20%':'',v=>this.help.textContent=v)
  }
  call(title,sub,{team=-1,low=false,gold=false,time=1.5}={}){
    const host=document.getElementById('hud');if(!host)return
    // A quiet line never pushes a loud one off the screen.
    if(low&&this.calls.some(c=>c.isConnected&&!c.classList.contains('low')))return
    for(const c of this.calls)if(!low||c.classList.contains('low'))c.remove()
    this.calls=this.calls.filter(c=>c.isConnected)
    const e=document.createElement('div');e.className=`dwCall ${team===1?'t1':'t0'} ${low?'low':''} ${gold?'gold':''}`;e.style.setProperty('--t',time+'s')
    const small=document.createElement('small'),b=document.createElement('b');small.textContent=sub;b.textContent=title;e.append(small,b);host.append(e);this.calls.push(e);setTimeout(()=>e.remove(),time*1000)
  }
  event(e,me,players,team){
    if(e.type==='show')this.call(...SHOW[e.k],{gold:true,time:1.9})
    if(e.type==='general'){const own=e.pid===me,who=players.find(q=>q.id===e.pid);this.call(KINDS[e.k].name+(own?'驾到':''),own?'三个合体':(who?.name||TEAMS[e.t])+'召来了',{team:e.t,low:!own,time:own?1.6:1.15})}
    if(e.type==='erupt')this.call('锅溢了！',TEAMS[e.t]+'烫飞全场',{team:e.t,time:1.7})
    if(e.type==='ko')this.call(TEAMS[1-e.t]+'赢了',team===e.t?'咱家的锅翻了，等着刷碗':'对面的锅翻了，开饭',{team:1-e.t,gold:true,time:3.4})
    if(e.type==='goldpop')this.call('金饺子爆了',TEAMS[e.t]+'全员加兵',{team:e.t,gold:true,time:1.5})
  }
  dispose(){globalThis.removeEventListener?.('resize',this._onResize);this.el.remove();this.style.remove();for(const c of this.calls)c.remove()}
}
