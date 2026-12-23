import { createGame } from '../shared/engine.js';
import * as THREE from 'three';
import { merge, box, cyl, ball, part, Particles, canvasTexture } from '../shared/geo.js';
import { FOODS, halves } from './foods.js';

const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const GRAV = 8.5, HALF_H = 5.1;
let halfW = 9;
const S = {}, blades = [{ color: 0xfff2b0 }, { color: 0xa8f4ff }];

const g = createGame({
  id: 'food', title: 'Эмээгийн дайллага', seconds: 60,
  lead: 'Наадмын зочид ирлээ! Нисэж буй идээг гараараа савж хэрчээд, эмээгийн тавгийг дүүргээрэй.',
  moves: [['Гараа сав', 'хоёр гараараа идээ хэрчинэ'], ['Эмээгийн таваг', 'хүссэн идээгээр нь дүүргэвэл +40 оноо'], ['Алтан хуушуур', '+50 оноо'], ['Хөөрсөн айраг', 'бүү хүр! Хөөс нь үсэрнэ, −30 оноо']],
  note: 'Камераас 2 метр орчим зайд, хоёр гараа дэлгэхэд багтахаар зогс. Эргэн тойрноо чөлөөлөөрэй. Гараар: хулгана эсвэл хуруугаараа зур. Камерын дүрс хаашаа ч илгээгдэхгүй.',
  ready: () => 'Сайн байна, хөдлөлгүй зогс',
  start, update, render, pose,
  resize(a) { halfW = HALF_H * a; },
  score: () => S.score, sub: () => `${S.plates} таваг`,
  stats: () => [['Таваг', S.plates], ['Хэрчсэн идээ', S.cut], ['Асгасан айраг', S.bombs]],
});
const { scene, camera, sound } = g;
camera.fov = 40; camera.position.set(0, 0, 14);

// --- Гэрийн дотор: хөх даавуу, улбар шар хана ---
scene.background = new THREE.Color(0x173a78);
scene.add(new THREE.HemisphereLight(0xfff4dd, 0x6a7aa8, 1.8));
const sun = new THREE.DirectionalLight(0xfff0d0, 2.6);
sun.position.set(-6, 9, 11); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 10, bottom: -10, near: 1, far: 34 }); sun.shadow.bias = -0.0006;
scene.add(sun);
{
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(44, 22), new THREE.MeshStandardMaterial({ color: 0x1a4488, roughness: 1 })); wall.position.z = -3.1; wall.receiveShadow = true; scene.add(wall);
  const slats = []; for (let i = -14; i <= 14; i++) for (const s of [-1, 1]) slats.push(box(0.26, 17, 0.12, s > 0 ? 0x3a6fbe : 0x2f60ab, { x: i * 1.75, y: 0.6, z: -2.75 + s * 0.07, rz: s * 0.62 }));
  slats.push(box(44, 0.7, 0.3, 0xe0a02e, { y: 5, z: -2.5 }), box(44, 0.16, 0.34, 0x1d7a63, { y: 5, z: -2.48 }), box(44, 4, 0.4, 0x8f2f2a, { y: -6.2, z: -2.5 }), box(44, 0.18, 0.44, 0xffc93d, { y: -4.3, z: -2.48 }));
  const lattice = new THREE.Mesh(merge(slats), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })); lattice.receiveShadow = lattice.castShadow = true; scene.add(lattice);
}

const KINDS = FOODS;
const vmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 });
// Хөөрсөн айргийн сав: улаан алчуураар боосон амнаас нь хөөс бургина
const bombGeo = merge([ball(0.86, 0x7a4526, { sy: 0.95, y: -0.1 }, 22), ball(0.62, 0x8f5631, { y: 0.35 }, 18), cyl(0.36, 0.44, 0.42, 0x7a4526, { y: 0.85 }, 18), part(new THREE.TorusGeometry(0.4, 0.09, 8, 24), 0xe0252b, { rx: Math.PI / 2, y: 0.82 }), ball(0.42, 0xffffff, { y: 1.06, sy: 0.6 }), ball(0.24, 0xffffff, { y: 1.2, x: 0.25 }), ball(0.22, 0xffffff, { y: 1.14, x: -0.28, z: 0.1 }), ...[-1, 1].map(q => box(0.5, 0.15, 0.1, 0xe0252b, { x: q * 0.02, y: -0.1, z: 0.84, rz: q * 0.8 }))]);
const pieGeo = (() => {
  const s = new THREE.Shape(); s.absarc(0, -0.35, 1.05, 0, Math.PI); s.closePath();
  const p = [part(new THREE.ExtrudeGeometry(s, { depth: 0.28, bevelEnabled: true, bevelSize: 0.14, bevelThickness: 0.14, bevelSegments: 4, curveSegments: 20 }), 0xf0b43c, { z: -0.14 })];
  for (let i = 0; i < 13; i++) { const a = (i + 0.5) / 13 * Math.PI; p.push(ball(0.15, 0xd8902a, { x: Math.cos(a) * 1.12, y: -0.35 + Math.sin(a) * 1.12, sz: 1.2 }, 8)); }
  return merge(p);
})();

const flying = [], pieces = [], splats = [];
const juice = new Particles(scene, 420, 0.3, { gravity: 9 });
const splatTex = canvasTexture(128, 128, c => { c.fillStyle = '#fff'; c.beginPath(); c.arc(64, 64, 30, 0, 7); c.fill(); for (let i = 0; i < 26; i++) { const a = Math.random() * 7, r = 24 + Math.random() * 34; c.beginPath(); c.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 2 + Math.random() * 8 * (1 - r / 70), 0, 7); c.fill(); } });
for (const k of KINDS) k.parts = halves(k);
// Тавганд харуулах жижиг зураг
{
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), s = new THREE.Scene(), c = new THREE.PerspectiveCamera(30, 1, 0.1, 20); r.setSize(144, 144, false);
  s.add(new THREE.HemisphereLight(0xffffff, 0xb8a890, 2.4)); const l = new THREE.DirectionalLight(0xffffff, 2); l.position.set(-2, 4, 5); s.add(l); c.position.set(0, 0, 5.6);
  for (const k of KINDS) { const m = new THREE.Mesh(k.whole3d, vmat); m.rotation.set(k.name === 'Бууз' ? 0.5 : -0.35, 0.35, 0.1); s.add(m); r.render(s, c); k.icon = r.domElement.toDataURL(); s.remove(m); }
  r.dispose(); r.forceContextLoss();
}
function halfMesh(k, side) {
  const grp = new THREE.Group(), [skin, cap] = k.parts[side > 0 ? 0 : 1];
  for (const [geo, m] of [[skin, vmat], [cap, k.cutMat]]) { const o = new THREE.Mesh(geo, m); o.castShadow = true; grp.add(o); }
  return grp;
}
function launch(type, x = (Math.random() * 2 - 1) * halfW * 0.68, delay = 0) {
  // Тавганд хэрэгтэй идээ арай олон гарна
  const kind = Math.random() < 0.34 && S.need ? S.need : KINDS[Math.floor(Math.random() * KINDS.length)], mesh = new THREE.Group();
  if (type === 'food') { mesh.add(halfMesh(kind, 1), halfMesh(kind, -1)); } else { const o = new THREE.Mesh(type === 'bomb' ? bombGeo : pieGeo, vmat); o.castShadow = true; mesh.add(o); }
  const small = Math.min(1, halfW / 5);
  mesh.scale.setScalar(Math.max(0.62, small));
  const top = 0.6 + Math.random() * 3.2, vy = Math.sqrt(2 * GRAV * (top + 6.6));
  mesh.position.set(x, -6.6, (Math.random() - 0.5) * 1.2);
  mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
  if (type === 'pie') mesh.rotation.set(0.25, 0.3, Math.random() * 6);
  scene.add(mesh);
  flying.push({ type, kind, mesh, delay, r: (type === 'food' ? kind.r : 0.95) * mesh.scale.x, v: V(-x * (0.05 + Math.random() * 0.16), vy), spin: type === 'pie' ? V(0, 0, 2) : V(Math.random() * 3 - 1.5, Math.random() * 3 - 1.5, Math.random() * 3 - 1.5) });
}
// ---------- Эмээгийн таваг ----------
const plate = Object.assign(document.createElement('div'), { id: 'plate', hidden: true, innerHTML: '<img alt=""><div><b></b><span></span></div>' });
document.body.append(plate);
function order(done) {
  const rest = KINDS.filter(k => k !== S.need); S.need = rest[Math.floor(Math.random() * rest.length)]; S.want = Math.min(5, 3 + Math.floor((S.plates ?? 0) / 2)); S.have = 0; drawPlate(done);
}
function drawPlate(pop) {
  plate.querySelector('img').src = S.need.icon; plate.querySelector('b').textContent = S.need.name;
  plate.querySelector('span').innerHTML = Array.from({ length: S.want }, (_, i) => `<i class="${i < S.have ? 'on' : ''}"></i>`).join(''); plate.querySelector('span').ariaLabel = `${S.have}/${S.want}`;
  if (pop) { plate.classList.remove('pop'); void plate.offsetWidth; plate.classList.add('pop'); }
}
function serve(kind) {
  if (kind !== S.need) return; S.have++; S.score += 5;
  if (S.have < S.want) { drawPlate(true); return; }
  S.plates++; S.score += 40; g.toast('Таваг дүүрлээ! +40'); sound.trick(); order(true);
}
function start() {
  for (const l of [flying, pieces, splats]) { for (const o of l) scene.remove(o.mesh); l.length = 0; }
  Object.assign(S, { score: 0, cut: 0, bombs: 0, plates: 0, foam: 0, t: 0, wait: 0.2, swipe: [], shake: 0, pie: 14 + Math.random() * 6 });
  for (const b of blades) Object.assign(b, { pts: [], last: null });
  order();
}
function slice(o, dir) {
  o.dead = true;
  scene.remove(o.mesh);
  const at = o.mesh.position;
  if (o.type === 'bomb') {
    S.score = Math.max(0, S.score - 30); S.bombs++; S.shake = 0.6; S.foam = 1;
    juice.burst(150, at, 0xffffff, 7, 1.3); sound.thump(0.8, 900); sound.tone(900, 180, 0.5, 0.12, 'sawtooth'); g.toast('Айраг асгарлаа! −30');
    for (let i = 0; i < 9; i++) splat(V(at.x + (Math.random() - 0.5) * 7, at.y + (Math.random() - 0.5) * 5), 0xffffff, 2.4 + Math.random() * 2.6, 3);
    return;
  }
  const pie = o.type === 'pie', color = pie ? 0xffd05a : o.kind.juice, ang = Math.atan2(dir.y, dir.x);
  if (pie) { S.score += 50; g.toast('Алтан хуушуур +50'); sound.trick(); } else { S.score += o.kind.pts; S.cut++; S.swipe.push(S.t); serve(o.kind); }
  sound.thump(0.35, 3200); sound.tone(500 + Math.random() * 200, 160, 0.13, 0.14, 'triangle');
  juice.burst(30, at, color, 5, 0.8);
  // Хагасууд зүсэлтийн хоёр тийш нисэнэ
  for (const side of [1, -1]) {
    const mesh = new THREE.Group();
    if (pie) { const m = new THREE.Mesh(pieGeo, vmat); m.scale.x = 0.5; m.position.x = side * 0.4; mesh.add(m); } else mesh.add(halfMesh(o.kind, side));
    mesh.scale.copy(o.mesh.scale); mesh.position.copy(at);
    mesh.rotation.set(0, 0, ang + Math.PI / 2);
    // Зүсэгдсэн талыг тоглогч руу бага зэрэг эргүүлнэ
    mesh.rotateY(side * 0.75);
    scene.add(mesh);
    const n = V(Math.cos(ang + Math.PI / 2) * side, Math.sin(ang + Math.PI / 2) * side);
    pieces.push({ mesh, v: V(o.v.x + n.x * 3, Math.max(o.v.y * 0.4, 0) + n.y * 3 + 1.2), w: side * (1 + Math.random() * 2) });
  }
  splat(at, color, o.r * 2.6, 2.5);
}
function splat(at, color, size, life) {
  const sp = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: splatTex, color, transparent: true, opacity: 0.75, depthWrite: false }));
  sp.position.set(at.x * 1.15, at.y * 1.15, -2.2 + Math.random() * 0.03); sp.rotation.z = Math.random() * 7; sp.scale.setScalar(size);
  scene.add(sp); splats.push({ mesh: sp, life });
}
/** Гарын хоёр байрлалын хоорондох зураасанд таарсан бүхнийг зүснэ. */
function moveBlade(b, x, y, now) {
  const p = V(x, y, 0), l = b.last;
  b.last = { p, now };
  b.pts.push({ p, now });
  if (!l || now - l.now > 250) return;
  const d = p.clone().sub(l.p), len = d.length(), speed = len / Math.max(0.008, (now - l.now) / 1000);
  if (g.mode !== 'play' || speed < 6) return;
  for (const o of flying) {
    if (o.dead || o.delay > 0) continue;
    const c = o.mesh.position, t = Math.max(0, Math.min(1, ((c.x - l.p.x) * d.x + (c.y - l.p.y) * d.y) / (len * len || 1)));
    // Айрганд санамсаргүй хүрэхийг өршөөнгүй болгоно
    if (Math.hypot(l.p.x + d.x * t - c.x, l.p.y + d.y * t - c.y) < o.r + (o.type === 'bomb' ? -0.15 : 0.4)) slice(o, d);
  }
}
function pose(b, now) {
  const w = g.base.width;
  blades.forEach((bl, i) => {
    const p = b && (i ? b.right : b.left);
    if (!p?.seen) { bl.last = null; return; }
    const reach = Math.min(halfW * 0.5, 4.2);
    moveBlade(bl, (p.x - g.base.x) / w * reach, 0.6 + (g.base.y - p.y) / w * 2.9, now);
  });
}
function update(dt) {
  S.t += dt;
  if (!g.useCamera) {
    const p = g.pointer;
    if (p.type === 'mouse' || p.down) moveBlade(blades[0], p.x * halfW, p.y * HALF_H, performance.now()); else blades[0].last = null;
  }
  if (S.swipe.length && S.t - S.swipe.at(-1) > 0.3) {
    const n = S.swipe.length;
    if (n >= 3) { S.score += n * 10; g.toast(`${n} идээ нэг дор +${n * 10}`); sound.trick(); }
    S.swipe = [];
  }
  S.wait -= dt;
  if (S.wait > 0) return;
  const hard = Math.min(1, S.t / 45), n = 1 + Math.floor(Math.random() * (2 + hard * 3));
  const mid = (Math.random() * 2 - 1) * halfW * 0.4;
  for (let i = 0; i < n; i++) launch('food', Math.max(-halfW * 0.8, Math.min(halfW * 0.8, mid + (i - (n - 1) / 2) * 1.9)), i * 0.08);
  if (S.t > 6 && Math.random() < 0.22 + hard * 0.25) launch('bomb', undefined, 0.35);
  if (S.t > S.pie) { launch('pie'); S.pie = S.t + 16 + Math.random() * 8; }
  S.wait = 1.75 - hard * 0.75 + n * 0.08;
}
const mkRibbon = color => {
  const geo = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array(24 * 6), 3);
  geo.setAttribute('position', pos); geo.setIndex(Array.from({ length: 23 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.95, depthTest: false }));
  m.frustumCulled = false; m.renderOrder = 9; scene.add(m); return { m, pos };
};
for (const b of blades) {
  b.ribbon = mkRibbon(b.color);
  b.tip = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), new THREE.MeshBasicMaterial({ color: b.color, depthTest: false }));
  b.tip.renderOrder = 10; scene.add(b.tip);
}
const foam = Object.assign(document.createElement('div'), { id: 'foam' }); document.body.append(foam);
let demo = 0;
function render(dt, time) {
  if (g.mode === 'title' || g.mode === 'board' || g.mode === 'loading') { demo -= dt; if (demo <= 0) { demo = 0.75; if (flying.length < 7) launch(Math.random() < 0.12 ? 'pie' : 'food', (Math.random() * 2 - 1) * halfW * 0.45); } }
  if (g.mode !== 'over') for (const o of flying) {
    if (o.delay > 0) { o.delay -= dt; continue; }
    o.v.y -= GRAV * dt;
    o.mesh.position.addScaledVector(o.v, dt);
    o.mesh.rotation.x += o.spin.x * dt; o.mesh.rotation.y += o.spin.y * dt; o.mesh.rotation.z += o.spin.z * dt;
    if (o.type === 'bomb') { const q = 1 + Math.sin(time * 14) * 0.06; o.mesh.children[0].scale.set(q, 2 - q, q); }
    if (o.type === 'bomb' && Math.random() < dt * 40) juice.burst(1, V(o.mesh.position.x, o.mesh.position.y + 1.1, 0.4), 0xffffff, 1.6, 0.5);
    if (o.mesh.position.y < -7 && o.v.y < 0) { o.dead = true; scene.remove(o.mesh); }
  }
  for (let i = flying.length; i--;) if (flying[i].dead) flying.splice(i, 1);
  for (let i = pieces.length; i--;) { const p = pieces[i]; p.v.y -= GRAV * 1.5 * dt; p.mesh.position.addScaledVector(p.v, dt); p.mesh.rotation.z += p.w * dt; if (p.mesh.position.y < -9) { scene.remove(p.mesh); pieces.splice(i, 1); } }
  for (let i = splats.length; i--;) { const s = splats[i]; s.life -= dt; s.mesh.material.opacity = Math.min(0.75, s.life * 0.3); if (s.life <= 0) { scene.remove(s.mesh); s.mesh.material.dispose(); splats.splice(i, 1); } }
  juice.update(dt);
  const now = performance.now();
  blades.forEach((b, i) => {
    b.pts = b.pts.filter(p => now - p.now < 190);
    const on = b.pts.length > 1 && g.mode === 'play';
    b.ribbon.m.visible = on;
    b.tip.visible = g.mode === 'play' && !!b.last && (g.useCamera || i === 0);
    if (b.last) b.tip.position.copy(b.last.p).setZ(0.8);
    if (!on) return;
    const at = f => { const x = f * (b.pts.length - 1), k = Math.min(b.pts.length - 2, Math.floor(x)); return b.pts[k].p.clone().lerp(b.pts[k + 1].p, x - k); };
    for (let j = 0; j < 24; j++) {
      const f = j / 23, p = at(f), n = at(Math.min(1, f + 0.04)).sub(at(Math.max(0, f - 0.04))), l = Math.hypot(n.x, n.y) || 1, w = 0.2 * f;
      b.ribbon.pos.setXYZ(j * 2, p.x - n.y / l * w, p.y + n.x / l * w, 0.8); b.ribbon.pos.setXYZ(j * 2 + 1, p.x + n.y / l * w, p.y - n.x / l * w, 0.8);
    }
    b.ribbon.pos.needsUpdate = true;
  });
  S.shake = Math.max(0, S.shake - dt * 2.5); S.foam = Math.max(0, S.foam - dt * 0.9); foam.style.opacity = g.mode === 'play' ? Math.min(0.55, S.foam) : 0; plate.hidden = !['play', 'count'].includes(g.mode);
  const k = g.calm ? 0 : S.shake * 0.35;
  camera.position.set((Math.random() - 0.5) * k, (Math.random() - 0.5) * k, 14);
}
g.run();
