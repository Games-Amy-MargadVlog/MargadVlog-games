// Биеийн цэгүүдээс (MediaPipe Pose, 33 цэг) жолоодлогын дохио гаргана.
// DOM болон камераас хамаарахгүй тул тусад нь тестлэх боломжтой.

const NOSE = 0, L_SH = 11, R_SH = 12, L_EL = 13, R_EL = 14, L_WR = 15, R_WR = 16, L_HIP = 23, R_HIP = 24;
const DEG = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const CALIBRATION_MS = 1300;
const FULL_LEAN = 20 * DEG;      // ийм өнцөгт бүрэн эргэнэ
const DEAD_ZONE = 0.13;          // жижиг савлагааг тооцохгүй
const JUMP_RISE = 0.13;          // их биеийн урттай харьцуулсан өндөр
const JUMP_VELOCITY = 0.8;       // их биеийн урт / секунд
const JUMP_COOLDOWN_MS = 450;
const TUCK_DROP = 0.3;

export class MotionTracker {
  constructor() {
    this.sensitivity = 1;
    this.reset();
  }

  reset() {
    this.calibration = null;
    this.samples = [];
    this.history = [];
    this.lean = 0;
    this.armed = true;
    this.lastJump = -1e9;
    this.handsUpSince = null;
    this.lastTime = null;
  }

  get calibrated() { return this.calibration !== null; }

  /** 0..1: тохируулга хэдэн хувьтай явна. */
  get progress() {
    if (this.calibration) return 1;
    if (this.samples.length < 2) return 0;
    return clamp((this.samples.at(-1).t - this.samples[0].t) / CALIBRATION_MS, 0, 1);
  }

  /** @returns lean: -1 (зүүн) .. 1 (баруун), jump: зөвхөн үсэрсэн агшинд true */
  update(landmarks, t, aspect) {
    const m = landmarks && this.measure(landmarks, aspect);
    if (!m) {
      this.samples = [];
      this.history = [];
      this.handsUpSince = null;
      this.lean *= 0.8;
      return { visible: false, lean: this.lean, jump: false, tuck: 0, armL: 0.6, armR: 0.6, handsUp: false };
    }
    const dt = this.lastTime === null ? 0.033 : clamp((t - this.lastTime) / 1000, 0.001, 0.2);
    this.lastTime = t;

    const out = { visible: true, full: m.full, lean: 0, jump: false, tuck: 0, armL: m.armL, armR: m.armR, handsUp: this.handsHeld(m, t) };
    if (!this.calibration) {
      this.collect(m, t);
      return out;
    }

    const c = this.calibration;
    const full = m.full && c.full;

    const raw = full ? m.torsoAngle - c.torsoAngle : m.upperLean - c.upperLean;
    const scaled = raw / FULL_LEAN * this.sensitivity;
    const dead = Math.sign(scaled) * Math.max(0, Math.abs(scaled) - DEAD_ZONE) / (1 - DEAD_ZONE);
    this.lean += (clamp(dead, -1, 1) - this.lean) * (1 - Math.exp(-dt / 0.06));
    out.lean = this.lean;

    const riseShoulder = (c.shoulderY - m.shoulderY) / c.size;
    const riseHip = (c.hipY - m.hipY) / c.size;
    // Гараа өргөхөд зөвхөн мөр өгсдөг тул ташаа мөн өгссөн байхыг шаардана.
    const rise = full ? Math.min(riseShoulder + 0.04, riseHip) : riseShoulder;
    out.jump = this.detectJump(rise, full, m, t);
    // Хажуу тийш бөхийхөд мөр доошилдог тул ташаагаар нь суултыг хэмжинэ.
    const drop = full ? -riseHip : (-riseShoulder - Math.abs(this.lean) * 0.25);
    out.tuck = clamp((drop - TUCK_DROP * 0.5) / TUCK_DROP, 0, 1);

    this.adapt(rise, m, dt, full);
    return out;
  }

  measure(lm, aspect) {
    const seen = i => (lm[i].visibility ?? 1);
    if (Math.min(seen(L_SH), seen(R_SH)) < 0.5) return null;
    // Дэлгэц толин тусгалтай: тоглогчийн баруун тал = +x.
    const p = i => ({ x: (1 - lm[i].x) * aspect, y: lm[i].y });
    const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    const ls = p(L_SH), rs = p(R_SH), lh = p(L_HIP), rh = p(R_HIP), nose = p(NOSE);
    const sh = mid(ls, rs), hip = mid(lh, rh);
    const shoulderWidth = Math.hypot(rs.x - ls.x, rs.y - ls.y);
    if (shoulderWidth < 0.02) return null;
    const full = Math.min(seen(L_HIP), seen(R_HIP)) > 0.55 && hip.y < 0.99;
    const torso = Math.hypot(sh.x - hip.x, sh.y - hip.y);
    const tilt = Math.atan2(rs.y - ls.y, Math.abs(rs.x - ls.x));
    const headOffset = Math.atan2(nose.x - sh.x, shoulderWidth * 2);
    const arm = (s, e, w) => {
      const end = seen(w) > 0.4 ? p(w) : p(e);
      // 0 = доош, PI = дээш
      return clamp(Math.atan2(Math.abs(end.x - s.x), end.y - s.y), 0, Math.PI);
    };
    return {
      full, shoulderWidth, torso,
      torsoAngle: Math.atan2(sh.x - hip.x, hip.y - sh.y),
      upperLean: tilt + headOffset * 0.5,
      shoulderX: sh.x, shoulderY: sh.y, hipY: hip.y,
      armL: arm(ls, L_EL, L_WR), armR: arm(rs, R_EL, R_WR),
      handsUp: seen(L_WR) > 0.4 && seen(R_WR) > 0.4 &&
        Math.max(p(L_WR).y, p(R_WR).y) < nose.y - shoulderWidth * 0.15,
    };
  }

  handsHeld(m, t) {
    if (!m.handsUp) { this.handsUpSince = null; return false; }
    this.handsUpSince ??= t;
    return t - this.handsUpSince > 600;
  }

  collect(m, t) {
    const first = this.samples[0];
    if (first) {
      const size = m.shoulderWidth;
      const moved = Math.hypot(m.shoulderX - first.shoulderX, m.shoulderY - first.shoulderY) > size * 0.25;
      if (moved || m.full !== first.full) this.samples = [];
    }
    this.samples.push({ ...m, t });
    if (t - this.samples[0].t < CALIBRATION_MS || this.samples.length < 5) return;
    const avg = k => this.samples.reduce((s, v) => s + v[k], 0) / this.samples.length;
    const full = m.full;
    this.calibration = {
      full,
      torsoAngle: avg('torsoAngle'), upperLean: avg('upperLean'),
      shoulderY: avg('shoulderY'), hipY: avg('hipY'), shoulderWidth: avg('shoulderWidth'),
      size: full ? avg('torso') : avg('shoulderWidth') * 1.3,
    };
  }

  detectJump(rise, full, m, t) {
    const h = this.history;
    // Бүтэн бие ба цээж бие хоёр өөр хэмжүүртэй тул шилжихэд түүхийг цэвэрлэнэ.
    if (h.length && h[0].full !== full) h.length = 0;
    h.push({ t, rise, full });
    while (h.length > 2 && t - h[0].t > 160) h.shift();
    const span = (t - h[0].t) / 1000;
    const velocity = span > 0.01 ? (rise - Math.min(...h.map(s => s.rise))) / span : 0;
    if (rise < JUMP_RISE * 0.5) this.armed = true;
    // Камер руу дөхөхөд бие томорч дээшилсэн мэт харагдана.
    const cameCloser = m.shoulderWidth > this.calibration.shoulderWidth * 1.35;
    const threshold = JUMP_RISE / Math.sqrt(this.sensitivity);
    if (this.armed && !cameCloser && rise > threshold && velocity > JUMP_VELOCITY && t - this.lastJump > JUMP_COOLDOWN_MS) {
      this.armed = false;
      this.lastJump = t;
      return true;
    }
    return false;
  }

  /** Тоглогч байраа бага зэрэг сольсон ч суурь өндөр нь аажим дагана. */
  adapt(rise, m, dt, full) {
    const c = this.calibration;
    const tau = Math.abs(rise) < 0.1 ? 3 : rise > 0 ? 2.5 : 40;
    const k = 1 - Math.exp(-dt / tau);
    c.shoulderY += (m.shoulderY - c.shoulderY) * k;
    c.shoulderWidth += (m.shoulderWidth - c.shoulderWidth) * k;
    if (full) {
      c.hipY += (m.hipY - c.hipY) * k;
      c.size += (m.torso - c.size) * k * 0.5;
    }
  }
}
