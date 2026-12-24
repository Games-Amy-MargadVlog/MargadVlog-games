// Үгийн сүлжээ: 15 түвшин. Нүдийг дарж үгээ сонгоод, үсгүүдээр бөглөнө. Мэдэхгүй бол «Дөхүүлэх» нэг үсэг нээнэ (түвшин бүрд ганц удаа).
import { LEVELS } from './levels.js';
import { PIC, pic, svg, mimi, ICON } from '../shared/learn/art.js';
import { $, el, say, voice, sound, ding, oops, confetti, friends, topBar, shuffle, store, wait } from '../shared/learn/kit.js';

const app = $('#app'), bar = topBar(), COLOR = ['#2369b8', '#d8432b', '#1d7a63', '#c4701a', '#7a4fa3', '#c23a78', '#14523a', '#8a5a2c', '#1f86a8', '#2a3a8c', '#0f6b6b', '#3b2a78', '#a83232', '#6b7a1a', '#1b2447'];
const ABC = 'абвгдеёжзийклмноөпрстуүхцчшыьэюя', EXTRA = [0, 0, 0, 2, 2, 3, 3, 4, 4, 5, 6, 6, 7, 7, 7];   // нэмэлт төөрөгдүүлэх үсэг
const PRAISE = ['Сайн байна!', 'Зөв!', 'Мундаг байна!', 'Гоё байна!'];
let stars = store.get('ugs.stars', {}), run = 0, G = null;
const scene = () => { run++; voice.stop(); app.replaceChildren(); G = null; scrollTo(0, 0); return run; };
const button = (cls, html, fn, label) => { const b = el('button', cls, html); b.onclick = fn; if (label) b.setAttribute('aria-label', label); return b; };
const starRow = n => [1, 2, 3].map(k => (k <= n ? '⭐' : '<i>⭐</i>')).join('');
const open = n => n === 0 || !!stars[n - 1] || !!stars[n];
const ger = (n, lock) => svg(`<rect x="66" y="8" width="8" height="24" rx="2" fill="#1b2447"/><path d="M8 58L48 26L74 26L112 58Z" fill="${COLOR[n]}"/><path d="M44 26H78L72 19H50Z" fill="#ffc93d"/><rect x="12" y="54" width="96" height="54" rx="5" fill="#fffaf0"/><rect x="12" y="62" width="96" height="6" fill="${COLOR[n]}"/><rect x="12" y="92" width="96" height="4" fill="#d9a441"/><rect x="38" y="58" width="44" height="50" rx="5" fill="${COLOR[n]}" stroke="#ffc93d" stroke-width="3"/>`
  + (lock ? '<path d="M52 82V76Q52 67 60 67Q68 67 68 76V82" fill="none" stroke="#fff" stroke-width="5"/><rect x="47" y="81" width="26" height="19" rx="5" fill="#fff"/>' : `<text x="60" y="96" text-anchor="middle" font-family="Montserrat,Rubik,sans-serif" font-weight="800" font-size="${n > 8 ? 29 : 34}" fill="#fff">${n + 1}</text>`));
const bulb = '<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M60 8Q98 10 98 46Q98 64 82 78L80 90H40L38 78Q22 64 22 46Q22 10 60 8Z" fill="#fffaf0" stroke="#1b2447" stroke-width="8" stroke-linejoin="round"/><path d="M42 102H78M50 114H70" stroke="#1b2447" stroke-width="8" stroke-linecap="round"/></svg>';
const arrow = d => `<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M${d > 0 ? '44 20L84 60L44 100' : '76 20L36 60L76 100'}" fill="none" stroke="currentColor" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const erase = '<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M40 24H108V96H40L10 60Z" fill="none" stroke="currentColor" stroke-width="10" stroke-linejoin="round"/><path d="M60 46L88 74M88 46L60 74" stroke="currentColor" stroke-width="10" stroke-linecap="round"/></svg>';

function home() {
  scene(); bar.setBack(null); bar.mid.innerHTML = '';
  const box = el('div', 'menu', '<h1>Үгийн сүлжээ</h1><p>Гэр бүрд нэг сүлжээ. Бөглөөд дараагийн гэрт ороорой!</p>'), camp = el('div', 'camp'), at = LEVELS.findIndex((_, i) => !stars[i]);
  LEVELS.forEach((q, i) => {
    const b = button('', `${ger(i, !open(i))}<span class="st">${stars[i] ? starRow(stars[i]) : ''}</span><span>${q.name}</span>${i === at ? `<span class="guest">${mimi()}</span>` : ''}`, () => play(i), `${i + 1}-р түвшин: ${q.name}${open(i) ? '' : ', түгжээтэй'}`);
    b.disabled = !open(i); camp.append(b);
  });
  box.append(camp); app.append(box);
}

// ---------- Тоглоом ----------
const key = (x, y) => `${x},${y}`;
function play(n) {
  scene(); bar.setBack(home); document.documentElement.style.setProperty('--lv', COLOR[n]);
  const q = LEVELS[n], cells = new Map(), words = q.words.map(([w, clue, x, y, d, art], id) => ({ w, clue, art, id, done: false, helped: false, at: [...w].map((_, i) => key(x + (d ? 0 : i), y + (d ? i : 0))) }));
  const box = el('div', 'play'), rug = el('div', 'rug'), grid = el('div', 'grid'), side = el('div', 'side'); rug.append(grid);
  for (const v of words) v.at.forEach((k, i) => {
    if (cells.has(k)) { cells.get(k).words.push(v); return; }
    const [x, y] = k.split(',').map(Number), b = button('cell', '', () => tap(k)); b.style.gridArea = `${y + 1}/${x + 1}`; grid.append(b); cells.set(k, { b, want: v.w[i], has: '', lock: false, words: [v] });
  });
  G = { n, q, words, cells, rug, grid, side, help: 0, cur: null, busy: false }; box.append(rug, side); app.append(box);
  // Дундаас нь орхисон бол шийдсэн үгсээ буцааж тавина
  const p = store.get('ugs.part', null); if (p?.n === n && Array.isArray(p.done)) { G.help = p.help | 0; G.tip = p.tip; G.word = p.word; for (const v of words) if (p.done.includes(v.w)) settle(v); const c = cells.get(p.tip); if (c) { Object.assign(c, { has: c.want, lock: true, help: true }); (words.find(v => v.w === p.word) ?? {}).helped = true; } }
  fit(); select(words.find(v => !v.done));
}
/** Самбарыг дэлгэцэд багтаана. */
function fit() {
  if (!G) return; const tall = matchMedia('(orientation: portrait)').matches, low = !tall && innerHeight <= 520, W = tall ? app.clientWidth - 26 : (app.clientWidth - 46) * (low ? 0.5 : 0.555), pad = low ? 30 : tall ? 26 : 52;
  const top = $('.bar').offsetHeight, H = innerHeight - top - 26 - (tall ? G.side.offsetHeight + 14 : 0), gap = 3;
  const c = Math.floor(Math.max(20, Math.min(76, (W - pad - gap * (G.q.w - 1)) / G.q.w, (H - pad - gap * (G.q.h - 1)) / G.q.h)));
  G.grid.style.setProperty('--c', c + 'px'); G.grid.style.gridTemplate = `repeat(${G.q.h},${c}px)/repeat(${G.q.w},${c}px)`;
}
addEventListener('resize', fit);
const nextCell = v => v.at.find(k => !G.cells.get(k).has);
function settle(v) { v.done = true; v.at.forEach((k, i) => Object.assign(G.cells.get(k), { has: v.w[i], lock: true })); }
function paint() {
  const next = G.cur && nextCell(G.cur);
  for (const [k, c] of G.cells) {
    c.b.textContent = c.has; c.b.className = `cell${c.words.some(v => v.done) ? ' done' : ''}${!G.cur?.done && G.cur?.at.includes(k) && !c.words.some(v => v.done) ? ' word' : ''}${k === next ? ' next' : ''}${c.help ? ' help' : ''}`;
    c.b.setAttribute('aria-label', c.has || 'Хоосон нүд');
  }
}
function clearTyped() { for (const c of G.cells.values()) if (!c.lock) c.has = ''; }
function select(v) {
  if (!v) return; clearTyped(); G.cur = v; const missing = v.at.map((k, i) => (G.cells.get(k).lock ? '' : v.w[i])).filter(Boolean);
  const extra = shuffle([...ABC].filter(c => !v.w.includes(c) && c !== 'ё' && c !== 'ы')).slice(0, G.n < 10 ? EXTRA[G.n] : Math.max(3, Math.min(EXTRA[G.n], 14 - missing.length)));
  G.tray = v.done ? [] : shuffle([...missing, ...extra]).map(c => ({ c, used: false }));
  draw(); fit(); paint();
}
function draw() {
  const v = G.cur, show = v.art && PIC[v.art] && (G.n < 6 || v.helped || v.done), left = G.words.filter(q => !q.done).length;
  const clue = el('div', `clue${show ? '' : ' plain'}`, `${show ? pic(v.art) : ''}<p>${v.clue}<small>${v.w.length} үсэгтэй</small></p>`); clue.setAttribute('role', 'status');
  const tray = el('div', 'tray'); G.tray.forEach(t => { const b = button(t.used ? 'off' : '', t.c, () => type(t)); b.disabled = t.used; tray.append(b); });
  const acts = el('div', 'acts'), tip = button('tip', `${bulb}Дөхүүлэх <b>${G.help ? 0 : 1}</b>`, tipOff);
  acts.append(button('icon', arrow(-1), () => step(-1), 'Өмнөх үг'), tip, button('icon', erase, back, 'Арилгах'), button('icon', arrow(1), () => step(1), 'Дараагийн үг')); tip.disabled = v.done || G.help > 0;
  G.side.replaceChildren(clue, tray, acts); bar.mid.innerHTML = `<b>${G.words.length - left}/${G.words.length}</b>`;
}
function tap(k) { if (G.busy) return; const o = G.cells.get(k).words, free = o.filter(v => !v.done), list = free.length ? free : o, i = list.indexOf(G.cur); select(list[(i + 1) % list.length]); ding(0); }
function step(d) { if (G.busy) return; const left = G.words.filter(v => !v.done), i = left.indexOf(G.cur); select(left[(i + d + left.length) % left.length]); ding(0); }
function type(t) {
  if (G.busy || !G.cur || t.used) return; const k = nextCell(G.cur); if (!k) return;
  const c = G.cells.get(k); c.has = t.c; c.from = t; t.used = true; ding(G.cur.at.indexOf(k)); draw(); paint(); check();
}
function back() { if (G.busy) return; const k = [...G.cur.at].reverse().find(q => G.cells.get(q).has && !G.cells.get(q).lock); if (!k) return; const c = G.cells.get(k); c.has = ''; if (c.from) c.from.used = false; draw(); paint(); }
/** Дөхүүлэх: дараагийн үсгийг нээж, зураг байвал бас харуулна. Буруу бичсэн үсгийг эхлээд арилгана. */
function tipOff() {
  const v = G.cur; if (G.busy || !v || v.done || G.help) return;
  v.at.forEach((k, i) => { const c = G.cells.get(k); if (!c.lock && c.has && c.has !== v.w[i]) { c.has = ''; if (c.from) c.from.used = false; } });
  const k = nextCell(v), c = G.cells.get(k), t = G.tray.find(q => !q.used && q.c === c.want); if (!k) return;
  Object.assign(c, { has: c.want, lock: true, help: true }); if (t) t.used = true; v.helped = true; G.help++; G.tip = k; G.word = v.w; sound.tone(660, 990, 0.18, 0.1, 'triangle'); draw(); paint(); c.b.classList.add('pop'); part(); check();
}
const part = () => store.set('ugs.part', { n: G.n, help: G.help, tip: G.tip, word: G.word, done: G.words.filter(v => v.done).map(v => v.w) });
async function check() {
  const v = G.cur, me = run; if (nextCell(v)) return; G.busy = true;
  const wrong = v.at.filter((k, i) => G.cells.get(k).has !== v.w[i]);
  if (wrong.length) {   // зөв байрласан үсэг үлдэнэ, буруу нь буцна
    oops(); for (const k of wrong) G.cells.get(k).b.classList.add('bad'); await wait(520); if (me !== run) return;
    for (const k of wrong) { const c = G.cells.get(k); c.has = ''; if (c.from) c.from.used = false; } G.busy = false; draw(); paint(); return;
  }
  settle(v); for (const q of G.words) if (!q.done && !nextCell(q) && q.at.every((k, i) => G.cells.get(k).has === q.w[i])) settle(q);
  part(); draw(); paint(); v.at.forEach((k, i) => setTimeout(() => { if (me !== run) return; ding(i); G.cells.get(k).b.classList.add('pop'); }, i * 70));
  await wait(v.w.length * 70 + 150); if (me !== run) return; praise(); await wait(450); if (me !== run) return;
  G.busy = false; const left = G.words.filter(q => !q.done); if (!left.length) { finish(); return; }
  select(left.find(q => q.at.some(k => v.at.includes(k))) ?? left[0]);
}
/** Үг бүрд магтаал гарна. Таасан үгийг өөрийг нь хэлэхгүй, Маргад гурван үг тутамд нэг магтана. */
function praise() {
  const n = G.words.filter(v => v.done).length, b = el('div', 'praise', PRAISE[n % PRAISE.length]); b.setAttribute('role', 'status'); G.rug.append(b); setTimeout(() => b.remove(), 1300);
  if (n % 3 === 0 && n < G.words.length) voice.say(n % 2 ? 'right' : 'yay').catch(() => {});
}
function finish() {
  const { n, help, words } = G, got = help ? 2 : 3, last = n === LEVELS.length - 1; stars[n] = Math.max(stars[n] ?? 0, got); store.set('ugs.stars', stars); store.set('ugs.part', null);
  scene(); const box = el('div', 'win', `<div class="stars" role="img" aria-label="${got} од">${starRow(got)}</div><h1>${last ? 'Бүх сүлжээг бөглөлөө!' : 'Мундаг байна!'}</h1><ul>${words.map(v => `<li>${v.w[0].toUpperCase() + v.w.slice(1)}</li>`).join('')}</ul>${friends()}`), row = el('div', 'row');
  row.append(button('go again', `${ICON.again}Дахин`, () => play(n)), button('go', last ? 'Бүх түвшин' : `${n + 2}-р түвшин`, () => (last ? home() : play(n + 1)))); box.append(row); app.append(box);
  bar.mid.innerHTML = ''; sound.trick(); confetti(last ? 120 : 60); say('right');
}
// Компьютерын гар
addEventListener('keydown', e => {
  if (!G || e.ctrlKey || e.metaKey || e.altKey) return; const c = e.key.toLowerCase();
  if (e.key === 'Backspace') { e.preventDefault(); back(); return; }
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { step(e.key === 'ArrowRight' ? 1 : -1); return; }
  const t = G.tray?.find(q => !q.used && q.c === c); if (t) type(t);
});
home();
