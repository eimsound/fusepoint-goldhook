const fs=require('node:fs'),path=require('node:path'),esbuild=require('esbuild')
const root=path.resolve(__dirname,'dist')
const outDir=path.resolve(process.argv[2]||'standalone')
fs.mkdirSync(outDir,{recursive:true})
const read=file=>fs.readFileSync(path.join(root,file),'utf8')
const steel=read('steel.css'),festive=steel+read('festive.css')
let {outputFiles:[{text:js}]}=esbuild.buildSync({entryPoints:[path.resolve(root,'js/launch.js')],bundle:true,platform:'browser',format:'iife',write:false,target:'es2020',minify:true,legalComments:'inline',charset:'utf8'})
const games=[
  ['fuse','Fusepoint-3D','燃点行动','FUSEPOINT','雨港攻防　·　第一人称射击'],
  ['mine','GoldHook-3D','金钩夺宝','GOLD HOOK','深井采掘　·　多人夺矿'],
  ['party','NewYearParty-3D','年味派对','PARTY','七个小游戏　·　一局接一局'],
  ['feast','Feast-3D','开席！','FEAST','全村就一张主桌　·　十人大乱斗']
]
for(const [id,base,title,sub,tag] of games){
  const photo=id==='fuse'||id==='mine',css=photo?steel:festive
  const html=`<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,maximum-scale=1,user-scalable=no">
<meta name="theme-color" content="#061425">
<title>${title} · ${sub}</title>
<link rel="icon" href="data:,">
<style>${css}
${photo?`body{--keyart:url("assets/${id}.jpg")}`:''}</style>
</head>
<body data-game="${id}">
<div id="game">
  <div id="stage"><div class="art"></div><div class="glow"></div></div>
  <div id="home" class="screen">
    <div id="identity"></div><div class="topRight" id="tools"></div>
    <main class="launcher">
      <div class="wordmark"><small>${sub}</small><h1>${title}</h1><p>${tag}</p></div>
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
<script type="module" src="js/launch.js"></script>
</body>
</html>`
  fs.writeFileSync(path.join(root,id+'.html'),html)
  const baked=html.replace('body data-game','body data-standalone="1" data-game')
    .replace('assets/'+id+'.jpg',()=>'data:image/jpeg;base64,'+fs.readFileSync(path.join(root,'assets',id+'.jpg')).toString('base64'))
    .replace('<script type="module" src="js/launch.js"></script>',()=>'<script>'+js.replace(/<\/script/gi,'<\\/script')+'</script>')
  const list=id==='mine'?['rockface']:id==='fuse'?['skydome','surfaces','stencil']:[]
  const data=list.map(k=>"'data:image/jpeg;base64,"+fs.readFileSync(path.join(root,'assets',k+'.jpg')).toString('base64')+"'").join(',')
  const joined=baked.replace(/(["'])assets\/(rockface|skydome|surfaces|stencil)\.jpg\1/g,(_,quote,k)=>list.includes(k)?'__maps['+list.indexOf(k)+']':"''")
    .replace('<script>',()=>'<script>const __maps=['+data+'];')
  if(joined.includes('assets/')) throw Error('External assets remain')
  fs.writeFileSync(path.join(outDir,base+'.html'),joined)
  console.log(base+'.html',Buffer.byteLength(joined))
}
