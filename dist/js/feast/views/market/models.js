// Pivot origins and silhouettes live in art/wares.py. Both display sizes
// use the same small indexed buffers when the pile stretches across the square.
import {model} from '../../../kit/town.js'
export const goodsGeometry=kind=>model(kind)
export const homeGeometry=()=>model('table')
export const lanternGeometry=()=>model('lantern')
export const benchGeometry=()=>model('bench')
export const granny=()=>({body:model('granny'),arm:model('grannyArm')})
export const tricycleParts=()=>({frame:model('trike'),wheel:model('wheel'),driver:model('driver')})
export const pigParts=()=>({body:model('piglet'),leg:model('trotter')})
