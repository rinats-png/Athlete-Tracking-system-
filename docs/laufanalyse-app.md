# Laufanalyse in der App (E2)

Stand 28.10.2026. Freigegeben vom Auftraggeber am 28.10.2026 als Teil des
Wegs der Bewegungsanalyse (E1 Übungsregeln, **E2 Lauf in der App**, E3 Hantel;
das Python-Werkzeug wird Prüfstand).

> **Weiterentwicklung R12.10** (Zeitbasis, Perspektive, Winkel über den
> Schrittzyklus, Kette von vorn/hinten, Seiten, Abschnitte, Rangschranke für
> das Fehlerband): [docs/r12/laufanalyse.md](r12/laufanalyse.md). Die Zahlen
> unten sind der Stand R11.

## Was es tut

Ein Video von der Seite aufnehmen oder wählen (`/training/laufanalyse`,
Einstieg im Trainingslog und unter Analyse → Läufe). Die App liest es Bild für
Bild auf dem Gerät, erkennt je Bild 33 Körperpunkte und rechnet daraus:

| Wert | Gezeigt, wenn | Fehlerband |
|---|---|---|
| Schrittfrequenz (Schritte/min) | mindestens 3 Aufsätze je Bein | 95 % der Abweichung je Durchlauf, künstliche Prüfung |
| Kontaktzeit (ms) | ab 100 Bildern/s, echte Bildzeitpunkte, ≥ 3 gewertete Kontakte | 95 % der Abweichung des Mittels je Durchlauf, mit der Streuung der Kontakte verrechnet |
| Fußaufsatzwinkel (°) und Klasse | ab 100 Bildern/s, echte Bildzeitpunkte, ≥ 3 gewertete Kontakte | wie Kontaktzeit; Klasse nur, wenn das ganze Band in einer Klasse liegt, sonst «Grenzbereich A/B» |
| Schrittlänge (m) | nur mit eingegebener Geschwindigkeit (Laufband, GPS) | aus dem Fehler der Frequenz; der Fehler der Geschwindigkeit kommt hinzu (gesagt) |

Was die Bildrate nicht trägt, steht als Zeile da – mit dem Grund
(«braucht mindestens 100 Bilder/s, dieses Video hat 30»), nie als Zahl.

**Warum 100 Bilder/s für den Fußaufsatz:** In der künstlichen Prüfung liegt
der Fehler je Schritt bei 30/60 Bildern/s bei rund ±11–14° (95 %), größer als
der Abstand der Klassengrenzen (9,6°). Kontaktzeit: Schwelle aus `lauf.py`
(`min_bildrate_kontaktzeit`).

**Keine Wertung.** Die Klassen nach Altman & Davis 2012 (−1,6° / 8,0°)
beschreiben den Aufsatz; es gibt keine Norm, kein «gut/schlecht», keine
Empfehlung (Regel 6, Doktrin). Ein Vergleich zweier Messungen liefe nur über
`src/domain/change.ts` (Regel 7) – dafür fehlt noch der Messfehler aus echten
Videos, deshalb gibt es keinen.

## Speichern (ab Schema 48)

Bis Schema 47 wurden die Kennzahlen nur angezeigt. Ab Schema 48 kann der
Nutzer nach einer Auswertung die **Zusammenfassung** speichern (Knopf
«Zusammenfassung speichern», `gaitEntry` in `src/domain/gait.ts`, Liste
`src/features/motion/MotionEntryList.tsx`, Store `motionEntries` am Athleten):

- nur die gezeigten Kennzahlen mit Fehlerband (Schrittfrequenz, Kontaktzeit,
  Fußaufsatz mit Klasse oder Grenzbereich, Schrittlänge), Bildrate, Dauer,
  eingegebene Geschwindigkeit und Hinweise; was nicht gezeigt wurde, bleibt
  leer (null), nie 0;
- **nie** Video, Bilder oder Körperpunkte;
- jeder Eintrag trägt fest `unvalidated: true` und `analysisVersion`
  (`GAIT_ANALYSIS_VERSION`), damit ein Wert seiner Rechnung zugeordnet
  bleibt;
- die Liste zeigt die letzten 10 Einträge mit Datum, löschbar, **ohne
  Vergleich** zwischen Einträgen (Regel 7): der Messfehler aus echten Videos
  fehlt noch, die künstliche Prüfung ist nur eine Untergrenze.

Die Einträge liegen im Bestand des Athleten und gehen mit dem Abgleich an
den Server wie die übrigen Athletendaten (keine Gesundheitsdaten nach
Art. 9). Ob die Datenschutzerklärung dazu einen Satz braucht, ist offen
(`docs/offen.md`).

## Aufbau

| Datei | Aufgabe |
|---|---|
| `src/domain/gaitSignals.ts` | Glättung über ungleichmäßige Zeitpunkte (Savitzky-Golay zweiseitig), Hampel, Lücken, Hauptfrequenz, Hilfen (aus `signale.py`) |
| `src/domain/gait.ts` | Messkette Lauf (aus `lauf.py`) und `gaitReport`: was gezeigt wird, was mit welchem Grund nicht |
| `src/domain/gaitSynthetic.ts` | künstlicher Läufer (aus `synthetik.py`), Prüfung und Fehlerband je Video (aus `pruefung.py`) |
| `src/lib/pose.ts` | `loadVideoPoseDetector('full' \| 'lite')`, runningMode VIDEO (additiv zum Kamerazähler) |
| `src/lib/videoPose.ts` | Video Bild für Bild: `requestVideoFrameCallback` mit `mediaTime`, sonst Suchschritte (1/30 s) |
| `src/features/motion/RunAnalysisScreen.tsx` | Bildschirm |
| `tests/gait.spec.ts` | Prüffälle (rein) und Bildschirm |

### Messkette (wie `lauf.py`, auf MediaPipe-Punkten)

1. Richtung aus Nase vor Schultermitte (MediaPipe hat keinen Hals), Ersatz Fußspitze vor Ferse.
2. Fußpunkt-Reparatur über Bahn und Anatomie; getauscht werden nur Knöchel, Ferse, Fußspitze.
3. Punkte unter Sichtbarkeit 0,3 fehlen; Hampel; Lücken bis ¼ Schrittzeit überbrückt.
4. Grobe Aufsätze beckenrelativ (Zeni 2008).
5. Feiner Aufsatz und Abdruck als Knickpunkt «Anflug-Gerade → Höhe 0» zwischen den Bildern, Höhe über der Standlinie des eigenen Fußes.
6. Bodenlinie aus der Fußlinie im flachen Stand (die Stativ-Variante ist nicht übertragen).
7. Fußaufsatzwinkel: Fußlinie Ferse (29/30) → Fußspitze (31/32) im Aufsatz gegen dieselbe Linie im flachen Stand (Altman & Davis 2012). Statt der Mitte aus Groß- und Kleinzehe die Fußspitze, weil MediaPipe keine Kleinzehe hat.
8. Gewertet wird nur das kameranahe Bein, Kontakte mit Sichtbarkeit ≥ 0,75.
9. Schrittfrequenz aus den groben Aufsätzen beider Beine. **Abweichung von `lauf.py`:** Die Doppelschritt-Nummern kommen aus einem Raster (Abstand aus der Hauptfrequenz); Aufsätze, die nicht darauf liegen, fallen heraus, statt die Rechnung für das ganze Bein abzubrechen. Bei 30 Bildern/s brach sonst gelegentlich ein Bein weg (Fehler bis 4,5/min).
10. Fehlerband: dieselbe Kette am künstlichen Läufer mit Bildrate und gemessenem Fußpunkt-Rauschen des Videos (2 Probeläufe zum Eichen des Rauschens, 8 Läufe à 8 s; auf dem Gerät einige Sekunden).

### Abgleich mit dem Prüfstand

Am selben künstlichen Läufer liefern App und `lauf.py` dieselben
Aufsatzzeiten je Schritt (Abweichung < 1 µs, 24 von 24 Schritten):

```bash
GAIT_EXPORT=/tmp/lauf.json npx playwright test tests/gait.spec.ts -g Prüfstand --project=phone
cd bewegungsanalyse && python -m bewegung.app_abgleich /tmp/lauf.json
```

### Künstliche Prüfung der App-Kette (28.10.2026)

Je Bildrate 12 zufällige Läufer (Bereiche wie `pruefung.py`), Rauschen 3 px,
Fußpunkte 4,5 px:

| Bildrate | Aufsätze gefunden | Fußaufsatz je Schritt 95 % | Mittel eines Beins 95 % | Schrittfrequenz größter Fehler |
|---|---|---|---|---|
| 30 | 273/287 | 11,3° | 6,9° | 0,82/min |
| 60 | 272/287 | 10,4° | 2,9° | 0,70/min |
| 120 | 275/290 | 7,3° | 1,9° | 0,51/min |
| 240 | 267/275 | 8,2° | 2,8° | 0,52/min |

Das ist eine **Untergrenze**: Der Fehler der Posenerkennung gegenüber einem
Markersystem kommt hinzu; wie der Fuß kurz vor dem Aufsatz wirklich bewegt
wird, steht im künstlichen Modell so, wie es hineingeschrieben wurde.

## Zeitstempel und Bildrate

- `requestVideoFrameCallback`: das Video wird nach jedem Bild angehalten,
  ausgewertet, weitergespielt; `mediaTime` ist der Zeitstempel in der Datei
  (auch variable Bildrate). Übersprungene Bilder zählt `presentedFrames`;
  über 5 % gibt es einen Hinweis.
- Ohne diese Schnittstelle: Suchschritte von 1/30 s. Dann sind die Zeitpunkte
  geschätzt, Kontaktzeit und Fußaufsatz werden ausgelassen.
- Ausgewertet werden höchstens die ersten 15 s.
- Offen: ob Zeitlupenvideos (iPhone 120/240 Bilder/s) im Browser mit allen
  Bildern abgespielt werden – das zeigt erst ein echter Clip.

## Auslieferung, Lizenz, Datenschutz

- Modell `public/models/pose_landmarker_full.task` (9,4 MB, float16, SHA-256
  `4eaa5eb7a98365221087693fcc286334cf0858e2eb6e15b506aa4a7ecdcec4ad`), bezogen
  am 28.10.2026 von
  `storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/`.
  MediaPipe Pose Landmarker, Apache 2.0.
  **Model Card am Original gelesen (28.10.2026):** «Model Card BlazePose GHUM
  3D», Google, Datum 16. April 2021, für «lite», «full» und «heavy»
  (`https://storage.googleapis.com/mediapipe-assets/Model%20Card%20BlazePose%20GHUM%203D.pdf`,
  verlinkt aus dem Pose-Landmarker-Leitfaden von Google AI Edge). Bestätigt:
  **«Licensed under Apache License, Version 2.0»**. Einsatzgrenzen laut Karte
  (gelten hier): nur eine Person; **nicht weiter als etwa 4 m (14 ft) von der
  Kamera**; Kopf muss sichtbar sein; keine Anwendungen, die metrisch genaue
  Tiefe brauchen (z ist «up to scale», aus synthetischen GHUM-Daten); «not
  intended for human life-critical decisions»; Qualität sinkt bei wenig Licht,
  Rauschen und Bewegung («jittering»). Bewertung: PDJ (= PCK@0,2 des
  Rumpfdurchmessers, nur 2D) an 1400 Telefonfotos aus 14 Weltregionen, aus
  derselben Quelle wie die Trainingsdaten: «lite» 87,0 %, «full» 91,8 %
  (Spanne 89,2–94,0 %), «heavy» 94,2 %; nach Hauttyp «full» 85,9–92,9 %, nach
  Geschlecht 91,2–93,4 %. Keine Bewertung an Läufern, Seitenansicht oder
  Zeitlupe — die Messgenauigkeit unserer Kennzahlen folgt daraus nicht.
  Auffällig: In der Karte widerspricht die Lite-Geschlechtsangabe im Text
  (Mittel 83,7 %) ihrer eigenen Tabelle (87,6 %).
  **Folge für die Laufanalyse:** Die Grenze «etwa 4 m» steht noch nicht im
  Aufnahmehinweis (Seitenansicht über mehrere Schritte verleitet zu größerem
  Abstand) — offen, weil der Hinweis in 8 Sprachen geändert werden muss.
- Nicht im Startpaket, nicht im Vorab-Zwischenspeicher (`globIgnores:
  models/**`); geladen erst, wenn ein Video ausgewertet wird, danach offline
  (`runtimeCaching` «pose»). Der Bildschirm selbst ist ein eigener Chunk.
- Kein Netz zur Laufzeit außer Modell und WebAssembly von der eigenen Herkunft.
- Das Video ist eine lokale Datei (Objekt-URL, wird freigegeben); nichts wird
  hochgeladen oder gespeichert.
- RTMPose/Halpe (Prüfstand) ist **nicht** in der App: Lizenz der Gewichte ungeklärt.

## Offen

- Abgleich an echten Videos (Seitenansicht, 120/240 Bilder/s), am besten gegen
  ein Referenzsystem; erst danach Messfehler für Vergleiche und ggf. Speichern.
- Model Card gelesen (28.10., siehe «Auslieferung, Lizenz, Datenschutz»),
  Eintrag in `public/third-party-notices.txt` vorhanden. Offen: Abstand
  «höchstens etwa 4 m» in den Aufnahmehinweis (8 Sprachen).
- Rechenzeit des Fehlerbands auf älteren Telefonen messen (Node: 0,6 s bei
  30 Bildern/s, 3 s bei 240).
