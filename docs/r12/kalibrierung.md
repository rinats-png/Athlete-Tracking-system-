# Individuelle Kalibrierung (R12.7)

Stand: R12.7, nach dem Merge mit R12.9. Code: `src/domain/biomech/calibration.ts` (rein), Speicher:
`src/features/workout/useCalibrations.ts` über die dauerhafte Ablage aus R12.9 (Schema 49). Vertrag: `CalibrationRecordV1` in
`src/domain/biomech/types.ts` (unverändert). Prüffälle: `tests/biomechCalibration.spec.ts`, `tests/biomechCalibrationUi.spec.ts`. Merkmale:
[biomechanik.md](biomechanik.md). **Stufe 3 (synthetisch geprüft)** — keine Aufnahme echter Menschen, keine
Referenzmessung.

## 1 Grundsatz

- **Freiwillig, überspringbar, wiederholbar.** Ohne Kalibrierung misst die Kamera alles, was sie ohne Kalibrierung
  zuverlässig messen kann (`needsCalibration: 'no'` und `'benefits'`). Nur zwei frontale Merkmale brauchen sie
  (`'required'`, § 4); ohne sie liefern diese keinen Wert (Grund `calibration`), statt einen falschen.
- **Keine Idealwinkel.** Die Kalibrierung legt nur die **eigene** Referenz fest: eigene Ausgangsstellung, eigene
  Segmentverhältnisse, eigener Bewegungsumfang, eigenes Tempo. Körperproportionen verändern Gelenkumfänge und
  Rumpfneigung (Demers 2018, DOI 10.70252/BWZE8275) — darum wird nichts gegen eine Norm gelesen.
- **Rohwerte bleiben unverändert.** Mit Kalibrierung kommen abgeleitete Werte hinzu (`<id>.rel`, `<id>.cal`); die
  Prüfung `Kalibrierung verändert keine Rohwerte` hält das fest.
- **Je Ansicht ein Datensatz** (`side` oder `front`). Eine Seitenkalibrierung hilft keinem Frontmerkmal und umgekehrt
  (Grund `calibration` statt Wert).

## 2 Ablauf

Oberfläche: `src/features/workout/CalibrationScreen.tsx`, Route `/plan/kamera/kalibrierung`, erreichbar über den
Verweis «Kamera kalibrieren (freiwillig)» im Kamera-Schnellstart (`CameraStartScreen.tsx`). Texte `calib.*` in allen
8 Sprachen (`*.extra.json`).

1. **Einleitung** — was erfasst wird (eigene Ausgangsstellung und Proportionen, kein Idealwert), dass es freiwillig
   ist, gespeicherte Kalibrierungen je Ansicht mit Qualität und «Löschen», Hinweis «nur bis zum Neuladen».
   «Überspringen» führt zurück zum Schnellstart.
2. **Ansicht wählen** — seitlich oder von vorn (wie die Übung gefilmt wird).
3. **Ruhig stehen** — aufrecht, Arme locker hängend, ganzer Körper im Bild. Puffer 8 s nur im Speicher des
   Bildschirms, ausgewertet werden die letzten 3 s (`CALIBRATION_BUFFER_S`, `CALIBRATION_WINDOW_S`). Die
   Qualitätsprüfung (§ 3) läuft live und nennt immer nur das wichtigste Problem; erst wenn 3 s ohne blockierendes
   Problem vergangen sind, entsteht der Datensatz. Ohne Körper im Bild läuft die Uhr nicht weiter.
4. **Ergebnis** — Qualität in Prozent, Hinweis «gilt für diese Aufstellung», dann **Speichern** (ersetzt den
   Datensatz derselben Ansicht) oder **Verwerfen**. Abbrechen und Überspringen gehen in jedem Schritt.
5. **Referenzwiederholungen (optional)** — mindestens 3 Wiederholungen einer Kamera-Übung im eigenen
   vollen Umfang und Tempo (`CalibrationReference`) ergeben `rom`, `sideDiff`, `tempo`. Weniger als 3 → Problem
   `fewReps`; die Standkalibrierung gilt trotzdem (Qualität · 0,8). Seit R12.19c in der Oberfläche: nach dem
   Stehen 3–5 Wiederholungen, gezählt vom Zähler der App, Versuche mit Grund, eigene Referenz
   (`ReferenceRepsV1`, je Übung, Ansicht, Modell) — Einzelheiten in `docs/r12/tempo.md` §5.

**Zeitbasis (R12.R):** Der Bildschirm liest neue Kamerabilder über den Bild-Rückruf des Videos
(`requestVideoFrameCallback`, Zeitpunkt der Aufnahme, wo der Browser ihn nennt, sonst des Rückrufs; je Lauf eine
Quelle), wie der Kamerazähler. Wo der Rückruf fehlt, läuft er wie bisher über `requestAnimationFrame`. So wird jedes
Kamerabild genau einmal erkannt (vorher lief die Erkennung bei 60/120-Hz-Bildschirmen mehrfach auf demselben Bild;
die Ruhezeit von 3 s war davon nicht betroffen, sie läuft in Zeit). Beim Verlassen (Abbrechen, Ansicht wechseln,
fertig) werden Rückruf und Bildwiederholung abgemeldet und die Kamera freigegeben.

Rein-Funktionen: `startCalibration()` → `pushCalibrationFrame(state, t, landmarks, aspect)` je Bild →
`summarizeCalibration(state)` → `calibrationIssues(summary, requireView)` (live) →
`calibrate(summary, reference | null, { id, createdAt, requireView }) → { record, issues }`. `id` und `createdAt` gibt
der Aufrufer (rein: keine Uhr, kein Zufall).

## 3 Qualitätsprüfung

Schwellen sind technische Annahmen dieses Pakets (`CALIBRATION_LIMITS`), keine Referenzwerte.

| Problem | Bedingung | blockiert | Prüfung |
|---|---|---|---|
| `fewFrames` | unter 20 Bilder oder unter 1,5 s | ja | 0,5 s Stand |
| `notStill` | Rumpfmitte schwankt (10.–90. Perzentil) über 0,08 Rumpflängen | ja | Schwanken 0,03 Bildanteile |
| `wrongView` | Ansicht schräg/unklar oder nicht die verlangte | ja | 35° gedreht; frontal statt seitlich verlangt |
| `tooFar` | Rumpf unter 0,12 Bildhöhen (Körper unter etwa 40 % des Bildes) | ja | Körper füllt 30 % |
| `tooClose` | Rumpf über 0,45 Bildhöhen oder unter 80 % der Bilder mit allen Kernpunkten im Bild | ja | Körper füllt 115 %; seitlich aus dem Bild |
| `lowVisibility` | Median der schwächsten Sichtbarkeit (Schulter, Hüfte, Knie, Knöchel) unter 0,5 | ja | Sichtbarkeit 0,3 |
| `fewReps` | Referenz mit unter 3 Wiederholungen | nein | 2 Wiederholungen |

Qualität 0–1 = Sichtbarkeitsanteil über 0,5 · Ruhe (1 − 0,5 · Schwankung/Grenze) · Bildmenge (bis 60 Bilder)
· 0,8 bei `fewReps`.

## 4 Welche Merkmale profitieren

Art der Nutzung (`BiomechFeature.calibration.kind`):

- `range` — `<id>.rel` = (Wert − eigener Ausgangswert) / (eigener Referenzwert − Ausgangswert); 0 = Stand,
  1 = eigener Referenzumfang. Unsicherheit √2 · u / Spanne; über 0,25 kein Wert.
- `offset` — `<id>.cal` = Wert − eigener Wert in neutraler Stellung (bzw. eigener Seitenunterschied der Referenz);
  u · √2.
- `tempo` — `<id>.rel` = Dauer / eigene Referenzdauer der Regel.
- `view` — kein eigener Wert; die Ansichtsschätzung (Gierwinkel) nutzt das eigene Verhältnis Schulterbreite/Rumpf
  aus einer Frontkalibrierung statt einer Annahme — kleineres `u`.

| Merkmal | Kalibrierung | Art | Was sie beiträgt |
|---|---|---|---|
| `knee_flex_max` | benefits | range | Anteil am eigenen Referenzumfang (Stand → Referenzwiederholungen); Körperproportionen beeinflussen die Gelenkumfänge (Demers 2018) |
| `hip_flex_max` | benefits | range | Anteil am eigenen Referenzumfang (Demers 2018) |
| `trunk_incl_max` | benefits | range | Anteil an der eigenen Referenzneigung; neutrale Stellung gleicht Telefonneigung aus |
| `shank_incl_max` | benefits | range | Anteil an der eigenen Referenzneigung |
| `depth` | benefits | range | Anteil am eigenen Weg vom Stand (Hüfte eine Oberschenkellänge über dem Knie) zur Referenztiefe; Oberschenkel/Rumpf aus der Kalibrierung |
| `knee_fppa` | required | offset | Abzug des eigenen Winkels im Stand (Bein- und Punktlage) und eigene Schulterbreite für die Ansichtsschätzung |
| `knee_fppa_diff` | required | offset | Abzug des eigenen Seitenunterschieds (Referenzwiederholungen, sonst Stand) |
| `knee_sep` | benefits | offset | Abzug des eigenen Verhältnisses im Stand (Standbreite) |
| `hip_shift` | benefits | view | Gierwinkelschätzung mit eigenem Verhältnis Schulterbreite/Rumpf (Frontkalibrierung) statt Annahme |
| `pelvis_tilt` | benefits | offset | Abzug des eigenen Werts im Stand (gleicht auch Telefonneigung aus) |
| `elbow_flex_max` | benefits | range | Anteil am eigenen Referenzumfang |
| `elbow_flex_min` | benefits | offset | Abzug der eigenen Ellbogenstellung im Stand (Armhaltung, Punktlage) |
| `elbow_flex_turn_lr` | benefits | view | Gierwinkelschätzung mit eigenem Verhältnis Schulterbreite/Rumpf (Frontkalibrierung) statt Annahme |
| `elbow_flex_diff` | benefits | offset | Abzug des eigenen Seitenunterschieds aus Referenzwiederholungen |
| `shoulder_tilt` | benefits | offset | Abzug der eigenen Schulterlinie im Stand (gleicht Telefonneigung aus) |
| `hip_flex_min` | benefits | offset | Abzug der eigenen Hüftstellung im Stand |
| `rep_s` | benefits | tempo | Verhältnis zur eigenen Referenzdauer der Regel |
| `count_rom` | benefits | range | Anteil am eigenen Referenzumfang der Regel |

Ohne Nutzen (`needsCalibration: 'no'` — Zeit, Lage oder Bezug ist die eigene Wiederholung im Satz): `hip_path_x`, `heel_rise`, `ext_sync`, `hip_share_early`, `onset_lag`, `knee_hip_ratio`, `hand_foot_x_max`, `turn_hold`, `wrist_height_diff`, `trunk_lateral`, `body_line`, `bar_path_x`, `shoulder_swing`, `trunk_swing`, `knee_flex_top`, `wrist_over_shoulder_max`, `eccentric_s`, `concentric_s`.

**`required`:** `knee_fppa` und `knee_fppa_diff`. Von vorn lässt sich eine kleine Drehung der Person nicht von der
eigenen Schulterbreite trennen; der Projektionswinkel ist bei tiefer Beuge (Oberschenkel zeigt zur Kamera) zudem
schlecht bestimmt. Ohne Frontkalibrierung: Grund `calibration`. Robuster Ersatz ohne Kalibrierung: `knee_sep`
(Kniebreite / Hüftbreite, Noyes 2005).

## 5 Speicherformat `CalibrationRecordV1`

```ts
interface CalibrationRecordV1 {
  v: 1
  id: string
  createdAt: string                       // ISO
  algo: string                            // 'kydon-biomech-cal-2' (seit R12.19f; ältere gelten als veraltet)
  view: BiomechView                       // 'side' | 'front'
  distance: number | null                 // Rumpflänge in Bildhöhen
  segments: Record<string, number>        // relativ zur Rumpflänge
  neutral: Record<string, number>         // Grad bzw. Verhältnis im Stand
  rom: Record<string, { min: number; max: number }>  // Schlüssel '<regel>:<merkmal>'
  sideDiff: Record<string, number>        // Schlüssel '<regel>:<merkmal>' (R − L)
  tempo: Record<string, number>           // Schlüssel '<regel>', Sekunden
  quality: number                         // 0–1
}
```

Schlüssel:

- `segments`: `thigh`, `shank`, `upperArm`, `forearm`; frontal zusätzlich je Seite (`thighL` …), `shoulderWidth`,
  `hipWidth`.
- `neutral` seitlich: `kneeFlex`, `hipFlex`, `elbowFlex`, `trunkIncl`, `shankIncl`; frontal: `kneeFppaL/R`,
  `elbowFlexL/R`, `pelvisTilt`, `shoulderTilt`, `kneeSep`.
- `rom['back_squat:depth'].min` ist −Oberschenkel/Rumpf (Hüfte eine Oberschenkellänge über dem Knie = Stand).

Beispiel (synthetische Figur «mittel», seitlich, Referenz 4 Kniebeugen; aus der Prüfung erzeugt):

```json
{
  "v": 1,
  "id": "kal-mittel",
  "createdAt": "2026-12-20T10:00:00.000Z",
  "algo": "kydon-biomech-cal-1",
  "view": "side",
  "distance": 0.225,
  "segments": {
    "thigh": 0.901,
    "shank": 0.86,
    "upperArm": 0.6,
    "forearm": 0.542
  },
  "neutral": {
    "kneeFlex": 0.2,
    "hipFlex": 0.2,
    "elbowFlex": 2.2,
    "trunkIncl": 0.1,
    "shankIncl": 0.1
  },
  "rom": {
    "back_squat:knee_flex_max": {
      "min": 0.2,
      "max": 135.2
    },
    "back_squat:hip_flex_max": {
      "min": 0.2,
      "max": 140.15
    },
    "back_squat:trunk_incl_max": {
      "min": 0.1,
      "max": 39.95
    },
    "back_squat:shank_incl_max": {
      "min": 0.1,
      "max": 35.05
    },
    "back_squat:depth": {
      "min": -0.901,
      "max": 0.159
    },
    "back_squat:count_rom": {
      "min": 0,
      "max": 132.65
    }
  },
  "sideDiff": {},
  "tempo": {
    "back_squat": 1.7
  },
  "quality": 0.91
}
```

Der Datensatz enthält **keine Bilder, keine Punktfolgen, keinen Namen**, nur Verhältnisse, Winkel und Dauern.

## 6 Speicher

- **Seit dem Merge mit R12.9 (Koordinator):** `useCalibrations()` in `src/features/workout/useCalibrations.ts`
  liest und schreibt `athletes[].calibrations` (Schema 49, `saveCalibration`/`deleteCalibration`).
  - `latest`: je Ansicht die jüngste (`latestCalibration`).
  - `save(record)`: über `keepCalibrations`; je Ansicht bleiben die jüngsten drei für eine spätere Neukalibrierung.
  - `clear(view)`: löscht alle Datensätze dieser Ansicht.

  Der Datensatz liegt im Athletendokument und geht mit dem abschaltbaren Kontoabgleich (A13 Datenschutztext,
  `docs/offen.md`).
- Die Übergangsablage im Arbeitsspeicher (`calibrationStore.ts`) ist entfernt. Ihr Prüffall prüft jetzt dieselbe
  Regel über `keepCalibrations`/`latestCalibration`; neu ist ein Oberflächenfall mit Neuladen.

## 7 Prüfungen (synthetisch, Stufe 3)

`tests/biomechCalibration.spec.ts`, 13 Prüffälle (rein), und `tests/biomechCalibrationUi.spec.ts`, 4 Prüffälle
(Oberfläche, Chromiums künstliche Kamera ohne Person, gegen den eigenen Bau):

| Prüfung | Ergebnis |
|---|---|
| Stand seitlich, 3 Körperbauten | keine Probleme; Oberschenkel/Rumpf und Unterschenkel/Rumpf je < 0,03 von der Wahrheit; neutrale Kniebeugung < 3°; Qualität > 0,5 (Beispiel 0,91) |
| Qualitätsprüfung | jedes Problem aus § 3 wird an seinem Fall erkannt; `fewReps` blockiert nicht |
| Gleiche relative Werte über Körperbauten | Kniebeuge mit 70 % des eigenen Umfangs: `knee_flex_max.rel` 0,699 / 0,700 / 0,699, `hip_flex_max.rel` 0,699 / 0,699 / 0,700, `count_rom.rel` 0,675 / 0,700 / 0,674 (mittel / langbeinig / kompakt; Spannweite < 0,06) — Rohwerte dagegen 94,6° / 84,1° / 105,1° (Spannweite > 10°) |
| Tiefe relativ | voller eigener Umfang → `depth.rel` = 1 ± u + 0,05 |
| Rohwerte | mit und ohne Kalibrierung gleich |
| Tempo | `rep_s.rel` ≈ 1 bei gleichem Tempo, größer bei langsamerem |
| Telefon 4° geneigt | `pelvis_tilt.cal` gleicht die Neigung aus |
| Frontkalibrierung | `knee_fppa` wird messbar und liegt um die Wahrheit (Knie nach innen) |
| Hüftverschiebung | `hip_shift` hat mit Frontkalibrierung kleineres `u` |
| andere Ansicht | Seitenkalibrierung bei Frontaufnahme → `.rel` mit Grund `calibration` |
| `calibrationBenefits` | liefert genau die Merkmale mit `benefits`/`required` |
| Dauerhafte Ablage | je Ansicht gilt die jüngste, höchstens drei je Ansicht, Löschen je Ansicht; Oberfläche: nach dem Neuladen noch da, Löschen wirkt im Gerätespeicher (`biomechCalibrationUi.spec.ts`) |
| Bild-Rückruf (R12.R) | Kamerabilder kommen über `requestVideoFrameCallback` (> 5 Rückrufe in 10 s); nach «Abbrechen» ist jeder angemeldete Rückruf eingetroffen oder abgemeldet, danach wird keiner mehr angemeldet |
| Oberfläche | Verweis im Schnellstart, Überspringen führt zurück; Kamera ohne Person: Hinweis «Noch kein Körper im Bild.», nach 3,5 s kein Datensatz, Abbrechen gibt die Kamera frei |

## 8 Grenzen

- Stufe 3: Schwellen und Nutzen sind an der Strichfigur geprüft, nicht an Menschen. Stufe 4 braucht reale
  Aufnahmen mit wiederholter Kalibrierung (Wiederholbarkeit des Datensatzes zwischen zwei Terminen).
- Die Kalibrierung gilt für **eine Aufstellung**: anderes Telefon, anderer Abstand, andere Höhe → neu kalibrieren.
  Der Abstand (`distance`) wird gespeichert, damit eine spätere Oberfläche auf eine geänderte Aufstellung hinweisen
  kann (nicht umgesetzt).
- Referenzwiederholungen sind die eigene Ausführung **an diesem Tag** — keine Norm, keine Zielvorgabe. `.rel` über 1
  heißt nur «mehr als in der Referenz».
- Keine Kalibrierung aus Tiefeninformation (die Erkennung liefert hier nur Bildkoordinaten, s. biomechanik.md § 8).
