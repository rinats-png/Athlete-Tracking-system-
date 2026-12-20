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

<!-- ERGEBNISSE -->
