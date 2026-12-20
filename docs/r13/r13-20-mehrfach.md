# R13.20-V · Mehrfachsätze und Negativbeispiele: gemeinsamer Prüfsatz

Stand 2026-12-20. Paket R13.20-V (Auftrag `auftrag-r13-20.md` Punkt 7, Teile von 9).
Code: `tools/motion-validation/mehrfach/`. Aufruf `npm run motion:mehrfach`,
Prüffälle `npm run motion:mehrfach:pruefen`. Manifest des Prüfsatzes:
`tools/motion-validation/mehrfach/manifest.json`. Aggregierte Berichte:
`docs/r13/mehrfach/<name>.json`. Rohwerte je Fall nur unter
`/home/user/kydon-daten/_ergebnisse/r13-20v/<name>/`.

**Kurz:** Ein Prüfsatz, an dem jede Zählvariante (K: Seite, Grenzwerte,
Fehlzählschutz; H: Modelle) mit denselben Fällen und denselben Kennzahlen
gemessen wird. Er enthält reale Mehrfachsätze mit unabhängiger Referenz,
daraus dokumentiert veränderte Sätze und synthetische Fälle – immer getrennt
nach Herkunft berichtet. **Keine Videos:** M und F sind Markerdaten, die auf
eine gedachte Handykamera projiziert werden (wie R13-B). Fehler der
Posenerkennung sind hier nicht gemessen; dafür ist der Modellvergleich (H) da.

## 1. Quellen und Referenzen

Nur Referenzen, die nicht aus KYDON stammen.

| Kennung | Datensatz | Referenz der Wiederholungen | verwendet |
|---|---|---|---|
| M | Ermüdungs-Kniebeugen, Zenodo 23979972 (CC BY 4.0) | Beginn, tiefster Punkt, Ende von den Autoren (Markersystem 100 Hz) | **ja, Kern** |
| F | UI-PRMD, Vakanski et al. 2018 (PDDL 1.0) | Segmentierung der Autoren (Vicon 100 Hz), in der durchgehenden Folge wiedergefunden; Umkehrpunkt aus Beckenmarkern | **ja, neu** |
| S | Generator `tests/motion` (Keime ab 71 000) | Wahrheit des Generators | ja, getrennt |
| C | 3D Keypoints for Squats | Wiederholungen nur automatisch erkannt, Referenz markerlos (RTMPose + Pose2Sim) | nein: keine unabhängige Referenz |
| D | Dual-System Mocap | keine Wiederholungsmarken, nur Gehen | nein |
| G | Georgia Tech Lower-Limb | Zyklusgrenzen vorhanden, aber nur Gelenkwinkel (OpenSim), keine Punkte | nein: Punkte müssten aus einem Körpermodell rekonstruiert werden (Modell, kein Messwert); möglich als spätere Erweiterung |
| N | ARKit vs. Vicon | keine Wiederholungsmarken | nein |
| O | Drop Vertical Jump | Einzelsprünge, kein Mehrfachsatz | nein (in R13-B ausgewertet) |
| P | FreeMoCap-Validierung | Gangzyklen nicht markiert | nein |

### 1.1 F: Rückgewinnung der Segmentierung (`f_vorbereiten.py`)

- UI-PRMD liefert je Person und Bewegung eine durchgehende Folge (10
  Wiederholungen) und dieselben Wiederholungen einzeln («Segmented»). Zeitpunkte
  stehen nicht im Datensatz.
- Jede Episode wird Zeile für Zeile (alle 117 Werte, exakt) in der Folge
  gesucht. Gefunden: Beginn und Ende der Autoren. Folgen, in denen eine
  Episode fehlt oder Episoden überlappen, werden verworfen.
- Marker: 39 Plug-in-Gait-Marker. Die Reihenfolge ist an Starrkörperabständen
  geprüft (z. B. LELB–LFRM 119 ± 0,7 mm, LANK–LHEE 70 ± 0,4 mm, Kopf vier
  Marker < 0,3 mm Streuung) und an der Lage (Kopf vorn, Zehen vorn, links = +y).
- 33 Punkte: Schulter SHO, Ellbogen ELB, Handgelenk Mitte WRA/WRB, Hand FIN,
  Hüfte = Hüftgelenkzentrum nach Harrington 2007 (kein Trochantermarker; M
  nutzt in der Hauptvariante den Trochanter), Knie KNE, Sprunggelenk ANK,
  Ferse HEE, Fuß TOE, Kopfpunkte konstruiert.
- **Verworfen** (Entwicklung + Kalibrierung): 6 Folgen mit vertauschter
  Seitenzuordnung der Beckenmarker (Schulterübungen m07, m08, m10), F03 m03
  fehlt im Datensatz. Die Testpersonen (F05, F06, F10) wurden nicht gelesen.
- Bewegungen: m01 tiefe Kniebeuge (Regel `front_squat`, Überkopf-/Goblet-Form
  im Katalog), m03 Ausfallschritt in Linie (`lunge`) als Positivfälle; m02,
  m06–m10 (Hürdenschritt, Beinheben, vier Schulterübungen) als reale
  übungsfremde Bewegungen; m04 Seitausfallschritt und m05 Aufstehen aus dem
  Sitz unter Kniebeuge-/Ausfallschrittregeln als **verwandt** (zählen
  bestimmungsgemäß mit, nie in der Fehlzählrate); m01/m03 «inkorrekt» als
  eigene Kategorie.

### 1.2 Personentrennung

| Quelle | Entwicklung | Kalibrierung | Test (gesperrt) |
|---|---|---|---|
| M (wie R13-B, `referenz/split-m.json`) | S02 S03 S04 S05 S09 S11 | S07 S10 | S01 S06 S08 |
| F (`mehrfach/split-f.json`, gleiches Verfahren, Seed 20261220) | F01 F03 F04 F08 F09 | F02 F07 | F05 F06 F10 |
| S (Rezeptindex) | Rest | Index mod 5 = 1 | Index mod 5 = 0 |

Testfälle werden ohne Freigabe weder geplant noch geladen (`ladeSatz` und
`pruefsatz` verweigern, Prüffall «Sperre»); die CLI kennt keine Freigabe, sie
gehört in die Endauswertung (R13-Q). Für F wurde die Trennung nur aus den
Personenkennungen der Dateinamen gezogen, vor jeder Auswertung.

## 2. Fälle

Herkunft je Fall: **real** (zeitlich unverändert), **real_veraendert** (reale
Aufnahme nach einem dokumentierten Wiedergabeplan, `abspielen.mjs`),
**synthetisch**. Klasse: **positiv** (eigene Regel), **negativ** (keine wahre
Wiederholung für die gewählte Regel), **verwandt** (getrennt). Für M und F
immer: Projektion seitlich rechts (sofern nicht anders genannt), 30 Bilder/s,
Rauschen σ = 0,4 % Bildhöhe (Annahme, wie R13-B). Dieselbe Aufnahme hat unter
verschiedenen Regeln dasselbe Rauschen.

| Kategorie | Quelle | Herkunft | Klasse | Veränderung (jede im Manifest je Fall) |
|---|---|---|---|---|
| satz_roh | M | real | positiv | keine; gewertet im Fenster der inneren Wdh. 2…n−1 (Zuschnitt der Aufnahme, R13-B §1) |
| satz_roh | F | real | positiv | keine; alle 10 Wdh. |
| inkorrekt | F | real | positiv | keine; absichtlich fehlerhaft ausgeführt |
| satz | M, F | real_veraendert | positiv | Zuschnitt auf vollständige Wdh., 1,5 s Stand (Randbild gehalten); Ansichten seitlich rechts/links, vorn, schräg 45° (F ohne schräg) |
| teilsatz | M | real_veraendert | positiv | 1–10 aufeinanderfolgende Wdh. (wechselnde Zahlen, bricht die Median-Vergleichsgröße) |
| pause | M | real_veraendert | positiv | zwei Pausen 2/5/12 s an Wiederholungsgrenzen (Bild gehalten) |
| tempo | M | real_veraendert | positiv | Zeitdehnung 0,5 (doppelt so schnell, ≈ 1,2 s je Wdh.) und 1,6 |
| abbruch | M | real_veraendert | positiv | 3 Wdh., dann Abstieg bis 30 % bzw. 50 % der Abstiegszeit und rückwärts zurück (als Teilwdh. markiert) |
| stehen | M | real_veraendert | negativ | Standbild 12 s (nur Rauschen) |
| nur_abbruch | M | real_veraendert | negativ | zwei abgebrochene Wdh. (50 % / 30 %) |
| federn | M | real_veraendert | negativ | vier Federbewegungen (15 %) |
| fremde_regel | M | real_veraendert | negativ | Goblet-Kniebeugen unter deadlift, hip_hinge, kettlebell_swing |
| fremde_bewegung | F | real | negativ | Hürdenschritt, Beinheben, Schulterübungen, tiefe Kniebeuge/Ausfallschritt unter fremden Regeln |
| verwandte_regel | M, F | real(_veraendert) | verwandt | z. B. Kniebeuge unter lunge, Aufstehen unter back_squat |
| satz_variabel, tempo, pause, vor_nach, teilwdh, aussetzer, verdeckung, perspektive | S | synthetisch | positiv | Generator: 1–12 Wdh., Tempo 0,55–1,8, Unterbrechungen, Vorbereitung/Kamera/Nachbereitung, Teil- und Federwdh., Lücken, Verdeckung, andere Ansichten |
| stoerung | S | synthetisch | negativ | 13 Störungen (Stehen, Aufheben, Einrichten, Kamera versetzt, zweite Person …) unter 6 Regeln |
| nur_teilwdh | S | synthetisch | negativ | Vorbereitung und drei abgebrochene Wdh. (25/45/15 %) |
| fremde_uebung | S | synthetisch | negativ/verwandt | Schwerpunktübung unter der Regel einer anderen |

Schwerpunktübungen (Auftrag §3): Kniebeuge, Hip Hinge/RDL, Kreuzheben,
Ausfallschritt, Kettlebell-Schwung – synthetisch alle, real Kniebeuge (M, F)
und Ausfallschritt (F). Für Hinge, RDL und Schwung gibt es keinen geladenen
realen Mehrfachdatensatz mit unabhängiger Referenz.

<!-- UMFANG -->

## 3. Kennzahlen (`kennzahlen.mjs`)

- **Zuordnung** Zählung ↔ Wiederholung: `vergleicheZaehlung` aus
  `src/domain/motionValidation.ts` (dieselbe wie R13-B), immer im aktuellen
  Stand, auch wenn eine ältere Variante zählt. Eine Zählung gehört zu einer
  markierten Wiederholung, wenn sie zwischen deren Beginn und Ende + Nachlauf
  liegt; Nachlauf = min(1 s, 0,6 × mittlere Wiederholungsdauer des Falls);
  eins zu eins, gierig nach frühestem Fensterende. Übrige Zählungen sind
  falsch positiv, nach Ort getrennt (doppelt, Teilwiederholung, Abschnitt des
  Generators, außerhalb).
- **Je Satz:** exakt (gezählt = wahr und jede Zählung zugeordnet), MAE und
  Bias der Satzzahl, Anteil über- bzw. unterzählt.
- **Je Ereignis:** Präzision, Trefferquote, F1; Zeitfehler Beginn, Umkehrpunkt,
  Ende (Wiederholung der Variante gegen Marke) und Zählzeitpunkt gegen Ende
  (Bias, MAE, P95 in ms).
- **Bewusst abgelehnt:** die Variante zählt nichts und nennt einen Grund
  (KYDON: ein Zyklus «nicht bewertbar», z. B. Ansicht). Abgelehnte Fälle
  stehen nicht in «auswertbar»; ihr Anteil eigens. `exaktAlle` zählt sie als 0.
- **Negativ:** Fehlzählrate = Anteil der Fälle mit mindestens einer Zählung;
  Zählungen je Fall und je Minute.
- **Aufschlüsselung** je Herkunft, darin je Quelle, Kategorie, Übung,
  Perspektive, Gruppe und Person.
- **Unsicherheit:** Wilson-Intervall (95 %) für Anteile, Perzentil-Bootstrap
  über Personen (1 000 Ziehungen, Keim 20261220) für exakt, F1 und
  Trefferquote. Synthetische «Personen» sind die Körperbauten.
- **Vergleichsgrößen:** konstant 1 und Median der wahren Satzlänge der
  Entwicklungsfälle derselben Quelle und Herkunft (nie aus der bewerteten Menge).
- **Ziele** (§9) als Vergleich: Präzision und Trefferquote ≥ 97 %, exakt
  ≥ 95 %, Trefferquote je Person ≥ 90 %, Fehlzählrate < 1 %. «Gesichert» heißt:
  die Wilson-Grenze liegt auf der richtigen Seite.

<!-- ERGEBNISSE -->

## 6. Schnittstelle für K und H

```bash
npm run motion:mehrfach -- --variante tools/motion-validation/varianten/meine.ts --name k-seite-stabil
npm run motion:mehrfach -- --kydon-wurzel /pfad/zu/stand --name anderer-stand
npm run motion:mehrfach -- --quellen M,F --gruppen entwicklung   # Teilmengen
```

Schwere Läufe über `flock /home/user/kydon-daten/_rechenlauf.lock …`. Ein
ganzer Lauf dauert auf einer CPU wenige Minuten (alles Node, keine Posen).

**Variante** = ES-Modul (`.mjs`/`.js` direkt, `.ts` wird mit esbuild gebündelt;
`@kydon/<pfad>` zeigt auf `src/<pfad>` des Stands, Standard dieses Repository):

```ts
export const name = 'meine-variante'
export function zaehle(
  bilder: { t: number; punkte: { x: number; y: number; visibility?: number }[] | null }[], // 33 Punkte, ohne Tiefe wie in der App
  o: { regel: string; seitenverhaeltnis: number },                                           // Katalog-Id der Regel
): {
  ereignisse: number[]                                         // Zeitpunkte (s), zu denen die Zahl steigt
  wdh?: { startT: number; turnT: number | null; endT: number }[] // je Zählung, gleiche Reihenfolge (für Zeitfehler)
  abgelehnt?: string | null                                    // Grund, wenn bewusst nicht bewertet
}
```

Vorlage: `mehrfach/kydon-variante.ts` (der unveränderte App-Zähler). Programmatisch:
`import { werteAus } from 'tools/motion-validation/mehrfach/index.mjs'` →
`{ ergebnisse, bericht }`; `werteFallAus(fall, aufnahme, variante, vergleiche)`
für Einzelfälle.

**Ausgaben** je Lauf `<name>`:

- `/home/user/kydon-daten/_ergebnisse/r13-20v/<name>/faelle.json` – je Fall
  (Rohwerte, außerhalb des Repositorys);
- `…/<name>/bericht.json` – Kennzahlen (`schema kydon.r13-20.mehrfach.v1`,
  `art: "mehrfach"`), mit `--repo` auch `docs/r13/mehrfach/<name>.json`;
- Dashboard (`_ergebnisse/berichte/r13-20v-<name>-*.json`): `uebersicht`,
  `verfahrensvergleich` (F1, exakt, MAE, abgelehnt, Fehlzählrate je Übung und
  Herkunft), `verwechslungsmatrix` je Herkunft (Satzzahl wahr gegen gezählt,
  in Klassen), mit `--vergleich <bericht.json>` auch `alt-neu`.

**Prüfsatz-Treue:** `manifest.json` hält je Fall einen Hash über Bilder und
Marken. Jeder Lauf meldet `hashAbweichungen`; ≠ 0 heißt, Daten, Plan,
Projektion oder Generator haben sich geändert – dann sind Läufe nicht mehr
vergleichbar. `npm run motion:mehrfach -- --manifest` schreibt das Manifest
neu (nur mit Begründung).

**Regeln für Varianten (aus dem Auftrag):** Schwellen nur an der Entwicklung
einstellen; Kalibrierung nur für feste Versätze bzw. eine Endauswahl; die
Testgruppen bleiben gesperrt. Wer an den Negativen oder an `real_veraendert`
einstellt, berichtet das. Ergebnisse je Herkunft getrennt lesen.
