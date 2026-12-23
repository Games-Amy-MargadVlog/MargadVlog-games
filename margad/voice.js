// Маргадын дуу хоолой. Дараалал: энэ төхөөрөмж дээр бичсэн дуу, сайтад тавьсан файл, эцэст нь хөтчийн уншигч.
import { PHRASES } from './phrases.js';
import { QUIZ_LINES } from './quiz.js';
import { RIDDLE_LINES } from './riddles.js';
import { ABC_LINES, NUM_LINES, READ_LINES, READ2_LINES } from '../shared/learn/words.js';
import { FILES } from './voice/list.js';

const open = () => new Promise((ok, no) => { const r = indexedDB.open('margad-voice', 1); r.onupgradeneeded = () => r.result.createObjectStore('clips'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async (mode, fn) => { const db = await open(); return new Promise((ok, no) => { const t = db.transaction('clips', mode), q = fn(t.objectStore('clips')); t.oncomplete = () => { db.close(); ok(q.result); }; t.onerror = () => { db.close(); no(t.error); }; }); };
export const local = {
  get: key => run('readonly', s => s.get(key)), keys: () => run('readonly', s => s.getAllKeys()),
  set: (key, data) => run('readwrite', s => s.put(data, key)), del: key => run('readwrite', s => s.delete(key)), clear: () => run('readwrite', s => s.clear()),
};

export class Voice {
  constructor(sound, lang) {
    this.sound = sound; this.lang = lang; this.cache = {}; this.last = {}; this.until = 0; this.turn = 0;
    this.text = Object.fromEntries([...PHRASES, ...QUIZ_LINES, ...RIDDLE_LINES, ...ABC_LINES, ...READ_LINES, ...READ2_LINES, ...NUM_LINES].map(([id, mn, en]) => [id, lang === 'en' ? en : mn]));
    globalThis.speechSynthesis?.getVoices(); this.mine = new Set(); local.keys().then(k => { this.mine = new Set(k); }).catch(() => {});
    // iPhone-ы чимээгүй товч асаалттай байсан ч Маргадын хоолой гарна. Чихэвч салгахад зогссон дууг буцааж асаана.
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* хуучин хөтөч */ }
    const wake = () => { const c = sound.ctx; if (c && c.state !== 'running' && c.state !== 'closed') c.resume().catch(() => {}); };
    addEventListener('pointerdown', wake, true); navigator.mediaDevices?.addEventListener?.('devicechange', wake);
  }
  get talking() { return performance.now() < this.until; }
  /** Энэ өгүүлбэрийг хэлэх хоолой байгаа эсэх: бичлэг эсвэл хөтчийн уншигч. */
  has(id) { return this.mine.has(`${this.lang}/${id}`) || FILES.includes(`${this.lang}/${id}`) || !!globalThis.speechSynthesis?.getVoices().some(q => q.lang.toLowerCase().startsWith(this.lang)); }
  async load(id) {
    const key = `${this.lang}/${id}`;
    if (key in this.cache) return this.cache[key];
    let data = await local.get(key).catch(() => null);
    if (!data && FILES.includes(key)) data = await fetch(new URL(`./voice/${key}.mp3`, import.meta.url)).then(r => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
    return (this.cache[key] = data ? await this.sound.ctx.decodeAudioData(data.slice(0)).catch(() => null) : null);
  }
  /** gap: ижил үгийг хэдэн секундийн дотор давтахгүй. text өгвөл бичлэггүй үед түүнийг уншина. */
  async say(id, { gap = 0, text } = {}) {
    const now = performance.now();
    if (this.sound.muted || !this.sound.ctx || now - (this.last[id] ?? -1e9) < gap * 1000) return false;
    this.last[id] = now;
    const turn = ++this.turn, buf = this.text[id] ? await this.load(id) : null;
    if (turn !== this.turn) return false;
    this.stop(); this.turn = turn;
    if (buf) {
      const s = this.node = this.sound.ctx.createBufferSource(), v = this.sound.ctx.createGain();
      s.buffer = buf; v.gain.value = 1.35; s.connect(v).connect(this.sound.out); s.start();
      this.until = performance.now() + buf.duration * 1000;
      return true;
    }
    const synth = globalThis.speechSynthesis, voice = synth?.getVoices().find(q => q.lang.toLowerCase().startsWith(this.lang)), line = text ?? this.text[id];
    if (!voice || !line) return false;
    const u = new SpeechSynthesisUtterance(line.replace(/vlog/gi, 'vlog'));
    Object.assign(u, { voice, lang: voice.lang, pitch: 1.35, rate: 0.95 });
    u.onend = () => { if (turn === this.turn) this.until = 0; };
    this.until = performance.now() + 900 + line.length * 75;
    synth.speak(u);
    return true;
  }
  stop() { this.turn++; this.until = 0; try { this.node?.stop(); } catch { /* аль хэдийн дууссан */ } this.node = null; globalThis.speechSynthesis?.cancel(); }
}
