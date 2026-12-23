// Хуучин (a), шинэ (b) утгыг нэгтгэнэ. undefined бол шинэ утга хэвээр үлдэнэ.
export const KEYS = /^(margad|snowboard|boxing|fruit|horse|morning|useg|too|ugs|learn)\.[a-z0-9.]{1,30}$/i;
export const saves = { 'margad.save': 'Margad Vlog: Зун', 'margad.save.winter': 'Margad Vlog: Өвөл' };
export function merge(k, a, b) {
  if (/\.best$/.test(k)) return Math.max(+a || 0, +b || 0);
  if (/\.race\.board$/.test(k) && Array.isArray(a) && Array.isArray(b)) { const seen = new Set(); return [...b, ...a].filter(e => { const id = JSON.stringify(e); return e && Number.isFinite(e.score) && !seen.has(id) && seen.add(id); }).sort((x, y) => y.score - x.score).slice(0, 10); }
  if (/^useg\.(done|r[234])$/.test(k) && Array.isArray(a) && Array.isArray(b)) return [...new Set([...b, ...a])];
  if (k === 'ugs.stars' && a && b) { const r = { ...a }; for (const [n, v] of Object.entries(b)) r[n] = Math.max(r[n] ?? 0, v); return r; }
  if (k === 'ugs.part' && b === null) return a;
  return undefined;
}
