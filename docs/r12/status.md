# R12 – Status

Zweig `kydon-redesign`. Auftrag: technische Produktfertigstellung, Bewegungsanalyse und Leistungsdiagnostik.
Betreiberentscheidungen A1–A18 zurückgestellt. Kein Merge, kein Deployment, keine Servermigration,
keine Bildcredits, kein Supabase-Schreibzugriff.

Entwicklungsstufen Kamera/Analyse: 0 Konzept · 1 Algorithmus vorbereitet · 2 Implementiert ·
3 Synthetisch geprüft · 4 Reale Aufnahmen · 5 Referenzmessung · 6 Echtgerät unter Zielbedingungen.

| Paket | Inhalt | Welle | Stand | Bericht |
|---|---|---|---|---|
| R12.0 | Abschluss R11, Prüfkonfiguration, Breitenprüfung | 0 | in Arbeit | `status.md` |
| R12.1a | Funktionen Zustand 0–3 | 1 | gestartet | `funktionsmatrix.md` |
| R12.1b | Nutzerabläufe für 62 Funktionen in Zustand 4 | 1 | gestartet | `funktionsmatrix.md` |
| R12.2 | Übungsspezifische Bewegungsmodelle | 1 | gestartet | `bewegungsmodelle.md` |
| R12.3 | Negativprüfung, Verwechslungsmatrix | 1 | gestartet | `verwechslungsmatrix.json`, `validierung.md` |
| R12.4 | Skelett- und Gelenkerkennung | 1 | gestartet | `kamera-architektur.md` |
| R12.5 + R12.17 | Kameramodus, Echtgeräte-Prüfmodus | 1 | gestartet | `kamera-architektur.md`, `echtgeraete-pruefmodus.md` |
| R12.6 + R12.7 | Biomechanik, Kalibrierung | 2 | wartet auf R12.2/R12.4 | `biomechanik.md`, `kalibrierung.md` |
| R12.8 | Technikfeedback | 2 | wartet auf R12.2/R12.4 | `technikfeedback.md` |
| R12.9 | Bewegungsdaten | 2 | wartet auf R12.2 | `bewegungsdaten.md` |
| R12.10 | Laufanalyse | 1 | gestartet | `laufanalyse.md` |
| R12.11 | Hantelanalyse, VBT | 1 | gestartet | `hantelanalyse.md` |
| R12.12 | Sprungdiagnostik | 1 | gestartet | `sprungdiagnostik.md` |
| R12.13 + R12.14 | Technologien, Referenzdatensätze | 1 | gestartet | `technologievergleich.md`, `referenzdatensaetze.md` |
| R12.15 | Sportwissenschaft, Abnahmemappe | 1 | gestartet | `sportwissenschaft.md` |
| R12.16 | Leistung, Speicherlecks | 3 | wartet | `performance.md` |
| R12.18 | Unabhängige Abschlussprüfung | 3 | wartet | `abschlussbericht.md` |

## Verlauf
- R12.0: Prüfkonfiguration vereinheitlicht (`KYDON_DIST`, `KYDON_PORT`, `KYDON_NO_SERVER`, `scripts/pruefbau.sh`);
  der Service-Worker-Prüffall liest den geprüften Bau statt eines liegengebliebenen `dist`.
- R11 abgeschlossen (0f588f4): Volllauf 6 869 / 6 912 bestanden. Die 3 Fehlschläge kamen vom Service-Worker-Prüfaufbau,
  die Ursache ist behoben. 40 Fälle sind bedingt übersprungen, alle schon vor R11.
- R12.0 Breitenprüfung: Die 82 Meldungen waren Fehlalarme. Die Abtastung maß bei `<label for>` nur das Label, nicht das
  44 px hohe Feld; das ist korrigiert. Echte Befunde: Quellenlinks in Fuel waren 14 px hoch, jetzt ≥ 24 px, mit Prüffall.
- R12.0 Querformat: Die Vollbild-Bühnen sind quer bewusst ein Blickmodus («nur Phase und Zahl»). Die 5 Abläufe prüfen
  quer jetzt, dass die Bedienelemente ausgeblendet sind, und bedienen dann hochkant (`querBlickDannHochkant`).
  Quer fehlen weiterhin: Pause ±15 s, Gewicht/Wdh verstellen, Satzkarte, Runde überspringen, Pace/Strecke wechseln,
  Beenden (Halten), Puls. Das bleibt Entscheidung A18.

