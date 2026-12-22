// Ask for unaccelerated deltas where supported. Older browsers either ignore
// the option or reject it, and some return void instead of a Promise.
export async function captureMouse(canvas){
  if(document.pointerLockElement||!canvas.requestPointerLock)return
  try{await canvas.requestPointerLock({unadjustedMovement:true})}
  catch(err){
    if(document.pointerLockElement||!['NotSupportedError','TypeError'].includes(err?.name))return
    try{await canvas.requestPointerLock()}catch{} // Button-drag still works without capture.
  }
}
