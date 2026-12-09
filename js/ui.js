import { icon } from './icons.js';
export { icon };

// ---------- Text und Zeit ----------
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const pad = (n) => String(n).padStart(2, '0');

const fmt = (o) => new Intl.DateTimeFormat('de-DE', o);
const F_TIME = fmt({ hour: '2-digit', minute: '2-digit' });
const F_DATE = fmt({ day: '2-digit', month: '2-digit', year: 'numeric' });
const F_SHORT = fmt({ day: '2-digit', month: '2-digit' });
const F_LONG = fmt({ weekday: 'long', day: 'numeric', month: 'long' });
const F_LONGY = fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

export const fmtTime = (ts) => F_TIME.format(ts);
export const fmtDate = (ts) => F_DATE.format(ts);
export const fmtShort = (ts) => F_SHORT.format(ts);
export const fmtLong = (ts) => F_LONG.format(ts);
export const fmtLongY = (ts) => F_LONGY.format(ts);
export const fmtDT = (ts) => `${fmtDate(ts)}, ${fmtTime(ts)}`;

export const dayKey = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const fromDayKey = (k) => { const [y, m, d] = String(k).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1).getTime(); };
export const startOfDay = (ts) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const addDays = (ts, n) => { const d = new Date(ts); d.setDate(d.getDate() + n); return d.getTime(); };
export const toInput = (ts) => { const d = new Date(ts); return `${dayKey(ts)}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export const fromInput = (v) => { if (!v) return null; const t = new Date(v).getTime(); return Number.isFinite(t) ? t : null; };
export const isToday = (ts) => dayKey(ts) === dayKey(Date.now());

export function dayLabel(ts) {
  const k = dayKey(ts); const now = Date.now();
  if (k === dayKey(now)) return 'Heute';
  if (k === dayKey(addDays(now, -1))) return 'Gestern';
  return fmtLong(ts);
}
export const whenLabel = (ts) => (isToday(ts) ? fmtTime(ts) : `${dayLabel(ts)}, ${fmtTime(ts)}`);

export const num = (v, d = 1) => Number(v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
export const parseNum = (s) => { const v = parseFloat(String(s ?? '').replace(',', '.').trim()); return Number.isFinite(v) ? v : null; };
export function dur(ms) {
  const m = Math.max(0, Math.round(ms / 60000)); const h = Math.floor(m / 60); const r = m % 60;
  return h ? `${h} Std${r ? ` ${r} Min` : ''}` : `${r} Min`;
}

// ---------- Arten von Einträgen ----------
export const TYPES = {
  essen: { label: 'Essen', icon: 'essen', tone: 'o' },
  pipi: { label: 'Pipi', icon: 'pipi', tone: 'b' },
  stuhl: { label: 'Stuhl', icon: 'stuhl', tone: 'o' },
  temp: { label: 'Temperatur', icon: 'temp', tone: 'b' },
  gewicht: { label: 'Gewicht', icon: 'gewicht', tone: 'o' },
  foto: { label: 'Foto', icon: 'foto', tone: 'b' },
  notiz: { label: 'Notiz', icon: 'notiz', tone: 'o' },
  schlaf: { label: 'Schlaf', icon: 'moon', tone: 'b' },
  medikament: { label: 'Medikament', icon: 'pill', tone: 'o' },
};

export const tile = (name, tone = 'b', size = 36) => `<span class="tile ${tone}" style="--s:${size}px">${icon(name)}</span>`;

// ---------- Bausteine ----------
export function top(title, sub = '', opts = {}) {
  return `<header class="top">
${opts.back ? `<a class="back noprint" href="${opts.back}">${icon('left', 18)} ${esc(opts.backLabel || 'Zurück')}</a>` : ''}
<div class="top-row"><div class="top-txt">${sub ? `<span class="sub">${esc(sub)}</span>` : ''}<h1>${esc(title)}</h1></div>${opts.right || ''}</div>
</header>`;
}

export function hintHTML(h) {
  return `<div class="hint ${h.tone === 'o' ? 'o' : ''}">${icon(h.tone === 'o' ? 'heart' : 'bulb')}<div class="hint-b"><span class="ht">${esc(h.title)}</span><span class="hx">${esc(h.text)}</span>${h.href ? `<a href="${h.href}">${esc(h.link || 'Ansehen')}</a>` : ''}</div></div>`;
}

export function chipsHTML(group, items, isOn, add = true) {
  return `<div class="pills" data-group="${group}">${items.map((t) => `<button type="button" class="pill" data-chip="${esc(t)}" aria-pressed="${isOn(t) ? 'true' : 'false'}">${esc(t)}</button>`).join('')}${add ? '<button type="button" class="pill add" data-addchip>+ Hinzufügen</button>' : ''}</div>`;
}

export function bindChips(root, group, { onToggle, onAdd }) {
  const box = root.querySelector(`[data-group="${group}"]`);
  if (!box) return;
  box.addEventListener('click', (e) => {
    const c = e.target.closest('[data-chip]');
    if (c) { onToggle(c.dataset.chip); return; }
    const a = e.target.closest('[data-addchip]');
    if (!a || !onAdd) return;
    const w = document.createElement('span');
    w.className = 'addrow';
    w.innerHTML = '<input class="inp" placeholder="Neu …" aria-label="Neuer Vorschlag" enterkeyhint="done"><button type="button" class="pill" data-ok>OK</button>';
    a.replaceWith(w);
    const inp = w.querySelector('input');
    inp.focus();
    const ok = () => { const v = inp.value.trim(); if (v) onAdd(v); else w.replaceWith(a); };
    w.querySelector('[data-ok]').addEventListener('click', ok);
    inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); ok(); } });
  });
}

export function pillsSingle(group, items, current) {
  return `<div class="pills" data-group="${group}">${items.map(([v, l]) => `<button type="button" class="pill" data-chip="${esc(v)}" aria-pressed="${String(v) === String(current)}">${esc(l)}</button>`).join('')}</div>`;
}

// ---------- Meldungen ----------
let toastTimer;
export function toast(text, action) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.innerHTML = `<div class="toast" role="status"><span>${esc(text)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ''}</div>`;
  if (action) el.querySelector('button').addEventListener('click', () => { el.innerHTML = ''; action.fn(); });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.innerHTML = ''; }, action ? 7000 : 3000);
}

// ---------- Navigation ----------
let renderFn = () => {};
export const setRender = (f) => { renderFn = f; };
export const rerender = () => renderFn();
export const nav = { prev: null, cur: null };
export const go = (hash) => { if (location.hash === hash) rerender(); else location.hash = hash; };
export function back(fallback = '#/heute') {
  const p = nav.prev;
  go(p && p !== nav.cur && !p.startsWith('#/start') ? p : fallback);
}

// ---------- Bilder ----------
const urls = new Map();
export function blobUrl(key, blob) {
  if (!blob) return '';
  let u = urls.get(key);
  if (!u) { u = URL.createObjectURL(blob); urls.set(key, u); }
  return u;
}
export function forgetUrl(key) { const u = urls.get(key); if (u) { URL.revokeObjectURL(u); urls.delete(key); } }

async function loadBitmap(file) {
  if (window.createImageBitmap) {
    try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { /* weiter unten */ }
  }
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = URL.createObjectURL(file);
  });
}
function scale(src, max, quality) {
  const w = src.width; const h = src.height;
  const s = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return new Promise((res) => c.toBlob(res, 'image/jpeg', quality));
}
// Verkleinert ein Foto (spart Platz) und macht ein Vorschaubild.
export async function prepareImage(file) {
  try {
    const bmp = await loadBitmap(file);
    const [blob, thumb] = await Promise.all([scale(bmp, 1600, 0.85), scale(bmp, 420, 0.8)]);
    if (blob && thumb) return { blob, thumb, ts: Date.now() };
  } catch { /* Format nicht lesbar: Original behalten */ }
  return { blob: file, thumb: file, ts: Date.now() };
}

export function pickFiles({ multiple = true, capture = false } = {}) {
  return new Promise((resolve) => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = multiple;
    if (capture) inp.setAttribute('capture', 'environment');
    inp.style.display = 'none';
    inp.addEventListener('change', () => { resolve([...inp.files]); inp.remove(); });
    document.body.appendChild(inp);
    inp.click();
  });
}

// ---------- Teilen und Speichern ----------
export function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}
export async function shareFiles(files, text) {
  if (navigator.canShare && navigator.canShare({ files })) {
    try { await navigator.share({ files, text }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'aborted'; }
  }
  for (const f of files) download(f, f.name);
  return 'downloaded';
}
export async function shareText(text, title) {
  if (navigator.share) {
    try { await navigator.share({ title, text }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(text); toast('Text kopiert'); } catch { toast('Teilen geht hier leider nicht'); }
}
export const fileStamp = (ts) => { const d = new Date(ts); return `${dayKey(ts)}-${pad(d.getHours())}${pad(d.getMinutes())}`; };

// ---------- Diktieren ----------
let rec = null;
export function dictate(btn, onText) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast('Diktieren geht hier nicht. Nutze das Mikrofon auf der Tastatur.'); return; }
  if (rec) { rec.stop(); return; }
  const r = new SR();
  r.lang = 'de-DE'; r.interimResults = false; r.continuous = true;
  const label = btn.querySelector('.l');
  r.onresult = (ev) => {
    let t = '';
    for (let i = ev.resultIndex; i < ev.results.length; i++) if (ev.results[i].isFinal) t += ev.results[i][0].transcript;
    if (t.trim()) onText(t.trim());
  };
  r.onerror = (e) => toast(e.error === 'not-allowed' ? 'Das Mikrofon ist nicht erlaubt.' : 'Diktieren hat nicht geklappt.');
  r.onend = () => { rec = null; btn.classList.remove('rec'); if (label) label.textContent = 'Diktieren'; };
  try { r.start(); } catch { toast('Diktieren hat nicht geklappt.'); return; }
  rec = r; btn.classList.add('rec'); if (label) label.textContent = 'Stopp';
}
export function stopDictation() { if (rec) rec.stop(); }
