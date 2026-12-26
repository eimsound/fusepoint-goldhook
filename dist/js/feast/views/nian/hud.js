// The attack controls and target marker are shared with PlayHud. Keep the
// two team objectives together, including on a short landscape screen.
import {beastPay,NIAN} from '../../acts/nian.js'

const CSS=`
.nian{position:absolute;inset:0;pointer-events:none;overflow:hidden;color:white;font-weight:700;z-index:2;font-variant-numeric:tabular-nums}
.nian .top{position:absolute;left:50%;top:var(--y,78px);transform:translateX(-50%);display:grid}
.nian .bar,.nian .load{position:relative;height:17px;overflow:hidden}
.nian .bar i,.nian .bar u,.nian .load i{position:absolute;inset:0;transform-origin:0 50%}
.nian .bar u{background:#ffc5ae;transition:transform .55s .12s ease-out}
.nian .bar b,.nian .load b{position:absolute;inset:0;display:grid;place-content:center;line-height:1}
.nian .row{display:flex;gap:10px;align-items:center;font-size:12px;white-space:nowrap}
.nian .load{flex:1;min-width:80px}
#battle .nian .load.hot i{background:#af521f}
#battle .nian.rage .bar i{background:#c13a26}
.nian .edge{position:absolute;inset:0;opacity:0;transition:opacity .25s;box-shadow:inset 0 0 60px 12px #ff3a1296}
.nian .lives:empty,.nian .team:empty{display:none}
@media(max-height:520px){
 #battle .nian .top{grid-template-columns:minmax(70px,1fr) 1.6fr;align-items:center;padding:5px 7px;gap:7px;width:min(470px,62vw)}
 #battle .nian .top .row{gap:5px;font-size:11px}
 #battle .nian .top .team{display:none}
}
@media(prefers-reduced-motion:reduce){.nian .bar u,.nian .edge{transition:none}}
`
export class NianHud{
  constructor(canvas){
    this.el=document.createElement('div');this.el.className='nian';this.el.hidden=true
    this.el.innerHTML=`<style>${CSS}</style><div class="edge"></div><div class="top"><div class="bar"><u></u><i></i><b></b></div><div class="row"><div class="load"><i></i><b></b></div><span class="team"></span><span class="lives"></span></div></div>`
    canvas.after(this.el)
    this.q=Object.fromEntries(['edge','bar u','bar i','bar b','load','load i','load b','team','lives'].map(k=>[k,this.el.querySelector('.'+k)]))
  }
  set(k,text){const e=this.q[k];if(e.textContent!==text)e.textContent=text}
  update(s,me,danger){
    const a=s.act,on=s.phase==='play'&&a.morph>=1&&!a.over
    this.el.hidden=!on;if(!on)return
    const own=me===a.beast,local=s.players.find(p=>p.id===me),now=performance.now(),k=a.hp/a.max
    this.el.classList.toggle('rage',a.rage)
    this.q['bar i'].style.transform=this.q['bar u'].style.transform=`scaleX(${k})`
    this.set('bar b',(a.rage?'暴怒':own?'年兽 · 我':'年兽')+' '+Math.ceil(k*100)+'%')
    this.q['load i'].style.transform=`scaleX(${Math.min(1,a.load/a.need)})`
    this.q.load.classList.toggle('hot',a.fuse>0)
    this.set('load b',a.fuse>0?'已点燃':(a.super?'超级烟花 ':'炮台 ')+a.load+'/'+a.need)
    this.set('lives',own?`生存 +${a.pay??beastPay(s)}`:local&&!local.down?'体力 '+local.hp+'/'+NIAN.hearts:'')
    const standing=s.players.filter(p=>p.id!==a.beast&&!p.down).length
    this.set('team',standing<s.players.length-1?'村民 '+standing+'/'+(s.players.length-1):'')
    const status=document.getElementById('hint')?.hidden
    if(now>(this.measure||0)||this.status!==status){
      this.status=status;this.measure=now+400
      const center=document.querySelector('.matchCenter')?.getBoundingClientRect(),base=this.el.getBoundingClientRect()
      const side=document.querySelector('.matchSide')?.getBoundingClientRect()
      if(center?.height)this.el.style.setProperty('--y',Math.round(Math.max(center.bottom,side?.bottom||0)-base.top+7)+'px')
    }
    this.q.edge.style.opacity=danger?1:0
  }
  dispose(){this.el.remove()}
}
