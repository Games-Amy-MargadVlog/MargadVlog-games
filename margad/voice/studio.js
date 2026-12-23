// Дуу бичих хуудас: бичнэ, чимээгүй хэсгийг тайрна, чангыг тэгшилнэ, WAV болгож энэ төхөөрөмж дээр хадгална.
import { PHRASES } from '../phrases.js';
import { QUIZ_LINES } from '../quiz.js';
import { RIDDLE_LINES } from '../riddles.js';
import { ABC_LINES, NUM_LINES, READ_LINES, READ2_LINES } from '../../shared/learn/words.js';
import { local } from '../voice.js';

const $ = id => document.getElementById(id), RATE = 24000, MAX = 15000, SETS = { margad: PHRASES, quiz: QUIZ_LINES, riddle: RIDDLE_LINES, abc: ABC_LINES, read: READ_LINES, read2: READ2_LINES, num: NUM_LINES }, MN_ONLY = ['abc', 'read', 'read2', 'num'];
let lang = 'mn', set = 'margad', live = null, have = new Set(), url;
// Энгийн <audio>-гаар тоглуулна: iPhone-ы чимээгүй товч асаалттай, чихэвч салгасан үед ч чанга яригчаар гарна
const player = new Audio(), OFF = window.OfflineAudioContext || window.webkitOfflineAudioContext;
const session = type => { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch { /* хуучин хөтөч */ } };
/** Товч дарах агшинд дуудна: хөтөч дараа нь өөрөө тоглуулахыг зөвшөөрнө. */
const HUSH = URL.createObjectURL(new Blob([pcm(new Float32Array(480))], { type: 'audio/wav' })); let ready = false;
const unlock = () => { if (ready) return; ready = true; player.src = HUSH; player.play().catch(() => { ready = false; }); };
const say = (text, bad = false) => { $('msg').hidden = !text; $('msg').textContent = text; $('msg').classList.toggle('bad', bad); if (bad) $('msg').scrollIntoView({ block: 'center' }); };

function trim(buf) {
  const d = buf.getChannelData(0), n = Math.round(buf.sampleRate * 0.02), loud = [];
  for (let i = 0; i + n <= d.length; i += n) { let s = 0; for (let j = 0; j < n; j++) s += d[i + j] ** 2; loud.push(Math.sqrt(s / n)); }
  const peak = loud.reduce((a, b) => Math.max(a, b), 0);
  if (peak < 0.006) return null;
  const on = v => v > Math.max(0.005, peak * 0.07), a = Math.max(0, loud.findIndex(on) - 5) * n, b = Math.min(d.length, (loud.findLastIndex(on) + 10) * n);
  return { from: a / buf.sampleRate, length: (b - a) / buf.sampleRate };
}
/** Дууг 16 битийн WAV болгоно. */
function pcm(d, gain = 1) {
  const out = new DataView(new ArrayBuffer(44 + d.length * 2)), str = (o, t) => [...t].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0))), fade = RATE * 0.01;
  str(0, 'RIFF'); out.setUint32(4, 36 + d.length * 2, true); str(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true); out.setUint32(24, RATE, true); out.setUint32(28, RATE * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); str(36, 'data'); out.setUint32(40, d.length * 2, true);
  for (let i = 0; i < d.length; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i] * gain * Math.min(1, i / fade, (d.length - i) / fade))) * 32767, true);
  return out.buffer;
}
async function toWav(data) {
  const buf = await new OFF(1, 1, 44100).decodeAudioData(data), cut = trim(buf);
  if (!cut || cut.length < 0.25) return null;
  const off = new OFF(1, Math.ceil(cut.length * RATE), RATE), src = off.createBufferSource(), low = off.createBiquadFilter();
  src.buffer = buf; low.type = 'highpass'; low.frequency.value = 90; src.connect(low).connect(off.destination); src.start(0, cut.from, cut.length);
  const d = (await off.startRendering()).getChannelData(0); let top = 0; for (const v of d) top = Math.max(top, Math.abs(v));
  return pcm(d, Math.min(12, 0.9 / (top || 1)));
}
async function record(id) {
  if (live) { const same = live.id === id; live.stop(); if (same) return; await live.done; }
  stopPlay(); unlock(); say('');
  let stream; session('play-and-record');
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } }); } catch (e) {
    session('playback'); say(!navigator.mediaDevices ? 'Энэ хөтөч дотор микрофон ажиллахгүй. Safari эсвэл Chrome-оор нээгээрэй.' : e.name === 'NotAllowedError' ? 'Микрофоны зөвшөөрөл алга. Хөтчийн тохиргооноос микрофоныг зөвшөөрөөд дахин дарна уу.' : 'Микрофон ажиллахгүй байна. Safari эсвэл Chrome-оор нээж үзээрэй.', true); return;
  }
  const r = new MediaRecorder(stream), parts = [], key = `${lang}/${id}`;
  let end; const me = live = { id, done: new Promise(ok => { end = ok; }), stop: () => { if (r.state !== 'inactive') r.stop(); } };
  const timer = setTimeout(me.stop, MAX);
  r.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
  r.onstop = async () => {
    clearTimeout(timer); stream.getTracks().forEach(t => t.stop()); session('playback'); if (live === me) live = null;
    try {
      const wav = await toWav(await new Blob(parts, { type: r.mimeType }).arrayBuffer());
      if (wav) { await local.set(key, wav); have.add(key); play(key); } else say('Дуу сонсогдсонгүй. Арай ойроос, чанга хэлээд дахин бичээрэй.', true);
    } catch { say('Бичлэгийг хадгалж чадсангүй. Дахин оролдоорой.', true); }
    end(); draw();
  };
  r.start(); draw();
}
const stopPlay = () => player.pause();
async function play(key) {
  session('playback'); const data = await local.get(key); if (!data) return;
  if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(new Blob([data], { type: 'audio/wav' })); player.src = url; player.currentTime = 0; ready = true;
  try { await player.play(); } catch (e) { if (e.name !== 'AbortError') say('Бичлэг хадгалагдлаа. «Сонсох» товчийг дарж сонсоорой.'); }
}

function draw() {
  for (const k of ['quiz', 'riddle', 'abc', 'read', 'read2', 'num']) $(k + 'Note').hidden = set !== k;
  const solo = MN_ONLY.includes(set); $('langs').hidden = solo;
  $('list').replaceChildren(...SETS[set].map(([id, mn, en, season]) => {
    const key = `${lang}/${id}`, li = document.createElement('li'), p = document.createElement('p'), row = Object.assign(document.createElement('div'), { className: 'row' }), on = live?.id === id, has = have.has(key);
    p.textContent = `${season ? '❄️ ' : ''}${lang === 'en' ? en : mn}`; p.lang = lang;
    const b = (text, fn, cls = '') => { const q = Object.assign(document.createElement('button'), { textContent: text, className: cls, onclick: fn }); row.append(q); };
    b(on ? 'Болсон' : has ? 'Дахин бичих' : 'Бичих', () => record(id), 'rec');
    if (has && !on) { b('Сонсох', () => { unlock(); play(key); }); b('Устгах', async () => { await local.del(key); have.delete(key); draw(); }); }
    li.className = `${on ? 'on ' : ''}${has ? 'has' : ''}`; li.dataset.id = id; li.append(p, row); return li;
  }));
  const n = l => SETS[set].filter(q => have.has(`${l}/${q[0]}`)).length;
  $('count').textContent = `Монгол ${n('mn')}/${SETS[set].length}${solo ? '' : `, English ${n('en')}/${SETS[set].length}`}`; $('export').disabled = !n(lang); $('export').textContent = lang === 'en' ? 'English файл авах' : 'Монгол файл авах';
  for (const t of document.querySelectorAll('.tabs button')) { t.setAttribute('aria-pressed', t.dataset.lang ? t.dataset.lang === lang : t.dataset.set === set); t.disabled = !!live; }
}
for (const t of document.querySelectorAll('.tabs')) t.onclick = e => { const d = e.target.dataset; if (live || !(d.lang || d.set)) return; lang = d.lang ?? lang; set = d.set ?? set; if (MN_ONLY.includes(set)) lang = 'mn'; draw(); };

// Бүх бичлэгийг нэг zip файл болгоно (шахалтгүй)
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc = d => { let c = -1; for (const b of d) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0; };
function zip(files) {
  const out = [], dir = []; let at = 0;
  for (const [name, buf] of files) {
    const d = new Uint8Array(buf), nm = new TextEncoder().encode(name), h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46)), sum = crc(d);
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(12, 33, true); h.setUint32(14, sum, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, nm.length, true);
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(14, 33, true); c.setUint32(16, sum, true); c.setUint32(20, d.length, true); c.setUint32(24, d.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, at, true);
    out.push(h, nm, d); dir.push(c, nm); at += 30 + nm.length + d.length;
  }
  const size = dir.reduce((n, q) => n + q.byteLength, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
  return new Blob([...out, ...dir, e], { type: 'application/zip' });
}
$('export').onclick = async () => {
  const files = await Promise.all(SETS[set].map(q => `${lang}/${q[0]}`).filter(k => have.has(k)).map(async k => [k.replace('/', '_') + '.wav', await local.get(k)]));
  const file = new File([zip(files)], `margad-voice-${lang}${set === 'margad' ? '' : `-${set}`}.zip`, { type: 'application/zip' });
  try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  say(`${file.name} файл татагдлаа.`);
};
if (SETS[location.hash.slice(1)]) set = location.hash.slice(1);
have = new Set(await local.keys().catch(() => { say('Энэ хөтөч бичлэг хадгалахыг зөвшөөрөхгүй байна. Нууц (private) цонх биш, энгийн цонхоор нээгээрэй.', true); return []; }));
draw();
