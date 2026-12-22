// Drawn posters for the hub cards and for a page whose 3D backdrop is not here yet.
// Every scene is 1200 x 800 with its subject near x = 940, so a phone that crops to
// the right edge still sees the joke. Motion is CSS only, in SCENE_CSS.
const seeded=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const times=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
const f1=n=>Math.round(n*10)/10
const svg=(id,body)=>`<svg class="scene scene-${id}" viewBox="0 0 1200 800" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">${body}</svg>`
const stop=(at,c,o=1)=>`<stop offset="${at}" stop-color="${c}"${o<1?` stop-opacity="${o}"`:''}/>`
const down=(id,...s)=>`<linearGradient id="${id}" x2="0" y2="1">${s.join('')}</linearGradient>`
const orb=(id,...s)=>`<radialGradient id="${id}">${s.join('')}</radialGradient>`

function lantern(x,y,k,i){
  return `<g transform="translate(${x} ${y})"><g class="swing" style="--d:${-(i*.7)%3}s"><path d="M0-40V0" stroke="#3a1a18" stroke-width="2.500"/><g transform="scale(${k})">
    <circle r="86" cy="34" fill="url(#lampGlow)"/><ellipse cy="34" rx="36" ry="30" fill="url(#lampSkin)"/><path d="M-14 6q-13 28 0 56M14 6q13 28 0 56M0 4v60" stroke="#8d1415" stroke-width="2" fill="none" opacity=".6"/>
    <path d="M-14 3h28v7h-28zM-14 59h28v7h-28z" fill="#f0b441"/><path d="M0 66v14M-5 80h10l3 26h-16z" fill="#e2572c" stroke="#e2572c"/></g></g></g>`
}
function house(x,y,w,h,lit){
  return `<g transform="translate(${x} ${y})"><path d="M0 0h${w}v${h}H0z" fill="#2b1a2c"/><path d="M${-w*.12} 6 ${w*.1} ${-h*.42}h${w*.8}L${w*1.12} 6z" fill="#1d1430"/>
    <path d="M${-w*.13} 7q${w*.03}-${h*.1} ${w*.2}-${h*.4}q2-10 ${w*.06}-10h${w*.74}q${w*.05} 0 ${w*.06} 10q${w*.17} ${h*.3} ${w*.2} ${h*.4}q-${w*.04} 9-${w*.09} 1q-${w*.06} 14-${w*.12} 1q-${w*.08} 11-${w*.15} 0q-${w*.08} 17-${w*.17} 0q-${w*.08} 9-${w*.15} 0q-${w*.08} 14-${w*.17} 0q-${w*.09} 10-${w*.16} 0q-${w*.06} 8-${w*.09}-1z" fill="#dfe6fb"/>
    ${lit.map(([a,b],i)=>`<g class="lit" style="--d:${-i*2.3}s"><rect x="${w*a}" y="${h*b}" width="${w*.2}" height="${h*.34}" rx="3" fill="#ffbf5c"/><path d="M${w*(a+.1)} ${h*b}v${h*.34}M${w*a} ${h*(b+.17)}h${w*.2}" stroke="#7a3419" stroke-width="3"/></g>`).join('')}
    <path d="M${w*.44} ${h}V${h*.42}h${w*.15}V${h}z" fill="#8f1f22"/><path d="M${w*.41} ${h*.4}h${w*.02}v${h*.5}h-${w*.02}zM${w*.6} ${h*.4}h${w*.02}v${h*.5}h-${w*.02}z" fill="#e5352b"/></g>`
}
function feast(){
  const r=seeded(7)
  return svg('feast',`<defs>${down('fSky',stop(0,'#120f33'),stop(.55,'#3b2558'),stop(1,'#a2464f'))}${orb('fMoon',stop(0,'#fff3cf'),stop(.24,'#ffe9b4'),stop(.26,'#ffdf9d',.35),stop(1,'#ffdf9d',0))}${orb('lampGlow',stop(0,'#ff9a3c',.75),stop(1,'#ff6a2c',0))}${orb('lampSkin',stop(0,'#ff8a3e'),stop(.7,'#e0301f'),stop(1,'#a81a19'))}${down('fSnow',stop(0,'#e3e9ff'),stop(1,'#8e93cf'))}</defs>
    <path d="M0 0h1200v800H0z" fill="url(#fSky)"/>${times(70,()=>`<circle class="star" style="--d:${f1(-r()*5)}s" cx="${f1(r()*1200)}" cy="${f1(r()*330)}" r="${f1(.8+r()*1.6)}" fill="#fff"/>`)}
    <circle cx="640" cy="150" r="150" fill="url(#fMoon)"/>
    <path d="M0 470q160-130 330-60 170-120 330-20 150-90 300 0 120-60 240 10v400H0z" fill="#2a2150"/><path d="M0 520q180-90 380-20 200-90 420 0 200-70 400-10v310H0z" fill="#3d3170"/>
    ${house(610,410,170,150,[[.14,.28],[.68,.28]])}${house(1010,390,210,180,[[.14,.28],[.68,.28]])}${house(790,350,240,210,[[.12,.28],[.68,.28]])}
    <path d="M0 590q300-60 620-24 330-40 580 6v230H0z" fill="url(#fSnow)"/>
    <path d="M560 306q180 90 360 6t320 20" stroke="#2a1330" stroke-width="3" fill="none"/>${[[600,366,.62],[712,391,.7],[838,372,.8],[960,340,.7],[1076,344,.78],[1168,362,.62]].map(([x,y,k],i)=>lantern(x,y,k,i)).join('')}
    <ellipse cx="920" cy="742" rx="250" ry="30" fill="#6f6db3" opacity=".6"/><path d="M690 652h460q-6 26-60 34H750q-54-8-60-34z" fill="#7e1b1d"/><ellipse cx="920" cy="650" rx="232" ry="44" fill="#c22a26"/><ellipse cx="920" cy="644" rx="232" ry="44" fill="#e2402f"/><path d="M790 690l-14 58M1050 690l14 58" stroke="#5a1213" stroke-width="16" stroke-linecap="round"/>
    ${[[800,640,.8],[920,656,1.15],[1040,640,.8],[868,622,.62],[978,622,.62]].map(([x,y,k],i)=>`<g transform="translate(${x} ${y}) scale(${k})"><ellipse rx="52" ry="15" fill="#fdf7ea"/><ellipse rx="40" ry="10" cy="-3" fill="${['#c9622a','#a83c1e','#6f9a3c','#f1cf86','#d8452c'][i]}"/><path d="M-30-4q8-24 24-10 12-18 26 0 14-6 12 9z" fill="${['#e9954a','#d9582c','#98c25a','#fff0cf','#f0a23e'][i]}"/><path class="steam" style="--d:${-i*.8}s" d="M-10-26q-14-18 0-34t0-34M14-26q14-18 0-34t0-34" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none"/></g>`).join('')}
    ${times(46,()=>`<circle class="flake" style="--d:${f1(-r()*9)}s;--x:${f1(r()*60-30)}px" cx="${f1(r()*1200)}" cy="-12" r="${f1(2+r()*4)}" fill="#fff"/>`)}`)
}
function party(){
  const r=seeded(12),colors=['#ffd34d','#ff5d5d','#4fd3b0','#6aa8ff','#ff8ad1','#fff3dc']
  const toy=(x,y,k,d,art)=>`<g transform="translate(${x} ${y}) scale(${k})"><g class="toy" style="--d:${d}s">${art}</g></g>`
  return svg('party',`<defs>${down('pSky',stop(0,'#3a1167'),stop(.6,'#b02a72'),stop(1,'#ff8a4a'))}${orb('pBall',stop(0,'#fff'),stop(.7,'#ffe2ea'),stop(1,'#f0a7bd'))}</defs>
    <path d="M0 0h1200v800H0z" fill="url(#pSky)"/><g class="rays">${times(14,i=>`<path d="M940 420 ${f1(940+1300*Math.cos(i*.4488))} ${f1(420+1300*Math.sin(i*.4488))} ${f1(940+1300*Math.cos(i*.4488+.2))} ${f1(420+1300*Math.sin(i*.4488+.2))}z" fill="#fff" opacity=".07"/>`)}</g>
    ${toy(940,410,1.35,0,`<circle r="104" fill="url(#pBall)"/><circle r="104" fill="none" stroke="#c22a5a" stroke-width="7"/><circle cx="-32" cy="-12" r="11" fill="#3a1230"/><circle cx="32" cy="-12" r="11" fill="#3a1230"/><path d="M-30 24q30 34 60 0" stroke="#3a1230" stroke-width="9" stroke-linecap="round" fill="none"/><circle cx="-56" cy="16" r="15" fill="#ff8fae"/><circle cx="56" cy="16" r="15" fill="#ff8fae"/>`)}
    ${toy(700,250,.95,-.4,`<circle r="58" cy="8" fill="#2c1238"/><path d="M26-42q14-26 40-22" stroke="#e9b45a" stroke-width="8" fill="none" stroke-linecap="round"/><circle class="spark" cx="68" cy="-64" r="15" fill="#ffd34d"/><path d="M-30-14q8-18 26-20" stroke="#fff" stroke-width="9" stroke-linecap="round" fill="none" opacity=".5"/>`)}
    ${toy(1120,210,.95,-.9,`<path d="M-62 30-70-30l34 22L0-48l36 40 34-22-8 60z" fill="#ffd34d" stroke="#b5651a" stroke-width="7" stroke-linejoin="round"/><circle cy="10" r="10" fill="#e2402f"/>`)}
    ${toy(690,560,1,-1.2,`<path d="M-54-40h108v84h-108z" fill="#e2352f"/><path d="M-54-40 0 8l54-48" fill="none" stroke="#ffd34d" stroke-width="8"/><circle r="15" cy="8" fill="#ffd34d"/>`)}
    ${toy(1118,610,1,-.6,`<ellipse rx="66" ry="22" cy="-30" fill="#fff3dc"/><path d="M-66-30v56q66 40 132 0v-56" fill="#d32f2a"/><path d="M-66-6q66 40 132 0" stroke="#ffd34d" stroke-width="7" stroke-dasharray="4 16" stroke-linecap="round" fill="none"/><path class="stick" d="M-24-98 6-42" stroke="#8a4a1f" stroke-width="10" stroke-linecap="round"/>`)}
    ${toy(884,664,.86,-1.6,`<path d="M-60 24q0-70 60-70t60 70z" fill="#4fbf9c"/><path d="M-76 24h152v18H-76z" fill="#2c8a70"/><path d="M-22-40v-42l46 17-46 17" fill="#ff5d5d"/>`)}
    ${toy(872,176,.8,-2,`<path d="M-34 46V-44l74-20v90" stroke="#fff3dc" stroke-width="13" fill="none" stroke-linejoin="round"/><ellipse cx="-52" cy="48" rx="25" ry="19" fill="#6aa8ff"/><ellipse cx="22" cy="28" rx="25" ry="19" fill="#6aa8ff"/>`)}
    ${times(54,i=>`<rect class="flake spin" style="--d:${f1(-r()*9)}s;--x:${f1(r()*160-80)}px" x="${f1(r()*1200)}" y="-20" width="${f1(7+r()*8)}" height="${f1(10+r()*8)}" rx="2" fill="${colors[i%6]}"/>`)}`)
}
function fuse(){
  const r=seeded(21),box=(x,y,c,n=1)=>`<g transform="translate(${x} ${y})"><path d="M0 0h${168*n}v74H0z" fill="${c}"/><path d="${times(Math.round(12*n),i=>`M${8+i*13.6} 8v58`)}" stroke="#000" stroke-width="4" opacity=".22"/><path d="M0 0h${168*n}v7H0z" fill="#fff" opacity=".13"/><path d="M0 60h${168*n}v14H0z" fill="#000" opacity=".2"/></g>`
  return svg('fuse',`<defs>${down('uSky',stop(0,'#0b151d'),stop(.55,'#2a4450'),stop(1,'#8c7a5c'))}${down('uSea',stop(0,'#5d6a63'),stop(.3,'#1d2f38'),stop(1,'#0a1218'))}${orb('uHot',stop(0,'#fff6d2'),stop(.2,'#ffc04d',.95),stop(1,'#ff6a1c',0))}<linearGradient id="uBeam">${stop(0,'#ffe9ad',.5)}${stop(1,'#ffe9ad',0)}</linearGradient></defs>
    <path d="M0 0h1200v800H0z" fill="url(#uSky)"/><path d="M0 300q200-60 420-10t420-20 360 10v240H0z" fill="#1c3039" opacity=".7"/>
    <g fill="none" stroke="#101c23" stroke-width="13"><path d="M214 520 262 150l48 370M170 190h360M262 150l250 40M262 150l-86 40M230 400h66M242 300h42"/><path d="M596 520l34-270 34 270M560 280h270M630 250l186 30" stroke-width="9" opacity=".85"/></g><path class="hook" d="M452 196v120" stroke="#101c23" stroke-width="5"/>
    <g class="beam"><path d="M1010 250 330 60v230z" fill="url(#uBeam)" transform="rotate(180 1010 250)" opacity=".001"/><path d="M1010 246-60 60v300z" fill="url(#uBeam)" transform="scale(-1 1) translate(-2020 0)" opacity=".5"/></g>
    <path d="M0 500h1200v300H0z" fill="url(#uSea)"/>
    ${box(596,430,'#3d6271')}${box(772,430,'#9b4a2a')}${box(1040,430,'#39505a')}${box(680,356,'#b3812f')}${box(1000,356,'#78382a')}${box(1092,282,'#40606b')}
    <path d="M560 504h640v26H560z" fill="#141d22"/><path d="M0 640q340-70 700-40 260-34 500 0v200H0z" fill="#10181d"/><path d="M0 646q340-70 700-40 260-34 500 0" stroke="#d8a04e" stroke-width="3" fill="none" opacity=".35"/>
    <g transform="translate(930 604)"><ellipse cy="92" rx="190" ry="20" fill="#000" opacity=".5"/><path d="M-128-20h256v104h-256z" fill="#2c3a40"/><path d="M-128-20h256v12h-256z" fill="#50636b"/><g fill="#b2392b"><rect x="-108" y="-70" width="64" height="136" rx="14"/><rect x="-32" y="-70" width="64" height="136" rx="14"/><rect x="44" y="-70" width="64" height="136" rx="14"/></g><g fill="#fff" opacity=".18"><rect x="-98" y="-64" width="12" height="122" rx="6"/><rect x="-22" y="-64" width="12" height="122" rx="6"/><rect x="54" y="-64" width="12" height="122" rx="6"/></g>
      <path d="M-116-22h232v20h-232zM-116 34h232v16h-232z" fill="#14191c"/><rect x="-66" y="-14" width="132" height="54" rx="7" fill="#0c1113" stroke="#6b7a80" stroke-width="4"/><g class="digits7" fill="none" stroke="#ff5a35" stroke-width="7" stroke-linecap="round"><path d="M-46-2h18M-28-2v14M-46-2v14M-46 12v14M-28 12v14M-46 26h18"/><path d="M8-2h18M26-2v14M8 12h18M26 12v14M8 26h18"/><path d="M-10 6v.1M-10 18v.1M42-2h12v14H42v14h12"/></g>
      <path id="uWire" d="M76-70c4-90 120-60 90-150S20-300-40-250s-150 10-130-70" fill="none" stroke="#d6c7a4" stroke-width="8" stroke-linecap="round"/><g class="burn"><circle r="74" fill="url(#uHot)"/><path class="spark" d="M0-40 8-9 38-14 12 4 26 34 0 14-26 34-12 4-38-14-8-9z" fill="#fff3c4"/></g></g>
    <g class="rain" stroke="#cfe2ea" stroke-width="2" opacity=".42">${times(80,()=>{const x=r()*1300,y=r()*800-60,l=22+r()*42;return `<path d="M${f1(x)} ${f1(y)}l${f1(-l*.24)} ${f1(l)}"/>`})}</g><g class="rain late" stroke="#fff" stroke-width="3" opacity=".22">${times(30,()=>{const x=r()*1300,y=r()*800-60;return `<path d="M${f1(x)} ${f1(y)}l-19 80"/>`})}</g>`)
}
function mine(){
  const r=seeded(33),nugget=(x,y,k,t=0)=>`<g transform="translate(${x} ${y}) rotate(${t}) scale(${k})"><path d="M-46 22-54-8-26-38 14-42 48-18 52 16 22 36-20 38z" fill="#c67a16"/><path d="M-54-8-26-38 14-42 48-18 10-6-22-2z" fill="#ffd569"/><path d="M-22-2 10-6 22 36-20 38z" fill="#f0a52e"/><path d="M10-6 48-18 52 16 22 36z" fill="#a85f0f"/><path class="glint" style="--d:${f1(-r()*4)}s" d="M-14-30l5 13 13 5-13 5-5 13-5-13-13-5 13-5z" fill="#fff"/></g>`
  return svg('mine',`<defs>${orb('mGlow',stop(0,'#ffd58a',.95),stop(.18,'#f0a040',.62),stop(1,'#7a3c12',0))}${down('mRock',stop(0,'#1a1310'),stop(1,'#3b271a'))}${down('mPit',stop(0,'#4a2f1d'),stop(1,'#1a100b'))}${down('mIron',stop(0,'#e9e2d2'),stop(.5,'#8d8577'),stop(1,'#3d3730'))}</defs>
    <path d="M0 0h1200v800H0z" fill="#24170f"/><path d="M80 800 170 330 420 170l320-50 300 90 160 180v410z" fill="url(#mPit)"/><ellipse class="lampLight" cx="930" cy="330" rx="640" ry="520" fill="url(#mGlow)" opacity=".62"/>
    <g fill="none" stroke="#2a190f" stroke-width="34" stroke-linejoin="round"><path d="M240 800V300l190-110h350l190 110v500" opacity=".55"/></g>
    <g stroke="#6d4526" stroke-width="40" stroke-linejoin="round" fill="none"><path d="M560 800V230h620v570"/></g><g stroke="#9a6636" stroke-width="7" opacity=".5"><path d="M548 800V240M1168 800V240M560 218h620"/></g><path d="M530 206h680v18H530z" fill="#3a2414"/>
    <path d="M0 0h1200v96q-90 60-190 20t-190 34-210-24-230 40-190-30T0 160z" fill="url(#mRock)"/>
    <g class="claw"><path d="M930 196v196" stroke="#b5a88e" stroke-width="9" stroke-dasharray="17 7"/><g transform="translate(930 392)"><circle r="21" fill="url(#mIron)"/><path d="M0 12v30" stroke="#8d8577" stroke-width="15"/><path d="M-12 40q-78 24-70 96 2 34 38 48-14-30-10-52 6-40 48-60zM12 40q78 24 70 96-2 34-38 48 14-30 10-52-6-40-48-60z" fill="url(#mIron)" stroke="#28231d" stroke-width="4"/><path d="M-20 30h40v22h-40z" rx="5" fill="#57503f"/></g>${nugget(930,560,1.35,-8)}</g>
    <path d="M870 178h120v24H870z" fill="url(#mIron)"/><circle cx="930" cy="196" r="17" fill="#3d3730" stroke="#b5a88e" stroke-width="5"/>
    <path d="M0 800V690q120-60 260-24t240-20 220 34 230-30 250 6v144z" fill="#2a1b11"/>${nugget(660,706,1.1,12)}${nugget(780,744,.78,-20)}${nugget(1084,712,1.2,6)}${nugget(1172,760,.8,30)}${nugget(420,744,.7,-12)}
    <path d="M500 690l22-46 20 40zM820 690l16-34 18 32zM1000 684l14-46 24 42z" fill="#79d3d8" opacity=".85"/><path d="M522 644l20 40-20 4zM1014 638l24 42-20 2z" fill="#d9fbfa" opacity=".6"/>
    ${times(34,()=>`<circle class="dust" style="--d:${f1(-r()*9)}s;--x:${f1(r()*70-35)}px" cx="${f1(480+r()*720)}" cy="${f1(240+r()*470)}" r="${f1(1+r()*2.6)}" fill="#ffd58a"/>`)}`)
}
const DRAW={feast,party,fuse,mine}
export const scene=id=>DRAW[id]?.()||''
export const SCENE_CSS=`.scene{position:absolute;inset:0;width:100%;height:100%;display:block}
.scene g,.scene path,.scene circle,.scene rect,.scene ellipse{transform-box:view-box}
.scene .swing{transform-box:fill-box;transform-origin:50% 0;animation:sSwing 3.4s ease-in-out var(--d) infinite alternate}@keyframes sSwing{from{transform:rotate(-7deg)}to{transform:rotate(7deg)}}
.scene .star{animation:sStar 2.6s ease-in-out var(--d) infinite alternate}@keyframes sStar{from{opacity:.15}to{opacity:.9}}
.scene .lit{animation:sLit 5s steps(1) var(--d) infinite}@keyframes sLit{0%,100%{opacity:1}92%{opacity:.75}95%{opacity:1}}
.scene .flake{animation:sFall 9s linear var(--d) infinite}@keyframes sFall{to{transform:translate(var(--x),840px)}}
.scene .spin{transform-box:fill-box;transform-origin:center;animation-name:sFlutter}@keyframes sFlutter{to{transform:translate(var(--x),840px) rotate(900deg)}}
.scene .steam{opacity:.34;stroke-dasharray:30 150;animation:sSteam 2.6s linear var(--d) infinite}@keyframes sSteam{from{stroke-dashoffset:30;opacity:0}40%{opacity:.4}to{stroke-dashoffset:-90;opacity:0}}
.scene .rays{transform-origin:940px 420px;animation:sTurn 40s linear infinite}@keyframes sTurn{to{transform:rotate(360deg)}}
.scene .toy{transform-box:fill-box;transform-origin:50% 100%;animation:sHop .92s cubic-bezier(.3,0,.4,1) var(--d) infinite}@keyframes sHop{0%,100%{transform:scale(1.1,.88)}22%{transform:translateY(-20px) scale(.95,1.07) rotate(-3deg)}48%{transform:translateY(-34px) rotate(4deg)}78%{transform:translateY(-10px) scale(.97,1.05)}}
.scene .stick{transform-box:fill-box;transform-origin:0 0;animation:sSwing .23s ease-in infinite alternate}
.scene .spark{transform-box:fill-box;transform-origin:center;animation:sSpark .16s steps(2) infinite}@keyframes sSpark{50%{transform:scale(1.35) rotate(40deg);opacity:.7}}
.scene .burn{offset-path:path('M-170-320c-20 80 70 120 130 70s176-60 206 30S80-160 76-70');animation:sBurn 9s linear infinite}@keyframes sBurn{0%{offset-distance:0%}92%,100%{offset-distance:100%}}
.scene .digits7{animation:sBlink 1s steps(1) infinite}@keyframes sBlink{50%{opacity:.35}}
.scene .hook{transform-box:fill-box;transform-origin:50% 0;animation:sSwing 4s ease-in-out infinite alternate}
.scene .beam{transform-origin:1010px 250px;animation:sBeam 9s ease-in-out infinite alternate}@keyframes sBeam{from{transform:rotate(-13deg)}to{transform:rotate(12deg)}}
.scene .rain{animation:sRain .5s linear infinite}.scene .late{animation-duration:.33s}@keyframes sRain{from{transform:translate(14px,-58px)}to{transform:translate(-14px,58px)}}
.scene .claw{transform-origin:930px 196px;animation:sClaw 3.6s ease-in-out infinite alternate}@keyframes sClaw{from{transform:rotate(-13deg)}to{transform:rotate(13deg)}}
.scene .lampLight{animation:sLamp 2.7s ease-in-out infinite alternate}@keyframes sLamp{from{opacity:.5}to{opacity:.7}}
.scene .glint{transform-box:fill-box;transform-origin:center;animation:sGlint 3.2s ease-in-out var(--d) infinite}@keyframes sGlint{0%,70%,100%{transform:scale(0)}84%{transform:scale(1) rotate(60deg)}}
.scene .dust{opacity:.6;animation:sDust 9s linear var(--d) infinite}@keyframes sDust{0%{opacity:0}30%{opacity:.7}to{transform:translate(var(--x),-130px);opacity:0}}
@media(prefers-reduced-motion:reduce){.scene *{animation:none!important}}`
