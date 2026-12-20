# R12.3 Negativprüfung der Übungserkennung und Validierungsrahmen

Stand 20.12.2026, Paket R12.3 (technischer Teil von R12.14). Alle Zahlen in
diesem Dokument stammen aus **künstlichen Bewegungen** (Herkunft
`synthetisch`). Sie zeigen, wie sich der Kamerazähler der App auf diesen
Daten verhält — sie sind **keine Validierung** an echten Menschen und
belegen höchstens **Stufe 3** («synthetisch geprüft»).

| Baustein | Datei | Stufe |
|---|---|---|
| Bewegungsgenerator (Körpermodell, 28 Übungen, 13 Störungen, Kamera, Bildzeit) | `tests/motion/*.ts` | 2 implementiert, mit eigenen Prüffällen (Plausibilität), nicht an echten Bewegungen kalibriert |
| Validierungsrahmen (Zählung, Winkel, Phasen, Tempo, Fehlerverteilung, Herkunft) | `src/domain/motionValidation.ts` | 2 implementiert und geprüft (`tests/motion/validierung.spec.ts`) |
| Importformat für reale Aufnahmen `kydon.bewegung.v1` | `src/domain/motionValidation.ts` | 1–2: Leser und Auswertung fertig, **noch keine einzige reale Probe** |
| Verwechslungsmatrix gegen den aktuellen Zähler | `tests/motion/matrix.ts`, `docs/r12/verwechslungsmatrix.json` | Bericht; Zähler damit **Stufe 3** |

## 1. Ein Befehl

```bash
KYDON_NO_SERVER=1 MOTION_MATRIX=1 npx playwright test tests/motion/matrix.spec.ts --project=phone --workers=1
```

Dauer etwa 6–8 Minuten (ein Kern). Schreibt `docs/r12/verwechslungsmatrix.json`
und den Zahlenteil in Abschnitt 6 dieses Dokuments neu (zwischen den
Markierungen). Die Ausgabe enthält keine Zeitstempel: bei gleichem Code ist
sie Byte für Byte gleich. Der Kopf nennt den **Stand des Zählers** (Prüfsumme
über `repCounter.ts`, `smoothing.ts`, `cameraExercises.ts` und
`src/domain/motionModels/**`) und den Stand des Generators — so ist nach der
Integration von R12.2 sichtbar, gegen welchen Zähler gemessen wurde.

Ohne `MOTION_MATRIX=1` läuft ein kleiner Durchgang (4 Aufnahmen in Teil A),
der nur Aufbau, Herkunft und Wiederholbarkeit prüft. Weitere Prüffälle:

```bash
KYDON_NO_SERVER=1 npx playwright test tests/motion/ --project=phone --workers=1
```

**Keine Prüffälle mit Erwartungen an die Zählgenauigkeit**: die Matrix ist
ein Bericht. Abnahmegrenzen setzt der Koordinator nach der Integration von
R12.2; dafür eignen sich die Zellen der Diagonale (Trefferquote, Genauigkeit)
und die Zellen «fremde Regel × Übung» (Quote).

## 2. Aufbau

| Datei | Aufgabe |
|---|---|
| `tests/motion/mathe.ts` | Vektoren, Drehungen, Zufall mit Keim, Verlauf mit minimalem Ruck |
| `tests/motion/koerper.ts` | Körpermodell, Körperbauten, Vorwärtskinematik, 33 Punkte wie die Pose-Erkennung, wahre 3D-Gelenkwinkel, Schwerpunkt |
| `tests/motion/haltung.ts` | Haltungen aus Sagittalwinkeln, Bein- und Arm-IK, Mischen, Gleichgewicht |
| `tests/motion/uebungen.ts` | 28 Übungen als Verlauf über den Bewegungsweg s ∈ [0, 1] |
| `tests/motion/stoerungen.ts` | 13 Störungen (Aufheben, Ablegen, Hinsetzen/Aufstehen, Gehen, Satzvorbereitung, Trinken, Handy, Handtuch, Dehnen, Zufallsbewegungen, Kamera versetzt, zweite Person, Stehen) |
| `tests/motion/kamera.ts` | Lochkamera, Sichtbarkeit, Rauschen, Ausreißer, Verdeckung |
| `tests/motion/aufnahme.ts` | Szenario → Bildfolge mit Wahrheit (Wiederholungen, Phasen, Abschnitte, Verdeckungen, Personenwechsel, Winkel je Bild) |
| `tests/motion/zaehler.ts` | **einziger** Anschluss an den Zähler, nur über dessen öffentliche Schnittstelle (`cameraRuleFor`, `startCounter`, `stepCounter`, `finishCounter`, `missingPoints`, `bestAngle`) |
| `tests/motion/matrix.ts` | Prüfstand Teil A/B/C, Ausgabe JSON und Markdown |
| `src/domain/motionValidation.ts` | reiner Validierungsrahmen, Importformat |

**Unabhängigkeit vom Zähler.** Der Generator ist nach der Bewegung gebaut
(Gelenkkinematik, Körperproportionen), nicht nach den Regeln in
`repCounter.ts`/`cameraExercises.ts`. Keine Schwelle, kein Winkelbereich und
keine Ansicht des Zählers wird im Generator verwendet; der Zähler wird nur
zum Auswerten aufgerufen. Wer den Zähler an diesen Daten nachstellt, läuft
Gefahr, ihn an den Generator anzupassen (Überanpassung) — Abschnitt 8.

## 3. Generator: Annahmen und Quellen

**Körpermodell.** Starre Segmente, Längen als Anteil der Körperhöhe H nach
Drillis & Contini (1966), wiedergegeben in Winter (2009), *Biomechanics and
Motor Control of Human Movement*, 4. Aufl., Abb. 4.1: Oberarm 0,186 H,
Unterarm 0,146 H, Hand 0,108 H, Oberschenkel 0,245 H, Unterschenkel 0,246 H,
Fuß 0,152 H, Knöchelhöhe 0,039 H, Schulterbreite 0,259 H. Massenanteile für
den Schwerpunkt nach Dempster (1955), wiedergegeben in Winter (2009), Tab. 4.1.
Schulterstellung in Elevationsebene und Elevation in Anlehnung an die
ISB-Empfehlung (Wu et al. 2005, *J Biomech* 38:981–992). Die Hüftbreite
zwischen den Hüftpunkten (0,6 · 0,191 H) und die Lage der Hand- und
Gesichtspunkte sind **eigene Annahmen** (die Pose-Erkennung setzt ihre
Hüftpunkte innerhalb des Beckens).

**Körperbauten** (Abweichungen von den Anteilen sind Annahmen, um die
Spannweite zu prüfen, keine Bevölkerungsdaten): mittel 1,75 m; langbeinig
1,82 m (Beine × 1,07, Rumpf × 0,92); langer Rumpf 1,68 m (Beine × 0,94,
Rumpf × 1,08, Arme × 0,95); groß, lange Arme 1,95 m (Arme × 1,08); klein und
breit 1,58 m (Breite × 1,12, Beine × 0,97).

**Bewegungen.** Jede Übung ist ein Verlauf über den Bewegungsweg s ∈ [0, 1]
mit Ausgangsstellung, Umkehrpunkt und Rückweg; die Zeit läuft mit einem
Profil minimalen Rucks (Flash & Hogan 1985, *J Neurosci* 5:1688–1703), bei
Gewichtheben und Würfen linear über Stützstellen. Gelenkwinkel in Ausgangs-
und Umkehrstellung sind **Bauwerte des Generators** (in
`tests/motion/generator.spec.ts` als `ZIEL` festgehalten), keine Idealwinkel
und keine Normen; sie sind so gewählt, dass die Bewegung erkennbar
ausgeführt wird, und werden mit realen Aufnahmen (R12.17) nachgestellt.
Stehende Übungen mit Last halten den Schwerpunkt (Körper plus Last) über dem
Mittelfuß (Bisektion über die Rumpf- bzw. Schienbeinneigung). Die Flughöhe
beim Strecksprung folgt aus der Flugzeit nach h = g·t²/8 (Bosco et al. 1983,
*Eur J Appl Physiol* 50:273–282). Tempo schwankt je Wiederholung (±8 %), der
konzentrische Weg wird je Wiederholung um 3 % langsamer (Ermüdung, Annahme).

| Übung (Generator) | Bibliothek | Regel der App | Modellierung |
|---|---|---|---|
| bizepscurl | EX_STR_ACC_030 | biceps_curl | stehend, beidarmig, Ellbogen ~170° → ~42° |
| kabelrudern | EX_STR_ACC_026 | pattern_pull | sitzend, Ellbogen bis hinter den Rumpf, Rumpf von 16° vor auf 6° zurück |
| rudern_vorgebeugt | EX_STR_BAR_006 | bent_over_row | Rumpf 55° vorgeneigt |
| butterfly | EX_STR_ACC_029 | pattern_push | sitzend, waagerechte Adduktion, Ellbogen leicht gebeugt fest |
| clean_and_jerk | EX_OLY_069 | pattern_push | Umsetzen und Schwungstoßen **ohne** Ausfallschritt (Annahme) |
| kb_clean_press | EX_KB_080 | pattern_push | einarmig |
| medizinball_brustwurf | EX_COND_127 | pattern_push | **stehend** (Bibliothek: aus dem Knien) |
| kniebeuge, frontkniebeuge | EX_STR_BAR_001/002 | back_squat, front_squat | Knie ~177° → ~46°, Schwerpunkt mit Last über dem Mittelfuß |
| kreuzheben, rumaenisches_kreuzheben | EX_STR_BAR_003/004 | deadlift, hip_hinge | Stange senkrecht über dem Mittelfuß bzw. Hüftbeugung bei leicht gebeugtem Knie |
| schulterdruecken | EX_STR_ACC_020 | shoulder_press | Kurzhanteln, Ellbogen ~80° → ~176° |
| bankdruecken | EX_STR_BAR_005 | bench_press | Rückenlage auf der Bank |
| klimmzug, latzug | EX_BW_035, EX_STR_ACC_027 | pull_up, lat_pulldown | Hände an der Stange fest bzw. Körper fest |
| ausfallschritt, step_up | EX_STR_BAR_016/017 | lunge, pattern_squat | wechselseitig |
| hip_thrust, glute_bridge | EX_STR_BAR_011, EX_BW_046 | hip_thrust, pattern_hinge | Glute Bridge **beidbeinig** (Bibliothek: einbeinig) |
| hampelmann | — | jumping_jack | nur Kameraregel |
| seitheben | EX_STR_ACC_032 | **keine** | Abduktion bis ~100° |
| strecksprung | EX_PLYO_067 | squat_jump | Ausholen, Flug, Landung mit Abfangen |
| liegestuetz | EX_BW_034 | push_up | Hände flach am Boden |
| kettlebell_swing | EX_KB_078 | kettlebell_swing | Hüftschwung, Arme bis Schulterhöhe |
| dips, situp, crunch, thruster | EX_BW_037, —, —, EX_OLY_076 | dip, sit_up, crunch, thruster | |

**Kamera.** Lochkamera mit 60° Bildwinkel über die lange Seite, Hochformat
720×960 bzw. Querformat 960×720, Blick waagerecht auf die Person, Abstand
automatisch so, dass alle Gelenke mit Rand ins Bild passen (1,8–7 m).
Ansicht über den Azimut: frontal 0°, schräg 45°, seitlich 90° (linke
Körperseite zur Kamera), seitlich rechts −90°, schräg hinten 135°.
**Sichtbarkeit** (Annahme, kein Modell der Pose-Erkennung): kameranahe Punkte
hoch, im reinen Profil die kameraferne Seite um 0,45, Punkte außerhalb des
Bildes 0,03–0,2, verdeckte Punkte 0,05–0,35. **Rauschen**: zeitlich
korreliert (Zeitkonstante 0,1 s), als Anteil der Körperhöhe im Bild
(Grundeinstellung 0,4 %), dazu seltene Ausreißer (0,1 % der Punkte). Die
z-Koordinate folgt der Tiefe relativ zur Hüftmitte.

**Bildzeit.** Nennrate mit Schwankung (Grundeinstellung 30 B/s ± 10 %),
verlorene Bilder, Lücken (Poisson), Bilder ohne erkannte Person.

**Störungen.** Ruhe, Vorbereitung (Übergang in die Ausgangsstellung),
Nachbereitung, Störungen vor, während und nach dem Satz, Teilwiederholungen
(Wegeanteil 0,3/0,5/0,7), verdeckte Körperteile, zweite Person (läuft 1,2 m
vor der Kamera durchs Bild, die Erkennung springt mit Flackern an den
Rändern auf sie), versetzte Kamera (2,5 s Wackeln, neue Lage). Übergänge
mischen Gelenkwinkel, Segmentlängen bleiben gleich.

**Wahrheit je Aufnahme.** Wiederholungen (Beginn, Umkehr, Rückweg, Ende,
vollständig/Teil, Seite, konzentrischer Weg und Dauer), Phasen, Abschnitte
(Ruhe, Vorbereitung, Übergang, Satz, Teilwiederholung, Störung,
Nachbereitung), Verdeckungsfenster, Personenwechsel, wahre 3D-Winkel je Bild.

**Prüffälle des Generators** (`tests/motion/generator.spec.ts`, 15): konstante
Segmentlängen in jeder Haltung, in Übergängen und Störungen (alle
Körperbauten); kein Punkt unter dem Boden, Füße stehender Übungen am Boden;
Winkel in Ausgangs- und Umkehrstellung je Übung; Monotonie einfacher Wege;
Butterfly-Geometrie; Strecksprung hebt ab; Person im Bild; Bildwinkel im
Profil ≈ wahrer Winkel (mittlerer Fehler < 5°); Sichtbarkeit nah/fern;
Bildzeit; Wahrheit konsistent; zweite Person; gleicher Keim = gleiche
Aufnahme; Herkunft `synthetisch`.

## 4. Validierungsrahmen (`src/domain/motionValidation.ts`)

Rein (kein React, Netz, Speicher, DOM). Alle Vergleiche nehmen Werte mit
bekannter Herkunft.

- **Zählung** `vergleicheZaehlung(markiert, ereignisse, {abschnitte})`: eine
  Zählung gehört zu einer Wiederholung, wenn sie zwischen deren Beginn und
  Ende plus Nachlauf liegt (Nachlauf 1 s, höchstens 60 % der mittleren
  Wiederholungsdauer). Zuordnung eins zu eins nach frühestem Fensterende
  (größtmögliche Zahl richtiger Zuordnungen). Ergebnis: richtig, falsch
  gezählt, übersehen, davon doppelt, Teilwiederholung gezählt, Ort jeder
  Fehlzählung (Abschnitt, Personenwechsel, Verdeckung), Verzögerung;
  `quoten` liefert Trefferquote (richtig/wahr) und Genauigkeit
  (richtig/gezählt).
- **Geschätzt gegen bekannt** `abweichung(paare)`: systematische Abweichung,
  Standardabweichung, mittlerer absoluter und quadratischer Fehler, 95.
  Perzentil, größter Fehler, Übereinstimmungsgrenzen bias ± 1,96 · sd nach
  Bland & Altman (1986, *Lancet* 327:307–310). Für Winkel, Dauern, Tempo.
- **Phasen** `vergleichePhasen(markiert, erkannt)`: je Art Zuordnung nach
  größter Überlappung, Fehler von Beginn, Ende, Dauer.
- **Fehlerverteilung** `verteilung(punkte, merkmal)` je Übung, Bedingung,
  Körperbau.
- **Herkunft** `synthetisch` | `real` | `referenz`; jede zusammenfassende
  Funktion bricht bei gemischter Herkunft ab (`HerkunftGemischt`),
  `nachHerkunft` trennt. Höchste belegbare Stufe: synthetisch 3, real 4,
  referenz 5; Stufe 6 folgt nie aus Daten allein.
- **Messsystem der Referenz** (Hinweis R12.14): `generator`, `hand`,
  `annotation`, `kontaktmatte`, `encoder`, `lichtschranke`, `markerbasiert`,
  `sonstiges`. **Lizenzklasse** der Daten: P Produktentwicklung erlaubt, I nur
  interne Validierung nach Prüfung, N nicht kommerziell, U unklar — wird
  geführt und geprüft, nicht entschieden. Es ist derzeit **kein externer
  Datensatz freigegeben**; der Prüfstand nutzt nur eigene synthetische
  Sequenzen.

## 5. Importformat für reale Aufnahmen (`kydon.bewegung.v1`)

Für den Echtgeräte-Prüfmodus (R12.17) und Auswertungen am Rechner. Eine
Probe enthält **kein Video und keine Körperpunkte je Bild** (der Leser weist
Felder wie `video`, `bilder`, `frames`, `landmarks`, `punkte`, `skelett`
ab), nur Zeitpunkte, Markierungen und einzelne Vergleichswerte. Zeiten in
Sekunden ab Aufnahmebeginn.

```json
{
  "format": "kydon.bewegung.v1",
  "herkunft": "real",
  "messsystem": "hand",
  "lizenz": "P",
  "aufnahme": { "id": "2026-12-21-a1", "aufgenommen": "2026-12-21T09:30:00Z", "geraet": "Telefon, Rückkamera, Stativ", "appStand": "<commit>", "ansicht": "seitlich", "bildrate": 30, "seitenverhaeltnis": 0.75, "bedingungen": { "licht": "Halle", "abstand": "3 m" } },
  "uebung": { "ausgefuehrt": "EX_STR_ACC_026_KABEL_RUDERN_SITZEND", "regel": "biceps_curl" },
  "markierung": {
    "durch": "Prüfer, Video nachgezählt",
    "wiederholungen": [{ "start": 2.1, "ende": 4.0 }, { "start": 4.3, "ende": 6.2, "vollstaendig": false }],
    "phasen": [{ "art": "konzentrisch", "von": 2.1, "bis": 2.9 }],
    "abschnitte": [{ "art": "vorbereitung", "von": 0, "bis": 2.1 }]
  },
  "zaehlung": { "ereignisse": [4.2, 6.4], "phasen": [{ "art": "konzentrisch", "von": 2.2, "bis": 3.0 }] },
  "winkel": [{ "t": 3.0, "gelenk": "ellbogen_links", "geschaetzt": 74, "wahr": 70 }],
  "geschwindigkeit": [{ "wdh": 0, "einheit": "m/s", "geschaetzt": null, "wahr": 0.61 }]
}
```

`leseBewegungsprobe(json)` prüft und liefert alle Fehler auf einmal;
`werteProbeAus(probe)` vergleicht; `probenMatrix(auswertungen)` fasst Proben
**derselben** Herkunft zur Verwechslungsübersicht «gewählte Regel ×
ausgeführte Bewegung» zusammen. Pflicht sind `format`, `herkunft`,
`messsystem`, `lizenz`, `aufnahme.id`, `uebung.ausgefuehrt`, `uebung.regel`,
`markierung.durch`, `markierung.wiederholungen`, `zaehlung.ereignisse`.
`markierung.durch` nennt eine Rolle, keinen Namen.

**Was R12.17 dafür liefern muss:** je Satz die Zeitpunkte, zu denen die
angezeigte Zahl stieg, die gewählte Regel und die tatsächlich ausgeführte
Übung, Ansicht und Bildrate; die Markierung von Hand (Live-Mitzählen mit
Zeitstempel oder Nachzählen am Video, das auf dem Gerät bleibt).

## 6. Ergebnisse gegen den aktuellen Zähler

<!-- matrix:anfang (erzeugt von tests/motion/matrix.spec.ts, nicht von Hand ändern) -->

Stand Zähler `3c4e5efda413d3db`, Generator `4468f4f52fb9ab16` — Herkunft **synthetisch**, höchstens Stufe 3. Rohdaten: `docs/r12/verwechslungsmatrix.json`.

### Teil A — Eigene Regel (Diagonale), 6 Läufe je Übung

Je Ansicht: gezählt/wahr (davon richtig). Gezählt über wahr heißt Doppel- oder Fehlzählung, darunter übersehen.

| Übung | Regel der App | wahr | gezählt | richtig | falsch (doppelt) | übersehen | Trefferquote | Genauigkeit | seitlich | frontal | schraeg |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| bizepscurl | biceps_curl | 48 | 48 | 48 | 0 (0) | 0 | 100 % | 100 % | 16/16 (16) | 16/16 (16) | 16/16 (16) |
| kabelrudern | pattern_pull | 48 | 32 | 32 | 0 (0) | 16 | 67 % | 100 % | 16/16 (16) | 0/16 (0) | 16/16 (16) |
| rudern_vorgebeugt | bent_over_row | 48 | 48 | 48 | 0 (0) | 0 | 100 % | 100 % | 16/16 (16) | 16/16 (16) | 16/16 (16) |
| butterfly | pattern_push | 48 | 98 | 48 | 50 (48) | 0 | 100 % | 49 % | 33/16 (16) | 33/16 (16) | 32/16 (16) |
| clean_and_jerk | pattern_push | 48 | 96 | 48 | 48 (48) | 0 | 100 % | 50 % | 32/16 (16) | 32/16 (16) | 32/16 (16) |
| kb_clean_press | pattern_push | 48 | 62 | 16 | 46 (46) | 32 | 33 % | 26 % | 0/16 (0) | 62/16 (16) | 0/16 (0) |
| medizinball_brustwurf | pattern_push | 48 | 44 | 42 | 2 (2) | 6 | 88 % | 96 % | 14/16 (14) | 16/16 (14) | 14/16 (14) |
| kniebeuge | back_squat | 48 | 48 | 48 | 0 (0) | 0 | 100 % | 100 % | 16/16 (16) | 16/16 (16) | 16/16 (16) |
| frontkniebeuge | front_squat | 48 | 48 | 48 | 0 (0) | 0 | 100 % | 100 % | 16/16 (16) | 16/16 (16) | 16/16 (16) |
| kreuzheben | deadlift | 48 | 32 | 32 | 0 (0) | 16 | 67 % | 100 % | 16/16 (16) | 0/16 (0) | 16/16 (16) |
| rumaenisches_kreuzheben | hip_hinge | 48 | 48 | 48 | 0 (0) | 0 | 100 % | 100 % | 16/16 (16) | 16/16 (16) | 16/16 (16) |
| schulterdruecken | shoulder_press | 48 | 34 | 32 | 2 (0) | 16 | 67 % | 94 % | 16/16 (16) | 16/16 (16) | 2/16 (0) |
| bankdruecken | bench_press | 48 | 48 | 48 | 0 (0) | 0 | 100 % | 100 % | 16/16 (16) | 16/16 (16) | 16/16 (16) |
| klimmzug | pull_up | 48 | 49 | 48 | 1 (0) | 0 | 100 % | 98 % | 16/16 (16) | 16/16 (16) | 17/16 (16) |
| latzug | lat_pulldown | 48 | 52 | 48 | 4 (0) | 0 | 100 % | 92 % | 16/16 (16) | 20/16 (16) | 16/16 (16) |
| ausfallschritt | lunge | 48 | 92 | 48 | 44 (44) | 0 | 100 % | 52 % | 30/16 (16) | 45/16 (16) | 17/16 (16) |
| step_up | pattern_squat | 48 | 34 | 18 | 16 (16) | 30 | 38 % | 53 % | 16/16 (8) | 2/16 (2) | 16/16 (8) |
| hip_thrust | hip_thrust | 48 | 45 | 45 | 0 (0) | 3 | 94 % | 100 % | 16/16 (16) | 13/16 (13) | 16/16 (16) |
| glute_bridge | pattern_hinge | 48 | 42 | 42 | 0 (0) | 6 | 88 % | 100 % | 14/16 (14) | 14/16 (14) | 14/16 (14) |
| hampelmann | jumping_jack | 48 | 48 | 48 | 0 (0) | 0 | 100 % | 100 % | 16/16 (16) | 16/16 (16) | 16/16 (16) |
| strecksprung | squat_jump | 48 | 64 | 32 | 32 (32) | 16 | 67 % | 50 % | 32/16 (16) | 0/16 (0) | 32/16 (16) |
| liegestuetz | push_up | 48 | 48 | 48 | 0 (0) | 0 | 100 % | 100 % | 16/16 (16) | 16/16 (16) | 16/16 (16) |
| kettlebell_swing | kettlebell_swing | 48 | 32 | 32 | 0 (0) | 16 | 67 % | 100 % | 16/16 (16) | 0/16 (0) | 16/16 (16) |
| dips | dip | 48 | 32 | 32 | 0 (0) | 16 | 67 % | 100 % | 16/16 (16) | 0/16 (0) | 16/16 (16) |
| situp | sit_up | 48 | 32 | 32 | 0 (0) | 16 | 67 % | 100 % | 16/16 (16) | 0/16 (0) | 16/16 (16) |
| crunch | crunch | 48 | 48 | 48 | 0 (0) | 0 | 100 % | 100 % | 16/16 (16) | 16/16 (16) | 16/16 (16) |
| thruster | thruster | 48 | 48 | 48 | 0 (0) | 0 | 100 % | 100 % | 16/16 (16) | 16/16 (16) | 16/16 (16) |

Ohne Kameraregel (in der App nicht zählbar): seitheben.

### Teil A — Verwechslungen: fremde Regeln, die eine andere Übung zählen

Quote = Zählungen der gewählten Regel / wahre Wiederholungen der tatsächlich ausgeführten Übung (alle drei Ansichten). 100 % heißt: jede Wiederholung der anderen Übung wird als eigene gezählt. Aufgeführt: Quote ≥ 50 %; verwandte Regeln (V) nicht.

| ausgeführt | eigene Regel | fremde Regeln mit Quote ≥ 50 % |
|---|---|---|
| bizepscurl | biceps_curl | bench_press 100 %, bent_over_row 100 %, dip 100 %, lat_pulldown 100 %, pattern_pull 100 %, pattern_push 100 %, pull_up 100 %, push_up 100 %, shoulder_press 88 % |
| kabelrudern | pattern_pull | bench_press 67 %, biceps_curl 67 %, dip 67 %, lat_pulldown 67 %, pattern_push 67 %, pull_up 67 %, push_up 67 %, shoulder_press 67 % |
| rudern_vorgebeugt | bent_over_row | bench_press 100 %, biceps_curl 100 %, dip 100 %, lat_pulldown 100 %, pattern_push 100 %, pull_up 100 %, push_up 100 %, shoulder_press 88 % |
| butterfly | pattern_push | bench_press 204 %, bent_over_row 204 %, biceps_curl 204 %, dip 204 %, lat_pulldown 204 %, pattern_pull 204 %, pull_up 204 %, push_up 204 %, shoulder_press 133 % |
| clean_and_jerk | pattern_push | bench_press 200 %, bent_over_row 200 %, biceps_curl 200 %, dip 200 %, lat_pulldown 200 %, pattern_pull 200 %, pull_up 200 %, push_up 200 %, back_squat 185 %, front_squat 185 %, lunge 185 %, pattern_squat 185 %, squat_jump 185 %, thruster 185 %, shoulder_press 158 %, hip_hinge 142 %, kettlebell_swing 142 %, pattern_hinge 142 %, sit_up 142 %, deadlift 133 %, hip_thrust 133 %, jumping_jack 100 %, crunch 63 % |
| kb_clean_press | pattern_push | bench_press 129 %, bent_over_row 129 %, biceps_curl 129 %, dip 129 %, lat_pulldown 129 %, pattern_pull 129 %, pull_up 129 %, push_up 129 %, jumping_jack 88 %, hip_hinge 67 %, kettlebell_swing 67 %, pattern_hinge 67 %, sit_up 67 %, crunch 63 %, deadlift 63 %, hip_thrust 63 % |
| medizinball_brustwurf | pattern_push | shoulder_press 102 %, bench_press 92 %, bent_over_row 92 %, biceps_curl 92 %, dip 92 %, lat_pulldown 92 %, pattern_pull 92 %, pull_up 92 %, push_up 92 % |
| kniebeuge | back_squat | lunge 100 %, pattern_squat 100 %, squat_jump 100 %, hip_hinge 67 %, kettlebell_swing 67 %, pattern_hinge 67 %, sit_up 67 %, deadlift 58 %, hip_thrust 58 % |
| frontkniebeuge | front_squat | lunge 100 %, pattern_squat 100 %, squat_jump 100 %, hip_hinge 71 %, kettlebell_swing 71 %, pattern_hinge 71 %, sit_up 71 % |
| kreuzheben | deadlift | back_squat 75 %, front_squat 75 %, lunge 75 %, pattern_hinge 75 %, pattern_squat 75 %, sit_up 75 %, squat_jump 75 %, thruster 75 %, crunch 67 %, hip_thrust 67 % |
| rumaenisches_kreuzheben | hip_hinge | pattern_hinge 100 %, sit_up 100 %, hip_thrust 73 %, crunch 58 % |
| schulterdruecken | shoulder_press | bench_press 113 %, bent_over_row 113 %, biceps_curl 113 %, dip 113 %, lat_pulldown 113 %, pattern_pull 113 %, pull_up 113 %, push_up 113 % |
| bankdruecken | bench_press | bent_over_row 100 %, biceps_curl 100 %, dip 100 %, lat_pulldown 100 %, pattern_pull 100 %, pattern_push 100 %, pull_up 100 %, shoulder_press 69 % |
| klimmzug | pull_up | bench_press 102 %, bent_over_row 102 %, biceps_curl 102 %, dip 102 %, pattern_pull 102 %, pattern_push 102 %, push_up 102 %, shoulder_press 58 % |
| latzug | lat_pulldown | bench_press 108 %, bent_over_row 108 %, biceps_curl 108 %, dip 108 %, pattern_pull 108 %, pattern_push 108 %, push_up 108 %, shoulder_press 67 % |
| ausfallschritt | lunge | back_squat 192 %, front_squat 192 %, squat_jump 192 %, thruster 192 % |
| step_up | pattern_squat | hip_hinge 75 %, kettlebell_swing 75 %, pattern_hinge 75 %, sit_up 75 %, back_squat 71 %, front_squat 71 %, squat_jump 71 %, thruster 71 % |
| hip_thrust | hip_thrust | deadlift 94 %, crunch 88 %, hip_hinge 81 %, kettlebell_swing 81 %, sit_up 81 %, shoulder_press 54 % |
| glute_bridge | pattern_hinge | deadlift 100 %, crunch 88 %, hip_hinge 88 %, kettlebell_swing 88 %, sit_up 88 % |
| seitheben | – | jumping_jack 100 % |
| strecksprung | squat_jump | lunge 133 %, pattern_squat 133 %, thruster 133 %, hip_hinge 100 %, kettlebell_swing 100 %, pattern_hinge 100 %, sit_up 100 %, deadlift 58 %, hip_thrust 58 % |
| liegestuetz | push_up | bent_over_row 100 %, biceps_curl 100 %, dip 100 %, lat_pulldown 100 %, pattern_pull 100 %, pattern_push 100 %, pull_up 100 %, shoulder_press 88 %, crunch 73 %, deadlift 50 %, hip_hinge 50 %, hip_thrust 50 %, kettlebell_swing 50 %, pattern_hinge 50 %, sit_up 50 % |
| kettlebell_swing | kettlebell_swing | jumping_jack 100 %, pattern_hinge 67 %, sit_up 67 %, crunch 58 %, hip_thrust 58 % |
| dips | dip | bench_press 67 %, bent_over_row 67 %, biceps_curl 67 %, lat_pulldown 67 %, pattern_pull 67 %, pattern_push 67 %, pull_up 67 %, push_up 67 %, shoulder_press 58 % |
| situp | sit_up | bench_press 96 %, bent_over_row 96 %, biceps_curl 96 %, dip 96 %, lat_pulldown 96 %, pattern_pull 96 %, pattern_push 96 %, pull_up 96 %, push_up 96 %, shoulder_press 94 %, hip_hinge 67 %, kettlebell_swing 67 %, pattern_hinge 67 %, deadlift 58 %, hip_thrust 58 %, jumping_jack 58 % |
| thruster | thruster | lunge 100 %, pattern_squat 100 %, squat_jump 100 %, jumping_jack 94 %, hip_hinge 81 %, kettlebell_swing 81 %, pattern_hinge 81 %, sit_up 81 %, bench_press 65 %, bent_over_row 65 %, biceps_curl 65 %, dip 65 %, lat_pulldown 65 %, pattern_pull 65 %, pattern_push 65 %, pull_up 65 %, push_up 65 % |

Fremde Zellen (Regel × Übung) mit mindestens einer Zählung: 369 von 672; mit Quote ≥ 50 %: 239; mit Quote ≥ 90 %: 136.

### Teil A — Störungen ohne Satz (Zählungen je Aufnahme)

| Störung | Regeln mit Zählung (je Aufnahme) |
|---|---|
| stehen | keine |
| aufheben | hip_hinge 1, kettlebell_swing 1, pattern_hinge 1, sit_up 1, back_squat 0,5, front_squat 0,5, lunge 0,5, pattern_squat 0,5, squat_jump 0,5, thruster 0,5 |
| ablegen | hip_hinge 1, kettlebell_swing 1, pattern_hinge 1, sit_up 1, back_squat 0,67, front_squat 0,67, lunge 0,67, pattern_squat 0,67, squat_jump 0,67, thruster 0,67, jumping_jack 0,17 |
| hinsetzen_aufstehen | bench_press 1, bent_over_row 1, biceps_curl 1, dip 1, lat_pulldown 1, pattern_pull 1, pattern_push 1, pull_up 1, push_up 1, back_squat 0,67, front_squat 0,67, hip_hinge 0,67, kettlebell_swing 0,67, lunge 0,67, pattern_hinge 0,67, pattern_squat 0,67, sit_up 0,67, squat_jump 0,67, thruster 0,67, crunch 0,33 |
| gehen | back_squat 1, front_squat 1, lunge 1, pattern_squat 1, squat_jump 1, thruster 1 |
| satzvorbereitung | jumping_jack 2, back_squat 1, front_squat 1, lunge 1, pattern_squat 1, squat_jump 1, thruster 1, bench_press 0,83, bent_over_row 0,83, biceps_curl 0,83, dip 0,83, lat_pulldown 0,83, pattern_pull 0,83, pattern_push 0,83, pull_up 0,83, push_up 0,83, crunch 0,33 |
| trinken | bench_press 2,67, bent_over_row 2,67, biceps_curl 2,67, dip 2,67, lat_pulldown 2,67, pattern_pull 2,67, pattern_push 2,67, pull_up 2,67, push_up 2,67, shoulder_press 2,33 |
| handy | bench_press 1, bent_over_row 1, biceps_curl 1, dip 1, lat_pulldown 1, pattern_pull 1, pattern_push 1, pull_up 1, push_up 1 |
| handtuch | bench_press 1, bent_over_row 1, biceps_curl 1, dip 1, lat_pulldown 1, pattern_pull 1, pattern_push 1, pull_up 1, push_up 1 |
| dehnen | jumping_jack 1, crunch 0,5 |
| zufall | bench_press 7,33, bent_over_row 7,33, biceps_curl 7,33, dip 7,33, lat_pulldown 7,33, pattern_pull 7,33, pattern_push 7,33, pull_up 7,33, push_up 7,33, shoulder_press 3,33, jumping_jack 1,5, hip_hinge 0,67, kettlebell_swing 0,67, pattern_hinge 0,67, sit_up 0,67, crunch 0,33, deadlift 0,17, hip_thrust 0,17 |
| kamera_verstellt | crunch 0,5 |
| zweite_person | crunch 0,33, hip_hinge 0,17, kettlebell_swing 0,17, pattern_hinge 0,17, sit_up 0,17 |

### Teil B — Bedingungen (alle Übungen mit eigener Regel, je Zeile eine Bedingung verändert)

| Bedingung | wahr | gezählt | richtig | falsch | übersehen | davon doppelt | Teilwdh. gezählt | Trefferquote | Genauigkeit | Sätze exakt | Winkelfehler (Median MAE, °) | konz. Dauer (Median MAE, s) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| basis | 216 | 275 | 210 | 65 | 6 | 64 | 0 | 97 % | 76 % | 18/27 | 3,82 | 0,34 |
| ansicht:seitlich | 216 | 231 | 202 | 29 | 14 | 28 | 0 | 94 % | 87 % | 19/27 | 5,49 | 0,36 |
| ansicht:seitlich_rechts | 216 | 247 | 210 | 37 | 6 | 36 | 0 | 97 % | 85 % | 19/27 | 4,82 | 0,36 |
| ansicht:frontal | 216 | 212 | 161 | 51 | 55 | 50 | 0 | 75 % | 76 % | 13/27 | 32,68 | 0,45 |
| ansicht:schraeg | 216 | 224 | 194 | 30 | 22 | 28 | 0 | 90 % | 87 % | 18/27 | 9,41 | 0,48 |
| ansicht:schraeg_hinten | 216 | 213 | 194 | 19 | 22 | 18 | 0 | 90 % | 91 % | 19/27 | 7,15 | 0,34 |
| bildrate:10 | 216 | 248 | 210 | 38 | 6 | 37 | 0 | 97 % | 85 % | 19/27 | 3,69 | 0,35 |
| bildrate:15 | 216 | 256 | 210 | 46 | 6 | 44 | 0 | 97 % | 82 % | 19/27 | 3,72 | 0,26 |
| bildrate:24 | 216 | 271 | 210 | 61 | 6 | 59 | 0 | 97 % | 78 % | 18/27 | 3,42 | 0,31 |
| bildrate:60 | 216 | 267 | 210 | 57 | 6 | 55 | 0 | 97 % | 79 % | 18/27 | 3,53 | 0,35 |
| bildzeit:unregelmaessig | 216 | 267 | 210 | 57 | 6 | 55 | 0 | 97 % | 79 % | 18/27 | 3,68 | 0,43 |
| bildzeit:verlust20 | 216 | 273 | 210 | 63 | 6 | 61 | 0 | 97 % | 77 % | 18/27 | 3,89 | 0,34 |
| bildzeit:luecken | 216 | 272 | 209 | 63 | 7 | 61 | 0 | 97 % | 77 % | 17/27 | 3,55 | 0,35 |
| bildzeit:ohnePerson5 | 216 | 264 | 210 | 54 | 6 | 53 | 0 | 97 % | 80 % | 18/27 | 3,39 | 0,38 |
| rauschen:0.012 | 216 | 269 | 202 | 67 | 14 | 63 | 0 | 94 % | 75 % | 17/27 | 6,16 | 0,42 |
| rauschen:0.025 | 216 | 330 | 194 | 136 | 22 | 104 | 0 | 90 % | 59 % | 6/27 | 10,32 | 0,53 |
| verdeckung:arm_nah | 216 | 259 | 207 | 52 | 9 | 50 | 0 | 96 % | 80 % | 17/27 | 3,69 | 0,32 |
| verdeckung:bein_nah | 216 | 261 | 207 | 54 | 9 | 52 | 0 | 96 % | 79 % | 17/27 | 3,8 | 0,3 |
| verdeckung:handgelenke | 216 | 241 | 206 | 35 | 10 | 33 | 0 | 95 % | 86 % | 17/27 | 3,66 | 0,35 |
| verdeckung:unterkoerper | 216 | 267 | 209 | 58 | 7 | 56 | 0 | 97 % | 78 % | 17/27 | 3,66 | 0,27 |
| koerper:langbeinig | 216 | 271 | 210 | 61 | 6 | 59 | 0 | 97 % | 78 % | 18/27 | 3,81 | 0,29 |
| koerper:langer_rumpf | 216 | 270 | 210 | 60 | 6 | 58 | 0 | 97 % | 78 % | 18/27 | 3,59 | 0,31 |
| koerper:gross_langarmig | 216 | 271 | 210 | 61 | 6 | 59 | 0 | 97 % | 78 % | 18/27 | 3,35 | 0,32 |
| koerper:klein_breit | 216 | 278 | 210 | 68 | 6 | 66 | 0 | 97 % | 76 % | 18/27 | 3,62 | 0,36 |
| kamera:tief | 216 | 261 | 203 | 58 | 13 | 57 | 0 | 94 % | 78 % | 18/27 | 4,48 | 0,33 |
| kamera:hoch | 216 | 260 | 210 | 50 | 6 | 49 | 0 | 97 % | 81 % | 19/27 | 2,98 | 0,36 |
| kamera:nah | 216 | 242 | 178 | 64 | 38 | 59 | 0 | 82 % | 74 % | 14/27 | 3,83 | 0,32 |
| kamera:formatGewechselt | 216 | 267 | 210 | 57 | 6 | 55 | 0 | 97 % | 79 % | 18/27 | 4,33 | 0,29 |
| kamera:versetzt | 216 | 245 | 206 | 39 | 10 | 38 | 0 | 95 % | 84 % | 18/27 | 6,57 | 0,39 |
| tempo:schnell | 216 | 253 | 210 | 43 | 6 | 41 | 0 | 97 % | 83 % | 18/27 | 3,55 | 0,21 |
| tempo:langsam | 216 | 297 | 210 | 87 | 6 | 85 | 0 | 97 % | 71 % | 18/27 | 3,66 | 0,6 |
| teilwdh:0.3 | 216 | 292 | 210 | 82 | 6 | 57 | 23 | 97 % | 72 % | 9/27 | 3,63 | 0,45 |
| teilwdh:0.5 | 216 | 317 | 210 | 107 | 6 | 61 | 44 | 97 % | 66 % | 1/27 | 3,46 | 0,33 |
| teilwdh:0.7 | 216 | 330 | 210 | 120 | 6 | 61 | 57 | 97 % | 64 % | 0/27 | 3,83 | 0,34 |
| stoerung:mitten | 216 | 313 | 200 | 113 | 16 | 62 | 0 | 93 % | 64 % | 8/27 | 3,82 | 0,33 |
| stoerung:vorNach | 216 | 309 | 196 | 113 | 20 | 58 | 0 | 91 % | 63 % | 2/27 | 3,58 | 0,38 |
| stoerung:zufall | 216 | 342 | 196 | 146 | 20 | 62 | 0 | 91 % | 57 % | 2/27 | 3,76 | 0,39 |
| stoerung:zweitePerson | 216 | 271 | 209 | 62 | 7 | 60 | 0 | 97 % | 77 % | 15/27 | 3,52 | 0,34 |

### Teil C — Ausgewählte Bewegungen über Ansicht und Bildrate (Zählungen je Regel)

**kabelrudern** (eigene Regel: pattern_pull; wahr je Variante: 8/8/8/8/8/8/8/8/8/8)

| Regel | basis | ansicht:seitlich | ansicht:seitlich_rechts | ansicht:frontal | ansicht:schraeg | ansicht:schraeg_hinten | bildrate:10 | bildrate:15 | bildrate:24 | bildrate:60 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| push_up | 8 | 8 | 8 | 0 | 8 | 8 | 8 | 8 | 8 | 8 |
| dip | 8 | 8 | 8 | 0 | 8 | 8 | 8 | 8 | 8 | 8 |
| pull_up | 8 | 8 | 8 | 0 | 8 | 8 | 8 | 8 | 8 | 8 |
| lat_pulldown | 8 | 8 | 8 | 0 | 8 | 8 | 8 | 8 | 8 | 8 |
| bent_over_row | 8 | 8 | 8 | 0 | 8 | 8 | 8 | 8 | 8 | 8 |
| shoulder_press | 8 | 8 | 8 | 0 | 8 | 8 | 8 | 8 | 8 | 8 |
| bench_press | 8 | 8 | 8 | 0 | 8 | 8 | 8 | 8 | 8 | 8 |
| biceps_curl | 8 | 8 | 8 | 0 | 8 | 8 | 8 | 8 | 8 | 8 |
| crunch | 0 | 3 | 0 | 0 | 0 | 8 | 0 | 0 | 3 | 0 |
| pattern_push | 8 | 8 | 8 | 0 | 8 | 8 | 8 | 8 | 8 | 8 |
| **pattern_pull** | 8 | 8 | 8 | 0 | 8 | 8 | 8 | 8 | 8 | 8 |

**butterfly** (eigene Regel: pattern_push; wahr je Variante: 8/8/8/8/8/8/8/8/8/8)

| Regel | basis | ansicht:seitlich | ansicht:seitlich_rechts | ansicht:frontal | ansicht:schraeg | ansicht:schraeg_hinten | bildrate:10 | bildrate:15 | bildrate:24 | bildrate:60 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| push_up | 16 | 10 | 13 | 16 | 16 | 8 | 13 | 16 | 17 | 16 |
| dip | 16 | 10 | 13 | 16 | 16 | 8 | 13 | 16 | 17 | 16 |
| pull_up | 16 | 10 | 13 | 16 | 16 | 8 | 13 | 16 | 17 | 16 |
| lat_pulldown | 16 | 10 | 13 | 16 | 16 | 8 | 13 | 16 | 17 | 16 |
| bent_over_row | 16 | 10 | 13 | 16 | 16 | 8 | 13 | 16 | 17 | 16 |
| shoulder_press | 10 | 16 | 15 | 6 | 14 | 7 | 0 | 0 | 0 | 4 |
| bench_press | 16 | 10 | 13 | 16 | 16 | 8 | 13 | 16 | 17 | 16 |
| biceps_curl | 16 | 10 | 13 | 16 | 16 | 8 | 13 | 16 | 17 | 16 |
| jumping_jack | 9 | 1 | 1 | 7 | 1 | 1 | 1 | 5 | 8 | 8 |
| **pattern_push** | 16 | 10 | 13 | 16 | 16 | 8 | 13 | 16 | 17 | 16 |
| pattern_pull | 16 | 10 | 13 | 16 | 16 | 8 | 13 | 16 | 17 | 16 |

**clean_and_jerk** (eigene Regel: pattern_push; wahr je Variante: 8/8/8/8/8/8/8/8/8/8)

| Regel | basis | ansicht:seitlich | ansicht:seitlich_rechts | ansicht:frontal | ansicht:schraeg | ansicht:schraeg_hinten | bildrate:10 | bildrate:15 | bildrate:24 | bildrate:60 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| back_squat | 17 | 19 | 17 | 8 | 17 | 17 | 17 | 17 | 19 | 20 |
| front_squat | 17 | 19 | 17 | 8 | 17 | 17 | 17 | 17 | 19 | 20 |
| deadlift | 16 | 16 | 0 | 0 | 16 | 14 | 16 | 16 | 16 | 16 |
| hip_hinge | 17 | 17 | 17 | 0 | 17 | 17 | 17 | 17 | 17 | 17 |
| lunge | 17 | 19 | 17 | 8 | 17 | 17 | 17 | 17 | 19 | 20 |
| push_up | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 16 |
| dip | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 16 |
| pull_up | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 16 |
| lat_pulldown | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 16 |
| bent_over_row | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 16 |
| shoulder_press | 15 | 15 | 15 | 7 | 15 | 15 | 15 | 15 | 15 | 15 |
| bench_press | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 16 |
| biceps_curl | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 16 |
| sit_up | 17 | 17 | 17 | 0 | 17 | 17 | 17 | 17 | 17 | 17 |
| crunch | 8 | 8 | 0 | 7 | 0 | 8 | 8 | 8 | 8 | 8 |
| jumping_jack | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 |
| thruster | 17 | 19 | 17 | 8 | 17 | 17 | 17 | 17 | 19 | 20 |
| kettlebell_swing | 17 | 17 | 17 | 0 | 17 | 17 | 17 | 17 | 17 | 17 |
| hip_thrust | 16 | 16 | 0 | 0 | 16 | 14 | 16 | 16 | 16 | 16 |
| squat_jump | 17 | 19 | 17 | 8 | 17 | 17 | 17 | 17 | 19 | 20 |
| pattern_squat | 17 | 19 | 17 | 8 | 17 | 17 | 17 | 17 | 19 | 20 |
| pattern_hinge | 17 | 17 | 17 | 0 | 17 | 17 | 17 | 17 | 17 | 17 |
| **pattern_push** | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 16 |
| pattern_pull | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 16 |

**kb_clean_press** (eigene Regel: pattern_push; wahr je Variante: 8/8/8/8/8/8/8/8/8/8)

| Regel | basis | ansicht:seitlich | ansicht:seitlich_rechts | ansicht:frontal | ansicht:schraeg | ansicht:schraeg_hinten | bildrate:10 | bildrate:15 | bildrate:24 | bildrate:60 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| deadlift | 0 | 15 | 15 | 0 | 0 | 15 | 0 | 0 | 0 | 0 |
| hip_hinge | 0 | 16 | 16 | 0 | 0 | 16 | 0 | 0 | 0 | 0 |
| push_up | 28 | 0 | 16 | 31 | 0 | 0 | 18 | 21 | 33 | 36 |
| dip | 28 | 0 | 16 | 31 | 0 | 0 | 18 | 21 | 33 | 36 |
| pull_up | 28 | 0 | 16 | 31 | 0 | 0 | 18 | 21 | 33 | 36 |
| lat_pulldown | 28 | 0 | 16 | 31 | 0 | 0 | 18 | 21 | 33 | 36 |
| bent_over_row | 28 | 0 | 16 | 31 | 0 | 0 | 18 | 21 | 33 | 36 |
| shoulder_press | 19 | 0 | 15 | 7 | 0 | 0 | 14 | 12 | 23 | 15 |
| bench_press | 28 | 0 | 16 | 31 | 0 | 0 | 18 | 21 | 33 | 36 |
| biceps_curl | 28 | 0 | 16 | 31 | 0 | 0 | 18 | 21 | 33 | 36 |
| sit_up | 0 | 16 | 16 | 0 | 0 | 16 | 0 | 0 | 0 | 0 |
| crunch | 0 | 15 | 15 | 0 | 0 | 15 | 0 | 0 | 0 | 0 |
| jumping_jack | 25 | 0 | 8 | 16 | 0 | 0 | 9 | 12 | 20 | 25 |
| kettlebell_swing | 0 | 16 | 16 | 0 | 0 | 16 | 0 | 0 | 0 | 0 |
| hip_thrust | 0 | 15 | 15 | 0 | 0 | 15 | 0 | 0 | 0 | 0 |
| pattern_hinge | 0 | 16 | 16 | 0 | 0 | 16 | 0 | 0 | 0 | 0 |
| **pattern_push** | 28 | 0 | 16 | 31 | 0 | 0 | 18 | 21 | 33 | 36 |
| pattern_pull | 28 | 0 | 16 | 31 | 0 | 0 | 18 | 21 | 33 | 36 |

**medizinball_brustwurf** (eigene Regel: pattern_push; wahr je Variante: 8/8/8/8/8/8/8/8/8/8)

| Regel | basis | ansicht:seitlich | ansicht:seitlich_rechts | ansicht:frontal | ansicht:schraeg | ansicht:schraeg_hinten | bildrate:10 | bildrate:15 | bildrate:24 | bildrate:60 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| push_up | 7 | 7 | 0 | 0 | 7 | 0 | 7 | 7 | 7 | 7 |
| dip | 7 | 7 | 0 | 0 | 7 | 0 | 7 | 7 | 7 | 7 |
| pull_up | 7 | 7 | 0 | 0 | 7 | 0 | 7 | 7 | 7 | 7 |
| lat_pulldown | 7 | 7 | 0 | 0 | 7 | 0 | 7 | 7 | 7 | 7 |
| bent_over_row | 7 | 7 | 0 | 0 | 7 | 0 | 7 | 7 | 7 | 7 |
| shoulder_press | 8 | 8 | 8 | 9 | 8 | 8 | 8 | 8 | 8 | 8 |
| bench_press | 7 | 7 | 0 | 0 | 7 | 0 | 7 | 7 | 7 | 7 |
| biceps_curl | 7 | 7 | 0 | 0 | 7 | 0 | 7 | 7 | 7 | 7 |
| jumping_jack | 8 | 8 | 8 | 0 | 0 | 0 | 8 | 8 | 8 | 8 |
| **pattern_push** | 7 | 7 | 0 | 0 | 7 | 0 | 7 | 7 | 7 | 7 |
| pattern_pull | 7 | 7 | 0 | 0 | 7 | 0 | 7 | 7 | 7 | 7 |

**seitheben** (eigene Regel: keine; wahr je Variante: 8/8/8/8/8/8/8/8/8/8)

| Regel | basis | ansicht:seitlich | ansicht:seitlich_rechts | ansicht:frontal | ansicht:schraeg | ansicht:schraeg_hinten | bildrate:10 | bildrate:15 | bildrate:24 | bildrate:60 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| jumping_jack | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 |

**strecksprung** (eigene Regel: squat_jump; wahr je Variante: 8/8/8/8/8/8/8/8/8/8)

| Regel | basis | ansicht:seitlich | ansicht:seitlich_rechts | ansicht:frontal | ansicht:schraeg | ansicht:schraeg_hinten | bildrate:10 | bildrate:15 | bildrate:24 | bildrate:60 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| back_squat | 16 | 16 | 16 | 0 | 16 | 16 | 16 | 16 | 16 | 16 |
| front_squat | 16 | 16 | 16 | 0 | 16 | 16 | 16 | 16 | 16 | 16 |
| deadlift | 7 | 7 | 7 | 0 | 7 | 7 | 7 | 7 | 7 | 7 |
| hip_hinge | 16 | 16 | 16 | 0 | 8 | 16 | 16 | 16 | 16 | 16 |
| lunge | 16 | 16 | 16 | 0 | 16 | 16 | 16 | 16 | 16 | 16 |
| push_up | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| dip | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| pull_up | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| lat_pulldown | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| bent_over_row | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| bench_press | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| biceps_curl | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| sit_up | 16 | 16 | 16 | 0 | 8 | 16 | 16 | 16 | 16 | 16 |
| crunch | 7 | 7 | 7 | 0 | 0 | 7 | 7 | 7 | 7 | 7 |
| thruster | 16 | 16 | 16 | 0 | 16 | 16 | 16 | 16 | 16 | 16 |
| kettlebell_swing | 16 | 16 | 16 | 0 | 8 | 16 | 16 | 16 | 16 | 16 |
| hip_thrust | 7 | 7 | 7 | 0 | 7 | 7 | 7 | 7 | 7 | 7 |
| **squat_jump** | 16 | 16 | 16 | 0 | 16 | 16 | 16 | 16 | 16 | 16 |
| pattern_squat | 16 | 16 | 16 | 0 | 16 | 16 | 16 | 16 | 16 | 16 |
| pattern_hinge | 16 | 16 | 16 | 0 | 8 | 16 | 16 | 16 | 16 | 16 |
| pattern_push | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| pattern_pull | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |

**kniebeuge** (eigene Regel: back_squat; wahr je Variante: 8/8/8/8/8/8/8/8/8/8)

| Regel | basis | ansicht:seitlich | ansicht:seitlich_rechts | ansicht:frontal | ansicht:schraeg | ansicht:schraeg_hinten | bildrate:10 | bildrate:15 | bildrate:24 | bildrate:60 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **back_squat** | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 |
| front_squat | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 |
| deadlift | 7 | 7 | 7 | 0 | 7 | 7 | 7 | 7 | 7 | 7 |
| hip_hinge | 8 | 8 | 8 | 0 | 8 | 8 | 8 | 8 | 8 | 8 |
| lunge | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 |
| push_up | 0 | 0 | 0 | 7 | 0 | 15 | 0 | 1 | 0 | 0 |
| dip | 0 | 0 | 0 | 7 | 0 | 15 | 0 | 1 | 0 | 0 |
| pull_up | 0 | 0 | 0 | 7 | 0 | 15 | 0 | 1 | 0 | 0 |
| lat_pulldown | 0 | 0 | 0 | 7 | 0 | 15 | 0 | 1 | 0 | 0 |
| bent_over_row | 0 | 0 | 0 | 7 | 0 | 15 | 0 | 1 | 0 | 0 |
| shoulder_press | 0 | 0 | 0 | 8 | 0 | 1 | 0 | 0 | 0 | 0 |
| bench_press | 0 | 0 | 0 | 7 | 0 | 15 | 0 | 1 | 0 | 0 |
| biceps_curl | 0 | 0 | 0 | 7 | 0 | 15 | 0 | 1 | 0 | 0 |
| sit_up | 8 | 8 | 8 | 0 | 8 | 8 | 8 | 8 | 8 | 8 |
| crunch | 7 | 7 | 7 | 0 | 0 | 7 | 7 | 7 | 7 | 7 |
| jumping_jack | 0 | 0 | 0 | 1 | 0 | 1 | 0 | 0 | 0 | 0 |
| thruster | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 |
| kettlebell_swing | 8 | 8 | 8 | 0 | 8 | 8 | 8 | 8 | 8 | 8 |
| hip_thrust | 7 | 7 | 7 | 0 | 7 | 7 | 7 | 7 | 7 | 7 |
| squat_jump | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 |
| pattern_squat | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 |
| pattern_hinge | 8 | 8 | 8 | 0 | 8 | 8 | 8 | 8 | 8 | 8 |
| pattern_push | 0 | 0 | 0 | 7 | 0 | 15 | 0 | 1 | 0 | 0 |
| pattern_pull | 0 | 0 | 0 | 7 | 0 | 15 | 0 | 1 | 0 | 0 |

**liegestuetz** (eigene Regel: push_up; wahr je Variante: 8/8/8/8/8/8/8/8/8/8)

| Regel | basis | ansicht:seitlich | ansicht:seitlich_rechts | ansicht:frontal | ansicht:schraeg | ansicht:schraeg_hinten | bildrate:10 | bildrate:15 | bildrate:24 | bildrate:60 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| back_squat | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 | 0 |
| front_squat | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 | 0 |
| deadlift | 0 | 0 | 0 | 8 | 0 | 0 | 0 | 0 | 0 | 0 |
| hip_hinge | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 | 0 |
| lunge | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 | 0 |
| **push_up** | 8 | 8 | 8 | 8 | 8 | 0 | 8 | 8 | 8 | 8 |
| dip | 8 | 8 | 8 | 8 | 8 | 0 | 8 | 8 | 8 | 8 |
| pull_up | 8 | 8 | 8 | 8 | 8 | 0 | 8 | 8 | 8 | 8 |
| lat_pulldown | 8 | 8 | 8 | 8 | 8 | 0 | 8 | 8 | 8 | 8 |
| bent_over_row | 8 | 8 | 8 | 8 | 8 | 0 | 8 | 8 | 8 | 8 |
| shoulder_press | 7 | 7 | 7 | 7 | 7 | 0 | 7 | 7 | 7 | 7 |
| bench_press | 8 | 8 | 8 | 8 | 8 | 0 | 8 | 8 | 8 | 8 |
| biceps_curl | 8 | 8 | 8 | 8 | 8 | 0 | 8 | 8 | 8 | 8 |
| sit_up | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 | 0 |
| crunch | 1 | 0 | 0 | 7 | 7 | 0 | 0 | 0 | 0 | 0 |
| jumping_jack | 0 | 0 | 0 | 8 | 0 | 0 | 0 | 0 | 0 | 0 |
| thruster | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 | 0 |
| kettlebell_swing | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 | 0 |
| hip_thrust | 0 | 0 | 0 | 8 | 0 | 0 | 0 | 0 | 0 | 0 |
| squat_jump | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 | 0 |
| pattern_squat | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 | 0 |
| pattern_hinge | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 | 0 |
| pattern_push | 8 | 8 | 8 | 8 | 8 | 0 | 8 | 8 | 8 | 8 |
| pattern_pull | 8 | 8 | 8 | 8 | 8 | 0 | 8 | 8 | 8 | 8 |

**kreuzheben** (eigene Regel: deadlift; wahr je Variante: 8/8/8/8/8/8/8/8/8/8)

| Regel | basis | ansicht:seitlich | ansicht:seitlich_rechts | ansicht:frontal | ansicht:schraeg | ansicht:schraeg_hinten | bildrate:10 | bildrate:15 | bildrate:24 | bildrate:60 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| back_squat | 9 | 9 | 9 | 0 | 9 | 9 | 9 | 9 | 9 | 9 |
| front_squat | 9 | 9 | 9 | 0 | 9 | 9 | 9 | 9 | 9 | 9 |
| **deadlift** | 8 | 8 | 8 | 0 | 8 | 8 | 8 | 8 | 8 | 8 |
| hip_hinge | 9 | 9 | 9 | 0 | 9 | 9 | 9 | 9 | 9 | 9 |
| lunge | 9 | 9 | 9 | 0 | 9 | 9 | 9 | 9 | 9 | 9 |
| sit_up | 9 | 9 | 9 | 0 | 9 | 9 | 9 | 9 | 9 | 9 |
| crunch | 8 | 8 | 8 | 8 | 0 | 8 | 8 | 8 | 8 | 8 |
| thruster | 9 | 9 | 9 | 0 | 9 | 9 | 9 | 9 | 9 | 9 |
| kettlebell_swing | 9 | 9 | 9 | 0 | 9 | 9 | 9 | 9 | 9 | 9 |
| hip_thrust | 8 | 8 | 8 | 0 | 8 | 8 | 8 | 8 | 8 | 8 |
| squat_jump | 9 | 9 | 9 | 0 | 9 | 9 | 9 | 9 | 9 | 9 |
| pattern_squat | 9 | 9 | 9 | 0 | 9 | 9 | 9 | 9 | 9 | 9 |
| pattern_hinge | 9 | 9 | 9 | 0 | 9 | 9 | 9 | 9 | 9 | 9 |

<!-- matrix:ende -->

## 7. Bewertung

Alles hier gilt für **künstliche Bewegungen** (Stufe 3): es beschreibt, wie
sich der Zähler auf dem Generator verhält, nicht auf Menschen. Die Ursachen
in 7.2 sind an Einzelaufnahmen nachgesehen (Zählwinkel je Bild, wie ihn
`bestAngle` liefert, gegen die wahren Wiederholungen); wo eine Ursache nur
vermutet ist, steht das dabei.

### 7.1 Gesamtbild Teil A

27 Übungen mit eigener Regel, je 6 Läufe (2 je Ansicht, wechselnde
Körperbauten), zusammen 1296 wahre Wiederholungen:

| Ansicht | wahr | gezählt | richtig | Trefferquote | Genauigkeit |
|---|---:|---:|---:|---:|---:|
| seitlich | 432 | 475 | 404 | 94 % | 85 % |
| frontal | 432 | 429 | 315 | 73 % | 73 % |
| schräg | 432 | 448 | 388 | 90 % | 87 % |
| alle | 1296 | 1352 | 1107 | 85 % | 82 % |

- **Endstände täuschen.** Gezählt (1352) liegt nahe an wahr (1296), obwohl
  189 Wiederholungen übersehen und 245 falsch gezählt wurden (236 davon
  doppelt). Beispiel step_up seitlich: 16 gezählt bei 16 wahren, aber nur
  8 richtig. Deshalb vergleicht der Rahmen Zeitpunkte (`vergleicheZaehlung`),
  nicht Summen — auch für die realen Proben aus R12.17.
- **Exakt in allen drei Ansichten** (48/48, keine Fehlzählung): bizepscurl,
  rudern_vorgebeugt, kniebeuge, frontkniebeuge, rumaenisches_kreuzheben,
  bankdruecken, hampelmann, liegestuetz, crunch, thruster. Nur seitlich:
  19 von 27.
- **Bildzeit und Körperbau** ändern auf diesen Daten fast nichts (Teil B):
  Bildrate 10–60, unregelmäßige Bildzeiten, 20 % Bildverlust, Lücken und vier
  Körperbauten lassen die Trefferquote bei 97 %. Das spricht für die Glättung
  und die Überbrückung kurzer Lücken; ob es auf echten Bildfolgen gilt, zeigt
  erst R12.17 (bei echten Aufnahmen kommt mit sinkender Bildrate und
  schneller Bewegung Unschärfe hinzu, die hier fehlt, Abschnitt 8).
- **Winkel**: in der üblichen Ansicht der Übung mittlere absolute Abweichung
  je Satz im Median 3,8° gegen den wahren 3D-Winkel; schräg 9,4°, frontal
  32,7° (dort ist es vor allem Projektion). Konzentrische Dauer: Median
  0,34 s Abweichung.

### 7.2 Befunde am Zähler, nach Schwere

1. **Hoch — keine Prüfung, ob die Bewegung zur gewählten Übung passt
   (bekannt).** Der Zähler zählt Beuge-Streck-Zyklen des Zählwinkels der
   gewählten Regel. Alle Regeln mit dem Ellbogen als Zählwinkel
   (biceps_curl, bent_over_row, lat_pulldown, pull_up, push_up, dip,
   bench_press, pattern_push, pattern_pull; shoulder_press etwas weniger)
   zählen jede Ellbogenübung der anderen fast vollständig. biceps_curl zählt
   kabelrudern 67 % (frontal nichts, sonst alles), butterfly 204 %,
   clean_and_jerk 200 %, kb_clean_press 129 %, medizinball_brustwurf 92 %.
   Ebenso die Knieregeln untereinander und die Hüftregeln untereinander.
   239 von 672 fremden Zellen zählen mindestens jede zweite Wiederholung,
   136 fast jede (≥ 90 %). Das ist keine falsche Schwelle, sondern eine
   fehlende Erkennung — Aufgabe von R12.2, Merkmale in Abschnitt 9.
2. **Hoch — die gemessene Körperseite springt von Bild zu Bild (neu).**
   `stepCounter` nimmt in jedem Bild die Seite mit der besseren Sichtbarkeit
   (`src/domain/repCounter.ts:485`, Auswahl in `bestAngle`
   `src/domain/repCounter.ts:123–131`) und hält sie über den Satz nicht fest.
   Bei beidseitigen Übungen schadet das kaum, weil beide Seiten ähnlich
   beugen. Bei einarmigen Übungen in Frontalansicht sind beide Seiten gleich
   gut sichtbar; der Winkel springt dann zwischen Arbeitsarm (im Bild 5–20°)
   und hängendem Arm (165–175°). kb_clean_press frontal: 62 gezählt bei 16
   wahren; im Einzelversuch 9 Zählungen bei 2 Wiederholungen. Einschränkung:
   im Generator schwankt die Sichtbarkeit von Bild zu Bild unabhängig,
   echte Sichtbarkeitswerte sind zeitlich glatter — die Sprünge sind dort
   vermutlich seltener, die Ursache (keine Seitenbindung) bleibt.
3. **Mittel — abgewandte Arbeitsseite wird nicht gezählt.** Seitlich und
   schräg misst der Zähler die kamerazugewandte Seite. kb_clean_press mit
   dem rechten Arm bei Kamera links: 0/16 seitlich und schräg; mit Kamera
   rechts (Teil C, seitlich_rechts) wird gezählt. step_up mit wechselndem
   Bein: nur jede zweite Wiederholung liegt richtig. Teilweise grundsätzlich
   (Abschnitt 9 B); die App kann aber nach der Arbeitsseite fragen oder
   darum bitten, sie zur Kamera zu drehen.
4. **Mittel — zwei Zählungen je Wiederholung, wo die Bewegung zwei echte
   Beuge-Streck-Zyklen hat.** Kein Generatorfehler, sondern Kinematik:
   - clean_and_jerk (pattern_push 96 für 48): der Ellbogen beugt beim
     Umsetzen in die Frontablage (im Bild etwa 30°) und noch einmal beim
     Absenken aus der Hochstrecke zurück in die Ablage.
   - kb_clean_press, Arbeitsarm zur Kamera: 16 für 8, gleicher Grund.
   - strecksprung (squat_jump 64 für 48): die Landung beugt die Knie
     (im Bild etwa 130°) — ein zweiter Zyklus nach dem Absprung.
   - ausfallschritt (lunge 92 für 48): beim Vor- und Zurücksetzen beugt das
     Schwungbein das Knie (im Bild etwa 140–150°); das reicht für eine
     Zählung.
   - step_up: das Knie des Arbeitsbeins beugt beim Aufsetzen auf den Kasten
     und beim Abstieg.
   Trennbar nur mit Wissen über den Ablauf (Reihenfolge, Hand über dem
   Kopf, Flugphase, Fußstellung), nicht über den Zählwinkel allein.
5. **Mittel — Butterfly: der Zählwinkel misst nicht die Übung.** Im Modell
   bleibt der Ellbogen während der Bewegung fest (24° Beugung), die Arme
   schwenken waagerecht. Im Bild fällt der gemessene Ellbogenwinkel trotzdem
   zweimal je Wiederholung ab (seitlich auf etwa 50°, frontal bis nahe 0°),
   wenn Ober- und Unterarm durch die Sichtlinie laufen. pattern_push zählt
   deshalb 98 für 48. Ein waagerechter Armschwung braucht ein anderes
   Merkmal (Abstand der Handgelenke, Schulterwinkel in der Bildebene).
6. **Erwartbar — Frontalansicht bei Bewegungen in der Sagittalebene.**
   kabelrudern, kreuzheben, kettlebell_swing, dips, situp und strecksprung
   frontal je 0/16: Beugung zur Kamera hin verkürzt die Segmente im Bild,
   der Winkel in der Bildebene ändert sich kaum. Kein Schwellenproblem; die
   Ansichtsprüfung beim Aufstellen (vorhanden: `DetectedView` in
   `repCounter.ts`) ist der richtige Ort.
7. **Mittel — Alltagsbewegungen werden gezählt.** Zufällige Armbewegungen:
   7,33 Zählungen je Aufnahme bei jeder Ellbogenregel; Trinken 2,67; Handy,
   Handtuch je 1; Hinsetzen/Aufstehen bei fast allen Regeln; Aufheben und
   Ablegen bei Hüft- und Knieregeln; Satzvorbereitung bei jumping_jack 2.
   Ruhiges Stehen, versetzte Kamera und eine zweite Person lösen kaum etwas
   aus. Mit Störungen im oder um den Satz fällt die Genauigkeit in Teil B
   von 76 % auf 57–64 %.
8. **Mittel — Rauschen und langsames Tempo erzeugen Doppelzählungen.**
   Rauschen 2,5 % der Körperhöhe: Doppelzählungen 64 → 104, exakte Sätze
   18 → 6 von 27. Langsames Tempo: 85 Doppelzählungen gegen 41 bei
   schnellem. Vermutete Ursache (nicht im Einzelnen nachgesehen): der Winkel
   verweilt länger nahe der Umkehr, Rauschen kreuzt die Schwellen öfter.
9. **Beobachtung — Teilwiederholungen.** Bei 30/50/70 % des Wegs zählt der
   Zähler 23/44/57 von 54 Teilwiederholungen als volle. Ob eine
   Teilwiederholung zählen soll, ist eine fachliche Festlegung, nicht Teil
   dieses Pakets; der Rahmen weist sie getrennt aus (`teilwiederholung`).
10. **Beobachtung — Seitheben hat keine Regel.** In der App nicht zählbar;
    jumping_jack zählt jede Wiederholung — wer Hampelmann wählt und
    Seitheben macht, bekommt eine plausible Zahl.
11. **Gering — Kamera zu nah.** Trefferquote 82 % (38 übersehen): Teile des
    Körpers liegen zeitweise außerhalb des Bilds.

### 7.3 Was sich für Abnahmegrenzen eignet (Vorschlag, keine Festlegung)

- Diagonale je Übung **in der vorgesehenen Ansicht**: Trefferquote und
  Genauigkeit, nach Zeitpunkten zugeordnet.
- Fremde Zellen (Quote) erst als harte Grenze, wenn der Zähler eine
  Ablehnung «andere Übung / keine Übung» hat; vorher misst die Quote nur,
  dass es keine gibt.
- Störungen ohne Satz: Zählungen je Aufnahme.
- Keine Grenze für Ansichten, die die Bewegung nicht zeigen (6.); dort
  gehört eine Ansichtsprüfung hin.
- Grenzen aus dieser Matrix sind Grenzen **auf dem Generator**; eine
  Freigabe für Nutzer braucht reale Proben (Stufe 4 ff.).

## 8. Grenzen der synthetischen Daten

- **Kein Fehlermodell der Pose-Erkennung.** Rauschen, Ausreißer und
  Sichtbarkeit sind einfache Annahmen. Echte Fehler der Erkennung hängen von
  Haltung, Kleidung, Licht, Bewegungsunschärfe und Selbstverdeckung ab, sind
  systematisch statt zufällig und vertauschen gelegentlich links und rechts —
  nichts davon ist hier enthalten. Die Zahlen sind deshalb eher eine
  **Obergrenze** der Zählgüte unter Störungen, keine Erwartung.
- **Vereinfachter Körper.** Ein Rumpfsegment (keine Wirbelsäulenabschnitte,
  kein Schulterblatt), Hände nur gerade oder flach aufgelegt, keine
  Weichteile, keine Kleidung; Hüftpunkte als Annahme.
- **Idealisierte Technik.** Jede Wiederholung folgt demselben Verlauf mit
  Schwankung nur in Tempo und Ermüdung; echte Ausführungen variieren in
  Umfang, Rhythmus, Ausweichbewegungen und zwischen Personen deutlich mehr.
- **Last und Gerät sind unsichtbar.** Hantel, Kabel, Bank, Kasten, Stange
  erscheinen nicht im Bild; die Erkennung sieht nur Körperpunkte — wie der
  Zähler der App auch.
- **Kamera ideal.** Keine Linsenverzeichnung, kein Rollverschluss, keine
  Belichtungsprobleme, keine automatische Bildratenanpassung, keine
  Bewegungsunschärfe bei niedriger Bildrate.
- **Sichtbarkeit ohne Gedächtnis.** Die Sichtbarkeit je Punkt schwankt von
  Bild zu Bild unabhängig; bei der Pose-Erkennung ist sie zeitlich glatter.
  Alles, was an der Seitenwahl hängt (7.2 Befund 2), ist hier eher zu
  häufig.
- **Ein Generator.** Alle Übungen stammen aus demselben Modell; ein Zähler,
  der hier fehlerfrei ist, kann an den Eigenheiten des Generators angepasst
  sein. Gegenmittel: Schwellen aus der Biomechanik begründen, nicht aus der
  Matrix; reale Proben über `kydon.bewegung.v1` (R12.17) als eigene,
  getrennte Auswertung.
- **Winkelwahrheit in 3D.** Der Zähler misst 2D-Winkel im Bild; die Wahrheit
  ist der 3D-Winkel aus denselben Körperpunkten. Abweichungen außerhalb der
  Seitenansicht sind deshalb zum großen Teil Projektion, nicht Rauschen.
- **Tempo.** Das Tempo des Zählers (Grad/s) ist laut Zähler «nur relativ
  vergleichbar»; die Abweichung gegen die mittlere wahre Winkelgeschwindigkeit
  im konzentrischen Weg zeigt Größenordnung und Richtung, keine Genauigkeit
  in m/s.

## 9. Was 2D-Körperpunkte grundsätzlich nicht trennen

Drei Stufen. Nur A ist auch mit dem besten Verfahren auf Körperpunkten nicht
lösbar; B hängt an der Ansicht; C ist eine Aufgabe für die Erkennung
(R12.2). Ob die Merkmale unter C auf echten Aufnahmen reichen, zeigt erst
R12.17 — hier ist es eine geometrische Begründung, keine Messung.

**A. Gleiche Körperbewegung — mit Körperpunkten nicht trennbar**

| Verwechslung | Warum |
|---|---|
| Gleiche Übung mit anderem Gerät oder anderer Last (Kniebeuge mit Stange / ohne Last, Curl mit Kurzhantel / Kabel / Stange, Kreuzheben mit Stange / Kurzhanteln) | Gerät und Last sind keine Körperpunkte. Höchstens indirekt (Griffbreite, Tempo) — keine verlässliche Unterscheidung. |
| Medizinball-Brustwurf gegen Brustdrücken am Kabel im Stand | Gleiche Armbahn; ob der Ball die Hand verlässt, zeigen die Körperpunkte nicht. |
| Aufheben oder Ablegen einer Hantel gegen eine Kniebeuge- oder Hüftbeuge-Wiederholung; Hinsetzen auf die Bank gegen Box-Kniebeuge; Trinken oder Handtuch gegen Curl; Arme lockern gegen Seitheben | Im Einzelzyklus dieselbe Gelenkbewegung. Trennbar nur über den Zusammenhang: Satzbeginn nach Ruhe, Rhythmus, mehrere gleichartige Zyklen hintereinander, Rückkehr in die Ausgangslage. |
| Absichtlich kurzer Weg (halbe Kniebeuge, Teilwiederholungen als Methode) gegen abgebrochene Wiederholung | Bewegung identisch; entscheidet nur die Vorgabe der Übung. |

**B. Von der Ansicht verdeckt — mit anderer Aufstellung trennbar**

| Fall | Warum | Ausweg |
|---|---|---|
| Beugen und Strecken in der Sagittalebene bei Frontalansicht (Rudern, Kreuzheben, Swing, Dips, Sit-up, Strecksprung: frontal 0/16) | Die Segmente zeigen auf die Kamera; der Winkel in der Bildebene ändert sich kaum. Die Tiefe (z) liefert die Erkennung nur geschätzt; der Zähler nutzt sie nicht, hier ist sie nicht geprüft. | Seitlich oder schräg aufstellen; Ansicht beim Einrichten prüfen. |
| Waagerechter Armschwung in Seiten- oder Frontalansicht (Butterfly) | Ober- und Unterarm laufen durch die Sichtlinie; der Bildwinkel ändert sich, obwohl der Ellbogen fest bleibt. | Merkmal in der Bildebene der Bewegung (Handgelenkabstand) statt Ellbogenwinkel. |
| Arbeitsarm oder -bein auf der abgewandten Seite (einseitige Übungen seitlich) | Vom Körper verdeckt; die Erkennung schätzt die Punkte nur. | Arbeitsseite zur Kamera, Seite abfragen, Seitenbindung im Satz. |
| Drehung um die Längsachse (Rumpfrotation; nicht im Katalog) | Erscheint im Bild nur als Verkürzung der Schulterbreite, ohne Richtung. | Frontal oder von oben; nicht Teil dieses Pakets. |

**C. Mit dem Zählwinkel allein nicht trennbar, mit weiteren 2D-Merkmalen
schon (Aufgabe R12.2)**

| Familie | Gleicher Zählwinkel | Trennende Merkmale (in 2D sichtbar) |
|---|---|---|
| Ellbogen: Curl, Rudern, Drücken, Klimmzug, Latzug, Dips, Liegestütz, Bankdrücken | Ellbogenwinkel | Rumpflage (stehend, vorgebeugt, liegend, waagerecht gestützt); Hand unter oder über der Schulter; Oberarm am Körper, vorn oder über Kopf; bewegt sich die Schulter gegen den Boden (Klimmzug, Dips, Liegestütz) oder nicht (Curl, Latzug). |
| Knie: Kniebeuge, Frontkniebeuge, Thruster, Strecksprung, Ausfallschritt, Step-up | Kniewinkel | Fußabstand vorn–hinten (Ausfallschritt); Füße auf verschiedener Höhe (Step-up); beide Füße über Bodenhöhe (Flugphase); Hände über dem Kopf am Ende (Thruster); Lage der Handgelenke zur Schulter (Frontkniebeuge gegen Kniebeuge — schwach, nur seitlich). |
| Hüfte: Kreuzheben, rumänisches Kreuzheben, Swing, Hip Thrust, Glute Bridge, Sit-up, Crunch | Hüftwinkel | Rumpf stehend oder liegend; Kniebeugung am tiefsten Punkt (Kreuzheben mehr als rumänisches Kreuzheben); Hände bis Schulterhöhe (Swing); Schultern erhöht auf der Bank (Hip Thrust) oder am Boden (Bridge). |
| Mehrphasig: Clean & Jerk, KB Clean & Press | Ellbogen, zwei Zyklen je Wiederholung | Reihenfolge der Handlage: unten → vor der Schulter → über dem Kopf → zurück; eine Wiederholung erst nach dem ganzen Ablauf. |

## 10. Vorschläge und Offenes

**Vorschläge, die eine Freigabe brauchen**

- **Vorlagenvergleich (DTW) mit Ablehnung «keine Übung»** (Hinweis des
  Koordinators aus `docs/r12/technologievergleich.md` auf kydon-redesign,
  Stand c94b054). Nicht in die Matrix aufgenommen:
  Vorlagen aus diesem Generator würden den Generator mit sich selbst
  vergleichen und eine Trennschärfe vortäuschen, die auf Menschen nicht
  belegt ist. Sinnvoll mit **realen** Vorlagen. Die brauchen Bild-für-Bild-
  Skelettdaten echter Personen — das Importformat `kydon.bewegung.v1` lehnt
  solche Daten absichtlich ab, weil sie standardmäßig nicht gespeichert
  werden. Eine Vorlagensammlung setzt deshalb eine ausdrückliche,
  getrennte Einwilligung und eine Datenschutzentscheidung voraus
  (Betreiber). Technisch passt sie als eigene Herkunft `referenz` mit
  Lizenzklasse in den Rahmen.
- **Externe Datensätze**: keiner freigegeben (D1–D5 beim Betreiber);
  deshalb nur synthetische Folgen, keine fremden Videos.
- Keine neue Abhängigkeit, keine Modelldatei verwendet.

**Offen**

- Noch **keine reale Probe**. R12.17 muss je Satz `kydon.bewegung.v1`
  liefern (Zeitpunkte der Zählung, Regel, ausgeführte Übung, Ansicht,
  Bildrate, Markierung von Hand); dann wertet `werteProbeAus` /
  `probenMatrix` sie getrennt nach Herkunft aus.
- Abnahmegrenzen setzt der Koordinator (7.3).
- Nach der Integration von R12.2 den einen Befehl erneut laufen lassen; der
  Kopf der Ausgabe nennt den neuen Stand des Zählers.
- Laufzeit 7–8 Minuten auf einem Kern. Teilen auf mehrere Prüfprozesse ist
  ohne neue Abhängigkeit möglich, ist aber nicht umgesetzt, um die
  Ausgabe einfach und Byte für Byte wiederholbar zu halten.
