// Captures from actual matches. The offline build inlines its one cover so
// the menu is already visible while the interactive 3D backdrop is starting.
export function scene(id){
  if(!['feast','party','fuse','mine'].includes(id))return ''
  const src=typeof HUB_COVERS!=='undefined'?HUB_COVERS[id]:typeof GAME_COVER==='undefined'?'covers/'+id+'.webp':GAME_COVER
  return '<img class="scene scene-'+id+'" aria-hidden="true" alt="" src="'+src+'">'
}
export const SCENE_CSS=`
.scene{position:absolute;inset:0;width:100%;height:100%;display:block;object-fit:cover;image-rendering:pixelated}
.scene-feast{object-position:44% 45%}
.scene-fuse{object-position:63% 55%}
.scene-mine{object-position:50% 20%}
`
