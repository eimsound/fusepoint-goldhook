// A pool's capacity can be much larger than the part drawn this frame.
// Three expects a range in array components, not bytes or triangle indices.
export function uploadUsed(attribute,count){
  if(!count)return
  attribute.clearUpdateRanges()
  attribute.addUpdateRange(0,count*attribute.itemSize)
  attribute.needsUpdate=true
}

export function commitInstances(mesh,count){
  mesh.visible=count>0
  mesh.count=count
  uploadUsed(mesh.instanceMatrix,count)
  if(mesh.instanceColor)uploadUsed(mesh.instanceColor,count)
}
