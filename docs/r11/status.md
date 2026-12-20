# R11 – Status

Zweig `kydon-redesign`, Ausgangsstand `077b5a8` (R10). Kein Merge, kein Deployment, keine Servermigration.
Bildbudget R11: höchstens 30 Credits. Fortschritt wird nur aus Funktionsmatrix und Abnahmekriterien
berechnet, nicht geschätzt.

| Paket | Inhalt | Stand | Bericht |
|---|---|---|---|
| R11.0 | Funktionsinventur, Matrix | fertig (Lücken in Arbeit) | `funktionsmatrix.{json,md}` |
| R11.1 | Bilder Pendlay, Copenhagen, Einbeiniger Hop (≤ 30 Credits) | fertig, 8 Credits | `bildabnahme.md` |
| R11.2 | Fachprüfung 128 Übungen, EX_STR_ACC_033 | fertig: 54 Korrekturen (Entwurf), 033 = Beinbeuger stehend am Kabel | `uebungskatalog-pruefung.md` |
| R11.3 | Unabhängige Bildprüfung A–D, Abnahmeansicht | fertig; nach Nachbesserung A 92 · B 36 · C 0 · D 0 (16 von 30 Credits) | `bildabnahme.md` |
| R11.4 | Sportwissenschaftliche Validierung | fertig: 68 Formeln (A 30 · B 18 · C 20), Shuttle-Run kritisch behoben | `sportwissenschaft.md` |
| R11.5 | Langzeitsimulation 20 Profile, 6/12 Monate | fertig: 24 Profile; UTC-Tag offen (hoch) | `langzeitsimulation.md` |
| R11.6 | Offline und Datenintegrität | fertig: 2 hoch, 5 mittel, 4 gering behoben; Sperre Abgleich ↔ zwei Tabs offen | `datenintegritaet.md` |
| R11.7 | Performance und Skalierung | läuft | `performance.md` |
| R11.8 | UX/UI alle Breiten, 8 Sprachen | läuft (Abtastung) | `ux-ui.md` |
| R11.9 | Kamera, Sensoren, Bewegungsanalyse | fertig: B1–B6 behoben, Echtgeräteplan | `bewegungsanalyse.md`, `echtgeraete-pruefplan.md` |
| R11.10 | Sicherheit und Datenschutz | fertig: 2 hoch behoben, S-08 und S-10 nachgezogen; npm audit offen (Freigabe) | `sicherheit.md` |
| R11.11 | Freemium und Monetarisierung | fertig: Schranken- und Abo-Lücken als Betreiberentscheidung | `monetarisierung.md` |
| R11.12 | Wettbewerbsvergleich | fertig | `wettbewerbsvergleich.md` |
| R11.13 | Unabhängige Abschlussprüfung, volle Suite | wartet | `abschlussbericht.md` |

## Verlauf
- 20.12.: Start R11, Stand geprüft (keine Zwischenänderungen seit `077b5a8`).
- R11.1 fertig (5ef4481): 128/128 Übungen bebildert, 8 von 30 Credits.
- R11.12 fertig: Wettbewerbsvergleich.
- R11.0 fertig: 190 Funktionen; Zustand 0: 6 · 1: 1 · 2: 3 · 3: 2 · 4: 79 · 5: 99 · 6: 0 (kein Echtgerätebeleg).
  Wichtigste Lücken: feste 5-%-Schwelle statt Messfehler (Regel 7), Passwort-Neusetzen fehlt,
  Preiszeilen nur Deutsch (Regel 10).
- R11.3 fertig: A 92 · B 30 · C 5 · D 1 (Bird Dog mit drei Armen, vom Koordinator am Original bestätigt).
  Neuaufnahme der 6 C/D-Motive aus dem Restbudget (22 Credits) mit Posen-Skizzen (`skizzen/skizze2.py`).
- R11.3-Nachbesserung: 6 Motive ersetzt (Bird Dog, Beinpresse, Open Book, Sprunggelenk, SkiErg, Bergsprints),
  8 Credits, `CUTOUT_VERSION` r11. Trainerfreigabe bleibt offen.
- R11.10/11 zusammengeführt: Abo endet beim Kontolöschen (Edge Function, nicht ausgerollt), Passwort neu setzen,
  Gerätespeicher kann Schranken nicht mehr abschalten, Abmelden räumt Stufe, 7 Tage Offline-Frist, Preiszeilen i18n.
- R11.4 zusammengeführt. Hinweis: Das Paket lief versehentlich auf dem Altstand `fcb5f5c`. Alle Befunde wurden am
  aktuellen Stand nachgeprüft (Nachtrag in `sportwissenschaft.md`), 169 Prüffälle grün.
- R11.8: Überlauf im Tagebuch bei 320 px und zu kleine Link-Trefferflächen behoben. Abtastung: 792 Ansichten.
- R11.9 zusammengeführt: 97 Prüffälle grün.
- R11.5 und R11.2 zusammengeführt.
- R11.10 S-08 (Cron-Geheimnis in konstanter Zeit) und S-10 (Importgrenze 25 MB) behoben.
- R11.6 zusammengeführt: zwei Tabs verlieren keine Einträge mehr, verlorene Abgleichsantwort erzeugt keinen
  Scheinkonflikt, neue App-Fassung lädt nicht mitten in der Eingabe, doppeltes Speichern im Testlauf abgefangen.
  Offen (mittel): Abgleich und zweiter Tab sind nicht gegeneinander gesperrt (`navigator.locks`).
