// Eight seconds at 30 fps. Local XYZ angles in radians, +X forward, +Y up.
// Both the Blender bake and the live player use the same continuous curves.
export const IDLE_SECONDS=8
export const IDLE_NAMES={
  twintail:'歪头招手',braid:'害羞点头',deepseek:'小鱼摆尾',gemini:'好奇探爪',
  claude:'花开迎客',grok:'得意挑肩',gpt:'灵光一闪',qwen:'轻摇团扇',
  kimi:'困得点头',glm:'小猫洗脸',dou:'闻闻饭香',naiwa:'捧腹大笑'
}
const {sin,PI}=Math
const phases=Object.fromEntries(Object.keys(IDLE_NAMES).map((id,i)=>[id,i*1.23]))
function ease(x){
  return x<=0?0:x>=1?1:x*x*(3-2*x)
}
// Start, settle, release, finish. Offset these for anticipation and follow-through.
function beat(t,a,b,c,d){
  return ease((t-a)/(b-a))*ease((d-t)/(d-c))
}

// Inhale, a peal of laughter, a breath, then two quieter chuckles.
// The forearms squeeze in while the feet and hips remain planted.
function laugh(t,p){
  const prep=beat(t,.28,.74,.8,1.16)
  const big=beat(t,.82,1.26,2.65,3.41)
  const small=beat(t,3.69,4.05,4.82,5.54)
  const catchBreath=beat(t,2.95,3.45,3.58,4.04)+.72*beat(t,5.05,5.56,5.88,6.71)
  const bursts=u=>beat(u,.86,1.24,1.36,1.68)+.86*beat(u,1.51,1.83,1.87,2.15)
    +.69*beat(u,2.04,2.34,2.42,2.78)+.48*beat(u,2.57,2.78,2.81,3.14)
    +.8*beat(u,3.71,4.03,4.18,4.44)+.62*beat(u,4.32,4.61,4.71,5.11)
  const shake=bursts(t-.055),open=.61*big+.48*small+.39*bursts(t+.035)
  const shut=beat(t,.71,1.03,3.05,3.46)+beat(t,3.64,3.96,5.06,5.55)+beat(t,6.85,6.94,6.97,7.09)
  const tilt=.08*big-.11*small
  const squeeze=.38*prep+.62*big+.45*small+.38*shake
  return {
    torso:[tilt+.017*sin(p),.075*small-.06*big,.019*sin(2*p)+.135*big+.135*shake-.09*prep-.14*catchBreath],
    head:[.77*tilt,.095*sin(p)-.14*big+.12*small,.026*sin(2*p-.6)+.17*big+.24*bursts(t-.11)-.095*prep-.12*catchBreath],
    hugL:[-.036*squeeze,-.126*squeeze,.155*squeeze+.014*shake],
    hugR:[.032*squeeze,.114*squeeze,.148*squeeze+.004*shake],
    laugh:[0,0,-.875*open],
    lidL:[0,0,-2.47*shut],lidR:[0,0,-2.47*shut]
  }
}

// The sleeves already flare out a little in the bind pose. Rotate the
// shoulder, forearm and hand independently and keep each joint at its seam.
export function sampleIdle(id,seconds){
  const t=seconds-IDLE_SECONDS*Math.floor(seconds/IDLE_SECONDS)
  const p=t*2*PI/IDLE_SECONDS
  if(id==='naiwa')return laugh(t,p)
  const b=(a,h,r,e)=>beat(t,a,h,r,e)
  const phase=phases[id]
  const breath=sin(2*p+phase)+.22*sin(3*p+phase)
  const sway=sin(p+phase),lag=sin(2*p+phase-.48)
  const torso=[.012*sway,.015*sin(p-.4+phase),.018*breath]
  const head=[.024*sin(p+.6+phase),.038*sway,.024*lag]
  const pose={torso,head}
  if(id==='dou'){
    const sniff=b(.55,1.32,2.32,3.22)+.64*b(4.92,5.53,5.89,6.82)
    const yum=b(1.32,1.52,1.6,1.85)+.77*b(1.84,2.03,2.13,2.35)
    const proud=b(2.58,3.19,3.75,4.56)
    torso[2]+=.106*sniff+.024*yum+.04*proud
    head[0]+=.105*sniff-.085*proud
    head[1]+=.18*proud-.12*sniff
    head[2]+=-.292*sniff-.044*yum+.13*proud
    return pose
  }
  const arm=(side,out,forward,elbow,turn=0,wrist=0,curl=0)=>{
    const s=side==='L'?1:-1
    pose['arm'+side]=[s*(.055+.026*lag+out),s*turn,.045+.032*breath+forward]
    pose['fore'+side]=[s*curl,0,.032+.02*lag+elbow]
    pose['hand'+side]=[0,0,wrist]
  }
  let bounce=.028*lag
  switch(id){
    case 'twintail': {
      const hello=b(.56,1.17,2.54,3.27)
      const wave=b(1.01,1.29,1.32,1.64)+.87*b(1.62,1.91,1.97,2.34)
      const dip=b(.25,.6,.68,1.11)+.72*b(2.68,3.04,3.14,3.62)
      const peek=b(4.49,5.22,5.88,6.76)
      torso[0]+=-.077*hello+.065*peek
      torso[1]+=.07*hello
      torso[2]+=.047*hello-.084*dip
      head[0]+=-.137*hello+.119*peek
      head[1]+=-.145*hello+.185*peek
      head[2]+=.058*wave-.076*dip
      arm('R',.79*hello+.39*wave,.16*hello,.035*hello,-.18*hello,.17*wave,.11*hello+.2*wave)
      arm('L',.16*hello+.09*peek,.06*hello,.12*peek)
      bounce+=.115*dip-.07*wave+.07*peek
      break
    }
    case 'braid': {
      const shy=b(.84,1.72,3.18,4.25)
      const nod=b(1.18,1.72,1.82,2.26)+.56*b(2.13,2.48,2.56,2.98)
      const glance=b(4.63,5.31,5.83,6.93)
      torso[0]+=.06*shy-.038*glance
      torso[2]-=.084*nod
      head[0]+=.102*shy-.107*glance
      head[1]+=-.15*shy+.21*glance
      head[2]+=-.14*nod+.063*glance
      arm('L',-.23*shy,.48*shy,.39*shy,.3*shy)
      arm('R',-.23*shy,.43*shy,.38*shy,.31*shy)
      break
    }
    case 'deepseek': {
      const swim=b(.82,1.63,3.23,4.11)
      const crest=sin(4*p-.84)*swim
      const dive=b(4.9,5.43,5.52,6.11),pop=b(5.66,6.14,6.29,7.11)
      torso[0]+=.091*crest
      torso[2]+=-.092*dive+.06*pop
      head[0]-=.145*crest
      head[1]+=.21*swim-.135*pop
      head[2]+=.068*swim-.107*dive+.121*pop
      arm('L',.32*swim,.11*swim+.115*crest+.18*pop,.07*swim,-.23*swim)
      arm('R',.32*swim,.11*swim-.115*crest+.18*pop,.07*swim,-.23*swim)
      pose.tail=[.09*sin(3*p)+.17*swim*sin(4*p-1.51),.15*sin(2*p+.3),.095*pop-.1*dive]
      break
    }
    case 'gemini': {
      const left=b(.58,1.08,1.81,2.48),right=b(2.04,2.58,3.71,4.36)
      const paw=b(2.53,3.06,3.47,4.23)
      const tap=b(3.02,3.26,3.33,3.71),listen=b(5.31,5.79,6.27,7.04)
      torso[1]+=.084*(left-right)
      torso[0]+=-.051*left+.07*right
      head[0]+=-.109*left+.14*right-.147*listen
      head[1]+=.237*left-.222*right+.1*listen
      head[2]+=.06*left-.06*tap+.069*listen
      arm('R',-.16*paw,.56*paw,.44*paw+.16*tap,.09*paw,-.235*tap)
      arm('L',.11*right,.08*left,.08*left)
      pose.tail=[.065*sin(3*p)-.095*right,.18*sin(p-.57),.086*sin(3*p-.28)]
      break
    }
    case 'claude': {
      const bloom=b(1.05,1.94,3.19,4.34)
      const bow=b(.58,1.05,1.16,1.72)+.67*b(4.49,5.04,5.18,5.86)
      const smile=b(5.37,5.96,6.4,7.21)
      torso[2]+=-.133*bow+.04*bloom
      head[0]+=-.086*bloom+.135*smile
      head[1]+=-.058*bloom-.098*smile
      head[2]+=-.119*bow+.093*bloom
      arm('L',.29*bloom,.18*bloom,.15*bloom,-.19*bloom,.12*bloom)
      arm('R',.42*bloom,.21*bloom,.11*bloom,.03*bloom,.1*bloom)
      break
    }
    case 'grok': {
      const proud=b(.94,1.58,2.81,3.66),look=b(4.23,4.81,5.87,6.8)
      const toss=b(.8,1.29,1.42,1.97)+.54*b(4.75,5.06,5.2,5.6)
      torso[0]+=.096*proud-.065*look
      torso[1]+=-.12*proud+.11*look
      torso[2]+=.059*toss
      head[0]+=.088*proud-.14*look
      head[1]+=.229*proud-.216*look
      head[2]+=.116*toss+.045*proud
      arm('L',.065+.32*proud,.16*proud,.21*proud,.1*proud)
      arm('R',.07+.09*proud+.39*look,.29*look,.18*look,-.19*look)
      bounce+=.118*toss-.066*look
      break
    }
    case 'gpt': {
      const think=b(.67,1.6,3.12,3.97)
      const dip=b(2.82,3.15,3.23,3.69),idea=b(3.23,3.65,4.48,5.32)
      const yes=b(5.24,5.61,5.75,6.21)
      torso[0]+=.07*think-.062*idea
      torso[2]+=.056*idea-.062*yes
      head[0]+=.129*think-.089*idea
      head[1]+=-.167*think+.105*idea
      head[2]+=-.062*think-.098*dip+.117*idea-.112*yes
      arm('R',-.29*think,.605*think,.48*think,.25*think,.15*think)
      arm('L',.63*idea,.28*idea,.23*idea,-.12*idea,.16*idea,.15*idea)
      pose.tail=[.085*sin(2*p-.4)+.128*idea,-.075*think,.095*sin(3*p)-.105*idea]
      break
    }
    case 'qwen': {
      const fan=b(.7,1.45,3.52,4.46)
      const flutter=fan*sin(5*PI*(t-1.34)/2.22)
      const bow=b(4.98,5.56,5.8,6.65)
      torso[0]-=.073*fan
      torso[1]-=.088*fan
      torso[2]-=.107*bow
      head[0]+=-.087*fan+.074*bow
      head[1]+=.116*fan
      head[2]+=.054*fan-.086*bow
      arm('R',.02*fan,.054*fan,.068*fan+.016*flutter,-.13-.13*fan,.079*flutter-.245-.049*fan-.081*bow)
      pose.handR[0]=.04*fan+.062*flutter
      pose.handR[1]=.03*fan+.15*flutter
      arm('L',.13*bow,.06*fan,.17*bow)
      break
    }
    case 'kimi': {
      const sleep=b(.42,2.18,2.56,3.13)+.66*b(4.24,5.59,5.91,6.55)
      const jerk=b(2.56,2.98,3.08,3.61)+.56*b(5.89,6.36,6.43,6.91)
      const tilt=b(.96,2.04,2.58,3.52)-.87*b(4.69,5.57,6.06,7.04)
      torso[0]+=.053*tilt
      torso[2]+=-.087*sleep+.052*jerk
      head[0]+=.15*tilt
      head[1]-=.117*tilt
      head[2]+=-.216*sleep+.136*jerk
      arm('R',.22*jerk,.23*jerk,.17*jerk)
      arm('L',.28*jerk,.18*jerk,.16*jerk)
      break
    }
    case 'glm': {
      const wash=b(1.12,1.81,3.11,3.85)
      const dab=b(1.66,1.98,2.04,2.36)+.81*b(2.37,2.69,2.81,3.13)
      const listen=b(4.11,4.65,5.26,6.27)
      torso[0]-=.067*wash
      head[0]+=-.112*wash+.164*listen
      head[1]+=.12*wash-.248*listen
      head[2]+=-.117*dab+.078*listen
      arm('L',-.21*wash,.68*wash+.036*dab,.46*wash+.16*dab,.12*wash,-.17*dab)
      arm('R',.14*listen,.08*listen,.08*wash)
      pose.tail=[.087*sin(3*p)+.083*listen,.14*sin(2*p-.71),.066*sin(4*p)]
      break
    }
    default: throw Error('Missing idle for '+id)
  }
  if(id==='twintail'||id==='grok'){
    pose.earL=[bounce-head[0]*.48,0,-.47*head[2]]
    pose.earR=[-bounce-head[0]*.48,0,-.47*head[2]]
  }else{
    pose.scarf=[head[0]*.73+.021*lag,head[1]*.78,head[2]*.65-.018*breath]
  }
  return pose
}

// The simulation also poses these joints for movement, landing and equipment.
// Fade their residual offsets out to the original bind pivots, including the
// knee bend and the reach/squash springs. Never change the actor's heading.
const baseJoints=['body','pivot','hips','belly','butt','back','tail','hat','tip','earL','earR','scarf','scarf2',
  'armL','armR','foreL','foreR','handL','handR','legL','legR','shinL','shinR','footL','footR','hemFront','hemBack','head','torso']
const frogJoints=[...baseJoints,'lidL','lidR','laugh','hugL','hugR']
const zero=[0,0,0],unit={x:1,y:1,z:1}
export function applyIdle(bones,id,seconds,weight=1){
  const pose=sampleIdle(id,seconds)
  for(const key of id==='naiwa'?frogJoints:baseJoints){
    const b=bones[key],r=b.rotation
    const [x,y,z]=pose[key]||zero
    b.position.lerp(b.userData.rest,weight)
    b.scale.lerp(unit,weight)
    const k=1-weight
    r.set(k*r.x+weight*x,key==='body'?r.y:k*r.y+weight*y,k*r.z+weight*z)
  }
}
