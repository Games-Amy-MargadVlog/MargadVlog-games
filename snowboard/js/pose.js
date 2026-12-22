// Камер + MediaPipe Pose. Дүрс төхөөрөмжөөс гарахгүй, бүх тооцоо хөтөч дотор.

const LINKS = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];

async function download(url, onProgress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const chunks = [];
  let size = 0;
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.length;
    onProgress(size);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) { all.set(c, at); at += c.length; }
  return all;
}

export class PoseCamera {
  constructor(video, overlay, assets) {
    this.video = video;
    this.overlay = overlay;
    this.ctx = overlay.getContext('2d');
    this.assets = assets;
    this.landmarks = null;
    this.lastFrame = -1;
    this.lastRun = 0;
    this.cost = 15;
  }

  get active() { return !!this.stream; }
  get aspect() { return this.video.videoWidth / this.video.videoHeight || 4 / 3; }

  async openCamera() {
    if (this.stream) return;
    if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('No camera API', 'NotSupportedError');
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
    });
    this.stream = stream;
    stream.getVideoTracks()[0].addEventListener('ended', () => this.stop());
    this.video.srcObject = stream;
    await this.video.play();
    this.overlay.width = 320;
    this.overlay.height = Math.round(320 / this.aspect);
  }

  async loadModel(onProgress) {
    if (this.landmarker) return;
    const { PoseLandmarker } = await import(this.assets.bundle);
    const model = await download(this.assets.model, onProgress);
    const files = { wasmLoaderPath: this.assets.wasmLoader, wasmBinaryPath: this.assets.wasmBinary };
    const create = delegate => PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetBuffer: model.slice(), delegate },
      runningMode: 'VIDEO',
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
    try {
      this.landmarker = await create('GPU');
    } catch (e) {
      console.warn('GPU ажиллахгүй байна, CPU ашиглана', e);
      this.landmarker = await create('CPU');
    }
  }

  /** Шинэ кадр боловсруулсан бол true. */
  poll(now) {
    if (!this.stream || !this.landmarker || this.video.readyState < 2) return false;
    if (this.video.currentTime === this.lastFrame) return false;
    // Удаан төхөөрөмж дээр тоглоомын зураглалд цаг үлдээнэ.
    if (now - this.lastRun < Math.min(120, this.cost * 2)) return false;
    this.lastFrame = this.video.currentTime;
    this.lastRun = now;
    const start = performance.now();
    this.landmarks = this.landmarker.detectForVideo(this.video, now).landmarks[0] ?? null;
    this.cost += (performance.now() - start - this.cost) * 0.1;
    this.draw();
    return true;
  }

  draw() {
    const { ctx, overlay: { width: w, height: h }, landmarks: lm } = this;
    ctx.clearRect(0, 0, w, h);
    if (!lm) return;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#ffd23c';
    for (const [a, b] of LINKS) {
      if (Math.min(lm[a].visibility, lm[b].visibility) < 0.4) continue;
      ctx.beginPath();
      ctx.moveTo(lm[a].x * w, lm[a].y * h);
      ctx.lineTo(lm[b].x * w, lm[b].y * h);
      ctx.stroke();
    }
  }

  stop() {
    this.stream?.getTracks().forEach(t => t.stop());
    this.stream = null;
    this.video.srcObject = null;
    this.landmarks = null;
    this.draw();
  }
}
