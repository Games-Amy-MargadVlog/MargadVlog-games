// Цагаан толгой. 1: үсэг (сонсох, будах, олох). 2: битүү, задгай үе. 3-5: гурваас таван үсэгтэй үг бүтээж унших.
// 2-5-р түвшин 35 үсгээ дууссаны (эсвэл үзсэн гэж дарсны) дараа нээгдэнэ. Удаа бүр 10 үг санамсаргүй гарна.
import { LETTERS, letterId, PAIRS, WORDS, flip, sylId, wordId } from '../shared/learn/words.js';
import { pic, sheep, svg, ICON } from '../shared/learn/art.js';
import { $, el, say, voice, sound, ding, oops, baa, hint, confetti, friends, topBar, shuffle, store, wait } from '../shared/learn/kit.js';

const app = $('#app'), bar = topBar(), COLORS = ['#d8432b', '#2369b8', '#1d7a63', '#7a4fa3', '#c2571a'], done = new Set(store.get('useg.done', [])), read = { 2: new Set(store.get('useg.r2', [])), 3: new Set(store.get('useg.r3', [])), 4: new Set(store.get('useg.r4', [])), 5: new Set(store.get('useg.r5', [])) };
const LV = [1, 2, 3, 4, 5], TEN = 10, pool = lv => (lv === 2 ? PAIRS : WORDS[lv]);
const known = () => store.get('useg.all', false) || done.size >= LETTERS.length || LV.slice(1).some(k => read[k].size);
let level = known() && LV.includes(store.get('useg.level', 1)) ? store.get('useg.level', 1) : 1;
/** Энэ удаагийн 10 үг: { list, did }. Хараахан уншаагүй үгсээс эхэлж сонгоно. */
const rounds = {};
function deal(lv) {
  const all = pool(lv).map((_, i) => i), last = rounds[lv]?.list ?? [], rank = i => (read[lv].has(i) ? 1 : 0) + (last.includes(i) ? 2 : 0);
  rounds[lv] = { list: shuffle(all).sort((a, b) => rank(a) - rank(b)).slice(0, TEN), did: [] }; shuffleIn(rounds[lv].list); keep(lv); return rounds[lv];
}
const shuffleIn = a => a.splice(0, a.length, ...shuffle([...a])), keep = lv => store.set(`useg.now${lv}`, rounds[lv]);
function round(lv) {
  const q = rounds[lv] ??= store.get(`useg.now${lv}`, null);
  return q?.list?.length === TEN && q.list.every(i => pool(lv)[i]) ? q : deal(lv);
}
// Адилхан харагддаг үсгийг хамт асуухгүй
const ALIKE = ['оө', 'уү', 'ийы', 'еёэ', 'ъыь', 'шщц', 'вэз', 'гпт', 'нп', 'лд', 'жх', 'ую'];
let run = 0;   // дэлгэц солигдоход хуучин хүлээлтийг зогсооно
const scene = (steps, i) => { run++; voice.stop(); hint(null); app.replaceChildren(); scrollTo(0, 0); if (steps) bar.steps(steps, i); else bar.mid.innerHTML = ''; return run; };
const up = l => l.toUpperCase(), color = i => `--c:${COLORS[i % COLORS.length]}`;
const go = (html, fn) => { const b = el('button', 'go', html); b.onclick = fn; return b; };

/** Түвшин сонгох товчнууд. Жишээ үгээр нь ялгана. */
function levels() {
  const row = el('div', 'lv'), open = known();
  ['А', 'ах', 'гэр', 'хонь', 'нохой'].forEach((t, k) => {
    const shut = k > 0 && !open, b = el('button', shut ? 'shut' : '', shut ? `<i>${k + 1}</i>${LOCK}` : `<i>${k + 1}</i>${t}`); b.setAttribute('aria-pressed', k + 1 === level); b.setAttribute('aria-label', `${k + 1}-р түвшин${shut ? ', түгжээтэй' : ''}`);
    b.onclick = () => { if (shut) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); oops(); const w = $('.knew'); w.scrollIntoView({ block: 'nearest' }); hint(w, 200); return; } level = k + 1; store.set('useg.level', level); ding(k * 2); home(); };
    row.append(b);
  }); return row;
}
const LOCK = svg('<path d="M38 56V40a22 22 0 0 1 44 0v16" fill="none" stroke="currentColor" stroke-width="11"/><rect x="24" y="54" width="72" height="52" rx="12" fill="currentColor"/>');
/** 2-5-р түвшний нүүр: энэ удаагийн 10 үг. */
function readHome() {
  scene(); bar.setBack(null); const all = pool(level), q = round(level), next = q.list.find(i => !q.did.includes(i)), open = i => (level === 2 ? join(i) : build(level, i)), plain = i => all[i][0].replaceAll('-', '');
  const top = el('div', 'top', friends()), side = el('div', '', '<h1>Цагаан толгой</h1>'); side.append(go((q.did.length ? plain(next) : 'Эхлэх') + ICON.next, () => open(next)));
  const more = el('button', 'more', `${ICON.again}Өөр 10 ${level === 2 ? 'үе' : 'үг'}`); more.onclick = () => { deal(level); ding(3); home(); }; side.append(more); top.append(side);
  const tiles = el('div', 'tiles words'); q.list.forEach((i, n) => { const did = q.did.includes(i), t = plain(i), b = el('button', did ? 'did' : i === next ? 'now' : '', level === 2 ? `${t}<br>${flip(t)}` : t); if (did) b.insertAdjacentHTML('beforeend', pic(all[i][1])); b.style = color(n); b.setAttribute('aria-label', t); b.onclick = () => open(i); tiles.append(b); });
  app.append(top, levels(), tiles, el('p', 'count', `Уншсан: ${read[level].size}/${all.length}`));
}
function home() {
  if (level > 1) { readHome(); return; }
  scene(); bar.setBack(null);
  const next = LETTERS.findIndex((_, i) => !done.has(i)), top = el('div', 'top', friends()), side = el('div', '', '<h1>Цагаан толгой</h1>');
  side.append(go((done.size && next >= 0 ? up(LETTERS[next][0]) : 'Эхлэх') + ICON.next, () => listen(Math.max(0, next)))); top.append(side);
  // Үсгээ аль хэдийн үзсэн хүүхэд шууд уншихаас эхэлнэ
  if (!known()) { const knew = el('button', 'more knew', '35 үсгээ үзсэн'); knew.onclick = () => { store.set('useg.all', true); level = 2; store.set('useg.level', 2); confetti(); sound.trick(); home(); }; side.append(knew); }
  const tiles = el('div', 'tiles');
  LETTERS.forEach(([l, w, p], i) => { const b = el('button', done.has(i) ? 'did' : i === next ? 'now' : '', up(l) + (done.has(i) ? pic(p) : '')); b.style = color(i); b.setAttribute('aria-label', `${up(l)}, ${w}`); b.onclick = () => listen(i); tiles.append(b); });
  app.append(top, levels(), tiles);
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
  await document.fonts.load('800 100px Montserrat', up(l)).catch(() => {}); if (me !== run) return;
  m.font = '800 100px Montserrat, Rubik, sans-serif'; const q = m.measureText(up(l)), W = q.actualBoundingBoxLeft + q.actualBoundingBoxRight, H = q.actualBoundingBoxAscent + q.actualBoundingBoxDescent, f = Math.min(470 / W, 470 / H);
  m.font = `800 ${100 * f}px Montserrat, Rubik, sans-serif`; m.lineJoin = 'round'; m.lineWidth = 16; const x = N / 2 + (q.actualBoundingBoxLeft - q.actualBoundingBoxRight) / 2 * f, y = N / 2 + (q.actualBoundingBoxAscent - q.actualBoundingBoxDescent) / 2 * f; m.fillText(up(l), x, y); m.strokeText(up(l), x, y);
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
      b.classList.add('ok', 'jump'); left--; ding(3 - left); baa(); if (left) { hint(show, 5000); return; } hint(null); await wait(900); if (me === run) { done.add(i); store.set('useg.done', [...done]); party(up(l), color(i), () => (i + 1 < LETTERS.length ? listen(i + 1) : (store.set('useg.level', level = 2), home())), 'a_done'); }
    };
  }
  box.append(field, el('div', 'target big', `${up(l)} ${l}`)); app.append(box); say('a_find'); hint(show, 5000);
}
async function party(text, style, onNext, line) {
  const me = scene(line ? 3 : 2, 3), box = el('div', 'party'); bar.setBack(home); box.style = style;
  const next = go(ICON.next, onNext); next.setAttribute('aria-label', 'Дараагийнх');
  box.append(el('div', `got big${text.length > 1 ? ' long' : ''}`, text), el('div', '', friends()).firstChild, next); app.append(box); confetti(); sound.trick();
  await say('right', 900); if (me === run && line) await say(line); if (me === run) hint(next, 1500);
}
function finish(lv, i, text) {
  read[lv].add(i); store.set(`useg.r${lv}`, [...read[lv]]); const q = round(lv); if (q.list.includes(i) && !q.did.includes(i)) { q.did.push(i); keep(lv); }
  const next = q.list.find(n => !q.did.includes(n)), n = q.list.indexOf(i);
  party(text, color(Math.max(0, n)), () => { if (next !== undefined) { if (lv === 2) join(next); else build(lv, next); return; } deal(lv); party('10/10', color(lv), home); });
}

// ---------- 2-р түвшин: битүү, задгай үе ----------
/** Хаалга хаалттай гэр: битүү үе. Онгорхой: задгай үе. Хоёр үсэг байраа сольж нийлнэ. */
function join(i) {
  const me = scene(2, 0), [s, p] = PAIRS[i], [v, k] = s, box = el('div', 'learn'), card = el('div', 'card duo'), word = el('div', 'letters big', `<b class="v">${v}</b><b class="k">${k}</b>`), show = el('div', 'means', pic(p)), doors = el('div', 'doors'), seen = new Set(); let turn = 0;
  bar.setBack(home); box.style = color(i); word.setAttribute('role', 'img');
  // Нийлэхдээ үсгийн бодит өргөнөөр яг зэрэгцэнэ
  const c = document.createElement('canvas').getContext('2d'); word.style.setProperty('--d', '.74em'); document.fonts.load('800 100px Montserrat', s).then(() => { c.font = '800 100px Montserrat, Rubik'; word.style.setProperty('--d', `${(c.measureText(s).width / 200 + 0.02).toFixed(3)}em`); }).catch(() => {});
  const next = go(ICON.next, () => pick(i)); next.setAttribute('aria-label', 'Цааш');
  const btn = open => {
    const b = el('button', 'door', `${pic(open ? 'gerOpen' : 'gerShut')}<span>${open ? 'задгай' : 'битүү'}</span>`);
    b.onclick = async () => {
      const t = ++turn; hint(null); word.className = `letters big ${open ? 'open' : ''}`; show.classList.toggle('on', false); for (const q of doors.children) q.setAttribute('aria-pressed', q === b); ding(open ? 4 : 0); await wait(650); if (me !== run || t !== turn) return;
      word.classList.add('joined'); word.setAttribute('aria-label', open ? flip(s) : s); show.classList.toggle('on', !open); ding(open ? 6 : 2); await say(sylId(i, open), 700); if (me !== run || t !== turn) return; seen.add(open); hint(seen.size > 1 ? next : doors.children[open ? 0 : 1], 900);
    }; return b;
  };
  doors.append(btn(false), btn(true)); card.append(word, show); const low = el('div', 'low'); low.append(doors, next); box.append(card, low); app.append(box); say('r_two'); hint(doors.children[0], 1200);
}
/** Сонссон үеэ олно. Бичлэггүй бол харсан үетэйгээ ижлийг олно. */
async function pick(i) {
  for (const [n, open] of shuffle([false, true]).entries()) {
    const me = scene(2, 1), s = open ? flip(PAIRS[i][0]) : PAIRS[i][0], id = sylId(i, open), box = el('div', 'learn'), field = el('div', 'field three'), other = PAIRS[(i + 3) % PAIRS.length][0], heard = voice.has(id) && !sound.muted; bar.setBack(() => join(i)); box.style = color(i); let ok; const solved = new Promise(r => { ok = r; });
    const show = () => field.querySelector('[data-ok]');
    for (const t of shuffle([PAIRS[i][0], flip(PAIRS[i][0]), open ? flip(other) : other])) {
      const b = el('button', '', `${svg(sheep())}<b>${t}</b>`); if (t === s) b.dataset.ok = 1; b.setAttribute('aria-label', t); field.append(b);
      b.onclick = () => { if (field.dataset.end || b.classList.contains('off')) return; if (t !== s) { b.classList.add('no', 'off'); oops(); hint(show, 1500); return; } field.dataset.end = 1; hint(null); b.classList.add('ok', 'jump'); baa(); ding(4); ok(); };
    }
    const ask = el('button', 'target big ask', `${pic(open ? 'gerOpen' : 'gerShut')}${heard ? ICON.hear : `<span>${s}</span>`}`); ask.setAttribute('aria-label', 'Дахин сонсох'); ask.onclick = () => say(id);
    box.append(field, ask); app.append(box); hint(show, 7000); (async () => { if (!n) await say('r_pick', 200); if (me === run && !field.dataset.end) say(id); })();
    await solved; await say(id, 900); if (me !== run) return;
  }
  finish(2, i, PAIRS[i][0]);
}

// ---------- 3-5-р түвшин: үг бүтээж, үелж унших ----------
const chunks = w => w.split('-').map(c => `<span class="syl">${c}</span>`).join('');
/** Зургийг нь хараад үсгүүдийг дарааллаар нь дарна. */
function build(lv, i) {
  const me = scene(2, 0), [raw, p] = WORDS[lv][i], w = raw.replaceAll('-', ''), L = [...w], box = el('div', 'learn'), card = el('div', 'card make'), show = el('button', 'pics', pic(p)), slots = el('div', `slots big n${L.length}`, L.map(c => `<b>${c}</b>`).join('')), tray = el('div', 'tray big'), id = wordId(lv, i); let at = 0;
  bar.setBack(home); box.style = color(i); show.setAttribute('aria-label', w); show.onclick = () => say(id);
  const extra = shuffle([...'абгдлмнорст'].filter(c => !w.includes(c))).slice(0, lv - 3), order = shuffle([...L, ...extra]), right = () => [...tray.children].find(b => !b.disabled && b.textContent === L[at]);
  slots.children[0].className = 'now';
  for (const c of order) {
    const b = el('button', '', c); tray.append(b);
    b.onclick = async () => {
      if (at >= L.length) return; if (c !== L[at]) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); oops(); hint(right, 1500); return; }
      b.disabled = true; slots.children[at].className = 'in'; ding(at); at++; if (at < L.length) { slots.children[at].className = 'now'; hint(right, 4000); return; }
      hint(null); await wait(450); if (me !== run) return; slots.className = 'slots whole big'; slots.innerHTML = chunks(raw); const parts = [...slots.children]; parts.forEach((q, n) => setTimeout(() => { q.classList.add('jump1'); ding(2 + n * 2); }, n * 550)); await say(id, 700 + parts.length * 550); if (me === run) match(lv, i);
    };
  }
  card.append(show, slots); box.append(card, tray); app.append(box); (async () => { await say('r_build', 200); if (me === run && !at) say(id); })(); hint(right, 2500);
}
/** Үгийг үелж уншаад зургийг нь олно. */
function match(lv, i) {
  const me = scene(2, 1), [raw, p] = WORDS[lv][i], box = el('div', 'learn'), field = el('div', 'field three pic3'), id = wordId(lv, i), show = () => field.querySelector('[data-ok]'); bar.setBack(() => build(lv, i)); box.style = color(i);
  for (const q of shuffle([p, ...shuffle(WORDS[lv].map(x => x[1]).filter(x => x !== p)).slice(0, 2)])) {
    const b = el('button', '', pic(q)); if (q === p) b.dataset.ok = 1; b.setAttribute('aria-label', WORDS[lv].find(x => x[1] === q)[0].replaceAll('-', '')); field.append(b);
    b.onclick = async () => { if (field.dataset.end || b.classList.contains('off')) return; if (q !== p) { b.classList.add('no', 'off'); oops(); hint(show, 1500); return; } field.dataset.end = 1; hint(null); b.classList.add('jump'); ding(5); await say(id, 900); if (me === run) finish(lv, i, raw.replaceAll('-', '')); };
  }
  const read1 = el('button', 'slots whole big reader', chunks(raw)); read1.setAttribute('aria-label', 'Үгийг сонсох'); read1.onclick = () => { [...read1.children].forEach((c, n) => { c.classList.remove('jump1'); void c.offsetWidth; setTimeout(() => { c.classList.add('jump1'); ding(2 + n * 2); }, n * 500); }); say(id); };
  box.append(read1, field); box.classList.add('flip'); app.append(box); say('r_read'); hint(show, 7000);
}
home();
