import { createGame } from '../shared/engine.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { merge, box, cyl, ball, cone, part, canvasTexture } from '../shared/geo.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const S = {};
// Байршил нь бодит газрын зураг биш, төвийн уур амьсгалыг санагдуулсан зохиомж
const SIGHTS = [
  ['Сүхбаатарын хөшөө', 0, 12, 11], ['Төрийн ордон', 0, -62, 13], ['Дуурийн театр', 88, -12, 13], ['Соёлын ордон', 88, -58, 13],
  ['Хөрөнгийн бирж', -88, -8, 13], ['Хөх тэнгэр цамхаг', 58, 122, 14], ['Чойжин ламын сүм', -40, 128, 14], ['Гэр буудал', -126, 124, 14],
];

const g = createGame({
  id: 'ulaanbaatar', title: 'Улаанбаатар алхалт', board: false, countdown: false,
  lead: 'Нар жаргах үеэр хотын төвөөр чөлөөтэй алхаж, 8 газрыг олж үзээрэй.',
  moves: [['W A S D', 'алхах'], ['Shift', 'гүйх'], ['Хулганаар чирэх', 'эргэн тойрноо харах'], ['Алтан цагираг', 'үзэх газрын тэмдэг']],
  note: 'Утсаар: дэлгэцийн зүүн талд хуруугаа тавьж алхаж, баруун талыг чирж эргэн тойрноо харна. Байршил нь бодит хотыг санагдуулсан зохиомж.',
  stick: true, buttons: [['ShiftLeft', 'Гүйх']],
  start, update, render, go: () => g.toast('Хотоор тавтай аялаарай'),
  score: () => `${S.seen.size}/${SIGHTS.length}`, sub: hint, stats: () => [],
});
const { scene, camera, sound, renderer } = g;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;

// --- Нар жаргах тэнгэр ---
const HAZE = 0xf2b08c, SUN = V(-0.86, 0.2, 0.42).normalize();
scene.fog = new THREE.Fog(HAZE, 130, 900);
const skyU = { t: { value: 0 }, sun: { value: SUN } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1700, 40, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: 'varying vec3 v; void main(){ v=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec3 v; uniform float t; uniform vec3 sun;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+7.; a*=.5; } return s; }
void main(){ vec3 d=normalize(v); float y=max(d.y,0.); float s=max(dot(d,sun),0.);
 vec3 c=mix(vec3(.96,.56,.36),vec3(.78,.42,.50),smoothstep(0.,.22,y)); c=mix(c,vec3(.25,.28,.52),smoothstep(.12,.75,y));
 c+=vec3(1.,.55,.2)*pow(s,7.)*.55+vec3(1.,.8,.5)*pow(s,60.)*.6+vec3(1.,.9,.7)*smoothstep(.9988,.9994,s)*2.;
 vec2 q=d.xz/(d.y+.16)*1.25; float k=smoothstep(.48,.78,fb(q+t*.006)); vec3 cl=mix(vec3(.52,.34,.48),vec3(1.,.66,.48),clamp(fb(q*1.7+3.)*.9+s*.55,0.,1.));
 c=mix(c,cl,k*.8*smoothstep(.02,.2,d.y)); gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` }));
scene.add(sky);
scene.add(new THREE.HemisphereLight(0xc9b4e6, 0x9a6a58, 1.35));
const sun = new THREE.DirectionalLight(0xffb270, 3.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -85, right: 85, top: 70, bottom: -70, near: 1, far: 420 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.12;
scene.add(sun, sun.target);

const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
const add = (geo, m = mat, cast = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = cast; o.receiveShadow = true; scene.add(o); return o; };

// --- Газар ---
{
  const tile = (base, line, n) => { const t = canvasTexture(256, 256, (c, w) => { c.fillStyle = base; c.fillRect(0, 0, w, w); const s = w / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * 0.09})`; c.fillRect(i * s, j * s, s, s); } c.strokeStyle = line; c.lineWidth = 2; for (let i = 0; i <= n; i++) { c.beginPath(); c.moveTo(i * s, 0); c.lineTo(i * s, w); c.moveTo(0, i * s); c.lineTo(w, i * s); c.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  const slab = (w, d, x, z, y, color, tex, rep) => { if (tex) { tex = tex.clone(); tex.repeat.set(w / rep, d / rep); } const o = add(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color, map: tex ?? null, roughness: 0.95 }), false); o.position.set(x, y, z); };
  slab(2400, 2400, 0, 0, -0.1, 0x8d8372);
  const pave = tile('#b9afa6', 'rgba(70,55,55,.35)', 8), granite = tile('#cfc4b8', 'rgba(90,70,65,.4)', 4);
  slab(420, 420, 0, 30, -0.03, 0xb3a89f, pave, 8);
  slab(124, 144, 0, 0, 0.02, 0xffffff, granite, 10);
  const road = 0x4c484f;
  slab(520, 22, 0, 86, 0.03, road);
  for (const x of [-72, 72]) slab(14, 420, x, 30, 0.035, road);
  const m = [];
  const dash = (x, z, w, d) => m.push(box(w, 0.02, d, 0xf3e6d0, { x, y: 0.055, z }));
  for (let x = -255; x < 255; x += 8) if (Math.abs(Math.abs(x) - 72) > 10) { dash(x, 80.8, 3.4, 0.18); dash(x, 91.2, 3.4, 0.18); dash(x, 85.85, 8, 0.12); dash(x, 86.15, 8, 0.12); }
  for (const cx of [-72, 72]) for (let z = -170; z < 235; z += 8) if (Math.abs(z - 86) > 14) dash(cx, z, 0.18, 3.4);
  // Явган хүний гарц
  for (const cx of [-72, 72]) { for (let i = 0; i < 9; i++) { dash(cx - 6 + i * 1.5, 71, 0.8, 4); dash(cx - 6 + i * 1.5, 101, 0.8, 4); } for (let i = 0; i < 14; i++) { dash(cx - 11, 76.2 + i * 1.5, 4, 0.8); dash(cx + 11, 76.2 + i * 1.5, 4, 0.8); } }
  for (let i = 0; i < 14; i++) dash(0, 76.2 + i * 1.5, 5, 0.8);
  add(merge(m), mat, false);
}

// --- Барилга ---
const winTex = (lit) => canvasTexture(256, 256, c => {
  c.fillStyle = lit ? '#000' : '#fff'; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const on = [1, 6, 7, 12].includes(i * 4 + j), x = i * 64 + 15, y = j * 64 + 12;
    if (lit) { if (on) { c.fillStyle = i % 2 ? '#ffc877' : '#ffdc9a'; c.fillRect(x, y, 34, 38); } } else { c.fillStyle = '#d9cfc8'; c.fillRect(x - 4, y - 4, 42, 48); c.fillStyle = on ? '#e8b878' : ['#5b6784', '#6e7590', '#4d5a78'][(i + j) % 3]; c.fillRect(x, y, 34, 38); c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(x + 16, y, 2, 38); }
  }
});
const a1 = winTex(false), a2 = winTex(true); for (const t of [a1, a2]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
const facadeMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: a1, emissiveMap: a2, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.8 });
const facades = [], solid = [], blocks = [];
const block = (x, z, w, d) => blocks.push([x, z, w / 2 + 0.45, d / 2 + 0.45]);
/** Цонхтой хайрцаг барилга: x,z төв; 3.4м өндөр давхар. */
function building(x, z, w, h, d, color, { y = 0, roof = 0x6d5a58, collide = true, ledge = true } = {}) {
  const q = new THREE.BoxGeometry(w, h, d), uv = q.attributes.uv, n = q.attributes.normal, c = new THREE.Color(color), a = new Float32Array(uv.count * 3);
  const f = Math.round(h / 3.4), off = Math.floor(rnd() * 4) / 4;
  for (let i = 0; i < uv.count; i++) {
    const len = Math.abs(n.getX(i)) > 0.5 ? d : w;
    if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, 0.01, 0.01); else uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(len / 3.3)) / 4 + off, uv.getY(i) * f / 4 + off);
    c.toArray(a, i * 3);
  }
  q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.translate(x, y + h / 2, z);
  facades.push(q.toNonIndexed());
  if (ledge) solid.push(box(w + 0.8, 0.6, d + 0.8, roof, { x, y: y + h + 0.3, z }), box(w + 0.5, 0.5, d + 0.5, 0x8a7a74, { x, y: y + 0.25, z }));
  if (collide) block(x, z, w, d);
}
const col = (x, z, h, y = 0, r = 0.7, c = 0xf6ece0) => solid.push(cyl(r * 0.88, r, h, c, { x, y: y + h / 2, z }, 14), box(r * 2.6, 0.4, r * 2.6, c, { x, y: y + h, z }), box(r * 2.6, 0.4, r * 2.6, c, { x, y: y + 0.2, z }));
const steps = (x, z, w, d, n, dir = [0, 1], c = 0xcdbfb2) => { for (let i = 0; i < n; i++) solid.push(box(w + (dir[0] ? 0 : 0), 0.22 * (n - i), d, c, { x: x + dir[0] * i * 0.55, y: 0.11 * (n - i), z: z + dir[1] * i * 0.55 })); };
{ // Төрийн ордон
  building(0, -98, 132, 21, 26, 0xf2e6d8, { roof: 0xe0d2c4 });
  building(-50, -91, 24, 24, 18, 0xf7ecdf, { roof: 0xe0d2c4 }); building(50, -91, 24, 24, 18, 0xf7ecdf, { roof: 0xe0d2c4 });
  for (let i = 0; i < 18; i++) { const x = -34 + i * 4; if (Math.abs(x) > 8) col(x, -80.5, 19, 1.2, 0.75); }
  solid.push(box(76, 2.4, 9, 0xeadccc, { y: 21.6, z: -81.5 }), box(76, 1.2, 9, 0xd6c6b6, { y: 0.6, z: -81.5 }));
  block(0, -83, 76, 12);
  steps(0, -76.6, 76, 1.2, 5);
  // Төв тагт, их хааны сууж буй хөшөө
  solid.push(box(17, 3.4, 10, 0xe2d2c0, { y: 23, z: -80 }), part(new THREE.CylinderGeometry(9.5, 10, 2.2, 32, 1, false, 0, Math.PI * 2), 0x5f7f74, { y: 25.8, z: -84 }), part(new THREE.SphereGeometry(8, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), 0x6c8f82, { y: 26.8, z: -84, sy: 0.7 }));
  const B = 0x6a5236; solid.push(box(8.4, 2.4, 5, 0xbdaea0, { y: 2.2, z: -77.5 }), box(5.4, 5.6, 1.6, B, { y: 6, z: -78.9 }), cyl(1.3, 2.3, 4, B, { y: 6.6, z: -77.4 }), box(4, 1.6, 2.8, B, { y: 4.4, z: -76.6 }), ball(0.95, B, { y: 9.5, z: -77.3 }), cyl(1.15, 0.95, 0.7, B, { y: 10.2, z: -77.3 }), ...[-1, 1].flatMap(s => [cyl(0.5, 0.62, 2.8, B, { x: s * 1.9, y: 6.4, z: -76.4, rx: 1.1 }), box(0.9, 5, 4, B, { x: s * 2.7, y: 5, z: -77.2 })]));
}
{ // Дуурийн театр
  building(107, -12, 22, 13, 34, 0xeb9a8c, { roof: 0xf6e6d8 }); building(112, -12, 16, 18, 20, 0xe58f82, { roof: 0xf6e6d8, collide: false });
  for (let i = 0; i < 6; i++) col(93.5, -22 + i * 4, 10.5, 0.8, 0.6, 0xfff4e6);
  solid.push(box(5, 0.8, 25, 0xf0dccb, { x: 94, y: 0.4, z: -12 }), box(5, 1.6, 25, 0xfff4e6, { x: 94, y: 12.4, z: -12 }), part((() => { const s = new THREE.Shape(); s.moveTo(-12.5, 0); s.lineTo(12.5, 0); s.lineTo(0, 4.6); return new THREE.ExtrudeGeometry(s, { depth: 5, bevelEnabled: false }); })(), 0xf3a596, { x: 91.5, y: 13.2, z: -12, ry: Math.PI / 2 }));
  block(94, -12, 5, 25);
  // Соёлын ордон
  building(110, -62, 28, 15, 38, 0xf0e2d2, { roof: 0xc9b6a6 }); building(118, -62, 14, 26, 18, 0xe6d6c6, { collide: false });
  for (let i = 0; i < 10; i++) solid.push(box(1.4, 14, 0.8, 0xfaf0e2, { x: 95, y: 7, z: -79 + i * 3.8 }));
  // Хөрөнгийн бирж
  building(-107, -8, 22, 12, 34, 0xf0b89a, { roof: 0xfaeadb }); for (let i = 0; i < 6; i++) col(-93.6, -18 + i * 4, 9.4, 0.8, 0.55, 0xfff4e6); solid.push(box(4.6, 1.4, 24, 0xfff4e6, { x: -94, y: 11, z: -8 }), box(4.6, 0.8, 24, 0xf0dccb, { x: -94, y: 0.4, z: -8 })); block(-94, -8, 4.6, 24);
  building(-108, -56, 24, 19, 36, 0xe6c79c); building(-110, 42, 26, 27, 34, 0xd8dbe4); building(-108, 42, 16, 38, 18, 0xc3cbe0, { collide: false });
  // Өндөр шилэн оффис
  building(110, 40, 28, 13, 38, 0xcfd2dc); 
}
const glass = new THREE.MeshStandardMaterial({ color: 0x3f7fc0, roughness: 0.12, metalness: 0.75, emissive: 0x2a3f78, emissiveIntensity: 0.55, map: (() => { const t = canvasTexture(128, 256, c => { c.fillStyle = '#fff'; c.fillRect(0, 0, 128, 256); c.fillStyle = 'rgba(20,40,80,.55)'; for (let i = 0; i < 8; i++) c.fillRect(0, i * 32, 128, 4); for (let i = 0; i < 4; i++) c.fillRect(i * 32, 0, 2, 256); for (let i = 0; i < 9; i++) { c.fillStyle = 'rgba(255,214,150,.8)'; c.fillRect((i * 5 % 4) * 32 + 3, (i * 3 % 8) * 32 + 6, 28, 25); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })() });
{ // Далбаа мэт муруй цамхаг
  const s = new THREE.Shape(); s.moveTo(-17, 0); s.lineTo(15, 0); s.bezierCurveTo(21, 34, 17, 76, -7, 104); s.bezierCurveTo(-4, 66, -9, 30, -17, 0);
  const q = new THREE.ExtrudeGeometry(s, { depth: 15, bevelEnabled: false, curveSegments: 30 }); const uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 14, uv.getY(i) / 28);
  const t = add(q, glass); t.position.set(66, 4, 138); building(66, 146, 46, 5, 28, 0xbfd0e6, { roof: 0x8fa4c4 }); block(66, 146, 46, 28);
  const tw = new THREE.BoxGeometry(22, 76, 24), u2 = tw.attributes.uv; for (let i = 0; i < u2.count; i++) u2.setXY(i, u2.getX(i) * 1.6, u2.getY(i) * 2.8);
  const m = glass.clone(); m.color.set(0x8f86b0); const o = add(tw, m); o.position.set(111, 51, 42); solid.push(box(10, 10, 12, 0x6c6a88, { x: 111, y: 94, z: 42 }), cyl(0.2, 0.3, 16, 0xd8d0d8, { x: 111, y: 106, z: 42 }));
}
{ // Чойжин ламын сүм
  const roof = (x, y, z, w, d, h, c = 0x2f7a5c) => { solid.push(part(new THREE.CylinderGeometry(0.42, 0.74, 1, 4, 1).rotateY(Math.PI / 4), c, { x, y: y + h / 2, z, sx: w, sy: h, sz: d }), box(w * 1.06, 0.3, d * 1.06, 0xd9a03a, { x, y: y - 0.05, z }), ...[-1, 1].flatMap(i => [-1, 1].map(j => cone(0.35, 1.8, 0xd9a03a, { x: x + i * w * 0.53, y: y + 0.6, z: z + j * d * 0.53, rz: -i * 0.7, rx: j * 0.7 }, 6)))); };
  const X = -40, Z = 158;
  solid.push(box(18, 1, 15, 0xb9aa9c, { x: X, y: 0.5, z: Z }), box(14, 6, 11, 0xa83226, { x: X, y: 4, z: Z }), box(9.5, 4.6, 7.5, 0xb83a2a, { x: X, y: 11.4, z: Z }));
  roof(X, 7.2, Z, 19, 16, 2.4); roof(X, 13.8, Z, 13, 11, 4); solid.push(ball(0.7, 0xf2c04a, { x: X, y: 18.4, z: Z }), cone(0.4, 1.6, 0xf2c04a, { x: X, y: 19.4, z: Z }), box(3, 3.8, 0.3, 0x5a1a14, { x: X, y: 2.9, z: Z - 5.6 }));
  for (let i = 0; i < 6; i++) solid.push(cyl(0.32, 0.32, 6, 0xd1402e, { x: X - 7.5 + i * 3, y: 4, z: Z - 7 }), box(2.6, 0.7, 0.4, i % 2 ? 0x2f6fc0 : 0x2f8a5c, { x: X - 6 + i * 3 - (i > 4 ? 3 : 0), y: 6.6, z: Z - 7 }));
  for (const s of [-1, 1]) { solid.push(box(7, 4.4, 6, 0xa83226, { x: X + s * 19, y: 2.2, z: Z - 6 })); roof(X + s * 19, 4.4, Z - 6, 9.6, 8.6, 2.8); block(X + s * 19, Z - 6, 7, 6); }
  block(X, Z, 18, 15);
  // Хаалга
  solid.push(...[-6, -2.2, 2.2, 6].map(x => cyl(0.35, 0.4, 6, 0xc23a28, { x: X + x, y: 3, z: Z - 24 }))); roof(X, 6, Z - 24, 16, 4, 2.4);
  for (const x of [-6, -2.2, 2.2, 6]) block(X + x, Z - 24, 0.8, 0.8);
}
// Орон сууц, оффис: гудамжны цаадах хэсэг
const PALE = [0xe9c9a0, 0xe8b79a, 0xd9c6b8, 0xc9cfe0, 0xf0ddc2, 0xd8a792, 0xbfc6bd, 0xe6d3a8];
const taken = (x, z, r) => blocks.some(b => Math.abs(b[0] - x) < b[2] + r && Math.abs(b[1] - z) < b[3] + r);
for (let gx = -6; gx <= 6; gx++) for (let gz = -5; gz <= 7; gz++) {
  const x = gx * 38 + (rnd() - 0.5) * 6, z = gz * 38 + (rnd() - 0.5) * 6;
  if (Math.abs(x) < 100 && z > -78 && z < 76) continue;
  if (Math.abs(z - 86) < 32 || Math.abs(Math.abs(x) - 72) < 24 || (x > -160 && x < -92 && z > 92 && z < 150)) continue;
  if (Math.abs(x) < 72 && z > 90 && z < 176) continue;
  if (taken(x, z, 13)) continue;
  const far = Math.max(Math.abs(x), Math.abs(z)), tall = rnd() < 0.3 ? 34 + rnd() * 30 : 14 + rnd() * 14, w = 20 + rnd() * 10;
  building(x, z, w, Math.round((far > 150 ? tall * 1.15 : tall) / 3.4) * 3.4, 14 + rnd() * 9, PALE[Math.floor(rnd() * 8)], { roof: [0x8a5a4c, 0x7a6a68, 0x96705c][Math.floor(rnd() * 3)] });
}
for (const [x, w, h, c] of [[-22, 26, 17, 0xe8c79a], [8, 24, 20.4, 0xe3a78e]]) building(x, 172 + (x > 0 ? 6 : 10), w, h, 13, c);
{ // Гэр буудал
  const put = (x, z, a) => { const c = Math.cos(a), s = Math.sin(a); solid.push(cyl(3.4, 3.4, 2.1, 0xf8efe2, { x, y: 1.05, z }, 26), cyl(3.45, 3.45, 0.2, 0x2c6fc4, { x, y: 1.75, z }, 26), cyl(0.7, 3.6, 1.5, 0xfffaf0, { x, y: 2.85, z }, 26), cyl(0.7, 0.7, 0.2, 0xe06a1c, { x, y: 3.6, z }, 16), cyl(0.13, 0.13, 1.7, 0x3b414b, { x, y: 4.2, z }), box(1.2, 1.7, 0.3, 0xe06a1c, { x: x + s * 3.3, y: 0.95, z: z + c * 3.3, ry: a })); block(x, z, 6.4, 6.4); };
  put(-136, 116, 1.2); put(-122, 138, 2.6); put(-142, 136, 1.9);
  for (let i = 0; i < 22; i++) if (i % 11 !== 5) solid.push(box(3, 1.1, 0.12, 0xb98254, { x: -152 + (i % 11) * 3.6, y: 0.6, z: i < 11 ? 106 : 148 }));
}
{ // Сүхбаатарын хөшөө
  const st = 0xcbb79f, br = 0x7a5e42;
  solid.push(box(15, 0.5, 19, 0xd8cabb, { y: 0.25 }), box(11, 0.6, 15, 0xc4b4a4, { y: 0.8 }), box(5.2, 7, 9, st, { y: 4.6 }), box(6, 0.7, 9.8, 0xe2d2be, { y: 8.4 }), box(6, 0.8, 9.8, 0xb8a48e, { y: 1.5 }));
  const y = 8.7, H = (geo) => solid.push(geo);
  H(ball(1.05, br, { y: y + 3.3, z: 0, sz: 2.1, sx: 0.85 }, 18)); H(ball(1, br, { y: y + 3.6, z: 1.6, sx: 0.85 })); H(ball(1.02, br, { y: y + 3.35, z: -1.7, sx: 0.9 }));
  H(cyl(0.42, 0.85, 2.5, br, { y: y + 4.9, z: 2.3, rx: 0.55 })); H(cyl(0.3, 0.46, 1.5, br, { y: y + 5.75, z: 3.35, rx: 1.9 })); H(cone(0.16, 0.5, br, { x: 0.2, y: y + 6.5, z: 2.75 })); H(cone(0.16, 0.5, br, { x: -0.2, y: y + 6.5, z: 2.75 }));
  for (const [x, z, a] of [[-0.45, -1.8, 0.1], [0.45, -1.9, -0.2], [-0.45, 1.6, 0]]) H(cyl(0.34, 0.2, 2.8, br, { x, y: y + 1.35, z, rx: a }));
  H(cyl(0.32, 0.26, 1.4, br, { x: 0.45, y: y + 2.7, z: 2.3, rx: 1.15 })); H(cyl(0.24, 0.2, 1.3, br, { x: 0.45, y: y + 1.9, z: 2.95 })); H(cyl(0.16, 0.42, 2.4, br, { y: y + 2.6, z: -2.9, rx: -0.4 }));
  H(cyl(0.5, 0.72, 1.9, br, { y: y + 5.1, z: -0.3 })); H(ball(0.42, br, { y: y + 6.5, z: -0.3 })); H(cone(0.5, 0.7, br, { y: y + 7, z: -0.3 }, 14)); H(cyl(0.16, 0.2, 2.1, br, { x: 0.8, y: y + 6.6, z: 0.3, rz: -0.35, rx: 0.3 })); H(cyl(0.17, 0.2, 1.5, br, { x: -0.6, y: y + 5, z: 0.4, rx: 1 }));
  for (const s of [-1, 1]) H(cyl(0.3, 0.24, 1.9, br, { x: s * 0.95, y: y + 3.4, z: 0.1, rz: s * 0.25 }));
  for (let i = 0; i < 4; i++) solid.push(...[-1, 1].map(s => ball(0.45, 0xb8a48e, { x: s * 8.4, y: 0.6, z: -8 + i * 5.3 })));
  block(0, 0, 11, 15);
}
// Гэрлийн шон, мод, сандал
const lampHeads = [];
const lampPost = (x, z) => { solid.push(cyl(0.09, 0.14, 6.4, 0x3d4652, { x, y: 3.2, z }, 8), box(1.6, 0.09, 0.09, 0x3d4652, { x, y: 6.3, z })); for (const s of [-1, 1]) lampHeads.push(ball(0.3, 0xffe2a8, { x: x + s * 0.8, y: 6.05, z }, 10)); };
for (let i = 0; i < 7; i++) for (const s of [-1, 1]) lampPost(s * 57, -60 + i * 20);
for (let x = -240; x <= 240; x += 24) if (Math.abs(Math.abs(x) - 72) > 14) { lampPost(x, 73.4); lampPost(x, 98.8); }
add(merge(lampHeads), new THREE.MeshBasicMaterial({ color: 0xffdf9e }), false);
for (let i = 0; i < 6; i++) for (const s of [-1, 1]) solid.push(box(0.7, 0.12, 2.6, 0x9a6238, { x: s * 52, y: 0.55, z: -46 + i * 18 }), box(0.12, 0.6, 2.6, 0x9a6238, { x: s * 52.4, y: 0.95, z: -46 + i * 18 }), box(0.6, 0.5, 0.15, 0x3d4652, { x: s * 52, y: 0.27, z: -47 + i * 18 }), box(0.6, 0.5, 0.15, 0x3d4652, { x: s * 52, y: 0.27, z: -45 + i * 18 }));
const flagpoles = [-24, -12, 12, 24].map(x => { solid.push(cyl(0.09, 0.13, 13, 0xe8e0d8, { x, y: 6.5, z: -56 })); block(x, -56, 0.3, 0.3); const f = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.9, 12, 3).translate(1.8, 0, 0), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, map: canvasTexture(96, 48, c => { c.fillStyle = '#c4272e'; c.fillRect(0, 0, 96, 48); c.fillStyle = '#1f5fb8'; c.fillRect(32, 0, 32, 48); c.fillStyle = '#ffd23c'; c.fillRect(8, 22, 4, 18); c.fillRect(20, 22, 4, 18); c.beginPath(); c.arc(16, 28, 4, 0, 7); c.fill(); c.beginPath(); c.arc(16, 12, 4, 0, 7); c.fill(); }) })); f.position.set(x, 11.8, -56); f.castShadow = true; scene.add(f); return f; });
{
  const o = new THREE.Object3D(), pts = [];
  for (let i = 0; i < 16; i++) for (const s of [-1, 1]) pts.push([s * 62.5, -66 + i * 8.6]);
  for (let x = -250; x < 250; x += 10) if (Math.abs(Math.abs(x) - 72) > 13 && Math.abs(x) > 8) pts.push([x + 4, 102.5], [x, 71.5]);
  for (let i = 0; i < 130; i++) { const x = (rnd() - 0.5) * 460, z = -150 + rnd() * 390; if (!taken(x, z, 2) && !(Math.abs(x) < 66 && Math.abs(z) < 76) && Math.abs(z - 86) > 15 && Math.abs(Math.abs(x) - 72) > 10) pts.push([x, z]); }
  const tree = merge([cyl(0.16, 0.26, 2.6, 0x6a4a3a, { y: 1.3 }, 7), ball(1.7, 0xc98a2e, { y: 4, sy: 1.15 }, 9), ball(1.2, 0xdba23c, { x: 0.8, y: 4.9, z: 0.3 }, 8), ball(1.15, 0xb8742a, { x: -0.8, y: 4.5, z: -0.4 }, 8)]);
  const im = new THREE.InstancedMesh(tree, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }), pts.length);
  pts.forEach(([x, z], i) => { const s = 0.75 + rnd() * 0.55; o.position.set(x, 0, z); o.scale.setScalar(s); o.rotation.y = rnd() * 6; o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, new THREE.Color().setHSL(0.08 + rnd() * 0.12, 0.35, 0.72 + rnd() * 0.2)); });
  im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add(im);
}
add(mergeGeometries(facades), facadeMat); add(merge(solid));
{ // Богд уул, гэр хорооллын толгод
  const q = new THREE.PlaneGeometry(2600, 2600, 110, 110).rotateX(-Math.PI / 2), p = q.attributes.position, c = [], k = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z - 30), a = clamp((r - 330) / 480, 0, 1), south = clamp(z / 700, 0, 1);
    const y = a * a * (3 - 2 * a) * (90 + south * 210 + 45 * Math.sin(x * 0.009 + 1) + 32 * Math.sin(x * 0.021 + z * 0.013) + 14 * Math.sin(x * 0.05) * Math.sin(z * 0.046)) - 1.5;
    p.setY(i, y); k.set(0xb08a66).lerp(new THREE.Color(0x4d5a4c), clamp(south * 1.5 * a, 0, 0.9)); if (y > 225) k.lerp(new THREE.Color(0xf6dcd2), clamp((y - 225) / 50, 0, 1)); k.toArray(c, i * 3);
  }
  q.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); q.computeVertexNormals();
  add(q, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }), false);
  const hy = (x, z) => { const ix = clamp(Math.round((x + 1300) / 2600 * 110), 0, 110), iz = clamp(Math.round((z + 1300) / 2600 * 110), 0, 110); return p.getY(iz * 111 + ix); };
  const im = new THREE.InstancedMesh(merge([cyl(3, 3, 2, 0xf4e8dc, { y: 1 }, 10), cyl(0.5, 3.2, 1.5, 0xffffff, { y: 2.7 }, 10), box(6, 3, 5, 0xd8b49a, { x: 9, y: 1.5 }), cone(5, 2.6, 0xb0483a, { x: 9, y: 4.2, ry: 0.78, sz: 0.85 }, 4)]), mat, 380), o = new THREE.Object3D();
  for (let i = 0; i < 380; i++) { const x = (rnd() - 0.5) * 1300, z = -390 - rnd() * 300; o.position.set(x, hy(x, z) + 1, z); o.rotation.y = rnd() * 6; o.scale.setScalar(1 + rnd() * 0.6); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }
  im.frustumCulled = false; scene.add(im);
}

// --- Үзэх газрын тэмдэг ---
const ringMat = () => new THREE.MeshBasicMaterial({ color: 0xffc83a, transparent: true, opacity: 0.95 });
const marks = SIGHTS.map(([, x, z]) => { const m = new THREE.Group(), r = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.16, 10, 40), ringMat()), b = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 26, 24, 1, true).translate(0, 13, 0), new THREE.MeshBasicMaterial({ color: 0xffc83a, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false })); m.add(r, b); m.position.set(x, 0, z); scene.add(m); return { m, r, b }; });

// --- Машин ---
const LIGHT_CYCLE = 22;
const carGeo = merge([box(1.8, 0.62, 4.3, 0xffffff, { y: 0.72 }), box(1.6, 0.56, 2.3, 0x2a3040, { y: 1.28, z: 0.15 }), box(1.5, 0.08, 1.9, 0xffffff, { y: 1.58, z: 0.15 }), ...[-1.35, 1.35].flatMap(z => [-0.85, 0.85].map(x => cyl(0.34, 0.34, 0.24, 0x16181e, { x, y: 0.34, z, rz: Math.PI / 2 }, 12)))]);
const busGeo = merge([box(2.5, 2.4, 10.5, 0xffffff, { y: 1.75 }), box(2.54, 0.95, 9.7, 0x2a3040, { y: 2.15 }), box(2.3, 0.2, 10, 0xe8e8e8, { y: 3.05 }), ...[-3.4, 3.2].flatMap(z => [-1.15, 1.15].map(x => cyl(0.5, 0.5, 0.3, 0x16181e, { x, y: 0.5, z, rz: Math.PI / 2 }, 12)))]);
const glowGeo = merge([box(0.4, 0.16, 0.06, 0xfff0c0, { x: -0.6, y: 0.78, z: -2.17 }), box(0.4, 0.16, 0.06, 0xfff0c0, { x: 0.6, y: 0.78, z: -2.17 }), box(0.4, 0.14, 0.06, 0xff2a1a, { x: -0.6, y: 0.8, z: 2.17 }), box(0.4, 0.14, 0.06, 0xff2a1a, { x: 0.6, y: 0.8, z: 2.17 })]);
// Эгнээ: axis x эсвэл z, at = хөндлөн байрлал, dir = чиглэл; огтлолцлууд нь cross
const LANES = [['x', 88.6, 1], ['x', 93.8, 1], ['x', 83.4, -1], ['x', 78.2, -1]].map(([axis, at, dir]) => ({ axis, at, dir, lo: -258, hi: 258, cross: [-72, 72], half: 10, n: 11 }))
  .concat([-72, 72].flatMap(x => [[x + 3.6, -1], [x - 3.6, 1]].map(([at, dir]) => ({ axis: 'z', at, dir, lo: -178, hi: 238, cross: [86], half: 14, n: 9 }))));
const cars = [];
for (const L of LANES) for (let i = 0; i < L.n; i++) { const bus = i === 3 && L.axis === 'x'; cars.push({ L, bus, s: L.lo + (i + rnd() * 0.5) * (L.hi - L.lo) / L.n, v: 8, top: 9 + rnd() * 4, len: bus ? 11 : 4.6 }); }
const small = cars.filter(c => !c.bus), buses = cars.filter(c => c.bus);
const shiny = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.2 });
const inst = (geo, m, n, cast = true) => { const i = new THREE.InstancedMesh(geo, m, n); i.castShadow = cast; i.receiveShadow = cast; i.frustumCulled = false; scene.add(i); return i; };
const carMesh = inst(carGeo, shiny, small.length), glowMesh = inst(glowGeo, new THREE.MeshBasicMaterial({ vertexColors: true }), small.length, false), busMesh = inst(busGeo, shiny, buses.length);
small.forEach((c, i) => carMesh.setColorAt(i, new THREE.Color([0xf4f2ee, 0xd9d9de, 0x2e323c, 0x9b2430, 0x2a4f8a, 0xb9bcc4, 0xe9e4da, 0x4a6a58][i % 8])));
buses.forEach((c, i) => busMesh.setColorAt(i, new THREE.Color([0x2f7fd0, 0x3aa06a][i % 2])));
const carPos = c => (c.L.axis === 'x' ? [c.s * 1, c.L.at] : [c.L.at, c.s]);
function drive(dt) {
  const phase = S.clock % LIGHT_CYCLE, green = phase < 8.5 ? 'x' : phase > 11 && phase < 19.5 ? 'z' : null;
  for (const c of cars) {
    const { L } = c; let room = 60;
    for (const o of cars) if (o !== c && o.L === L) { let d = (o.s - c.s) * L.dir; if (d < 0) d += L.hi - L.lo; room = Math.min(room, d - (o.len + c.len) / 2 - 1.6); }
    if (green !== L.axis) for (const x of L.cross) { const d = (x - c.s) * L.dir - L.half - 4 - c.len / 2; if (d > -1.5) room = Math.min(room, Math.max(0, d)); }
    // Тоглогч замд гарвал зогсоно
    const [px, pz] = carPos(c), along = (L.axis === 'x' ? S.x - px : S.z - pz) * L.dir, across = Math.abs(L.axis === 'x' ? S.z - pz : S.x - px);
    if (across < 2 && along > 0) room = Math.min(room, Math.max(0, along - c.len / 2 - 2.4));
    const to = Math.min(c.top, room * 0.9);
    c.v += clamp(to - c.v, -16 * dt, 4 * dt); c.v = Math.max(0, c.v);
    c.s += c.v * L.dir * dt;
    if (c.s > L.hi) c.s -= L.hi - L.lo; else if (c.s < L.lo) c.s += L.hi - L.lo;
  }
}

// --- Хүмүүс ---
const DEEL = [0x9b2f38, 0x2f5a94, 0x3f7a5a, 0x7a4a86, 0xc98a34, 0x44506a, 0xd8cbb8, 0x5a4038, 0xb8553a];
const bodyGeo = merge([cyl(0.2, 0.3, 0.78, 0xffffff, { y: 1.06 }, 9), ball(0.2, 0xffffff, { y: 1.42, sy: 0.6 }, 9)]);
const headGeo = merge([ball(0.145, 0xe0ab80, { y: 1.63 }, 9), ball(0.158, 0x241a18, { y: 1.68, z: 0.025, sy: 0.85 }, 9)]);
const legGeo = merge([cyl(0.075, 0.06, 0.72, 0x2c2a38, { y: -0.36 }, 7), box(0.12, 0.09, 0.26, 0x1c1a20, { y: -0.73, z: -0.05 })]);
const armGeo = cyl(0.055, 0.05, 0.58, 0xffffff, { y: -0.28 }, 7);
const N = 150, crowd = [];
const walkable = (x, z) => !taken(x, z, 0.6) && !(Math.abs(z - 86) < 12.5) && !(Math.abs(Math.abs(x) - 72) < 8.5);
const goal = p => { for (let i = 0; i < 12; i++) { const x = p.home[0] + (rnd() - 0.5) * p.home[2], z = p.home[1] + (rnd() - 0.5) * p.home[3]; if (walkable(x, z)) { p.tx = x; p.tz = z; return; } } };
const HOMES = [[0, 0, 110, 128], [0, 0, 110, 128], [0, 0, 110, 128], [0, 105, 126, 10], [-150, 72, 130, 4], [150, 72, 120, 4], [160, 104, 150, 8], [-20, 118, 90, 30], [86, -10, 8, 110], [-85, 0, 8, 120]];
for (let i = 0; i < N; i++) { const p = { home: HOMES[i % HOMES.length], speed: 1 + rnd() * 0.7, ph: rnd() * 6, wait: 0, a: 0, size: rnd() < 0.14 ? 0.68 : 0.94 + rnd() * 0.12 }; goal(p); p.x = p.tx ?? p.home[0]; p.z = p.tz ?? p.home[1]; goal(p); crowd.push(p); }
const bodies = inst(bodyGeo, mat, N), heads = inst(headGeo, mat, N), legs = inst(legGeo, mat, N * 2), armsI = inst(armGeo, mat, N * 2);
crowd.forEach((p, i) => { const c = new THREE.Color(DEEL[i % DEEL.length]); bodies.setColorAt(i, c); armsI.setColorAt(i * 2, c); armsI.setColorAt(i * 2 + 1, c); });
const M = new THREE.Matrix4(), R = new THREE.Matrix4(), T = new THREE.Matrix4();
function people(dt, time) {
  crowd.forEach((p, i) => {
    let moving = 0;
    if (p.wait > 0) p.wait -= dt; else {
      const dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz);
      if (d < 0.6) { goal(p); if (rnd() < 0.45) p.wait = 2 + rnd() * 6; } else {
        const want = Math.atan2(-dx, -dz); p.a += clamp(wrap(want - p.a), -3 * dt, 3 * dt);
        const nx = p.x - Math.sin(p.a) * p.speed * dt, nz = p.z - Math.cos(p.a) * p.speed * dt;
        if (walkable(nx, nz) && Math.hypot(nx - S.x, nz - S.z) > 0.7) { p.x = nx; p.z = nz; moving = 1; } else { goal(p); p.a += 2 * dt; }
      }
    }
    const sw = Math.sin(time * p.speed * 5.6 + p.ph) * 0.55 * moving;
    M.makeRotationY(p.a).scale(V(p.size, p.size, p.size)).setPosition(p.x, Math.abs(sw) * 0.04, p.z);
    bodies.setMatrixAt(i, M); heads.setMatrixAt(i, M);
    for (const s of [0, 1]) {
      const k = s ? 1 : -1;
      legs.setMatrixAt(i * 2 + s, T.makeTranslation(k * 0.1, 0.78, 0).premultiply(M).multiply(R.makeRotationX(sw * k)));
      armsI.setMatrixAt(i * 2 + s, T.makeTranslation(k * 0.26, 1.4, 0).premultiply(M).multiply(R.makeRotationX(-sw * k * 0.8)).multiply(R.makeRotationZ(k * 0.14)));
    }
  });
  for (const m of [bodies, heads, legs, armsI]) m.instanceMatrix.needsUpdate = true;
}

// --- Тагтаа: ойртоход ниснэ ---
const birds = Array.from({ length: 70 }, (_, i) => { const f = i % 3, c = [[-24, 34], [27, -20], [-30, -38]][f]; return { f, hx: c[0] + (rnd() - 0.5) * 11, hz: c[1] + (rnd() - 0.5) * 11, a: rnd() * 6, up: 0, ph: rnd() * 6 }; });
const flock = [0, 0, 0];
const birdBody = inst(merge([ball(0.12, 0x8f93a6, { y: 0.17, sz: 1.7 }, 8), ball(0.07, 0x5d6480, { y: 0.29, z: -0.17 }, 7), box(0.12, 0.02, 0.16, 0x5d6480, { y: 0.17, z: 0.24 })]), mat, 70), wings = inst(box(0.36, 0.02, 0.17, 0xaeb2c4, { x: 0.2 }), mat, 140);
function pigeons(dt, time) {
  [[-24, 34], [27, -20], [-30, -38]].forEach(([x, z], i) => { flock[i] = Math.hypot(S.x - x, S.z - z) < 11 ? 7 : Math.max(0, flock[i] - dt); });
  birds.forEach((b, i) => {
    const fly = flock[b.f] > 0; if (fly && b.up < 0.05 && i % 14 === 0 && g.mode === 'play') sound.thump(0.12, 2600);
    b.up += ((fly ? 1 : 0) - b.up) * (1 - Math.exp(-dt * (fly ? 1.5 : 0.7)));
    const c = time * 0.9 + b.ph * 0.35, r = 13 + b.ph, x = b.hx + (Math.cos(c) * r) * b.up, z = b.hz + (Math.sin(c) * r) * b.up, y = b.up * (9 + b.ph * 1.2);
    const peck = b.up < 0.04 ? Math.max(0, Math.sin(time * 3 + b.ph * 5)) * 0.4 : 0;
    M.makeRotationFromEuler(new THREE.Euler(-peck, b.up > 0.1 ? -c + Math.PI : b.a, 0, 'YXZ')).setPosition(x, y, z); birdBody.setMatrixAt(i, M);
    for (const s of [0, 1]) { const flap = b.up > 0.04 ? Math.sin(time * 17 + b.ph) * 0.9 : 1.35; wings.setMatrixAt(i * 2 + s, T.makeTranslation(0, 0.2, 0).premultiply(M).multiply(R.makeRotationY(s ? Math.PI : 0)).multiply(R.makeRotationZ(b.up > 0.04 ? flap : -flap))); }
  });
  birdBody.instanceMatrix.needsUpdate = wings.instanceMatrix.needsUpdate = true;
}

// --- Тоглогч ---
const hero = new THREE.Group(); scene.add(hero);
const limb = (geo, x, y) => { const p = new THREE.Group(); p.position.set(x, y, 0); const m = new THREE.Mesh(geo, mat); m.castShadow = true; p.add(m); hero.add(p); return p; };
{ const m = new THREE.Mesh(merge([cyl(0.21, 0.33, 0.86, 0x1f63b8, { y: 1.05 }, 14), ball(0.21, 0x1f63b8, { y: 1.45, sy: 0.6 }), cyl(0.272, 0.285, 0.13, 0xf5b52e, { y: 0.98 }, 14), part(new THREE.TorusGeometry(0.3, 0.03, 6, 20), 0xf5b52e, { y: 0.65, rx: Math.PI / 2 }), ball(0.15, 0xe0ab80, { y: 1.67 }), ball(0.163, 0x1e1614, { y: 1.71, z: 0.03, sy: 0.85 }), cyl(0.05, 0.03, 0.42, 0x1e1614, { y: 1.42, z: 0.21 }, 8), box(0.34, 0.42, 0.17, 0xc8412c, { y: 1.22, z: 0.3 }), box(0.22, 0.16, 0.06, 0xf5b52e, { y: 1.15, z: 0.4 })]), mat); m.castShadow = true; hero.add(m); }
const boot = merge([cyl(0.085, 0.075, 0.68, 0x3a2a24, { y: -0.34 }, 9), box(0.14, 0.11, 0.3, 0x5a3222, { y: -0.71, z: -0.06 })]), sleeve = merge([cyl(0.075, 0.065, 0.56, 0x1f63b8, { y: -0.27 }, 9), ball(0.06, 0xe0ab80, { y: -0.58 }, 8)]);
const hl = [limb(boot, -0.12, 0.78), limb(boot, 0.12, 0.78)], ha = [limb(sleeve, -0.28, 1.42), limb(sleeve, 0.28, 1.42)];

function start() {
  Object.assign(S, { x: 6, z: 50, a: 0.15, v: 0, yaw: 0.15, pitch: 0.2, stride: 0, clock: S.clock ?? 0, seen: new Set(), idle: 0 });
  marks.forEach(m => { m.m.visible = true; });
}
function hint() {
  let b = null;
  SIGHTS.forEach(([n, x, z], i) => { if (S.seen.has(i)) return; const d = Math.hypot(x - S.x, z - S.z); if (!b || d < b.d) b = { n, d, a: wrap(Math.atan2(-(x - S.x), -(z - S.z)) - S.yaw) }; });
  if (!b) return 'Бүх газрыг үзлээ';
  return `${['↑', '↖', '←', '↙', '↓', '↘', '→', '↗'][(Math.round(b.a / (Math.PI / 4)) + 8) % 8]} ${b.n}, ${Math.round(b.d / 5) * 5} м`;
}
function update(dt) {
  const k = (...c) => (c.some(x => g.keys.has(x)) ? 1 : 0);
  let mx = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + g.stick.x, my = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') + g.stick.y;
  const len = Math.hypot(mx, my), run = k('ShiftLeft', 'ShiftRight');
  if (g.look.x || g.look.y) { S.yaw -= g.look.x * 0.0052; S.pitch = clamp(S.pitch + g.look.y * 0.004, -0.22, 0.95); S.idle = 0; } else S.idle += dt;
  if (len > 0.12) {
    const want = S.yaw + Math.atan2(-mx, my); S.a += clamp(wrap(want - S.a), -9 * dt, 9 * dt);
    if (S.idle > 1.2 && my > -0.3) S.yaw += clamp(wrap(S.a - S.yaw), -0.9 * dt, 0.9 * dt);
  }
  const to = Math.min(1, len) * (run ? 9.5 : 4.4) * (len > 0.12 ? 1 : 0);
  S.v += (to - S.v) * (1 - Math.exp(-dt * 9));
  let x = S.x - Math.sin(S.a) * S.v * dt, z = S.z - Math.cos(S.a) * S.v * dt;
  for (const [bx, bz, w, d] of blocks) { const dx = x - bx, dz = z - bz; if (Math.abs(dx) < w && Math.abs(dz) < d) { if (w - Math.abs(dx) < d - Math.abs(dz)) x = bx + Math.sign(dx || 1) * w; else z = bz + Math.sign(dz || 1) * d; } }
  for (const c of cars) { const [cx, cz] = carPos(c), w = c.L.axis === 'x' ? c.len / 2 + 0.3 : c.bus ? 1.6 : 1.25, d = c.L.axis === 'x' ? (c.bus ? 1.6 : 1.25) : c.len / 2 + 0.3, dx = x - cx, dz = z - cz; if (Math.abs(dx) < w && Math.abs(dz) < d) { if (w - Math.abs(dx) < d - Math.abs(dz)) x = cx + Math.sign(dx || 1) * w; else z = cz + Math.sign(dz || 1) * d; } }
  S.x = clamp(x, -225, 225); S.z = clamp(z, -160, 225);
  const before = Math.floor(S.stride / Math.PI); S.stride += S.v * dt * 2.1; if (Math.floor(S.stride / Math.PI) > before && S.v > 1) sound.thump(0.07, 700);
  SIGHTS.forEach(([n, sx, sz, r], i) => {
    if (S.seen.has(i) || Math.hypot(S.x - sx, S.z - sz) > Math.min(r, 6)) return;
    S.seen.add(i); marks[i].m.visible = false; sound.trick(); g.toast(S.seen.size === SIGHTS.length ? 'Бүх 8 газрыг үзлээ!' : n);
  });
}
const eye = V(0, 5, 60), look = V(0, 2, 0), want = V(0, 0, 0);
const inside = (x, y, z) => y < 14 && blocks.some(b => Math.abs(x - b[0]) < b[2] && Math.abs(z - b[1]) < b[3]);
function render(dt, time) {
  const title = g.mode === 'title' || g.mode === 'board', k = r => 1 - Math.exp(-dt * r);
  S.clock += dt; skyU.t.value = time;
  drive(dt); people(dt, time); pigeons(dt, time);
  const o = new THREE.Object3D();
  const place = (c, i, ...ms) => { const [x, z] = carPos(c), d = c.L.dir; o.position.set(x, 0.04, z); o.rotation.y = c.L.axis === 'x' ? (d > 0 ? -Math.PI / 2 : Math.PI / 2) : d > 0 ? Math.PI : 0; o.updateMatrix(); for (const m of ms) m.setMatrixAt(i, o.matrix); };
  small.forEach((c, i) => place(c, i, carMesh, glowMesh)); buses.forEach((c, i) => place(c, i, busMesh));
  for (const m of [carMesh, glowMesh, busMesh]) m.instanceMatrix.needsUpdate = true;
  for (const f of flagpoles) { const p = f.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(time * 5 - p.getX(i) * 1.9 + f.position.x) * 0.24 * p.getX(i) / 3.6); p.needsUpdate = true; }
  marks.forEach(({ m, r, b }, i) => { r.position.y = 2.3 + Math.sin(time * 2 + i) * 0.25; r.rotation.y = time * 1.4; b.material.opacity = 0.11 + Math.sin(time * 2.4 + i) * 0.04; });

  const sw = Math.sin(S.stride) * Math.min(0.95, S.v * 0.13);
  hero.position.set(S.x, Math.abs(Math.cos(S.stride)) * Math.min(0.09, S.v * 0.011), S.z); hero.rotation.y = S.a;
  hl[0].rotation.x = sw; hl[1].rotation.x = -sw; ha[0].rotation.set(-sw * 0.9, 0, -0.16); ha[1].rotation.set(sw * 0.9, 0, 0.16);
  sun.target.position.set(Math.round(S.x / 4) * 4, 0, Math.round(S.z / 4) * 4 - 14); sun.position.copy(sun.target.position).addScaledVector(SUN, 210);
  sky.position.set(S.x, 0, S.z);
  if (title) {
    const a = time * 0.05; want.set(S.x + 3.2, 3.1 + Math.sin(a) * 0.4, S.z + 7.5); eye.copy(want); look.set(S.x - 0.2 + Math.sin(a) * 1.5, 4.2, S.z - 14);
  } else {
    const head = S.x, base = camera.aspect < 0.8 ? 7.4 : 5.8, cp = Math.cos(S.pitch), dx = Math.sin(S.yaw) * cp, dz = Math.cos(S.yaw) * cp, dy = Math.sin(S.pitch);
    let d = 1; while (d < base && !inside(head + dx * d, 1.8 + dy * d, S.z + dz * d)) d += 0.3;
    want.set(S.x + dx * d, Math.max(0.5, 2 + dy * d), S.z + dz * d);
    if (eye.distanceTo(want) > 20) eye.copy(want);
    eye.lerp(want, k(13)); look.set(S.x - dx * 4, 2.35 - dy * 2.6, S.z - dz * 4);
  }
  camera.position.copy(eye); camera.lookAt(look);
}
g.run();
