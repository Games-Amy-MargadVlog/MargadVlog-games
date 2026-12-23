// Дүрслэлийн чанар: зөөлөн гэрэлтэй материал, тэнгэр, салхинд найгах өвс, утаа, эрвээхэй.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as geo from '../shared/geo.js';

// Ирмэгийг нь мөлийлгөсөн, илүү гөлгөр хэлбэрүүд
export const box = (w, h, d, color, t) => { const m = Math.min(w, h, d); return m < 0.045 ? geo.box(w, h, d, color, t) : geo.part(new RoundedBoxGeometry(w, h, d, 1, m * 0.24), color, t); };
export const ball = (r, color, t, seg = 14) => geo.ball(r, color, t, Math.min(30, Math.round(seg * 1.5)));
export const cyl = (a, b, h, color, t, seg = 12) => geo.cyl(a, b, h, color, t, Math.max(10, Math.round(seg * 1.4)));

/** Мөлгөр ирмэг нь тэнгэрийн гэрлээр гэрэлтэх материал. legs: алхах хөлтэй мал. */
export function softMaterial({ rim = 0.35, legs } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float rimK = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0);
      outgoingLight += diffuseColor.rgb * vec3(0.85, 0.95, 1.0) * rimK * ${rim.toFixed(2)};
      #include <opaque_fragment>`);
    if (!legs) return;
    s.uniforms.uStep = legs;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 leg; uniform vec2 uStep;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      if (leg.x > 0.0) { float a = sin(uStep.x) * leg.z * uStep.y, dy = transformed.y - leg.x, dz = transformed.z - leg.y; transformed.y = leg.x + dy * cos(a) + dz * sin(a); transformed.z = leg.y + dz * cos(a) - dy * sin(a); }`);
  };
  m.customProgramCacheKey = () => `soft${rim}${!!legs}`;
  return m;
}
/** Хөлийн хэсэгт эргэх цэгийг нь тэмдэглэнэ: hip өндөр, z байрлал, чиглэл. */
export const tagLeg = (g, hip, z, sign) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([hip, z, sign], i * 3); g.setAttribute('leg', new THREE.BufferAttribute(a, 3)); return g; };
export const mergeBeast = parts => geo.merge(parts.map(g => (g.attributes.leg ? g : tagLeg(g, 0, 0, 0))));

export function sky(scene, sunDir, low = 0xccedf7, high = 0x5cadec) {
  const rgb = h => new THREE.Vector3((h >> 16) / 255, (h >> 8 & 255) / 255, (h & 255) / 255);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: sunDir.clone().normalize() }, low: { value: rgb(low) }, high: { value: rgb(high) }, storm: { value: 0 } },
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 d; uniform vec3 sun, low, high; uniform float storm;
      void main(){ vec3 n = normalize(d); float h = clamp(n.y, 0.0, 1.0);
        vec3 c = mix(low, high, pow(h, 0.55));
        float s = max(dot(n, sun), 0.0); c += vec3(1.0, 0.85, 0.55) * (pow(s, 12.0) * 0.22 + pow(s, 500.0) * 1.2);
        c = mix(c, vec3(0.80, 0.85, 0.90), storm); gl_FragColor = vec4(c, 1.0); }`,
  });
  const o = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), m); o.renderOrder = -10; o.frustumCulled = false; scene.add(o); return o;
}

/** Салхинд найгах өвс. free(x, z): тавьж болох эсэх. */
export function meadow(scene, n, free, rootCol = 0x6fa83c, tipCol = 0xb9e06a) {
  const blade = [], col = [], root = new THREE.Color(rootCol), tip = new THREE.Color(tipCol);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, r = 0.03 + i * 0.022, h = 0.2 + (i * 5 % 4) * 0.055, x = Math.cos(a) * r, z = Math.sin(a) * r, w = 0.024, lx = Math.cos(a) * 0.08, lz = Math.sin(a) * 0.08, c = Math.cos(i * 1.3) * w, s = Math.sin(i * 1.3) * w;
    blade.push(x - c, 0, z - s, x + c, 0, z + s, x + lx, h, z + lz);
    for (const k of [root, root, tip]) col.push(k.r, k.g, k.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(blade, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(blade.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const time = { value: 0 }, m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    s.uniforms.uT = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vec2 gp = vec2(instanceMatrix[3][0], instanceMatrix[3][2]); float gust = sin(uT * 1.7 + gp.x * 0.35 + gp.y * 0.2) + 0.5 * sin(uT * 3.1 + gp.x * 1.1);
      transformed.x += gust * 0.16 * position.y; transformed.z += gust * 0.07 * position.y;`);
    // Хоёр талдаа ижил гэрэлтэй
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  const im = new THREE.InstancedMesh(g, m, n), o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    let x, z; do { x = (Math.random() - 0.5) * 60; z = (Math.random() - 0.5) * 48 + 2; } while (!free(x, z));
    const s = 0.75 + Math.random() * 0.75; o.position.set(x, 0, z); o.rotation.y = Math.random() * 6.3; o.scale.set(s, s, s); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    im.setColorAt(i, c.setHSL(0.24 + Math.random() * 0.05, 0.5, 0.82 + Math.random() * 0.12));
  }
  im.receiveShadow = true; im.frustumCulled = false; scene.add(im);
  return t => { time.value = t; };
}

/** Дүр бүрийн доорх зөөлөн сүүдэр: том сүүдэр унтарсан утсан дээр ч хөл нь газартаа байна. */
let blobMat;
export function blob(parent, r, long = 1) {
  blobMat ??= new THREE.MeshBasicMaterial({ map: geo.softDot(), color: 0x1f3a12, transparent: true, opacity: 0.38, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2 * long).rotateX(-Math.PI / 2), blobMat); m.position.y = 0.035; parent.add(m); return m;
}

/** Яндангийн утаа, эрвээхэй. */
export function life(scene, chimney, butterflies = true) {
  const dot = geo.softDot(), puffs = Array.from({ length: 7 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: 0xf4f6f8, transparent: true, depthWrite: false })); s.off = i / 7; scene.add(s); return s; });
  const wing = new THREE.CircleGeometry(0.11, 10).rotateX(-Math.PI / 2).translate(0.1, 0, 0);
  const flies = (butterflies ? [0xff8ac0, 0xffd23c, 0x7fc4ff, 0xffffff, 0xffa24a] : []).map((c, i) => { const o = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }), a = new THREE.Mesh(wing, m), b = new THREE.Group(); b.add(new THREE.Mesh(wing, m)); b.rotation.y = Math.PI; const l = new THREE.Group(); l.add(a); o.add(l, b); o.l = l; o.b = b; o.c = [-9 + i * 4.6, (i * 7) % 11 - 1]; scene.add(o); return o; });
  return t => {
    for (const s of puffs) { const k = (t * 0.16 + s.off) % 1; s.position.set(chimney.x + k * k * 1.6, chimney.y + k * 3, chimney.z + Math.sin(k * 5 + s.off * 9) * 0.15); s.scale.setScalar(0.35 + k * 1.3); s.material.opacity = 0.65 * Math.min(1, k * 6) * (1 - k); }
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
/** Цастай шинэс мод. */
export function forest(scene, mat, spots) {
  const g = geo.merge([geo.cyl(0.16, 0.22, 1.1, 0x6a4a34, { y: 0.55 }, 7), ...[0, 1, 2].flatMap(i => [geo.cone(1.25 - i * 0.3, 1.5, 0x2f6a52, { y: 1.6 + i * 0.85 }, 9), geo.cone(1.02 - i * 0.26, 1.08, 0xf6fbff, { y: 1.86 + i * 0.85 }, 9)])]);
  const im = new THREE.InstancedMesh(g, mat, spots.length), o = new THREE.Object3D();
  spots.forEach(([x, y, z, k], i) => { o.position.set(x, y, z); o.scale.setScalar(k); o.rotation.y = i; o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add(im);
}
