// Шагайн жинхэнэ хэлбэр: хоёр үзүүртээ хос дамартай, голдоо нарийн. Томьёогоор дүрсэлж, гадаргууг нь тор болгоно.
// Тэнхлэг: x урт, y зузаан (дээш = өргөн гүдгэр тал), z өргөн (нарийн хоёр тал).
import * as THREE from 'three';

const { hypot, abs, min, max } = Math, mix = (a, b, t) => a + (b - a) * t;
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * h * k / 6; }, smax = (a, b, k) => -smin(-a, -b, k);
/** z тэнхлэгтэй, ирмэг нь мөлгөр дугуй (дамар). */
const wheel = (x, y, z, cx, cy, cz, r, h, e) => { const a = hypot(x - cx, y - cy) - r + e, b = abs(z - cz) - h + e; return min(max(a, b), 0) + hypot(max(a, 0), max(b, 0)) - e; };
const egg = (x, y, z, cx, cy, cz, rx, ry, rz) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k = hypot(a, b, c); return (k - 1) * min(rx, ry, rz); };
function bone(x, y, z) {
  // Дээд үзүүрийн том хос дамар, доод үзүүрийн жижиг хос дамар
  let d = smin(wheel(x, y, z, 0.5, -0.02, 0.36, 0.5, 0.2, 0.13), wheel(x, y, z, 0.44, -0.02, -0.36, 0.47, 0.2, 0.13), 0.12);
  d = smin(d, wheel(x, y, z, 0.42, 0, 0, 0.36, 0.4, 0.1), 0.14);
  let e = smin(wheel(x, y, z, -0.56, 0, 0.29, 0.41, 0.24, 0.13), wheel(x, y, z, -0.52, 0, -0.29, 0.39, 0.24, 0.13), 0.12);
  e = smin(e, wheel(x, y, z, -0.5, 0, 0, 0.33, 0.36, 0.1), 0.14);
  // Бие, өргөн гүдгэр тал
  let q = smin(smin(d, e, 0.2), egg(x, y, z, -0.04, 0.02, 0, 0.62, 0.4, 0.47), 0.2);
  q = smin(q, egg(x, y, z, -0.02, 0.3, 0, 0.74, 0.32, 0.44), 0.14);
  // Өргөн хонхор тал: голд нь гүн хонхор
  q = smax(q, -egg(x, y, z, -0.04, -0.54, 0.02, 0.33, 0.42, 0.36), 0.12);
  // Нарийн талууд: нэг нь муруй хонхортой, нөгөө нь тэгшхэн
  q = smax(q, -egg(x + (y + 0.1) * 0.5, y, z, -0.02, -0.02, 0.74, 0.34, 0.44, 0.42), 0.18);
  return smax(q, -egg(x, y, z, -0.06, -0.1, -0.74, 0.26, 0.24, 0.16), 0.14);
}
/** Гадаргууг жигд тор болгоно (surface nets). size: уртын хэмжээ. */
export function shagaiGeo(size = 0.4, step = 0.075) {
  const lo = [-1.12, -0.66, -0.74], n = [2.3, 1.32, 1.48].map(v => Math.ceil(v / step) + 1), at = (i, j, k) => i + n[0] * (j + n[1] * k);
  const f = new Float32Array(n[0] * n[1] * n[2]), id = new Int32Array(f.length).fill(-1), pos = [], nor = [], col = [], idx = [];
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) f[at(i, j, k)] = bone(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step);
  const light = new THREE.Color(0xf6e3bd), dark = new THREE.Color(0x9c6732), c = new THREE.Color(), h = 0.02;
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let s = 0, x = 0, y = 0, z = 0;
    for (let e = 0; e < 12; e++) {
      const ax = e >> 2, u = e & 1, v = (e >> 1) & 1, a = ax === 0 ? [0, u, v] : ax === 1 ? [u, 0, v] : [u, v, 0], b = a.slice(); b[ax] = 1;
      const p = f[at(i + a[0], j + a[1], k + a[2])], q = f[at(i + b[0], j + b[1], k + b[2])]; if (p < 0 === q < 0) continue;
      const t = p / (p - q); x += mix(a[0], b[0], t); y += mix(a[1], b[1], t); z += mix(a[2], b[2], t); s++;
    }
    if (!s) continue;
    x = lo[0] + (i + x / s) * step; y = lo[1] + (j + y / s) * step; z = lo[2] + (k + z / s) * step;
    const g = new THREE.Vector3(bone(x + h, y, z) - bone(x - h, y, z), bone(x, y + h, z) - bone(x, y - h, z), bone(x, y, z + h) - bone(x, y, z - h)).normalize();
    // Хонхор газар бараан, товгор нь цайвар
    const open = bone(x + g.x * 0.22, y + g.y * 0.22, z + g.z * 0.22) / 0.22; c.copy(dark).lerp(light, Math.min(1, max(0, (open - 0.45) / 0.55)));
    id[at(i, j, k)] = pos.length / 3; pos.push(x * size / 2, y * size / 2, z * size / 2); nor.push(g.x, g.y, g.z); col.push(c.r, c.g, c.b);
  }
  const quad = (a, b, c2, d, flip) => (flip ? idx.push(a, c2, b, a, d, c2) : idx.push(a, b, c2, a, c2, d));
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const p = f[at(i, j, k)] < 0;
    if (p !== f[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !p);
    if (p !== f[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !p);
    if (p !== f[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !p);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
}
