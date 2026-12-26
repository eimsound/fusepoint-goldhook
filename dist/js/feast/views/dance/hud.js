// Beat lane, role card, shouted banners and name tags. Plain DOM above the canvas, so
// text stays sharp on every phone. The keys under the thumbs borrow the same colours.
import {LEDGER_CSS} from './ledger.js'
import {labels} from '../../actions.js'
import {SEATS} from '../../acts/dance-night.js'
import {WINDOW} from '../../acts/dance.js'
const COLOR={J:'#6df08f',S:'#c79bff',F:'#ffb23e',L:'#5fd0ff',R:'#5fd0ff',U:'#5fd0ff',D:'#5fd0ff'}
const NAME={J:'跳',S:'鞠躬',F:'举手',L:'向左',R:'向右',U:'向上',D:'向下'}
const KEY={J:'空格',S:'右键/K',F:'左键/J',L:'A',R:'D',U:'W',D:'S'}
const PAD={J:'jump',S:'dash',F:'fire'}
const TURN={R:0,D:90,L:180,U:270}
const stroke='fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"'
const head=(x,y)=>`<circle cx="${x}" cy="${y}" r="8.5" fill="currentColor"/>`
const GLYPH={
  J:`<g ${stroke}>${head(32,15)}<path d="M32 26v14M32 29 17 17M32 29l15-12M32 40 20 47l3 8M32 40l12 7-3 8"/><path stroke-width="4" opacity=".75" d="M8 50v-9m-4 4 4-5 4 5M56 50v-9m-4 4 4-5 4 5"/></g>`,
  S:`<g ${stroke}>${head(13,35)}<path d="M40 27 22 31M40 27l2 16-3 14M40 27l9 15-2 15M27 31l1 14"/><path stroke-width="4" opacity=".75" d="M12 9q14-6 22 5m0-9v9h-9"/></g>`,
  F:`<g ${stroke}>${head(32,23)}<path d="M32 34v14M32 36 18 27l-2-17M32 36l14-9 2-17M32 48l-7 11M32 48l7 11"/><path stroke-width="4" opacity=".75" d="M7 8 4 4M57 8l3-4M7 17H2M57 17h5"/></g>`,
  L:'<path d="M58 23H34V8L6 32l28 24V41h24z" fill="currentColor"/>'
}
const glyph=c=>TURN[c]==null?`<svg viewBox="0 0 64 64">${GLYPH[c]}</svg>`:`<svg viewBox="0 0 64 64" style="transform:rotate(${TURN[c]-180}deg)">${GLYPH.L}</svg>`
const CSS=`
.dcRoot{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:1;font-weight:800;color:#fff6e4;--n:74px}
.dcRoot.card{z-index:6}
.dcLane{position:absolute;left:50%;top:76px;width:min(660px,94%);height:calc(var(--n) + 34px);transform:translateX(-50%);transition:opacity .25s;border-radius:22px;background:linear-gradient(90deg,#1a0709e0,#1a0709c8 45%,#1a070940 85%,transparent);box-shadow:inset 0 0 0 1.5px #ffc65a44}
.dcLane.off{opacity:0}
.dcHit{position:absolute;left:calc(17px + var(--n)/2);top:50%;width:var(--n);height:var(--n);margin:calc(var(--n)/-2) 0 0 calc(var(--n)/-2);border-radius:24%;box-shadow:0 0 0 3px #fff,0 0 22px #ffc65a99}
.dcHit i{position:absolute;inset:-5px;border-radius:26%;border:3px solid var(--tint,#fff);opacity:0}
.dcNote{position:absolute;left:calc(17px + var(--n)/2);top:50%;width:var(--n);height:var(--n);margin:calc(var(--n)/-2) 0 0 calc(var(--n)/-2);border-radius:24%;background:var(--tint);color:#1c0c10;display:grid;place-items:center;will-change:transform,opacity;box-shadow:0 5px 14px #0008,inset 0 2px 0 #fff9,inset 0 -5px 0 #0002}
.dcNote svg{width:62%;height:62%;margin-bottom:14%}
.dcNote b{position:absolute;bottom:5%;left:0;right:0;text-align:center;font-size:calc(var(--n)*.22);line-height:1.1}
.dcNote kbd{position:absolute;bottom:-19px;left:50%;transform:translateX(-50%);font:700 11px/16px ui-monospace,monospace;color:#ffe6bd;background:#120507d9;padding:0 6px;border-radius:4px;white-space:nowrap}
.dcTouch .dcNote kbd{display:none}
.dcNote.now{outline:3px solid #fff7c0;box-shadow:0 0 16px #fff0a6}
.dcNote kbd{white-space:nowrap}
@media(max-height:480px){.dcNote kbd{font-size:10px}}
.dcSay{position:absolute;left:50%;top:calc(var(--n) + 122px);transform:translateX(-50%);display:flex;gap:10px;align-items:baseline;white-space:nowrap;font-size:27px;font-weight:900;text-shadow:0 2px 0 #3a0a0a,0 0 14px #000c}
.dcSay em{font-style:normal;font-size:19px;color:#ffd45c}
.dcPop{animation:dcPop .5s cubic-bezier(.2,1.8,.4,1) both}
@keyframes dcPop{0%{transform:scale(.3);opacity:0}45%{transform:scale(1.18);opacity:1}100%{transform:scale(1)}}
.dcBanner{position:absolute;left:50%;top:39%;transform:translate(-50%,-50%);text-align:center;white-space:nowrap}
.gun .dcBanner{top:23%!important}.sky .dcBanner{top:74%!important}
.dcBanner b{display:table;margin:auto;font-weight:850;line-height:1.2;color:var(--ink,#ffe9b8);padding:5px 14px;border-radius:12px;background:#101925f5;text-shadow:none}
.dcBanner small{display:inline-block;white-space:pre-line;line-height:1.55;margin-top:6px;padding:7px 15px;border-radius:12px;background:#101925ef;color:#fff1d6;overflow-wrap:anywhere}
#battle .dcRoot .dcBanner{width:max-content;max-width:min(90vw,550px)}
#battle .dcRoot .dcBanner small{max-width:100%;text-wrap:balance}
@media(max-height:480px){#battle .dcRoot .dcBanner small{font-size:12px;line-height:1.3}#battle .sky .dcBanner{top:66%!important}}
.dcCard{position:absolute;left:50%;bottom:calc(env(safe-area-inset-bottom) + 5%);transform:translateX(-50%);width:min(430px,90%);display:flex;gap:15px;align-items:center;padding:13px 18px;border-radius:18px;background:#250b0df2;box-shadow:0 0 0 2px #ffc65a,0 16px 44px #000a}
.dcCard svg{width:66px;height:66px;flex:none}
.dcCard h3{font-size:21px;color:#ffd45c;margin:0 0 3px}.dcCard p{margin:0;font-size:14.5px;line-height:1.5;font-weight:600;color:#ffeeda}.dcCard small{font-size:12px;color:#d9ab8f;font-weight:600}
.dcRole{position:absolute;left:max(14px,env(safe-area-inset-left));top:74px;display:flex;gap:7px;align-items:center;font-size:13px;padding:4px 11px 4px 7px;border-radius:99px;background:#1a0709c4;box-shadow:inset 0 0 0 1px #ffc65a55}
.dcRole svg{width:21px;height:21px}
.dcTag{position:absolute;left:0;top:0;white-space:nowrap;font-size:13px;line-height:1.25;text-align:center;text-shadow:0 1px 2px #000,0 0 5px #000;will-change:transform;transition:opacity .2s}
.dcTag span{display:inline-block;transform:translate(-50%,-100%)}
.dcTag.me{color:#ffd45c}.dcTag.big{font-size:15px}.dcTag.hot span{color:#ffe27a;text-shadow:0 0 8px #ffb23e,0 1px 2px #000}
.dcTag strong{display:table;margin:0 auto 3px;font-size:19px;line-height:1.35;padding:0 9px;border-radius:99px;background:#e0301e;color:#fff;font-weight:900;box-shadow:0 0 0 2px #ffe0a0,0 3px 8px #0009;text-shadow:none}

.dcSeat{position:absolute;top:0;left:0;display:flex;align-items:center;gap:6px;white-space:nowrap;
  padding:5px 10px;border-radius:10px;background:#171f2df2;color:#ffe0a4;border:1px solid #ffcf7f61;
  font:700 14px/1.3 "PingFang SC",system-ui,sans-serif;box-shadow:0 4px 14px #0207154a}
.dcSeat svg{width:18px;height:21px}
.dcSeat.got{color:#dddfe2;border-color:#ffffff35}
.dcSeat.got svg{display:none}
.dcSeat.got:before{content:"✓";color:#78f2d2}
.dcSeat.here{background:#ffd383;color:#311e10;border-color:#fff3ca}
.dcSeat.here:before{color:#784519}
.dcLesson{position:absolute;bottom:max(24px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);border-radius:12px;
  background:#121922ed;padding:7px 14px;display:flex;gap:10px;align-items:center;color:#f8f9f9;font-size:13px;white-space:nowrap}
.dcLesson b{font-size:14px;color:#ffd383}
.dcLesson.done b{color:#78f2d2}
.dcTouch .dcLesson{bottom:max(6vh,env(safe-area-inset-bottom))}
@media(max-width:700px) and (orientation:portrait){
  .dcTouch .dcLesson{bottom:auto;top:174px}
  .dcSeat{font-size:12px;padding:4px 7px;gap:4px}
}
@media(max-height:520px){
  .dcSeat{font-size:11px;padding:3px 7px;gap:3px}
  .dcSeat svg{width:12px;height:15px}
  .dcLesson{bottom:max(8px,env(safe-area-inset-bottom));font-size:11px}
  #battle .dcRoot:has(.dcLane.off) .dcRole{left:auto;right:max(9px,env(safe-area-inset-right))}
}
#mobile .dcKey{transition:background-color .12s,box-shadow .12s;background-color:color-mix(in srgb,var(--dc) 34%,#1a0d10bb)!important;border-color:var(--dc)!important;font-weight:800}
#mobile .dcHot{background-color:var(--dc)!important;color:#1c0c10!important;box-shadow:0 0 0 7px color-mix(in srgb,var(--dc) 42%,transparent),0 0 34px var(--dc)!important;text-shadow:none!important}
@media(max-width:760px) and (orientation:portrait){.dcRoot{--n:70px}.dcLane{top:98px;width:96%}.dcSay{top:calc(var(--n) + 140px);font-size:25px}.dcRole{top:auto;bottom:calc(env(safe-area-inset-bottom) + 218px)}.dcTag{font-size:11px}.dcTag.big{font-size:13px}.dcBanner{top:36%}.sky .dcBanner{top:60%!important}}
@media(max-height:480px){.dcRoot{--n:54px}.dcLane{top:44px;width:min(430px,56%);height:calc(var(--n) + 16px)}.dcSay{top:calc(var(--n) + 62px);font-size:21px}.dcRole{top:52px;font-size:12px}.dcTag{font-size:11px}.dcCard{bottom:3%;padding:8px 14px}.dcCard svg{width:48px;height:48px}.dcCard h3{font-size:17px}.dcCard p{font-size:13px}.dcBanner{top:46%}}
`
const FACE={
  good:'<circle cx="32" cy="32" r="27" fill="#ffd45c"/><circle cx="32" cy="32" r="27" fill="none" stroke="#5a2a0a" stroke-width="3"/><circle cx="23" cy="28" r="6.5" fill="#fff" stroke="#5a2a0a" stroke-width="2.5"/><circle cx="41" cy="28" r="6.5" fill="#fff" stroke="#5a2a0a" stroke-width="2.5"/><circle cx="25" cy="28" r="2.6" fill="#241008"/><circle cx="43" cy="28" r="2.6" fill="#241008"/><path d="M24 44q8 4 16-1" fill="none" stroke="#5a2a0a" stroke-width="3.4" stroke-linecap="round"/>',
  thief:'<circle cx="32" cy="32" r="27" fill="#ffd45c"/><circle cx="32" cy="32" r="27" fill="none" stroke="#5a2a0a" stroke-width="3"/><path d="M6 25q26-9 52 0l-2 10q-10 5-19 0l-5-4-5 4q-9 5-19 0z" fill="#241018"/><circle cx="22" cy="29.500" r="3.200" fill="#fff"/><circle cx="42" cy="29.500" r="3.200" fill="#fff"/><path d="M20 43q12 12 24 0-12 4-24 0z" fill="#a5261a" stroke="#5a2a0a" stroke-width="2.600"/><circle cx="47" cy="47" r="3" fill="#fff"/><circle cx="51" cy="42" r="2" fill="#fff"/>'
}
const PACKET='<svg viewBox="0 0 22 26" aria-hidden="true"><rect x="1" y="1" width="20" height="24" rx="4" fill="#cf4231"/><path d="M2 7Q11 17 20 7" stroke="#ffd484" stroke-width="1.5" fill="none"/><circle cx="11" cy="12" r="4" fill="#ffd484"/><path d="M11 10v4" stroke="#c6602c" stroke-width="1.5"/></svg>'
const CARDS={
  good:['老实人','走到桌边，按住查席。查中多得 3 分。对照两晚的脚印找偷吃鬼。'],
  thief:['偷吃鬼','走到桌边，按住夹菜。跟人群一起走，贪吃会留下更清楚的脚印。']
}
const el=(tag,cls,html='')=>{const e=document.createElement(tag);e.className=cls;e.innerHTML=html;return e}
export class Prompts{
  constructor(){
    this.root=el('div','dcRoot card');this.style=el('style','');this.style.textContent=CSS+LEDGER_CSS;this.root.append(this.style)
    this.lane=el('div','dcLane off','<div class="dcHit"><i></i></div>');this.hit=this.lane.querySelector('i');this.say=el('div','dcSay');this.say.hidden=true
    this.banner=el('div','dcBanner');this.banner.hidden=true;this.card=el('div','dcCard');this.card.hidden=true;this.role=el('div','dcRole');this.role.hidden=true

    this.seats=SEATS.map(seat=>{
      const e=el('div','dcSeat',PACKET+'<span>'+seat.name+'</span>')
      e.hidden=true;this.root.append(e);return e
    })
    this.lesson=el('div','dcLesson','<span></span><b></b>');this.lesson.hidden=true;this.root.append(this.lesson)
    this.tags=new Map();this.notes=new Map();this.root.append(this.lane,this.say,this.banner,this.card,this.role)
    ;(document.getElementById('battle')||document.body).append(this.root);this.pads=new Map();this.findPads();this.bannerT=0;this.sayT=0;this.labels=''
  }
  // The match page rebuilds the thumb keys between phases, so look again every frame.
  findPads(){
    const pad=document.querySelector('#mobile [data-pad=move]');if(pad===this.pad)return
    this.pad=pad;this.pads.clear();this.labels='';this.touch=!!pad;this.root.classList.toggle('dcTouch',this.touch)
  }
  // ---- beat lane -------------------------------------------------------------
  beats(moves,now,res,on,lag=0){
    this.findPads()
    this.lane.classList.toggle('off',!on);if(this.laneW==null||this.wide!==innerWidth||this.tall!==innerHeight){this.wide=innerWidth;this.tall=innerHeight;this.laneW=this.lane.clientWidth;this.n=this.lane.firstChild.clientWidth||70}
    this.lesson.hidden=!on
    if(on&&this.lastLesson!==res){
      this.lastLesson=res
      const n=[...res].filter(q=>q!=='0').length
      this.lesson.classList.toggle('done',n>=3)
      this.lesson.firstChild.textContent=n>=3?'首个红包翻倍了':'跟对三拍，首个红包翻倍'
      this.lesson.lastChild.textContent=n>=3?'✓':n+' / 3'
    }
    const rate=Math.max(this.n*1.12/.9,(this.laneW-this.n)/3.1),keep=new Set();let hot=''
    if(on)moves.forEach(([t,code],i)=>{
      const left=t-now,done=res[i];if(left>3.4||left<-.6)return
      const key=t.toFixed(2)+i+code;keep.add(key);let e=this.notes.get(key)
      if(!e){e=el('div','dcNote',glyph(code)+`<b>${NAME[code]}</b><kbd>${KEY[code]}</kbd>`);e.style.setProperty('--tint',COLOR[code]);this.lane.append(e);this.notes.set(key,e)}
      const x=left>0?left*rate:done==null?left*rate*.55:0,k=done==null?1:Math.max(0,1+left*2.2+.1)
      e.style.transform=`translateX(${x.toFixed(1)}px) scale(${(done>0?1.32-.25*k:left<.5&&left>0?1.04:.94)})`+(done==='0'?` rotate(${14*(1-k)}deg) translateY(${(1-k)*40}px)`:'')
      e.style.opacity=done==null?left<0?Math.max(0,1+left*3):Math.min(1,(3.4-left)*3):k*k;e.style.filter=done==='0'?'grayscale(1)':''
      e.classList.toggle('now',done==null&&Math.abs(left+lag)<=WINDOW)
      if(!hot&&done==null&&left+lag>=-WINDOW&&left<.62){hot=code;const s=Math.max(0,left/.62);this.hit.style.cssText=`--tint:${COLOR[code]};opacity:${1-s*.6};transform:scale(${1+s*.75})`}
    })
    if(!hot)this.hit.style.opacity=0
    for(const [k,e] of this.notes)if(!keep.has(k)){e.remove();this.notes.delete(k)}
    if(on)this.keys(hot,true);return hot
  }
  judged(q,streak,verdict){
    // The tile already acknowledges ordinary steps. Reserve a word for
    // a correction or a combo milestone instead of printing every beat.
    if((q==='2'||q==='1'&&verdict!=='稍早'&&verdict!=='稍晚')&&streak%4!==0)return
    const [text,ink]=q==='2'?['完美','#ffe27a']:q==='1'?['不错','#a9f5b8']:['哎呀','#ff8a78']
    const label=el('span','dcPop');label.style.color=ink;label.textContent=verdict||text
    this.say.replaceChildren(label)
    if(q!=='0'&&streak>1&&streak%4===0){const combo=el('em','');combo.textContent=streak+' 连';this.say.append(combo)}
    this.say.hidden=false;this.sayT=.43
  }
  // ---- thumb keys --------------------------------------------------------------
  keys(hot,dancing,mode='',mine={}){
    if(!this.touch)return
    const [fire,dash,jump]=labels({actId:'dance',act:{step:mode,mine}})
    const label={fire,dash,jump}
    const sig=JSON.stringify([label,hot,dancing,mode]);if(sig===this.labels)return;this.labels=sig
    for(const [code,pad] of Object.entries(PAD)){
      const k=document.querySelector(`#mobile [data-pad=${pad}]`);if(!k)continue
      if(!this.pads.has(k))this.pads.set(k,k.innerHTML)
      if(k.textContent!==label[pad])k.textContent=label[pad]
      k.style.setProperty('--dc',mode==='vote'&&pad==='dash'?'#ff5a3c':COLOR[code]);k.classList.toggle('dcKey',dancing||!!mode);k.classList.toggle('dcHot',hot===code)
    }
    const j=document.querySelector('#mobile [data-pad=move]')
    if(j){const at={L:'0% 50%',R:'100% 50%',U:'50% 0%',D:'50% 100%'}[hot];j.style.backgroundImage=at?`radial-gradient(circle at ${at},${COLOR.L},#5fd0ff55 45%,transparent 68%)`:'';j.style.boxShadow=at?`0 0 26px ${COLOR.L}`:''}
  }
  // ---- cards and shouts -----------------------------------------------------------
  identity(role,mates,show,front,count){
    this.root.classList.toggle('card',front)
    const key=role+mates+show+count;if(key===this.cardKey)return;this.cardKey=key
    const face=`<svg viewBox="0 0 64 64">${FACE[role==='good'?'good':'thief']}</svg>`,[title,text]=CARDS[role]||CARDS.good
    this.card.hidden=!show
    if(show){
      this.card.innerHTML=face+'<div><h3></h3><p></p></div>'
      this.card.querySelector('h3').textContent='重新发牌 · '+title
      this.card.querySelector('p').textContent=text+(mates?' 同伙是'+mates+'。':'')
    }
    this.role.hidden=show;this.role.innerHTML=face
    this.role.append(title+(mates?' · 同伙 '+mates:count>1?' · 双贼':''))
  }
  stations(dark,mine,project){
    this.seats.forEach((e,i)=>{
      e.hidden=!dark
      if(!dark)return
      const seat=SEATS[i],got=!!(mine.packets&(1<<i)),here=mine.zone===i
      const [x,y]=project({x:seat.x,y:innerWidth<innerHeight?3.42:2.12,z:-5.35})
      e.classList.toggle('got',got);e.classList.toggle('here',here)
      e.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px) translate(-50%,-100%)'
      const label=seat.name+(mine.watch===i?' · 已查':mine.seat===i?' · '+mine.bites+'盘':'')
      if(e.lastChild.textContent!==label)e.lastChild.textContent=label
    })
  }
  shout(text,small='',ink='',time=1.5){
    const box=el('div','dcPop'),title=el('b','')
    title.textContent=text;box.append(title)
    if(small){const detail=el('small','');detail.textContent=small;box.append(detail)}
    this.banner.replaceChildren(box);this.banner.style.setProperty('--ink',ink||'#ffe9b8');this.banner.hidden=false;this.bannerT=time
  }
  // ---- labels that follow the 3D scene ---------------------------------------------
  tag(id,x,y,text,{me=false,big=false,votes=0,alpha=1,hot=false}={}){
    let e=this.tags.get(id);if(!e){e=el('div','dcTag','<span></span>');this.tags.set(id,e);this.root.append(e)}
    const key=text+me+big+votes+hot;if(e.key!==key){e.key=key;e.className='dcTag'+(me?' me':'')+(big?' big':'')+(hot?' hot':'');e.firstChild.textContent=text;if(votes){const s=el('strong','dcPop');s.textContent=votes+' 票';e.firstChild.prepend(s)}}
    e.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;e.style.opacity=alpha;e.live=true
  }
  sweepTags(){for(const [id,e] of this.tags){if(!e.live){e.remove();this.tags.delete(id)}else e.live=false}}
  tick(dt){
    if(this.sayT>0&&(this.sayT-=dt)<=0)this.say.hidden=true
    if(this.bannerT>0&&(this.bannerT-=dt)<=0)this.banner.hidden=true
  }
  dispose(){
    this.root.remove()
    for(const k of document.querySelectorAll('#mobile [data-pad]')){k.classList.remove('dcKey','dcHot');k.style.boxShadow=k.style.backgroundImage='';if(this.pads.has(k))k.innerHTML=this.pads.get(k)}
  }
}
export {COLOR}
