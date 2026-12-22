// Same-room transport for standalone HTML. The owner tab runs the same game
// engine as the Node server. A custom transport can be supplied for peer play.
import {createGame, step, snapshot} from './sim.js';
import {CAP, editionError, profile, settings, roster, receiveInput, consumeInputs, expireInputs} from './room.js';

const partyChannel = code => new BroadcastChannel('feast-v1-' + code);
const sixDigits = () => String(100000 + Math.floor(Math.random()*900000));
const playerId = () => 'p'+Math.random().toString(36).slice(2,13);
const clone = obj => typeof structuredClone === 'function' ? structuredClone(obj) : JSON.parse(JSON.stringify(obj));
const DT = 1000 / 30;

// Optional factory (code, isHost, id, signal) returns a BroadcastChannel-like transport
// or Promise thereof. On a code conflict reject with {code:'collision'}.
// Envelopes use {from, to, msg}. '*' targets all connected peers except sender.
export class LocalNet {
  constructor(onEvent, makeChannel=partyChannel) {
    this.emit=onEvent;
    this.factory=makeChannel;
    this.id=playerId();
    this.people=new Map();
    this.inputs=Object.create(null);
    this.epoch=0;
    this.exit=()=>this.close();
    globalThis.addEventListener?.('pagehide',this.exit);
    queueMicrotask(()=>{if(!this.stopped)this.emit({type:'open'})});
  }

  send(m) {
    if(this.stopped || !m?.type)return false;
    if(m.type==='leave'){ this.reset();return true; }
    if(m.type==='join'||m.type==='create'){
      if(this.host)return false;
      this.reset();
      this.connect(m,this.epoch);
      return true;
    }
    if(!this.host)return false;
    if(this.host===this.id)this.handle(this.id,m);
    else this.post(this.host,m);
    return true;
  }

  async connect(m,epoch) {
    const owner=m.type==='create';
    const signal=(this.controller=new AbortController()).signal;
    for(let attempt=0;attempt<5;attempt++){
      const code=owner?sixDigits():String(m.code).trim();
      if(!/^\d{6}$/.test(code))return this.fail('请输入 6 位房间号');
      let channel;
      try {
        channel=await this.factory(code,owner,this.id,signal);
        if(epoch!==this.epoch){channel.close();return}
        this.channel=channel;
        if(owner && this.factory===partyChannel){
          // Ask any existing owner before claiming this number. Concurrent
          // claimants break ties deterministically using their player IDs.
          let busy=false;
          channel.onmessage=({data})=>{
            if(data?.msg?.type==='occupied'&&data.to===this.id)busy=true;
            if(data?.msg?.type==='probe'){
              if(data.from<this.id)busy=true;
              else this.post(data.from,{type:'occupied'});
            }
          };
          this.post('*',{type:'probe'});
          await new Promise(resolve=>setTimeout(resolve,180));
          if(epoch!==this.epoch)return;
          if(busy){channel.close();this.channel=null;continue}
        }
      } catch(error) {
        if(epoch!==this.epoch)return;
        if(owner && error?.code==='collision')continue;
        return this.fail(this.factory===partyChannel?'此浏览器不支持本机多窗口联机':error?.message||'无法连接房间');
      }
      this.code=code;
      channel.onmessage=({data})=>{if(this.channel===channel)this.receive(data)};
      channel.onerror=error=>{if(this.channel===channel)this.fail(error?.message||'房间通信中断')};
      this.last=Date.now();
      this.heartbeat=setInterval(()=>this.pulse(),3000);
      if(owner) {
        this.host=this.id;
        this.settings=settings(m.settings);
        this.handle(this.id,{...m,type:'join'});
      } else {
        this.waiting=setTimeout(()=>this.fail('没找到这个房间，请检查房间号'),this.factory===partyChannel?3500:10000);
        this.post('*',m);
      }
      return;
    }
    this.fail('房间号已被占用，请重新建房');
  }

  post(to,msg) {
    try { this.channel?.postMessage({from:this.id,to,msg}); }
    catch { this.fail('房间通信中断'); }
  }
  receive(packet) {
    const {from,to,msg:m}=packet||{};
    if(!m?.type || (to!==this.id&&to!=='*') || from===this.id || !/^p[a-z0-9]{1,20}$/.test(from))return;
    if(this.host===this.id) {
      if(m.type==='probe')return this.post(from,{type:'occupied'});
      if(globalThis.document?.hidden && this.game)this.advance();
      this.handle(from,m);
      return;
    }
    if(!this.host) {
      if(to!==this.id)return;
      if(m.type==='error')return this.fail(m.message);
      if(m.type!=='room'||m.room?.host!==from||m.room.code!==this.code||m.me!==this.id)return;
      this.host=from;
      clearTimeout(this.waiting);
    }
    if(from!==this.host)return;
    this.last=Date.now();
    if(m.type==='end')this.fail('房主已离开，房间已关闭');
    else if(['room','state','error','pong'].includes(m.type))this.emit(m);
  }
  pulse() {
    if(!this.host)return;
    if(this.host===this.id) {
      for(const p of this.people.values()){
        if(p.id!==this.id&&Date.now()-p.last>22000)this.handle(p.id,{type:'leave'});
      }
      this.post('*',{type:'alive'});
    }else if(Date.now()-this.last>22000)this.fail('与房主的连接已中断');
    else this.post(this.host,{type:'alive'});
  }
  deliver(id,m) {
    if(id===this.id)this.emit(clone(m));
    else this.post(id,m);
  }
  announce() {
    const players=roster(this);
    const room={code:this.code,host:this.id,players,settings:{...this.settings,bots:players.filter(p=>p.bot).length},
      playing:!!this.game,shareUrl:this.channel?.inviteFor?.(this.settings)??this.channel?.shareUrl??''};
    for(const me of this.people.keys())this.deliver(me,{type:'room',room,me});
  }
  publish() {
    if(!this.game)return;
    // Private choices and hidden roles travel to individual peers.
    if(this.game.phase==='augment'||this.game.mode==='boss' && !this.game.reveal) {
      for(const id of this.people.keys())this.deliver(id,{type:'state',state:snapshot(this.game,id)});
    }else{
      const frame={type:'state',state:snapshot(this.game)};
      if(this.people.size>1)this.post('*',frame);
      if(this.game)this.deliver(this.id,frame);
    }
  }

  handle(id,m) {
    const reject=message=>this.deliver(id,{type:'error',message});
    const p=this.people.get(id);
    if(m.type==='join'){
      const mismatch=editionError(this.settings,m.settings);
      if(mismatch)return reject(mismatch);
      if(this.game)return reject('这桌正在对战，等房主返回房间后再加入');
      if(!p&&this.people.size>=CAP)return reject('房间已满，最多 10 人');
      this.people.set(id,{id,...profile(m),ws:true,last:Date.now()});
      return this.announce();
    }
    if(!p)return;
    p.last=Date.now();
    if(m.type==='alive')return;
    if(m.type==='ping')return this.deliver(id,{type:'pong',t:m.t});
    if(m.type==='leave'){
      this.people.delete(id);delete this.inputs[id];
      const dropped=this.game?.players.find(q=>q.id===id);
      if(dropped)dropped.bot=true;
      return this.announce();
    }
    if(m.type==='input')return receiveInput(this,id,m.input);
    if(m.type==='profile'&&!this.game){
      Object.assign(p,profile(m,p));
      return this.announce();
    }
    if(id!==this.id)return reject('只有房主能操作');
    if(m.type==='settings'&&!this.game){
      this.settings=settings(m.settings,this.settings);this.announce();
    } else if(m.type==='lobby'){
      this.stopGame();this.announce();
    } else if(m.type==='start'&&(!this.game||this.game.phase==='result')){
      const players=roster({...this,game:null});
      if(players.length<2)return reject('至少需要两位玩家，也可以添加人机');
      this.stopGame();
      this.game=createGame(players,this.settings);
      this.tick=0;this.next=performance.now()+DT;
      this.clock=setInterval(()=>this.advance(),16);
      this.announce();this.publish();
    }
  }

  advance() {
    if(!this.game||this.game.phase==='result')return;
    const now=performance.now();
    this.next=Math.max(this.next,now-1100);
    let publish=false;
    while(this.next<=now&&this.game.phase!=='result'){
      this.next+=DT;this.tick++;
      const prev=this.game.phase;
      expireInputs(this);
      step(this.game,this.inputs,1/30);
      consumeInputs(this);
      publish ||= this.tick%2===0||this.game.phase!==prev;
    }
    if(this.game.phase==='result')clearInterval(this.clock);
    if(publish)this.publish();
  }

  stopGame(){
    clearInterval(this.clock);
    this.game=null;this.inputs=Object.create(null);
  }
  reset(){
    this.epoch++;
    this.stopGame();
    clearTimeout(this.waiting);clearInterval(this.heartbeat);
    if(this.channel){
      if(this.host){
        const owner=this.id===this.host;
        try{this.channel.postMessage({from:this.id,to:owner?'*':this.host,msg:{type:owner?'end':'leave'}})}catch{}
      }
      this.channel.onmessage=this.channel.onerror=null;
      this.channel.close();
      this.channel=null;
    }
    this.controller?.abort();this.controller=null;
    this.people.clear();
    this.host=null;
  }
  fail(message) {
    const connected=!!this.host;
    if(connected)this.close();
    else this.reset();
    this.emit({type:'error',message});
    if(connected)this.emit({type:'close'});
  }
  close(){
    if(this.stopped)return;
    this.stopped=true;
    this.reset();
    globalThis.removeEventListener?.('pagehide',this.exit);
  }
}
