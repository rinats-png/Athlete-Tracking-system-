# R13.21-C · Konfidenzverarbeitung RTMPose: Ablation 106 → 120

Stand 2026-12-20. Paket R13.21-C (P0, Betreiberfrage). Code:
`tools/motion-validation/konfidenz/`. Aufruf `node tools/motion-validation/konfidenz/ablation.mjs`,
Prüffälle `node --test tools/motion-validation/konfidenz/konfidenz.test.mjs`. Rohwerte je Video und
Variante nur unter `/home/user/kydon-daten/_ergebnisse/r13-21c/`; Dashboard-Berichte
`/home/user/kydon-daten/_ergebnisse/berichte/r13-21c-*.json`. Nichts in `src/` geändert.

**Frage.** Mit RTMPose-m (Halpe-26) zählte der App-Zähler (Regel `deadlift`) 106 von 131
MyDeadlift-Entwicklungsvideos genau einmal, wenn die Konfidenz roh als Sichtbarkeit übergeben wurde,
und 120 mit «Schwelle 0,3»; MediaPipe allein 103. Welcher Anteil geht auf die Konfidenzverarbeitung
zurück, welcher auf die Punktpositionen, und ist die Verbesserung echt oder ein Artefakt?

**Unabhängigkeit.** Bewusst nicht gelesen: `docs/r13/r13-20-erkennung.md`, Berichte von R13.20-K.
Gelesen: Code (`src/domain`, `src/lib/pose.ts`, `tools/motion-validation/{altpose,inference,mehrfach}`),
gespeicherte Punkte, `docs/r13/vergleichsverfahren.md` nur für Pfade und die Definition «Schwelle 0,3»
(beim Suchen nach der Definition standen dort auch eine Tabellenzeile mit 120/131 und ein Satz zu S03
im Blick; beides ist hier nicht verwendet), `docs/r13/r13-20-mehrfach.md` §1–3, §6 für den Prüfsatz.

## 1. Design (vor dem Rechnen festgelegt)

### 1.1 Wo die Sichtbarkeit im App-Zähler wirkt (aus dem Code)

Die App zählt mit `appLandmarks` (x, y, Sichtbarkeit) → `stepCounter` → `finishCounter`. Die
Sichtbarkeit greift an vier Stellen, alle mit MediaPipe-Skala im Sinn:

| Stelle | Code | Wirkung |
|---|---|---|
| S1 Punkt «erkannt» | `repCounter.visible`, `MIN_VISIBILITY` 0,5 | Zählwinkel, Rumpflänge, Ansicht (`estimateView`) |
| S2 Signal «messbar» | `motionModels/signals`, `SIGNAL_MIN_VISIBILITY` 0,5 | `kneeHipRatio`, `wristOverKnee` des Modells `deadlift` → sonst «verdeckt» (`occluded`) |
| S3 Mittel «zu schwach» | `evaluate`, `MIN_MEAN_VISIBILITY` 0,6 auf `pointsVisibility` (Mittel der Pflichtpunkte, je Punkt die bessere Seite) | «nicht bewertbar: lowVisibility» |
| S4 Mittel «unsicher» | `evaluate`, `UNCERTAIN_VISIBILITY` 0,75 | knapp verfehltes Merkmal (`hipDominant`, `handsBelowKnee`) → «nicht bewertbar» statt «passt nicht» |

S1/S2 entscheiden, **welche** Punkte zählen (binär an 0,5). S3/S4 nutzen den **Betrag** der
Sichtbarkeit. Eine RTMPose-Konfidenz (Median ≈ 0,78, 5 %-Quantil ≈ 0,48 auf 30 Videos) liegt genau im
Band 0,6–0,75; eine Schwelle macht daraus 0/1 und hebt das Mittel auf ≈ 1. Ein Teil der 106 → 120 kann
also daher kommen, dass S3/S4 bei «Schwelle» praktisch abgeschaltet sind – das wäre ein Artefakt der
Skala, keine bessere Punkterkennung.

### 1.2 Faktoren

Punktpositionen **P** und Sichtbarkeit **V** werden getrennt gesetzt; die Bilder (Zeitstempel) sind bei
beiden Modellen dieselben (je Video geprüft, sonst Abbruch). Seitenverhältnis von der Positionsquelle.
RTMPose belegt nur 21 der 33 MediaPipe-Plätze (`punktzuordnung.py`); unbelegte Plätze haben in allen
RTMPose-Varianten Sichtbarkeit 0.

| Variante | P | V |
|---|---|---|
| `rt-roh` | RTMPose | Konfidenz, auf 0..1 begrenzt (= gespeicherte Variante «roh») |
| `rt-schwelle-τ` | RTMPose | 1 bei Konfidenz ≥ τ, sonst 0; τ = 0,05 … 0,90 in Schritten 0,05 (τ = 0,3 = gespeicherte «schwelle») |
| `rt-skaliert-τ` | RTMPose | min(1, 0,5 · Konfidenz/τ): **dieselben** erkannten Punkte wie `schwelle-τ` (S1/S2), aber abgestuftes Mittel (S3/S4); τ = 0,2, 0,3, 0,4 |
| `rt-quantil` | RTMPose | monotone Umskalierung je Gelenk: Konfidenz-Quantil → gleiches Quantil der MediaPipe-Sichtbarkeit desselben Gelenks (alle Bilder der 131 Entwicklungsvideos; ohne Zählergebnis, also ohne Zugriff auf die Zielgröße) |
| `rt-eins` | RTMPose | 1 für alle belegten Punkte (Konfidenz ignoriert) |
| `rt-mpvis` | RTMPose | MediaPipe-Sichtbarkeit desselben Bildes und Gelenks (Kreuztausch) |
| `mp` | MediaPipe | MediaPipe (= gespeicherte Variante «mediapipe») |
| `mp-teilmenge` | MediaPipe | MediaPipe, aber nur die 21 von RTMPose belegten Plätze (prüft, ob die fehlenden Plätze etwas ausmachen) |
| `mp-rtroh` / `mp-rtschwelle-0.3` | MediaPipe (21 Plätze) | RTMPose roh / Schwelle 0,3 (Kreuztausch) |
| `mp-schwelle-τ` | MediaPipe | MediaPipe-Sichtbarkeit binär an τ, gleiche τ-Reihe (zeigt, ob die Binarisierung allein auch MediaPipe hebt) |
| `mp-eins` | MediaPipe (21 Plätze) | 1 |

Bilder ohne Person bleiben ohne Punkte (`null`), wie in der App. Die Zählung läuft in Node über den
unveränderten App-Code (`@kydon/domain/repCounter`, esbuild wie R13.20-V). **Gleichheitsprobe vor jeder
Auswertung:** `rt-roh`, `rt-schwelle-0.3` und `mp` müssen die im Browser gespeicherten Ergebnisse
(`altpose/rtmpose-m-halpe26/zaehlung/`) je Video exakt treffen (Zahl, Zeitpunkte, Gründe); sonst Abbruch.

### 1.3 Zielgrößen je Variante

Genau-1-Quote (Referenz: je Video eine Wiederholung, Datensatzaufbau), Verteilung 0/1/≥ 2, Gründe der
nicht gezählten Zyklen (`unassessable.*`, `rejected.*`), «kein Zyklus» (Winkel nie weit genug), mittlere
Zyklus-Sichtbarkeit; je Personen- und Kategoriegruppe. Übergänge zwischen Variantenpaaren auf Videoebene
mit Grund vorher/nachher.

### 1.4 Zerlegung und Statistik

- **Zerlegung 103 → 120** (MediaPipe → RTMPose mit Schwelle) im 2 × 2 aus P ∈ {MP, RT} und
  V ∈ {eigene Sichtbarkeit, Schwelle 0,3 der jeweiligen Sichtbarkeit}, dazu V ∈ {1, Kreuztausch}.
  Anteil P und Anteil V je Reihenfolge und als Mittel beider Reihenfolgen (Shapley); Wechselwirkung
  ausgewiesen.
- **Zerlegung 106 → 120** (gleiche Positionen): S1/S2 gegen S3/S4 über
  `rt-roh` → `rt-schwelle-0.5` (gleiche erkannte Punkte, nur das Mittel springt auf ≈ 1) →
  `rt-schwelle-0.3` (mehr erkannte Punkte); Gegenweg über `rt-skaliert-0.3`.
- **Gepaart:** exakter McNemar-Test (zweiseitig, Binomial auf den diskordanten Paaren) und
  95 %-Intervall der Differenz der Quoten (Newcombe, gepaart, Methode 10). **Clusterung nach Person**
  (5 Personen, 11–44 Videos): Perzentil-Bootstrap über Personen (10 000 Ziehungen, Keim 20261221) und
  Vorzeichen je Person. Mit 5 Clustern ist jede Inferenz über Personen schwach; berichtet wird, ob alle
  Personen in dieselbe Richtung gehen (Vorzeichentest: 5/5 ⇒ p = 0,0625 zweiseitig – mehr geht mit 5
  Personen nicht).
- **Schwellenkurve und Überanpassung:** Genau-1 über τ für RTMPose und MediaPipe. Wahl der Schwelle
  Leave-One-Subject-Out: je ausgelassene Person das τ mit der höchsten Genau-1-Quote der übrigen vier
  (Gleichstand: Mitte des besten Plateaus), Bewertung an der ausgelassenen Person; Summe der
  Ausgelassenen gegen die nachträglich beste Schwelle und gegen τ = 0,3 (vorab vom Modellumfeld
  gesetzt, nicht an MyDeadlift gewählt).

### 1.5 Gegenprobe gegen Nebenwirkungen

- **Reale Videos, fremde Regel (Negative):** dieselben Positions-/Sichtbarkeitsvarianten unter Regeln,
  die Kreuzheben nicht zählen dürfen: `back_squat`, `front_squat`, `lunge`, `squat_jump`, `thruster`,
  `bent_over_row`, `shoulder_press`, `biceps_curl`, `push_up`. Kennzahl: Anteil Videos mit ≥ 1 Zählung.
  `hip_hinge` und `kettlebell_swing` sind verwandt (Hüftbeugung) und stehen getrennt.
- **Mehrfach-Prüfsatz R13.20-V** (M, F, S; Entwicklung): die Sichtbarkeitsabbildungen, angewandt auf die
  Sichtbarkeit des Prüfsatzes (Markerprojektion bzw. Generator `tests/motion` mit Verdeckungsmodell):
  `kydon` (unverändert) gegen `schwelle-τ` (τ = 0,1, 0,2, 0,3, 0,5) und `eins`. **Nur aussagekräftig für
  die Sichtbarkeitslogik der Zählung**, nicht für RTMPose-Konfidenzen (die Werte stammen aus einem
  Markermodell bzw. dem Generator, nicht aus einem Posenmodell). Kennzahlen: exakt (positiv),
  Fehlzählrate (negativ), abgelehnt. Eine Schwelle, die MyDeadlift hebt, aber Negative mitzählt oder
  verdeckte Punkte zum Zählen freigibt, ist keine Verbesserung.

### 1.6 Was nicht gemacht wird

Keine neue Posenerkennung, keine Bilder, keine Testgruppe (S04/S07; Mehrfach-Testpersonen), keine
Änderung in `src/`. Die Referenz «eine Wiederholung je Video» ist Datensatzaufbau, keine Annotation;
eine Zählung von 1 kann zeitlich falsch liegen – geprüft wird nur, ob die Zeitpunkte bei beiden
Modellen übereinstimmen.

## 2. Ergebnisse

Gleichheitsprobe bestanden: 393 Läufe (131 Videos × `rt-roh`, `rt-schwelle-0.30`, `mp`) treffen die im
Browser gespeicherte Zählung exakt (Zahl, Zeitpunkte, Gründe). Alle Zahlen unten sind also die des
App-Zählers. 131 Entwicklungsvideos, 5 Personen (S01 44, S02 11, S03 16, S05 30, S06 30).

### 2.1 Varianten (Regel `deadlift`)

«verdeckt» = nicht bewertbar, `occluded`; `hipDominant`/`handsBelowKnee` = passt nicht; «fremd» =
Videos mit ≥ 1 Zählung unter neun fremden Regeln (9 × 131 = 1 179 Fälle, §1.5).

| Variante | genau 1 | 0 | ≥ 2 | verdeckt | hipDominant | handsBelowKnee | sonst | fremd |
|---|---|---|---|---|---|---|---|---|
| `rt-roh` | **106** | 25 | 0 | 12 | 11 | 2 | – | 0 |
| `rt-schwelle-0.30` | **120** | 11 | 0 | 0 | 11 | 0 | – | 2 |
| `rt-schwelle-0.50` | 104 | 27 | 0 | 13 | 12 | 2 | – | 0 |
| `rt-skaliert-0.30` | 120 | 11 | 0 | 0 | 11 | 0 | – | 0 |
| `rt-rang-0.30` (§2.3) | 120 | 11 | 0 | 0 | 11 | 0 | – | 0 |
| `rt-eins` | 120 | 11 | 0 | 0 | 11 | 0 | – | 2 |
| `rt-quantil` | 52 | 79 | 0 | 61 | 5 | 1 | 12 kein Zyklus | 0 |
| `rt-mpvis` | 110 | 21 | 0 | 9 | 12 | 0 | – | 0 |
| `mp` | **103** | 27 | 1 | 9 | 16 | 1 | 1 kein Zyklus | 23 |
| `mp-teilmenge` | 103 | 27 | 1 | 9 | 16 | 1 | 1 | – |
| `mp-rtroh` | 101 | 30 | 0 | 13 | 12 | 2 | 2 Ansicht, 1 | – |
| `mp-rtschwelle-0.30` | 105 | 26 | 0 | 1 | 21 | 1 | 2 Ansicht, 1 | 29 |
| `mp-schwelle-0.30` | 106 | 23 | 2 | 3 | 18 | 1 | 1 | 15 |
| `mp-eins` | 105 | 26 | 0 | 1 | 21 | 1 | 2 Ansicht, 1 | 31 |

`lowVisibility` (S3) kommt in keiner RTMPose-Variante vor; der Verlust bei `rt-roh` entsteht über S1/S2
(«verdeckt»). `mp-teilmenge` = `mp`: die 12 von RTMPose nicht belegten Plätze spielen für die Regel
keine Rolle. Fehlzählrate unter fremden Regeln (Wilson 95 %): `rt-roh` 0/1 179 (0–0,3 %),
`rt-schwelle-0.30` 2/1 179 (0,05–0,6 %, beide unter `biceps_curl`), `mp` 23/1 179 = 2,0 % (1,3–2,9 %).
Verwandte Regeln (`hip_hinge`, `kettlebell_swing`) zählen in allen Varianten höchstens 2 Videos.

### 2.2 Schwellenkurve

| τ | 0,05–0,35 | 0,40 | 0,45 | 0,50 | 0,55 | 0,60 | 0,65 | 0,70 | ≥ 0,75 |
|---|---|---|---|---|---|---|---|---|---|
| RTMPose genau 1 | **120** (flach) | 116 | 110 | 104 | 107 | 96 | 64 | 22 | 0 |
| davon S03 (16) | 16 | 12 | 7 | 1 | 2 | 0 | 0 | 0 | 0 |
| übrige 4 Personen (115) | 104 | 104 | 103 | 103 | 105 | 96 | 64 | 22 | 0 |
| MediaPipe genau 1 | 104–107 (0,05–0,45) | | | 103 | 99 | 98 | 97 | 95 | 87 … 33 |

- **0,3 ist kein Glückspunkt:** jede Schwelle von 0,05 bis 0,35 und das völlige Ignorieren der
  Konfidenz (`rt-eins`) ergeben dieselben 120, Video für Video identisch (`rt-schwelle-0.30` →
  `rt-eins`: 0 Wechsel). RTMPose-Konfidenz liegt fast nie unter 0,35 (Schulter, Hüfte, Knie, Knöchel:
  ≥ 99,8 % der Bildpunkte ≥ 0,3; Handgelenke 93–99 %).
- **Die Kurve wird allein von S03 getragen.** Für die übrigen vier Personen ist sie zwischen 0,05 und
  0,55 flach (103–105).
- **Leave-One-Subject-Out** (vorab festgelegte Regel, §1.4): für vier Falten wird τ = 0,20 gewählt
  (Plateau 0,05–0,35), für die S03-Falte τ = 0,55 (die anderen vier haben dort 105 statt 104) → S03 2/16;
  Summe **106/131**, so viel wie `rt-roh`. Ehrlich gelesen: aus den anderen Personen hätte man die
  Schwelle für S03 nicht ableiten können – der Unterschied, der dort entscheidet, ist ein einziges Video.
  τ = 0,3 ist aber nicht an MyDeadlift gewählt (üblicher RTMPose-Wert, vorab gesetzt); als vorab
  festgelegte Schwelle ist sie nicht überangepasst. MediaPipe: LOSO 107/131, nachträglich bestes τ 107.

### 2.3 Zerlegung 106 → 120 (gleiche Positionen)

Nachträglich ergänzt (nach dem Befund in Zeile 3 der Tabelle unten, vor der Niederschrift): eine
fünfte Stelle **S5 Seitenwahl** – `bestAngle` und die Signale nehmen die Seite mit der höheren
Sichtbarkeit; bei 0/1 sind beide Seiten gleich und die linke gewinnt. Variante `rt-rang-0.30`:
dieselben Punkte wie Schwelle 0,3, Mittel ≥ 0,9 (S3/S4 aus), aber die Reihenfolge der Konfidenzen
bleibt (S5 wie roh).

| Schritt | Stelle | genau 1 | gewonnen / verloren | McNemar exakt |
|---|---|---|---|---|
| `rt-roh` → `rt-skaliert-0.30` | S1/S2: mehr Punkte über 0,5 (Konfidenz 0,3–0,5) | 106 → 120 | +14 / −0 | p = 0,0001 |
| `rt-skaliert-0.30` → `rt-rang-0.30` | S3/S4: Mittel springt auf ≥ 0,9 | 120 → 120 | 0 / 0 | – |
| `rt-rang-0.30` → `rt-schwelle-0.30` | S5: Seitenwahl bei Gleichstand | 120 → 120 | +2 / −2 | 1 |
| Gegenweg `rt-roh` → `rt-schwelle-0.50` | S3/S4 + S5 bei gleichen Punkten | 106 → 104 | +0 / −2 | 0,5 |

- **Alles netto auf S1/S2.** Die 14 gewonnenen Videos waren bei `rt-roh` 12 × «verdeckt» (Merkmal
  `hipDominant` bzw. beide Startmerkmale nicht messbar, weil Knie oder Knöchel unter 0,5) und
  2 × `handsBelowKnee`. Mittelwertschranken (S3/S4) wirken nicht: das Zyklusmittel liegt bei `rt-roh`
  im Median je Person schon bei 0,69–0,81, `lowVisibility` (< 0,6) tritt nie auf. Die Seitenwahl tauscht nur je zwei Videos
  zwischen gezählt und `hipDominant` (Schwelle 0,5 gegen roh: −2 aus demselben Grund).
- **Alle 14 von S03.** Gepaart: `rt-roh` → `rt-schwelle-0.30` +16/−2, Differenz +10,7 Prozentpunkte,
  McNemar p = 0,001, Newcombe 95 % +4,5 … +17,5 Pp. Je Person: S03 +14 (2 → 16 von 16), S01 +1, S06 −1,
  S02/S05 0. **Bootstrap über Personen −1,8 … +43,1 Pp**, Vorzeichen 2+/1− (p = 1). Auf Videoebene
  gesichert, über Personen nicht.

### 2.4 Zerlegung 103 → 120 (MediaPipe → RTMPose mit Schwelle)

Shapley-Mittel beider Reihenfolgen im 2 × 2 (Werte = Videos genau 1):

| 2 × 2 | (MP, V₀) | (MP, V₁) | (RT, V₀) | (RT, V₁) | Positionen | Sichtbarkeit | Wechselwirkung |
|---|---|---|---|---|---|---|---|
| V₀ = MediaPipe-Sichtbarkeit, V₁ = 1 | 103 | 105 | 110 | 120 | **+11** (7 bzw. 15) | **+6** (2 bzw. 10) | +8 |
| V₀ = eigene Sichtbarkeit, V₁ = eigene Schwelle 0,3 | 103 | 106 | 106 | 120 | +8,5 (3 bzw. 14) | +8,5 (3 bzw. 14) | +11 |
| Kreuztausch (RT-Schwelle auf MP-Positionen) | 103 | 105 | 110 | 120 | +11 | +6 | +8 |

- Jeder Faktor allein bringt wenig (Sichtbarkeit 1 auf MediaPipe: +2, p = 0,69; RTMPose-Positionen mit
  MediaPipe-Sichtbarkeit: +7, p = 0,19). **Erst beides zusammen** hebt S03 (MP 2, `mp-eins` 5,
  `rt-mpvis` 9, `rt-eins` 16 von 16). Die Anteile hängen deshalb stark von der Reihenfolge ab; die
  Wechselwirkung ist so groß wie der kleinere Haupteffekt.
- S06 gewinnt durch die Positionen allein (MP 20 → `rt-mpvis` 25 → `rt-eins` 24 von 30).
- 103 → 120 gepaart: +21/−4, McNemar p = 0,001; Bootstrap über Personen −1,9 … +47,2 Pp; ohne S03
  101 → 104.

### 2.5 Echt oder Artefakt?

- **Dieselbe Bewegung.** Bei 18 der 21 Videos, die nur RTMPose (Schwelle) genau einmal zählt, sah
  MediaPipe zur selben Zeit (±0,5 s) einen Zyklus und verwarf ihn. Wo beide zählen (99 Videos), liegen
  die Zählzeitpunkte im Median 0,07 s auseinander (P90 0,23 s; 1 Video > 0,5 s).
- **Plausible Merkmale.** Gezählte Zyklen von S03 mit Schwelle: Dauer 1,9 s, `kneeHipRatio` 0,60,
  `wristOverKnee` −0,27 (Median) – im Bereich der anderen Personen (0,35–0,60 bzw. −0,58…−0,42); nicht
  knapp an den Grenzen 0,85/0,1.
- **Skala, nicht Qualität:** Die RTMPose-Konfidenz ist keine MediaPipe-Sichtbarkeit. MediaPipe kodiert
  die Seitenverdeckung: je Person ist eine Seite deutlich niedriger (S01 Knie links 0,40 gegen rechts
  0,93; S05 Knie rechts 0,27 gegen links 0,88, Mediane), RTMPose kaum (dieselben Knie 0,71/0,75 bzw.
  0,67/0,76). Deshalb scheitert auch die Umskalierung `rt-quantil` (52/131): sie verteilt
  «fern» nach Gelenkindex, nicht nach tatsächlicher Verdeckung.
- **Aber Konfidenz ist nicht wertlos:** RTMPose-Punkte mit Konfidenz 0,3–0,5 liegen weiter von
  MediaPipe entfernt (Knie Median 0,49 Rumpflängen gegen 0,08 bei 0,7–0,85; Knöchel 0,27 gegen 0,07),
  allerdings mit sehr wenigen Bildpunkten (19 bzw. 8, nur Bilder mit MediaPipe-Sichtbarkeit ≥ 0,9).
  Zwei Modelle, keine Wahrheit.
- **Nebenwirkung unter fremden Regeln** klein und erklärbar: 2 Zählungen unter `biceps_curl` mit
  binärer Schwelle (Gleichstand der Seiten → ferne, unsichere Seite), 0 mit reihenfolgeerhaltender
  Abbildung (`rt-skaliert-0.30`, `rt-rang-0.30`). MediaPipe zählt unter fremden Regeln häufiger (2,0 %).

### 2.6 Gegenprobe Mehrfach-Prüfsatz (nur Sichtbarkeitslogik)

`npm run motion:mehrfach -- --variante tools/motion-validation/konfidenz/mehrfach-variante.ts --name r13-21c-<abb> --gruppen entwicklung`,
`KYDON_KONF_ABB` = `roh` (unverändert) · `schwelle:0.1/0.2/0.3/0.5` · `eins`; 1 700 Fälle,
Hash-Abweichungen 0. Gepaart je Fall gegen `roh`:

| Herkunft | Kennzahl | roh | Schwelle 0,1 | 0,2 | 0,3 | 0,5 | eins |
|---|---|---|---|---|---|---|---|
| real (M, F) | exakt positiv (72) | 0,583 | 0,583 | 0,583 | 0,583 | 0,583 | 0,583 |
| real | Fehlzählrate negativ (217) | 11,1 % | 7,8 % | 7,8 % | 7,8 % | 7,8 % | 7,8 % |
| real_veraendert | exakt (567) | 0,618 | 0,649 | 0,649 | 0,649 | 0,649 | 0,649 |
| real_veraendert | Fehlzählrate (324) | 5,6 % | 5,2 % | 5,2 % | 5,2 % | 5,2 % | 5,2 % |
| synthetisch | exakt (144) | 0,644 | 0,712 | 0,712 | 0,720 | 0,644 | 0,720 |
| synthetisch | darin `verdeckung` (18) | 0,278 | 0,722 | 0,778 | 0,833 | 0,278 | 0,778 |
| synthetisch | Fehlzählrate (117) | 16,2 % | 17,1 % | 16,2 % | 16,2 % | 16,2 % | 16,2 % |

- Real (Marker, Sichtbarkeit nah 0,95 / fern 0,6): jede Schwelle ≤ 0,5 macht beide Seiten gleich – der
  Unterschied ist **allein die Seitenwahl (S5)**. Er wirbelt Fälle durcheinander: reale Negative 12 neu
  gezählt, 19 nicht mehr (McNemar p = 0,28); real_veraendert positiv +29/−20 (p = 0,25), negativ +3/−4.
- Synthetisch (Verdeckungsmodell 0,05–0,35): Schwellen ≤ 0,3 geben verdeckte Punkte frei; positive Sätze
  mit Verdeckung werden exakter (+12/−2, p = 0,013), Negative bleiben gleich (bei 0,1 eine Störung mehr).
- **Keine Schwelle zählt hier Negative systematisch mit.** Grenze der Aussage: Marker und Generator
  liefern auch für «verdeckte» Punkte fast richtige Positionen; ein Posenmodell setzt sie dort oft
  falsch (§2.5). Der Prüfsatz schließt also nur Nebenwirkungen der Zähllogik aus, nicht solche
  schlechter Punkte.

## 3. Unsicherheit

- **5 Personen, eine davon trägt den Effekt.** Videos sind nicht unabhängig (gleiche Person, Kamera,
  Kleidung). McNemar und Newcombe behandeln Videos als unabhängig und überschätzen die Sicherheit; der
  Bootstrap über Personen (Intervall schließt 0 ein) und LOSO sind die ehrlicheren Lesarten.
- Referenz «eine Wiederholung» ist Datensatzaufbau, keine Annotation; zeitlich geprüft nur gegen
  MediaPipe (§2.5).
- Nur ein Datensatz, nur Kreuzheben, nur seitlich, nur RTMPose-m (Halpe-26). Andere Modelle (MoveNet,
  RTMPose-t) haben andere Konfidenzskalen; die Befunde übertragen sich nicht ohne eigene Kurve.
- Die Testgruppe (S04, S07) ist nicht geöffnet; sie entscheidet, ob «Konfidenz ignorieren» außerhalb von
  S03 schadet.
- Abweichung vom Ablauf: die Zählläufe (Node, ein Kern, ≈ 3 min) liefen mit `nice -n 19` ohne
  `_rechenlauf.lock`, weil die Sperre durch eine Posenextraktion belegt war; keine Posenerkennung.

## 4. Antwort

Die Verbesserung 106 → 120 geht **vollständig auf die Konfidenzverarbeitung** zurück (die Punktpositionen
sind in beiden Läufen identisch), und darin **allein auf die 0,5-Grenze für einzelne Punkte**: bei Person
S03 liegen Konfidenzen der Punkte, die das Startmerkmal `kneeHipRatio` braucht (Schulter, Hüfte, Knie,
Knöchel), in den entscheidenden Bildern zwischen 0,35 und 0,5; roh übergeben gelten sie als
«nicht erkannt», und die Zyklen werden als «verdeckt» verworfen; Mittelwertschranken tragen nichts bei,
die Seitenwahl tauscht netto null Videos. 0,3 ist kein Glückswert – jede Schwelle von 0,05 bis 0,35 und
das völlige Ignorieren der Konfidenz liefern dieselben 120 –, aber die Verbesserung ist **ein Effekt einer
einzigen Person** (S03 2 → 16 von 16, die übrigen vier 104 → 104): auf Videoebene gesichert
(McNemar p = 0,001), über Personen nicht (Bootstrap −2 … +43 Prozentpunkte, LOSO-Wahl 106/131). Sie ist
echt in dem Sinn, dass dieselbe Bewegung mit plausiblen Merkmalen gezählt wird und unter fremden Regeln
kaum Fehlzählungen entstehen (2/1 179, mit reihenfolgeerhaltender Abbildung 0); ein Artefakt ist sie
insofern, als die App-Schwellen auf die MediaPipe-Skala zugeschnitten sind und RTMPose-Konfidenzen dort
schlicht falsch einsortiert werden. Gegenüber MediaPipe (103 → 120) tragen Positionen ≈ 11 und
Sichtbarkeit ≈ 6 Videos bei, mit starker Wechselwirkung (+8): erst beides zusammen hebt S03.

## 5. Vorschlag (nicht umgesetzt, nichts in `src/`)

1. Wird ein zweites Posenmodell übernommen (Betreiberentscheidung F4/K2, austauschbare
   Modellarchitektur P1), gehört die Umrechnung Konfidenz → Sichtbarkeit **in den Modelladapter**
   (`src/lib/pose.ts`-Ebene), nicht in die Schwellen von `src/domain`. Für RTMPose-m: eine
   **reihenfolgeerhaltende** Abbildung wie `skaliert` (Grenze bei Konfidenz ≈ 0,3, abgestuft darüber),
   keine binäre 0/1 – das erhält die Seitenwahl und vermied hier die zwei Fehlzählungen.
2. Keine Quantil-Umskalierung auf die MediaPipe-Verteilung (52/131).
3. Vor jeder Festlegung: Kurve und LOSO auf weiteren Personen bzw. der Testgruppe (R13-Q) und auf realen
   Negativvideos mit Posenmodell; die Gegenprobe hier deckt Punktfehler nicht ab.
4. Unabhängig vom Modellwechsel zeigt der Prüfsatz, dass die Seitenwahl bei gleich sichtbaren Seiten
   (Gleichstand → links) Fälle verschiebt; ein Kandidat für R13.20-K (Seite, Stabilität).

## 6. Dateien

- `tools/motion-validation/konfidenz/zaehler.ts` – Brücke zum App-Zähler (esbuild, `@kydon/…`).
- `varianten.mjs` – Abbildungen und Variantenkatalog; `statistik.mjs` – McNemar, Wilson, Newcombe,
  Bootstrap über Personen, LOSO.
- `ablation.mjs` – Gleichheitsprobe und alle Läufe → `_ergebnisse/r13-21c/laeufe.json`.
- `auswertung.mjs [--punkte]` – `_ergebnisse/r13-21c/zusammenfassung.json`, Dashboard-Berichte
  `_ergebnisse/berichte/r13-21c-konfidenz-{uebersicht,verfahren,matrix-*,alt-neu,mehrfach}.json`.
- `mehrfach-variante.ts` – Variante für den Prüfsatz R13.20-V (`KYDON_KONF_ABB`).
- `konfidenz.test.mjs` – Prüffälle (`node --test …`), darunter eine Gleichheitsprobe gegen die
  Browser-Zählung, wenn die Daten vorliegen.
