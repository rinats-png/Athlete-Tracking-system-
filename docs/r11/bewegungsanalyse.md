# R11.9 Kamera, Sensoren, Bewegungsanalyse

Stand 20.12.2026, geprüft auf `kydon-redesign` ab 8e883e3 (R11-Start).
Grundlage: Quellcode, `docs/kamera-zaehler.md`, `docs/laufanalyse-app.md`,
`docs/hantelweg-app.md`, `bewegungsanalyse/README.md`, Prüffälle. Geprüft
wurde mit künstlichen Daten (Körperpunkte bzw. Winkelreihen mit bekannten
Winkeln, Wiederholungen und Tempo, Rauschen, Aussetzern, verdeckten Gelenken,
schwankenden Bildabständen). **Echte Aufnahmen mit Lizenz liegen im Repo
nicht vor** (`public/testbilder/` enthält Standbilder, keine Bewegungs-
videos); jede Genauigkeitsaussage unten ist deshalb eine Untergrenze aus
künstlicher Prüfung, keine Validierung.

Kernfrage des Auftrags: *Verzichtet die App bei unzureichender
Erkennungsqualität auf eine Bewertung, und suggerieren Messwerte keine
höhere Genauigkeit als nachgewiesen?* Antwort nach R11.9: **überwiegend ja**;
vier Verstöße wurden behoben (B1–B4), zwei Lücken bleiben dokumentiert
(O1, O2).

## 1. Stand je Funktion

| Funktion | Stand | Erreichbar | Prüffälle | Genauigkeitsnachweis |
|---|---|---|---|---|
| Kamera-Wiederholungszähler (20 Regeln + 4 Muster) | implementiert, Zahl ist **Vorschlag** (±1, «Satz fertig») | Satz-Log (`SetLogger`), `/plan/kamera` | `tests/cameraCounter.spec.ts` 45 rein (davon 7 neu), `tests/workout.spec.ts` 2 Oberfläche (ohne Kamera), `tests/cameraFake.spec.ts` 1 mit künstlicher Kamera (neu: Abbruch der Spur) | **nein** — nur künstlich; keine Videozählung, kein Abgleich mit Menschen |
| Tempo je Wiederholung (Grad/s, relativ) und Tempoverlust im Satz | implementiert, «Schätzung»; Tempoverlust **seit R11.9 nur gegen Fehlerband** | im Zähler | s. o. (3 neue Fälle zum Band) | nein; Band = künstliche Untergrenze |
| Positionsmerkmale (Hüfte unter Knie, Nase über Händen, Hände über Kopf, Füße vom Boden) | implementiert, Messwert «x von n», kein Urteil | im Zähler | 4 | nein |
| Technikurteil IPF-Kniebeugetiefe | **experimentell, nur Vorschau** («Regel ungeprüft · Vorschau»), seit R11.9 nur nach erfüllter Aufstellhilfe | im Zähler (Vorschaubau) | 2 | nein; Quelle genannt, PDF nicht gelesen |
| Aufstellhilfe (Körper im Bild, Ansicht, Licht, Telefon still) | implementiert | im Zähler | 3 | Schwellen gesetzt, nicht vermessen |
| Laufanalyse aus Video (Schrittfrequenz, Kontaktzeit, Fußaufsatz, Schrittlänge) | implementiert, **nicht validiert** (seit R11.9 auch im Ergebnis so gekennzeichnet) | `/training/laufanalyse` (Trainingslog, Läufe) | `tests/gait.spec.ts` 20 rein (1 neu), 2 Oberfläche; 1 Prüfstand-Export (bedingt) | nein; Band aus künstlichem Läufer, Abgleich mit `lauf.py` < 1 µs (Rechnung, nicht Wahrheit) |
| Hantelweg (Bahn, Wdh, relatives Tempo, Tempoverlust) | implementiert, relativ immer, **m/s, cm nur Vorschau** («ungeprüft», ±) | `/plan/hantelweg`, Übungsdetail | `tests/barPath.spec.ts` 14 (rein + Browser mit aufgenommenem WebM) | nein; künstliche Scheiben, **kein Linearwegaufnehmer** |
| Zusammenfassungen speichern (Lauf, Hantel) | implementiert (Schema 48), `unvalidated: true`, kein Vergleich | in beiden Bildschirmen | in gait/barPath | — |
| Schlagzähler per Mikrofon | **experimentell, nur Vorschau**, «Schätzung» | Rundenuhr (Vorschaubau) | `domain/punchCounter.ts` ohne eigenen Fall in diesem Paket geprüft | nein |
| Live-Puls Brustgurt (Web Bluetooth, 0x180D/0x2A37) | implementiert; **nicht in Safari/iOS** (wird gesagt) | Session Player, HRV-Messung | vorhanden (nicht Teil dieses Pakets) | Gerät = Messgerät des Herstellers |
| GPS-Lauf (Strecke, Zeit, Runden) | implementiert, nur solange App offen | `RunScreen` | vorhanden (nicht Teil dieses Pakets) | GPS-Genauigkeit nicht geprüft |
| Sprung: Flugzeit → Höhe (h = g·t²/8, Bosco 1983) | nur **manuelle Eingabe** vom Sprungmessgerät (Matte) | Testkatalog | Formeltests (nicht Teil dieses Pakets) | Formel mit Quelle; Messung extern |
| Sprung/Beschleunigung per Telefonsensor (DeviceMotion) | **nicht vorhanden** — `Permissions-Policy: accelerometer=(), gyroscope=()` sperrt die Sensoren ausdrücklich | — | — | — |
| Sprung aus Video, RTMPose/Halpe, YOLOX | **nur im Prüfstand** `bewegungsanalyse/` (Python), nicht in der App (Gewichtslizenz ungeklärt) | — | `bewegungsanalyse/tests` (pytest, hier nicht ausgeführt) | — |

Pose-Modelle: `public/models/pose_landmarker_lite.task` (Zähler) und
`pose_landmarker_full.task` (Laufanalyse), MediaPipe, Apache 2.0, Model Card
gelesen (Einsatzgrenze: eine Person, ≤ ~4 m, Kopf sichtbar). WebAssembly wird
beim Bau nach `public/mediapipe/` kopiert (nicht im Repo; `public/mediapipe`
fehlt im Checkout erwartungsgemäß). Beides nicht im Vorab-Zwischenspeicher,
nach dem ersten Laden offline (`runtimeCaching` «pose»).

## 2. Prüfpunkte im Einzelnen (Kamerazähler)

| Prüfpunkt | Befund |
|---|---|
| Kamerazugriff verweigert | `denied`, Rückfall «selbst zählen» — Prüffall vorhanden |
| keine Kamera / kein `getUserMedia` / Modell lädt nicht | `unsupported`, Rückfall — Prüffall vorhanden |
| **Berechtigung während des Satzes entzogen, Kamera von anderem Programm belegt** | vorher: Bild friert ein, Zähler bleibt stumm stehen, kein Hinweis. **Behoben (B3)**: `ended` → «Die Kamera wurde unterbrochen», bisher Gezähltes übernehmbar |
| Vorder-/Rückkamera, Wechsel | nur Vorderkamera (`facingMode: 'user'`), kein Wechsel. Gewollt (Bildschirm sichtbar beim Satz); Rückkamera nur für Video-Auswertungen (`capture="environment"`). Kein Fehler, als Wunsch notiert |
| Gelenkerkennung/Skelett | MediaPipe lite, 33 Punkte; Skelett nur ab Sichtbarkeit 0,5 gezeichnet |
| Gelenkwinkel | 2D-Winkel mit Seitenverhältniskorrektur (Prüffall); 3D/Perspektive nicht modelliert — Winkel ist Bildwinkel, nicht anatomischer Winkel (dokumentiert als «Schätzung», Umfang in ganzen Grad) |
| Hüftposition, Kniebeugung, Bewegungsumfang | Merkmal «Hüfte tiefer als Knie» (Bild-y), Umfang je Wdh — Prüffälle |
| Wiederholungserkennung, Phasen | Hysterese (½ Mindestamplitude), Zählung bei 80 % Rückweg, exzentrisch/konzentrisch je Regel — Prüffälle |
| **Bildrate/Zeitbasis** | vorher: `performance.now()` je Bildwiederholung (60/120 Hz) — dasselbe Kamerabild wurde mehrfach erkannt, Zeitstempel = Erkennungszeit statt Aufnahmezeit. **Behoben (B4)**: `requestVideoFrameCallback`, Aufnahmezeit (`captureTime`) wo vorhanden, sonst Rückrufzeit; je Kamerabild genau eine Erkennung; streng steigend. Rückfall ohne Schnittstelle wie bisher |
| **niedrige Bildrate** (wenig Licht: iOS senkt auf 15 B/s; schwaches Gerät) | vorher: unter ~17 B/s lagen nur drei Punkte im Glättungsfenster, es kam **kein einziger Wert** heraus, der Zähler blieb bei **0** (künstlich: 0 von 60 Sätzen bei 15 B/s). **Behoben (B2)**: eine Polynomordnung tiefer statt nichts; 5/5 Wdh bei 12 und 15 B/s |
| Variable Bildrate | Glättung über echte Zeitpunkte (Savitzky-Golay ungleichmäßig) — Prüffall mit ±30 % Abstandsschwankung |
| Kalibrierung | keine nötig für Zählung; kein Maßstab, daher keine m/s (korrekt so) |
| Erkennungsqualität | Sichtbarkeit < 0,5 = fehlt; Aufstellhilfe prüft Punkte im Bild, Ansicht, Helligkeit (Mittel ≥ 45/255), Stillstand. «Ohne Haken zählen» überspringt das |
| **Urteil ohne erfüllte Aufstellhilfe** | vorher: nach «Ohne Haken zählen» sprach und zeigte der Vorschaubau «Tiefe nach Wettkampfregel nicht erreicht», auch wenn die Ansicht (Voraussetzung des Kriteriums) nie geprüft war. **Behoben (B1b)**: Urteile nur nach erfüllter Aufstellhilfe (`criteriaForSession`) |
| Verdeckte Gelenke | besser sichtbare Seite; kurze Lücken überbrückt. **Lange Lücke innerhalb einer Wdh** (vorher: Wdh zählt, ihre Dauer enthielt die Lücke → Scheinverlust im Tempo). **Behoben (B1c)**: `Rep.timed=false` ab Lücke > 0,24 s (= was die Glättung überbrückt); Wdh zählt als Vorschlag, ohne Dauer und Tempo |
| Licht | nur Mittelhelligkeit des Bildes; Gegenlicht (Person dunkel, Hintergrund hell) wird nicht erkannt → Echtgeräteprüfung |
| Kamerapositionen | Ansicht seitlich/vorn aus Schulterbreite/Rumpf; Höhe und Neigung der Kamera nicht geprüft |
| Körperproportionen | Schwellen relativ (Anteile von Längen), keine Körpermaße; nicht an verschiedenen Körperbauten geprüft |
| Abbruch/Wiederaufnahme | Schließen stoppt alle Spuren; **App im Hintergrund**: vorher keine Behandlung, jetzt `visibilitychange` → `play()`; ob iOS die Spur beendet, ist Echtgeräteprüfung |
| Geräteauslastung | Erkennung jetzt je Kamerabild statt je Bildschirmbild (bei 120-Hz-Bildschirm bis zu 4× weniger Rechnung). Neu: Fehlerband rechnet je neuer Wdh eine kleine künstliche Prüfung (40 Sätze à 3 Wdh, ohne Hampel); auf dem ausgelasteten Prüfrechner 50–100 ms — **auf schwachen Android-Geräten messen** (Prüfplan K-9) |

## 3. Befunde und Korrekturen

Schweregrade wie im Briefing. Dateien und Zeilen auf dem Stand vor R11.9.

| Nr. | Schwere | Befund | Korrektur |
|---|---|---|---|
| B1a | **hoch** (Regel 7) | `CameraCounter.tsx:257,329`: «Tempoverlust im Satz bisher −x %» ohne Messfehler. Künstlich bei **gleichem** Tempo aus Rauschen allein: 95 %-Punkt 5–37 % (24–30 B/s), bei 15 B/s mit Schwankung bis 75 %. Zusätzlich Vorzeichenfehler: ein negativer Wert erschien als «−-5 %» | `cameraVelocityLoss` (`src/domain/repCounter.ts`): Band aus künstlicher Prüfung mit gemessenen Bildabständen und geeichtem Rauschen dieses Satzes, mindestens 1 Bildabstand/konzentrische Dauer; im Band → «liegt im Messfehler (±x Prozentpunkte)», nicht bestimmbar → «nicht bestimmbar», sonst «−x % (Messfehler ±y)». Prüfung: 72 Sätze gleichen Tempos, ≥ 95 % im Band (gemessen 97 % auf 512 Sätzen); Verlust ~38 % bei 30 B/s immer erkannt |
| B1b | mittel (Regel 11, Doktrin) | `CameraCounter.tsx:83,180`: Kriterium «IPF-Tiefe» (Vorschau) urteilte auch nach «Ohne Haken zählen» | `criteriaForSession(rule, mode, setupPassed)` |
| B1c | mittel | `repCounter.ts stepReps`: Lücke ohne Winkel innerhalb einer Wdh ging in deren Dauer ein (Scheinverlust, falsche Phasen) | `Rep.timed`, `MAX_TIMED_GAP_S`; Balken und Dauer nur für `timed` |
| B2 | **hoch** (Funktion) | `smoothing.ts evalAt`: unter ~17 B/s nie ein Wert → Zähler stumm bei 0, ohne Hinweis | Ordnung je nach Punktzahl absenken, ab 3 Punkten ein Wert |
| B3 | mittel | `CameraCounter.tsx`: Kamera bricht ab → stilles Einfrieren | `ended`-Ereignis → Zustand `lost`, Text in 8 Sprachen, bisher Gezähltes übernehmbar |
| B4 | mittel (Zeitbasis, Last) | `CameraCounter.tsx:144–186`: Erkennung je `requestAnimationFrame` mit `performance.now()` | `requestVideoFrameCallback` mit `captureTime`; streng steigend |
| B5 | mittel (keine erfundene Genauigkeit) | `gait.ts gaitReport`: bei schräger Kamera (Hüftabstand/Rumpf > 0,25) nur Hinweis «Winkel werden zu klein», trotzdem Fußaufsatzwinkel ± Band **und Klasse** | Fußaufsatz bei `oblique` ausgelassen mit Grund (`gait.omit.oblique`, 8 Sprachen); Frequenz und Kontaktzeit bleiben |
| B6 | niedrig | `RunAnalysisScreen.tsx`: Ergebnis trug kein «nicht validiert», nur die gespeicherte Liste | Kennzeichnung über dem Ergebnis (vorhandener Text `motionLog.unvalidated`) |

Neue/geänderte Texte (alle 8 Sprachen, `checkLocale` grün):
`workout.camera.loss` (mit Band), `workout.camera.lossNoise`,
`workout.camera.lossUnknown`, `workout.camera.lost`, `gait.omit.oblique`.

Keine Schemaänderung, keine neue Bibliothek, keine Referenzwerte. Gespeichert
wird weiterhin nur die Wiederholungszahl (Zähler) bzw. die Zusammenfassung
(Lauf, Hantel).

## 4. Offene Befunde (nicht behoben, mit Grund)

| Nr. | Schwere | Befund | Warum offen / Vorschlag |
|---|---|---|---|
| O1 | mittel | Hantelweg: Hinweis `fewDetections` (< 70 % der Bilder mit Scheibe) — Werte und Band werden trotzdem gezeigt; die RTS-Glättung überbrückt Lücken, Geschwindigkeiten in langen Lücken sind interpoliert, nicht gemessen | Analog zu B1c je Wiederholung die Erkennungsabdeckung prüfen und unter einer Grenze Tempo/m/s auslassen. Eingriff in `analyzeBarPath` (1259 Zeilen, eigene Prüfkette) — als nächstes Paket vorgeschlagen |
| O2 | niedrig | Laufanalyse: `uncertain_legs` (> 20 % unsichere Beinbilder) und `dropped_frames` (> 5 %) nur als Hinweis; das künstliche Band rechnet mit allen Bildern | Gewertet werden ohnehin nur Kontakte mit Sichtbarkeit ≥ 0,75; bei übersprungenen Bildern sinkt die wirksame Bildrate. Vorschlag: Band mit wirksamer Bildrate rechnen |
| O3 | niedrig | Laufanalyse/Hantelweg: geht die App in den Hintergrund, endet das Lesen nach 4 s Stillstand still mit einem Teilvideo (Dauer wird ehrlich angezeigt, «kürzer als 5 s» warnt) | Hinweis «Auswertung unterbrochen» wäre besser; Echtgeräteprüfung M-6 |
| O4 | niedrig | Zähler: Licht nur als Mittelhelligkeit; Gegenlicht unerkannt | Echtgeräteprüfung K-6; ggf. Sichtbarkeit der Punkte statt Helligkeit |
| O5 | niedrig | Zähler: Phasendauern mit 1 Nachkommastelle (0,1 s) bei 30 B/s (0,033 s Raster) und 0,12 s Glättung | vertretbar, als «Schätzung» gekennzeichnet; nach Validierung prüfen |
| O6 | Entscheidung | Datenschutzerklärung: Satz zu Kamera/Mikrofon/Standort/lokalem Video fehlt (schon in `docs/offen.md`) | Rechtstext — nur nach Rückfrage |

## 5. Datenschutz am Rand (nur Meldung)

- Kamerazähler: Bild nur im Speicher, Erkennung auf dem Gerät; Körperpunkte
  werden nicht aufbewahrt; gespeichert nur die Wiederholungszahl im Satz-Log.
- Laufanalyse/Hantelweg: Video als lokale Datei (`blob:`), wird freigegeben;
  gespeichert auf Wunsch nur die **Zusammenfassung** (`motionEntries` am
  Athleten, max. 200) — sie geht **mit dem Abgleich an Supabase** wie andere
  Athletendaten. Keine Bilder, keine Körperpunkte, keine Bahn.
- Kein `fetch` in den Modul-Dateien der Bewegungsanalyse; geladen werden nur
  Modell und WebAssembly von der eigenen Herkunft.
- `Permissions-Policy`: Kamera, Mikrofon, Standort, Bluetooth nur `self`;
  Beschleunigungs- und Lagesensor gesperrt.

## 6. Testergebnisse (R11.9)

| Lauf | Ergebnis |
|---|---|
| `tests/cameraCounter.spec.ts`, `tests/gait.spec.ts` (rein, ohne Bildschirmfälle) | **65 bestanden, 1 übersprungen** (Prüfstand-Export, nur mit `GAIT_EXPORT`) |
| Bildschirmfälle Kamera, Laufanalyse, Hantelweg, Training (`workout`, `gait`, `barPath`, gegen den Produktionsbau mit Vorschau-Trainingsplan) | **44 bestanden, 1 übersprungen** (derselbe Prüfstand-Export) |
| `tests/cameraFake.spec.ts` (Chromium mit künstlicher Kamera, MediaPipe lädt, Aufstellhilfe meldet «Nicht im Bild», Spur endet → «Die Kamera wurde unterbrochen.», zurück zum Satz) | **1 bestanden** |
| `npm run lint` | grün |
| `checkLocale` en fr es nl da nb sv | grün |

Neue Prüffälle: 7 in `cameraCounter.spec.ts`, 1 in `gait.spec.ts`, 1 in
`cameraFake.spec.ts`. Kein bestehender Prüffall geändert oder abgeschwächt.

Was nur am Gerät geprüft werden kann, steht in
[echtgeraete-pruefplan.md](echtgeraete-pruefplan.md) (Abschnitte K, M, H, L).
