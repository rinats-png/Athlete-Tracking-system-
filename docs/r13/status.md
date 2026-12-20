# R13 – Status

Stand: 20.12.2026. Auftrag `auftrag.md`, Nachtrag `nachtrag-werkzeuge.md`. Stufen 0–6 laut R13.17.

| Paket | Inhalt | Stand |
|---|---|---|
| R13-D | Datenbeschaffung, Lizenzen, Download-Werkzeuge, Register | **fertig** — 13 Datensätze unter kydon-daten (A–G, K, M–Q, SHA-Lauf 0 Fehler), Lizenzregister, kiBildpruefung je Quelle, Testgruppensperre vor dem Öffnen (Vorfall §5a bereinigt), Klon-Hilfe ohne LFS/Gewichte/Videos. Nicht geladen: H, I (Lizenz leer), J (503), L (Zustimmung nötig), NC-Quellen |
| R13-P | Ausgangsbasis, Pipeline-Gerüst, Benchmark-Laufzeit mit echtem KYDON-Code, MyDeadlift | **fertig** — Pipeline mit echtem App-Code (Benchmark-Seite, nicht im Produktionsbau), alle 131 Entwicklungsvideos: deadlift genau 1 = 103/131 (78,6 %), 0 = 27, 2 = 1; Ursachen hipDominant 16, occluded 10; je Person 12,5–100 %; Erkennung 72–135 ms je Bild. Konstante «1» träfe hier 100 % (nicht trennscharf). Doku `bewegungserkennung.md`, `performance.md`, `datenpipeline.md` |
| R13-R | Erweiterte Recherche, Such-Abstraktion über offizielle APIs, Open-Source-Prüfung | fertig, zusammengeführt: 10 Schnittstellen, 62 Abfragen in 8 Sprachen, ≈ 1 400 Kandidaten, 45 am Original geprüft, 30 bewertet (`recherche.md`, `werkzeuge.md`) |
| R13-W | aria2, Python-Werkzeuge, FiftyOne-Prüfung, DVC, `motion:all`, WSL2-Startskripte | **fertig** — FiftyOne als Explorer für Einzelaufnahmen (≈0,9 GB RAM), eigenes Dashboard `npm run motion:dashboard`, DVC-Stufen (bis zu den Befehlen von R13-P/D als Platzhalter), `motion:all`, `scripts/r13/setup-wsl2.sh` + `run-all.sh` (WSL2-Lauf selbst ungeprüft). Firecrawl weggelassen (Konto nötig), Ersatz Crawl4AI. Doku: `werkzeuge-installiert.md`, `fiftyone.md`, `lokaler-gesamtlauf.md` |
| R13-V | Videowerkzeuge, adaptive Extraktion, Annotationsformat mit Herkunft, blinde Bildpakete, Fehleranalyse, Prüfliste | **fertig** — bildgenaue Videowerkzeuge (`video/vw.mjs`), Stufen A–D, Annotationsschema mit Herkunftsschutz (131 Original-, 29 KYDON-Annotationen), blinde Pakete nur bei zulässigem Datensatz und Ort (MyDeadlift: keine), Fehleranalyse (Stand 33/131: deadlift 2× knapp an Grenze kneeHipRatio 0,86 > 0,85; hip_hinge 28× Startphase), Prüfliste 30 Fälle automatisch erklärt, nicht menschlich geprüft. Doku: `videowerkzeuge.md`, `annotation.md`, `fehleranalyse.md`, `pruefliste-mensch.md` |
| R13-X1 | Alternative Posen (rtmlib, lokal) und optischer Fluss als Vergleichswege | **fertig** — RTMPose-m und optischer Fluss an 131 Entwicklungsvideos; genau 1 Wdh.: MediaPipe 81 % (91 Videos), RTMPose 81 %/92 % (Schwelle 0,3), Fluss 100 % mit Negativkontrollen 44/44; Nullzählungen meist Regel `hipDominant`; Winkel RTMPose−MediaPipe MAE Hüfte 8,8°, Knie 13,5° (S03 stark abweichend). Doku `vergleichsverfahren.md` |
| R13-X2 | Neuronaler Zähler, DTW, Vergleich A–E, Konfidenz, MyDeadlift-Gesamtbericht | fertig (384aa4d) |
| R13-L | Abstrahierte Bewegungsdarstellung, Restrisiko-Analyse, lokale VLM-Studie, Lenovo-Skripte | **fertig** — Renderer nur aus Punktdaten (12/12 Prüffälle, Winkel exakt erhalten), Restrisiko: Personenzuordnung aus Winkelverläufen 0,86–0,89 bei 5 Personen (Zufall 0,20), nach Normalisierung der Proportionen 0,38 → abstrahiert ≠ anonymisiert; VLM-Lizenzübersicht, Lenovo-Skripte `vlm-setup-wsl2.sh`/`vlm-run.sh`; kein Modell lief hier. Doku: `abstraktion.md`, `lokale-vlm.md` |
| Blindprüfung | visuelle Gegenprüfung in getrennten Agentenkontexten (Koordinator), sobald R13-V Pakete liefert | MyDeadlift gesperrt (Betreiber); nur für Datensätze mit `kiBildpruefung: zulaessig`, sonst lokal auf dem Lenovo |
| R13-A | Annotation, Datentrennung | wartet auf erste Importe |
| R13-M | Reale Matrix, Multi-View, hybride Erkennung, Verbesserungsschleife | **Matrix fertig (Stufe 4, ohne Zählreferenz)** — Multi-View A: 153 Videos, 8 Personen (Test 3 Personen/59 Videos einmal nach Einfrieren), alle 24 Regeln je Video mit echtem App-Code; 67 widersprüchliche Duplikate ausgeschlossen. Test: fremde Paare mit Zählung 35/162, Negativkontrollen zählen in 9/17 Videos, eigene Regel zählt 16/18, Schulterdrücken/Trizeps → `lat_pulldown` 5/7 bzw. 5/8; synthetische Verwechslungen 6/6 bestätigt, 19 nur real. Perspektive seitlich/frontal 81–97 %, diagonal instabil. `motion:compare`, Doku `verwechslungsmatrix-real.md`. Offen: hybride Erkennung, Verbesserungsschleife, Fluss-Hilfszählung |
| R13-B | Referenzvergleich, Statistik, Lauf/Sprung/Hantel | **Stufe 5 (nur nachgelagerte Logik, keine Videos)** — Kniebeugen bis Ermüdung (Zenodo 23979972, 11 Personen, Test S01/S06/S08 einmal nach Einfrieren): Zählung innen F1 1,00 (Test), Tiefpunkt MAE 51 ms, ROM +6°; Schwäche `kneeAndHip` bei aufrechten Goblet-Kniebeugen (Entwicklung R 0,84). Drop Jump (Zenodo 25172972) gegen Kraftmessplatte: Kontaktzeit MAE 9 ms, Flugzeit bei Rauschen stets zurückgehalten, Grenzfall genau 100 Bilder/s. Doku `ermuedung-kniebeuge.md`, `referenzqualitaet.md`; ARKit/Vicon, FreeMoCap offen |
| R13-S | Störungen, Dashboard, Performance | wartet auf R13-P und R13-W |
| R13-Q | Unabhängige Prüfung, Endbenchmarks, volle Suite, Abschlussbericht | zuletzt |

Noch keine realen Daten verarbeitet; Zahlen folgen erst aus Messungen.

## Erste reale Ergebnisse (Zwischenstand, noch nicht zusammengeführt)
- MyDeadlift: 191 Videos geladen, Prüfsummen bestätigt. Gruppen nach Personen: 131 Entwicklung (S01, S02, S03, S05, S06),
  60 Test (S04, S07), gesperrt. Tatsächliches Format 480×848 hochkant, 30 fps, ≈ 4 s (Eintrag nennt 1920×1080).
- Erster vollständiger Ablauf (echtes Modell lite/CPU, produktiver Weg `detectPose` → `appLandmarks` → `stepCounter`):
  3 Entwicklungsvideos, Regel `deadlift` 3/3 genau 1 Wiederholung; `hip_hinge` 0/3 (Regel erwartet Beginn im Stand).
  Hüftwinkel gegen Datensatz-CSV (selbst MediaPipe, keine Referenz): Bias +2…+3°, MAE 4–7°. ≈ 36–50 ms je Erkennung.
  Stufe 4 (real, Entwicklungsdaten, n = 3) – keine Verallgemeinerung. Restliche 128 Entwicklungsvideos laufen.

## R13.20 (gestartet 20.12.)

Auftrag: [auftrag-r13-20.md](auftrag-r13-20.md).

| Paket | Inhalt | Stand |
|---|---|---|
| R13.20-K | Gepaarte Fehleranalyse MediaPipe/RTMPose, Seitenauswahl, adaptive Grenzwerte, Fehlzählschutz, LOSO | fertig: Vier-Felder MediaPipe×RTMPose 99/4/21/7 (Fehler bei S03, S06); 27. Nullzählung geklärt (26 Videos + 1 ohne geschlossenen Zyklus); belegt übernehmbar nur Teilwiederholungsschutz `romRel` 0,5; Seitenvarianten und Grenzwertlockerungen nicht belegt; «2 aus 3» für Kreuzheben Kandidat nach R13-Q (`docs/r13/r13-20-erkennung.md`) |
| R13.22-T | Teilwiederholungsschutz `romRel` 0,5 im Produktcode (`admitRep`), Grund `partialRep`, 8 Sprachen, Prüfmodus-Anzeige, Version 1.2.0, Wirkung je Übung | fertig, Details [r13-22-teilwiederholung.md](r13-22-teilwiederholung.md); Gegenprobe V-Satz: kein Verlust richtig erkannter Wiederholungen, real veränderte Teilwdh −7 |
| R13.20-V | Gemeinsamer Prüfsatz Mehrfachsätze und Negativbeispiele, Kennzahlen je Ereignis, Basislauf aktuell und vor R12.19 | fertig: 2 297 Fälle (real 98 Sätze/311 Negative); real exakt 0,663, F1 0,940, Fehlzählung Negative 10,6 %; vor R12.19 gleich (0,673 / 0,941 / 11,3 %) — R12.19 auf realen Daten ohne messbare Änderung (`docs/r13/r13-20-mehrfach.md`) |
| R13.20-H | Modellvergleich mit Rechteprüfung, hybride Architekturen A–F, Lenovo-Skripte | fertig ([r13-20-modelle.md](r13-20-modelle.md)) |
| R13.20-D | Dashboard: Vergleich aller Verfahren | fertig: Reiter «Vergleich aller Verfahren», 4 915 gekennzeichnete Zahlen, Zielerreichung: kein Ziel erreicht (`docs/r13/r13-20-dashboard.md`); H erscheint automatisch |
| R13.21-C | Unabhängige Ablation: Anteil der Konfidenzverarbeitung an RTMPose 106 → 120 (Kreuztausch Positionen × Sichtbarkeit, Schwellenkurve, LOSO, Gegenprobe Negative) | fertig: 106 → 120 vollständig Konfidenzverarbeitung (Positionen identisch); wirksam nur die 0,5-Punktgrenze bei S03 (2 → 16/16, übrige Personen unverändert); jede Schwelle 0,05–0,35 und «Konfidenz ignorieren» gleich; videoweise p = 0,001, über Personen nicht gesichert, LOSO-Wahl 106/131; Fehlzählung fremde Regeln 2/1 179 (MediaPipe 23). Abweichung: Zählläufe ohne Rechensperre, mit nice (`docs/r13/r13-21-konfidenz.md`) |
| R13.21-R | Rechte ViTPose+ Small, LiteHRNet, MoveNet u. a. (Code, Gewichte, Trainingsdaten, kommerziell, lokal/Browser); kommerzielle SDKs und Alternativen | fertig: MoveNet, MediaPipe kommerziell ja (Apache 2.0); LiteHRNet-COCO ungeklärt, sauberster neuer Kandidat (nur Qualcomm-ONNX); ViTPose+ nein (COCO-WholeBody, MPII nicht kommerziell); RTMPose Body7 durch MPII belastet (`docs/r13/r13-21-modellrechte.md`, `r13-21-sdks.md`) |

Rechenlast: Posenläufe nur über `flock /home/user/kydon-daten/_rechenlauf.lock`.

- R13-B2 zusammengeführt (20.12.): ARKit/Vicon (N) und FreeMoCap/Qualisys (P), Testgruppen je einmal ausgewertet (`docs/r13/arkit-vicon.md`, `docs/r13/freemocap-qualisys.md`). Kein Einzelhandy-Video gegen Marker vorhanden; Vorschläge an die Fachlogik (estimateView, armsStraight, cadence95, Laufen unter back_squat/lunge) in `docs/offen.md`.

- R13-X2 zusammengeführt (20.12.): Vergleich A–E auf 131 MyDeadlift-Entwicklungsvideos (`docs/r13/mydeadlift-vergleich.md`, `docs/r13/klassifikationsverfahren.md`). Real exakt: A 0,79, C (TCN, eigen trainiert) 0,98–0,99, DTW-Bibliothek 0,95, E 0,97; konstante «1» 1,00 — kein Verfahren schlägt die Grundlinie auf Einzelvideos. Synthetisch trainiert überträgt sich nicht (0,27 real). pose-rep-counter-Gewichte nicht verwendet (ohne Lizenz, RepCount-A nur Forschung). Kein neuronales Modell ins Produkt ohne reale Kreuzheben-Mehrfachsätze.

## R13.22 (gestartet 20.12., Basis ae669ea)

| Paket | Inhalt | Stand |
|---|---|---|
| R13.22-S | Scheinwiederholungen durch Seitenwechsel/falsche Gelenkpunkte, Negativsatz, Lösungsvarianten, beste in den Produktcode (höchste Priorität) | fertig (zusammengeführt): Zyklus-Ruhe (`cycleStability.ts`), Scheinzählungen bei Seitenflackern: Keim +5000 133 → 33, Keim +8000 122 → 34 (synthetisch); Rest 33–34 glatte Wanderungen ungelöst; Wirkung nicht an echten Posenvideos geprüft (`docs/r13/r13-22-scheinwiederholungen.md`) |
| R13.22-T | Teilwiederholungsschutz `romRel` 0,5 in den Produktcode, vier Klassen, Oberfläche, 8 Sprachen, Tests | läuft |
| R13.22-N | Ursachenmatrix der 10,6 % Fehlzählungen, zweistufige Erkennung gegen direkte Zählung, Ziele < 5/2/1 % (höchste Priorität) | fertig (zusammengeführt): zwei Bewegungen erzeugen alle realen Fehlzählungen (Beinheben 21, Seitausfallschritt 12); Stufe 1 `fuss2` 10,6 % → 3,9 % (nicht nachweisbar < 5 %), 0 Verlust auf M/F/S und MyDeadlift; Produktübernahme erst nach R13-Q und Entscheidung (`docs/r13/r13-22-fehlzaehlungen.md`) |
| R13.22-P | Pixel 10 Pro XL: Prüfweg A über USB, Skripte, Protokollierung, Export, Anleitung | fertig (zusammengeführt): `scripts/pixel/pixel-messung.sh`, Anleitung `docs/r13/pixel-pruefung.md`; nie an einem echten Pixel gelaufen |
| R13.20-H | + Punkt 4 und 5 aus R13.22 (MoveNet, Flusshybride, Modelladapter) | fertig; heavy und Vollauf auf dem Lenovo offen |
| R13.22-D | Dashboard-Erweiterungen (Punkt 8) | wartet auf S, T, N |

## R13.23 (20.12.)

- fuss2: bedingte Übernahme nach R13-Q; Diff-Skizze §8 verknüpft die Bedingungen falsch (ODER statt UND), vor Übernahme korrigieren (`docs/r13/auftrag-r13-20.md`, R13.23).
- Laufzeiten freigegeben: TensorFlow.js und ONNX Runtime Web (Auflagen siehe Auftrag). MoveNet nur bei geklärter Lizenz; RTMPose und LiteHRNet ausgeschlossen.
