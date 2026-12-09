// Formular für einen Eintrag (Essen, Pipi, Stuhl, Temperatur, Gewicht, Schlaf, Notiz …).
import { S, kv, setKv, saveEntry, deleteEntry, addPhoto, getPhotos, removePhotoRecord } from './store.js';
import {
  esc, uid, icon, TYPES, toInput, fromInput, num, parseNum, chipsHTML, bindChips, pillsSingle, toast,
  prepareImage, pickFiles, blobUrl, dictate, stopDictation,
} from './ui.js';

const ESSEN = ['Milch', 'Brei', 'Obst', 'Gemüse', 'Brot', 'Joghurt'];
const MENGE = ['wenig', 'die Hälfte', 'fast alles', 'alles'];
const STUHL = ['weich', 'normal', 'fest'];
export const NEW_TYPES = [['essen', 'Essen'], ['pipi', 'Pipi'], ['stuhl', 'Stuhl'], ['temp', 'Temperatur'], ['gewicht', 'Gewicht'], ['schlaf', 'Schlaf']];

const splitList = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);
const uniq = (a) => [...new Set(a)];

function essenVorschlaege() {
  const eigene = kv('essenEigene', []);
  const freq = {};
  for (const e of S.entries) if (e.type === 'essen') for (const w of splitList(e.data?.was)) freq[w] = (freq[w] || 0) + 1;
  const base = uniq([...ESSEN, ...eigene]);
  return base.sort((a, b) => (freq[b] || 0) - (freq[a] || 0)).slice(0, 14);
}

function defaults(type) {
  if (type === 'schlaf') return { end: Date.now() };
  if (type === 'notiz') return { text: '' };
  return {};
}

export function newState(type, extra = {}) {
  const st = { isNew: true, type, ts: Date.now(), data: defaults(type), note: '', photoIds: [], newPhotos: [], removed: [], ...extra };
  if (type === 'schlaf') st.ts = Date.now() - 60 * 60000;
  return st;
}
export function stateFor(id) {
  const e = S.entries.find((x) => x.id === id);
  if (!e) return null;
  const data = { ...(e.data || {}) };
  if ((e.type === 'temp' || e.type === 'gewicht') && data.wert != null) data.wert = num(data.wert, e.type === 'gewicht' ? 2 : 1);
  return { id: e.id, isNew: false, type: e.type, ts: e.ts, data, note: e.note || '', photoIds: [...(e.photoIds || [])], newPhotos: [], removed: [] };
}

function photosHTML(st, existing) {
  const ex = existing.filter((p) => st.photoIds.includes(p.id)).map((p) => `<span class="thumbwrap"><img class="thumb" src="${blobUrl(`${p.id}t`, p.thumb)}" alt="Foto"><button type="button" class="x" data-rmold="${p.id}" aria-label="Foto entfernen">${icon('close', 14)}</button></span>`);
  const nw = st.newPhotos.map((p, i) => `<span class="thumbwrap"><img class="thumb" src="${p.url}" alt="Neues Foto"><button type="button" class="x" data-rmnew="${i}" aria-label="Foto entfernen">${icon('close', 14)}</button></span>`);
  const all = [...ex, ...nw];
  return all.length ? `<div class="thumbs">${all.join('')}</div>` : '';
}

function fieldsHTML(st) {
  const d = st.data;
  switch (st.type) {
    case 'essen': {
      const sel = splitList(d.was);
      return `<div class="field"><label class="lbl" for="f-was">Was hat sie gegessen?</label>
<input id="f-was" class="inp" data-k="was" value="${esc(d.was || '')}" placeholder="Vorschlag antippen oder selbst schreiben" autocomplete="off">
<span class="note">Vorschläge – eigene mit „+ Hinzufügen“ speichern</span>
${chipsHTML('was', essenVorschlaege(), (t) => sel.includes(t))}</div>
<div class="field"><span class="lbl">Wie viel?</span>${chipsHTML('menge', uniq([...MENGE, ...kv('mengeEigene', [])]), (t) => d.menge === t)}</div>
<div class="field"><label class="lbl" for="f-genau">Menge genau (optional)</label><input id="f-genau" class="inp" data-k="genau" value="${esc(d.genau || '')}" placeholder="z. B. 150 ml oder 80 g" autocomplete="off"></div>`;
    }
    case 'pipi':
      return '<div class="hint">' + icon('bulb') + '<div class="hint-b"><span class="hx">Bei Pipi zählt nur die Uhrzeit. Einmal auf „Speichern“ tippen genügt.</span></div></div>';
    case 'stuhl':
      return `<div class="field"><span class="lbl">Beschaffenheit (optional)</span>${chipsHTML('art', uniq([...STUHL, ...kv('stuhlEigene', [])]), (t) => d.art === t)}</div>`;
    case 'temp':
      return `<div class="field"><label class="lbl" for="f-wert">Temperatur in °C</label><input id="f-wert" class="inp big" data-k="wert" inputmode="decimal" value="${esc(d.wert ?? '')}" placeholder="z. B. 36,8" autocomplete="off">
<span class="note">Einmal täglich messen. Die App erinnert auf „Heute“, wenn der Wert fehlt.</span></div>`;
    case 'gewicht':
      return `<div class="field"><label class="lbl" for="f-wert">Gewicht in kg</label><input id="f-wert" class="inp big" data-k="wert" inputmode="decimal" value="${esc(d.wert ?? '')}" placeholder="z. B. 7,45" autocomplete="off"></div>`;
    case 'medikament':
      return `<div class="field"><label class="lbl" for="f-name">Medikament</label><input id="f-name" class="inp" data-k="name" value="${esc(d.name || '')}"></div>
<div class="field"><label class="lbl" for="f-dosis">Dosis</label><input id="f-dosis" class="inp" data-k="dosis" value="${esc(d.dosis || '')}"></div>`;
    case 'notiz':
      return `<div class="field"><label class="lbl" for="f-text">Notiz</label><textarea id="f-text" class="inp" data-k="text" rows="4" placeholder="z. B. Schnupfen, Husten, schlecht geschlafen …">${esc(d.text || '')}</textarea></div>
<div class="grid3">
<button type="button" class="sq" data-addphoto="cam">${icon('foto')}<span>Foto</span></button>
<button type="button" class="sq" data-addphoto="lib">${icon('screen')}<span>Screenshot</span></button>
<button type="button" class="sq" data-dictate>${icon('mic')}<span class="l">Diktieren</span></button>
</div>`;
    default:
      return '';
  }
}

function timeHTML(st) {
  if (st.type === 'schlaf') {
    return `<div class="card"><div class="field"><label class="lbl" for="f-ts">Eingeschlafen</label><input id="f-ts" class="inp" type="datetime-local" data-ts="ts" value="${toInput(st.ts)}"></div>
<div class="field"><label class="lbl" for="f-end">Aufgewacht</label><input id="f-end" class="inp" type="datetime-local" data-ts="end" value="${st.data.end ? toInput(st.data.end) : ''}"></div></div>`;
  }
  return `<div class="card row-between"><label class="lbl" for="f-ts">Datum und Uhrzeit</label><input id="f-ts" class="inp dt" type="datetime-local" data-ts="ts" value="${toInput(st.ts)}"></div>`;
}

export function formHTML(st, existing, opts = {}) {
  const showTypes = st.isNew && !opts.fixedType;
  return `<form class="entry-form" novalidate>
${showTypes ? `<div class="field"><span class="lbl">Was möchtest du eintragen?</span>${pillsSingle('typ', NEW_TYPES, st.type)}</div>` : ''}
${timeHTML(st)}
${fieldsHTML(st)}
${st.type !== 'notiz' && st.type !== 'foto' ? `<div class="field"><label class="lbl" for="f-note">Bemerkung (optional)</label><textarea id="f-note" class="inp" data-k="@note" rows="2" placeholder="Kurze Notiz zu diesem Eintrag">${esc(st.note)}</textarea></div>` : ''}
${photosHTML(st, existing)}
${st.type !== 'notiz' ? `<button type="button" class="btn ghost" data-addphoto="lib">${icon('foto')} Foto hinzufügen</button>` : ''}
<button type="submit" class="btn">${icon('check')} Speichern</button>
${!st.isNew ? `<button type="button" class="btn danger" data-delete>${icon('trash')} Eintrag löschen</button>` : ''}
</form>`;
}

// Bindet das Formular. container: Element, in dem formHTML steht.
export async function mountForm(container, st, opts = {}) {
  const existing = st.photoIds.length ? await getPhotos(st.photoIds) : [];
  const draw = () => {
    container.innerHTML = formHTML(st, existing, opts);
    bind();
  };
  const bind = () => {
    const f = container.querySelector('form');
    f.querySelectorAll('[data-k]').forEach((el) => el.addEventListener('input', () => {
      const k = el.dataset.k;
      if (k === '@note') st.note = el.value; else st.data[k] = el.value;
    }));
    f.querySelectorAll('[data-ts]').forEach((el) => el.addEventListener('change', () => {
      const v = fromInput(el.value);
      if (el.dataset.ts === 'ts') { if (v) st.ts = v; } else st.data.end = v;
    }));
    bindChips(f, 'typ', { onToggle: (v) => { st.type = v; st.data = defaults(v); if (v === 'schlaf') st.ts = Date.now() - 3600000; draw(); } });
    bindChips(f, 'was', {
      onToggle: (v) => { const l = splitList(st.data.was); st.data.was = (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]).join(', '); draw(); },
      onAdd: async (v) => { await setKv('essenEigene', uniq([...kv('essenEigene', []), v])); const l = splitList(st.data.was); if (!l.includes(v)) l.push(v); st.data.was = l.join(', '); draw(); },
    });
    bindChips(f, 'menge', {
      onToggle: (v) => { st.data.menge = st.data.menge === v ? '' : v; draw(); },
      onAdd: async (v) => { await setKv('mengeEigene', uniq([...kv('mengeEigene', []), v])); st.data.menge = v; draw(); },
    });
    bindChips(f, 'art', {
      onToggle: (v) => { st.data.art = st.data.art === v ? '' : v; draw(); },
      onAdd: async (v) => { await setKv('stuhlEigene', uniq([...kv('stuhlEigene', []), v])); st.data.art = v; draw(); },
    });
    f.querySelectorAll('[data-addphoto]').forEach((b) => b.addEventListener('click', async () => {
      const files = await pickFiles({ multiple: true, capture: b.dataset.addphoto === 'cam' });
      if (!files.length) return;
      for (const file of files) { const p = await prepareImage(file); p.url = URL.createObjectURL(p.thumb); st.newPhotos.push(p); }
      draw();
    }));
    f.querySelectorAll('[data-rmold]').forEach((b) => b.addEventListener('click', () => { const id = b.dataset.rmold; st.photoIds = st.photoIds.filter((x) => x !== id); st.removed.push(id); draw(); }));
    f.querySelectorAll('[data-rmnew]').forEach((b) => b.addEventListener('click', () => { st.newPhotos.splice(Number(b.dataset.rmnew), 1); draw(); }));
    const dict = f.querySelector('[data-dictate]');
    if (dict) dict.addEventListener('click', () => dictate(dict, (t) => {
      const ta = f.querySelector('[data-k="text"]');
      st.data.text = (st.data.text ? `${st.data.text.trim()} ` : '') + t;
      if (ta) ta.value = st.data.text;
    }));
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      stopDictation();
      const saved = await save(st);
      if (saved) opts.onSaved?.(saved);
    });
    const del = f.querySelector('[data-delete]');
    if (del) del.addEventListener('click', async () => {
      const n = st.photoIds.length;
      if (!confirm(`Diesen Eintrag wirklich löschen?${n ? ' Die angehängten Fotos werden auch gelöscht.' : ''}`)) return;
      await deleteEntry(st.id);
      toast('Eintrag gelöscht');
      opts.onDeleted?.();
    });
  };
  draw();
}

async function save(st) {
  const data = { ...st.data };
  if (st.type === 'temp' || st.type === 'gewicht') {
    const v = parseNum(data.wert);
    if (v === null) { toast('Bitte einen Wert eingeben.'); return null; }
    if (st.type === 'temp' && (v < 34 || v > 43)) { toast('Die Temperatur sieht ungewöhnlich aus. Bitte prüfen.'); return null; }
    data.wert = v;
  }
  if (st.type === 'notiz' && !String(data.text || '').trim() && !st.photoIds.length && !st.newPhotos.length) { toast('Die Notiz ist noch leer.'); return null; }
  if (st.type === 'schlaf' && data.end && data.end <= st.ts) { toast('Aufwachen muss nach dem Einschlafen liegen.'); return null; }
  if (st.type === 'essen') { data.was = splitList(data.was).join(', '); }
  if (st.type === 'notiz') { data.text = String(data.text || '').trim(); }

  const id = st.id || uid();
  for (const pid of st.removed) await removePhotoRecord(pid);
  const ids = [...st.photoIds];
  for (const p of st.newPhotos) ids.push((await addPhoto({ blob: p.blob, thumb: p.thumb, ts: p.ts, entryId: id })).id);
  const e = { id, type: st.type, ts: st.ts, data, note: String(st.note || '').trim(), photoIds: ids };
  if (st.type === 'foto' && !ids.length) { await deleteEntry(id); return { ...e, deleted: true }; }
  await saveEntry(e);
  st.removed = []; st.newPhotos = [];
  return e;
}

export const typeLabel = (t) => TYPES[t]?.label || t;
