# UHR-1: Trainingsuhr erscheint nach dem Laden nicht

23. Dezember 2026. Technische Untersuchung einer KI, keine Abnahme. Stand: `cloud/basis-12` samt `107cd17b`, Bau mit `VITE_PLAN_ADVICE=preview`, Chromium.

## Ergebnis

**Die Ursache des ursprünglichen Ausfalls ist nicht belegt.** Mit unverändertem Bau liess er sich nicht nachstellen. Nachgestellt ist ein Weg zum selben Bild: fehlt beim Laden das Einstiegsskript, bleibt die Seite dauerhaft leer.

## Läufe

| Lauf | Aufbau | Ergebnis |
|---|---|---|
| 1 | unveränderter Bau, 480 Aufrufe der Uhr, 6 Arbeiter und 3 Rechenschleifen auf 4 Kernen | Startknopf jedes Mal da |
| 2 | Fassung alle 12 s ausgetauscht, `vite preview` | Prüfserver stürzt ab; sagt nichts über die App |
| 3 | dasselbe mit eigenem Dateiserver (fehlende Datei ergibt `index.html`) | 9 leere Seiten und 11 abgebrochene Einstiege; im Protokoll «Failed to load module script … MIME type text/html» |
| 4 | ohne Last, Einstiegsskript gezielt durch `index.html` ersetzt, Service Worker gesperrt | Seite leer, ein einziger Ladevorgang, keine Meldung, kein neuer Versuch |

Lauf 3 tauschte die Dateien nicht in einem Zug. Ein Teil seiner Ausfälle kann daran liegen; belastbar ist Lauf 4.

## Was daraus folgt

- **Prüfläufe:** Wird während eines Laufs in den ausgelieferten Ordner neu gebaut, entsteht genau dieses Bild. Ob das beim ursprünglichen Lauf geschah, ist nicht belegt. Beim nächsten Auftreten: Zeitstempel des Bauordners gegen die Laufzeit halten.
- **App:** `main.tsx` zeichnet erst, wenn das Einstiegsskript geladen ist. Die Fehleransicht mit einmaligem Neuladen (`RouteError`) greift deshalb nicht. Ohne Service Worker (erster Besuch) kann eine Auslieferung zwischen `index.html` und Skript eine leere Seite hinterlassen; gezeigt ist das Verhalten, nicht die Häufigkeit.

## Vorschlag (nicht gebaut)

Ein kleines Skript als eigene Datei, das beim Ladefehler des Einstiegs einmal neu lädt und danach einen Satz zeigt. Inline geht es wegen der Inhaltsrichtlinie voraussichtlich nicht. Eigener Auftrag, weil es den Start jeder Seite betrifft.

## Nicht geprüft

Echte Geräte, Safari und Firefox, Fassungswechsel mit aktivem Service Worker.
