# Gegenprüfung Startpaket (`025db4a0`, im Stand `b3ce3e2c`)

23.12.2026, lokal, Chromium, Platzhalter-Server. Unabhängig von der bauenden Sitzung; nichts am Code geändert.

| Frage | Ergebnis |
|---|---|
| 1. Validierung mit zod ohne JSON-Schema unverändert? | **Ja** |
| 2. Verändert jemand geteilte Referenzobjekte? | **Ja, eine Stelle** (`augmentContent`), folgenlos. Sonst nein, soweit die Prüffälle reichen |
| 3. Archiv offline, bei Abbruch, nach Fassungswechsel, im Service Worker? | **Ja** |
| 4. Startmenge und Startzeit kleiner? | Menge **ja, wenig**; Zeit **nein** (nicht messbar) |

## 1. Validierung

Schema und Planimport zweimal gebaut, ohne und mit `zodOhneJsonSchema`, gleiche Eingaben, Ergebnis und Fehlerliste
verglichen (`scripts/cloud/startpaket/vergleich.mjs`, `plan.mjs`): 299 Bestände aus den Prüffällen samt Verfälschungen
und jeder Fassungsnummer, 5372 Fälle (4419 mit Prüffehlern, Migration von 51 Ausgangsfassungen): **0 Abweichungen**.
Planimport 1040 Fälle: 0 Abweichungen (alle endeten in einer Ablehnung, der annehmende Weg ist so nicht belegt; er
läuft in den Prüffällen gegen den Bau). Im Quelltext von zod ersetzt der Baustein nur Aufrufe der JSON-Schema-Ausgabe;
`aggregateChecks` bleibt.

## 2. Geteilte Objekte

Alle Referenzobjekte im Bau und in den Prüffällen tief eingefroren; 241 Prüfdateien: 3562 bestanden, 21 nicht.

- 6 Fälle `i18n`: `src/i18n/contentRegistry.ts` (`augmentContent`) **schreibt** die Übersetzung in `{de,en}`-Objekte,
  auch in geteilte. Folgenlos: Der Schlüssel ist der englische Text, gleiche Objekte bekommen dasselbe. Wer die
  Objekte später einfriert, bricht alle übrigen Sprachen.
- 13 Fälle: die Prüfhilfen selbst ändern Referenzen (`referenceFixture.ts`, `mathematik-a`, `referenzmodell`).
- 2 Fälle: auch ohne Einfrieren rot (unten).

Zweiter Lauf, nur neue Sprachschlüssel erlaubt, Prüfhilfe kopiert statt ändert, Sprach- und betroffene Dateien:
335 bestanden, 2 rot (beide: die Prüfung selbst hängt an das Archiv an). Keine weitere Änderung durch die App.
Grenze: belegt ist nur, was die Prüffälle durchlaufen.

## 3. Archiv bei Bedarf

`tests/pruefung-startpaket.spec.ts`, 4 bestanden: ein Teil (`meaning-*.js`), nicht im Startpaket, alle Teile im
Vorab-Speicher; offline nach dem ersten Laden kommt die frühere Einordnung aus dem Service Worker; scheitert das
Nachladen dauerhaft, Fehleransicht ohne Ladeschleife, Bestand unverändert, danach geht es; Startseite und Messen
hängen nicht daran. Fassungswechsel unter offener App (Bau `025db4a0` gegen `b3ce3e2c` getauscht), mit und ohne
Service Worker: Ergebnis erscheint. Nicht geprüft: erster Besuch, offline, bevor der Service Worker fertig ist.

## 4. Grösse und Zeit

| Stand | Startpaket roh | gzip | brotli |
|---|---|---|---|
| `8fa8dd39` (davor) | 1 510 146 | 457 941 | 377 700 |
| `025db4a0` | 1 490 036 | 456 508 | 376 821 |
| `b3ce3e2c` | 1 496 276 | 457 834 | 377 967 |

`025db4a0` spart 20,1 KB roh (−1,3 %), über die Leitung 0,9 bis 1,4 KB (−0,2 bis −0,3 %). Startzeit, je 20 Läufe,
Prozessor vierfach gebremst, ohne Service Worker, Median: `DOMContentLoaded` 363 → 357 ms, erstes Element
902 → 895 ms, Streuung 315 bis 475 ms: **kein messbarer Unterschied**. Vor `025db4a0` lag das Archiv noch im
Startpaket, obwohl `0f296bbb` es herausnehmen sollte; jetzt nicht mehr.

## Nebenbefund (nicht vom Startpaket)

In `b3ce3e2c` wiederholbar rot: `runsDashboard.spec.ts:217` (Wochenvergleich «Schnitt») und
`zielausblick.spec.ts:179` (`development-retest` fehlt). Beide Fälle gibt es in `025db4a0` nicht; Ursache nicht untersucht.
