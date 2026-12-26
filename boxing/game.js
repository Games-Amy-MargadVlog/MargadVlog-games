import '../shared/fonts.js';
import { createGame } from '../shared/engine.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { part, merge, box, cyl, ball, cone, stretch, Particles, canvasTexture } from '../shared/geo.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const RED = 0xe0252b, BLUE = 0x2467d6;
const SPOTS = [[-1.35, 0.75], [-0.75, 0.95], [-1.45, 0], [-0.7, 0.1], [0.75, 0.95], [1.35, 0.75], [0.7, 0.1], [1.45, 0]];

const S = {};
const hands = [{ side: -1 }, { side: 1 }];
let head = { x: 0, y: 0 }, kx = 0.62, shake = 0;

const g = createGame({
  id: 'boxing', title: 'Бокс', seconds: 60,
  lead: 'Мими дасгалжуулагчийн бээлий гэрэлтэх бүрд цохи, савахад нь бултаарай.',
  moves: [['Цохи', 'гэрэлтсэн бээлий рүү гараа хурдан сунга'], ['Өнгөө тааруул', 'улааныг зүүн, цэнхрийг баруун гараар: давхар оноо'], ['Бултах', 'хажуу тийш бөхий эсвэл суу']],
  note: 'Камераас 2 метр орчим зайд, хоёр гар чинь багтахаар зогс. Гараар: бээлий дээр дар, бултахдаа ← → товч эсвэл дэлгэцийг хажуу тийш чир. Камерын дүрс хаашаа ч илгээгдэхгүй.',
  ready: () => 'Сайн байна. Хоёр гараа цээжиндээ бэлэн барь',
  start, update, render, pose, tap,
  resize(aspect) { kx = Math.min(0.62, 2.6 * Math.tan(27.5 * Math.PI / 180) * aspect * 0.82 / 1.5); },
  score: () => S.score,
  sub: () => (S.combo > 1 ? `${S.combo} дараалан, x${mult()}` : `${S.hits} цохилт`),
  stats: () => [['Цохилт', S.hits], ['Дараалсан', S.best], ['Бултсан', S.dodged]],
});
const { scene, camera, sound } = g;
const mult = () => Math.min(5, 1 + Math.floor(S.combo / 5));

// --- Тайз ---
scene.background = new THREE.Color(0x1d0c16);
scene.fog = new THREE.Fog(0x1d0c16, 9, 26);
scene.add(new THREE.HemisphereLight(0xffd9c0, 0x401828, 1.1));
const key = new THREE.SpotLight(0xfff0d8, 130, 20, 0.7, 0.5);
key.position.set(1.5, 7.5, 4); key.target.position.set(0, 1, -0.5);
key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0005;
scene.add(key, key.target);
for (const [x, c] of [[-5, 0xff3d4d], [5, 0x3d7dff]]) { const l = new THREE.PointLight(c, 40, 14); l.position.set(x, 3.4, -3); scene.add(l); }
const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
const add = (geo, m = mat, parent = scene) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
{
  const floor = canvasTexture(1024, 1024, (c, w) => {
    c.fillStyle = '#e9e2d4'; c.fillRect(0, 0, w, w);
    for (let i = 0; i < 4000; i++) { c.fillStyle = `rgba(90,70,50,${Math.random() * 0.08})`; c.fillRect(Math.random() * w, Math.random() * w, 3, 3); }
    c.strokeStyle = '#c0222a'; c.lineWidth = 34; c.beginPath(); c.arc(w / 2, w / 2, 250, 0, 7); c.stroke();
    c.fillStyle = '#c0222a'; c.font = '800 92px Montserrat, sans-serif'; c.textAlign = 'center'; c.fillText('БОКС', w / 2, w / 2 + 32);
  });
  const f = add(new THREE.BoxGeometry(8, 0.3, 8), [0, 1, 2, 3, 4, 5].map(i => new THREE.MeshStandardMaterial(i === 2 ? { map: floor, roughness: 0.9 } : { color: 0x8c1a24 })));
  f.position.set(0, -0.15, -1);
  const parts = [];
  for (const x of [-3.8, 3.8]) for (const z of [-4.8, 2.8]) parts.push(cyl(0.09, 0.09, 2, 0x2a2a34, { x, y: 1, z }), box(0.34, 1.3, 0.34, x * z > 0 ? RED : BLUE, { x: x * 0.97, y: 1, z: z * 0.97 }));
  [0.55, 1, 1.45].forEach((y, i) => {
    const c = [0xffffff, 0xe0252b, 0x2467d6][i];
    parts.push(cyl(0.035, 0.035, 7.6, c, { y, z: -4.7, rz: Math.PI / 2 }));
    for (const x of [-3.75, 3.75]) parts.push(cyl(0.035, 0.035, 7.6, c, { x, y, z: -1, rx: Math.PI / 2 }));
  });
  add(merge(parts));
  // Үзэгчид
  const crowd = [];
  for (let r = 0; r < 5; r++) for (let i = 0; i < 26; i++) {
    const x = (i - 12.5) * 0.85 + (r % 2) * 0.4, y = -0.4 + r * 0.62, z = -7.5 - r * 1.1, c = new THREE.Color().setHSL(Math.random(), 0.35, 0.16 + Math.random() * 0.12);
    crowd.push(ball(0.23, 0x5a3b34, { x, y: y + 0.62, z }, 8), ball(0.36, c, { x, y, z, sy: 1.1 }, 8));
  }
  S.crowd = add(merge(crowd), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  S.crowd.castShadow = false;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.5), new THREE.MeshBasicMaterial({ fog: false, transparent: true, map: canvasTexture(1536, 256, (c, w, h) => {
    c.fillStyle = '#c0222a'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffe9c9'; c.font = '800 130px Montserrat, sans-serif'; c.textAlign = 'center'; c.fillText('МИМИГИЙН РИНГ', w / 2, 175, w - 60);
  }) }));
  sign.position.set(0, 6.1, -11); scene.add(sign); S.sign = sign;
  // Гэрлийн цацраг
  for (const x of [-3, 0, 3]) {
    const beam = new THREE.Mesh(new THREE.ConeGeometry(1.5, 7, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd9a8, transparent: true, opacity: 0.055, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
    beam.position.set(x, 3.6, -3.4); scene.add(beam);
  }
}

// --- Мими: од гарагаас ирсэн цэнхэр найз (өөрсдийн зохиосон дүр) ---
const FUR = 0x2f8fd6, FUR2 = 0x45a6e6, CREAM = 0xd4f3ff, DARK = 0x1c4f8c, SUNNY = 0xffc63a, NAVY = 0x14235c;
const capy = new THREE.Group(); scene.add(capy); capy.position.set(0, 0, -0.38);
const capyBody = add(merge([
  ball(0.64, FUR, { y: 1.08, sx: 0.76, sy: 1.14, sz: 0.68 }, 26), ball(0.5, CREAM, { y: 1.14, z: 0.12, sx: 0.72, sy: 1.02, sz: 0.68 }, 24),
  // Гэдсэн дээрх алтан од
  ...[0, 1, 2, 3].map(k => { const a = k * Math.PI / 2; return cone(0.055, 0.17, SUNNY, { x: -Math.sin(a) * 0.095, y: 1.25 + Math.cos(a) * 0.095, z: 0.455, rz: a, sz: 0.4 }, 4); }), ball(0.055, SUNNY, { y: 1.25, z: 0.455, sz: 0.45 }, 12),
  part(new THREE.SphereGeometry(0.65, 24, 8, 0, Math.PI * 2, Math.PI * 0.6, Math.PI * 0.4), NAVY, { y: 1.08, sx: 0.8, sy: 1.16, sz: 0.73 }),
  ...[-0.24, 0.24].flatMap(x => [cyl(0.245, 0.27, 0.34, NAVY, { x, y: 0.47 }, 20), cyl(0.274, 0.274, 0.045, 0xffffff, { x, y: 0.31 }, 20)]),
  part(new THREE.TorusGeometry(0.62, 0.05, 8, 30), SUNNY, { y: 0.86, rx: Math.PI / 2, sx: 0.78, sy: 0.71 }),
  cyl(0.19, 0.16, 0.46, FUR, { x: -0.24, y: 0.28 }), cyl(0.19, 0.16, 0.46, FUR, { x: 0.24, y: 0.28 }),
  ...[-0.24, 0.24].flatMap(x => [ball(0.21, FUR2, { x, y: 0.1, z: 0.1, sy: 0.6, sz: 1.4 }), ...[-0.11, 0, 0.11].map(t => ball(0.075, CREAM, { x: x + t, y: 0.08, z: 0.4, sy: 0.75, sz: 1.1 }, 8))]),
]), mat, capy);
const capyHead = new THREE.Group(); capy.add(capyHead); capyHead.position.set(0, 1.94, 0.02);
add(merge([
  ball(0.44, FUR2, { sx: 1.12, sy: 0.96 }, 26), ball(0.27, CREAM, { y: -0.15, z: 0.24, sx: 1.25, sy: 0.72 }, 20),
  // Доош унжсан чих, алтан шаргал дотортой
  ...[-1, 1].flatMap(k => [ball(0.2, FUR, { x: k * 0.6, y: -0.13, z: -0.02, sx: 1.9, sy: 0.72, sz: 0.4, rz: k * -1.2 }, 18), ball(0.13, 0xffd98a, { x: k * 0.61, y: -0.15, z: 0.055, sx: 1.9, sy: 0.62, sz: 0.3, rz: k * -1.2 }, 14)]),
  // Гэрэлтдэг хоёр антен
  ...[-1, 1].flatMap(k => [cyl(0.014, 0.02, 0.32, DARK, { x: k * 0.2, y: 0.52, z: 0.02, rz: k * -0.35 }, 7), ball(0.065, SUNNY, { x: k * 0.26, y: 0.69, z: 0.02 }, 14)]),
  // Том, гялалзсан нил ягаан нүд
  ...[-1, 1].flatMap(k => [ball(0.115, 0xffffff, { x: k * 0.19, y: 0.09, z: 0.345, sy: 1.12, sz: 0.5 }, 18), ball(0.082, 0x8a3fd0, { x: k * 0.18, y: 0.085, z: 0.39, sy: 1.1, sz: 0.4 }, 16), ball(0.05, 0x101820, { x: k * 0.175, y: 0.085, z: 0.415, sy: 1.1, sz: 0.4 }, 14), ball(0.022, 0xffffff, { x: k * 0.175 + 0.025, y: 0.12, z: 0.435, sz: 0.4 }, 8), ball(0.055, 0xff9ab8, { x: k * 0.33, y: -0.08, z: 0.31, sz: 0.4 }, 10)]),
  ball(0.045, 0xff7aa0, { y: -0.05, z: 0.49, sx: 1.3, sy: 0.8 }, 12), part(new THREE.TorusGeometry(0.1, 0.014, 6, 18, Math.PI), DARK, { y: -0.13, z: 0.505, rz: Math.PI, rx: 0.2 }), ...[-1, 1].map(k => box(0.046, 0.06, 0.02, 0xffffff, { x: k * 0.026, y: -0.255, z: 0.482 })),
]), mat, capyHead);
const arms = [-1, 1].map(side => {
  const glow = new THREE.MeshStandardMaterial({ color: 0x4a4650, roughness: 0.5, emissive: 0x000000 });
  const mitt = new THREE.Group(); scene.add(mitt);
  add(new THREE.CylinderGeometry(0.27, 0.27, 0.12, 24).rotateX(Math.PI / 2), glow, mitt);
  add(merge([part(new THREE.TorusGeometry(0.27, 0.05, 8, 24), 0x1c1a22), part(new THREE.CircleGeometry(0.09, 20), 0xffffff, { z: 0.062 })]), mat, mitt);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.022, 8, 40), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  mitt.add(ring);
  return { side, glow, mitt, ring, pos: V(side * 0.6, 1.3, 0), upper: add(new THREE.CylinderGeometry(0.14, 0.17, 1, 12), new THREE.MeshStandardMaterial({ color: FUR, roughness: 0.8 })) };
});

// --- Rigged 3D Pixar Mimi (margad/models/mimi.glb reused, 0 KB extra download) ---
function glowHalo(color, size, alpha = 0.65) {
  const tex = canvasTexture(64, 64, (c, w, h) => {
    const gr = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    const col = new THREE.Color(color);
    const rgb = `${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)}`;
    gr.addColorStop(0, `rgba(255,255,255,${alpha})`);
    gr.addColorStop(0.28, `rgba(${rgb},${alpha * 0.9})`);
    gr.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  s.scale.setScalar(size);
  return s;
}
let mimiRig = null;
// Hide procedural fallback immediately so old Mimi never flashes while mimi.glb loads
capyBody.visible = capyHead.visible = false;
arms.forEach(a => { a.upper.visible = a.mitt.visible = false; });
const maxAniso = Math.min(8, g.renderer?.capabilities?.getMaxAnisotropy?.() || 8);
new GLTFLoader().load('../margad/models/mimi.glb', gltf => {
  const model = gltf.scene;
  model.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = false;
    if (o.isSkinnedMesh) o.frustumCulled = false;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach(m => {
      if (!m) return;
      if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
      for (const tex of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap]) {
        if (tex) { tex.anisotropy = maxAniso; tex.needsUpdate = true; }
      }
      m.onBeforeCompile = s => {
        s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>',
          `float upK = normal.y * 0.5 + 0.5;
          float rimK = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0);
          outgoingLight = mix(outgoingLight * 1.12 + diffuseColor.rgb * vec3(0.14, 0.16, 0.22), outgoingLight * 1.08 + diffuseColor.rgb * vec3(0.05, 0.06, 0.09), smoothstep(0.15, 0.78, upK));
          outgoingLight += diffuseColor.rgb * vec3(0.95, 0.96, 1.0) * rimK * 0.24;
          #include <opaque_fragment>`);
      };
      m.customProgramCacheKey = () => 'mimi_boxing_pixar_v1';
    });
  });
  const wrap = new THREE.Group();
  wrap.scale.setScalar(2.12);
  wrap.add(model);
  capy.add(wrap);

  const getBone = name => {
    const b = model.getObjectByName(name)
      || model.getObjectByName(name.replace(/\./g, ''))
      || model.getObjectByName(name.replace(/\./g, '_'));
    if (b) b.userData.restQ = b.quaternion.clone();
    else console.warn('Missing Mimi bone:', name);
    return b;
  };
  const makeArm = sideName => {
    const upper = getBone(`upper_arm.${sideName}`);
    const lower = getBone(`lower_arm.${sideName}`);
    let handTip = null, restLen = 0.52;
    if (upper && lower) {
      handTip = new THREE.Object3D();
      handTip.position.set(0, 0.125, 0);
      lower.add(handTip);
      model.updateMatrixWorld(true);
      restLen = Math.max(0.25, upper.getWorldPosition(tmpSh).distanceTo(handTip.getWorldPosition(tmpTgt)));
    }
    return { upper, lower, handTip, restLen };
  };
  const rig = {
    wrap, model,
    hips: getBone('hips'),
    spine: getBone('spine'),
    chest: getBone('chest'),
    head: getBone('head'),
    tail: getBone('tail'),
    earL: getBone('ear.L'),
    earR: getBone('ear.R'),
    // mimi.glb faces +Z toward camera -> viewer left (side -1) = character right (.R)
    arms: [makeArm('R'), makeArm('L')],
  };
  if (rig.head) {
    for (const s of [-1, 1]) {
      const halo = glowHalo(0xffe066, 0.24, 0.65);
      halo.position.set(s * 0.205, 0.695, -0.01);
      rig.head.add(halo);
    }
  }
  mimiRig = rig;
  arms.forEach(a => { a.upper.visible = false; a.mitt.visible = true; });
}, undefined, err => {
  capyBody.visible = capyHead.visible = true;
  arms.forEach(a => { a.upper.visible = a.mitt.visible = true; });
  console.warn('Could not load mimi.glb for boxing:', err);
});

const tmpSh = V(0, 0, 0), tmpTgt = V(0, 0, 0), tmpFwd = V(0, 0, 0), tmpDir = V(0, 0, 0), tmpRest = V(0, 0, 0);
const tmpQ = new THREE.Quaternion(), tmpDelta = new THREE.Quaternion(), tmpE = new THREE.Euler();
const UP_Y = V(0, 1, 0);
function rotFromRest(bone, rx, ry, rz) {
  if (!bone?.userData?.restQ) return;
  tmpE.set(rx, ry, rz, 'YXZ');
  tmpDelta.setFromEuler(tmpE);
  bone.quaternion.copy(bone.userData.restQ).multiply(tmpDelta);
}

// --- Тоглогчийн бээлий ---
for (const h of hands) {
  const color = h.side < 0 ? RED : BLUE;
  h.group = new THREE.Group(); scene.add(h.group);
  add(merge([ball(0.2, color, { sy: 0.92, sz: 1.15 }, 20), ball(0.09, color, { x: -h.side * 0.17, y: 0.05, z: 0.02, sz: 1.5 }), cyl(0.105, 0.12, 0.16, 0xffffff, { z: 0.25, rx: Math.PI / 2 }, 20), cyl(0.122, 0.105, 0.05, color, { z: 0.34, rx: Math.PI / 2 }, 20)]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32 }), h.group);
}
const fx = new Particles(scene, 260, 0.1, { gravity: 5 });
const warn = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 3.4), new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0, depthWrite: false }));
warn.position.z = 0.3; scene.add(warn);

function start() {
  Object.assign(S, { score: 0, hits: 0, combo: 0, best: 0, dodged: 0, t: 0, pad: null, swing: null, wait: 0.7, count: 0, stun: 0, lastSpot: -1 });
  for (const h of hands) Object.assign(h, { x: h.side * 0.55, y: 0.05, vx: h.side * 0.55, vy: 0.05, speed: 0, punch: 0, trail: [] });
  head = { x: 0, y: 0 };
}
function hitPad(h) {
  const p = S.pad, match = p.hand === h.side;
  S.combo++; S.hits++; S.best = Math.max(S.best, S.combo);
  const gain = (match ? 10 : 5) * mult();
  S.score += gain;
  h.punch = 1;
  fx.burst(26, arms[p.arm].mitt.position, p.hand < 0 ? 0xff7a5a : 0x7ab4ff, 2.6);
  sound.thump(0.8, 900); sound.tone(match ? 240 : 170, 90, 0.12, 0.25, 'triangle');
  if (S.combo % 10 === 0) { g.toast(`${S.combo} дараалан!`); sound.trick(); }
  shake = 0.35; p.recoil = 1;
  S.recoil = { arm: p.arm, t: 1 };
  S.pad = null; S.wait = Math.max(0.1, 0.34 - S.t * 0.004);
}
/** Камер: гарын байрыг мөрний өргөнөөр хэмжиж, Мимигийн бээлийтэй нэг хавтгайд буулгана. */
function pose(b, now) {
  if (!b) return;
  const w = g.base.width;
  head.x = (b.nose.x - g.base.noseX) / w; head.y = (b.nose.y - g.base.noseY) / w;
  hands.forEach((h, i) => {
    const p = i ? b.right : b.left;
    if (!p.seen) return;
    const x = (p.x - g.base.x) / w, y = (g.base.y - p.y) / w;
    h.trail.push({ x, y, now });
    while (h.trail.length > 2 && now - h.trail[0].now > 220) h.trail.shift();
    const f = h.trail[0], dt = Math.max(0.03, (now - f.now) / 1000);
    h.speed = Math.hypot(x - f.x, y - f.y) / dt;
    h.x = x; h.y = y;
    if (S.pad && h.speed > 1.8 && Math.hypot(x - S.pad.x, y - S.pad.y) < 0.62) hitPad(h);
  });
}
const swipe = { x: 0, t: 0 };
function tap(p) {
  swipe.x = p.x; swipe.t = 1;
  if (!S.pad) return;
  const s = arms[S.pad.arm].mitt.position.clone().project(camera);
  if (Math.hypot((s.x - p.x) * camera.aspect, s.y - p.y) < 0.34) {
    const h = hands[S.pad.hand < 0 ? 0 : 1];
    h.x = S.pad.x; h.y = S.pad.y;
    hitPad(h);
  }
}
function update(dt) {
  S.t += dt;
  S.stun = Math.max(0, S.stun - dt);
  if (!g.useCamera) {
    const k = (g.keys.has('ArrowRight') || g.keys.has('KeyD') ? 1 : 0) - (g.keys.has('ArrowLeft') || g.keys.has('KeyA') ? 1 : 0);
    let to = k * 0.9;
    if (g.pointer.down && Math.abs(g.pointer.x - swipe.x) > 0.18) { swipe.dir = Math.sign(g.pointer.x - swipe.x); swipe.hold = 0.7; }
    swipe.hold = Math.max(0, (swipe.hold ?? 0) - dt);
    if (!k && swipe.hold) to = swipe.dir * 0.9;
    head.x += (to - head.x) * Math.min(1, dt * 14);
    head.y = g.keys.has('ArrowDown') || g.keys.has('KeyS') ? 0.7 : 0;
    for (const h of hands) { h.x += (h.side * 0.55 - h.x) * Math.min(1, dt * 6); h.y += (0.05 - h.y) * Math.min(1, dt * 6); }
  }
  if (S.swing) {
    const s = S.swing;
    s.t += dt;
    if (s.t > s.warn && !s.done) {
      s.done = true;
      // side = цохилт ирэх тал; эсрэг тал руу бөхийх эсвэл суухад болно
      if (head.x * -s.side > 0.32 || head.y > 0.4) { S.dodged++; S.score += 20; g.toast('Гоё бултлаа +20'); sound.jump(); } else {
        S.combo = 0; S.stun = 0.7; shake = 1.4; g.toast('Оногдлоо!'); sound.crash();
      }
    }
    if (s.t > s.warn + 0.45) { S.swing = null; S.wait = 0.35; }
    return;
  }
  if (S.pad) {
    S.pad.t += dt;
    if (S.pad.t > S.pad.life) { S.pad = null; S.combo = 0; S.wait = 0.25; }
    return;
  }
  S.wait -= dt;
  if (S.wait > 0) return;
  S.count++;
  const hard = Math.min(1, S.t / 50);
  if (S.count % 7 === 0) {
    const side = Math.random() < 0.5 ? -1 : 1;
    S.swing = { side, t: 0, warn: 1.15 - hard * 0.3 };
    g.toast(side < 0 ? 'Баруун тийш бөхий →' : '← Зүүн тийш бөхий');
    sound.tone(700, 350, 0.3, 0.16, 'sawtooth');
    return;
  }
  let i; do i = Math.floor(Math.random() * SPOTS.length); while (i === S.lastSpot);
  S.lastSpot = i;
  const [x, y] = SPOTS[i], own = Math.sign(x);
  S.pad = { x, y, arm: own < 0 ? 0 : 1, hand: Math.random() < 0.15 + hard * 0.2 && Math.abs(x) < 1 ? -own : own, t: 0, life: 1.9 - hard * 0.75 };
}
const plane = (x, y) => V(x * kx, 1.45 + y * 0.5, 0.4);
const eye = V(0, 1.7, 3), q = V(0, 0, 0);
function render(dt, time) {
  const k = r => 1 - Math.exp(-dt * r), idle = g.mode !== 'play';
  if (S.recoil) S.recoil.t = Math.max(0, S.recoil.t - dt * 5);

  // Footwork, step & lunge toward active pad/swing (keeps hitboxes untouched)
  const restZ = mimiRig ? -0.38 : -0.75;
  let bx = 0, bz = restZ, hop = 0, twistY = 0, leanX = 0;
  if (mimiRig && !idle) {
    if (S.swing) {
      if (S.swing.done) {
        bx = -S.swing.side * 0.15; bz = 0.25; twistY = -S.swing.side * 0.34; leanX = 0.18;
      } else {
        bx = S.swing.side * 0.22; bz = -0.48; twistY = S.swing.side * 0.28; leanX = -0.06;
      }
    } else if (S.pad) {
      bx = clamp(S.pad.x * kx * 0.42, -0.34, 0.34);
      bz = 0.02;
      twistY = clamp(-S.pad.x * 0.22, -0.28, 0.28);
      leanX = 0.12;
      if (S.pad.y > 0.5) hop = 0.10;
    }
  }
  const recoilT = S.recoil?.t > 0 ? S.recoil.t : 0;
  const recoilSide = S.recoil ? (S.recoil.arm === 0 ? -1 : 1) : 1;
  capy.position.x += (bx - capy.position.x) * k(10);
  capy.position.z += (bz - capy.position.z) * k(10);
  const bounce = Math.abs(Math.sin(time * 5)) * 0.04;
  capy.position.y += (bounce + hop - capy.position.y) * k(14);
  capy.rotation.z = Math.sin(time * 2.5) * 0.03;

  if (mimiRig) {
    rotFromRest(mimiRig.spine, leanX * 0.5, twistY * 0.45 + recoilT * recoilSide * 0.08, 0);
    rotFromRest(mimiRig.chest, leanX * 0.5, twistY * 0.55 + recoilT * recoilSide * 0.12, 0);
    rotFromRest(mimiRig.head, 0.06 + Math.sin(time * 5) * 0.04 - leanX * 0.35, Math.sin(time * 1.3) * 0.12 - twistY * 0.55, recoilT * 0.14 * recoilSide);
    const earBob = Math.abs(Math.sin(time * 5)) * 0.12 + hop * 0.6;
    rotFromRest(mimiRig.earL, Math.sin(time * 5) * 0.06, 0, -earBob);
    rotFromRest(mimiRig.earR, Math.sin(time * 5) * 0.06, 0, earBob);
    rotFromRest(mimiRig.tail, 0, Math.sin(time * 9) * 0.28, 0);
    capy.updateMatrixWorld(true);
  } else {
    capyHead.rotation.set(0.1 + Math.sin(time * 5) * 0.04, Math.sin(time * 1.3) * 0.15, recoilT * 0.1);
  }

  arms.forEach((a, i) => {
    const lit = S.pad?.arm === i, sw = S.swing && (S.swing.side < 0 ? 0 : 1) === i;
    let to = mimiRig
      ? V(capy.position.x + a.side * 0.58, 1.16 + Math.sin(time * 5 + i * 2) * 0.04, capy.position.z + 0.44)
      : V(a.side * 0.62 * Math.min(1, kx / 0.5), 1.25 + Math.sin(time * 5 + i * 2) * 0.04, -0.05);
    if (idle) {
      to = mimiRig
        ? V(capy.position.x + a.side * 0.72, 1.32 + Math.sin(time * 3 + i * 3) * 0.14, capy.position.z + 0.34)
        : V(a.side * 0.8, 1.55 + Math.sin(time * 3 + i * 3) * 0.2, 0.1);
    }
    if (lit) to = plane(S.pad.x, S.pad.y);
    if (sw) to = S.swing.done ? V(-a.side * 0.5, 1.7, 1.1) : V(a.side * 1.25, 1.9, -0.5 - S.swing.t * 0.3);
    if (S.recoil?.arm === i && S.recoil.t > 0) to.z -= S.recoil.t * 0.7;
    a.pos.lerp(to, k(sw && S.swing.done ? 22 : lit ? 20 : 10));
    a.mitt.position.copy(a.pos);
    a.mitt.lookAt(eye);
    a.mitt.scale.setScalar(sw ? 1.35 : 1);
    const c = sw ? 0xff1a1a : lit ? (S.pad.hand < 0 ? RED : BLUE) : 0x4a4650;
    a.glow.color.set(c); a.glow.emissive.set(lit || sw ? c : 0); a.glow.emissiveIntensity = 0.75 + Math.sin(time * 14) * 0.2;
    a.ring.visible = lit;
    if (lit) { a.ring.scale.setScalar(1 + Math.max(0, 1 - S.pad.t / S.pad.life) * 0.9); a.ring.material.color.set(S.pad.t / S.pad.life > 0.7 ? 0xff5a3a : 0xffffff); }

    if (mimiRig) {
      a.upper.visible = false;
      const { upper, lower, handTip, restLen } = mimiRig.arms[i];
      if (upper && lower && mimiRig.chest) {
        upper.getWorldPosition(tmpSh);
        tmpFwd.subVectors(tmpSh, a.mitt.position);
        const rawDist = tmpFwd.length();
        if (rawDist > 1e-4) tmpFwd.multiplyScalar(1 / rawDist);
        tmpTgt.copy(a.mitt.position).addScaledVector(tmpFwd, 0.07);
        tmpDir.subVectors(tmpTgt, tmpSh);
        const armDist = tmpDir.length();
        if (armDist > 1e-4) {
          tmpDir.multiplyScalar(1 / armDist);
          mimiRig.chest.getWorldQuaternion(tmpQ).invert();
          tmpDir.applyQuaternion(tmpQ);
          tmpRest.copy(UP_Y).applyQuaternion(upper.userData.restQ);
          tmpDelta.setFromUnitVectors(tmpRest, tmpDir);
          upper.quaternion.copy(tmpDelta).multiply(upper.userData.restQ);
          lower.quaternion.copy(lower.userData.restQ);
          const reachScale = clamp(armDist / restLen, 0.72, 1.95);
          const rad = clamp(1 / Math.sqrt(reachScale), 0.82, 1.08);
          upper.scale.set(rad, reachScale, rad);
          lower.scale.set(1, 1, 1);
          if (handTip) upper.updateWorldMatrix(true, true);
        }
      }
    } else {
      stretch(a.upper, V(a.side * 0.42, 1.5 + capy.position.y, -0.72), q.copy(a.pos).setZ(a.pos.z - 0.08));
    }
  });
  const warnOn = S.swing && !S.swing.done;
  warn.material.opacity += ((warnOn ? 0.2 + Math.sin(time * 18) * 0.1 : 0) - warn.material.opacity) * k(16);
  if (warnOn) warn.position.set(S.swing.side * 1.0, 1.5, 0.5);

  shake = Math.max(0, shake - dt * 3);
  eye.set(clamp(head.x, -1.2, 1.2) * 0.32, 1.7 - clamp(head.y, 0, 1.2) * 0.35, 3);
  const portrait = camera.aspect < 0.8;
  camera.position.lerp(eye, k(12));
  if (!g.calm) { camera.position.x += (Math.random() - 0.5) * shake * 0.08; camera.position.y += (Math.random() - 0.5) * shake * 0.08; }
  camera.lookAt(camera.position.x * 0.4, portrait ? 1.62 : 1.52, -0.5);
  camera.rotateZ(-clamp(head.x, -1, 1) * 0.1);
  for (const h of hands) {
    h.punch = Math.max(0, h.punch - dt * 5);
    h.vx += (h.x - h.vx) * k(26); h.vy += (h.y - h.vy) * k(26);
    // Бээлий камер, бай хоёрын хоорондох шулуун дээр явна
    const reach = 0.56 + Math.min(0.24, h.speed * 0.03 * (g.useCamera ? 1 : 0)) + h.punch * 0.2;
    h.group.position.copy(camera.position).lerp(plane(clamp(h.vx, -2.4, 2.4), clamp(h.vy, -1.6, 2)), Math.min(0.92, reach));
    h.group.scale.setScalar(portrait ? 0.6 : 0.85);
    h.group.rotation.set(0.6 - h.punch * 0.35, -h.vx * 0.25, h.side * 0.25);
    h.group.visible = !idle || g.mode === 'count';
  }
  S.sign.visible = idle;   // тоглож байхад цагны ард халхлагдана
  S.crowd.position.y = Math.sin(time * 7) * 0.05 * (S.combo > 4 ? 2.4 : 1);
  fx.update(dt);
}
g.run();
