import '../shared/fonts.js';
import { createGame } from '../shared/engine.js';
import * as THREE from 'three';
import { part, merge, cone, Particles, canvasTexture, ball as ball0, cyl as cyl0 } from '../shared/geo.js';
import { box, ball, cyl, applyEnv, softMaterial, woodMaterial, tagLeg, mergeBeast, sky, clouds, mountains, buildGer, buildBankharParts, buildHorseParts, buildCamelParts, glowHalo, meadow, pollen, blob, life, snowfall, forest, loadMargadModel, applyMargadLook, loadMimiModel, loadBankharModel, loadGerModel, gerScaleFor } from './look.js';
import * as mn from './data.js';
import * as en from './en.js';
import * as winter from './winter.js';
import { PHRASES } from './phrases.js';
import { shagaiGeo } from './shagai.js';
import { alarm, howl } from './howl.js';
import { Voice } from './voice.js';
import { orderOf } from './quiz.js';
import { RIDDLES, NAMES as THINGS, orderOf as mixOf, riddleId } from './riddles.js';
import { pic as art } from '../shared/learn/art.js';
import { DEELS, HATS, TEXT, WHY, WHO, EMOTES, FRIENDS } from './extra.js';
import { Room, newCode, cleanCode, goodCode } from './net.js';

const lang = (() => { try { return localStorage.getItem('margad.lang') === 'en' ? 'en' : 'mn'; } catch { return 'mn'; } })(), EN = lang === 'en';
document.documentElement.lang = lang;
// Улирал: ?season=winter холбоосоор шууд нээж болно, сонголт нь энэ төхөөрөмж дээр хадгалагдана
const INVITE = cleanCode(new URLSearchParams(location.search).get('room'));
const W = (() => {
  const q = goodCode(INVITE) ? (INVITE[0] === 'W' ? 'winter' : 'summer') : new URLSearchParams(location.search).get('season');
  try { if (q) { localStorage.setItem('margad.season', q); history.replaceState(null, '', location.pathname); } return (q ?? localStorage.getItem('margad.season')) === 'winter'; } catch { return q === 'winter'; }
})();
const base = EN ? en : mn, { FACTS, QUIZ } = W ? winter[lang] : base, L = { ...base.UI, ...(W && winter[lang].UI) }, { GOODS, UPGRADES } = W ? winter : mn, NAMES = W ? winter.en.NAMES : en.NAMES, UPS = W ? winter.en.UPS : en.UPS;
if (EN) { for (const k in GOODS) GOODS[k].name = NAMES[k]; for (const u of UPGRADES) [u.name, u.done] = UPS[u.id]; }
const CLIPS = Object.fromEntries(PHRASES.filter(p => p[0].startsWith('clip_') && (W ? p[3] === 'w' || ['clip_mimi', 'clip_sheep', 'clip_goat', 'clip_camel', 'clip_dog', 'clip_ger'].includes(p[0]) : !p[3])).map(p => [p[0].slice(5).replace('2', ''), p[EN ? 2 : 1]]));

const F = FRIENDS[lang], X = TEXT[lang], why = WHY[lang][W ? 1 : 0];
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const money = n => `${Math.floor(n).toString().replace(/\B(?=(\d{3})+$)/g, '\u00a0')}₮`;
const pick = a => a[Math.floor(Math.random() * a.length)];
const S = { room: null, got: {}, paid: {}, clips: [], money: 0 };

const cfg = {
  id: 'margad', title: 'Margad Vlog', board: false, countdown: false, sharp: true, words: EN ? en.WORDS : null,
  lead: L.lead, moves: X.moves, note: L.note,
  stick: true, buttons: [['KeyV', 'Vlog'], ['KeyE', '🐴'], ['Space', X.jump]],
  start, update, render,
  go: () => { g.toast(S.sold ? L.welcome : L.first); S.said = null; S.sayIn = 4; voice.say(W ? 'w_hi' : 'hi'); },
  score: () => money(S.money), sub: () => S.hint, stats: () => [],
};
const g = createGame(cfg);
const { scene, camera, sound, store } = g;
const guest = () => S.room?.role === 'guest', mates = new Map(), team = () => [hero, ...mates.values()];
const has = id => !!S.got[id], SAVE = W ? 'save.winter' : 'save', LAST = W ? 'sar' : 'naadam';
const voice = new Voice(sound, lang);
Object.assign(S, { view: store.get('view', 'back'), yaw: 0, pitch: 0.34, look: store.get('look', { deel: 'green', hat: 'none' }) });
const setView = v => { S.view = v; cfg.stick = v === 'top' ? 'all' : true; }; setView(S.view);

// ---------- Нэмэлт дэлгэц ----------
const followers = Object.assign(document.createElement('div'), { id: 'followers' });
document.getElementById('stats').append(followers);
const rec = Object.assign(document.createElement('div'), { id: 'rec', hidden: true, innerHTML: '<b>REC</b><span></span>' });
const info = Object.assign(document.createElement('div'), { id: 'info', className: 'center', hidden: true, innerHTML: '<div class="panel" role="dialog" aria-labelledby="infoH"><h2 id="infoH"></h2><p></p><div class="row"></div></div>' });
document.body.append(rec, info);
/** Тоглоомыг зогсоож мэдээлэл эсвэл асуулт харуулна. buttons: [[текст, үйлдэл]] */
function card(title, text, buttons = [[L.ok]], line) {
  S.card = true;
  info.querySelector('h2').textContent = title;
  info.querySelector('p').textContent = text;
  info.querySelector('.row').replaceChildren(...buttons.map(([t, fn], i) => {
    const b = Object.assign(document.createElement('button'), { textContent: t, className: buttons.length === 1 ? 'main' : '' });
    b.onclick = () => { closeCard(); fn?.(i); };
    return b;
  }));
  // Асуултыг дахин сонсох товч
  if (line) { const b = Object.assign(document.createElement('button'), { className: 'hear', textContent: `🔊 ${L.listen}`, onclick: () => voice.say(line) }); info.querySelector('.row').prepend(b); }
  info.hidden = false;
  if (buttons.length === 1) setTimeout(() => info.querySelector('button')?.focus({ preventScroll: true }), 350);
}
function closeCard() { S.card = false; info.hidden = true; info.querySelector('.row').classList.remove('pics'); }
const fresh = document.createElement('button');
fresh.className = 'small grow';
document.querySelector('#title .row:last-child').append(fresh);
const other = Object.assign(document.createElement('button'), { className: 'small grow', textContent: EN ? 'Монгол' : 'English', lang: EN ? 'mn' : 'en' });
other.onclick = () => { try { localStorage.setItem('margad.lang', EN ? 'mn' : 'en'); } catch { /* хадгалах боломжгүй */ } location.reload(); };
document.querySelector('#title .row:last-child').append(other);
// Улирал сонгох
const seasons = Object.assign(document.createElement('div'), { className: 'row', id: 'seasons' });
for (const [w, t] of [[false, EN ? '☀️ Summer' : '☀️ Зун'], [true, EN ? '❄️ Winter' : '❄️ Өвөл']]) {
  const b = Object.assign(document.createElement('button'), { className: 'small grow', textContent: t }); b.setAttribute('aria-pressed', w === W);
  b.onclick = () => { if (w === W) return; try { localStorage.setItem('margad.season', w ? 'winter' : 'summer'); } catch { /* хадгалах боломжгүй */ } location.search = `?season=${w ? 'winter' : 'summer'}`; };
  seasons.append(b);
}
document.querySelector('#title .card').after(seasons);
// Уншиж чаддаггүй хүүхдэд: зааврыг дахин сонсох товч
const listen = Object.assign(document.createElement('button'), { className: 'small', textContent: '🔊' });
listen.setAttribute('aria-label', L.listen);
listen.onclick = () => { voice.say(S.guide ?? 'hi'); listen.blur(); };
document.getElementById('mute').before(listen);
document.getElementById('mute').addEventListener('click', () => { if (sound.muted) voice.stop(); });
fresh.onclick = () => {
  if (!fresh.armed) { fresh.armed = true; fresh.textContent = L.sure; return; }
  store.set(SAVE, null); start();
};

// ---------- Гэрэл, тэнгэр ----------
const dome = W ? sky(scene, V(-26, 20, -60), 0xe2f0fb, 0x5296d8) : sky(scene, V(-16, 30, -60), 0xc9ecfc, 0x2688e4);
applyEnv(g.renderer, scene, W);
g.renderer.toneMapping = THREE.NeutralToneMapping; g.renderer.toneMappingExposure = W ? 1.01 : 1.03;
scene.fog = new THREE.Fog(W ? 0xd9e6f0 : 0xbce3f5, 75, 235);
const fill = W ? new THREE.HemisphereLight(0xe4f0ff, 0xcad8ea, 1.38) : new THREE.HemisphereLight(0xf2f8ff, 0xb8cc68, 1.48); scene.add(fill);
const sun = new THREE.DirectionalLight(W ? 0xffeec8 : 0xfff1cc, W ? 2.15 : 2.55);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 22, bottom: -22, near: 1, far: 90 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
const mat = softMaterial(), woodMat = woodMaterial();
const add = (geo, parent = scene, m = mat) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
const group = (x, z, parent = scene) => { const o = new THREE.Group(); o.position.set(x, 0, z); parent.add(o); return o; };

// ---------- Байрлал ----------
const P = { ger: V(0, 0, -10), stall: V(12, 0, 1), coins: V(10.3, 0, 5.6), rack: V(4.6, 0, 3), felt: V(-5, 0, -1.5), airag: V(6.5, 0, 9.5), ovoo: V(-14, 0, -11), grandpa: V(4.6, 0, -6.4), grandma: V(-3.3, 0, -6.6), stage: V(12, 0, -9.5), newger: V(-8.5, 0, -10.5) };
const FIELDS = W ? { sheep: [-13.5, 3, 2.4, 2], goat: [-13.5, -4.2, 2.4, 1.9], cow: [-3, 9, 3, 1.5], horse: [-13.5, 9.4, 2.6, 2], camel: [-13.5, 9.4, 2.6, 2] } : { sheep: [-12, 4, 3.6, 3], cow: [-2.5, 8.5, 3.4, 2.2], goat: [-13, -4.2, 3, 2], mare: [0.5, 15.5, 4.2, 2], camel: [-11.5, 14, 3.6, 2.4] };
if (W) Object.assign(P, { tea: P.rack, knit: P.felt, buuz: P.airag, hay: V(0.2, 0, 3.8), sack: V(-8, 0, -2), flour: V(9.6, 0, 9.8), shed: V(-7.2, 0, 3.2), shagai: V(4.8, 0, -3.4), snowman: V(8.2, 0, -1.3), lake: V(0, 0, 17.6) });
const LAKE = [10, 3.9], onIce = a => W && ((a.x - P.lake.x) / LAKE[0]) ** 2 + ((a.z - P.lake.z) / LAKE[1]) ** 2 < 1;
const solids = [[P.ger.x, P.ger.z, 3.7], [P.rack.x, P.rack.z, 0.9, W ? 'tea' : 'rack'], [P.felt.x, P.felt.z, 0.9, W ? 'knit' : 'felt'], [P.airag.x, P.airag.z, 0.8, W ? 'buuz' : 'mare'], ...(W ? [[P.hay.x, P.hay.z, 1], [P.sack.x, P.sack.z, 0.5, 'knit'], [P.flour.x, P.flour.z, 0.5, 'buuz'], [P.snowman.x, P.snowman.z, 0.45]] : []), [P.ovoo.x, P.ovoo.z, 2], [P.newger.x, P.newger.z, 2.9, 'newger'], [P.stage.x, P.stage.z, 2.6, 'naadam'], ...[-2, -1, 0, 1, 2, 3, 4].map(i => [12, i, 0.75])];

// ---------- Газар ----------
{
  let trails;
  const GW = 64, H = 52, px = 32, tx = x => (x + GW / 2) * px, tz = z => (z + H / 2 - 2) * px;
  const tex = canvasTexture(GW * px, H * px, (c, w, h) => {
    c.fillStyle = W ? '#edf4fb' : '#84c648'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 620; i++) { const r = 38 + Math.random() * 135, x = Math.random() * w, y = Math.random() * h, q = c.createRadialGradient(x, y, 0, x, y, r); const k = pick(W ? ['210,225,244', '252,254,255', '224,236,248'] : ['106,174,52', '158,212,82', '124,188,64', '174,218,92']); q.addColorStop(0, `rgba(${k},.52)`); q.addColorStop(1, `rgba(${k},0)`); c.fillStyle = q; c.fillRect(x - r, y - r, r * 2, r * 2); }
    c.lineCap = c.lineJoin = 'round';
    const path = (pts, lw, col) => { c.strokeStyle = col; c.lineWidth = lw * px; c.beginPath(); pts.forEach(([x, z], i) => (i ? c.lineTo(tx(x), tz(z)) : c.moveTo(tx(x), tz(z)))); c.stroke(); };
    trails = [[[0, -5], [1, 2], [9, 3]], [[1, 2], [-5, 1.5], [-10, 4]], [[1, 2], [-1, 7]], [[-5, 1.5], [-10.5, -3]], [[1, 2], [6, 7], [4, 13]]];
    for (const [lw, col] of (W ? [[2.5, 'rgba(202,216,232,.62)'], [1.5, 'rgba(206,208,214,.74)']] : [[2.7, 'rgba(202,178,108,.40)'], [1.85, 'rgba(218,194,126,.82)'], [1.2, 'rgba(234,214,152,.48)']])) for (const t of trails) path(t, lw, col);
    path([[16.4, -30], [16.4, 30]], 4.6, W ? 'rgba(206,214,224,.95)' : 'rgba(210,184,122,.92)'); path([[15.4, -30], [15.4, 30]], 0.5, W ? 'rgba(160,170,186,.55)' : 'rgba(166,136,84,.48)'); path([[17.5, -30], [17.5, 30]], 0.5, W ? 'rgba(160,170,186,.55)' : 'rgba(166,136,84,.48)');
    for (const [x, z, r] of [[0, -10, 5.2], [12, 1, 3.5], [-8.5, -10.5, 4]]) { const q = c.createRadialGradient(tx(x), tz(z), r * px * 0.45, tx(x), tz(z), r * px); const e = W ? '202,212,226' : '212,190,132'; q.addColorStop(0, `rgba(${e},.82)`); q.addColorStop(1, `rgba(${e},0)`); c.fillStyle = q; c.fillRect(tx(x - r), tz(z - r), r * 2 * px, r * 2 * px); }
    for (let i = 0; i < (W ? 2600 : 12000); i++) {
      const x = Math.random() * w, y = Math.random() * h;
      if (W) { c.fillStyle = `rgba(${i % 3 ? '255,255,255' : '192,214,238'},.55)`; c.fillRect(x, y, 2, 2); }
      else { c.strokeStyle = `rgba(${Math.random() < 0.5 ? '76,132,38' : '196,228,120'},.42)`; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.random() * 6 - 3, y - 7); c.stroke(); }
    }
    if (!W) for (let i = 0; i < 950; i++) { c.fillStyle = pick(['rgba(255,222,76,.6)', 'rgba(255,255,255,.55)', 'rgba(245,168,196,.48)']); c.beginPath(); c.arc(Math.random() * w, Math.random() * h, 1.5 + Math.random() * 2, 0, 7); c.fill(); }
    if (!W) for (let i = 0; i < 420; i++) { c.fillStyle = pick(['rgba(154,132,92,.32)', 'rgba(232,214,174,.38)']); c.beginPath(); c.arc(tx(16.4 + (Math.random() - 0.5) * 3.8), Math.random() * h, 2 + Math.random() * 3, 0, 7); c.fill(); }
  });
  const f = new THREE.Mesh(new THREE.PlaneGeometry(GW, H).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, roughness: W ? 0.88 : 0.96, metalness: 0 }));
  f.position.set(0, 0, 2); f.receiveShadow = true; scene.add(f);
  // Толгод, уулс, зөөлөн үүлс
  const q = new THREE.PlaneGeometry(420, 420, 72, 72).rotateX(-Math.PI / 2), p = q.attributes.position, c = [], k = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x * 0.8, z), a = clamp((r - 34) / 110, 0, 1); p.setY(i, a * (13 + 9 * Math.sin(x * 0.045 + 1) + 8 * Math.cos(z * 0.05 + x * 0.02)) - 0.06); k.set(W ? 0xedf4fb : 0x84c648).lerp(new THREE.Color(W ? 0xcadbee : 0x569a3c), a * 0.8).toArray(c, i * 3); }
  q.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); q.computeVertexNormals(); add(q).castShadow = false;
  mountains(scene, W);
  S.clouds = clouds(scene, W);
  // Өвс, цэцэг, алсын бут/мод
  const o = new THREE.Object3D(), free = (x, z) => !solids.some(s => Math.hypot(x - s[0], z - s[1]) < s[2] + 0.8) && Math.abs(x - 16.4) > 3 && !UPGRADES.some(u => Math.abs(x - u.x) < 1.6 && Math.abs(z - u.z) < 1.3);
  const onPath = (x, z) => trails.some(t => t.some(([bx, bz], i) => { if (!i) return false; const [ax, az] = t[i - 1], dx = bx - ax, dz = bz - az, k = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - ax - k * dx, z - az - k * dz) < 0.8; }));
  const scatter = (geo, n, s0) => { const im = new THREE.InstancedMesh(geo, mat, n); for (let i = 0; i < n; i++) { let x, z; do { x = (Math.random() - 0.5) * 60; z = (Math.random() - 0.5) * 48 + 2; } while (!free(x, z)); o.position.set(x, 0, z); o.rotation.y = Math.random() * 6; o.scale.setScalar(s0 * (0.7 + Math.random() * 0.7)); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.receiveShadow = true; scene.add(im); };
  S.wind = W ? meadow(scene, 420, (x, z) => free(x, z) && !onPath(x, z) && !onIce({ x: x * 0.88, z: P.lake.z + (z - P.lake.z) * 0.8 }), 0xa08a50, 0xe2d08c) : meadow(scene, 5600, (x, z) => free(x, z) && !onPath(x, z));
  S.pollen = W ? null : pollen(scene, 70);
  if (!W) {
    // Алсын зүүн хойд бэлийн зөөлөн төгөл мод (1 InstancedMesh)
    const grove = merge([cyl0(0.18, 0.28, 1.8, 0x7c5434, { y: 0.9 }, 7), ball0(1.35, 0x56963c, { y: 2.3, sy: 0.92 }, 10), ball0(1.0, 0x72b44e, { x: 0.75, y: 2.0, z: 0.25 }, 9), ball0(0.95, 0x62a446, { x: -0.7, y: 2.1, z: -0.2 }, 9)]);
    const gm = new THREE.InstancedMesh(grove, mat, 26);
    for (let i = 0; i < 26; i++) {
      const side = i < 16 ? -1 : 1, x = side * (36 + (i * 5.7) % 34), z = -34 - (i * 7.3) % 44;
      const rr = Math.hypot(x * 0.8, z), a = clamp((rr - 34) / 110, 0, 1);
      const y = a * (13 + 9 * Math.sin(x * 0.045 + 1) + 8 * Math.cos(z * 0.05 + x * 0.02)) - 0.15;
      o.position.set(x, Math.max(0, y), z); o.rotation.y = i * 1.9; o.scale.setScalar(1.1 + (i % 4) * 0.35); o.updateMatrix(); gm.setMatrixAt(i, o.matrix);
    }
    gm.castShadow = false; gm.receiveShadow = true; scene.add(gm);
  }
  for (const [c1, n] of W ? [] : [[0xffffff, 110], [0xffd23c, 120], [0xe86aa8, 65], [0x7a6ae0, 55]]) scatter(merge([cyl0(0.012, 0.012, 0.26, 0x5f8f34, { y: 0.13 }, 4), ...[0, 1, 2, 3, 4].map(i => ball0(0.05, c1, { x: Math.cos(i * 1.257) * 0.055, y: 0.28, z: Math.sin(i * 1.257) * 0.055, sy: 0.4 }, 5)), ball0(0.035, 0xffb020, { y: 0.3 }, 5)]), n, 1);
}
if (W) {
  // Хөлдсөн нуур, цасан овоолго, шинэсэн ой
  const tex = canvasTexture(1024, 420, (c, w, h) => {
    const q = c.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w / 2); q.addColorStop(0, '#8fc6e4'); q.addColorStop(0.75, '#b5dcee'); q.addColorStop(1, '#e8f4fa'); c.fillStyle = q; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 34; i++) { let x = Math.random() * w, y = Math.random() * h, a = Math.random() * 6; c.lineWidth = 1 + Math.random() * 2.5; c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 5; j++) { a += Math.random() - 0.5; x += Math.cos(a) * 34; y += Math.sin(a) * 34; c.lineTo(x, y); } c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,.3)'; for (let i = 0; i < 26; i++) { c.beginPath(); c.ellipse(Math.random() * w, Math.random() * h, 20 + Math.random() * 60, 6 + Math.random() * 12, 0, 0, 7); c.fill(); }
  });
  const lake = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2).scale(LAKE[0] + 0.4, 1, LAKE[1] + 0.4), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.16, metalness: 0.08 })); lake.position.set(P.lake.x, 0.025, P.lake.z); lake.receiveShadow = true; scene.add(lake);
  const d = []; for (let i = 0; i < 44; i++) { const a = i / 44 * 6.283, k = 1.09 + Math.random() * 0.08; if (Math.sin(a) < -0.5) continue; d.push(ball0(0.5 + Math.random() * 0.5, 0xf4f8fd, { x: P.lake.x + Math.cos(a) * LAKE[0] * k, z: P.lake.z + Math.sin(a) * LAKE[1] * k, sy: 0.35, sx: 1.5 }, 10)); }
  for (let i = 0; i < 26; i++) { const x = (Math.random() - 0.5) * 58, z = (Math.random() - 0.5) * 46 + 2; if (x > -18 && x < 20 && z > -16 && z < 22) continue; d.push(ball0(1 + Math.random() * 1.6, 0xf2f7fd, { x, z, sy: 0.25, sx: 1.4 }, 12)); }
  add(merge(d)).castShadow = false;
  const spots = []; while (spots.length < 90) { const a = Math.random() * 6.283, R = 25 + Math.random() * 34, x = Math.sin(a) * R * 1.15, z = Math.cos(a) * R; if (Math.abs(x - 16.4) < 4 || (z > 0 && z < 40 && Math.abs(x) < 24) || (Math.abs(x) < 21 && z > -17)) continue; const h = Math.max(0, clamp((Math.hypot(x * 0.8, z) - 34) / 110, 0, 1) * (13 + 9 * Math.sin(x * 0.045 + 1) + 8 * Math.cos(z * 0.05 + x * 0.02))) - 0.1; spots.push([x, h, z, 0.8 + Math.random() * 0.9]); }
  forest(scene, mat, spots); S.snow = snowfall(scene);
  // Маргадтай адилхан малгайтай цасан хүн
  const sm = add(merge([ball(0.5, 0xfafdff, { y: 0.42 }, 18), ball(0.36, 0xfafdff, { y: 1.08 }, 16), ball(0.26, 0xfafdff, { y: 1.6 }, 16), ...[-1, 1].map(k => ball(0.035, 0x17120f, { x: k * 0.09, y: 1.66, z: 0.235 }, 8)), cone(0.05, 0.3, 0xf08a24, { y: 1.58, z: 0.38, rx: Math.PI / 2 }, 8), ...[0.95, 1.12, 1.28].map(y => ball(0.035, 0x17120f, { y, z: 0.35 }, 8)), part(new THREE.TorusGeometry(0.23, 0.065, 8, 18), 0xd1282b, { y: 1.37, rx: Math.PI / 2 }), box(0.12, 0.42, 0.06, 0xd1282b, { x: 0.12, y: 1.15, z: 0.34, rx: -0.15 }), cyl(0.27, 0.28, 0.13, 0xf1ece2, { y: 1.77 }), ball(0.22, 0x0f5236, { y: 1.83, sy: 0.8 }, 14), ...[-1, 1].map(k => cyl(0.02, 0.025, 0.7, 0x6a4a34, { x: k * 0.6, y: 1.25, rz: k * -1.1 }, 6))])); sm.position.copy(P.snowman); sm.rotation.y = -0.2;
}
{
  const mainGer = group(P.ger.x, P.ger.z);
  const mainGerFallback = buildGer(3.4, 0x2c6fc4, W); mainGerFallback.visible = false; mainGer.add(mainGerFallback);
  loadGerModel(3.4).then(glb => { mainGer.add(glb.wrap); }).catch(err => { mainGerFallback.visible = true; console.warn('Could not load ger.glb:', err); });
  const gerChimney = (pos, r) => {
    const { sXZ, sY } = gerScaleFor(r);
    return V(pos.x - 0.105 * sXZ, 1.19 * sY + 0.06, pos.z + 0.065 * sXZ);
  };
  S.alive = life(scene, [{ pos: gerChimney(P.ger, 3.4) }, { pos: gerChimney(P.newger, 2.7), active: () => has('newger') }], !W, W);
  // Нарны хавтан, антен, мотоцикл
  add(merge([box(1.3, 0.06, 0.9, 0x1d3a78, { x: 5.6, y: 1.1, z: -12, rx: 0.7 }), cyl(0.04, 0.04, 1.1, 0x8a929c, { x: 5.6, y: 0.55, z: -12.1 }), part(new THREE.SphereGeometry(0.6, 16, 6, 0, 6.3, 0, 0.9), 0xe8ecf0, { x: -4.7, y: 1.2, z: -12.6, rx: 2.2 }), cyl(0.04, 0.04, 1, 0x8a929c, { x: -4.7, y: 0.5, z: -12.6 })]));
  const bike = add(merge([...[-0.62, 0.62].map(x => part(new THREE.TorusGeometry(0.3, 0.09, 8, 18), 0x22262c, { x, y: 0.34 })), box(0.9, 0.16, 0.16, 0x3a4048, { y: 0.45 }), ball(0.2, 0xc8262c, { x: 0.12, y: 0.78, sx: 1.7 }), box(0.62, 0.1, 0.24, 0x2a2420, { x: -0.38, y: 0.76 }), cyl(0.03, 0.03, 0.7, 0xb8c0c8, { x: 0.55, y: 0.68, rz: 0.35 }), cyl(0.025, 0.025, 0.6, 0x2a2420, { x: 0.44, y: 1.02, rx: Math.PI / 2 }), ball(0.09, 0xfff2b0, { x: 0.62, y: 0.86 })])); bike.position.set(-4.9, 0, -7.2); bike.rotation.y = 0.5;
  // Овоо
  const ov = []; for (let i = 0; i < 80; i++) { const h = Math.random(), a = Math.random() * 6.3, r = (1 - h) * 1.8 * Math.sqrt(0.4 + Math.random() * 0.6); ov.push(ball0(0.3, [0xa9a7a0, 0x8d8c88, 0xc0bcb2][i % 3], { x: Math.cos(a) * r, y: h * 1.7, z: Math.sin(a) * r, sy: 0.7, ry: a }, 6)); }
  ov.push(cyl(0.05, 0.05, 2.4, 0x8a6240, { y: 2.6 })); for (let i = 0; i < 7; i++) ov.push(box(0.05, 0.9, 0.24, [0x2f8df0, 0x57a8ff][i % 2], { x: Math.sin(i * 0.9) * 0.16, y: 3.1 - i * 0.12, z: Math.cos(i * 0.9) * 0.16, ry: i * 0.9, rx: 0.12 }));
  add(merge(ov)).position.copy(P.ovoo);
}
// Хашаа
const fence = ([x, z, w, d]) => { const p = [], W = w + 1.1, D = d + 1.1, c = 0xb98a56; for (const [a, b, cx, cz] of [[W * 2, 0, 0, -D], [0, D * 2, -W, 0]]) { for (const y of [0.35, 0.7]) { p.push(box(a || 0.08, 0.09, b || 0.08, c, { x: cx, y, z: cz })); if (W && y > 0.5) p.push(box(a || 0.11, 0.06, b || 0.11, 0xfafdff, { x: cx, y: y + 0.07, z: cz })); } for (let i = 0; i <= 5; i++) p.push(cyl(0.06, 0.07, 1, 0x9a6f42, { x: cx + a * (i / 5 - 0.5), y: 0.5, z: cz + b * (i / 5 - 0.5) }, 6)); } const o = add(merge(p), scene, woodMat); o.position.set(x, 0, z); return o; };
const fences = Object.fromEntries(Object.entries(FIELDS).map(([k, f]) => [k, fence(f)]));

// ---------- Бараа: дүрс ба 3D хэлбэр ----------
const ICON = {
  noos: c => { c.fillStyle = '#fff'; c.strokeStyle = '#9aa6b2'; c.lineWidth = 3; for (const [x, y, r] of [[24, 38, 13], [40, 38, 13], [32, 26, 14]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke(); } c.beginPath(); c.arc(32, 34, 12, 0, 7); c.fill(); },
  suu: c => { c.fillStyle = '#b7c4d0'; c.beginPath(); c.moveTo(14, 22); c.lineTo(50, 22); c.lineTo(45, 54); c.lineTo(19, 54); c.fill(); c.fillStyle = '#fff'; c.strokeStyle = '#7d8c9a'; c.lineWidth = 3; c.beginPath(); c.ellipse(32, 22, 18, 7, 0, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.arc(32, 22, 18, Math.PI, 0); c.stroke(); },
  aaruul: c => { c.strokeStyle = '#a8813c'; c.lineWidth = 2; for (const [x, y] of [[11, 32], [33, 32], [22, 14]]) { c.fillStyle = '#f6e3b0'; c.beginPath(); c.roundRect(x, y, 20, 16, 4); c.fill(); c.stroke(); c.beginPath(); c.moveTo(x + 5, y + 5); c.lineTo(x + 15, y + 5); c.moveTo(x + 5, y + 10); c.lineTo(x + 15, y + 10); c.stroke(); } },
  nooluur: c => { c.fillStyle = '#c79a6c'; c.strokeStyle = '#7f5a34'; c.lineWidth = 3; for (const [x, y, r] of [[24, 38, 13], [40, 38, 13], [32, 26, 14]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke(); } c.beginPath(); c.arc(32, 34, 12, 0, 7); c.fill(); },
  esgii: c => { c.fillStyle = '#e9e2d4'; c.strokeStyle = '#8a7f6c'; c.lineWidth = 3; c.beginPath(); c.roundRect(10, 20, 44, 26, 12); c.fill(); c.stroke(); c.beginPath(); c.arc(42, 33, 11, 0, 7); c.stroke(); c.beginPath(); c.arc(42, 33, 5, 0, 7); c.stroke(); },
  saam: c => ICON.suu(c),
  airag: c => { c.fillStyle = '#2f6fc0'; c.beginPath(); c.arc(32, 26, 21, 0, Math.PI); c.fill(); c.fillRect(24, 46, 16, 6); c.fillStyle = '#fff'; c.strokeStyle = '#1d4a86'; c.lineWidth = 3; c.beginPath(); c.ellipse(32, 26, 21, 7, 0, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#ffd23c'; c.fillRect(16, 37, 32, 4); },
  hoormog: c => { c.fillStyle = '#b5653a'; c.beginPath(); c.arc(32, 26, 21, 0, Math.PI); c.fill(); c.fillRect(24, 46, 16, 6); c.fillStyle = '#fff'; c.strokeStyle = '#7a3f20'; c.lineWidth = 3; c.beginPath(); c.ellipse(32, 26, 21, 7, 0, 0, 7); c.fill(); c.stroke(); },
};
Object.assign(ICON, {
  uvs: c => { c.fillStyle = '#e3b944'; c.strokeStyle = '#8f6d1a'; c.lineWidth = 3; c.beginPath(); c.moveTo(12, 54); c.quadraticCurveTo(26, 34, 14, 14); c.lineTo(50, 14); c.quadraticCurveTo(38, 34, 52, 54); c.closePath(); c.fill(); c.stroke(); c.beginPath(); for (const x of [22, 32, 42]) { c.moveTo(x, 16); c.lineTo(32 + (x - 32) * 0.4, 33); c.lineTo(x, 52); } c.stroke(); c.fillStyle = '#c2352b'; c.fillRect(19, 29, 26, 8); },
  argal: c => { c.fillStyle = '#7a5638'; c.strokeStyle = '#4a3220'; c.lineWidth = 3; for (const [x, y, a, b] of [[32, 46, 24, 10], [30, 34, 18, 8], [33, 23, 12, 7]]) { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fill(); c.stroke(); } },
  mos: c => { c.fillStyle = '#a9dcf5'; c.strokeStyle = '#3f86b0'; c.lineWidth = 3; c.lineJoin = 'round'; c.beginPath(); c.moveTo(10, 24); c.lineTo(32, 12); c.lineTo(54, 24); c.lineTo(54, 44); c.lineTo(32, 56); c.lineTo(10, 44); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.moveTo(10, 24); c.lineTo(32, 35); c.lineTo(54, 24); c.moveTo(32, 35); c.lineTo(32, 56); c.stroke(); },
  tsai: c => { ICON.airag(c); c.fillStyle = '#e2b48a'; c.beginPath(); c.ellipse(32, 26, 17, 5, 0, 0, 7); c.fill(); c.strokeStyle = '#8fa3b3'; c.lineWidth = 3; c.beginPath(); for (const x of [24, 38]) { c.moveTo(x, 16); c.quadraticCurveTo(x - 5, 11, x, 7); c.quadraticCurveTo(x + 4, 4, x, 1); } c.stroke(); },
  oims: c => { c.fillStyle = '#12814f'; c.strokeStyle = '#0a4a2c'; c.lineWidth = 3; c.lineJoin = 'round'; c.beginPath(); c.moveTo(20, 8); c.lineTo(42, 8); c.lineTo(42, 32); c.quadraticCurveTo(58, 38, 54, 50); c.quadraticCurveTo(52, 56, 42, 55); c.lineTo(26, 52); c.quadraticCurveTo(18, 48, 20, 36); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.fillRect(20, 8, 22, 7); c.fillRect(21, 22, 20, 5); },
  guril: c => { c.fillStyle = '#efe3cc'; c.strokeStyle = '#95805a'; c.lineWidth = 3; c.beginPath(); c.roundRect(13, 18, 38, 38, 9); c.fill(); c.stroke(); c.beginPath(); c.moveTo(20, 18); c.lineTo(16, 8); c.lineTo(48, 8); c.lineTo(44, 18); c.fill(); c.stroke(); c.fillStyle = '#c2352b'; c.beginPath(); c.ellipse(32, 38, 10, 7, 0, 0, 7); c.fill(); },
  buuz: c => { c.fillStyle = '#fff6e6'; c.strokeStyle = '#a5875a'; c.lineWidth = 3; c.beginPath(); c.moveTo(8, 48); c.quadraticCurveTo(8, 22, 32, 16); c.quadraticCurveTo(56, 22, 56, 48); c.quadraticCurveTo(32, 60, 8, 48); c.fill(); c.stroke(); c.beginPath(); for (const x of [18, 26, 38, 46]) { c.moveTo(32 + (x - 32) * 0.3, 20); c.quadraticCurveTo(x, 30, x + (x - 32) * 0.2, 42); } c.stroke(); c.fillStyle = '#8a5a3c'; c.beginPath(); c.ellipse(32, 19, 6, 4, 0, 0, 7); c.fill(); },
});
const pail = (c, liquid) => merge([cyl(0.2, 0.16, 0.26, c, { y: 0.13 }, 14), cyl(0.18, 0.18, 0.02, liquid, { y: 0.262 }, 14), part(new THREE.TorusGeometry(0.2, 0.018, 6, 18), 0x7d8c9a, { y: 0.26, rx: Math.PI / 2 })]);
const bowl = (c, band) => merge([0, 1].map(i => cyl(0.2, 0.09, 0.15, c, { x: 0, y: 0.09 + i * 0.13 }, 16)).concat(cyl(0.175, 0.175, 0.015, 0xffffff, { y: 0.297 }, 16), cyl(0.203, 0.18, 0.04, band, { y: 0.255 }, 16)));
const puff = c => merge([ball(0.17, c, { x: -0.1, y: 0.14 }, 8), ball(0.17, c, { x: 0.11, y: 0.14, z: 0.03 }, 8), ball(0.16, c, { y: 0.2, z: -0.05 }, 8)]);
const ITEM = {
  noos: puff(0xfffaf0), nooluur: puff(0xc79a6c), suu: pail(0xc3cfda, 0xffffff), saam: pail(0xb98a56, 0xfbfdff), airag: bowl(0x2f6fc0, 0xffd23c), hoormog: bowl(0xb5653a, 0xf0c98a),
  aaruul: merge([box(0.36, 0.05, 0.3, 0xa97a48, { y: 0.025 }), ...[-0.1, 0.1].flatMap(x => [-0.07, 0.07].map(z => box(0.15, 0.11, 0.11, 0xf6e6ba, { x, y: 0.105, z }))), box(0.15, 0.1, 0.11, 0xfff0cc, { y: 0.21 })]),
  esgii: merge([cyl(0.14, 0.14, 0.44, 0xeee7d8, { y: 0.14, rz: Math.PI / 2 }, 16), cyl(0.145, 0.145, 0.05, 0x2f8f6a, { x: 0.12, y: 0.14, rz: Math.PI / 2 }, 16), cyl(0.145, 0.145, 0.05, 0x2f8f6a, { x: -0.12, y: 0.14, rz: Math.PI / 2 }, 16)]),
};
const bale = [cyl(0.13, 0.2, 0.2, 0xe3b944, { y: 0.32, rx: Math.PI }, 9), cyl(0.2, 0.13, 0.2, 0xd2a636, { y: 0.12, rx: Math.PI }, 9), cyl(0.135, 0.135, 0.06, 0xc2352b, { y: 0.22 }, 10)];
const dumpling = (x, y, z) => [ball(0.105, 0xfff6e6, { x, y, z, sy: 0.72 }, 10), cone(0.07, 0.07, 0xf3e4c8, { x, y: y + 0.08, z }, 8), ball(0.024, 0x8a5a3c, { x, y: y + 0.11, z }, 6)];
Object.assign(ITEM, {
  uvs: merge(bale), argal: merge([ball0(0.2, 0x7a5638, { y: 0.07, sy: 0.4 }, 9), ball0(0.17, 0x8a6442, { x: 0.02, y: 0.17, sy: 0.4 }, 9), ball0(0.12, 0x6d4c30, { x: -0.02, y: 0.25, sy: 0.4 }, 9)]), mos: merge([box(0.34, 0.24, 0.28, 0xa9dcf5, { y: 0.13 }), box(0.2, 0.05, 0.14, 0xe9f8ff, { y: 0.25 })]),
  tsai: merge([0, 1].map(i => cyl(0.2, 0.09, 0.15, 0x2f6fc0, { y: 0.09 + i * 0.13 }, 16)).concat(cyl(0.175, 0.175, 0.015, 0xe2b48a, { y: 0.297 }, 16), cyl(0.203, 0.18, 0.04, 0xffd23c, { y: 0.255 }, 16))),
  oims: merge([-0.1, 0.1].flatMap(z => [box(0.17, 0.26, 0.13, 0x12814f, { x: -0.07, y: 0.14, z }), box(0.32, 0.12, 0.13, 0x12814f, { y: 0.07, z }), box(0.18, 0.05, 0.14, 0xffffff, { x: -0.07, y: 0.26, z })])),
  guril: merge([ball(0.19, 0xefe3cc, { y: 0.15, sy: 0.85 }, 12), cyl(0.12, 0.07, 0.08, 0xefe3cc, { y: 0.32 }, 10), cyl(0.075, 0.075, 0.03, 0xc2352b, { y: 0.285 }, 10)]),
  buuz: merge([cyl(0.24, 0.24, 0.06, 0xc99a62, { y: 0.03 }, 16), ...[[0.11, 0], [-0.06, 0.1], [-0.06, -0.1]].flatMap(([x, z]) => dumpling(x, 0.11, z))]),
});
const LIFT = { uvs: 0.4, argal: 0.28, mos: 0.27, tsai: 0.31, oims: 0.28, guril: 0.35, buuz: 0.24,  noos: 0.27, nooluur: 0.27, suu: 0.28, saam: 0.28, airag: 0.31, hoormog: 0.31, aaruul: 0.26, esgii: 0.27 };
const itemMesh = k => { const o = new THREE.Mesh(ITEM[k], mat); o.castShadow = true; return o; };

// ---------- Бичгэн тэмдэг ----------
function sign(w, h, size) {
  const t = canvasTexture(w, h, () => {}), c = t.image.getContext('2d');
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, fog: false }));
  s.scale.set(size * w / h, size, 1); s.renderOrder = 5;
  s.draw = (key, fn) => { if (s.key === key) return; s.key = key; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); fn(c, w, h); t.needsUpdate = true; };
  return s;
}
const icon = (c, k, x, y, s) => { c.save(); c.translate(x, y); c.scale(s / 64, s / 64); ICON[k](c); c.restore(); };
const bubble = (c, w, h, fill = '#fff') => { c.fillStyle = fill; c.beginPath(); c.roundRect(4, 4, w - 8, h - 24, 22); c.fill(); c.beginPath(); c.moveTo(w / 2 - 12, h - 22); c.lineTo(w / 2, h - 4); c.lineTo(w / 2 + 12, h - 22); c.fill(); };

// ---------- Хүн ----------
const FRONT = -1;   // дүр -z зүг харна
function person({ deel, trim, sash, hat, cap, scarf, hair = 0x17120f, girl, grey, skin, s = 1 }) {
  if (W && !girl && !scarf) hat ??= 0x5a3a26;
  skin ??= girl ? 0xf4c99e : grey ? 0xe0ae82 : 0xebb98e;
  const root = new THREE.Group(), H = grey ? 0xd8d6d2 : hair; root.scale.setScalar(s); scene.add(root);
  const body = add(merge([
    cyl(0.2, 0.38, 0.66, deel, { y: 0.63 }, 20), cyl(0.385, 0.395, 0.07, trim, { y: 0.31 }, 20), cyl(0.264, 0.282, 0.125, sash, { y: 0.68 }, 20), ball(0.2, deel, { y: 0.93, sy: 0.55 }, 16),
    cyl(0.135, 0.165, 0.095, trim, { y: 1.0 }, 16), ...(W ? [part(new THREE.TorusGeometry(0.17, 0.062, 8, 22), girl ? 0xf4efe6 : 0x6a5040, { y: 1.0, rx: Math.PI / 2 }), ...(girl ? [part(new THREE.TorusGeometry(0.385, 0.042, 8, 28), 0xf4efe6, { y: 0.31, rx: Math.PI / 2 })] : [])] : []), box(0.052, 0.3, 0.032, trim, { x: 0.075, y: 0.85, z: -0.228, rz: 0.55, rx: 0.16 }), box(0.045, 0.34, 0.032, trim, { x: 0.175, y: 0.52, z: -0.275, rx: 0.24 }),
    ...(girl ? [
      0.9, 0.79].map((y, i) => ball(0.024, 0xffd84d, { x: 0.03 + i * 0.07, y, z: -0.252 }, 8)).concat(
      // Бүсний жижиг зангилаа ба хоёр унжлага тууз
      ball(0.044, sash, { x: 0.16, y: 0.685, z: -0.272, sx: 1.05, sy: 0.72, sz: 0.35 }, 10),
      box(0.042, 0.15, 0.022, sash, { x: 0.145, y: 0.59, z: -0.285, rz: 0.22, rx: 0.14 }),
      box(0.038, 0.13, 0.022, sash, { x: 0.195, y: 0.60, z: -0.28, rz: -0.26, rx: 0.14 })
    ) : []),
  ]), root);
  const head = new THREE.Group(); head.position.y = 1.3; root.add(head);
  const headBall = ball(0.355, skin, { z: -0.025, sx: 1.03, sy: 0.96 }, 26);
  // 3D бөмбөлөг биш — арьсны өнгөн дээр зөөлөн уусгасан зууван ягаан хацар
  {
    const hp = headBall.attributes.position, hc = headBall.attributes.color;
    const baseC = new THREE.Color(skin), blushC = new THREE.Color(girl ? 0xf0686c : grey ? 0xdc6a5e : 0xe6726e), outC = new THREE.Color();
    const strength = girl ? 0.55 : grey ? 0.30 : 0.22;
    for (let i = 0; i < hp.count; i++) {
      const px = hp.getX(i), py = hp.getY(i), pz = hp.getZ(i);
      if (pz > -0.12) continue;
      const e = Math.hypot((Math.abs(px) - 0.185) / 0.088, (py + 0.082) / 0.052, (pz + 0.312) / 0.085);
      if (e < 1) {
        const t = 1 - e * e, w = t * t * strength;
        outC.copy(baseC).lerp(blushC, w).toArray(hc.array, i * 3);
      }
    }
    hc.needsUpdate = true;
  }
  const noseCol = new THREE.Color(skin).multiplyScalar(0.88).getHex();
  const parts = [headBall, ball(0.026, noseCol, { y: -0.055, z: -0.368, sx: 1.1, sy: 0.85 }, 10)];
  for (const k of [-1, 1]) {
    // Давхраагүй, том гялалзсан бөөрөнхий нүд: дулаан хүрэн цагираг, хос цагаан гялбаа, нарийн сормуус
    const lid = new THREE.TorusGeometry(0.064, 0.011, 6, 18, 2.25).rotateZ(0.45), brow = new THREE.TorusGeometry(0.078, 0.0105, 5, 12, 1.35).rotateZ(0.9);
    for (const q of [
      ball(0.053, 0x1b120e, { y: 0.005, z: -0.346, sy: girl ? 1.16 : 0.95, sz: 0.3 }, 18),
      ball(0.036, girl ? 0x7b4a2b : 0x5c3a24, { y: -0.012, z: -0.352, sy: 0.85, sz: 0.26 }, 14),
      ball(0.02, 0xffffff, { x: 0.014, y: girl ? 0.029 : 0.022, z: -0.362, sz: 0.3 }, 10),
      ball(0.009, 0xffffff, { x: -0.016, y: -0.02, z: -0.361, sz: 0.3 }, 8),
      part(lid, 0x1b120e, { y: girl ? 0.014 : 0.002, z: -0.346 }),
      part(brow, grey ? 0xbdbab4 : 0x3b261c, { y: girl ? 0.072 : 0.056, z: -0.338 })
    ]) parts.push(q.rotateY(k * -0.38).translate(0, 0, -0.025));
  }
  // Баярласан дулаан инээмсэглэл
  parts.push(part(new THREE.TorusGeometry(girl ? 0.062 : 0.05, 0.013, 6, 16, Math.PI), 0xa84338, { y: -0.115, z: -0.352, rz: Math.PI, rx: 0.2 }));
  if (girl) {
    // Эрүү хүртэл зөөлөн тайрмал үс, хажуу хуваасан урд үс, хоёр навчтай ногоон хавчаар
    parts.push(ball(0.395, H, { y: 0.055, z: 0.05 }, 26), ball(0.35, H, { y: -0.13, z: 0.1, sx: 1.13, sy: 0.74 }, 22));
    for (const k of [-1, 1]) parts.push(ball(0.145, H, { x: k * 0.325, y: -0.095, z: -0.065, sx: 0.56, sy: 1.75, sz: 1.24 }, 18), ball(0.095, H, { x: k * 0.31, y: -0.25, z: -0.1, sx: 0.75, sy: 0.75, sz: 1.0 }, 12));
    parts.push(
      ball(0.215, H, { x: 0.14, y: 0.24, z: -0.225, sx: 1.26, sy: 0.5, sz: 0.74, rz: -0.48 }, 18),
      ball(0.21, H, { x: -0.18, y: 0.255, z: -0.205, sx: 1.0, sy: 0.5, sz: 0.75, rz: 0.6 }, 18),
      // Хоёр навч + шар жимстэй үсний хавчаар
      ball(0.056, 0x3ad160, { x: 0.23, y: 0.235, z: -0.355, sx: 1.65, sy: 0.72, sz: 0.45, rz: -0.5, ry: -0.62 }, 10),
      ball(0.052, 0x5ae276, { x: 0.275, y: 0.185, z: -0.345, sx: 1.55, sy: 0.68, sz: 0.45, rz: -1.12, ry: -0.62 }, 10),
      ball(0.032, 0xffd23c, { x: 0.235, y: 0.19, z: -0.378 }, 10)
    );
    // Өвлийн үслэг малгай
    if (cap === 'toorts') parts.push(cyl(0.34, 0.43, 0.14, trim === 0xffffff ? 0xffc63a : trim, { y: 0.27, z: 0.05 }, 22), cone(0.34, 0.36, deel, { y: 0.51, z: 0.05 }, 22), ball(0.06, 0xd1282b, { y: 0.71, z: 0.05 }, 10));
    else if (cap === 'flower') parts.push(part(new THREE.TorusGeometry(0.375, 0.035, 8, 26), 0x3f9a4a, { y: 0.24, z: 0.03, rx: Math.PI / 2 - 0.15 }), ...Array.from({ length: 11 }, (_, i) => { const a = i / 11 * 6.283; return ball(0.075, [0xffffff, 0xff7aa8, 0xffd84d, 0xa77ae0][i % 4], { x: Math.cos(a) * 0.385, y: 0.25 - Math.sin(a) * 0.055, z: 0.03 + Math.sin(a) * 0.385 }, 10); }));
    else if (cap === 'bunny') parts.push(part(new THREE.TorusGeometry(0.39, 0.025, 8, 24, Math.PI), 0xffffff, { y: 0.06, z: 0.05 }), ...[-1, 1].flatMap(k => [ball(0.1, 0xffffff, { x: k * 0.16, y: 0.68, z: 0.05, sy: 2.6, sz: 0.6, rz: -k * 0.16 }, 14), ball(0.055, 0xff9ab8, { x: k * 0.16, y: 0.67, z: 0.0, sy: 3.3, sz: 0.5, rz: -k * 0.16 }, 12)]));
    else if (cap === 'capy') parts.push(ball(0.41, 0x2f8fd6, { y: 0.17, z: 0.07, sy: 0.88 }, 24), ...[-0.12, 0, 0.12].map(x => ball(0.1, 0xd4f3ff, { x, y: 0.52 + (x ? 0 : 0.05), z: 0.03 }, 12)), ...[-1, 1].flatMap(k => [ball(0.16, 0x2f8fd6, { x: k * 0.5, y: 0.3, z: 0.03, sx: 1.5, sy: 0.72, sz: 0.4, rz: k * -0.42 }, 14), ball(0.1, 0xffa9c4, { x: k * 0.5, y: 0.3, z: -0.035, sx: 1.5, sy: 0.6, sz: 0.3, rz: k * -0.42 }, 12), cyl(0.012, 0.016, 0.26, 0x1c4f8c, { x: k * 0.2, y: 0.6, z: 0.04, rz: k * -0.35 }, 6), ball(0.055, 0xffc63a, { x: k * 0.25, y: 0.74, z: 0.04 }, 12)]));
    else if (W) { parts.push(ball(0.36, 0x0f5236, { y: 0.24, z: 0.05, sy: 0.82 }, 20), part(new THREE.TorusGeometry(0.335, 0.095, 10, 26), 0xf4efe6, { y: 0.215, z: 0.03, rx: Math.PI / 2 - 0.12 }), ball(0.075, 0xf4efe6, { y: 0.55, z: 0.05 }, 12)); for (const k of [-1, 1]) parts.push(ball(0.12, 0xf4efe6, { x: k * 0.36, y: 0.02, z: 0.03, sx: 0.55, sy: 1.35 }, 12)); }
  } else {
    parts.push(ball(0.362, H, { y: 0.05, z: 0.04 }, 18));
    if (hat) parts.push(cyl(0.3, 0.37, 0.12, trim, { y: 0.2, z: 0.02 }, 18), cone(0.29, 0.28, hat, { y: 0.38, z: 0.02 }, 18), ball(0.05, 0xd1282b, { y: 0.54, z: 0.02 }, 8));
    if (grey === 'm') parts.push(cone(0.09, 0.2, H, { y: -0.31, z: -0.27, rx: Math.PI }, 8), box(0.17, 0.03, 0.03, H, { y: -0.09, z: -0.355 }));
    if (grey === 'f' && !scarf) parts.push(ball(0.14, H, { y: 0.12, z: 0.4 }, 12));
    // Эмээ: алчуур, нүдний шил, инээсэн үрчлээ
    if (scarf) parts.push(ball(0.385, scarf, { y: 0.075, z: 0.07 }, 24), part(new THREE.TorusGeometry(0.335, 0.04, 8, 28), trim, { y: 0.03, z: -0.12, rx: -0.2 }), ...[-1, 1].map(k => cone(0.075, 0.2, scarf, { x: k * 0.09, y: -0.36, z: -0.24, rz: k * 0.75 }, 10)), ball(0.06, trim, { y: -0.31, z: -0.26 }, 10),
      ...[[0, 0.42, 0.2], [0.24, 0.3, 0.24], [-0.24, 0.3, 0.24], [0.33, 0.08, 0.24], [-0.33, 0.08, 0.24], [0, 0.2, 0.43], [0.2, 0, 0.4], [-0.2, 0, 0.4], [0.15, 0.42, 0], [-0.15, 0.42, 0]].map(([x, y, z]) => ball(0.032, 0xffffff, { x, y, z }, 8)),
      ...[-1, 1].flatMap(k => [part(new THREE.TorusGeometry(0.085, 0.011, 6, 20), 0xc79a2e, { x: k * 0.13, y: 0.01, z: -0.375, ry: k * -0.25 }), part(new THREE.TorusGeometry(0.05, 0.007, 5, 8, 1.6), 0xd99a78, { x: k * 0.235, y: -0.05, z: -0.3, ry: k * -0.7, rz: k > 0 ? -0.8 : 2.35 })]), box(0.07, 0.011, 0.011, 0xc79a2e, { y: 0.02, z: -0.385 }));
  }
  add(merge(parts), head);
  const limb = (geo, x, y) => { const p = new THREE.Group(); p.position.set(x, y, 0); add(geo, p); root.add(p); return p; };
  // Маргадын цагаан пүүз, бусад нь гутал
  const foot = girl && W ? [cyl(0.095, 0.105, 0.26, 0xb9a184, { y: -0.16 }, 14), ball(0.125, 0xb9a184, { y: -0.27, z: -0.09, sy: 0.62, sz: 1.38 }, 14), part(new THREE.TorusGeometry(0.108, 0.032, 8, 18), 0xf4efe6, { y: -0.06, rx: Math.PI / 2 }), box(0.2, 0.036, 0.37, 0x3a2a20, { y: -0.32, z: -0.05 })] : girl ? [box(0.2, 0.055, 0.37, 0xd8dfe2, { y: -0.305, z: -0.06 }), box(0.185, 0.115, 0.28, 0xffffff, { y: -0.228, z: -0.02 }), ball(0.095, 0xfafcfc, { y: -0.24, z: -0.17, sy: 0.82 }, 12), box(0.12, 0.022, 0.11, 0xe4eaec, { y: -0.168, z: -0.08, rx: 0.35 }), box(0.12, 0.018, 0.022, 0xcbd4d8, { y: -0.18, z: -0.04 }), box(0.12, 0.018, 0.022, 0xcbd4d8, { y: -0.196, z: -0.09 }), cyl(0.078, 0.078, 0.2, 0xffffff, { y: -0.1 }, 12)] : [cyl(0.08, 0.09, 0.26, 0x3a2418, { y: -0.13 }, 10), box(0.16, 0.12, 0.32, 0x3a2418, { y: -0.27, z: -0.05 })];
  const legs = [-1, 1].map(k => limb(merge(foot.map(q => q.clone())), k * 0.13, 0.335));
  const arms = [-1, 1].map(k => limb(merge([cyl(0.075, 0.095, 0.4, deel, { y: -0.19 }, 10), cyl(0.1, 0.1, 0.07, trim, { y: -0.37 }, 10), ball(0.066, skin, { y: -0.43 }, 10), ...(girl && k > 0 ? [cyl(0.018, 0.018, 0.13, skin, { x: 0.03, y: -0.52, rz: 0.3 }, 6), cyl(0.018, 0.018, 0.13, skin, { x: -0.03, y: -0.52, rz: -0.3 }, 6)] : [])]), k * 0.245, 0.93));
  // Анивчих зовхи
  const lids = add(merge([-1, 1].flatMap(k => [ball(0.062, skin, { x: k * 0.13, y: 0.015, z: -0.338, sz: 0.5 }, 10), part(new THREE.TorusGeometry(0.05, 0.009, 5, 10, Math.PI), 0x1c120e, { x: k * 0.13, y: 0.02, z: -0.372, rz: Math.PI, ry: k * -0.32 })])), head);
  lids.visible = lids.castShadow = false; blob(root, 0.55);
  return { root, body, head, legs, arms, lids, stride: 0, wink: Math.random() * 4 };
}
function playClip(e, name, timeScale = 1.0, fade = 0.16) {
  if (!e?.actions) return;
  const nextAct = e.actions[name] || e.actions.Idle;
  if (nextAct && name !== e.curAct) {
    const prevAct = e.actions[e.curAct];
    nextAct.reset().fadeIn(fade).play();
    if (prevAct && prevAct !== nextAct) prevAct.fadeOut(fade);
    e.curAct = name;
  }
  if (nextAct) nextAct.timeScale = timeScale;
}
function walk(p, speed, dt, carry = false, vee = false) {
  p.stride += speed * dt * 3.1;
  const k = Math.min(1, speed / 3), a = Math.sin(p.stride) * 0.75 * k;
  const t = performance.now() / 1000;
  if (p.glb && p.mixer && p.actions) {
    p.lids.visible = false;
    const targetName = p.riding
      ? 'Ride'
      : speed > 0.25
        ? (carry ? 'Carry' : 'Walk')
        : (vee ? 'Wave' : 'Idle');
    playClip(p, targetName, (targetName === 'Walk' || targetName === 'Carry') ? clamp(speed / 2.8, 0.75, 1.6) : 1.0, 0.18);
    p.mixer.update(Math.min(dt, 0.05));
    return;
  }
  p.legs[0].rotation.x = a; p.legs[1].rotation.x = -a;
  p.lids.visible = (t + p.wink) % 3.7 < 0.13;
  p.arms[0].rotation.set(carry ? 0.55 : -a, 0, -0.22); p.arms[1].rotation.set(carry ? 0.55 : a, 0, 0.22);
  if (vee) p.arms[1].rotation.set(0.15, 0, 2.55 + Math.sin(t * 9) * 0.12);
  p.body.position.y = p.head.position.y = 0; p.head.position.y = 1.3 + Math.abs(Math.cos(p.stride)) * 0.05 * k;
  p.head.rotation.z = Math.sin(p.stride) * 0.05 * k + (vee ? 0.16 : 0);
}
const margadLookOpts = q => {
  const deelKey = (q?.deel && q.deel in DEELS) ? q.deel : 'green';
  const [deel, trim, sash] = DEELS[deelKey];
  const hat = (q?.hat && q.hat in HATS) ? q.hat : 'none';
  return { deelKey, deel, trim, sash, hat, winter: W };
};
function attachMargadGlb(a, look = S.look) {
  const targetP = a.p;
  if (!targetP || targetP.glb || targetP.glbLoading) return;
  targetP.glbLoading = true;
  // Hide procedural placeholder immediately so old model never flashes while GLB loads
  targetP.body.visible = targetP.head.visible = targetP.lids.visible = false;
  targetP.legs.forEach(l => { l.visible = false; });
  targetP.arms.forEach(r => { r.visible = false; });
  loadMargadModel().then(glb => {
    targetP.glbLoading = false;
    if (a.p !== targetP || targetP.glb) return;
    targetP.root.add(glb.wrap);
    targetP.glb = glb.wrap;
    targetP.mixer = glb.mixer;
    targetP.actions = glb.actions;
    targetP.curAct = 'Idle';
    applyMargadLook(glb.wrap, margadLookOpts(a.player ? S.look : (a.look ?? look)));
  }).catch(err => {
    targetP.glbLoading = false;
    if (a.p === targetP && !targetP.glb) {
      targetP.body.visible = targetP.head.visible = true;
      targetP.legs.forEach(l => { l.visible = true; });
      targetP.arms.forEach(r => { r.visible = true; });
    }
    console.warn('Could not load margad.glb:', err);
  });
}
const lookOf = q => { const [deel, trim, sash] = DEELS[q?.deel] ?? DEELS.green; return { deel, trim, sash, hair: 0x4b2a19, girl: true, cap: q?.hat in HATS && q.hat !== 'none' ? q.hat : undefined, s: 1.12 }; };

// ---------- Мал ----------
const legsOf = (c, x, z, h, r, hoof = 0x2a211c) => [-1, 1].flatMap(i => [-1, 1].flatMap(j => [cyl(r, r * 0.8, h, c, { x: i * x, y: h / 2, z: j * z }, 7), cyl(r * 0.95, r, 0.07, hoof, { x: i * x, y: 0.035, z: j * z }, 7)].map(q => tagLeg(q, h, j * z, i * j))));
const eyes = (x, y, z, r = 0.036) => [-1, 1].flatMap(k => [ball(r, 0x18100c, { x: k * x, y, z }, 10), ball(r * 0.36, 0xffffff, { x: k * x + k * r * 0.25, y: y + r * 0.3, z: z - r * 0.82 }, 6)]);
const horse = (c, m) => buildHorseParts(c, m);
const BEAST = {
  sheep: { make: 'noos', time: 7, geo: () => mergeBeast([ball(0.32, 0x3a2f29, { y: 0.62, sz: 1.3 }, 12), ...legsOf(0x3a2f29, 0.17, 0.24, 0.42, 0.055), ball(0.195, 0x3d3028, { y: 0.88, z: -0.56, sz: 1.2 }, 14), ball(0.13, 0xfffaf0, { y: 1.04, z: -0.48, sx: 1.15 }, 10), ...[-1, 1].map(k => ball(0.068, 0x3d3028, { x: k * 0.21, y: 0.88, z: -0.49, sx: 1.65, sy: 0.62, rz: k * -0.28 }, 9)), ...[-1, 1].map(k => ball(0.036, 0xffffff, { x: k * 0.095, y: 0.92, z: -0.718 }, 10)), ...[-1, 1].map(k => ball(0.022, 0x100c0a, { x: k * 0.095, y: 0.92, z: -0.745 }, 8)), ...[-1, 1].map(k => ball(0.008, 0xffffff, { x: k * 0.095 + 0.007, y: 0.93, z: -0.761 }, 6))]), wool: () => merge([ball(0.41, 0xfffaf0, { y: 0.7, sz: 1.34 }, 14), ...Array.from({ length: 22 }, (_, i) => ball(0.175 + (i % 3) * 0.022, [0xfffaf0, 0xf2e8d4, 0xfaf3e4][i % 3], { x: Math.sin(i * 2.4) * 0.31, y: 0.72 + Math.cos(i * 1.7) * 0.23, z: (i / 21 - 0.5) * 0.94 }, 10))]), h: 1.48 },
  cow: { make: 'suu', time: 8, geo: () => mergeBeast([ball(0.48, 0xf7f2ea, { y: 0.96, sz: 1.62 }, 18), ball(0.31, 0x453127, { x: 0.27, y: 1.1, z: 0.2 }, 12), ball(0.33, 0x453127, { x: -0.24, y: 1.05, z: -0.25 }, 12), ball(0.21, 0x453127, { x: 0.1, y: 1.29, z: -0.3 }, 10), ...legsOf(0xf7f2ea, 0.24, 0.45, 0.66, 0.095), ball(0.17, 0xf2a8a0, { y: 0.55, z: 0.32, sy: 0.8 }, 10), ball(0.26, 0x453127, { y: 1.28, z: -0.86, sz: 1.16 }, 16), ball(0.18, 0xf5beb0, { y: 1.18, z: -1.1, sy: 0.82 }, 14), ball(0.075, 0xf7f2ea, { y: 1.41, z: -1.1, sy: 1.5, sz: 0.5, rx: 0.35 }, 12), cone(0.052, 0.24, 0xe8dcc0, { x: 0.19, y: 1.55, z: -0.8, rz: -0.58 }, 8), cone(0.052, 0.24, 0xe8dcc0, { x: -0.19, y: 1.55, z: -0.8, rz: 0.58 }, 8), ball(0.085, 0x453127, { x: 0.3, y: 1.36, z: -0.8, sx: 1.6, sy: 0.6 }, 8), ball(0.085, 0x453127, { x: -0.3, y: 1.36, z: -0.8, sx: 1.6, sy: 0.6 }, 8), ...eyes(0.175, 1.36, -1.045, 0.044), cyl(0.025, 0.02, 0.6, 0xf7f2ea, { y: 0.9, z: 0.78, rx: -0.2 }, 6), ball(0.075, 0x453127, { y: 0.6, z: 0.84 }, 8)]), h: 2.08 },
  goat: { make: 'nooluur', time: 9, geo: () => mergeBeast([ball(0.32, 0xdcc3a0, { y: 0.7, sz: 1.5 }, 14), ...legsOf(0xcdb08a, 0.15, 0.28, 0.5, 0.052), cyl(0.095, 0.145, 0.36, 0xdcc3a0, { y: 0.96, z: -0.42, rx: -0.5 }, 10), ball(0.16, 0xe8d2b0, { y: 1.15, z: -0.55, sz: 1.25 }, 14), cone(0.05, 0.2, 0xf6ead2, { y: 0.96, z: -0.68, rx: Math.PI }, 8), ...[-1, 1].flatMap(k => [cyl(0.02, 0.04, 0.26, 0x5a4a3c, { x: k * 0.07, y: 1.38, z: -0.46, rx: 0.4, rz: -k * 0.2 }, 7), cyl(0.008, 0.02, 0.2, 0x5a4a3c, { x: k * 0.1, y: 1.52, z: -0.32, rx: 1.1 }, 7), ball(0.055, 0xdcc3a0, { x: k * 0.165, y: 1.16, z: -0.5, sx: 1.6, sy: 0.52 }, 8)]), ...eyes(0.105, 1.2, -0.67, 0.03)]), wool: () => merge(Array.from({ length: 12 }, (_, i) => ball(0.155, i % 2 ? 0xc79a6c : 0xd6ae80, { x: Math.sin(i * 2.4) * 0.22, y: 0.7 + Math.cos(i * 1.7) * 0.14, z: (i / 11 - 0.5) * 0.78 }, 10))), h: 1.85 },
  mare: { make: 'saam', time: 9, geo: () => mergeBeast(horse(0xb06a34, 0x3a2016)), h: 2.45 },
  camel: { make: 'hoormog', time: 10, geo: () => mergeBeast(buildCamelParts()), h: 2.85 },
};
if (W) {
  for (const [k, make, time] of [['sheep', 'argal', 2.5], ['goat', 'argal', 2.5], ['cow', 'suu', 4], ['camel', 'hoormog', 6]]) Object.assign(BEAST[k], { make, time });
  const cut = i => ({ x: Math.sin(i * 2.4) * 0.55, y: 0.35 + (i % 5) * 0.28, z: Math.cos(i * 2.4) * 0.55 });
  Object.assign(BEAST, {
    horse: { make: 'argal', time: 2.5, h: 2.4, geo: BEAST.mare.geo },
    hay: { make: 'uvs', time: 0.35, h: 2.75, geo: () => mergeBeast([cyl(0.75, 1.1, 1.1, 0xd2a636, { y: 0.55 }, 14), ball(0.8, 0xe3b944, { y: 1.15, sy: 1.05 }, 16), ball(0.62, 0xfafdff, { y: 1.62, sy: 0.72 }, 14), ...Array.from({ length: 34 }, (_, i) => cone(0.05, 0.5, i % 2 ? 0xf0cc62 : 0xc09428, { ...cut(i), x: Math.sin(i * 2.4) * (1.02 - (i % 5) * 0.09), z: Math.cos(i * 2.4) * (1.02 - (i % 5) * 0.09), rx: Math.cos(i * 2.4) * 0.6 + 3, rz: -Math.sin(i * 2.4) * 0.6 }, 4)), cyl(0.03, 0.03, 1.9, 0x8a6240, { x: 1.05, y: 0.95, z: 0.5, rz: 0.25 }, 7)]) },
    ice: { make: 'mos', time: 2.6, h: 1.5, geo: () => mergeBeast([box(0.85, 0.5, 0.6, 0xa9dcf5, { y: 0.25, ry: 0.3 }), box(0.55, 0.42, 0.45, 0xc6ebfb, { x: 0.12, y: 0.66, ry: -0.35 }), box(0.4, 0.34, 0.36, 0x93cfee, { x: -0.62, y: 0.17, z: 0.25, ry: 0.8 })]) },
    sack: { make: 'noos', time: 1.2, h: 1.7, geo: () => mergeBeast([cyl(0.5, 0.45, 0.7, 0xb8814a, { y: 0.35 }, 16), part(new THREE.TorusGeometry(0.5, 0.05, 8, 20), 0x8a5a30, { y: 0.7, rx: Math.PI / 2 }), ...[[0, 0], [0.25, 0.1], [-0.22, 0.14], [0.05, -0.25]].map(([x, z]) => ball(0.25, 0xfffaf0, { x, y: 0.78, z }, 12))]) },
    flour: { make: 'guril', time: 1.2, h: 1.7, geo: () => mergeBeast([box(1.1, 0.6, 0.7, 0xc8562c, { y: 0.32 }), box(1.16, 0.08, 0.76, 0xe8a02c, { y: 0.64 }), box(0.3, 0.3, 0.72, 0x2f8f6a, { y: 0.32, rz: 0.785 }), ball(0.24, 0xefe3cc, { x: -0.25, y: 0.84 }, 12), ball(0.17, 0xc2453a, { x: 0.26, y: 0.76, sx: 1.4 }, 12)]) },
  });
}
for (const b of Object.values(BEAST)) { b.g = b.geo(); b.w = b.wool?.(); }
const two = (k, n, id) => Array.from({ length: n }, () => [k, () => has(id)]);
const HERD = W ? [['hay', () => true, P.hay], ...[[-5, 16.4], [-1.6, 18.2], [2.2, 16.6], [5.4, 17.8]].map(([x, z]) => ['ice', () => has('tea'), { x, z }]), ['sack', () => has('knit'), P.sack], ['flour', () => has('buuz'), P.flour], ['sheep', () => true], ['sheep', () => true], ...two('sheep', 2, 'sheep3'), ...two('cow', 2, 'cow'), ...two('goat', 3, 'goat'), ...two('horse', 2, 'horse'), ...two('camel', 1, 'camel')] : [['sheep', () => true], ['sheep', () => true], ['sheep', () => has('sheep3')], ['sheep', () => has('sheep3')], ['cow', () => has('cow')], ['cow', () => has('cow2')], ['cow', () => has('cow2')], ['goat', () => has('goat')], ['goat', () => has('goat')], ['goat', () => has('goat')], ['mare', () => has('mare')], ['mare', () => has('mare')], ['mare', () => has('mare')], ['camel', () => has('camel')], ['camel', () => has('camel')]];
const drawPlate = (c, w, h, text) => { c.fillStyle = '#12281f'; c.beginPath(); c.roundRect(2, 2, w - 4, h - 4, 18); c.fill(); c.fillStyle = '#fff'; c.font = '700 34px Rubik, sans-serif'; c.textAlign = 'center'; c.fillText(text, w / 2, 45, w - 24); };
const herd = HERD.map(([kind, on, at]) => {
  const b = BEAST[kind], root = new THREE.Group(), [x, z, w, d] = at ? [at.x, at.z, 0, 0] : FIELDS[kind]; scene.add(root);
  const legs = { value: new THREE.Vector2(Math.random() * 6, 0) }; add(b.g, root, softMaterial({ legs })); const wool = b.w && add(b.w, root); blob(root, b.h * 0.42, 1.5);
  const s = sign(96, 96, 0.8); s.position.y = b.h; root.add(s);
  s.draw('i', (c, W, H) => { bubble(c, W, H); icon(c, b.make, 14, 4, 68); });
  const a = { kind, on: () => on() && !a.gone, hunger: 0, sick: 0, root, wool, s, legs, fixed: !!at, x: x + (Math.random() - 0.5) * w * 1.6, z: z + (Math.random() - 0.5) * d * 1.6, a: Math.random() * 6, ready: 1, prog: 0, wait: Math.random() * 3, make: b.make };
  if (at) a.a = kind === 'ice' ? x : 0; else if (W) { a.ready = 0; a.fed = false; }
  if (at && X.at[kind] && kind !== 'ice') { a.name = sign(300, 64, 0.42); a.name.position.y = b.h + 0.75; root.add(a.name); a.name.draw('n', (c, w, h) => drawPlate(c, w, h, GOODS[b.make].name)); }
  a.tx = a.x; a.tz = a.z; return a;
});
/** Зочин тал: байрлалыг эзэн талаас ирсэн мэдээгээр зөөлөн дагуулна. */
function puppet(a, dt) {
  const n = a.net; if (!n || !dt) return 0; const dx = n[0] - a.x, dz = n[1] - a.z, d = Math.hypot(dx, dz), k = d > 6 ? 1 : 1 - Math.exp(-dt * 10);
  a.x += dx * k; a.z += dz * k; a.a += wrap(n[2] - a.a) * (1 - Math.exp(-dt * 12)); a.v = d > 6 || d < 0.03 ? 0 : Math.min(10, d * k / dt); return a.v;
}
const hungry = a => W && !a.fixed && !a.fed && a.ready < 1 && !a.lost && !a.safe && a.root.visible;
/** Шуурга, өлсгөлөнд алдагдсан малыг тэмдэглэнэ. Мөнгөөр буцааж авч болно. */
function setGone(list) { S.gone = list.filter((i, n) => Number.isInteger(i) && herd[i] && !herd[i].fixed && list.indexOf(i) === n); herd.forEach((a, i) => { a.gone = S.gone.includes(i); }); }
function graze(a, dt, time) {
  const b = BEAST[a.kind];
  if (a.fixed) {
    a.ready = Math.min(1, a.ready + dt / b.time); a.prog = Math.max(0, a.prog - dt * 0.5);
    a.root.position.set(a.x, 0, a.z); a.root.rotation.y = a.a; if (a.kind === 'ice') a.root.scale.setScalar(0.35 + a.ready * 0.65);
    if (a.name) a.name.visible = !S.rec && dist(hero, a) < 5; a.s.visible = a.kind !== 'hay' && a.ready >= 1 && !S.rec && a !== S.aim && !S.storm; return;
  }
  const [x, z, w, d] = FIELDS[a.kind];
  if (!W || a.fed) a.ready = Math.min(1, a.ready + dt / b.time);
  if (a.lost || a.safe) { stray(a, dt, time); return; }
  a.prog = Math.max(0, a.prog - dt * 0.5);
  let v = 0;
  if (guest()) v = puppet(a, dt) > 0.25 ? 0.7 : 0; else if (a.sick) v = 0; else if (a.held > 0) a.held -= dt; else if ((a.wait -= dt) <= 0) {
    const dx = a.tx - a.x, dz = a.tz - a.z;
    if (Math.hypot(dx, dz) < 0.2) { a.wait = 2 + Math.random() * 5; a.tx = x + (Math.random() - 0.5) * 2 * w; a.tz = z + (Math.random() - 0.5) * 2 * d; } else {
      a.a += clamp(wrap(Math.atan2(-dx, -dz) - a.a), -2.5 * dt, 2.5 * dt); v = Math.hypot(a.x - x, a.z - z) > Math.hypot(w, d) + 1.5 ? 3.4 : 0.7; a.x -= Math.sin(a.a) * v * dt; a.z -= Math.cos(a.a) * v * dt;
      if (Math.hypot(a.x - x, a.z - z) > Math.hypot(w, d) + 1.5) a.wait = 0;
    }
    for (const o of herd) if (o !== a && o.root.visible) { const q = dist(a, o), m = 1.3; if (q < m && q > 0) { a.x += (a.x - o.x) / q * (m - q) * 2 * dt; a.z += (a.z - o.z) / q * (m - q) * 2 * dt; } }
  }
  a.root.position.set(a.x, a.sick ? -0.22 : v ? Math.abs(Math.sin(a.legs.value.x)) * 0.04 : 0, a.z);
  a.root.rotation.set(0, a.a, v ? Math.sin(time * 7) * 0.03 : 0);
  a.legs.value.x += dt * 7; a.legs.value.y += ((v ? 0.5 : 0) - a.legs.value.y) * Math.min(1, dt * 8);
  if (a.wool) a.wool.scale.setScalar(W ? 1.04 : 0.45 + a.ready * 0.57);
  const eat = hungry(a);
  if (W) a.s.draw(eat ? 'eat' + a.sick : 'i', (c, W2, H2) => { bubble(c, W2, H2, a.sick ? '#ff9c8a' : eat ? '#ffe3dc' : '#fff'); icon(c, eat ? 'uvs' : b.make, a.sick ? 2 : 14, 4, a.sick ? 58 : 68); if (a.sick) { c.fillStyle = '#12281f'; c.font = '800 40px Rubik, sans-serif'; c.textAlign = 'center'; c.fillText(a.sick, W2 - 24, 52); } });
  a.s.visible = (a.ready >= 1 || eat) && !S.rec && a !== S.aim && (a.sick || S.view === 'top' || dist(a, hero) < 15);
  a.s.position.y = b.h + Math.sin(time * 3 + a.x) * 0.06;
}

/** Шуурганд төөрсөн мал: Маргад дэргэд нь очиход араас нь дагана, хороонд орвол аюулгүй. */
function stray(a, dt, time) {
  let v = 0;
  const go = (tx, tz, sp, stop) => { const dx = tx - a.x, dz = tz - a.z, q = Math.hypot(dx, dz); if (q < stop) return; v = Math.min(sp, q * 3); a.a += clamp(wrap(Math.atan2(-dx, -dz) - a.a), -8 * dt, 8 * dt); a.x += dx / q * v * dt; a.z += dz / q * v * dt; };
  const lead = a.lead && (a.lead === hero || mates.has(a.lead.id)) ? a.lead : hero;
  if (guest()) v = puppet(a, dt); else if (a.safe) {
    // Хана нэвтлэхгүй: ард, хажууд нь байвал тойрч урд талын онгорхойгоор орно
    const dx = a.x - P.shed.x, dz = a.z - P.shed.z, k = dx < 0 ? -1 : 1;
    if (a.inside || (a.inside = Math.abs(dx) < 2.1 && dz > -2 && dz < 3)) go(a.tx, a.tz, 3, 0.15); else if (dz < 2.2 && Math.abs(dx) < 3.1) go(P.shed.x + k * 3.6, a.z, 5, 0.1); else if (dz < 2.2) go(P.shed.x + k * 3.6, P.shed.z + 2.8, 5, 0.1); else go(P.shed.x, P.shed.z + 2.5, 5, 0.1);
  } else if (a.follow) v = chase(a, lead.x, lead.z, Math.max(hero.speed * 1.06, lead.v * 0.95), dt, 1.5);
  if (!guest()) for (const o of herd) if (o !== a && (o.lost || o.safe)) { const q = dist(a, o); if (q < 1 && q > 0) { a.x += (a.x - o.x) / q * (1 - q) * 3 * dt; a.z += (a.z - o.z) / q * (1 - q) * 3 * dt; } }
  a.legs.value.x += dt * 13; a.legs.value.y += ((v > 0.3 ? 0.65 : 0) - a.legs.value.y) * Math.min(1, dt * 8);
  a.root.position.set(a.x + (a.lost && !a.follow ? Math.sin(time * 40) * 0.02 : 0), 0, a.z); a.root.rotation.set(0, a.a, 0);
  a.s.draw(a.safe ? 'ok' : a.follow ? 'go' : 'sos', (c, w, h) => { bubble(c, w, h, a.safe ? '#c9f2d8' : a.follow ? '#fff' : '#ffd84d'); c.fillStyle = '#12281f'; c.font = '800 50px Rubik, sans-serif'; c.textAlign = 'center'; c.fillText(a.safe ? '✓' : a.follow ? '♥' : '!', w / 2, 57); });
  a.s.visible = !S.rec && a !== S.aim; a.s.position.y = BEAST[a.kind].h + Math.sin(time * 5) * 0.08;
}

// ---------- Банхар нохой ----------
const dog = { x: 2, z: -4, a: 0, root: new THREE.Group() }; scene.add(dog.root);
const dogLegs = { value: new THREE.Vector2(0, 0) }; blob(dog.root, 0.54, 1.45);
const bankhar = buildBankharParts();
const dogBody = add(mergeBeast(bankhar.bodyParts), dog.root, softMaterial({ legs: dogLegs }));
const tail = new THREE.Group(); tail.position.set(0, 0.62, 0.42); dog.root.add(tail);
add(merge(bankhar.tailParts), tail);
dogBody.visible = false;
tail.visible = false;
loadBankharModel().then(glb => {
  dog.root.add(glb.wrap);
  dog.glb = glb.wrap;
  dog.mixer = glb.mixer;
  dog.actions = glb.actions;
  dog.curAct = glb.actions.TailWagCalm ? 'TailWagCalm' : 'Idle';
  dog.still = 0;
  dog.playfulT = 0;
}).catch(err => {
  dogBody.visible = true;
  tail.visible = true;
  console.warn('Could not load bankhar.glb:', err);
});

// ---------- Мими: үргэлж хамт явдаг найз ----------
const mimi = { x: 0, z: -3, a: 0, v: 0, y: 0, root: new THREE.Group(), legs: { value: new THREE.Vector2(0, 0) }, arms: [], rest: 8 }; scene.add(mimi.root);

// ---------- Унаа морь ----------
const steed = { x: 0, z: 0, a: 0, v: 0, y: 0, root: new THREE.Group(), legs: { value: new THREE.Vector2(0, 0) } }; scene.add(steed.root);
const steedGeo = mergeBeast([...buildHorseParts(0xf6f2ea, 0xa89b8e), ball(0.36, 0x12814f, { y: 1.27, z: 0.02, sy: 0.66, sz: 1.12, sx: 1.18 }, 18), ball(0.28, 0xffc63a, { y: 1.30, z: 0.02, sy: 0.55, sz: 1.14, sx: 1.15 }, 16), ball(0.26, 0xb82830, { y: 1.42, z: 0.02, sy: 0.46, sz: 1.10 }, 16), cyl(0.052, 0.092, 0.25, 0xffc63a, { y: 1.57, z: -0.26 }, 12), cyl(0.052, 0.12, 0.21, 0xffc63a, { y: 1.55, z: 0.31 }, 12), ...[-1, 1].flatMap(k => [box(0.02, 0.4, 0.04, 0x5a3a22, { x: k * 0.40, y: 1.08, z: 0 }), part(new THREE.TorusGeometry(0.085, 0.022, 6, 16), 0xd4dae0, { x: k * 0.40, y: 0.83, z: 0, ry: Math.PI / 2 }), box(0.015, 0.032, 0.82, 0xb82830, { x: k * 0.13, y: 1.72, z: -0.96, rx: -0.22 })])]);
function drawSteed(q, dt) {
  q.legs.value.x += dt * (5 + q.v * 1.1); q.legs.value.y += ((q.v > 0.3 ? 0.75 : 0) - q.legs.value.y) * Math.min(1, dt * 8);
  q.root.position.set(q.x, (q.y ?? 0) + (q.v > 0.3 ? Math.abs(Math.sin(q.legs.value.x)) * 0.09 : 0), q.z); q.root.rotation.y = q.a;
}
add(steedGeo, steed.root, softMaterial({ legs: steed.legs })); blob(steed.root, 0.95, 1.5);
const HOME = { x: -8, z: -4.4 };
/** Морь хүний дэргэд давхцаж зогсохгүй: хажууд нь хүн байвал хамгийн ойрын чөлөөт газар руу холдоно. */
function giveWay(dt) {
  const people = [...helpers.filter(h => h.p.root.visible), P.grandpa], hot = people.find(p => dist(p, steed) < 2.3);
  if (hot && !steed.spot) {
    const spots = []; for (let i = 0; i < 16; i++) for (const r of [3, 3.8]) { const q = { x: hot.x + Math.cos(i * Math.PI / 8) * r, z: hot.z + Math.sin(i * Math.PI / 8) * r }; if (people.every(p => dist(p, q) > 2.8) && solids.every(o => o[3] && !has(o[3]) || Math.hypot(q.x - o[0], q.z - o[1]) > o[2] + 1.1)) spots.push(q); }
    steed.spot = spots.sort((a, b) => dist(a, steed) - dist(b, steed))[0] ?? null; steed.walk = 0;
  }
  if (!steed.spot) return 0;
  const v = chase(steed, steed.spot.x, steed.spot.z, 3.4, dt, 0.3); if (!v || (steed.walk += dt) > 4) steed.spot = null; return v;
}

// ---------- Боловсруулах цэгүүд ----------
const post = (x, z, h = 0.5) => cyl(0.05, 0.05, h, 0x9a6f42, { x, y: h / 2, z }, 6);
const WINTER_STATIONS = [
  { id: 'tea', on: () => has('tea'), pos: P.rack, take: 'mos', make: 'tsai', need: 1, time: 1.9, geo: () => [cyl(0.55, 0.62, 0.7, 0x3b414b, { y: 0.42 }, 20), box(0.42, 0.3, 0.1, 0xff8a24, { y: 0.4, z: 0.58 }), box(0.3, 0.18, 0.12, 0xffd84d, { y: 0.36, z: 0.59 }), cyl(0.7, 0.45, 0.32, 0x23272e, { y: 0.9 }, 22), cyl(0.62, 0.62, 0.03, 0xe2b48a, { y: 1.05 }, 22), cyl(0.09, 0.09, 1.7, 0x3b414b, { x: 0, y: 1.5, z: -0.62 }, 10), cyl(0.03, 0.03, 0.8, 0xc99a62, { x: 0.35, y: 1.35, rz: -0.5 }, 7)] },
  { id: 'knit', on: () => has('knit'), pos: P.felt, take: 'noos', make: 'oims', need: 2, time: 2.4, geo: () => [box(1.7, 0.09, 1, 0xc99a62, { y: 0.55 }), ...[-0.7, 0.7].flatMap(x => [-0.35, 0.35].map(z => post(x, z, 0.55))), ...[[-0.5, 0x12814f], [-0.12, 0xd1282b], [0.24, 0xffc63a]].map(([x, c]) => ball(0.17, c, { x, y: 0.75, z: -0.12 }, 14)), box(0.5, 0.05, 0.4, 0x12814f, { x: 0.45, y: 0.63, z: 0.2 }), ...[-1, 1].map(k => cyl(0.014, 0.014, 0.6, 0xe8ecf0, { x: 0.45 + k * 0.1, y: 0.8, z: 0.2, rz: k * 0.7 }, 6))] },
  { id: 'buuz', on: () => has('buuz'), pos: P.airag, take: 'guril', make: 'buuz', need: 1, time: 2.6, geo: () => [box(1.6, 0.09, 1, 0xc99a62, { y: 0.6 }), ...[-0.65, 0.65].flatMap(x => [-0.35, 0.35].map(z => post(x, z, 0.6))), ...[0, 1, 2].map(i => cyl(0.38, 0.38, 0.17, i % 2 ? 0xd2ac74 : 0xb98a56, { x: -0.3, y: 0.74 + i * 0.18 }, 18)), ...[[-0.45, 0], [-0.2, 0.12], [-0.2, -0.14]].flatMap(([x, z]) => dumpling(x, 1.24, z)), cyl(0.045, 0.045, 0.6, 0xe0b880, { x: 0.45, y: 0.7, z: 0.05, rx: Math.PI / 2 }, 8)] },
];
const stations = (W ? WINTER_STATIONS : [
  { id: 'rack', on: () => has('rack'), pos: P.rack, take: 'suu', make: 'aaruul', need: 1, time: 1.9, geo: () => { const p = []; for (const x of [-0.85, 0.85]) for (const z of [-0.45, 0.45]) p.push(cyl(0.05, 0.06, 1.3, 0x9a6f42, { x, y: 0.65, z }, 7)); for (const y of [0.6, 1.2]) for (let i = 0; i < 6; i++) p.push(box(1.9, 0.04, 0.12, 0xc99a62, { y, z: -0.45 + i * 0.18 })); for (let i = 0; i < 24; i++) p.push(box(0.15, 0.08, 0.1, i % 3 ? 0xf6e6ba : 0xfff3d4, { x: -0.7 + (i % 8) * 0.2, y: 1.26, z: -0.3 + Math.floor(i / 8) * 0.28 })); return p; } },
  { id: 'felt', on: () => has('felt'), pos: P.felt, take: 'noos', make: 'esgii', need: 2, time: 2.4, geo: () => [box(1.9, 0.08, 1.2, 0xc99a62, { y: 0.5 }), ...[-0.8, 0.8].flatMap(x => [-0.45, 0.45].map(z => cyl(0.05, 0.05, 0.5, 0x9a6f42, { x, y: 0.25, z }, 6))), box(1.5, 0.06, 0.9, 0xf4eee2, { y: 0.57 }), part(new THREE.TorusGeometry(0.2, 0.035, 6, 20), 0x2f8f6a, { x: -0.35, y: 0.605, rx: Math.PI / 2 }), part(new THREE.TorusGeometry(0.2, 0.035, 6, 20), 0x2f8f6a, { x: 0.35, y: 0.605, rx: Math.PI / 2 }), cyl(0.13, 0.13, 1.2, 0xe9e2d4, { y: 0.72, z: 0.5, rz: Math.PI / 2 }, 14)] },
  { id: 'airag', on: () => has('mare'), pos: P.airag, take: 'saam', make: 'airag', need: 1, time: 2.6, geo: () => [...[-0.6, 0.6].map(x => cyl(0.05, 0.06, 2, 0x9a6f42, { x, y: 1, z: 0 }, 7)), cyl(0.05, 0.05, 1.4, 0x9a6f42, { y: 1.95, rz: Math.PI / 2 }, 7), ball(0.42, 0x6a4128, { y: 0.8, sy: 1.25, sz: 0.65 }, 16), cyl(0.12, 0.2, 0.4, 0x6a4128, { y: 1.45 }, 12), cyl(0.15, 0.15, 0.06, 0xd9a03a, { y: 1.64 }, 12), cyl(0.028, 0.028, 0.7, 0xc99a62, { y: 1.9 }, 6), part(new THREE.TorusGeometry(0.2, 0.03, 6, 20), 0xd9a03a, { y: 0.8, z: 0.28 })] },
]).map(s => {
  const root = group(s.pos.x, s.pos.z); add(merge(s.geo()), root, s.id === 'tea' ? mat : woodMat);
  const plate = sign(300, 64, 0.42); plate.position.y = 2.5; root.add(plate);
  const outs = Array.from({ length: 6 }, (_, i) => { const m = itemMesh(s.make); m.position.set(1.35 + (i % 2) * 0.42, Math.floor(i / 2) * LIFT[s.make], 0.1); root.add(m); return m; });
  const ins = Array.from({ length: 6 }, (_, i) => { const m = itemMesh(s.take); m.position.set(-1.35 - (i % 2) * 0.42, Math.floor(i / 2) * LIFT[s.take], 0.1); root.add(m); return m; });
  return { ...s, root, plate, ins, outs, inn: 0, out: 0, t: 0, max: 10 };
});

// ---------- Илүүдэл барааны тэрэг ----------
const CART = { x: 12, z: 8.6 }; solids.push([CART.x + 0.5, CART.z, 0.75]);
{
  const c = group(CART.x + 0.5, CART.z), wood = 0xa9743f, dark = 0x7a4e28, wheel = z => [part(new THREE.TorusGeometry(0.4, 0.06, 8, 22), dark, { x: 0.1, y: 0.42, z }), ...[0, 1, 2].map(i => box(0.78, 0.05, 0.05, dark, { x: 0.1, y: 0.42, z, rz: i * Math.PI / 3 }))];
  add(merge([box(1.5, 0.1, 1.15, wood, { y: 0.72 }), ...[-0.56, 0.56].map(z => box(1.5, 0.34, 0.07, wood, { y: 0.92, z })), ...[-0.72, 0.72].map(x => box(0.07, 0.34, 1.15, 0xc48a4e, { x, y: 0.92 })), ...wheel(-0.66), ...wheel(0.66), ...[-0.4, 0.4].map(z => box(0.9, 0.07, 0.07, dark, { x: 1.1, y: 0.62, z, rz: -0.35 })), ball(0.3, 0xe9dcc0, { x: -0.3, y: 1, z: 0.2, sy: 0.8 }, 12), ball(0.27, 0xd8c39a, { x: 0.3, y: 0.98, z: -0.18, sy: 0.8 }, 12)]), c, woodMat);
}
const cartS = sign(170, 110, 0.95); cartS.position.set(CART.x + 0.4, 2.25, CART.z); scene.add(cartS);
cartS.draw('c', (c, w, h) => { bubble(c, w, h, '#ffe9b0'); c.fillStyle = '#12281f'; c.font = '800 44px Rubik, sans-serif'; c.textAlign = 'center'; c.fillText('½', 46, 62); c.font = '800 34px Rubik, sans-serif'; c.fillText('→', 88, 58); c.fillStyle = '#ffc928'; c.beginPath(); c.arc(130, 46, 23, 0, 7); c.fill(); c.strokeStyle = '#b07a10'; c.lineWidth = 3; c.stroke(); c.fillStyle = '#7a5206'; c.font = '700 28px Rubik, sans-serif'; c.fillText('₮', 130, 56); });

// ---------- Лангуу, худалдан авагч ----------
const KINDS = Object.keys(GOODS), stock = {}, shelf = [];
{
  const p = [box(1.3, 0.1, 6.4, 0xd9a868, { y: 0.86 }), box(1.1, 0.8, 6.1, 0xb8814a, { y: 0.42 })];
  for (const z of [-3.1, 3.1]) p.push(cyl(0.06, 0.06, 2.8, 0x8a6240, { x: -0.5, y: 1.4, z }, 7), cyl(0.06, 0.06, 2.4, 0x8a6240, { x: 0.6, y: 1.2, z }, 7));
  if (W) p.push(box(1.35, 0.12, 6.3, 0xfafdff, { x: -0.06, y: 2.72, rz: -0.3 }));
  for (let i = 0; i < 12; i++) p.push(box(1.5, 0.06, 0.54, i % 2 ? 0xffffff : 0x12814f, { y: 2.62, z: -2.98 + i * 0.54, rz: -0.3 }), box(0.05, 0.22, 0.54, i % 2 ? 0xffffff : 0x12814f, { x: 0.72, y: 2.28, z: -2.98 + i * 0.54 }));
  const st = group(12, 1); add(merge(p), st, woodMat);
  KINDS.forEach((k, i) => { for (let j = 0; j < 3; j++) { const m = itemMesh(k); m.position.set(12 + (i % 2 ? 0.3 : -0.3), 0.91 + j * LIFT[k], 1 - 2.55 + Math.floor(i / 2) * (W ? 1.22 : 1.5) + (i % 2) * 0.3); scene.add(m); shelf.push([k, j, m]); } });
}
const coinGeo = cyl(0.17, 0.17, 0.055, 0xffc928, {}, 14), coins = new THREE.InstancedMesh(coinGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.3 }), 48);
{ const o = new THREE.Object3D(); for (let i = 0; i < 48; i++) { o.position.set(P.coins.x + (i % 4 - 1.5) * 0.4, 0.05 + Math.floor(i / 12) * 0.062, P.coins.z + (Math.floor(i / 4) % 3 - 1) * 0.4); o.updateMatrix(); coins.setMatrixAt(i, o.matrix); } coins.castShadow = true; coins.count = 0; coins.frustumCulled = false; scene.add(coins); }
const LOOK = [[0xb3262e, 0xffc63a], [0x2458a8, 0xffc63a], [0x8a3a92, 0xe8e0f0], [0xe08a1e, 0x7a3a12], [0x4a5a78, 0xd8dee8], [0xd86a8a, 0xffffff]];
const buyers = LOOK.map(([deel, sash], i) => {
  const p = person({ deel, trim: sash, sash, hat: i % 3 === 2 ? null : deel, s: i === 4 ? 0.85 : 1.02 }), s = sign(200, 116, 1.05); s.position.y = 2.35; p.root.add(s);
  return { p, s, state: 'off', x: 0, z: 0, a: 0, slot: 0 };
});
const SLOT = i => ({ x: 14.1, z: [1, -0.9, 2.9, -2.6][i] });
const slots = () => (has('newger') ? 4 : has('cow') || has('tea') ? 3 : 2);
const sells = low => KINDS.filter(k => GOODS[k].price && (low || !GOODS[k].low) && herd.some(h => h.on() && h.make === k) || stations.some(s => s.on() && s.make === k));

// ---------- Туслагчид ----------
const agent = (look, x, z) => ({ p: person(look), x, z, a: 0, v: 0, stack: [], meshes: [], cool: 0, cap: 4, speed: 3 });
const hero = Object.assign(agent(lookOf(S.look), 0, -4), { player: true, y: 0, vy: 0 });
attachMargadGlb(hero);
const helpers = [
  Object.assign(agent({ deel: 0x7a3f8a, trim: 0xf0c4e0, sash: 0xffc63a, grey: 'f', scarf: 0xc8385a, s: 0.98 }, P.grandma.x, P.grandma.z), { id: 'emee', jobs: W ? [['tea', 'stall'], ['ice', 'tea'], ['buuz', 'stall'], ['flour', 'buuz'], ['cow', 'stall']] : [['airag', 'stall'], ['rack', 'stall'], ['cow', 'rack'], ['mare', 'airag'], ['cow', 'stall']] }),
  Object.assign(agent({ deel: 0x9a4a24, trim: 0x2a1a12, sash: 0xffc63a, hat: 0x5a2c16 }, 2, -5), { id: 'ah', jobs: W ? [['hay', 'feed'], ['knit', 'stall'], ['sack', 'knit'], ['camel', 'stall'], ['sheep', 'stall'], ['goat', 'stall']] : [['felt', 'stall'], ['goat', 'stall'], ['sheep', 'felt'], ['camel', 'stall'], ['sheep', 'stall']] }),
];
const grandpa = person({ deel: 0x2f5f9a, trim: 0xffc63a, sash: 0xffc63a, hat: 0x24406a, grey: 'm', s: 1.05 }); grandpa.root.position.copy(P.grandpa); grandpa.root.rotation.y = Math.PI;
const ask = sign(96, 96, 0.9); ask.position.copy(P.grandpa).setY(2.6); scene.add(ask);
ask.draw('?', (c, w, h) => { bubble(c, w, h, '#ffd84d'); c.fillStyle = '#12281f'; c.font = '800 56px Rubik, sans-serif'; c.textAlign = 'center'; c.fillText('?', w / 2, 58); });

const emee = helpers[0], ask3 = sign(96, 96, 0.9); scene.add(ask3);
ask3.draw('?', (c, w, h) => { bubble(c, w, h, '#ffb3d1'); c.fillStyle = '#12281f'; c.font = '800 56px Rubik, sans-serif'; c.textAlign = 'center'; c.fillText('?', w / 2, 58); });
const riddling = () => S.riddleIn <= 0 && S.sold >= 3 && !S.storm;

// ---------- Томрох зүйлс ----------
const newger = group(P.newger.x, P.newger.z);
const newgerFallback = buildGer(2.7, 0x1f7a58, W); newgerFallback.visible = false; newger.add(newgerFallback);
loadGerModel(2.7).then(glb => { newger.add(glb.wrap); }).catch(err => { newgerFallback.visible = true; console.warn('Could not load ger.glb:', err); });
// Шагай: 0 хонь (өргөн гүдгэр), 1 морь (нарийн тэгш), 2 ямаа (өргөн хонхор), 3 тэмээ (нарийн хонхор). REST: тал бүрээрээ буухад голын өндөр
const BONE = 0.58, REST = [0.52, 0.56, 0.6, 0.56].map(v => 0.08 + v * BONE / 2);
const stage = group(P.stage.x, P.stage.z), shed = group(P.shed?.x ?? 0, P.shed?.z ?? 0), mat2 = group(P.shagai?.x ?? 0, P.shagai?.z ?? 0), bones = [];
if (W) {
  // Гурван талдаа модон ханатай, сүрэл дэвссэн хороо
  const w = 0xa9794a, p = [cyl0(2.5, 2.5, 0.05, 0xe0c070, { y: 0.03 }, 26)];
  for (const [n, x, z, ry] of [[9, 0, -2.3, 0], [8, -2.5, -0.1, Math.PI / 2], [8, 2.5, -0.1, Math.PI / 2]]) for (let i = 0; i < n; i++) { const k = (i - (n - 1) / 2) * 0.56; p.push(box(0.5, 1.15 + (i % 3) * 0.07, 0.12, i % 2 ? w : 0xb98a56, { x: x + Math.cos(ry) * k, y: 0.6, z: z + Math.sin(ry) * k, ry })); }
  p.push(box(5.4, 0.12, 1.5, 0x8a6240, { y: 1.72, z: -1.8, rx: 0.16 }), box(5.5, 0.16, 1.55, 0xfafdff, { y: 1.85, z: -1.82, rx: 0.16 }), ...[-2.4, 2.4].map(x => cyl(0.07, 0.08, 1.6, 0x8a6240, { x, y: 0.8, z: -1.15 }, 8)), ball0(0.4, 0xe3b944, { x: -1.6, z: -1.5, y: 0.1, sy: 0.7 }, 10));
  add(merge(p), shed);
  // Шагайн дэвсгэр
  add(merge([box(2.3, 0.05, 1.7, 0x12814f, { y: 0.04 }), box(2, 0.06, 1.4, 0xe9ddc6, { y: 0.045 }), box(1.5, 0.065, 0.12, 0xd1282b, { y: 0.05, z: 0.5 }), box(1.5, 0.065, 0.12, 0xd1282b, { y: 0.05, z: -0.5 })]), mat2);
  const bone = shagaiGeo(BONE);
  for (let i = 0; i < 4; i++) { const o = add(bone, mat2); o.rotation.order = 'YXZ'; o.position.set((i - 1.5) * 0.54, REST[i], i % 2 ? -0.2 : 0.2); o.rotation.set(i * Math.PI / 2, 0.3 - i * 0.2, 0); bones.push(o); }
}
{
  const p = [cyl(2.6, 2.7, 0.4, 0xc99a62, { y: 0.2 }, 28), cyl(2.45, 2.45, 0.03, W ? 0xc2352b : 0x2f8f6a, { y: 0.415 }, 28), part(new THREE.TorusGeometry(1.7, 0.08, 6, 30), 0xffd84d, { y: 0.43, rx: Math.PI / 2 })];
  for (let i = 0; i < 8; i++) { if (i === 2) continue; const a = i / 8 * 6.283, x = Math.cos(a) * 2.9, z = Math.sin(a) * 2.9; p.push(cyl(0.04, 0.05, 3, 0xffffff, { x, y: 1.5, z }, 6), box(0.75, 0.45, 0.03, [0xd1282b, 0x2f7fe0, 0xffc63a, 0x12814f][i % 4], { x: x + 0.38, y: 2.7, z })); }
  // Цагаан сарын ширээ: ул боов, бууз
  if (W) p.push(box(1.5, 0.1, 0.9, 0xc8562c, { x: 1.1, y: 0.95, z: 0.9 }), box(1.3, 0.5, 0.7, 0xe8a02c, { x: 1.1, y: 0.68, z: 0.9 }), ...[0, 1, 2, 3, 4].flatMap(i => [0, 1, 2, 3, 4, 5].map(j => ball(0.13, i % 2 ? 0xc98a42 : 0xdba052, { x: 0.8 + Math.cos(j * 1.047 + i * 0.5) * (0.27 - i * 0.03), y: 1.06 + i * 0.12, z: 0.9 + Math.sin(j * 1.047 + i * 0.5) * (0.27 - i * 0.03), sy: 0.55, sx: 1.35 }, 8))), ...[0, 1, 2, 3].map(j => box(0.12, 0.09, 0.12, 0xffffff, { x: 0.8 + (j % 2) * 0.14 - 0.07, y: 1.68, z: 0.84 + (j >> 1) * 0.14 })), cyl(0.3, 0.3, 0.04, 0x2f6fc0, { x: 1.5, y: 1.02, z: 0.9 }, 18), ...[[1.4, 0.8], [1.6, 0.8], [1.5, 1.02]].flatMap(([x, z]) => dumpling(x, 1.11, z)));
  add(merge(p), stage);
  // S.capy: дэвжээний зочин. Мими: од гарагаас ирсэн цэнхэр найз, үргэлж Маргадтай явна.
  const F = 0x2f8fd6, F2 = 0x45a6e6, C = 0xd4f3ff, Y = 0xffc63a; S.capy = group(0, 0, stage); S.capy.position.y = 0.42; S.capy.rotation.y = 0.4; S.capy.scale.setScalar(0.62);
  /** Хөл нь савлаж, гар нь тусдаа хөдөлнө. */
  const mimiParts = () => {
    const mimiHead = ball(0.415, F2, { y: 1.6, sx: 1.13, sy: 0.96 }, 24);
    {
      const mp = mimiHead.attributes.position, mc = mimiHead.attributes.color;
      const baseC = new THREE.Color(F2), blushC = new THREE.Color(0xff86b4), outC = new THREE.Color();
      for (let i = 0; i < mp.count; i++) {
        const px = mp.getX(i), py = mp.getY(i), pz = mp.getZ(i);
        if (pz < 0.08) continue;
        const e = Math.hypot((Math.abs(px) - 0.29) / 0.11, (py - 1.54) / 0.068, (pz - 0.27) / 0.11);
        if (e < 1) {
          const t = 1 - e * e, w = t * t * 0.52;
          outC.copy(baseC).lerp(blushC, w).toArray(mc.array, i * 3);
        }
      }
      mc.needsUpdate = true;
    }
    return [
    ball(0.56, F, { y: 0.78, sx: 0.77, sy: 1.16, sz: 0.73 }, 24), ball(0.43, C, { y: 0.86, z: 0.12, sx: 0.75, sy: 1.03, sz: 0.72 }, 22),
    ...[-0.2, 0.2].flatMap(x => [cyl(0.16, 0.145, 0.34, F, { x, y: 0.17 }), cyl(0.21, 0.23, 0.24, 0x14235c, { x, y: 0.33 }, 20), cyl(0.234, 0.234, 0.036, 0xffffff, { x, y: 0.22 }, 20), ball(0.165, F2, { x, y: 0.075, z: 0.075, sx: 1.08, sy: 0.55, sz: 1.32 }, 12)].map(q => tagLeg(q, 0.45, 0, Math.sign(x)))),
    part(new THREE.SphereGeometry(0.57, 20, 8, 0, 6.3, 1.9, 1.24), 0x14235c, { y: 0.78, sx: 0.81, sy: 1.16, sz: 0.77 }),
    ...[0, 1, 2, 3].map(k => { const a = k * Math.PI / 2; return cone(0.05, 0.155, Y, { x: -Math.sin(a) * 0.084, y: 0.96 + Math.cos(a) * 0.084, z: 0.425, rz: a, sz: 0.4 }, 4); }), ball(0.048, Y, { y: 0.96, z: 0.425, sz: 0.45 }, 12),
    // Толгой, толгойны хөвсгөр үс, өхөөрдөм хацар
    mimiHead, ball(0.255, C, { y: 1.465, z: 0.215, sx: 1.26, sy: 0.74 }, 18),
    ball(0.08, F2, { y: 1.97, z: 0.02, sx: 0.8, sy: 1.15, sz: 0.7, rz: 0.2 }, 10), ball(0.065, F, { x: -0.08, y: 1.95, z: 0.02, sx: 0.75, sy: 1.05, sz: 0.65, rz: 0.55 }, 10), ball(0.065, F, { x: 0.08, y: 1.95, z: 0.02, sx: 0.75, sy: 1.05, sz: 0.65, rz: -0.55 }, 10),
    ball(0.044, 0xff7aa0, { y: 1.56, z: 0.448, sx: 1.32, sy: 0.82 }, 12),
    // Цэвэрхэн инээмсэглэсэн ам ба 2 жижиг шүд
    part(new THREE.TorusGeometry(0.095, 0.013, 6, 18, Math.PI), 0x1c4f8c, { y: 1.485, z: 0.455, rz: Math.PI, rx: 0.2 }),
    ...[-1, 1].map(k => box(0.044, 0.056, 0.022, 0xffffff, { x: k * 0.025, y: 1.385, z: 0.436 })),
    ...[-1, 1].flatMap(k => [
      ball(0.112, 0xffffff, { x: k * 0.175, y: 1.69, z: 0.318, sy: 1.14, sz: 0.5 }, 16),
      ball(0.082, 0x8a3fd0, { x: k * 0.165, y: 1.685, z: 0.362, sy: 1.12, sz: 0.4 }, 14),
      ball(0.062, 0xb26bff, { x: k * 0.162, y: 1.67, z: 0.368, sy: 0.82, sz: 0.36 }, 12),
      ball(0.048, 0x101820, { x: k * 0.16, y: 1.685, z: 0.386, sy: 1.1, sz: 0.4 }, 12),
      ball(0.022, 0xffffff, { x: k * 0.16 + 0.023, y: 1.718, z: 0.404, sz: 0.4 }, 8),
      ball(0.01, 0xffffff, { x: k * 0.16 - 0.018, y: 1.658, z: 0.402, sz: 0.4 }, 6),
      ball(0.19, F, { x: k * 0.56, y: 1.48, z: -0.02, sx: 1.9, sy: 0.72, sz: 0.4, rz: k * -1.2 }, 16),
      ball(0.12, 0xffd98a, { x: k * 0.57, y: 1.46, z: 0.05, sx: 1.9, sy: 0.62, sz: 0.3, rz: k * -1.2 }, 14),
      cyl(0.013, 0.018, W ? 0.5 : 0.3, 0x1c4f8c, { x: k * (W ? 0.25 : 0.19), y: W ? 2.12 : 2.06, z: 0.02, rz: k * -0.35 }, 7),
      box(0.13, 0.46, 0.34, 0xd1282b, { x: k * 0.33, y: 1.09, z: -0.05, rz: k * 0.35 }),
    ])
    ];
  };
  // Наадмын бөх Бондоо: бондгор тарвага. Цагаан сарын зочин Цоохор: цоохор ирвэсний бамбарууш.
  const eyes = (iris, y, z) => [-1, 1].flatMap(k => [ball(0.088, 0xffffff, { x: k * 0.16, y, z, sy: 1.15, sz: 0.5 }, 14), ball(0.064, iris, { x: k * 0.155, y: y - 0.004, z: z + 0.032, sy: 1.1, sz: 0.4 }, 12), ball(0.04, 0x101820, { x: k * 0.152, y: y - 0.004, z: z + 0.05, sy: 1.1, sz: 0.4 }, 10), ball(0.019, 0xffffff, { x: k * 0.152 + 0.02, y: y + 0.026, z: z + 0.067, sz: 0.4 }, 7), ball(0.009, 0xffffff, { x: k * 0.152 - 0.015, y: y - 0.02, z: z + 0.066, sz: 0.4 }, 6)]);
  const smile = (y, z) => part(new THREE.TorusGeometry(0.075, 0.013, 6, 14, Math.PI), 0x5a2c1c, { y, z, rz: Math.PI, rx: 0.2 });
  const bondoo = () => { const A = 0xc58a4e, B = 0xf0cf9a, D = 0x7a4a28; return [
    ball(0.62, A, { y: 0.8, sx: 0.95, sy: 1.08, sz: 0.86 }, 22), ball(0.5, B, { y: 0.84, z: 0.2, sx: 0.86, sy: 1, sz: 0.72 }, 20), ...[-0.24, 0.24].flatMap(x => [cyl(0.18, 0.17, 0.32, A, { x, y: 0.2 }), ball(0.2, D, { x, y: 0.09, z: 0.09, sy: 0.5, sz: 1.35 }, 12)]),
    part(new THREE.SphereGeometry(0.64, 20, 8, 0, 6.3, 1.95, 0.75), 0x2f6fd0, { y: 0.8, sx: 0.96, sy: 1.08, sz: 0.94 }), part(new THREE.TorusGeometry(0.575, 0.035, 6, 26), 0xffc63a, { y: 0.56, rx: Math.PI / 2, sy: 0.93 }),
    ball(0.42, A, { y: 1.62, sx: 1.08, sy: 0.92, sz: 0.95 }, 22), ...[-1, 1].flatMap(k => [ball(0.17, B, { x: k * 0.17, y: 1.49, z: 0.25, sy: 0.82, sz: 0.8 }, 14), ball(0.11, D, { x: k * 0.33, y: 1.93, z: -0.02, sz: 0.55 }, 12), ball(0.065, 0xf3b9a0, { x: k * 0.325, y: 1.93, z: 0.035, sz: 0.4 }, 10), ball(0.07, 0xff9c8a, { x: k * 0.31, y: 1.53, z: 0.27, sz: 0.4 }, 10),
      box(0.05, 0.1, 0.03, 0xffffff, { x: k * 0.028, y: 1.37, z: 0.385 }), cyl(0.12, 0.135, 0.74, A, { x: k * 0.7, y: 1.16, rz: k * 1.9 }, 12), ball(0.14, D, { x: k * 1.04, y: 1.28 }, 12), box(0.15, 0.5, 0.36, 0xd1282b, { x: k * 0.42, y: 1.08, z: -0.06, rz: k * 0.35 }), ...[-0.05, 0.03, 0.11].map(q => box(0.09, 0.012, 0.01, D, { x: k * 0.36, y: 1.47 + q * 0.5, z: 0.36, ry: k * 0.7, rz: k * q * 2 }))]),
    ball(0.068, 0x3a2418, { y: 1.575, z: 0.425, sx: 1.25, sy: 0.8 }, 10), smile(1.47, 0.41), ...eyes(0x6a3a1c, 1.7, 0.335), cone(0.17, 0.6, D, { y: 0.55, z: -0.72, rx: -2 }, 12), ball(0.15, D, { y: 0.67, z: -0.98 }, 12),
    cyl(0.31, 0.36, 0.13, 0xd1282b, { y: 1.985 }, 18), cone(0.27, 0.26, 0x2f6fd0, { y: 2.17 }, 18), ball(0.05, 0xffc63a, { y: 2.31 }, 10)]; };
  const tsoohor = () => { const A = 0xe4e6ea, B = 0xffffff, D = 0x59616e, R = 0xb8325a, Y2 = 0xffd06a, dot = (x, y, z, q = 0.05) => ball(q, D, { x, y, z, sx: 1.1, sy: 0.85, sz: 0.85 }, 8); return [
    ...[-0.18, 0.18].flatMap(x => [cyl(0.14, 0.13, 0.3, A, { x, y: 0.17 }), ball(0.17, B, { x, y: 0.09, z: 0.07, sy: 0.55, sz: 1.3 }, 12)]), part(new THREE.CylinderGeometry(0.33, 0.52, 0.98, 22), R, { y: 0.78 }), cyl(0.53, 0.545, 0.08, Y2, { y: 0.32 }, 22), cyl(0.452, 0.482, 0.13, Y2, { y: 0.72 }, 22), box(0.07, 0.5, 0.05, Y2, { x: 0.11, y: 1.03, z: 0.36, rz: 0.4, rx: -0.2 }), cyl(0.25, 0.3, 0.12, B, { y: 1.27 }, 18),
    ball(0.42, A, { y: 1.62, sx: 1.12, sy: 0.92 }, 22), ...[-1, 1].flatMap(k => [ball(0.13, B, { x: k * 0.1, y: 1.485, z: 0.33, sy: 0.78, sz: 0.75 }, 12), ball(0.13, A, { x: k * 0.31, y: 1.94, sz: 0.55 }, 12), ball(0.08, 0xffb6c8, { x: k * 0.305, y: 1.94, z: 0.04, sz: 0.4 }, 10), ball(0.06, 0xffa6b4, { x: k * 0.31, y: 1.54, z: 0.29, sz: 0.4 }, 10), dot(k * 0.12, 1.985, 0.15), dot(k * 0.26, 1.85, 0.25, 0.045), dot(k * 0.42, 1.7, 0.14), dot(k * 0.43, 1.56, 0.1, 0.045), dot(k * 0.36, 1.8, -0.2, 0.06), dot(k * 0.15, 1.9, -0.27, 0.06), dot(k * 0.3, 1.58, -0.29, 0.06),
      cyl(0.125, 0.16, 0.6, R, { x: k * 0.45, y: 0.98, z: 0.22, rx: -1.05, rz: k * 0.25 }, 12), ball(0.12, B, { x: k * 0.4, y: 1.12, z: 0.53 }, 12)]),
    ball(0.055, 0xff7a90, { y: 1.555, z: 0.44, sx: 1.25, sy: 0.75 }, 10), smile(1.465, 0.43), ...eyes(0x2fa59a, 1.69, 0.335), ...[0, 1, 2, 3, 4, 5, 6].map(q => ball(0.12 - (q === 6 ? 0.01 : 0), q % 2 ? D : A, { x: 0.12 + Math.sin(q * 0.42) * 0.42, y: 0.4 + q * q * 0.024, z: -0.5 - Math.sin(q * 0.5) * 0.28 }, 12)),
    cyl(0.33, 0.37, 0.14, 0xffffff, { y: 2.0 }, 18), cone(0.3, 0.3, R, { y: 2.2 }, 18), ball(0.055, Y2, { y: 2.36 }, 10), box(0.98, 0.05, 0.24, 0x8fd0ff, { y: 1.2, z: 0.58, rx: 0.3 }), ...[-1, 1].map(k => box(0.1, 0.5, 0.22, 0x8fd0ff, { x: k * 0.45, y: 0.96, z: 0.6 }))]; };
  add(merge(W ? tsoohor() : bondoo()), S.capy);
  // Маргадыг банхартай хамт дагадаг Мими
  const inner = new THREE.Group(); inner.rotation.y = Math.PI; inner.scale.setScalar(0.5); mimi.root.add(inner); mimi.inner = inner; blob(mimi.root, 0.36, 1.2);
  add(mergeBeast(mimiParts()), inner, softMaterial({ legs: mimi.legs }));
  // Гэрэлтдэг алтан антен (пост-процессинг шаарддаггүй хөнгөн гэрэл)
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffe055, emissive: 0xffc824, emissiveIntensity: 0.85, roughness: 0.25 });
  const bulbGeo = new THREE.SphereGeometry(0.066, 14, 12);
  for (const k of [-1, 1]) {
    const bx = k * (W ? 0.34 : 0.245), by = W ? 2.38 : 2.22;
    const bulb = new THREE.Mesh(bulbGeo, bulbMat); bulb.position.set(bx, by, 0.02); inner.add(bulb);
    const halo = glowHalo(0xffe066, 0.38, 0.72); halo.position.set(bx, by, 0.02); inner.add(halo);
  }
  if (W) add(merge([ball(0.6, 0x2458a8, { y: 0.84, sx: 0.8, sy: 0.95, sz: 0.8 }, 22), cyl(0.485, 0.485, 0.14, Y, { y: 0.78 }, 22), box(0.08, 0.5, 0.05, Y, { x: 0.1, y: 1.12, z: 0.42, rz: 0.4, rx: -0.45 }), cyl(0.33, 0.37, 0.13, 0x6a4a34, { y: 1.88 }, 18), cone(0.3, 0.3, 0x2458a8, { y: 2.08 }, 18)]), inner);
    mimi.arms = [-1, 1].map(k => { const p = new THREE.Group(); p.position.set(k * 0.37, 1.18, 0); add(merge([cyl(0.105, 0.12, 0.5, W ? 0x2458a8 : F, { y: -0.24 }, 12), ball(0.125, F2, { y: -0.5 }, 12)]), p); inner.add(p); return p; });
  inner.visible = false;
  loadMimiModel().then(glb => {
    mimi.root.add(glb.wrap);
    mimi.glb = glb.wrap;
    mimi.mixer = glb.mixer;
    mimi.actions = glb.actions;
    mimi.curAct = 'Idle';
  }).catch(err => {
    inner.visible = true;
    console.warn('Could not load mimi.glb:', err);
  });
}

// ---------- Худалдаж авах тэмдэг ----------
const makePad = u => {
  const t = canvasTexture(320, 256, () => {}), c = t.image.getContext('2d');
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.75, 2.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.position.set(u.x, 0.05, u.z); scene.add(m);
  return Object.assign(u, { m, draw() {
    const left = Math.ceil(u.cost - (S.paid[u.id] || 0)), can = S.money >= left, key = left + '|' + can + u.name;
    if (this.key === key) return; this.key = key;
    c.clearRect(0, 0, 320, 256); c.fillStyle = can ? 'rgba(18,129,79,.92)' : 'rgba(18,40,31,.72)'; c.beginPath(); c.roundRect(10, 10, 300, 236, 34); c.fill();
    const f = 1 - left / u.cost; if (f > 0) { c.save(); c.clip(); c.fillStyle = '#e0a800'; c.fillRect(10, 246 - 236 * f, 300, 236 * f); c.restore(); }
    c.setLineDash([20, 13]); c.lineWidth = 7; c.strokeStyle = '#fff'; c.beginPath(); c.roundRect(20, 20, 280, 216, 26); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '700 35px Rubik, sans-serif';
    const w = u.name.split(' '), lines = []; for (const q of w) { if (lines.length && c.measureText(lines.at(-1) + ' ' + q).width < 262) lines[lines.length - 1] += ' ' + q; else lines.push(q); }
    lines.forEach((l, i) => c.fillText(l, 160, (lines.length > 1 ? 82 : 102) + i * 40, 264));
    c.fillStyle = '#ffd84d'; c.font = '800 44px Montserrat, Rubik, sans-serif'; c.fillText(money(left), 160, 200, 264); t.needsUpdate = true;
  } });
};
const pads = UPGRADES.map(u => makePad({ ...u }));
// Алдсан малаа буцааж авах тэмдэг. Эхний алдсан малыг санал болгоно.
const PRICE = { sheep: 1000, goat: 1500, cow: 3000, horse: 3500, camel: 7000 }, back = makePad({ id: 'back', name: '', cost: 1, x: -4.6, z: -4.6, needs: [] }), allPads = [...pads, back];
const openPads = () => { const q = pads.filter(p => !has(p.id) && p.needs.every(has)); if (S.gone?.length) { const k = herd[S.gone[0]].kind; back.name = `${X.back} ${X.beast[k]}`; back.cost = PRICE[k]; q.push(back); } return q; };

const arrow = add(merge([cone(0.34, 0.55, 0xffd84d, { y: 0.27, rx: Math.PI }, 4), box(0.2, 0.42, 0.2, 0xffd84d, { y: 0.72 })]), scene, new THREE.MeshBasicMaterial({ vertexColors: true })); arrow.castShadow = false;
const pointer = add(cone(0.24, 0.6, 0xffd84d, { rx: -Math.PI / 2, z: -1.15, y: 0.08, sy: 0.3 }, 3), scene, new THREE.MeshBasicMaterial({ vertexColors: true })); pointer.castShadow = false;
const fx = new Particles(scene, 300, 0.2, { gravity: 6 });
const flying = [];
const fly = (k, from, to) => { const m = k === 'coin' ? new THREE.Mesh(coinGeo, coins.material) : itemMesh(k); m.position.copy(from); scene.add(m); flying.push({ m, from: from.clone(), to, t: 0 }); };

// ---------- Хадгалалт ----------
function save() { if (!guest()) store.set(SAVE, { money: Math.floor(S.money + S.pile), got: S.got, paid: S.paid, clips: S.clips, followers: S.followers, sold: S.sold, quiz: S.quiz, riddle: S.riddle, star: S.star, snowed: S.snowed, wins: S.wins, gone: S.gone, rich: S.rich }); }
addEventListener('pagehide', () => { if (g.mode === 'play') save(); });
function start() {
  for (const b of herd) b.net = null; for (const h of [...helpers, ...buyers]) h.net = null;
  if (S.live) save();
  S.storm = null; S.stormIn = 120; S.game = null; S.boneIn = 0; S.sx = S.sz = 0; duel.hidden = fest.hidden = true; S.guest = null; S.guestIn = 2; S.teaIn = 0; S.boost = 0; S.stageIn = 3; S.shootIn = 3; dog.root.visible = true; for (const a of herd) { a.lost = a.safe = a.follow = a.home = false; a.hunger = a.sick = 0; if (W && !a.fixed) { a.fed = false; a.ready = 0; } }
  const d = guest() ? null : store.get(SAVE, null);
  Object.assign(S, { money: 0, got: {}, paid: {}, clips: [], followers: 0, sold: 0, quiz: 0, riddle: 0, star: 0, snowed: 0, wins: 0, gone: [], rich: 0 }, d, { pile: 0, hint: '', live: false, rec: 0, card: false, spawn: 0, askIn: 25, riddleIn: 12, snowIn: 6, dig: null, saveIn: 5, t: 0, tune: 0, payT: 0 });
  setGone(W && Array.isArray(S.gone) ? S.gone : []); S.bigIn = 0; S.fetch = 0;
  for (const q of drifts) q.left = q.show = 0;
  closeCard(); rec.hidden = true; document.body.classList.remove('rec');
  for (const k of KINDS) stock[k] = 0;
  for (const s of stations) s.inn = s.out = s.t = 0;
  for (const b of buyers) { b.state = 'off'; b.p.root.visible = false; }
  [[hero, 1.4, -3.6], [emee, P.grandma.x, P.grandma.z], [helpers[1], 3, -5]].forEach(([a, x, z]) => { a.stack.length = 0; Object.assign(a, { x, z, v: 0, a: Math.PI }); });
  Object.assign(dog, { x: 0.2, z: -2.8, a: Math.PI + 0.25 }); Object.assign(mimi, { x: 0.95, z: -2.7, a: Math.PI, job: null, bag: null, rest: 8 }); hero.ride = false; hero.y = hero.vy = 0; Object.assign(steed, HOME, { a: -0.6, v: 0, y: 0, call: false }); S.yaw = 0; S.pitch = 0.34; S.dress = false; wear.hidden = true;
  document.getElementById('playKeys').textContent = d ? L.more : L.go;
  fresh.hidden = !d; fresh.armed = false; fresh.textContent = L.reset;
  apply();
}
function apply() {
  for (const a of herd) a.root.visible = a.on();
  dog.root.visible = mimi.root.visible = grandpa.root.visible = true;
  for (const k in fences) fences[k].visible = herd.some(a => a.kind === k && a.on());
  for (const s of stations) s.root.visible = s.on();
  helpers.forEach(h => { h.p.root.visible = has(h.id) || h === emee; });
  shed.visible = has('shed'); mat2.visible = has('shagai'); if (W) { shed.visible &&= W; } newger.visible = has('newger'); stage.visible = crowd.visible = has('naadam'); range.visible = !W && has('naadam'); for (const p of [...visitors, ...fans]) p.root.visible = has(p.need);
  hero.cap = 4 + (has('bag1') ? 4 : 0) + (has('bag2') ? 6 : 0); hero.speed = has('shoes') ? 6.6 : 5;
  const open = openPads(); for (const p of allPads) p.m.visible = open.includes(p);
}
function buy(p) {
  if (p === back) {
    const a = herd[S.gone[0]]; delete S.paid.back; Object.assign(a, { hunger: 0, sick: 0, fed: true, lost: false, safe: false, home: false, follow: false, wait: 1, x: p.x, z: p.z }); [a.tx, a.tz] = FIELDS[a.kind]; setGone(S.gone.slice(1)); apply(); save();
    fx.burst(40, V(p.x, 1, p.z), 0xffd84d, 3, 1); sound.trick(); g.toast(`${X.backDone} ${X.beast[a.kind]}`); voice.say('yay', { gap: 25 }); return;
  }
  S.got[p.id] = true; delete S.paid[p.id];
  apply(); save();
  fx.burst(60, V(p.x, 1, p.z), 0xffd84d, 4, 1); sound.trick();
  g.toast(p.done ?? p.name); voice.say(p.id === 'naadam' ? (W ? 'w_win' : 'win') : 'yay', { gap: p.id === 'naadam' ? 0 : 25 });
  hero.stackPop = 1;
  if (p.id === 'naadam') { S.party = 6; fx.burst(120, V(P.stage.x, 3, P.stage.z), 0xff5a7a, 6, 1.6); }
  if (FACTS[p.id]) setTimeout(() => { if (g.mode === 'play') card(...FACTS[p.id]); }, 1100);
}

// ---------- Ажил ----------
const top = a => V(a.x, 1 + a.stack.length * 0.2, a.z);
const give = (a, k, from) => { a.stack.push(k); fly(k, from, () => top(a)); a.cool = 0.13; if (a.player) sound.tone(420 + a.stack.length * 40, 620 + a.stack.length * 40, 0.09, 0.1, 'triangle'); };
const drop = (a, k, to) => { a.stack.splice(a.stack.lastIndexOf(k), 1); fly(k, top(a), () => to); a.cool = 0.13; if (a.player) sound.thump(0.18, 1500); };
const asked = k => buyers.some(b => (b.state === 'come' || b.state === 'wait') && b.kind === k && stock[k] < b.n) || (S.guest?.k === k && has('newger')), nearCart = a => dist(a, CART) < 1.9;
/** Хүн хүсээгүй барааг хагас үнээр авна. Зогссон үед л авч, захиалгатай барааг үлдээнэ. */
function trade(a, dt) {
  a.calm = nearCart(a) && !a.ride && a.v < 0.4 ? (a.calm ?? 0) + dt : 0; if (a.calm < 0.7 || a.cool > 0) return;
  const k = a.stack.findLast(q => !asked(q)); if (!k) { if (a.player && a.stack.length && a.calm < 0.7 + dt * 1.5) g.toast(X.cartNo); return; }
  drop(a, k, V(CART.x, 1, CART.z)); a.cool = 0.2; const pay = Math.max(50, Math.round((GOODS[k].price ?? 300) / 20) * 10); S.money += pay; fly('coin', V(CART.x, 1.2, CART.z), () => V(a.x, 1.2, a.z)); if (a.player) sound.tone(880, 1180, 0.09, 0.07, 'triangle');
}
const nearStall = a => Math.abs(a.x - 12) < 2.1 && a.z > -2.9 && a.z < 4.9 && a.x < 12;
/** Хэрэгтэй хэмжээнээс илүү өвс, мөс авахгүй. */
function room(a, h) {
  if (!h.fixed) return true;
  const n = a.stack.filter(k => k === h.make).length;
  if (h.kind === 'hay') return n < herd.filter(hungry).reduce((t, q) => t + (q.sick || 1), 0);
  const s = stations.find(q => q.take === h.make); return n < s.max - s.inn;
}
/** only: туслагч зөвхөн очсон газраа ажиллана. */
function work(a, dt, only) {
  a.cool -= dt; a.busy = null;
  if (a.stack.length < a.cap) {
    let best = null; for (const h of herd) if (h.root.visible && h.ready >= 1 && !h.lost && !h.safe && (!only || only === h) && dist(a, h) < 1.9 && room(a, h) && (!best || dist(a, h) < dist(a, best))) best = h;
    if (best) { a.busy = best; best.held = 0.4; best.prog += dt * (1 / 0.6 + 0.5); if (best.prog >= 1) { best.prog = best.ready = 0; best.fed = false; give(a, best.make, V(best.x, 1, best.z)); fx.burst(8, V(best.x, 1, best.z), 0xffffff, 1.4, 0.5); if (a.player && best.kind === 'sheep') sound.tone(520, 430, 0.28, 0.06, 'sawtooth'); } }
  }
  if (a.cool > 0) return;
  if (W && a.stack.includes('uvs')) for (const h of herd) if (hungry(h) && dist(a, h) < 2 && (!only || only === h)) { drop(a, 'uvs', V(h.x, 0.6, h.z)); h.hunger = 0; if (h.sick) { if (--h.sick) { a.cool = 0.45; return; } sound.star(3); g.toast(`${X.healed} ${X.beast[h.kind]}`); } h.fed = true; h.held = 1.2; fx.burst(6, V(h.x, 1.4, h.z), 0xff7a9a, 1.4, 0.7); return; }
  for (const s of stations) if (s.on() && (!only || only === s) && dist(a, s.pos) < 2.35) {
    if (s.inn < s.max && a.stack.includes(s.take)) { drop(a, s.take, V(s.pos.x - 1.4, 0.6, s.pos.z)); s.inn++; return; }
    if (s.out > 0 && a.stack.length < a.cap && (!only || !a.stack.includes(s.take))) { s.out--; give(a, s.make, V(s.pos.x + 1.4, 0.6, s.pos.z)); return; }
  }
  if (nearStall(a) && (!only || only === 'stall')) { const k = a.stack.findLast(q => GOODS[q].price && stock[q] < 20 && (!GOODS[q].low || ((a.player || a.mate) && a.stack.length >= a.cap))); if (k) { drop(a, k, V(12, 1, a.z)); stock[k]++; } }
}
function collide(a) {
  for (const [x, z, r, need] of solids) { if (need && !has(need)) continue; const dx = a.x - x, dz = a.z - z, d = Math.hypot(dx, dz), m = r + 0.35; if (d < m && d > 0) { a.x += dx / d * (m - d); a.z += dz / d * (m - d); } }
}
function helper(h, dt) {
  // Эмээ оньсого асуухаар бол хүүхэд ойртоход зогсоод хүлээнэ
  if (h === emee && (!has(h.id) || riddling() && team().some(a => !a.ride && dist(a, h) < 3))) { h.v = 0; const a = team().sort((p, q) => dist(p, h) - dist(q, h))[0], near = a && dist(a, h) < 6; h.a += clamp(wrap((near ? Math.atan2(-(a.x - h.x), -(a.z - h.z)) : Math.PI) - h.a), -4 * dt, 4 * dt); return; }
  if (!has(h.id)) return;
  const target = n => stations.find(s => s.id === n), can = (from, to) => {
    if (to === 'feed') return herd.filter(hungry).length > 1 && !S.storm ? herd[0] : null;
    if (to !== 'stall' && !(target(to).on() && target(to).inn < 6)) return null;
    const s = target(from); if (s) return s.on() && s.out >= 2 && stock[s.make] < 14 ? s : null;
    const kind = BEAST[from].make; if (to === 'stall' && (!GOODS[kind].price || stock[kind] > 8)) return null;
    return herd.filter(q => q.kind === from && q.root.visible && q.ready >= 1 && !q.lost && !q.safe).sort((p, q) => dist(h, p) - dist(h, q))[0];
  };
  let goal = null, at = null;
  if (h.job?.[1] === 'feed' && h.stack.length) {   // өвс тараах
    const q = herd.filter(hungry).sort((a, b) => dist(h, a) - dist(h, b))[0]; h.v = 0;
    if (!q) { h.stack.length = 0; h.job = null; h.feeding = false; return; }
    if (h.stack.length >= Math.min(h.cap, herd.filter(hungry).length)) h.feeding = true;
    const to = h.feeding ? q : herd[0]; if (dist(h, to) > 1.6) move(h, Math.atan2(-(to.x - h.x), -(to.z - h.z)), h.speed, dt);
    collide(h); work(h, dt, to); return;
  }
  h.feeding = false;
  if (h.stack.length && (h.full || h.stack.length >= h.cap)) h.full = true;
  if (!h.stack.length) { h.full = false; h.job = null; }
  if (!h.full) { const list = h.job ? [h.job] : h.jobs; for (const j of list) { goal = can(...j); if (goal) { h.job = j; break; } } if (!goal && h.stack.length) h.full = true; }
  if (h.full && h.job) { goal = h.job[1] === 'stall' ? 'stall' : target(h.job[1]); if (goal !== 'stall' && goal.inn >= goal.max) goal = 'stall'; if (goal === 'stall' && !h.stack.some(k => GOODS[k].price)) goal = target(h.job[1]); }
  at = goal === 'stall' ? { x: 10.6, z: 1.5 } : goal?.pos ?? goal;
  h.v = 0;
  if (at && !(goal === 'stall' ? nearStall(h) : dist(h, at) < (goal.pos ? 1.9 : 1.5))) move(h, Math.atan2(-(at.x - h.x), -(at.z - h.z)), h.speed, dt);
  collide(h);
  if (goal) work(h, dt, goal);
}
function move(a, dir, v, dt) { a.a += clamp(wrap(dir - a.a), -11 * dt, 11 * dt); a.v = v; a.x -= Math.sin(dir) * v * dt; a.z -= Math.cos(dir) * v * dt; }

// ---------- Цасан шуурга ----------
const flock = () => herd.filter(a => a.lost);
function beginStorm() {
  const out = herd.filter(a => !a.fixed && a.root.visible), all = out.filter(a => !a.sick).sort(() => Math.random() - 0.5).slice(0, Math.min(5, 2 + Object.keys(S.got).length / 3 | 0));
  for (const a of all) {
    let x, z, n = 0; do { x = -17 + Math.random() * 26; z = -8 + Math.random() * 21; } while (n++ < 60 && (Math.hypot(x - P.shed.x, z - P.shed.z) < 6 || solids.some(s => Math.hypot(x - s[0], z - s[1]) < s[2] + 0.9) || all.some(b => b !== a && b.lost && Math.hypot(b.x - x, b.z - z) < 4)));
    Object.assign(a, { lost: true, safe: false, follow: false, home: false, lead: null, x, z });
  }
  // Төөрөөгүй мал өөрсдөө хороондоо гүйж орно: гадаа үлдсэн мал бүр дагадаг
  out.filter(a => !a.lost).forEach((a, i) => Object.assign(a, { safe: true, home: true, follow: false, inside: false, tx: P.shed.x - 1.5 + (i % 4), tz: P.shed.z - 0.9 + Math.floor(i / 4) * 1.4 }));
  for (const b of buyers) if (b.state !== 'off') b.state = 'leave';   // үйлчлүүлэгчид гэр гэр рүүгээ буцна
  S.storm = { t: 60, n: all.length }; S.said = 'storm'; S.sayIn = 8; warn();
}
/** Эхлээд сүртэй дохио, дараа нь Маргад хэлнэ. */
function warn() {
  g.toast(L.storm); S.howlIn = 7; if (sound.ctx) alarm(sound.ctx, sound.noise, sound.out);
  setTimeout(() => { if (S.storm && g.mode === 'play') voice.say('storm'); }, 2700);
}
/** Малыг хотноос хасна. Тоглоом гацахгүйн тулд хоёр хонь үргэлж үлдэнэ. */
function lose(list) {
  const out = []; for (const a of list) { if (a.kind === 'sheep' && herd.filter(b => b.kind === 'sheep' && b.on()).length <= 2) continue; a.gone = true; a.sick = a.hunger = 0; out.push(a); }
  if (out.length) { setGone([...S.gone, ...out.map(a => herd.indexOf(a))]); apply(); } return out;
}
function gone(list, text) {
  const n = {}; for (const a of list) n[a.kind] = (n[a.kind] ?? 0) + 1; const names = Object.entries(n).map(([k, v]) => `${v} ${X.beast[k]}`).join(', ');
  sound.tone(420, 180, 0.7, 0.12, 'triangle'); if (S.card || S.game || S.rec > 0) g.toast(`${X.lost} ${names}`); else card(`${X.lost} ${names}`, text);
}
/** Өвс олон минут аваагүй мал ядарч хэвтэнэ, 3 өвсөөр тэнхэрнэ. Огт тоохгүй бол өвөө асрахаар авч явна. */
const FAINT = 300, TAKEN = 240;
function hunger(dt) {
  if (S.storm || S.sold < 6) return;
  for (const a of herd) if (hungry(a)) {
    a.hunger += dt;
    if (!a.sick && a.hunger > FAINT) { if (herd.filter(b => b.sick).length > 1) { a.hunger = FAINT; continue; } a.sick = 3; a.hunger = 0; g.toast(`${X.faint} ${X.beast[a.kind]}`); sound.tone(360, 240, 0.5, 0.1, 'triangle'); if (g.mode === 'play') voice.say('feed', { gap: 20 }); } else if (a.sick && a.hunger > TAKEN) { const q = lose([a]); if (q.length) { gone(q, X.takenWhy); save(); } else a.hunger = 0; }
  }
}
/** Хүүхэд хороондоо ойртмогц дагаж явсан бүх мал өөрөө үргэлжлүүлэн орно. */
function storm(dt) {
  if (!has('shed')) return;
  if (!S.storm) { if ((S.stormIn -= dt) <= 0) beginStorm(); return; }
  const q = S.storm;
  for (const a of flock()) {
    const near = !a.follow && team().find(p => dist(a, p) < 2.4), led = a.follow && dist(a.lead ?? hero, P.shed) < 4.2;
    if (near) { a.follow = true; a.lead = near; sound.tone(520, 430, 0.28, 0.06, 'sawtooth'); fx.burst(8, V(a.x, 1.6, a.z), 0xff7a9a, 1.5, 0.8); }
    if (a.follow && (dist(a, P.shed) < 2.6 || (led && dist(a, P.shed) < 7.5))) { const i = herd.filter(b => b.safe).length; Object.assign(a, { lost: false, safe: true, follow: false, inside: false, tx: P.shed.x - 1.5 + (i % 4), tz: P.shed.z - 0.9 + Math.floor(i / 4) * 1.4 }); sound.star(i); fx.burst(14, V(a.x, 1.5, a.z), 0xffd84d, 2, 0.8); }
  }
  q.t -= dt; if (flock().length && q.t > 0) return;
  // Хороонд ороогүй мал бүр алдагдана. Босгон дээр ирчихсэн нь орсонд тооцогдоно, сүүлийн хоёр хонийг хөрш олж өгнө.
  const late = flock().filter(a => !(a.follow && dist(a, P.shed) < 7.5)), missing = lose(late), left = missing.length, saved = q.n - late.length, prize = saved * (150 + Object.keys(S.got).length * 60);
  for (const a of herd) if (a.lost || a.safe) { if (!a.home) { a.fed = true; a.hunger = 0; } a.lost = a.safe = a.follow = a.home = false; a.wait = 1; const f = FIELDS[a.kind]; a.tx = f[0]; a.tz = f[1]; }
  S.storm = null; S.guide = null; S.spawn = 3; S.stormIn = 260 + Math.random() * 100; S.snowIn = Math.min(S.snowIn, 4); S.money += prize; S.followers += saved * 60; save();
  if (left) { gone(missing, X.lostWhy); if (S.card === false) g.toast(`${L.calm} +${money(prize)}`); } else if (saved < q.n) g.toast(prize ? `${X.neighbor} +${money(prize)}` : X.neighbor); else { sound.trick(); voice.say('saved'); g.toast(`${L.saved} +${money(prize)}`); fx.burst(60, V(P.shed.x, 2.4, P.shed.z), 0xffd84d, 4, 1.2); }
}

// ---------- Шагайгаар морь уралдуулах ----------
const GOAL = 5, falls = (sides, note = '') => { duelFall.innerHTML = sides.map(s => `<span${s === 1 ? ' class="hit"' : ''}><img src="shagai/${s}.webp" alt="" width="72" height="60">${L.sides[s]}</span>`).join('') + (note ? `<b>${note}</b>` : ''); };
const duel = Object.assign(document.createElement('div'), { id: 'duel', hidden: true, innerHTML: '<div class="panel" role="dialog" aria-labelledby="duelH"><h2 id="duelH"></h2><div class="lane"><b></b><i><span>🐴</span></i></div><div class="lane"><b></b><i><span>🐎</span></i></div><p class="fall" role="status"></p><button class="main"></button></div>' });
document.body.append(duel);
const [duelMe, duelOpa] = duel.querySelectorAll('.lane'), duelBtn = duel.querySelector('button'), duelFall = duel.querySelector('p');
duel.querySelector('h2').textContent = L.race ?? ''; duelMe.querySelector('b').textContent = L.me ?? ''; duelOpa.querySelector('b').textContent = L.opa ?? '';
function beginDuel() { dismount(); S.game = { me: 0, opa: 0, turn: 'me', t: -1, wait: 0 }; hero.v = 0; falls([0, 1, 2, 3]); duel.hidden = false; lanes(); setTimeout(() => duelBtn.focus({ preventScroll: true }), 350); }
function lanes() { const q = S.game; for (const [el, n] of [[duelMe, q.me], [duelOpa, q.opa]]) el.querySelector('span').style.left = `${Math.min(1, n / GOAL) * 86}%`; duelBtn.disabled = q.turn !== 'me' || q.t >= 0; duelBtn.textContent = q.turn === 'me' ? L.toss : L.wait; }
function toss() {
  const q = S.game; q.t = 0; q.side = bones.map(() => Math.floor(Math.random() * 4));
  q.to = bones.map((_, i) => [(i - 1.5) * 0.54 + (Math.random() - 0.5) * 0.06, (i % 2 ? -0.24 : 0.24) + (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 1.1]); q.spin = bones.map(() => 9 + Math.random() * 9);
  duelFall.classList.add('fly'); sound.thump(0.2, 2200); lanes();
}
duelBtn.onclick = () => { if (S.game?.turn === 'me' && S.game.t < 0) toss(); };
function playDuel(dt) {
  const q = S.game;
  if (q.t < 0) { if (q.turn === 'opa' && (q.wait -= dt) <= 0) toss(); return; }
  q.t = Math.min(1, q.t + dt / 0.95); const k = q.t, from = q.turn === 'me' ? 1.5 : -1.8;
  bones.forEach((o, i) => { const [x, z, yaw] = q.to[i], r = 1 - k; o.position.set(x * k, REST[q.side[i]] + Math.abs(Math.sin(k * Math.PI * (k < 0.7 ? 1 / 0.7 : 1 / 0.3) )) * (k < 0.7 ? 1.3 : 0.18), z * k + from * r); o.rotation.set(q.side[i] * Math.PI / 2 + r * q.spin[i], yaw + r * 5, r * q.spin[i] * 0.6); });
  if (k < 1) return;
  const n = q.side.filter(s => s === 1).length, berh = new Set(q.side).size === 4, step = berh ? 3 : n, who = q.turn;
  duelFall.classList.remove('fly'); falls(q.side, berh ? L.berh : step ? `+${step}` : ''); sound.thump(0.3, 1600); if (berh) sound.trick(); else if (step) sound.star(step + 1);
  q[who] += step; q.t = -1; q.turn = who === 'me' ? 'opa' : 'me'; q.wait = 1.5; lanes();
  if (q[who] < GOAL) return;
  const won = who === 'me', prize = (400 + Object.keys(S.got).length * 250) * (won ? 2 : 1); earn(prize); S.boneIn = 60; S.game = null; dog.root.visible = true; duel.hidden = true; save();
  if (won) { sound.trick(); fx.burst(50, V(P.shagai.x, 2, P.shagai.z), 0xffd84d, 3, 1); } voice.say(won ? 'right' : 'wrong'); card(`${won ? L.win : L.lose} +${money(prize)}`, L.again);
}

// Зурган заавар: юу хийхийг сумны дээр зургаар харуулна
const PIC = {
  snow: c => { c.fillStyle = '#e6f0fb'; c.strokeStyle = '#7f9fbd'; c.lineWidth = 3; c.beginPath(); c.moveTo(4, 56); c.quadraticCurveTo(10, 30, 26, 36); c.quadraticCurveTo(38, 20, 46, 38); c.quadraticCurveTo(58, 40, 60, 56); c.closePath(); c.fill(); c.stroke(); c.strokeStyle = '#a9794a'; c.lineWidth = 5; c.beginPath(); c.moveTo(50, 6); c.lineTo(32, 32); c.stroke(); c.fillStyle = '#d1282b'; c.beginPath(); c.moveTo(24, 26); c.lineTo(40, 36); c.lineTo(28, 52); c.lineTo(14, 42); c.fill(); },
  cup: c => { c.fillStyle = '#ffc928'; c.strokeStyle = '#a87408'; c.lineWidth = 3; c.beginPath(); c.moveTo(16, 10); c.lineTo(48, 10); c.quadraticCurveTo(48, 36, 32, 38); c.quadraticCurveTo(16, 36, 16, 10); c.fill(); c.stroke(); c.beginPath(); c.arc(14, 19, 8, 1.4, 4.9); c.stroke(); c.beginPath(); c.arc(50, 19, 8, -1.7, 1.7); c.stroke(); c.fillRect(28, 38, 8, 9); c.fillRect(19, 47, 26, 8); },
  hay: c => ICON.uvs(c), feed: c => ICON.uvs(c), argal: c => ICON.argal(c), ice: c => ICON.mos(c),
  find: c => { c.fillStyle = '#d3202a'; c.font = '800 58px Rubik, sans-serif'; c.textAlign = 'center'; c.fillText('!', 32, 53); },
  home: c => { c.fillStyle = '#a9794a'; c.fillRect(12, 30, 40, 26); c.fillStyle = '#12814f'; c.beginPath(); c.moveTo(4, 32); c.lineTo(32, 8); c.lineTo(60, 32); c.fill(); c.fillStyle = '#ffd84d'; c.fillRect(25, 38, 14, 18); },
  wool: c => ICON.noos(c),
  coins: c => { c.fillStyle = '#ffc928'; c.strokeStyle = '#b07a10'; c.lineWidth = 4; c.beginPath(); c.arc(32, 32, 23, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#7a5206'; c.font = '700 30px Rubik, sans-serif'; c.textAlign = 'center'; c.fillText('₮', 32, 43); },
  stall: c => { c.fillStyle = '#b8814a'; c.fillRect(10, 36, 44, 20); c.fillRect(11, 14, 4, 30); c.fillRect(49, 14, 4, 30); for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#fff' : '#12814f'; c.fillRect(6 + i * 8.7, 8, 8.8, 16); } c.strokeStyle = '#0c5a37'; c.lineWidth = 2; c.strokeRect(6, 8, 52, 16); },
  buy: c => { c.fillStyle = '#12814f'; c.beginPath(); c.arc(32, 32, 25, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(32, 13); c.lineTo(48, 32); c.lineTo(38, 32); c.lineTo(38, 49); c.lineTo(26, 49); c.lineTo(26, 32); c.lineTo(16, 32); c.fill(); },
};
const pic = sign(120, 120, 1.15); scene.add(pic);

// ---------- Гэрүүд: өөрийн гэрт цай, зочны гэрт захиалга ----------
const DOOR = { x: P.ger.x, z: P.ger.z + 4.3 }, GUEST = { x: P.newger.x, z: P.newger.z + 3.6 };
const cup = sign(110, 110, 0.95); cup.position.set(DOOR.x, 2.9, P.ger.z + 3.6); scene.add(cup); cup.draw('t', (c, w, h) => { bubble(c, w, h); icon(c, 'tsai', 17, 6, 76); });
const order = sign(220, 120, 1.25); order.position.set(GUEST.x, 3.1, GUEST.z - 0.6); scene.add(order);
const extra = (look, x, z, a, need) => { const p = person(look); p.root.position.set(x, 0, z); p.root.rotation.y = a; p.need = need; p.at = z; return p; };
const visitors = [extra({ deel: 0xe0672a, trim: 0x2a3a4a, sash: 0x2a3a4a, hair: 0x8a5a2c }, GUEST.x - 1.7, GUEST.z - 0.5, Math.PI + 0.2, 'newger'), extra({ deel: 0x2f8fb0, trim: 0xffffff, sash: 0xffffff, hair: 0xd8a848, s: 0.92 }, GUEST.x + 1.7, GUEST.z - 0.5, Math.PI - 0.2, 'newger')];
function gers(dt) {
  S.teaIn -= dt; S.boost -= dt;
  if (S.teaIn <= 0 && S.sold >= 3 && !S.storm && dist(hero, DOOR) < 1.5) { S.teaIn = 60; S.boost = 25; sound.star(3); fx.burst(20, V(hero.x, 1.8, hero.z), 0xffe0b0, 1.8, 0.9); g.toast(L.tea); }
  return false;
}
const FOOD = ['tsai', 'buuz', 'suu', 'hoormog', 'aaruul', 'airag'], RICH = 100000, GIFT = 20000, BONUS = 10000, BIG = 200;
const bigNews = () => { g.toast(`${X.big} ${S.guest.n} ${GOODS[S.guest.k].name.toLowerCase()}, +${money(BONUS)}`); sound.trick(); voice.say('guest'); };
/** 100 000₮ хүрэхэд том шагнал. Үүнээс хойш хугацаатай том захиалга ирнэ: амжвал их ашиг, амжихгүй бол мөнгө хасна. */
function wealth() {
  if (S.rich || S.money < RICH || !has('newger') || S.storm || S.card) return;
  S.rich = 1; S.bigIn = 0; S.money += GIFT; S.followers += 1000; save(); sound.trick(); fx.burst(120, V(hero.x, 2.4, hero.z), 0xffd84d, 5, 1.6); card(`${X.rich} +${money(GIFT)}`, X.richWhy);
}
function orders(dt) {
  if (!has('newger')) return;
  if (S.guest && !sells().includes(S.guest.k)) S.guest = null;
  if (!S.guest) {
    if ((S.guestIn -= dt) > 0) return; const list = sells().filter(k => FOOD.includes(k)); if (!list.length) return; const k = pick(list);
    if (S.rich && (S.bigIn = (S.bigIn ?? 0) - 1) < 0) { S.bigIn = 2; const made = stations.some(s => s.on() && s.make === k), n = made ? 7 : 2 * herd.filter(h => h.on() && h.make === k).length; S.guest = { k, n, cool: 0, t: BIG, big: true }; bigNews(); } else S.guest = { k, n: 2 + Math.floor(Math.random() * 3), cool: 0 };
    return;
  }
  if (S.guest.big && !S.storm && (S.guest.t -= dt) <= 0) { const n = Math.min(8000, Math.floor(S.money / 1000) * 100); S.money -= n; S.guest = null; S.guestIn = 20; g.toast(`${X.late} −${money(n)}`); sound.tone(420, 160, 0.8, 0.14, 'triangle'); save(); return; }
  const q = S.guest; q.cool -= dt; const a = q.cool <= 0 && team().find(p => dist(p, GUEST) < 2 && p.stack.includes(q.k));
  if (a) {
    q.cool = 0.28; drop(a, q.k, V(GUEST.x, 1, GUEST.z - 0.6)); const pay = GOODS[q.k].price * 3; S.money += pay; q.sum = (q.sum ?? 0) + pay; fly('coin', V(GUEST.x, 1.2, GUEST.z - 0.6), () => V(a.x, 1.2, a.z)); sound.tone(980, 1320, 0.09, 0.08, 'triangle');
    if (--q.n > 0) { if (!a.stack.includes(q.k)) g.toast(`${X.still} ${q.n} ${GOODS[q.k].name.toLowerCase()}`); } else { if (q.big) { S.money += BONUS; q.sum += BONUS; } S.guest = null; S.guestIn = 14; S.followers += 150; g.toast(`${L.thanks} +${money(q.sum)}`); sound.trick(); fx.burst(30, V(GUEST.x, 2.2, GUEST.z), 0xff6a8a, 2.4, 1); save(); }
  }
}

// ---------- Наадам: барилдаан, сур харваа. Цагаан сар: бууз идэх уралдаан ----------
const RANGE = { x: 7.4, z: -9 }, crowd = new THREE.Group(); scene.add(crowd);
const fans = [[0xb3262e, 15.2, -7.4, 0.9], [0x2458a8, 15.6, -9.4, Math.PI / 2], [0x8a3a92, 15.1, -11.4, 2.2], [0x12814f, 12.6, -12.9, Math.PI], [0xe08a1e, 10.6, -12.7, Math.PI + 0.4]].map(([deel, x, z, a], i) => extra({ deel, trim: 0xffc63a, sash: 0xffc63a, hat: i % 2 ? deel : 0x3a2a40, s: i === 3 ? 0.8 : 1 }, x, z, a, 'naadam'));
const range = group(RANGE.x, -13.8), surs = [];
{
  range.add(new THREE.Group()); add(merge([box(3, 0.08, 0.7, 0xc99a62, { y: 0.35 }), ...[-1.3, 1.3].map(x => cyl(0.07, 0.07, 0.35, 0x8a6240, { x, y: 0.17 }, 8)), box(3.4, 1.6, 0.08, 0xe9ddc6, { y: 1, z: -0.7 }), box(3.4, 0.14, 0.1, 0x2f6fd0, { y: 1.75, z: -0.7 })]), range);
  // Сур: ширээр сүлжсэн жижиг цилиндрүүд, голынх нь улаан
  for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) { const x = (i - 4) * 0.29, m = add(cyl(0.125, 0.125, 0.22, Math.abs(i - 4) < 2 ? 0xd1282b : 0xf0dfbe, {}, 12), range); m.position.set(x, 0.5 + r * 0.23, 0); surs.push({ m, x, y: m.position.y, t: 0, down: false }); }
}
const bow = new THREE.Group(); scene.add(bow); add(merge([part(new THREE.TorusGeometry(0.55, 0.035, 8, 20, 2.4), 0x7a3a1c, { rz: Math.PI / 2 - 1.2, ry: -Math.PI / 2, z: 0.35 }), cyl(0.008, 0.008, 1, 0xffffff, { z: 0.15 }, 5)]), bow); bow.visible = false;
const arrow3 = add(merge([cyl(0.018, 0.018, 0.95, 0xc99a62, { rx: Math.PI / 2 }, 7), ball(0.045, 0xf0dfbe, { z: -0.5 }, 8), box(0.13, 0.015, 0.16, 0xd1282b, { z: 0.42 }), box(0.015, 0.13, 0.16, 0xd1282b, { z: 0.42 })])); arrow3.visible = false;
const badge = [[P.stage.x, 3.9, P.stage.z], [RANGE.x, 2.7, -13.4]].map(([x, y, z], i) => { const s = sign(110, 110, 1.1); s.position.set(x, y, z); scene.add(s); s.draw('b', (c, w, h) => { bubble(c, w, h, '#ffd84d'); if (i || W) { if (W) icon(c, 'buuz', 19, 8, 72); else { c.strokeStyle = '#7a3a1c'; c.lineWidth = 7; c.beginPath(); c.arc(42, 45, 28, -1.2, 1.2); c.stroke(); c.lineWidth = 3; c.beginPath(); c.moveTo(52, 19); c.lineTo(52, 71); c.moveTo(24, 45); c.lineTo(88, 45); c.lineTo(78, 38); c.moveTo(88, 45); c.lineTo(78, 52); c.stroke(); } } else { c.save(); c.translate(19, 8); c.scale(1.12, 1.12); PIC.cup(c); c.restore(); } }); return s; });
const fest = Object.assign(document.createElement('div'), { id: 'fest', hidden: true, innerHTML: '<div class="panel" role="dialog" aria-labelledby="festH"><h2 id="festH"></h2><div class="lane"><b></b><i><u></u></i></div><div class="lane"><b></b><i><u></u></i></div><p role="status"></p><button class="main"></button></div>' });
document.body.append(fest);
const festBtn = fest.querySelector('button'), festP = fest.querySelector('p'), festLanes = [...fest.querySelectorAll('.lane')];
festLanes[0].querySelector('b').textContent = L.hero; festLanes[1].querySelector('b').textContent = L.capy;
const bars = (a, b) => festLanes.forEach((l, i) => { l.querySelector('u').style.width = `${clamp(i ? b : a, 0, 1) * 100}%`; });
function beginFest(kind) {
  dismount(); S.game = { kind, t: 0, ready: 1.1, p: 0.5, me: 0, capy: 0, push: 0, shots: 0, hits: 0, end: 0 }; hero.v = 0; dog.root.visible = false;
  fest.querySelector('h2').textContent = kind === 'shoot' ? L[kind] : `${L[kind]}. ${X.prize} +${money(6000 + level() * 1500)}`; festP.textContent = L[{ wrestle: 'pushHow', shoot: 'shootHow', eat: 'eatHow' }[kind]]; festBtn.textContent = L[{ wrestle: 'push', shoot: 'loose', eat: 'bite' }[kind]];
  festLanes.forEach(l => { l.hidden = kind === 'shoot'; }); bars(kind === 'eat' ? 0 : 0.5, kind === 'eat' ? 0 : 0.5); fest.hidden = false; voice.say(kind === 'wrestle' ? 'wrestle2' : kind); setTimeout(() => festBtn.focus({ preventScroll: true }), 200);
  if (kind === 'shoot') { bow.visible = arrow3.visible = true; surs.forEach(s => { s.down = false; s.t = 0; }); }
}
/** Товч дарах бүрд. Дарангуут мэдрэгдэхийн тулд pointerdown дээр. */
function tap() {
  const q = S.game; if (!q?.kind || q.ready > 0 || q.end > 0 || g.mode !== 'play') return;
  if (q.kind === 'shoot') { if (q.fly == null) { q.fly = 0; q.aimed = q.x; sound.thump(0.25, 2600); } return; }
  q.push = 1; sound.tone(420 + q.p * 300, 520 + q.p * 300, 0.05, 0.07, 'triangle');
  if (q.kind === 'wrestle') q.p += 0.05; else { q.me += 0.5; if (q.me % 1 === 0) fx.burst(5, V(hero.x, 1.8, hero.z + 0.3), 0xfff6e6, 1.2, 0.4); }
}
festBtn.addEventListener('pointerdown', e => { e.preventDefault(); tap(); });
festBtn.addEventListener('click', e => { if (e.detail === 0) tap(); });
const level = () => Math.min(5, S.wins || 0);
function playFest(dt) {
  const q = S.game; q.t += dt; q.push = Math.max(0, q.push - dt * 6);
  if (q.ready > 0) { q.ready -= dt; return; }
  if (q.end > 0) { if ((q.end -= dt) <= 0) closeFest(); return; }
  if (q.kind === 'wrestle') {
    q.p -= dt * (0.085 + level() * 0.018); bars(q.p, 1 - q.p);
    if (q.p >= 1 || q.p <= 0) finish(q.p >= 1);
  } else if (q.kind === 'eat') {
    q.capy += dt * (0.95 + level() * 0.16); bars(q.me / 10, q.capy / 10);
    if (q.me >= 10 || q.capy >= 10) finish(q.me >= 10);
  } else {
    q.x = Math.sin(q.t * (1.5 + q.shots * 0.22)) * 1.55;
    if (q.fly == null) return;
    q.fly += dt / 0.4;
    if (q.fly < 1) return;
    q.fly = null; q.shots++;
    const hit = surs.filter(s => !s.down && Math.abs(s.x - q.aimed) < 0.3); hit.forEach(s => { s.down = true; });
    if (hit.length) { q.hits++; const red = Math.abs(q.aimed) < 0.45; if (red) q.red = (q.red ?? 0) + 1; festP.textContent = `${L.uuhai} ${'🎯'.repeat(q.hits)}`; sound.star(q.hits + (red ? 3 : 0)); fx.burst(18, V(RANGE.x + q.aimed, 0.9, -13.6), red ? 0xff4a4a : 0xffd84d, 2.4, 0.8); } else { festP.textContent = '…'; sound.thump(0.2, 700); }
    if (q.shots >= 4) finish(q.hits >= 2);
  }
}
function finish(won) { const q = S.game; q.won = won; q.end = won ? 2.8 : 1.2; festBtn.disabled = true; if (won) { S.party = 2.6; sound.trick(); voice.say('right'); } else { sound.tone(300, 200, 0.25, 0.12, 'triangle'); voice.say('wrong'); } }
function closeFest() {
  const q = S.game, base = q.kind === 'shoot' ? 1500 + q.hits * 1500 + (q.red ?? 0) * 1000 : q.won ? 6000 + level() * 1500 : 2000;
  S.game = null; fest.hidden = true; festBtn.disabled = false; bow.visible = arrow3.visible = false; dog.root.visible = true; earn(base, q.won ? 300 : 0); for (let i = 0; i < 16; i++) fly('coin', V(P.stage.x + Math.random() * 3 - 1.5, 2 + Math.random() * 2, P.stage.z + Math.random() * 2), () => V(hero.x, 1.2, hero.z)); 
  if (q.kind === 'shoot') { S.shootIn = 20; Object.assign(hero, { x: RANGE.x, z: RANGE.z + 1.9 }); card(`${L.hits} ${q.hits}/4, +${money(base)}`, q.won ? L.uuhai : L.retry); } else {
    S.stageIn = 20; Object.assign(hero, { x: P.stage.x, z: P.stage.z + 3.9 }); if (q.won) S.wins = (S.wins || 0) + 1;
    card(`${q.won ? L.won : L.lost} +${money(base)}`, q.kind === 'eat' ? (q.won ? L.stuffed : L.retry) : q.won ? `${L.rank} ${L.ranks[Math.min(5, S.wins - 1)]}` : L.retry);
  }
  save();
}
function festival(dt, len) {
  if (!has('naadam') || S.storm) return false;
  S.stageIn -= dt; S.shootIn -= dt; if (hero.ride) return false;
  if (len > 0.12 || S.on || (S.idle ?? 0) < 0.35) return false;
  if (S.stageIn <= 0 && dist(hero, P.stage) < 4.2 && hero.z > P.stage.z) { beginFest(W ? 'eat' : 'wrestle'); return true; }
  if (!W && S.shootIn <= 0 && dist(hero, RANGE) < 1.7) { beginFest('shoot'); return true; }
  return false;
}
/** Гэр, наадмын чимэг, амьд хөдөлгөөн. */
const clock = t => `${Math.floor(Math.ceil(t) / 60)}:${String(Math.ceil(t) % 60).padStart(2, '0')}`;
function liven(dt, time, title) {
  const play = !title && !S.rec && !S.game && !S.storm, q = S.game;
  cup.visible = play && S.teaIn <= 0 && S.sold >= 3; cup.position.y = 2.9 + Math.sin(time * 2.6) * 0.07;
  order.visible = play && !!S.guest && has('newger'); if (order.visible) order.draw(S.guest.k + S.guest.n + (S.guest.big ? '|' + Math.ceil(S.guest.t) : ''), (c, w, h) => { const q = S.guest; bubble(c, w, h, q.big ? (q.t < 45 ? '#ff9c8a' : '#ffb84d') : '#ffd84d'); icon(c, q.k, 24, q.big ? 6 : 14, q.big ? 62 : 74); c.fillStyle = '#12281f'; c.font = `700 ${q.big ? 44 : 54}px Rubik, sans-serif`; c.textAlign = 'left'; c.fillText('×' + q.n, 114, q.big ? 50 : 70); if (q.big) { c.font = '700 28px Rubik, sans-serif'; c.fillText(clock(q.t), 114, 82); } });
  badge[0].visible = play && has('naadam') && S.stageIn <= 0; badge[1].visible = play && !W && has('naadam') && S.shootIn <= 0;
  // Шуурга болоход зочид гэртээ орж, намдахад эргэж гарна
  if (has('newger')) visitors.forEach((p, i) => {
    const was = p.in ?? 0, k = p.in = clamp(was + (S.storm ? dt : -dt) / 1.6, 0, 1), go = k !== was, side = i ? 1 : -1, z = GUEST.z - 0.5 - k * 0.55;
    p.root.visible = k < 1; p.root.position.set(GUEST.x + side * 1.7 * (1 - k), 0, z); p.root.rotation.y = go ? side * (S.storm ? 1 : -1) * 1.35 : Math.PI - side * 0.2;
    walk(p, go ? 1.6 : 0, dt, false, !go && !!S.guest && Math.sin(time * 0.8 + i * 3) > 0);
  });
  if (!has('naadam')) return;
  const cheer = q?.end > 0 && q.won; fans.forEach((p, i) => { walk(p, 0, dt, false, cheer || Math.sin(time * 0.7 + i * 1.9) > 0.55); p.root.position.y = Math.abs(Math.sin(time * (cheer ? 9 : 4) + i)) * (cheer ? 0.28 : 0.05); });
  surs.forEach(s => { s.t = s.down ? Math.min(1, s.t + dt * 3) : 0; s.m.position.set(s.x, s.y - s.t * s.t * (s.y - 0.12), -s.t * 0.55); s.m.rotation.x = s.t * 1.5; });
  const C = S.capy;
  if (q?.kind === 'wrestle') {
    const sway = (q.p - 0.5) * 1.5, shake = Math.sin(time * 22) * 0.02, r = hero.p.root;
    if (q.end > 0) {
      if (q.won) { r.position.set(P.stage.x - 0.7, 0.42 + Math.abs(Math.sin(time * 4)) * 0.12, P.stage.z + 0.5); r.rotation.y = time * 2.2; hero.p.arms[0].rotation.set(0, 0, -1.5 + Math.sin(time * 5) * 0.3); hero.p.arms[1].rotation.set(0, 0, 1.5 - Math.sin(time * 5) * 0.3); C.position.set(1.1, 0.5, -0.4); C.rotation.set(-1.25, 0.3, 0); } else { r.position.set(P.stage.x - 0.9, 0.42, P.stage.z + 0.6); r.rotation.y = Math.PI; C.position.set(0.7, 0.42 + Math.abs(Math.sin(time * 6)) * 0.2, 0); C.rotation.set(0, time * 3, 0); }
    } else { r.position.set(P.stage.x - 0.62 + sway + shake, 0.42, P.stage.z + 0.3); r.rotation.set(-0.22 - q.push * 0.12, -Math.PI / 2, 0); hero.p.arms[0].rotation.set(1.4, 0, -0.1); hero.p.arms[1].rotation.set(1.4, 0, 0.1); C.position.set(0.28 + sway - shake, 0.42, 0.3); C.rotation.set(0.12, -Math.PI / 2, 0); }
    if (q.end > 0) r.rotation.x = 0; return;
  }
  hero.p.root.rotation.x = 0;
  if (q?.kind === 'eat') {
    const r = hero.p.root, bite = q.push, nom = q.end > 0 ? 0 : Math.abs(Math.sin(time * 5)); r.position.set(P.stage.x - 0.55, 0.42 + (q.end > 0 && q.won ? Math.abs(Math.sin(time * 7)) * 0.25 : 0), P.stage.z + 1.05); r.rotation.y = Math.PI - 0.35;
    if (q.ready > 0) { hero.p.arms[0].rotation.set(1.3, 0, 0); hero.p.arms[1].rotation.set(1.3, 0, 0); r.rotation.y = Math.PI + 0.6; } else if (q.end > 0) { hero.p.arms[1].rotation.set(0.15, 0, 2.5); } else { hero.p.arms[1].rotation.set(1.2 + bite * 1.1, 0, -0.25); hero.p.head.rotation.x = -bite * 0.15; }
    C.position.set(0.15, 0.42 + nom * 0.05, -0.25); C.rotation.set(nom * 0.12, 0.15, 0); return;
  }
  hero.p.head.rotation.x = 0;
  if (W) { C.position.set(0, 0.42 + Math.abs(Math.sin(time * 2)) * 0.06, 0); C.rotation.set(Math.max(0, Math.sin(time * 1.2)) * 0.3, 0.3, 0); } else { const a = time * 0.7; C.position.set(Math.cos(a) * 1.15, 0.42 + Math.abs(Math.sin(time * 4.2)) * 0.2, Math.sin(a) * 1.15); C.rotation.set(0, S.rec > 0 ? 0.4 : -a, Math.sin(time * 4.2) * 0.16); if (S.rec > 0) C.position.set(0, C.position.y, 0); }
  if (q?.kind === 'shoot') {
    const r = hero.p.root; r.position.set(RANGE.x - 0.45, 0, RANGE.z); r.rotation.y = 0; hero.p.arms[0].rotation.set(1.5, 0, 0); hero.p.arms[1].rotation.set(1.35, 0, -0.35);
    const aim = q.fly != null ? q.aimed : q.x ?? 0, yaw = Math.atan2(-aim, 4.4); bow.position.set(RANGE.x, 1.12, RANGE.z - 0.55); bow.rotation.set(0, yaw, 0);
    const f = q.fly ?? 0; arrow3.visible = q.end <= 0; arrow3.position.set(RANGE.x + aim * (0.08 + f * 0.92), 1.12 - f * 0.4 + Math.sin(f * Math.PI) * 0.25, RANGE.z - 0.55 - f * 3.95); arrow3.rotation.set(0, yaw, 0);
  }
}
function festCam(k) {
  const tall = camera.aspect < 0.8, off = innerHeight <= 560 && camera.aspect > 1.2 ? 1 : 0;   // хэвтээ утсанд самбар баруун талд байна
  if (S.game.kind === 'shoot') { wantEye.set(RANGE.x + 0.5, tall ? 3.2 : 2.4, RANGE.z + (tall ? 3.6 : 2.6)); wantLook.set(RANGE.x, tall ? -0.6 : 0.35, -13.8); return tall ? 50 : 42; }
  wantEye.set(P.stage.x + off, tall ? 3.8 : 3, P.stage.z + (tall ? 9 : 6.6)); wantLook.set(P.stage.x + off, tall ? 0.35 : 0.55, P.stage.z); return 42;
}
/** Дараагийн хийх сонирхолтой зүйл: зочны захиалга, наадам. */
function extras() {
  S.extra = null; if (S.storm || S.sold < 6) return;
  const free = !S.aim || !openPads().length;
  if (S.guest && has('newger') && hero.stack.includes(S.guest.k)) { S.extra = 'guest'; S.aim = GUEST; S.hint = `${L.guest} ${GOODS[S.guest.k].name}`; return; }
  // Зочин дээр хоосон гар очвол хүссэн барааг нь хаанаас авахыг сум зааж өгнө
  if (S.guest && has('newger') && S.t < S.fetch) { const at = source(S.guest.k); if (at) { S.extra = 'guest'; S.aim = at; S.hint = `${L.guest} ${GOODS[S.guest.k].name}`; return; } }
  if (free && has('naadam') && S.stageIn <= 0 && S.pile <= 1500) { S.extra = W ? 'eat' : 'wrestle'; S.aim = { x: P.stage.x, z: P.stage.z + 3.7 }; S.hint = W ? L.stageW : L.stage; }
}

// ---------- Морь унах ----------
const pace = () => (hero.ride ? Math.max(8.6, hero.speed * 1.3) : hero.speed * (S.boost > 0 ? 1.35 : 1));
/** Морьтой үед хийж болохгүй, буугаад хийх зүйл дэргэд байвал түүний нэр. */
function needsFeet() {
  if (!hero.ride || S.storm || S.game || S.card || S.rec > 0) return null;
  if (S.askIn <= 0 && S.sold >= 6 && dist(hero, P.grandpa) < 3.4) return ['grandpa', P.grandpa, 1.6];
  if (riddling() && dist(hero, emee) < 3) return ['grandma', emee, 1.5];
  if (W && has('shagai') && S.boneIn <= 0 && dist(hero, P.shagai) < 3) return ['shagai', P.shagai, 1.2];
  if (has('naadam') && S.stageIn <= 0 && dist(hero, P.stage) < 5.4 && hero.z > P.stage.z) return ['stage', { x: P.stage.x, z: P.stage.z + 3.7 }, 0.3];
  if (!W && has('naadam') && S.shootIn <= 0 && dist(hero, RANGE) < 2.8) return ['range', RANGE, 1.2];
  const snow = drifts.find(q => q.left > 0 && dist(hero, q) < 1.8); if (snow) return ['snow', snow, 1];
  return null;
}
const off = Object.assign(document.createElement('button'), { id: 'off', hidden: true, onclick: () => { off.blur(); const q = needsFeet(); dismount(); if (q) step(q); } });
off.innerHTML = '<span aria-hidden="true">🐴 ⤵ 👧</span><b></b><small></small>'; off.querySelector('b').textContent = X.off; document.body.append(off);
/** Буусны дараа тоглох газрынхаа яг дэргэд зогсоно. */
function step([, p, r]) { const dx = hero.x - p.x, dz = hero.z - p.z, d = Math.hypot(dx, dz) || 1; if (d > r) { hero.x = p.x + dx / d * r; hero.z = p.z + dz / d * r; collide(hero); } }
function saddle() {
  if (hero.ride) { const q = needsFeet(); dismount(); if (q) step(q); return; }
  if (dist(hero, steed) < 2.6) { hero.ride = true; steed.call = false; Object.assign(hero, { x: steed.x, z: steed.z, a: steed.a }); sound.tone(520, 760, 0.16, 0.08, 'triangle'); return; }
  steed.call = true; g.toast(X.call); sound.tone(1500, 2100, 0.18, 0.07, 'sine'); sound.tone(2100, 1600, 0.22, 0.07, 'sine', 0.2);
}
function dismount() {
  if (!hero.ride) return; hero.ride = false; hero.y = hero.vy = 0; steed.y = 0; steed.v = 0;
  hero.x += Math.cos(hero.a) * 1.1; hero.z -= Math.sin(hero.a) * 1.1; collide(hero);
}
/** Мими хааяа ойрын малаас бараа аваад Маргадад авчирч өгнө. */
function mimiHelps(dt) {
  const m = mimi; m.rest -= dt;
  if (m.bag) { if (dist(m, hero) < 1.7) { if (hero.stack.length < hero.cap) { give(hero, m.bag, V(m.x, 1.2, m.z)); fx.burst(10, V(m.x, 1.7, m.z), 0xff7ab0, 1.6, 0.8); m.bag = null; m.rest = 11; } else if (m.rest < -8) { m.bag = null; m.rest = 11; } } return; }
  if (m.job) {
    const a = m.job; if (a.ready < 1 || a.lost || !a.root.visible || dist(a, hero) > 12 || S.storm) { m.job = null; m.rest = 3; return; }
    a.held = 0.4; if (dist(m, a) < 1.35) { a.ready = a.prog = 0; a.fed = false; m.bag = a.make; m.job = null; m.rest = 0; fx.burst(8, V(a.x, 1, a.z), 0xffffff, 1.4, 0.5); sound.tone(760, 1080, 0.12, 0.05, 'triangle'); }
    return;
  }
  if (m.rest > 0 || S.sold < 3 || S.storm || hero.ride || hero.stack.length >= hero.cap - 1) return;
  m.job = herd.filter(a => !a.fixed && a.root.visible && a.ready >= 1 && !a.lost && !a.safe && a !== hero.busy && dist(a, hero) < 8).sort((a, b) => dist(b, hero) - dist(a, hero))[0] ?? null; if (!m.job) m.rest = 2;
}
/** Мимиг хөдөлгөж зурна: дагаж гүйнэ, зогсоход бүжиглэнэ, морин дээр хамт сууна. */
const gift = sign(96, 96, 0.7); scene.add(gift);
function drawMimi(dt, time, title) {
  const m = mimi, c = Math.cos(hero.a), n = Math.sin(hero.a), back = S.view === 'back', far = dist(m, hero), still = S.rec > 0 || S.game || !dt;
  if (!S.rec) m.root.visible = true;
  if (['wrestle', 'eat', 'shoot'].includes(S.game?.kind)) {   // Тоглоомын үед хажууд нь зогсоод дэмжинэ
    const q = S.game, o = q.kind === 'shoot' ? { x: RANGE.x + 0.95, z: RANGE.z - 0.5, y: 0, a: 0.5 } : { x: P.stage.x + (W ? -1.75 : 1.75), z: P.stage.z + 0.75, y: 0.42, a: Math.PI + (W ? -0.5 : 0.5) }, hop = q.end > 0 && !q.won ? 0 : Math.abs(Math.sin(time * 6));
    m.root.position.set(o.x, o.y + (m.mixer ? 0 : hop * 0.14), o.z); m.root.rotation.set(0, o.a, 0); m.legs.value.y = 0; gift.visible = false;
    if (m.mixer) { playClip(m, hop ? 'Wave' : 'Idle'); m.mixer.update(Math.min(dt, 0.05)); return; }
    m.arms.forEach((e, i) => e.rotation.set(0, 0, (i ? 1 : -1) * (hop ? 2.4 + Math.sin(time * 12 + i) * 0.35 : 0.35))); return;
  }
  let v = 0;
  if (hero.ride && !still) { m.job = null; Object.assign(m, { x: hero.x + n * 0.5, z: hero.z + c * 0.5, a: hero.a }); } else if (!still) {
    const pace2 = Math.max(7, pace() * 1.12) * (far > 6 ? 1.4 : 1), t = m.job;
    v = t ? chase(m, t.x, t.z, 7, dt, 1.1) : m.bag ? chase(m, hero.x, hero.z, pace2, dt, 1.1) : chase(m, hero.x + (back ? -c * 1.25 + n * 0.7 : -1.25), hero.z + (back ? c * 0.7 + n * 1.25 : 0.9), pace2, dt, m.v > 0 ? 0.45 : 1.4);
    m.lag = far > 6 && !t ? (m.lag ?? 0) + dt : 0; if (m.lag > 3 || far > 22) { m.lag = 0; m.x = hero.x + n * 2.6 - c; m.z = hero.z + c * 2.6 + n; collide(m); }
  }
  m.v = v; m.idle = v || hero.v > 0.2 ? 0 : (m.idle ?? 0) + dt;
  const ride = hero.ride && !S.rec, dance = !ride && !still && !title && m.idle > 2.5, beat = time * 7;
  if (!v && !ride && !dance && !still) m.a += clamp(wrap((title ? Math.PI : Math.atan2(-(hero.x - m.x), -(hero.z - m.z))) - m.a), -5 * dt, 5 * dt);
  const saddle2 = ride ? 1.32 + Math.abs(Math.sin(steed.legs.value.x)) * (hero.v > 0.3 ? 0.09 : 0) + hero.y : 0;
  if (m.mixer) {
    m.root.position.set(m.x, saddle2, m.z);
    m.root.rotation.set(0, dance ? m.a + Math.sin(time * 2.5) * 0.25 : m.a, 0);
    const clip = m.bag ? 'Carry' : (v > 0.25 ? 'Walk' : (dance ? 'Dance' : (title || S.rec > 0 ? 'Wave' : 'Idle')));
    playClip(m, clip, (clip === 'Walk' || clip === 'Carry') ? clamp(v / 3.0, 0.85, 1.7) : 1.0);
    m.mixer.update(Math.min(dt, 0.05));
  } else {
    m.root.position.set(m.x, saddle2 + (v ? Math.abs(Math.sin(time * 11)) * 0.16 : dance ? Math.abs(Math.sin(beat)) * 0.14 : 0), m.z);
    m.root.rotation.set(0, dance ? m.a + Math.floor(m.idle / 3) % 2 * m.idle * 2.2 : m.a, dance ? Math.sin(beat) * 0.13 : 0);
    m.legs.value.x += dt * 13; m.legs.value.y += ((v ? 0.9 : 0) - m.legs.value.y) * Math.min(1, dt * 10);
    m.arms.forEach((o, i) => { const k = i ? 1 : -1, w = Math.sin(time * 11) * k; if (m.bag) o.rotation.set(-1.5, 0, k * 0.1); else if (ride) o.rotation.set(-1.1, 0, k * -0.15); else if (v) o.rotation.set(w * 0.8, 0, k * 0.5); else if (dance) o.rotation.set(0, 0, k * (2.2 + Math.sin(beat + i * 2) * 0.5)); else if (title || S.rec > 0) o.rotation.set(0, 0, i ? 2.5 + Math.sin(time * 6) * 0.3 : -0.4); else o.rotation.set(0, 0, k * 0.35); });
  }
  gift.visible = !!m.bag && !S.rec && !S.game; if (gift.visible) { gift.draw(m.bag, (x, w, h) => { bubble(x, w, h, '#ffe3f0'); icon(x, m.bag, 14, 4, 68); }); gift.position.set(m.x, 1.75 + Math.sin(time * 5) * 0.05, m.z); }
}
/** Саадыг тойрон зорилго руугаа явна: гэрийн ард гацахгүй. */
function chase(a, tx, tz, v, dt, stop) {
  let dx = tx - a.x, dz = tz - a.z; const d = Math.hypot(dx, dz); if (d < stop) return 0;
  dx /= d; dz /= d;
  for (const [x, z, r, need] of solids) {
    if (need && !has(need)) continue; const ox = x - a.x, oz = z - a.z, along = ox * dx + oz * dz, m = r + 0.6, side = ox * dz - oz * dx;
    if (along <= 0 || along > d || Math.abs(side) > m || Math.hypot(ox, oz) > r + 2.2) continue;
    const q = Math.hypot(ox, oz) || 1, k = side >= 0 ? -1 : 1; dx = -oz / q * k * -1; dz = ox / q * k * -1; break;
  }
  const s = Math.min(v, d * 2.6); a.a += clamp(wrap(Math.atan2(-dx, -dz) - a.a), -10 * dt, 10 * dt); a.x += dx * s * dt; a.z += dz * s * dt; collide(a); return s;
}

const PATIENCE = 80, TIP = 0.3;
function source(k) {
  if (hero.stack.length >= hero.cap) return null;
  const s = stations.find(q => q.on() && q.make === k); if (s?.out > 0 || (s && hero.stack.includes(s.take) && s.inn < s.max)) return s.pos;
  const from = s ? s.take : k; return herd.filter(h => h.root.visible && h.make === from && h.ready >= 1 && !h.lost && !h.safe).sort((p, q) => dist(hero, p) - dist(hero, q))[0] ?? s?.pos ?? null;
}
/** Худалдан авагчийн хүссэн, лангуун дээр алга байгаа бараа одоо хаанаас олдох вэ. */
function wanted() {
  for (const b of buyers) if (b.state === 'wait' && !stock[b.kind]) {
    const k = b.kind; if (hero.stack.includes(k)) return { k, at: { x: 10.6, z: 1 } }; const at = source(k); if (at) return { k, at };
  }
  return null;
}
function shop(dt) {
  if (!S.storm) S.spawn -= dt;
  const off = buyers.filter(b => b.state === 'off'), used = buyers.filter(b => b.state === 'come' || b.state === 'wait').map(b => b.slot), free = [0, 1, 2, 3].slice(0, slots()).filter(i => !used.includes(i));
  if (!S.storm && S.spawn <= 0 && off.length && free.length) {
    const b = pick(off), list = [...sells(), ...KINDS.filter(k => GOODS[k].low && stock[k] > 0)], there = list.filter(k => stock[k] > 0), taken = buyers.filter(q => q.state === 'come' || q.state === 'wait').map(q => q.kind), fresh = list.filter(k => !taken.includes(k));
    // Нээгдсэн бараанаас л захиална. Зэрэг ирсэн хүмүүс аль болох өөр өөр юм хүснэ.
    Object.assign(b, { state: 'come', slot: free[0], x: 16.2 + Math.random(), z: -17, kind: there.length && Math.random() < 0.3 ? pick(there) : pick(fresh.length ? fresh : list), sum: 0, n: 1 + Math.floor(Math.random() * (has('newger') ? 5 : has('goat') ? 4 : 3)), cool: 0.4, wait: 0 });
    S.spawn = Math.max(0.8, 2.8 - S.clips.length * 0.13);
  }
  for (const b of buyers) {
    b.p.root.visible = b.state !== 'off'; if (b.state === 'off') continue;
    const to = b.state === 'leave' ? { x: 17, z: 24 } : SLOT(b.slot); b.v = 0;
    const via = b.state === 'come' && Math.abs(b.z - to.z) > 1.4 ? { x: 16.2, z: to.z } : b.state === 'leave' && b.x < 16 ? { x: 16.6, z: b.z + 1.5 } : to;
    if (b.state !== 'wait') { if (dist(b, to) < 0.25) b.state = b.state === 'come' ? 'wait' : 'off'; else move(b, Math.atan2(-(via.x - b.x), -(via.z - b.z)), 3.6, dt); }
    if (b.state === 'wait') {
      b.a += clamp(wrap(Math.PI / 2 - b.a), -8 * dt, 8 * dt); b.cool -= dt;
      // Зөвхөн захиалсан зүйлээ авна. Хэт удвал буцаж явна, оронд нь өөр хүн ирнэ: тоглоом гацахгүй
      if (stock[b.kind] > 0) b.wait = 0; else if ((b.wait += dt) > PATIENCE) { b.state = 'leave'; continue; }
      if (b.cool <= 0 && stock[b.kind] > 0) {
        b.cool = 0.22; stock[b.kind]--; b.n--; S.pile += GOODS[b.kind].price; b.sum += GOODS[b.kind].price; S.sold++;
        fly(b.kind, V(12, 1.2, b.z), () => V(b.x, 1.1, b.z)); fly('coin', V(b.x, 1.1, b.z), () => V(P.coins.x, 0.3, P.coins.z)); sound.tone(980, 1320, 0.09, 0.07, 'triangle');
        if (b.n <= 0) { b.state = 'leave'; S.pile += Math.round(b.sum * TIP / 10) * 10; sound.tone(1320, 1760, 0.16, 0.08, 'triangle'); fx.burst(20, V(b.x, 2.2, b.z), 0xff6a8a, 1.9, 0.9); }   // захиалгаа бүтэн авбал баярлаж нэмж төлнө
      }
    }
  }
}
function quiz() {
  const at = S.quiz % QUIZ.length, q = QUIZ[at], opts = orderOf(at).map(i => [q[1][i], i === 0]), prize = 400 + Object.keys(S.got).length * 250;
  S.askIn = 55; S.quiz++; voice.say(`q_${W ? 'w' : 's'}${at}`);
  card(L.ask, q[0], opts.map(([t, ok]) => [t, () => {
    if (ok) { earn(prize); sound.trick(); voice.say('right'); fx.burst(40, V(hero.x, 2, hero.z), 0xffd84d, 3, 1); card(`${L.right} +${money(prize)}`, q[2]); } else { sound.tone(300, 200, 0.25, 0.12, 'triangle'); voice.say('wrong'); card(`${L.answer} ${q[1][0]}`, q[2]); }
    save();
  }]), voice.has(`q_${W ? 'w' : 's'}${at}`) && `q_${W ? 'w' : 's'}${at}`);
}

// ---------- Эмээгийн оньсого ----------
/** Гурван зургаас сонгоно. Буруу бол дахин бодно. Эхний оролдлогоор таавал од авна, 3 од бол бонус. */
function riddle() {
  const at = S.riddle % RIDDLES.length, [mnText, enText, pics, mnWhy, enWhy] = RIDDLES[at], id = riddleId(at), prize = 200 + Object.keys(S.got).length * 120;
  let first = true; S.riddleIn = 50; S.riddle++; voice.say(id);
  card(L.riddle, EN ? enText : mnText, [], voice.has(id) && id);
  const row = info.querySelector('.row'); row.classList.add('pics');
  for (const i of mixOf(at)) {
    const b = Object.assign(document.createElement('button'), { className: 'pick', innerHTML: `${art(pics[i])}<span>${THINGS[pics[i]][EN ? 1 : 0]}</span>` });
    b.onclick = () => {
      if (i) { first = false; b.classList.add('no'); b.disabled = true; sound.tone(300, 220, 0.22, 0.1, 'triangle'); voice.say('again'); return; }
      closeCard(); const win = first ? prize : prize / 2; if (first) S.star++;
      const full = S.star >= 3, bonus = full ? prize * 3 : 0, stars = S.star; if (full) S.star = 0;
      earn(win + bonus); sound.trick(); voice.say('right'); fx.burst(full ? 90 : 40, V(hero.x, 2, hero.z), full ? 0xff7ab0 : 0xffd84d, 3, 1);
      card(`${L.right} +${money(win)}`, EN ? enWhy : mnWhy); const s = Object.assign(document.createElement('div'), { className: 'stars', innerHTML: [0, 1, 2].map(n => (n < stars ? '⭐' : '<i>⭐</i>')).join('') }); s.setAttribute('role', 'img'); s.setAttribute('aria-label', `${L.stars} ${stars}/3`); row.prepend(s);
      if (full) s.after(Object.assign(document.createElement('b'), { textContent: `${L.bonus} +${money(bonus)}` })); save();
    };
    row.append(b);
  }
}

// ---------- Цас цэвэрлэх (өвөл) ----------
const DIG = 2.2, drifts = (W ? [[2.2, -6.9], [-1.2, -2.4], [9.2, -2.6], [3, 1], [-4, 2.6], [8, 6.4]] : []).map(([x, z], i) => {
  const root = group(x, z), n = i * 1.7;
  add(merge([ball(0.8, 0xfafdff, { y: 0.02, sy: 0.72 }, 20), ...[0, 1, 2, 3, 4].map(j => { const a = n + j * 1.257, r = 0.42 + (j * 7 % 3) * 0.06; return ball(r, j % 2 ? 0xffffff : 0xe6f0fb, { x: Math.cos(a) * 0.68, y: 0.02, z: Math.sin(a) * 0.6, sy: 0.7 }, 14); }), ball(0.36, 0xffffff, { x: 0.1, y: 0.5, z: -0.05, sy: 0.7 }, 14)]), root);
  root.visible = false; return { x, z, root, left: 0, show: 0 };
});
const shovel = W ? add(merge([cyl(0.028, 0.028, 1.15, 0xa9794a, { y: 0.1 }, 8), box(0.42, 0.4, 0.05, 0xd1282b, { y: -0.62 }), box(0.42, 0.06, 0.06, 0xe9eef4, { y: -0.82 }), cyl(0.03, 0.03, 0.22, 0x6b4526, { y: 0.68, rz: Math.PI / 2 }, 8)])) : null; if (shovel) shovel.visible = false;
/** Цас цаг цагаар ба шуурганы дараа бөөгнөрнө. Явган дэргэд нь очиход өөрөө хүрздэнэ. */
function snowJob(dt) {
  S.dig = null; if (!W || S.storm || S.sold < 3) return;
  if (!drifts.some(q => q.left > 0)) { if ((S.snowIn -= dt) > 0) return; S.snowIn = 75; for (const q of drifts) q.left = 1; if (S.snowed) g.toast(L.snow); return; }
  if (hero.ride || hero.y > 0) return;
  const q = drifts.find(d => d.left > 0 && dist(d, hero) < 1.35); if (!q) return;
  S.dig = q; const was = q.left; q.left = Math.max(0, was - dt / DIG); if (!hero.v) hero.a += clamp(wrap(Math.atan2(-(q.x - hero.x), -(q.z - hero.z)) - hero.a), -9 * dt, 9 * dt);
  if (Math.floor(was * 5) !== Math.floor(q.left * 5)) { fx.burst(12, V(q.x, 0.8, q.z), 0xffffff, 2.6, 0.7); sound.thump(0.2, 1300); }
  if (q.left > 0) return;
  const n = Object.keys(S.got).length, last = !drifts.some(d => d.left > 0), pay = 100 + n * 50, bonus = last ? 300 + n * 150 : 0;
  S.snowed++; earn(pay + bonus, last ? 40 : 0); fly('coin', V(q.x, 0.3, q.z), () => V(hero.x, 1.2, hero.z)); sound.star(drifts.filter(d => d.left <= 0).length); S.dig = null;
  if (last) { g.toast(`${L.clean} +${money(bonus)}`); sound.trick(); voice.say('yay', { gap: 20 }); fx.burst(50, V(hero.x, 2.2, hero.z), 0xffd84d, 3, 1); save(); }
}
function drawSnow(dt, time) {
  for (const q of drifts) { q.show += (q.left - q.show) * Math.min(1, dt * 7); q.root.visible = q.show > 0.03; if (q.root.visible) q.root.scale.set(0.45 + q.show * 0.55, Math.max(0.05, q.show), 0.45 + q.show * 0.55); }
  if (!shovel) return; shovel.visible = !!S.dig && !S.rec && !S.card; if (!shovel.visible) return;
  if (shovel.parent !== hero.p.root) hero.p.root.add(shovel);
  const t = Math.sin(time * 9); shovel.position.set(0.24, 0.72 + t * 0.08, -0.42); shovel.rotation.set(0.75 + t * 0.35, 0, -0.12); hero.p.arms.forEach((a, i) => a.rotation.set(0.95 + t * 0.3, 0, i ? 0.1 : 0.45));
}

// ---------- Хажуугийн самбар: захиалга, хувцас, харагдац ----------
const pics = {}, picOf = k => (pics[k] ??= (() => { const c = document.createElement('canvas'); c.width = c.height = 64; ICON[k](c.getContext('2d')); return c.toDataURL(); })());
const panel = Object.assign(document.createElement('div'), { id: 'side', innerHTML: '<div class="row"></div><ul></ul>' }); panel.dataset.for = 'play'; panel.hidden = true;
const whyBox = Object.assign(document.createElement('div'), { id: 'why', hidden: true });
const wear = Object.assign(document.createElement('div'), { id: 'wear', hidden: true });
document.body.append(panel, whyBox, wear);
panel.querySelector('ul').setAttribute('aria-label', X.orders);
const tool = (icon, label, fn) => { const b = Object.assign(document.createElement('button'), { className: 'small', textContent: icon, title: label, onclick: () => { b.blur(); if (!S.card && !S.game && !(S.rec > 0)) fn(b); } }); b.setAttribute('aria-label', label); panel.firstChild.append(b); return b; };
tool('👗', X.wear, () => { dismount(); S.dress = S.card = true; wear.hidden = false; });
tool('👁️', X.view, () => { setView(S.view === 'top' ? 'back' : 'top'); store.set('view', S.view); g.clearInput?.(); g.toast(S.view === 'top' ? X.viewTop : X.viewBack); });
function redress() {
  if (hero.p?.glb) {
    applyMargadLook(hero.p.glb, margadLookOpts(S.look));
  } else {
    attachMargadGlb(hero, S.look);
  }
  if (guest()) S.room.net.all({ t: 'look', look: myLook() });
  wear.querySelectorAll('button[data-k]').forEach(b => b.setAttribute('aria-pressed', S.look[b.dataset.k] === b.value));
}
{
  const hex = n => '#' + n.toString(16).padStart(6, '0');
  wear.innerHTML = `<div class="panel" role="dialog" aria-label="${X.wear}"><h2>${X.deel}</h2><div class="row">${Object.entries(DEELS).map(([k, [a, b]]) => `<button data-k="deel" value="${k}" aria-label="${X.deels[k]}" style="background:linear-gradient(${hex(a)} 72%,${hex(b)} 72%)"></button>`).join('')}</div><h2>${X.hat}</h2><div class="row">${Object.entries(HATS).map(([k, e]) => `<button data-k="hat" value="${k}" aria-label="${X.hats[k]}">${e}</button>`).join('')}</div><button class="main">${X.done}</button></div>`;
  wear.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.k) { S.look[b.dataset.k] = b.value; store.set('look', S.look); redress(); sound.tone(620, 900, 0.09, 0.08, 'triangle'); } else { S.dress = S.card = false; wear.hidden = true; } };
  redress();
}
let sideKey = '', whyKey = '';
let tip = null, tipT = 0;
function side() {
  moodBtn.hidden = roomBtn.hidden = !S.room; if (!S.room || g.mode !== 'play') moods.hidden = true; if (S.room) { const t = `👫 ${mates.size + 1}`; if (roomBtn.textContent !== t) roomBtn.textContent = t; }
  // Лангуун дээрх бүх захиалга нэг дор. Зочны захиалга алтан өнгөтэй, эхэндээ
  const want = {}; for (const b of buyers) if (b.state === 'come' || b.state === 'wait') want[b.kind] = (want[b.kind] ?? 0) + b.n;
  const list = Object.entries(want).map(([k, n]) => [k, n, stock[k] >= n, false]); if (S.guest && has('newger') && !S.storm) list.unshift([S.guest.k, S.guest.n, hero.stack.filter(k => k === S.guest.k).length >= S.guest.n, true, S.guest.big ? clock(S.guest.t) : '']);
  const key = list.join('|'); if (key !== sideKey) { sideKey = key; panel.querySelector('ul').innerHTML = list.map(([k, n, ok, vip, left]) => `<li class="${vip ? 'vip' : ''}${ok ? ' ok' : ''}"><img src="${picOf(k)}" alt="${GOODS[k].name}">×${n}${ok ? ' ✓' : ''}${left ? ` ⏱ ${left}` : ''}</li>`).join(''); }
  const feet = g.mode === 'play' && needsFeet(); cartS.visible = !S.rec && !S.game; off.hidden = !feet; if (feet && off.dataset.k !== feet[0]) { off.dataset.k = feet[0]; off.querySelector('small').textContent = X.offWhy[feet[0]]; }
  const calm = !feet && g.mode === 'play' && !S.rec && !S.game && !S.card, p = calm && openPads().filter(q => dist(hero, q) < 2.7).sort((a, b) => dist(hero, a) - dist(hero, b))[0]; let w = '', art = '';
  if (p) w = `${p.name}|${why[p.id] ?? X.backWhy}`; else if (calm && !S.storm && has('newger') && dist(hero, GUEST) < 3.4) {
    const q = S.guest, mine = q && hero.stack.includes(q.k); if (q && !mine) S.fetch = S.t + 25;
    w = q ? `${X.guest} ${q.n} ${GOODS[q.k].name.toLowerCase()}|${mine ? X.guestTake : `${X.from[q.k]} ${X.guestPay}`}` : `${X.guests}|${X.guestNone}`; if (q) art = q.k;
  } else if (calm && !hero.ride && nearCart(hero)) w = `${X.cart}|${X.cartWhy}`; else if (calm && !S.storm) {
    // Ширээ, авдрын дэргэд очиход юу болохыг хэдэн секунд тайлбарлана
    const s = stations.find(q => q.on() && dist(hero, q.pos) < 2.35), n = s ? null : herd.find(q => q.fixed && q.root.visible && X.at[q.kind] && dist(hero, q) < 1.9), id = s?.id ?? n?.kind;
    if (id !== tip) { tip = id; tipT = S.t; } if (id && X.at[id] && S.t - tipT < 7) { w = `${s ? GOODS[s.make].name : GOODS[n.make].name}|${X.at[id]}`; art = s ? `${s.take},${s.make}` : n.make; }
  } else tip = null;
  if (w + art !== whyKey) { whyKey = w + art; whyBox.hidden = !w; if (w) { const [a, b] = w.split('|'), t = Object.assign(document.createElement('b'), { textContent: a }); if (art) { const q = Object.assign(document.createElement('span'), { className: 'make' }); art.split(',').forEach((k, i) => { if (i) q.append(' → '); q.append(Object.assign(new Image(40, 40), { src: picOf(k), alt: '' })); }); whyBox.replaceChildren(q, t, b); } else whyBox.replaceChildren(t, b); } }
}

// ---------- Найзуудтай тоглох ----------
const num = (v, a, b) => (Number.isFinite(v) ? clamp(v, a, b) : a), int = (v, n) => (Number.isInteger(v) && v >= 0 && v < n ? v : 0), r2 = v => Math.round(v * 100) / 100, STATE = ['off', 'come', 'wait', 'leave'], VER = 2;
const myLook = () => [Object.keys(DEELS).indexOf(S.look.deel), Object.keys(HATS).indexOf(S.look.hat)], readLook = q => ({ deel: Object.keys(DEELS)[int(q?.[0], 8)], hat: Object.keys(HATS)[int(q?.[1], 5)] });
S.who = int(store.get('who', 0), WHO.length);
const face = i => { const s = sign(110, 110, 0.85); s.draw(i, (c, w, h) => { bubble(c, w, h); c.font = '54px sans-serif'; c.textAlign = 'center'; c.fillText(WHO[i], w / 2, 65); }); return s; };
const mood = sign(150, 150, 1.3); mood.visible = false; scene.add(mood);
const showMood = (o, i) => { o.moodT = 2.6; o.mood = i; sound.tone(700, 1050, 0.12, 0.07, 'triangle'); };
const drawMood = (s, i) => s.draw('m' + i, (c, w, h) => { bubble(c, w, h); c.font = '84px sans-serif'; c.textAlign = 'center'; c.fillText(EMOTES[i], w / 2, 98); });
function mateJoin(id, who, look) {
  mateLeave(id, true); const [x, z] = [hero.x + 1.2, hero.z + 0.6];
  const m = Object.assign(agent(lookOf(look), x, z), { id, mate: true, who, look, y: 0, seen: performance.now(), tag: face(who), moodS: sign(150, 150, 1.3) });
  attachMargadGlb(m, look);
  m.moodS.visible = false; scene.add(m.tag, m.moodS); mates.set(id, m); return m;
}
function mateLeave(id, quiet) {
  const m = mates.get(id); if (!m) return; mates.delete(id); scene.remove(m.p.root, m.tag, m.moodS); if (m.horse) scene.remove(m.horse.root); for (const a of herd) if (a.lead === m) a.lead = null;
  if (!quiet) g.toast(`${WHO[m.who]} ${F.left}`);
}
function drawMates(dt, time) {
  for (const m of mates.values()) {
    m.p.root.visible = true;   // vlog бичихэд түр нуусан дүрийг буцааж гаргана
    puppet(m, dt); m.cap = hero.cap; m.y += ((m.ny ?? 0) - m.y) * Math.min(1, dt * 16); drawAgent(m, dt);
    if (m.ride && !m.horse) { m.horse = { root: new THREE.Group(), legs: { value: new THREE.Vector2(0, 0) } }; scene.add(m.horse.root); add(steedGeo, m.horse.root, softMaterial({ legs: m.horse.legs })); blob(m.horse.root, 0.95, 1.5); }
    if (m.horse) { m.horse.root.visible = !!m.ride; if (m.ride) { Object.assign(m.horse, { x: m.x, z: m.z, a: m.a, v: m.v, y: m.y }); drawSteed(m.horse, dt); } }
    const h = 2.35 + m.y + (m.ride ? 1.1 : 0) + m.stack.length * 0.04; m.tag.position.set(m.x, h, m.z); m.moodT = (m.moodT ?? 0) - dt; m.moodS.visible = m.moodT > 0 && !S.rec; m.tag.visible = !m.moodS.visible && !S.rec;
    if (m.moodS.visible) { drawMood(m.moodS, m.mood); m.moodS.position.set(m.x, h + 0.3 + Math.sin(time * 6) * 0.06, m.z); }
  }
  hero.moodT = (hero.moodT ?? 0) - dt; mood.visible = hero.moodT > 0; if (mood.visible) { drawMood(mood, hero.mood); mood.position.set(hero.x, 2.7 + (hero.ride ? 1.1 : 0), hero.z); }
}
const pose = a => [r2(a.x), r2(a.z), r2(wrap(a.a))], me = () => [...pose(hero), r2(hero.y), hero.ride ? 1 : 0];
function readMe(m, q) { if (!Array.isArray(q)) return; m.net = [num(q[0], -19, 14), num(q[1], -15, 19), num(q[2], -4, 4)]; m.ny = num(q[3], 0, 3); m.ride = q[4] === 1; }
/** Эзэн тал секундэд 8 удаа хөдөлгөөнийг, өөрчлөгдсөн үед нь хөрөнгө, барааг илгээнэ. */
let netT = 0, slow = '';
const codeOf = k => KINDS.indexOf(k), bag = a => a.stack.map(codeOf);
function netTick(dt) {
  const q = S.room; if (!q?.net || (netT -= dt) > 0) return; netT = 0.125; const now = performance.now();
  if (q.role === 'guest') { q.net.all({ t: 'me', p: me() }); if (now - q.seen > 4000 && now - (q.warned ?? 0) > 6000) { q.warned = now; g.toast(F.quiet); } if (now - q.seen > 45000) ended(F.ended); return; }
  for (const m of [...mates.values()]) if (now - m.seen > 45000) mateLeave(m.id);
  if (!mates.size) return;
  const list = [hero, ...mates.values()];
  q.net.all({ t: 's', h: herd.map(a => [...pose(a), r2(a.ready), (a.fed ? 1 : 0) | (a.lost ? 2 : 0) | (a.safe ? 4 : 0) | (a.follow ? 8 : 0) | (a.home ? 16 : 0) | (a.sick << 5)]), b: buyers.map(b => [...pose(b), STATE.indexOf(b.state), codeOf(b.kind), b.n | 0]), k: helpers.map(h => [...pose(h), bag(h)]),
    m: list.map(a => [a === hero ? 0 : a.id, ...(a === hero ? me() : [...pose(a), r2(a.y), a.ride ? 1 : 0]), bag(a), a === hero ? S.who : a.who]), st: stations.map(s => [s.inn, s.out]), $: [Math.floor(S.money), Math.floor(S.pile), S.followers, S.sold], g: S.guest ? [codeOf(S.guest.k), S.guest.n, S.guest.big ? Math.ceil(S.guest.t) : 0] : 0, w: S.storm ? [Math.ceil(S.storm.t), S.storm.n] : 0 }, true);
  const c = { t: 'c', got: Object.keys(S.got), paid: Object.fromEntries(Object.entries(S.paid).map(([k, v]) => [k, Math.floor(v)])), clips: S.clips, gone: S.gone, stock: KINDS.map(k => stock[k]), looks: list.map(a => [a === hero ? 0 : a.id, a === hero ? myLook() : [Object.keys(DEELS).indexOf(a.look.deel), Object.keys(HATS).indexOf(a.look.hat)]]) }, key = JSON.stringify(c);
  if (key !== slow) { slow = key; q.net.all(c); }
}
function hostData(id, m) {
  if (m.t === 'hi') { if (m.v !== VER) { S.room.net.send(id, { t: 'old' }); return; } const a = mateJoin(id, int(m.who, WHO.length), readLook(m.look)); S.room.net.send(id, { t: 'ok', id }); g.toast(`${WHO[a.who]} ${F.came}`); sound.trick(); return; }
  const a = mates.get(id); if (!a) return; a.seen = performance.now();
  if (m.t === 'me') readMe(a, m.p); else if (m.t === 'go') slow = '';
  else if (m.t === 'mood') { const i = int(m.i, EMOTES.length); showMood(a, i); S.room.net.all({ t: 'mood', id, i }); }
  else if (m.t === 'look') { a.look = readLook(m.look); reskin(a); }
  else if (m.t === 'clip') { if (typeof m.id === 'string' && Object.hasOwn(CLIPS, m.id) && !S.clips.includes(m.id)) filmed(m.id); }
  else if (m.t === 'earn' && a.seen - (a.paidAt ?? -1e9) > 2000) { a.paidAt = a.seen; S.money += num(m.n, 0, 15000); S.followers += num(m.f, 0, 300); }
}
function reskin(a) {
  if (a.p?.glb) {
    applyMargadLook(a.p.glb, margadLookOpts(a.look));
  } else {
    attachMargadGlb(a, a.look);
  }
}
function guestData(_, m) {
  const q = S.room; if (!q) return; q.seen = performance.now();
  if (m.t === 'ok') { q.id = m.id; q.ready?.(); return; }
  if (m.t === 'full' || m.t === 'old') { q.refuse?.(m.t); return; }
  if (m.t === 'bye') { ended(F.ended); return; }
  if (!q.live) return;
  if (m.t === 'mood') { if (m.id !== q.id) { const a = mates.get(m.id); if (a) showMood(a, int(m.i, EMOTES.length)); } return; }
  const kind = i => KINDS[int(i, KINDS.length)], items = l => (Array.isArray(l) ? l.slice(0, 20).map(kind) : []);
  if (m.t === 'c') {
    const fresh = Array.isArray(m.got) ? m.got.filter(k => pads.some(p => p.id === k) && !has(k)) : [], first = !q.synced; q.synced = true;
    if (first) S.got = {}; for (const k of fresh) S.got[k] = true;
    S.paid = {}; for (const p of allPads) if (Number.isFinite(m.paid?.[p.id])) S.paid[p.id] = m.paid[p.id];
    S.clips = Array.isArray(m.clips) ? m.clips.filter(k => typeof k === 'string' && Object.hasOwn(CLIPS, k)) : []; KINDS.forEach((k, i) => { stock[k] = num(m.stock?.[i], 0, 99); });
    const had = S.gone; setGone(Array.isArray(m.gone) ? m.gone : []); if (S.gone.join() !== had.join()) { apply(); const n = S.gone.filter(i => !had.includes(i)); if (n.length && !first) g.toast(`${X.lost} ${n.map(i => X.beast[herd[i].kind]).join(', ')}`); }
    if (fresh.length) { apply(); if (!first) { const p = pads.find(u => u.id === fresh.at(-1)); g.toast(p.done ?? p.name); voice.say('yay', { gap: 25 }); sound.trick(); fx.burst(60, V(p.x, 1, p.z), 0xffd84d, 4, 1); if (p.id === 'naadam') S.party = 6; } }
    for (const [id, l] of Array.isArray(m.looks) ? m.looks : []) { const a = mates.get(id); if (a) { const n = readLook(l); if (n.deel !== a.look.deel || n.hat !== a.look.hat) { a.look = n; reskin(a); } } }
    return;
  }
  if (m.t !== 's') return;
  const put = (a, n) => { if (!Array.isArray(n)) return; const start = !a.net; a.net = [num(n[0], -40, 40), num(n[1], -40, 40), num(n[2], -4, 4)]; if (start) [a.x, a.z, a.a] = a.net; };
  herd.forEach((a, i) => { const n = m.h?.[i]; if (!n) return; put(a, n); a.ready = num(n[3], 0, 1); a.fed = !!(n[4] & 1); a.lost = !!(n[4] & 2); a.safe = !!(n[4] & 4); a.follow = !!(n[4] & 8); a.home = !!(n[4] & 16); a.sick = (n[4] >> 5) & 3; });
  buyers.forEach((b, i) => { const n = m.b?.[i]; if (!n) return; const was = b.state; b.state = STATE[int(n[3], 4)]; if (was === 'off') b.net = null; put(b, n); b.kind = kind(n[4]); b.n = num(n[5], 0, 9); b.p.root.visible = b.state !== 'off'; });
  helpers.forEach((h, i) => { const n = m.k?.[i]; if (n) { put(h, n); h.stack = items(n[3]); } });
  stations.forEach((s, i) => { s.inn = num(m.st?.[i]?.[0], 0, 20); s.out = num(m.st?.[i]?.[1], 0, 20); });
  const [cash, pile, fans2, sold] = (m.$ ?? []).map(v => num(v, 0, 1e12)); if (cash > S.money && cash - S.money < 1e6) sound.tone(1200, 1500, 0.05, 0.05, 'triangle'); Object.assign(S, { money: cash, pile, followers: fans2, sold });
  { const was = S.guest?.big, t = num(m.g?.[2], 0, BIG); S.guest = m.g ? { k: kind(m.g[0]), n: num(m.g[1], 0, 20), cool: 0, t, big: t > 0 } : null; if (S.guest?.big && !was) bigNews(); }
  if (W) { const starts = m.w && !S.storm; if (!m.w && S.storm) g.toast(L.calm); S.storm = m.w ? { t: num(m.w[0], 0, 100), n: num(m.w[1], 0, 9) } : null; if (starts) warn(); }
  const here = new Set();
  for (const n of Array.isArray(m.m) ? m.m.slice(0, 6) : []) {
    if (n[0] === q.id) { const l = items(n[6]); if (l.length > hero.stack.length) sound.tone(420 + l.length * 40, 620 + l.length * 40, 0.09, 0.1, 'triangle'); else if (l.length < hero.stack.length) sound.thump(0.18, 1500); hero.stack = l; continue; }
    here.add(n[0]); const a = mates.get(n[0]) ?? mateJoin(n[0], int(n[7], WHO.length), readLook()); readMe(a, n.slice(1, 6)); a.stack = items(n[6]);
  }
  for (const id of [...mates.keys()]) if (!here.has(id)) mateLeave(id);
}
function leave() {
  const q = S.room; if (!q) return; if (q.role === 'host') { save(); q.net.all({ t: 'bye' }); } else S.live = false;
  for (const id of [...mates.keys()]) mateLeave(id, true); S.room = null; q.net.close(); slow = '';
}
function ended(text) { leave(); document.getElementById('exit').click(); ask2(text); }
document.addEventListener('click', e => { if (e.target.closest?.('#exit, #quit')) leave(); }, true);
addEventListener('pagehide', () => { if (S.room?.role === 'host') S.room.net.all({ t: 'bye' }); });

const friends = Object.assign(document.createElement('div'), { id: 'friends', className: 'center', hidden: true }); document.body.append(friends);
const openFriends = Object.assign(document.createElement('button'), { className: 'grow', textContent: F.btn, onclick: () => { sound.start(); lobby(); } });
document.getElementById('playKeys').after(openFriends);
const say2 = (t, bad) => { const p = friends.querySelector('.msg'); p.textContent = t; p.classList.toggle('bad', !!bad); };
function ask2(text) { friends.innerHTML = `<div class="panel" role="dialog"><h2>${F.over}</h2><p>${text}</p><button class="main">OK</button></div>`; friends.hidden = false; friends.querySelector('button').onclick = () => { friends.hidden = true; }; }
function lobby(code = '') {
  friends.innerHTML = `<div class="panel" role="dialog" aria-labelledby="frH"><h2 id="frH">${F.who}</h2><div class="row who">${WHO.map((e, i) => `<button value="${i}" aria-pressed="${i === S.who}">${e}</button>`).join('')}</div>
    <button class="main" id="mk">${F.create}</button><label for="roomCode">${F.or}</label><form class="row"><input id="roomCode" maxlength="7" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="S7KQ2M"><button>${F.join}</button></form><p class="msg" role="status"></p><button class="small" id="bk">${F.back}</button></div>`;
  friends.hidden = false; const $ = q => friends.querySelector(q), input = $('input'); input.value = code; if (code) { $('#mk').className = ''; $('form button').className = 'main'; }
  $('.who').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.who = +b.value; store.set('who', S.who); friends.querySelectorAll('.who button').forEach(o => o.setAttribute('aria-pressed', o === b)); };
  const busy = on => { friends.querySelectorAll('#mk, form button').forEach(b => { b.disabled = on; }); };
  let trying = null; $('#bk').onclick = () => { trying?.close(); trying = null; friends.hidden = true; if (S.room && !S.room.live) S.room = null; };
  const oops = e => { busy(false); if (trying) { trying.close(); trying = null; } if (S.room && !S.room.live) S.room = null; if (e.message !== 'closed') say2(F[e.message] ?? F.net, true); };
  $('#mk').onclick = async () => {
    busy(true); say2(F.wait);
    for (let n = 0; ; n++) {
      const c = newCode(W), net = trying = new Room({ open: () => {}, data: hostData, gone: id => mateLeave(id) });
      try { await net.host(c); if (trying !== net) return; S.room = { role: 'host', code: c, net }; trying = null; opened(c); return; } catch (e) { if (trying !== net) return; if (e.message === 'taken' && n < 3) { net.close(); continue; } oops(e); return; }
    }
  };
  $('form').onsubmit = async e => {
    e.preventDefault(); const c = cleanCode(input.value); if (!goodCode(c)) { say2(F.bad, true); return; }
    if ((c[0] === 'W') !== W) { location.search = `?room=${c}`; return; }
    busy(true); say2(F.wait);
    const net = trying = new Room({ open: id => net.send(id, { t: 'hi', v: VER, who: S.who, look: myLook() }), data: guestData, gone: () => { if (S.room?.live) ended(F.ended); else S.room?.refuse?.('net'); } });
    S.room = { role: 'guest', code: c, net, seen: performance.now() };
    try {
      const ok = new Promise((y, no) => { S.room.ready = y; S.room.refuse = t => no(new Error(t)); setTimeout(() => no(new Error('net')), 32000); }); ok.catch(() => {});
      await net.join(c); await ok; if (trying !== net) return; trying = null; friends.hidden = true; g.begin(); Object.assign(S.room, { live: true, seen: performance.now() }); net.all({ t: 'go' }); hero.x = 2.6 + Math.random(); hero.z = -2.6;
    } catch (err) { if (trying === net) oops(err); }
  };
  if (!code) $('#mk').focus({ preventScroll: true });
}
function opened(c) {
  const url = `${location.origin}${location.pathname}?room=${c}`;
  friends.innerHTML = `<div class="panel" role="dialog"><h2>${F.code}</h2><output class="code">${c}</output><button id="sh">${F.share}</button><p>${F.safe}</p><p class="msg" role="status"></p><button class="main">${F.play}</button></div>`;
  friends.querySelector('#sh').onclick = async () => { const text = `${F.invite} ${c}`; try { if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(`${text}\n${url}`); say2(F.copied); } } catch (e) { if (e.name !== 'AbortError') say2(url); } };
  friends.querySelector('.main').onclick = () => { friends.hidden = true; if (g.mode !== 'play') { g.begin(); S.room.live = true; } };
}
const moods = Object.assign(document.createElement('div'), { id: 'moods', hidden: true, innerHTML: EMOTES.map((e, i) => `<button value="${i}">${e}</button>`).join('') }); document.body.append(moods);
moods.onclick = e => { const b = e.target.closest('button'); if (!b || !S.room) return; b.blur(); moods.hidden = true; const i = +b.value; showMood(hero, i); S.room.net.all(S.room.role === 'host' ? { t: 'mood', id: 0, i } : { t: 'mood', i }); };
const moodBtn = tool('💬', F.emote, () => { moods.hidden = !moods.hidden; }), roomBtn = tool('👫', F.code, () => { if (S.room?.role === 'host') opened(S.room.code); });
if (goodCode(INVITE)) { if (!new URLSearchParams(location.search).get('season')) history.replaceState(null, '', location.pathname); lobby(INVITE); }

// ---------- Vlog ----------
const spots = W ? { ger: P.ger, dog, mimi, snowman: P.snowman, ice: P.lake, tea: P.tea, knit: P.knit, buuz: P.buuz, shagai: P.shagai, sar: P.stage } : {
  ger: P.ger, ovoo: P.ovoo, rack: P.rack, felt: P.felt, airag: P.airag, dog, mimi, naadam: P.stage,
};
/** Ойролцоох, хараахан бичээгүй сэдэв. */
function subject() {
  let best = null;
  const test = (id, p, r) => { if (S.clips.includes(id) || !CLIPS[id]) return; const d = dist(hero, p) - r; if (d < 2.4 && (!best || d < best.d)) best = { id, p, d, r }; };
  for (const h of herd) if (h.root.visible && !h.fixed) test(h.kind, h, 0.6);
  if (W) { for (const id in spots) if (!['tea', 'knit', 'buuz', 'shagai', 'sar'].includes(id) || has(id === 'sar' ? 'naadam' : id)) { if (id === 'ice') { if (onIce(hero)) test(id, P.lake, Math.max(0.1, dist(hero, P.lake) - 1)); } else test(id, spots[id], { ger: 3.6, sar: 2.8 }[id] ?? 0.7); } } else for (const id in spots) if (!['rack', 'felt', 'naadam'].includes(id) && id !== 'airag' || has(id === 'airag' ? 'mare' : id)) test(id, spots[id], { ger: 3.6, ovoo: 2, naadam: 2.8 }[id] ?? 0.7);
  return best;
}
function vlog() {
  if (S.rec > 0 || S.storm) return;
  const s = subject();
  if (!s) { g.toast(S.clips.length === Object.keys(CLIPS).length ? L.allDone : L.near); return; }
  voice.say(['naadam', 'sar'].includes(s.id) ? `clip_${s.id}2` : 'clip_' + s.id); dismount(); hero.y = hero.vy = 0;
  S.rec = 4.2; S.shot = s; S.recA = Math.atan2(s.p.x - hero.x, s.p.z - hero.z);   // сэдэв нь ард нь байна
  if (s.id === 'mimi') {   // Мими Маргадын хажууд зогсож камер руу даллана
    const p = { x: mimi.x, z: mimi.z }, dx = hero.x - p.x, dz = hero.z - p.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d; S.shot = { ...s, p };
    const w = camera.aspect < 0.8 ? 0.72 : 0.98, q = camera.aspect < 0.8 ? 0.55 : 0.35;
    Object.assign(mimi, { x: hero.x + uz * w + ux * q, z: hero.z - ux * w + uz * q, a: Math.atan2(-ux, -uz), job: null, idle: 0 });
  }
  rec.querySelector('span').textContent = CLIPS[s.id]; rec.hidden = false; document.body.classList.add('rec');
  sound.tone(880, 880, 0.12, 0.16, 'square'); sound.tone(1175, 1175, 0.2, 0.14, 'square', 0.14);
}
function filmed(id) {
  if (S.clips.includes(id)) return 0; S.clips.push(id); const n = 500 + S.clips.length * 350;
  if (guest()) S.room.net.all({ t: 'clip', id }); else { S.followers += n; S.money += n; save(); } return n;
}
/** Олсон мөнгө. Найзынд зочилж байвал хамтын хөмрөгт орно. */
function earn(n, f = 0) { if (guest()) S.room.net.all({ t: 'earn', n, f }); else { S.money += n; S.followers += f; } }
function endVlog() {
  rec.hidden = true; document.body.classList.remove('rec'); apply();
  const n = filmed(S.shot.id);
  sound.trick(); voice.say('follow', { gap: 40 }); g.toast(`+${n} ${L.followers}, +${money(n)}`); fx.burst(40, V(hero.x, 2.2, hero.z), 0xff5a8a, 3, 1);
}

function guide() {
  const v = subject(), openList = openPads(), rich = openList.filter(p => S.money >= p.cost - (S.paid[p.id] || 0)).sort((a, b) => a.cost - b.cost)[0];
  S.aim = null; S.cue = null;
  if (W) {
    const near = (list) => list.sort((a, b) => dist(hero, a) - dist(hero, b))[0], cue = (id, aim, hint = L[id]) => { S.cue = id; S.aim = aim; S.hint = hint; };
    if (S.storm) {
      const all = flock(), lost = near(all.filter(a => !a.follow)), n = ` ${herd.filter(a => a.safe && !a.home).length}/${S.storm.n}. ${clock(S.storm.t)}`;
      if (lost) cue('find', lost, L.find + n); else if (all.length) cue('home', P.shed, L.home + n); return;
    }
    const wait = herd.filter(hungry), hay = hero.stack.filter(k => k === 'uvs').length, ready = near(herd.filter(h => !h.fixed && h.root.visible && h.ready >= 1)), goods = hero.stack.length - hero.stack.filter(k => GOODS[k].low).length;
    const ill = near(wait.filter(a => a.sick));
    if (ill && (hay || hero.stack.length < hero.cap)) cue(hay ? 'feed' : 'hay', hay ? ill : P.hay, `${X.faint} ${X.beast[ill.kind]}`); else if (S.sold < 6 || (S.pile > 0 && !openList.length)) {
      if (S.pile > 0) cue('coins', P.coins); else if (goods >= 2) cue('stall', { x: 10.6, z: 1 }); else if (hay && wait.length) cue('feed', near(wait)); else if (ready && hero.stack.length < hero.cap) cue('argal', ready); else if (goods) cue('stall', { x: 10.6, z: 1 }); else if (wait.length) cue('hay', P.hay); else S.hint = L.argal;
    } else if (rich) cue('buy', rich, `${L.can} ${rich.name}`); else if (S.pile > 1500) cue('coins', P.coins); else if (has('tea') && !(S.iced ||= stock.tsai > 0 || stations[0].inn > 0)) cue('ice', near(herd.filter(h => h.kind === 'ice'))); else {
      const next = openList.sort((a, b) => a.cost - b.cost)[0]; S.hint = next ? `${L.next} ${next.name}` : L.done;
      if (v) { S.hint = L.film; S.cue = 'vlog'; } else if (has('shagai') && S.boneIn <= 0) S.cue = 'shagai'; else if (S.askIn <= 0) S.cue = 'grandpa'; else if (riddling()) S.cue = 'grandma'; else if (hero.stack.length >= hero.cap) { S.hint = L.full; S.cue = 'full'; }
      const heap = !v && !S.snowed && near(drifts.filter(q => q.left > 0)); if (heap) { cue('snow', heap); return; }   // анх удаа л зааж өгнө
      const w = !v && wanted(); if (w) { S.aim = w.at; if (S.cue !== 'full') S.hint = `${L.wants} ${GOODS[w.k].name}`; }
    }
    return;
  }
  if (S.sold < 6 || (S.pile > 0 && !openList.length)) {
    const sheep = herd.filter(h => h.kind === 'sheep' && h.ready >= 1).sort((a, b) => dist(hero, a) - dist(hero, b))[0];
    if (S.pile > 0) { S.aim = P.coins; S.hint = L.coins; } else if (hero.stack.length >= 2 || (hero.stack.length && !sheep)) { S.aim = { x: 10.6, z: 1 }; S.hint = L.stall; } else if (sheep) { S.aim = sheep; S.hint = L.wool; } else S.hint = L.grow;
  } else if (rich) { S.aim = rich; S.hint = `${L.can} ${rich.name}`; } else if (S.pile > 1500) { S.aim = P.coins; S.hint = L.coins; } else {
    const next = openList.sort((a, b) => a.cost - b.cost)[0];
    S.hint = next ? `${L.next} ${next.name}` : L.done;
    const w = !v && wanted(); if (w) { S.aim = w.at; S.hint = `${L.wants} ${GOODS[w.k].name}`; }
  }
  if (v && S.sold >= 6 && !rich) S.hint = L.film;
  if (hero.stack.length >= hero.cap && S.sold >= 6 && !rich) S.hint = L.full;
}
/** Дэлгэцийн зааврыг дуугаар: өөрчлөгдөхөд нэг, удаан гацвал дахин хэлнэ. */
function coach(dt) {
  const id = S.extra ? S.extra : W ? (S.cue === 'find' ? 'storm' : S.cue) : { [L.coins]: 'coins', [L.stall]: 'stall', [L.wool]: 'wool', [L.film]: 'vlog', [L.full]: 'full' }[S.hint] ?? (S.hint.startsWith(L.can) ? 'buy' : S.askIn <= 0 && S.sold >= 6 ? 'grandpa' : riddling() ? 'grandma' : null);
  S.guide = id ?? S.guide; S.sayIn -= dt;
  if (!id || S.sayIn > 0 || voice.talking) return;
  if (id !== S.said) { S.said = id; S.sayIn = 2.5; voice.say(id, { gap: S.sold < 6 ? 6 : 45 }); } else if ((S.nag = (S.nag ?? 0) + dt) > 14) { S.nag = 0; voice.say(id, { gap: 25 }); }
}
// Тайван 5 өнгийн аялгуу: 0 = завсарлага
const TUNE = [5, 0, 6, 8, 9, 0, 8, 6, 5, 0, 3, 5, 6, 0, 0, 0, 8, 0, 9, 10, 9, 8, 6, 0, 5, 6, 5, 3, 5, 0, 0, 0, 3, 0, 5, 6, 8, 0, 6, 5, 3, 0, 1, 3, 5, 0, 0, 0, 6, 8, 9, 8, 6, 5, 3, 0, 1, 3, 5, 3, 1, 0, 0, 0], BASS = [1, 1, 3, 1, 4, 3, 2, 1];
const pitch = n => 196 * 2 ** (Math.floor((n - 1) / 5) + [0, 2, 4, 7, 9][(n - 1) % 5] / 12);
/** Хотны амьдрал: мал, бараа, худалдаа. Өрөөнд эзэн тал л тооцно. on: Маргад өөрөө ажиллаж байгаа эсэх. */
function world(dt, on) {
  const all = on ? team() : [...mates.values()];
  if (W) { storm(dt); hunger(dt); }
  orders(dt); if (on) wealth();
  for (const a of all) { work(a, dt); trade(a, dt); }
  for (const h of helpers) helper(h, dt);
  for (const s of stations) if (s.on()) { if (s.inn >= s.need && s.out < s.max) { s.t += dt / s.time; if (s.t >= 1) { s.t = 0; s.inn -= s.need; s.out++; } } }
  if (on) mimiHelps(dt);
  shop(dt);
  // Мөнгө авах
  const taker = S.pile > 0 && all.find(a => dist(a, P.coins) < 1.9);
  if (taker) { S.payT -= dt; if (S.payT <= 0) { S.payT = 0.05; const n = Math.min(S.pile, Math.max(300, Math.ceil(S.pile / 8))); S.pile -= n; S.money += n; fly('coin', V(P.coins.x, 0.4, P.coins.z), () => V(taker.x, 1.2, taker.z)); sound.tone(1200, 1500, 0.06, 0.07, 'triangle'); } }
  // Тэмдэг дээр зогсож худалдаж авах
  for (const a of all) {
    const p = openPads().find(q => onPad(a, q)); if (!p || a.v > 2.5) continue;
    const paid = S.paid[p.id] || 0, n = Math.min(S.money, p.cost - paid, Math.max(20, p.cost * dt / 1.1));
    if (n > 0) { S.money -= n; S.paid[p.id] = paid + n; S.tick = (S.tick ?? 0) - dt; if (S.tick <= 0) { S.tick = 0.07; fly('coin', V(a.x, 1.2, a.z), () => V(p.x, 0.1, p.z)); sound.tone(700 + 500 * paid / p.cost, 900 + 500 * paid / p.cost, 0.05, 0.06, 'triangle'); } }
    if (S.paid[p.id] >= p.cost - 0.5) buy(p);
  }
  if ((S.saveIn -= dt) <= 0) { S.saveIn = 5; save(); }
}
const onPad = (a, p) => Math.abs(a.x - p.x) < 1.3 && Math.abs(a.z - p.z) < 1.05;
let wasFree = true;
function update(dt) {
  netTick(dt);
  const free = !S.card && !(S.rec > 0) && !S.game;
  if (!free && wasFree) g.clearInput?.();
  wasFree = free;
  // Өрөөнд байхад нэг нь асуулт уншиж, тоглож байсан ч бусдад нь хот амьдарсаар байна
  if (!free && S.room?.role === 'host') world(dt, false);
  if (S.card) return;
  S.live = true; S.t += dt;
  if (S.rec > 0) { S.rec -= dt; if (S.rec <= 0) endVlog(); return; }
  if (g.pressed.has('KeyV')) { vlog(); if (S.rec > 0) return; }
  const k = (...c) => (c.some(x => g.keys.has(x)) ? 1 : 0);
  let mx = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + g.stick.x, mz = k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp') - g.stick.y; const len = Math.min(1, Math.hypot(mx, mz));
  if (S.view === 'back') {
    // Камер ард нь: чирж эргүүлнэ, хажуу тийш алхахад аяндаа дагаж эргэнэ
    S.yaw = wrap(S.yaw - g.look.x * 0.0065); S.pitch = clamp(S.pitch + g.look.y * 0.0045, 0.06, 1.15);
    if (g.look.x) S.free = 0.8; else if ((S.free = (S.free ?? 0) - dt) <= 0 && len > 0.12 && !S.game) S.yaw = wrap(S.yaw - clamp(mx, -1, 1) * 1.35 * dt);
    const c = Math.cos(S.yaw), n = Math.sin(S.yaw); [mx, mz] = [mx * c + mz * n, mz * c - mx * n];
  }
  if (S.game) { if (S.game.kind) playFest(dt); else playDuel(dt); return; }
  if (W) {
    // Мөсөн дээр хурдалж гулгана
    const ice = onIce(hero), r = 1 - Math.exp(-dt * (ice ? 1.6 : 14)), on = ice && len > 0.12; S.sx += ((on ? mx * hero.speed * 0.7 : 0) - S.sx) * r; S.sz += ((on ? mz * hero.speed * 0.7 : 0) - S.sz) * r; hero.x += S.sx * dt; hero.z += S.sz * dt;
    S.boneIn -= dt;
    if (has('shagai') && S.boneIn <= 0 && !hero.ride && !S.storm && len < 0.12 && dist(hero, P.shagai) < 1.5 && !S.on) { beginDuel(); return; }
  }
  if (gers(dt) || festival(dt, len)) return;
  if (g.pressed.has('KeyE')) saddle();
  if (g.pressed.has('Space') && hero.y <= 0) { hero.vy = hero.ride ? 7.6 : 6.6; sound.tone(330, 620, 0.14, 0.08, 'triangle'); }
  if (hero.vy || hero.y > 0) { hero.vy -= 19 * dt; hero.y += hero.vy * dt; if (hero.y <= 0) { hero.y = hero.vy = 0; fx.burst(6, V(hero.x, 0.15, hero.z), W ? 0xffffff : 0xd8c08a, 1.2, 0.4); sound.thump(0.12, 900); } }
  hero.v = 0;
  if (len > 0.12) { move(hero, Math.atan2(-mx, -mz), pace() * len, dt); S.idle = 0; } else { S.idle = (S.idle ?? 0) + dt; if (S.idle > 1.2 && S.view === 'top' && !hero.ride) hero.a += clamp(wrap(Math.PI - hero.a), -5 * dt, 5 * dt); }
  hero.x = clamp(hero.x, -19, 13.6); hero.z = clamp(hero.z, -14.5, 19); collide(hero);
  S.on = openPads().find(p => onPad(hero, p)) ?? null;
  if (!guest()) world(dt, true);
  S.askIn -= dt; if (S.askIn <= 0 && S.sold >= 6 && !hero.ride && dist(hero, P.grandpa) < 1.9 && !S.storm) { quiz(); return; }
  S.riddleIn -= dt; if (riddling() && !hero.ride && len < 0.12 && dist(hero, emee) < 1.9) { riddle(); return; }
  snowJob(dt);
  guide(); extras(); coach(dt);
  if ((S.tune -= dt) <= 0) {
    S.tune += W ? 0.4 : 0.34; const i = S.beat = ((S.beat ?? -1) + 1) % TUNE.length, n = TUNE[i], q = voice.talking ? 0.35 : 1;
    if (n) { const f = pitch(n) * (W ? 1.5 : 1); sound.tone(f, f, W ? 1 : 0.62, 0.032 * q, W ? 'sine' : 'triangle'); sound.tone(f * 2, f * 2, W ? 0.7 : 0.3, (W ? 0.014 : 0.009) * q); }
    if (i % 4 === 0) { const f = pitch(BASS[(i >> 3) % 8]) / 2; sound.tone(f, f, 1.2, 0.05 * q); }
  }
}

// ---------- Зураглал ----------
const eye = V(0, 12, 10), look = V(0, 0, 0), wantEye = V(0, 0, 0), wantLook = V(0, 0, 0);
function drawAgent(a, dt, vee) {
  const lift = a.ride ? 1.1 + Math.abs(Math.sin(a.p.stride * 1.4)) * Math.min(0.1, a.v * 0.02) : 0;
  a.p.root.position.set(a.x, (a.y ?? 0) + lift, a.z); a.p.root.rotation.y = a.a;
  a.p.riding = !!a.ride;
  walk(a.p, a.v, dt, a.stack.length > 0, vee);
  a.p.legs.forEach((l, i) => { l.rotation.z = a.ride ? (i ? 0.75 : -0.75) : 0; if (a.ride) l.rotation.x = 0.35; });
  if (a.ride && !vee) for (const q of a.p.arms) q.rotation.x = 0.85; else if (a.y > 0.02 && !a.stack.length) a.p.arms.forEach((q, i) => q.rotation.set(0, 0, i ? 1.9 : -1.9));
  while (a.meshes.length > a.stack.length) a.p.root.remove(a.meshes.pop().m);
  let y = 0.55;
  a.stack.forEach((k, i) => {
    let e = a.meshes[i];
    if (!e || e.k !== k) { if (e) a.p.root.remove(e.m); e = a.meshes[i] = { k, m: itemMesh(k), s: 0 }; a.p.root.add(e.m); }
    e.s = Math.min(1, e.s + dt * 6); e.m.scale.setScalar(e.s); e.m.position.set(Math.sin(a.p.stride) * 0.012 * i * Math.min(1, a.v), y, 0.5); y += LIFT[k];
  });
}
const fogNear = scene.fog.near, fogFar = scene.fog.far; let gust = 0;
function weather(dt) {
  if (!W) return;
  gust += ((S.storm && !S.rec ? 1 : 0) - gust) * Math.min(1, dt * 1.2);
  S.snow(dt, look, gust, g.renderer.domElement.height); dome.material.uniforms.storm.value = gust;
  scene.fog.near = fogNear + (9 - fogNear) * gust; scene.fog.far = fogFar + (33 - fogFar) * gust; scene.fog.color.setHex(0xd9e6f0);
  sun.intensity = 2.15 - gust * 1.45; fill.intensity = 1.38 + gust * 0.4;
  if (sound.ctx && sound.wind) { const t = sound.ctx.currentTime; sound.wind.gain.gain.setTargetAtTime(g.mode === 'play' && !g.paused && (dt || S.room) ? 0.012 + gust * (voice.talking ? 0.2 : 0.6) : 0, t, 0.4); sound.wind.filter.frequency.setTargetAtTime(330 + gust * 520 + Math.sin(performance.now() / 900) * 160 * gust, t, 0.3);
    // Шуурга үргэлжлэх турш салхи хааяа исгэрнэ
    if (S.storm && dt && g.mode === 'play' && (S.howlIn = (S.howlIn ?? 7) - dt) <= 0) { S.howlIn = 6 + Math.random() * 4; if (!voice.talking) howl(sound.ctx, sound.noise, sound.out, 1.5, t, 3); }
  }
}
function render(dt, time) {
  const title = g.mode === 'title' || g.mode === 'board', k = r => 1 - Math.exp(-dt * r);
  if (S.card && !S.room) dt = 0;
  for (const a of herd) if (a.root.visible) graze(a, dt, time);
  if (guest()) for (const o of [...helpers, ...buyers]) puppet(o, dt);
  drawMates(dt, time); drawAgent(hero, dt, S.rec > 0 || title); liven(dt, time, title);
  for (const h of helpers) if (has(h.id) || h === emee) drawAgent(h, dt);
  drawSnow(dt, time);
  for (const b of buyers) if (b.state !== 'off') {
    b.p.root.position.set(b.x, 0, b.z); b.p.root.rotation.y = b.a; walk(b.p, S.rec > 0 ? 0 : b.v, dt);
    b.s.visible = b.state !== 'leave' && !S.rec && !S.game; if (b.s.visible) b.s.draw(b.kind + b.n, (c, w, h) => { bubble(c, w, h); icon(c, b.kind, 22, 14, 72); c.fillStyle = '#12281f'; c.font = '700 50px Rubik, sans-serif'; c.textAlign = 'left'; c.fillText('×' + b.n, 108, 68); });
  }
  walk(grandpa, 0, dt); grandpa.head.rotation.z = Math.sin(time * 1.4) * 0.06;
  ask.visible = S.askIn <= 0 && S.sold >= 6 && !S.rec && !title && !S.storm && !S.game; ask.position.y = 2.6 + Math.sin(time * 3) * 0.1;
  ask3.visible = riddling() && !S.rec && !title && !S.game; ask3.position.set(emee.x, 2.5 + Math.sin(time * 3 + 1) * 0.1, emee.z);
  // Нохой дагана
  {
    const c = Math.cos(hero.a), n = Math.sin(hero.a), back = S.view === 'back', tx = hero.x + (back ? c * 1.2 + n * 0.8 : 1.2), tz = hero.z + (back ? c * 0.8 - n * 1.2 : 0.9), far = dist(dog, hero);
    const v = S.rec > 0 || S.game || !dt ? 0 : chase(dog, tx, tz, Math.max(7, pace() * 1.12) * (far > 6 ? 1.4 : 1), dt, dog.run ? 0.5 : 1.5);
    dog.run = v > 0; dog.lag = far > 6 && !S.rec && !S.game ? (dog.lag ?? 0) + dt : 0;
    if (title && !v) dog.a += clamp(wrap((Math.PI + 0.25) - dog.a), -5 * dt, 5 * dt);
    if (dog.lag > 3 || far > 22) { dog.lag = 0; dog.x = hero.x + n * 3; dog.z = hero.z + c * 3; collide(dog); }   // хэт хоцорвол ард нь гарч ирнэ
    if (hero.ride || steed.call) steed.spot = null;
    if (hero.ride) { Object.assign(steed, { x: hero.x, z: hero.z, a: hero.a, v: hero.v, y: hero.y }); } else if (steed.call && dt) { steed.v = chase(steed, hero.x + c * 1.4, hero.z - n * 1.4, 11, dt, 0.9); if (!steed.v) { steed.call = false; sound.tone(520, 700, 0.2, 0.07, 'sawtooth'); } } else steed.v = dt ? giveWay(dt) : 0;
    drawSteed(steed, dt); steed.root.visible = !S.game && !title;
    if (dog.mixer) {
      dog.root.position.set(dog.x, 0, dog.z); dog.root.rotation.y = dog.a;
      if (v > 0.25) {
        dog.still = 0;
        dog.playfulT = 0;
        playClip(dog, 'Run', clamp(v / 4.2, 0.85, 1.7), 0.14);
      } else {
        const calmClip = dog.actions.TailWagCalm ? 'TailWagCalm' : 'Idle';
        if (dog.playfulT > 0) {
          dog.playfulT -= dt;
          if (dog.playfulT <= 0) {
            dog.still = 0;
            playClip(dog, calmClip, 1.0, 0.24);
          } else {
            playClip(dog, 'PlayfulIdle', 1.0, 0.24);
          }
        } else {
          if (dt > 0) dog.still = (dog.still ?? 0) + dt;
          if (dog.still >= 5.0 && dog.actions.PlayfulIdle) {
            dog.playfulT = dog.actions.PlayfulIdle.getClip().duration || 6.0;
            playClip(dog, 'PlayfulIdle', 1.0, 0.24);
          } else {
            playClip(dog, calmClip, 1.0, 0.24);
          }
        }
      }
      dog.mixer.update(Math.min(dt, 0.05));
    } else {
      dog.root.position.set(dog.x, v ? Math.abs(Math.sin(time * 13)) * 0.09 : 0, dog.z); dog.root.rotation.y = dog.a; dogLegs.value.x += dt * 14; dogLegs.value.y += ((v ? 0.7 : 0) - dogLegs.value.y) * Math.min(1, dt * 10); tail.rotation.z = Math.sin(time * 11) * 0.5;
    }
  }
  drawMimi(dt, time, title);
  for (const s of stations) if (s.on()) {
    s.outs.forEach((m, i) => { m.visible = i < s.out; }); s.ins.forEach((m, i) => { m.visible = i < s.inn; });
    s.plate.draw(s.inn + '|' + s.out, (c, w, h) => drawPlate(c, w, h, `${GOODS[s.take].name} → ${GOODS[s.make].name}`)); s.plate.visible = !S.rec && dist(hero, s.pos) < 5; { const q = S.view === 'back' ? 0.27 : 0.42; s.plate.scale.set(q * 300 / 64, q, 1); s.plate.position.y = S.view === 'back' ? 2.1 : 2.5; }
  }
  for (const [kind, j, m] of shelf) m.visible = stock[kind] > j;
  coins.count = Math.min(48, Math.ceil(S.pile / 250));
  for (const p of allPads) if (p.m.visible) { p.draw(); p.m.scale.setScalar(S.on === p ? 1.07 : 1); p.m.rotation.y = S.view === 'back' ? S.yaw : 0; }
  arrow.visible = pointer.visible = !!S.aim && g.mode === 'play' && !S.rec && !S.game;
  const what = S.extra ? (S.extra === 'guest' ? 'guest' : 'cup') : W ? (S.cue in PIC ? S.cue : 'buy') : S.aim && { [L.coins]: 'coins', [L.stall]: 'stall', [L.wool]: 'wool' }[S.hint] || 'buy';
  pic.visible = arrow.visible && !S.card;
  if (what === 'guest' && S.guest) PIC.guest = ICON[S.guest.k];
  if (pic.visible) { pic.position.set(S.aim.x, 3 + Math.sin(time * 4) * 0.08 + (S.aim.kind ? 0.6 : 0), S.aim.z); pic.draw(what + (what === 'guest' ? S.guest?.k : ''), (c, w, h) => { bubble(c, w, h); PIC[what](c = (c.translate(20, 12), c.scale(1.25, 1.25), c)); }); }
  document.body.classList.toggle('canfilm', S.hint === L.film);
  if (S.aim) { arrow.position.set(S.aim.x, 1.7 + Math.abs(Math.sin(time * 4)) * 0.4 + (S.aim.kind ? 0.6 : 0), S.aim.z); arrow.rotation.y = time * 2; pointer.position.set(hero.x, 0, hero.z); pointer.rotation.y = Math.atan2(-(S.aim.x - hero.x), -(S.aim.z - hero.z)); if (dist(hero, S.aim) < 3) pointer.visible = false; }
  if (has('naadam')) { if ((S.party = (S.party ?? 0) - dt) > 0 && Math.random() < dt * 14) fx.burst(16, V(P.stage.x + Math.random() * 5 - 2.5, 4.5, P.stage.z), pick([0xffd84d, 0xff5a7a, 0x4fc3ff, 0x5fe08a]), 3, 1.6); }
  for (let i = flying.length; i--;) { const f = flying[i]; f.t += dt / 0.28; if (f.t >= 1) { scene.remove(f.m); flying.splice(i, 1); continue; } f.m.position.lerpVectors(f.from, f.to(), f.t); f.m.position.y += Math.sin(f.t * Math.PI) * 1.1; }
  fx.update(dt); S.wind(time); S.pollen?.(time); S.alive(time); weather(dt); S.clouds.rotation.y = time * 0.004; dome.position.copy(camera.position);
  document.getElementById('score').style.setProperty('--len', money(S.money).length * 0.86);
  side();
  followers.textContent = `${S.followers.toLocaleString('en').replace(/,/g, '\u00a0')} ${L.followers}, vlog ${S.clips.length}/${Object.keys(CLIPS).length}`;

  let fov = 40;
  if (S.game?.kind) fov = festCam(k); else if (S.game) { dog.root.visible = false; { const z = camera.aspect < 0.8 ? 1.45 : 1; wantEye.set(P.shagai.x + (camera.aspect > 1 ? 1.35 : 0), 5 * z, P.shagai.z + 4.1 * z); } wantLook.set(P.shagai.x + (camera.aspect > 1 ? 1.35 : 0), camera.aspect < 0.8 ? -1.3 : camera.aspect > 1 ? 0 : -0.55, P.shagai.z + 0.2); hero.a = Math.PI; hero.x += (P.shagai.x - 2 - hero.x) * k(5); hero.z += (P.shagai.z + 0.3 - hero.z) * k(5); } else if (title) {
    hero.a = Math.PI + 0.25; fov = 42;
    wantEye.set(hero.x - 0.7 + Math.sin(time * 0.3) * 0.2, 1.75, hero.z + 4.6); wantLook.set(hero.x - 0.1, 1.35, hero.z - 2);
    if (camera.aspect < 0.8) { wantEye.set(hero.x, 2, hero.z + 6.6); wantLook.set(hero.x, -0.75, hero.z); }
  } else if (S.rec > 0) {
    // Селфи: Маргад урд, сэдэв нь ард
    const p = S.shot.p, dx = hero.x - p.x, dz = hero.z - p.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, big = S.shot.r > 1;
    hero.a = Math.atan2(-ux, -uz) + 0.18; fov = big ? 62 : 52;
    const tall = camera.aspect < 0.8, far = tall ? 3.7 : 2.5, side = tall ? 0.45 : 0.75, aim = tall ? 0.22 : 0.55;
    wantEye.set(hero.x + ux * far + uz * side, 1.55, hero.z + uz * far - ux * side); wantLook.set(hero.x + uz * aim - ux, big ? 1.75 : 1.25, hero.z - ux * aim - uz);
    eye.copy(wantEye); look.copy(wantLook);
    // Камер, Маргад хоёрын хооронд орсон мал, хүнийг түр нууна
    const hide = (o, q) => { if (q === p) return; const fx = q.x - hero.x, fz = q.z - hero.z, along = fx * ux + fz * uz; if (along > -0.7 && along < far + 2 && Math.abs(fx * uz - fz * ux) < 1.9) o.visible = false; };
    for (const a of herd) hide(a.root, a); for (const b of buyers) hide(b.p.root, b); for (const h of helpers) hide(h.p.root, h); hide(dog.root, dog); if (S.shot.id !== 'mimi') hide(mimi.root, mimi); hide(steed.root, steed); for (const m of mates.values()) { hide(m.p.root, m); if (m.horse) hide(m.horse.root, m); } hide(grandpa.root, P.grandpa);
  } else if (S.dress) {
    hero.a = Math.PI + 0.25; const tall = camera.aspect < 0.8; wantEye.set(hero.x, 1.9, hero.z + (tall ? 5.4 : 4)); wantLook.set(hero.x + (tall ? 0 : 0.95), tall ? 0.1 : 0.95, hero.z);
  } else if (S.view === 'back') {
    const tall = camera.aspect < 0.8, c = Math.cos(S.yaw), n = Math.sin(S.yaw), head = 1.45 + (hero.ride ? 0.95 : 0) + hero.y * 0.6; let D = (tall ? 7.2 : 6) + (hero.ride ? 1.3 : 0); fov = tall ? 62 : 55;
    for (; D > 1.8; D -= 0.4) { const x = hero.x + n * Math.cos(S.pitch) * D, z = hero.z + c * Math.cos(S.pitch) * D, y = head + Math.sin(S.pitch) * D; if (!solids.some(q => q[2] > 2 && (!q[3] || has(q[3])) && Math.hypot(x - q[0], z - q[1]) < q[2] + 0.3 && y < 4.2)) break; }
    wantEye.set(hero.x + n * Math.cos(S.pitch) * D, head + Math.sin(S.pitch) * D, hero.z + c * Math.cos(S.pitch) * D); wantLook.set(hero.x - n * 0.8, head, hero.z - c * 0.8);
  } else {
    const z = camera.aspect < 0.8 ? 1.36 : 1;
    wantEye.set(hero.x, 12.2 * z, hero.z + 10.4 * z); wantLook.set(hero.x, 0.4, hero.z - 0.6);
  }
  if (eye.distanceTo(wantEye) > 25) { eye.copy(wantEye); look.copy(wantLook); }
  const near = title || S.view === 'back' && !S.game; eye.lerp(wantEye, k(near ? 16 : 7)); look.lerp(wantLook, k(near ? 18 : 9));
  camera.position.copy(eye); camera.lookAt(look);
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  sun.target.position.set(hero.x, 0, hero.z - 2); sun.position.set(hero.x - 16, 30, hero.z + 13);
}
g.run();
