import { S, kv, saveEntry, deleteEntry, allPhotos, getPhotos, deletePhoto, addPhotoEntry, toggleSleep, onDay } from './store.js';
import { computeHints, DISCLAIMER } from './hints.js';
import { newState, stateFor, mountForm, typeLabel } from './form.js';
import {
  esc, uid, icon, tile, top, hintHTML, TYPES, toast, rerender, go, back, nav,
  fmtTime, fmtDate, fmtLongY, fmtDT, dayKey, fromDayKey, startOfDay, addDays, dayLabel, isToday, num, dur,
  blobUrl, prepareImage, pickFiles, shareFiles, fileStamp,
} from './ui.js';

// ---------- Sprüche ----------
export const SPRUECHE = [
  'Jeder Tag mit dir ist ein kleines Wunder.',
  'Kleine Schritte, große Freude.',
  'Schön, dass es dich gibt.',
  'Heute wird ein guter Tag, Helenka.',
  'Du bist unser liebstes Abenteuer.',
  'Mit dir ist jeder Morgen hell.',
  'Klein ist sie, aber ihr Lachen füllt das ganze Haus.',
  'Langsam wachsen, fest umarmt werden.',
  'Jeder Tag ein neues Kapitel.',
  'Du machst unser Leben bunter.',
];
export function spruchHeute(now = Date.now()) {
  const d = new Date(now); const start = new Date(d.getFullYear(), 0, 0);
  const n = Math.floor((d - start) / 86400000);
  return SPRUECHE[n % SPRUECHE.length];
}

// ---------- Zusammenfassung eines Eintrags ----------
export function summary(e) {
  const d = e.data || {};
  let s = '';
  switch (e.type) {
    case 'essen': s = [d.was, d.menge, d.genau].filter(Boolean).join(' · '); break;
    case 'stuhl': s = d.art || ''; break;
    case 'temp': s = d.wert != null ? `${num(d.wert)} °C` : ''; break;
    case 'gewicht': s = d.wert != null ? `${num(d.wert, 2)} kg` : ''; break;
    case 'schlaf': s = d.end ? `${fmtTime(e.ts)} – ${fmtTime(d.end)} · ${dur(d.end - e.ts)}` : `seit ${fmtTime(e.ts)}`; break;
    case 'notiz': s = (d.text || '').slice(0, 90); break;
    case 'medikament': s = [d.name, d.dosis, d.slot ? `für ${d.slot} Uhr` : ''].filter(Boolean).join(' · '); break;
    default: s = '';
  }
  const n = (e.photoIds || []).length;
  return [s, e.note, n ? (n === 1 ? '1 Foto' : `${n} Fotos`) : ''].filter(Boolean).join(' · ');
}

export function entryRow(e, showDay = false) {
  const t = TYPES[e.type] || TYPES.notiz;
  const sub = summary(e);
  return `<a class="row" href="#/eintrag?id=${e.id}"><span class="time">${showDay ? `${fmtDate(e.ts).slice(0, 6)}<br>` : ''}${fmtTime(e.ts)}</span>${tile(t.icon, t.tone)}<span class="txt"><span class="t1">${esc(typeLabel(e.type))}</span>${sub ? `<span class="t2">${esc(sub)}</span>` : ''}</span></a>`;
}

// ---------- Startseite ----------
export async function startView() {
  sessionStorage.setItem('h-start', '1');
  const t = (name, tone, size, isz, pos) => `<span class="tile ${tone} art-t" style="--s:${size}px;${pos}">${icon(name, isz)}</span>`;
  const art = `<div class="art" aria-hidden="true">
${t('heart', 'o', 124, 60, 'left:30%;top:25%')}${t('essen', 'b', 64, 30, 'left:4%;top:10%')}${t('moon', 'b', 56, 26, 'left:76%;top:4%')}
${t('foto', 'b', 68, 32, 'left:74%;top:60%')}${t('pipi', 'o', 52, 24, 'left:8%;top:68%')}${t('notiz', 'o', 44, 22, 'left:50%;top:0')}${t('sun', 'b', 44, 22, 'left:43%;top:82%')}</div>`;
  return {
    noNav: true,
    title: 'Willkommen',
    html: `<section class="start">
${art}
<div class="start-mid"><h1>Helenka</h1><p class="spruch">${esc(spruchHeute())}</p><span class="sub">${esc(fmtLongY(Date.now()))}</span></div>
<div class="start-bot"><a class="btn" href="#/heute">Los geht’s</a><span class="note center">Dein Tagebuch für Essen, Schlaf, Fotos und alles, was wichtig ist.</span></div>
</section>`,
  };
}

// ---------- Heute ----------
const QUICK = [
  ['essen', 'Essen', 'o'], ['pipi', 'Pipi', 'b'], ['stuhl', 'Stuhl', 'o'], ['temp', 'Temperatur', 'b'],
  ['gewicht', 'Gewicht', 'o'], ['foto', 'Foto', 'b'], ['notiz', 'Notiz', 'o'], ['schlaf', 'Schlaf', 'b'],
];

export async function heuteView(q) {
  const now = Date.now();
  const day = q.tag ? fromDayKey(q.tag) : startOfDay(now);
  const today = dayKey(day) === dayKey(now);
  const items = onDay(day).sort((a, b) => b.ts - a.ts);
  const count = (t) => items.filter((e) => e.type === t).length;
  const counts = [['essen', 'Essen'], ['pipi', 'Pipi'], ['stuhl', 'Stuhl']].map(([t, l]) => `${count(t)}× ${l}`).join(' · ');
  const hints = today ? computeHints(now) : [];
  const sleepStart = kv('sleepStart', null);
  const prevDay = dayKey(addDays(day, -1)); const nextDay = dayKey(addDays(day, 1));

  const quick = QUICK.map(([t, l, tone]) => {
    const ic = t === 'schlaf' ? 'moon' : TYPES[t].icon;
    const lab = t === 'schlaf' && sleepStart ? 'Aufgewacht' : l;
    return `<button type="button" class="qbtn" data-quick="${t}">${tile(ic, tone, 44)}<span>${lab}</span></button>`;
  }).join('');

  const html = `${top('Helenka', `${fmtLongY(now)} · ${fmtTime(now)}`)}
<div class="content">
${hints.slice(0, 2).map(hintHTML).join('')}
${hints.length > 2 ? `<a class="more-link" href="#/notizen">Alle ${hints.length} Hinweise ansehen</a>` : ''}
${sleepStart ? `<div class="card sleep-now">${tile('moon', 'b', 44)}<div class="txt"><span class="t1">Helenka schläft</span><span class="t2">seit ${fmtTime(sleepStart)} · ${dur(now - sleepStart)}</span></div><button type="button" class="btn sm" data-quick="schlaf">Aufgewacht</button></div>` : ''}
<section class="sec"><h2>Schnell eintragen</h2><div class="quick">${quick}</div></section>
<section class="sec">
<div class="daynav"><a class="iconbtn" href="#/heute?tag=${prevDay}" aria-label="Tag davor">${icon('left')}</a><div class="daynav-t"><h2>${esc(dayLabel(day))}</h2><span class="sub">${counts}</span></div>${today ? '<span class="iconbtn ghost"></span>' : `<a class="iconbtn" href="${nextDay === dayKey(now) ? '#/heute' : `#/heute?tag=${nextDay}`}" aria-label="Tag danach">${icon('right')}</a>`}</div>
${items.length ? items.map((e) => entryRow(e)).join('') : `<div class="empty">${today ? 'Heute ist noch nichts eingetragen. Tippe oben auf eine Kachel.' : 'An diesem Tag gibt es keine Einträge.'}</div>`}
</section>
</div>`;

  return {
    title: 'Heute',
    html,
    bind(root) {
      root.querySelectorAll('[data-quick]').forEach((b) => b.addEventListener('click', () => quickAction(b.dataset.quick)));
    },
  };
}

async function quickAction(t) {
  if (t === 'pipi') {
    const e = { id: uid(), type: 'pipi', ts: Date.now(), data: {}, note: '', photoIds: [] };
    await saveEntry(e);
    rerender();
    toast(`Pipi um ${fmtTime(e.ts)} gespeichert`, { label: 'Rückgängig', fn: async () => { await deleteEntry(e.id); rerender(); } });
    return;
  }
  if (t === 'schlaf') {
    const r = await toggleSleep();
    rerender();
    if (r.woke) toast(`Aufgewacht · ${dur(r.entry.data.end - r.entry.ts)} geschlafen`, { label: 'Rückgängig', fn: async () => { await deleteEntry(r.entry.id); const { setKv } = await import('./store.js'); await setKv('sleepStart', r.entry.ts); rerender(); } });
    else toast(`Schlaf gestartet um ${fmtTime(Date.now())}`);
    return;
  }
  if (t === 'foto') {
    const files = await pickFiles({ multiple: true });
    if (!files.length) return;
    const prepared = [];
    for (const f of files) prepared.push(await prepareImage(f));
    await addPhotoEntry(prepared);
    rerender();
    toast(prepared.length === 1 ? 'Foto gespeichert' : `${prepared.length} Fotos gespeichert`);
    return;
  }
  if (t === 'notiz') { go('#/notizen'); return; }
  go(`#/eintrag?typ=${t}`);
}

// ---------- Eintrag (neu oder bearbeiten) ----------
export async function eintragView(q) {
  const st = q.id ? stateFor(q.id) : newState(TYPES[q.typ] ? q.typ : 'essen');
  if (!st) return { title: 'Eintrag', html: `${top('Eintrag', '', { back: '#/heute', backLabel: 'Heute' })}<div class="content"><div class="empty">Diesen Eintrag gibt es nicht mehr.</div></div>` };
  const title = st.isNew ? 'Neuer Eintrag' : `${typeLabel(st.type)} bearbeiten`;
  const backTo = nav.prev && !nav.prev.startsWith('#/eintrag') ? nav.prev : '#/heute';
  return {
    title,
    html: `${top(title, st.isNew ? '' : fmtDT(st.ts), { back: backTo, backLabel: 'Zurück' })}<div class="content" id="form-box"></div>`,
    async bind(root) {
      await mountForm(root.querySelector('#form-box'), st, {
        onSaved: (e) => { toast(e.deleted ? 'Eintrag gelöscht' : `${typeLabel(e.type)} gespeichert`); back(); },
        onDeleted: () => back(),
      });
    },
  };
}

// ---------- Fotos ----------
const fotoState = { select: false, sel: new Set() };

export async function fotosView() {
  const photos = (await allPhotos()).sort((a, b) => b.ts - a.ts);
  const groups = [];
  for (const p of photos) {
    const k = dayKey(p.ts);
    if (!groups.length || groups[groups.length - 1].k !== k) groups.push({ k, ts: p.ts, items: [] });
    groups[groups.length - 1].items.push(p);
  }
  for (const id of [...fotoState.sel]) if (!photos.some((p) => p.id === id)) fotoState.sel.delete(id);
  const sel = fotoState.sel;
  const right = `<div class="hbtns">${photos.length ? `<button type="button" class="btn sm line" data-toggle-select>${fotoState.select ? 'Fertig' : 'Auswählen'}</button>` : ''}<button type="button" class="btn sm" data-add>${icon('plus')} Foto</button></div>`;
  const html = `${top('Fotos', `${photos.length} Foto${photos.length === 1 ? '' : 's'}`, { right })}
<div class="content">
<span class="note">Jedes Foto bekommt automatisch Datum und Uhrzeit. ${fotoState.select ? 'Tippe Fotos an, um sie auszuwählen.' : 'Antippen zum Ansehen.'}</span>
${groups.length ? groups.map((g) => `<section class="sec"><h2>${esc(dayLabel(g.ts))} · ${fmtDate(g.ts)}</h2><div class="grid3">${g.items.map((p) => `<button type="button" class="ph" data-id="${p.id}" aria-pressed="${sel.has(p.id)}" aria-label="Foto vom ${fmtDT(p.ts)}"><img src="${blobUrl(`${p.id}t`, p.thumb)}" alt="" loading="lazy"><span class="stamp">${fmtTime(p.ts)}</span>${sel.has(p.id) ? `<span class="selmark">${icon('check', 14)}</span>` : ''}</button>`).join('')}</div></section>`).join('') : '<div class="empty">Noch keine Fotos. Tippe oben auf „Foto“, um das erste hinzuzufügen. Fotos aus Einträgen und Notizen erscheinen hier auch.</div>'}
</div>
${fotoState.select && sel.size ? `<div class="selbar"><div class="in"><span>${sel.size} ausgewählt</span><div class="hbtns"><button type="button" class="btn sm line" data-del-sel>${icon('trash')} Löschen</button><button type="button" class="btn sm white" data-share-sel>${icon('share')} Teilen</button></div></div></div>` : ''}`;

  return {
    title: 'Fotos',
    html,
    bind(root) {
      root.querySelector('[data-add]')?.addEventListener('click', async () => {
        const files = await pickFiles({ multiple: true });
        if (!files.length) return;
        const prepared = [];
        for (const f of files) prepared.push(await prepareImage(f));
        await addPhotoEntry(prepared);
        toast(prepared.length === 1 ? 'Foto gespeichert' : `${prepared.length} Fotos gespeichert`);
        rerender();
      });
      root.querySelector('[data-toggle-select]')?.addEventListener('click', () => { fotoState.select = !fotoState.select; fotoState.sel.clear(); rerender(); });
      root.querySelectorAll('.ph').forEach((b) => b.addEventListener('click', () => {
        const id = b.dataset.id;
        if (fotoState.select) { if (sel.has(id)) sel.delete(id); else sel.add(id); rerender(); return; }
        openViewer(photos, photos.findIndex((p) => p.id === id));
      }));
      root.querySelector('[data-share-sel]')?.addEventListener('click', async () => {
        const files = photos.filter((p) => sel.has(p.id)).map((p) => new File([p.blob], `helenka-${fileStamp(p.ts)}-${p.id.slice(-4)}.jpg`, { type: p.blob.type || 'image/jpeg' }));
        await shareFiles(files);
      });
      root.querySelector('[data-del-sel]')?.addEventListener('click', async () => {
        if (!confirm(`${sel.size} Foto${sel.size === 1 ? '' : 's'} wirklich löschen?`)) return;
        for (const id of [...sel]) await deletePhoto(id);
        sel.clear(); fotoState.select = false;
        toast('Gelöscht'); rerender();
      });
    },
  };
}

export function openViewer(photos, index) {
  const ov = document.getElementById('overlay');
  let i = index;
  const close = () => { ov.innerHTML = ''; document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); if (e.key === 'ArrowLeft') show(i - 1); if (e.key === 'ArrowRight') show(i + 1); };
  const show = (n) => {
    if (n < 0 || n >= photos.length) return;
    i = n;
    const p = photos[i];
    const e = S.entries.find((x) => (x.photoIds || []).includes(p.id));
    ov.innerHTML = `<div class="viewer" role="dialog" aria-label="Foto ansehen">
<div class="vbar"><span class="vtitle">${esc(dayLabel(p.ts))}, ${fmtTime(p.ts)}</span><button type="button" class="iconbtn dark" data-close aria-label="Schließen">${icon('close')}</button></div>
<div class="vimg"><img src="${blobUrl(p.id, p.blob)}" alt="Foto vom ${fmtDT(p.ts)}">
${i > 0 ? `<button type="button" class="iconbtn dark vprev" data-prev aria-label="Vorheriges Foto">${icon('left')}</button>` : ''}
${i < photos.length - 1 ? `<button type="button" class="iconbtn dark vnext" data-next aria-label="Nächstes Foto">${icon('right')}</button>` : ''}</div>
<div class="vbar">${e && e.type !== 'foto' ? `<a class="btn sm line" href="#/eintrag?id=${e.id}" data-close>Zum Eintrag</a>` : '<span></span>'}<div class="hbtns"><button type="button" class="btn sm line" data-del>${icon('trash')} Löschen</button><button type="button" class="btn sm white" data-share>${icon('share')} Teilen</button></div></div>
</div>`;
    ov.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', close));
    ov.querySelector('[data-prev]')?.addEventListener('click', () => show(i - 1));
    ov.querySelector('[data-next]')?.addEventListener('click', () => show(i + 1));
    ov.querySelector('[data-share]').addEventListener('click', () => shareFiles([new File([p.blob], `helenka-${fileStamp(p.ts)}.jpg`, { type: p.blob.type || 'image/jpeg' })]));
    ov.querySelector('[data-del]').addEventListener('click', async () => {
      if (!confirm('Dieses Foto wirklich löschen?')) return;
      await deletePhoto(p.id);
      photos.splice(i, 1);
      toast('Foto gelöscht');
      if (!photos.length) { close(); rerender(); return; }
      show(Math.min(i, photos.length - 1));
      rerender();
    });
  };
  document.addEventListener('keydown', onKey);
  show(i);
}

// ---------- Notizen ----------
let noteDraft = null;

export async function notizenView() {
  if (!noteDraft) noteDraft = newState('notiz');
  const hints = computeHints();
  const notes = S.entries.filter((e) => e.type === 'notiz').sort((a, b) => b.ts - a.ts).slice(0, 60);
  const ids = notes.flatMap((n) => (n.photoIds || []).slice(0, 3));
  const photos = Object.fromEntries((await getPhotos(ids)).map((p) => [p.id, p]));
  const noteRow = (n) => {
    const th = (n.photoIds || []).slice(0, 3).map((id) => photos[id]).filter(Boolean);
    return `<a class="row note-row" href="#/eintrag?id=${n.id}">${th.length ? `<img class="thumb" src="${blobUrl(`${th[0].id}t`, th[0].thumb)}" alt="">` : tile(n.data?.source === 'diktat' ? 'mic' : 'notiz', 'o', 56)}<span class="txt"><span class="t2 strong">${esc(dayLabel(n.ts))} · ${fmtTime(n.ts)}${n.photoIds?.length ? ` · ${n.photoIds.length} Foto${n.photoIds.length === 1 ? '' : 's'}` : ''}</span><span class="t1 wrap">${esc(n.data?.text || '(nur Foto)')}</span></span></a>`;
  };
  return {
    title: 'Notizen',
    html: `${top('Notizen')}
<div class="content">
<section class="card" id="note-box"></section>
<section class="sec"><h2>Hinweise aus den Einträgen</h2>
${hints.length ? hints.map(hintHTML).join('') : '<div class="empty">Gerade keine Hinweise. Hier erscheint, was der App in Notizen und Einträgen auffällt.</div>'}
<span class="note">${esc(DISCLAIMER)}</span></section>
<section class="sec"><h2>Letzte Notizen</h2>${notes.length ? notes.map(noteRow).join('') : '<div class="empty">Noch keine Notizen.</div>'}</section>
</div>`,
    async bind(root) {
      await mountForm(root.querySelector('#note-box'), noteDraft, {
        fixedType: true,
        onSaved: () => { noteDraft = null; toast('Notiz gespeichert'); rerender(); },
      });
    },
  };
}
