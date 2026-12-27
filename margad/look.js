// Дүрслэлийн чанар: зөөлөн гэрэлтэй материал, тэнгэр, үүл, уул, гэр, амьтад, өвс, утаа, эрвээхэй.
// Бүх зүйл хөнгөн (нэг дамжлагатай зураглал, нэмэлт post-processing болон .glb байхгүй).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import * as geo from '../shared/geo.js';

// Ирмэгийг нь мөлийлгөсөн, илүү гөлгөр хэлбэрүүд
export const box = (w, h, d, color, t) => { const m = Math.min(w, h, d); return m < 0.045 ? geo.box(w, h, d, color, t) : geo.part(new RoundedBoxGeometry(w, h, d, 1, m * 0.24), color, t); };
export const ball = (r, color, t, seg = 14) => geo.ball(r, color, t, Math.min(30, Math.round(seg * 1.5)));
export const cyl = (a, b, h, color, t, seg = 12) => geo.cyl(a, b, h, color, t, Math.max(10, Math.round(seg * 1.4)));

/** Нэг удаа бэлтгэх хөнгөн IBL гэрэлтүүлэг: өнгийг цайруулж угаахгүй зөөлөн ойлт өгнө. */
let maxAniso = 8;
export function applyEnv(renderer, scene, winter = false) {
  maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = new RoomEnvironment();
  const rt = pmrem.fromScene(env, 0.04);
  scene.environment = rt.texture;
  scene.environmentIntensity = winter ? 0.18 : 0.15;
  env.dispose();
  pmrem.dispose();
}

/** Мөлгөр ирмэг нь тэнгэрийн гэрлээр гэрэлтэх материал. legs: алхах хөлтэй мал. */
export function softMaterial({ rim = 0.30, legs, roughness = 0.72, metalness = 0.02 } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness });
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float rimK = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0);
      float upK = normal.y * 0.5 + 0.5;
      outgoingLight *= mix(0.93, 1.03, upK);
      outgoingLight += diffuseColor.rgb * vec3(0.90, 0.96, 1.0) * rimK * ${rim.toFixed(2)};
      #include <opaque_fragment>`);
    if (!legs) return;
    s.uniforms.uStep = legs;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 leg; uniform vec2 uStep;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      if (leg.x > 0.0) { float a = sin(uStep.x) * leg.z * uStep.y, dy = transformed.y - leg.x, dz = transformed.z - leg.y; transformed.y = leg.x + dy * cos(a) + dz * sin(a); transformed.z = leg.y + dz * cos(a) - dy * sin(a); }`);
  };
  m.customProgramCacheKey = () => `soft2_${rim}_${!!legs}_${roughness}_${metalness}`;
  return m;
}

/** Модон эдлэлд (хашаа, ширээ, тэрэг, лангуу) UV шаарддаггүй хөнгөн модны судалтай материал. */
let woodMat;
export function woodMaterial() {
  if (woodMat) return woodMat;
  woodMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.01 });
  woodMat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWoodP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWoodP = transformed;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWoodP;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      float wg = sin(vWoodP.y * 28.0 + sin(vWoodP.x * 5.0 + vWoodP.z * 4.5) * 1.8) * 0.5 + 0.5;
      float wg2 = sin(vWoodP.x * 16.0 + vWoodP.z * 14.0 + vWoodP.y * 6.0) * 0.5 + 0.5;
      diffuseColor.rgb *= 0.90 + 0.14 * mix(wg, wg2, 0.35);`)
      .replace('#include <opaque_fragment>', `float rimK = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0);
      outgoingLight *= mix(0.92, 1.03, normal.y * 0.5 + 0.5);
      outgoingLight += diffuseColor.rgb * vec3(0.95, 0.97, 1.0) * rimK * 0.16;
      #include <opaque_fragment>`);
  };
  woodMat.customProgramCacheKey = () => 'wood_grain_v2';
  return woodMat;
}

/** Хөнгөн гэрлэн цагариг (post-processing bloom шаарддаггүй). */
let haloTex;
export function glowHalo(color = 0xffe066, size = 0.34, opacity = 0.72) {
  haloTex ??= geo.canvasTexture(64, 64, g => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.28, 'rgba(255,244,180,0.8)');
    r.addColorStop(0.6, 'rgba(255,214,90,0.22)');
    r.addColorStop(1, 'rgba(255,214,90,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(size);
  return s;
}

/** Хөлийн хэсэгт эргэх цэгийг нь тэмдэглэнэ: hip өндөр, z байрлал, чиглэл. */
export const tagLeg = (g, hip, z, sign) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([hip, z, sign], i * 3); g.setAttribute('leg', new THREE.BufferAttribute(a, 3)); return g; };
export const mergeBeast = parts => geo.merge(parts.map(g => (g.attributes.leg ? g : tagLeg(g, 0, 0, 0))));

/** Муруй шугамын дагуу нарийссан/бүдүүрсэн гөлгөр хоолой (хүзүү, сүүл, амьтны биед). */
function taperedTube(pts, rFn, colorFn, segs = 12, radSegs = 10, capStart = true, capEnd = true) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])));
  const frames = curve.computeFrenetFrames(segs, false);
  const rings = [], cols = [];
  const tmp = new THREE.Vector3(), nrm = new THREE.Vector3();
  const cFn = typeof colorFn === 'function' ? colorFn : () => new THREE.Color(colorFn);
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, p = curve.getPointAt(t), r = Math.max(0.004, rFn(t));
    const N = frames.normals[i], B = frames.binormals[i];
    const ring = [];
    for (let j = 0; j < radSegs; j++) {
      const a = (j / radSegs) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      nrm.set(0, 0, 0).addScaledVector(N, ca).addScaledVector(B, sa);
      tmp.copy(p).addScaledVector(nrm, r);
      ring.push([tmp.x, tmp.y, tmp.z]);
    }
    rings.push(ring);
    const col = cFn(t);
    cols.push(col instanceof THREE.Color ? col : new THREE.Color(col));
  }
  const pos = [], colArr = [];
  const pushTri = (a, b, c, ca, cb, cc) => {
    pos.push(...a, ...b, ...c);
    colArr.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
  };
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const jn = (j + 1) % radSegs;
      pushTri(rings[i][j], rings[i + 1][j], rings[i][jn], cols[i], cols[i + 1], cols[i]);
      pushTri(rings[i][jn], rings[i + 1][j], rings[i + 1][jn], cols[i], cols[i + 1], cols[i + 1]);
    }
  }
  if (capStart) {
    const p0 = curve.getPointAt(0), cp = [p0.x, p0.y, p0.z];
    for (let j = 0; j < radSegs; j++) pushTri(cp, rings[0][(j + 1) % radSegs], rings[0][j], cols[0], cols[0], cols[0]);
  }
  if (capEnd) {
    const p1 = curve.getPointAt(1), cp = [p1.x, p1.y, p1.z], e = segs;
    for (let j = 0; j < radSegs; j++) pushTri(cp, rings[e][j], rings[e][(j + 1) % radSegs], cols[e], cols[e], cols[e]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colArr, 3));
  g.computeVertexNormals();
  return g;
}

/** Банхар нохой: хөвсгөр цээж, инээсэн царай, унжсан чих, сарвуу, муруй сүүл (урагшаа = -z). */
export function buildBankharParts() {
  const BLK = 0x201a16, BLK2 = 0x2e2620, TAN = 0xd99646, TAN2 = 0xe8ab5e, COLLAR = 0xd6282b;
  const cBlk = new THREE.Color(BLK), cTan = new THREE.Color(TAN);
  const bodyParts = [
    // Сүрлэг өргөн цээж ба гөлгөр бие
    ball(0.285, BLK, { y: 0.56, z: -0.22, sx: 0.96, sy: 0.98, sz: 1.08 }, 16),
    ball(0.255, BLK, { y: 0.52, z: 0.08, sx: 0.92, sy: 0.94, sz: 1.15 }, 16),
    ball(0.255, BLK, { y: 0.53, z: 0.30, sx: 0.94, sy: 0.95, sz: 1.02 }, 16),
    // Шаргал цээж ба хөвсгөр үс
    ball(0.23, TAN, { y: 0.50, z: -0.34, sx: 0.92, sy: 0.98, sz: 0.85 }, 14),
    ball(0.18, TAN2, { y: 0.42, z: -0.10, sx: 0.95, sy: 0.72, sz: 1.35 }, 12),
    ...[-0.14, -0.07, 0, 0.07, 0.14].map((x, i) => ball(0.085, i % 2 ? TAN2 : TAN, { x, y: 0.58 - Math.abs(x) * 0.45, z: -0.44 - (2 - Math.abs(i - 2)) * 0.025, sx: 0.95, sy: 1.12, sz: 0.65 }, 10)),
    // Богино хүчирхэг хүзүү ба улаан хүзүүвч, алтан тэмдэг
    cyl(0.19, 0.24, 0.24, BLK, { y: 0.70, z: -0.38, rx: -0.42 }, 14),
    geo.part(new THREE.TorusGeometry(0.205, 0.038, 8, 20), COLLAR, { y: 0.665, z: -0.40, rx: 0.52 }),
    cyl(0.042, 0.042, 0.016, 0xffd23c, { y: 0.545, z: -0.58, rx: Math.PI / 2 - 0.15 }, 12),
    // Хөөрхөн толгой, хошуу, улаан ягаан хэлтэй инээмсэглэл, унжсан үстэй чих
    ball(0.245, BLK, { y: 0.85, z: -0.52, sx: 1.06, sy: 0.96, sz: 0.98 }, 18),
    ball(0.155, TAN, { y: 0.78, z: -0.68, sx: 1.24, sy: 0.84, sz: 0.95 }, 14),
    ...[-1, 1].map(k => ball(0.095, TAN, { x: k * 0.125, y: 0.79, z: -0.61, sx: 1.02, sy: 0.86, sz: 0.82 }, 12)),
    ball(0.044, 0x100c0a, { y: 0.815, z: -0.825, sx: 1.22, sy: 0.85 }, 10),
    ball(0.014, 0x808088, { x: 0.012, y: 0.828, z: -0.868 }, 6),
    // Инээсэн ам ба ягаан хэл
    ball(0.068, 0x4b1a1c, { y: 0.725, z: -0.785, sx: 1.38, sy: 0.65, sz: 0.42 }, 10),
    ball(0.046, 0xff6f88, { y: 0.695, z: -0.805, sx: 1.1, sy: 0.78, sz: 0.52, rx: 0.35 }, 10),
    // Дөрвөн нүд (хөмсөгний шаргал толбо), гялалзсан нүд, хөвсгөр чих
    ...[-1, 1].flatMap(k => [
      ball(0.036, TAN2, { x: k * 0.092, y: 0.965, z: -0.695, sx: 1.25, sy: 0.72, sz: 0.5, rz: k * 0.18 }, 8),
      ball(0.036, 0x100a08, { x: k * 0.098, y: 0.892, z: -0.72 }, 10),
      ball(0.022, 0x5c381e, { x: k * 0.098, y: 0.884, z: -0.736 }, 8),
      ball(0.012, 0xffffff, { x: k * 0.098 + 0.009, y: 0.905, z: -0.752 }, 6),
      ball(0.092, BLK2, { x: k * 0.215, y: 0.88, z: -0.49, sx: 0.54, sy: 1.28, sz: 0.96, rz: k * -0.32, rx: 0.12 }, 12),
      ball(0.072, BLK, { x: k * 0.245, y: 0.76, z: -0.50, sx: 0.48, sy: 1.18, sz: 0.88, rz: k * -0.18 }, 10),
    ]),
  ];
  // 4 булчинлаг хөл ба хөөрхөн сарвуу
  for (const [sx, sz] of [[-1, -0.24], [1, -0.24], [-1, 0.28], [1, 0.28]]) {
    const x = sx * 0.145, front = sz < 0;
    const legParts = [
      ball(0.115, BLK, { x, y: 0.39, z: sz, sx: 0.92, sy: 1.32, sz: 1.08 }, 10),
      cyl(0.076, 0.062, 0.26, TAN, { x, y: 0.22, z: sz }, 10),
      // Өхөөрдөм дугуй сарвуу + 3 хуруу
      ball(0.074, TAN, { x, y: 0.062, z: sz - 0.032, sx: 1.12, sy: 0.65, sz: 1.28 }, 10),
      ...[-0.038, 0, 0.038].map(dx => ball(0.032, TAN2, { x: x + dx, y: 0.036, z: sz - 0.092, sy: 0.82 }, 7)),
    ];
    if (!front) legParts.push(ball(0.11, BLK2, { x, y: 0.40, z: sz + 0.04, sx: 0.92, sy: 1.15, sz: 1.15 }, 10));
    legParts.forEach(p => bodyParts.push(tagLeg(p, 0.42, sz, sx * (front ? 1 : -1))));
  }
  // Хөвсгөр муруй сүүл (нуруун дээгүүр цагираглаж савална)
  const tailParts = [
    taperedTube(
      [[0, 0.02, 0.02], [0, 0.16, 0.14], [0, 0.34, 0.12], [0, 0.44, -0.02], [0, 0.38, -0.14]],
      t => 0.088 + Math.sin(t * Math.PI) * 0.055 - t * 0.015,
      t => cBlk.clone().lerp(cTan, THREE.MathUtils.smoothstep(t, 0.52, 0.88)),
      12, 10, true, true
    ),
    ball(0.082, TAN2, { x: 0, y: 0.38, z: -0.13 }, 10),
  ];
  return { bodyParts, tailParts };
}

/** Цэвэрхэн, уян хатан, нарийн хэлбэртэй морь (урагшаа = -z). */
export function buildHorseParts(coat = 0xf5f1e8, mane = 0xa89b8e) {
  const coatC = new THREE.Color(coat);
  const muzzleCol = coat > 0xd0d0d0 ? 0xd9cfc4 : 0x4b352a;
  const hoofCol = 0x2c241f;
  const parts = [
    // Гүн цээж, нарийхан хэвлий, хүчтэй хонго
    ball(0.42, coat, { y: 1.09, z: -0.44, sx: 0.86, sy: 0.98, sz: 1.08 }, 18),
    ball(0.38, coat, { y: 1.08, z: 0.02, sx: 0.84, sy: 0.90, sz: 1.38 }, 18),
    ball(0.43, coat, { y: 1.13, z: 0.50, sx: 0.88, sy: 0.98, sz: 1.12 }, 18),
    // Уян хатан, нарийссан нуман хүзүү
    taperedTube(
      [[0, 1.16, -0.52], [0, 1.46, -0.78], [0, 1.76, -0.96], [0, 1.92, -1.04]],
      t => 0.30 * (1 - t) + 0.165 * t + Math.sin(t * Math.PI) * 0.025,
      coatC, 10, 12, true, true
    ),
    // Урт гоёмсог толгой, хошуу, хамрын нүх, уруул
    ball(0.20, coat, { y: 1.92, z: -1.09, sx: 0.86, sy: 0.96, sz: 1.18 }, 16),
    cyl(0.10, 0.17, 0.46, coat, { y: 1.78, z: -1.32, rx: -1.96 }, 14),
    ball(0.105, muzzleCol, { y: 1.69, z: -1.52, sx: 0.98, sy: 0.88, sz: 1.05 }, 12),
    ...[-1, 1].map(k => ball(0.018, 0x261a16, { x: k * 0.048, y: 1.71, z: -1.615 }, 6)),
    // Сонор чих (дотроо зөөлөн ягаан), гялалзсан нүд
    ...[-1, 1].flatMap(k => [
      geo.cone(0.056, 0.22, coat, { x: k * 0.095, y: 2.13, z: -1.02, rx: 0.18, rz: k * -0.14 }, 10),
      geo.cone(0.032, 0.15, 0xe8b2aa, { x: k * 0.095, y: 2.11, z: -1.048, rx: 0.18, rz: k * -0.14 }, 8),
      ball(0.040, 0x1a120e, { x: k * 0.15, y: 1.95, z: -1.19 }, 10),
      ball(0.014, 0xffffff, { x: k * 0.15 + k * 0.012, y: 1.964, z: -1.224 }, 6),
    ]),
    // Нарийн үсэрхэг дэл ба духны сэвлэг
    ...Array.from({ length: 8 }, (_, i) => {
      const t = i / 7;
      return ball(0.105 - t * 0.02, mane, { y: 2.02 - t * 0.68, z: -0.98 + t * 0.42, sx: 0.44, sy: 1.25, sz: 1.4, rx: -0.52 }, 10);
    }),
    ball(0.095, mane, { y: 2.06, z: -1.14, sx: 0.85, sy: 0.68, sz: 1.15, rx: 0.3 }, 10),
    // Уян хатан хөвсгөр сүүл
    taperedTube(
      [[0, 1.28, 0.82], [0, 1.18, 1.06], [0, 0.82, 1.18], [0, 0.44, 1.14]],
      t => 0.065 + Math.sin(t * Math.PI) * 0.075 - t * 0.02,
      mane, 12, 10, true, true
    ),
  ];
  // 4 анатомийн нарийн хөл + өвдөг/борви + туурай
  for (const [sx, sz] of [[-1, -0.52], [1, -0.52], [-1, 0.56], [1, 0.56]]) {
    const x = sx * 0.215, front = sz < 0;
    const leg = [
      cyl(0.125, 0.072, 0.52, coat, { x, y: 0.72, z: sz, rx: front ? 0.05 : -0.08 }, 11),
      ball(0.068, coat, { x, y: 0.47, z: sz + (front ? 0.01 : 0.04) }, 9),
      cyl(0.062, 0.046, 0.38, coat, { x, y: 0.27, z: sz + (front ? 0 : 0.02) }, 10),
      ball(0.052, coat, { x, y: 0.11, z: sz + (front ? 0 : 0.01) }, 8),
      cyl(0.052, 0.068, 0.095, hoofCol, { x, y: 0.048, z: sz - 0.01 }, 10),
    ];
    leg.forEach(p => parts.push(tagLeg(p, 0.90, sz, sx * (front ? 1 : -1))));
  }
  return parts;
}

/** Өхөөрдөм хоёр бөхт монгол тэмээ (урагшаа = -z). */
export function buildCamelParts() {
  const TAN = 0xdca25c, DARK = 0xc68844, CREAM = 0xe9c48a, HOOF = 0x725135;
  const tanC = new THREE.Color(TAN);
  const parts = [
    ball(0.52, TAN, { y: 1.30, z: 0.02, sx: 0.94, sy: 0.96, sz: 1.52 }, 18),
    ball(0.42, CREAM, { y: 1.06, z: 0.02, sx: 0.88, sy: 0.65, sz: 1.32 }, 14),
    // Хоёр хөвсгөр дугуй бөх
    ball(0.31, DARK, { y: 1.84, z: -0.26, sy: 1.15, sz: 0.92 }, 14),
    ball(0.24, CREAM, { y: 2.04, z: -0.26, sy: 0.80 }, 12),
    ball(0.31, DARK, { y: 1.84, z: 0.36, sy: 1.15, sz: 0.92 }, 14),
    ball(0.24, CREAM, { y: 2.04, z: 0.36, sy: 0.80 }, 12),
    // Зөөлөн S-муруй хүзүү ба хөвсгөр хөөмэй
    taperedTube(
      [[0, 1.32, -0.64], [0, 1.24, -1.04], [0, 1.66, -1.26], [0, 2.12, -1.36]],
      t => 0.25 * (1 - t) + 0.145 * t + Math.sin(t * Math.PI) * 0.02,
      tanC, 12, 12, true, true
    ),
    ball(0.23, DARK, { y: 1.48, z: -1.32, sy: 1.35, sz: 0.88 }, 12),
    ball(0.20, CREAM, { y: 1.22, z: -0.98, sy: 1.05, sz: 0.9 }, 10),
    // Инээсэн хөөрхөн царай
    ball(0.225, TAN, { y: 2.19, z: -1.42, sx: 0.92, sy: 0.92, sz: 1.32 }, 16),
    ball(0.148, CREAM, { y: 2.12, z: -1.68, sx: 1.02, sy: 0.84, sz: 1.02 }, 12),
    ball(0.16, DARK, { y: 2.38, z: -1.34, sy: 0.72 }, 10),
    ...[-1, 1].map(k => ball(0.068, DARK, { x: k * 0.185, y: 2.30, z: -1.34, sx: 1.25, sy: 0.82 }, 10)),
    geo.part(new THREE.TorusGeometry(0.062, 0.012, 6, 12, Math.PI), 0x7a4a2c, { y: 2.08, z: -1.78, rz: Math.PI, rx: 0.2 }),
    ...[-1, 1].flatMap(k => [
      ball(0.042, 0x1a120e, { x: k * 0.16, y: 2.24, z: -1.55 }, 10),
      ball(0.015, 0xffffff, { x: k * 0.16 + k * 0.012, y: 2.256, z: -1.584 }, 6),
    ]),
    // Жижиг хөвсгөр сүүл
    taperedTube([[0, 1.34, 0.78], [0, 1.12, 0.90], [0, 0.92, 0.94]], t => 0.055 * (1 - t) + 0.032 * t, DARK, 6, 8),
    ball(0.085, DARK, { y: 0.90, z: 0.95 }, 8),
  ];
  for (const [sx, sz] of [[-1, -0.48], [1, -0.48], [-1, 0.50], [1, 0.50]]) {
    const x = sx * 0.25, front = sz < 0;
    const leg = [
      cyl(0.115, 0.08, 0.55, TAN, { x, y: 0.74, z: sz }, 10),
      ball(0.085, DARK, { x, y: 0.46, z: sz }, 9),
      cyl(0.072, 0.062, 0.40, TAN, { x, y: 0.24, z: sz }, 10),
      ball(0.095, HOOF, { x: x - 0.032, y: 0.055, z: sz - 0.03, sx: 0.75, sy: 0.55, sz: 1.25 }, 8),
      ball(0.095, HOOF, { x: x + 0.032, y: 0.055, z: sz - 0.03, sx: 0.75, sy: 0.55, sz: 1.25 }, 8),
    ];
    leg.forEach(p => parts.push(tagLeg(p, 1.02, sz, sx * (front ? 1 : -1))));
  }
  return parts;
}

/** Цэвэр, тод, баяр баясгалантай өдрийн тэнгэр. */
export function sky(scene, sunDir, low = 0xc9ecfc, high = 0x2688e4) {
  const rgb = h => new THREE.Vector3((h >> 16) / 255, (h >> 8 & 255) / 255, (h & 255) / 255);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sun: { value: sunDir.clone().normalize() }, low: { value: rgb(low) }, high: { value: rgb(high) }, storm: { value: 0 } },
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 d; uniform vec3 sun, low, high; uniform float storm;
      void main(){ vec3 n = normalize(d); float h = clamp(n.y, 0.0, 1.0);
        vec3 mid = mix(low, high, 0.50);
        vec3 c = mix(low, mid, smoothstep(0.0, 0.22, h));
        c = mix(c, high, smoothstep(0.15, 0.78, h));
        float horizonMist = exp(-h * 14.0);
        c = mix(c, vec3(0.92, 0.98, 1.0), horizonMist * 0.28);
        float s = max(dot(n, sun), 0.0);
        c += vec3(1.0, 0.97, 0.88) * (pow(s, 14.0) * 0.14 + pow(s, 420.0) * 0.9);
        c = mix(c, vec3(0.82, 0.87, 0.92), storm);
        gl_FragColor = vec4(c, 1.0); }`,
  });
  const o = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), m);
  o.renderOrder = -10; o.frustumCulled = false; scene.add(o); return o;
}

/** Зөөлөн, хөвсгөр цагаан үүлс. */
export function clouds(scene, winter = false) {
  const mkTex = seed => geo.canvasTexture(512, 256, (c, w, h) => {
    const puff = (x, y, rx, ry, col) => {
      c.save(); c.translate(x, y); c.scale(1, ry / rx);
      const q = c.createRadialGradient(0, -rx * 0.12, rx * 0.08, 0, 0, rx);
      q.addColorStop(0, col); q.addColorStop(0.68, col); q.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = q; c.beginPath(); c.arc(0, 0, rx, 0, Math.PI * 2); c.fill(); c.restore();
    };
    const r = i => Math.sin(seed * 19.3 + i * 7.7) * 0.5 + 0.5;
    const base = winter ? 'rgba(222,235,248,0.88)' : 'rgba(224,242,255,0.84)';
    for (let i = 0; i < 6; i++) puff(115 + i * 56 + (r(i) - 0.5) * 26, 162 + (r(i + 9) - 0.5) * 14, 52 + r(i + 3) * 24, 34 + r(i + 5) * 12, base);
    const top = 'rgba(255,255,255,0.98)';
    for (let i = 0; i < 5; i++) puff(125 + i * 64 + (r(i + 15) - 0.5) * 24, 134 - Math.sin(i / 4 * Math.PI) * (36 + r(i + 20) * 18), 54 + r(i + 25) * 26, 46 + r(i + 30) * 18, top);
    puff(235 + (r(40) - 0.5) * 40, 102 + (r(41) - 0.5) * 10, 62, 46, 'rgba(255,255,255,0.98)');
    puff(305 + (r(42) - 0.5) * 40, 114 + (r(43) - 0.5) * 10, 50, 38, 'rgba(255,255,255,0.94)');
    c.globalCompositeOperation = 'destination-in';
    const fade = c.createLinearGradient(0, 20, 0, h - 22);
    fade.addColorStop(0, 'rgba(255,255,255,1)');
    fade.addColorStop(0.76, 'rgba(255,255,255,1)');
    fade.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = fade; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'source-over';
  });
  const mats = [0, 1, 2].map(i => new THREE.MeshBasicMaterial({ map: mkTex(i + 1), transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, toneMapped: false, opacity: winter ? 0.92 : 0.96 }));
  const grp = new THREE.Group();
  const plane = new THREE.PlaneGeometry(1, 0.5);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + (i % 3) * 0.08;
    const rad = 128 + (i % 3) * 11;
    const y = 34 + (i * 11) % 24;
    const m = new THREE.Mesh(plane, mats[i % 3]);
    m.position.set(Math.sin(a) * rad, y, Math.cos(a) * rad);
    const s = 44 + (i * 7) % 22;
    m.scale.set(s, s, 1);
    m.lookAt(0, y - 6, 0);
    m.renderOrder = -6;
    grp.add(m);
  }
  scene.add(grp);
  return grp;
}

/** Органик давхаргат монгол уулс ба зөөлөн бэл толгод. */
export function mountains(scene, winter = false) {
  const buildRing = ({ rad, segs, rings, peakFn, baseY, colorFn }) => {
    const pos = [], col = [], idx = [], c = new THREE.Color();
    for (let j = 0; j <= rings; j++) {
      const t = j / rings;
      for (let i = 0; i <= segs; i++) {
        const u = (i % segs) / segs, a = u * Math.PI * 2;
        const h = peakFn(a, u, i % segs);
        const r = rad - (1 - t) * (winter ? 36 : 38) * Math.pow(1 - t, 0.35) + Math.sin(a * 7 + t * 2) * 3.5 * (1 - t);
        const y = baseY + Math.pow(t, 1.35) * h;
        pos.push(Math.sin(a) * r, y, Math.cos(a) * r);
        colorFn(c, t, h, a, y).toArray(col, col.length);
      }
    }
    const stride = segs + 1;
    for (let j = 0; j < rings; j++) {
      for (let i = 0; i < segs; i++) {
        const p = j * stride + i;
        idx.push(p, p + 1, p + stride, p + 1, p + stride + 1, p + stride);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    m.receiveShadow = false; m.castShadow = false;
    scene.add(m);
    return m;
  };

  const fogCol = new THREE.Color(winter ? 0xd9e6f0 : 0xc0e4f6);
  const rockA = new THREE.Color(winter ? 0x8eaac6 : 0x638cb5);
  const rockB = new THREE.Color(winter ? 0xaec4d9 : 0x82a7c8);
  const snowC = new THREE.Color(winter ? 0xf8fbff : 0xf8fbff);
  buildRing({
    rad: 176, segs: 160, rings: 8, baseY: -3,
    peakFn: a => 15 + Math.pow(Math.abs(Math.sin(a * 4.0 + 0.5)), 0.72) * 28 + Math.pow(Math.abs(Math.sin(a * 9.0 + 1.8)), 0.9) * 16 + Math.abs(Math.sin(a * 17.0 + 0.2)) * 8.5 + Math.sin(a * 29.0) * 2.2,
    colorFn: (c, t, _h, a) => {
      const snowLine = winter ? 0.28 : 0.60 - 0.1 * Math.sin(a * 13.0 + 0.7);
      c.copy(rockA).lerp(rockB, 0.5 + 0.5 * Math.sin(a * 15.0 + t * 3.0));
      c.lerp(snowC, THREE.MathUtils.smoothstep(t, snowLine, snowLine + (winter ? 0.22 : 0.17)));
      c.lerp(fogCol, Math.pow(1 - t, 1.9) * (winter ? 0.42 : 0.32));
      return c;
    },
  });

  const hillLow = new THREE.Color(winter ? 0xcde0f0 : 0x68ae38);
  const hillTop = new THREE.Color(winter ? 0xf2f7fc : 0x90cb4e);
  const hillFar = new THREE.Color(winter ? 0xbdd2e6 : 0x72b058);
  buildRing({
    rad: 132, segs: 120, rings: 5, baseY: -2,
    peakFn: a => 9 + Math.sin(a * 5.0 + 1.1) * 5.5 + Math.cos(a * 11.0 + 0.4) * 3.2 + Math.sin(a * 19.0) * 1.4 + 4,
    colorFn: (c, t, _h, a) => {
      c.copy(hillLow).lerp(hillTop, t * 0.85).lerp(hillFar, 0.18 + 0.14 * Math.sin(a * 6.0));
      c.lerp(fogCol, Math.pow(1 - t, 2.2) * 0.22);
      return c;
    },
  });
}

/** Жинхэнэ монгол гэрийн бүслүүр, хээтэй эсгий, хээтэй модон хаалга, битүү суусан тооно, яндан. */
const gerCache = {};
function gerTextures(trimHex, winter) {
  const key = `${trimHex}_${winter}`;
  if (gerCache[key]) return gerCache[key];
  const hex = '#' + trimHex.toString(16).padStart(6, '0');
  const darkHex = '#' + new THREE.Color(trimHex).multiplyScalar(0.72).getHexString();

  const wallMap = geo.canvasTexture(1024, 256, (c, w, h) => {
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#eee8dc'); bg.addColorStop(0.16, '#fcf7ee'); bg.addColorStop(0.78, '#f6efe2'); bg.addColorStop(1, '#dfd5c3');
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 4200; i++) {
      c.fillStyle = i % 2 ? 'rgba(180,165,140,0.09)' : 'rgba(255,255,255,0.22)';
      c.fillRect((i * 73) % w, (i * 197) % h, 2 + (i % 5), 1 + (i % 2));
    }
    // Дээд хөх үүлэн хээтэй тууз
    c.fillStyle = hex; c.fillRect(0, 12, w, 24);
    c.fillStyle = darkHex; c.fillRect(0, 12, w, 3); c.fillRect(0, 33, w, 3);
    c.strokeStyle = 'rgba(248,252,255,0.92)'; c.lineWidth = 2.4;
    for (let x = 0; x < w; x += 32) {
      c.beginPath(); c.moveTo(x + 2, 24); c.lineTo(x + 9, 17); c.lineTo(x + 16, 24); c.lineTo(x + 23, 17); c.lineTo(x + 30, 24); c.stroke();
    }
    // Доод алхан хээтэй хормой
    c.fillStyle = hex; c.fillRect(0, h - 38, w, 38);
    c.fillStyle = darkHex; c.fillRect(0, h - 41, w, 4); c.fillRect(0, h - 6, w, 6);
    c.strokeStyle = '#f8f4ea'; c.lineWidth = 3;
    for (let x = 0; x < w; x += 32) {
      c.beginPath(); c.moveTo(x + 4, h - 12); c.lineTo(x + 4, h - 28); c.lineTo(x + 22, h - 28); c.lineTo(x + 22, h - 17); c.lineTo(x + 12, h - 17); c.lineTo(x + 12, h - 22); c.stroke();
    }
    // 3 бүслүүр оосор
    for (const y of [74, 134, 192]) {
      c.fillStyle = 'rgba(110,82,48,0.22)'; c.fillRect(0, y + 6, w, 4);
      c.fillStyle = '#c8a16a'; c.fillRect(0, y, w, 7);
      c.strokeStyle = 'rgba(130,90,42,0.5)'; c.lineWidth = 1.5;
      for (let x = 0; x < w; x += 12) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 6, y + 7); c.stroke(); }
    }
    if (winter) { c.fillStyle = 'rgba(240,247,255,0.45)'; c.fillRect(0, h - 12, w, 12); }
  });
  wallMap.wrapS = THREE.RepeatWrapping;

  const roofMap = geo.canvasTexture(512, 512, (c, w, h) => {
    const cx = w / 2, cy = h / 2;
    const rg = c.createRadialGradient(cx, cy, cx * 0.24, cx, cy, cx);
    rg.addColorStop(0, hex);
    rg.addColorStop(0.06, hex);
    rg.addColorStop(0.09, winter ? '#f5f9fe' : '#fcf8f0');
    rg.addColorStop(0.92, winter ? '#eef4fb' : '#f2eadb');
    rg.addColorStop(1, '#dfd6c6');
    c.fillStyle = rg; c.fillRect(0, 0, w, h);
    c.strokeStyle = winter ? 'rgba(180,200,224,0.24)' : 'rgba(165,148,120,0.18)'; c.lineWidth = 2;
    for (let i = 0; i < 48; i++) {
      const a = i / 48 * Math.PI * 2;
      c.beginPath(); c.moveTo(cx + Math.cos(a) * cx * 0.24, cy + Math.sin(a) * cx * 0.24); c.lineTo(cx + Math.cos(a) * cx, cy + Math.sin(a) * cx); c.stroke();
    }
    c.strokeStyle = 'rgba(180,145,98,0.48)'; c.lineWidth = 4;
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      c.beginPath(); c.moveTo(cx + Math.cos(a) * cx * 0.26, cy + Math.sin(a) * cx * 0.26); c.lineTo(cx + Math.cos(a + 0.25) * cx, cy + Math.sin(a + 0.25) * cx); c.stroke();
    }
    c.strokeStyle = hex; c.lineWidth = 10;
    c.beginPath(); c.arc(cx, cy, cx * 0.96, 0, Math.PI * 2); c.stroke();
  });

  const doorMap = geo.canvasTexture(256, 384, (c, w, h) => {
    const wg = c.createLinearGradient(0, 0, w, 0);
    wg.addColorStop(0, '#c65418'); wg.addColorStop(0.5, '#e87828'); wg.addColorStop(1, '#ba4c14');
    c.fillStyle = wg; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 65; i++) {
      c.fillStyle = i % 2 ? 'rgba(120,40,8,0.08)' : 'rgba(255,205,120,0.08)';
      c.fillRect((i * 19) % w, 0, 2 + (i % 3), h);
    }
    c.strokeStyle = '#923510'; c.lineWidth = 14; c.strokeRect(7, 7, w - 14, h - 14);
    c.fillStyle = '#7e2d0e'; c.fillRect(w / 2 - 4, 14, 8, h - 28);
    for (const sx of [24, w / 2 + 12]) {
      const pw = w / 2 - 36;
      for (const [sy, ph] of [[28, 128], [176, 174]]) {
        c.fillStyle = '#cf5e1c'; c.fillRect(sx, sy, pw, ph);
        c.strokeStyle = '#f5be48'; c.lineWidth = 4; c.strokeRect(sx + 4, sy + 4, pw - 8, ph - 8);
        c.strokeStyle = '#8b3210'; c.lineWidth = 2; c.strokeRect(sx + 12, sy + 12, pw - 24, ph - 24);
        const cx = sx + pw / 2, cy = sy + ph / 2;
        c.fillStyle = sy < 100 ? '#2aa376' : '#ffd548';
        c.beginPath(); c.moveTo(cx, cy - 28); c.lineTo(cx + 24, cy); c.lineTo(cx, cy + 28); c.lineTo(cx - 24, cy); c.closePath(); c.fill();
        c.strokeStyle = sy < 100 ? '#ffd548' : '#b8401e'; c.lineWidth = 3; c.stroke();
        c.beginPath(); c.arc(cx, cy, 7, 0, Math.PI * 2); c.fillStyle = '#fff5cc'; c.fill();
      }
      const hx = sx < w / 2 ? sx + pw - 16 : sx + 16;
      c.strokeStyle = '#ffd55a'; c.lineWidth = 5;
      c.beginPath(); c.arc(hx, h / 2 - 8, 10, 0, Math.PI * 2); c.stroke();
    }
  });

  const archMap = geo.canvasTexture(256, 64, (c, w, h) => {
    c.fillStyle = '#fcf7ee'; c.fillRect(0, 0, w, h);
    c.strokeStyle = hex; c.lineWidth = 6; c.lineCap = 'round';
    c.beginPath();
    c.moveTo(14, h - 14); c.quadraticCurveTo(46, 12, 82, 34);
    c.quadraticCurveTo(106, 48, 128, 14);
    c.quadraticCurveTo(150, 48, 174, 34);
    c.quadraticCurveTo(210, 12, w - 14, h - 14);
    c.stroke();
    for (const [x, y] of [[60, 26], [196, 26], [128, 36]]) {
      c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2); c.fillStyle = hex; c.fill();
    }
  });

  gerCache[key] = { wallMap, roofMap, doorMap, archMap };
  return gerCache[key];
}

export function buildGer(r, trimHex = 0x2c6fc4, winter = false) {
  const s = r / 3.4, grp = new THREE.Group();
  const { wallMap, roofMap, doorMap, archMap } = gerTextures(trimHex, winter);
  const feltMat = map => new THREE.MeshStandardMaterial({ map, roughness: 0.9, metalness: 0 });

  // Хана
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.01, 2.02 * s, 32, 1, false), feltMat(wallMap));
  wall.position.y = 1.01 * s; wall.rotation.y = Math.PI;
  wall.castShadow = wall.receiveShadow = true; grp.add(wall);

  // Огтолсон конус дээвэр: оройн радиус нь тоононы хүрээтэй яг таарч, завсаргүй битүү сууна
  const roofGeo = new THREE.CylinderGeometry(r * 0.27, r * 1.07, 1.28 * s, 32, 1, true);
  const pos = roofGeo.attributes.position, uv = roofGeo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    uv.setXY(i, 0.5 + x / (r * 2.18), 0.5 + z / (r * 2.18));
  }
  const roof = new THREE.Mesh(roofGeo, feltMat(roofMap));
  roof.position.y = 2.64 * s; roof.castShadow = roof.receiveShadow = true; grp.add(roof);

  // Тооно (дээвэр дээрээ яг давхцаж суусан), яндан, хаалганы хүрээ
  const trimParts = [
    geo.part(new THREE.TorusGeometry(r * 1.03, 0.055 * s, 8, 32), trimHex, { y: 2.0 * s, rx: Math.PI / 2 }),
    geo.cyl(r * 0.29, r * 0.305, 0.16 * s, 0xd9641e, { y: 3.30 * s }, 24),
    geo.cyl(r * 0.26, r * 0.26, 0.08 * s, 0x5c361e, { y: 3.31 * s }, 20),
    geo.part(new THREE.TorusGeometry(r * 0.27, 0.045 * s, 8, 24), 0xbe4a14, { y: 3.38 * s, rx: Math.PI / 2 }),
    geo.box(r * 0.50, 0.05 * s, 0.05 * s, 0xf2b242, { y: 3.38 * s }),
    geo.box(0.05 * s, 0.05 * s, r * 0.50, 0xf2b242, { y: 3.38 * s }),
    // Яндан: дээврийн дотроос гарч ирнэ, огт хөвөхгүй
    geo.cyl(0.11 * s, 0.13 * s, 1.65 * s, 0x39404a, { x: 0.32 * s, y: 3.88 * s }, 12),
    geo.cyl(0.16 * s, 0.16 * s, 0.06 * s, 0x2c313a, { x: 0.32 * s, y: 4.72 * s }, 12),
    box(1.42 * s, 1.84 * s, 0.26, 0xa83b1a, { y: 0.92 * s, z: r - 0.02 }),
    box(1.56 * s, 0.12 * s, 0.4, 0x8f5b32, { y: 0.06 * s, z: r + 0.06 }),
  ];
  const frame = new THREE.Mesh(geo.merge(trimParts), softMaterial({ rim: 0.22, roughness: 0.72 }));
  frame.castShadow = frame.receiveShadow = true; grp.add(frame);

  const door = new THREE.Mesh(new THREE.BoxGeometry(1.18 * s, 1.62 * s, 0.08), new THREE.MeshStandardMaterial({ map: doorMap, roughness: 0.62, metalness: 0.05 }));
  door.position.set(0, 0.9 * s, r + 0.11); door.castShadow = door.receiveShadow = true; grp.add(door);

  const arch = new THREE.Mesh(new THREE.PlaneGeometry(1.38 * s, 0.34 * s), new THREE.MeshStandardMaterial({ map: archMap, roughness: 0.85 }));
  arch.position.set(0, 1.87 * s, r + 0.13); grp.add(arch);

  return grp;
}

/** Салхинд найгах өвс. free(x, z): тавьж болох эсэх. */
export function meadow(scene, n, free, rootCol = 0x5ea82a, tipCol = 0xcbf056) {
  const blade = [], col = [], root = new THREE.Color(rootCol), tip = new THREE.Color(tipCol);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, r = 0.03 + i * 0.022, h = 0.21 + (i * 5 % 4) * 0.06, x = Math.cos(a) * r, z = Math.sin(a) * r, w = 0.025, lx = Math.cos(a) * 0.09, lz = Math.sin(a) * 0.09, c = Math.cos(i * 1.3) * w, s = Math.sin(i * 1.3) * w;
    blade.push(x - c, 0, z - s, x + c, 0, z + s, x + lx, h, z + lz);
    for (const k of [root, root, tip]) col.push(k.r, k.g, k.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(blade, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(blade.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const time = { value: 0 }, m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    s.uniforms.uT = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vec2 gp = vec2(instanceMatrix[3][0], instanceMatrix[3][2]); float gust = sin(uT * 1.7 + gp.x * 0.35 + gp.y * 0.2) + 0.5 * sin(uT * 3.1 + gp.x * 1.1);
      transformed.x += gust * 0.16 * position.y; transformed.z += gust * 0.07 * position.y;`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  const im = new THREE.InstancedMesh(g, m, n), o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    let x, z; do { x = (Math.random() - 0.5) * 60; z = (Math.random() - 0.5) * 48 + 2; } while (!free(x, z));
    const s = 0.78 + Math.random() * 0.78; o.position.set(x, 0, z); o.rotation.y = Math.random() * 6.3; o.scale.set(s, s, s); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    im.setColorAt(i, c.setHSL(0.245 + Math.random() * 0.045, 0.65, 0.78 + Math.random() * 0.14));
  }
  im.receiveShadow = true; im.frustumCulled = false; scene.add(im);
  return t => { time.value = t; };
}

/** Зуны агаарт хөвөх наран тоосонцор (ганц Points draw call). */
export function pollen(scene, n = 70) {
  const g = new THREE.BufferGeometry(), base = new Float32Array(n * 3), pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    base[i * 3] = (Math.random() - 0.5) * 32;
    base[i * 3 + 1] = 0.8 + Math.random() * 4.2;
    base[i * 3 + 2] = (Math.random() - 0.5) * 28;
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ map: geo.softDot(), color: 0xfff8d6, size: 0.12, transparent: true, opacity: 0.65, depthWrite: false, blending: THREE.AdditiveBlending }));
  p.frustumCulled = false; scene.add(p);
  return t => {
    for (let i = 0; i < n; i++) {
      const bx = base[i * 3], by = base[i * 3 + 1], bz = base[i * 3 + 2];
      pos[i * 3] = bx + Math.sin(t * 0.45 + i * 1.7) * 0.7;
      pos[i * 3 + 1] = by + Math.sin(t * 0.7 + i * 2.3) * 0.35;
      pos[i * 3 + 2] = bz + Math.cos(t * 0.4 + i * 1.3) * 0.6;
    }
    g.attributes.position.needsUpdate = true;
  };
}

/** Дүр бүрийн доорх зөөлөн сүүдэр: том сүүдэр унтарсан утсан дээр ч хөл нь газартаа байна. */
let blobMat;
export function blob(parent, r, long = 1) {
  blobMat ??= new THREE.MeshBasicMaterial({ map: geo.softDot(), color: 0x1e3814, transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2 * long).rotateX(-Math.PI / 2), blobMat); m.position.y = 0.035; parent.add(m); return m;
}

/** Яндангийн утаа (зөвхөн өвөл), эрвээхэй (зөвхөн зун). */
export function life(scene, chimneys, butterflies = true, smoke = !butterflies) {
  const list = (Array.isArray(chimneys) ? chimneys : [chimneys]).filter(Boolean).map(c => (c.isVector3 ? { pos: c } : c));
  const groups = smoke ? list.map(entry => {
    const dot = geo.softDot();
    const puffs = Array.from({ length: 8 }, (_, i) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: 0xf7f9fb, transparent: true, depthWrite: false }));
      s.off = i / 8;
      scene.add(s);
      return s;
    });
    return { entry, puffs };
  }) : [];
  const wing = new THREE.CircleGeometry(0.11, 10).rotateX(-Math.PI / 2).translate(0.1, 0, 0);
  const flies = (butterflies ? [0xff8ac0, 0xffd23c, 0x7fc4ff, 0xffffff, 0xffa24a] : []).map((c, i) => { const o = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }), a = new THREE.Mesh(wing, m), b = new THREE.Group(); b.add(new THREE.Mesh(wing, m)); b.rotation.y = Math.PI; const l = new THREE.Group(); l.add(a); o.add(l, b); o.l = l; o.b = b; o.c = [-9 + i * 4.6, (i * 7) % 11 - 1]; scene.add(o); return o; });
  return t => {
    for (const { entry, puffs } of groups) {
      const show = entry.active ? !!entry.active() : true;
      const ch = entry.pos;
      for (const s of puffs) {
        s.visible = show;
        if (!show) continue;
        const k = (t * 0.14 + s.off) % 1;
        s.position.set(ch.x + k * k * 1.8 + Math.sin(k * 7 + s.off * 12) * 0.12, ch.y + k * 3.4, ch.z + Math.cos(k * 5 + s.off * 9) * 0.14);
        s.scale.setScalar(0.32 + k * 1.45);
        s.material.opacity = 0.6 * Math.min(1, k * 5.5) * Math.pow(1 - k, 1.15);
      }
    }
    flies.forEach((o, i) => { const a = t * 0.35 + i * 2; o.position.set(o.c[0] + Math.sin(a) * 2.4 + Math.sin(t * 1.9 + i) * 0.3, 0.9 + Math.sin(t * 2.3 + i) * 0.3, o.c[1] + Math.cos(a * 1.3) * 2); o.rotation.y = -a; const f = Math.sin(t * 17 + i) * 0.95; o.l.rotation.z = f; o.b.rotation.z = f; });
  };
}

/** Камерын эргэн тойронд орох цас. Буцаах функц: (цаг, төв, шуурга 0..1). */
export function snowfall(scene, n = 2000) {
  const g = new THREE.BufferGeometry(), a = new Float32Array(n * 3); for (let i = 0; i < a.length; i++) a[i] = Math.random();
  g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { shift: { value: new THREE.Vector3() }, at: { value: new THREE.Vector3() }, storm: { value: 0 }, map: { value: geo.softDot() }, px: { value: 1 } },
    vertexShader: `uniform vec3 shift, at; uniform float storm, px; varying float a;
      void main(){ vec3 b = vec3(34.0, 17.0, 34.0); vec3 p = mod(position * b + shift * (0.75 + 0.5 * fract(position.x * 7.0)) - at, b) + at - b * vec3(0.5, 0.12, 0.5);
        a = step(fract(position.z * 13.0), 0.25 + storm * 0.75); vec4 v = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = min(30.0, (1.0 + storm * 0.9) * px * (0.07 + 0.07 * fract(position.y * 11.0)) / -v.z); }`,
    fragmentShader: 'uniform sampler2D map; varying float a; void main(){ gl_FragColor = vec4(1.0, 1.0, 1.0, texture2D(map, gl_PointCoord).a * a * 0.95); }',
  });
  const o = new THREE.Points(g, m); o.frustumCulled = false; scene.add(o); const u = m.uniforms;
  return (dt, center, storm, height) => { u.shift.value.x += dt * (0.5 + storm * 9); u.shift.value.y -= dt * (1.7 + storm * 4); u.shift.value.z += dt * storm * 2; u.at.value.copy(center); u.storm.value = storm; u.px.value = height * 1.25; };
}

/** Цастай шинэс мод (4 давхар, зөөлөн хэлбэртэй). */
export function forest(scene, mat, spots) {
  const greens = [0x235844, 0x2c6952, 0x34785e, 0x3e8568];
  const g = geo.merge([
    geo.cyl(0.15, 0.23, 1.2, 0x6b4a33, { y: 0.6 }, 8),
    ...[0, 1, 2, 3].flatMap(i => [
      geo.cone(1.38 - i * 0.26, 1.45 - i * 0.12, greens[i], { y: 1.5 + i * 0.74 }, 11),
      geo.cone(1.12 - i * 0.22, 0.96 - i * 0.08, 0xf6fbff, { y: 1.76 + i * 0.74 }, 11),
    ]),
  ]);
  const im = new THREE.InstancedMesh(g, mat, spots.length), o = new THREE.Object3D();
  spots.forEach(([x, y, z, k], i) => { o.position.set(x, y, z); o.scale.setScalar(k); o.rotation.y = i; o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
  im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add(im);
}

/** Generic cached loader for rigged/animated GLB characters (faces -Z matching game.js FRONT = -1). */
const glbCache = new Map();
function loadRiggedGlb(url, cacheKey, fragSnippet, postClone) {
  if (!glbCache.has(cacheKey)) {
    const loader = new GLTFLoader();
    glbCache.set(cacheKey, loader.loadAsync(url).then(gltf => {
      const root = gltf.scene;
      root.traverse(o => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = false;
          if (o.isSkinnedMesh) o.frustumCulled = false;
          o.userData.sharedGlb = true;
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach(m => {
            if (!m) return;
            if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
            for (const tex of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap]) {
              if (tex) { tex.anisotropy = maxAniso; tex.needsUpdate = true; }
            }
            if (fragSnippet) {
              m.onBeforeCompile = s => {
                s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', fragSnippet);
              };
              m.customProgramCacheKey = () => cacheKey;
            }
          });
        }
      });
      return { scene: root, animations: gltf.animations || [] };
    }));
  }
  return glbCache.get(cacheKey).then(src => {
    const wrap = new THREE.Group();
    const model = SkeletonUtils.clone(src.scene);
    model.rotation.y = Math.PI;
    wrap.add(model);
    if (postClone) postClone(wrap, model);
    const mixer = new THREE.AnimationMixer(model);
    const actions = {};
    for (const clip of src.animations) {
      actions[clip.name] = mixer.clipAction(clip);
    }
    const initAct = actions.Idle || actions.TailWagCalm;
    if (initAct) initAct.play();
    return { wrap, mixer, actions };
  });
}

const MARGAD_OPAQUE_FRAG = `float upK = normal.y * 0.5 + 0.5;
    float rimK = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0);
    // Soft Pixar wrap fill: keeps face bright, warm peach & free of olive/grey shadow mud
    vec3 warmFill = diffuseColor.rgb * vec3(0.16, 0.125, 0.105);
    outgoingLight = mix(outgoingLight * vec3(1.10, 1.03, 1.05) + warmFill, outgoingLight * 1.04 + diffuseColor.rgb * vec3(0.05, 0.04, 0.03), smoothstep(0.18, 0.78, upK));
    outgoingLight += diffuseColor.rgb * vec3(0.96, 0.98, 1.0) * rimK * 0.14;
    #include <opaque_fragment>`;

const MARGAD_RECOLOR_FRAG = `#include <map_fragment>
    #ifdef USE_MAP
    if (uDeelRecolor > 0.5) {
      vec3 srgb = pow(max(diffuseColor.rgb, 0.0), vec3(1.0 / 2.2));
      // Right half of 4-quadrant atlas = frontBody + backBody; small bottom-left collar corner of face quadrant avoids green hair leaf clip (vMapUv.y < 0.22)
      float clothZone = max(step(0.49, vMapUv.x), step(vMapUv.x, 0.24) * step(0.22, vMapUv.y) * step(vMapUv.y, 0.50));
      float gExcess = srgb.g - max(srgb.r, srgb.b);
      float gRatio = srgb.g / max(srgb.r + 0.01, 0.01);
      float gMask = clothZone * smoothstep(0.022, 0.080, gExcess) * smoothstep(1.18, 1.62, gRatio);
      float luma = dot(srgb, vec3(0.2126, 0.7152, 0.0722));
      float dShade = clamp(luma / 0.20, 0.34, 1.50);
      vec3 deelLin = uDeelCol * pow(dShade, 1.55);

      // Gold belt/sash/trim only on right half (never touches face or hair clip berry)
      // Skin hands have b/r ~ 0.58 while gold sash has b/r < 0.25 -> zero skin tint
      float yMask = step(0.49, vMapUv.x)
        * smoothstep(0.15, 0.28, srgb.r - srgb.b)
        * smoothstep(0.06, 0.16, srgb.g - srgb.b)
        * smoothstep(0.32, 0.18, srgb.b / max(srgb.r, 0.01))
        * smoothstep(0.18, 0.30, srgb.r)
        * (1.0 - gMask);
      float yShade = clamp(dot(srgb, vec3(0.30, 0.60, 0.10)) / 0.36, 0.38, 1.45);
      vec3 sashLin = uSashCol * pow(yShade, 1.55);

      diffuseColor.rgb = mix(diffuseColor.rgb, deelLin, gMask);
      diffuseColor.rgb = mix(diffuseColor.rgb, sashLin, yMask);
    }
    #endif`;

export function loadMargadModel(url = './models/margad.glb') {
  return loadRiggedGlb(
    url,
    'margad_glb_pixar_v4',
    null,
    (wrap, model) => {
      const uniforms = {
        uDeelRecolor: { value: 0 },
        uDeelCol: { value: new THREE.Color(0x0d5c38) },
        uSashCol: { value: new THREE.Color(0xeaa624) },
      };
      model.traverse(o => {
        if (!o.isMesh) return;
        o.userData.sharedGlb = true;
        const applyMat = m => {
          if (!m) return m;
          const cm = m.clone();
          cm.onBeforeCompile = s => {
            s.uniforms.uDeelRecolor = uniforms.uDeelRecolor;
            s.uniforms.uDeelCol = uniforms.uDeelCol;
            s.uniforms.uSashCol = uniforms.uSashCol;
            s.fragmentShader = s.fragmentShader
              .replace('#include <common>', `#include <common>\nuniform float uDeelRecolor;\nuniform vec3 uDeelCol;\nuniform vec3 uSashCol;`)
              .replace('#include <map_fragment>', MARGAD_RECOLOR_FRAG)
              .replace('#include <opaque_fragment>', MARGAD_OPAQUE_FRAG);
          };
          cm.customProgramCacheKey = () => 'margad_glb_pixar_v4';
          return cm;
        };
        o.material = Array.isArray(o.material) ? o.material.map(applyMat) : applyMat(o.material);
      });
      const hatMount = new THREE.Group();
      hatMount.rotation.y = Math.PI;
      const head = model.getObjectByName('head') || model;
      head.add(hatMount);
      wrap.userData.margadUniforms = uniforms;
      wrap.userData.hatMount = hatMount;
    }
  );
}

const margadHatMat = softMaterial({ rim: 0.25, roughness: 0.68 });
export function applyMargadLook(wrap, { deelKey = 'green', deel = 0x0d5c38, trim = 0xe4b648, sash = 0xeaa624, hat = 'none', winter = false } = {}) {
  const u = wrap?.userData?.margadUniforms;
  if (u) {
    u.uDeelRecolor.value = deelKey === 'green' ? 0 : 1;
    u.uDeelCol.value.setHex(deel);
    u.uSashCol.value.setHex(sash);
  }
  const mount = wrap?.userData?.hatMount;
  if (!mount) return;
  // Clear and dispose previous hat geometries (keep shared hat material)
  while (mount.children.length) {
    const child = mount.children.pop();
    child.traverse(o => {
      if (o.isMesh && o.geometry) o.geometry.dispose();
    });
  }
  const cap = (hat && hat !== 'none') ? hat : (winter ? 'winter' : 'none');
  if (cap === 'none') return;

  const parts = [];
  const halos = [];
  if (cap === 'toorts') {
    const trimCol = trim === 0xffffff ? 0xffc63a : trim;
    parts.push(
      cyl(0.35, 0.43, 0.14, trimCol, { y: 0.60, z: 0.02 }, 28),
      geo.part(new THREE.TorusGeometry(0.365, 0.042, 10, 28), trimCol, { y: 0.55, z: 0.02, rx: Math.PI / 2 }),
      geo.cone(0.345, 0.36, deel, { y: 0.83, z: 0.02 }, 28),
      geo.part(new THREE.TorusGeometry(0.052, 0.015, 8, 16), 0xffd23c, { y: 0.99, z: 0.02, rx: Math.PI / 2 }),
      ball(0.06, 0xd1282b, { y: 1.03, z: 0.02 }, 14)
    );
  } else if (cap === 'flower') {
    const cols = [0xffffff, 0xff8fb4, 0xffe066, 0xb78ef0];
    parts.push(geo.part(new THREE.TorusGeometry(0.335, 0.028, 10, 30), 0x3f9a4a, { y: 0.53, z: 0.005, rx: Math.PI / 2 }));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const fx = Math.cos(a) * 0.342;
      const fy = 0.535;
      const fz = 0.005 + Math.sin(a) * 0.342;
      parts.push(
        ball(0.062, cols[i % cols.length], { x: fx, y: fy, z: fz }, 12),
        ball(0.026, 0xffd84d, { x: Math.cos(a) * 0.388, y: fy + 0.006, z: 0.005 + Math.sin(a) * 0.388 }, 8)
      );
    }
  } else if (cap === 'bunny') {
    parts.push(
      geo.part(new THREE.TorusGeometry(0.38, 0.028, 10, 28, Math.PI), 0xfaf7f2, { y: 0.36, z: 0.02 }),
      ...[-1, 1].flatMap(k => [
        ball(0.095, 0xfaf7f2, { x: k * 0.155, y: 0.94, z: 0.02, sy: 2.5, sz: 0.58, rz: -k * 0.17 }, 18),
        ball(0.052, 0xff9eb8, { x: k * 0.155, y: 0.93, z: -0.028, sy: 3.1, sz: 0.45, rz: -k * 0.17 }, 14),
      ])
    );
  } else if (cap === 'capy') {
    parts.push(
      ball(0.365, 0x2f8fd6, { y: 0.555, z: 0.03, sy: 0.80 }, 26),
      ...[-0.105, 0, 0.105].map(x => ball(0.09, 0xd4f3ff, { x, y: 0.855 + (x ? 0 : 0.035), z: 0.02 }, 12)),
      ...[-1, 1].flatMap(k => [
        ball(0.142, 0x2f8fd6, { x: k * 0.44, y: 0.655, z: 0.02, sx: 1.45, sy: 0.7, sz: 0.4, rz: k * -0.42 }, 14),
        ball(0.09, 0xffa9c4, { x: k * 0.44, y: 0.655, z: -0.038, sx: 1.4, sy: 0.56, sz: 0.3, rz: k * -0.42 }, 12),
        cyl(0.012, 0.016, 0.23, 0x1c4f8c, { x: k * 0.16, y: 0.92, z: 0.02, rz: k * -0.35 }, 8),
        ball(0.048, 0xffd23c, { x: k * 0.21, y: 1.035, z: 0.02 }, 12),
      ])
    );
    halos.push([-0.21, 1.035, 0.02], [0.21, 1.035, 0.02]);
  } else if (cap === 'winter') {
    parts.push(
      ball(0.355, deel, { y: 0.57, z: 0.03, sy: 0.82 }, 24),
      geo.part(new THREE.TorusGeometry(0.35, 0.088, 12, 28), 0xf4efe6, { y: 0.55, z: 0.02, rx: Math.PI / 2 - 0.12 }),
      ball(0.075, 0xf4efe6, { y: 0.88, z: 0.03 }, 14),
      ...[-1, 1].map(k => ball(0.105, 0xf4efe6, { x: k * 0.36, y: 0.36, z: 0.02, sx: 0.52, sy: 1.35 }, 14))
    );
  }
  if (!parts.length) return;
  const hatMesh = new THREE.Mesh(geo.merge(parts), margadHatMat);
  hatMesh.castShadow = true;
  hatMesh.receiveShadow = false;
  hatMesh.userData.sharedGlb = true;
  mount.add(hatMesh);
  for (const [hx, hy, hz] of halos) {
    const h = glowHalo(0xffe066, 0.22, 0.55);
    h.position.set(hx, hy, hz);
    mount.add(h);
  }
}

export function loadMimiModel(url = './models/mimi.glb') {
  return loadRiggedGlb(
    url,
    'mimi_glb_pixar_v1',
    `float upK = normal.y * 0.5 + 0.5;
    float rimK = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0);
    outgoingLight = mix(outgoingLight * 1.05 + diffuseColor.rgb * vec3(0.08, 0.10, 0.13), outgoingLight * 1.03, smoothstep(0.18, 0.78, upK));
    outgoingLight += diffuseColor.rgb * vec3(0.92, 0.97, 1.0) * rimK * 0.22;
    #include <opaque_fragment>`,
    (wrap, model) => {
      // Slightly taller Mimi (~1.42m to antenna tips, ~1.17m head)
      wrap.scale.setScalar(1.11);
      // Soft glowing halos locked to Mimi's yellow antenna tips (follow head animation)
      const head = model.getObjectByName('head');
      for (const s of [-1, 1]) {
        const halo = glowHalo(0xffe066, 0.24, 0.62);
        if (head) {
          halo.position.set(s * 0.20, 0.66, -0.02);
          head.add(halo);
        } else {
          halo.position.set(s * 0.20, 1.24, 0.04);
          wrap.add(halo);
        }
      }
    }
  );
}

export function loadBankharModel(url = './models/bankhar.glb?v=2') {
  return loadRiggedGlb(
    url,
    'bankhar_glb_pixar_v2',
    // Soft daylight fill so black Bankhar fur stays rich and readable (never crushed black)
    `float upK = normal.y * 0.5 + 0.5;
    float rimK = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0);
    outgoingLight = mix(outgoingLight * 1.12 + diffuseColor.rgb * vec3(0.12, 0.11, 0.10), outgoingLight * 1.06 + diffuseColor.rgb * vec3(0.04, 0.04, 0.04), smoothstep(0.15, 0.75, upK));
    outgoingLight += vec3(0.92, 0.95, 1.0) * rimK * 0.16;
    #include <opaque_fragment>`,
    wrap => {
      // Scale 1.456m puppy -> ~0.874m (clear hierarchy: Margad > Mimi > Bankhar)
      wrap.scale.setScalar(0.60);
    }
  );
}

/** Static cached GLB loader for the Mongolian ger (door already faces +Z). */
export const GER_Y_SCALE = 0.82;
const GER_BASE_R = 3.4;
export function gerScaleFor(r = 3.4) {
  return {
    sXZ: r / 0.852,
    sY: (GER_BASE_R / 0.852) * GER_Y_SCALE * (1 + (r - GER_BASE_R) * 0.06),
  };
}
export function loadGerModel(r = 3.4, url = './models/ger.glb') {
  const cacheKey = 'ger_glb_v2';
  if (!glbCache.has(cacheKey)) {
    const loader = new GLTFLoader();
    glbCache.set(cacheKey, loader.loadAsync(url).then(gltf => {
      const root = gltf.scene;
      root.traverse(o => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          o.userData.sharedGlb = true;
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach(m => {
            if (!m) return;
            if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
            for (const tex of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap]) {
              if (tex) { tex.anisotropy = maxAniso; tex.needsUpdate = true; }
            }
          });
        }
      });
      return { scene: root };
    }));
  }
  return glbCache.get(cacheKey).then(src => {
    const wrap = new THREE.Group();
    const model = src.scene.clone(true);
    const { sXZ, sY } = gerScaleFor(r);
    model.scale.set(sXZ, sY, sXZ);
    wrap.add(model);
    return { wrap };
  });
}
