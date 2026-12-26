// Writes four game pages into dist/ and bundles games and model viewer in standalone/
// (or the folder given as the first argument).
const fs=require('node:fs'),path=require('node:path'),esbuild=require('esbuild')
const root=path.resolve(__dirname,'dist')
const outDir=path.resolve(process.argv[2]||'standalone')
fs.mkdirSync(outDir,{recursive:true})
// Load just the selected district. Classic script packets work on file://.
const districtDir=path.join(root,'fuse-maps')
const keptMaps=path.join(__dirname,'standalone','fuse-maps')
// The hosted upload leaves the heavy scripts out of dist. Offline copies stay
// in standalone, and a fresh checkout puts them back before the next build.
if(fs.existsSync(keptMaps)){
  fs.mkdirSync(districtDir,{recursive:true})
  for(const name of fs.readdirSync(keptMaps)){
    const dest=path.join(districtDir,name)
    if(!fs.existsSync(dest))fs.copyFileSync(path.join(keptMaps,name),dest)
  }
}
if(fs.existsSync(districtDir)&&outDir!==root){
  fs.cpSync(districtDir,path.join(outDir,'fuse-maps'),{recursive:true})
}
const read=file=>fs.readFileSync(path.join(root,file),'utf8').replace(/\r\n/g,'\n')
const has=file=>fs.existsSync(path.join(root,file))
const gallery='data:image/webp;base64,'+fs.readFileSync(path.join(root,'covers/gather.webp')).toString('base64')
const laugh=JSON.stringify(fs.readFileSync(path.join(root,'audio/naiwa-laugh.mp3')).toString('base64'))
const steel=read('steel.css'),festive=steel+read('festive.css')
const mineCss=read('mine.css')
const styles={fuse:steel+read('iron.css'),mine:steel+mineCss,party:festive+read('relay.css')+mineCss+read('iron.css'),feast:festive+read('feast.css')}
for(const id of ['feast','party'])styles[id]+='\n'+read('party-play.css')
styles.party+='\n'+read('gather.css')
const soundWorker=esbuild.buildSync({
  entryPoints:[path.join(root,'js/kit/sound-worker.js')],bundle:true,platform:'browser',
  format:'iife',target:'es2020',write:false,minify:true,charset:'utf8'
}).outputFiles[0].text
const games=[
  ['fuse','Fusepoint-3D','海克斯爆破','FUSEPOINT','十二张地图　·　战术攻防　·　逐轮强化','#0b0e10'],
  ['mine','GoldHook-3D','金钩夺宝','GOLD HOOK','六轮夺宝　·　商店竞拍','#120f0c'],
  ['party','NewYearParty-3D','年味派对','44 个小游戏，投票选出今晚','默认五局 · 投票选关','#1b1030'],
  ['feast','Feast-3D','开席！','全村就一张主桌','抢完年货抢座位，十人争主桌','#1b1030']
]
// Offline pages cannot fetch sibling audio over file://. Keep only the
// recordings reachable from each page, including its lobby and results.
function packAudio(playlist){
  const names=['cues',...playlist]
  return Object.fromEntries(names.map(name=>{
    const file=path.join(root,'audio','recordings',name+'.mp3')
    return [name,fs.readFileSync(file).toString('base64')]
  }))
}
// The first script paints the menu, the second brings the 3D half. Fuse and mine
// put their own live scene behind the menu with js/<game>3d/backdrop.js.
const scenery=id=>has(`js/${id}3d/backdrop.js`)?`import {attach} from './js/launch.js'
import * as backdrop from './js/${id}3d/backdrop.js'
attach({backdrop})`:''
function buildGame([id,base,title,sub,tag,tint],playlist){
  const extra=scenery(id)
  const scripts=`<script type="module" src="js/launch.js"></script>
<script type="module" src="js/pages/${id}.js"></script>${extra?`
<script type="module">
${extra}
</script>`:''}`
  const html=`<!DOCTYPE html>
<html lang="zh-CN" translate="no">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,maximum-scale=1,user-scalable=no">
<meta name="theme-color" content="${tint}">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="format-detection" content="telephone=no">
<meta name="google" content="notranslate">
<title>${title} · ${sub}</title>
<link rel="icon" href="data:,">
<style>${styles[id]}</style>${id==='party'?`<style id="feastStyle" media="not all">${read('feast.css')}</style>`:''}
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
  const cover=fs.readFileSync(path.join(root,'covers',id+'.webp')).toString('base64')
  const define={'import.meta.url':'""',GAME_COVER:JSON.stringify('data:image/webp;base64,'+cover),SOUND_BANK_WORKER:JSON.stringify(soundWorker)}
  define.GAME_AUDIO=JSON.stringify(packAudio(playlist))
  if(id==='feast'||id==='party')define.NAIWA_LAUGH=laugh
  if(id==='fuse'||id==='party')define.PORT_CALLS=JSON.stringify(fs.readFileSync(path.join(root,'audio/port-calls.mp3')).toString('base64'))
  const {outputFiles:[{text:js}]}=esbuild.buildSync({define,stdin:{contents:`import './js/pages/${id}.js'\n${extra}`,resolveDir:root},bundle:true,platform:'browser',format:'iife',write:false,target:'es2020',minify:true,legalComments:'inline',charset:'utf8'})
  const joined=html.replaceAll('covers/gather.webp',gallery).replace('body data-game','body data-standalone="1" data-game')
    .replace(scripts,()=>'<script>'+js.replace(/<\/script/gi,'<\\/script')+'</script>')
  // Published maps live under /__cursor/assets/. Offline pages skip that fetch.
  if(joined.split('/__cursor/assets/').join('').includes('assets/'))throw Error('External assets remain')
  fs.writeFileSync(path.join(outDir,base+'.html'),joined)
  console.log(base+'.html',Buffer.byteLength(joined))
}

// The cabinet uses the same exported Blender data as the four games.
const cabinetSource=read('models.html')
const cabinetScript=esbuild.buildSync({
  define:{NAIWA_LAUGH:laugh,'import.meta.url':'""'},
  entryPoints:[path.join(root,'js/cabinet.js')],bundle:true,platform:'browser',
  format:'iife',target:'es2020',write:false,minify:true,legalComments:'inline',charset:'utf8'
}).outputFiles[0].text
let cabinet=cabinetSource.replace('<script type="module" src="js/cabinet.js"></script>',
  ()=>'<script>'+cabinetScript.replace(/<\/script/gi,'<\\/script')+'</script>')
for(const [id,base] of games)cabinet=cabinet.replaceAll('href="'+id+'.html"','href="'+base+'.html"')
fs.writeFileSync(path.join(outDir,'Models-3D.html'),cabinet)
console.log('Models-3D.html',Buffer.byteLength(cabinet))

// The offline front door points to its neighbouring HTML files. Keep mode
// queries intact and bundle the same live village used on the web homepage.
const dataUrl=(file,type)=>'data:image/'+type+';base64,'+fs.readFileSync(path.join(root,'covers',file)).toString('base64')
const covers=Object.fromEntries(games.map(([id])=>[id,dataUrl(id+'.webp','webp')]))
const hubScript=esbuild.buildSync({
  entryPoints:[path.join(root,'js/pages/hub.js')],define:{HUB_COVERS:JSON.stringify(covers),'import.meta.url':'""'},
  bundle:true,platform:'browser',format:'iife',target:'es2020',write:false,minify:true,charset:'utf8'
}).outputFiles[0].text
let hub=read('index.html').replaceAll('covers/gather.webp',gallery).replace('<body>','<body data-standalone="1">')
  .replace('src="covers/whale.png"','src="'+dataUrl('whale.png','png')+'"')
  .replace('href="models.html"','href="Models-3D.html"')
for(const [id,base] of games)hub=hub.replaceAll('href="'+id+'.html','href="'+base+'.html')
hub=hub.replace('<script type="module" src="js/pages/hub.js"></script>',
  ()=>'<script>'+hubScript.replace(/<\/script/gi,'<\\/script')+'</script>')
fs.writeFileSync(path.join(outDir,'index.html'),hub)
console.log('index.html',Buffer.byteLength(hub))

import('./dist/js/recordings.js').then(({playlistFor})=>{
  for(const game of games)buildGame(game,playlistFor(game[0]))
}).catch(error=>{console.error(error);process.exitCode=1})
