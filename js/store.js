import * as db from './db.js';
import { uid, dayKey, addDays, startOfDay } from './ui.js';

// Alles, was gerade im Speicher liegt. Fotos werden nur bei Bedarf geladen.
export const S = { entries: [], kv: {} };

export async function load() {
  S.entries = await db.all('entries');
  const kvs = await db.all('kv');
  S.kv = Object.fromEntries(kvs.map((x) => [x.key, x.value]));
}

export const kv = (key, def) => (key in S.kv && S.kv[key] !== undefined ? S.kv[key] : def);
export async function setKv(key, value) { S.kv[key] = value; await db.put('kv', { key, value }); }

export const byType = (...types) => S.entries.filter((e) => types.includes(e.type));
export const latest = (...types) => byType(...types).sort((a, b) => b.ts - a.ts)[0];
export const onDay = (ts) => { const k = dayKey(ts); return S.entries.filter((e) => dayKey(e.ts) === k); };

export async function saveEntry(e) {
  const i = S.entries.findIndex((x) => x.id === e.id);
  if (i >= 0) S.entries[i] = e; else S.entries.push(e);
  await db.put('entries', e);
}
export async function deleteEntry(id) {
  const e = S.entries.find((x) => x.id === id);
  S.entries = S.entries.filter((x) => x.id !== id);
  await db.del('entries', id);
  for (const pid of e?.photoIds || []) await db.del('photos', pid);
}

export async function addPhoto({ blob, thumb, ts, entryId }) {
  const p = { id: uid(), blob, thumb, ts: ts || Date.now(), entryId };
  await db.put('photos', p);
  return p;
}
export const allPhotos = () => db.all('photos');
export const removePhotoRecord = (id) => db.del('photos', id);
export const getPhoto = (id) => db.get('photos', id);
export async function getPhotos(ids) { const out = []; for (const id of ids || []) { const p = await db.get('photos', id); if (p) out.push(p); } return out; }

// Löscht ein Foto und nimmt es aus seinem Eintrag heraus.
export async function deletePhoto(id) {
  const p = await db.get('photos', id);
  await db.del('photos', id);
  const e = S.entries.find((x) => (x.photoIds || []).includes(id) || x.id === p?.entryId);
  if (!e) return;
  const rest = (e.photoIds || []).filter((x) => x !== id);
  if (e.type === 'foto' && !rest.length) await deleteEntry(e.id);
  else await saveEntry({ ...e, photoIds: rest });
}

// Fotos als eigenen Eintrag „Foto“ speichern.
export async function addPhotoEntry(prepared) {
  const id = uid();
  const ids = [];
  for (const p of prepared) ids.push((await addPhoto({ ...p, entryId: id })).id);
  const e = { id, type: 'foto', ts: Date.now(), data: {}, note: '', photoIds: ids };
  await saveEntry(e);
  return e;
}

// ---------- Schlaf ----------
export async function toggleSleep() {
  const start = kv('sleepStart', null);
  if (start) {
    const e = { id: uid(), type: 'schlaf', ts: start, data: { end: Date.now() }, note: '', photoIds: [] };
    await saveEntry(e);
    await setKv('sleepStart', null);
    return { woke: true, entry: e };
  }
  await setKv('sleepStart', Date.now());
  return { woke: false };
}

// Schlafzeit eines Tages in ms (laufender Schlaf zählt bis jetzt).
export function sleepOnDay(dayTs, now = Date.now()) {
  const a = startOfDay(dayTs); const b = addDays(a, 1);
  const spans = byType('schlaf').map((e) => [e.ts, e.data?.end || e.ts]);
  const st = kv('sleepStart', null);
  if (st) spans.push([st, now]);
  return spans
    .map(([s, e]) => [Math.max(s, a), Math.min(e, b)])
    .filter(([s, e]) => e > s);
}

// ---------- Medikamente ----------
export function medSlotsToday(now = Date.now()) {
  const today = dayKey(now);
  const out = [];
  for (const m of kv('meds', [])) {
    for (const slot of m.zeiten || []) {
      const given = S.entries.find((e) => e.type === 'medikament' && e.data?.medId === m.id && e.data?.slot === slot && dayKey(e.ts) === today);
      out.push({ med: m, slot, given });
    }
  }
  return out.sort((a, b) => a.slot.localeCompare(b.slot));
}

// ---------- Vorrat ----------
export function vorratInfo(it, now = Date.now()) {
  const days = Math.max(0, (now - (it.stand || now)) / 86400000);
  const rest = Math.max(0, (Number(it.bestand) || 0) - (Number(it.proTag) || 0) * days);
  const left = it.proTag > 0 ? rest / it.proTag : null;
  return { rest, left };
}
// Windeln pro Tag aus Pipi- und Stuhl-Einträgen der letzten 7 Tage.
export function windelnProTag(now = Date.now()) {
  const counts = [];
  for (let i = 1; i <= 7; i++) {
    const k = dayKey(addDays(now, -i));
    const n = S.entries.filter((e) => (e.type === 'pipi' || e.type === 'stuhl') && dayKey(e.ts) === k).length;
    if (n) counts.push(n);
  }
  if (counts.length < 3) return null;
  return Math.round((counts.reduce((a, b) => a + b, 0) / counts.length) * 10) / 10;
}

// ---------- Stichworte in Notizen ----------
export const SYMPTOME = ['Schnupfen', 'Husten', 'Fieber', 'Durchfall', 'Erbrochen', 'Spuckt', 'Ausschlag', 'Bauchweh', 'Blähungen', 'Zahnt', 'Unruhig'];
export function symptomeIn(text) {
  const t = String(text || '').toLowerCase();
  return SYMPTOME.filter((s) => t.includes(s.toLowerCase().slice(0, Math.max(5, s.length - 1))));
}
export const entryText = (e) => [e.data?.text, e.note].filter(Boolean).join(' ');

// ---------- Sicherung ----------
const toDataUrl = (blob) => new Promise((res, rej) => { if (!blob) { res(null); return; } const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
const fromDataUrl = async (u) => (u ? (await fetch(u)).blob() : null);

export async function exportBackup() {
  const photos = [];
  for (const p of await allPhotos()) photos.push({ id: p.id, ts: p.ts, entryId: p.entryId, blob: await toDataUrl(p.blob), thumb: await toDataUrl(p.thumb) });
  const data = { app: 'helenka', version: 1, exported: Date.now(), entries: S.entries, kv: Object.entries(S.kv).map(([key, value]) => ({ key, value })), photos };
  return new Blob([JSON.stringify(data)], { type: 'application/json' });
}

export async function importBackup(file) {
  const data = JSON.parse(await file.text());
  if (data?.app !== 'helenka' || !Array.isArray(data.entries)) throw new Error('Das ist keine Helenka-Sicherung.');
  const photos = [];
  for (const p of data.photos || []) photos.push({ id: p.id, ts: p.ts, entryId: p.entryId, blob: await fromDataUrl(p.blob), thumb: await fromDataUrl(p.thumb) });
  await wipe();
  await db.putMany('entries', data.entries);
  await db.putMany('kv', data.kv || []);
  await db.putMany('photos', photos);
  await load();
  return { entries: data.entries.length, photos: photos.length };
}

export async function wipe() {
  await db.clear('entries'); await db.clear('photos'); await db.clear('kv');
  S.entries = []; S.kv = {};
}
