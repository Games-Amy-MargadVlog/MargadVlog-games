import * as THREE from 'three';
import { keepFit, spot, fullButton } from '../../shared/fit.js';
import { World, center, centerSlope, ground, HALF, RAMP } from './world.js';
import { Rider } from './rider.js';
import { MotionTracker } from './motion.js';
import { PoseCamera } from './pose.js';
import { Sound } from './audio.js';
import { Scoreboard } from './scoreboard.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('snowboard.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('snowboard.' + k, JSON.stringify(v)); } catch { /* хадгалах боломжгүй */ } },
};

const GRAVITY = 17, JUMP = 7.4, MODEL_BYTES = 5777746, RACE_SECONDS = 60;

// --- Зураглал ---
const renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
let ratio = Math.min(devicePixelRatio, 2);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 1000);
const world = new World(scene);
const rider = new Rider();
scene.add(rider.root);
function resize() {
  renderer.setPixelRatio(ratio);
  const cv = renderer.domElement, W = cv.clientWidth || innerWidth, H = cv.clientHeight || innerHeight;
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); keepFit(); fullButton(document.getElementById('full'), 'Бүтэн дэлгэц');
resize();

const dot = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0, '#fff'); r.addColorStop(0.5, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
})();
function cloud(n, size, opacity) {
  const g = new THREE.BufferGeometry();
  const pos = new THREE.BufferAttribute(new Float32Array(n * 3).fill(-9999), 3);
  g.setAttribute('position', pos);
  const p = new THREE.Points(g, new THREE.PointsMaterial({ map: dot, size, transparent: true, opacity, depthWrite: false, color: 0xffffff }));
  p.frustumCulled = false;
  scene.add(p);
  return { pos, n };
}
const spray = Object.assign(cloud(420, 0.26, 0.85), { next: 0, v: Array.from({ length: 420 }, () => ({ x: 0, y: 0, z: 0, life: 0 })) });
const flakes = cloud(calm ? 80 : 380, 0.11, 0.8);
const flakeSeed = Array.from({ length: flakes.n }, () => [Math.random() * 40, Math.random() * 22, Math.random() * 44]);

function puff(n, x, y, z, vx, power) {
  for (let i = 0; i < n; i++) {
    const k = spray.next = (spray.next + 1) % spray.n;
    spray.pos.setXYZ(k, x + (Math.random() - 0.5) * 0.5, y + 0.05, z + (Math.random() - 0.5) * 1.1);
    Object.assign(spray.v[k], { x: vx * (0.5 + Math.random()) + (Math.random() - 0.5) * power, y: Math.random() * power, z: (Math.random() - 0.5) * power, life: 0.4 + Math.random() * 0.4 });
  }
}

// Хавтангийн мөр
const TRAIL = 150;
const trail = { pts: [], geo: new THREE.BufferGeometry() };
trail.pos = new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3);
trail.geo.setAttribute('position', trail.pos);
trail.geo.setIndex(Array.from({ length: TRAIL - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
const trailMesh = new THREE.Mesh(trail.geo, new THREE.MeshBasicMaterial({ color: 0x7ea6d4, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }));
trailMesh.frustumCulled = false;
scene.add(trailMesh);

// --- Төлөв ---
const sound = new Sound();
sound.muted = store.get('muted', false);
const tracker = new MotionTracker();
const poseCam = new PoseCamera($('video'), $('skeleton'), window.SNOWBOARD_ASSETS);
const keys = new Set();
const touch = { lean: 0, id: null, y: 0 };
let mode = 'title';            // title | board | loading | calibrate | count | play | over
let useCamera = false, paused = false, lostSince = null, countLeft = 0, overAt = 0;
let signal = { visible: false, lean: 0, jump: false, tuck: 0, armL: 0.9, armR: 0.9, handsUp: false };
let jumpAt = -1e9;
let best = store.get('best', 0);
let race = store.get('race', false) === true;   // 60 секундийн уралдаан эсэх
const board = new Scoreboard(store);
let pendingScore = null;       // нэр хүлээж буй уралдааны дүн
const S = {};

function resetRun(playable) {
  Object.assign(S, { d: 0, u: 0, lean: 0, speed: playable ? 6 : 13, alt: 0, vy: 0, grounded: true, onRamp: null, spin: 0, crash: 0, safe: 0, hearts: 3, stars: 0, bonus: 0, tricks: 0, combo: 0, heading: 0, time: RACE_SECONDS });
  trail.pts = [];
  // Уралдаанд тухайн өдөр бүгд яг ижил замаар гулгана
  const now = new Date();
  world.reset(playable, race ? { seed: now.getFullYear() * 10000 + now.getMonth() * 100 + now.getDate(), ramp: 1100 } : {});
  renderHud(true);
}
const score = () => Math.floor(S.d) + S.stars * 10 + S.bonus;

// --- Дэлгэц ---
function show(next) {
  mode = next;
  document.body.dataset.mode = next;
  for (const el of document.querySelectorAll('[data-for]')) el.hidden = !el.dataset.for.split(' ').includes(next);
}
let hudKey = '';
function renderHud(force) {
  const key = [score(), Math.round(S.speed * 3.6), S.hearts, S.stars, Math.ceil(S.time)].join();
  if (key === hudKey && !force) return;
  hudKey = key;
  $('score').textContent = score().toLocaleString('en-US').replace(/,/g, ' ');
  $('speed').textContent = Math.round(S.speed * 3.6);
  $('stars').textContent = S.stars;
  const left = Math.max(0, Math.ceil(S.time));
  $('timer').textContent = left;
  $('timer').classList.toggle('hurry', left <= 10);
  $('hearts').setAttribute('aria-label', `${S.hearts} амь үлдсэн`);
  [...$('hearts').children].forEach((h, i) => h.classList.toggle('lost', i >= S.hearts));
}
let toastTimer;
function toast(text) {
  const t = $('toast');
  t.textContent = text;
  t.classList.remove('go'); void t.offsetWidth; t.classList.add('go');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('go'), 1300);
}
function setPaused(p, text = '') {
  if (p === paused && !text) return;
  paused = p;
  $('pause').hidden = !p;
  if (p) $('pauseText').textContent = text;
}

// --- Тоглоомын урсгал ---
function errorText(e) {
  if (e.name === 'NotAllowedError') return 'Камерын зөвшөөрөл алга. Хөтчийн хаягийн мөрөөс камерыг зөвшөөрөөд дахин дарна уу. Утасны Claude аппад камер ажиллахгүй, хөтчөөр нээгээрэй.';
  if (e.name === 'NotFoundError') return 'Камер олдсонгүй. Камераа залгаад дахин оролдоорой, эсвэл гараар тоглоорой.';
  if (e.name === 'NotReadableError') return 'Камерыг өөр програм ашиглаж байна. Түүнийг хаагаад дахин оролдоорой.';
  if (e.name === 'NotSupportedError') return 'Камер зөвхөн https:// эсвэл localhost хаягаар ажиллана.';
  return 'Хөдөлгөөн таних загвар ачаалагдсангүй. Интернэтээ шалгаад дахин оролдоорой.';
}
async function startCamera() {
  sound.start();
  $('error').hidden = true;
  $('loadText').textContent = 'Камерын зөвшөөрөл хүлээж байна';
  $('loadBar').style.width = '0%';
  show('loading');
  try {
    await poseCam.openCamera();
    $('loadText').textContent = 'Хөдөлгөөн таних загвар ачаалж байна';
    await poseCam.loadModel(n => { $('loadBar').style.width = Math.min(100, n / MODEL_BYTES * 100) + '%'; });
  } catch (e) {
    console.error(e);
    poseCam.stop();
    $('error').textContent = errorText(e);
    $('error').hidden = false;
    show('title');
    return;
  }
  useCamera = true;
  document.body.classList.add('cam');
  calibrate();
}
function startManual() {
  sound.start();
  useCamera = false;
  poseCam.stop();
  document.body.classList.remove('cam');
  begin();
}
function calibrate() {
  tracker.reset();
  resetRun(false);
  setPaused(false);
  show('calibrate');
}
function begin() {
  resetRun(true);
  setPaused(false);
  lostSince = null;
  countLeft = 3;
  jumpAt = -1e9;
  $('count').textContent = 3;
  sound.tick(false);
  show('count');
}
function finish() {
  const total = score(), record = total > (race ? board.best : best);
  if (record && !race) { best = total; store.set('best', best); }
  $('overTitle').textContent = record ? 'Шинэ дээд амжилт' : race ? 'Цаг дууслаа' : 'Гулгалт дууслаа';
  $('overScore').textContent = total;
  $('overDist').textContent = Math.floor(S.d) + ' м';
  $('overStars').textContent = S.stars;
  $('overTricks').textContent = S.tricks;
  $('overBest').textContent = race ? Math.max(total, board.best) : best;
  pendingScore = race && board.qualifies(total) ? { score: total, stars: S.stars } : null;
  $('nameForm').hidden = !pendingScore;
  $('overStats').hidden = false;
  $('overBoard').hidden = !race || !!pendingScore;
  if (race) board.render($('overBoard'));
  $('overHint').hidden = !useCamera || !!pendingScore;
  overAt = performance.now();
  signal.handsUp = false;
  tracker.handsUpSince = null;
  show('over');
  // Үсрэх товч дарсаар байхад санамсаргүй дахин эхлэхээс сэргийлж түр хүлээнэ
  setTimeout(() => { if (mode === 'over') $(pendingScore ? 'playerName' : 'again').focus({ preventScroll: true }); }, 900);
}
function saveScore() {
  if (!pendingScore) return;
  const name = $('playerName').value.trim().replace(/\s+/g, ' ');
  if (!name) { $('playerName').focus(); return; }
  const entry = board.add(name, pendingScore);
  pendingScore = null;
  $('playerName').value = '';
  $('nameForm').hidden = true;
  $('overStats').hidden = true;
  $('overBoard').hidden = false;
  $('overHint').hidden = !useCamera;
  board.render($('overBoard'), entry);
  overAt = performance.now();
  tracker.handsUpSince = null;
  $('again').focus({ preventScroll: true });
}
/** Нэрээ бичээд «Хадгалах» дараагүй ч оноог нь алдахгүй. */
const keepScore = () => { if ($('playerName').value.trim()) saveScore(); pendingScore = null; $('playerName').value = ''; };
const again = () => { keepScore(); if (useCamera) calibrate(); else begin(); };
function quit() {
  keepScore();
  poseCam.stop();
  useCamera = false;
  document.body.classList.remove('cam');
  setPaused(false);
  resetRun(false);
  showBest();
  show('title');
}
const showBest = () => { $('best').textContent = race ? board.best : best; };
function setRace(on) {
  race = on;
  store.set('race', race);
  document.body.classList.toggle('race', race);
  showBest();
}
function openBoard() {
  board.render($('boardList'));
  $('clearBoard').hidden = !board.entries.length;
  $('clearBoard').textContent = 'Самбарыг цэвэрлэх';
  clearArmed = false;
  show('board');
}
let clearArmed = false;

$('playCam').onclick = startCamera;
$('playKeys').onclick = startManual;
$('again').onclick = again;
$('quit').onclick = quit;
$('exit').onclick = quit;
$('nameForm').onsubmit = e => { e.preventDefault(); saveScore(); };
$('openBoard').onclick = openBoard;
$('closeBoard').onclick = () => { showBest(); show('title'); };
$('clearBoard').onclick = () => {
  if (!clearArmed) { clearArmed = true; $('clearBoard').textContent = 'Бүгдийг устгах уу? Дахин дар'; return; }
  board.clear();
  openBoard();
};
for (const r of document.querySelectorAll('input[name=game]')) {
  r.checked = (r.value === 'race') === race;
  r.onchange = () => setRace(r.value === 'race');
}
setRace(race);
$('resume').onclick = () => { lostSince = null; setPaused(false); };
const muteLabel = () => { $('mute').setAttribute('aria-pressed', sound.muted); $('mute').textContent = sound.muted ? 'Дуу нээх' : 'Дуу хаах'; };
$('mute').onclick = () => { sound.setMuted(!sound.muted); store.set('muted', sound.muted); muteLabel(); };
muteLabel();
$('sense').value = store.get('sense', 1);
const setSense = () => { tracker.sensitivity = Number($('sense').value) || 1; };
$('sense').oninput = () => { setSense(); store.set('sense', tracker.sensitivity); };
setSense();

const JUMP_KEYS = ['Space', 'ArrowUp', 'KeyW'];
addEventListener('keydown', e => {
  if (e.target.closest?.('button, input')) return;
  if (JUMP_KEYS.includes(e.code) || e.code === 'ArrowDown') e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (JUMP_KEYS.includes(e.code)) jumpAt = performance.now();
  if (e.code === 'KeyP' || e.code === 'Escape') if (mode === 'play') setPaused(!paused, 'Түр зогссон');
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); touch.lean = 0; });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') setPaused(true, 'Түр зогссон'); });
$('scene').addEventListener('pointerdown', e => {
  document.activeElement?.blur();
  Object.assign(touch, { lean: spot(e, renderer.domElement).x < 0.5 ? -1 : 1, id: e.pointerId, y: e.clientY });
});
addEventListener('pointermove', e => {
  if (e.pointerId === touch.id && touch.y - e.clientY > 45) { jumpAt = performance.now(); touch.y = e.clientY; }
});
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerId === touch.id) { touch.lean = 0; touch.id = null; } });

// --- Оролт ---
function readMotion(now) {
  if (!useCamera || !poseCam.poll(now)) return;
  signal = tracker.update(poseCam.landmarks, now, poseCam.aspect);
  // Таних ажиллагаа удаж болох тул цагийг дууссаны дараа авна
  if (signal.jump) { jumpAt = performance.now(); $('camBox').classList.add('jump'); setTimeout(() => $('camBox').classList.remove('jump'), 350); }
  $('leanDot').style.left = 50 + signal.lean * 46 + '%';
  if (mode === 'calibrate') {
    $('calBar').style.width = tracker.progress * 100 + '%';
    $('calText').textContent = !signal.visible ? 'Камерын өмнө зогсоорой' : signal.full ? 'Сайн байна, хөдлөлгүй зогс' : 'Хөдлөлгүй зогс. Арай ухарвал ташаа харагдаж, илүү нарийн танина';
    if (tracker.calibrated) begin();
  } else if (mode === 'play') {
    if (signal.visible) {
      if (lostSince !== null && paused) setPaused(false);
      lostSince = null;
    } else {
      lostSince ??= now;
      if (now - lostSince > 1200 && !paused) setPaused(true, 'Таныг харахгүй байна. Камерын өмнө буцаж ирнэ үү');
    }
  } else if (mode === 'over' && !pendingScore && signal.handsUp && now - overAt > 1500) again();
}
function controls(time) {
  if (mode === 'title' || mode === 'loading' || mode === 'board') return { lean: Math.sin(time * 0.8) * 0.7, tuck: 0, armL: 1, armR: 1 };
  if (mode === 'calibrate') return { lean: 0, tuck: 0, armL: signal.armL, armR: signal.armR };
  const key = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0) || touch.lean;
  const tuck = keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0;
  if (useCamera) return { lean: key || signal.lean, tuck: Math.max(tuck, signal.tuck), armL: signal.armL, armR: signal.armR };
  return { lean: key, tuck, armL: 1.05, armR: 1.05 };
}

// --- Физик ---
function step(dt, input, now) {
  S.lean += (input.lean - S.lean) * (1 - Math.exp(-dt * (useCamera ? 14 : 8)));
  S.tuck = input.tuck;
  if (race && mode === 'play') {
    const before = Math.ceil(S.time);
    S.time -= dt;
    if (S.time <= 0) { S.time = 0; finish(); return; }
    if (Math.ceil(S.time) < before && before <= 6) sound.tick(false);
  }
  const target = mode === 'play' ? (race ? 15 + 10 * Math.min(1, S.d / 1100) : 13 + 12 * Math.min(1, S.d / 2600)) + S.tuck * 5 : mode === 'count' ? 7 : 13;
  S.speed += (target - S.speed) * (1 - Math.exp(-dt * (S.speed > target ? 2 : 0.9)));
  if (S.crash > 0) {
    S.crash += dt / 0.9;
    S.speed = Math.max(4, S.speed - 22 * dt);
    if (S.crash >= 1) {
      S.crash = 0;
      if (S.hearts <= 0) { finish(); return; }
    }
  }
  S.safe = Math.max(0, S.safe - dt);

  const steer = S.crash ? 0 : S.lean;
  const prevD = S.d, dir = steer * 0.62;
  S.d += S.speed * Math.cos(dir) * dt;
  S.u += Math.sin(dir) * S.speed * dt * (S.grounded ? 1 : 0.75);
  if (Math.abs(S.u) > HALF - 0.4) {
    S.u = clamp(S.u, -HALF + 0.4, HALF - 0.4);
    if (S.speed > 11) S.speed -= 7 * dt;
  }
  S.heading = -(dir * 0.95 + Math.atan(centerSlope(S.d)));

  if (mode === 'play') collide(prevD, now);

  // Налуу тавцан
  if (S.onRamp) {
    const t = (S.d - S.onRamp.d) / RAMP.length;
    if (t >= 1 || Math.abs(S.u - S.onRamp.u) > RAMP.half) {
      const boost = t >= 1;
      S.onRamp = null;
      if (S.grounded) { S.grounded = false; S.vy = boost ? 8.2 + S.speed * 0.08 : 0; if (boost) sound.jump(); }
    } else if (S.grounded) S.alt = RAMP.height * t * t;
  }
  // Үсрэлт: газардахаас өмнөхөн өгсөн командыг ч хүлээж авна
  if (mode === 'play' && S.grounded && !S.crash && now - jumpAt < 220) {
    jumpAt = -1e9;
    S.grounded = false;
    S.vy = JUMP + (S.onRamp ? 3.4 : 0);
    S.onRamp = null;
    sound.jump();
    burst(10);
  }
  if (!S.grounded) {
    S.vy -= GRAVITY * dt;
    S.alt += S.vy * dt;
    if (S.alt > 0.7) S.spin -= steer * 6.4 * dt;
    if (S.alt <= 0) landed();
  } else if (S.spin) {
    const whole = Math.round(S.spin / (Math.PI * 2)) * Math.PI * 2;
    S.spin += (whole - S.spin) * (1 - Math.exp(-dt * 12));
    if (Math.abs(S.spin - whole) < 0.01) S.spin = 0;
  }
}
function landed() {
  S.alt = 0; S.vy = 0; S.grounded = true;
  rider.land = 1;
  sound.land();
  burst(22);
  const turns = Math.floor(Math.abs(S.spin) / (Math.PI * 2) + 0.2);
  if (turns && mode === 'play' && !S.crash) {
    S.bonus += turns * 100;
    S.tricks++;
    toast(`${turns * 360}° эргэлт +${turns * 100}`);
    sound.trick();
  }
}
const burst = n => puff(n, center(S.d) + S.u, ground(S.u, S.d), -S.d, 0, 4);

function collide(prevD, now) {
  for (const it of world.items) {
    if (it.done || it.d > S.d + 2) continue;
    const du = S.u - it.u;
    if (it.type === 'star') {
      if (Math.abs(it.d - S.d) < 1 + S.d - prevD && Math.abs(du) < 1.35 && Math.abs(S.alt + 0.9 - it.lift) < 1.5) {
        it.done = it.gone = true;
        S.stars++;
        S.combo = now - (S.lastStar ?? 0) < 900 ? S.combo + 1 : 0;
        S.lastStar = now;
        sound.star(S.combo);
      }
    } else if (it.type === 'ramp') {
      if (S.d >= it.d) {
        it.done = true;
        if (S.grounded && !S.crash && Math.abs(du) < RAMP.half) S.onRamp = it;
      }
    } else if (S.d + 0.4 > it.d - it.deep && prevD < it.d + it.deep) {
      if (Math.abs(du) > it.w + 0.25) continue;
      if (S.alt > it.h) { it.cleared = true; continue; }
      if (S.safe > 0 || S.crash > 0) continue;
      it.done = true;
      hit();
    } else if (S.d > it.d + it.deep) {
      it.done = true;
      if (it.cleared && !S.crash) { S.bonus += 20; toast('Сайн үсэрлээ +20'); }
    }
  }
}
function hit() {
  if (!race) S.hearts--;   // уралдаанд амь биш, цаг алдана
  S.crash = 0.001;
  S.safe = 2.6;
  S.spin = 0;
  S.onRamp = null;
  if (!S.grounded) S.vy = Math.min(S.vy, 0);
  sound.crash();
  burst(60);
  toast(S.hearts ? 'Унчихлаа' : 'Сүүлчийн уналт');
}

// --- Кадр бүр ---
const look = new THREE.Vector3(), eye = new THREE.Vector3(), want = new THREE.Vector3();
let roll = 0, camLift = 0, viewShift = 0;
function present(dt, time, input) {
  const x = center(S.d) + S.u, g = ground(S.u, S.d), y = g + S.alt, z = -S.d;
  const slope = (ground(S.u, S.d + 0.8) - ground(S.u, S.d - 0.8)) / 1.6;
  rider.root.position.set(x, y + 0.02, z);
  rider.root.visible = !(S.safe > 0 && !S.crash && Math.sin(time * 28) > 0.3);
  rider.update(dt, {
    lean: S.lean, tuck: S.tuck ?? 0, grounded: S.grounded, heading: S.heading, spin: S.spin, crash: S.crash, time,
    armL: input.armL, armR: input.armR,
    pitch: Math.atan(slope) + (S.grounded ? (S.onRamp ? 0.42 : 0) : clamp(S.vy * 0.035, -0.25, 0.25)),
  });

  if (S.grounded && S.speed > 5 && !paused) {
    const n = Math.abs(S.lean) * S.speed * dt * 9;
    puff(Math.floor(n) + (Math.random() < n % 1 ? 1 : 0), x, g, z + 0.4, -S.lean * 5, 2.4);
  }
  for (let i = 0; i < spray.n; i++) {
    const v = spray.v[i];
    if (v.life <= 0) continue;
    v.life -= dt; v.y -= 9 * dt;
    if (v.life <= 0) spray.pos.setXYZ(i, 0, -9999, 0);
    else spray.pos.setXYZ(i, spray.pos.getX(i) + v.x * dt, spray.pos.getY(i) + v.y * dt, spray.pos.getZ(i) + v.z * dt);
  }
  spray.pos.needsUpdate = true;

  const pts = trail.pts;
  if (!pts.length || S.d - pts[0].d > 0.45) {
    const w = 0.12 + Math.abs(S.lean) * 0.12;
    pts.unshift({ d: S.d, a: [x - w, ground(S.u - w, S.d) + 0.035, z], b: [x + w, ground(S.u + w, S.d) + 0.035, z], up: !S.grounded || !!S.onRamp });
    pts.length = Math.min(pts.length, TRAIL);
    for (let i = 0; i < TRAIL; i++) {
      const p = pts[Math.min(i, pts.length - 1)];
      trail.pos.setXYZ(i * 2, ...p.a);
      trail.pos.setXYZ(i * 2 + 1, ...(p.up ? p.a : p.b));
    }
    trail.pos.needsUpdate = true;
  }

  // Камер: ард талаас нь дагана
  const title = mode === 'title' || mode === 'loading' || mode === 'board';
  const narrow = camera.aspect < 0.8;
  const dist = (narrow ? 7.6 : 6.2) + S.speed * 0.04, cd = S.d - dist, cu = S.u * 0.86;
  camLift += (S.alt * 0.55 - camLift) * (1 - Math.exp(-dt * 6));
  want.set(center(cd) + cu, Math.max(ground(cu, cd), g) + 2.5 + camLift, -cd);
  if (title) {
    const a = 0.5 + Math.sin(time * 0.15) * 0.25;
    want.set(x + Math.sin(a) * 6.4, g + 2.3, z + Math.cos(a) * 6.2);
  }
  if (eye.distanceTo(want) > 30) eye.copy(want);
  eye.x += (want.x - eye.x) * (1 - Math.exp(-dt * 9));
  eye.y += (want.y - eye.y) * (1 - Math.exp(-dt * 14));
  eye.z = want.z;
  camera.position.copy(eye);
  if (title && !narrow) look.set(x, g + 1.1, z);
  else look.set(center(S.d + 9) + S.u * 0.9, ground(S.u, S.d + 9) + 1.7 + camLift * 0.7, -(S.d + 9));
  camera.lookAt(look);
  roll += ((calm || title ? 0 : -S.lean * 0.07) - roll) * (1 - Math.exp(-dt * 5));
  camera.rotateZ(roll);
  // Нүүр хуудсанд гулгагчийг картын хажууд, баруун талд харуулна
  const shift = title && !narrow ? -0.31 : 0;
  const W = renderer.domElement.clientWidth || innerWidth, H = renderer.domElement.clientHeight || innerHeight;
  if (shift !== viewShift || (shift && camera.view?.fullWidth !== W)) {
    viewShift = shift;
    if (shift) camera.setViewOffset(W, H, shift * W, 0, W, H);
    else camera.clearViewOffset();
  }
  const fov = (narrow ? 72 : 58) + (calm ? 0 : S.speed * 0.45);
  if (Math.abs(fov - camera.fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }

  const mod = (a, n) => ((a % n) + n) % n;
  flakeSeed.forEach(([a, b, c], i) => flakes.pos.setXYZ(i,
    eye.x - 20 + mod(a - eye.x + Math.sin(time + i) * 0.4, 40), eye.y - 9 + mod(b - eye.y - time * 1.6, 22), eye.z - 40 + mod(c - eye.z, 44)));
  flakes.pos.needsUpdate = true;
}

// Удаан төхөөрөмж дээр чанарыг шаталж бууруулна
const perf = { n: 0, sum: 0 };
function adaptQuality(ms) {
  if (ms > 200) return;
  perf.sum += ms;
  if (++perf.n < 90) return;
  const avg = perf.sum / perf.n;
  perf.n = perf.sum = 0;
  if (avg < 26) return;
  if (ratio > 1) { ratio = Math.max(1, ratio - 0.5); resize(); }
  else if (world.sun.castShadow) world.sun.castShadow = false;
  else if (ratio > 0.6) { ratio = 0.6; resize(); }
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const ms = now - last;
  last = now;
  const dt = Math.min(0.05, ms / 1000), time = now / 1000;
  adaptQuality(ms);
  // Тоглоомын цагийг performance.now()-оор нэгтгэнэ
  readMotion(performance.now());
  const input = controls(time);
  if (!paused) {
    if (mode === 'count') {
      const before = Math.ceil(countLeft);
      countLeft -= dt;
      const after = Math.ceil(countLeft);
      if (after < before) { if (after > 0) $('count').textContent = after; sound.tick(after <= 0); }
      if (countLeft <= 0) { jumpAt = -1e9; show('play'); toast('Явлаа!'); }
    }
    if (mode !== 'over') for (let left = dt; left > 0 && mode !== 'over'; left -= 1 / 60) step(Math.min(left, 1 / 60), input, performance.now());
    world.update(S.d, time);
    present(dt, time, input);
    if (mode === 'play') renderHud();
  }
  sound.ride(paused || mode === 'over' || mode === 'title' || mode === 'board' ? 0 : S.speed, S.lean, S.grounded);
  renderer.render(scene, camera);
}
resetRun(false);
show('title');
requestAnimationFrame(frame);

// Тест, алдаа хайхад зориулсан
window.snowboard = { state: S, world, tracker, get signal() { return signal; }, get mode() { return mode; }, get paused() { return paused; },
  begin, show, step(dt, input, now) { step(dt, input, now); world.update(S.d, now / 1000); }, jump(now) { jumpAt = now; } };
