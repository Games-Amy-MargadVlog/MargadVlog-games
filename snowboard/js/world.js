import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const HALF = 11;           // замын хагас өргөн (м)
export const RAMP = { length: 6, height: 1.5, half: 2.7 };
const SLOPE = 0.26, CHUNK = 40, AHEAD = 280, ROWS = 20;
const FOG = 0xd3e8f6;

/** Ижил seed ижил зам үүсгэнэ (mulberry32). */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** d = туулсан зай (-z), u = замын голоос хажуу тийш (+ баруун). */
export const center = d => 11 * Math.sin(d * 0.008) + 6 * Math.sin(d * 0.019);
export const centerSlope = d => 0.088 * Math.cos(d * 0.008) + 0.114 * Math.cos(d * 0.019);
export function ground(u, d) {
  let h = -SLOPE * d + 0.8 * Math.sin(d * 0.05) + 0.35 * Math.sin(d * 0.11 + 1) + 0.2 * Math.sin(u * 0.35 + d * 0.06);
  const a = Math.abs(u) - HALF - 0.8;
  if (a > 0) {
    h += a < 4 ? a * a * 0.09 : 1.44 + (a - 4) * 0.32;
    h += Math.min(1, a / 6) * (Math.sin(u * 0.27 + d * 0.13) + Math.sin(u * 0.11 - d * 0.21)) * 0.7;
  }
  return h;
}

const paint = (geo, color) => {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g;
};
const at = (g, x, y, z) => g.translate(x, y, z);
const cone = (r, h, y, color, seg = 7) => paint(at(new THREE.ConeGeometry(r, h, seg), 0, y, 0), color);

function treeGeometry() {
  const parts = [paint(at(new THREE.CylinderGeometry(0.16, 0.22, 1.2, 6), 0, 0.4, 0), 0x5b3a26)];
  [[1.5, 1.9, 1.7], [1.15, 1.7, 2.8], [0.78, 1.5, 3.85]].forEach(([r, h, y], i) => {
    parts.push(cone(r, h, y, [0x1f5a47, 0x256a52, 0x2c785c][i]));
    // Мөчир дээрх цас
    parts.push(cone(r * 0.66, h * 0.67, y + h * 0.19, 0xf6fbff));
  });
  return mergeGeometries(parts);
}
function rockGeometry() {
  const rough = (r, color, squash) => {
    const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const s = 1 + 0.16 * Math.sin(p.getX(i) * 7 + p.getY(i) * 5 + p.getZ(i) * 9);
      p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * squash, p.getZ(i) * s);
    }
    g.computeVertexNormals();
    return paint(g, color);
  };
  return mergeGeometries([at(rough(0.95, 0x6a7384, 0.75), 0, 0.2, 0), at(rough(0.7, 0xf6fbff, 0.45), 0, 0.68, 0), at(rough(0.5, 0x7b8495, 0.8), 0.95, 0.1, 0.2)]);
}
function logGeometry(len) {
  const g = r => new THREE.CylinderGeometry(r, r, len, 10).rotateZ(Math.PI / 2);
  const parts = [paint(at(g(0.32), 0, 0.3, 0), 0x7d4d2d), paint(at(new THREE.CylinderGeometry(0.24, 0.24, len * 0.96, 8).rotateZ(Math.PI / 2), 0, 0.46, 0), 0xf6fbff)];
  for (const s of [-1, 1]) parts.push(paint(at(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 10).rotateZ(Math.PI / 2), s * len / 2, 0.3, 0), 0xe2b27c));
  return mergeGeometries(parts);
}
function fenceGeometry() {
  // Улаан цагаан хаалт: заавал дээгүүр нь үсэрнэ
  const parts = [], n = 16, w = (HALF * 2 + 1) / n;
  for (let i = 0; i < n; i++) parts.push(paint(at(new THREE.BoxGeometry(w, 0.34, 0.12), (i - n / 2 + 0.5) * w, 0.5, 0), i % 2 ? 0xffffff : 0xe8321f));
  for (let i = 0; i <= 6; i++) parts.push(paint(at(new THREE.BoxGeometry(0.1, 0.9, 0.1), (i / 6 - 0.5) * (HALF * 2 + 1), 0.2, 0.08), 0x39424f));
  return mergeGeometries(parts);
}
function rampGeometry() {
  const { length: L, height: H, half: W } = RAMP;
  const wedge = (w, dy) => {
    const s = new THREE.Shape();
    s.moveTo(0, -0.6); s.lineTo(L, -0.6); s.lineTo(L, H + dy); s.quadraticCurveTo(L * 0.55, H * 0.36 + dy, 0, dy); s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: w * 2, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -w).rotateY(Math.PI / 2);
  };
  return mergeGeometries([paint(wedge(W, 0), 0x2f8fe0), paint(wedge(W - 0.35, 0.03), 0xffffff), paint(at(new THREE.BoxGeometry(W * 2, 0.12, 0.35), 0, H + 0.02, -L + 0.18), 0xf4451f)]);
}
function starGeometry() {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.22 : 0.48, a = i * Math.PI / 5 + Math.PI / 2;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 }).translate(0, 0, -0.05);
}
function gerGeometry() {
  return mergeGeometries([
    paint(at(new THREE.CylinderGeometry(3, 3, 1.9, 24), 0, 0.9, 0), 0xf4efe4),
    paint(at(new THREE.CylinderGeometry(3.05, 3.05, 0.16, 24), 0, 1.5, 0), 0x2c6fc4),
    paint(at(new THREE.CylinderGeometry(3.05, 3.05, 0.1, 24), 0, 0.7, 0), 0xb5834e),
    paint(at(new THREE.CylinderGeometry(0.6, 3.2, 1.3, 24), 0, 2.45, 0), 0xffffff),
    paint(at(new THREE.CylinderGeometry(0.62, 0.62, 0.16, 16), 0, 3.12, 0), 0xe06a1c),
    paint(at(new THREE.CylinderGeometry(0.12, 0.12, 1.5, 8), 0, 3.7, 0), 0x3b414b),
    paint(at(new THREE.BoxGeometry(1.1, 1.6, 0.2), 0, 0.8, 3), 0xe06a1c),
    paint(at(new THREE.BoxGeometry(0.7, 1.2, 0.22), 0, 0.8, 3.02), 0x2c6fc4),
  ]);
}

function snowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    g.fillStyle = 'rgba(120,165,215,.13)'; g.fillRect(x, 0, 6, 256);
    g.fillStyle = 'rgba(120,165,215,.06)'; g.fillRect(x + 6, 0, 4, 256);
  }
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '130,170,215'},.25)`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const COLS = [];
for (let u = -80; u <= 80; u += Math.abs(u) < 22 ? 1.6 : 4.5) COLS.push(u);

export class World {
  constructor(scene) {
    this.scene = scene;
    this.geo = { tree: treeGeometry(), rock: rockGeometry(), log: logGeometry(8), fence: fenceGeometry(), ramp: rampGeometry(), star: starGeometry(), ger: gerGeometry() };
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
    this.starMat = new THREE.MeshStandardMaterial({ color: 0xffc21a, emissive: 0xc06a00, emissiveIntensity: 0.55, roughness: 0.35 });
    this.snowMat = new THREE.MeshStandardMaterial({ map: snowTexture(), vertexColors: true, roughness: 0.95 });
    this.markerGeo = mergeGeometries([paint(at(new THREE.CylinderGeometry(0.06, 0.06, 1.7, 6), 0, 0.7, 0), 0xf4451f), paint(at(new THREE.CylinderGeometry(0.075, 0.075, 0.3, 6), 0, 1.3, 0), 0xffffff)]);
    this.chunks = [];
    this.items = [];
    this.gerParts = null;
    this.gerFailed = false;
    this.activeChimneys = [];
    const sc = document.createElement('canvas'); sc.width = sc.height = 64;
    const sg = sc.getContext('2d'), rg = sg.createRadialGradient(32, 32, 2, 32, 32, 30);
    rg.addColorStop(0, 'rgba(255,255,255,0.92)'); rg.addColorStop(0.5, 'rgba(244,248,252,0.55)'); rg.addColorStop(1, 'rgba(244,248,252,0)');
    sg.fillStyle = rg; sg.fillRect(0, 0, 64, 64);
    const smokeTex = new THREE.CanvasTexture(sc);
    this.gerSmoke = Array.from({ length: 48 }, (_, i) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0xf4f8fc, transparent: true, depthWrite: false }));
      sp.visible = false;
      sp.off = (i % 4) / 4;
      this.scene.add(sp);
      return sp;
    });
    this.loadGerGlb();
    this.buildSky();
    this.reset(false);
  }

  loadGerGlb() {
    new GLTFLoader().loadAsync(new URL('../../margad/models/ger.glb', import.meta.url).href).then(gltf => {
      gltf.scene.updateMatrixWorld(true);
      const parts = [];
      gltf.scene.traverse(o => {
        if (!o.isMesh) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach(m => {
          if (!m) return;
          if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
          for (const tex of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap]) {
            if (tex) { tex.anisotropy = 8; tex.needsUpdate = true; }
          }
        });
        const im = new THREE.InstancedMesh(o.geometry, o.material, 24);
        im.castShadow = im.receiveShadow = true;
        im.frustumCulled = false;
        im.count = 0;
        im.visible = false;
        this.scene.add(im);
        parts.push({ im, local: o.matrixWorld.clone() });
      });
      this.gerParts = parts;
      this.syncGers();
    }).catch(err => {
      this.gerFailed = true;
      this.syncGers();
      console.warn('Could not load ger.glb:', err);
    });
  }

  syncGers() {
    const tmp = new THREE.Matrix4();
    const mats = [];
    this.activeChimneys = [];
    for (const c of this.chunks) {
      c.gers.visible = this.gerFailed && c.hasGers;
      if (!c.hasGers) continue;
      for (let i = 0; i < 2; i++) {
        if (mats.length < 24) mats.push(c.gerMats[i]);
        this.activeChimneys.push(c.gerChimneys[i]);
      }
    }
    if (!this.gerParts) return;
    for (const { im, local } of this.gerParts) {
      for (let i = 0; i < mats.length; i++) {
        tmp.multiplyMatrices(mats[i], local);
        im.setMatrixAt(i, tmp);
      }
      im.count = mats.length;
      im.visible = mats.length > 0;
      im.instanceMatrix.needsUpdate = true;
    }
  }

  buildSky() {
    const { scene } = this;
    scene.fog = new THREE.Fog(FOG, 90, 275);
    this.back = new THREE.Group();
    scene.add(this.back);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(800, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { sun: { value: new THREE.Vector3(0.55, 0.42, -0.72).normalize() } },
      vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `varying vec3 v; uniform vec3 sun;
        void main(){ vec3 n = normalize(v); float h = clamp(n.y, 0., 1.);
          vec3 c = mix(vec3(.55,.77,.94), vec3(.17,.50,.83), pow(h, .55));
          c = mix(c, vec3(.05,.24,.58), smoothstep(.35, 1., h));
          float s = max(dot(n, sun), 0.);
          c += vec3(1.,.86,.6) * (pow(s, 900.) * 3. + pow(s, 40.) * .22 + pow(s, 6.) * .10);
          gl_FragColor = vec4(c, 1.); 
          #include <colorspace_fragment>
        }`,
    }));
    sky.renderOrder = -2;
    this.back.add(sky);

    // Алсын уулс: гэрлийг нь талбар бүрд урьдчилан тооцсон, доод тал нь манан руу уусна
    const N = 110, R = [350, 385, 430, 480], H = [0, 0.3, 0.62, 1], P = [], C = [];
    const peak = i => 48 + 34 * Math.abs(Math.sin(i * 0.21 + 0.6)) + (i % 2 ? 26 : 0) + 30 * Math.abs(Math.sin(i * 1.7));
    const vert = (i, j) => {
      i %= N;
      const a = (i + (j % 2) * 0.5) / N * Math.PI * 2, wob = Math.sin(i * 12.9 + j * 78);
      const r = R[j] + wob * 13, y = j ? peak(i) * H[j] * (1 + (j < 3 ? wob * 0.25 : 0)) : -240;
      return new THREE.Vector3(Math.sin(a) * r, y - 8, -Math.cos(a) * r);
    };
    const fog = new THREE.Color(FOG), lit = new THREE.Color(0xf4f9ff), shade = new THREE.Color(0x4f8ac8), stone = new THREE.Color(0x48699a), col = new THREE.Color();
    const light = new THREE.Vector3(0.75, 0.55, 0.2).normalize(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
    const face = (p, q, r, k) => {
      const nrm = e1.subVectors(q, p).cross(e2.subVectors(r, p)).normalize();
      const l = Math.max(0, Math.min(1, nrm.dot(light) * 0.95 + 0.12));
      for (const v of [p, q, r]) {
        col.copy(k % 5 === 0 ? stone : shade).lerp(lit, l).lerp(fog, 1 - Math.min(1, Math.max(0, v.y) / 60) * 0.85);
        P.push(v.x, v.y, v.z);
        col.toArray(C, C.length);
      }
    };
    for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) {
      const p = vert(i, j), q = vert(i + 1, j), r = vert(i, j + 1), t = vert(i + 1, j + 1);
      if (j % 2) { face(p, q, t, i * 3 + j); face(p, t, r, i * 7 + j); } else { face(p, q, r, i * 3 + j); face(q, t, r, i * 7 + j); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    const hills = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));
    hills.renderOrder = -1;
    this.back.add(hills);

    scene.add(new THREE.HemisphereLight(0xbfe0ff, 0xe8f1fa, 1.7));
    const sun = this.sun = new THREE.DirectionalLight(0xffedd0, 2.5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 40, bottom: -40, near: 1, far: 160 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.05;
    scene.add(sun, sun.target);
  }

  /**
   * playable=false үед зөвхөн үзэмжийн зам (саадгүй).
   * seed өгвөл саад, од үргэлж ижил байрлана; ramp = хэдэн метрт хамгийн хэцүү болох.
   */
  reset(playable, { seed = null, ramp = 2600 } = {}) {
    this.playable = playable;
    this.random = seed === null ? Math.random : seeded(seed);
    this.ramp = ramp;
    for (const it of this.items) this.scene.remove(it.mesh);
    this.items = [];
    this.nextRow = 70;
    this.sinceJump = 0;
    this.nextChunk = -1;
    this.chunks.forEach(c => { c.index = -99; });
    this.update(0, 0);
  }

  makeChunk() {
    const n = COLS.length, g = new THREE.BufferGeometry(), I = [];
    for (const k of ['position', 'normal', 'color']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * (ROWS + 1) * 3), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * (ROWS + 1) * 2), 2));
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < n - 1; i++) { const p = j * n + i; I.push(p, p + 1, p + n, p + 1, p + n + 1, p + n); }
    g.setIndex(I);
    const mesh = new THREE.Mesh(g, this.snowMat);
    mesh.receiveShadow = true;
    const inst = (geo, count) => {
      const m = new THREE.InstancedMesh(geo, this.mat, count);
      m.castShadow = true;
      this.scene.add(m);
      return m;
    };
    const c = {
      index: -99, mesh,
      trees: inst(this.geo.tree, 58),
      markers: inst(this.markerGeo, 8),
      gers: inst(this.geo.ger, 2),
      hasGers: false,
      gerMats: [new THREE.Matrix4(), new THREE.Matrix4()],
      gerChimneys: [new THREE.Vector3(), new THREE.Vector3()],
    };
    c.gers.visible = false;
    this.scene.add(mesh);
    this.chunks.push(c);
    return c;
  }

  fillChunk(c, index) {
    c.index = index;
    const d0 = index * CHUNK, n = COLS.length, { position: P, normal: N, color: C, uv: T } = c.mesh.geometry.attributes;
    c.mesh.position.set(0, -SLOPE * d0, -d0);
    const nrm = new THREE.Vector3();
    for (let j = 0; j <= ROWS; j++) {
      const d = d0 + j / ROWS * CHUNK, cx = center(d), cs = centerSlope(d);
      for (let i = 0; i < n; i++) {
        const u = COLS[i], k = j * n + i;
        P.setXYZ(k, cx + u, ground(u, d) + SLOPE * d0, d0 - d);
        const hu = ground(u + 0.4, d) - ground(u - 0.4, d);
        const hd = ground(u, d + 0.4) - ground(u, d - 0.4);
        const gx = hu / 0.8, gd = hd / 0.8 - gx * cs;
        nrm.set(-gx, 1, gd).normalize();
        N.setXYZ(k, nrm.x, nrm.y, nrm.z);
        const off = Math.abs(u) > HALF + 0.6;
        C.setXYZ(k, off ? 0.9 : 1, off ? 0.95 : 1, 1);
        T.setXY(k, u * 0.42, d * 0.12);
      }
    }
    for (const a of [P, N, C, T]) a.needsUpdate = true;
    c.mesh.geometry.computeBoundingSphere();

    const o = new THREE.Object3D();
    const put = (inst, i, u, d, s, ry = 0) => {
      o.position.set(center(d) + u, ground(u, d) - 0.1, -d);
      o.rotation.set(0, ry, 0);
      o.scale.set(s, s * (0.9 + Math.random() * 0.3), s);
      o.updateMatrix();
      inst.setMatrixAt(i, o.matrix);
    };
    const gerSide = index % 4 === 1 ? (Math.random() < 0.5 ? -1 : 1) : 0;
    for (let i = 0; i < c.trees.count; i++) {
      const side = i % 2 ? 1 : -1;
      let u = side * (HALF + 4.5 + Math.random() ** 1.5 * 58);
      if (side === gerSide && Math.abs(u) < 32) u += side * 18;
      put(c.trees, i, u, d0 + Math.random() * CHUNK, 0.85 + Math.random() * 0.9, Math.random() * 6);
    }
    for (let i = 0; i < 8; i++) put(c.markers, i, (i % 2 ? 1 : -1) * (HALF + 0.7), d0 + (i >> 1) * 10, 1);
    c.hasGers = !!gerSide;
    if (gerSide) {
      const r = 3.0, sXZ = r / 0.852, sY = (3.4 / 0.852) * 0.82 * (1 + (r - 3.4) * 0.06);
      for (let i = 0; i < 2; i++) {
        const gu = gerSide * (HALF + 9 + i * 9), gd = d0 + 12 + i * 9, ry = -gerSide * 1.0;
        put(c.gers, i, gu, gd, 1, ry);
        o.position.set(center(gd) + gu, ground(gu, gd) - 0.15, -gd);
        o.rotation.set(0, ry, 0);
        o.scale.set(sXZ, sY, sXZ);
        o.updateMatrix();
        c.gerMats[i].copy(o.matrix);
        c.gerChimneys[i].set(-0.105, 1.19, 0.065).applyMatrix4(c.gerMats[i]);
        c.gerChimneys[i].y += 0.06;
      }
    }
    this.syncGers();
    for (const m of [c.trees, c.markers, c.gers]) { m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); }
  }

  add(type, u, d, o = {}) {
    const mesh = new THREE.Mesh(this.geo[type], type === 'star' ? this.starMat : this.mat);
    mesh.position.set(center(d) + u, ground(u, d) + (o.lift ?? 0), -d);
    mesh.rotation.y = -Math.atan(centerSlope(d));
    if (type === 'ramp' || type === 'log' || type === 'fence') mesh.rotation.order = 'YXZ';
    if (type === 'ramp') mesh.rotation.x = Math.atan((ground(u, d + RAMP.length) - ground(u, d)) / RAMP.length);
    if (type === 'rock' || type === 'tree') mesh.rotation.y = Math.random() * 6;
    mesh.castShadow = true;
    this.scene.add(mesh);
    this.items.push({ type, u, d, mesh, lift: 0, ...o });
  }

  addRow(d) {
    const hard = Math.min(1, d / this.ramp), rnd = this.random, spot = m => (rnd() * 2 - 1) * (HALF - m);
    const stars = (u0, at0, n, lift = () => 0, sway = 0) => {
      for (let i = 0; i < n; i++) this.add('star', Math.max(-HALF + 1, Math.min(HALF - 1, u0 + Math.sin(i * 0.7) * sway)), at0 + i * 3, { lift: 0.95 + lift(i) });
    };
    // Үсрэх саад тогтмол гарч ирнэ
    if (this.sinceJump > 4 || (this.sinceJump > 1 && rnd() < 0.22)) {
      this.sinceJump = 0;
      if (rnd() < 0.45) {
        this.add('fence', 0, d, { h: 0.7, w: 99, deep: 0.2 });
        stars(spot(3), d - 3, 3, i => (i === 1 ? 1.1 : 0.6));
        return 34 - hard * 6;
      }
      const u = spot(3);
      this.add('ramp', u, d);
      stars(u, d + RAMP.length + 4, 5, i => 2.6 + 1.2 * Math.sin((i + 0.5) / 5 * Math.PI) - i * 0.25);
      return 44;
    }
    this.sinceJump++;
    const r = rnd();
    if (r < 0.3) {
      stars(spot(3), d, 7, undefined, 3);
      if (rnd() < 0.3 + hard * 0.5) this.add('rock', spot(1), d + 21, { h: 1.15, w: 1.25, deep: 0.8 });
      return 30 - hard * 5;
    }
    if (r < 0.62) {
      const n = 2 + (rnd() < hard ? 1 : 0), step = (HALF * 2 - 2) / n;
      for (let i = 0; i < n; i++) this.add('tree', -HALF + 1 + step * (i + 0.2 + rnd() * 0.6), d + rnd() * 5, { h: 9, w: 0.75, deep: 0.5 });
      return 25 - hard * 8;
    }
    if (r < 0.82) {
      const u = spot(2);
      this.add('rock', u, d, { h: 1.15, w: 1.25, deep: 0.8 });
      this.add('rock', u > 0 ? u - 8 : u + 8, d + 5, { h: 1.15, w: 1.25, deep: 0.8 });
      return 23 - hard * 7;
    }
    const u = spot(4);
    this.add('log', u, d, { h: 0.65, w: 4.1, deep: 0.35 });
    stars(u > 0 ? -7 : 7, d - 3, 3);
    return 26 - hard * 7;
  }

  update(d, time) {
    const first = Math.floor((d - 30) / CHUNK), last = Math.floor((d + AHEAD) / CHUNK);
    const have = new Set(this.chunks.map(c => c.index));
    for (let i = first; i <= last; i++) {
      if (have.has(i)) continue;
      this.fillChunk(this.chunks.find(c => c.index < first || c.index > last) ?? this.makeChunk(), i);
    }
    while (this.playable && this.nextRow < d + 230) this.nextRow += this.addRow(this.nextRow);
    this.items = this.items.filter(it => {
      if (it.d > d - 16 && !it.gone) return true;
      this.scene.remove(it.mesh);
      return false;
    });
    for (const it of this.items) if (it.type === 'star') it.mesh.rotation.y = time * 2.6 + it.d;

    const puffsPer = 4, maxGers = Math.min(this.activeChimneys.length, Math.floor(this.gerSmoke.length / puffsPer));
    for (let i = 0; i < this.gerSmoke.length; i++) {
      const sp = this.gerSmoke[i], gi = Math.floor(i / puffsPer);
      if (gi >= maxGers) { sp.visible = false; continue; }
      const ch = this.activeChimneys[gi], k = (time * 0.18 + sp.off + gi * 0.17) % 1;
      sp.visible = true;
      sp.position.set(ch.x + k * k * 1.6 + Math.sin(k * 6 + gi) * 0.14, ch.y + k * 3.2, ch.z + Math.cos(k * 5 + gi) * 0.14);
      sp.scale.setScalar(0.38 + k * 1.55);
      sp.material.opacity = 0.62 * Math.min(1, k * 5) * Math.pow(1 - k, 1.15);
    }

    const x = center(d), y = ground(0, d);
    this.back.position.set(x, y, -d);
    // Сүүдэр чичрэхгүйн тулд гэрлийг алхам алхмаар шилжүүлнэ
    const sd = Math.round((d + 20) / 2) * 2;
    this.sun.target.position.set(center(sd), ground(0, sd), -sd);
    this.sun.position.copy(this.sun.target.position).add(new THREE.Vector3(44, 46, -46));
  }
}
