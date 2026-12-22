// MediaPipe-ийн 33 цэгээс тоглоомуудад хэрэгтэй хэмжээг гаргана. Дэлгэц толин тусгалтай: тоглогчийн баруун = +x.
const DEG = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Мөр харагдахгүй бол null. x, y нь кадрын өндрөөр хэмжигдэнэ (y доошоо өснө). */
export function readBody(lm, aspect) {
  if (!lm) return null;
  const seen = i => lm[i].visibility ?? 1;
  if (Math.min(seen(11), seen(12)) < 0.5) return null;
  const p = i => ({ x: (1 - lm[i].x) * aspect, y: lm[i].y });
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const l = p(11), r = p(12), shoulders = mid(l, r), width = Math.hypot(r.x - l.x, r.y - l.y);
  if (width < 0.02) return null;
  // Алганы төв: бугуй, долоовор хурууны дундаж
  const hand = (w, i) => (seen(w) > 0.35 ? { ...mid(p(w), p(i)), seen: true } : { ...p(w), seen: false });
  const hip = mid(p(23), p(24)), hipSeen = Math.min(seen(23), seen(24)) > 0.55 && hip.y < 0.99;
  return {
    shoulders, width, nose: p(0), hip, hipSeen,
    tilt: Math.atan2(r.y - l.y, Math.abs(r.x - l.x)),
    lean: hipSeen ? Math.atan2(shoulders.x - hip.x, hip.y - shoulders.y) : Math.atan2(r.y - l.y, Math.abs(r.x - l.x)),
    left: hand(15, 19), right: hand(16, 20),
    kneeL: p(25), kneeR: p(26), kneesSeen: Math.min(seen(25), seen(26)) > 0.5 && Math.max(lm[25].y, lm[26].y) < 1,
  };
}
export const handsUp = b => b.left.seen && b.right.seen && Math.max(b.left.y, b.right.y) < b.nose.y - b.width * 0.15;

/** Газар дээрээ гүйх алхмыг тоолно: өвдөг, гар, биеийн савлагаанаас хамгийн тодыг нь авна. */
export class StepCounter {
  constructor() { this.reset(); }
  reset() { this.waves = {}; this.lean = 0; this.leanBase = null; }
  wave(name, value, t, threshold, stepsPerTurn) {
    const w = this.waves[name] ??= { hi: value, lo: value, up: true, turns: [] };
    if (w.up) {
      w.hi = Math.max(w.hi, value);
      if (w.hi - value > threshold) { w.up = false; w.lo = value; w.turns.push(t); }
    } else {
      w.lo = Math.min(w.lo, value);
      if (value - w.lo > threshold) { w.up = true; w.hi = value; w.turns.push(t); }
    }
    while (w.turns.length && t - w.turns[0] > 1500) w.turns.shift();
    if (w.turns.length < 2 || t - w.turns.at(-1) > 700) return 0;
    return (w.turns.length - 1) / Math.max(350, t - w.turns[0]) * 1000 * stepsPerTurn;
  }
  /** @returns {cadence: алхам/сек, lean: -1..1} */
  update(b, t) {
    if (!b) { this.waves = {}; this.lean *= 0.8; return { cadence: 0, lean: this.lean }; }
    const w = b.width;
    const cadence = Math.max(
      b.kneesSeen ? this.wave('knees', (b.kneeL.y - b.kneeR.y) / w, t, 0.2, 1) : 0,
      b.left.seen && b.right.seen ? this.wave('hands', (b.left.y - b.right.y) / w, t, 0.45, 1) : 0,
      // Бие алхам бүрд дээш доош нэг савлана (2 эргэлт = 1 алхам)
      this.wave('body', b.shoulders.y / w, t, 0.09, 0.5));
    this.leanBase ??= b.lean;
    const raw = (b.lean - this.leanBase) / (17 * DEG), dead = Math.sign(raw) * Math.max(0, Math.abs(raw) - 0.2) / 0.8;
    this.lean += (clamp(dead, -1, 1) - this.lean) * 0.35;
    return { cadence: Math.min(6, cadence), lean: this.lean };
  }
}
