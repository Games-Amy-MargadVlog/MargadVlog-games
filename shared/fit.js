// Дэлгэцийг үргэлж бүтнээр нь харуулна: санамсаргүй томруулалтаас сэргийлж, томорсон бол буцааж багтаана.
const vv = globalThis.visualViewport, zoomed = () => !!vv && vv.scale > 1.02;

export function keepFit() {
  // Mac Safari-ийн чимхэх хөдөлгөөн. Аль хэдийн томорсон бол жижигрүүлэхийг нь зөвшөөрнө.
  for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, e => { if (!zoomed()) e.preventDefault(); }, { passive: false });
  addEventListener('wheel', e => { if (e.ctrlKey && !zoomed()) e.preventDefault(); }, { passive: false });   // Chrome
  if (!vv) return;
  const fit = () => {
    const s = document.body.style;
    // Гар утасны гар (keyboard) гарч ирэхэд хөдөлгөхгүй
    if (zoomed()) { s.transformOrigin = '0 0'; s.transform = `translate(${vv.offsetLeft}px,${vv.offsetTop}px) scale(${1 / vv.scale})`; } else s.transform = '';
  };
  vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); fit();
}
/** Дарсан цэг, 0..1 */
export function spot(e, canvas) { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / (r.width || 1), y: (e.clientY - r.top) / (r.height || 1) }; }

/** Бүтэн дэлгэцийн товч. Дэмждэггүй төхөөрөмж (iPhone) дээр нуугдана. */
export function fullButton(b, label) {
  const d = document, el = d.documentElement, ask = el.requestFullscreen ?? el.webkitRequestFullscreen, on = () => d.fullscreenElement ?? d.webkitFullscreenElement;
  b.hidden = !ask || !(d.fullscreenEnabled ?? d.webkitFullscreenEnabled); b.textContent = '⛶'; b.title = label; b.setAttribute('aria-label', label);
  b.onclick = () => { b.blur(); try { (on() ? (d.exitFullscreen ?? d.webkitExitFullscreen).call(d) : ask.call(el))?.catch?.(() => {}); } catch { /* зөвшөөрөөгүй */ } };
}
