import { createGame } from '../shared/engine.js';
import * as THREE from 'three';
import { merge, box, cyl, ball, part, Particles, canvasTexture } from '../shared/geo.js';

const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const GRAV = 8.5, HALF_H = 5.1;
let halfW = 9;
const S = {}, blades = [{ color: 0xfff2b0 }, { color: 0xa8f4ff }];

const g = createGame({
  id: 'fruit', title: 'Жимс зүсэх', seconds: 60,
  lead: 'Нисэж буй жимсийг гараараа хурдан савж зүсээрэй. Бөмбөгөнд бүү хүр!',
  moves: [['Гараа сав', 'хоёр гар хоёулаа илд болно'], ['Нэг савалтаар олныг', '3 ба түүнээс олон жимс: нэмэлт оноо'], ['Алтан хуушуур', '+50 оноо'], ['Бөмбөг', '−30 оноо']],
  note: 'Камераас 2 метр орчим зайд, хоёр гараа дэлгэхэд багтахаар зогс. Эргэн тойрноо чөлөөлөөрэй. Гараар: хулгана эсвэл хуруугаараа зур. Камерын дүрс хаашаа ч илгээгдэхгүй.',
  ready: () => 'Сайн байна, хөдлөлгүй зогс',
  start, update, render, pose,
  resize(a) { halfW = HALF_H * a; },
  score: () => S.score, sub: () => `${S.cut} жимс`,
  stats: () => [['Жимс', S.cut], ['Хамгийн олон', S.best], ['Бөмбөг', S.bombs]],
});
const { scene, camera, sound } = g;
camera.fov = 40; camera.position.set(0, 0, 14);

// --- Модон тавцан ---
scene.background = new THREE.Color(0x0f3f3c);
scene.add(new THREE.HemisphereLight(0xfff4dd, 0x3a6a66, 1.7));
const sun = new THREE.DirectionalLight(0xfff0d0, 2.6);
sun.position.set(-6, 9, 11); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 10, bottom: -10, near: 1, far: 34 }); sun.shadow.bias = -0.0006;
scene.add(sun);
{
  const wood = canvasTexture(2048, 1024, (c, w, h) => {
    for (let i = 0; i < 8; i++) {
      const y = i * h / 8, l = 24 + ((i * 7) % 5) * 1.6;
      c.fillStyle = `hsl(174 48% ${l}%)`; c.fillRect(0, y, w, h / 8);
      for (let k = 0; k < 46; k++) {
        c.strokeStyle = `hsl(174 50% ${l + (Math.random() - 0.55) * 11}% / .55)`; c.lineWidth = 1 + Math.random() * 2.5;
        const yy = y + Math.random() * h / 8, a = Math.random() * 6; c.beginPath(); c.moveTo(0, yy);
        for (let x = 0; x <= w; x += 64) c.lineTo(x, Math.max(y + 3, Math.min(y + h / 8 - 3, yy + Math.sin(x * 0.006 + a) * 5))); c.stroke();
      }
      c.fillStyle = 'rgba(3,24,24,.75)'; c.fillRect(0, y, w, 5); c.fillStyle = 'rgba(190,255,240,.12)'; c.fillRect(0, y + 5, w, 3);
      for (const x of [((i * 731) % w), ((i * 731 + 1000) % w)]) { c.fillStyle = 'rgba(3,24,24,.7)'; c.fillRect(x, y, 4, h / 8); for (const s of [-18, 22]) { c.beginPath(); c.arc(x + s, y + 64, 5, 0, 7); c.fill(); } }
    }
  });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(44, 22), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.85 }));
  wall.position.z = -2.4; wall.receiveShadow = true; scene.add(wall);
}

// --- Жимс: хоёр хагасаас бүрдэнэ (зүсэх хавтгай нь yz) ---
const inside = (rind, flesh, extra) => canvasTexture(256, 256, c => {
  c.fillStyle = rind; c.fillRect(0, 0, 256, 256);
  c.fillStyle = flesh; c.beginPath(); c.arc(128, 128, 112, 0, 7); c.fill(); extra?.(c);
});
const spokes = (c, n, color) => { c.strokeStyle = color; c.lineWidth = 7; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; c.beginPath(); c.moveTo(128, 128); c.lineTo(128 + Math.cos(a) * 106, 128 + Math.sin(a) * 106); c.stroke(); } };
const seeds = (c, n, r, color, rx, ry) => { c.fillStyle = color; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; c.save(); c.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); c.rotate(a); c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, 7); c.fill(); c.restore(); } };
const melonSkin = canvasTexture(512, 256, c => {
  c.fillStyle = '#4aa53c'; c.fillRect(0, 0, 512, 256); c.fillStyle = '#17591f';
  for (let i = 0; i < 9; i++) { c.beginPath(); const x = i * 57 + 14; c.moveTo(x, 0); for (let y = 0; y <= 256; y += 16) c.lineTo(x + Math.sin(y * 0.09 + i) * 7, y); for (let y = 256; y >= 0; y -= 16) c.lineTo(x + 24 + Math.sin(y * 0.11 + i * 2) * 7, y); c.fill(); }
});
const speckle = (base, dot) => canvasTexture(256, 128, c => { c.fillStyle = base; c.fillRect(0, 0, 256, 128); c.fillStyle = dot; for (let i = 0; i < 700; i++) c.fillRect(Math.random() * 256, Math.random() * 128, 1.6, 1.6); });
const KINDS = [
  { r: 1.15, sx: 1.2, skin: { map: melonSkin }, juice: 0xf2344a, cut: inside('#e6f3cf', '#ef3b4e', c => { c.strokeStyle = '#2f8a35'; c.lineWidth = 14; c.beginPath(); c.arc(128, 128, 121, 0, 7); c.stroke(); seeds(c, 9, 66, '#26140f', 9, 4); seeds(c, 5, 34, '#26140f', 9, 4); }), pts: 10 },
  { r: 0.85, skin: { map: speckle('#ff8a14', '#e56f00') }, juice: 0xffa01e, cut: inside('#ffd9a0', '#ff9d26', c => spokes(c, 10, '#ffe2b4')), pts: 10 },
  { r: 0.82, sy: 0.94, skin: { color: 0xd3202b }, juice: 0xffe9a8, stem: true, cut: inside('#d3202b', '#fff3cf', c => seeds(c, 5, 24, '#5a2f17', 12, 6)), pts: 10 },
  { r: 0.7, sx: 1.18, skin: { map: speckle('#8a6a3a', '#5f4522') }, juice: 0x9ad13a, cut: inside('#8a6a3a', '#8fcb35', c => { c.fillStyle = '#f3f7d2'; c.beginPath(); c.arc(128, 128, 34, 0, 7); c.fill(); seeds(c, 18, 52, '#1c1a10', 7, 3); }), pts: 15 },
  { r: 0.72, sx: 1.3, skin: { color: 0xffdf2e }, juice: 0xfff06a, cut: inside('#ffe94a', '#fff6a8', c => spokes(c, 8, '#fffce0')), pts: 15 },
];
const cutMat = map => new THREE.MeshStandardMaterial({ map, roughness: 0.45 });
for (const k of KINDS) {
  k.skinMat = new THREE.MeshStandardMaterial({ roughness: 0.42, ...k.skin });
  k.cutMat = cutMat(k.cut);
  k.half = new THREE.SphereGeometry(k.r, 28, 20, -Math.PI / 2, Math.PI);  // x>0 тал
  k.cap = new THREE.CircleGeometry(k.r, 32).rotateY(-Math.PI / 2);
}
const stemGeo = merge([cyl(0.05, 0.07, 0.4, 0x5a3a1c, { y: 0.9 }), ball(0.2, 0x3f9a3a, { x: 0.2, y: 1, sy: 0.25, sz: 0.55 })]);
const vmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 });
const bombGeo = merge([ball(0.85, 0x22242e, {}, 22), cyl(0.24, 0.24, 0.22, 0x5a5f70, { y: 0.88 }), cyl(0.04, 0.04, 0.5, 0xd9b98a, { y: 1.18, x: 0.08, rz: -0.35 }), part(new THREE.TorusGeometry(0.86, 0.06, 8, 32), 0xe0252b, { rx: Math.PI / 2 })]);
const pieGeo = (() => {
  const s = new THREE.Shape(); s.absarc(0, -0.35, 1.05, 0, Math.PI); s.closePath();
  const p = [part(new THREE.ExtrudeGeometry(s, { depth: 0.28, bevelEnabled: true, bevelSize: 0.14, bevelThickness: 0.14, bevelSegments: 4, curveSegments: 20 }), 0xf0b43c, { z: -0.14 })];
  for (let i = 0; i < 13; i++) { const a = (i + 0.5) / 13 * Math.PI; p.push(ball(0.15, 0xd8902a, { x: Math.cos(a) * 1.12, y: -0.35 + Math.sin(a) * 1.12, sz: 1.2 }, 8)); }
  return merge(p);
})();

const flying = [], pieces = [], splats = [];
const juice = new Particles(scene, 420, 0.3, { gravity: 9 });
const splatTex = canvasTexture(128, 128, c => { c.fillStyle = '#fff'; c.beginPath(); c.arc(64, 64, 30, 0, 7); c.fill(); for (let i = 0; i < 26; i++) { const a = Math.random() * 7, r = 24 + Math.random() * 34; c.beginPath(); c.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 2 + Math.random() * 8 * (1 - r / 70), 0, 7); c.fill(); } });
function halfMesh(k, side) {
  const grp = new THREE.Group();
  for (const [geo, m] of [[k.half, k.skinMat], [k.cap, k.cutMat]]) { const o = new THREE.Mesh(geo, m); o.castShadow = true; grp.add(o); }
  grp.scale.set(k.sx ?? 1, k.sy ?? 1, 1);
  if (side < 0) grp.rotation.y = Math.PI;
  return grp;
}
function launch(type, x = (Math.random() * 2 - 1) * halfW * 0.68, delay = 0) {
  const kind = KINDS[Math.floor(Math.random() * KINDS.length)], mesh = new THREE.Group();
  if (type === 'fruit') { mesh.add(halfMesh(kind, 1), halfMesh(kind, -1)); if (kind.stem) mesh.add(new THREE.Mesh(stemGeo, vmat)); } else { const o = new THREE.Mesh(type === 'bomb' ? bombGeo : pieGeo, vmat); o.castShadow = true; mesh.add(o); }
  const small = Math.min(1, halfW / 5);
  mesh.scale.setScalar(Math.max(0.62, small));
  const top = 0.6 + Math.random() * 3.2, vy = Math.sqrt(2 * GRAV * (top + 6.6));
  mesh.position.set(x, -6.6, (Math.random() - 0.5) * 1.2);
  mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
  if (type === 'pie') mesh.rotation.set(0.25, 0.3, Math.random() * 6);
  scene.add(mesh);
  flying.push({ type, kind, mesh, delay, r: (type === 'fruit' ? kind.r : 0.95) * mesh.scale.x, v: V(-x * (0.05 + Math.random() * 0.16), vy), spin: type === 'pie' ? V(0, 0, 2) : V(Math.random() * 3 - 1.5, Math.random() * 3 - 1.5, Math.random() * 3 - 1.5) });
}
function start() {
  for (const l of [flying, pieces, splats]) { for (const o of l) scene.remove(o.mesh); l.length = 0; }
  Object.assign(S, { score: 0, cut: 0, best: 0, bombs: 0, t: 0, wait: 0.2, swipe: [], shake: 0, flash: 0, pie: 14 + Math.random() * 6 });
  for (const b of blades) Object.assign(b, { pts: [], last: null });
}
function slice(o, dir) {
  o.dead = true;
  scene.remove(o.mesh);
  const at = o.mesh.position;
  if (o.type === 'bomb') {
    S.score = Math.max(0, S.score - 30); S.bombs++; S.shake = 1; S.flash = 1;
    juice.burst(80, at, 0xffa030, 8, 0.9); sound.crash(); g.toast('Бөмбөг! −30');
    return;
  }
  const pie = o.type === 'pie', color = pie ? 0xffd05a : o.kind.juice, ang = Math.atan2(dir.y, dir.x);
  if (pie) { S.score += 50; g.toast('Алтан хуушуур +50'); sound.trick(); } else { S.score += o.kind.pts; S.cut++; S.swipe.push(S.t); }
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
  const sp = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: splatTex, color, transparent: true, opacity: 0.75, depthWrite: false }));
  sp.position.set(at.x * 1.15, at.y * 1.15, -2.36 + Math.random() * 0.03); sp.rotation.z = Math.random() * 7; sp.scale.setScalar(o.r * 3.6);
  scene.add(sp); splats.push({ mesh: sp, life: 4 });
}
/** Илдний хоёр байрлалын хоорондох зураасанд таарсан бүхнийг зүснэ. */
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
    // Бөмбөгөнд санамсаргүй хүрэхийг өршөөнгүй болгоно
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
    S.best = Math.max(S.best, n);
    if (n >= 3) { S.score += n * 10; g.toast(`${n} жимс нэг дор +${n * 10}`); sound.trick(); }
    S.swipe = [];
  }
  S.wait -= dt;
  if (S.wait > 0) return;
  const hard = Math.min(1, S.t / 45), n = 1 + Math.floor(Math.random() * (2 + hard * 3));
  const mid = (Math.random() * 2 - 1) * halfW * 0.4;
  for (let i = 0; i < n; i++) launch('fruit', Math.max(-halfW * 0.8, Math.min(halfW * 0.8, mid + (i - (n - 1) / 2) * 1.9)), i * 0.08);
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
let demo = 0;
function render(dt, time) {
  if (g.mode === 'title' || g.mode === 'board' || g.mode === 'loading') { demo -= dt; if (demo <= 0) { demo = 0.75; if (flying.length < 7) launch(Math.random() < 0.12 ? 'pie' : 'fruit', (Math.random() * 2 - 1) * halfW * 0.45); } }
  if (g.mode !== 'over') for (const o of flying) {
    if (o.delay > 0) { o.delay -= dt; continue; }
    o.v.y -= GRAV * dt;
    o.mesh.position.addScaledVector(o.v, dt);
    o.mesh.rotation.x += o.spin.x * dt; o.mesh.rotation.y += o.spin.y * dt; o.mesh.rotation.z += o.spin.z * dt;
    if (o.type === 'bomb' && Math.random() < dt * 40) juice.burst(1, V(o.mesh.position.x, o.mesh.position.y + 1.1, 0.4), 0xffc040, 1.4, 0.35);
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
  S.shake = Math.max(0, S.shake - dt * 2.5); S.flash = Math.max(0, S.flash - dt * 3);
  const k = g.calm ? 0 : S.shake * 0.35;
  camera.position.set((Math.random() - 0.5) * k, (Math.random() - 0.5) * k, 14);
  sun.color.set(S.flash > 0.05 ? 0xff5a30 : 0xfff0d0);
}
g.run();
