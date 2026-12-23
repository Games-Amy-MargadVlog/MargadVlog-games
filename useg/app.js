// Цагаан толгой: сонсох, будах, олох. 4-6 настанд, унших шаардлагагүй.
import { LETTERS, letterId } from '../shared/learn/words.js';
import { pic, sheep, svg, ICON } from '../shared/learn/art.js';
import { $, el, say, voice, sound, ding, oops, baa, hint, confetti, friends, topBar, shuffle, store, wait } from '../shared/learn/kit.js';

const app = $('#app'), bar = topBar(), COLORS = ['#d8432b', '#2369b8', '#1d7a63', '#7a4fa3', '#c2571a'], done = new Set(store.get('useg.done', []));
// Адилхан харагддаг үсгийг хамт асуухгүй
const ALIKE = ['оө', 'уү', 'ийы', 'еёэ', 'ъыь', 'шщц', 'вэз', 'гпт', 'нп', 'лд', 'жх', 'ую'];
let run = 0;   // дэлгэц солигдоход хуучин хүлээлтийг зогсооно
const scene = (steps, i) => { run++; voice.stop(); hint(null); app.replaceChildren(); scrollTo(0, 0); if (steps) bar.steps(steps, i); else bar.mid.innerHTML = ''; return run; };
const up = l => l.toUpperCase(), color = i => `--c:${COLORS[i % COLORS.length]}`;
const go = (html, fn) => { const b = el('button', 'go', html); b.onclick = fn; return b; };

function home() {
  scene(); bar.setBack(null);
  const next = LETTERS.findIndex((_, i) => !done.has(i)), top = el('div', 'top', friends()), side = el('div', '', '<h1>Цагаан толгой</h1>');
  side.append(go((done.size && next >= 0 ? up(LETTERS[next][0]) : 'Эхлэх') + ICON.next, () => listen(Math.max(0, next)))); top.append(side);
  const tiles = el('div', 'tiles');
  LETTERS.forEach(([l, w, p], i) => { const b = el('button', done.has(i) ? 'did' : i === next ? 'now' : '', up(l) + (done.has(i) ? pic(p) : '')); b.style = color(i); b.setAttribute('aria-label', `${up(l)}, ${w}`); b.onclick = () => listen(i); tiles.append(b); });
  app.append(top, tiles);
}
/** 1. Үсгээ хараад сонсоно. Зураг, үсэг дээр дарвал дахин хэлнэ. */
function listen(i) {
  const me = scene(3, 0), [l, w, p] = LETTERS[i], box = el('div', 'learn'), card = el('div', 'card'); bar.setBack(home); box.style = color(i);
  const big = el('button', 'pics pair big', `${up(l)}<small>${l}</small>`), show = el('button', 'pics', `${pic(p)}<span class="word">${[...w].map(c => (c === l ? `<b>${c}</b>` : c)).join('')}</span>`);
  big.style.display = 'block'; big.setAttribute('aria-label', up(l)); let ok;
  const speak = async () => { show.classList.remove('jump'); void show.offsetWidth; show.classList.add('jump'); ding(i % 5); ok = await say(letterId(i), 900); if (me === run) hint(next, 1200); };
  big.onclick = show.onclick = speak; const next = go(ICON.next, () => trace(i)); next.setAttribute('aria-label', 'Цааш');
  card.append(big, show); box.append(card, next); app.append(box); speak();
}
/** 2. Хуруугаараа үсгийг будна. Зураас нь яг таарах албагүй, үсгийн дотор л өнгө үлдэнэ. */
async function trace(i) {
  const me = scene(3, 1), [l] = LETTERS[i], box = el('div', 'learn'), pad = el('div', 'trace'), N = 600, mk = () => Object.assign(document.createElement('canvas'), { width: N, height: N });
  bar.setBack(() => listen(i)); box.style = color(i); const cv = mk(), c = cv.getContext('2d'), mask = mk(), m = mask.getContext('2d'), ink = mk(), k = ink.getContext('2d');
  cv.setAttribute('aria-label', `${up(l)} үсгийг хуруугаараа буд`); pad.append(cv); const skip = go(ICON.next, () => find(i)); skip.setAttribute('aria-label', 'Цааш'); box.append(pad, skip); app.append(box);
  await document.fonts.load('700 100px Rubik', up(l)).catch(() => {}); if (me !== run) return;
  m.font = '700 100px Rubik, sans-serif'; const q = m.measureText(up(l)), W = q.actualBoundingBoxLeft + q.actualBoundingBoxRight, H = q.actualBoundingBoxAscent + q.actualBoundingBoxDescent, f = Math.min(470 / W, 470 / H);
  m.font = `700 ${100 * f}px Rubik, sans-serif`; m.lineJoin = 'round'; m.lineWidth = 16; const x = N / 2 + (q.actualBoundingBoxLeft - q.actualBoundingBoxRight) / 2 * f, y = N / 2 + (q.actualBoundingBoxAscent - q.actualBoundingBoxDescent) / 2 * f; m.fillText(up(l), x, y); m.strokeText(up(l), x, y);
  const px = m.getImageData(0, 0, N, N).data, S = 12, need = new Set(); for (let a = S / 2; a < N; a += S) for (let b = S / 2; b < N; b += S) if (px[(b * N + a) * 4 + 3] > 120) need.add(b * N + a);
  const all = need.size; let last = null, beat = 0, over = false;
  const paint = () => {
    c.clearRect(0, 0, N, N); c.save(); c.drawImage(mask, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = '#d5dbe8'; c.fillRect(0, 0, N, N); c.restore();
    k.save(); k.globalCompositeOperation = 'destination-in'; k.drawImage(mask, 0, 0); k.restore(); c.drawImage(ink, 0, 0);
  };
  const to = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * N, (e.clientY - r.top) / r.height * N]; };
  const rub = e => {
    if (!last || over) return; const p = to(e), d = Math.hypot(p[0] - last[0], p[1] - last[1]); k.strokeStyle = COLORS[i % COLORS.length]; k.lineWidth = 96; k.lineCap = 'round'; k.beginPath(); k.moveTo(...last); k.lineTo(p[0], p[1] + 0.1); k.stroke();
    for (let t = 0; t <= d; t += 12) { const a = last[0] + (p[0] - last[0]) * (d ? t / d : 0), b = last[1] + (p[1] - last[1]) * (d ? t / d : 0); for (const v of need) if (Math.hypot(v % N - a, Math.floor(v / N) - b) < 48) need.delete(v); }
    last = p; const part = 1 - need.size / all; if (Math.floor(part * 8) > beat) { beat = Math.floor(part * 8); ding(beat); } if (part > 0.9) finish(); paint();
  };
  async function finish() { over = true; hint(null); k.fillStyle = COLORS[i % COLORS.length]; k.fillRect(0, 0, N, N); paint(); pad.classList.add('jump'); sound.trick(); await say(letterId(i), 1300); if (me === run) find(i); }
  cv.onpointerdown = e => { hint(null); cv.setPointerCapture(e.pointerId); last = to(e); rub(e); }; cv.onpointermove = rub; cv.onpointerup = cv.onpointercancel = () => { last = null; if (!over) hint(cv, 5000, 'rub'); };
  paint(); say('a_trace'); hint(cv, 1000, 'rub');
}
/** 3. Зургаан хониноос энэ үсэгтэй гурвыг олно. */
function find(i) {
  const me = scene(3, 2), [l] = LETTERS[i], box = el('div', 'learn'), field = el('div', 'field'), bad = new Set([l, ...ALIKE.filter(g => g.includes(l)).join('')]);
  bar.setBack(() => trace(i)); box.style = color(i); const others = shuffle(LETTERS.map(q => q[0]).filter(q => !bad.has(q))).slice(0, 3); let left = 3;
  const list = shuffle([up(l), l, up(l), ...others.map((q, n) => (n % 2 ? q : up(q)))]);
  const show = () => [...field.children].find(b => b.dataset.ok && !b.classList.contains('ok'));
  for (const t of list) {
    const b = el('button', '', `${svg(sheep())}<b>${t}</b>`), yes = t.toLowerCase() === l; b.setAttribute('aria-label', t); if (yes) b.dataset.ok = 1; field.append(b);
    b.onclick = async () => {
      if (!left || b.classList.contains('ok') || b.classList.contains('off')) return;
      if (!yes) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no', 'off'); oops(); hint(show, 1500); return; }
      b.classList.add('ok', 'jump'); left--; ding(3 - left); baa(); if (left) { hint(show, 5000); return; } hint(null); await wait(900); if (me === run) party(i);
    };
  }
  box.append(field, el('div', 'target big', `${up(l)} ${l}`)); app.append(box); say('a_find'); hint(show, 5000);
}
async function party(i) {
  const me = scene(3, 3), box = el('div', 'party'); bar.setBack(home); done.add(i); store.set('useg.done', [...done]); box.style = color(i);
  const next = go(ICON.next, () => (i + 1 < LETTERS.length ? listen(i + 1) : home())); next.setAttribute('aria-label', 'Дараагийн үсэг');
  box.append(el('div', 'got big', up(LETTERS[i][0])), el('div', '', friends()).firstChild, next); app.append(box); confetti(); sound.trick();
  await say('right', 900); if (me === run) await say('a_done'); if (me === run) hint(next, 1500);
}
home();
