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
| Verwechslungsmatrix gegen den aktuellen Zähler (Stand R12.2, `ee5a9c90b5c840ae`) | `tests/motion/matrix.ts`, `docs/r12/verwechslungsmatrix.json` | Bericht; Zähler damit **Stufe 3** |
| Eingefrorener Lauf gegen den Zähler R11 (`3c4e5efda413d3db`) | `docs/r12/verwechslungsmatrix-r11.json` | Vergleichsgrundlage (Abschnitt 7) |
| Negativfälle «zählt nicht» (Paare aus `bewegungsmodelle.md` §6) | `tests/motion/negativ.spec.ts` | Prüffall, Stufe 3; ein Fall rot (8.5) |

## 1. Ein Befehl

```bash
KYDON_NO_SERVER=1 MOTION_MATRIX=1 npx playwright test tests/motion/matrix.spec.ts --project=phone --workers=1
```

Dauer etwa 5–8 Minuten (ein Kern). Schreibt `docs/r12/verwechslungsmatrix.json`,
den Zahlenteil in Abschnitt 6 und den Vorher/nachher-Vergleich in Abschnitt 7
dieses Dokuments neu (jeweils zwischen den Markierungen; «vorher» ist der
eingefrorene Lauf `docs/r12/verwechslungsmatrix-r11.json`). Die Ausgabe enthält keine Zeitstempel: bei gleichem Code ist
sie Byte für Byte gleich. Der Kopf nennt den **Stand des Zählers** (Prüfsumme
über `repCounter.ts`, `smoothing.ts`, `cameraExercises.ts` und
`src/domain/motionModels/**`), den Stand der Bewegungserzeugung (nur die
Dateien, die Bewegungen erzeugen) und den Stand des Prüfstands (dazu
`zaehler.ts` und `matrix.ts`). Gleicher Stand der Bewegungserzeugung heißt:
vorher und nachher sind dieselben Bewegungen.

Ohne `MOTION_MATRIX=1` läuft ein kleiner Durchgang (4 Aufnahmen in Teil A),
der nur Aufbau, Herkunft und Wiederholbarkeit prüft. Weitere Prüffälle:

```bash
KYDON_NO_SERVER=1 npx playwright test tests/motion/ --project=phone --workers=1
```

Darin `tests/motion/negativ.spec.ts`: Übung X unter der Regel von Y zählt
0 — für die Paare, die `bewegungsmodelle.md` §6 mit «nein» führt, und für die
Fehlzählungen der externen Prüfung R11. Paare, die R12.2 bewusst nicht trennt
(§6 «alle»), stehen dort als **erwartetes Scheitern** (`test.fail`) mit
Fundstelle: nicht übersprungen, nicht gelockert — trennt ein späterer Stand
sie doch, wird der Prüffall rot und muss umgestellt werden.

**Keine Prüffälle mit Erwartungen an die Zählgenauigkeit**: die Matrix ist
ein Bericht. Abnahmegrenzen setzt der Koordinator; dafür eignen sich die
Zellen der Diagonale (Trefferquote, Genauigkeit) und die Zellen «fremde
Regel × Übung» (Quote), Vorschlag in 8.6.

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
| `tests/motion/zaehler.ts` | **einziger** Anschluss an den Zähler, nur über dessen öffentliche Schnittstelle (`cameraRuleFor`, `countUnit`, `startCounter`, `stepCounter`, `finishCounter`, `counterSummary`, `missingPoints`, `bestAngle`) |
| `tests/motion/matrix.ts` | Prüfstand Teil A/B/C, bekannte Grenzen, Vorher/nachher-Vergleich, Ausgabe JSON und Markdown |
| `tests/motion/negativ.spec.ts` | Negativfälle «zählt nicht» und bekannte Grenzen |
| `docs/r12/verwechslungsmatrix-r11.json` | eingefrorener Lauf gegen den Zähler R11 (nicht neu erzeugen) |
| `src/domain/motionValidation.ts` | reiner Validierungsrahmen, Importformat |

**Unabhängigkeit vom Zähler.** Der Generator ist nach der Bewegung gebaut
(Gelenkkinematik, Körperproportionen), nicht nach den Regeln in
`repCounter.ts`/`cameraExercises.ts`. Keine Schwelle, kein Winkelbereich und
keine Ansicht des Zählers wird im Generator verwendet; der Zähler wird nur
zum Auswerten aufgerufen. Wer den Zähler an diesen Daten nachstellt, läuft
Gefahr, ihn an den Generator anzupassen (Überanpassung) — Abschnitt 9.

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

## 6. Ergebnisse gegen den aktuellen Zähler (Stand R12.2; seit R12.18 ohne Tiefe wie in der App, §8.8)

<!-- matrix:anfang (erzeugt von tests/motion/matrix.spec.ts, nicht von Hand ändern) -->

Stand Zähler `9e1965a60388c9c6`, Bewegungserzeugung `f0905b7b650ed1de`, Prüfstand `bcb645c8bb7bbd14` — Herkunft **synthetisch**, höchstens Stufe 3. Rohdaten: `docs/r12/verwechslungsmatrix.json`.

### Teil A — Eigene Regel (Diagonale), 6 Läufe je Übung

Je Ansicht: gezählt/wahr (davon richtig). Gezählt über wahr heißt Doppel- oder Fehlzählung, darunter übersehen. «Passt nicht» und «nicht bewertbar»: Zyklen, die das Bewegungsmodell nicht gezählt hat (R12.2).

| Übung | Regel der App | wahr | gezählt | richtig | falsch (doppelt) | übersehen | passt nicht | nicht bewertbar | Trefferquote | Genauigkeit | seitlich | frontal | schraeg |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| bizepscurl | biceps_curl | 48 | 16 | 16 | 0 (0) | 32 | 0 | 32 | 33 % | 100 % | 16/16 (16) | 0/16 (0) | 0/16 (0) |
| kabelrudern | seated_cable_row | 48 | 16 | 16 | 0 (0) | 32 | 0 | 16 | 33 % | 100 % | 16/16 (16) | 0/16 (0) | 0/16 (0) |
| rudern_vorgebeugt | bent_over_row | 48 | 16 | 16 | 0 (0) | 32 | 0 | 32 | 33 % | 100 % | 16/16 (16) | 0/16 (0) | 0/16 (0) |
| butterfly | butterfly | 48 | 32 | 32 | 0 (0) | 16 | 0 | 0 | 67 % | 100 % | 0/16 (0) | 16/16 (16) | 16/16 (16) |
| clean_and_jerk | clean_and_jerk | 48 | 32 | 32 | 0 (0) | 16 | 0 | 16 | 67 % | 100 % | 0/16 (0) | 16/16 (16) | 16/16 (16) |
| kb_clean_press | kettlebell_clean_press | 48 | 28 | 28 | 0 (0) | 20 | 4 | 0 | 58 % | 100 % | 0/16 (0) | 15/16 (15) | 13/16 (13) |
| kniebeuge | back_squat | 48 | 16 | 16 | 0 (0) | 32 | 0 | 32 | 33 % | 100 % | 16/16 (16) | 0/16 (0) | 0/16 (0) |
| frontkniebeuge | front_squat | 48 | 16 | 16 | 0 (0) | 32 | 0 | 32 | 33 % | 100 % | 16/16 (16) | 0/16 (0) | 0/16 (0) |
| kreuzheben | deadlift | 48 | 16 | 16 | 0 (0) | 32 | 0 | 16 | 33 % | 100 % | 16/16 (16) | 0/16 (0) | 0/16 (0) |
| rumaenisches_kreuzheben | hip_hinge | 48 | 16 | 16 | 0 (0) | 32 | 0 | 32 | 33 % | 100 % | 16/16 (16) | 0/16 (0) | 0/16 (0) |
| schulterdruecken | shoulder_press | 48 | 18 | 16 | 2 (0) | 32 | 0 | 16 | 33 % | 89 % | 0/16 (0) | 16/16 (16) | 2/16 (0) |
| bankdruecken | bench_press | 48 | 16 | 16 | 0 (0) | 32 | 0 | 33 | 33 % | 100 % | 16/16 (16) | 0/16 (0) | 0/16 (0) |
| klimmzug | pull_up | 48 | 30 | 30 | 0 (0) | 18 | 3 | 16 | 63 % | 100 % | 0/16 (0) | 14/16 (14) | 16/16 (16) |
| latzug | lat_pulldown | 48 | 32 | 32 | 0 (0) | 16 | 4 | 16 | 67 % | 100 % | 0/16 (0) | 16/16 (16) | 16/16 (16) |
| ausfallschritt | lunge | 48 | 8 | 8 | 0 (0) | 40 | 14 | 33 | 17 % | 100 % | 8/16 (8) | 0/16 (0) | 0/16 (0) |
| hip_thrust | hip_thrust | 48 | 16 | 16 | 0 (0) | 32 | 0 | 32 | 33 % | 100 % | 16/16 (16) | 0/16 (0) | 0/16 (0) |
| hampelmann | jumping_jack | 48 | 32 | 32 | 0 (0) | 16 | 0 | 16 | 67 % | 100 % | 0/16 (0) | 16/16 (16) | 16/16 (16) |
| strecksprung | squat_jump | 48 | 16 | 16 | 0 (0) | 32 | 16 | 32 | 33 % | 100 % | 16/16 (16) | 0/16 (0) | 0/16 (0) |
| liegestuetz | push_up | 48 | 16 | 16 | 0 (0) | 32 | 0 | 32 | 33 % | 100 % | 16/16 (16) | 0/16 (0) | 0/16 (0) |
| kettlebell_swing | kettlebell_swing | 48 | 16 | 16 | 0 (0) | 32 | 0 | 16 | 33 % | 100 % | 16/16 (16) | 0/16 (0) | 0/16 (0) |
| dips | dip | 48 | 16 | 16 | 0 (0) | 32 | 0 | 17 | 33 % | 100 % | 16/16 (16) | 0/16 (0) | 0/16 (0) |
| situp | sit_up | 48 | 16 | 16 | 0 (0) | 32 | 0 | 17 | 33 % | 100 % | 16/16 (16) | 0/16 (0) | 0/16 (0) |
| crunch | crunch | 48 | 16 | 16 | 0 (0) | 32 | 0 | 32 | 33 % | 100 % | 16/16 (16) | 0/16 (0) | 0/16 (0) |
| thruster | thruster | 48 | 16 | 16 | 0 (0) | 32 | 0 | 32 | 33 % | 100 % | 16/16 (16) | 0/16 (0) | 0/16 (0) |

Gründe der nicht gezählten Zyklen mit der eigenen Regel (Urteil:Grund Anzahl):

- bizepscurl: nichtBewertbar:view 32
- kabelrudern: nichtBewertbar:view 16
- rudern_vorgebeugt: nichtBewertbar:view 32
- clean_and_jerk: nichtBewertbar:view 16
- kb_clean_press: passtNicht:armsLocked 4
- kniebeuge: nichtBewertbar:view 32
- frontkniebeuge: nichtBewertbar:view 32
- kreuzheben: nichtBewertbar:view 16
- rumaenisches_kreuzheben: nichtBewertbar:view 32
- schulterdruecken: nichtBewertbar:view 16
- bankdruecken: nichtBewertbar:view 33
- klimmzug: nichtBewertbar:view 16, passtNicht:bodyRises 1, passtNicht:handsOverhead 2
- latzug: nichtBewertbar:view 16, passtNicht:handsOverhead 4
- ausfallschritt: nichtBewertbar:occluded 8, nichtBewertbar:view 25, passtNicht:hipDescends 14
- hip_thrust: nichtBewertbar:view 32
- hampelmann: nichtBewertbar:view 16
- strecksprung: nichtBewertbar:view 32, passtNicht:landing 16
- liegestuetz: nichtBewertbar:view 32
- kettlebell_swing: nichtBewertbar:view 16
- dips: nichtBewertbar:view 17
- situp: nichtBewertbar:view 17
- crunch: nichtBewertbar:view 32
- thruster: nichtBewertbar:view 32

Ohne Kameraregel (in der App nicht zählbar): medizinball_brustwurf, step_up, glute_bridge, seitheben.

### Teil A — Verwechslungen: fremde Regeln, die eine andere Übung zählen

Quote = Zählungen der gewählten Regel / wahre Wiederholungen der tatsächlich ausgeführten Übung (alle drei Ansichten). 100 % heißt: jede Wiederholung der anderen Übung wird als eigene gezählt. Aufgeführt: Quote ≥ 50 %; verwandte Regeln (V) nicht. † = bekannte, bewusst nicht behobene Grenze (docs/r12/bewegungsmodelle.md, Liste `bekannteGrenzen` in der JSON-Datei).

| ausgeführt | eigene Regel | fremde Regeln mit Quote ≥ 50 % |
|---|---|---|
| clean_and_jerk | clean_and_jerk | back_squat 56 %, front_squat 56 %, lunge 56 %, thruster 56 %, squat_jump 52 % |
| kb_clean_press | kettlebell_clean_press | hip_hinge 65 % |
| schulterdruecken | shoulder_press | lat_pulldown 58 % |
| klimmzug | pull_up | shoulder_press 58 % |
| latzug | lat_pulldown | shoulder_press 67 % |
| strecksprung | squat_jump | thruster 67 % †, lunge 60 % † |

Fremde Zellen (Regel × Übung) mit mindestens einer Zählung: 45 von 672; mit Quote ≥ 50 %: 11 (davon bekannte Grenze: 2); mit Quote ≥ 90 %: 0.

**Nicht als bekannte Grenze dokumentiert, Quote ≥ 50 %** (fremd F und verwandt V): latzug unter shoulder_press 67 % (F); kb_clean_press unter hip_hinge 65 % (F); thruster unter shoulder_press 63 % (V); schulterdruecken unter lat_pulldown 58 % (F); klimmzug unter shoulder_press 58 % (F); clean_and_jerk unter back_squat 56 % (F); clean_and_jerk unter front_squat 56 % (F); clean_and_jerk unter lunge 56 % (F); clean_and_jerk unter thruster 56 % (F); clean_and_jerk unter squat_jump 52 % (F).

### Teil A — Störungen ohne Satz (Zählungen je Aufnahme)

| Störung | Regeln mit Zählung (je Aufnahme) |
|---|---|
| stehen | keine |
| aufheben | back_squat 0,33, front_squat 0,33, lunge 0,33, squat_jump 0,33, thruster 0,33 |
| ablegen | back_squat 0,17, front_squat 0,17, hip_hinge 0,17, lunge 0,17, squat_jump 0,17, thruster 0,17 |
| hinsetzen_aufstehen | back_squat 0,33, front_squat 0,33, lunge 0,33, squat_jump 0,33, thruster 0,33, biceps_curl 0,17 |
| gehen | keine |
| satzvorbereitung | jumping_jack 1 |
| trinken | dip 0,33 |
| handy | biceps_curl 0,33 |
| handtuch | dip 0,33 |
| dehnen | jumping_jack 0,67 |
| zufall | dip 0,5, hip_hinge 0,5, biceps_curl 0,33 |
| kamera_verstellt | keine |
| zweite_person | keine |

### Teil B — Bedingungen (alle Übungen mit eigener Regel, je Zeile eine Bedingung verändert)

| Bedingung | wahr | gezählt | richtig | falsch | übersehen | davon doppelt | Teilwdh. gezählt | passt nicht | nicht bewertbar | Trefferquote | Genauigkeit | Sätze exakt | Winkelfehler (Median MAE, °) | konz. Dauer (Median MAE, s) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| basis | 192 | 180 | 179 | 1 | 13 | 1 | 0 | 18 | 12 | 93 % | 99 % | 21/24 | 3,25 | 0,34 |
| ansicht:seitlich | 192 | 133 | 132 | 1 | 60 | 1 | 0 | 12 | 44 | 69 % | 99 % | 16/24 | 4,32 | 0,37 |
| ansicht:seitlich_rechts | 192 | 132 | 132 | 0 | 60 | 0 | 0 | 16 | 52 | 69 % | 100 % | 16/24 | 4,82 | 0,37 |
| ansicht:frontal | 192 | 55 | 55 | 0 | 137 | 0 | 0 | 3 | 85 | 29 % | 100 % | 6/24 | 34,51 | 0,28 |
| ansicht:schraeg | 192 | 47 | 46 | 1 | 146 | 0 | 0 | 3 | 144 | 24 % | 98 % | 4/24 | 9,8 | 0,32 |
| ansicht:schraeg_hinten | 192 | 51 | 51 | 0 | 141 | 0 | 0 | 5 | 134 | 27 % | 100 % | 6/24 | 7,15 | 0,39 |
| bildrate:10 | 192 | 179 | 179 | 0 | 13 | 0 | 0 | 10 | 12 | 93 % | 100 % | 21/24 | 3,26 | 0,35 |
| bildrate:15 | 192 | 179 | 179 | 0 | 13 | 0 | 0 | 11 | 12 | 93 % | 100 % | 21/24 | 3,14 | 0,28 |
| bildrate:24 | 192 | 180 | 180 | 0 | 12 | 0 | 0 | 17 | 12 | 94 % | 100 % | 22/24 | 3,16 | 0,31 |
| bildrate:60 | 192 | 180 | 179 | 1 | 13 | 1 | 0 | 18 | 12 | 93 % | 99 % | 21/24 | 3,15 | 0,35 |
| bildzeit:unregelmaessig | 192 | 179 | 178 | 1 | 14 | 1 | 0 | 18 | 12 | 93 % | 99 % | 20/24 | 3,24 | 0,39 |
| bildzeit:verlust20 | 192 | 180 | 179 | 1 | 13 | 1 | 0 | 17 | 12 | 93 % | 99 % | 21/24 | 3,2 | 0,34 |
| bildzeit:luecken | 192 | 178 | 176 | 2 | 16 | 2 | 0 | 16 | 12 | 92 % | 99 % | 18/24 | 3,1 | 0,35 |
| bildzeit:ohnePerson5 | 192 | 179 | 179 | 0 | 13 | 0 | 0 | 17 | 12 | 93 % | 100 % | 21/24 | 3,16 | 0,41 |
| rauschen:0.012 | 192 | 183 | 180 | 3 | 12 | 2 | 0 | 18 | 11 | 94 % | 98 % | 20/24 | 6,16 | 0,32 |
| rauschen:0.025 | 192 | 196 | 174 | 22 | 18 | 20 | 0 | 47 | 13 | 91 % | 89 % | 12/24 | 9,54 | 0,49 |
| verdeckung:arm_nah | 192 | 162 | 160 | 2 | 32 | 2 | 0 | 19 | 28 | 83 % | 99 % | 12/24 | 3,19 | 0,32 |
| verdeckung:bein_nah | 192 | 165 | 163 | 2 | 29 | 2 | 0 | 9 | 29 | 85 % | 99 % | 13/24 | 3,34 | 0,2 |
| verdeckung:handgelenke | 192 | 163 | 160 | 3 | 32 | 3 | 0 | 19 | 26 | 83 % | 98 % | 15/24 | 3,25 | 0,3 |
| verdeckung:unterkoerper | 192 | 161 | 160 | 1 | 32 | 1 | 0 | 9 | 33 | 83 % | 99 % | 13/24 | 3,35 | 0,27 |
| koerper:langbeinig | 192 | 180 | 178 | 2 | 14 | 2 | 0 | 19 | 11 | 93 % | 99 % | 19/24 | 3,55 | 0,3 |
| koerper:langer_rumpf | 192 | 179 | 179 | 0 | 13 | 0 | 0 | 19 | 12 | 93 % | 100 % | 21/24 | 3,03 | 0,28 |
| koerper:gross_langarmig | 192 | 179 | 179 | 0 | 13 | 0 | 0 | 16 | 12 | 93 % | 100 % | 21/24 | 3,15 | 0,32 |
| koerper:klein_breit | 192 | 182 | 180 | 2 | 12 | 2 | 0 | 16 | 12 | 94 % | 99 % | 22/24 | 3,44 | 0,34 |
| kamera:tief | 192 | 170 | 168 | 2 | 24 | 2 | 0 | 16 | 23 | 88 % | 99 % | 18/24 | 4,06 | 0,32 |
| kamera:hoch | 192 | 130 | 121 | 9 | 71 | 9 | 0 | 17 | 62 | 63 % | 93 % | 11/24 | 2,92 | 0,36 |
| kamera:nah | 192 | 149 | 147 | 2 | 45 | 0 | 0 | 14 | 18 | 77 % | 99 % | 17/24 | 3,15 | 0,29 |
| kamera:formatGewechselt | 192 | 181 | 179 | 2 | 13 | 2 | 0 | 17 | 12 | 93 % | 99 % | 21/24 | 4,03 | 0,37 |
| kamera:versetzt | 192 | 116 | 115 | 1 | 77 | 1 | 0 | 10 | 79 | 60 % | 99 % | 4/24 | 6,55 | 0,27 |
| tempo:schnell | 192 | 179 | 179 | 0 | 13 | 0 | 0 | 12 | 12 | 93 % | 100 % | 21/24 | 3,32 | 0,21 |
| tempo:langsam | 192 | 181 | 180 | 1 | 12 | 1 | 0 | 17 | 12 | 94 % | 99 % | 22/24 | 3,22 | 0,66 |
| teilwdh:0.3 | 192 | 196 | 179 | 17 | 13 | 3 | 14 | 23 | 12 | 93 % | 91 % | 14/24 | 3,37 | 0,37 |
| teilwdh:0.5 | 192 | 209 | 178 | 31 | 14 | 3 | 28 | 28 | 15 | 93 % | 85 % | 8/24 | 3,44 | 0,32 |
| teilwdh:0.7 | 192 | 221 | 179 | 42 | 13 | 3 | 39 | 20 | 15 | 93 % | 81 % | 2/24 | 3,31 | 0,34 |
| stoerung:mitten | 192 | 171 | 166 | 5 | 26 | 1 | 0 | 36 | 12 | 87 % | 97 % | 15/24 | 3,77 | 0,31 |
| stoerung:vorNach | 192 | 180 | 161 | 19 | 31 | 9 | 0 | 41 | 16 | 84 % | 89 % | 10/24 | 3,1 | 0,34 |
| stoerung:zufall | 192 | 166 | 161 | 5 | 31 | 0 | 0 | 79 | 16 | 84 % | 97 % | 12/24 | 3,14 | 0,36 |
| stoerung:zweitePerson | 192 | 176 | 176 | 0 | 16 | 0 | 0 | 20 | 15 | 92 % | 100 % | 19/24 | 3,25 | 0,35 |

### Teil C — Ausgewählte Bewegungen über Ansicht und Bildrate (Zählungen je Regel)

**kabelrudern** (eigene Regel: seated_cable_row; wahr je Variante: 8/8/8/8/8/8/8/8/8/8)

| Regel | basis | ansicht:seitlich | ansicht:seitlich_rechts | ansicht:frontal | ansicht:schraeg | ansicht:schraeg_hinten | bildrate:10 | bildrate:15 | bildrate:24 | bildrate:60 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **seated_cable_row** | 8 | 8 | 8 | 0 | 0 | 0 | 8 | 8 | 8 | 8 |

**butterfly** (eigene Regel: butterfly; wahr je Variante: 8/8/8/8/8/8/8/8/8/8)

| Regel | basis | ansicht:seitlich | ansicht:seitlich_rechts | ansicht:frontal | ansicht:schraeg | ansicht:schraeg_hinten | bildrate:10 | bildrate:15 | bildrate:24 | bildrate:60 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **butterfly** | 8 | 0 | 0 | 8 | 8 | 8 | 8 | 8 | 8 | 8 |

**clean_and_jerk** (eigene Regel: clean_and_jerk; wahr je Variante: 8/8/8/8/8/8/8/8/8/8)

| Regel | basis | ansicht:seitlich | ansicht:seitlich_rechts | ansicht:frontal | ansicht:schraeg | ansicht:schraeg_hinten | bildrate:10 | bildrate:15 | bildrate:24 | bildrate:60 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| back_squat | 11 | 12 | 11 | 0 | 0 | 0 | 8 | 8 | 11 | 13 |
| front_squat | 11 | 12 | 11 | 0 | 0 | 0 | 8 | 8 | 11 | 13 |
| deadlift | 8 | 8 | 8 | 0 | 0 | 0 | 8 | 8 | 8 | 8 |
| lunge | 11 | 12 | 11 | 0 | 0 | 0 | 8 | 8 | 11 | 13 |
| shoulder_press | 0 | 0 | 0 | 0 | 8 | 8 | 0 | 0 | 0 | 0 |
| thruster | 11 | 12 | 11 | 0 | 0 | 0 | 8 | 8 | 11 | 13 |
| squat_jump | 10 | 11 | 10 | 0 | 0 | 0 | 8 | 8 | 9 | 11 |
| **clean_and_jerk** | 0 | 0 | 0 | 8 | 8 | 4 | 0 | 0 | 0 | 0 |

**kb_clean_press** (eigene Regel: kettlebell_clean_press; wahr je Variante: 8/8/8/8/8/8/8/8/8/8)

| Regel | basis | ansicht:seitlich | ansicht:seitlich_rechts | ansicht:frontal | ansicht:schraeg | ansicht:schraeg_hinten | bildrate:10 | bildrate:15 | bildrate:24 | bildrate:60 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| hip_hinge | 0 | 16 | 15 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| kettlebell_swing | 0 | 0 | 8 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| **kettlebell_clean_press** | 8 | 0 | 0 | 8 | 7 | 8 | 8 | 8 | 8 | 8 |

**medizinball_brustwurf** (eigene Regel: keine; wahr je Variante: 8/8/8/8/8/8/8/8/8/8)

| Regel | basis | ansicht:seitlich | ansicht:seitlich_rechts | ansicht:frontal | ansicht:schraeg | ansicht:schraeg_hinten | bildrate:10 | bildrate:15 | bildrate:24 | bildrate:60 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|

**seitheben** (eigene Regel: keine; wahr je Variante: 8/8/8/8/8/8/8/8/8/8)

| Regel | basis | ansicht:seitlich | ansicht:seitlich_rechts | ansicht:frontal | ansicht:schraeg | ansicht:schraeg_hinten | bildrate:10 | bildrate:15 | bildrate:24 | bildrate:60 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|

**strecksprung** (eigene Regel: squat_jump; wahr je Variante: 8/8/8/8/8/8/8/8/8/8)

| Regel | basis | ansicht:seitlich | ansicht:seitlich_rechts | ansicht:frontal | ansicht:schraeg | ansicht:schraeg_hinten | bildrate:10 | bildrate:15 | bildrate:24 | bildrate:60 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| back_squat | 16 | 16 | 16 | 0 | 0 | 0 | 16 | 16 | 16 | 16 |
| front_squat | 16 | 16 | 16 | 0 | 0 | 0 | 16 | 16 | 16 | 16 |
| lunge | 16 | 15 | 14 | 0 | 0 | 0 | 14 | 16 | 15 | 16 |
| thruster | 16 | 16 | 16 | 0 | 0 | 0 | 16 | 16 | 16 | 16 |
| **squat_jump** | 8 | 8 | 8 | 0 | 0 | 0 | 8 | 8 | 8 | 8 |

**kniebeuge** (eigene Regel: back_squat; wahr je Variante: 8/8/8/8/8/8/8/8/8/8)

| Regel | basis | ansicht:seitlich | ansicht:seitlich_rechts | ansicht:frontal | ansicht:schraeg | ansicht:schraeg_hinten | bildrate:10 | bildrate:15 | bildrate:24 | bildrate:60 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **back_squat** | 8 | 8 | 8 | 0 | 0 | 0 | 8 | 8 | 8 | 8 |
| front_squat | 8 | 8 | 8 | 0 | 0 | 0 | 8 | 8 | 8 | 8 |
| lunge | 8 | 8 | 8 | 0 | 0 | 0 | 8 | 8 | 8 | 8 |
| pull_up | 0 | 0 | 0 | 7 | 0 | 7 | 0 | 0 | 0 | 0 |
| lat_pulldown | 0 | 0 | 0 | 5 | 0 | 2 | 0 | 0 | 0 | 0 |
| shoulder_press | 0 | 0 | 0 | 8 | 0 | 0 | 0 | 0 | 0 | 0 |
| thruster | 8 | 8 | 8 | 0 | 0 | 0 | 8 | 8 | 8 | 8 |
| squat_jump | 8 | 8 | 8 | 0 | 0 | 0 | 8 | 8 | 8 | 8 |

**liegestuetz** (eigene Regel: push_up; wahr je Variante: 8/8/8/8/8/8/8/8/8/8)

| Regel | basis | ansicht:seitlich | ansicht:seitlich_rechts | ansicht:frontal | ansicht:schraeg | ansicht:schraeg_hinten | bildrate:10 | bildrate:15 | bildrate:24 | bildrate:60 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **push_up** | 8 | 8 | 8 | 0 | 0 | 0 | 8 | 8 | 8 | 8 |
| bent_over_row | 8 | 8 | 8 | 0 | 0 | 0 | 8 | 8 | 8 | 8 |

**kreuzheben** (eigene Regel: deadlift; wahr je Variante: 8/8/8/8/8/8/8/8/8/8)

| Regel | basis | ansicht:seitlich | ansicht:seitlich_rechts | ansicht:frontal | ansicht:schraeg | ansicht:schraeg_hinten | bildrate:10 | bildrate:15 | bildrate:24 | bildrate:60 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **deadlift** | 8 | 8 | 8 | 0 | 0 | 0 | 8 | 8 | 8 | 8 |

<!-- matrix:ende -->

## 7. Vorher/nachher: Zähler R11 gegen R12.2

<!-- vergleich:anfang (erzeugt von tests/motion/matrix.spec.ts, nicht von Hand ändern) -->

Vorher: Zähler `3c4e5efda413d3db` (R11, Datei `docs/r12/verwechslungsmatrix-r11.json`, eingefroren). Nachher: Zähler `9e1965a60388c9c6` (Datei `docs/r12/verwechslungsmatrix.json`). Beide Läufe mit denselben künstlichen Bewegungen (gleiche Keime); Herkunft **synthetisch**.

**Teil A, eigene Regel, nach Ansicht** (alle Übungen, die im jeweiligen Stand eine Regel haben):

| Ansicht | vorher: wahr / gezählt / richtig | Trefferquote | Genauigkeit | nachher: wahr / gezählt / richtig | Trefferquote | Genauigkeit |
|---|---:|---:|---:|---:|---:|---:|
| seitlich | 432 / 475 / 404 | 94 % | 85 % | 384 / 264 / 264 | 69 % | 100 % |
| frontal | 432 / 429 / 315 | 73 % | 73 % | 384 / 109 / 109 | 28 % | 100 % |
| schraeg | 432 / 448 / 388 | 90 % | 87 % | 384 / 95 / 93 | 24 % | 98 % |
| alle | 1296 / 1352 / 1107 | 85 % | 82 % | 1152 / 468 / 466 | 40 % | 100 % |

**Teil A, eigene Regel je Übung** (gezählt/richtig von 48; nachher dazu passt nicht / nicht bewertbar):

| Übung | vorher Regel | gezählt/richtig | Treffer / Genauigkeit | nachher Regel | gezählt/richtig | passt nicht / nicht bewertbar | Treffer / Genauigkeit |
|---|---|---:|---:|---|---:|---:|---:|
| bizepscurl | biceps_curl | 48/48 | 100 % / 100 % | biceps_curl | 16/16 | 0 / 32 | 33 % / 100 % |
| kabelrudern | pattern_pull | 32/32 | 67 % / 100 % | seated_cable_row | 16/16 | 0 / 16 | 33 % / 100 % |
| rudern_vorgebeugt | bent_over_row | 48/48 | 100 % / 100 % | bent_over_row | 16/16 | 0 / 32 | 33 % / 100 % |
| butterfly | pattern_push | 98/48 | 100 % / 49 % | butterfly | 32/32 | 0 / 0 | 67 % / 100 % |
| clean_and_jerk | pattern_push | 96/48 | 100 % / 50 % | clean_and_jerk | 32/32 | 0 / 16 | 67 % / 100 % |
| kb_clean_press | pattern_push | 62/16 | 33 % / 26 % | kettlebell_clean_press | 28/28 | 4 / 0 | 58 % / 100 % |
| medizinball_brustwurf | pattern_push | 44/42 | 88 % / 96 % | keine Regel | – | – | – |
| kniebeuge | back_squat | 48/48 | 100 % / 100 % | back_squat | 16/16 | 0 / 32 | 33 % / 100 % |
| frontkniebeuge | front_squat | 48/48 | 100 % / 100 % | front_squat | 16/16 | 0 / 32 | 33 % / 100 % |
| kreuzheben | deadlift | 32/32 | 67 % / 100 % | deadlift | 16/16 | 0 / 16 | 33 % / 100 % |
| rumaenisches_kreuzheben | hip_hinge | 48/48 | 100 % / 100 % | hip_hinge | 16/16 | 0 / 32 | 33 % / 100 % |
| schulterdruecken | shoulder_press | 34/32 | 67 % / 94 % | shoulder_press | 18/16 | 0 / 16 | 33 % / 89 % |
| bankdruecken | bench_press | 48/48 | 100 % / 100 % | bench_press | 16/16 | 0 / 33 | 33 % / 100 % |
| klimmzug | pull_up | 49/48 | 100 % / 98 % | pull_up | 30/30 | 3 / 16 | 63 % / 100 % |
| latzug | lat_pulldown | 52/48 | 100 % / 92 % | lat_pulldown | 32/32 | 4 / 16 | 67 % / 100 % |
| ausfallschritt | lunge | 92/48 | 100 % / 52 % | lunge | 8/8 | 14 / 33 | 17 % / 100 % |
| step_up | pattern_squat | 34/18 | 38 % / 53 % | keine Regel | – | – | – |
| hip_thrust | hip_thrust | 45/45 | 94 % / 100 % | hip_thrust | 16/16 | 0 / 32 | 33 % / 100 % |
| glute_bridge | pattern_hinge | 42/42 | 88 % / 100 % | keine Regel | – | – | – |
| hampelmann | jumping_jack | 48/48 | 100 % / 100 % | jumping_jack | 32/32 | 0 / 16 | 67 % / 100 % |
| seitheben | – | – | – | keine Regel | – | – | – |
| strecksprung | squat_jump | 64/32 | 67 % / 50 % | squat_jump | 16/16 | 16 / 32 | 33 % / 100 % |
| liegestuetz | push_up | 48/48 | 100 % / 100 % | push_up | 16/16 | 0 / 32 | 33 % / 100 % |
| kettlebell_swing | kettlebell_swing | 32/32 | 67 % / 100 % | kettlebell_swing | 16/16 | 0 / 16 | 33 % / 100 % |
| dips | dip | 32/32 | 67 % / 100 % | dip | 16/16 | 0 / 17 | 33 % / 100 % |
| situp | sit_up | 32/32 | 67 % / 100 % | sit_up | 16/16 | 0 / 17 | 33 % / 100 % |
| crunch | crunch | 48/48 | 100 % / 100 % | crunch | 16/16 | 0 / 32 | 33 % / 100 % |
| thruster | thruster | 48/48 | 100 % / 100 % | thruster | 16/16 | 0 / 32 | 33 % / 100 % |

**Fehlzählungen der externen Prüfung R11:** Bizepscurls, gezählt unter der Regel, die die App für die genannte Übung wählt (Quote über alle drei Ansichten).

| gewählte Übung | vorher Regel | Quote | nachher Regel | Quote |
|---|---|---:|---|---:|
| kabelrudern | pattern_pull | 100 % | seated_cable_row | 0 % |
| butterfly | pattern_push | 100 % | butterfly | 0 % |
| clean_and_jerk | pattern_push | 100 % | clean_and_jerk | 0 % |
| kb_clean_press | pattern_push | 100 % | kettlebell_clean_press | 0 % |
| medizinball_brustwurf | pattern_push | 100 % | keine Regel (nicht zählbar) | – |

**Fremde Zellen (Regel × Übung):**

| | Regeln | Zellen | mit Zählung | Quote ≥ 50 % | davon bekannte Grenze | Quote ≥ 90 % |
|---|---:|---:|---:|---:|---:|---:|
| vorher | 24 | 672 | 369 | 239 | – | 136 |
| nachher | 24 | 672 | 45 | 11 | 2 | 0 |

Regeln nur vorher: pattern_squat, pattern_hinge, pattern_push, pattern_pull. Nur nachher: seated_cable_row, butterfly, clean_and_jerk, kettlebell_clean_press.

**Störungen ohne Satz** (Zählungen je Aufnahme, Summe über alle Regeln; in Klammern die Zahl der Regeln mit Zählung):

| Störung | vorher | nachher |
|---|---:|---:|
| stehen | 0 (0) | 0 (0) |
| aufheben | 7 (10) | 1,65 (5) |
| ablegen | 8,19 (11) | 1,02 (6) |
| hinsetzen_aufstehen | 16,03 (20) | 1,82 (6) |
| gehen | 6 (6) | 0 (0) |
| satzvorbereitung | 15,8 (17) | 1 (1) |
| trinken | 26,36 (10) | 0,33 (1) |
| handy | 9 (9) | 0,33 (1) |
| handtuch | 9 (9) | 0,33 (1) |
| dehnen | 1,5 (2) | 0,67 (1) |
| zufall | 74,15 (18) | 1,33 (3) |
| kamera_verstellt | 0,5 (1) | 0 (0) |
| zweite_person | 1,01 (5) | 0 (0) |

**Teil B, Bedingungen** (alle Übungen mit eigener Regel; vorher 27, nachher so viele, wie eine Regel haben):

| Bedingung | vorher Treffer / Genauigkeit / Sätze exakt | nachher Treffer / Genauigkeit / Sätze exakt | nachher passt nicht / nicht bewertbar |
|---|---:|---:|---:|
| basis | 97 % / 76 % / 18/27 | 93 % / 99 % / 21/24 | 18 / 12 |
| ansicht:seitlich | 94 % / 87 % / 19/27 | 69 % / 99 % / 16/24 | 12 / 44 |
| ansicht:seitlich_rechts | 97 % / 85 % / 19/27 | 69 % / 100 % / 16/24 | 16 / 52 |
| ansicht:frontal | 75 % / 76 % / 13/27 | 29 % / 100 % / 6/24 | 3 / 85 |
| ansicht:schraeg | 90 % / 87 % / 18/27 | 24 % / 98 % / 4/24 | 3 / 144 |
| ansicht:schraeg_hinten | 90 % / 91 % / 19/27 | 27 % / 100 % / 6/24 | 5 / 134 |
| bildrate:10 | 97 % / 85 % / 19/27 | 93 % / 100 % / 21/24 | 10 / 12 |
| bildrate:15 | 97 % / 82 % / 19/27 | 93 % / 100 % / 21/24 | 11 / 12 |
| bildrate:24 | 97 % / 78 % / 18/27 | 94 % / 100 % / 22/24 | 17 / 12 |
| bildrate:60 | 97 % / 79 % / 18/27 | 93 % / 99 % / 21/24 | 18 / 12 |
| bildzeit:unregelmaessig | 97 % / 79 % / 18/27 | 93 % / 99 % / 20/24 | 18 / 12 |
| bildzeit:verlust20 | 97 % / 77 % / 18/27 | 93 % / 99 % / 21/24 | 17 / 12 |
| bildzeit:luecken | 97 % / 77 % / 17/27 | 92 % / 99 % / 18/24 | 16 / 12 |
| bildzeit:ohnePerson5 | 97 % / 80 % / 18/27 | 93 % / 100 % / 21/24 | 17 / 12 |
| rauschen:0.012 | 94 % / 75 % / 17/27 | 94 % / 98 % / 20/24 | 18 / 11 |
| rauschen:0.025 | 90 % / 59 % / 6/27 | 91 % / 89 % / 12/24 | 47 / 13 |
| verdeckung:arm_nah | 96 % / 80 % / 17/27 | 83 % / 99 % / 12/24 | 19 / 28 |
| verdeckung:bein_nah | 96 % / 79 % / 17/27 | 85 % / 99 % / 13/24 | 9 / 29 |
| verdeckung:handgelenke | 95 % / 86 % / 17/27 | 83 % / 98 % / 15/24 | 19 / 26 |
| verdeckung:unterkoerper | 97 % / 78 % / 17/27 | 83 % / 99 % / 13/24 | 9 / 33 |
| koerper:langbeinig | 97 % / 78 % / 18/27 | 93 % / 99 % / 19/24 | 19 / 11 |
| koerper:langer_rumpf | 97 % / 78 % / 18/27 | 93 % / 100 % / 21/24 | 19 / 12 |
| koerper:gross_langarmig | 97 % / 78 % / 18/27 | 93 % / 100 % / 21/24 | 16 / 12 |
| koerper:klein_breit | 97 % / 76 % / 18/27 | 94 % / 99 % / 22/24 | 16 / 12 |
| kamera:tief | 94 % / 78 % / 18/27 | 88 % / 99 % / 18/24 | 16 / 23 |
| kamera:hoch | 97 % / 81 % / 19/27 | 63 % / 93 % / 11/24 | 17 / 62 |
| kamera:nah | 82 % / 74 % / 14/27 | 77 % / 99 % / 17/24 | 14 / 18 |
| kamera:formatGewechselt | 97 % / 79 % / 18/27 | 93 % / 99 % / 21/24 | 17 / 12 |
| kamera:versetzt | 95 % / 84 % / 18/27 | 60 % / 99 % / 4/24 | 10 / 79 |
| tempo:schnell | 97 % / 83 % / 18/27 | 93 % / 100 % / 21/24 | 12 / 12 |
| tempo:langsam | 97 % / 71 % / 18/27 | 94 % / 99 % / 22/24 | 17 / 12 |
| teilwdh:0.3 | 97 % / 72 % / 9/27 | 93 % / 91 % / 14/24 | 23 / 12 |
| teilwdh:0.5 | 97 % / 66 % / 1/27 | 93 % / 85 % / 8/24 | 28 / 15 |
| teilwdh:0.7 | 97 % / 64 % / 0/27 | 93 % / 81 % / 2/24 | 20 / 15 |
| stoerung:mitten | 93 % / 64 % / 8/27 | 87 % / 97 % / 15/24 | 36 / 12 |
| stoerung:vorNach | 91 % / 63 % / 2/27 | 84 % / 89 % / 10/24 | 41 / 16 |
| stoerung:zufall | 91 % / 57 % / 2/27 | 84 % / 97 % / 12/24 | 79 / 16 |
| stoerung:zweitePerson | 97 % / 77 % / 15/27 | 92 % / 100 % / 19/24 | 20 / 15 |

<!-- vergleich:ende -->

## 8. Bewertung

Alles hier gilt für **künstliche Bewegungen** (Stufe 3): es beschreibt, wie
sich der Zähler auf dem Generator verhält, nicht auf Menschen. Ursachen sind
an Einzelaufnahmen nachgesehen (Zählgröße je Bild, Urteile und Merkmalswerte
aus `counterSummary`); wo eine Ursache nur vermutet ist, steht das dabei.
Vorher = Zähler R11 (`3c4e5efda413d3db`), nachher = Zähler mit den
Bewegungsmodellen aus R12.2 (`ee5a9c90b5c840ae`). Die Bewegungen sind in
beiden Läufen dieselben: die Dateien der Bewegungserzeugung sind seit dem
R11-Lauf unverändert (`git diff 38eb529 -- tests/motion/{mathe,koerper,haltung,uebungen,stoerungen,kamera,aufnahme}.ts`
ist leer).

### 8.1 Was R12.2 verändert hat

- **Die Fehlzählungen der externen Prüfung R11 sind weg.** Bizepscurls unter
  Kabelrudern, Butterfly, Umsetzen und Stoßen, Kettlebell Clean & Press:
  vorher je 100 %, nachher je 0 %. Medizinball-Brustwurf hat keine Regel mehr.
- **Verwechslungen fast verschwunden.** Fremde Zellen (Regel × Übung) mit
  Zählung: 369 → 58 von 672; mit Quote ≥ 50 %: 239 → 14 (davon 3 bekannte
  Grenzen); ≥ 90 %: 136 → 4.
- **Alltagsbewegungen zählen kaum noch.** Zählungen je Aufnahme, Summe über
  alle Regeln: Zufallsbewegungen 74,2 → 1,5; Trinken 26,4 → 0,3;
  Hinsetzen/Aufstehen 16,0 → 1,8; Satzvorbereitung 15,8 → 1,5; Gehen 6 → 0.
- **Genauigkeit hoch, Trefferquote nur in der verlangten Ansicht.** Teil A
  über alle Übungen mit Regel: Genauigkeit 82 % → 97 %, Trefferquote
  85 % → 45 %. Der Rückgang liegt fast ganz an der Ansicht: seitlich 94 % →
  85 %, frontal 73 % → 28 %, schräg (45°) 90 % → 23 %. Was nicht in der
  verlangten Ansicht steht, ist jetzt «nicht bewertbar» statt falsch gezählt
  — so ist es gewollt («das System rät nicht»).
- **Teil B** (Übungen in ihrer üblichen Ansicht): Trefferquote 97 % → 93 %,
  Genauigkeit 76 % → 97 %. Unter Rauschen 2,5 %: Genauigkeit 59 % → 89 %;
  Teilwiederholungen 50 %: 66 % → 85 %; Zufallsbewegungen vor und Dehnen
  nach dem Satz: 57 % → 95 %. Bildrate 10–60, Bildverlust, Körperbau: Trefferquote 91–93 %.
- **Doppelzählungen** beim Ausfallschritt (Schwungbein) und bei
  Umsetzen und Stoßen sind weg: die Zyklen des Schwungbeins lehnt das Modell
  ab (`hipDescends`), Umsetzen und Stoßen zählt über die Handhöhe einmal je
  Wiederholung (47/48).

### 8.2 Befunde am Stand R12.2, nach Schwere

1. **Hoch — Kettlebell Swing: 0 von 48 gezählt.** Seitlich lehnt das Modell
   alle 16 ab (`handsForward`: Hände am Start −1,12 bis −1,17 Rumpflängen,
   verlangt ≥ −0,65), sonst Ansicht. **Ursache liegt vermutlich beim
   Generator, nicht beim Modell:** Im Generator kehrt die Glocke nach jedem
   Schwung bis in den Hang zurück, bevor der nächste beginnt; im fortlaufenden
   Swing beginnt der nächste Zyklus dagegen oben, wenn die Glocke vorn auf
   Brusthöhe schwebt — davon geht das Modell aus. Den Generator jetzt zu
   ändern, hätte den Vorher/nachher-Vergleich gebrochen; Folgearbeit
   (Abschnitt 11). Reale Aufnahmen (R12.17) entscheiden.
2. **Mittel — Schräge Aufstellung (45°) gilt als frontal.** Für alle
   seitlichen Regeln sind die Zyklen dann «nicht bewertbar» (Ansicht), z. B.
   kniebeuge schräg 0/16, schräg von hinten ebenso. Die Ansichtsschätzung
   (`estimateView`, `src/domain/repCounter.ts:240`, Schulterbreite gegen
   Rumpflänge, Grenzen 0,3/0,5) ordnet im Einzelversuch (Stehen, fünf
   Körperbauten, Drehung aus der Seitenansicht in 5°-Schritten) **ab 30–40°
   Drehung «frontal»** ein, je nach Körperbau; darunter «unklar», was nicht
   sperrt. R12.2 hat ±15° geprüft (`bewegungsmodelle.md` §7). Folge für die
   Oberfläche: die Aufstellhilfe muss die Seitenansicht deutlich verlangen.
   Teil B «kamera:versetzt» (Kamera wird im Satz versetzt): Trefferquote
   95 % → 60 %. Nebenbefund: die reine Seitenansicht ergibt im Generator
   «unklar», nicht «seitlich», weil die abgewandte Schulter und Hüfte als
   wenig sichtbar gelten; die Ansichtsprüfung wirkt hier also nur als «nicht
   frontal». Ob die Pose-Erkennung das ebenso liefert, zeigen erst reale
   Aufnahmen.
3. **Mittel — Strecksprung: die Landung zählt trotz Landungsregel oft mit.**
   squat_jump seitlich 27 gezählt bei 16 wahren Sprüngen: 11 Landungen
   gezählt, 5 als Landung verworfen (`landing`). Ursache nicht abschließend geklärt;
   vermutet: die Flugphase wird im Fenster «danach» erst erkannt, wenn der
   Landezyklus schon begonnen hat (der Zyklus gilt dann nicht als «nach
   einer Flugphase»).
4. **Mittel — Latzug zählt Drückübungen.** lat_pulldown zählt
   bankdruecken, schulterdruecken und clean_and_jerk zu 100 % (alle drei
   Ansichten), thruster zu 56 %. Das Modell verlangt nur «Hände am Start über
   der Nase». Bankdrücken wäre über die Rumpflage trennbar (liegend);
   Schulterdrücken nicht (Abschnitt 10 A: gleicher Armweg). Nicht in
   `bewegungsmodelle.md` §6 geprüft.
5. **Mittel — Kettlebell Clean & Press zählt Umsetzen und Stoßen (100 %).**
   Die Regel zählt die höhere Hand; dass die zweite Hand unten bleibt, ist
   keine Pflicht (`src/domain/motionModels/models.ts:579`). Trennbar (zweite
   Hand), ähnliche Bewegung. Außerdem: seitlich mit abgewandter Arbeitshand
   0/16, ohne ein einziges Urteil «nicht bewertbar» — stilles Übersehen statt
   Hinweis (Ansicht «unklar» sperrt nicht; vermutlich wertet die Zählgröße
   dann nur die nahe, ruhende Hand).
6. **Mittel — Schulterdrücken zählt Ziehen von oben.** shoulder_press zählt
   latzug 63 % und klimmzug 58 % (dazu thruster 96 %, verwandt: Push Press).
   Der Armweg zwischen Kopf und Schulter ist derselbe; beim Klimmzug wäre das
   Steigen des Körpers ein Merkmal, beim Latzug gibt es keins (Abschnitt
   10 A).
7. **Gering — Projektion in der Seitenansicht.** dip zählt butterfly
   (2 je Wiederholung) und clean_and_jerk (2 je Wiederholung) nur seitlich,
   seated_cable_row zählt butterfly seitlich (1,9 je Wiederholung):
   Ellbogenwinkel im Bild ändert sich durch die Projektion (Abschnitt 10 B).
   Ein Merkmal «Schultern sinken» würde Dips trennen.
8. **Gering — Hüftbeugen zählt das Umsetzen der Kettlebell** (hip_hinge
   unter kb_clean_press seitlich 1,9 je Wiederholung). Das Umsetzen beginnt
   mit einer Hüftbeugung; verwandte Bewegung.
9. **Gering — Step-up unter Ausfallschritt wird gelegentlich gezählt**
   (Negativfall, 8.5). Gezählt werden Zyklen zwischen zwei Wiederholungen,
   in denen der Fuß auf den Kasten gehoben wird: der tiefere Fuß sinkt nicht
   (`feetStayDown` 0), die Hüfte sinkt 0,06–0,08 Rumpflängen und erfüllt
   knapp die Schwelle 0,05. Hängt am Generator (wie stark das Standbein dabei
   nachgibt); R12.2 §6 nennt das Paar «nein».
10. **Beobachtung — einseitige Übungen mit abgewandter Arbeitsseite.**
    Ausfallschritt seitlich: Wiederholungen mit dem abgewandten Bein vorn
    sind «nicht bewertbar» (`occluded`), statt wie vorher still übersehen —
    seitlich 8 von 16 gezählt. Kettlebell Clean & Press: die Regel ist von
    vorn, die höhere Hand zählt — der R11-Befund «Seite springt» betrifft
    diese Regel nicht mehr.

### 8.3 Bekannte Grenzen (bewusst nicht behoben, `docs/r12/bewegungsmodelle.md`)

In der Matrix mit † und in `bekannteGrenzen` gekennzeichnet, in den
Negativfällen als erwartetes Scheitern (`test.fail`) mit Fundstelle:

| ausgeführt | Regel | nachher | Fundstelle |
|---|---|---:|---|
| klimmzug | lat_pulldown | 94 % | §6 |
| kniebeuge | lunge 33 %, squat_jump 31 % (fast jede seitliche Wiederholung) | Negativfall scheitert wie erwartet | §6, §4 Kniebeugemuster |
| strecksprung | back_squat, front_squat, thruster 67 %, lunge 60 % (2 je Sprung, nur seitlich) | back_squat: Negativfall scheitert wie erwartet | §6, §4 |
| clean_and_jerk | shoulder_press | 73 % | §4 Schulterdrücken |
| rumaenisches_kreuzheben | deadlift | 29 % | §4 Kreuzheben |

Quote über alle drei Ansichten; seitliche Regeln können nur die seitlichen
16 von 48 Wiederholungen zählen, 33 % heißt also: jede seitliche.

**Seitheben/Hampelmann ist hier keine bekannte Grenze:** §6 nennt sie nur
für Seitheben über Kopf; der Generator hebt bis Schulterhöhe (88°), und
dafür sagt §6 «nein». Ergebnis: Hampelmann zählt Seitheben nicht mehr
(Negativfall grün). Push Press, Split Jerk und Reverse Butterfly sind nicht
im Generator.

### 8.4 Die Befunde am R11-Stand und was daraus wurde

| R11-Befund | Stand R12.2 |
|---|---|
| Keine Prüfung, ob die Bewegung zur Übung passt | behoben bis auf 8.2 Nr. 4–9 und die bekannten Grenzen |
| Gemessene Seite springt von Bild zu Bild (`repCounter.ts`, Seitenwahl je Bild) | für kb_clean_press nicht mehr wirksam (Zählgröße «höhere Hand», von vorn); die Seitenwahl je Bild selbst ist unverändert (`repCounter.ts:647`) |
| Abgewandte Arbeitsseite wird nicht gezählt | Ausfallschritt: jetzt «nicht bewertbar» statt still übersehen (8.2 Nr. 10); Kettlebell Clean & Press seitlich weiter still übersehen (8.2 Nr. 5) |
| Zwei Zählungen je Wiederholung (Umsetzen und Stoßen, Ausfallschritt, Strecksprung, Step-up) | behoben für Umsetzen und Stoßen und Ausfallschritt; Strecksprung teilweise (8.2 Nr. 3); Step-up hat keine Regel mehr |
| Butterfly zählt über den Ellbogen | behoben: Zählgröße Handabstand, von vorn (frontal und schräg 16/16) |
| Frontalansicht bei Bewegungen in der Sagittalebene | jetzt «nicht bewertbar» |
| Alltagsbewegungen werden gezählt | weitgehend behoben (8.1) |
| Rauschen und langsames Tempo erzeugen Doppelzählungen | stark gemindert (Rauschen 2,5 %: Genauigkeit 89 %) |
| Teilwiederholungen werden gezählt | gemindert: bei 30/50/70 % Weg Genauigkeit 90/85/78 % |
| Seitheben hat keine Regel; Hampelmann zählt es (vorher 100 %) | Hampelmann zählt es nicht mehr (0 %); weiter keine Regel |
| Kamera zu nah | Trefferquote 82 % → 73 %, Genauigkeit 74 % → 98 %: Teile des Körpers außerhalb des Bildes werden jetzt eher nicht gezählt als falsch |

### 8.5 Negativfälle (`tests/motion/negativ.spec.ts`)

Unabhängige Nachprüfung der Paare aus `bewegungsmodelle.md` §6 und der
Fehlzählungen der externen Prüfung: Übung X in der Ansicht der Regel von Y,
fünf Körperbauten, 8 Wiederholungen; Erwartung 0 Zählungen.

- 20 Paare «nein»: **19 grün, 1 rot** — step_up unter lunge zählt 6 von 40
  (8.2 Nr. 9). Nicht übersprungen und nicht gelockert; zur Entscheidung an
  den Koordinator: entweder Modell nachschärfen (R12.2) oder als Grenze in
  `bewegungsmodelle.md` aufnehmen — erst dann darf der Fall als bekannte
  Grenze markiert werden.
- 4 bekannte Grenzen (§6 «alle»): als erwartetes Scheitern markiert, alle
  scheitern wie erwartet.
- Medizinball-Brustwurf ohne Regel; Grenzliste stimmt mit den «nein»-Paaren
  überein.

### 8.6 Was sich für Abnahmegrenzen eignet (Vorschlag, keine Festlegung)

- Diagonale je Übung **in der verlangten Ansicht** (Teil B «basis» bzw.
  Teil A seitlich für seitliche Regeln): Trefferquote und Genauigkeit.
- Fremde Zellen jetzt als harte Grenze sinnvoll (es gibt eine Ablehnung):
  Quote je Zelle, ohne die bekannten Grenzen.
- Negativfälle: 0 Zählungen (wie in `negativ.spec.ts`).
- Störungen ohne Satz: Zählungen je Aufnahme.
- «Nicht bewertbar» getrennt ausweisen: es ist kein Fehler, aber ein Grund
  für die Aufstellhilfe.
- Alle Grenzen gelten **auf dem Generator**; eine Freigabe für Nutzer braucht
  reale Proben (Stufe 4 ff.).

### 8.7 Stand R12.2b (Nachtrag, Befunde 8.2 bearbeitet)

R12.2b hat die Befunde aus 8.2 an den Bewegungsmodellen und am Zähler
bearbeitet; Einzelheiten und Begründungen in `docs/r12/bewegungsmodelle.md`
§6.1. Abschnitte 6 und 7 zeigen jetzt diesen Stand (Zähler
`4d1ec00c6676988e`, Bewegungserzeugung unverändert `f0905b7b650ed1de`). Die
Texte 8.1–8.6 beschreiben weiter den Stand R12.2. Alles synthetisch, Stufe 3.

| Kennzahl | R12.2 | R12.2b |
|---|---:|---:|
| Teil A eigene Regel, Genauigkeit (alle Ansichten) | 97 % | 100 % (514/514) |
| Teil A eigene Regel, Trefferquote seitlich / frontal / schräg | 85 % / 28 % / 23 % | 69 % / 28 % / 37 % |
| Fremde Zellen mit Zählung (von 672) | 58 | 45 |
| … mit Quote ≥ 50 % (davon bekannte Grenze) | 14 (3) | 11 (2) |
| … mit Quote ≥ 90 % | 4 | 0 |
| Teil B «basis»: Treffer / Genauigkeit / Sätze exakt | 93 % / 97 % / 18 von 24 | 93 % / 99 % / 21 von 24 |
| Teil B «ansicht:schraeg» / «schraeg_hinten»: Treffer | 23 % / 27 % | 37 % / 38 % |
| Teil B «kamera:hoch» / «kamera:nah»: Treffer | 80 % / 73 % | 90 % / 77 % |
| Teil B «rauschen:0.025»: Treffer / Genauigkeit | 80 % / 89 % | 91 % / 89 % |

Zu den Befunden aus 8.2:
- **Nr. 1 Kettlebell Swing:** 0 → 32 von 48 (seitlich und schräg je 16/16;
  frontal entsteht kein Zyklus). Das Modell prüft «Hände vorn» jetzt nach der
  Zählung, so zählen auch Schwünge aus dem Hang. Der Generator ist unverändert.
- **Nr. 2 Schräg:** Die Ansicht wird mit der Tiefe der Punkte eingeordnet;
  45° und 135° gelten als «schräg». 9 Regeln tragen schräg, die übrigen sind
  dann «nicht bewertbar» mit Grund `oblique`. Folge der genaueren Einordnung:
  Die reine Seitenansicht gilt jetzt als seitlich (Nebenbefund 8.2 Nr. 2).
  Regeln mit Ansicht «von vorn» sind dort nicht bewertbar. Teil B seitlich:
  Klimmzug, Latzug und Schulterdrücken vorher je 8 von 8, Hampelmann 5, jetzt
  je 0. Bei
  Umsetzen und Stoßen ist die übliche Ansicht des Generators seitlich, die Regel
  verlangt «von vorn»: Teil B «basis» 7 → 0 (nicht bewertbar). Das ist eine
  Entscheidung (bewegungsmodelle.md §9).
- **Nr. 3 Strecksprung:** seitlich 27 → 16 gezählt bei 16 Sprüngen.
  Ursache war ein einzelnes Bild mit zu tiefem Knöchel, das den Stand zu tief
  setzte. Keine Zeitfrage, wie 8.2 vermutete.
- **Nr. 4 Latzug:** Bankdrücken 100 % → 0, Umsetzen und Stoßen 100 % → 0;
  Schulterdrücken 100 % → 58 % (frontal und schräg, nicht trennbar,
  Abschnitt 10 A).
- **Nr. 5 Kettlebell Clean & Press:** Umsetzen und Stoßen 100 % → 0 (andere
  Hand bleibt unten). Seitlich mit abgewandter Arbeitshand bleibt 0 ohne Urteil.
  Dort entsteht kein Zyklus, der bewertet werden könnte (Vorschlag in
  bewegungsmodelle.md §9).
- **Nr. 7 Projektion:** dip zählt Butterfly, Umsetzen und Stoßen,
  Kabelrudern, Schulterdrücken, Klimmzug und Thruster nicht mehr (je 0).
  seated_cable_row zählt Butterfly nicht mehr (0).
- **Nr. 9 Step-up unter Ausfallschritt:** 0,5 → 0 je Satz (Merkmal «Hüfte
  sinkt mit dem Knie»).
- **Nicht bearbeitet:** Nr. 6 (Schulterdrücken zählt Ziehen von oben, jetzt
  Latzug 33 %, Klimmzug 29 %) und Nr. 8 (Hüftbeugen unter Kettlebell Clean &
  Press, 65 %).

Neu über 50 %:
- **Umsetzen und Stoßen unter den Kniebeugeregeln (52–56 %):** Seitlich ist
  der Fang in der Hocke und der Dip vor dem Stoß je eine Kniebeuge. Vorher
  44 %. Grund ist die Korrektur «Zyklus ohne Mindestumfang»
  (bewegungsmodelle.md §2.1): Vorher blieb ein solcher Zyklus offen und
  verschluckte den folgenden.
- **Crunch zählt Hip Thrust und Glute Bridge (je 58 %):** Die Regel trägt
  jetzt schräg, und schräg zählt sie diese Übungen so oft wie seitlich.

### 8.8 Stand R12.18: Prüfstand ohne Tiefe, wie in der App (Nachtrag)

Die unabhängige Prüfung R12.18 fand: Der Prüfstand gab dem Zähler die
**rauschfreie Tiefe** (`z`) des Generators mit. Die App gibt keine Tiefe
weiter (`detect` in `src/lib/pose.ts`; bewegungsmodelle.md §9 Nr. 6). Mit
Tiefe ordnet `frameView` 45° als «schräg» ein, ohne Tiefe oft als «von
vorn». Die Zahlen in 8.7 galten also für einen Zähler, den die App nicht hat.
Seit R12.18 zählt `tests/motion/zaehler.ts` wie die App (`appLandmarks`: x, y,
Sichtbarkeit); `zaehle(…, { mitTiefe: true })` bleibt für die Bewertung von
§9 Nr. 6 und ist mit der Generator-Tiefe eine obere Schranke.
Abschnitte 6 und 7 zeigen diesen Stand (Zähler `9e1965a60388c9c6`, Prüfstand
`bcb645c8bb7bbd14`, Bewegungserzeugung unverändert). Der Zähler selbst ist
unverändert; neu ist nur die Hilfsfunktion `appLandmarks`. Alles synthetisch,
Stufe 3.

| Kennzahl | R12.2b (mit Tiefe) | R12.18 (ohne Tiefe, wie die App) |
|---|---:|---:|
| Teil A eigene Regel, Genauigkeit (alle Ansichten) | 100 % (514/514) | 99,6 % (466/468) |
| Teil A eigene Regel, Trefferquote seitlich / frontal / schräg | 69 % / 28 % / 37 % | 69 % / 28 % / 24 % |
| Fremde Zellen mit Zählung (von 672) / Quote ≥ 50 % / ≥ 90 % | 45 / 11 / 0 | 45 / 11 / 0 (andere Zellen) |
| Teil B «basis»: Treffer / Genauigkeit / Sätze exakt | 93 % / 99 % / 21 von 24 | unverändert |
| Teil B «ansicht:schraeg» / «schraeg_hinten»: Treffer | 37 % / 38 % | 24 % / 27 % |
| Teil B «kamera:hoch»: Treffer / Genauigkeit / Sätze exakt | 90 % / 95 % / 18 von 24 | 63 % / 93 % / 11 von 24 |

Seitlich und frontal ändert sich nichts. Was sich ändert:
- **Schräg tragen vier Regeln in der App nicht:** Hüftbeugen, Bankdrücken,
  Kettlebell Swing und Crunch zählen schräg 16 → 0 von 16 (ohne Tiefe gilt
  45° als «von vorn», die Regeln verlangen seitlich: «nicht bewertbar»,
  Grund `view`, nicht `oblique`). Umsetzen und Stoßen zählt schräg 0 → 16 von
  16 (gilt als «von vorn»). Den Grund `oblique` gibt es in Teil A nicht mehr.
- **Schulterdrücken zählt Ziehen von oben schräg öfter:** Latzug 33 % → 67 %,
  Klimmzug 29 % → 58 %, Umsetzen und Stoßen 8 % → 42 %, Thruster (verwandt)
  29 % → 63 %. Mit Tiefe war die Regel schräg «nicht bewertbar».
- **Crunch zählt Hip Thrust und Glute Bridge seltener:** je 58 % → 29 %
  (schräg nicht bewertbar statt gezählt), Sit-up (verwandt) 67 % → 33 %.
- **Schulterdrücken schräg:** 2 Zählungen nach dem Satz (Nachbereitung),
  vorher 0 — die einzigen Fehlzählungen der Diagonale.
- **Kamera hoch:** Treffer 90 % → 63 %. Von oben wirkt die Schulterlinie
  breiter; ohne Tiefe gilt die Seitenansicht dann öfter als «schräg» oder
  «von vorn», und die Seitenregeln sind nicht bewertbar.

Ob die App die Tiefe weitergeben soll, bleibt die Entscheidung aus
bewegungsmodelle.md §9 Nr. 6. Die Werte «mit Tiefe» sind mit rauschfreier
Tiefe gerechnet; wie stark die geschätzte Tiefe der Erkennung rauscht, zeigen
erst reale Aufnahmen.

## 9. Grenzen der synthetischen Daten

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
  Alles, was an der Seitenwahl hängt (R11-Befund «Seite springt», 8.4), ist
  hier eher zu häufig.
- **Ein Generator.** Alle Übungen stammen aus demselben Modell; ein Zähler,
  der hier fehlerfrei ist, kann an den Eigenheiten des Generators angepasst
  sein. Gegenmittel: Schwellen aus der Biomechanik begründen, nicht aus der
  Matrix; reale Proben über `kydon.bewegung.v1` (R12.17) als eigene,
  getrennte Auswertung.
- **Winkelwahrheit in 3D.** Der Zähler misst 2D-Winkel im Bild; die Wahrheit
  ist der 3D-Winkel aus denselben Körperpunkten. Abweichungen außerhalb der
  Seitenansicht sind deshalb zum großen Teil Projektion, nicht Rauschen.
- **Kettlebell Swing im Generator.** Jeder Schwung endet im Hang, bevor der
  nächste beginnt; im fortlaufenden Swing schwebt die Glocke am oberen
  Umkehrpunkt und der nächste Zyklus beginnt dort. Das Modell von R12.2
  lehnt deshalb alle Swings ab (8.2 Nr. 1). Bis der Generator nachgezogen
  ist, sagt die Matrix über den Swing nichts.
- **Ansicht.** Die abgewandten Punkte gelten als wenig sichtbar; die
  Ansichtsschätzung liefert seitlich deshalb «unklar» (8.2 Nr. 2). Wie
  sicher die Pose-Erkennung abgewandte Punkte meldet, ist nicht modelliert.
- **Tempo.** Das Tempo des Zählers (Grad/s) ist laut Zähler «nur relativ
  vergleichbar»; die Abweichung gegen die mittlere wahre Winkelgeschwindigkeit
  im konzentrischen Weg zeigt Größenordnung und Richtung, keine Genauigkeit
  in m/s.

## 10. Was 2D-Körperpunkte grundsätzlich nicht trennen

Drei Stufen. Nur A ist auch mit dem besten Verfahren auf Körperpunkten nicht
lösbar; B hängt an der Ansicht; C ist eine Aufgabe für die Erkennung
(R12.2). Ob die Merkmale unter C auf echten Aufnahmen reichen, zeigt erst
R12.17 — hier ist es eine geometrische Begründung, keine Messung.

**A. Gleiche Körperbewegung — mit Körperpunkten nicht trennbar**

| Verwechslung | Warum |
|---|---|
| Gleiche Übung mit anderem Gerät oder anderer Last (Kniebeuge mit Stange / ohne Last, Curl mit Kurzhantel / Kabel / Stange, Kreuzheben mit Stange / Kurzhanteln) | Gerät und Last sind keine Körperpunkte. Höchstens indirekt (Griffbreite, Tempo) — keine verlässliche Unterscheidung. |
| Medizinball-Brustwurf gegen Brustdrücken am Kabel im Stand | Gleiche Armbahn; ob der Ball die Hand verlässt, zeigen die Körperpunkte nicht. |
| Latzug gegen Schulterdrücken im Sitzen | Gleicher Armweg zwischen Kopf und Schulter; die Kraftrichtung (Ziehen gegen Drücken) ist unsichtbar. Höchstens über das Tempo der Phasen — nicht verlässlich. In der Matrix: lat_pulldown zählt schulterdruecken 100 %, shoulder_press zählt latzug 63 %. |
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

R12.2 hat viele dieser Merkmale als Bewegungsmodelle umgesetzt (Rumpflage,
Handhöhe, Fußabstand, Flugphase, Phasenfolge); was davon noch fehlt, steht
in 8.2 (Nr. 4–8).

| Familie | Gleicher Zählwinkel | Trennende Merkmale (in 2D sichtbar) |
|---|---|---|
| Ellbogen: Curl, Rudern, Drücken, Klimmzug, Latzug, Dips, Liegestütz, Bankdrücken | Ellbogenwinkel | Rumpflage (stehend, vorgebeugt, liegend, waagerecht gestützt); Hand unter oder über der Schulter; Oberarm am Körper, vorn oder über Kopf; bewegt sich die Schulter gegen den Boden (Klimmzug, Dips, Liegestütz) oder nicht (Curl, Latzug). |
| Knie: Kniebeuge, Frontkniebeuge, Thruster, Strecksprung, Ausfallschritt, Step-up | Kniewinkel | Fußabstand vorn–hinten (Ausfallschritt); Füße auf verschiedener Höhe (Step-up); beide Füße über Bodenhöhe (Flugphase); Hände über dem Kopf am Ende (Thruster); Lage der Handgelenke zur Schulter (Frontkniebeuge gegen Kniebeuge — schwach, nur seitlich). |
| Hüfte: Kreuzheben, rumänisches Kreuzheben, Swing, Hip Thrust, Glute Bridge, Sit-up, Crunch | Hüftwinkel | Rumpf stehend oder liegend; Kniebeugung am tiefsten Punkt (Kreuzheben mehr als rumänisches Kreuzheben); Hände bis Schulterhöhe (Swing); Schultern erhöht auf der Bank (Hip Thrust) oder am Boden (Bridge). |
| Mehrphasig: Clean & Jerk, KB Clean & Press | Ellbogen, zwei Zyklen je Wiederholung | Reihenfolge der Handlage: unten → vor der Schulter → über dem Kopf → zurück; eine Wiederholung erst nach dem ganzen Ablauf. |

## 11. Vorschläge und Offenes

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

**Vorschläge an R12.2** (Modelle; nur nach Freigabe, Schwellen mit
Begründung aus der Bewegung, nicht aus der Matrix):

- Latzug: Pflicht «Rumpf aufrecht» (trennt Bankdrücken; Schulterdrücken
  bleibt untrennbar, Abschnitt 10 A).
- Kettlebell Clean & Press: Pflicht «andere Hand bleibt unten» (trennt
  Umsetzen und Stoßen); Seitenansicht mit abgewandter Arbeitshand als «nicht
  bewertbar» melden statt still übersehen.
- Dips: Pflicht «Schultern sinken» (trennt Projektionen von Butterfly und
  Umsetzen und Stoßen in der Seitenansicht).
- Strecksprung: Landung zuverlässig verwerfen (Zeitpunkt der
  Flugphasenerkennung gegen den Beginn des Landezyklus prüfen).
- Ausfallschritt gegen Step-up: entweder Pflicht schärfer fassen
  (`hipDescends` liegt beim Fußheben auf den Kasten mit 0,06–0,08 knapp über
  0,05) oder das Paar in §6 als Grenze aufnehmen — dann wird der rote
  Negativfall zur bekannten Grenze.
- Aufstellhilfe: Seitenansicht deutlich verlangen (Drehung unter etwa 30°).

**Folgearbeit am Generator** (bricht die Vergleichbarkeit mit dem
R11-Lauf, deshalb nicht in diesem Stand): Kettlebell Swing fortlaufend
erzeugen (Abschnitt 9).

**Offen**

- Noch **keine reale Probe**. R12.17 muss je Satz `kydon.bewegung.v1`
  liefern (Zeitpunkte der Zählung, Regel, ausgeführte Übung, Ansicht,
  Bildrate, Markierung von Hand); dann wertet `werteProbeAus` /
  `probenMatrix` sie getrennt nach Herkunft aus.
- Abnahmegrenzen setzt der Koordinator (Vorschlag 8.6).
- Negativfall step_up unter lunge ist rot und bleibt rot, bis R12.2 das
  Modell ändert oder das Paar als Grenze dokumentiert (8.5).
- Nach jeder Änderung am Zähler den einen Befehl erneut laufen lassen; der
  Kopf der Ausgabe nennt den neuen Stand, Abschnitt 7 vergleicht weiter mit
  dem eingefrorenen R11-Lauf.
- Laufzeit 5–8 Minuten auf einem Kern. Teilen auf mehrere Prüfprozesse ist
  ohne neue Abhängigkeit möglich, ist aber nicht umgesetzt, um die
  Ausgabe einfach und Byte für Byte wiederholbar zu halten.
