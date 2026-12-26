// Use the time interval advanced by Stage.render, not one random draw per RAF.
// Decorative trails skip missed beats on a slow device. Rules and hit events
// never go through this gate. Offset decorrelates simultaneous players.
export function pulse(time,dt,hz,offset=0){
  // Keep a tick exactly on a display boundary despite accumulated float error.
  const phase=offset+1e-7
  return Math.floor(time*hz+phase)<Math.floor((time+dt)*hz+phase)
}
