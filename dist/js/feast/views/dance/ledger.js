// The same two records are used in solo, online and after a reconnect.
// Keep both columns in roster order. Do not rank, flag or suggest a suspect.
import {SEATS,PAY} from '../../acts/dance-night.js'

const night=['第一夜','第二夜']
const node=(tag,css,text='')=>{
  const el=document.createElement(tag);el.className=css;el.textContent=text
  return el
}
const missing=page=>page.cases.map(c=>SEATS[c.zone].name+'少'+c.lost+'盘').join('、')||'菜都在'
const checked=page=>page.cases.some(c=>c.zone===page.watch)
const footprint=(page,id)=>page.cases.filter(c=>c.near.includes(id)).map(c=>SEATS[c.zone].name[0]).join('')

export class Ledger{
  constructor(root,portrait){
    this.portrait=portrait
    this.el=node('section','dcLedger');this.el.hidden=true
    root.append(this.el)
  }
  update(s,me){
    const a=s.act,{book,step,mine}=a
    const show=mine&&book?.length&&(step==='lit'||step==='vote')
    this.el.hidden=!show
    if(!show){this.key='';return}
    const key=[a.loop,step,book.length,!!a.runoff].join('/')
    if(this.key!==key){
      this.key=key;this.selected=null
      this.el.replaceChildren()
      if(step==='lit')this.report(s,me,book.at(-1))
      else this.ballot(s,me)
    }
    if(step==='vote'&&this.selected!==mine.vote){
      this.selected=mine.vote
      this.buttons.forEach((button,id)=>button.setAttribute('aria-pressed',String(id===mine.vote)))
    }
  }
  report(s,me,page){
    this.el.className='dcLedger dcReceipt'
    this.el.setAttribute('aria-label','开灯查席')
    const title=node('header','')
    title.append(node('b','',night[s.act.night-1]),node('strong','',missing(page)))
    if(page.watch>=0)title.append(node('em','',checked(page)?'查中 +'+PAY.watch:'查了'+SEATS[page.watch].name))
    this.el.append(title)
    for(const c of page.cases){
      const row=node('div','dcTrail')
      const names=c.near.map(id=>id===me?'我':s.players.find(p=>p.id===id)?.name)
      row.append(node('b','',SEATS[c.zone].name+'脚印'),node('span','',names.join('、')))
      this.el.append(row)
    }
  }
  ballot(s,me){
    const {book,mine,runoff}=s.act
    this.el.className='dcLedger dcBallot'
    this.el.setAttribute('aria-label','两晚脚印与投票')
    const title=node('header','')
    title.append(node('strong','',runoff?'平票复投':'投票'))
    if(mine.mates?.length){
      const names=mine.mates.map(id=>s.players.find(q=>q.id===id)?.name).join('、')
      title.append(node('small','','同伙 '+names))
    }
    this.el.setAttribute('aria-description','第一夜和第二夜的脚印，可改票')
    const list=node('div','dcSuspects')
    this.el.append(title)
    book.forEach((page,i)=>{
      const row=node('div','dcLoss')
      row.append(node('i','',night[i]),node('span','',missing(page)))
      if(checked(page))row.append(node('em','','查中'))
      this.el.append(row)
    })
    this.buttons=new Map()
    s.players.forEach((p,i)=>{
      const button=node('button','dcPerson')
      const self=p.id===me,label=self?'我':p.name
      button.type='button';button.dataset.act='danceBallot:'+i
      button.disabled=self||!!runoff&&!runoff.includes(p.id)
      button.setAttribute('aria-pressed','false')
      button.setAttribute('aria-label',self?'我':'投给'+p.name)
      if(self)button.classList.add('dcMe')
      button.innerHTML=this.portrait(p.skin)
      button.append(node('span','dcPersonName',label))
      const detail=[]
      book.forEach((page,index)=>{
        const mark=footprint(page,p.id)
        detail.push(night[index]+(mark||'无脚印'))
        button.append(node('i','dcPrint'+(mark?'':' empty'),mark||'—'))
      })
      button.title=label+' · '+detail.join(' · ');button.setAttribute('aria-description',detail.join('，'))
      list.append(button);this.buttons.set(p.id,button)
    })
    this.el.append(list)
  }
}

export const LEDGER_CSS=`
#hud .dcLedger{
  position:absolute;z-index:4;box-sizing:border-box;color:white;
  background:rgb(17 25 35/.96);border:1px solid #ffffff1c;border-radius:18px;
  padding:14px;box-shadow:0 8px 24px #0b101a38;font-size:13px;font-weight:600;
  line-height:1.4;font-variant-numeric:tabular-nums;letter-spacing:0;text-shadow:none
}
#hud .dcLedger[hidden],#hud:has(#liveScores:not([hidden]),#talk:not([hidden])) .dcLedger{display:none}
.dcLedger header,.dcTrail,.dcLoss{display:flex;align-items:center;gap:9px}
.dcLedger header strong{font-size:17px;font-weight:800}
.dcLedger header small{font-size:12px;color:#c3cbd5;font-weight:500}
.dcLedger header small{margin-left:auto;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.dcLedger em{color:#78f2d2;font-size:12px;font-style:normal;margin-left:auto;white-space:nowrap}
.dcLedger header b,.dcLoss i,.dcPrint,.dcTrail b{padding:3px 6px;background:#ffcf7f1c;color:#ffd383;border-radius:6px;font-size:12px;font-style:normal;font-weight:700;white-space:nowrap}
#hud .dcReceipt{left:50%;transform:translateX(-50%);top:calc(var(--roof) + var(--unit) + 16px);width:max-content;min-width:min(310px,94vw);max-width:min(94vw,530px);padding:11px 16px}
.dcTrail{margin-top:6px}
.dcTrail span{line-height:1.4;color:#f1f3f5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.dcTrail b{font-weight:600;background:#ffffff12;color:#ced9ee}
#hud .dcBallot{top:calc(var(--roof) + var(--unit) + 16px);left:var(--inset);width:260px}
.dcLoss{margin-top:6px}
.dcLoss:nth-child(3) i,.dcPrint:last-child{color:#96cbff;background:#72b5ff20}
.dcSuspects{display:grid;gap:4px;margin-top:10px;grid-template-columns:minmax(0,1fr)}
#hud .dcPerson{
  box-sizing:border-box;border:0;background:#ffffff0f;border-radius:10px;
  padding:5px 7px 5px 5px;height:clamp(36px,5.7vh,49px);min-width:0;
  display:grid;grid-template-columns:30px minmax(0,1fr) 34px 34px;
  align-items:center;gap:5px;text-align:left;color:#fff;font-family:inherit;font-weight:650;line-height:1.2;
  box-shadow:none;letter-spacing:0;transition:background .15s,transform .15s
}
#hud .dcPerson .portrait{width:28px;min-width:0;border-radius:50%;border:none}
#hud .dcPerson .dcPersonName{font-size:14px;font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#hud .dcPerson:disabled{opacity:.4}
#hud .dcPerson.dcMe{opacity:.72;background:none;outline:1px dashed #fff3;outline-offset:-1px}
#hud .dcPerson:enabled:hover,#hud .dcPerson:focus-visible{background:#ffffff29}
#hud .dcPerson:enabled:active{transform:scale(.98)}
#hud .dcPerson:enabled[aria-pressed=true]{background:#78f2d2;color:#10232a}
#hud .dcPerson[aria-pressed=true] .dcPrint{background:#0e354620;color:#14232d}
#hud .dcPerson[aria-pressed=true] .portrait{position:relative;overflow:visible}
#hud .dcPerson[aria-pressed=true] .portrait:before{border-radius:inherit}
#hud .dcPerson[aria-pressed=true] .portrait:after{
  content:"✓";position:absolute;right:-2px;bottom:-1px;width:14px;height:14px;
  color:white;background:#064b3b;border:1px solid #99ffe2;border-radius:50%;
  font:800 10px/13px system-ui;text-align:center
}
#hud .dcPrint{display:block;text-align:center;padding:4px 0;font-size:12px}
#hud .dcPrint.empty{background:none;color:currentColor;opacity:.34}
@media(max-width:1030px),(max-height:780px){
  #hud .dcBallot{top:calc(var(--roof) + var(--unit) + 16px);left:50%;transform:translateX(-50%);width:min(94vw,460px);padding:11px}
  .dcSuspects{grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}
  #hud .dcPerson{height:43px;grid-template-columns:26px minmax(0,1fr) 28px 28px;gap:4px}
  #hud .dcPerson .portrait{width:26px}
  #hud .dcPerson .dcPersonName{font-size:13px}
}
@media(max-width:700px){
  #hud .dcReceipt{padding:10px 12px}
  #hud .dcReceipt header{gap:6px}
  #hud .dcReceipt header strong{font-size:14px}
  #hud .dcReceipt .dcTrail{font-size:12px}
}
@media(max-width:370px){
  #hud .dcPerson{grid-template-columns:21px minmax(0,1fr) 24px 24px;gap:3px;padding-inline:4px}
  #hud .dcPerson .portrait{width:21px}
  #hud .dcPrint{font-size:11px}
}
/* Ten voters still leave an unobstructed jump pad on a short phone. */
@media(max-height:650px) and (orientation:portrait){
  #hud .dcBallot{display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:7px;top:calc(var(--roof) + 48px);padding:7px 8px}
  .dcBallot header{grid-row:1/3;display:grid;align-content:center;gap:0;max-width:58px}
  .dcBallot header strong{font-size:14px}
  .dcBallot header small{font-size:11px;margin:0}
  .dcBallot .dcLoss{margin-top:0;gap:4px;font-size:11px}
  .dcBallot .dcLoss i,.dcBallot .dcLoss em{padding:1px 4px;font-size:11px}
  .dcSuspects{grid-column:1/-1;margin-top:5px;gap:4px}
  #hud .dcPerson{height:clamp(32px,7.2svh,42px)}
}
@media(max-height:520px) and (orientation:landscape){
  #hud .dcReceipt,#hud .dcBallot{top:calc(var(--roof) + 46px);max-width:min(60vw,460px);padding:6px 9px;border-radius:12px}
  #hud .dcBallot{display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:10px}
  .dcBallot header{grid-row:1/3;display:grid;align-content:center;gap:0;max-width:90px}
  .dcBallot header small{margin:0}
  .dcSuspects{grid-column:1/-1}
  .dcLedger header strong{font-size:14px}
  .dcLedger .dcLoss{font-size:11px;margin-top:3px;line-height:1.2}
  .dcLedger .dcLoss i,.dcLedger .dcLoss em{padding:1px 4px;font-size:11px}
  .dcSuspects{gap:3px;margin-top:5px}
  #hud .dcPerson{height:clamp(31px,9.6vh,40px);padding:2px 5px;grid-template-columns:23px minmax(0,1fr) 25px 25px;gap:3px}
  #hud .dcPerson .portrait{width:23px}
  #hud .dcPrint{font-size:11px}
}
@media(max-height:360px) and (orientation:landscape){
  #hud .dcBallot{padding:4px 7px}
  #hud .dcPerson{height:30px}
}
/* Leave an honest gap to the thumbs, including the last row of ten.
   The left stick needs 89px while the two right actions need 139px. */
@media(max-height:520px) and (orientation:landscape) and (max-width:720px){
  #hud:has(+#mobile:not([hidden])) .dcBallot{
    left:calc(50% - 25px);max-width:min(60vw,100vw - 2 * var(--side) - 242px)
  }
  #hud .dcPerson{grid-template-columns:21px minmax(0,1fr) 22px 22px;padding-inline:4px}
  #hud .dcPerson .portrait{width:21px}
}
@media(max-height:520px) and (orientation:landscape) and (max-width:535px){
  #hud:has(+#mobile:not([hidden])) .dcBallot{
    left:50%;max-width:calc(100vw - 2 * var(--side) - 190px)
  }
  #hud[data-scene=dance][data-step=vote]+#mobile #dashKey{
    right:calc(var(--side) + 12px);bottom:calc(var(--bottom) + 150px)!important
  }
}
@media(prefers-reduced-motion:reduce){#hud .dcPerson{transition:none}}
`
