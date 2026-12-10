# Helenka

Tagebuch-App für Helenka: Essen, Pipi, Stuhl, Temperatur, Gewicht, Schlaf, Fotos, Notizen und mehr.

**App öffnen:** https://krisos999.github.io/helenka/

## Datenschutz

Alle Einträge und Fotos werden **nur im Browser auf dem jeweiligen Gerät** gespeichert (IndexedDB).
Nichts davon landet in diesem Repository oder auf einem Server. Hier liegt nur der Programmcode.

Deshalb unter **Mehr → Einstellungen und Sicherung** ab und zu eine Sicherung herunterladen.

## Auf das Handy holen

- **iPhone (Safari):** Link öffnen → unten „Teilen“ → „Zum Home-Bildschirm“.
- **Android (Chrome):** Link öffnen → oben rechts ⋮ → „App installieren“.

Danach startet Helenka wie eine normale App und funktioniert auch ohne Internet.

## Funktionen (Version 1)

| Bereich | Was es kann |
|---|---|
| Startseite | Name, täglich wechselnder Spruch |
| Heute | Schnell eintragen, Hinweise, Tagesverlauf mit Blättern durch die Tage |
| Eintrag | Essen mit Vorschlägen, Menge, Pipi mit einem Tipp, Stuhl, Temperatur, Gewicht, Schlaf, Bemerkung, Fotos |
| Fotos | Alle Fotos mit Datum und Uhrzeit, ansehen, auswählen, teilen, löschen |
| Notizen | Text, Foto, Screenshot, Diktieren; Hinweise aus den Einträgen |
| Verlauf | Gewichts- und Temperaturkurve, die letzten 7 Tage |
| Schlaf | Einschlafen/Aufwachen, Tagesbalken, Schnitt |
| Medikamente | Gaben abhaken, bei Bedarf, Impfungen und Termine |
| Meilensteine | Erreichte Momente mit Foto, Vorschläge |
| Vorrat | Rechnet aus, wann Windeln & Co. ausgehen |
| Übergabe | Zusammenfassung zum Senden an Papa, Oma, Babysitter |
| Arztbericht | Bericht über 7/14/30 Tage zum Drucken oder als PDF |
| Einstellungen | Sicherung herunterladen und laden, alles löschen |

Die Hinweise ordnen nur ein und ersetzen keinen Arztbesuch.

## Technik

Reines HTML, CSS und JavaScript ohne Build-Schritt. Offline-fähig über `sw.js`.
Bei Änderungen in `sw.js` die `VERSION` erhöhen, damit Handys die neuen Dateien laden.

Veröffentlicht wird der Branch `gh-pages` über GitHub Pages. Nach Änderungen auf `main` auch dorthin pushen:
`git push origin main main:gh-pages`

Lokal starten: `python3 -m http.server` im Ordner und http://localhost:8000 öffnen.
