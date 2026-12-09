import {
  S, kv, setKv, saveEntry, deleteEntry, byType, latest, toggleSleep, sleepOnDay, medSlotsToday, vorratInfo, windelnProTag,
  symptomeIn, entryText, getPhotos, exportBackup, importBackup, wipe, addPhoto, getPhoto, removePhotoRecord,
} from './store.js';
import { entryRow, summary } from './views-main.js';
import { DISCLAIMER } from './hints.js';
import {
  esc, uid, icon, tile, top, TYPES, toast, rerender, go, pillsSingle, bindChips,
  fmtTime, fmtDate, fmtShort, fmtDT, fmtLongY, dayKey, fromDayKey, startOfDay, addDays, dayLabel, whenLabel, isToday,
  toInput, fromInput, num, parseNum, dur, pad, blobUrl, prepareImage, pickFiles, shareText, shareFiles, download,
} from './ui.js';

const svgText = (x, y, t, anchor = 'start') => `<text x="${x}" y="${y}" text-anchor="${anchor}" class="ct">${esc(t)}</text>`;

// ---------- Verlauf ----------
function lineChart(pts, { digits = 1, marks = new Set(), label }) {
  if (pts.length < 2) return '<div class="empty">Noch zu wenige Messungen für eine Kurve. Ab zwei Werten erscheint sie hier.</div>';
  const W = 330; const H = 170; const L = 42; const R = 12; const T = 12; const B = 26;
  const t0 = pts[0].t; const t1 = pts[pts.length - 1].t; const span = Math.max(1, t1 - t0);
  let lo = Math.min(...pts.map((p) => p.v)); let hi = Math.max(...pts.map((p) => p.v));
  const padv = (hi - lo) * 0.2 || (digits > 1 ? 0.2 : 0.5); lo -= padv; hi += padv;
  const x = (t) => L + ((t - t0) / span) * (W - L - R);
  const y = (v) => T + ((hi - v) / (hi - lo)) * (H - T - B);
  let g = '';
  for (let k = 0; k < 3; k++) {
    const v = lo + ((hi - lo) * k) / 2; const yy = y(v).toFixed(1);
    g += `<line x1="${L}" y1="${yy}" x2="${W - R}" y2="${yy}" class="cg"></line>${svgText(L - 6, Number(yy) + 4, num(v, digits), 'end')}`;
  }
  g += svgText(L, H - 6, fmtShort(t0)) + svgText(W - R, H - 6, fmtShort(t1), 'end');
  const line = pts.map((p) => `${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
  const dots = pts.map((p) => {
    const m = marks.has(dayKey(p.t));
    return `<circle cx="${x(p.t).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="${m ? 5.5 : 4}" class="${m ? 'cm' : 'cd'}"></circle>`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${g}<polyline points="${line}" class="cl"></polyline>${dots}</svg>`;
}

export async function verlaufView(q) {
  const range = Number(q.r ?? 30);
  const now = Date.now();
  const from = range ? addDays(startOfDay(now), -range) : 0;
  const inRange = (e) => e.ts >= from;
  const gew = byType('gewicht').filter(inRange).sort((a, b) => a.ts - b.ts).map((e) => ({ t: e.ts, v: Number(e.data.wert) }));
  const tByDay = {};
  for (const e of byType('temp').filter(inRange)) { const k = dayKey(e.ts); if (!tByDay[k] || e.data.wert > tByDay[k].v) tByDay[k] = { t: e.ts, v: Number(e.data.wert) }; }
  const temp = Object.values(tByDay).sort((a, b) => a.t - b.t);
  const marks = new Set(S.entries.filter((e) => inRange(e) && symptomeIn(entryText(e)).length).map((e) => dayKey(e.ts)));
  const lastG = gew[gew.length - 1]; const firstG = gew[0];

  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(startOfDay(now), -i); const k = dayKey(d);
    const es = S.entries.filter((e) => dayKey(e.ts) === k);
    const sl = sleepOnDay(d, now).reduce((a, [s, e]) => a + (e - s), 0);
    days.push({ d, essen: es.filter((e) => e.type === 'essen').length, pipi: es.filter((e) => e.type === 'pipi').length, stuhl: es.filter((e) => e.type === 'stuhl').length, schlaf: sl });
  }
  const table = `<div class="card tight"><table class="tbl"><thead><tr><th>Tag</th><th>${icon('essen', 18)}<span class="sr">Essen</span></th><th>${icon('pipi', 18)}<span class="sr">Pipi</span></th><th>${icon('stuhl', 18)}<span class="sr">Stuhl</span></th><th>${icon('moon', 18)}<span class="sr">Schlaf</span></th></tr></thead><tbody>${days.map((r) => `<tr><td>${esc(isToday(r.d) ? 'Heute' : new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' }).format(r.d))}</td><td>${r.essen}</td><td>${r.pipi}</td><td>${r.stuhl}</td><td>${r.schlaf >= 60000 ? `${num(r.schlaf / 3600000, 1)} h` : '–'}</td></tr>`).join('')}</tbody></table></div>`;

  return {
    title: 'Verlauf',
    html: `${top('Verlauf', 'Gewicht, Temperatur und die letzten 7 Tage')}
<div class="content">
${pillsSingle('range', [[30, '4 Wochen'], [90, '3 Monate'], [0, 'Alles']], range)}
<section class="card"><div class="sec-h"><h2>Gewicht in kg</h2>${lastG ? `<span class="sub">zuletzt ${num(lastG.v, 2)} kg</span>` : ''}</div>
${lineChart(gew, { digits: 2, label: 'Gewichtskurve' })}
${gew.length >= 2 ? `<span class="note">Im Zeitraum ${lastG.v - firstG.v >= 0 ? '+' : '−'}${num(Math.abs(lastG.v - firstG.v) * 1000, 0)} g · ${gew.length} Messungen</span>` : ''}
<a class="btn ghost" href="#/eintrag?typ=gewicht">${icon('plus')} Gewicht eintragen</a></section>
<section class="card"><div class="sec-h"><h2>Temperatur in °C</h2><span class="sub">höchster Wert pro Tag</span></div>
${lineChart(temp, { digits: 1, marks, label: 'Temperaturkurve' })}
${temp.length >= 2 ? '<div class="legend"><span><i class="dot b"></i>Messwert</span><span><i class="dot o"></i>Tag mit Notiz wie Schnupfen oder Husten</span></div>' : ''}
<a class="btn ghost" href="#/eintrag?typ=temp">${icon('plus')} Temperatur eintragen</a></section>
<section class="sec"><h2>Die letzten 7 Tage</h2>${table}</section>
</div>`,
    bind(root) { bindChips(root, 'range', { onToggle: (v) => go(`#/verlauf?r=${v}`) }); },
  };
}

// ---------- Mehr ----------
export async function mehrView() {
  const link = (href, ic, tone, t1, t2) => `<a class="row" href="${href}">${tile(ic, tone, 44)}<span class="txt"><span class="t1">${t1}</span><span class="t2">${t2}</span></span>${icon('right', 18)}</a>`;
  return {
    title: 'Mehr',
    html: `${top('Mehr')}
<div class="content">
<section class="sec">
${link('#/schlaf', 'moon', 'b', 'Schlaf', 'Einschlafen, Aufwachen, Schlafdauer')}
${link('#/medikamente', 'pill', 'o', 'Medikamente und Termine', 'Gaben abhaken, Impfungen, Vorsorge')}
${link('#/meilensteine', 'star', 'b', 'Meilensteine', 'Besondere Momente mit Foto und Datum')}
${link('#/vorrat', 'box', 'o', 'Vorrat', 'Wann Windeln und Co. ausgehen')}
${link('#/uebergabe', 'swap', 'b', 'Übergabe', 'Das Wichtigste, wenn jemand übernimmt')}
${link('#/bericht', 'doc', 'o', 'Arztbericht', 'Zusammenfassung zum Drucken oder als PDF')}
${link('#/einstellungen', 'sliders', 'b', 'Einstellungen und Sicherung', 'Daten sichern, laden, App installieren')}
</section>
<div class="card"><h2>Kommt später</h2><span class="note">Angebote bei dm beobachten, Ausstattung per Foto erkennen, gemeinsam mit der Familie nutzen, Wein-Erkenner, Windel-Check, Vorhersage, Brief an Helenka, Stimmen-Tagebuch und mehr. Dafür braucht die App einen Server oder einen KI-Dienst.</span></div>
<a class="more-link center" href="#/start">Startseite ansehen</a>
</div>`,
  };
}

// ---------- Schlaf ----------
export async function schlafView() {
  const now = Date.now();
  const st = kv('sleepStart', null);
  const last = latest('schlaf');
  const status = st ? `Schläft seit ${fmtTime(st)} · ${dur(now - st)}` : last?.data?.end ? `Wach seit ${whenLabel(last.data.end)} · ${dur(now - last.data.end)}` : 'Noch kein Schlaf eingetragen.';
  const segs = sleepOnDay(now, now);
  const a = startOfDay(now);
  const total = segs.reduce((s, [x, y]) => s + (y - x), 0);
  const bar = segs.map(([x, y]) => `<span style="left:${(((x - a) / 864e5) * 100).toFixed(2)}%;width:${Math.max(0.6, ((y - x) / 864e5) * 100).toFixed(2)}%"></span>`).join('');
  const week = [];
  for (let i = 1; i <= 7; i++) { const d = addDays(a, -i); week.push({ d, ms: sleepOnDay(d, now).reduce((s, [x, y]) => s + (y - x), 0) }); }
  const withData = week.filter((w) => w.ms > 0);
  const avg = withData.length ? withData.reduce((s, w) => s + w.ms, 0) / withData.length : 0;
  const recent = byType('schlaf').sort((x, y) => y.ts - x.ts).slice(0, 12);
  return {
    title: 'Schlaf',
    html: `${top('Schlaf', '', { back: '#/mehr', backLabel: 'Mehr' })}
<div class="content">
<div class="card center-col"><span class="t1 big">${esc(status)}</span><button type="button" class="btn" data-toggle>${icon('moon')} ${st ? 'Ist aufgewacht' : 'Schläft jetzt ein'}</button></div>
<section class="card"><div class="sec-h"><h2>Heute geschlafen</h2><span class="sub">${total ? dur(total) : '–'}</span></div>
<div class="daybar" role="img" aria-label="Schlafzeiten heute">${bar}</div><div class="scale"><span>0 Uhr</span><span>6</span><span>12</span><span>18</span><span>24</span></div>
${avg ? `<span class="note">Schnitt der letzten 7 Tage: ${dur(avg)} pro Tag</span>` : ''}</section>
<a class="btn ghost" href="#/eintrag?typ=schlaf">${icon('plus')} Schlaf nachtragen</a>
<section class="sec"><h2>Letzte Schlafzeiten</h2>${recent.length ? recent.map((e) => entryRow(e, !isToday(e.ts))).join('') : '<div class="empty">Noch keine Schlafzeiten.</div>'}</section>
</div>`,
    bind(root) {
      root.querySelector('[data-toggle]').addEventListener('click', async () => {
        const r = await toggleSleep();
        toast(r.woke ? `Aufgewacht · ${dur(r.entry.data.end - r.entry.ts)} geschlafen` : 'Schlaf gestartet');
        rerender();
      });
    },
  };
}

// ---------- Medikamente und Termine ----------
const medUI = { med: null, termin: null };
const parseZeiten = (s) => String(s || '').split(/[,;\s]+/).map((z) => {
  const m = z.match(/^(\d{1,2})(?:[:.](\d{2}))?$/);
  if (!m) return null;
  const h = Number(m[1]); const mi = Number(m[2] || 0);
  return h < 24 && mi < 60 ? `${pad(h)}:${pad(mi)}` : null;
}).filter(Boolean).sort();

export async function medView() {
  const now = Date.now();
  const meds = kv('meds', []);
  const slots = medSlotsToday(now);
  const bedarf = meds.filter((m) => m.bedarf || !(m.zeiten || []).length);
  const givenToday = byType('medikament').filter((e) => isToday(e.ts) && !e.data?.slot).sort((a, b) => b.ts - a.ts);
  const termine = kv('termine', []).slice().sort((a, b) => a.ts - b.ts);
  const upcoming = termine.filter((t) => t.ts >= startOfDay(now));
  const past = termine.filter((t) => t.ts < startOfDay(now)).slice(-5).reverse();

  const slotRow = (s) => `<div class="row">${tile('pill', s.given ? 'b' : 'o')}<span class="txt"><span class="t1">${esc(s.med.name)}${s.med.dosis ? ` · ${esc(s.med.dosis)}` : ''}</span><span class="t2">${s.given ? `für ${s.slot} Uhr · gegeben um ${fmtTime(s.given.ts)}` : `${s.slot} Uhr · noch offen`}</span></span>${s.given ? `<button type="button" class="badge btnlike" data-undo="${s.given.id}" aria-label="Gabe zurücknehmen">erledigt</button>` : `<button type="button" class="btn sm" data-give="${s.med.id}" data-slot="${s.slot}">Gegeben</button>`}</div>`;

  const m = medUI.med;
  const medForm = m ? `<form class="card" data-medform><h2>${m.id ? 'Medikament bearbeiten' : 'Neues Medikament'}</h2>
<div class="field"><label class="lbl" for="m-name">Name</label><input id="m-name" class="inp" name="name" value="${esc(m.name || '')}" placeholder="z. B. Vitamin D" required></div>
<div class="field"><label class="lbl" for="m-dosis">Dosis (optional)</label><input id="m-dosis" class="inp" name="dosis" value="${esc(m.dosis || '')}" placeholder="z. B. 1 Tablette"></div>
<div class="field"><label class="lbl" for="m-zeiten">Uhrzeiten</label><input id="m-zeiten" class="inp" name="zeiten" value="${esc((m.zeiten || []).join(', '))}" placeholder="z. B. 08:00, 20:00" inputmode="numeric"><span class="note">Mehrere Zeiten mit Komma trennen. Leer lassen für „bei Bedarf“.</span></div>
<div class="btns"><button type="submit" class="btn">Speichern</button><button type="button" class="btn line" data-cancel>Abbrechen</button></div>
${m.id ? '<button type="button" class="btn danger" data-delmed>Medikament entfernen</button>' : ''}</form>` : '';

  const t = medUI.termin;
  const terminForm = t ? `<form class="card" data-terminform><h2>${t.id ? 'Termin bearbeiten' : 'Neuer Termin'}</h2>
<div class="field"><label class="lbl" for="t-titel">Was?</label><input id="t-titel" class="inp" name="titel" value="${esc(t.titel || '')}" placeholder="z. B. U5 Vorsorge, Impfung" required></div>
<div class="field"><label class="lbl" for="t-ts">Wann?</label><input id="t-ts" class="inp" type="datetime-local" name="ts" value="${toInput(t.ts || now)}"></div>
<div class="field"><label class="lbl" for="t-notiz">Notiz (optional)</label><input id="t-notiz" class="inp" name="notiz" value="${esc(t.notiz || '')}" placeholder="z. B. Impfpass mitnehmen"></div>
<div class="btns"><button type="submit" class="btn">Speichern</button><button type="button" class="btn line" data-cancel>Abbrechen</button></div>
${t.id ? '<button type="button" class="btn danger" data-deltermin>Termin löschen</button>' : ''}</form>` : '';

  return {
    title: 'Medikamente',
    html: `${top('Medikamente', 'Gaben, Impfungen und Termine', { back: '#/mehr', backLabel: 'Mehr' })}
<div class="content">
<section class="sec"><h2>Heute</h2>
${slots.length ? slots.map(slotRow).join('') : '<div class="empty">Für heute ist nichts geplant.</div>'}
${bedarf.map((b) => `<div class="row">${tile('pill', 'b')}<span class="txt"><span class="t1">${esc(b.name)}${b.dosis ? ` · ${esc(b.dosis)}` : ''}</span><span class="t2">bei Bedarf</span></span><button type="button" class="btn sm line" data-give="${b.id}">Jetzt gegeben</button></div>`).join('')}
${givenToday.map((e) => entryRow(e)).join('')}
</section>
${medForm}
<section class="sec"><h2>Medikamente</h2>
${meds.map((x) => `<button type="button" class="row" data-editmed="${x.id}">${tile('pill', 'o')}<span class="txt"><span class="t1">${esc(x.name)}</span><span class="t2">${esc([x.dosis, (x.zeiten || []).length ? `${x.zeiten.join(', ')} Uhr` : 'bei Bedarf'].filter(Boolean).join(' · '))}</span></span>${icon('notiz', 18)}</button>`).join('')}
${!m ? `<button type="button" class="btn ghost" data-newmed>${icon('plus')} Medikament hinzufügen</button>` : ''}
<span class="note">Was und wie viel gegeben wird, legt ihr mit der Kinderarztpraxis fest. Offene Gaben erscheinen als Hinweis auf „Heute“.</span>
</section>
${terminForm}
<section class="sec"><h2>Impfungen und Termine</h2>
${upcoming.map((x) => `<button type="button" class="row" data-edittermin="${x.id}">${tile('cal', 'b')}<span class="txt"><span class="t1">${esc(x.titel)}</span><span class="t2">${esc(fmtLongY(x.ts))}, ${fmtTime(x.ts)}${x.notiz ? ` · ${esc(x.notiz)}` : ''}</span></span></button>`).join('') || '<div class="empty">Keine anstehenden Termine.</div>'}
${!t ? `<button type="button" class="btn ghost" data-newtermin>${icon('plus')} Termin hinzufügen</button>` : ''}
${past.length ? `<details class="card"><summary class="lbl">Vergangene Termine</summary>${past.map((x) => `<button type="button" class="row flat" data-edittermin="${x.id}">${tile('check', 'b')}<span class="txt"><span class="t1">${esc(x.titel)}</span><span class="t2">${fmtDate(x.ts)}</span></span></button>`).join('')}</details>` : ''}
</section>
</div>`,
    bind(root) {
      root.querySelectorAll('[data-give]').forEach((b) => b.addEventListener('click', async () => {
        const med = meds.find((x) => x.id === b.dataset.give);
        const e = { id: uid(), type: 'medikament', ts: Date.now(), data: { medId: med.id, name: med.name, dosis: med.dosis || '', slot: b.dataset.slot || '' }, note: '', photoIds: [] };
        await saveEntry(e);
        toast(`${med.name} um ${fmtTime(e.ts)} eingetragen`, { label: 'Rückgängig', fn: async () => { await deleteEntry(e.id); rerender(); } });
        rerender();
      }));
      root.querySelectorAll('[data-undo]').forEach((b) => b.addEventListener('click', async () => {
        if (!confirm('Diese Gabe zurücknehmen?')) return;
        await deleteEntry(b.dataset.undo); rerender();
      }));
      root.querySelector('[data-newmed]')?.addEventListener('click', () => { medUI.med = { zeiten: [] }; rerender(); });
      root.querySelectorAll('[data-editmed]').forEach((b) => b.addEventListener('click', () => { medUI.med = { ...meds.find((x) => x.id === b.dataset.editmed) }; rerender(); }));
      root.querySelector('[data-newtermin]')?.addEventListener('click', () => { medUI.termin = { ts: addDays(now, 7) }; rerender(); });
      root.querySelectorAll('[data-edittermin]').forEach((b) => b.addEventListener('click', () => { medUI.termin = { ...termine.find((x) => x.id === b.dataset.edittermin) }; rerender(); }));
      root.querySelectorAll('[data-cancel]').forEach((b) => b.addEventListener('click', () => { medUI.med = null; medUI.termin = null; rerender(); }));
      const mf = root.querySelector('[data-medform]');
      mf?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const fd = new FormData(mf);
        const name = String(fd.get('name')).trim();
        if (!name) { toast('Bitte einen Namen eingeben.'); return; }
        const zeiten = parseZeiten(fd.get('zeiten'));
        if (String(fd.get('zeiten')).trim() && !zeiten.length) { toast('Die Uhrzeiten bitte so schreiben: 08:00, 20:00'); return; }
        const item = { id: medUI.med.id || uid(), name, dosis: String(fd.get('dosis')).trim(), zeiten, bedarf: !zeiten.length };
        await setKv('meds', medUI.med.id ? meds.map((x) => (x.id === item.id ? item : x)) : [...meds, item]);
        medUI.med = null; toast('Gespeichert'); rerender();
      });
      mf?.querySelector('[data-delmed]')?.addEventListener('click', async () => {
        if (!confirm('Dieses Medikament entfernen? Bisherige Gaben bleiben im Tagebuch.')) return;
        await setKv('meds', meds.filter((x) => x.id !== medUI.med.id)); medUI.med = null; rerender();
      });
      const tf = root.querySelector('[data-terminform]');
      tf?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const fd = new FormData(tf);
        const titel = String(fd.get('titel')).trim();
        if (!titel) { toast('Bitte eintragen, was für ein Termin.'); return; }
        const item = { id: medUI.termin.id || uid(), titel, ts: fromInput(fd.get('ts')) || now, notiz: String(fd.get('notiz')).trim() };
        await setKv('termine', medUI.termin.id ? termine.map((x) => (x.id === item.id ? item : x)) : [...termine, item]);
        medUI.termin = null; toast('Termin gespeichert'); rerender();
      });
      tf?.querySelector('[data-deltermin]')?.addEventListener('click', async () => {
        if (!confirm('Diesen Termin löschen?')) return;
        await setKv('termine', termine.filter((x) => x.id !== medUI.termin.id)); medUI.termin = null; rerender();
      });
    },
  };
}

// ---------- Meilensteine ----------
const MS_VORSCHLAG = ['Erstes Lächeln', 'Hebt den Kopf', 'Dreht sich allein', 'Greift nach Spielzeug', 'Erster Zahn', 'Sitzt frei', 'Krabbelt', 'Steht allein', 'Erste Schritte', 'Erstes Wort'];
const msUI = { edit: null };

export async function msView() {
  const list = kv('meilensteine', []).slice().sort((a, b) => b.ts - a.ts);
  const done = new Set(list.map((m) => m.titel));
  const photos = Object.fromEntries((await getPhotos(list.map((m) => m.photoId).filter(Boolean))).map((p) => [p.id, p]));
  const ed = msUI.edit;
  const edPhoto = ed && (ed.newPhoto ? ed.newPhoto.url : ed.photoId && photos[ed.photoId] ? blobUrl(`${ed.photoId}t`, photos[ed.photoId].thumb) : '');
  const form = ed ? `<form class="card" data-msform><h2>${ed.id ? 'Meilenstein bearbeiten' : 'Neuer Meilenstein'}</h2>
<div class="field"><label class="lbl" for="ms-titel">Was?</label><input id="ms-titel" class="inp" name="titel" value="${esc(ed.titel || '')}" placeholder="z. B. Erstes Lachen" required></div>
<div class="field"><label class="lbl" for="ms-ts">Wann?</label><input id="ms-ts" class="inp" type="date" name="ts" value="${dayKey(ed.ts || Date.now())}"></div>
<div class="field"><label class="lbl" for="ms-notiz">Notiz (optional)</label><textarea id="ms-notiz" class="inp" name="notiz" rows="2">${esc(ed.notiz || '')}</textarea></div>
${edPhoto ? `<div class="thumbs"><span class="thumbwrap"><img class="thumb big" src="${edPhoto}" alt="Foto"><button type="button" class="x" data-msrmphoto aria-label="Foto entfernen">${icon('close', 14)}</button></span></div>` : `<button type="button" class="btn ghost" data-msphoto>${icon('foto')} Foto hinzufügen</button>`}
<div class="btns"><button type="submit" class="btn">Speichern</button><button type="button" class="btn line" data-cancel>Abbrechen</button></div>
${ed.id ? '<button type="button" class="btn danger" data-delms>Meilenstein löschen</button>' : ''}</form>` : '';

  return {
    title: 'Meilensteine',
    html: `${top('Meilensteine', 'Besondere Momente mit Foto und Datum', { back: '#/mehr', backLabel: 'Mehr' })}
<div class="content">
${form}
<section class="sec"><h2>Erreicht</h2>
${list.map((m) => `<button type="button" class="row" data-editms="${m.id}">${m.photoId && photos[m.photoId] ? `<img class="thumb" src="${blobUrl(`${m.photoId}t`, photos[m.photoId].thumb)}" alt="">` : tile('star', 'o', 56)}<span class="txt"><span class="t1">${esc(m.titel)}</span><span class="t2">${fmtDate(m.ts)}${m.notiz ? ` · ${esc(m.notiz)}` : ''}</span></span></button>`).join('') || '<div class="empty">Noch keine Meilensteine. Tippe unten auf einen Vorschlag, sobald es so weit ist.</div>'}
${!ed ? `<button type="button" class="btn ghost" data-newms>${icon('plus')} Eigener Meilenstein</button>` : ''}
</section>
<section class="sec"><h2>Kommt noch</h2>
${MS_VORSCHLAG.filter((v) => !done.has(v)).map((v, i) => `<button type="button" class="row" data-preset="${esc(v)}">${tile('star', i % 2 ? 'o' : 'b')}<span class="txt"><span class="t1">${esc(v)}</span><span class="t2">Antippen, sobald es so weit ist</span></span></button>`).join('')}
</section>
</div>`,
    bind(root) {
      root.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => { msUI.edit = { titel: b.dataset.preset, ts: Date.now() }; rerender(); window.scrollTo(0, 0); }));
      root.querySelector('[data-newms]')?.addEventListener('click', () => { msUI.edit = { ts: Date.now() }; rerender(); });
      root.querySelectorAll('[data-editms]').forEach((b) => b.addEventListener('click', () => { msUI.edit = { ...list.find((x) => x.id === b.dataset.editms) }; rerender(); window.scrollTo(0, 0); }));
      root.querySelector('[data-cancel]')?.addEventListener('click', () => { msUI.edit = null; rerender(); });
      const f = root.querySelector('[data-msform]');
      if (!f) return;
      const sync = () => { const fd = new FormData(f); msUI.edit.titel = fd.get('titel'); msUI.edit.ts = fromDayKey(fd.get('ts') || dayKey(Date.now())) + 12 * 3600000; msUI.edit.notiz = fd.get('notiz'); };
      f.querySelector('[data-msphoto]')?.addEventListener('click', async () => {
        sync();
        const [file] = await pickFiles({ multiple: false });
        if (!file) return;
        const p = await prepareImage(file); p.url = URL.createObjectURL(p.thumb);
        msUI.edit.newPhoto = p; rerender();
      });
      f.querySelector('[data-msrmphoto]')?.addEventListener('click', () => { sync(); if (msUI.edit.photoId) msUI.edit.removePhotoId = msUI.edit.photoId; msUI.edit.photoId = null; msUI.edit.newPhoto = null; rerender(); });
      f.addEventListener('submit', async (ev) => {
        ev.preventDefault(); sync();
        const e = msUI.edit;
        if (!String(e.titel || '').trim()) { toast('Bitte eintragen, was passiert ist.'); return; }
        if (e.removePhotoId) await removePhotoRecord(e.removePhotoId);
        let photoId = e.photoId || null;
        if (e.newPhoto) { if (photoId) await removePhotoRecord(photoId); photoId = (await addPhoto({ blob: e.newPhoto.blob, thumb: e.newPhoto.thumb, ts: e.newPhoto.ts })).id; }
        const item = { id: e.id || uid(), titel: String(e.titel).trim(), ts: e.ts, notiz: String(e.notiz || '').trim(), photoId };
        const all = kv('meilensteine', []);
        await setKv('meilensteine', e.id ? all.map((x) => (x.id === item.id ? item : x)) : [...all, item]);
        msUI.edit = null; toast('Meilenstein gespeichert'); rerender();
      });
      f.querySelector('[data-delms]')?.addEventListener('click', async () => {
        if (!confirm('Diesen Meilenstein löschen?')) return;
        if (msUI.edit.photoId) await removePhotoRecord(msUI.edit.photoId);
        await setKv('meilensteine', kv('meilensteine', []).filter((x) => x.id !== msUI.edit.id));
        msUI.edit = null; rerender();
      });
    },
  };
}

// ---------- Vorrat ----------
const vUI = { edit: null, pack: null };
const V_VORSCHLAG = ['Windeln', 'Feuchttücher', 'Milchpulver', 'Wundschutzcreme', 'Brei', 'Badezusatz'];

export async function vorratView() {
  const now = Date.now();
  const items = kv('vorrat', []);
  const wpt = windelnProTag(now);
  const ed = vUI.edit;
  const form = ed ? `<form class="card" data-vform><h2>${ed.id ? 'Bearbeiten' : 'Neu im Vorrat'}</h2>
<div class="field"><label class="lbl" for="v-name">Was?</label><input id="v-name" class="inp" name="name" value="${esc(ed.name || '')}" required></div>
<div class="field"><label class="lbl" for="v-best">Wie viel ist jetzt da?</label><input id="v-best" class="inp" name="bestand" inputmode="decimal" value="${ed.bestand != null ? esc(num(ed.bestand, 0)) : ''}" placeholder="z. B. 40 (Stück)"></div>
<div class="field"><label class="lbl" for="v-pt">Verbrauch pro Tag</label><input id="v-pt" class="inp" name="proTag" inputmode="decimal" value="${ed.proTag != null ? esc(num(ed.proTag, 1)) : ''}" placeholder="z. B. 6">
${wpt && /windel/i.test(ed.name || '') ? `<button type="button" class="pill" data-usewpt>Laut Einträgen ca. ${num(wpt)} pro Tag übernehmen</button>` : ''}</div>
<div class="btns"><button type="submit" class="btn">Speichern</button><button type="button" class="btn line" data-cancel>Abbrechen</button></div>
${ed.id ? '<button type="button" class="btn danger" data-delv>Aus dem Vorrat entfernen</button>' : ''}</form>` : '';

  const row = (it) => {
    const { rest, left } = vorratInfo(it, now);
    const low = left !== null && left <= 5;
    const pct = left === null ? 0 : Math.min(100, (left / 21) * 100);
    const packing = vUI.pack === it.id;
    return `<div class="card"><div class="sec-h"><span class="t1 big">${esc(it.name)}</span>${left === null ? '<span class="sub">kein Verbrauch eingetragen</span>' : `<span class="badge ${low ? 'o' : ''}">reicht ca. ${Math.floor(left)} Tag${Math.floor(left) === 1 ? '' : 'e'}</span>`}</div>
<div class="bar ${low ? 'o' : ''}"><span style="width:${pct.toFixed(0)}%"></span></div>
<span class="note">noch etwa ${num(rest, 0)} · ${it.proTag ? `${num(it.proTag)} pro Tag` : 'Verbrauch unbekannt'}</span>
${packing ? `<form class="addrow" data-packform="${it.id}"><input class="inp" name="menge" inputmode="decimal" placeholder="Wie viel dazu?" aria-label="Menge der neuen Packung" autofocus><button type="submit" class="btn sm">Dazu</button></form>` : `<div class="btns"><button type="button" class="btn sm line" data-pack="${it.id}">${icon('plus')} Neue Packung</button><button type="button" class="btn sm line" data-editv="${it.id}">Bearbeiten</button></div>`}</div>`;
  };

  return {
    title: 'Vorrat',
    html: `${top('Vorrat', 'Wann etwas ausgeht', { back: '#/mehr', backLabel: 'Mehr' })}
<div class="content">
${form}
${items.map(row).join('') || '<div class="empty">Noch nichts im Vorrat. Trag ein, wie viel da ist und wie viel pro Tag verbraucht wird. Die App rechnet aus, wann es ausgeht, und zeigt rechtzeitig einen Hinweis.</div>'}
${!ed ? `<section class="sec"><h2>Hinzufügen</h2><div class="pills">${V_VORSCHLAG.filter((v) => !items.some((i) => i.name === v)).map((v) => `<button type="button" class="pill" data-newv="${esc(v)}">${esc(v)}</button>`).join('')}<button type="button" class="pill add" data-newv="">+ Eigenes</button></div></section>` : ''}
${wpt ? `<span class="note">Laut euren Einträgen braucht Helenka etwa ${num(wpt)} Windeln pro Tag.</span>` : ''}
</div>`,
    bind(root) {
      root.querySelectorAll('[data-newv]').forEach((b) => b.addEventListener('click', () => { const n = b.dataset.newv; vUI.edit = { name: n, proTag: /windel/i.test(n) && wpt ? wpt : null }; rerender(); window.scrollTo(0, 0); }));
      root.querySelectorAll('[data-editv]').forEach((b) => b.addEventListener('click', () => { const it = items.find((x) => x.id === b.dataset.editv); vUI.edit = { ...it, bestand: vorratInfo(it, now).rest }; rerender(); window.scrollTo(0, 0); }));
      root.querySelectorAll('[data-pack]').forEach((b) => b.addEventListener('click', () => { vUI.pack = b.dataset.pack; rerender(); }));
      root.querySelector('[data-cancel]')?.addEventListener('click', () => { vUI.edit = null; rerender(); });
      root.querySelectorAll('[data-packform]').forEach((f) => f.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const add = parseNum(new FormData(f).get('menge'));
        if (!add) { toast('Bitte eine Menge eingeben.'); return; }
        const it = items.find((x) => x.id === f.dataset.packform);
        const nowRest = vorratInfo(it, now).rest;
        await setKv('vorrat', items.map((x) => (x.id === it.id ? { ...x, bestand: nowRest + add, stand: now } : x)));
        vUI.pack = null; toast(`${it.name}: ${num(add, 0)} dazu`); rerender();
      }));
      const f = root.querySelector('[data-vform]');
      f?.querySelector('[data-usewpt]')?.addEventListener('click', () => { f.querySelector('[name="proTag"]').value = num(wpt); });
      f?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const fd = new FormData(f);
        const name = String(fd.get('name')).trim();
        if (!name) { toast('Bitte einen Namen eingeben.'); return; }
        const item = { id: vUI.edit.id || uid(), name, bestand: parseNum(fd.get('bestand')) ?? 0, proTag: parseNum(fd.get('proTag')) ?? 0, stand: now };
        await setKv('vorrat', vUI.edit.id ? items.map((x) => (x.id === item.id ? item : x)) : [...items, item]);
        vUI.edit = null; toast('Gespeichert'); rerender();
      });
      f?.querySelector('[data-delv]')?.addEventListener('click', async () => {
        if (!confirm('Aus dem Vorrat entfernen?')) return;
        await setKv('vorrat', items.filter((x) => x.id !== vUI.edit.id)); vUI.edit = null; rerender();
      });
    },
  };
}

// ---------- Übergabe ----------
const ueUI = { who: 'Papa' };
function handover(now = Date.now()) {
  const lines = [];
  const essen = latest('essen');
  lines.push({ ic: 'essen', tone: 'o', t1: 'Essen', t2: essen ? `${whenLabel(essen.ts)}${essen.data?.was ? ` · ${essen.data.was}` : ''}${essen.data?.menge ? `, ${essen.data.menge}` : ''}` : 'noch nichts eingetragen', s: essen ? `Zuletzt gegessen ${isToday(essen.ts) ? 'um' : ''} ${whenLabel(essen.ts)} (vor ${dur(now - essen.ts)})${essen.data?.was ? `: ${essen.data.was}` : ''}.` : '' });
  const w = latest('pipi', 'stuhl');
  if (w) lines.push({ ic: w.type === 'stuhl' ? 'stuhl' : 'pipi', tone: 'b', t1: 'Windel', t2: `${whenLabel(w.ts)} · ${w.type === 'stuhl' ? 'Stuhl' : 'Pipi'}`, s: `Letzte Windel ${isToday(w.ts) ? 'um' : ''} ${whenLabel(w.ts)} (${w.type === 'stuhl' ? 'mit Stuhl' : 'Pipi'}).` });
  const st = kv('sleepStart', null); const sl = latest('schlaf');
  if (st) lines.push({ ic: 'moon', tone: 'o', t1: 'Schlaf', t2: `schläft seit ${fmtTime(st)}`, s: `Schläft seit ${fmtTime(st)}.` });
  else if (sl?.data?.end) lines.push({ ic: 'moon', tone: 'o', t1: 'Schlaf', t2: `wach seit ${whenLabel(sl.data.end)} · ${dur(now - sl.data.end)}`, s: `Wach seit ${whenLabel(sl.data.end)} (${dur(now - sl.data.end)}).` });
  const open = medSlotsToday(now).filter((x) => !x.given);
  if (open.length) lines.push({ ic: 'pill', tone: 'b', t1: 'Medikamente offen', t2: open.map((x) => `${x.med.name} ${x.slot}`).join(', '), s: `Noch offen: ${open.map((x) => `${x.med.name} um ${x.slot}`).join(', ')}.` });
  const temp = latest('temp');
  if (temp && now - temp.ts < 36 * 3600000) lines.push({ ic: 'temp', tone: 'o', t1: 'Temperatur', t2: `${num(temp.data.wert)} °C · ${whenLabel(temp.ts)}`, s: `Temperatur ${num(temp.data.wert)} °C (${whenLabel(temp.ts)}).` });
  const notes = S.entries.filter((e) => e.type === 'notiz' && now - e.ts < 24 * 3600000 && e.data?.text).sort((a, b) => b.ts - a.ts).slice(0, 3);
  for (const n of notes) lines.push({ ic: 'notiz', tone: 'b', t1: 'Notiz', t2: `${whenLabel(n.ts)} · ${n.data.text}`, s: `Notiz: ${n.data.text}` });
  return lines;
}

export async function uebergabeView() {
  const now = Date.now();
  const lines = handover(now);
  const sentence = lines.map((l) => l.s).filter(Boolean).join(' ') || 'Noch keine Einträge für eine Übergabe.';
  const text = `Hallo ${ueUI.who}! Übergabe Helenka, ${fmtDT(now)}:\n${lines.map((l) => `• ${l.t1}: ${l.t2}`).join('\n')}`;
  return {
    title: 'Übergabe',
    html: `${top('Übergabe', 'Das Wichtigste, wenn jemand übernimmt', { back: '#/mehr', backLabel: 'Mehr' })}
<div class="content">
<section class="sec"><h2>Wer übernimmt?</h2>${pillsSingle('who', [['Papa', 'Papa'], ['Mama', 'Mama'], ['Oma', 'Oma'], ['Opa', 'Opa'], ['Babysitter', 'Babysitter']], ueUI.who)}</section>
<div class="card"><span class="note">Zusammenfassung um ${fmtTime(now)}</span><span class="t1 big">${esc(sentence)}</span></div>
${lines.length ? `<section class="sec"><h2>Im Einzelnen</h2>${lines.map((l) => `<div class="row">${tile(l.ic, l.tone)}<span class="txt"><span class="t1">${esc(l.t1)}</span><span class="t2">${esc(l.t2)}</span></span></div>`).join('')}</section>` : ''}
<button type="button" class="btn" data-share>${icon('share')} An ${esc(ueUI.who)} senden</button>
</div>`,
    bind(root) {
      bindChips(root, 'who', { onToggle: (v) => { ueUI.who = v; rerender(); } });
      root.querySelector('[data-share]').addEventListener('click', () => shareText(text, 'Übergabe Helenka'));
    },
  };
}

// ---------- Arztbericht ----------
const brUI = { tage: 14, chk: { essen: true, pipi: true, stuhl: true, schlaf: true, temp: true, gewicht: true, med: true, notiz: true, fotos: false } };
const BR_LABELS = [['essen', 'Essen pro Tag'], ['pipi', 'Pipi pro Tag'], ['stuhl', 'Stuhl pro Tag'], ['schlaf', 'Schlafdauer'], ['temp', 'Temperatur'], ['gewicht', 'Gewicht'], ['med', 'Medikamente'], ['notiz', 'Notizen'], ['fotos', 'Fotos zu den Notizen']];

export async function berichtView() {
  const now = Date.now();
  const c = brUI.chk;
  const from = addDays(startOfDay(now), -(brUI.tage - 1));
  const days = [];
  for (let d = startOfDay(now); d >= from; d = addDays(d, -1)) {
    const k = dayKey(d);
    const es = S.entries.filter((e) => dayKey(e.ts) === k);
    const temps = es.filter((e) => e.type === 'temp').map((e) => Number(e.data.wert));
    const gew = es.filter((e) => e.type === 'gewicht').sort((a, b) => b.ts - a.ts)[0];
    const sl = sleepOnDay(d, now).reduce((s, [x, y]) => s + (y - x), 0);
    const essen = es.filter((e) => e.type === 'essen');
    const cnt = {};
    for (const e of essen) for (const w of String(e.data?.was || '').split(',').map((x) => x.trim()).filter(Boolean)) cnt[w] = (cnt[w] || 0) + 1;
    const essenTxt = Object.entries(cnt).sort((x, y) => y[1] - x[1]).map(([w, n]) => (n > 1 ? `${w} (${n}×)` : w)).join(', ');
    days.push({ d, essen: essen.length, essenTxt, pipi: es.filter((e) => e.type === 'pipi').length, stuhl: es.filter((e) => e.type === 'stuhl').length, schlaf: sl, tmax: temps.length ? Math.max(...temps) : null, gew: gew ? gew.data.wert : null });
  }
  const meds = byType('medikament').filter((e) => e.ts >= from).sort((a, b) => b.ts - a.ts);
  const notes = S.entries.filter((e) => e.ts >= from && (e.type === 'notiz' || (e.note && e.type !== 'notiz'))).sort((a, b) => b.ts - a.ts);
  const photos = c.fotos ? Object.fromEntries((await getPhotos(notes.flatMap((n) => n.photoIds || []))).map((p) => [p.id, p])) : {};
  const cols = [['essen', 'Essen'], ['pipi', 'Pipi'], ['stuhl', 'Stuhl'], ['schlaf', 'Schlaf'], ['temp', 'Temp.'], ['gewicht', 'kg']].filter(([k]) => c[k]);
  const cell = (r, k) => ({ essen: r.essen || '–', pipi: r.pipi || '–', stuhl: r.stuhl || '–', schlaf: r.schlaf >= 60000 ? `${num(r.schlaf / 3600000, 1)} h` : '–', temp: r.tmax != null ? `${num(r.tmax)}°` : '–', gewicht: r.gew != null ? num(r.gew, 2) : '–' }[k]);
  const gewAll = byType('gewicht').filter((e) => e.ts >= from).sort((a, b) => a.ts - b.ts);

  const report = `<article class="report" id="report">
<header><h2>Helenka – Bericht für die Kinderarztpraxis</h2><span class="note">Zeitraum ${fmtDate(from)} bis ${fmtDate(now)} · erstellt am ${fmtDT(now)}</span></header>
${cols.length ? `<div class="rwrap"><table class="rtbl"><thead><tr><th>Tag</th>${cols.map(([, l]) => `<th>${l}</th>`).join('')}</tr></thead><tbody>${days.map((r) => `<tr><td>${fmtDate(r.d).slice(0, 6)}</td>${cols.map(([k]) => `<td>${cell(r, k)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><span class="note">Temp. = höchster Wert des Tages in °C · kg = letztes Gewicht des Tages</span>` : ''}
${c.gewicht && gewAll.length >= 2 ? `<p>Gewicht: ${num(gewAll[0].data.wert, 2)} kg am ${fmtDate(gewAll[0].ts)} → ${num(gewAll[gewAll.length - 1].data.wert, 2)} kg am ${fmtDate(gewAll[gewAll.length - 1].ts)}.</p>` : ''}
${c.essen ? `<h3>Was gegessen wurde</h3><ul>${days.filter((r) => r.essenTxt).map((r) => `<li><b>${fmtDate(r.d).slice(0, 6)}</b> ${esc(r.essenTxt)}</li>`).join('') || '<li>Keine Angaben.</li>'}</ul>` : ''}
${c.med ? `<h3>Medikamente</h3><ul>${meds.map((e) => `<li><b>${fmtDate(e.ts).slice(0, 6)} ${fmtTime(e.ts)}</b> ${esc(summary(e))}</li>`).join('') || '<li>Keine eingetragen.</li>'}</ul>` : ''}
${c.notiz ? `<h3>Notizen</h3><ul>${notes.map((n) => `<li><b>${fmtDate(n.ts).slice(0, 6)} ${fmtTime(n.ts)}</b> ${esc(n.type === 'notiz' ? n.data?.text || '(Foto)' : `${TYPES[n.type]?.label}: ${n.note}`)}${c.fotos && (n.photoIds || []).length ? `<div class="rphotos">${n.photoIds.map((id) => photos[id] ? `<img src="${blobUrl(id, photos[id].blob)}" alt="">` : '').join('')}</div>` : ''}</li>`).join('') || '<li>Keine Notizen.</li>'}</ul>` : ''}
<p class="note">Von den Eltern mit der App Helenka geführt. Die Angaben sind Beobachtungen, keine Messungen einer Praxis.</p>
</article>`;

  return {
    title: 'Arztbericht',
    html: `${top('Arztbericht', 'Zusammenfassung für die Kinderarztpraxis', { back: '#/mehr', backLabel: 'Mehr' })}
<div class="content">
<section class="sec noprint"><h2>Zeitraum</h2>${pillsSingle('tage', [[7, '7 Tage'], [14, '14 Tage'], [30, '30 Tage']], brUI.tage)}</section>
<section class="card noprint"><h2>Das kommt in den Bericht</h2>${BR_LABELS.map(([k, l]) => `<label class="chk"><input type="checkbox" data-chk="${k}"${c[k] ? ' checked' : ''}>${l}</label>`).join('')}</section>
<div class="btns noprint"><button type="button" class="btn" data-print>${icon('print')} Drucken oder PDF</button><button type="button" class="btn line" data-sharetxt>${icon('share')} Als Text</button></div>
<span class="note noprint">Beim Drucken „Als PDF sichern“ wählen, um den Bericht zu verschicken.</span>
${report}
</div>`,
    bind(root) {
      bindChips(root, 'tage', { onToggle: (v) => { brUI.tage = Number(v); rerender(); } });
      root.querySelectorAll('[data-chk]').forEach((b) => b.addEventListener('change', () => { brUI.chk[b.dataset.chk] = b.checked; rerender(); }));
      root.querySelector('[data-print]').addEventListener('click', () => {
        const old = document.title; document.title = `Helenka Bericht ${dayKey(now)}`;
        window.print(); setTimeout(() => { document.title = old; }, 1000);
      });
      root.querySelector('[data-sharetxt]').addEventListener('click', () => shareText(root.querySelector('#report').innerText, 'Bericht Helenka'));
    },
  };
}

// ---------- Einstellungen und Sicherung ----------
export async function settingsView() {
  const last = kv('lastBackup', null);
  let persisted = null; let est = null;
  try { persisted = await navigator.storage?.persisted?.(); est = await navigator.storage?.estimate?.(); } catch { /* egal */ }
  const mb = est?.usage ? `${num(est.usage / 1048576, 1)} MB belegt` : '';
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  return {
    title: 'Einstellungen',
    html: `${top('Einstellungen', '', { back: '#/mehr', backLabel: 'Mehr' })}
<div class="content">
<section class="card"><h2>Daten sichern</h2>
<span class="note">Alle Einträge und Fotos liegen nur auf diesem Gerät, nicht im Internet. Eine Sicherung ist eine Datei, die du z. B. in iCloud, Google Drive oder per E-Mail aufheben kannst.</span>
<span class="t2">${last ? `Letzte Sicherung: ${fmtDT(last)}` : 'Noch keine Sicherung gemacht.'} · ${S.entries.length} Einträge${mb ? ` · ${mb}` : ''}</span>
<button type="button" class="btn" data-export>${icon('download')} Sicherung herunterladen</button>
<button type="button" class="btn line" data-import>${icon('upload')} Sicherung laden</button>
<span class="note">Beim Laden werden die Daten auf diesem Gerät durch die Sicherung ersetzt.</span></section>
<section class="card"><h2>Auf den Startbildschirm</h2>
${standalone ? '<span class="note">Helenka ist als App installiert.</span>' : `<span class="note"><b>iPhone (Safari):</b> unten auf „Teilen“ tippen, dann „Zum Home-Bildschirm“.<br><b>Android (Chrome):</b> oben rechts auf ⋮ tippen, dann „App installieren“ oder „Zum Startbildschirm hinzufügen“.</span>`}
<span class="note">Speicher: ${persisted ? 'dauerhaft gesichert' : 'kann der Browser bei Platzmangel leeren'}</span>
${persisted ? '' : '<button type="button" class="btn line" data-persist>Dauerhaften Speicher anfragen</button>'}</section>
<section class="card"><h2>Alles löschen</h2><span class="note">Löscht alle Einträge, Fotos und Einstellungen auf diesem Gerät. Vorher eine Sicherung herunterladen.</span>
<button type="button" class="btn danger" data-wipe>${icon('trash')} Alle Daten löschen</button></section>
<span class="note center">Helenka · Version 1.0</span>
</div>`,
    bind(root) {
      root.querySelector('[data-export]').addEventListener('click', async (ev) => {
        const b = ev.currentTarget; b.disabled = true; b.textContent = 'Wird erstellt …';
        try {
          const blob = await exportBackup();
          const name = `helenka-sicherung-${dayKey(Date.now())}.json`;
          const file = new File([blob], name, { type: 'application/json' });
          const r = await shareFiles([file]);
          if (r !== 'aborted') { await setKv('lastBackup', Date.now()); toast('Sicherung erstellt'); }
        } catch (e) { toast('Die Sicherung hat nicht geklappt.'); }
        rerender();
      });
      root.querySelector('[data-import]').addEventListener('click', () => {
        const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json';
        inp.addEventListener('change', async () => {
          const [file] = inp.files; if (!file) return;
          if (!confirm('Die Daten auf diesem Gerät werden durch die Sicherung ersetzt. Fortfahren?')) return;
          try { const r = await importBackup(file); toast(`Geladen: ${r.entries} Einträge, ${r.photos} Fotos`); go('#/heute'); } catch (e) { toast(e.message || 'Die Datei konnte nicht geladen werden.'); }
        });
        inp.click();
      });
      root.querySelector('[data-persist]')?.addEventListener('click', async () => {
        let ok = false; try { ok = await navigator.storage.persist(); } catch { /* egal */ }
        toast(ok ? 'Speicher ist jetzt dauerhaft.' : 'Der Browser hat abgelehnt. Als App installieren hilft meistens.');
        rerender();
      });
      root.querySelector('[data-wipe]').addEventListener('click', async () => {
        if (!confirm('Wirklich ALLE Daten löschen? Das kann nicht rückgängig gemacht werden.')) return;
        if (!confirm('Ganz sicher? Einträge, Fotos und Einstellungen werden gelöscht.')) return;
        await wipe(); toast('Alle Daten gelöscht'); go('#/heute');
      });
    },
  };
}

export { getPhoto, download, fmtLongY, DISCLAIMER };
