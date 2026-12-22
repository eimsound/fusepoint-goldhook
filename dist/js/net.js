// Short-lived in-memory resume tickets keep mobile players in their seat after
// a Wi-Fi handoff, without placing credentials in an invitation or shared URL.
export class Net {
  // A ticket from the same tab lets a reloaded page take its seat back.
  constructor(onEvent, ticket=null) {
    this.emit = onEvent;
    this.socket = null;
    this.ticket = ticket;
    this.pending = [];
    this.stopped = false;
    this.retry = 0;
    this.retryAt = 0;
    this.wake = () => {
      if (this.stopped || !this.ticket || globalThis.document?.hidden) return;
      if (this.socket?.readyState === 1 && Date.now() - this.lastMessage > 12000) {
        this.socket.close();
        this.lost(this.socket);
      } else if (!this.socket) this.connect();
    };
    globalThis.addEventListener?.('online',this.wake);
    globalThis.document?.addEventListener('visibilitychange',this.wake);
    this.connect();
  }

  connect() {
    if (this.stopped || this.socket) return;
    clearTimeout(this.retryTimer);
    let socket;
    try {
      const page = globalThis.location;
      if (!page || !['http:','https:'].includes(page.protocol)) throw Error('local');
      const protocol = page.protocol === 'https:' ? 'wss:' : 'ws:';
      socket = this.socket = new WebSocket(protocol+'//'+page.host+'/ws');
    } catch {
      queueMicrotask(() => {
        if (!this.stopped) this.finish('请用联机服务器的网址打开游戏');
      });
      return;
    }
    this.openTimeout = setTimeout(() => {
      if (this.socket !== socket) return;
      socket.close();
      this.lost(socket);
    }, 6500);
    socket.onopen = () => {
      if (this.socket !== socket) return;
      clearTimeout(this.openTimeout);
      this.lastMessage = Date.now();
      this.heartbeat = setInterval(() => {
        if (Date.now() - this.lastMessage > 15000) {
          socket.close();
          this.lost(socket);
        } else this.send({type:'ping',t:Date.now()});
      },4000);
      if (this.ticket) {
        socket.send(JSON.stringify({type:'resume',...this.ticket}));
      } else {
        for (const msg of this.pending.splice(0)) this.send(msg);
        this.emit({type:'open'});
      }
    };
    socket.onmessage = event => {
      if (this.socket !== socket) return;
      this.lastMessage = Date.now();
      let m;
      try { m = JSON.parse(event.data); } catch { return; }
      if (m.type === 'room') {
        this.retry = this.retryAt = 0;
        this.ticket = {code:m.room.code,id:m.me,resume:m.resume};
        delete m.resume;
      } else if (m.type === 'error' && this.retryAt) {
        this.finish(m.message);
        return;
      } else if (m.type === 'pong') {
        m.ms = Date.now()-m.t;
      }
      this.emit(m);
    };
    socket.onerror = () => {}; // A failed WebSocket connection always fires close.
    socket.onclose = event => {
      if (this.socket !== socket) return;
      if (event.code === 4001) return this.finish('此座位已在其他页面恢复');
      this.lost(socket);
    };
  }

  lost(socket) {
    if (this.stopped || this.socket !== socket) return;
    this.socket = null;
    clearInterval(this.heartbeat);
    clearTimeout(this.openTimeout);
    if (!this.ticket) return this.finish('连接不上房间服务器，请确认联机服务已启动');
    if (!this.retryAt) {
      this.retryAt = Date.now();
      this.emit({type:'reconnecting',message:'正在重连，暂由人机接管'});
    }
    if (Date.now()-this.retryAt > 39000) return this.finish('重连超时，请重新加入房间');
    const delay = Math.min(3000, 300 * 2 ** this.retry++);
    this.retryTimer = setTimeout(()=>this.connect(),delay);
  }

  send(msg) {
    if (this.stopped || !msg?.type) return false;
    if (msg.type === 'leave') this.ticket = null;
    const socket = this.socket;
    if (!socket || socket.readyState !== 1 || (this.retryAt && msg.type !== 'ping')) {
      if (!this.retryAt && socket?.readyState === 0 && ['create','join'].includes(msg.type)) {
        this.pending = [msg];
        return true;
      }
      return false;
    }
    if (msg.type === 'input' && !msg.input?.deploy && !(msg.input?.choice>=0) && socket.bufferedAmount > 16384) return false;
    socket.send(JSON.stringify(msg));
    return true;
  }

  finish(message) {
    if (this.stopped) return;
    this.close();
    if (message) this.emit({type:'error',message});
    this.emit({type:'close'});
  }

  close() {
    if (this.stopped) return;
    if (this.ticket) this.send({type:'leave'});
    this.stopped = true;
    clearTimeout(this.retryTimer);
    clearTimeout(this.openTimeout);
    clearInterval(this.heartbeat);
    globalThis.removeEventListener?.('online',this.wake);
    globalThis.document?.removeEventListener('visibilitychange',this.wake);
    this.socket?.close();
    this.socket = null;
    this.ticket = null;
    this.pending.length = 0;
  }
}
