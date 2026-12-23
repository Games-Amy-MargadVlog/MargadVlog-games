import { createGame } from '../shared/engine.js';
import * as THREE from 'three';
import { canvasTexture, Particles } from '../shared/geo.js';

// Цаасан урлалын хана: зургаан зураг бүр нэг гар хөдөлгөөнөөр амилна.
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const WORK = 5, DANCE = 6;   // зураг бүрд хамгийн багадаа хэдэн секунд хөдлөх, дараа нь хэдэн секунд бүжиглэх
const GAP = 60, CAM = -0.3, S = { i: 0, stars: 0, day: 1, prog: 0, work: 0, still: 9, done: 0, idle: 0, cam: 0, time: 0 };
let halfW = 8, halfH = 4.4;
const hands = [0, 1].map(() => ({ x: 0, y: 0, on: false, px: 0, py: 0 }));

const g = createGame({
  id: 'morning', title: 'Хөдөөгийн өглөө', board: false,
  lead: 'Гараа хөдөлгөж цаасан зургийг амилуулаарай. Цонх арчиж, гадас цохиж, нараа мандуулаад, зураг бүрийн дараа хамтдаа бүжиглэнэ.',
  moves: [['Арч, даллаж мэндэл', 'цонхны цаадах найзуудаа ол'], ['Цохи, бүл', 'гэрийн гадас, хөхүүртэй айраг'], ['Тат', 'гэрийн өрхийг нээ'], ['Хоёр гараа өргө', 'нар мандуул']],
  note: 'Камераас 2 метр орчим зайд, хоёр гараа дэлгэхэд багтахаар зогс. Цаг, онооны шахалт байхгүй. Камергүй бол хулгана эсвэл хуруугаараа чирж тоглоно. Камерын дүрс хаашаа ч илгээгдэхгүй.',
  start, update, render, pose, tap: () => { if (stage().kind === 'hit') strike(); },
  resize(a) { halfH = Math.max(4.5, 4.7 / a); halfW = halfH * a; },
  score: () => `★ ${S.stars}`, sub: () => `${S.i + 1}/${stages.length} зураг`, stats: () => [],
  goText: 'Өглөөний мэнд!', ready: () => 'Сайн байна, хөдлөлгүй зогс',
});
const { scene, camera, sound } = g;
camera.fov = 32;

// ---------- Цаас ----------
const grain = canvasTexture(256, 256, c => { const d = c.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { const v = 236 + Math.random() * 19; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } c.putImageData(d, 0, 0); });
grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(0.35, 0.35);
const mats = {}, paper = color => mats[color] ??= new THREE.MeshStandardMaterial({ color, map: grain, roughness: 1 });
const shapeOf = pts => new THREE.Shape(pts.map(p => new THREE.Vector2(...p)));
const soft = pts => new THREE.Shape(new THREE.SplineCurve([...pts, pts[0]].map(p => new THREE.Vector2(...p))).getPoints(pts.length * 7));
const oval = (rx, ry = rx, n = 40) => shapeOf(Array.from({ length: n }, (_, i) => [Math.cos(i / n * 2 * Math.PI) * rx, Math.sin(i / n * 2 * Math.PI) * ry]));
const rect = (w, h, r = 0.06) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
const star = (n, R, r) => shapeOf(Array.from({ length: n * 2 }, (_, i) => { const a = i * Math.PI / n + Math.PI / 2, q = i % 2 ? r : R; return [Math.cos(a) * q, Math.sin(a) * q]; }));
/** Нэг хуудас цаас: s хэлбэр, өнгө, байрлал. */
function cut(parent, s, color, x = 0, y = 0, z = 0, rz = 0, depth = 0.07) {
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 14 }), paper(color));
  m.position.set(x, y, z); m.rotation.z = rz; m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
const group = (parent, x = 0, y = 0, z = 0) => { const o = new THREE.Group(); o.position.set(x, y, z); parent.add(o); return o; };
const strip = (parent, a, b, w, color, z) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]); return cut(parent, rect(d, w, w * 0.4), color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z, Math.atan2(b[1] - a[1], b[0] - a[0])); };
const hill = (parent, y, amp, color, z, k = 0, f = 0.32) => cut(parent, shapeOf([[-26, -22], ...Array.from({ length: 66 }, (_, i) => { const x = -26 + i * 0.8; return [x, y + Math.sin(x * f + k) * amp + Math.sin(x * f * 2.3 + k * 2) * amp * 0.35]; }), [26, -22]]), color, 0, 0, z);
const cloud = (parent, x, y, z, s = 1, color = 0xffffff) => { const o = cut(parent, soft([[-1.6, 0], [-1.5, 0.5], [-0.8, 0.6], [-0.5, 1.1], [0.3, 1.1], [0.6, 0.65], [1.3, 0.65], [1.6, 0.1], [1.2, -0.15], [-1.2, -0.15]]), color, x, y, z); o.scale.set(s, s, 1); return o; };

scene.add(new THREE.HemisphereLight(0xffffff, 0xb9b2d8, 2));
const sun = new THREE.DirectionalLight(0xfff2dc, 2.3), aim = new THREE.Object3D();
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -0.0008; sun.target = aim;
Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 11, bottom: -11, near: 1, far: 40 });
scene.add(sun, aim);
const bits = new Particles(scene, 420, 0.24, { gravity: 5 });

// ---------- Дүрүүд ----------
function ger(parent, x, y, z, s = 1) {
  const o = group(parent, x, y, z); o.scale.set(s, s, 1);
  cut(o, rect(4.4, 1.7), 0xfffaf0); cut(o, shapeOf([[-2.45, 0.8], [-0.55, 2.05], [0.55, 2.05], [2.45, 0.8]]), 0xf1e8d6, 0, 0, 0.1);
  cut(o, rect(4.5, 0.16), 0x2369b8, 0, 0.7, 0.2); cut(o, rect(4.4, 0.1), 0xd8a13c, 0, -0.1, 0.12); cut(o, rect(1, 1.35), 0xd8582a, 0, -0.17, 0.24); cut(o, rect(0.7, 0.45), 0xffc93d, 0, 0.08, 0.33); cut(o, rect(0.7, 0.45), 0x1d8a62, 0, -0.48, 0.33);
  cut(o, rect(1.1, 0.2), 0xd8582a, 0, 2.1, 0.16); return o;
}
function face(o, y, eye, gap = 0.2, z = 0.3, r = 0.07) { for (const s of [-1, 1]) { cut(o, oval(r, r * 1.25), eye, s * gap, y, z); cut(o, oval(r * 0.33), 0xffffff, s * gap + r * 0.3, y + r * 0.4, z + 0.08); } }
/** Гар нь мөрөн дээрээ эргэж даллана. */
const arm = (o, x, y, z, w, l, color, tip) => { const p = group(o, x, y, z); cut(p, rect(w, l, w * 0.45), color, 0, l / 2 - w * 0.3); if (tip != null) cut(p, oval(w * 0.62), tip, 0, l - w * 0.2, 0.08); return p; };
/** Маргадаас нэг толгой намхан. */
function mimi(parent, x, y, z) {
  const root = group(parent, x, y, z), o = group(root, 0, -0.26, 0), B = 0x3f8be0, D = 0x2a64b8;
  for (const s of [-1, 1]) {
    cut(o, oval(0.26, 0.66), D, s * 0.9, 1.12, -0.14, s * 0.42); cut(o, oval(0.14, 0.44), 0xffd98a, s * 0.92, 1.06, -0.04, s * 0.42);
    strip(o, [s * 0.2, 2], [s * 0.42, 2.62], 0.07, D, -0.05); cut(o, oval(0.13), 0xffe066, s * 0.42, 2.66, 0.02); cut(o, rect(0.27, 0.6, 0.12), B, s * 0.2, -0.75, -0.02);
  }
  cut(o, soft([[-0.4, 0.62], [0.4, 0.62], [0.46, -0.3], [0, -0.52], [-0.46, -0.3]]), B, 0, 0.05, 0.02);
  cut(o, shapeOf([[-0.5, 0.1], [0.5, 0.1], [0.56, -0.42], [0.08, -0.42], [0, -0.22], [-0.08, -0.42], [-0.56, -0.42]]), 0x17295f, 0, -0.3, 0.12);
  cut(o, star(4, 0.25, 0.09), 0xffc93d, 0, 0.24, 0.14);
  cut(o, oval(0.76, 0.68), B, 0, 1.42, 0.16); cut(o, oval(0.5, 0.36), 0xa9d2ff, 0, 1.2, 0.25);
  face(o, 1.5, 0x7a35c4, 0.3, 0.27, 0.15); cut(o, oval(0.09, 0.06), 0x17295f, 0, 1.3, 0.34);
  cut(o, soft([[-0.24, 0.05], [0.24, 0.05], [0.14, -0.1], [-0.14, -0.1]]), 0x17295f, 0, 1.1, 0.34); for (const s of [-1, 1]) cut(o, rect(0.08, 0.1, 0.02), 0xffffff, s * 0.05, 1.1, 0.42);
  o.arms = [arm(o, -0.42, 0.5, -0.06, 0.22, 0.85, B, B), arm(o, 0.42, 0.5, -0.06, 0.22, 0.85, B, B)]; o.scale.set(0.75, 0.75, 1); root.arms = o.arms; return root;
}
function margad(parent, x, y, z) {
  const o = group(parent, x, y, z), H = 0x4b2a19, G = 0x14523a, SK = 0xf6cfa8;
  cut(o, soft([[-0.78, 1.75], [-0.4, 2.2], [0.4, 2.2], [0.78, 1.75], [0.8, 1], [0.5, 0.86], [-0.5, 0.86], [-0.8, 1]]), H, 0, 0, -0.06);
  for (const s of [-1, 1]) cut(o, rect(0.3, 0.3, 0.1), 0xffffff, s * 0.24, -1.02, 0);
  cut(o, shapeOf([[-0.42, 0.95], [0.42, 0.95], [0.74, -0.9], [-0.74, -0.9]]), G, 0, 0, 0.04); strip(o, [0.02, 0.9], [0.4, 0.45], 0.08, 0xd8a13c, 0.14); cut(o, rect(1.06, 0.2, 0.05), 0xd8a13c, 0, 0.1, 0.14); cut(o, rect(1.42, 0.12, 0.04), 0xd8a13c, 0, -0.82, 0.14);
  cut(o, oval(0.6, 0.56), SK, 0, 1.44, 0.12); cut(o, soft([[-0.64, 1.45], [-0.56, 1.98], [0, 2.14], [0.56, 1.98], [0.64, 1.45], [0.42, 1.68], [0, 1.72], [-0.42, 1.68]]), H, 0, 0, 0.22);
  for (const s of [-1, 1]) { cut(o, oval(0.095, 0.13), 0x23150e, s * 0.24, 1.46, 0.24); cut(o, oval(0.036), 0xffffff, s * 0.24 + 0.02, 1.51, 0.32); strip(o, [s * 0.17, 1.66], [s * 0.31, 1.66], 0.04, 0x4b2a19, 0.24); cut(o, oval(0.1, 0.07), 0xf2a08c, s * 0.38, 1.28, 0.24); }
  cut(o, soft([[-0.15, 0.04], [0.15, 0.04], [0, -0.09]]), 0xc8402f, 0, 1.18, 0.24);
  o.arms = [arm(o, -0.42, 0.72, 0, 0.26, 0.95, G, SK), arm(o, 0.42, 0.72, 0, 0.26, 0.95, G, SK)]; return o;
}
function sheep(parent, x, y, z, s = 1) {
  const o = group(parent, x, y, z); o.scale.set(s, s, 1);
  for (const q of [-0.45, 0.45]) cut(o, rect(0.2, 0.7), 0x3b3340, q, -0.85, -0.06);
  cut(o, shapeOf(Array.from({ length: 72 }, (_, i) => { const a = i / 72 * Math.PI * 2, r = 1 + Math.abs(Math.sin(a * 4.5)) * 0.16; return [Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.78]; })), 0xfffaf0);
  for (const q of [-1, 1]) cut(o, oval(0.3, 0.13), 0x3b3340, q * 0.55, 0.62, 0.1, q * -0.35);
  cut(o, oval(0.44, 0.52), 0x51465a, 0, 0.42, 0.2); cut(o, oval(0.42, 0.22), 0xfffaf0, 0, 0.86, 0.3); face(o, 0.5, 0xffffff, 0.17, 0.3, 0.1); for (const q of [-1, 1]) cut(o, oval(0.05), 0x1a1420, q * 0.17, 0.49, 0.46);
  cut(o, oval(0.1, 0.06), 0xf3a6c6, 0, 0.18, 0.3); o.arms = [arm(o, -0.7, 0, -0.05, 0.2, 0.9, 0x3b3340), arm(o, 0.7, 0, -0.05, 0.2, 0.9, 0x3b3340)]; return o;
}
function dog(parent, x, y, z) {
  const o = group(parent, x, y, z), K = 0x26222c, T = 0xc77b34;
  cut(o, soft([[-0.6, 0.6], [0.6, 0.6], [0.75, -0.9], [-0.75, -0.9]]), K); cut(o, oval(0.3, 0.42), T, 0, -0.2, 0.1);
  for (const s of [-1, 1]) cut(o, soft([[-0.2, 0.3], [0.16, 0.3], [0.22, -0.4], [-0.08, -0.45]]), 0x17141c, s * 0.7, 1.15, 0.22, s * 0.25);
  cut(o, oval(0.7, 0.64), K, 0, 1.12, 0.14); cut(o, oval(0.36, 0.3), T, 0, 0.88, 0.24); for (const s of [-1, 1]) cut(o, oval(0.12, 0.09), T, s * 0.27, 1.46, 0.24); face(o, 1.22, 0xffffff, 0.26, 0.24, 0.1); for (const s of [-1, 1]) cut(o, oval(0.055), 0x17141c, s * 0.26, 1.21, 0.4);
  cut(o, oval(0.14, 0.1), 0x17141c, 0, 1, 0.33); cut(o, soft([[-0.1, 0.1], [0.1, 0.1], [0.1, -0.16], [-0.1, -0.16]]), 0xf0607a, 0, 0.66, 0.33); cut(o, rect(1, 0.17), 0xd8302b, 0, 0.5, 0.2);
  o.arms = [arm(o, -0.5, 0.2, -0.05, 0.26, 0.9, K, T), arm(o, 0.5, 0.2, -0.05, 0.26, 0.9, K, T)]; return o;
}
const wave = (o, t, on) => o.arms.forEach((a, i) => { const q = i ? -1 : 1; a.rotation.z = lerp(a.rotation.z, on && i ? -0.5 + Math.sin(t * 9) * 0.38 : q * 2.6, 0.2); });

// ---------- Зургууд ----------
const NOTES = [523, 587, 659, 784, 880, 1047, 1175, 1319];
let note = 0;
/** Амжилттай хөдөлгөөн бүр нэг ая нэмж, зураг хөгжим болно. */
const chime = () => { const f = NOTES[note++ % NOTES.length]; sound.tone(f, f, 0.55, 0.12, 'triangle'); sound.tone(f * 2, f * 2, 0.35, 0.03, 'sine'); };
const spark = (x, y, color, n = 16, p = 3) => bits.burst(n, V(S.i * GAP + x, y, 1.6), color, p, 0.9);
const panel = (i, color) => { const o = group(scene, i * GAP); const b = new THREE.Mesh(new THREE.PlaneGeometry(GAP, 60), paper(color)); b.position.z = -3; b.receiveShadow = true; o.add(b); o.bg = color; return o; };
class Turns {   // хөдөлгөөний чиглэл солигдох бүрийг тоолно
  constructor() { this.clear(); }
  clear() { this.hi = this.lo = null; this.up = true; }
  add(v, th) { this.hi ??= v; this.lo ??= v; if (this.up) { this.hi = Math.max(this.hi, v); if (this.hi - v > th) { this.up = false; this.lo = v; return true; } } else { this.lo = Math.min(this.lo, v); if (v - this.lo > th) { this.up = true; this.hi = v; return true; } } return false; }
}
const turns = [new Turns(), new Turns()], active = () => hands.filter(h => h.on), step = (n, by) => { S.prog = Math.min(1, S.prog + by); S.idle = 0; };

const stages = [];
{ // 1. Цантсан цонх
  const o = panel(0, 0x23508f), W = 8.4, H = 5.2, Y = 0.35, inner = group(o, 0, 0, -1.6);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(W + 1, H + 1), paper(0xffb27a)); sky.position.set(0, Y, -1); inner.add(sky);
  const frameHole = new THREE.Shape([[-30, -30], [30, -30], [30, 30], [-30, 30]].map(p => new THREE.Vector2(...p))); frameHole.holes.push(new THREE.Path([[-W / 2, Y - H / 2], [-W / 2, Y + H / 2], [W / 2, Y + H / 2], [W / 2, Y - H / 2]].map(p => new THREE.Vector2(...p))));
  cut(o, frameHole, 0x23508f, 0, 0, -0.5, 0, 0.3).castShadow = false;
  const sunny = cut(inner, oval(0.95), 0xfff0a8, 2.3, 1.55, -0.9); sunny.receiveShadow = false;
  const clip = (y, k, amp, color, z) => cut(inner, shapeOf([[-W / 2 - 0.4, Y - H / 2 - 0.4], ...Array.from({ length: 25 }, (_, i) => { const x = -W / 2 - 0.4 + i * (W + 0.8) / 24; return [x, y + Math.sin(x * 0.7 + k) * amp]; }), [W / 2 + 0.4, Y - H / 2 - 0.4]]), color, 0, 0, z);
  clip(0.6, 1, 0.5, 0x8d8fd0, -0.7); clip(-0.2, 3, 0.35, 0xc9d6f5, -0.45); ger(inner, -2.2, -0.55, -0.25, 0.55); clip(-1.15, 0.5, 0.2, 0xffffff, 0.05);
  const kids = [margad(inner, 0.35, -0.85, 0.35), mimi(inner, 1.95, -0.95, 0.35), sheep(inner, -1.1, -1.15, 0.3, 0.6)]; kids.forEach((k, i) => { if (i < 2) k.scale.set(0.82, 0.82, 1); });
  for (const [w, h, x, y] of [[W + 0.9, 0.45, 0, Y + H / 2 + 0.1], [W + 1.3, 0.6, 0, Y - H / 2 - 0.2], [0.45, H + 0.4, -W / 2 - 0.1, Y], [0.45, H + 0.4, W / 2 + 0.1, Y]]) cut(o, rect(w, h, 0.1), 0xe0662f, x, y, 0);
  cut(o, rect(0.16, H), 0xe0662f, 0, Y, -0.1); for (const s of [-1, 1]) cut(o, soft([[-0.4, 3.1], [0.9, 3.1], [0.75, 1], [0.2, -0.6], [-0.4, -1.6]].map(([x, y]) => [x * s, y])), 0xd8302b, s * -4.5, 0.7, 0.35);
  const N = [512, 318], tex = canvasTexture(...N, () => {}), c = tex.image.getContext('2d'), CX = 18, CY = 11; let cells, last = [null, null];
  const frost = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex, transparent: true })); frost.position.set(0, Y, -0.3); frost.renderOrder = 2; o.add(frost);
  function rime() {
    c.globalCompositeOperation = 'source-over'; const q = c.createLinearGradient(0, 0, N[0], N[1]); q.addColorStop(0, '#eef7ff'); q.addColorStop(1, '#c4def5'); c.fillStyle = q; c.fillRect(0, 0, ...N); c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineCap = 'round';
    for (let i = 0; i < 34; i++) { const x = Math.random() * N[0], y = Math.random() * N[1], r = 14 + Math.random() * 38, a0 = Math.random(); for (let k = 0; k < 6; k++) { const a = a0 + k * Math.PI / 3, X = Math.cos(a), Z = Math.sin(a); c.lineWidth = 2.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + X * r, y + Z * r); for (const f of [0.45, 0.72]) for (const d of [-0.7, 0.7]) { c.moveTo(x + X * r * f, y + Z * r * f); c.lineTo(x + X * r * f + Math.cos(a + d) * r * 0.28, y + Z * r * f + Math.sin(a + d) * r * 0.28); } c.stroke(); } }
    tex.needsUpdate = true; cells = new Set(); last = [null, null]; frost.material.opacity = 1;
  }
  stages.push({ kind: 'wipe', o, say: 'Цонхоо арчаарай', cleared: 'Өглөөний мэнд!', cast: kids, reset: rime,
    play() { hands.forEach((h, i) => {
      if (!h.on) { last[i] = null; return; } const x = (h.x + W / 2) / W * N[0], y = (Y + H / 2 - h.y) / H * N[1], l = last[i] ?? [x, y], d = Math.hypot(x - l[0], y - l[1]); if (d < 3 && last[i]) return; if (d > 260) { last[i] = [x, y]; return; }
      c.globalCompositeOperation = 'destination-out'; c.lineCap = 'round'; c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 74; c.beginPath(); c.moveTo(...l); c.lineTo(x, y + 0.1); c.stroke(); c.strokeStyle = '#000'; c.lineWidth = 58; c.stroke(); tex.needsUpdate = true; last[i] = [x, y];
      const n = cells.size; for (let k = 0; k <= d; k += 14) { const px = lerp(l[0], x, d ? k / d : 0), py = lerp(l[1], y, d ? k / d : 0); for (let a = 0; a < CX; a++) for (let b = 0; b < CY; b++) if (Math.hypot((a + 0.5) * N[0] / CX - px, (b + 0.5) * N[1] / CY - py) < 36) cells.add(a * 20 + b); }
      if (cells.size > n) { if (Math.floor(cells.size / 14) > Math.floor(n / 14)) { chime(); spark(h.x, h.y - 0.5, 0xe8f6ff, 8, 1.6); } S.prog = Math.min(1, cells.size / (CX * CY) / 0.8); S.idle = 0; }
    }); },
    draw(dt, t, on) { if (on) frost.material.opacity = Math.max(0, frost.material.opacity - dt * 1.6); kids.forEach((k, i) => { wave(k, t + i, on); k.rotation.z = on ? Math.sin(t * 5 + i) * 0.05 : 0; }); sunny.scale.setScalar(1 + (on ? Math.sin(t * 3) * 0.05 : 0)); },
    ghost: t => [Math.sin(t * 3.4) * 2.6, 0.6 + Math.sin(t * 0.9) * 1.2] });
}
{ // 2. Даллаж мэндлэх
  const o = panel(1, 0x7fd0e8); cloud(o, -5.4, 2.6, -2.3, 1.1); cloud(o, 4.9, 3, -2.3, 0.9); cloud(o, 0.4, 3.4, -2.5, 0.7);
  hill(o, 0.4, 0.7, 0x5aa9c4, -2.2, 1, 0.45); hill(o, -0.5, 0.55, 0x8ecb5a, -1.5, 2); const back = group(o, 0, 0, -0.9); hill(o, -1.6, 0.28, 0x4ea749, -0.2, 0.6);
  for (let i = 0; i < 26; i++) { const x = -12 + i * 0.95 + Math.sin(i * 7) * 0.3, y = -2.4 - (i * 37 % 10) * 0.17; cut(o, star(5, 0.17, 0.09), [0xffe066, 0xffffff, 0xf58ab0][i % 3], x, y, 0.05); }
  const pals = [sheep(back, -3, -0.55, 0), dog(back, 0, -0.75, 0), mimi(back, 2.1, -0.85, 0), margad(back, 3.8, -0.75, 0)], home = pals.map(p => p.position.y); let n = 0, up = [0, 0, 0, 0];
  stages.push({ kind: 'wave', o, say: 'Гараа даллаж мэндлээрэй', cleared: 'Бүгд ирлээ!', cast: pals, reset() { n = 0; up = [0, 0, 0, 0]; pals.forEach((p, i) => { p.position.y = home[i] - 3.6; }); },
    play() { hands.forEach((h, i) => { if (h.on && turns[i].add(h.x, 0.65)) { n++; const was = Math.floor((n - 1) / 4), k = Math.floor(n / 4); step(n, 1 / 16); sound.tone(500, 800, 0.08, 0.05, 'sine'); if (k > was && n <= 16) { const p = pals[k - 1]; chime(); spark(p.position.x, home[pals.indexOf(p)] + 1.4, 0xffe066, 20); } } }); },
    draw(dt, t, on) { pals.forEach((p, i) => { const want = n >= (i + 1) * 4 || on || g.mode === 'title' ? 1 : 0; up[i] += (want - up[i]) * Math.min(1, dt * 7); p.position.y = home[i] - 3.6 * (1 - up[i]) + (up[i] > 0.9 ? Math.abs(Math.sin(t * 5 + i)) * 0.14 : 0); wave(p, t + i * 0.7, want); }); },
    ghost: t => [Math.sin(t * 8) * 0.75, 1.5] });
}
let strike = () => {};
{ // 3. Гэрийн гадас
  const o = panel(2, 0xffc861); cut(o, oval(1.2), 0xfff1c2, 5.4, 2.7, -2.6); hill(o, 0.2, 0.6, 0xe89a4a, -2.2, 0.4, 0.4); hill(o, -0.9, 0.35, 0xc4632f, -1.6, 2); const gr = ger(o, 0, -0.3, -1.1, 1.25); hill(o, -1.85, 0.06, 0x8f3f27, -0.7, 1);
  const pegs = [-3, 0, 3].map((x, i) => { const p = group(o, x, -1.7, 0.1), m = group(p); cut(m, shapeOf([[-0.22, 0.9], [0.22, 0.9], [0.2, -0.6], [0, -1.2], [-0.2, -0.6]]), 0xe5b06a); cut(m, rect(0.62, 0.24), 0xc98a45, 0, 0.88, 0.09); const top = [[-2.5, 0.6], [0, 0.55], [2.5, 0.6]][i], r = strip(o, top, [x, -1.8], 0.09, 0x6b2a1a, -0.05); r.visible = false; return { x, m, r, n: 0, y: 0 }; });
  hill(o, -2.35, 0.05, 0x6e2d1e, 0.45, 1);
  const mallet = group(o, 0, 0, 0.9), head = group(mallet); cut(head, rect(1.5, 0.8, 0.12), 0x7a4e28, 0, 0.4); for (const s of [-1, 1]) cut(head, rect(0.18, 0.86, 0.05), 0xd8a13c, s * 0.5, 0.4, 0.09); cut(head, rect(0.22, 2.4, 0.08), 0xe5b06a, 1.55, 0.4, -0.08, Math.PI / 2);
  let k = 0, slam = 0; const track = [0, 1].map(() => ({ hi: -9, at: 0, armed: true, lo: 0 }));
  strike = () => { const p = pegs[k]; if (S.done || slam > 0.12) return; S.still = -0.7; if (!p) { slam = 0.26; sound.thump(0.4, 700); chime(); spark(3, -1.6, 0xffd98a, 12, 3); return; } slam = 0.26; p.n++; p.y = -p.n * 0.36; step(0, 1 / 9); sound.thump(0.5, 700); sound.tone(300 - p.n * 40, 140, 0.12, 0.2, 'square'); chime(); spark(p.x, -0.9 + p.y, 0xffd98a, 18, 3.4); if (p.n === 3) { p.r.visible = true; k++; } };
  stages.push({ kind: 'hit', o, say: 'Нударгаараа гадас цохиорой', cleared: 'Гэр бат бэх боллоо!', reset() { k = 0; slam = 0; pegs.forEach(p => { p.n = p.y = 0; p.m.position.y = 0; p.r.visible = false; }); },
    play(dt) { slam = Math.max(0, slam - dt); hands.forEach((h, i) => { const q = track[i]; if (!h.on) { q.hi = -9; return; } if (!q.armed) { q.lo = Math.min(q.lo, h.y); if (h.y - q.lo > 0.6) { q.armed = true; q.hi = h.y; q.at = S.time; } return; } if (h.y >= q.hi || S.time - q.at > 0.65) { q.hi = h.y; q.at = S.time; } else if (q.hi - h.y > 1.15) { q.armed = false; q.lo = h.y; strike(); } }); },
    draw(dt, t, on) { pegs.forEach(p => { p.m.position.y += (p.y - p.m.position.y) * Math.min(1, dt * 22); }); const p = pegs[Math.min(k, 2)], topY = -0.62 + pegs[slam > 0 && pegs[k]?.n === 0 && k ? k - 1 : Math.min(k, 2)].y, h = active().sort((a, b) => b.y - a.y)[0], x = slam > 0.1 && pegs[k]?.n === 0 && k ? pegs[k - 1].x : p.x; mallet.visible = !on; mallet.position.x += (x - mallet.position.x) * Math.min(1, dt * 14); const y = slam > 0.08 ? topY : Math.max(topY + 0.5, h ? Math.min(2.2, h.y) : 0.6 + Math.sin(t * 2) * 0.15); mallet.position.y += (y - mallet.position.y) * Math.min(1, dt * (slam > 0.08 ? 40 : 14)); head.rotation.z = clamp((mallet.position.y - topY) * -0.16, -0.5, 0); gr.rotation.z = on ? 0 : Math.sin(t * 2) * 0.012 * (3 - k); },
    ghost: t => { const f = (t * 0.9) % 1; return [2.2, f < 0.6 ? lerp(-0.6, 1.9, f / 0.6) : lerp(1.9, -0.6, Math.min(1, (f - 0.6) / 0.14))]; } });
}
{ // 4. Айраг бүлэх
  const o = panel(3, 0x1d7a63); for (let i = 0; i < 17; i++) { strip(o, [-14 + i * 1.7, -5], [-10 + i * 1.7, 9], 0.2, 0x2f957b, -2.4); strip(o, [-10 + i * 1.7, -5], [-14 + i * 1.7, 9], 0.2, 0x3aa98c, -2.15); }
  cut(o, rect(40, 6), 0xb5432c, 0, -6.1, -1.4); cut(o, rect(40, 0.22), 0xffc93d, 0, -3.1, -1.3); for (const x of [-2.5, 2.5]) cut(o, rect(0.34, 7), 0xd8802f, x, 0.3, -0.9); cut(o, rect(5.8, 0.36), 0xd8802f, 0, 2.5, -0.8);
  const stick = group(o, 0, 0, -0.35); cut(stick, rect(0.24, 5), 0xf0c27a, 0, 1.6); cut(stick, oval(0.27), 0xd8302b, 0, 4.1, 0.05);
  const bag = group(o, 0, -0.5, 0); cut(bag, soft([[-0.55, 2.3], [0.55, 2.3], [0.75, 1.4], [1.75, 0.1], [1.8, -1.5], [1.1, -2.3], [-1.1, -2.3], [-1.8, -1.5], [-1.75, 0.1], [-0.75, 1.4]]), 0x8a5230); cut(bag, soft([[-1.35, -0.1], [0, 0.5], [1.35, -0.1], [1.3, -1.35], [0, -1.8], [-1.3, -1.35]]), 0xa56a3f, 0, 0, 0.1); cut(bag, star(4, 0.75, 0.3), 0xffc93d, 0, -0.65, 0.2); cut(bag, oval(0.25), 0xd8302b, 0, -0.65, 0.3); cut(bag, rect(1.35, 0.3), 0xd8a13c, 0, 1.95, 0.1); for (const s of [-1, 1]) strip(o, [s * 2.4, 2.2], [s * 1.4, 0.5], 0.11, 0xffc93d, -0.2);
  const bowls = [-1, 1, 0].map((_, i) => { const b = group(o, [-3.7, 3.7, -5.4][i], -2.6 + (i === 2 ? 0.1 : 0), 0.3); const m = cut(b, oval(0.72, 0.2), 0xffffff, 0, 0.42, -0.05); cut(b, soft([[-0.85, 0.42], [0.85, 0.42], [0.6, -0.25], [0.25, -0.5], [-0.25, -0.5], [-0.6, -0.25]]), 0xf4ead8); cut(b, rect(1.5, 0.12), 0x2369b8, 0, 0.22, 0.09); return m; }); let n = 0, y = 0;
  stages.push({ kind: 'churn', o, say: 'Гараа дээш доош хөдөлгөж айраг бүлээрэй', cleared: 'Айраг бэлэн!', reset() { n = 0; bowls.forEach(b => { b.visible = false; }); },
    play() { hands.forEach((h, i) => { if (h.on && turns[i].add(h.y, 0.8)) { n++; step(n, 1 / 28); sound.tone(180, 110, 0.14, 0.14, 'sine'); if (n % 3 === 0) { chime(); spark(0, 1.9, 0xffffff, 12, 2.4); } } }); bowls.forEach((b, i) => { const v = S.prog > (i + 1) / 3 - 0.02; if (v && !b.visible) spark(b.parent.position.x, -2, 0xffffff, 16); b.visible = v; }); },
    draw(dt, t, on) { const h = active()[0], to = h && !on ? clamp((h.y - 0.6) * 0.42, -0.9, 0.9) : Math.sin(t * 2) * 0.15; y += (to - y) * Math.min(1, dt * 14); stick.position.y = y; bag.scale.set(1 - y * 0.03, 1 + y * 0.03, 1); },
    ghost: t => [1.6, 0.7 + Math.sin(t * 6) * 1.2] });
}
{ // 5. Гэрийн өрх
  const o = panel(4, 0x3a2a78); const stars = []; for (let i = 0; i < 34; i++) stars.push(cut(o, star(4, 0.1 + (i % 4) * 0.045, 0.035), 0xffe9a3, -13 + (i * 5.3) % 26, 0.6 + (i * 2.7) % 9, -2.7)); for (const m of [cut(o, oval(0.85), 0xfff0c4, -5.3, 2.9, -2.4), cut(o, oval(0.75), 0x3a2a78, -4.95, 3.08, -2.25)]) m.castShadow = false;
  hill(o, -0.6, 0.6, 0x5a3fa0, -2, 0.5, 0.4);
  const rays = group(o, 0, 1.4, -1.6), rayMat = new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: 0, depthWrite: false }); for (let i = -3; i <= 3; i++) { const m = new THREE.Mesh(new THREE.ShapeGeometry(shapeOf([[-0.1, 0], [0.1, 0], [0.55, 9], [-0.55, 9]])), rayMat); m.rotation.z = i * 0.24; m.position.z = i * 0.01; rays.add(m); }
  const b = group(o, 0, -0.75, -0.6); cut(b, rect(7, 2.5), 0xfff6e6, 0, -0.5); cut(b, shapeOf([[-3.8, 0.7], [-0.95, 2.35], [0.95, 2.35], [3.8, 0.7]]), 0xe9dcc6, 0, 0, 0.12); cut(b, rect(7.1, 0.24), 0x2369b8, 0, 0.55, 0.24); cut(b, rect(1.5, 1.95), 0xd8582a, 0, -0.75, 0.26); for (const y of [-0.3, -1.2]) cut(b, rect(1.1, 0.7), y > -1 ? 0xffc93d : 0x1d8a62, 0, y, 0.36);
  const glow = cut(b, oval(0.95, 0.34), 0x4a2b22, 0, 2.38, 0.22); for (const x of [-0.45, 0, 0.45]) cut(b, rect(0.08, 0.6), 0xd8582a, x, 2.38, 0.32);
  const flap = group(b, -1, 2.3, 0.42); cut(flap, shapeOf([[-0.15, -0.35], [1, -0.62], [2.2, -0.35], [2.1, 0.42], [1, 0.62], [-0.1, 0.42]]), 0x2f6fd0); cut(flap, star(4, 0.4, 0.16), 0xffc93d, 1, 0, 0.09);
  const rope = group(o, 3.1, 1.3, 0.3); cut(rope, rect(0.12, 9), 0xe5b06a, 0, 4.5); cut(rope, oval(0.3), 0xd8302b, 0, 0, 0.06); cut(rope, rect(0.36, 0.6), 0xffc93d, 0, -0.45, 0.04);
  strip(o, [1.2, 1.6], [3.1, 5.8], 0.09, 0xe5b06a, 0); hill(o, -2.55, 0.12, 0x241a55, 0.1, 2); let pull = 0;
  stages.push({ kind: 'pull', o, say: 'Олсыг доош татаж өрхөө нээгээрэй', cleared: 'Гэрт гэрэл орлоо!', reset() { pull = 0; hands.forEach(h => { h.py = h.y; }); },
    play() { let got = 0; for (const h of active()) { const d = h.py - h.y; if (d > 0.02 && d < 2) got = Math.max(got, d); } if (got) { const a = Math.floor(S.prog * 8); step(0, got / 17); pull = Math.min(1.6, pull + got); if (Math.floor(S.prog * 8) > a) { chime(); sound.thump(0.12, 1400); spark(0, 1.8, 0xffd36b, 12, 2); } } },
    draw(dt, t, on) { pull = Math.max(0, pull - dt * 2.4); const q = on ? 1 : S.prog; rope.position.y += (1.3 - pull * 1.2 - rope.position.y) * Math.min(1, dt * 14); flap.rotation.z += (q * 2.5 - flap.rotation.z) * Math.min(1, dt * 7); flap.scale.y = 1 - q * 0.35; rayMat.opacity = q * 0.5; rays.rotation.z = Math.sin(t * 0.7) * 0.06; glow.material = paper(q > 0.25 ? 0xffd36b : 0x4a2b22); stars.forEach((s, i) => s.scale.setScalar(1 + Math.sin(t * 2.4 + i * 1.7) * 0.25)); },
    ghost: t => { const f = (t * 0.7) % 1; return [3.1, f < 0.7 ? lerp(2.2, -0.9, f / 0.7) : lerp(-0.9, 2.2, (f - 0.7) / 0.3)]; } });
}
{ // 6. Нар мандуулах
  const o = panel(5, 0x2d3f86), night = new THREE.Color(0x2d3f86), day = new THREE.Color(0xff9f5a), bg = new THREE.MeshStandardMaterial({ color: night, map: grain, roughness: 1 }); o.children[0].material = bg;
  const disc = group(o, 0, -3, -2.3), rays = cut(disc, star(16, 2.55, 1.75), 0xffc93d); cut(disc, oval(1.6), 0xff6a3a, 0, 0, 0.1); cut(disc, oval(1.2), 0xffe066, 0, 0, 0.2);
  hill(o, -0.7, 0.75, 0x7a4fa3, -1.8, 1.4, 0.42); hill(o, -1.4, 0.4, 0xb5508c, -1.3, 0.2); ger(o, -4.2, -1.3, -1, 0.6); ger(o, 4.4, -1.35, -1, 0.5); hill(o, -2.1, 0.2, 0x1f7a5a, -0.6, 2); const flock = [sheep(o, -2.2, -1.75, -0.2, 0.5), sheep(o, 2.4, -1.8, -0.2, 0.6)], us = [margad(o, -0.75, -1.65, 0), mimi(o, 0.85, -1.75, 0)]; hill(o, -3.05, 0.14, 0x155a43, 0.4, 1);
  const cranes = Array.from({ length: 5 }, (_, i) => { const c = group(o, -14, 2, -1.1); c.w = [-1, 1].map(s => cut(c, soft([[0, 0.05], [s * 0.6, 0.28], [s * 1.15, 0.1], [s * 0.6, -0.02]]), 0xffffff)); cut(c, oval(0.36, 0.1), 0xffffff, 0, 0, 0.05); c.k = i; return c; }); let level = 0, hold = 0, fly = -1;
  stages.push({ kind: 'raise', o, say: 'Хоёр гараа өргөж нар мандуулаарай', cleared: 'Шинэ өдөр эхэллээ!', cast: us, reset() { level = hold = 0; fly = -1; },
    play(dt) { const a = active(), both = g.useCamera ? a.length === 2 : a.length > 0, to = both ? clamp((Math.min(...a.map(h => h.y)) + 1.2) / 3.9, 0, 1) : 0, was = level; level += (to - level) * Math.min(1, dt * (to > level ? 1.6 : 0.8)); if (Math.floor(level * 6) > Math.floor(was * 6)) chime(); hold = level > 0.86 ? hold + dt : Math.max(0, hold - dt); if (to > 0.15) S.idle = 0; S.prog = Math.min(1, level * 0.75 + Math.min(1, hold / 4) * 0.25); if (hold > 4) S.prog = 1; if (to > 0.6) S.still = 0; },
    draw(dt, t, on) { const q = on ? 1 : level; if (on) { level = 1; fly = Math.max(0, fly) + dt; } disc.position.y += (-3 + q * 4.7 - disc.position.y) * Math.min(1, dt * 5); rays.rotation.z = t * 0.25; bg.color.lerpColors(night, day, q); cranes.forEach(c => { c.position.set(-13 + (fly < 0 ? 0 : fly * 6) - Math.abs(c.k - 2) * 1.2, 2.5 + (c.k - 2) * 0.62 + Math.sin(t * 2 + c.k) * 0.1, -1.1); c.w.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * Math.sin(t * 9 + c.k) * 0.5; }); });
      us.forEach(p => p.arms.forEach((m, i) => { m.rotation.z = (i ? -1 : 1) * lerp(2.6, 0.35, q); })); flock.forEach((s, i) => { s.position.y = -1.78 + (q > 0.8 ? Math.abs(Math.sin(t * 6 + i)) * 0.16 : 0); }); },
    ghost: t => [1.7, lerp(-1, 2.9, Math.min(1, ((t * 0.55) % 1) * 1.5))], pair: true });
}
const stage = () => stages[S.i];

// ---------- Баярын бүжиг: зураг бүрийн дараа найзууд урд гарч бүжиглэнэ ----------
const show = group(scene, 0, 0, 1), crew = [margad(show, -1.5, 0, 0.1), mimi(show, 1.5, 0, 0.1), sheep(show, -4, 0, -0.1, 0.8), dog(show, 4, 0, -0.1)], low = [-1.55, -1.75, -1.75, -1.65]; let up = 0;
const floor = cut(show, oval(6.6, 0.8), 0xd8302b, 0, -3.05, -0.4); cut(show, oval(6, 0.62), 0xffc93d, 0, -3.02, -0.3); cut(show, oval(5.7, 0.52), 0x1d7a63, 0, -3.02, -0.21);
const TUNE = [0, 2, 4, 2, 5, 4, 2, 0, 1, 2, 4, 5, 7, 5, 4, 2, 0, 2, 4, 7, 5, 4, 5, 7], BEAT = 0.24;
function party() { TUNE.forEach((n, i) => { const f = NOTES[n]; sound.tone(f, f, 0.2, 0.09, 'triangle', 0.7 + i * BEAT * 0.9); if (i % 2 === 0) sound.tone(i % 4 ? 196 : 131, i % 4 ? 180 : 90, 0.14, 0.13, 'sine', 0.7 + i * BEAT * 0.9); }); }
function dance(dt, t) {
  const on = S.done > 0.7 && S.done < DANCE - 0.35; up += ((on ? 1 : 0) - up) * Math.min(1, dt * 7); show.visible = up > 0.01 && g.mode === 'play'; stages.forEach((s, i) => s.cast?.forEach(o => { o.visible = !(show.visible && i === S.i); })); if (!show.visible) return;
  show.position.set(S.cam * GAP, (up - 1) * 6.5, 1); const fit = Math.min(1, halfW / 5.4); show.scale.set(fit, fit, 1);
  const b = t / BEAT / 2 * Math.PI, m = Math.floor(S.done / 1.7 + S.i) % 3;   // бүжгийн гурван хөдөлгөөн ээлжилнэ
  crew.forEach((o, i) => {
    const q = i % 2 ? 1 : -1, hop = Math.abs(Math.sin(b)); o.position.y = low[i] + hop * (m === 0 ? 0.55 : 0.22); o.rotation.z = m === 1 ? Math.sin(b) * 0.2 : Math.sin(b) * 0.07 * q; o.rotation.y = m === 2 ? Math.sin(b * 0.5) * 0.9 : 0;
    o.arms.forEach((a, k) => { const w = k ? -1 : 1; a.rotation.z = m === 0 ? w * (0.45 + Math.sin(b * 2) * 0.3) : m === 1 ? w * (1.35 + Math.sin(b + k * Math.PI) * 0.85) : w * (1.5 + Math.sin(b * 2) * 0.35); });
  });
  if (on && Math.random() < dt * 9) spark((Math.random() - 0.5) * halfW * 1.7, 1 + Math.random() * 2.4, [0xffe066, 0xff7a9a, 0x7fe0ff, 0x9be86a][Math.floor(Math.random() * 4)], 7, 2.2);
  for (const h of active()) if (on && Math.hypot(h.x - (h.dx ?? h.x), h.y - (h.dy ?? h.y)) > 0.7) { spark(h.x, h.y, 0xffe066, 6, 2); h.dx = h.x; h.dy = h.y; } else { h.dx ??= h.x; h.dy ??= h.y; }
}

// ---------- Тоглогчийн гар ----------
const palm = soft([[-0.3, -0.5], [0.3, -0.5], [0.42, 0], [0.62, 0.36], [0.5, 0.46], [0.34, 0.22], [0.36, 0.86], [0.21, 0.9], [0.14, 0.42], [0.08, 1.02], [-0.08, 1.02], [-0.11, 0.42], [-0.24, 0.92], [-0.37, 0.86], [-0.34, 0.3], [-0.5, 0.6], [-0.6, 0.5], [-0.46, 0]]);
const fist = soft([[-0.42, -0.4], [0.42, -0.4], [0.52, 0.1], [0.4, 0.44], [0, 0.5], [-0.4, 0.44], [-0.52, 0.1]]);
function hand(color, z, side) { const o = group(scene, 0, 0, z); o.open = group(o); cut(o.open, palm, color); o.shut = group(o); cut(o.shut, fist, color); for (const x of [-0.22, 0, 0.22]) cut(o.shut, rect(0.05, 0.32, 0.02), 0xb9762a, x, 0.2, 0.08); o.rag = cut(o, soft([[-0.8, 0.5], [0, 0.62], [0.8, 0.45], [0.7, -0.5], [0, -0.42], [-0.75, -0.55]]), 0xd8302b, 0, 0, -0.12); o.scale.x = side; return o; }
const mine = [hand(0xffc93d, 2, -1), hand(0xffc93d, 2, 1)], guideHands = [hand(0xffffff, 2.3, -1), hand(0xffffff, 2.3, 1)];
const faint = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.82 }); for (const q of guideHands) q.traverse(m => { if (m.isMesh) { m.material = faint; m.castShadow = false; } });
const shut = k => k === 'hit' || k === 'pull' || k === 'churn';
function dress(o, k) { o.open.visible = !shut(k); o.shut.visible = shut(k); o.rag.visible = k === 'wipe'; }

const how = Object.assign(document.createElement('div'), { id: 'how', hidden: true, innerHTML: '<span role="status"></span><div class="bar"><i></i></div>' }); document.body.append(how);
const [howText, howBar] = [how.firstChild, how.querySelector('i')];

function enter(i) { S.i = i; S.prog = S.done = S.work = 0; S.still = 9; S.idle = 3; turns.forEach(t => t.clear()); stage().reset(); }
function start() { S.stars = 0; S.time = 0; note = 0; stages.forEach(s => s.reset()); enter(0); S.cam = 0; for (const h of hands) h.on = false; }
function pose(b) {
  hands.forEach((h, i) => { const p = b && (i ? b.right : b.left); if (!p?.seen) { h.miss = (h.miss ?? 0) + 1; if (h.miss > 4) h.on = false; return; } h.miss = 0; const w = g.base.width, x = clamp((p.x - g.base.x) / w * 2.9, -halfW + 0.4, halfW - 0.4), y = clamp(0.6 + (g.base.y - p.y) / w * 2.9, -halfH + 0.4, halfH - 0.4), k = h.on ? 0.65 : 1; h.x += (x - h.x) * k; h.y += (y - h.y) * k; if (!h.on) { h.py = h.y; turns[i].clear(); } h.on = true; });
}
/** Хэдий хурдан хийсэн ч WORK секунд хөдөлсний дараа л дуусна. */
const shown = () => Math.min(S.prog, S.work / WORK);
function update(dt) {
  S.time += dt; S.idle += dt;
  if (!g.useCamera) { const p = g.pointer, h = hands[0], on = p.type === 'mouse' || p.down; if (on && !h.on) { turns[0].clear(); h.py = p.y * halfH + CAM; } Object.assign(h, { x: p.x * halfW, y: p.y * halfH + CAM, on }); hands[1].on = false; }
  if (S.done > 0) {
    S.done += dt; if (S.done > DANCE) { const last = S.i === stages.length - 1; if (last) { S.day++; stages.forEach(s => s.reset()); S.cam = 0; } enter(last ? 0 : S.i + 1); }
  } else if (Math.abs(S.cam - S.i) < 0.12) {
    stage().play(dt); S.still = hands.some(h => h.on && Math.hypot(h.x - h.px, h.y - h.py) > dt * 0.9) ? 0 : S.still + dt; if (S.still < 0.45) S.work += dt;
    if (shown() >= 0.999) { S.done = 0.001; S.stars++; party(); g.toast(stage().cleared); sound.trick(); for (const x of [-3, 0, 3]) spark(x, 1.6, [0xffe066, 0xff7a9a, 0x7fe0ff][(x + 3) / 3], 30, 4.5); }
  }
  for (const h of hands) { h.px = h.x; h.py = h.y; }
}
function render(dt, time) {
  const title = ['title', 'loading', 'board'].includes(g.mode), play = g.mode === 'play';
  if (title) S.cam = 1; else if (g.mode !== 'play') S.cam = S.i; else S.cam += (S.i - S.cam) * Math.min(1, dt * 4.2);
  const at = S.cam * GAP, d = halfH / Math.tan(16 * Math.PI / 180); camera.position.set(at, CAM, d); camera.lookAt(at, CAM, 0); aim.position.set(at, 0, 0); sun.position.set(at - 5, 8, 13);
  stages.forEach((s, i) => { s.o.visible = Math.abs(i - S.cam) < 0.98; if (s.o.visible) s.draw(dt, time, i === S.i && S.done > 0); });
  dance(dt, time);
  scene.background ??= new THREE.Color(); scene.background.set(stages[Math.round(S.cam)].o.bg);
  const k = stage().kind, here = play && !S.done && Math.abs(S.cam - S.i) < 0.12;
  mine.forEach((o, i) => { const h = hands[i]; o.visible = play && h.on; if (!o.visible) return; dress(o, S.done ? '' : k); o.position.set(at + h.x, h.y, 2); o.rotation.z = clamp((h.x - (o.lx ?? h.x)) * -1.2, -0.5, 0.5) * 0.4 + (o.rotation.z || 0) * 0.6; o.lx = h.x; });
  const showGhost = here && S.idle > 2.6; guideHands.forEach((o, i) => { o.visible = showGhost && (i === 1 || !!stage().pair); if (!o.visible) return; const [x, y] = stage().ghost(time); dress(o, k); o.position.set(at + (i ? x : -x), y, 2.3); });
  how.hidden = !play; if (play) { const s = S.done > 1.2 ? 'Хамтдаа бүжиглэцгээе!' : S.done ? stage().cleared : stage().say; if (howText.textContent !== s) howText.textContent = s; howBar.style.width = `${S.done ? 100 : shown() * 100}%`; }
  bits.update(dt);
}
g.run();
Object.assign(g, { S, hands, stages, pose, crew });
