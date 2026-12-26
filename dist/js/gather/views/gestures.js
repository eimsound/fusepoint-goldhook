// Small ink pictures seen by the actor. The audience only gets a silhouette
// when the room reveals a clue. All shapes are drawn in a 100-unit cell.
import {dot,box,oval,poly,stroke} from './sheets.js'
export function clueArt(c,w,h,key,hidden){
  const ink='#152537',red=hidden?ink:'#b3362a',gold=hidden?ink:'#ffac33',leaf=hidden?ink:'#238a76',paper=hidden?ink:'#ffe8ad'
  const line=(pts,r=4,col=ink)=>stroke(c,pts,col,r)
  c.save();c.scale(w/100,h/100)
  c.lineCap='round';c.lineJoin='round'
  switch(key){
    case '对联':
      for(const x of [13,62]){
        box(c,x,6,25,88,2,red)
        for(let j=0;j<3;j++)poly(c,[[x+13,14+26*j],[x+21,22+26*j],[x+13,30+26*j],[x+5,22+26*j]],gold)
      }
      break
    case '蚊子':
      oval(c,26,34,22,12,leaf,.66);oval(c,65,23,21,11,leaf,-.93)
      oval(c,41,54,26,8,ink,-.16);dot(c,67,43,10,ink)
      line([[67,47],[95,59]],3)
      for(const j of [0,1,2])line([[34+j*12,53],[21+j*18,71],[12+j*23,86]],3)
      break
    case '窗棂':
      box(c,12,8,76,84,5,red);box(c,18,14,64,72,3,paper)
      for(const k of [34,50,66])line([[k,14],[k,86]],4,ink)
      for(const k of [28,50,72])line([[16,k],[84,k]])
      break
    case '擀面杖':
      line([[9,84],[90,15]],10,ink);line([[26,69],[73,29]],24,gold);line([[26,69],[73,29]],14,red)
      break
    case '扫帚':
      line([[19,5],[48,62]],7,ink)
      poly(c,[[38,47],[55,40],[91,73],[34,94]],gold)
      line([[39,55],[62,46]],6,red)
      for(const x of [42,57,73])line([[45,58],[x,81]],3,red)
      break
    case '红包':
      box(c,18,6,64,88,8,red);poly(c,[[19,18],[81,18],[50,46]],gold);dot(c,50,46,11,paper)
      break
    case '灯笼':
      line([[50,5],[50,95]],5,red)
      oval(c,50,45,40,33,red)
      for(const j of [0,1])box(c,30,11+61*j,40,8,3,gold)
      dot(c,50,44,14,paper)
      break
    case '筷子':
      line([[19,91],[58,6]],5,red);line([[33,91],[85,15]],5,ink)
      line([[51,21],[58,6]],8,gold);line([[77,26],[85,15]],8,gold)
      break
    case '鞭炮':
      line([[50,7],[50,88]],3,ink)
      for(let j=0;j<3;j++)for(const d of [-1,1]){
        line([[50,16+j*22],[24*d+50,34+j*22]],15,red)
        dot(c,50+24*d,34+j*22,6,gold)
      }
      break
    case '龙头':
      for(const d of [-1,1]){
        line([[50+d*22,49],[50+d*32,12],[50+d*18,26]],7,red)
        line([[50+d*13,72],[50+d*35,84],[50+d*45,63]],3,ink)
      }
      oval(c,50,50,39,29,leaf)
      for(const d of [-1,1]){dot(c,50+d*19,42,12,paper);dot(c,50+d*17,43,6,ink)}
      box(c,27,56,46,22,9,red)
      break
    case '棉被':
      for(const j of [0,1,2]){
        box(c,10,57-19*j,80,24,12,j%2?leaf:red)
        line([[24,70-19*j],[75,70-19*j]],5,paper)
      }
      break
    case '蒸笼':
      for(const j of [0,1,2]){
        box(c,11,57-18*j,78,28,8,j%2?red:gold)
        oval(c,50,58-18*j,39,11,ink)
      }
      oval(c,50,21,34,8,paper);line([[38,18],[42,7],[58,7],[62,18]],6,gold)
      break
    case '铜钱':
      dot(c,50,50,42,gold);dot(c,50,50,35,red);dot(c,50,50,30,gold);box(c,38,38,24,24,3,ink)
      break
    case '折扇':
      for(let j=-4;j<=4;j++){
        const x=50+Math.sin(j*.272)*49,y=57-Math.cos(j*.272)*43
        line([[50,80],[x,y]],11,j%2?gold:red)
      }
      dot(c,50,81,8,ink);break
    case '灯泡':
      dot(c,50,39,32,gold);box(c,34,53,32,23,6,gold)
      line([[36,81],[64,81]],7,ink);line([[41,91],[59,91]],6,ink)
      line([[45,64],[37,35],[50,46],[63,35],[56,64]],4,red)
      break
  }
  c.restore()
}
