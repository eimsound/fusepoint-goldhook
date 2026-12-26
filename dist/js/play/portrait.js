// Light the articulated costume in linear space *after* its texture, vertex
// paint, expression and skinning. One program serves all arena casts. The
// menu, model viewer, FPS and miners do not opt into this material change.
import {OUTFITS} from '../gather/direction.js'
import * as THREE from '../../vendor/three.js'

// The key follows the stage sun. Fill comes from the viewing side so a
// player facing away from it still has separated hair, sleeves and boots.
// scale is a visual adjustment only; movement and reach always use p.size.
export const PORTRAITS={
  ...OUTFITS,
  market:  {key:'#ffdeb1',bounce:'#92caff',strength:1.08,scale:1.06},
  dumpling:{key:'#ffefd1',bounce:'#aac9ff',strength:1.14,scale:1.14},
  rush:    {key:'#fff2db',bounce:'#9edfff',strength:1.02,scale:1.06},
  dance:   {key:'#ffe5ba',bounce:'#77d6ff',strength:1.12,scale:1.13},
  nian:    {key:'#ffdeac',bounce:'#9dcbff',strength:1.15,scale:1.12},
  loot:    {key:'#ffe0aa',bounce:'#88cfff',strength:1.13,scale:1.10},
  bomb:    {key:'#fff1cf',bounce:'#9ad4ff',strength:1.16,scale:1.12},
  ball:    {key:'#fff1dd',bounce:'#8ecbff',strength:1.04,scale:1.12},
  boss:    {key:'#ffddaa',bounce:'#91c6ff',strength:1.15,scale:1.12},
  zone:    {key:'#fff1cf',bounce:'#83c9fe',strength:1.10,scale:1.11},
  race:    {key:'#fff0c3',bounce:'#8fcaff',strength:1.10,scale:1.08},
  rhythm:  {key:'#ffedbc',bounce:'#88c6ff',strength:1.19,scale:1.14}
}

const varying='varying vec3 costumeNormal; varying float costumeHeight;\n'
const lighting=`
  // The original paint already contains ambient occlusion. Preserve the
  // ink and avoid crushing it a second time on the unlit side.
  vec3 n=normalize(costumeNormal)*(gl_FrontFacing?1.:-1.);
  vec3 keyDir=normalize(mat3(viewMatrix)*keyPosition);
  vec3 halfDir=normalize(keyDir+vec3(0.,0.,1.));
  float key=smoothstep(-.36,.98,dot(n,keyDir));
  float bounce=smoothstep(-.25,1.,dot(n,normalize(vec3(.76,.62,.22))));
  float crown=smoothstep(.04,1.48,costumeHeight);
  float sparkle=pow(max(dot(n,halfDir),0.),20.)*crown;
  float facing=clamp(n.z,0.,1.);
  float fresnel=(1.-facing)*(1.-facing);
  float crownBand=smoothstep(.79,1.12,costumeHeight);
  float topGloss=smoothstep(.72,.96,dot(n,normalize(vec3(-.37,.60,.66))));
  float sheen=fresnel*smoothstep(-.24,.78,n.y+.43*n.x);
  float cover=portraitPower.x;
  vec3 albedo=diffuseColor.rgb;
  float l=dot(albedo,vec3(.2126,.7152,.0722));
  vec3 cool=mix(vec3(.28,.32,.42),vec3(.40,.455,.59),crown);
  vec3 diffuse=cool+keyColor*(key*.86+.16*key*key)+fillColor*bounce*.21;
  vec3 reflection=(keyColor*(.004+.093*sparkle)+fillColor*(.008+.085*bounce*bounce))*mix(.18,1.,cover);
  vec3 lit=albedo*diffuse*(.79+.52*cover)*portraitPower.y;
  // Silver hair and pale clothing need coloured shade instead of a
  // saturated white patch against snow. Lift the folds of darker fabrics
  // with reflected light without bleaching the original paint.
  float pale=smoothstep(.34,.81,l);
  vec3 pearl=vec3(.285,.34,.51)+vec3(.68,.623,.48)*key*key+.04*bounce;
  lit=mix(lit,albedo*pearl*(.84+.16*cover),pale);
  lit+=reflection*(1.-.73*pale)*smoothstep(.002,.045,l);
  // A high light behind the player picks up the volume of dark hair.
  // It follows the animated surface, including the back of an upturned hand.
  float back=max(0.,dot(n,normalize(vec3(.60,.85,-.38))));
  // Velvet picks up a broad glancing light. A narrower highlight moves
  // over the rounded locks with the camera, without tinting the eyes.
  float ink=smoothstep(.003,.026,l);
  vec3 card=mix(fillColor,keyColor,smoothstep(-.65,.42,-n.x));
  float silk=topGloss*topGloss*crownBand;
  lit+=card*(sheen*.25+silk*.092)*mix(.32,1.,cover)*ink*(1.-.56*pale);
  lit+=fillColor*back*back*back*.23*cover*crown*(1.-pale);
  lit+=keyColor*pow(max(0.,dot(n,normalize(vec3(-.83,.48,-.14)))),5.)*.20*cover*crown*ink;
  lit*=.84+.16*smoothstep(.02,.52,costumeHeight);
  lit+=albedo*fillColor*(1.-key)*.25*cover;
  lit+=vec3(.022,.056,.08)*portraitPower.z*(.22+.78*bounce);
  // Roll off highlights on light costumes without flattening the colour
  // of the brighter panels. No full-body blink while recovering.
  vec3 high=max(lit-.72,vec3(0.));
  diffuseColor.rgb=(min(lit,vec3(.72))+high/(1.+high*3.6))*portraitPower.w;
`

function rigMaterial(material,profile,stage){
  const prior=material.onBeforeCompile,base=material.customProgramCacheKey()
  const power=new THREE.Vector4(1,profile.strength,0,1)
  const uniforms={
    keyColor:{value:new THREE.Color(profile.key)},fillColor:{value:new THREE.Color(profile.bounce)},
    keyPosition:{value:new THREE.Vector3(...stage.mood.sunAt).normalize()},portraitPower:{value:power}
  }
  material.onBeforeCompile=function(sh,renderer){
    prior.call(this,sh,renderer)
    Object.assign(sh.uniforms,uniforms)
    sh.vertexShader=varying+sh.vertexShader.replace('#include <project_vertex>',`
      costumeNormal=transformedNormal;
      costumeHeight=position.y;
      #include <project_vertex>`)
    sh.fragmentShader=varying+'uniform vec3 keyPosition,keyColor,fillColor; uniform vec4 portraitPower;\n'+sh.fragmentShader
      .replace('#include <color_fragment>','#include <color_fragment>\n'+lighting)
  }
  material.customProgramCacheKey=()=>base+'-festival-light'
  return power
}
export function lightHero(h,stage,id,own,p,night=false){
  if(!h.mesh?.material)return
  const profile=PORTRAITS[id]
  h.portrait??=rigMaterial(h.mesh.material,profile,stage)
  h.visualScale=own?profile.scale:1
  h.portrait.set(own?1:0,profile.strength,p.inv>0&&!p.tumble?1:0,night?(own?.76:.46):1)
}
export function lightGiant(beast,stage,own){
  beast.portrait??=rigMaterial(beast.skin.material,PORTRAITS.nian,stage)
  beast.portrait.set(own?1:0,own?1:.89,0,1)
}
