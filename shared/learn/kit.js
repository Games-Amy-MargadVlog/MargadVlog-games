// Хичээлүүдийн дундын хэсэг: дуу, зааварчлагч хуруу, баярын цаас, дээд мөр.
import { Sound } from '../../snowboard/js/audio.js';
import { Voice } from '../../margad/voice.js';
import { ICON, finger, margad, mimi } from './art.js';

export const $ = s => document.querySelector(s), wait = ms => new Promise(r => setTimeout(r, ms));
export const el = (tag, cls = '', html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
export const shuffle = a => { a = [...a]; for (let i = a.length; i-- > 1;) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* хадгалах боломжгүй */ } } };
export const sound = new Sound(); sound.muted = store.get('learn.muted', false);
export const voice = new Voice(sound, 'mn');
addEventListener('pointerdown', () => sound.start(), true); addEventListener('keydown', () => sound.start(), true);
/** Хэлж дуустал хүлээнэ. Бичлэг байхгүй бол бага зэрэг хүлээгээд үргэлжилнэ. */
export async function say(id, min = 350) { const ok = await voice.say(id).catch(() => false); await wait(ok ? Math.max(min, voice.until - performance.now()) : min); return ok; }
const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
export const ding = (i = 0) => { const f = SCALE[i % SCALE.length] * (i >= 9 ? 1.12 : 1); sound.tone(f, f, 0.4, 0.13, 'triangle'); };
export const oops = () => sound.tone(330, 260, 0.2, 0.08, 'sine');
export const baa = () => { sound.tone(430, 380, 0.12, 0.05, 'sawtooth'); sound.tone(400, 330, 0.22, 0.045, 'sawtooth', 0.11); };

/** Дээд мөр: гэр (буцах), дуу. onHome null бол тоглоомын жагсаалт руу буцна. */
export function topBar(onHome) {
  const bar = el('header', 'bar'), home = el('button', 'round', ICON.home), mute = el('button', 'round'); let back = null;
  const draw = () => { mute.innerHTML = sound.muted ? ICON.mute : ICON.hear; mute.setAttribute('aria-label', sound.muted ? 'Дуу нээх' : 'Дуу хаах'); home.setAttribute('aria-label', back ? 'Буцах' : 'Бүх тоглоом'); };
  mute.onclick = () => { sound.setMuted(!sound.muted); if (sound.muted) voice.stop(); store.set('learn.muted', sound.muted); draw(); };
  home.onclick = () => { voice.stop(); if (back) back(); else location.href = '../'; };
  const mid = el('div', 'steps'); bar.append(home, mid, mute); document.body.prepend(bar); draw();
  return { mid, setBack(f) { back = f; draw(); }, steps(n, i) { mid.innerHTML = Array.from({ length: n }, (_, k) => `<i class="${k < i ? 'on' : k === i ? 'now' : ''}"></i>`).join(''); } };
}

// Юу хийхийг харуулах хуруу: хэсэг хугацаанд хөдөлгөөнгүй бол гарч ирнэ
const hand = el('div', 'finger', finger); hand.hidden = true; document.body.append(hand);
let hintTimer;
export function hint(target, delay = 2500, kind = 'tap') {
  clearTimeout(hintTimer); hand.hidden = true; if (!target) return;
  hintTimer = setTimeout(() => { const t = typeof target === 'function' ? target() : target; if (!t?.isConnected) return; const r = t.getBoundingClientRect(); hand.className = `finger ${kind}`; hand.style.left = r.left + r.width / 2 + 'px'; hand.style.top = r.top + r.height * (kind === 'tap' ? 0.55 : 0.35) + 'px'; hand.hidden = false; }, delay);
}
export function confetti(n = 46) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = el('div', 'bits'); for (let i = 0; i < n; i++) { const b = el('i'); b.style.cssText = `left:${Math.random() * 100}%;background:${['#d8432b', '#ffc93d', '#2369b8', '#4ea749', '#f58ab0'][i % 5]};animation-delay:${Math.random() * 0.7}s;--r:${Math.random() * 900 - 450}deg;--x:${Math.random() * 160 - 80}px`; box.append(b); }
  document.body.append(box); setTimeout(() => box.remove(), 3600);
}
export const friends = () => `<div class="friends">${margad()}${mimi()}</div>`;
document.addEventListener('dblclick', e => e.preventDefault());
