// Several physical taps may arrive between two 30 Hz samples. Pair the
// ordered edges with the part (or poll) the player was actually looking at.
export function actionTopic(s){
  switch(s?.mode){
    case 'auction':return 'bid:'+s.part+':'
    case 'windows':return 'lamp:'+s.part+':'
    case 'harvest':return 'draw:'+s.part+':'+s.field.poll+':'
    case 'gifts':return 'gift:'+s.part+':'
    case 'stalls':return 'stall:'+s.part+':'+Number(!!s.field.counts)+':'
    default:return ''
  }
}

export function readTaps(s,c,ops,dt){
  const prefix=actionTopic(s),taps=[]
  for(const op of ops.slice(0,8)){
    if(typeof op!=='string'||!op.startsWith(prefix))continue
    const key=op.slice(prefix.length)
    if(key==='j'||key==='k'||s.mode==='auction'&&/^\d{1,2}$/.test(key))taps.push(key)
  }
  c.taps=taps
  c.j=taps.includes('j');c.k=taps.includes('k')
  // Separately pressed taps are not a hold, even on adjacent samples.
  if(c.j)c.hj=dt
  if(c.k)c.hk=dt
}

// A meeting of two friends should survive an idle partner, but an empty
// table should never take over all human tasks and win a co-op for them.
export function allowHelp(s,keys){
  const engaged=s._.secret.engaged??=new Set()
  for(const p of s.players){
    const c=keys[p.i]
    if(!p.bot&&!p.auto&&(c.move||c.j||c.k))engaged.add(p.i)
  }
}
export function canHelp(s,p){
  const engaged=s._.secret.engaged
  return !!engaged?.size&&!engaged.has(p.i)&&s.players.some(q=>q!==p&&!q.bot&&engaged.has(q.i))
}
