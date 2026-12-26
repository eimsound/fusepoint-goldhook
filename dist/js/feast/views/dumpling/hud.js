// Pot health and supplies. The strip lives inside #hud, which the shell
// clears between phases, so nothing here can outlive the act.
import {TEAMS,STOVES} from '../../acts/dumpling.js'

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
.dwStoves b.t0{background:#ff4326;transform:scale(1.14)}.dwStoves b.t1{background:#26a5f5;transform:scale(1.14)}#battle #hud .dw .dwStoves b{background:linear-gradient(to top,var(--flame) var(--heat),#646973 var(--heat))}
#battle #hud .dw .dwStoves b:is(.t0,.t1){border-radius:3px}
#battle #hud .dw .dwPot.hit{animation:dwHit .22s}
@media(prefers-reduced-motion:reduce){#battle #hud .dw .dwPot.hit{animation:none}.dwPot i{transition:none}}
.dwMine{display:flex;gap:6px;align-items:center;background:#1b0907c9;border:1px solid #ffc65a55;border-radius:16px;padding:3px 10px;font-size:13px}
.dwMine u{text-decoration:none;display:flex;gap:3px;align-items:center;padding:0 3px}.dwMine u em{font-style:normal;width:19px;height:19px;border-radius:50%;display:grid;place-items:center;font-size:12px;color:#fff}
.dwMine s{width:7px;height:7px;border-radius:50%;background:#ffffff2e;text-decoration:none}.dwMine s.on{background:#ffe9a8;box-shadow:0 0 6px #ffc65a}.dwMine u.star em{outline:2px solid #ffd45c;box-shadow:0 0 9px #ffc65a}
.dwMine strong{color:#fff;font-size:15px;min-width:1.4em;text-align:right}.dwMine .help{color:#ffd45c}
.dwMine u.picked{box-shadow:inset 0 -2px #7effd8;background:#7effd81e;border-radius:6px}
@media(max-width:760px) and (orientation:portrait){.dw{gap:4px}.dwPot{height:22px}.dwPot span{font-size:11px;padding:0 7px}.dwStoves b{width:12px;height:15px}.dwMine{font-size:11px;padding:2px 7px;gap:3px}.dwMine u em{width:17px;height:17px;font-size:11px}}
@media(max-height:480px){.dw{width:min(48vw,430px);gap:3px}.dwPot{height:19px}.dwPot span{font-size:10px;padding:0 7px}.dwStoves b{width:11px;height:14px}.dwMine{font-size:11px;padding:1px 7px}.dwMine u em{width:16px;height:16px;font-size:10px}}
`
const LOOK=[['猪','#c5525c'],['虾','#ee7a3d'],['椒','#d6201a']]
export class Hud{
  constructor(){
    this.el=document.createElement('div');this.el.className='dw';this.style=document.createElement('style');this.style.textContent=CSS
    const pot=t=>`<div class="dwPot ${t?'b':'r'}"><i class="lag"></i><i class="now"></i><span><em></em><b></b></span></div>`
    this.el.innerHTML=`<div class="dwBar">${pot(0)}<div class="dwStoves">${'<b role="img"></b>'.repeat(STOVES.length)}</div>${pot(1)}</div><div class="dwMine">面粉<strong></strong>${LOOK.map(([c,k])=>`<u><em style="background:${k}">${c}</em><s></s><s></s><s></s></u>`).join('')}<span class="help"></span></div>`
    const q=s=>[...this.el.querySelectorAll(s)];this.pots=q('.dwPot');this.stoves=q('.dwStoves b');this.kinds=q('.dwMine u');this.flour=q('.dwMine strong')[0];this.help=q('.help')[0];this.seen={};this.layDirty=true
    this._onResize=()=>{this.layDirty=true}
    globalThis.addEventListener?.('resize',this._onResize,{passive:true})
  }
  set(key,value,fn){if(this.seen[key]!==value){this.seen[key]=value;fn(value)}}
  update(s,p,slot,units,dt){
    const host=document.getElementById('hud');if(!host||s.phase!=='play')return
    if(this.el.parentNode!==host){host.append(this.style,this.el);this.layDirty=true}
    const capturing=host.querySelector('#hint')?.hidden
    if(this.layDirty||capturing!==this.capturing){
      this.capturing=capturing
      this.layDirty=false
      const c=host.querySelector('.matchCenter')?.getBoundingClientRect(),h=host.getBoundingClientRect()
      if(c)this.el.style.top=Math.round(Math.max(c.bottom,host.querySelector('.matchSide')?.getBoundingClientRect().bottom||0)-h.top+7)+'px'
    }
    const a=s.act;if(!a.hp)return
    this.pots.forEach((e,t)=>{
      this.set('hp'+t,a.hp[t],v=>{const old=e.dataset.hp;e.dataset.hp=v;for(const i of e.querySelectorAll('i'))i.style.transform=`scaleX(${v/100})`;e.querySelector('b').textContent=v+'%';if(old!==undefined&&v<old){e.classList.remove('hit');requestAnimationFrame(()=>{if(e.isConnected)e.classList.add('hit')})}})
      this.set('us'+t,p.team===t,v=>{e.classList.toggle('us',v);e.querySelector('em').textContent=v?'我方':'敌方';e.setAttribute('aria-label',TEAMS[t]+(v?'，我方':'，敌方'))})
    })
    this.stoves.forEach((e,i)=>{
      const [owner,heat]=a.st[i]
      this.set('st'+i,owner+'/'+heat,()=>{
        const size=Math.abs(heat)*5
        e.className=owner<0?'':'t'+owner
        e.style.setProperty('--heat',size+'%')
        e.style.setProperty('--flame',heat>0?'#91c1ff':'#ff9282')
        e.setAttribute('aria-label','灶台 '+(i+1)+'，'+(owner>=0?TEAMS[owner]:'中立')+(size&&size<100?'，火力 '+size+'%':''))
      })
    })
    this.set('fl',a.fl[p.team],v=>this.flour.textContent=v)
    const mine=units.filter(u=>u.o===slot);this.kinds.forEach((e,k)=>{this.set('k'+k,mine.filter(u=>u.k===k).length+(mine.some(u=>u.k===k+4)?'*':''),v=>{const n=parseInt(v);e.querySelectorAll('s').forEach((d,i)=>d.classList.toggle('on',i<n));e.classList.toggle('star',String(v).endsWith('*'))})})
    this.set('recipe',p.recipe??-1,v=>this.kinds.forEach((e,i)=>e.classList.toggle('picked',v===i)))
    this.set('help',a.rush?'×2':a.help===p.team?'+20%':'',v=>this.help.textContent=v)
  }
  dispose(){globalThis.removeEventListener?.('resize',this._onResize);this.el.remove();this.style.remove();}
}
