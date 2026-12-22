import { createGame } from '../shared/engine.js';
import * as THREE from 'three';
import { merge, box, cyl, ball, cone, part, softDot } from '../shared/geo.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const SIZE = 340, EDGE = 145, TOP = 42, RELICS = 8, PING_SPEED = 34, PING_RANGE = 120;
const S = {};

const g = createGame({
  id: 'submarine', title: 'Хөвсгөлийн гүнд', seconds: 300, countdown: false,
  lead: 'Харанхуй, манантай нуурын ёроолоор шумбагч онгоцоор аялж, сонар дохиогоор 8 эрдэнийг ол.',
  moves: [['W S', 'урагш, хойш'], ['A D', 'эргэх'], ['Space, Shift', 'дээш, доош'], ['F эсвэл хулгана', 'сонар дохио явуулах']],
  note: 'Дохио хүрсэн бүхэн түр гэрэлтэнэ. Эрдэнэ алтан өнгөөр гялалзаж, цуурай нь ойртох тусам хурдан ирнэ. Гүний аварга загаснаас холуур яваарай: дохио чинь түүнийг дууддаг. Утсаар: зүүн талд бариулаар жолоодно.',
  stick: true, buttons: [['KeyF', 'Сонар'], ['Space', 'Дээш'], ['ShiftLeft', 'Доош']],
  start, update, render, tap: p => { if (p.type === 'mouse') ping(); },
  go: () => g.toast('F дарж сонар явуул'),
  score: () => S.found * 100 + S.bonus, sub: () => `${S.found}/${RELICS} эрдэнэ, их бие ${S.hull}%`,
  stats: () => [['Эрдэнэ', `${S.found}/${RELICS}`], ['Их бие', S.hull + '%'], ['Дохио', S.pings]],
});
const { scene, camera, sound, renderer } = g;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.25;
const DEEP = new THREE.Color(0x05313b);
scene.background = DEEP; scene.fog = new THREE.FogExp2(DEEP, 0.021);
scene.add(new THREE.HemisphereLight(0x4fb0b8, 0x06242c, 1.15));
const moon = new THREE.DirectionalLight(0x8fe0dc, 0.7); moon.position.set(30, 80, 20); scene.add(moon);

// --- Сонарын гэрэлтэлт: бүх материалд нэмэгдэнэ ---
const sonar = { uPing: { value: V(0, 0, 0) }, uR: { value: 999 }, uPower: { value: 0 } };
function sonarize(m, tint = '0.15,1.0,0.86') {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, sonar);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <fog_vertex>', `#include <fog_vertex>
        vec4 wp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        vW = (modelMatrix * wp).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform vec3 uPing; uniform float uR; uniform float uPower;')
      .replace('#include <fog_fragment>', `#include <fog_fragment>
        float dP = distance(vW, uPing), back = uR - dP;
        float front = exp(-back * back * 0.35);
        float trail = back > 0.0 ? exp(-back * 0.05) : 0.0;
        // Өндрийн шугам, торлог: дүрсийг тод болгоно
        float ln = smoothstep(0.80, 1.0, abs(sin(vW.y * 2.6))) ;
        vec3 N2 = normalize(cross(dFdx(vW), dFdy(vW)));
        float rim = pow(1.0 - abs(dot(N2, normalize(cameraPosition - vW))), 1.6);
        gl_FragColor.rgb += vec3(${tint}) * uPower * (front * 1.3 + trail * (0.10 + ln * 0.42 + rim * 0.5));`);
  };
  return m;
}
const mat = sonarize(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }));
const add = (geo, m = mat, parent = scene) => { const o = new THREE.Mesh(geo, m); parent.add(o); return o; };

// --- Нуурын ёроол ---
const bed = (x, z) => {
  const r = Math.hypot(x, z);
  let y = 5 * Math.sin(x * 0.031 + 1) * Math.cos(z * 0.027) + 3.2 * Math.sin(x * 0.07 + z * 0.052) + 1.1 * Math.sin(x * 0.19) * Math.sin(z * 0.17);
  const c = Math.abs(x * 0.55 + z * 0.4 + 26 * Math.sin(z * 0.02));   // гүн хавцал
  y -= 13 * Math.exp(-c * c / 260);
  return y + Math.max(0, r - 118) ** 1.45 * 0.22;
};
{
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, 150, 150).rotateX(-Math.PI / 2), p = geo.attributes.position, c = [], col = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = bed(p.getX(i), p.getZ(i)); p.setY(i, y + Math.random() * 0.35); col.set(0x2f5a55).lerp(new THREE.Color(0x7f8f6a), clamp(y / 14 + 0.35, 0, 1)).toArray(c, i * 3); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); geo.computeVertexNormals();
  add(geo);
}
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const solids = [];   // мөргөлдөх бөмбөлгүүд
function inst(geo, n, put, m = mat) { const im = new THREE.InstancedMesh(geo, m, n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { o.rotation.set(0, rnd() * 6.3, 0); o.scale.setScalar(1); put(o, i); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.frustumCulled = false; scene.add(im); return im; }
const spot = r => { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * r; return [Math.cos(a) * d, Math.sin(a) * d]; };
const rock = (() => { const q = new THREE.IcosahedronGeometry(1, 2), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const s = 1 + 0.2 * Math.sin(p.getX(i) * 4 + p.getY(i) * 3) * Math.cos(p.getZ(i) * 5); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s); } return part(q, 0x55685f); })();
inst(rock, 190, o => { const [x, z] = spot(140), s = 0.6 + rnd() ** 3 * 6.5; o.position.set(x, bed(x, z) + s * 0.2, z); o.scale.set(s, s * (0.7 + rnd()), s); if (s > 2) solids.push([x, o.position.y, z, s]); });
// Чулуун багана
for (let i = 0; i < 16; i++) {
  const [x, z] = spot(120), h = 14 + rnd() * 20, y = bed(x, z), parts = [];
  if (Math.hypot(x, z) < 22) continue;
  for (let j = 0; j < 7; j++) parts.push(cyl(2.4 - j * 0.24 + rnd() * 0.5, 2.8 - j * 0.24 + rnd() * 0.5, h / 7 + 0.3, 0x4f625c, { x: Math.sin(j * 1.3 + i) * 0.6, y: h / 7 * (j + 0.4), z: Math.cos(j + i) * 0.6, ry: j }, 7));
  add(merge(parts)).position.set(x, y, z);
  for (let j = 0; j < h; j += 3) solids.push([x, y + j, z, 2.9]);
}
// Замаг: шэйдэрээр найгана
const wave = { uTime: { value: 0 } };
const kelpMat = sonarize(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 }), '0.35,1.0,0.35');
{ const base = kelpMat.onBeforeCompile; kelpMat.onBeforeCompile = s => { base(s); s.uniforms.uTime = wave.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
  vec3 ip = vec3(instanceMatrix[3]); transformed.x += sin(uTime * 0.9 + ip.x + position.y * 0.35) * position.y * 0.10; transformed.z += cos(uTime * 0.7 + ip.z + position.y * 0.3) * position.y * 0.08;`); }; kelpMat.customProgramCacheKey = () => 'kelp'; }
const blades = []; for (let i = 0; i < 5; i++) { const q = new THREE.PlaneGeometry(0.42, 9 - i, 1, 9), p = q.attributes.position; for (let j = 0; j < p.count; j++) p.setX(j, p.getX(j) * (1 - (p.getY(j) + 4.5) / 13)); blades.push(part(q, [0x4d7a35, 0x5f8f3c, 0x3d6a35][i % 3], { x: Math.sin(i * 2.4) * 0.7, y: (9 - i) / 2, z: Math.cos(i * 2.4) * 0.7, ry: i })); }
const groves = Array.from({ length: 16 }, () => spot(125));
inst(merge(blades), 620, (o, i) => { const [a, b] = groves[i % 16], x = a + (rnd() - 0.5) * 30, z = b + (rnd() - 0.5) * 30; o.position.set(x, bed(x, z) - 0.2, z); o.scale.setScalar(0.5 + rnd() * 1.1); }, kelpMat);

// --- Живсэн зүйлс ---
const wreck = (geo, x, z, ry, rz, r, lift = 0) => { const o = add(geo), y = bed(x, z); o.position.set(x, y + lift, z); o.rotation.set(0.08, ry, rz); solids.push([x, y + 1.5, z, r]); };
{ // Хөлөг онгоц
  const hull = []; for (let i = 0; i < 9; i++) { const t = i / 8 * 2 - 1, w = 3.1 * Math.sqrt(1 - t * t * 0.86); hull.push(box(w * 2, 0.35, 3, 0x6a4a34, { y: 0.4, z: t * 12 }), box(0.35, 3.4, 3, 0x7a563a, { x: w, y: 2, z: t * 12, rz: -0.22 }), box(0.35, i === 5 ? 1.2 : 3.4, 3, 0x7a563a, { x: -w, y: 2, z: t * 12, rz: 0.22 })); }
  hull.push(box(3.6, 2.6, 5, 0x8a6a4a, { y: 4, z: 6 }), cyl(0.25, 0.3, 13, 0x5a3f2c, { y: 8, z: -2, rz: 0.12 }), cyl(0.12, 0.12, 7, 0x5a3f2c, { y: 11, z: -2, rz: 1.5 }), cyl(0.8, 0.8, 3, 0x9a4a30, { y: 6.6, z: 7 }));
  wreck(merge(hull), 52, -38, 0.7, 0.22, 7);
  // Мөсөн замаас живсэн ачааны машин
  const truck = merge([box(2.4, 2, 2, 0x3f7a52, { y: 1.9, z: -2.6 }), box(2.1, 0.8, 0.1, 0x16323a, { y: 2.3, z: -3.62 }), box(2.6, 0.3, 5.4, 0x5a4a38, { y: 1.3, z: 1 }), box(0.15, 1, 5.4, 0x6f5a40, { x: 1.25, y: 1.9, z: 1 }), box(0.15, 1, 5.4, 0x6f5a40, { x: -1.25, y: 1.9, z: 1 }), ...[-2.6, 0.6, 2.4].flatMap(z => [-1, 1].map(s => cyl(0.65, 0.65, 0.45, 0x22282a, { x: s * 1.15, y: 0.65, z, rz: Math.PI / 2 })))]);
  wreck(truck, -46, -30, 2.1, -0.25, 3.4); wreck(truck, -58, 44, 0.4, 0.5, 3.4);
  // Усан доорх овоо
  const ov = []; for (let i = 0; i < 90; i++) { const h = rnd(), a = rnd() * 6.3, r = (1 - h) * 5 * Math.sqrt(rnd() * 0.5 + 0.5); ov.push(box(0.9, 0.6, 0.8, [0x7d8a80, 0x5f6f68, 0x93a096][i % 3], { x: Math.cos(a) * r, y: h * 5, z: Math.sin(a) * r, ry: a, rz: rnd() })); }
  for (let i = 0; i < 5; i++) ov.push(cyl(0.09, 0.09, 6, 0x6a5038, { x: Math.sin(i * 1.3) * 0.7, y: 7, z: Math.cos(i * 1.3) * 0.7, rz: Math.sin(i) * 0.2 }), box(0.06, 2.4, 0.7, 0x2f7fe0, { x: Math.sin(i * 1.3) * 0.9, y: 8 - i * 0.4, z: Math.cos(i * 1.3) * 1.1, rx: 0.2 }));
  wreck(merge(ov), -8, 62, 0, 0, 5);
  // Нуман хад
  const arch = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI; arch.push(ball(2.3 + Math.sin(i * 2.1) * 0.5, 0x53665e, { x: Math.cos(a) * 11, y: Math.sin(a) * 13, z: Math.sin(i) * 0.7 }, 7)); }
  const o = add(merge(arch)), y = bed(20, 34); o.position.set(20, y - 1, 34); o.rotation.y = 0.5;
  for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI; solids.push([20 + Math.cos(a) * 11 * Math.cos(0.5), y - 1 + Math.sin(a) * 13, 34 - Math.cos(a) * 11 * Math.sin(0.5), 2.5]); }
}
// Усны гадарга
const surf = new THREE.Mesh(new THREE.PlaneGeometry(700, 700, 1, 1).rotateX(Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: wave, side: THREE.DoubleSide,
  vertexShader: 'varying vec3 p; void main(){ p=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
  fragmentShader: 'varying vec3 p; uniform float uTime; void main(){ vec2 q=p.xz*.09; float w=0.; for(int i=0;i<4;i++){ q+=vec2(sin(q.y*1.7+uTime*.5),cos(q.x*1.5+uTime*.4)); w+=abs(sin(q.x)+cos(q.y)); } float l=pow(max(0.,1.-w*.17),3.); float d=distance(p,cameraPosition); gl_FragColor=vec4(vec3(.45,.95,.9)*l, l*exp(-d*.021)*1.1); }' }));
surf.position.y = TOP + 8; scene.add(surf);

// --- Эрдэнэ ---
const goldMat = sonarize(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.4, emissive: 0x7a4a08, emissiveIntensity: 0.8 }), '1.6,0.95,0.2');
goldMat.customProgramCacheKey = () => 'gold';
const chest = merge([box(1.7, 0.9, 1.1, 0x9a5a22, { y: 0.45 }), cyl(0.56, 0.56, 1.7, 0xb06a28, { y: 0.9, rz: Math.PI / 2 }), box(0.16, 1.5, 1.2, 0xffc63a, { x: -0.55, y: 0.75 }), box(0.16, 1.5, 1.2, 0xffc63a, { x: 0.55, y: 0.75 }), ball(0.2, 0xffe27a, { y: 0.85, z: 0.58 })]);
const relics = Array.from({ length: RELICS }, () => { const mesh = new THREE.Group(); add(chest, goldMat, mesh); const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0xffb648, transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false })); halo.scale.setScalar(9); halo.position.y = 1; mesh.add(halo); scene.add(mesh); return { mesh, halo, heard: 0 }; });
const PLACES = [[44, -26], [-38, -40], [-66, 52], [6, 74], [24, 30], [92, 24], [-96, -8], [14, -96], [-30, 104], [78, -78], [-84, -66], [66, 82]];

// Онгоц хүрч чадахгүй газар байвал хажуу тийш нь зөөнө
const clear = (x, z) => solids.every(([a, b, c, r]) => Math.hypot(x - a, bed(x, z) + 1.8 - b, z - c) > r + 3.2);
for (const p of PLACES) { const [x, z] = p; for (let i = 0; i < 400 && !clear(p[0], p[1]); i++) { p[0] = x + Math.cos(i * 2.4) * i * 0.12; p[1] = z + Math.sin(i * 2.4) * i * 0.12; } }

// --- Аварга загас ---
const fishMat = sonarize(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), '1.3,0.25,0.12'); fishMat.customProgramCacheKey = () => 'fish';
const fish = new THREE.Group(); scene.add(fish);
const fishSegs = [];
for (let i = 0; i < 9; i++) {
  const r = [1.5, 2.4, 2.8, 2.7, 2.3, 1.8, 1.25, 0.8, 0.5][i], s = new THREE.Group(), p = [ball(r, 0x3e4f4a, { sz: 1.35, sx: 0.72 }, 14), ball(r * 0.93, 0xa8a48a, { y: -r * 0.12, sz: 1.35, sx: 0.7 }, 12)];
  if (i === 0) p.push(ball(1.2, 0x3e4f4a, { z: -1.5, sx: 0.85, sy: 0.7 }, 12), box(1.5, 0.12, 1.6, 0x141c1a, { y: -0.45, z: -1.7 }));
  if (i === 3) p.push(cone(1.6, 3.6, 0x8a3a24, { y: 3.4, z: 0.5, rx: 0.5, sx: 0.12 }, 6));
  if (i === 2) for (const k of [-1, 1]) p.push(cone(1, 3.4, 0x8a3a24, { x: k * 2.5, y: -1.2, z: 0.6, rz: k * 2.1, sz: 0.35 }, 6));
  if (i === 8) p.push(cone(2.6, 4.2, 0x9c4228, { y: 1.5, z: 2, rx: -2.4, sx: 0.1 }, 6), cone(2.4, 3.8, 0x9c4228, { y: -1.4, z: 1.9, rx: -0.8, sx: 0.1 }, 6));
  add(merge(p), fishMat, s); s.position.z = i * 2.5; fish.add(s); fishSegs.push(s);
}
for (const k of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffa030 })); e.position.set(k * 0.98, 0.4, -1.4); fishSegs[0].add(e); }

// --- Шумбагч онгоц ---
const sub = new THREE.Group(); scene.add(sub); sub.rotation.order = 'YXZ';
const subMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.25 });
const SHELL = 0xe8a11f, DARK = 0x39434a;
add(merge([
  part(new THREE.CapsuleGeometry(0.95, 2.6, 10, 22), SHELL, { rx: Math.PI / 2 }), cyl(0.5, 0.62, 0.9, SHELL, { y: 1.15, z: 0.1 }, 18), cyl(0.54, 0.54, 0.1, DARK, { y: 1.62, z: 0.1 }, 18), cyl(0.05, 0.05, 0.9, DARK, { x: 0.2, y: 2, z: 0.25 }), box(0.09, 0.09, 0.35, DARK, { x: 0.2, y: 2.45, z: 0.12 }),
  ...[-1.1, 0, 1.1].map(z => part(new THREE.TorusGeometry(0.96, 0.05, 8, 28), DARK, { z })), ...[-0.65, 0.15, 0.95].flatMap(z => [-1, 1].map(s => cyl(0.24, 0.24, 0.12, DARK, { x: s * 0.92, y: 0.2, z, rz: Math.PI / 2 }, 16))),
  box(2.9, 0.09, 0.7, SHELL, { z: 1.9 }), box(0.09, 2.3, 0.7, SHELL, { z: 1.95 }), cyl(0.62, 0.62, 0.35, DARK, { z: 2.55, rx: Math.PI / 2 }, 20), ...[-1, 1].map(s => cyl(0.13, 0.13, 3.3, DARK, { x: s * 0.62, y: -0.98, rx: Math.PI / 2 })),
]), subMat, sub);
add(merge([...[-0.65, 0.15, 0.95].flatMap(z => [-1, 1].map(s => cyl(0.17, 0.17, 0.05, 0xfff0b8, { x: s * 0.985, y: 0.2, z, rz: Math.PI / 2 }, 16))), ball(0.24, 0xfffbe0, { y: -0.15, z: -2.12 })]), new THREE.MeshBasicMaterial({ vertexColors: true }), sub);
const prop = add(merge([0, 1, 2, 3].map(i => box(0.2, 1, 0.05, 0xc9b27a, { x: Math.sin(i * Math.PI / 2) * 0.3, y: Math.cos(i * Math.PI / 2) * 0.3, rz: -i * Math.PI / 2 }))), subMat, sub); prop.position.z = 2.82;
const lamp = new THREE.SpotLight(0xffefc4, 900, 75, 0.42, 0.55, 1.7); lamp.position.set(0, -0.1, -2.2); lamp.target.position.set(0, -2.6, -20); sub.add(lamp, lamp.target);
const near = new THREE.PointLight(0xffe2a8, 14, 16); near.position.set(0, 1.8, 2.4); sub.add(near);
const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 8, 27, 32, 1, true).translate(0, -13.5, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  vertexShader: 'varying float d; varying vec3 n; varying vec3 e; void main(){ d=-position.y/27.; vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); e=normalize(-m.xyz); gl_Position=projectionMatrix*m; }',
  fragmentShader: 'varying float d; varying vec3 n; varying vec3 e; void main(){ float a=pow(1.-d,1.7)*pow(abs(dot(n,e)),1.4)*.34; gl_FragColor=vec4(1.,.9,.66,a); }' }));
beam.position.set(0, -0.15, -2.25); beam.rotation.x = Math.PI / 2 - 0.13; sub.add(beam);

const points = (n, size, color, opacity) => { const q = new THREE.BufferGeometry(), a = new THREE.BufferAttribute(new Float32Array(n * 3), 3); q.setAttribute('position', a); const m = new THREE.Points(q, new THREE.PointsMaterial({ map: softDot(), size, color, transparent: true, opacity, depthWrite: false })); m.frustumCulled = false; scene.add(m); return a; };
const snow = points(500, 0.13, 0xbff5ea, 0.55), snowSeed = Array.from({ length: 500 }, () => [Math.random() * 60, Math.random() * 40, Math.random() * 60]);
const bub = points(60, 0.3, 0xd8fffb, 0.7), bubs = Array.from({ length: 60 }, () => ({ p: V(0, -999, 0), life: 0 }));
const small = inst(merge([ball(0.3, 0xa9c4bc, { sz: 2, sx: 0.5 }, 8), cone(0.3, 0.5, 0x8fb0a6, { z: 0.8, rx: -Math.PI / 2, sx: 0.2 }, 5)]), 90, () => {});

// --- Дугуй сонар дэлгэц ---
const scope = Object.assign(document.createElement('canvas'), { width: 300, height: 300 });
scope.setAttribute('aria-hidden', 'true');
scope.style.cssText = 'position:fixed;left:14px;bottom:14px;width:clamp(104px,16vw,160px);z-index:2;pointer-events:none;border-radius:50%;border:4px solid #fff;background:#062430';
scope.dataset.for = 'play'; scope.hidden = true;
document.body.append(scope);
const sc = scope.getContext('2d'), blips = [];

function start() {
  Object.assign(S, { x: 0, z: 0, y: 12, yaw: 0, pitch: 0, roll: 0, v: 0, vy: 0, turn: 0, found: 0, bonus: 0, hull: 100, pings: 0, pingR: 999, pingT: 0, cool: 0, hurt: 0, t: 0, fishHeard: 0 });
  S.y = bed(0, 0) + 9;
  const p = PLACES.slice().sort(() => Math.random() - 0.5);
  relics.forEach((r, i) => { const [x, z] = p[i]; r.mesh.position.set(x, bed(x, z) + 0.2, z); r.mesh.visible = true; r.heard = 0; r.done = r.echo = false; r.halo.material.opacity = 0; });
  Object.assign(S, { fx: 60, fz: 70, fy: 16, fyaw: 0, hunt: 0, rest: 0 });
  sonar.uPower.value = 0; blips.length = 0;
}
function ping() {
  if (S.cool > 0 || g.mode !== 'play' || g.paused) return;
  S.cool = 2.2; S.pings++; S.pingR = 0;
  sonar.uPing.value.set(S.x, S.y, S.z); sonar.uPower.value = 1;
  for (const r of relics) r.echo = false;
  S.fishEcho = false;
  sound.tone(1250, 1180, 0.9, 0.3); sound.tone(625, 590, 1.3, 0.14, 'sine', 0.03);
}
function hurt(n, text) {
  if (S.hurt > 0) return;
  S.hull = Math.max(0, S.hull - n); S.hurt = 1.4; sound.crash(); g.toast(text);
  if (S.hull <= 0) g.finish('Онгоц эвдэрлээ');
}
function update(dt) {
  S.t += dt;
  const k = (...c) => (c.some(x => g.keys.has(x)) ? 1 : 0);
  const fwd = clamp(k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') + g.stick.y, -0.6, 1), turn = clamp(k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + g.stick.x, -1, 1), lift = k('Space', 'KeyE') - k('ShiftLeft', 'ShiftRight', 'KeyQ', 'KeyC');
  if (g.pressed.has('KeyF')) ping();
  const e = r => 1 - Math.exp(-dt * r);
  S.v += (fwd * 11 - S.v) * e(1.1); S.vy += (lift * 6 - S.vy) * e(1.5); S.turn += (turn * 0.95 - S.turn) * e(2.4);
  S.yaw -= S.turn * dt;
  S.x -= Math.sin(S.yaw) * S.v * dt; S.z -= Math.cos(S.yaw) * S.v * dt; S.y += S.vy * dt;
  S.cool = Math.max(0, S.cool - dt); S.hurt = Math.max(0, S.hurt - dt);
  const r = Math.hypot(S.x, S.z);
  if (r > EDGE) { S.x *= EDGE / r; S.z *= EDGE / r; }
  S.y = Math.min(TOP, S.y);
  const floor = bed(S.x, S.z) + 1.7;
  if (S.y < floor) { if (Math.abs(S.v) > 7) hurt(8, 'Ёроол шүргэлээ'); S.y = floor; S.vy = Math.max(0, S.vy); S.v *= 1 - dt * 1.4; }
  for (const [x, y, z, R] of solids) {
    const dx = S.x - x, dy = S.y - y, dz = S.z - z, d = Math.hypot(dx, dy, dz), m = R + 1.5;
    if (d < m && d > 0) { if (Math.abs(S.v) > 5) hurt(10, 'Мөргөлөө!'); S.x += dx / d * (m - d); S.y += dy / d * (m - d); S.z += dz / d * (m - d); S.v *= 0.5; }
  }
  if (S.pingR < PING_RANGE + 40) S.pingR += PING_SPEED * dt;
  const here = V(S.x, S.y, S.z);
  for (const q of relics) {
    if (q.done) continue;
    const d = q.mesh.position.distanceTo(here), pd = q.mesh.position.distanceTo(sonar.uPing.value);
    if (!q.echo && S.pingR > pd && S.pingR < PING_RANGE && sonar.uPower.value > 0.02) {
      q.echo = true; q.heard = 1;
      blips.push({ x: q.mesh.position.x, z: q.mesh.position.z, c: '#ffc24a', life: 6 });
      sound.tone(1900, 1850, 0.35, 0.2 * (1 - pd / PING_RANGE) + 0.05, 'sine');
    }
    if (d < 5) { q.done = true; q.mesh.visible = false; S.found++; sound.trick(); g.toast(`Эрдэнэ ${S.found}/${RELICS}`); if (S.found === RELICS) { S.bonus = Math.round(g.time) * 2 + S.hull; g.finish('Бүх эрдэнийг оллоо!'); return; } }
  }
  // Загас: дохио сонсвол тийш ирнэ, үгүй бол тойрч сэлнэ
  const f = V(S.fx, S.fy, S.fz), fd = f.distanceTo(here);
  if (!S.fishEcho && sonar.uPower.value > 0.02 && S.pingR > f.distanceTo(sonar.uPing.value) && S.pingR < 80) { S.fishEcho = true; if (!S.rest && fd < 60) S.hunt = 7; blips.push({ x: S.fx, z: S.fz, c: '#ff5a3a', life: 4, big: true }); sound.tone(95, 60, 1.6, 0.4, 'triangle'); if (fd < 60) g.toast('Ямар нэг юм ойртож байна...'); }
  S.hunt = Math.max(0, S.hunt - dt); S.rest = Math.max(0, S.rest - dt);
  const to = S.hunt ? here : V(Math.cos(S.t * 0.045) * 85, 17 + Math.sin(S.t * 0.1) * 5, Math.sin(S.t * 0.06) * 85), want = Math.atan2(-(to.x - S.fx), -(to.z - S.fz));
  let da = want - S.fyaw; da = Math.atan2(Math.sin(da), Math.cos(da));
  S.fyaw += clamp(da, -0.75 * dt, 0.75 * dt); S.fturn = da;
  const fv = S.hunt ? 7.4 : 5;
  S.fx -= Math.sin(S.fyaw) * fv * dt; S.fz -= Math.cos(S.fyaw) * fv * dt; S.fy += clamp(to.y - S.fy, -2.5 * dt, 2.5 * dt);
  S.fy = Math.max(S.fy, bed(S.fx, S.fz) + 5);
  if (fd < 5) { hurt(20, 'Аварга загас мөргөлөө!'); S.hunt = 0; S.rest = 25; S.v = -6; S.fyaw += 2; }
}
const eye = V(0, 0, 0), want = V(0, 0, 0), look = V(0, 0, 0);
function render(dt, time) {
  const title = ['title', 'loading', 'board'].includes(g.mode), k = r => 1 - Math.exp(-dt * r);
  wave.uTime.value = time;
  let { x, y, z, yaw } = S;
  if (title) { y += Math.sin(time * 0.6) * 0.5; S.pingR += PING_SPEED * dt; if (S.pingR > 150) { S.pingR = 0; sonar.uPing.value.set(x, y, z); sonar.uPower.value = 1; } }
  sonar.uR.value = S.pingR;
  sonar.uPower.value *= Math.exp(-dt * (S.pingR > 40 ? 0.42 : 0.12));
  sub.position.set(x, y + Math.sin(time * 1.3) * 0.08, z);
  S.pitch += (clamp(S.vy * 0.05, -0.3, 0.3) - S.pitch) * k(3); S.roll += (S.turn * 0.24 - S.roll) * k(3);
  sub.rotation.set(S.pitch, yaw, -S.roll);
  prop.rotation.z += dt * (3 + S.v * 2);
  for (const r of relics) { r.mesh.rotation.y += dt * 0.3; r.heard = Math.max(0, r.heard - dt * 0.16); r.halo.material.opacity = r.heard * (0.55 + Math.sin(time * 5) * 0.2); }
  fish.position.set(S.fx, S.fy, S.fz); fish.rotation.y = S.fyaw;
  fishSegs.forEach((s, i) => { s.position.x = Math.sin(time * 2.6 - i * 0.55) * i * 0.2; s.rotation.y = Math.cos(time * 2.6 - i * 0.55) * 0.14; });

  if (title) { const a = 0.9 + Math.sin(time * 0.12) * 0.25; want.set(x + Math.sin(a) * 9, y + 1.6, z - Math.cos(a) * 7); if (eye.distanceTo(want) > 30) eye.copy(want); eye.lerp(want, k(3)); look.set(x, y, z - 1.5); } else {
    const b = camera.aspect < 0.8 ? 11.5 : 9.2;
    want.set(x + Math.sin(yaw) * b, y + 3.1, z + Math.cos(yaw) * b);
    want.y = Math.max(want.y, bed(want.x, want.z) + 1);
    if (eye.distanceTo(want) > 30) eye.copy(want);
    eye.lerp(want, k(4)); look.lerp(V(x - Math.sin(yaw) * 9, y + 0.4, z - Math.cos(yaw) * 9), k(9));
  }
  camera.position.copy(eye);
  if (S.hurt > 1 && !g.calm) camera.position.x += (Math.random() - 0.5) * 0.4;
  camera.lookAt(look);
  const mod = (a, n) => ((a % n) + n) % n;
  snowSeed.forEach(([a, b, c], i) => snow.setXYZ(i, eye.x - 30 + mod(a - eye.x + Math.sin(time * 0.3 + i), 60), eye.y - 20 + mod(b - eye.y - time * 0.35, 40), eye.z - 30 + mod(c - eye.z, 60))); snow.needsUpdate = true;
  bubs.forEach((b, i) => { b.life -= dt; if (b.life <= 0 && Math.random() < dt * (0.4 + Math.abs(S.v) * 0.2)) { b.life = 1.5 + Math.random() * 2; b.p.set((Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.7, 3).applyEuler(sub.rotation).add(sub.position); } if (b.life > 0) { b.p.y += dt * 2.2; b.p.x += Math.sin(time * 6 + i) * dt * 0.5; bub.setXYZ(i, b.p.x, b.p.y, b.p.z); } else bub.setXYZ(i, 0, -999, 0); }); bub.needsUpdate = true;
  const o = new THREE.Object3D();
  for (let i = 0; i < 90; i++) { const s = i % 6, a = time * (0.16 + s * 0.02) + s * 2 + (i % 15) * 0.09, R = 26 + s * 14; o.position.set(Math.cos(a) * R + Math.sin(i * 5) * 2, 9 + s * 3 + Math.sin(i * 3 + time) * 1.4, Math.sin(a) * R + Math.cos(i * 7) * 2); o.rotation.y = -a + Math.PI + Math.sin(time * 8 + i) * 0.2; o.updateMatrix(); small.setMatrixAt(i, o.matrix); } small.instanceMatrix.needsUpdate = true;
  drawScope(dt);
}
function drawScope(dt) {
  if (g.mode !== 'play') return;
  const R = 142, sc2 = R / PING_RANGE;
  sc.setTransform(1, 0, 0, 1, 150, 150); sc.clearRect(-150, -150, 300, 300);
  sc.strokeStyle = 'rgba(70,220,200,.4)'; sc.lineWidth = 2;
  for (const r of [0.33, 0.66, 1]) { sc.beginPath(); sc.arc(0, 0, R * r, 0, 7); sc.stroke(); }
  if (S.pingR < PING_RANGE) { sc.strokeStyle = `rgba(110,255,230,${1 - S.pingR / PING_RANGE})`; sc.lineWidth = 6; sc.beginPath(); sc.arc(0, 0, S.pingR * sc2, 0, 7); sc.stroke(); }
  const c = Math.cos(S.yaw), s = Math.sin(S.yaw);
  for (let i = blips.length; i--;) { const b = blips[i]; b.life -= dt; if (b.life <= 0) { blips.splice(i, 1); continue; } const dx = b.x - S.x, dz = b.z - S.z, X = (dx * c - dz * s) * sc2, Y = (dx * s + dz * c) * sc2, l = Math.max(1, Math.hypot(X, Y) / (R - 12)); sc.globalAlpha = Math.min(1, b.life / 2); sc.fillStyle = b.c; sc.beginPath(); sc.arc(X / l, Y / l, b.big ? 15 : 9, 0, 7); sc.fill(); sc.globalAlpha = 1; }
  sc.fillStyle = '#fff'; sc.beginPath(); sc.moveTo(0, -13); sc.lineTo(9, 10); sc.lineTo(-9, 10); sc.fill();
}
g.run();
