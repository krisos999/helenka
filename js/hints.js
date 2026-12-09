import { S, kv, byType, medSlotsToday, vorratInfo, symptomeIn, entryText } from './store.js';
import { dayKey, addDays, num, fmtTime, pad, whenLabel } from './ui.js';

// Einfache Auswertung der Einträge. Ordnet ein, stellt keine Diagnose.
export function computeHints(now = Date.now()) {
  const H = [];
  const today = dayKey(now);
  const hour = new Date(now).getHours();

  // Temperatur
  const temps = byType('temp').filter((e) => dayKey(e.ts) === today);
  const maxT = temps.length ? Math.max(...temps.map((e) => Number(e.data?.wert) || 0)) : null;
  if (maxT !== null && maxT >= 38) {
    H.push({ tone: 'o', title: `Erhöhte Temperatur: ${num(maxT)} °C`, text: 'Gut beobachten, oft zu trinken anbieten und bei Unsicherheit die Kinderarztpraxis anrufen.', href: '#/verlauf', link: 'Verlauf ansehen' });
  } else if (!temps.length && hour >= 8) {
    H.push({ tone: 'b', title: 'Temperatur', text: 'Heute wurde die Temperatur noch nicht gemessen.', href: '#/eintrag?typ=temp', link: 'Jetzt eintragen' });
  }

  // Offene Medikamente
  const nowHM = `${pad(new Date(now).getHours())}:${pad(new Date(now).getMinutes())}`;
  for (const s of medSlotsToday(now)) {
    if (!s.given && s.slot <= nowHM) H.push({ tone: 'o', title: 'Medikament offen', text: `${s.med.name} um ${s.slot} ist noch nicht als gegeben eingetragen.`, href: '#/medikamente', link: 'Zu den Medikamenten' });
  }

  // Stichworte der letzten 3 Tage
  const since = now - 3 * 86400000;
  const counts = {};
  for (const e of S.entries) {
    if (e.ts < since) continue;
    for (const s of symptomeIn(entryText(e))) counts[s] = (counts[s] || 0) + 1;
  }
  const list = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  if (list.length) {
    H.push({ tone: 'b', title: 'Aus den Notizen', text: `In den letzten 3 Tagen notiert: ${list.map(([s, n]) => `${s} (${n}×)`).join(', ')}. Vorschlag: Temperatur täglich messen und das Trinken im Blick behalten.`, href: '#/notizen', link: 'Notizen ansehen' });
  }

  // Seltener gegessen als sonst? (3 ganze Tage gegen die 14 Tage davor)
  const perDay = (from, to) => {
    const vals = [];
    for (let i = from; i <= to; i++) {
      const k = dayKey(addDays(now, -i));
      const dayEntries = S.entries.filter((e) => dayKey(e.ts) === k);
      if (!dayEntries.length) continue;
      vals.push(dayEntries.filter((e) => e.type === 'essen').length);
    }
    return vals;
  };
  const recent = perDay(1, 3); const base = perDay(4, 17);
  if (recent.length === 3 && base.length >= 5) {
    const a = recent.reduce((x, y) => x + y, 0) / 3; const b = base.reduce((x, y) => x + y, 0) / base.length;
    if (b >= 2 && a < b * 0.75) H.push({ tone: 'o', title: 'Weniger Mahlzeiten', text: `In den letzten 3 Tagen im Schnitt ${num(a)} Mahlzeiten pro Tag, sonst ${num(b)}. Im Blick behalten, besonders das Trinken.`, href: '#/verlauf', link: 'Verlauf ansehen' });
  }

  // Termine bald
  for (const t of kv('termine', [])) {
    if (t.ts > now && t.ts - now < 2 * 86400000) H.push({ tone: 'b', title: 'Termin', text: `${t.titel}: ${whenLabel(t.ts)}`, href: '#/medikamente', link: 'Termine ansehen' });
  }

  // Vorrat knapp
  for (const it of kv('vorrat', [])) {
    const { left } = vorratInfo(it, now);
    if (left !== null && left <= 5) H.push({ tone: 'o', title: 'Vorrat', text: left < 1 ? `${it.name}: fast aufgebraucht.` : `${it.name} reicht noch etwa ${Math.floor(left)} Tag${Math.floor(left) === 1 ? '' : 'e'}.`, href: '#/vorrat', link: 'Zum Vorrat' });
  }

  // Sicherung
  const last = kv('lastBackup', null);
  if (S.entries.length >= 20 && (!last || now - last > 14 * 86400000)) {
    H.push({ tone: 'b', title: 'Daten sichern', text: last ? `Die letzte Sicherung ist vom ${new Date(last).toLocaleDateString('de-DE')}. Die Daten liegen nur auf diesem Handy.` : 'Die Daten liegen nur auf diesem Handy. Lade ab und zu eine Sicherung herunter.', href: '#/einstellungen', link: 'Jetzt sichern' });
  }
  return H;
}

export const DISCLAIMER = 'Die Hinweise ersetzen keinen Arztbesuch. Bei Unsicherheit die Kinderarztpraxis anrufen, im Notfall die 112.';
export { fmtTime };
