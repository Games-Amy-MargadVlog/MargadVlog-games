// Хуучин хаягаас (OLD) ирсэн явц, дууны бичлэгийг энэ хаягийн хадгалалт руу нэгтгэнэ. Өөр газраас ирснийг хүлээж авахгүй.
import { local } from '../margad/voice.js';
import { merge, saves, KEYS } from './merge.js';

const OLD = 'https://games-amy-margadvlog.github.io', app = document.getElementById('app'), read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const show = html => { app.innerHTML = html; }, hash = location.hash.slice(1); history.replaceState(null, '', location.pathname);
const leave = to => { let u = new URL('/', location.origin); try { const t = new URL(to, location.origin); if (t.origin === location.origin && !t.pathname.startsWith('/move')) u = t; } catch { /* нүүр хуудас руу */ } location.replace(u); };

if (hash === 'clips' && window.opener) clips();
else if (hash && (() => { try { return new URL(document.referrer).origin === OLD; } catch { return false; } })()) progress();
else leave('/');

async function progress() {
  let d; try { d = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(hash.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))); } catch { leave('/'); return; }
  const old = Object.fromEntries(Object.entries(d.data ?? {}).filter(([k, v]) => KEYS.test(k) && typeof v === 'string')), mark = JSON.stringify(old);
  try {
    if (localStorage.getItem('moved.from') === mark) { leave(d.to); return; }   // энэ явцыг өмнө нь зөөсөн
    for (const [k, v] of Object.entries(old)) {
      let a; try { a = JSON.parse(v); } catch { a = v; }
      const raw = localStorage.getItem(k), b = read(k);
      if (raw === null || b === null && saves[k]) { localStorage.setItem(k, v); continue; }
      if (saves[k]) { if (raw !== v && a && !(await keepNew(k, a, b))) { localStorage.setItem(`moved.backup.${k}`, raw); localStorage.setItem(k, v); } continue; }
      const m = merge(k, a, b); if (m !== undefined) localStorage.setItem(k, JSON.stringify(m));
    }
    localStorage.setItem('moved.from', mark);
  } catch { show('<h1>Явц зөөгдсөнгүй</h1><p>Энэ browser хадгалахыг зөвшөөрсөнгүй. Нууц цонх биш, энгийн цонхоор хуучин линкээ дахин нээгээрэй.</p><button class="go">Тоглоом руу очих</button>'); app.querySelector('button').onclick = () => leave(d.to); return; }
  show('<h1>Явц зөөгдлөө!</h1><p>Одооноос margad.app хаягаар тоглоорой.</p>'); setTimeout(() => leave(d.to), 1600);
}
/** Хоёр хаяг дээр хоёуланд нь тоглосон бол алийг үлдээхийг асууна. */
function keepNew(k, a, b) {
  const sum = q => { const n = v => (Number.isFinite(v) ? Math.floor(v) : 0); return `<small>${n(q.money).toLocaleString('en-US').replace(/,/g, ' ')}₮<br>${Object.keys(q.got ?? {}).length} зүйл нээсэн<br>${Array.isArray(q.clips) ? q.clips.length : 0} vlog бичсэн</small>`; };
  show(`<h1>${saves[k]}: алийг нь үргэлжлүүлэх вэ?</h1><p>Хоёр хаяг дээр хоёуланд нь тоглосон байна.</p><div class="two"><button>Хуучин явц${sum(a)}</button><button>Шинэ явц${sum(b)}</button></div>`);
  return new Promise(ok => app.querySelectorAll('.two button').forEach((q, i) => { q.onclick = () => ok(i === 1); }));
}
/** Дууны бичлэгийг хуучин хуудаснаас нэг нэгээр нь авна. */
async function clips() {
  show('<h1>Бичлэг зөөж байна…</h1><p id="n">Энэ цонхыг бүү хаагаарай.</p>'); let n = 0; const have = new Set(await local.keys().catch(() => []));
  addEventListener('message', async e => {
    if (e.origin !== OLD || e.source !== opener) return; const { key, data, end } = e.data ?? {}, tell = m => opener.postMessage(m, OLD);
    if (end) { show(`<h1>${n} бичлэг зөөгдлөө!</h1>`); tell({ all: true }); return; }
    if (!/^(mn|en)\/[a-z0-9_]{1,30}$/i.test(key) || !(data instanceof ArrayBuffer || data instanceof Blob || ArrayBuffer.isView(data))) { tell({ bad: key }); return; }
    try { if (!have.has(key)) await local.set(key, data); n++; document.getElementById('n').textContent = `${n} бичлэг`; tell({ got: key }); } catch { tell({ fail: true }); show('<h1>Бичлэг хадгалагдсангүй</h1><p>Төхөөрөмжийн зай дүүрсэн байж магадгүй. Хуучин бичлэг тань хэвээрээ байгаа.</p>'); }
  });
  opener.postMessage({ ready: true }, OLD);
}
