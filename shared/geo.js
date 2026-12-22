import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Өнгөтэй, байрлуулсан нэг хэсэг. t = {x,y,z, rx,ry,rz, s | sx,sy,sz} */
export function part(geo, color, t = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const e = new THREE.Euler(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0);
  g.applyMatrix4(new THREE.Matrix4().compose(
    new THREE.Vector3(t.x ?? 0, t.y ?? 0, t.z ?? 0), new THREE.Quaternion().setFromEuler(e),
    new THREE.Vector3(t.sx ?? t.s ?? 1, t.sy ?? t.s ?? 1, t.sz ?? t.s ?? 1)));
  const n = g.attributes.position.count, c = new THREE.Color(color), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
  return g;
}
export const merge = parts => mergeGeometries(parts);
export const box = (w, h, d, color, t) => part(new THREE.BoxGeometry(w, h, d), color, t);
export const cyl = (r1, r2, h, color, t, seg = 12) => part(new THREE.CylinderGeometry(r1, r2, h, seg), color, t);
export const ball = (r, color, t, seg = 14) => part(new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7)), color, t);
export const cone = (r, h, color, t, seg = 8) => part(new THREE.ConeGeometry(r, h, seg), color, t);

const UP = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
/** 1 урттай цилиндрийг a, b цэгийн хооронд тавина. */
export function stretch(mesh, a, b) {
  dir.subVectors(b, a);
  const len = dir.length() || 1e-4;
  mesh.position.addVectors(a, b).multiplyScalar(0.5);
  mesh.scale.set(1, len, 1);
  mesh.quaternion.setFromUnitVectors(UP, dir.divideScalar(len));
}

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export const softDot = () => canvasTexture(32, 32, g => {
  const r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0, '#fff'); r.addColorStop(0.5, 'rgba(255,255,255,.75)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 32, 32);
});

/** Тоосонцор: burst() дуудахад цацарна. */
export class Particles {
  constructor(scene, n, size, { gravity = 9, opacity = 0.9, additive = false } = {}) {
    this.n = n; this.next = 0; this.gravity = gravity;
    this.v = Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, life: 0 }));
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 3).fill(-9999), 3);
    this.col = new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3);
    g.setAttribute('position', this.pos); g.setAttribute('color', this.col);
    const p = new THREE.Points(g, new THREE.PointsMaterial({ map: softDot(), size, vertexColors: true, transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
    p.frustumCulled = false;
    scene.add(p);
  }
  burst(count, at, color, power, life = 0.7) {
    const c = new THREE.Color(color), r = () => Math.random() - 0.5;
    for (let i = 0; i < count; i++) {
      const k = this.next = (this.next + 1) % this.n;
      this.pos.setXYZ(k, at.x + r() * 0.2, at.y + r() * 0.2, at.z + r() * 0.2);
      this.col.setXYZ(k, c.r, c.g, c.b);
      Object.assign(this.v[k], { x: r() * power * 2, y: (r() + 0.25) * power * 2, z: r() * power * 1.4, life: life * (0.5 + Math.random() * 0.7) });
    }
    this.col.needsUpdate = true;
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      const v = this.v[i];
      if (v.life <= 0) continue;
      v.life -= dt; v.y -= this.gravity * dt;
      if (v.life <= 0) this.pos.setXYZ(i, 0, -9999, 0);
      else this.pos.setXYZ(i, this.pos.getX(i) + v.x * dt, this.pos.getY(i) + v.y * dt, this.pos.getZ(i) + v.z * dt);
    }
    this.pos.needsUpdate = true;
  }
}
