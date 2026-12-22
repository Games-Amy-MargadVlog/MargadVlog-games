// Бүх дууг WebAudio-оор үүсгэнэ, дууны файл хэрэггүй.
export class Sound {
  constructor() { this.muted = false; }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.out = ctx.createGain();
    this.out.gain.value = this.muted ? 0 : 0.7;
    this.out.connect(ctx.destination);
    const buf = this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.wind = this.loop('bandpass', 500, 0.6);
    this.carve = this.loop('highpass', 2600, 0.4);
  }

  loop(type, freq, q) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type; filter.frequency.value = freq; filter.Q.value = q;
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(this.out);
    src.start();
    return { filter, gain };
  }

  setMuted(m) {
    this.muted = m;
    if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : 0.7, this.ctx.currentTime, 0.03);
  }

  ride(speed, lean, grounded) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.wind.gain.gain.setTargetAtTime(speed * 0.006, t, 0.15);
    this.wind.filter.frequency.setTargetAtTime(300 + speed * 28, t, 0.2);
    this.carve.gain.gain.setTargetAtTime(grounded && speed > 1 ? 0.012 + Math.abs(lean) * 0.07 : 0, t, 0.05);
  }

  tone(freq, to, dur, vol, type = 'sine', delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.out);
    o.start(t); o.stop(t + dur);
  }

  thump(vol, freq) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise; f.type = 'lowpass'; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    s.connect(f).connect(g).connect(this.out);
    s.start(t, Math.random()); s.stop(t + 0.3);
  }

  star(n) { const f = 660 * 2 ** ((n % 8) / 12); this.tone(f, f, 0.12, 0.16, 'triangle'); this.tone(f * 1.5, f * 1.5, 0.2, 0.14, 'triangle', 0.06); }
  jump() { this.tone(220, 520, 0.22, 0.16, 'triangle'); this.thump(0.25, 1800); }
  land() { this.thump(0.5, 700); }
  crash() { this.thump(1, 500); this.tone(180, 50, 0.4, 0.35, 'square'); }
  trick() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, f, 0.18, 0.13, 'triangle', i * 0.07)); }
  tick(last) { const f = last ? 880 : 440; this.tone(f, f, last ? 0.4 : 0.14, 0.2, 'triangle'); }
}
