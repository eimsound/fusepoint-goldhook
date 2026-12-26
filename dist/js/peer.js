import {redundantInput} from './input-wire.js'
// Opt-in direct connections for friends opening the standalone HTML. The
// optional PeerJS client is requested only when an online room is selected.
import { roomPath, trimFloats } from './room.js';

const SOURCES = [
  'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js',
  'https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js'
];
const OWN = ['http:','https:'];
const peerClass = () => globalThis.Peer ?? globalThis.peerjs?.Peer;
const isPlayer = id => typeof id === 'string' && /^p[a-z0-9]{1,20}$/.test(id);
const cancel = () => new Error('已取消联机');
let loading;

function loadSource(url,wait=4500) {
  return new Promise(resolve=>{
    const script = document.createElement('script');
    const timer = setTimeout(finish,wait);
    function finish(){
      clearTimeout(timer);
      script.onload = script.onerror = null;
      script.remove();
      resolve(peerClass());
    }
    script.referrerPolicy='no-referrer';
    script.async=true;
    script.onload=script.onerror=finish;
    script.src=url;
    document.head.appendChild(script);
  });
}
async function loadPeer(signal) {
  if (signal?.aborted) throw cancel();
  if (peerClass()) return peerClass();
  if (!globalThis.RTCPeerConnection || !globalThis.document) {
    throw new Error('浏览器不支持直连，请使用新版浏览器或联机服务器');
  }
  loading ??= (async()=>{
    // The copy next to the game first: public script hosts are slow or blocked in places.
    const page=globalThis.location;
    if (OWN.includes(page?.protocol)) {
      const Peer = await loadSource(new URL('vendor/peerjs.js',page.href).href,12000);
      if (Peer) return Peer;
    }
    for (const url of SOURCES) {
      const Peer = await loadSource(url);
      if (Peer) return Peer;
    }
    throw new Error('无法加载直连组件，请检查网络或改用联机服务器');
  })().finally(()=>{loading=null;});
  if (!signal) return loading;
  let abort;
  const stopped = new Promise((_,reject)=>{
    abort=()=>reject(cancel());
    signal.addEventListener('abort',abort,{once:true});
  });
  try { return await Promise.race([loading,stopped]); }
  finally { signal.removeEventListener('abort',abort); }
}
function invite(code,settings) {
  const page=globalThis.location;
  if (!page || !/^https?:$/.test(page.protocol) ||
      /^(localhost|127\.0\.0\.1|\[::1\])$/.test(page.hostname)) return '';
  const url=new URL(roomPath(settings,page.pathname),page.origin);
  url.searchParams.set('room',code);
  url.searchParams.set('peer','1');
  return url.href;
}

// BroadcastChannel-compatible adapter. A guest has a single link to the host.
// Targeted private snapshots never travel over other guests' links.
export async function peerChannel(roomCode,isHost,id,signal) {
  const code=String(roomCode);
  if (!/^\d{6}$/.test(code) || !isPlayer(id)) throw Error('房间号或玩家信息不正确');
  const Peer=await loadPeer(signal);
  if (signal?.aborted) throw cancel();
  const address='nianyefan-party-v1-'+code;
  return new Promise((resolve,reject)=>{
    const peer=new Peer(isHost ? address : address+'-'+id,{secure:true,debug:0});
    const guests=new Map();
    let upstream, hostId, closed=false, ready=false, retryTimer;
    // A slow phone still building its scene can sit on the network for seconds.
    const late=()=>setTimeout(()=>fail(Object.assign(new Error('直连超时，请检查网络或改用联机服务器'),{code:'slow'})),25000);
    let timeout=late();
    const channel={postMessage,onmessage:null,onerror:null,close,shareUrl:invite(code),inviteFor:settings=>invite(code,settings)};
    function abort(){ fail(cancel()); }
    function close() {
      if (closed) return;
      closed=true;
      clearTimeout(timeout);
      clearTimeout(retryTimer);
      signal?.removeEventListener('abort',abort);
      guests.clear();
      if (!peer.destroyed) peer.destroy();
    }
    function fail(reason) {
      if (closed) return;
      const err=reason instanceof Error ? reason : new Error(reason);
      close();
      if (ready) channel.onerror?.(err);
      else reject(err);
    }
    function accept() {
      if (closed || ready) return;
      clearTimeout(timeout);
      signal?.removeEventListener('abort',abort);
      ready=true;
      resolve(channel);
    }
    function postMessage(data) {
      if (closed || data?.from!==id || !data.msg?.type) return;
      // BinaryPack chunks larger strings on slow links. Serialize once per
      // broadcast and skip superseded play frames when a peer is congested.
      const wire=JSON.stringify(data,data.msg.type==='input'?undefined:trimFloats);
      function send(link) {
        if (!link?.open) return;
        const queued=link.dataChannel?.bufferedAmount || 0;
        if (data.msg.type==='state' && data.msg.state?.phase==='play' && queued>96000) return;
        if (redundantInput(link,data.msg,queued)) return;
        try { link.send(wire); }
        catch { link.close(); }
      }
      if (!isHost) {
        if (data.to==='*' || data.to===hostId) send(upstream);
      } else if (data.to==='*') {
        for (const q of guests.values()) if (q.joined) send(q.link);
      } else {
        const q=guests.get(data.to);
        if (!q) return;
        if (data.msg.type==='room') q.joined=true;
        send(q.link);
      }
    }
    function decode(raw,limit) {
      if (typeof raw!=='string'||raw.length>limit) return;
      let data;
      try { data=JSON.parse(raw); } catch { return; }
      if (!isPlayer(data?.from) || data.from===id || (data.to!=='*' && data.to!==id)) return;
      if (typeof data.msg?.type==='string') return data;
    }
    function onIncoming(link) {
      const other=link.metadata?.id;
      if (!isHost || closed || !isPlayer(other) || other===id || link.peer!==address+'-'+other ||
          link.metadata.code!==code || guests.has(other) || guests.size>=16) return link.close();
      const q={link,joined:false,window:Date.now(),left:180};
      guests.set(other,q);
      const deadline=setTimeout(()=>{ if (!q.joined) disconnect(); },30000);
      function disconnect() {
        clearTimeout(deadline);
        if (closed || guests.get(other)!==q) return;
        guests.delete(other);
        if (link.open) link.close();
        if (q.joined) channel.onmessage?.({data:{from:other,to:id,msg:{type:'lost'}}});
      }
      link.on('close',disconnect);
      link.on('error',disconnect);
      link.on('data',raw=>{
        if (closed || guests.get(other)!==q) return;
        if (Date.now()-q.window>=1000) { q.window=Date.now();q.left=180; }
        if (--q.left<0) return disconnect();
        const data=decode(raw,4096);
        if (!data || data.from!==other) return;
        if (data.msg.type==='join') {
          if (String(data.msg.code).trim()!==code || q.joined) return;
          clearTimeout(deadline);
        } else {
          if (!q.joined || data.to!==id || !['input','profile','alive','leave','lost','ping'].includes(data.msg.type)) return;
          if (['leave','lost'].includes(data.msg.type)) q.joined=false;
        }
        channel.onmessage?.({data});
      });
    }
    function onOpen() {
      if (closed || ready) return;
      if (isHost) return accept();
      if (upstream) return;
      clearTimeout(timeout);
      timeout=late();
      try {
        upstream=peer.connect(address,{metadata:{id,code},serialization:'binary',reliable:true});
        upstream.on('open',accept);
        upstream.on('close',()=>fail('与房主的直连已中断'));
        upstream.on('error',()=>fail('无法直连房主，请检查网络或改用联机服务器'));
        upstream.on('data',raw=>{
          if (closed) return;
          const data=decode(raw,262144);
          if (!data || (hostId && data.from!==hostId)) return;
          if (!hostId && data.msg.type==='room' && data.msg.room?.host===data.from) hostId=data.from;
          channel.onmessage?.({data});
        });
      } catch { fail('无法连接房主，请稍后再试'); }
    }
    function reconnect() {
      if (closed || !ready || peer.destroyed) return;
      clearTimeout(retryTimer);
      retryTimer=setTimeout(()=>{
        if (closed || !peer.disconnected || peer.destroyed) return;
        try { peer.reconnect(); } catch { reconnect(); }
      },2200);
    }
    signal?.addEventListener('abort',abort,{once:true});
    peer.on('connection',onIncoming);
    peer.on('open',onOpen);
    peer.on('close',()=>fail('直连房间已关闭'));
    peer.on('disconnected',reconnect);
    peer.on('error',err=>{
      if (closed) return;
      if (!ready && isHost && err.type==='unavailable-id') {
        return fail(Object.assign(new Error('房间号已被占用'),{code:'collision'}));
      }
      // Losing only the broker should not stop a game on established links.
      if (ready && ['network','socket-error','socket-closed','disconnected'].includes(err.type)) return reconnect();
      if (ready && isHost && ['peer-unavailable','webrtc'].includes(err.type)) return;
      if (err.type==='peer-unavailable') return fail('没找到这个房间，请检查房间号和联机方式');
      if (err.type==='browser-incompatible') return fail('浏览器不支持直连，请换用新版浏览器');
      fail('直连服务不可用，请检查网络或改用联机服务器');
    });
  });
}
