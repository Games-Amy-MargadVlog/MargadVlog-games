// Монгол идээ: бүтэн хэлбэрийг x=0 хавтгайгаар хоёр хувааж, огтлолын зургийг наана.
import * as THREE from 'three';
import { merge, box, cyl, ball, part, canvasTexture } from '../shared/geo.js';

const rand = (i, k = 1) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return x - Math.floor(x); };
const inside = (rim, flesh, extra) => canvasTexture(256, 256, c => { c.fillStyle = rim; c.fillRect(0, 0, 256, 256); c.fillStyle = flesh; c.beginPath(); c.arc(128, 128, 116, 0, 7); c.fill(); extra?.(c); });
const dots = (c, n, color, r0, r1) => { c.fillStyle = color; for (let i = 0; i < n; i++) { const a = rand(i) * 7, d = Math.sqrt(rand(i, 2)) * 104; c.beginPath(); c.ellipse(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, r0 + rand(i, 3) * r1, (r0 + rand(i, 3) * r1) * 0.7, a, 0, 7); c.fill(); } };
/** Зургийн хажуугаас эхэлж сунгасан хавтан: z зузаантай, ирмэг нь дугуй. */
const slab = (pts, depth, color, bevel = 0.1) => { const s = new THREE.Shape(); s.moveTo(...pts[0]); for (const p of pts.slice(1)) s.lineTo(...p); s.closePath(); return part(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3 }), color, { z: -depth / 2 }); };
const round = (w, h, r, n = 6) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sy], q) => Array.from({ length: n }, (_, i) => { const a = (q + i / (n - 1)) * Math.PI / 2; return [sx * (w - r) + Math.cos(a) * r, sy * (h - r) + Math.sin(a) * r]; }));

/** Чимэглэлийг ар талд нь ч давтана. */
const both = ps => [...ps, ...ps.map(p => p.clone().rotateY(Math.PI))];

export const FOODS = [
  { name: 'Ааруул', pts: 10, r: 0.85, juice: 0xfff6df, cut: inside('#efdcae', '#fff8e6', c => dots(c, 40, '#ecdcb6', 2, 4)),
    whole: () => [part(new THREE.CylinderGeometry(0.95, 1.02, 0.5, 28), 0xf6e8c4, { rx: Math.PI / 2 }), ...both([0.76, 0.5, 0.24].map((r, i) => part(new THREE.TorusGeometry(r, 0.075, 8, 28), i % 2 ? 0xf0dcae : 0xe6cd98, { z: 0.27 }))), ...Array.from({ length: 12 }, (_, i) => ball(0.09, 0xe6cd98, { x: Math.cos(i * Math.PI / 6) * 0.93, y: Math.sin(i * Math.PI / 6) * 0.93, z: 0.2 }, 8))] },
  { name: 'Бяслаг', pts: 10, r: 0.95, juice: 0xfff0c0, cut: inside('#ecc777', '#fff3cc', c => { dots(c, 24, '#f0d892', 5, 9); }),
    whole: () => [slab(round(1.15, 0.72, 0.26), 0.6, 0xf7dd9a), ...both([...[-0.72, -0.24, 0.24, 0.72].map(x => box(0.05, 1.3, 0.04, 0xe3bf6c, { x, z: 0.42 })), ...[-0.36, 0, 0.36].map(y => box(2.1, 0.05, 0.04, 0xe3bf6c, { y, z: 0.42 }))])] },
  { name: 'Боорцог', pts: 10, r: 0.85, juice: 0xf0b050, cut: inside('#b8691f', '#ffe2a0', c => dots(c, 46, '#e9b860', 4, 8)),
    whole: () => [slab([[-1.3, 0], [-0.25, 0.72], [0.25, 0.72], [1.3, 0], [0.25, -0.72], [-0.25, -0.72]], 0.34, 0xd98a2e, 0.2), ...both([box(1.1, 0.13, 0.12, 0x8a4a14, { z: 0.36 }), ball(0.3, 0xe7a044, { x: 0.65, z: 0.24, sy: 0.7, sz: 0.5 }), ball(0.3, 0xe7a044, { x: -0.65, z: 0.24, sy: 0.7, sz: 0.5 })])] },
  { name: 'Бууз', pts: 15, r: 0.92, juice: 0xc07a4a, cut: inside('#f7ead2', '#a5623c', c => { dots(c, 60, '#7d4326', 4, 8); dots(c, 16, '#8fb35a', 3, 4); }),
    whole: () => [ball(0.98, 0xfbf0dc, { sy: 0.72, y: -0.12 }, 26), ...Array.from({ length: 14 }, (_, i) => { const a = i / 14 * Math.PI * 2; return ball(0.17, i % 2 ? 0xf0dfc2 : 0xfffaf0, { x: Math.cos(a) * 0.46, z: Math.sin(a) * 0.46, y: 0.46, sy: 1.7, rz: Math.cos(a) * 0.7, rx: -Math.sin(a) * 0.7 }, 8); }), part(new THREE.TorusGeometry(0.2, 0.1, 8, 16), 0xf0dfc2, { rx: Math.PI / 2, y: 0.72 }), ball(0.17, 0x9b5a35, { y: 0.68 }, 8)] },
  { name: 'Өрөм', pts: 15, r: 0.85, juice: 0xfff3c4, cut: inside('#f2d27c', '#fffbe8', c => { c.strokeStyle = '#efcf80'; c.lineWidth = 11; c.beginPath(); for (let a = 0; a < 19; a += 0.15) c.lineTo(128 + Math.cos(a) * a * 5.6, 128 + Math.sin(a) * a * 5.6); c.stroke(); }),
    whole: () => [part(new THREE.CylinderGeometry(0.62, 0.62, 2.1, 26), 0xffeeb6, { rz: Math.PI / 2 }), ...[-0.8, -0.35, 0.3, 0.75].map((x, i) => part(new THREE.TorusGeometry(0.6, 0.07, 8, 26), i % 2 ? 0xf6d98c : 0xfff8dc, { x, ry: Math.PI / 2 })), box(2, 0.12, 0.3, 0xf3d283, { y: 0.6, z: 0.12 })] },
  { name: 'Ул боов', pts: 10, r: 0.95, juice: 0xe8a04a, cut: inside('#a85a1c', '#ffdf9c', c => dots(c, 54, '#e7b25c', 4, 7)),
    whole: () => [slab(round(1.35, 0.62, 0.6, 9), 0.4, 0xc9772a, 0.16), ...both([slab(round(1.02, 0.36, 0.34, 9), 0.1, 0xe59c45, 0.04).translate(0, 0, 0.36), ...[-0.62, 0, 0.62].map(x => part(new THREE.TorusGeometry(0.2, 0.055, 6, 18), 0x9b5316, { x, z: 0.48 }))])] },
];

for (const k of FOODS) k.cutMat = new THREE.MeshStandardMaterial({ map: k.cut, roughness: 0.6, side: THREE.DoubleSide });

/** Бүтэн геометрийг x=0-ээр хоёр хуваана: [[арьс, огтлол] баруун, зүүн]. */
export function halves(k) {
  const geo = merge(k.whole()), P = geo.attributes.position, N = geo.attributes.normal, C = geo.attributes.color, edge = [];
  const vert = i => [P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i), C.getX(i), C.getY(i), C.getZ(i)], mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const side = s => {
    const out = [];
    for (let i = 0; i < P.count; i += 3) {
      const tri = [vert(i), vert(i + 1), vert(i + 2)], poly = [];
      tri.forEach((a, j) => { const b = tri[(j + 1) % 3], ia = a[0] * s >= 0, ib = b[0] * s >= 0; if (ia) poly.push(a); if (ia !== ib) { const m = mix(a, b, a[0] / (a[0] - b[0])); poly.push(m); if (s > 0) edge.push(m); } });
      for (let j = 2; j < poly.length; j++) out.push(...poly[0], ...poly[j - 1], ...poly[j]);
    }
    const g = new THREE.BufferGeometry(), n = out.length / 9, take = o => { const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let q = 0; q < 3; q++) a[i * 3 + q] = out[i * 9 + o + q]; return new THREE.BufferAttribute(a, 3); };
    g.setAttribute('position', take(0)); g.setAttribute('normal', take(3)); g.setAttribute('color', take(6)); return g;
  };
  const right = side(1), left = side(-1);
  // Огтлолын гадна хүрээ: өнцөг бүрийн хамгийн хол цэг
  const cy = (Math.max(...edge.map(e => e[1])) + Math.min(...edge.map(e => e[1]))) / 2, cz = (Math.max(...edge.map(e => e[2])) + Math.min(...edge.map(e => e[2]))) / 2, R = 48, far = Array(R).fill(0);
  for (const e of edge) { const a = Math.atan2(e[1] - cy, e[2] - cz), i = ((Math.round(a / (2 * Math.PI) * R) % R) + R) % R; far[i] = Math.max(far[i], Math.hypot(e[1] - cy, e[2] - cz)); }
  for (let i = 0; i < R; i++) if (!far[i]) { let p = i, q = i, dp = 0, dq = 0; while (!far[(p + R) % R] && dp < R) { p--; dp++; } while (!far[q % R] && dq < R) { q++; dq++; } const a = (p % R + R) % R, b = q % R, step = 2 * Math.PI / R, ax = far[a], bx = far[b], w = (dp + dq) * step, t = dp * step; far[i] = -(ax * bx * Math.sin(w)) / -(ax * Math.sin(t) + bx * Math.sin(w - t) || 1); }
  const pos = [], uv = [], nor = [], pt = i => { const a = (i % R) / R * 2 * Math.PI, d = far[i % R]; return [0, cy + Math.sin(a) * d, cz + Math.cos(a) * d, 0.5 + Math.cos(a) * 0.49, 0.5 + Math.sin(a) * 0.49]; };
  for (let i = 0; i < R; i++) for (const v of [[0, cy, cz, 0.5, 0.5], pt(i), pt(i + 1)]) { pos.push(v[0], v[1], v[2]); uv.push(v[3], v[4]); nor.push(1, 0, 0); }
  const cap = s => { const turn = a => s > 0 ? a : Array.from({ length: a.length / 9 }, (_, i) => [0, 6, 3].flatMap(q => a.slice(i * 9 + q, i * 9 + q + 3))).flat(), turnUv = a => s > 0 ? a : Array.from({ length: a.length / 6 }, (_, i) => [0, 4, 2].flatMap(q => a.slice(i * 6 + q, i * 6 + q + 2))).flat(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(turn(pos), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(turnUv(uv), 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor.map(v => v * -s), 3)); return g; };
  k.whole3d = geo; return [[right, cap(1)], [left, cap(-1)]];
}
