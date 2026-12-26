// Бүх тоглоомын дундын хэсэг: дэлгэцүүд, камер, тоолуур, онооны самбар, зургийн давталт.
import * as THREE from 'three';
import { PoseCamera } from '../snowboard/js/pose.js';
import { Scoreboard } from '../snowboard/js/scoreboard.js';
import { Sound } from '../snowboard/js/audio.js';
import { keepFit, spot, fullButton } from './fit.js';
import { readBody, handsUp } from './body.js';

const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/';
const ASSETS = {
  bundle: CDN + 'vision_bundle.mjs',
  wasmLoader: CDN + 'wasm/vision_wasm_internal.js',
  wasmBinary: CDN + 'wasm/vision_wasm_internal.wasm',
  model: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
};
const MODEL_BYTES = 5777746, CALIBRATE_MS = 1200;
const $ = id => document.getElementById(id);

const page = c => `
<canvas id="scene" aria-label="${c.title}"></canvas>
<section id="title" data-for="title">
  <p id="error" role="alert" hidden></p>
  <div class="card"><h1>${c.title}</h1><p class="lead">${c.lead}</p>
    <ul class="moves">${c.moves.map(([b, t]) => `<li><b>${b}</b>${t}</li>`).join('')}</ul>
    ${c.note ? `<p class="note">${c.note}</p>` : ''}</div>
  <div class="row">${c.pose ? '<button class="main grow" id="playCam">Камераар тоглох</button><button class="grow" id="playKeys">Гараар тоглох</button>' : '<button class="main grow" id="playKeys">Эхлэх</button>'}</div>
  <div class="row"><a class="btn small grow" href="../">Бүх тоглоом</a>${c.board === false ? '' : '<button class="small grow" id="openBoard">Онооны самбар</button>'}</div>
</section>
<div class="center" data-for="loading" hidden><div class="panel" role="status"><h2>Бэлдэж байна</h2><p id="loadText"></p><div class="bar"><i id="loadBar"></i></div></div></div>
<div class="center" id="calPanel" data-for="calibrate" hidden><div class="panel" role="status"><h2>Шулуун зогс</h2><p id="calText"></p><div class="bar"><i id="calBar"></i></div><button class="small" id="calQuit">Болих</button></div></div>
<div class="center" data-for="count" hidden><div id="count" class="num">3</div></div>
<div class="center" data-for="board" hidden><div class="panel"><h2>Онооны самбар</h2><p>Энэ төхөөрөмж дээрх эхний 10</p><ol class="board" id="boardList"></ol>
  <div class="row"><button class="main" id="closeBoard">Буцах</button><button id="clearBoard"></button></div></div></div>
<div id="hud" data-for="count play" hidden><div id="stats"><div id="score" class="num">0</div><div id="sub"></div></div>
  <div class="row" style="gap:8px;flex-wrap:nowrap"><button class="small" id="full"></button><button class="small" id="mute"></button><button class="small" id="exit">Гарах</button></div></div>
<div id="timer" class="num" data-for="count play" hidden></div>
<div id="toast" role="status"></div>
<div id="stick" hidden><i></i></div>
<div id="pads" hidden></div>
<div id="camBox"><div class="view"><video id="video" playsinline muted></video><canvas id="skeleton"></canvas></div></div>
<div class="center" data-for="over" hidden><div class="panel"><h2 id="overTitle"></h2><div id="overScore" class="num"></div>
  <form id="nameForm" hidden><label for="playerName">Эхний 10-т орлоо! Нэрээ бичээрэй</label><div><input id="playerName" type="text" maxlength="16" autocomplete="off" enterkeyhint="done"><button class="main">Хадгалах</button></div></form>
  <ol class="board" id="overBoard" hidden></ol><dl id="overStats"></dl>
  <p id="overHint">Дахин тоглох бол хоёр гараа дээш өргө</p>
  <div class="row"><button class="main" id="again">Дахин тоглох</button><button id="quit">Нүүр хуудас</button></div></div></div>
<div class="center" id="pause" hidden><div class="panel" role="status"><h2 id="pauseText"></h2><button class="main" id="resume">Үргэлжлүүлэх</button></div></div>`;

function cameraError(e) {
  if (e.name === 'NotAllowedError') return 'Камерын зөвшөөрөл алга. Хөтчийн хаягийн мөрөөс камерыг зөвшөөрөөд дахин дарна уу.';
  if (e.name === 'NotFoundError') return 'Камер олдсонгүй. Камераа залгаад дахин оролдоорой, эсвэл гараар тоглоорой.';
  if (e.name === 'NotReadableError') return 'Камерыг өөр програм ашиглаж байна. Түүнийг хаагаад дахин оролдоорой.';
  if (e.name === 'NotSupportedError') return 'Энэ хөтөч дотор камер ажиллахгүй байна. Chrome эсвэл Safari-гаар нээгээрэй.';
  return 'Хөдөлгөөн таних загвар ачаалагдсангүй. Интернэтээ шалгаад дахин оролдоорой.';
}

/**
 * cfg: id, title, lead, moves, note, seconds (0 = хугацаагүй), board, countdown,
 *      start(), update(dt), render(dt, time), score(), stats(), sub(),
 *      pose(body, now) - камерын шинэ кадр бүрд, body нь null байж болно
 *      buttons: [[id, нэр]] - утасны товчнууд, stick: true - утасны зүүн талд хөдөлгөөний бариул, 'all' - дэлгэцийн хаана ч, хулганаар ч
 */
export function createGame(cfg) {
  // words: { 'Монгол үг': 'орчуулга' }
  const tr = s => cfg.words?.[s] ?? s;
  document.body.insertAdjacentHTML('afterbegin', page(cfg));
  if (cfg.words) for (const el of document.querySelectorAll('button, a.btn')) el.textContent = tr(el.textContent);
  document.body.classList.toggle('timed', !!(cfg.seconds || cfg.timer));
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(`${cfg.id}.${k}`)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(`${cfg.id}.${k}`, JSON.stringify(v)); } catch { /* хадгалах боломжгүй */ } },
  };
  const renderer = new THREE.WebGLRenderer({ canvas: $('scene'), antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, 1, 0.1, 2000);
  const sound = new Sound(), board = new Scoreboard(store);
  sound.muted = store.get('muted', false);
  const poseCam = cfg.pose && new PoseCamera($('video'), $('skeleton'), ASSETS);

  const g = {
    THREE, scene, camera, renderer, sound, store, mode: 'title', paused: false, useCamera: false,
    keys: new Set(), pressed: new Set(), time: cfg.seconds || 0, base: null,
    pointer: { x: 0, y: 0, down: false, type: 'mouse' },   // x, y: -1..1
    stick: { x: 0, y: 0 }, look: { x: 0, y: 0 },
    calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
    toast, finish, setTimer: s => { $('timer').textContent = s; },
  };

  // --- Дэлгэцийн хэмжээ, чанар ---
  let ratio = Math.min(devicePixelRatio, 2);
  function resize() {
    renderer.setPixelRatio(ratio);
    const cv = renderer.domElement, W = cv.clientWidth || innerWidth, H = cv.clientHeight || innerHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    // Нүүр хуудсанд 3D дүрийг картын хажууд харуулна
    if (g.mode === 'title' && camera.aspect > 1.1) camera.setViewOffset(W, H, -0.24 * W, 0, W, H);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    cfg.resize?.(camera.aspect);
  }
  addEventListener('resize', resize); keepFit(); fullButton($('full'), tr('Бүтэн дэлгэц'));
  const perf = { n: 0, sum: 0 };
  function adapt(ms) {
    if (ms > 200) return;
    perf.sum += ms;
    if (++perf.n < 90) return;
    const avg = perf.sum / perf.n;
    perf.n = perf.sum = 0;
    if (avg < 26) return;
    // sharp: дүрсийг хэт бүдгэрүүлэхгүй, оронд нь сүүдрийг унтраана
    if (cfg.sharp) {
      if (ratio > 1.5) { ratio = 1.5; resize(); } else if (!g.shadowsOff && avg > 34) { g.shadowsOff = true; scene.traverse(o => { if (o.isLight) o.castShadow = false; }); } else if (ratio > 1.25 && avg > 34) { ratio = 1.25; resize(); }
      return;
    }
    if (ratio > 1) { ratio = Math.max(1, ratio - 0.5); resize(); } else if (renderer.shadowMap.enabled && !g.shadowsOff) {
      g.shadowsOff = true;
      scene.traverse(o => { if (o.isLight) o.castShadow = false; });
    } else if (ratio > 0.6) { ratio = 0.6; resize(); }
  }

  let touchSeen = matchMedia('(pointer: coarse)').matches, stickId = null, lookId = null, origin = null, lastLook = null;
  const activePointers = new Set();
  function clearInput() {
    g.keys.clear();
    g.pressed.clear();
    activePointers.clear();
    stickId = null;
    lookId = null;
    origin = null;
    lastLook = null;
    g.stick.x = g.stick.y = 0;
    g.look.x = g.look.y = 0;
    g.pointer.down = false;
    $('stick').hidden = true;
  }
  function releasePointer(id) {
    activePointers.delete(id);
    if (id === stickId) {
      stickId = null;
      origin = null;
      g.stick.x = g.stick.y = 0;
      $('stick').hidden = true;
    }
    if (id === lookId) {
      lookId = null;
      lastLook = null;
    }
    if (activePointers.size === 0) {
      stickId = null;
      lookId = null;
      origin = null;
      lastLook = null;
      g.stick.x = g.stick.y = 0;
      g.pointer.down = false;
      $('stick').hidden = true;
    }
  }
  g.clearInput = clearInput;

  // --- Дэлгэцүүд ---
  function show(mode) {
    g.mode = mode;
    document.body.dataset.mode = mode;
    for (const el of document.querySelectorAll('[data-for]')) el.hidden = !el.dataset.for.split(' ').includes(mode);
    if (!cfg.seconds && !cfg.timer) $('timer').hidden = true;
    $('pads').hidden = !(mode === 'play' && cfg.buttons && touchSeen);
    clearInput();
    resize();
  }
  let toastTimer;
  function toast(text) {
    const t = $('toast');
    t.textContent = text;
    t.classList.remove('go'); void t.offsetWidth; t.classList.add('go');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('go'), 1300);
  }
  function pause(on, text = 'Түр зогссон') {
    g.paused = on;
    if (on) clearInput();
    $('pause').hidden = !on;
    $('pauseText').textContent = tr(text);
  }
  let hud = '';
  function renderHud() {
    const s = String(cfg.score()), sub = cfg.sub?.() ?? '', key = s + '|' + sub + '|' + Math.ceil(g.time);
    if (key === hud) return;
    hud = key;
    $('score').textContent = s;
    $('sub').textContent = sub;
    if (cfg.seconds) {
      const left = Math.max(0, Math.ceil(g.time));
      $('timer').textContent = left > 99 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : left;
      $('timer').classList.toggle('hurry', left <= 10);
    }
  }

  // --- Тоглоомын урсгал ---
  let countLeft = 0, overAt = 0, lostSince = null, upSince = null, samples = [], pending = null;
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
      $('error').textContent = cameraError(e);
      $('error').hidden = false;
      show('title');
      return;
    }
    g.useCamera = true;
    document.body.classList.add('cam');
    calibrate();
  }
  function calibrate() {
    samples = [];
    upSince = null;
    cfg.start();
    $('calBar').style.width = '0%';
    show('calibrate');
  }
  function begin() {
    hud = '';
    g.time = cfg.seconds || 0;
    lostSince = null;
    g.keys.clear(); g.pressed.clear();
    pause(false);
    cfg.start();
    renderHud();
    if (cfg.countdown === false) { show('play'); cfg.go?.(); return; }
    countLeft = 3;
    $('count').textContent = 3;
    sound.tick(false);
    show('count');
  }
  function startManual() {
    sound.start();
    g.useCamera = false;
    poseCam?.stop();
    document.body.classList.remove('cam');
    begin();
  }
  function finish(title = 'Цаг дууслаа') {
    if (g.mode !== 'play') return;
    const total = cfg.score(), record = total > board.best;
    $('overTitle').textContent = record ? 'Шинэ дээд амжилт' : title;
    $('overScore').textContent = total;
    $('overStats').replaceChildren(...cfg.stats().map(([k, v]) => {
      const d = document.createElement('div');
      d.append(Object.assign(document.createElement('dt'), { textContent: k }), Object.assign(document.createElement('dd'), { textContent: v }));
      return d;
    }));
    pending = board.qualifies(total) ? { score: total } : null;
    $('nameForm').hidden = !pending;
    $('overStats').hidden = false;
    $('overBoard').hidden = !!pending;
    board.render($('overBoard'));
    $('overHint').hidden = !g.useCamera || !!pending;
    overAt = performance.now();
    upSince = null;
    sound.trick();
    show('over');
    // Товч дарсаар байхад санамсаргүй дахин эхлэхээс сэргийлнэ
    setTimeout(() => { if (g.mode === 'over') $(pending ? 'playerName' : 'again').focus({ preventScroll: true }); }, 900);
  }
  function save() {
    const name = $('playerName').value.trim().replace(/\s+/g, ' ');
    if (!pending) return;
    if (!name) { $('playerName').focus(); return; }
    const entry = board.add(name, pending);
    pending = null;
    $('playerName').value = '';
    $('nameForm').hidden = $('overStats').hidden = true;
    $('overBoard').hidden = false;
    $('overHint').hidden = !g.useCamera;
    board.render($('overBoard'), entry);
    overAt = performance.now();
    $('again').focus({ preventScroll: true });
  }
  const keep = () => { if ($('playerName').value.trim()) save(); pending = null; $('playerName').value = ''; };
  const again = () => { keep(); if (g.useCamera) calibrate(); else begin(); };
  function quit() {
    keep();
    poseCam?.stop();
    g.useCamera = false;
    document.body.classList.remove('cam');
    pause(false);
    cfg.start();
    show('title');
  }
  let armed = false;
  function openBoard() {
    armed = false;
    board.render($('boardList'));
    $('clearBoard').hidden = !board.entries.length;
    $('clearBoard').textContent = 'Самбарыг цэвэрлэх';
    show('board');
  }
  $('playKeys').onclick = startManual;
  if (cfg.pose) $('playCam').onclick = startCamera;
  if (cfg.board !== false) $('openBoard').onclick = openBoard;
  $('closeBoard').onclick = () => show('title');
  $('clearBoard').onclick = () => {
    if (!armed) { armed = true; $('clearBoard').textContent = 'Бүгдийг устгах уу? Дахин дар'; return; }
    board.clear();
    openBoard();
  };
  $('nameForm').onsubmit = e => { e.preventDefault(); save(); };
  $('again').onclick = again;
  $('quit').onclick = $('exit').onclick = $('calQuit').onclick = quit;
  $('resume').onclick = () => { lostSince = null; pause(false); };
  const muteLabel = () => { $('mute').textContent = tr(sound.muted ? 'Дуу нээх' : 'Дуу хаах'); };
  $('mute').onclick = () => { sound.setMuted(!sound.muted); store.set('muted', sound.muted); muteLabel(); $('mute').blur(); };
  muteLabel();

  // --- Гар, хулгана, хүрэлт ---
  addEventListener('keydown', e => {
    if (e.target.closest?.('button, input, a')) return;
    if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
    if (e.repeat) return;
    if ((e.code === 'KeyP' || e.code === 'Escape') && g.mode === 'play') { pause(!g.paused); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    g.keys.add(e.code);
    g.pressed.add(e.code);
  });
  addEventListener('keyup', e => {
    g.keys.delete(e.code);
    if (e.code === 'MetaLeft' || e.code === 'MetaRight' || e.code === 'AltLeft' || e.code === 'AltRight') g.keys.clear();
  });
  addEventListener('blur', clearInput);
  addEventListener('pagehide', clearInput);
  addEventListener('contextmenu', e => { if (!e.defaultPrevented) clearInput(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearInput();
    if (document.hidden && g.mode === 'play') pause(true);
    // Өөр апп руу шилжихэд дуу дангаараа үргэлжлэхгүй
    if (sound.ctx && sound.ctx.state !== 'closed') (document.hidden ? sound.ctx.suspend() : sound.ctx.resume()).catch(() => {});
  });
  const place = e => { const p = spot(e, $('scene')); g.pointer.x = p.x * 2 - 1; g.pointer.y = 1 - p.y * 2; g.pointer.type = e.pointerType; };
  $('scene').addEventListener('contextmenu', e => e.preventDefault());
  $('scene').addEventListener('pointerdown', e => {
    document.activeElement?.blur();
    if (e.pointerType === 'touch' && !touchSeen) { touchSeen = true; $('pads').hidden = !(cfg.buttons && g.mode === 'play'); }
    activePointers.add(e.pointerId);
    try { $('scene').setPointerCapture(e.pointerId); } catch { /* ignore unsupported capture */ }
    if (stickId !== null && !activePointers.has(stickId)) stickId = null;
    if (stickId === null && (cfg.stick === 'all' || (cfg.stick && e.pointerType === 'touch' && spot(e, $('scene')).x < 0.5))) {
      stickId = e.pointerId;
      origin = [e.clientX, e.clientY];
      Object.assign($('stick').style, { left: spot(e, $('scene')).x * 100 + '%', top: spot(e, $('scene')).y * 100 + '%' });
      $('stick').firstElementChild.style.transform = '';
      $('stick').hidden = false;
      return;
    }
    if (cfg.stick) { lookId = e.pointerId; lastLook = [e.clientX, e.clientY]; }
    place(e);
    g.pointer.down = true;
    if (g.mode === 'play' && !g.paused) cfg.tap?.(g.pointer);
  });
  addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse' && e.buttons === 0 && (stickId === e.pointerId || lookId === e.pointerId || g.pointer.down)) {
      releasePointer(e.pointerId);
    }
    if (e.pointerId === stickId) {
      let x = (e.clientX - origin[0]) / 50, y = (e.clientY - origin[1]) / 50;
      const l = Math.max(1, Math.hypot(x, y));
      x /= l; y /= l;
      Object.assign(g.stick, { x, y: -y });
      $('stick').firstElementChild.style.transform = `translate(${x * 40}px,${y * 40}px)`;
    } else if (e.pointerId === lookId) {
      g.look.x += e.clientX - lastLook[0]; g.look.y += e.clientY - lastLook[1];
      lastLook = [e.clientX, e.clientY];
    } else place(e);
  });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => {
    const wasStick = e.pointerId === stickId;
    if (!wasStick && e.pointerType === 'touch') place(e);
    releasePointer(e.pointerId);
  });
  $('scene').addEventListener('lostpointercapture', e => releasePointer(e.pointerId));
  for (const [code, label] of cfg.buttons ?? []) {
    const b = Object.assign(document.createElement('button'), { textContent: label });
    b.onpointerdown = e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { /* ignore */ } g.keys.add(code); g.pressed.add(code); };
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => g.keys.delete(code);
    $('pads').append(b);
  }

  // --- Камер ---
  function readPose(now) {
    if (!g.useCamera || !poseCam.poll(now)) return;
    const b = readBody(poseCam.landmarks, poseCam.aspect);
    now = performance.now();
    if (g.mode === 'calibrate') {
      const f = samples[0]?.b;
      if (!b || (f && Math.hypot(b.shoulders.x - f.shoulders.x, b.shoulders.y - f.shoulders.y) > f.width * 0.3)) samples = [];
      if (b) samples.push({ b, now });
      $('calText').textContent = !b ? 'Камерын өмнө зогсоорой' : (cfg.ready?.(b) ?? 'Сайн байна, хөдлөлгүй зогс');
      const span = samples.length ? now - samples[0].now : 0;
      $('calBar').style.width = Math.min(100, span / CALIBRATE_MS * 100) + '%';
      if (span > CALIBRATE_MS && samples.length > 3) {
        const avg = f => samples.reduce((s, v) => s + f(v.b), 0) / samples.length;
        g.base = { x: avg(v => v.shoulders.x), y: avg(v => v.shoulders.y), noseX: avg(v => v.nose.x), noseY: avg(v => v.nose.y), width: avg(v => v.width) };
        begin();
      }
    } else if (g.mode === 'play') {
      if (b) { if (lostSince !== null && g.paused) pause(false); lostSince = null; } else {
        lostSince ??= now;
        if (now - lostSince > 1500 && !g.paused) pause(true, 'Таныг харахгүй байна. Камерын өмнө буцаж ирнэ үү');
      }
      if (!g.paused) cfg.pose(b, now);
    } else if (g.mode === 'over' && !pending) {
      if (b && handsUp(b)) upSince ??= now; else upSince = null;
      if (upSince && now - upSince > 600 && now - overAt > 1500) again();
    }
  }

  // --- Давталт ---
  function step(dt) {
    if (g.mode === 'count') {
      const before = Math.ceil(countLeft);
      countLeft -= dt;
      const after = Math.ceil(countLeft);
      if (after < before) { if (after > 0) $('count').textContent = after; sound.tick(after <= 0); }
      if (countLeft <= 0) { g.pressed.clear(); show('play'); toast(cfg.goText ?? 'Эхэллээ!'); cfg.go?.(); }
    } else if (g.mode === 'play') {
      if (cfg.seconds) {
        const before = Math.ceil(g.time);
        g.time -= dt;
        if (g.time <= 0) { g.time = 0; finish(); return; }
        if (Math.ceil(g.time) < before && before <= 6) sound.tick(false);
      }
      cfg.update(dt);
      g.pressed.clear();
      g.look.x = g.look.y = 0;
    }
  }
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const ms = now - last, dt = Math.min(0.05, ms / 1000);
    last = now;
    adapt(ms);
    readPose(performance.now());
    if (!g.paused) {
      step(dt);
      cfg.render(dt, now / 1000);
      if (g.mode === 'play') renderHud();
    }
    renderer.render(scene, camera);
  }
  g.run = () => { cfg.start(); show('title'); requestAnimationFrame(frame); };
  // Тестэд: цагийг хурдасгаж урагшлуулна
  Object.assign(g, { step, begin, show, frameOnce: () => { cfg.render(0.016, performance.now() / 1000); renderHud(); } });
  window.game = g;
  return g;
}
