// Хонь тоолъё: тоолох, нэмэх (хороонд оруулах), хасах (бэлчээрт гаргах). Хүүхэд хонийг өөрөө хөдөлгөж тоог ойлгоно.
import { sheep, svg, ICON } from '../shared/learn/art.js';
import { $, el, say, voice, sound, ding, oops, baa, hint, confetti, friends, topBar, shuffle, store, wait } from '../shared/learn/kit.js';

const app = $('#app'), bar = topBar(), ROUNDS = 5, LEVELS = [5, 10, 20], rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
let level = LEVELS.includes(store.get('too.level', 5)) ? store.get('too.level', 5) : 5, run = 0, land, flock = [], slots = [], cap = 5;
const scene = () => { run++; voice.stop(); hint(null); app.replaceChildren(); flock = []; slots = []; scrollTo(0, 0); return run; };
const go = (html, fn) => { const b = el('button', 'go', html); b.onclick = fn; return b; };
const white = svg(sheep()), brown = svg(sheep('#d9a878', '#5b3a22'));

function home() {
  scene(); bar.setBack(null); bar.mid.innerHTML = ''; const box = el('div', 'menu', '<h1>Хонь тоолъё</h1>'), modes = el('div', 'modes'), lv = el('div', 'lv');
  for (const [k, name, art] of [['count', 'Тоолох', white + white + white], ['add', 'Нэмэх', white + white + brown.replace('class="art ', 'class="art in ')], ['sub', 'Хасах', white + white + white.replace('class="art ', 'class="art out ')]]) { const b = el('button', '', `<span class="mini">${art}</span>${name}`); b.dataset.mode = k; b.onclick = () => play(k); modes.append(b); }
  for (const n of LEVELS) { const b = el('button', '', n); b.setAttribute('aria-pressed', n === level); b.setAttribute('aria-label', `${n} хүртэл`); b.onclick = () => { level = n; store.set('too.level', n); ding(LEVELS.indexOf(n) * 2); say(`n${n}`); for (const q of lv.children) q.setAttribute('aria-pressed', q === b); }; lv.append(b); }
  box.append(modes, lv, el('div', '', friends()).firstChild); app.append(box);
}
/** Нэг тойргийн тоонууд: n тоолох, эсвэл a ба b. */
function make(mode, seen) {
  for (;;) {
    let q; const lo = { 5: 1, 10: 4, 20: 11 }[level];
    if (mode === 'count') q = { a: rnd(lo, level), b: 0 };
    else if (mode === 'add') { const sum = rnd(Math.max(2, lo), level), b = rnd(1, Math.min(level === 5 ? 3 : 5, sum - 1)); q = { a: sum - b, b }; } else { const a = rnd(Math.max(2, lo), level); q = { a, b: rnd(1, Math.min(level === 5 ? 3 : 5, a - 1)) }; }
    const k = `${q.a}/${q.b}`; if (!seen.has(k) || seen.size > 3 && level === 5) { seen.add(k); return q; }
  }
}
/** Хонины байрлал: хороонд тавтаар эгнэж зогсоно, ингэснээр тоо нүдэнд харагдана. */
function layout() {
  if (!land?.isConnected) return; const W = land.clientWidth, H = land.clientHeight, tall = matchMedia('(orientation: portrait)').matches;
  const area = { fold: tall ? [18, H * 0.43 + 20, W - 36, H * 0.57 - 38] : [18, 18, W * 0.58 - 36, H - 36], grass: tall ? [8, 10, W - 16, H * 0.39 - 16] : [W * 0.61 + 8, 10, W * 0.39 - 16, H - 20] };
  const put = (e, where, i, n) => {
    const [x, y, w, h] = area[where]; let cols = 5; if (where === 'grass') { let best = 0; for (let c = 1; c <= n; c++) { const s = Math.min(w / c, h / Math.ceil(n / c)); if (s > best) { best = s; cols = c; } } }
    const rows = Math.ceil(n / cols), s = Math.min(w / cols, h / rows, where === 'grass' ? 150 : 170), ox = x + (w - s * cols) / 2, oy = y + (h - s * rows) / 2;
    e.style.width = e.style.height = s + 'px'; e.style.transform = `translate(${ox + (i % cols) * s}px,${oy + Math.floor(i / cols) * s}px)`;
  };
  for (const s of flock) put(s.e, s.at, s.i, s.at === 'fold' ? cap : s.n); slots.forEach((e, i) => put(e, 'grass', i, slots.length));
}
addEventListener('resize', layout);
const tag = (s, n) => { s.e.querySelector('b')?.remove(); if (n != null) s.e.append(el('b', '', n)); };
function move(s, at, i, n) { s.at = at; s.i = i; s.n = n; s.e.classList.add('go'); layout(); setTimeout(() => s.e.classList.remove('go'), 720); }

async function play(mode) {
  // Тооны дууг урьдчилж ачаална: хонинд хүрэхэд шууд сонсогдоно
  if (sound.ctx) for (let i = 0; i <= level; i++) voice.load(`n${i}`).catch(() => {});
  const seen = new Set();
  for (let round = 0; round < ROUNDS; round++) { bar.setBack(home); if (!await turn(mode, make(mode, seen), round)) return; }
  const me = scene(), box = el('div', 'menu', friends()); bar.steps(ROUNDS, ROUNDS); const again = go(ICON.again, () => play(mode)); again.setAttribute('aria-label', 'Дахин тоглох'); box.firstChild.style.height = 'min(40vh,58vw)'; box.append(again); app.append(box); confetti(80); sound.trick(); await say('yay', 1500); if (me === run) hint(again, 2500);
}
/** Нэг даалгавар. Дэлгэц солигдвол false буцаана. */
async function turn(mode, { a, b }, round) {
  const me = scene(), total = mode === 'add' ? a + b : a, answer = mode === 'sub' ? a - b : total, move1 = mode === 'count' ? a : b; bar.steps(ROUNDS, round);
  cap = Math.ceil(Math.max(total, 5) / 5) * 5; const box = el('div', 'play'), ask = el('div', 'ask'); land = el('div', 'land', '<div class="grass"></div><div class="fold"><span class="gate"></span></div>'); box.append(land, ask); app.append(box);
  if (mode !== 'count') ask.append(el('div', 'sum big', `<span>${a}</span><i>${mode === 'add' ? '+' : '−'}</i><span>${b}</span><i>=</i><span class="q">?</span>`));
  if (mode === 'sub') for (let i = 0; i < b; i++) { const e = el('div', 'slot'); land.append(e); slots.push(e); }
  for (let i = 0; i < total; i++) { const out = mode === 'count' || (mode === 'add' && i >= a), e = el('button', 'sheep', mode === 'add' && i >= a ? brown : white); e.setAttribute('aria-label', 'Хонь'); land.append(e); const k = mode === 'add' ? i - a : i; flock.push({ e, at: out ? 'grass' : 'fold', i: out ? k : i, n: move1 }); }
  land.classList.add('still'); layout(); requestAnimationFrame(() => requestAnimationFrame(() => land.classList.remove('still'))); let n = 0, ok; const ready = new Promise(r => { ok = r; }), from = mode === 'sub' ? 'fold' : 'grass', waiting = () => flock.find(s => s.at === from && !s.moved)?.e;
  for (const s of flock) s.e.onclick = () => {
    if (n >= move1 || s.moved || s.at !== from) { s.e.classList.remove('hop'); void s.e.offsetWidth; s.e.classList.add('hop'); baa(); return; }
    s.moved = true; n++; const num = n; if (mode === 'sub') move(s, 'grass', num - 1, b); else move(s, 'fold', mode === 'add' ? a + num - 1 : num - 1);
    tag(s, num); ding(num - 1); say(`n${num}`); hint(waiting, 4000); if (n === move1) { hint(null); ok(); }
  };
  say({ count: 'm_count', add: 'm_add', sub: 'm_sub' }[mode]); hint(waiting, 1800);
  await ready; await wait(1300); if (me !== run) return false;
  // Одоо хэд болсныг асууна
  flock.forEach(s => tag(s)); say(mode === 'sub' ? 'm_left' : 'm_many');
  const near = shuffle([-2, -1, 1, 2, 3].map(d => answer + d).filter(v => v >= 0 && v <= Math.max(level, answer))).slice(0, 2), pick = el('div', 'pick'); let busy = false, right, tally = 0; const solved = new Promise(r => { right = r; });
  for (const v of [answer, ...near].sort((x, y) => x - y)) {
    const btn = el('button', '', v); btn.dataset.n = v; pick.append(btn);
    btn.onclick = async () => {
      if (busy || btn.classList.contains('off')) return; hint(null); const mine = ++tally, live = () => me === run && mine === tally;   // дахин тоолж байхад ч хариулж болно
      if (v !== answer) { btn.classList.add('no', 'off'); oops(); await say('m_again', 700); if (live()) await recount(live); if (live()) { hint(() => pick.querySelector(`[data-n="${answer}"]`), 3500); } return; }
      busy = true; btn.classList.add('yes'); const q = ask.querySelector('.q'); if (q) q.textContent = v; flock.filter(s => s.at === 'fold').forEach((s, i) => setTimeout(() => s.e.classList.add('hop'), i * 45)); baa(); sound.trick(); confetti(26); await say(`n${v}`, 500); if (me === run) { await say('right', 1100); right(); }
    };
  }
  ask.append(pick); await solved; return me === run;
}
/** Хороон дахь хонийг нэг нэгээр нь хамт тоолно. */
async function recount(live) { const list = flock.filter(s => s.at === 'fold').sort((x, y) => x.i - y.i); for (let i = 0; i < list.length; i++) { if (!live()) return; tag(list[i], i + 1); list[i].e.classList.remove('hop'); void list[i].e.offsetWidth; list[i].e.classList.add('hop'); ding(i); await Promise.race([say(`n${i + 1}`, 430), wait(1000)]); } }
home();
