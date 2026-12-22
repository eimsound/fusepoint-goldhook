// Ten operators. Each is one skinned mesh with rigid armour pieces per bone and
// a procedural pose: feet are planted with two-bone IK, hands follow the rifle.
import * as THREE from '../../vendor/three.js'
import {Build} from './build.js'
import {U,built} from './surface.js'
import {carbine,magazine} from './carbine.js'

const {PI,sin,cos,abs,min,max,sqrt,hypot,exp}=Math
const PELVIS=0,CHEST=1,HEAD=2,ARM=[3,5],FORE=[4,6],THIGH=[7,10],SHIN=[8,11],FOOT=[9,12],GUN=13,HAT=14,MAG=15,TAIL=16,BONES=17
const LEG=.47,UPPER=.3,LOWER=.27,HIP=1.03
// girth, jacket and trousers with their pattern, cuffs, vest, skin tone, headgear.
// Cloth stays blue, green, violet or charcoal: lamps here turn grey, brown and pink into skin.
const ROSTER=[
  {g:1,top:'#3f6491',legs:'#3f6491',knit:'camo',trim:'#1c2836',vest:'#23292e',tone:'#c98f6c',hat:'helmet'},
  {g:1.1,top:'#22386b',legs:'#37476c',knit:'stripe',trim:'#e4dcc6',vest:'#2b2f36',tone:'#e0ab84',hat:'beanie'},
  {g:.95,top:'#4b7a45',legs:'#41593f',knit:'camo',trim:'#1f2b22',vest:'#242c24',tone:'#b87a58',hat:'cap'},
  {g:1.04,top:'#465a68',legs:'#435868',knit:'quilt',trim:'#d9b53c',vest:'#1f2528',tone:'#d9a17c',hat:'gasmask'},
  {g:.94,top:'#5d7a2e',legs:'#5d7a2e',knit:'camo',trim:'#2c3a18',vest:'#33351f',tone:'#c58c66',hat:'boonie'},
  {g:1.2,top:'#2c4a80',legs:'#2c4172',knit:'plain',trim:'#dfe3e2',vest:'#1a2024',tone:'#d59c78',hat:'riot'},
  {g:1.12,top:'#243f8c',legs:'#34457c',knit:'floral',trim:'#f0dfc0',vest:'#25262e',tone:'#e6b48e',hat:'tiger'},
  {g:1.06,top:'#25694a',legs:'#25694a',knit:'quilt',trim:'#efc04a',vest:'#23262a',tone:'#cf966f',hat:'lion'},
  {g:.93,top:'#5a4a9c',legs:'#464668',knit:'camo',trim:'#191922',vest:'#22232c',tone:'#ad7250',hat:'bandana'},
  {g:1.24,top:'#4d2a80',legs:'#47317c',knit:'floral',trim:'#e8b64a',vest:'#241d2c',tone:'#eab891',hat:'wealth'}
]
// Pattern ids travel in the wear channel, see DRESS. Stripes need to know which way the limb runs.
const KNIT={plain:.2,stripe:.3,stripeUp:.34,quilt:.38,floral:.43,camo:.62}
function boot(b){
  // Ankle at the origin, toes towards +X.
  b.use('#1f2224','rubber',{wear:.35});b.box(.045,-.083,0,.3,.032,.108,.01);b.box(-.06,-.074,0,.09,.04,.104,.01)
  b.use('#3b3329','cloth',{rough:.7});b.at(.0,-.02,0);b.loft([[-.05,.092,.05,.0],[-.02,.085,.05,-.004],[.03,.064,.05,-.012],[.1,.06,.054,-.014]],12,2.4);b.end()
  b.at(.1,-.05,0,0,0,-PI/2);b.loft([[-.05,.045,.05],[.02,.04,.051,.004],[.065,.03,.045,.012],[.09,.016,.03,.018]],12,2.5);b.end()
  b.use('#17191b','rubber');for(let i=0;i<4;i++)b.box(.075-i*.026,-.012+i*.018,0,.012,.008,.066,.002);b.use('#6a6d66','rubber').box(.165,-.055,0,.035,.05,.088,.012)
}
function body(b,k,c){
  const g=c.g,top=up=>b.use(c.top,'cloth',{wear:KNIT[up&&c.knit==='stripe'?'stripeUp':c.knit]}),legs=()=>b.use(c.legs,'cloth',{wear:KNIT[c.legs===c.top?c.knit:c.knit==='floral'?'quilt':c.knit==='camo'?'camo':'plain']}),trim=()=>b.use(c.trim,'cloth',{wear:.2}),vest=()=>b.use(c.vest,'cloth',{wear:.2}),team=()=>b.use('#ffffff','teamCloth'),strip=()=>b.use('#ffffff','team'),hard=(h='#2a3034')=>b.use(h,'rubber',{rough:.5,wear:.35})
  // Hips
  b.bone=PELVIS;legs().loft([[-.15,.075*g,.1*g],[-.1,.118*g,.165*g],[0,.13*g,.178*g],[.1,.122*g,.166*g],[.2,.12*g,.158*g]],16,2.5)
  hard('#23272a').loft([[.085,.13*g,.176*g],[.13,.13*g,.175*g]],16,2.6);b.use('#8a8f8b','steel',{wear:.3}).box(.13*g,.107,0,.014,.036,.05,.006)
  vest();for(const s of [-1,1]){b.box(-.02,.065,s*.192*g,.13,.12,.055,.014);b.box(-.115*g,.07,s*.09,.055,.11,.1,.014)}
  b.box(.105*g,.035,s1(-.1)*g,.05,.1,.075,.012);b.use('#5b6266','steel').ball(.12*g,.02,.1*g,.028,.036,.028,10,7);b.use('#c4391f','paint').box(.12*g,.055,.1*g,.02,.012,.02,.003)
  // Torso
  b.bone=CHEST;const belly=g>1.15?.035:0
  top(1).loft([[-.06,.118*g+belly,.156*g,belly*.5],[.06,.124*g+belly,.166*g,belly*.6],[.18,.132*g,.186*g],[.29,.13*g,.2*g],[.36,.115*g,.185*g,-.008],[.395,.09,.13,-.012],[.415,.076,.082,-.008],[.42,.07,.074,-.006]],18,2.35)
  trim().loft([[.398,.09,.118,-.01],[.425,.083,.09,-.007],[.462,.073,.077,-.003]],16,2.2,false)
  vest().loft([[.0,.148*g+belly,.176*g,belly*.5],[.1,.156*g+belly,.186*g,belly*.5],[.22,.16*g,.194*g],[.3,.15*g,.166*g]],16,3.4)
  team();b.box(.158*g+belly*.4,.2,0,.035,.2,.25*g,.014);b.box(-.156*g,.2,0,.03,.24,.26*g,.014)
  for(const s of [-1,1]){vest().beam([.128*g,.3,s*.1*g],[-.1*g,.375,s*.1*g],.06,.024,.008);team().beam([-.1*g,.374,s*.1*g],[-.15*g,.3,s*.1*g],.06,.024,.008)}
  // Magazine pouches with brass showing, radio, patch.
  const f=.178*g+belly;for(let i=-1;i<2;i++){vest().box(f+.012,.075,i*.082,.045,.13,.07,.01);hard('#3c4240').box(f+.01,.15,i*.082,.026,.045,.05,.006);hard('#1d2123').box(f+.036,.112,i*.082,.004,.02,.06,0)}
  strip().box(f+.0015,.275,.055*g,.006,.02,.09,0);b.use('#c4161c','paint',{wear:.2}).at(f,.262,-.075,PI/4).box(0,0,0,.008,.052,.052,.002).end();b.use('#e8b64a','gold').at(f+.005,.262,-.075,PI/4).box(0,0,0,.003,.04,.006,0).box(0,0,0,.003,.006,.04,0).end()
  hard('#30373b').box(.125*g,.33,-.13*g,.04,.11,.05,.008);b.tube([.12*g,.38,-.14*g],[.09*g,.56,-.15*g],.006,.004,6)
  // Pack with rolled mat and a beacon that shows the team from behind.
  vest();b.box(-.225*g,.2,0,.13,.33,.25,.03);b.box(-.3*g,.13,0,.05,.16,.19,.02);b.use('#7a6a4a','cloth',{wear:.2}).tube([-.215*g,.405,-.16],[-.215*g,.405,.16],.052,.052,12)
  hard('#23272a');for(const s of [-1,1]){b.box(-.215*g,.405,s*.09,.112,.112,.02,.008);b.beam([-.16*g,.33,s*.1],[-.292*g,.3,s*.1],.02,.012)}
  strip();b.box(-.293*g,.27,0,.006,.022,.17,0);b.box(-.327*g,.15,0,.005,.07,.02,0);b.use('#8a8f8b','steel').tube([-.24*g,.05,.145],[-.24*g,.2,.145],.032,.032,10)
  // Arms. side 0 is left.
  for(let i=0;i<2;i++){
    const s=i?1:-1,w=.5+g*.5
    b.bone=ARM[i];top().limb([-.03,0,0],[UPPER+.01,0,0],[[0,.064*w,.06*w],[.12,.08*w,.075*w],[.35,.074*w,.07*w],[.55,.07*w,.067*w],[.66,.062*w,.06*w],[.76,.066*w,.064*w],[1,.052*w,.052*w]],12)
    team();b.at(.05,.05*w,s*.03);b.box(0,.012,0,.15,.05,.135,.02);b.at(.085,.004,0,0,0,-.12);b.box(0,0,0,.09,.038,.12,.014);b.end();b.box(-.01,.004,s*.052,.12,.1,.034,.014);b.end()
    strip().box(.045,.046*w,s*.106,.06,.012,.008,0)
    b.bone=FORE[i];top().limb([-.01,0,0],[LOWER-.03,0,0],[[0,.053*w,.053*w],[.25,.06*w,.059*w],[.55,.056*w,.056*w],[.68,.049*w,.05*w],[.8,.053*w,.054*w],[1,.04*w,.042*w]],12);hard().at(.0,.038*w,0).box(0,0,0,.1,.03,.085,.012).end()
    team().limb([.13,0,0],[.165,0,0],[[0,.049*w,.05*w],[1,.047*w,.048*w]],12);trim().limb([LOWER-.062,0,0],[LOWER-.002,0,0],[[0,.049*w,.05*w],[.35,.054*w,.055*w],[1,.047*w,.048*w]],12)
    // Closed fist, thumb up
    b.use('#2d3235','cloth',{wear:.2});b.box(LOWER+.045,.0,0,.09,.085,.058,.02);for(let j=0;j<4;j++)b.box(LOWER+.03+j*.021,-.044,0,.019,.04,.062,.008);b.beam([LOWER+.02,.03,-s*.03],[LOWER+.085,.035,-s*.025],.026,.026,.008);hard('#4c5354').box(LOWER+.035,.044,0,.05,.014,.05,.006)
  }
  for(let i=0;i<2;i++){
    const s=i?1:-1,w=.35+g*.65
    b.bone=THIGH[i];legs().limb([-.05,0,0],[LEG+.01,0,0],[[0,.1*w,.092*w,0,-s*.008],[.14,.116*w,.106*w],[.4,.108*w,.102*w],[.62,.098*w,.094*w],[.74,.084*w,.084*w],[.84,.09*w,.088*w],[1,.072*w,.072*w]],14)
    vest().box(.23,.0,s*.094*w,.15,.12,.045,.014);hard('#23272a');b.limb([.13,0,0],[.155,0,0],[[0,.119*w,.11*w],[1,.118*w,.109*w]],12)
    if(i){hard('#23282b').box(.16,.01,.135*w,.15,.06,.045,.01);b.use('#3a3f42','steel').box(.075,.015,.137*w,.07,.045,.03,.008)}
    b.bone=SHIN[i];legs().limb([-.02,0,0],[LEG-.1,0,0],[[0,.072*w,.072*w],[.25,.082*w,.078*w,-.012],[.55,.076*w,.074*w,-.006],[.7,.07*w,.07*w],[.84,.078*w,.076*w],[.95,.07*w,.07*w],[1,.056*w,.058*w]],14)
    trim().limb([LEG-.165,0,0],[LEG-.1,0,0],[[0,.077*w,.076*w],[.35,.084*w,.083*w],[1,.076*w,.076*w]],12)
    team();b.at(.015,.068*w,0,0,0,-.06);b.box(0,.008,0,.14,.035,.112,.014);b.end();hard();b.at(.015,.098*w,0);b.box(0,.002,0,.07,.014,.07,.006);b.end();strip().box(.17,.072*w,0,.07,.01,.012,0)
    b.bone=FOOT[i];boot(b)
  }
  b.bone=GUN;carbine(b,false);b.bone=MAG;magazine(b,false)
}
const s1=x=>x
function face(b,c,{mask=0,hair}={}){
  // Neck base at the origin, chin at .12, crown at .39.
  b.bone=HEAD;b.use(c.tone,'skin').loft([[-.04,.066,.068,-.012],[.05,.057,.06,-.008],[.13,.056,.058,-.002]],14,2,false)
  b.loft([[.108,.032,.03,.045],[.118,.056,.046,.034],[.15,.082,.066,.016],[.19,.096,.078,.006],[.235,.104,.084,0],[.285,.106,.087,-.004],[.33,.1,.082,-.008],[.365,.076,.062,-.01],[.388,.036,.03,-.012]],18,2.2)
  for(const s of [-1,1]){b.ball(-.005,.232,s*.087,.022,.032,.011,8,6);b.ball(.078,.205,s*.045,.026,.02,.022,8,6)}
  if(mask<2){
    b.limb([.098,.262,0],[.122,.205,0],[[0,.01,.01],[.7,.014,.015],[1,.008,.012]],8)
    for(const s of [-1,1]){b.use('#f6f1e6','glass',{rough:.12}).ball(.09,.25,s*.036,.014,.014,.019,10,8);b.use('#16110e','glass',{rough:.05}).ball(.1005,.249,s*.034,.0062,.0095,.0095,8,6);b.use(hair||'#1d1512','cloth').beam([.1,.278,s*.014],[.086,.281,s*.058],.012,.012,.003)}
    if(!mask)b.use('#7c3b33','skin').box(.092,.163,0,.012,.01,.046,.003)
  }
  if(mask>0)b.use(mask>2?'#23282b':'#2d3235','cloth',{wear:.1}).loft([[.09,.05,.05,.02],[.12,.068,.056,.03],[.16,.093,.075,.018],[.2,.106,.087,.008],[mask>1?.23:.218,.111,.091,.003]],16,2.2,false)
}
const HATS={
  helmet(b,c){
    face(b,c,{mask:1});b.bone=HAT;b.use('#46505a','rubber',{rough:.62,wear:.4}).loft([[.268,.128,.112,-.008],[.3,.134,.118,-.01],[.345,.126,.112,-.012],[.39,.098,.088,-.014],[.415,.055,.05,-.014],[.422,.01,.01,-.014]],18,2.2)
    b.use('#fff','teamCloth').loft([[.302,.1365,.1205,-.01],[.33,.1335,.1175,-.011]],18,2.2);b.use('#23282b','rubber').box(.125,.335,0,.03,.05,.05,.008);b.box(-.02,.398,0,.09,.02,.05,.006)
    for(const s of [-1,1]){b.box(-.01,.292,s*.118,.13,.02,.014,.003);b.use('#262b2e','rubber',{rough:.5}).ball(-.004,.225,s*.1,.038,.046,.028,12,8);b.use('#fff','team').tube([-.004,.225,s*.122],[-.004,.225,s*.13],.014,.012,8);b.use('#23282b','rubber');b.tube([.13,.392,s*.03],[.2,.4,s*.032],.024,.026,12);b.use('#4fe08a','glow',{rough:.12}).tube([.2,.4,s*.032],[.203,.4,s*.032],.021,.021,12);b.use('#23282b','rubber')}
    b.box(.14,.375,0,.03,.03,.05,.006)
  },
  beanie(b,c){
    face(b,c);b.use('#3a2a20','cloth').loft([[.112,.04,.03,.055],[.125,.066,.052,.036],[.165,.093,.073,.017],[.185,.092,.082,-.002]],14,2.2,false);b.use('#7c3b33','skin').box(.103,.166,0,.012,.01,.04,.003)
    b.bone=HAT;b.use('#fff','teamCloth').loft([[.285,.119,.101,-.006],[.32,.121,.103,-.008],[.322,.112,.095,-.009],[.37,.1,.084,-.014],[.41,.06,.052,-.02],[.425,.012,.012,-.022]],18,2.1);b.use('#efe6d2','cloth').ball(-.022,.452,0,.042,.04,.042,10,8);b.loft([[.28,.121,.103,-.006],[.292,.122,.104,-.006]],18,2.1)
    b.bone=HEAD;b.use('#101315','glass',{rough:.06}).box(.108,.252,.038,.016,.036,.056,.006);b.box(.108,.252,-.038,.016,.036,.056,.006);b.use('#c79a3a','gold').box(.112,.262,0,.01,.006,.03,.001);for(const s of [-1,1])b.beam([.1,.258,s*.066],[0,.255,s*.09],.005,.005)
    b.bone=CHEST;b.use('#a8231c','cloth',{wear:.2}).at(0,.42,0,PI/2).torus(-.005,0,.0,.078,.034,16,8).end();b.at(.09,.33,.05,0,0,.15).box(0,0,0,.025,.2,.075,.01).end()
  },
  cap(b,c){
    face(b,c,{hair:'#2a1a12'});b.bone=HAT;b.use('#fff','teamCloth').loft([[.29,.115,.097,-.006],[.34,.112,.094,-.01],[.385,.082,.07,-.014],[.4,.02,.02,-.014]],16,2.2);b.at(.13,.292,0,0,0,-.14);b.use('#2b3135','cloth').loft([[-.006,.08,.082],[.004,.08,.082]],14,2.4);b.end();b.use('#efe6d2','paint').box(.106,.335,0,.012,.034,.056,.004)
    b.bone=HEAD;b.use('#1f2427','rubber',{rough:.45});b.at(0,.255,0,0,PI/2).torus(0,0,-.005,.128,.011,16,6,PI).end();for(const s of [-1,1]){b.ball(-.006,.235,s*.105,.045,.054,.03,12,8);b.use('#fff','team').tube([-.006,.235,s*.128],[-.006,.235,s*.137],.018,.015,10);b.use('#1f2427','rubber',{rough:.45})}
    b.beam([.01,.2,-.115],[.12,.16,-.05],.008,.008);b.ball(.122,.16,-.045,.012,.012,.016,8,6)
  },
  gasmask(b,c){
    face(b,c,{mask:3});b.use('#262b2d','rubber',{rough:.42});b.loft([[.12,.05,.045,.05],[.16,.09,.07,.03],[.22,.112,.086,.016],[.29,.11,.086,.008]],16,2.4,false)
    for(const s of [-1,1]){b.at(.118,.25,s*.043,0,-s*.32);b.use('#3b4245','rubber');b.tube([-.02,0,0],[.012,0,0],.036,.034,16);b.use('#ffb648','glow',{rough:.09}).tube([.011,0,0],[.015,0,0],.028,.027,16);b.end();b.use('#5a6250','paint',{wear:.4});b.tube([.075,.155,s*.045],[.105,.13,s*.115],.036,.036,14);b.use('#23282b','rubber');b.tube([.104,.131,s*.113],[.11,.126,s*.127],.03,.03,14)}
    b.use('#30363a','rubber');b.tube([.1,.165,0],[.142,.15,0],.027,.03,14);b.bone=HAT;b.use('#fff','teamCloth').loft([[.02,.13,.15,-.02],[.12,.125,.118,-.02],[.24,.13,.112,-.014],[.33,.126,.108,-.012],[.39,.09,.078,-.02],[.415,.02,.02,-.026]].map(([y,a,z,o])=>[y,a*.985,z,o-.028]),16,2.2)
  },
  boonie(b,c){
    face(b,c);b.use('#3c4a30','skin');for(const s of [-1,1]){b.at(.086,.21,s*.045,0,-s*.5,.3);b.box(0,0,0,.012,.018,.055,.003);b.end()}
    b.bone=HAT;b.use('#5e6240','cloth',{wear:.62}).loft([[.292,.205,.19,-.004],[.285,.21,.195,-.004],[.296,.2,.186,-.004],[.31,.13,.115,-.006]],20,2);b.loft([[.3,.12,.103,-.006],[.36,.112,.096,-.01],[.39,.09,.078,-.012],[.4,.02,.02,-.012]],18,2.2);b.use('#fff','teamCloth').loft([[.306,.1225,.1055,-.006],[.335,.119,.1025,-.008]],18,2.2)
    b.use('#4c6a35','cloth');for(let i=0;i<13;i++){const a=i*2.4,r=.12+(i%3)*.02;b.at(cos(a)*r-.006,.33,sin(a)*r,0,-a,-.5-(i%4)*.18);b.box(.02,.035,0,.006,.11,.022,0);b.end()}
  },
  riot(b,c){
    face(b,c,{mask:1});b.bone=HAT;b.use('#2a3339','rubber',{rough:.4,wear:.4}).loft([[.2,.12,.115,-.03],[.27,.138,.124,-.014],[.33,.142,.126,-.014],[.39,.114,.102,-.016],[.425,.06,.055,-.016],[.435,.01,.01,-.016]],18,2.2);b.use('#fff','teamCloth').box(-.016,.418,0,.2,.03,.05,.008);b.box(-.12,.33,0,.05,.12,.05,.008)
    b.use('#9fd4e0','glass',{rough:.05,metal:.6}).grid([.13,.2,.27,.32].map((y,j)=>Array.from({length:9},(_,i)=>{const a=(i/8-.5)*2.1,r=.158+(j===1?.006:0);return [cos(a)*r-.01,y,sin(a)*r*.86]})),false,true)
    b.use('#1d2225','rubber').grid([.318,.352].map(y=>Array.from({length:9},(_,i)=>{const a=(i/8-.5)*2.3;return [cos(a)*.163-.01,y,sin(a)*.163*.86]})),false,true)
    b.at(.153,.372,0,PI/4);b.use('#e8b64a','gold').box(-.006,0,0,.012,.078,.078,.002);b.use('#c4161c','paint',{wear:.1}).box(-.003,0,0,.012,.066,.066,.002);b.end();b.use('#e8b64a','gold');for(const o of [-1,0,1]){b.box(.1575,.372+o*.014,0,.003,.005,.036,0);b.box(.1575,.372,o*.014,.003,.036,.005,0)}
  },
  tiger(b,c){
    face(b,c);b.use('#c4503a','skin');for(const s of [-1,1])b.tube([.092,.19,s*.055],[.098,.19,s*.057],.014,.01,10)
    b.bone=HAT;b.use('#e58a1c','cloth').loft([[.12,.1,.112,-.045],[.2,.118,.118,-.03],[.28,.138,.122,-.012],[.34,.138,.122,-.012],[.4,.108,.097,-.016],[.435,.05,.045,-.016],[.44,.01,.01,-.016]],18,2.1)
    b.use('#f4ead4','cloth').loft([[.272,.142,.126,-.01],[.298,.143,.127,-.01]],18,2.1);b.use('#1c1613','cloth');b.box(.1,.402,0,.05,.014,.09,.004);b.box(.118,.378,0,.03,.012,.066,.004);b.box(.128,.39,0,.02,.05,.014,.004)
    for(const s of [-1,1]){b.use('#e58a1c','cloth').ball(-.01,.44,s*.09,.02,.048,.042,10,8);b.use('#f7b9a8','cloth').ball(.006,.438,s*.09,.01,.03,.026,8,6);b.use('#fdf8ea','glass',{rough:.2}).ball(.118,.342,s*.055,.022,.029,.03,10,8);b.use('#14100e','glass',{rough:.05}).ball(.136,.34,s*.052,.01,.016,.016,8,6);b.use('#1c1613','cloth').beam([.118,.37,s*.025],[.105,.385,s*.085],.012,.014,.003);b.use('#fff','teamCloth').loft([[.02,.035,.012,.0,s*.115],[.14,.045,.014,-.004,s*.116]],8);b.use('#efe6d2','cloth').ball(0,.0,s*.117,.026,.026,.026,8,6);b.use('#f4ead4','cloth');for(let i=-1;i<2;i++)b.tube([.13,.314+i*.006,s*.03],[.125,.312+i*.018,s*.11],.0022,.001,4)}
    b.use('#d9503c','cloth').ball(.142,.322,0,.018,.014,.02,8,6)
    b.bone=TAIL;b.use('#e58a1c','cloth').limb([0,0,0],[.5,0,0],[[0,.03],[.3,.03,.03,.02],[.7,.03,.03,-.02],[1,.024]],9);b.use('#1c1613','cloth');for(let i=0;i<4;i++)b.limb([.1+i*.11,0,0],[.13+i*.11,0,0],[[0,.034],[1,.034]],9);b.ball(.51,0,0,.034,.034,.034,8,6)
  },
  lion(b,c){
    face(b,c,{mask:1});b.bone=HAT;b.use('#c4201a','paint',{wear:.1}).loft([[.27,.15,.14,-.012],[.33,.155,.146,-.014],[.4,.12,.115,-.016],[.45,.06,.06,-.02],[.46,.01,.01,-.02]],18,2.1)
    b.use('#f0dfb8','cloth');for(let i=0;i<20;i++){const a=i/20*PI*2;b.ball(cos(a)*.155-.012,.27,sin(a)*.145,.028,.026,.028,7,5)}
    b.use('#e8b64a','gold').loft([[.42,.04,.034,.05],[.5,.026,.024,.066],[.56,.006,.006,.05]],10);b.at(.128,.37,0,0,0,.35);b.use('#cfe8f5','glass',{rough:.03,metal:1}).tube([0,0,0],[.012,0,0],.028,.028,16);b.use('#e8b64a','gold').at(.01,0,0,0,PI/2).torus(0,0,0,.031,.006,16,6).end();b.end()
    for(const s of [-1,1]){b.use('#fff','teamCloth').ball(.09,.37,s*.082,.045,.045,.04,12,8);b.use('#fdf8ea','glass',{rough:.12}).ball(.112,.37,s*.086,.032,.034,.03,12,8);b.use('#0d0b0a','glass',{rough:.04}).ball(.137,.37,s*.087,.013,.017,.016,8,6);b.use('#e8b64a','gold').loft([[.38,.03,.012,-.06,s*.14],[.45,.046,.012,-.075,s*.17],[.5,.01,.006,-.08,s*.185]],8);b.use('#2f9a63','cloth').ball(.02,.43,s*.07,.03,.02,.03,8,6)}
    b.bone=TAIL;for(let i=0;i<5;i++){b.use(['#c4201a','#e8a832','#f0dfb8','#2f9a63','#c4201a'][i],'cloth').box(.18,(i-2)*.002,(i-2)*.05,.36,.012,.044,.004)}
  },
  bandana(b,c){
    face(b,c,{hair:'#0f0d0d'});b.bone=HAT;b.use('#15110f','cloth').loft([[.31,.112,.094,-.012],[.36,.092,.078,-.014],[.4,.05,.044,-.016]],14,2.2);b.use('#fff','teamCloth').loft([[.283,.114,.096,-.006],[.325,.112,.094,-.009]],18,2.2);b.use('#15110f','cloth').ball(-.085,.39,0,.05,.045,.05,10,8);b.use('#c4201a','cloth').at(-.075,.385,0,0,0,.6).torus(0,0,0,.001,.03,8,8).end()
    b.bone=HEAD;b.use('#14171a','rubber').ball(.1,.25,.036,.012,.024,.026,10,7);b.beam([.098,.265,.05],[-.02,.29,.092],.008,.006);b.use('#a8584a','skin');b.box(.098,.2,-.046,.006,.045,.005,.001);b.use('#e6d8b8','wood').tube([.1,.162,.02],[.17,.155,.05],.0035,.0025,5)
    b.bone=TAIL;b.use('#fff','teamCloth').box(.15,.0,.03,.3,.008,.05,.002);b.box(.12,.01,-.03,.24,.008,.045,.002)
  },
  wealth(b,c){
    face(b,c,{hair:'#120e0d'});b.use('#120e0d','cloth');for(const s of [-1,1]){b.limb([.112,.184,s*.008],[.1,.166,s*.075],[[0,.008],[.4,.011],[1,.003]],7);b.limb([.1,.166,s*.075],[.098,.12,s*.085],[[0,.005],[1,.002]],6)}
    b.at(.07,.135,0,0,0,-.25);b.loft([[-.2,.004,.004,.02],[-.13,.03,.035],[-.04,.034,.05],[.0,.02,.05]],10);b.end();b.use('#e0705c','skin');for(const s of [-1,1])b.ball(.085,.2,s*.05,.014,.012,.014,8,6)
    b.bone=HAT;b.use('#191416','cloth',{rough:.6}).loft([[.28,.122,.105,-.006],[.35,.122,.106,-.01],[.36,.09,.08,-.03],[.45,.082,.074,-.04],[.47,.05,.05,-.042]],18,2.6);b.use('#e8b64a','gold').loft([[.278,.126,.109,-.006],[.3,.127,.11,-.006]],18,2.6);b.loft([[.352,.125,.109,-.01],[.362,.12,.104,-.012]],18,2.6);b.use('#c4161c','glass',{rough:.1}).ball(.122,.326,0,.014,.02,.02,10,8);b.use('#e8b64a','gold').at(.118,.326,0,0,PI/2).torus(0,0,0,.024,.005,16,6).end()
    b.use('#fff','teamCloth').box(-.022,.415,0,.13,.022,.142,.006)
    // Official's wings: they flap when he runs.
    b.bone=TAIL;for(const s of [-1,1]){b.use('#191416','cloth').beam([0,0,s*.09],[0,.012,s*.33],.05,.008,.002);b.use('#e8b64a','gold').beam([.0,.0065,s*.09],[0,.0185,s*.33],.056,.003);b.ball(0,.012,s*.335,.03,.012,.02,8,6)}
  }
}
const cache=new Map()
export function operatorGeometry(skin,lean=false){
  skin=((skin%10)+10)%10;const key=skin+(lean?10:0)
  if(!cache.has(key)){const b=new Build(lean,lean),c=ROSTER[skin];body(b,skin,c);HATS[c.hat](b,c);const g=b.geometry();g.userData.hat=c.hat;cache.set(key,g)}
  return cache.get(key)
}
export function freeOperators(){for(const g of cache.values())g.dispose();cache.clear()}

const v3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),mat=()=>new THREE.Matrix4(),X=v3(),Y=v3(),Z=v3(),T=v3(),E=new THREE.Euler(),Q=new THREE.Quaternion(),ONE=v3(1,1,1),A=v3(),B=v3(),C=v3(),D=v3(),H=v3(),M=mat(),N=mat()
const frame=(out,p,x,y,z,s=1)=>out.compose(p,Q.setFromEuler(E.set(x,y,z,'YXZ')),D.set(s,s,s))
// Aligns local +X with a-b and keeps +Y as close as possible to the hint.
function bone(out,a,b,hint){
  X.copy(b).sub(a).normalize();Y.copy(hint).addScaledVector(X,-hint.dot(X));if(Y.lengthSq()<1e-6)Y.set(0,1,0).addScaledVector(X,-X.y);Y.normalize();Z.crossVectors(X,Y);out.makeBasis(X,Y,Z);out.setPosition(a);return out}
function joint(out,a,b,l1,l2,hint){
  T.copy(b).sub(a);const d=min(l1+l2-.002,max(.08,T.length()));T.normalize();const k=(l1*l1-l2*l2+d*d)/(2*d),h=sqrt(max(0,l1*l1-k*k))
  Y.copy(hint).addScaledVector(T,-hint.dot(T)).normalize();out.copy(a).addScaledVector(T,k).addScaledVector(Y,h);b.copy(a).addScaledVector(T,d);return out}
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t),span=(t,a,b)=>smooth((t-a)/(b-a))
export class Operator{
  constructor(scene,shared,skin,team,lean=false){
    this.skin=skin;this.material=built(shared,{fog:.72,freq:1.7,team,rim:.55,clean:.7});this.material.envMap=scene.environment;this.material.envMapIntensity=1.35;this.bones=Array.from({length:BONES},()=>{const b=new THREE.Bone();b.matrixAutoUpdate=false;return b})
    const m=this.mesh=new THREE.SkinnedMesh(operatorGeometry(skin,lean),this.material);m.bindMode='detached';m.bind(new THREE.Skeleton(this.bones,this.bones.map(()=>mat())),mat());m.boundingSphere=new THREE.Sphere(v3(0,1,0),2.6);m.castShadow=true;m.layers.enable(2);m.name='operator'
    this.root=new THREE.Group();this.root.add(m);scene.add(this.root);this.m=this.bones.map(b=>b.matrixWorld)
    this.phase=Math.random();this.speed=0;this.lean=0;this.side=0;this.kick=0;this.low=0;this.dead=0;this.wave=0;this.turn=0;this.yaw=null;this.face=0;this.muzzle=v3();this.wind=v3();this.air=0;this.cheer=0;this.hit=0;this.crown=v3()
  }
  tint(color){this.material.userData.u.uTeam.value.set(color)}
  fire(){this.kick=1}
  flinch(){this.hit=1}
  // Knocked over by a shot that came from world angle `from`.
  fall(from){this.dead=1e-3;this.face=from??-this.root.rotation.y;this.spin=(this.skin%2?1:-1)*(.4+(this.skin%3)*.3);this.style=(this.style??this.skin)+1}
  rise(){this.dead=0;this.air=1}
  update(q,dt,now,{cheer=0,slump=0}={}){
    const m=this.m,ang=q.angle||0,dirX=cos(ang),dirZ=sin(ang),vx=(q.vx||0)*U,vz=(q.vy||0)*U,fwd=vx*dirX+vz*dirZ,side=-vx*dirZ+vz*dirX,k=1-exp(-dt*11)
    const sp=hypot(fwd,side);this.speed+=(sp-this.speed)*k;this.lean+=(fwd-this.lean)*k;this.side+=(side-this.side)*k
    this.kick*=exp(-dt*15);this.hit*=exp(-dt*9);this.low+=((q.dashing>0?1:0)-this.low)*(1-exp(-dt*18));this.air*=exp(-dt*5);this.cheer+=((cheer||0)-this.cheer)*(1-exp(-dt*7))
    const giant=q.giant||1,amt=min(1,this.speed/6.2),down=this.dead>0
    this.phase=(this.phase+this.speed/giant*dt/(1.25+amt*.95))%1;this.wave+=dt*(2+amt*9)
    this.root.position.set(q.x*U,0,q.y*U);this.root.rotation.set(0,-ang,0);this.root.scale.setScalar(giant*(1-this.air*.35))
    let fade=0
    if(down){
      this.dead+=dt;const t=this.dead,f=min(1,t/.62),hop=sin(min(1,t/.5)*PI)*.42+(t>.5?sin(min(1,(t-.5)/.26)*PI)*.09:0),flip=this.style%3===0?-2*PI:0
      const yaw=-this.face,back=smooth(f)*(PI/2+flip),slide=smooth(min(1,t/.7))*.9
      this.root.rotation.set(0,yaw+(1-smooth(t/.12))*0,0);this.fallen=back;this.hop=hop;this.slide=slide;fade=max(0,(t-1.15)/.55)
      if(fade>=1){this.root.visible=false;return}
    }
    this.root.visible=true;this.material.userData.u.uFade.value=min(1,fade*.92);this.material.userData.u.uRim.value=q.inv>0?1.5+sin(now*22)*.8:.3+this.hit*2.4
    const c=this.cheer*(down?0:1),run=amt*(1-c),dash=this.low,cyc=this.phase*2*PI
    // Pelvis
    const bob=abs(sin(cyc))*.055*run,jump=c*abs(sin(now*7+this.skin))*.22,slouch=slump*.09*(1-run)
    H.set(-dash*.1,HIP-.035-run*.05+bob-dash*.36+jump-slouch,sin(cyc)*.018*run)
    const twist=max(-.75,min(.75,Math.atan2(this.side,abs(this.lean)+.8)*(this.lean<-.5?-1:1)))*run*.8
    const lx=-this.side*.018,lz=-this.lean*.016-dash*.5+c*.05-slump*.1
    frame(m[PELVIS],H,lx,-twist-.18*(1-run)+c*sin(now*7)*.3,lz*.6+cos(cyc*2)*.02*run)
    // Chest counters the hips and turns bladed behind the rifle.
    const pitch=(q.pitch||0)*(1-c)-slump*.25,blade=-.34*(1-c)
    A.set(0,.17,0).applyMatrix4(m[PELVIS]);frame(m[CHEST],A,lx*1.4+sin(cyc)*.03*run,blade+sin(cyc)*.07*run-this.kick*.05,lz+pitch*.42-this.kick*.05-this.hit*.16+sin(now*1.9+this.skin)*.008)
    // Head
    A.set(.006,.352,0).applyMatrix4(m[CHEST]);frame(m[HEAD],A,lx*.5+c*sin(now*7)*.2,c*sin(now*3.5)*.4,pitch*.72+lz*.2-dash*-.2-this.hit*.3-slump*.35,1.13);m[HAT].copy(m[HEAD])
    // Rifle: shoulder pocket, straight along the aim line.
    const re=q.reload>0?1-q.reload/(q.reloadMax||1):0,on=q.reload>0,tilt=on?span(re,0,.16)*(1-span(re,.84,1)):0
    B.set(.0,.3,.13).applyMatrix4(m[CHEST]);const gp=pitch*(1-tilt)+this.kick*.1+tilt*.45-dash*.35+run*cos(cyc*2)*.012,gy=tilt*.35+dash*.3
    C.set(.29-this.kick*.06,-.085-tilt*.02,-.035);E.set(0,gy,gp,'YXZ');C.applyEuler(E).add(B)
    const raise=c;C.lerp(D.set(.12,1.98+jump+sin(now*14)*.05,.3),raise);frame(m[GUN],C,tilt*-.5+raise*.2,gy+raise*.5,gp+raise*1.35)
    // Magazine swap
    const out=on?span(re,.17,.3):0,back=on?span(re,.44,.62):0,gone=out-back;m[MAG].copy(m[GUN]);if(gone>0)m[MAG].multiply(M.makeTranslation(-gone*.1,-gone*.45,0));if(gone>.96)m[MAG].scale(D.setScalar(1e-4))
    this.muzzle.set(.63,.052,0).applyMatrix4(m[GUN]);this.root.updateMatrix();this.muzzle.applyMatrix4(this.root.matrix)
    for(let i=0;i<2;i++){
      const s=i?1:-1,sh=v3(-.012,.325,s*(.185+.02*ROSTER[this.skin%10].g)).applyMatrix4(m[CHEST]),hand=v3()
      if(i)hand.set(-.02,-.03,.012).applyMatrix4(m[GUN]);else hand.set(.3,.012,-.01).applyMatrix4(m[GUN]).lerp(D.set(.12-gone*.1,-.1-gone*.45,0).applyMatrix4(m[GUN]),tilt*(re<.7?1:0))
      if(!i&&c>.01)hand.lerp(D.set(.1,1.9+jump+cos(now*14)*.09,-.34),c)
      // Leave room for the fist, which extends past the wrist.
      A.copy(hand).sub(sh).normalize();hand.addScaledVector(A,-.075);C.set(i?-.35:-.1,-1,i?.62:-.42);if(c>.3)C.set(0,-.2,s)
      const elbow=joint(v3(),sh,hand,UPPER,LOWER,C);bone(m[ARM[i]],sh,elbow,D.set(-.2,.7,s*.7));bone(m[FORE[i]],elbow,hand,D.set(-.1,.9,s*.5))
    }
    for(let i=0;i<2;i++){
      const s=i?1:-1,ph=(this.phase+(i?.5:0))%1,L=run*(.62+dash*.2)+.0,mx=this.speed>.1?this.lean/this.speed:0,mz=this.speed>.1?this.side/this.speed:0
      let off,lift=0,tip=0
      if(ph<.42)off=.5-ph/.42;else{const t=(ph-.42)/.58;off=-.5+smooth(t);lift=sin(t*PI);tip=t<.5?-1.05*sin(t*2*PI)*.8:.3*sin((t-.5)*2*PI)}
      const stance=.15+.03*(1-run),fx=(1-run)*(i?-.13:.13)
      A.set(fx+off*L*mx*1.25,.105+lift*(.06+.2*run)*run,s*stance+off*L*mz*1.05);if(jump>0)A.y+=jump*.8;if(dash>.05){A.x+=dash*(i?-.42:.4);A.y+=dash*(i?.08:0)}
      const hip=v3(0,-.06,s*.098).applyMatrix4(m[PELVIS]);C.set(1,.05,s*.28);if(dash>.4&&i)C.set(.7,-.5,.3)
      const knee=joint(v3(),hip,A,LEG,LEG,C);bone(m[THIGH[i]],hip,knee,D.set(1,.1,s*.15));bone(m[SHIN[i]],knee,A,D.set(1,.2,s*.15));frame(m[FOOT[i]],A,0,-s*.2*(1-run)-twist*.6,tip*run*(mx<-.3?-.5:1)-dash*(i?.8:-.35))
    }
    // Loose cloth trails behind the head or the hips.
    const hat=this.mesh.geometry.userData.hat,flow=min(1,this.speed/7)
    if(hat==='wealth'){A.set(-.04,.425,0).applyMatrix4(m[HEAD]);m[TAIL].copy(m[HEAD]).setPosition(A).multiply(M.makeRotationX(sin(now*17)*.12*(.2+flow+c)))}
    else if(hat==='tiger'){A.set(-.13,.03,0).applyMatrix4(m[PELVIS]);frame(m[TAIL],A,0,PI+sin(this.wave*.9)*.5,.65-flow*.35+sin(this.wave*1.3)*.15)}
    else{A.set(-.12,hat==='lion'?.27:.31,0).applyMatrix4(m[HEAD]);frame(m[TAIL],A,0,PI+sin(this.wave)*.14,-1.25+flow*.95+sin(this.wave*1.4)*.09)}
    if(down)this.tumble(dt)
    this.crown.set(0,down?.6:2.32,0).applyMatrix4(this.root.matrix)
  }
  // Death: the standing pose is thrown over as a whole while limbs flail and the hat flies.
  tumble(){
    const m=this.m,t=this.dead,b=this.fallen,limp=span(t,.04,.4),rest=span(t,.45,.8)
    // Limbs open up around their own roots first.
    const swing=(i,j,a)=>{const p=v3().setFromMatrixPosition(m[i]);N.makeTranslation(p.x,p.y,p.z).multiply(M.makeRotationFromEuler(E.set(a[0],a[1],a[2],'XYZ'))).multiply(M.makeTranslation(-p.x,-p.y,-p.z));for(const x of j)m[x].premultiply(N)}
    const f=(1-rest)*sin(t*31)*.35
    swing(ARM[0],[ARM[0],FORE[0]],[-1.1*limp,.2,1.1*limp+f]);swing(ARM[1],[ARM[1],FORE[1]],[1.2*limp,-.2,1.3*limp-f]);swing(THIGH[0],[THIGH[0],SHIN[0],FOOT[0]],[-.34*limp,0,.5*limp*(1-rest*.7)+f]);swing(THIGH[1],[THIGH[1],SHIN[1],FOOT[1]],[.3*limp,0,.85*limp*(1-rest*.4)-f]);swing(HEAD,[HEAD],[this.spin*.4*rest,this.spin*rest,.35*limp-.5*rest])
    const g=v3().setFromMatrixPosition(m[GUN]);frame(N,D.set(g.x*(1-limp)+limp*(.2+t*.5),max(.05,g.y+t*1.6-t*t*5.2),g.z+limp*.45),t<.75?t*4:3,t*3,t<.75?t*7:5.2);m[GUN].copy(N);m[MAG].copy(N)
    M.makeTranslation(-this.slide,.98-(.98-.33)*smooth(min(1,t/.55))+this.hop,0);N.makeRotationZ(b);M.multiply(N).multiply(N.makeTranslation(0,-.98,0))
    for(let i=0;i<BONES;i++)if(i!==GUN&&i!==MAG&&i!==HAT)m[i].premultiply(M)
    m[HAT].premultiply(M);
    // Hat pops off with a bounce.
    const h=min(t,1.1),y=1.75+h*3.6-h*h*6.4,ground=y<.12?.12+abs(sin((h-.8)*9))*.12*max(0,1.1-h):y;frame(N,D.set(-.25-h*1.5,ground,h*.55*this.spin),h*3*this.spin,h*5,h*8*(ground>.13?1:.95));m[HAT].copy(N).multiply(M.makeTranslation(0,-.32,0))
  }
  dispose(){this.mesh.skeleton.dispose();this.material.dispose();this.root.removeFromParent()}
}
