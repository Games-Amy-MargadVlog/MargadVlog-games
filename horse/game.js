import '../shared/fonts.js';
import { createGame } from '../shared/engine.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { merge, box, cyl, ball, cone, part, stretch, Particles, canvasTexture } from '../shared/geo.js';
import { StepCounter } from '../shared/body.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const LEN = 1000, HALF = 9, RIVALS = 5;
const S = {}, steps = new StepCounter();
let rivals = [];

const g = createGame({
  id: 'horse', title: 'Морин уралдаан', timer: true, goText: 'Гийнгоо!',
  lead: 'Газар дээрээ гүйж морио давхиул. 1000 метрийн барианд түрүүлж ороорой!',
  moves: [['Газар дээрээ гүй', 'хурдан гүйх тусам морь хурдална'], ['Хажуу тийш бөхий', 'морио зүүн, баруун жолоодно'], ['Хадаг ав', 'түр хурдасна'], ['Чулуунаас зайл', 'мөргөвөл удаашрана']],
  note: 'Камераас 2 метр орчим зайд, өвдөг хүртэл харагдахаар зогс. Гараар: Space товчийг хурдан дар, ← → жолоодно. Утсаар: дэлгэцийг хурдан товш, товшсон тал руу эргэнэ. Камерын дүрс хаашаа ч илгээгдэхгүй.',
  ready: b => (b.kneesSeen ? 'Сайн байна, хөдлөлгүй зогс' : 'Арай ухраад өвдөг хүртэл харагдвал гүйлтийг илүү сайн танина'),
  start, update, render, pose,
  tap(p) { S.taps.push(S.t); S.nudge = clamp(p.x * 1.6, -1, 1); },
  go() { steps.reset(); },
  score: () => S.score || Math.floor(S.d),
  sub: () => `${place()}-р байр, ${Math.round(S.v * 3.6)} км/ц`,
  stats: () => [['Байр', place()], ['Хугацаа', S.t.toFixed(1) + ' сек'], ['Хадаг', S.scarves]],
});
const { scene, camera, sound } = g;
const place = () => 1 + rivals.filter(r => (r.finish ?? 1e9) < (S.finish ?? 1e9) || (S.finish === undefined && r.d > S.d)).length;

// --- Тал нутаг ---
const FOG = 0xcfe5f2;
scene.fog = new THREE.Fog(FOG, 140, 620);
const hillAt = (x, z) => {
  const a = Math.max(0, Math.abs(x) - 26), far = Math.min(1, a / 130);
  return far * far * (26 + 18 * Math.sin(z * 0.011 + (x > 0 ? 2 : 0)) + 12 * Math.sin(x * 0.03 + z * 0.02)) + Math.min(1, a / 20) * 0.7 * Math.sin(x * 0.16 + z * 0.11);
};
scene.add(new THREE.HemisphereLight(0xcfe8ff, 0x8a9a4a, 1.5));
const sun = new THREE.DirectionalLight(0xffeec4, 2.7);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 34, bottom: -34, near: 1, far: 150 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
const flat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
const add = (geo, m = mat, parent = scene) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; parent.add(o); return o; };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 v; void main(){ v=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec3 v; void main(){ float h=clamp(normalize(v).y,0.,1.); vec3 c=mix(vec3(.62,.79,.89),vec3(.07,.33,.72),pow(h,.6)); gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` }));
scene.add(sky);
{
  const geo = new THREE.PlaneGeometry(520, 1500, 104, 250).rotateX(-Math.PI / 2).translate(0, 0, -520);
  const p = geo.attributes.position, c = new Float32Array(p.count * 3), col = new THREE.Color(), a = new THREE.Color(0x6f9b35), b = new THREE.Color(0xa8b650), h = new THREE.Color(0x4f8a3c);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = hillAt(x, z);
    p.setY(i, y - 0.02);
    col.copy(a).lerp(b, 0.5 + 0.5 * Math.sin(x * 0.07 + Math.sin(z * 0.05) * 2)).lerp(h, clamp(y / 40, 0, 0.7)).toArray(c, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); geo.computeVertexNormals();
  const grass = canvasTexture(256, 256, (k, w) => { k.fillStyle = '#fff'; k.fillRect(0, 0, w, w); for (let i = 0; i < 2600; i++) { k.strokeStyle = `rgba(${Math.random() < 0.5 ? '40,70,10' : '255,250,190'},.22)`; const x = Math.random() * w, y = Math.random() * w; k.beginPath(); k.moveTo(x, y); k.lineTo(x + Math.random() * 5 - 2.5, y - 8); k.stroke(); } });
  grass.wrapS = grass.wrapT = THREE.RepeatWrapping; grass.repeat.set(90, 260); grass.anisotropy = 8;
  add(geo, new THREE.MeshStandardMaterial({ vertexColors: true, map: grass, roughness: 1 })).receiveShadow = true;
  // Шороон зам
  const dirt = canvasTexture(256, 512, (k, w, h2) => { const gr = k.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(178,140,86,0)'); gr.addColorStop(0.09, 'rgba(178,140,86,1)'); gr.addColorStop(0.91, 'rgba(178,140,86,1)'); gr.addColorStop(1, 'rgba(178,140,86,0)'); k.fillStyle = gr; k.fillRect(0, 0, w, h2); for (let i = 0; i < 1500; i++) { k.fillStyle = `rgba(${Math.random() < 0.6 ? '120,86,46' : '226,196,140'},.35)`; k.fillRect(20 + Math.random() * (w - 40), Math.random() * h2, 3, 5 + Math.random() * 8); } });
  dirt.wrapT = THREE.RepeatWrapping; dirt.repeat.set(1, 60); dirt.anisotropy = 8;
  const track = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2 + 5, 1240).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: dirt, transparent: true, roughness: 1, depthWrite: false }));
  track.position.set(0, 0.03, -500); track.receiveShadow = true; scene.add(track);

  const inst = (geom, n, place2, shadow = true) => { const m = new THREE.InstancedMesh(geom, flat, n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { o.rotation.set(0, Math.random() * 6, 0); o.scale.setScalar(1); place2(o, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.castShadow = shadow; m.frustumCulled = false; scene.add(m); return m; };
  const side = i => (i % 2 ? 1 : -1);
  inst(merge([cone(0.05, 0.6, 0x7fa53a, { y: 0.28, rz: 0.2 }, 3), cone(0.05, 0.8, 0x93b548, { x: 0.1, y: 0.35 }, 3), cone(0.05, 0.55, 0x6a9130, { x: -0.1, y: 0.25, rz: -0.3 }, 3)]), 3200, (o, i) => { const x = side(i) * (HALF + 2.6 + Math.random() ** 2 * 34), z = 30 - Math.random() * 1130; o.position.set(x, hillAt(x, z), z); o.scale.setScalar(0.7 + Math.random() * 0.9); }, false);
  inst(merge([ball(0.07, 0xff5a7a, { y: 0.4 }, 6), cyl(0.015, 0.015, 0.4, 0x5f8a2c, { y: 0.2 }, 4)]), 500, (o, i) => { const x = side(i) * (HALF + 3 + Math.random() * 16), z = 20 - Math.random() * 1100; o.position.set(x, hillAt(x, z), z); }, false);
  inst(merge([box(0.12, 1.5, 0.12, 0xffffff, { y: 0.75 }), box(0.13, 0.3, 0.13, 0xd1282b, { y: 1.35 })]), 130, (o, i) => { o.rotation.y = 0; o.position.set(side(i) * (HALF + 1.6), 0, 10 - (i >> 1) * 16.5); });
  const ger = merge([cyl(3, 3, 1.9, 0xf4efe4, { y: 0.95 }, 24), cyl(3.05, 3.05, 0.16, 0x2c6fc4, { y: 1.55 }, 24), cyl(0.6, 3.2, 1.3, 0xffffff, { y: 2.5 }, 24), cyl(0.62, 0.62, 0.16, 0xe06a1c, { y: 3.17 }, 16), cyl(0.12, 0.12, 1.5, 0x3b414b, { y: 3.7 }), box(1.1, 1.6, 0.2, 0xe06a1c, { y: 0.8, z: 3 })]);
  const gerFallback = inst(ger, 34, (o, i) => { const s = side(i), z = -20 - (i >> 1) * 62 - Math.random() * 20, x = s * (26 + Math.random() * 26); o.position.set(x, hillAt(x, z) - 0.2, z); o.rotation.y = -s * 1.3 + Math.random() * 0.4; });
  gerFallback.visible = false;
  const gerMats = [];
  {
    const o = new THREE.Object3D(), r = 3.0, sXZ = r / 0.852, sY = (3.4 / 0.852) * 0.82 * (1 + (r - 3.4) * 0.06);
    for (let i = 0; i < 34; i++) {
      const m = new THREE.Matrix4();
      gerFallback.getMatrixAt(i, m);
      m.decompose(o.position, o.quaternion, o.scale);
      o.scale.set(sXZ, sY, sXZ);
      o.updateMatrix();
      gerMats.push(o.matrix.clone());
    }
  }
  new GLTFLoader().loadAsync(new URL('../margad/models/ger.glb', import.meta.url).href).then(gltf => {
    gltf.scene.updateMatrixWorld(true);
    const tmp = new THREE.Matrix4();
    gltf.scene.traverse(ch => {
      if (!ch.isMesh) return;
      const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
      mats.forEach(m => {
        if (!m) return;
        if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
        for (const tex of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap]) {
          if (tex) { tex.anisotropy = 8; tex.needsUpdate = true; }
        }
      });
      const im = new THREE.InstancedMesh(ch.geometry, ch.material, gerMats.length);
      for (let i = 0; i < gerMats.length; i++) {
        tmp.multiplyMatrices(gerMats[i], ch.matrixWorld);
        im.setMatrixAt(i, tmp);
      }
      im.instanceMatrix.needsUpdate = true;
      im.castShadow = im.receiveShadow = true;
      im.frustumCulled = false;
      scene.add(im);
    });
  }).catch(err => {
    gerFallback.visible = true;
    console.warn('Could not load ger.glb:', err);
  });
  // Хонь
  inst(merge([ball(0.5, 0xf6f1e6, { y: 0.75, sz: 1.35 }, 9), ball(0.2, 0x2a2422, { y: 0.98, z: 0.75 }, 8), ...[-1, 1].flatMap(x => [-1, 1].map(z => cyl(0.06, 0.06, 0.5, 0x2a2422, { x: x * 0.22, y: 0.25, z: z * 0.4 }, 5)))]), 130, (o, i) => { const c = i % 9, s = side(c), z = -60 - c * 108 + Math.random() * 26, x = s * (34 + Math.random() * 24); o.position.set(x, hillAt(x, z), z); });
  // Үзэгчид бариа орчимд
  const people = [];
  const DEEL = [0xb3262e, 0x2458a8, 0x1f7a4a, 0x8a3a92, 0xe08a1e, 0x3a4660, 0xd9b23a];
  for (let i = 0; i < 220; i++) { const s = side(i), z = -LEN + 70 - Math.random() * 110, x = s * (HALF + 3.4 + Math.random() * 6), c = DEEL[i % 7]; people.push(cyl(0.2, 0.34, 1.2, c, { x, y: 0.65, z }, 8), cyl(0.27, 0.27, 0.12, 0xf0c040, { x, y: 0.8, z }, 8), ball(0.17, 0xd9a06f, { x, y: 1.42, z }, 8), cone(0.2, 0.3, c, { x, y: 1.66, z }, 8)); }
  S.people = add(merge(people)); S.people.castShadow = false;
  // Бариа
  const arch = [box(0.6, 7, 0.6, 0xc22a2a, { x: -HALF - 1, y: 3.5 }), box(0.6, 7, 0.6, 0xc22a2a, { x: HALF + 1, y: 3.5 }), ball(0.5, 0xffcf3f, { x: -HALF - 1, y: 7.3 }), ball(0.5, 0xffcf3f, { x: HALF + 1, y: 7.3 })];
  add(merge(arch)).position.z = -LEN;
  const banner = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2 + 2, 2.2, 0.2), new THREE.MeshStandardMaterial({ map: canvasTexture(2048, 224, (k, w, h2) => { k.fillStyle = '#1f55b0'; k.fillRect(0, 0, w, h2); k.fillStyle = '#ffcf3f'; k.fillRect(0, 0, w, 14); k.fillRect(0, h2 - 14, w, 14); k.font = '800 150px Montserrat, sans-serif'; k.textAlign = 'center'; k.fillText('БАРИА', w / 2, 168); }) }));
  banner.position.set(0, 5.7, -LEN); scene.add(banner);
  const checks = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2 + 2, 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: canvasTexture(640, 64, k => { for (let i = 0; i < 20; i++) for (let j = 0; j < 2; j++) { k.fillStyle = (i + j) % 2 ? '#fff' : '#181818'; k.fillRect(i * 32, j * 32, 32, 32); } }) }));
  checks.position.set(0, 0.05, -LEN); scene.add(checks);
  // Далбаа
  const flags = [];
  for (let i = 0; i < 26; i++) { const x = side(i) * (HALF + 3), z = -LEN + 90 - (i >> 1) * 11; flags.push(cyl(0.05, 0.05, 4.6, 0xffffff, { x, y: 2.3, z }, 5), box(1.3, 0.8, 0.04, [0xd1282b, 0x2458a8, 0xffcf3f][i % 3], { x: x + 0.65, y: 4.1, z })); }
  add(merge(flags));
  // Уул, үүл
  const mt = [];
  for (let i = 0; i < 46; i++) { const a = i / 46 * Math.PI * 2, r = 900 + (i % 3) * 90, h2 = 90 + 80 * Math.abs(Math.sin(i * 2.3)), z = -500 + Math.cos(a) * r * 1.15; mt.push(cone(170, h2, [0x86a9c9, 0x7a9dc0, 0x93b4d1][i % 3], { x: Math.sin(a) * r, y: h2 / 2 - 8, z, ry: i }, 5)); if (h2 > 120) mt.push(cone(170 * 0.335, h2 * 0.33, 0xf7fbff, { x: Math.sin(a) * r, y: h2 * 0.84 - 7, z, ry: i }, 5)); }
  const mm = new THREE.Mesh(merge(mt), new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, flatShading: true })); scene.add(mm);
  const cl = [];
  for (let i = 0; i < 26; i++) { const x = (Math.random() - 0.5) * 1300, y = 170 + Math.random() * 90, z = 200 - Math.random() * 1500; for (let j = 0; j < 5; j++) cl.push(ball(20 + Math.random() * 18, 0xffffff, { x: x + (j - 2) * 24, y: y + Math.random() * 8, z: z + Math.random() * 16, sy: 0.42 }, 10)); }
  S.clouds = new THREE.Mesh(merge(cl), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, transparent: true, opacity: 0.9 })); scene.add(S.clouds);
}

// --- Морь: -z зүг харна ---
function makeHorse(coat, mane, deel, sash) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); scene.add(root);
  add(merge([
    ball(0.42, coat, { y: 1.32, z: 0.05, sz: 1.75, sy: 0.98 }, 18), ball(0.4, coat, { y: 1.36, z: 0.62, sy: 1.02 }, 16), ball(0.39, coat, { y: 1.34, z: -0.52, sy: 1.08 }, 16),
    // Эмээл, тохом
    box(0.8, 0.05, 0.72, sash, { y: 1.7, z: 0.02 }), box(0.06, 0.45, 0.62, sash, { x: 0.41, y: 1.47, z: 0.02 }), box(0.06, 0.45, 0.62, sash, { x: -0.41, y: 1.47, z: 0.02 }),
    box(0.44, 0.16, 0.5, 0x7a3f1c, { y: 1.78 }), box(0.4, 0.28, 0.08, 0xd9972e, { y: 1.88, z: -0.27 }), box(0.4, 0.24, 0.08, 0xd9972e, { y: 1.86, z: 0.28 }),
  ]), mat, body);
  const neck = new THREE.Group(); neck.position.set(0, 1.5, -0.68); body.add(neck);
  add(merge([
    cyl(0.17, 0.3, 0.95, coat, { y: 0.32, z: -0.22, rx: -0.66 }, 12), ball(0.21, coat, { y: 0.72, z: -0.56, sy: 0.95, sz: 1.1 }, 14), cyl(0.115, 0.17, 0.5, coat, { y: 0.6, z: -0.8, rx: -1.95 }, 12), ball(0.12, 0x4a3328, { y: 0.52, z: -1.02 }, 10),
    cone(0.06, 0.2, coat, { x: 0.1, y: 0.97, z: -0.48 }, 6), cone(0.06, 0.2, coat, { x: -0.1, y: 0.97, z: -0.48 }, 6), ball(0.035, 0x120c0a, { x: 0.17, y: 0.75, z: -0.66 }, 8), ball(0.035, 0x120c0a, { x: -0.17, y: 0.75, z: -0.66 }, 8),
    ...[0, 1, 2, 3, 4, 5].map(i => box(0.07, 0.3, 0.2, mane, { y: 0.98 - i * 0.16, z: -0.36 + i * 0.1, rx: -0.6 })), box(0.09, 0.16, 0.14, mane, { y: 0.9, z: -0.66, rx: 0.5 }),
    box(0.03, 0.03, 0.5, 0x8c1a1a, { x: 0.15, y: 0.62, z: -0.76, rx: -0.4 }), box(0.03, 0.03, 0.5, 0x8c1a1a, { x: -0.15, y: 0.62, z: -0.76, rx: -0.4 }),
  ]), mat, neck);
  const tail = new THREE.Group(); tail.position.set(0, 1.55, 0.98); body.add(tail);
  add(merge([cyl(0.05, 0.11, 0.5, mane, { y: -0.12, z: 0.16, rx: 1.0 - Math.PI }, 8), cyl(0.12, 0.03, 0.75, mane, { y: -0.52, z: 0.42, rx: -0.35 }, 8)]), mat, tail);
  const legs = [[-0.2, -0.55, 0], [0.2, -0.55, 0.12], [-0.2, 0.66, 0.5], [0.2, 0.66, 0.62]].map(([x, z, ph]) => {
    const hip = new THREE.Group(), knee = new THREE.Group(); hip.position.set(x, 1.2, z); knee.position.y = -0.56; hip.add(knee); body.add(hip);
    add(cyl(0.14, 0.085, 0.62, coat, { y: -0.27 }, 9), mat, hip);
    add(merge([cyl(0.075, 0.055, 0.52, coat, { y: -0.25 }, 8), cyl(0.06, 0.09, 0.13, 0x2a201a, { y: -0.56 }, 8)]), mat, knee);
    return { hip, knee, ph, front: z < 0 };
  });
  // Уяач: дээл, бүс, малгай
  const rider = new THREE.Group(); rider.position.set(0, 1.85, 0.05); body.add(rider);
  add(merge([
    cyl(0.17, 0.24, 0.62, deel, { y: 0.32, z: -0.05, rx: -0.25 }, 12), cyl(0.235, 0.235, 0.1, 0xffcf3f, { y: 0.14 }, 12), ball(0.15, 0xdba274, { y: 0.8, z: -0.16 }, 12), cone(0.17, 0.26, deel, { y: 0.99, z: -0.15 }, 12), part(new THREE.TorusGeometry(0.155, 0.04, 6, 14), 0x4a2c1a, { y: 0.88, z: -0.15, rx: Math.PI / 2 }), ball(0.035, 0xd1282b, { y: 1.13, z: -0.15 }, 6),
    ...[-1, 1].flatMap(s => [cyl(0.1, 0.085, 0.52, deel, { x: s * 0.3, y: -0.12, z: -0.12, rx: 0.6, rz: s * 0.45 }, 8), cyl(0.075, 0.07, 0.42, 0x3a2418, { x: s * 0.42, y: -0.45, z: -0.12, rx: -0.25 }, 8), box(0.12, 0.09, 0.28, 0x3a2418, { x: s * 0.43, y: -0.66, z: -0.12 }), cyl(0.06, 0.065, 0.5, deel, { x: s * 0.2, y: 0.36, z: -0.34, rx: 1.15, rz: -s * 0.2 }, 8), ball(0.06, 0xdba274, { x: s * 0.13, y: 0.25, z: -0.57 }, 8)]),
  ]), mat, rider);
  return { root, body, neck, tail, legs, rider, phase: Math.random() };
}
function gallop(h, v, dt, lean) {
  h.phase = (h.phase + dt * (v > 0.3 ? 0.9 + v * 0.085 : 0)) % 1;
  const run = clamp(v / 12, 0, 1), T = Math.PI * 2;
  for (const l of h.legs) {
    const a = (h.phase + l.ph) * T, sw = Math.sin(a);
    l.hip.rotation.x = sw * 0.85 * run + (l.front ? 0.05 : -0.05) * run;
    // Урагш шилжих үед өвдгөө нугална
    l.knee.rotation.x = -Math.max(0, Math.cos(a)) * 1.35 * run * (l.front ? 1 : 0.85);
  }
  const b = Math.sin(h.phase * T);
  h.body.position.y = Math.max(0, b) * 0.16 * run;
  h.body.rotation.set(Math.cos(h.phase * T) * 0.075 * run, 0, -lean * 0.13);
  h.neck.rotation.x = -Math.cos(h.phase * T) * 0.13 * run - 0.12 * run;
  h.tail.rotation.x = 0.75 * run + b * 0.14;
  h.rider.rotation.x = -0.3 * run; h.rider.position.y = 1.85 + Math.max(0, -b) * 0.09 * run;
}
const me = makeHorse(0x9a5a2c, 0x1f1512, 0x1f55b0, 0xc22a2a);
const LOOKS = [[0x3a2a22, 0x120c0a, 0xc22a2a, 0x1f7a4a], [0xe6e0d4, 0xb8b0a2, 0x1f7a4a, 0xb3262e], [0xc98a3e, 0xf0dca0, 0x8a3a92, 0x2458a8], [0x6e3420, 0x24140f, 0xe08a1e, 0x3a4660], [0x8d8f96, 0x3a3c42, 0x16828a, 0xd9972e]];
const rivalHorses = LOOKS.map(l => makeHorse(...l));

const rockGeo = merge([ball(0.7, 0x7d7f86, { y: 0.25, sy: 0.75, sx: 1.2 }, 7), ball(0.4, 0x94969c, { x: 0.75, y: 0.15, z: 0.2 }, 6)]);
const scarfGeo = merge([cyl(0.06, 0.06, 2.3, 0x6b4423, { y: 1.15 }, 6), box(0.1, 1.2, 0.42, 0x2f8df0, { x: 0, y: 1.6, z: 0.2, rx: 0.15 }), box(0.1, 1, 0.34, 0x57a8ff, { x: 0.09, y: 1.5, z: 0.34, rx: 0.4 }), ball(0.16, 0xffcf3f, { y: 2.35 }, 8)]);
const items = [];
const dust = new Particles(scene, 420, 0.75, { gravity: -0.4, opacity: 0.4 });

function start() {
  for (const i of items) scene.remove(i.mesh);
  items.length = 0;
  Object.assign(S, { d: 0, x: 0, v: 0, t: 0, cadence: 0, lean: 0, camCadence: 0, camLean: 0, taps: [], nudge: 0, boost: 0, stumble: 0, scarves: 0, finish: undefined, score: 0, beat: 0 });
  rivals = LOOKS.map((_, i) => ({ d: 0, x: [-7, -4.2, 3.2, 5.8, 8][i] ?? 0, v: 0, base: 14.6 + i * 0.75 + Math.random() * 0.7, ph: Math.random() * 6 }));
  for (let d = 60; d < LEN - 40; d += 19 + Math.random() * 9) {
    const type = Math.random() < 0.36 ? 'scarf' : 'rock', x = (Math.random() * 2 - 1) * (HALF - 1), mesh = add(type === 'rock' ? rockGeo : scarfGeo, type === 'rock' ? flat : mat);
    mesh.position.set(x, 0, -d); mesh.rotation.y = type === 'rock' ? Math.random() * 6 : 0;
    items.push({ type, x, d, mesh });
  }
}
function pose(b, now) { const r = steps.update(b, now); S.camCadence = r.cadence; S.camLean = r.lean; }
function update(dt) {
  S.t += dt;
  if (g.pressed.has('Space') || g.pressed.has('ArrowUp') || g.pressed.has('KeyW')) S.taps.push(S.t);
  S.taps = S.taps.filter(t => S.t - t < 1.1);
  const key = (g.keys.has('ArrowRight') || g.keys.has('KeyD') ? 1 : 0) - (g.keys.has('ArrowLeft') || g.keys.has('KeyA') ? 1 : 0);
  S.nudge *= 1 - Math.min(1, dt * 1.8);
  const want = g.useCamera ? Math.max(S.camCadence, S.taps.length / 1.1) : S.taps.length / 1.1;
  S.cadence += (want - S.cadence) * Math.min(1, dt * 5);
  S.lean += ((key || (g.useCamera ? S.camLean : S.nudge)) - S.lean) * Math.min(1, dt * 8);
  S.boost = Math.max(0, S.boost - dt); S.stumble = Math.max(0, S.stumble - dt);
  let top = S.cadence > 0.4 ? 6 + Math.min(4.6, S.cadence) * (g.useCamera ? 3.5 : 3) : 0;
  if (S.boost) top += 4.5;
  if (S.stumble) top *= 0.45;
  S.v += clamp(top - S.v, -9 * dt, 8 * dt);
  S.d += S.v * dt;
  S.x = clamp(S.x + S.lean * Math.min(8, S.v * 0.7) * dt, -HALF, HALF);
  for (const i of items) {
    if (i.done || Math.abs(i.d - S.d) > 1.3) continue;
    if (Math.abs(i.x - S.x) > (i.type === 'rock' ? 1.25 : 1.6)) continue;
    i.done = true;
    if (i.type === 'rock') { S.stumble = 0.9; sound.crash(); g.toast('Бүдэрлээ!'); } else { i.mesh.visible = false; S.scarves++; S.boost = 2.6; sound.trick(); g.toast('Хадаг! Хурдаллаа'); }
  }
  rivals.forEach(r => {
    // Хэт холдохгүй, хэт хоцрохгүй
    const gap = S.d - r.d, to = r.base + Math.sin(S.t * 0.35 + r.ph) * 1.4 + clamp(gap * 0.035, -2.2, 2.2);
    r.v += clamp(to - r.v, -5 * dt, 6 * dt);
    r.d += r.v * dt;
    const rock = items.find(i => i.type === 'rock' && i.d > r.d && i.d < r.d + 16 && Math.abs(i.x - r.x) < 1.7);
    if (rock) r.x = clamp(r.x + (r.x >= rock.x ? 1 : -1) * 3 * dt, -HALF, HALF);
    if (Math.abs(r.d - S.d) < 3 && Math.abs(r.x - S.x) < 1.5) r.x = clamp(r.x + (r.x >= S.x ? 1 : -1) * 2.6 * dt, -HALF - 1, HALF + 1);
    if (r.d >= LEN && r.finish === undefined) r.finish = S.t;
  });
  S.beat -= dt * (0.9 + S.v * 0.085) * 3;
  if (S.beat <= 0 && S.v > 2) { S.beat = 1; sound.thump(0.3, 240); }
  g.setTimer(S.t.toFixed(1));
  if (S.t > 4 && S.v < 1 && Math.floor(S.t) % 5 === 0 && S.t % 1 < dt) g.toast(g.useCamera ? 'Газар дээрээ гүй!' : 'Space эсвэл дэлгэцийг хурдан товш');
  if (S.d >= LEN || S.t > 240) {
    S.finish = S.t;
    const p = place();
    S.score = S.d >= LEN ? Math.max(50, Math.round(2400 - S.t * 20)) + (6 - p) * 100 + S.scarves * 10 : Math.floor(S.d);
    g.finish(S.d < LEN ? 'Цаг дууслаа' : p === 1 ? 'Түрүүлж айраг боллоо!' : `${p}-р байр`);
  }
}
let demoD = 0;
const eye = V(0, 4, 8), look = V(0, 1, 0), want = V(0, 0, 0);
function render(dt, time) {
  const k = r => 1 - Math.exp(-dt * r), title = ['title', 'loading', 'board'].includes(g.mode);
  let d = S.d, v = S.v;
  if (title) { demoD = (demoD + dt * 13) % 800; d = demoD; v = 13; }
  me.root.position.set(S.x, 0, -d);
  me.root.rotation.y = -S.lean * 0.22;
  gallop(me, g.mode === 'over' ? 0 : v, dt, S.lean);
  rivals.forEach((r, i) => {
    const h = rivalHorses[i], rd = title ? d + [1.5, -5, -1, 6, -8][i] : r.d;
    h.root.position.set(title ? [-3, -4.5, -7, -6, -8.5][i] : r.x, 0, -rd);
    gallop(h, title ? 13 : g.mode === 'over' ? 0 : r.v, dt, 0);
  });
  if (v > 5 && g.mode !== 'over' && Math.random() < dt * v * 2.6) dust.burst(2, V(S.x * (title ? 0 : 1), 0.15, -d + 1), 0xd9bd8c, 0.9, 1);
  for (const r of rivals) if (!title && r.v > 5 && Math.abs(r.d - d) < 50 && Math.random() < dt * 14) dust.burst(1, V(r.x, 0.15, -r.d + 1), 0xd9bd8c, 0.9, 1);
  dust.update(dt);
  for (const i of items) if (i.type === 'scarf') i.mesh.rotation.y = Math.sin(time * 3 + i.d) * 0.35;
  S.people.position.y = Math.abs(Math.sin(time * 6)) * 0.12;
  S.clouds.position.x = Math.sin(time * 0.01) * 40; sky.position.z = -d;
  sun.target.position.set(0, 0, -d - 12); sun.position.set(-38, 52, -d + 26);
  if (title) want.set(4.6 + Math.sin(time * 0.2), 2, -d - 4.6); else want.set(S.x * 0.75, 3.5 + v * 0.02, -d + 6.6 + v * 0.05 + (camera.aspect < 0.8 ? 2 : 0));
  if (eye.distanceTo(want) > 40) eye.copy(want);
  eye.lerp(want, k(title ? 30 : 9)); eye.z = want.z;
  if (!title && !g.calm) eye.y += Math.sin(me.phase * Math.PI * 2) * 0.012 * Math.min(1, v / 12);
  camera.position.copy(eye);
  if (title) look.set(0, 1.35, -d); else look.set(S.x * 0.85, 1.5, -d - 9);
  camera.lookAt(look);
  const fov = 52 + (title || g.calm ? 0 : v * 0.6) + (camera.aspect < 0.8 ? 10 : 0);
  if (Math.abs(fov - camera.fov) > 0.1) { camera.fov += (fov - camera.fov) * k(4); camera.updateProjectionMatrix(); }
}
g.run();
