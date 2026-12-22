import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const tmp = V(0, 0, 0), dir = V(0, 0, 0);

const JACKET = 0xf4451f, PANTS = 0x1d2b4f, BOOT = 0x15181f, SKIN = 0xe8b48c, HELMET = 0xffd23c, BOARD = 0x12a5a0;

/** Сноубордчин: -z зүг явна, цээж нь +x тал руу (зүүн хөл урдаа). */
export class Rider {
  constructor() {
    this.root = new THREE.Group();   // байрлал + явах зүг
    this.tilt = new THREE.Group();   // хажуугийн налалт
    this.root.add(this.tilt);
    const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });
    const add = (geo, m, parent = this.tilt) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.castShadow = true;
      parent.add(mesh);
      return mesh;
    };
    const jacket = mat(JACKET), pants = mat(PANTS), boot = mat(BOOT), glove = mat(BOOT), white = mat(0xffffff);

    // Хавтан: хоёр үзүүр нь дээш матигдсан
    const shape = new THREE.Shape();
    const w = 0.15, l = 0.64;
    shape.moveTo(-w, -l); shape.absarc(0, -l, w, Math.PI, 0, false);
    shape.lineTo(w * 0.85, 0); shape.lineTo(w, l); shape.absarc(0, l, w, 0, Math.PI, false);
    shape.lineTo(-w * 0.85, 0); shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.025, bevelEnabled: false, curveSegments: 10 });
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const over = Math.max(0, Math.abs(pos.getZ(i)) - 0.6);
      pos.setY(i, pos.getY(i) + over * over * 2.4);
    }
    geo.computeVertexNormals();
    add(geo, mat(BOARD, { roughness: 0.35 }));
    for (const z of [-0.5, 0.5]) add(new THREE.BoxGeometry(0.22, 0.008, 0.07), white).position.set(0, 0.03, z);

    this.feet = [V(0, 0.09, -0.27), V(0, 0.09, 0.27)];
    for (const f of this.feet) {
      const b = add(new THREE.BoxGeometry(0.3, 0.13, 0.13), boot);
      b.position.copy(f); b.position.x += 0.03;
    }

    const limb = (r1, r2, m) => add(new THREE.CylinderGeometry(r1, r2, 1, 10), m);
    const ball = (r, m) => add(new THREE.SphereGeometry(r, 14, 10), m);
    this.legs = [0, 1].map(() => ({ upper: limb(0.095, 0.12, pants), lower: limb(0.085, 0.09, pants), knee: ball(0.095, pants) }));
    this.arms = [0, 1].map(() => ({ upper: limb(0.06, 0.08, jacket), lower: limb(0.052, 0.062, jacket), elbow: ball(0.062, jacket), hand: ball(0.072, glove), shoulder: ball(0.095, jacket) }));
    this.hips = ball(0.17, pants);

    this.torso = new THREE.Group();
    this.tilt.add(this.torso);
    const chest = add(new THREE.CylinderGeometry(0.21, 0.165, 0.5, 14), jacket, this.torso);
    chest.position.y = 0.27; chest.scale.z = 0.72;
    const top = add(new THREE.SphereGeometry(0.21, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), jacket, this.torso);
    top.position.y = 0.52; top.scale.set(1, 0.45, 0.72);
    const stripe = add(new THREE.CylinderGeometry(0.2, 0.193, 0.08, 14), white, this.torso);
    stripe.position.y = 0.33; stripe.scale.z = 0.76;

    this.head = new THREE.Group();
    this.tilt.add(this.head);
    add(new THREE.SphereGeometry(0.125, 16, 12), mat(SKIN), this.head);
    const helmet = add(new THREE.SphereGeometry(0.155, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), mat(HELMET, { roughness: 0.4 }), this.head);
    helmet.position.y = 0.02;
    const goggles = add(new THREE.BoxGeometry(0.21, 0.08, 0.08), mat(0x10182c, { roughness: 0.15, metalness: 0.5 }), this.head);
    goggles.position.set(0, 0.0, -0.105);

    this.pose = { lean: 0, tuck: 0, air: 0, armL: 0.9, armR: 0.9 };
    this.land = 0;
  }

  limb(mesh, a, b) {
    dir.subVectors(b, a);
    const len = dir.length();
    mesh.position.addVectors(a, b).multiplyScalar(0.5);
    mesh.scale.set(1, len, 1);
    mesh.quaternion.setFromUnitVectors(UP, dir.divideScalar(len || 1));
  }

  /** Хоёр үеийн холбоос: дундах үеийг bend зүг рүү нугална. */
  joint(a, b, len, bend) {
    const half = a.distanceTo(b) / 2;
    const out = Math.sqrt(Math.max(0.0004, len * len - half * half));
    return V(0, 0, 0).addVectors(a, b).multiplyScalar(0.5).addScaledVector(bend, out);
  }

  update(dt, s) {
    const p = this.pose, k = 1 - Math.exp(-dt * 12);
    p.lean += (s.lean - p.lean) * k;
    p.tuck += (s.tuck - p.tuck) * k;
    p.air += ((s.grounded ? 0 : 1) - p.air) * k;
    p.armL += (s.armL - p.armL) * k;
    p.armR += (s.armR - p.armR) * k;
    this.land = Math.max(0, this.land - dt * 3);

    this.root.rotation.set(s.pitch, s.heading, 0, 'YXZ');
    const edge = p.lean * (0.62 - p.air * 0.3);
    this.tilt.rotation.set(s.crash ? -s.crash * Math.PI * 2 : 0, s.spin, -edge, 'YZX');
    this.tilt.position.y = s.crash ? Math.sin(s.crash * Math.PI) * 0.9 : Math.abs(edge) * 0.08;

    const bob = Math.sin(s.time * 9) * 0.012 * (1 - p.air);
    const squat = Math.min(0.42, 0.12 + p.tuck * 0.26 + Math.abs(p.lean) * 0.1 + p.air * 0.16 + this.land * 0.22) + bob;
    const hip = V(-0.1 - squat * 0.3, 0.98 - squat, 0.03);
    this.hips.position.copy(hip);
    const bend = V(1, 0.15, 0).normalize();
    this.legs.forEach((leg, i) => {
      const side = i ? 1 : -1;
      const h = tmp.set(hip.x, hip.y - 0.03, hip.z + side * 0.09).clone();
      const f = this.feet[i].clone().add(V(0, 0.05, 0));
      const knee = this.joint(h, f, 0.45, bend.clone().add(V(0, 0, side * 0.3)).normalize());
      this.limb(leg.upper, knee, h);
      this.limb(leg.lower, f, knee);
      leg.knee.position.copy(knee);
    });

    // Их бие: цээж нь явах зүг рүүгээ хагас эргэсэн
    const twist = 0.75 - p.lean * 0.25;
    const forward = V(Math.cos(twist), 0, -Math.sin(twist));   // цээжний чиг
    const left = V(-Math.sin(twist), 0, -Math.cos(twist));     // зүүн мөрний чиг
    const spine = V(0, 1, 0).addScaledVector(forward, 0.28 + p.tuck * 0.75 + p.air * 0.15).normalize();
    this.torso.position.copy(hip);
    this.torso.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(
      left.clone().negate(), spine, V(0, 0, 0).crossVectors(left.clone().negate(), spine)));
    const neck = hip.clone().addScaledVector(spine, 0.52);
    this.head.position.copy(hip).addScaledVector(spine, 0.74);
    this.head.rotation.set(-p.tuck * 0.1, -p.lean * 0.35, p.lean * 0.3);

    // Гар: тоглогчийн жинхэнэ гарны өнцгийг дууриана
    this.arms.forEach((arm, i) => {
      const side = i ? -1 : 1;
      const angle = (i ? p.armR : p.armL);
      const sh = neck.clone().addScaledVector(left, side * 0.21).addScaledVector(spine, -0.04);
      const reach = V(0, 0, 0).addScaledVector(left, side * Math.sin(angle)).addScaledVector(spine, -Math.cos(angle)).addScaledVector(forward, 0.25).normalize();
      const hand = sh.clone().addScaledVector(reach, 0.52);
      const elbow = this.joint(sh, hand, 0.285, forward.clone().multiplyScalar(-0.7).add(V(0, -0.7, 0)).normalize());
      this.limb(arm.upper, elbow, sh);
      this.limb(arm.lower, hand, elbow);
      arm.shoulder.position.copy(sh); arm.elbow.position.copy(elbow); arm.hand.position.copy(hand);
    });
  }
}
