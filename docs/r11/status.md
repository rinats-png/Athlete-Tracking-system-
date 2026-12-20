# R11 – Status

Zweig `kydon-redesign`, Ausgangsstand `077b5a8` (R10). Kein Merge, kein Deployment, keine Servermigration.
Bildbudget R11: höchstens 30 Credits. Fortschritt wird nur aus Funktionsmatrix und Abnahmekriterien
berechnet, nicht geschätzt.

| Paket | Inhalt | Stand | Bericht |
|---|---|---|---|
| R11.0 | Funktionsinventur, Matrix | fertig (Lücken in Arbeit) | `funktionsmatrix.{json,md}` |
| R11.1 | Bilder Pendlay, Copenhagen, Einbeiniger Hop (≤ 30 Credits) | fertig, 8 Credits | `bildabnahme.md` |
| R11.2 | Fachprüfung 128 Übungen, EX_STR_ACC_033 | läuft | `uebungskatalog-pruefung.md` |
| R11.3 | Unabhängige Bildprüfung A–D, Abnahmeansicht | fertig; nach Nachbesserung A 92 · B 36 · C 0 · D 0 (16 von 30 Credits) | `bildabnahme.md` |
| R11.4 | Sportwissenschaftliche Validierung | läuft | `sportwissenschaft.md` |
| R11.5 | Langzeitsimulation 20 Profile, 6/12 Monate | läuft | `langzeitsimulation.md` |
| R11.6 | Offline und Datenintegrität | läuft | `datenintegritaet.md` |
| R11.7 | Performance und Skalierung | läuft | `performance.md` |
| R11.8 | UX/UI alle Breiten, 8 Sprachen | läuft (Abtastung) | `ux-ui.md` |
| R11.9 | Kamera, Sensoren, Bewegungsanalyse | läuft | `bewegungsanalyse.md`, `echtgeraete-pruefplan.md` |
| R11.10 | Sicherheit und Datenschutz | läuft | `sicherheit.md` |
| R11.11 | Freemium und Monetarisierung | läuft | `monetarisierung.md` |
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
