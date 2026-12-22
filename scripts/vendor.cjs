// Bundles three.js and the few addons we use into one local module, so the
// served game never depends on a CDN and the standalone file stays offline.
const path=require('node:path'),esbuild=require('esbuild')
const root=path.resolve(__dirname,'..')
esbuild.buildSync({
  stdin:{resolveDir:root,contents:`
export * from 'three'
export {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js'
export {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js'
export {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js'
export {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
export {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js'
export {SMAAPass} from 'three/examples/jsm/postprocessing/SMAAPass.js'
export {FXAAPass} from 'three/examples/jsm/postprocessing/FXAAPass.js'
export {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
export {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js'
export * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js'
`},
  bundle:true,format:'esm',minify:true,target:'es2020',legalComments:'inline',charset:'utf8',
  outfile:path.join(root,'dist/vendor/three.js')
})
console.log('dist/vendor/three.js')
