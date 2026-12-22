// Drawing entry point of 金钩夺宝. The scene itself lives in mine3d/.
import {MineScene} from './mine3d/scene.js'
export class MineView{
  // The shared field canvas keeps its 2D context for other games in a playlist,
  // so the mine draws on a canvas of its own right above it.
  constructor(field,prefs){
    const c=this.canvas=field.ownerDocument.createElement('canvas');c.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none';field.after(c)
    this.prefs=prefs
    this.override=new URLSearchParams(globalThis.location?.search||'').get('q')
    // Phones drop the context when the page sleeps. Rebuild instead of going dark.
    c.addEventListener('webglcontextlost',e=>{e.preventDefault();this.lost=true;this.scene?.dispose();this.scene=null;this.key=''})
    c.addEventListener('webglcontextrestored',()=>{this.lost=false})
  }
  // Builds the cave and compiles its shaders while everyone is still choosing.
  prepare(state,id){
    if(this.lost)return
    const quality=this.override||this.prefs?.quality
    if(this.scene&&quality===this.quality)return
    this.scene?.dispose();this.quality=quality;this.key=''
    this.scene=new MineScene(this.canvas,quality);this.scene.warm(state,id)
  }
  show(on){this.canvas.style.display=on?'block':'none';this.scene?.show(on)}
  render(state,id,dt=1/60){
    if(!state?.mine||!state.players.length||this.lost)return
    this.prepare(state,id);const s=this.scene,key=state.round+':'+state.stage
    if(this.key!==key||this.phase!=='intro'&&state.phase==='intro'){this.key=key;s.reset()}
    s.stage.steady=s.still=s.reduced||this.prefs?.steady!==false
    this.phase=state.phase;s.render(state,id,Math.min(.1,Math.max(.001,dt)))
  }
}
