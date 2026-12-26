// A stage is graded independently of its wardrobe. Use warm focus light on
// dark wood, cool half-tones on ice, and narrower optics for small objects.
const pools={
  sunrise:['#365974','#ffd2a4','#ffdda3','#f4c899','#ffdfa4','#cee6ff','#ad8071',2.18,1.04,1.04],
  opera:['#221731','#714256','#8b5559','#5c4354','#ffe0a1','#e2d6f9','#945647',1.96,.93,1.05],
  frost:['#16385e','#699ecc','#c6c7de','#7c9caf','#fff0d6','#bacff4','#886970',2.14,1.08,1.02],
  moon:['#071831','#24447d','#985767','#2a486b','#ffdeb1','#95c2fe','#684948',2.03,1.05,1.13],
  river:['#11577e','#7bbbb5','#fff3ca','#89bcb1','#fff0bd','#c0e9ff','#497984',2.31,1.03,1.02],
  mist:['#2a3546','#68838b','#bfd6d7','#719898','#ffe4ab','#d6ecec','#506071',1.79,1.26,1.04],
  rain:['#10182e','#363669','#496e8f','#2f4562','#a4bdf1','#b7cdf4','#836060',1.92,1.17,1.15],
  feast:['#4e2234','#ad4348','#f69b61','#78463f','#ffdbb0','#ffe9c7','#824c41',1.86,.94,1.08]
}
const light=(name,x)=>{
  const [top,mid,low,fog,sun,sky,ground,sunPower,fill,exposure]=pools[name]
  return {top,mid,low,fog,near:name==='mist'?21:36,far:name==='mist'?51:82,sun,sunPower,sunAt:[x,24,14],
    sky,ground,fill,exposure,rim:sky,rimPower:.52,env:.39,stars:['moon','rain'].includes(name)?.85:0,hills:mid,
    weather:name==='frost'?{snow:.21}:{}}
}
// Surface, environment, wood or stone colour, secondary colour, key light,
// vertical span, minimum width, pitch in radians and costume scale.
const stages={
  album:    ['slate','sunrise','#648386','#eac17f',-18,13.2,13.4,.70,1.2],
  minds:    ['rug','feast','#275568','#e4b476',13,12.4,13.8,.75,1.19],
  mime:     ['stage','opera','#814637','#faac64',-15,14.5,14.5,.67,1.2],
  thread:   ['courtyard','moon','#376a78','#feb696',-20,14.1,14.6,.81,1.13],
  seats:    ['rug','feast','#296262','#f0bc68',-14,13.6,14.7,.83,1.22],
  carry:    ['street','sunrise','#97725b','#fcbe67',12,12.25,10.75,.83,1.1],
  lion:     ['canal','moon','#21627b','#fcab65',-18,13,10.4,.60,1.12],
  kite:     ['meadow','river','#678e69','#e7d888',18,15.1,13.9,.48,1.15],
  boat:     ['canal','river','#197186','#ffe19e',-13,13.82,11.45,.73,1.08],
  snowball: ['snow','frost','#97b3cb','#759aba',-12,14.3,10.7,.75,1.12],
  fog:      ['slate','mist','#547479','#edc57e',14,12.6,10.2,.98,1.12],
  couplet:  ['wood','feast','#8c533c','#fbc975',-14,12.25,13.9,.89,1.07],
  shadow:   ['stage','opera','#48273b','#d69a49',17,14.35,15.15,.50,1.08],
  weigh:    ['wood','sunrise','#a2734d','#dfaf6d',-18,13.2,13.42,.71,1.04],
  print:    ['paper','feast','#af805b','#fbcb88',16,14.36,13.26,1.04,.98],
  kitchen:  ['slate','feast','#506e76','#f2bd82',-12,13.8,12.15,.88,1.1],
  leaks:    ['wood','rain','#605255','#dbc18b',18,13.48,11.8,.91,1.16],
  tracks:   ['yard','sunrise','#987258','#efba67',-15,14.98,14.06,.93,1.13],
  lids:     ['brook','river','#518987','#efd3a2',-19,14.6,13.65,.78,1.14],
  lamps:    ['street','moon','#31435b','#e6a959',-12,14.3,11.9,.81,1.115],
  ink:      ['court','sunrise','#435a60','#dfc386',-19,16.6,13.35,.97,1.11],
  volley:   ['roof','sunrise','#516f87','#e2b881',-16,15.1,14.2,.79,1.15],
  curling:  ['ice','frost','#83b4c8','#edf1e9',11,16.56,11.5,.91,1.28],
  bridge:   ['canal','river','#257088','#edc68f',-21,13.32,13.9,.87,1.15],
  dragon:   ['court','moon','#446066','#e4ac72',-17,13.4,12.71,.79,1.11],
  auction:  ['rug','opera','#25535e','#e0ae58',-16,13.6,13.8,.69,1.09],
  harvest:  ['rug','feast','#665054','#edc983',16,13.62,14.7,.75,1.23],
  gifts:    ['wood','sunrise','#97654d','#ffc877',12,13.62,13.18,.77,1.18],
  stalls:   ['street','sunrise','#7d7f78','#ffdf94',-18,13.12,14.74,.81,1.12],
  windows:  ['slate','moon','#32495d','#f7b762',-19,13.68,14.54,.69,1.14]
}
export const SETS={},OUTFITS={},GRADING={}
for(const [id,[floor,sky,base,trim,sun,span,width,tilt,size]] of Object.entries(stages)){
  const mood=light(sky,sun)
  SETS[id]={floor,sky,base,trim,mood,span,width,tilt,size}
  const night=['moon','rain','opera'].includes(sky)
  OUTFITS[id]={key:sky==='rain'?'#ffe9bd':mood.sun,bounce:night?'#8ccaff':'#a1d6ff',strength:night?1.18:1.07,scale:night?1.14:1.11}
  GRADING[id]=[sky==='frost'?.81:floor==='rug'?.87:.89,.97,night?.94:.96]
}
