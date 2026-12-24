// Authoritative game server. Run one process per public origin (rooms live in memory).
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { copyFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { networkInterfaces } from 'node:os';
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { execFile } from 'node:child_process';
import { WebSocketServer, WebSocket } from 'ws';
import { createGame, step, snapshot, isPrivate } from './dist/js/sim.js';
import { CAP, roomPath, editionError, profile, settings, roster, receiveInput, expireInputs, consumeInputs, trimFloats } from './dist/js/room.js';

const ROOT = fileURLToPath(new URL('./dist/', import.meta.url));
const KEPT_MAPS = fileURLToPath(new URL('./standalone/fuse-maps/', import.meta.url));
// Dist keeps the notices, while the heavy map scripts stay in standalone for
// offline pages. Put a missing script back so a fresh checkout can still host.
function restoreKeptMaps() {
  if (!existsSync(KEPT_MAPS)) return;
  mkdirSync(join(ROOT, 'fuse-maps'), { recursive: true });
  for (const name of readdirSync(KEPT_MAPS)) {
    const dest = join(ROOT, 'fuse-maps', name);
    if (!existsSync(dest)) copyFileSync(join(KEPT_MAPS, name), dest);
  }
}
restoreKeptMaps();
const TYPES = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.json':'application/json; charset=utf-8',
  '.webp':'image/webp', '.avif':'image/avif', '.png':'image/png', '.svg':'image/svg+xml',
  '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.gif':'image/gif', '.ico':'image/x-icon',
  '.woff2':'font/woff2', '.woff':'font/woff', '.ttf':'font/ttf',
  '.mp3':'audio/mpeg', '.ogg':'audio/ogg', '.wav':'audio/wav', '.m4a':'audio/mp4',
  '.webmanifest':'application/manifest+json'
};
const squeeze = promisify(gzip), assets = new Map();
// Compressed once per file version and kept in memory: ten phones joining over
// one hotspot then cost one read, and a page change costs only 304 replies.
async function asset(file, type) {
  const {mtimeMs, size} = await stat(ROOT + file), known = assets.get(file);
  if (known?.mtimeMs === mtimeMs && known.size === size) return known;
  const data = await readFile(ROOT + file);
  const entry = {mtimeMs, size, data, etag:'W/"'+createHash('sha1').update(data).digest('base64url')+'"',
    small:/text|json|svg/.test(type) && data.length > 1024 ? await squeeze(data,{level:9}) : null};
  assets.set(file,entry);
  return entry;
}
async function serve(req, res) {
  if (!['GET','HEAD'].includes(req.method)) return res.writeHead(405).end();
  try {
    const path = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const file = path === '/' ? 'index.html' : path.slice(1);
    const type = TYPES[extname(file).toLowerCase()];
    if (!type || file.includes('\\') || file.includes(':') || file.split('/').some(part => !part || part.startsWith('.'))) {
      return res.writeHead(404).end();
    }
    const found = await asset(file,type);
    const packed = found.small && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    const data = packed ? found.small : found.data;
    const headers = {'Cache-Control':'no-cache', 'X-Content-Type-Options':'nosniff', ETag:found.etag, Vary:'Accept-Encoding'};
    if ((req.headers['if-none-match'] || '').includes(found.etag)) return res.writeHead(304,headers).end();
    res.writeHead(200, {...headers, 'Content-Type':type, 'Content-Length':data.length, ...(packed && {'Content-Encoding':'gzip'})})
      .end(req.method === 'HEAD' ? undefined : data);
  } catch { res.writeHead(404).end(); }
}

function localAddresses() {
  return Object.entries(networkInterfaces())
    .flatMap(([dev, entries]) => (entries || []).map(entry => ({dev,...entry})))
    .filter(x => !x.internal && x.family === 'IPv4' && /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(x.address))
    .sort((a,b) => Number(/^(en\d|eth|wl|Wi-Fi|Ethernet)/i.test(b.dev)) - Number(/^(en\d|eth|wl|Wi-Fi|Ethernet)/i.test(a.dev)))
    .map(x => x.address);
}
function originOf(req) {
  const secure = req.socket.encrypted || req.headers['x-forwarded-proto'] === 'https';
  const url = new URL((secure ? 'https://' : 'http://') + req.headers.host);
  if (req.headers.origin) {
    const origin = new URL(req.headers.origin);
    if (origin.host !== url.host || !['http:', 'https:'].includes(origin.protocol)) throw Error('origin');
    url.protocol = origin.protocol;
  }
  if (/^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)$/.test(url.hostname)) {
    url.hostname = localAddresses()[0] || url.hostname;
  }
  return url.origin;
}

const DT = 1/30, REJOIN_MS = 45000;
function transmit(ws, msg) {
  if (ws?.readyState === WebSocket.OPEN) ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg));
}
function problem(ws,message) { transmit(ws, {type:'error', message}); }
function announce(room) {
  const players = roster(room);
  const details = {code:room.code,host:room.host,players,playing:!!room.game,
    settings:{...room.settings,bots:players.filter(p => p.bot).length}};
  for (const p of room.people.values()) if (p.ws) {
    transmit(p.ws, {type:'room', room:{...details, shareUrl:p.ws.base+roomPath(room.settings)+'?room='+room.code},
      me:p.id, resume:p.resume});
  }
}
function publish(room, force=false) {
  const game = room.game;
  const frame = id => JSON.stringify({type:'state',state:snapshot(game,id)},trimFloats);
  // A hidden-role round must never broadcast a spectator's view to other players.
  const shared = isPrivate(game) ? null : frame();
  for (const p of room.people.values()) {
    if (p.ws && (force || p.ws.bufferedAmount < 64000)) transmit(p.ws, shared ?? frame(p.id));
  }
}
function setBot(room, id, bot) {
  const participant = room.game?.players.find(p => p.id === id);
  if (participant) participant.bot = bot;
}
function changeRoom(ws,room,p) {
  ws.room = room;
  ws.player = p;
  p.ws = ws;
  p.offline = 0;
  if (!room.people.get(room.host)?.ws) room.host = p.id;
  setBot(room,p.id,false);
  announce(room);
  if (room.game) publish(room,true);
}

export function createPartyServer() {
  const server = createServer((req,res) => req.url.startsWith('/api/room/') ? lookup(req,res) : serve(req,res));
  const rooms = new Map(), lookups = new Map();
  // The hub only knows a number. This says which page that room lives on. A whole
  // party shares one public address, so the window is generous.
  function lookup(req,res) {
    const reply = (status,body) => res.writeHead(status,{'Content-Type':TYPES['.json'],'Cache-Control':'no-store'}).end(JSON.stringify(body));
    if (req.method !== 'GET') return reply(405,{});
    if (req.url === '/api/room/') return reply(200,{});
    const from = req.socket.remoteAddress, count = (lookups.get(from) || 0) + 1;
    lookups.set(from,count);
    if (count > 120) return reply(429,{message:'问得太快了，喝口茶再试'});
    const room = rooms.get(req.url.slice(10,16));
    if (!room || req.url.length !== 16) return reply(404,{message:'没找到这个房间，再核对一下号码'});
    reply(200,{path:roomPath(room.settings), playing:!!room.game&&room.game.phase!=='result', people:[...room.people.values()].filter(p => p.ws).length});
  }
  const wss = new WebSocketServer({
    server, path:'/ws', maxPayload:4096,
    perMessageDeflate:{ threshold:1024, serverNoContextTakeover:true, zlibDeflateOptions:{level:3} }
  });

  // ws also emits HTTP listener failures. The main server handles startup
  // errors, while live WebSocket service errors are reported here.
  wss.on('error',err=>{ if (server.listening) console.error(err.message); });

  function detach(ws, explicit=false) {
    const {room,player:p} = ws;
    if (!room || p?.ws !== ws) return;
    ws.room = ws.player = p.ws = null;
    p.offline = Date.now();
    delete room.inputs[p.id];
    setBot(room,p.id,true);
    if (explicit) room.people.delete(p.id);
    if (!room.people.size) { rooms.delete(room.code); return; }
    if (room.host === p.id) {
      room.host = [...room.people.values()].find(q=>q.ws)?.id ?? null;
    }
    announce(room);
    if (room.game?.phase === 'result') publish(room,true);
  }

  function handle(ws,m) {
    const {room, player:p} = ws;
    if (m.type === 'ping') return transmit(ws,{type:'pong',t:m.t});
    if (m.type === 'leave') return detach(ws,true);
    if (m.type === 'create' || m.type === 'join' || m.type === 'resume') {
      if (room) return problem(ws,'请先离开当前房间');
      let r;
      if (m.type === 'create') {
        if (rooms.size >= 256) return problem(ws,'房间爆满，请稍后再试');
        let code;
        do { code = String(randomInt(100000,1000000)); } while (rooms.has(code));
        r = {code,host:null,people:new Map(),settings:settings(m.settings),
          game:null,inputs:{},tick:0};
        rooms.set(code,r);
      } else {
        r = rooms.get(String(m.code).trim());
        if (!r) return problem(ws,'没找到这个房间，请检查房间号');
        const mismatch = editionError(r.settings,m.settings);
        if (mismatch) return problem(ws,mismatch);
      }
      if (m.type === 'resume') {
        const q = r.people.get(m.id);
        if (!q || typeof m.resume !== 'string' || q.resume !== m.resume) return problem(ws,'座位已失效，请重新加入');
        if (q.ws) {
          const old = q.ws;
          q.ws = null;
          old.room = old.player = null;
          old.close(4001,'replaced');
        }
        if (!r.game && [...r.people.values()].filter(x=>x.ws).length >= CAP) {
          return problem(ws,'房间已满，最多 10 人');
        }
        return changeRoom(ws,r,q);
      }
      if (r.game && r.game.phase !== 'result') return problem(ws,'这桌正在对战，等这局打完或房主返回房间后再加入');
      if ([...r.people.values()].filter(x=>x.ws).length >= CAP) return problem(ws,'房间已满，最多 10 人');
      const player = {id:'p'+randomBytes(5).toString('hex'), resume:randomBytes(20).toString('hex'), ...profile(m)};
      r.people.set(player.id,player);
      return changeRoom(ws,r,player);
    }
    if (!room) return problem(ws,'请先加入房间');
    if (m.type === 'input') {
      if (m.input?.wrap && p.id !== room.host) m.input = {...m.input, wrap:false};
      return receiveInput(room,p.id,m.input);
    }
    if (m.type === 'profile') {
      if (room.game) return;
      Object.assign(p,profile(m,p));
      return announce(room);
    }
    if (p.id !== room.host) return problem(ws,'只有房主能操作');
    if (m.type === 'settings' && !room.game) {
      room.settings = settings(m.settings,room.settings);
      announce(room);
    } else if (m.type === 'start' && (!room.game || room.game.phase === 'result')) {
      const list = roster({...room,game:null});
      if (list.length < 2) return problem(ws,'至少需要两位玩家，也可以添加人机');
      // A seat lost before the start must not become a ghost participant mid-round.
      for (const [id,q] of room.people) if (!q.ws) room.people.delete(id);
      room.inputs = {};
      room.tick = 0;
      room.game = createGame(list, {...room.settings,modes:[...room.settings.modes],avoid:room.game?.played});
      announce(room);
      publish(room,true);
    } else if (m.type === 'lobby') {
      room.game = null;
      room.inputs = {};
      announce(room);
    }
  }

  wss.on('connection',(ws,req)=>{
    ws.on('error',()=>ws.terminate());
    try { ws.base = originOf(req); } catch { return ws.close(1008,'origin'); }
    ws.alive = true;
    ws.on('pong',()=>{ws.alive = true;});
    ws.on('close',()=>detach(ws));
    ws.remaining = 180;
    ws.window = Date.now();
    ws.on('message',(raw,binary)=>{
      const now = Date.now();
      if (now - ws.window > 1000) { ws.window=now; ws.remaining=180; }
      if (binary || --ws.remaining < 0) return ws.close(1008,'rate');
      let msg;
      try { msg = JSON.parse(raw.toString()); } catch { return ws.close(1007,'json'); }
      if (!msg || typeof msg.type !== 'string') return;
      try { handle(ws,msg); }
      catch (err) { console.error(err); problem(ws,'房间处理失败，请重试'); }
    });
  });

  function advance() {
    for (const room of rooms.values()) {
      const game = room.game;
      if (!game || !room.host || game.phase === 'result') continue;
      room.tick++;
      const phase = game.phase;
      try {
        expireInputs(room);
        step(game,room.inputs,DT);
        consumeInputs(room);
        if (game.phase !== phase || !(room.tick % 2)) publish(room,game.phase !== phase);
      } catch (err) {
        console.error('Game interrupted',err);
        room.game = null;
        for (const p of room.people.values()) problem(p.ws,'本局已中断，可以重新开局');
        announce(room);
      }
    }
  }
  let last = performance.now(), accumulated = 0;
  const clock = setInterval(()=>{
    const now = performance.now();
    accumulated += Math.min(0.25,(now-last)/1000);
    last = now;
    while (accumulated >= DT) { advance(); accumulated -= DT; }
  }, 16);
  const heartbeat = setInterval(()=>{
    lookups.clear();
    for (const ws of wss.clients) {
      if (!ws.alive) { ws.terminate(); continue; }
      ws.alive = false;
      if (ws.readyState === WebSocket.OPEN) ws.ping();
    }
    for (const room of rooms.values()) {
      for (const [id,p] of room.people) {
        if (!p.ws && Date.now() - p.offline > REJOIN_MS) room.people.delete(id);
      }
      if (!room.people.size) rooms.delete(room.code);
    }
  }, 10000);
  function stop() {
    clearInterval(clock);
    clearInterval(heartbeat);
    for (const client of wss.clients) client.terminate();
    wss.close();
    server.close();
  }
  return {server,stop};
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const {server,stop} = createPartyServer();
  const port = Number(process.env.PORT || 8787);
  const host = process.env.HOST || '0.0.0.0';
  const open = process.argv.includes('--open');
  server.on('error',err=>{
    console.error(err.code === 'EADDRINUSE' ? '端口已占用，请检查是否已启动，或者换用其他 PORT。' : err.message);
    stop(); process.exitCode = 1;
  });
  server.listen(port,host,()=>{
    const actual = server.address().port;
    const local = 'http://localhost:'+actual+'/';
    console.log('开席！ · 年味派对 · 海克斯爆破 · 金钩夺宝  '+local);
    if (host === '0.0.0.0') for (const addr of localAddresses()) {
      console.log('同一局域网的朋友可打开  http://'+addr+':'+actual+'/');
    }
    console.log('保持此窗口开启。按 Ctrl+C 关闭房间服务器。');
    if (!open) return;
    const cmd = process.platform === 'darwin' ? ['open',local]
      : process.platform === 'win32' ? ['cmd.exe','/c','start','',local] : ['xdg-open',local];
    execFile(cmd[0],cmd.slice(1),err=>{ if (err) console.log('请在浏览器中打开 '+local); });
  });
  process.once('SIGINT',stop);
  process.once('SIGTERM',stop);
}
