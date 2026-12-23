// Найзуудтай тоглох холбоо. Хөтөч хооронд шууд (WebRTC) холбогдоно; PeerJS-ийн үнэгүй үүлэн сервер зөвхөн хоёр талыг олоход тусална.
// Чөлөөт бичвэр дамжуулдаггүй: байрлал, хувцас, бэлэн зурган дохио л явна.
const LIB = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js', HASH = 'sha384-x0YgkOr/3UOZP2CRDxGW9e0Q+2Qjyr3uJrm4xU32Y7ZCNAo7Cc7bjhrZMi/dwczu';
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', PREFIX = 'margadvlog-room-', MAX = 4;
let lib;
const load = () => (lib ??= new Promise((ok, no) => {
  const s = Object.assign(document.createElement('script'), { src: LIB, integrity: HASH, crossOrigin: 'anonymous', onload: () => ok(globalThis.Peer), onerror: () => { lib = null; s.remove(); no(new Error('net')); } }); document.head.append(s);
}));
/** Эхний үсэг нь улирал: S зун, W өвөл. */
export const newCode = winter => (winter ? 'W' : 'S') + Array.from(crypto.getRandomValues(new Uint32Array(5)), n => ABC[n % ABC.length]).join('');
export const cleanCode = t => String(t ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
export const goodCode = c => /^[SW][A-HJ-NP-Z2-9]{5}$/.test(c);

export class Room {
  /** on: { open(id), data(id, msg), gone(id) } */
  constructor(on) { this.on = on; this.links = new Map(); this.closed = false; }
  async peer(id) {
    const Peer = await load(); if (this.closed) throw new Error('closed');
    return new Promise((ok, no) => {
      const p = this.p = new Peer(id, { debug: 0, ...globalThis.margadPeer }), late = setTimeout(() => no(new Error('net')), 15000);
      p.on('open', () => { clearTimeout(late); ok(p); });
      p.on('error', e => { clearTimeout(late); this.fail?.(e); no(new Error(e.type === 'unavailable-id' ? 'taken' : 'net')); });
      // Серверээс тасарсан ч тоглоом үргэлжилнэ, шинэ найз орж чадахын тулд дахин холбогдоно
      p.on('disconnected', () => { if (!this.closed && !p.destroyed) setTimeout(() => { if (!this.closed && !p.destroyed && p.disconnected) p.reconnect(); }, 2500); });
    });
  }
  wire(c) {
    const id = c.peer; let live = true;
    const gone = () => { if (!live) return; live = false; if (this.links.get(id) === c) { this.links.delete(id); if (!this.closed) this.on.gone(id); } };
    c.on('data', m => { if (live && m && typeof m === 'object') this.on.data(id, m); }); c.on('close', gone); c.on('error', gone);
  }
  async host(code) {
    const p = await this.peer(PREFIX + code);
    p.on('connection', c => { c.on('open', () => {
      if (this.links.size >= MAX) { c.send({ t: 'full' }); setTimeout(() => c.close(), 800); return; }
      this.links.set(c.peer, c); this.wire(c); this.on.open(c.peer);
    }); });
  }
  async join(code) {
    const p = await this.peer();
    await new Promise((ok, no) => {
      const late = setTimeout(() => no(new Error('net')), 20000);
      this.fail = e => { clearTimeout(late); no(new Error(e.type === 'peer-unavailable' ? 'none' : 'net')); };
      const c = p.connect(PREFIX + code, { serialization: 'json', reliable: true });
      c.on('open', () => { clearTimeout(late); this.fail = null; this.links.set(c.peer, c); this.on.open(c.peer); ok(); }); this.wire(c);
    });
  }
  send(id, m) { const c = this.links.get(id); if (c?.open) try { c.send(m); } catch { /* тасарч байна */ } }
  /** soft: ачаалал ихтэй үед алгасаж болох мэдээ */
  all(m, soft) { for (const [id, c] of this.links) if (!soft || (c.dataChannel?.bufferedAmount ?? 0) < 60000) this.send(id, m); }
  close() { this.closed = true; const p = this.p; setTimeout(() => p?.destroy(), 300); this.links.clear(); }
}
