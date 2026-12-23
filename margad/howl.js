// Цасан шуурганы дуу: исгэрэх салхи, анхааруулах бүрээ, нүргээн. Утасны жижиг чанга яригчид сонсогдох 400-2000 Гц-т төвлөрнө.
/** Нэг удаагийн салхины шуугиан: намаас өндөр өөд исгэрээд буцаж намдана. */
export function howl(ctx, noise, out, vol = 1, at = ctx.currentTime, dur = 3.4) {
  for (const [k, q, v] of [[1, 7, 1.5], [1.52, 11, 1.1]]) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(420 * k, at); f.frequency.exponentialRampToValueAtTime(1150 * k, at + dur * 0.4); f.frequency.exponentialRampToValueAtTime(760 * k, at + dur * 0.6); f.frequency.exponentialRampToValueAtTime(980 * k, at + dur * 0.72); f.frequency.exponentialRampToValueAtTime(380 * k, at + dur);
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol * v, at + dur * 0.35); g.gain.linearRampToValueAtTime(vol * v * 0.7, at + dur * 0.6); g.gain.linearRampToValueAtTime(0.0001, at + dur);
    s.connect(f).connect(g).connect(out); s.start(at); s.stop(at + dur);
  }
}
/** Шуурга эхлэхийн дохио: нүргээн, бүрээний хоёр уртаар татсан аялгуу, исгэрэх салхи. */
export function alarm(ctx, noise, out) {
  // Маргадын хоолойтой ойролцоо чанга, гэхдээ шажигнахгүй
  const loud = ctx.createGain(), limit = ctx.createDynamicsCompressor(); loud.gain.value = 2.6; limit.threshold.value = -14; limit.ratio.value = 8; limit.attack.value = 0.004; loud.connect(limit).connect(out); out = loud;
  const t = ctx.currentTime + 0.02;
  for (const at of [0, 0.55]) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; f.type = 'lowpass'; f.frequency.setValueAtTime(900, t + at); f.frequency.exponentialRampToValueAtTime(140, t + at + 0.9); g.gain.setValueAtTime(1.1, t + at); g.gain.exponentialRampToValueAtTime(0.001, t + at + 0.95); s.connect(f).connect(g).connect(out); s.start(t + at); s.stop(t + at + 1); }
  for (const [at, a, b, d] of [[0.1, 330, 311, 1.05], [1.2, 294, 233, 1.5]]) for (const [k, v] of [[1, 0.16], [1.006, 0.12], [2, 0.07]]) {
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(a * k, t + at); o.frequency.exponentialRampToValueAtTime(b * k, t + at + d); f.type = 'lowpass'; f.frequency.value = 1500;
    g.gain.setValueAtTime(0.0001, t + at); g.gain.linearRampToValueAtTime(v, t + at + 0.12); g.gain.setValueAtTime(v, t + at + d * 0.65); g.gain.linearRampToValueAtTime(0.0001, t + at + d); o.connect(f).connect(g).connect(out); o.start(t + at); o.stop(t + at + d);
  }
  howl(ctx, noise, out, 0.9, t, 3.6);
}
