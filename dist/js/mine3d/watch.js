// Turns consecutive snapshots into moments worth acting out. Works for every
// miner, at any snapshot rate, without new network data.
export class Watch{
  constructor(){this.reset()}
  reset(){this.hooks=null;this.cool=new Map()}
  read(players){
    const next=new Map(),holder=new Map(),out=[],first=!this.hooks
    for(const p of players)for(const h of p.hooks||[]){
      next.set(h.id,{pid:p.id,x:h.x,y:h.y,cargo:h.cargo||null,main:h.ratio===1,stripped:h.stripped})
      if(h.cargo)holder.set(h.cargo.id,{pid:p.id,hid:h.id})
    }
    if(!first){
      const recalled=new Set(players.filter(p=>p.dashCd>(this.cool.get(p.id)??0)+.2).map(p=>p.id))
      for(const [id,a] of this.hooks){
        const b=next.get(id),base={pid:a.pid,hid:id,x:a.x,y:a.y,o:a.cargo,main:a.main}
        if(a.cargo&&b?.cargo!==a.cargo&&b?.cargo?.id!==a.cargo.id){
          const by=holder.get(a.cargo.id)
          if(by&&by.pid!==a.pid)out.push({...base,type:'stolen',by:by.pid})
          else out.push({...base,type:recalled.has(a.pid)?'drop':'bank'})
        }else if(!a.cargo&&!b&&!a.stripped)out.push({...base,type:recalled.has(a.pid)?'drop':'empty'})
      }
      for(const [id,b] of next){
        const a=this.hooks.get(id)
        if(!a)out.push({type:'cast',pid:b.pid,hid:id,x:b.x,y:b.y,main:b.main})
        if(b.cargo&&!a?.cargo)out.push({type:'catch',pid:b.pid,hid:id,x:b.x,y:b.y,o:b.cargo,main:b.main,stolen:!!b.cargo.stolen})
      }
    }
    this.hooks=next;for(const p of players)this.cool.set(p.id,p.dashCd||0)
    return out
  }
}
