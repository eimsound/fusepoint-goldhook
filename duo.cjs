// Writes the four game pages into dist/ and one offline file per game into standalone/
// (or the folder given as the first argument).
const fs=require('node:fs'),path=require('node:path'),esbuild=require('esbuild')
const root=path.resolve(__dirname,'dist')
const outDir=path.resolve(process.argv[2]||'standalone')
fs.mkdirSync(outDir,{recursive:true})
const read=file=>fs.readFileSync(path.join(root,file),'utf8').replace(/\r\n/g,'\n')
const has=file=>fs.existsSync(path.join(root,file))
const steel=read('steel.css'),festive=steel+read('festive.css')
const styles={fuse:steel,mine:steel,party:festive,feast:festive+read('feast.css')}
const games=[
  ['fuse','Fusepoint-3D','燃点行动','FUSEPOINT','雨港攻防　·　第一人称射击','#0b0e10'],
  ['mine','GoldHook-3D','金钩夺宝','GOLD HOOK','深井采掘　·　多人夺矿','#120f0c'],
  ['party','NewYearParty-3D','年味派对','七个小游戏，一局接一局','输了也别掀桌子','#1b1030'],
  ['feast','Feast-3D','开席！','全村就一张主桌','十个亲戚，抢完年货抢座位','#1b1030']
]
// The first script paints the menu, the second brings the 3D half. A scenic backdrop
// for fuse and mine is picked up here as soon as its module exists.
const scenery=id=>has(`js/${id}3d/backdrop.js`)?`import {attach} from './js/launch.js'
import * as backdrop from './js/${id}3d/backdrop.js'
attach({backdrop})`:''
for(const [id,base,title,sub,tag,tint] of games){
  const extra=scenery(id)
  const scripts=`<script type="module" src="js/launch.js"></script>
<script type="module" src="js/pages/${id}.js"></script>${extra?`
<script type="module">
${extra}
</script>`:''}`
  const html=`<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,maximum-scale=1,user-scalable=no">
<meta name="theme-color" content="${tint}">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="format-detection" content="telephone=no">
<title>${title} · ${sub}</title>
<link rel="icon" href="data:,">
<style>${styles[id]}</style>
</head>
<body data-game="${id}">
<div id="game">
  <div id="stage"><div class="art"><div class="view"></div></div><div class="glow"></div></div>
  <div id="home" class="screen">
    <div id="identity"></div><div class="topRight" id="tools"></div>
    <main class="launcher">
      <div class="wordmark"><small>${sub}</small><h1>${[...title].map(c=>`<i>${c}</i>`).join('')}</h1><p>${tag}</p></div>
      <div id="menu"></div>
    </main>
    <div id="extras"></div>
  </div>
  <div id="room" class="screen" hidden></div>
  <div id="battle" class="screen" hidden>
    <canvas id="port" hidden></canvas><canvas id="field"></canvas>
    <div id="hud" hidden></div><div id="mobile" hidden></div><div id="phase" hidden></div>
  </div>
  <div id="overlay" hidden></div>
  <div id="toast" role="status" hidden></div>
</div>
${scripts}
</body>
</html>`
  fs.writeFileSync(path.join(root,id+'.html'),html)
  const {outputFiles:[{text:js}]}=esbuild.buildSync({stdin:{contents:`import './js/pages/${id}.js'\n${extra}`,resolveDir:root},bundle:true,platform:'browser',format:'iife',write:false,target:'es2020',minify:true,legalComments:'inline',charset:'utf8'})
  // The older renderers still name a few textures. Bake in whichever this game uses.
  const maps=[],script=js.replace(/(["'`])assets\/(\w+)\.jpg\1/g,(_,quote,k)=>{if(!maps.includes(k))maps.push(k);return `__maps[${maps.indexOf(k)}]`})
  const data=maps.map(k=>"'data:image/jpeg;base64,"+fs.readFileSync(path.join(root,'assets',k+'.jpg')).toString('base64')+"'").join(',')
  const joined=html.replace('body data-game','body data-standalone="1" data-game')
    .replace(scripts,()=>'<script>'+(maps.length?'const __maps=['+data+'];':'')+script.replace(/<\/script/gi,'<\\/script')+'</script>')
  if(joined.includes('assets/'))throw Error('External assets remain')
  fs.writeFileSync(path.join(outDir,base+'.html'),joined)
  console.log(base+'.html',Buffer.byteLength(joined))
}
