import {at,clamp,fx,go,mix,place,pose,rowOf,walk} from '../rules.js'
export const COURSE=[-3.5,3.6,5,-4.45,-2.8,3.75,-4.6,2.4]
export const gateTime=i=>8.5+i*9
export const waveTime=i=>gateTime(i)-2.8
export const crest=i=>(i%4===1?1:-1)
export const riverDistance=(i,t)=>(gateTime(i)-t)*2.55
export const boat={
  start(s){
    const f=s.field
    f.next=0;f.x=0;f.speed=0;f.push=0;f.protect=false
    f.oars=s.players.map(()=>0);f.crouch=f.oars.slice();f.passed=[]
    f.course=COURSE.map((x,i)=>s._.rng()<.5&&i===4?-x:x)
    for(const p of s.players)place(p,at(p.i%2?1.35:-1.35,rowOf(Math.floor(p.i/2),Math.ceil(s.players.length/2),1.42)),-Math.PI/2)
  },
  tick(s,keys,dt){
    const f=s.field,i=f.next
    let left=0,right=0,cover=false
    for(const p of s.players){
      const c=keys[p.i]
      walk(p,c,dt,[-1.86,1.86,-3.45,3.46],5)
      if(!c.move)p.a=-Math.PI/2
      f.crouch[p.i]=c.K?1:0
      f.oars[p.i]=Math.max(0,f.oars[p.i]-dt)
      if(c.K){
        if(p.x*crest(i)>.4)cover=true
        pose(p,'squat',.17);continue
      }
      if(c.J&&Math.abs(p.x)>.26&&f.oars[p.i]===0){
        f.oars[p.i]=.42;pose(p,'row',.42)
        fx(s,'splash',p,Math.sign(p.x),p.i)
      }
      if(f.oars[p.i]>0){if(p.x<-.26)left++;else if(p.x>.26)right++}
    }
    f.protect=cover;f.push=clamp(left-right,-2,2)
    f.speed=mix(f.speed,f.push*2.55,1-Math.exp(-dt*2.35))
    if(i<8&&i%2===1&&s.time<waveTime(i)&&s.time+dt>=waveTime(i)){
      if(!cover)f.speed-=crest(i)*10
      fx(s,cover?'shield':'wave',at(crest(i)*2,0),i)
    }
    f.x+=f.speed*dt
    if(Math.abs(f.x)>6.85){
      f.x=clamp(f.x,-6.85,6.85)
      f.speed*=-.82;fx(s,'bump',at(-Math.sign(f.x)*2,0))
    }
    if(i<8&&s.time+dt>=gateTime(i)){
      const pass=Math.abs(f.x-f.course[i])<=2.15
      if(pass)s.progress++
      f.passed.push(+pass);f.next++
      fx(s,pass?'gate':'miss',at(0,0),i)
    }
  },
  bot(s,p){
    const f=s.field,i=f.next
    if(i>=8)return {}
    const x=f.course[i]-f.x-f.speed*.43,n=s.players.length
    const defend=i%2&&p.i===i%n&&Math.abs(waveTime(i)-s.time)<1.55
    const rank=(p.i+n-i%n)%n
    const leading=s.players.some(q=>!q.auto&&f.oars[q.i]>0&&!f.crouch[q.i])
    const active=!defend&&Math.abs(x)>(leading?1.76:.73)&&(rank<(leading?1:2)||n<=3)
    const side=defend?crest(i):active?-Math.sign(x):p.i%2?1:-1
    const q=at(side*(active?1.62:1.04),rowOf(Math.floor(p.i/2),Math.ceil(n/2),1.47))
    if(active&&rank===1&&n>3)q.z+=.69
    return go(p,q,.38,{fire:active,dash:defend,hold:true})
  }
}
