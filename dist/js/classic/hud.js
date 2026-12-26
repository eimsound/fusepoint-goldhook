// Heads-up display, briefing, card draft and leaderboard of the party games.
import {SignalRail,meter} from '../play/signals.js'
import {classicEvent,classicSignal,instrument} from './status.js'
import {MODES,CARDS} from '../sim.js'
import {heads} from '../art/heads.js'
import {CAST} from '../cast.js'
import {FESTIVAL,STEAL,actionsFor,guardTower,distance,handTarget,REACH,TOWER,WIND,MAGNET,expressRange,canSprint,jumpThreat,inspectTarget} from './rules.js'
import {icon} from '../icons.js'
import {TEAM,TEAM_NAME} from './decals.js'
const $=id=>document.getElementById(id)
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const set=(e,s)=>{if(e&&e.textContent!==String(s))e.textContent=s}
const html=(e,s)=>{if(e&&e.raw!==s){e.raw=s;e.innerHTML=s}}
const face=(p,cls='')=>{const c=CAST[p.skin]||CAST[0];return `<i class="pFace ${cls}" data-cast="${c.id}" role="img" aria-label="${esc(c.name)}" style="--c:${c.coat};--t:${c.trim}"></i>`}
const svg=s=>`<svg viewBox="0 0 48 48" aria-hidden="true">${s}</svg>`
const R='#e2392b',D='#8e1712',G='#ffc850',O='#ff8a2a',W='#fff3dc',K='#3a1210'
const rocket=(x,y,a,s=1)=>`<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path d="M-1 12v13" stroke="#b98a4a" stroke-width="2"/><rect x="-4" y="-8" width="8" height="20" rx="2" fill="${R}"/><path d="M-6-7 0-18 6-7z" fill="${G}"/><path d="M-4-2h8M-4 6h8" stroke="${G}" stroke-width="2"/></g>`
const PICTURE={
  turret:svg(`<rect x="8" y="20" width="26" height="20" rx="6" fill="${W}"/><path d="M8 25h26v6H8z" fill="${R}"/><circle cx="17" cy="35" r="1.8" fill="${K}"/><circle cx="26" cy="35" r="1.8" fill="${K}"/><path d="M19 37q2.500 2 5 0" stroke="${K}" stroke-width="1.500" fill="none"/><path d="m17 19 20-9 3 7-19 8z" fill="#58606a"/><path d="m35 10 4-2 4 9-4 2z" fill="${G}"/><circle cx="13" cy="41" r="4" fill="${D}"/><circle cx="29" cy="41" r="4" fill="${D}"/>`),
  barrage:svg(rocket(13,24,-24,.86)+rocket(35,24,24,.86)+rocket(24,20,0,1.05)),
  shield:svg(`<path d="M24 5c-3 0-4 3-4 4-7 2-9 9-9 16 0 6-2 9-4 11h34c-2-2-4-5-4-11 0-7-2-14-9-16 0-1-1-4-4-4z" fill="${G}"/><path d="M11 25h26M9 31h30" stroke="${D}" stroke-width="2"/><path d="M17 14q-3 5-2 9" stroke="${W}" stroke-width="2.500" fill="none"/><circle cx="24" cy="40" r="4" fill="${O}"/>`),
  charge:svg(`<path d="M24 2c4 5 9 4 12 9 6 0 8 6 7 12 4 6 0 11-3 15-3 6-9 6-16 7-7-1-13-1-16-7-4-4-6-10-3-15-1-7 2-11 7-12 4-4 8-4 12-9z" fill="${O}"/><path d="M24 8c4 3 13 6 13 17a13 13 0 0 1-26 0C11 14 20 11 24 8z" fill="${G}"/><circle cx="24" cy="26" r="11" fill="${D}"/><circle cx="24" cy="26" r="7.500" fill="none" stroke="${G}" stroke-width="2"/><path d="M24 15v22M13 26h22" stroke="${G}" stroke-width="2"/>`),
  rapid:svg(`<path d="M10 7q14 8 28 32" stroke="#c9a36a" stroke-width="2" fill="none"/>${[[13,9,-50],[20,15,-44],[27,23,-38],[33,32,-32]].map(([x,y,a],i)=>`<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-10" y="-3.500" width="9" height="7" rx="1.500" fill="${i%2?G:R}"/><rect x="1" y="-3.500" width="9" height="7" rx="1.500" fill="${i%2?R:G}"/></g>`).join('')}<path d="m40 36 2 4 4 1-4 2-1 4-3-3-4 1 2-4-2-4 4 1z" fill="${W}"/>`),
  boots:svg(`<path d="M15 8h13l1 14q9 2 12 8v6H12z" fill="${R}"/><path d="M14 7h15v6H14z" fill="${W}"/><path d="M11 35h31v4H11z" fill="${K}"/><path d="M3 42q8-4 14 0t14 0 14 0" stroke="${G}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M3 18h8M1 25h9M4 32h6" stroke="${O}" stroke-width="2.500" stroke-linecap="round"/>`),
  power:svg(`<path d="m24 2 5 7 9-2-1 9 8 4-6 7 4 8-9 1-1 9-9-3-8 5-3-9-9-1 3-9-5-7 8-4 0-9 8 1z" fill="${O}"/><path d="M14 20q0-3 3-3t3 2q1-3 4-3 2 0 3 3 1-2 3-2 3 0 3 3v3q3 0 3 4 0 9-10 10-11 0-12-9z" fill="#f3b98f"/><path d="M20 19v6m7-6v6m6-3v4M15 27h12q3 0 3 3" stroke="#9c5a3a" stroke-width="1.700" fill="none"/>`),
  bounce:svg(`<path d="M5 41h38" stroke="${D}" stroke-width="5"/><path d="M6 9 18 36 31 12l11 22" stroke="${G}" stroke-width="3" stroke-dasharray="5 3.500" fill="none"/><g transform="translate(30 13) rotate(24)">${'<rect x="-4" y="-7" width="8" height="15" rx="2" fill="'+R+'"/><path d="M-6-6 0-14 6-6z" fill="'+G+'"/>'}</g><path d="m14 31 4 6 5-5" stroke="${O}" stroke-width="3" fill="none"/>`),
  armor:svg(`<path d="M11 20 8 8l10 5h12l10-5-3 12q5 8 2 15-5 7-15 7T9 35q-3-7 2-15z" fill="#d79a52"/><path d="M16 29q8-6 16 0 2 8-8 9-10-1-8-9z" fill="${W}"/><path d="M12 17q5-3 9 1M36 17q-5-3-9 1" stroke="${K}" stroke-width="2" fill="none"/><path d="M14 23h6M28 23h6" stroke="${K}" stroke-width="3" stroke-linecap="round"/><path d="M21 29h6l-3 3z" fill="${K}"/><path d="M9 38h30v5H9z" fill="${R}"/><circle cx="24" cy="42" r="3" fill="${G}"/>`)
}
export const cardPicture=id=>PICTURE[id]||''
const GUARD='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 3 6q0 12 9 16 9-4 9-16z" fill="currentColor"/><path d="M12 6v12M7 10h10" stroke="#5a1410" stroke-width="2"/></svg>'
const RAID='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9q0 9 8 9 7 0 7-8l3-1-3-2q-1-4-4-3-3 1-3 5-3 2-8 0z" fill="currentColor"/><path d="m15 4 1-3 1 2 2-1-1 3M9 18l-1 4m5-4 1 4" stroke="currentColor" stroke-width="1.600" fill="none"/><circle cx="17" cy="7" r="1" fill="#5a1410"/></svg>'
const art=(s,i)=>s.mode==='zone'?i?RAID:GUARD:icon(FESTIVAL[s.mode].icons[i])
const CSS=`
${CAST.map(c=>`.pFace[data-cast="${c.id}"]{--portrait:url("data:image/png;base64,${heads[c.id]}")}`).join('')}
#pLens{font-size:12px;font-weight:800;letter-spacing:0;white-space:nowrap}
#hud,#mobile,#phase{--gold:#ffcf6b;--lac:#3b0d11;--ink2:#1d0609;font-family:"PingFang SC","Microsoft YaHei",system-ui,sans-serif}
#battle .kai{font-family:"STKaiti","KaiTi","Kaiti SC","FZKai-Z03","PingFang SC","Microsoft YaHei",serif;font-weight:900}
.pFace{display:inline-grid;place-items:center;width:1.9em;height:1.9em;border-radius:50%;flex:none;font-style:normal;font-weight:800;font-size:13px;color:#fff;background:var(--portrait) center/100% no-repeat,var(--c);image-rendering:pixelated;border:2px solid var(--t);text-shadow:0 1px 2px #000a}
.pTop{position:absolute;left:max(14px,env(safe-area-inset-left));right:max(14px,env(safe-area-inset-right));top:max(12px,env(safe-area-inset-top));display:flex;justify-content:space-between;align-items:flex-start}
.lac{background:linear-gradient(#5a1619f0,#320a0ef0);border:1.500px solid #e0a94a;box-shadow:inset 0 0 0 2px #2a070b,inset 0 0 0 3px #e0a94a55,0 4px 14px #0007;color:#fff3e0}
.pMe{display:flex;align-items:center;gap:9px;padding:6px 15px 6px 8px;border-radius:26px;text-align:left}
.pMe .pFace{font-size:16px}.pMe b{display:block;font-size:19px;line-height:1.1;font-variant-numeric:tabular-nums}.pMe small{display:block;font-size:11.500px;color:#f3cfa4;line-height:1.3;margin-top:2px}
.pMid{position:absolute;left:50%;top:0;transform:translateX(-50%);display:grid;justify-items:center;gap:5px;width:max-content;max-width:min(62vw,560px)}
.pClock{display:flex;align-items:center;border-radius:15px;overflow:hidden;min-height:44px}
.pClock>b{padding:2px 16px;font-size:26px;min-width:64px;text-align:center;font-variant-numeric:tabular-nums;color:var(--gold)}.pClock.hot>b{color:#ff8a5a;}
.pClock span{align-self:stretch;display:grid;place-items:center;min-width:48px;padding:0 10px;font-size:23px;font-weight:900;color:#fff;background:var(--k)}.pClock span small{font-size:10px;line-height:1;font-weight:700;opacity:.9;margin-bottom:-3px}.pClock span.mine{box-shadow:inset 0 -4px #ffe08a}
.pLine{padding:5px 15px 6px;border-radius:14px;background:#1d0609d9;font-size:14.500px;font-weight:700;color:#ffeed6;text-align:center;line-height:1.35;border:1px solid #e0a94a66;text-wrap:balance}
.pBar{width:min(260px,52vw);height:8px;border-radius:8px;background:#1d0609d9;border:1px solid #e0a94a88;overflow:hidden}.pBar i{display:block;height:100%;width:100%;transform-origin:0 50%;background:var(--k)}
.pTools{display:flex;gap:8px}.pTools button{width:44px;height:44px;border-radius:50%}.pTools svg{width:21px;height:21px}
.pKeys{position:absolute;left:50%;bottom:max(14px,env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;gap:13px;align-items:flex-end}
.pKey{display:grid;justify-items:center;gap:4px;font-size:12px;font-weight:700;color:#ffeed6;text-shadow:0 1px 3px #000}
.pKey i{position:relative;display:grid;place-items:center;width:50px;height:50px;border-radius:50%;color:var(--gold);overflow:hidden;font-style:normal}.pKey i svg{width:25px;height:25px}.pKey i:after{content:"";position:absolute;inset:0;background:conic-gradient(#0a0204c9 var(--progress,0deg),transparent 0)}
.pKey.idle,#mobile button.idle{opacity:.3;pointer-events:none}
.pKey.intercept i,#mobile button.intercept{outline:3px solid #89ffdf;box-shadow:0 0 16px #00e6b8aa}
.pKey.off i{filter:saturate(.35)}
.pKey i,#mobile button[data-pad]{transition:scale .1s ease-out,filter .1s ease-out}
.pKey.pressing i,#mobile button.pressing{scale:.88;filter:brightness(1.4);transition-duration:.04s}
.pKey.pressing kbd{background:#ffcd62}
.pKeys .pKey span{border-radius:12px;padding:4px 7px;background:#270b10bd}
.pBar{position:relative}
.pBar.wind:after,.pBar.beat:after{content:"";position:absolute;top:0;bottom:0;width:2px;left:var(--edge);background:#fff;box-shadow:0 0 3px #2d1106}
.pBar.beat:after{right:0;width:auto;background:#71ffc468;border-left:2px solid #fff}
#mobile button.aim{outline:3px solid #ffe276}
#battle .pKeys .cue.onBeat i,#battle #mobile .cue.onBeat{outline-color:#fff;box-shadow:0 0 0 8px #ffcb3ca1,0 0 26px #ffdc54;filter:brightness(1.3)}
@media(prefers-reduced-motion:reduce){.pLine.hot,.pClock.hot>b{animation:none}.pKey.pressing i,#mobile button.pressing{scale:1}}.pKey kbd{font:700 11px/1 ui-monospace,monospace;padding:3px 6px;border-radius:5px;background:#ffeed6;color:#4a1210;text-shadow:none}
.pCards{position:absolute;left:max(14px,env(safe-area-inset-left));bottom:max(14px,env(safe-area-inset-bottom));display:flex;gap:6px}
.pCards i{width:40px;height:40px;border-radius:10px;padding:4px}.pCards svg{width:100%;height:100%;display:block}
.touch .pCards{bottom:auto;top:62px;gap:4px}.touch .pCards i{width:27px;height:27px;padding:2px;border-radius:7px}
.pVote{position:absolute;left:50%;top:104px;transform:translateX(-50%);width:min(95vw,590px);padding:10px;border-radius:16px;display:grid;gap:8px}
.pSample{font-size:12px;color:#ffdc9f;text-align:center;line-height:1.3;overflow-wrap:anywhere}
.pVote h3{margin:0;font-size:15px;text-align:center;color:var(--gold)}.pVote>div{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
.pVote button{display:grid;justify-items:center;gap:1px;padding:5px 2px 4px;border-radius:10px;background:#1d060999;border:1.500px solid #e0a94a44;color:#ffeed6;font-size:12px;min-height:58px}.pVote button b{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pVote button small{font-size:10.500px;color:#ffb49a;line-height:1.2}
.pVote button.on{background:#c3261a;border-color:#ffe08a}.pVote button.on small{color:#fff}.pVote .pFace{font-size:12px}
.pVote.done{top:auto;bottom:124px;width:max-content;max-width:94vw;padding:8px 20px;pointer-events:none}.pVote.done>div{display:flex;align-items:center;justify-content:center;gap:10px;font-size:20px;font-weight:800}.pVote.done .pFace{font-size:17px}.pVote.done small{font-size:14px;color:#ffcfae}
.pBoard{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(94vw,520px);max-height:92%;overflow:auto;padding:14px 16px;border-radius:18px;pointer-events:auto;z-index:4}
.pBoard h3{margin:0 0 8px;font-size:22px;text-align:center;color:var(--gold)}
.pRow{display:grid;grid-template-columns:26px 30px minmax(0,1fr) auto 54px 60px;gap:8px;align-items:center;padding:4px 6px;border-radius:9px;font-size:14px;font-weight:650}.pRow.me{background:#ffcf6b2e;color:#ffe9b4}.pRow>b:last-child,.pRow>span:nth-last-child(2){text-align:right;font-variant-numeric:tabular-nums}
.pRow .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pRow .cs{display:flex;gap:2px}.pRow .cs svg{width:19px;height:19px}.pRow.head{color:#e8b98a;font-size:12px}.pRow u{text-decoration:none;font-weight:900}
#mobile button[data-pad]{color:#fff6e0;font-weight:800;background:linear-gradient(#7a1c1ecc,#3b0d11cc);border:2px solid #f0bd5e;font-size:12px}#mobile button[data-pad] svg{width:30px;height:30px;color:var(--gold)}
#mobile #fireKey,#mobile #dashKey{font-weight:900;font-size:17px;color:#fff}
#mobile #fireKey{background:linear-gradient(#e2502fd9,#a01d17d9);border-color:#ffe0a0}#mobile #fireKey svg{width:38px;height:38px}#mobile #fireKey.aim{box-shadow:0 0 0 7px #ffcf6b55}
#mobile #joystick{background:radial-gradient(#7a1c1e66,#3b0d1199);border:2px solid #f0bd5ecc}#mobile #stick{background:radial-gradient(circle at 36% 30%,#fff3c8,#eaa93c)}
.pKeys [hidden],#mobile button[hidden]{display:none}
.pKeys.drums #kFire i,#mobile #fireKey.drum{background:#a6211d;color:#ffdfae}
.pKeys.drums #kDash i,#mobile #dashKey.drum{background:#144c94;color:#c8f6ff}
#mobile.rhythm #fireKey{right:auto;left:calc(var(--side) + 98px);width:69px;height:69px;bottom:calc(var(--bottom) + 15px)!important}
#mobile.rhythm #dashKey{right:var(--side);left:auto;width:90px;height:90px;bottom:var(--bottom)!important}
.pKeys.drums .cue i,#mobile button.drum.cue{outline:3px solid #ffed93;box-shadow:0 0 14px #ffd63396}
#phase.intro{background:none;place-items:end center;padding-bottom:max(5vh,24px)}
.pBrief{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:8px 22px;align-items:center;width:min(94vw,760px);padding:17px 26px;border-radius:22px;animation:pUp .42s cubic-bezier(.2,1.500,.4,1) both}
@keyframes pUp{from{opacity:0;transform:translateY(60px) scale(.9)}to{opacity:1;transform:none}}
.pBrief .no{display:grid;justify-items:center;font-size:12.500px;color:#f3cfa4;font-weight:700}.pBrief .no svg{width:46px;height:46px;color:var(--gold)}
.pBrief h1{margin:0;font-size:clamp(28px,4.600vw,46px);line-height:1.1;color:var(--gold);text-shadow:0 3px 0 #2a070b;letter-spacing:.05em}.pBrief p{margin:5px 0 0;font-size:17px;font-weight:700;line-height:1.45}.pBrief p small{display:block;font-size:14px;font-weight:600;color:#f6d7b4}
#phase .pBrief .n{font-size:74px;line-height:1;color:#fff;min-width:.8em;text-align:center;text-shadow:0 4px 0 #a01d17}
.pBrief .role{grid-column:1/-1;border-top:1px dashed #e0a94a77;padding-top:8px;font-size:15px;font-weight:700;text-align:center;color:#ffeed6}.pBrief .role b{color:var(--gold)}
#phase.draft{background:linear-gradient(#14040a99,transparent 24%,transparent 45%,#14040ad9);backdrop-filter:none;display:block;padding:0;overflow:hidden}
.pDraft{position:absolute;inset:max(12px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(14px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));display:grid;grid-template:auto minmax(0,1fr) auto/minmax(0,1fr) auto;gap:8px 16px}
.pDraft header{grid-column:1/-1;display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.pDraft h1{margin:0;font-size:32px;line-height:1.15;color:var(--gold);text-shadow:0 3px 0 #2a070b}.pDraft h1 small{display:block;font:700 15px/1.4 "PingFang SC","Microsoft YaHei",sans-serif;color:#fff1da}
.pDraft .wait{display:grid;place-items:center;width:60px;height:60px;border-radius:50%;font-size:29px;flex:none;color:#fff}
.pRank{grid-column:2;grid-row:2;align-self:start;width:252px;padding:8px 10px;border-radius:14px;display:grid;gap:1px;background:#1d0609b8;border:1px solid #e0a94a66}
.pRank div{display:grid;grid-template-columns:20px 24px minmax(0,1fr) auto 40px;gap:6px;align-items:center;font-size:13px;font-weight:650;padding:1.500px 4px;border-radius:7px}.pRank div.me{background:#ffcf6b33;color:#ffe9b4}.pRank .pFace{font-size:10px}.pRank span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pRank em{font-style:normal;color:#f0c49a;font-size:12px}.pRank u{text-decoration:none;color:var(--gold);text-align:right;font-weight:800}
.pPick{grid-column:1/-1;grid-row:3;display:grid;gap:8px;justify-items:center}.pPick>p{margin:0;font-size:16px;font-weight:800;color:#fff1da;text-shadow:0 2px 4px #000}
.pDeck{display:grid;grid-template-columns:repeat(3,minmax(0,250px));gap:14px;justify-content:center;width:100%}
.pCard{position:relative;display:grid;justify-items:center;align-content:start;gap:6px;padding:14px 14px 13px;border-radius:16px;white-space:normal;color:#5a1512;background:linear-gradient(#fff6e0,#f6d9a4);border:3px solid #c8372a;box-shadow:inset 0 0 0 3px #fff6e0,inset 0 0 0 4.500px #e0a94a,0 8px 20px #0008;transition:transform .16s,box-shadow .16s}
.pCard svg{width:74px;height:74px;filter:drop-shadow(0 3px 2px #7a1c1e55)}.pCard b{font-size:21px;line-height:1.1}.pCard em{font-style:normal;font-size:13.500px;line-height:1.45;font-weight:600;color:#74382a}.pCard kbd{position:absolute;left:11px;top:10px;font:800 12px/1 ui-monospace,monospace;padding:4px 7px;border-radius:6px;background:#c8372a;color:#fff}
.pCard:hover{transform:translateY(-6px)}.pCard.on{transform:translateY(-10px);border-color:#ffb52e;box-shadow:inset 0 0 0 3px #fff6e0,inset 0 0 0 4.500px #e0a94a,0 0 0 4px #ffcf6b,0 0 34px #ffb52ecc}
.pCard.on:after{content:"要这张";position:absolute;right:-9px;top:-12px;padding:4px 11px;border-radius:12px;background:#d3281c;color:#fff;font-size:13px;font-weight:800;transform:rotate(7deg);box-shadow:0 2px 6px #0007}.pDeck.set .pCard:not(.on){filter:brightness(.7)}
@media(max-width:760px) and (orientation:portrait){
 .pMe{padding:4px 11px 4px 5px;gap:6px}.pMe b{font-size:16px}.pMe small{font-size:10.500px}.pMe .pFace{font-size:14px}.pTools button{width:38px;height:38px}
 .pMid{top:50px;max-width:94vw}.pClock{min-height:36px}.pClock>b{font-size:21px;min-width:54px;padding:1px 12px}.pClock span{font-size:18px;min-width:42px}.pLine{font-size:13.500px;padding:4px 12px}
 .touch .pCards{top:52px}.pVote{top:142px}.pVote.done{bottom:236px}
 .pBrief{grid-template-columns:auto minmax(0,1fr);padding:15px 17px;gap:7px 14px}#phase .pBrief .n{position:absolute;right:16px;top:-78px;font-size:84px}.pBrief p{font-size:15.500px}.pBrief .role{font-size:13.500px}
 .pDraft h1{font-size:25px}.pDraft .wait{width:50px;height:50px;font-size:24px}.pRank{width:186px}.pRank div{grid-template-columns:16px minmax(0,1fr) 26px;font-size:12px;gap:5px}.pRank .pFace,.pRank em{display:none}
 .pDeck{grid-template-columns:minmax(0,1fr);gap:9px;max-width:440px}.pCard{grid-template-columns:62px minmax(0,1fr);justify-items:start;text-align:left;align-items:center;padding:9px 14px 9px 12px;gap:0 12px;align-content:center;min-height:82px}.pCard svg{grid-row:1/3;width:58px;height:58px}.pCard b{align-self:end;font-size:19px}.pCard em{align-self:start;font-size:13px}.pCard kbd{display:none}.pCard.on{transform:scale(1.020)}.pCard:hover{transform:none}
 .pRow{grid-template-columns:20px 26px minmax(0,1fr) auto 38px 44px;gap:5px;font-size:13px}
}
@media(max-height:520px) and (orientation:landscape){
 .pTop{top:max(7px,env(safe-area-inset-top))}.pMe{padding:3px 11px 3px 5px;gap:6px}.pMe b{font-size:15px}.pMe small{font-size:10px;margin-top:0}.pMe .pFace{font-size:12px}.pTools button{width:36px;height:36px}
 .pMid{gap:3px;grid-auto-flow:row}.pClock{min-height:30px;border-radius:11px}.pClock>b{font-size:19px;min-width:48px;padding:0 10px}.pClock span{font-size:16px;min-width:38px}.pClock span small{display:none}.pLine{font-size:12px;padding:2px 11px 3px}.pBar{height:6px}
 .touch .pCards{top:47px}.pVote{top:66px;padding:6px 8px;gap:4px;width:min(66vw,590px)}.pVote.done{top:auto;bottom:12px;width:max-content;padding:5px 18px}.pVote h3{font-size:12.500px}.pVote button{min-height:44px;padding:3px 1px;font-size:11px}
 #phase.intro{padding-bottom:12px}.pBrief{padding:10px 20px;gap:4px 16px;width:min(80vw,640px)}.pBrief h1{font-size:26px}.pBrief p{font-size:14px;margin-top:2px}.pBrief p small{font-size:12px}.pBrief .no svg{width:34px;height:34px}#phase .pBrief .n{font-size:54px}.pBrief .role{font-size:12.500px;padding-top:5px}
 .pDraft{gap:4px 12px}.pDraft h1{font-size:20px}.pDraft h1 small{font-size:12px}.pDraft .wait{width:42px;height:42px;font-size:20px}.pRank{width:196px;padding:4px 7px;position:absolute;right:52px;top:0}.pRank div{font-size:11px;grid-template-columns:15px minmax(0,1fr) auto 26px}.pRank .pFace{display:none}.pRank div:nth-child(n+6):not(.me){display:none}
 .pPick{gap:4px}.pPick>p{font-size:12.500px}.pDeck{gap:9px;grid-template-columns:repeat(3,minmax(0,235px))}.pCard{grid-template-columns:44px minmax(0,1fr);justify-items:start;text-align:left;padding:8px 10px;gap:0 8px;align-items:center}.pCard svg{width:42px;height:42px;grid-row:1/3}.pCard b{font-size:15.500px}.pCard em{font-size:11.500px;line-height:1.35}.pCard kbd{display:none}.pCard.on{transform:translateY(-3px)}
 .pBoard{padding:7px 12px}.pBoard h3{font-size:16px;margin-bottom:3px}.pRow{padding:1px 6px;font-size:12px}.pRow .pFace{font-size:10px}
}
`
const by=(s,id)=>s.players.find(p=>p.id===id)
const leftFor=s=>s.beat?.time??0
export class Hud{
  constructor(){const e=this.style=document.createElement('style');e.textContent=CSS;document.head.append(e)}
  intro(s,p,touch){
    const keys=actionsFor(s,p)
    const a={
      loot:'进金圈存钱，满五包还能在外圈按聚宝送存',
      bomb:'空手反拍，持炮甩锅，最后两秒可抢跑',
      ball:'蓄力松开射门，传给青圈队友，接球短暂护球',
      boss:s.players.length<4?'金圈引雷，红圈消灾':'合力引雷，靠近药雾照妖，开票时对照记录',
      zone:'进圈占塔，驻守抓贼，倒戈后进圈按住抢修',
      race:'依次过门，松手提速，漏门后折返借风',
      rhythm:'进绿区敲鼓，金鼓双按，虚线圈是下一拍'
    }[s.mode]
    const line=touch?'摇杆移动　'+keys.join('　'):s.mode==='zone'?'WASD 移动　左键/J/1 驻守　右键/K/2 快攻':'WASD 移动　左键/J '+keys[0]+'　右键/K '+keys[1]
    const turn=s.relay?.turn||s.round,total=s.relay?.total||s.total
    $('phase').innerHTML=`<section class="pBrief lac"><div class="no">${icon(s.mode)}<span>第 ${turn} / ${total} 局</span></div><div><h1 class="kai">${MODES[s.mode].name}</h1><p>${a}<small>${line}</small></p></div><div class="n kai" id="count"></div><div class="role">${this.role(s,p)}</div></section>`
  }
  role(s,p){
    if(s.mode==='boss'&&s.players.length>=4)return s.spy===p.id?'<b>你是内鬼</b>，别让年兽死。越靠近亲戚偷补，越难露馅':'<b>你是好人</b>，找出内鬼。照妖记下同一团药雾里的人'
    if(s.mode==='boss')return '<b>这局没有内鬼</b>，满 4 人才开始找人。先集火年兽'
    if(s.teams){const n=[0,1].map(t=>s.players.filter(q=>q.team===t).length),few=n[p.team]<n[1-p.team]?(s.mode==='zone'?'　人少，但占塔更快':'　人少，但跑得更快'):n[p.team]>n[1-p.team]?'　人多，对面有补偿，别大意':'';const humans=s.players.filter(q=>q.team===p.team).every(q=>!q.bot);return `你是 <b style="color:${p.team?'#8fbcff':'#ff9a86'}">${TEAM_NAME[p.team]}</b>${s.mode==='ball'?`，往${p.team?'左':'右'}边的碗里踢`:''}${few}${s.mode==='ball'&&humans?'　留个人守碗':''}`}
    if(s.mode==='bomb')return s.holder===p.id?'<b>第一个鞭炮就在你手上！</b>':`<b>${esc(by(s,s.holder)?.name||'有人')}</b> 先拿着鞭炮，躲远点`
    return p.cards.length?'你的本事　'+p.cards.map(c=>`<b>${CARDS[c].name}</b>`).join('　'):'带青色描边的角色是你'
  }
  play(s,p,touch){
    const keys=actionsFor(s,p),tower=s.mode==='zone'
    const h=$('hud');h.classList.toggle('touch',touch);h.dataset.arena=s.mode
    h.innerHTML=`<div class="pTop"><button class="pMe lac" data-act="scores" aria-label="排行榜">${face(p)}<span><b id="pScore"></b><small id="pPlace"></small></span></button>
      <div class="pMid"><div class="pClock lac kai" id="pClock">${s.teams?`<span id="pRed" class="${p.team?'':'mine'}" style="--k:#c3261a"></span>`:''}<b id="timer"></b>${s.teams?`<span id="pBlue" class="${p.team?'mine':''}" style="--k:#2a62bd"></span>`:''}</div><div class="pBar" id="pBar" role="meter" aria-label="当前进度" hidden><i></i></div><div class="pLine" id="hint"></div></div>
      <div class="pTools"><button class="lac" id="pLens" data-act="lens" title="V 切换镜头">全景</button><button class="lac" data-act="pause" aria-label="暂停">${icon('pause')}</button></div></div>
      <div class="pCards">${p.cards.map(c=>`<i class="lac" title="${CARDS[c].name}：${CARDS[c].desc}">${cardPicture(c)}</i>`).join('')}</div>
      ${touch?'':`<div class="pKeys ${s.mode==='rhythm'?'drums':''}">${this.key('kFire',art(s,0),keys[0],tower?'左键/J/1':'左键/J')}${this.key('kDash',art(s,1),keys[1],tower?'右键/K/2':'右键/K')}</div>`}
      <div class="pVote lac" id="pVote" hidden></div><div class="pBoard lac" id="pBoard" hidden></div>`
    this.rail=new SignalRail(h)
    this.voteKey='';this.feedback=null;this.fuseMax=0;this.touch=touch
    const track=$('pBar')
    if(s.mode==='race'||s.mode==='rhythm'){
      track.classList.add(s.beat?'beat':'wind')
      track.style.setProperty('--edge',100*(s.beat?1-s.beat.perfect/s.beat.duration:WIND)+'%')
    }
  }
  key(id,art,name,k){return `<div class="pKey" id="${id}"><i class="lac">${art}</i><span><kbd>${k}</kbd> ${name}</span></div>`}
  pads(s,p){
    const [a,b]=actionsFor(s,p),cls=s.mode==='rhythm'?'drum':''
    $('mobile').classList.toggle('rhythm',s.mode==='rhythm')
    $('mobile').innerHTML=`<div id="joystick" data-pad="move"><span id="stick"></span></div><button data-pad="fire" class="${cls}" id="fireKey">${a}</button><button data-pad="dash" class="${cls}" id="dashKey">${b}</button>`
  }
  event(e,s,p){
    if(s.phase==='play')this.rail?.announce(s.t,classicEvent(s,p,e))
  }
  judge(text,n){this.feedback={text,n,end:performance.now()+420}}
  tick(s,p,aim){
    const gap=q=>distance(q,s.zones[q.next-1])
    const rank=s.players.filter(q=>q.score>p.score||s.mode==='race'&&q.score===p.score&&gap(q)<gap(p)).length+1,sec=Math.ceil(s.left),clock=$('pClock');if(!clock)return
    set($('pScore'),Math.round(p.score)+' 分');set($('pPlace'),s.mode==='boss'&&s.players.length>=4&&!s.reveal?'排名保密':`第 ${rank} 名`);set($('timer'),sec);clock.classList.toggle('hot',sec<=5)
    if(s.teams){html($('pRed'),`<small>红</small>${s.teams[0]}`);html($('pBlue'),`<small>蓝</small>${s.teams[1]}`)}
    this.target=['loot','bomb'].includes(s.mode)?handTarget(s,p,Math.cos(aim)||0,Math.sin(aim)||0):null
    const line=$('hint'),feedback=this.feedback
    const verdict=s.mode==='rhythm'&&feedback&&performance.now()<feedback.end&&(feedback.n===s.beat.n||!feedback.text.startsWith('补'))
    const text=verdict?feedback.text:instrument(s,p)
    set(line,text);line.hidden=!text
    line.classList.toggle('judged',!!verdict)
    this.rail.paint(s.t,classicSignal(s,p))
    const bar=this.meter(s,p)
    meter($('pBar'),bar?.[0],bar?.[1])
    const cool=(ids,left,max)=>{for(const id of ids){const e=$(id);if(e){const f=Math.max(0,Math.min(1,left/max));e.style.setProperty('--progress',(f*360).toFixed(0)+'deg');e.style.setProperty('--cooldown',f.toFixed(3));e.classList.toggle('off',f>.02)}}}
    cool(['kFire','fireKey'],p.fireCd,p.fireMax);cool(['kDash','dashKey'],p.dashCd,p.dashMax)
    const names=actionsFor(s,p)
    if(s.mode==='zone'){
      const exists=s.squads.some(q=>q.owner===p.id)
      if(p.deployCd>0&&exists){
        if(names[0]==='驻守')names[0]='回防'
        if(names[1]==='快攻')names[1]='调兵'
      }
      for(const [i,ids] of [['kFire','fireKey'],['kDash','dashKey']].entries()){
        const special=names[i]==='抓贼'||names[i]==='偷炮'||names[i]==='抢修'
        if(special||!p.deployCd)cool(ids,0,1)
        else if(exists)cool(ids,p.fireCd,p.fireMax)
        else cool(ids,p.deployCd,p.deployMax)
      }
    }
    if(s.mode==='loot'&&!p.fireCd&&expressRange(p,s.zones[0]))names[0]='隔空存'
    if(s.mode==='bomb'){
      if(canSprint(s,p))cool(['kDash','dashKey'],0,1)
      if(s.holder===p.id)cool(['kFire','fireKey'],Math.max(0,s.passLock-s.t),.62)
      if(!s.holder)names[0]=names[1]=''
    }
    if(s.mode==='ball'){
      if(names[1]==='抢断'&&p.cut>0)cool(['kDash','dashKey'],p.cut,STEAL)
      if(p.charge)names[0]=distance(p,s.ball)<REACH.ball?'松手踢':'蓄力中'
    }
    if(s.mode==='race'&&p.wind>.05)names[0]=p.wind>=WIND&&!(p.ribbonReadyAt>s.t)?'松手甩带':'松手冲'
    const ready=this.opportunity(s,p,names)
    for(const [i,ids] of [['kFire','fireKey'],['kDash','dashKey']].entries())for(const id of ids){
      const el=$(id)
      if(!el)continue
      const name=names[i],key=el.querySelector('span')
      el.classList.toggle('idle',!name)
      if(s.mode==='bomb')el.hidden=!name
      el.classList.toggle('intercept',!!ready[i])
      if(key)html(key,'<kbd>'+(i?'右键':'左键')+(s.mode==='zone'?i?'/K/2':'/J/1':i?'/K':'/J')+'</kbd> '+(name||'待机'))
      else set(el,name||'待机')
    }
    if(s.mode==='boss')this.vote(s,p)
    if(s.mode==='rhythm'&&s.beat){
      for(const [id,flag] of [['kFire',1],['fireKey',1],['kDash',2],['dashKey',2]]){
        if(s.beat.finished){if($(id))$(id).hidden=true;continue}
        $(id)?.classList.toggle('cue',!!(s.beat.note&flag))
        $(id)?.classList.toggle('onBeat',Math.abs(s.beat.time)<=s.beat.perfect&&distance(p,s.zones[0])<=s.zones[0].r)
      }
    }
    if(!$('pBoard').hidden)this.fill(s,p)
  }
  opportunity(s,p,names){
    const q=this.target
    switch(s.mode){
      case 'loot':return [!p.fireCd&&(expressRange(p,s.zones[0])||s.items.some(o=>distance(p,o)<MAGNET.reach)),!p.dashCd&&q?.bag&&!(q.magnet>MAGNET.unguarded)]
      case 'bomb':{
        const h=by(s,s.holder)
        return [h===p&&s.t>=s.passLock&&q&&!(q.parry>0),canSprint(s,p)||h&&h!==p&&!(s.players.length>=3&&p.id===s.thrower)&&!p.dashCd&&s.t>=s.passLock-.18&&distance(p,h)<=REACH.bomb]
      }
      case 'ball':return [p.charge>=.67,names[1]==='抢断'&&!p.dashCd&&!p.cut]
      case 'zone':return [names[0]==='抓贼'||names[0]==='抢修',names[1]==='偷炮']
      case 'race':return [p.wind>=WIND&&!(p.ribbonReadyAt>s.t),!p.dashCd&&jumpThreat(s,p)]
      case 'boss':{
        const nearby=s.boss&&inspectTarget(s,p)
        return [false,!p.dashCd&&nearby&&(s.players.length<4||s.spy===p.id&&s.boss.hp<s.boss.maxHp||s.spy!==p.id&&nearby.suspect>0)]
      }
      default:return []
    }
  }
  meter(s,p){
    if(s.mode==='loot'&&p.bag)return [Math.min(1,p.bag/5),p.bag>=5?'#90ffda':'#ffce54']
    if(s.mode==='zone'){
      const z=guardTower(s,p)||s.zones.find(q=>q.raider===p.id)
      if(z)return [(z.trigger-s.t)/TOWER.turn,z.team===p.team?'#ff4a2a':'#ffe25c']
    }
    if(s.mode==='race'&&p.wind>0)return [p.wind||0,p.wind>=WIND?'#82ffb8':p.draft?'#96feff':'#ffe25c']
    if(s.mode==='ball'&&p.charge)return [p.charge,p.charge>.65?'#82ff8a':'#ffe25c']
    if(s.mode==='bomb'&&s.holder){
      // Later crackers burn shorter fuses. Every new one starts as a full bar.
      if(!this.fuseMax||s.fuse>this.fuse+.2)this.fuseMax=s.fuse
      this.fuse=s.fuse
    }
    if(s.mode==='bomb'&&s.holder&&s.holder!==p.id)return [s.fuse/this.fuseMax,s.fuse<1.5?'#ff4a2a':'#ffb02e']
    if(s.mode==='boss'&&s.boss)return [s.boss.hp/s.boss.maxHp,s.boss.hp/s.boss.maxHp<.45?'#ff4a2a':'#ffb02e']
    if(s.mode==='rhythm'&&s.beat)return [1-leftFor(s)/s.beat.duration,Math.abs(leftFor(s))<=s.beat.perfect?'#7dff9a':'#ffb02e']
    return null
  }
  // Only the viewer's two latest inspections are attached to their ballot.
  vote(s,p){
    const el=$('pVote');el.hidden=!s.voteTime&&!s.reveal||!s.spy&&s.reveal;if(el.hidden)return
    for(const id of ['kFire','kDash','fireKey','dashKey']){const key=$(id);if(key)key.hidden=true}
    const got=q=>s.players.filter(v=>v.vote===q.id).length,key=[s.reveal,p.vote,...s.players.map(got)].join();if(key===this.voteKey)return;this.voteKey=key
    el.classList.toggle('done',!!s.reveal)
    const notes=(s.samples||[]).map((group,i)=>'<small class="pSample">照妖 '+(i+1)+'　'+group.map(id=>id===p.id?'我':esc(by(s,id)?.name||'亲戚')).join('、')+'</small>').join('')
    el.innerHTML=s.reveal?this.verdict(s,p,got):`<h3>${s.bossWon?'年兽被打败了！':'年兽逃走了！'}　点名字指认内鬼</h3>${notes}<div>${s.players.filter(q=>q.id!==p.id).map(q=>`<button data-act="vote:${esc(q.id)}" class="${q.id===p.vote?'on':''}">${face(q)}<b>${esc(q.name)}</b></button>`).join('')}</div>`
  }
  // One slim line, so the cage or the victory dance below stays in full view.
  verdict(s,p,got){const q=by(s,s.spy);return q?`<h3>${s.caught?'抓到内鬼了！':'内鬼溜了！'}</h3><div>${face(q)}<span>${esc(q.name)}</span><small>${got(q)} 票${q.id===p.id?'，就是你':p.vote===q.id?'，你投对了':p.vote?'，你冤枉好人了':''}</small></div>`:''}
  draft(s,p,touch){
    const me=s.lastModeResult.find(r=>r.id===p.id),n=s.lastModeResult.length,praise=me?.rank===1?'全场最佳就是你':me&&me.rank===n&&n>1?'没事，下局翻盘':me?`你拿了第 ${me.rank} 名`:''
    $('phase').innerHTML=`<section class="pDraft"><header><h1 class="kai">${MODES[s.mode].name} 打完啦<small>${praise}${me?`，总分 +${me.gain}`:''}</small></h1><div class="wait lac kai" id="count"></div></header>
      <div class="pRank">${s.lastModeResult.map(r=>{const q=by(s,r.id);return q?`<div class="${q.id===p.id?'me':''}"><b>${r.rank}</b>${face(q)}<span>${esc(q.name)}</span><em>${Math.round(r.score)} 分</em><u>+${r.gain}</u></div>`:''}).join('')}</div>
      <div class="pPick"><p id="pTip"></p><div class="pDeck" id="pDeck">${p.offers.map((id,i)=>`<button class="pCard" data-act="card:${i}">${touch?'':`<kbd>${i+1}</kbd>`}${cardPicture(id)}<b class="kai">${CARDS[id].name}</b><em>${CARDS[id].desc}</em></button>`).join('')}</div></div></section>`
  }
  picked(i){
    const d=$('pDeck');if(!d)return
    d.classList.toggle('set',i>=0);[...d.children].forEach((e,k)=>{e.classList.toggle('on',k===i);e.setAttribute('aria-pressed',k===i)});set($('pTip'),i>=0?'选好了，时间到之前还能换':'挑一个本事带到下一局')
  }
  board(open,s,p){const b=$('pBoard');if(!b)return;b.hidden=!open;if(open)this.fill(s,p)}
  fill(s,p){
    const sealed=s.mode==='boss'&&s.players.length>=4&&!s.reveal
    const rows=sealed?s.players:[...s.players].sort((a,b)=>b.points-a.points||b.score-a.score)
    html($('pBoard'),`<h3 class="kai">排行榜 · 第 ${s.relay?.turn||s.round} / ${s.relay?.total||s.total} 局</h3><div class="pRow head"><span></span><span></span><span>名字</span><span></span><span>本局</span><b>总分</b></div>${rows.map((q,i)=>`<div class="pRow ${q.id===p.id?'me':''}"><b>${sealed?'？':i+1}</b>${face(q)}<span class="nm">${s.teams?`<u style="color:${TEAM[q.team]}">● </u>`:''}${esc(q.name)}</span><span class="cs">${q.cards.map(cardPicture).join('')}</span><span>${sealed&&q.id!==p.id?'？':Math.round(q.score)}</span><b>${q.points}</b></div>`).join('')}`)
  }
}
