# Hantelbewegungsanalyse und VBT (R12.11)

Stand 20.12.2026 · Auswertung `BAR_PATH_ANALYSIS_VERSION` 1.1.0 ·
**Entwicklungsstufe 3 von 6 (synthetisch geprüft)**.

Ergänzt [docs/hantelweg-app.md](../hantelweg-app.md) (E3, was der Nutzer
sieht) um Verfahren, Formeln, Messreihen, Prüfstand und Grenzen. Fachlogik:
`src/domain/barPath.ts`, `src/domain/barPathBench.ts`,
`src/domain/barPathBody.ts`; Freigabedaten: `src/data/barPathValidation.ts`;
Oberfläche: `src/features/motion/BarPathScreen.tsx`, `barPathRun.ts`.

> Alles in diesem Dokument ist an **künstlich gerenderten Videos** geprüft
> (Stufe 3). Keine Zahl hier ist an einer echten Hantel oder gegen ein
> Messgerät gemessen. Eine erfolgreich simulierte Bewegung ist nicht real
> validiert.

## 1 Entwicklungsstand je Funktion

Stufen nach `docs/r12/agenten-briefing.md`: 0 Konzept · 1 Algorithmus
vorbereitet · 2 implementiert · 3 synthetisch geprüft · 4 mit realen
Aufnahmen geprüft · 5 gegen unabhängige Referenzmessungen validiert · 6 auf
Echtgeräten unter Zielbedingungen verifiziert.

| Funktion | Ort | Stufe |
|---|---|---|
| Automatische Scheibenerkennung (Kanten → Kreis-Hough → Ellipse, Güte) | `findPlates`, `plateQuality`, `chooseAnchor` | 3 |
| Manuelle Zielwahl (Tipp; neu: Kandidaten gestrichelt angezeigt) | `anchorFromTap`, `plateCandidates`, Bildschirm | 3 (künstliches Video im Browser) |
| Verfolgung (Kalman + RTS-Glätter, zweistufige Suche) | `PlateTracker` | 3 |
| Verwechslungsschutz Person/Kopf/zweite Scheibe | `RADIUS_TOLERANCE`, `AMBIGUITY_RATIO`, `FrameStatus` | 3 |
| Perspektivkorrektur aus der Ovalität | `perspectiveOf`, `unprojectMatrix` | 3 |
| Kalibrierung über den Scheibendurchmesser | `pxPerM`, `scaleRelErr` | 3 (Norm 450 mm belegt, IWF) |
| Hantelweg, waagrechte Abweichung, senkrechter Weg | `analyzeBarPath` | 3 |
| Mittlere / höchste konzentrische Geschwindigkeit | `analyzeBarPath` | 3 — absolut **nicht validiert** |
| Abdeckung je Wiederholung, «nicht bestimmbar» mit Grund (R11 O1) | `coverageIn`, `RepOmitReason` | 3 |
| Exzentrik, Umkehr unten, Konzentrik, Wiederholungsdauer | `phaseBounds` | 3 |
| Tempoverlust im Satz, Vergleich mit der schnellsten | `velocityLoss`, `compareReps` | 3 |
| Geschwindigkeitsminimum in der Konzentrik (Beobachtung) | `findDip` | 3 |
| Lastvergleich (Sätze im Speicher) | `loadSetFrom`, `compareLoads` | 3 — keine Lastempfehlung |
| Freigabe nach Stufe | `barPathRelease` | 3 (Logik) |
| Prüfstand Kamera ↔ Linearwegaufnehmer | `barPathBench.ts` | 3 (Rechenkette); bereit für Daten der Stufe 5 |
| Hantel und Körperpunkte gemeinsam (Zeitversatz Hüfte/Hantel) | `barPathBody.ts` | 3 (nur Logik, nicht in der Oberfläche) |

## 2 Verfahren

### 2.1 Bild → Scheibe

1. Graubild, auf höchstens 640 px lange Seite verkleinert (`analysisSize`).
2. Gauß-Glättung (σ 1,2), Sobel-Gradient, Nicht-Maximum-Unterdrückung →
   Kantenpunkte mit Richtung.
3. Kreis-Hough über die Gradientenrichtung (Radius 1/30 … 1/4 der kürzeren
   Bildseite; danach ein Band um den Radius der gewählten Scheibe).
4. Je Kandidat Ellipsenpassung mit kleinsten Quadraten auf dem
   Kegelschnitt `a x² + b xy + c y² + d x + e y = 1`, Ausreißer entfernt;
   Richtung der großen Halbachse `θ = ½·atan2(b, a − c) + π/2`.
5. **Güte** (neu, R12.11): `Q = coverage · polarity / (1 + residPx)`
   - `coverage`: Anteil des Umfangs mit passenden Kanten,
   - `polarity`: Anteil der Kantenpunkte mit gleicher Helligkeitsrichtung
     (innen heller oder innen dunkler; eine echte Scheibe ist einheitlich,
     Zufallskreise aus Rauschen liegen näher an 0,5),
   - `residPx`: Median-Abstand der Kantenpunkte zur Ellipse in Pixeln.
   Gemessen (künstlich, Bildrauschen σ 14), als Abdeckung · Polarität ·
   1/(1+Rest): Scheibe ≈ 1,0 · 1,0 · 0,9; Zufalls- und Personenkreise
   ≤ 0,86 · 0,5–0,89 · 0,2–0,45. `Q` vergleicht nur Kandidaten im selben Bild; es ist
   keine Schwelle.

### 2.2 Zielwahl

- **Automatisch** (`chooseAnchor`): Kandidaten aus Stichproben über das
  Video, gruppiert nach Radius (±20 %) und waagrechter Lage; Punktzahl
  `Häufigkeit · mittlere Güte · (0,25 + min(Spanne/r_ref, 4)) · √(r/r_ref)`
  mit `r_ref` = Radius der größten Gruppe. Vorher wurde die senkrechte Spanne
  im EIGENEN Radius jeder Gruppe gemessen — ein kleiner, mitbewegter Kreis
  (der Kopf bei der Kniebeuge) gewann allein wegen seines kleinen Radius
  (Prüffall «Kopf über der Scheibe»).
- **Manuell**: Der Bildschirm zeigt nach dem Laden die gefundenen Kreise
  gestrichelt (`plateCandidates`, Abdeckung ≥ 0,4; `data-testid="bar-path-candidate"`).
  Ein Tipp auf die Scheibe setzt Lage und Radius (`anchorFromTap`).

### 2.3 Verfolgung

Kalman-Filter mit konstanter Geschwindigkeit je Achse auf den echten
Zeitstempeln, danach Rauch-Tung-Striebel-Glätter (vorwärts/rückwärts).
Suchfenster um die Vorhersage:

- **Zweistufig** (neu): volles Fenster `3σ + 1,6·r_max`, zuerst aber eng
  `1,6·r_max + min(3σ, 2·r_max)` (r_max: obere Grenze des Radiusbands,
  σ: Lageunsicherheit der Vorhersage), sofern kleiner; nur wenn dort kein
  brauchbarer Kreis liegt (Abdeckung ≥ Mindestwert, Radius im Toleranzband),
  das volle Fenster. Ohne die erste Stufe sah die Verfolgung in den ersten
  Bildern (σ noch groß) bei starkem Rauschen das ganze Bild und fand dort
  einen zweiten «Kreis».
- Messgewicht je Bild: Güte `Q` × Nähe zur Vorhersage.

### 2.4 Verwechslungsschutz (Person, Kopf, zweite Scheibe)

Nach dem Einrasten je Bild ein Status (`FrameStatus`):

| Status | Bedingung | Folge |
|---|---|---|
| `ok` | ein passender Kreis | gemessen |
| `none` | kein Kreis | Lücke |
| `size` | nur Kreise, deren Radius > 15 % vom Median der letzten 31 gewerteten abweicht (`RADIUS_TOLERANCE`) | Lücke |
| `ambiguous` | zwei verschiedene Kreise **gleicher Größe** (±15 %, Mitten > 0,5·Radius auseinander), der zweite erreicht ≥ 70 % des Gewichts des ersten (`AMBIGUITY_RATIO`) | Lücke — keiner wird gewertet |

Begründung der 15 % (Abschätzung, keine Norm): Bewegungsunschärfe bei
2 m/s, 30 B/s und 150 px/m streckt die große Halbachse um höchstens ~7 %; ein
Kopf (~0,2 m) ist neben einer 45-cm-Scheibe um mehr als die Hälfte kleiner,
eine 25-cm-Scheibe um ~45 %. Lücken fallen unter die Abdeckungsregel (§3.3);
ist mehr als 5 % der Bilder verwechslungsbedingt verworfen, erscheint der
Hinweis «confusion».

### 2.5 Perspektivkorrektur

Affine Kamera (schwache Perspektive, Hartley & Zisserman 2004): Ein Kreis
in einer um φ gegen die Bildebene gedrehten Ebene erscheint als Ellipse mit
`ρ = kleine/große Halbachse = cos φ`; die große Halbachse liegt in der
Schnittlinie und ist unverkürzt. Bewegung **in der Scheibenebene** ist in
Richtung der kleinen Halbachse um denselben Faktor verkürzt und wird
zurückgerechnet:

```
U = R(θ) · diag(1, 1/ρ) · R(−θ)        (θ: Richtung der großen Halbachse)
(x', y') = U · (x, y)                  angewendet auf Lage und Geschwindigkeit
```

Nur für `ρ < 0,97` (`PERSPECTIVE_CORRECT_BELOW`); darüber ist θ
unbestimmt und der Fehler < 3 %. Neigung `φ = acos ρ` wird in der
Vorschau gezeigt. Annahmen: Hantel bewegt sich in der Scheibenebene
(Sagittalebene), Kamera weit genug weg, keine Linsenverzeichnung.

### 2.6 Kalibrierung

`pxPerM = Scheibendurchmesser in px / Durchmesser in m`; Durchmesser in px =
Median von 2 × große Halbachse über die ruhigen Bilder (langsamstes Viertel,
wegen Bewegungsunschärfe).
Standard 0,45 m: IWF-Ausrüstungsregeln, größte Scheiben 450 mm ±1 mm
(`iwf_equipment`, Volltext nicht geprüft). Andere Durchmesser stellt der
Nutzer ein (20–60 cm). Für andere Scheiben ist in KYDON kein Durchmesser
belegt; der Nutzer misst nach (Hinweis im Bildschirm).

`scaleRelErr = hypot(SD(Durchmesser)/Durchmesser/√n, 1 px/Durchmesser)` —
Streuung des Medians über die ruhigen Bilder und 1 px Kantenlage, relativ.

## 3 Kennzahlen und Formeln

Alle Größen in der Scheibenebene, `y` oben positiv, nach Perspektivkorrektur.

### 3.1 Wiederholungen

Wechselnde Extreme des senkrechten Wegs mit mindestens 0,15 m Hub
(`zigzag`, wie `find_peaks` mit Prominenz). Eine Wiederholung = unterer
Umkehrpunkt `u` → folgender oberer `o`.

### 3.2 Phasen

Phasengrenzen nicht am Nulldurchgang der Geschwindigkeit (dort flach,
rauschempfindlich), sondern an der steilen Flanke (`phaseBounds`):

```
Spitze vₚ = max v in [u, o]
t₅, t₂₅  = Zeitpunkte, an denen v die Schwellen 0,05·vₚ und 0,25·vₚ kreuzt (linear zwischen Bildern)
Beginn   = t₅ − (t₂₅ − t₅) · 0,05 / (0,25 − 0,05)      (Flanke linear bis null verlängert)
Ende     = entsprechend auf der fallenden Flanke
```

- **Konzentrik**: um die höchste Aufwärtsgeschwindigkeit; `concentricS = Ende − Beginn`.
- **Exzentrik**: dieselbe Rechnung auf `−v` um die schnellste
  Abwärtsbewegung zwischen vorherigem oberem Umkehrpunkt und `u`.
- **Umkehr unten** (`bottomPauseS`) = Beginn Konzentrik − Ende Exzentrik (≥ 0).
- **Wiederholungsdauer** = Ende Konzentrik − Beginn Exzentrik.
- Exzentrik, Umkehr und Dauer nur, wenn auch die Exzentrik die
  Abdeckungsregel erfüllt; sonst `null` (Oberfläche: «–»).

### 3.3 Abdeckung — «nicht bestimmbar» statt interpolierter Werte (R11 O1)

Je konzentrischer Phase:

```
coverage = (Bilder in [Beginn, Ende] mit gewerteter Scheibe) / (alle Bilder in [Beginn, Ende])
maxGapS  = größter Abstand zweier aufeinanderfolgender Messungen, der die Phase berührt
```

Grund (`omit`), in dieser Reihenfolge geprüft:

| Grund | Bedingung | Anzeige |
|---|---|---|
| `truncated` | Phase reicht über Anfang/Ende der Reihe | «nicht bestimmbar · Video endet in der Bewegung» |
| `gap` | `maxGapS > 0,1 s` (`MAX_REP_GAP_S`) | «… · Scheibe zu lange verdeckt» |
| `coverage` | `coverage < 0,6` (`MIN_REP_COVERAGE`) | «… · zu wenige Bilder mit Scheibe» |

Ohne Messung: keine m/s, kein Weg, keine seitliche Abweichung, kein Minimum,
kein Vergleich; die Bahn wird an Lücken > 0,1 s geteilt gezeichnet
(`segments`), die gespeicherte Zusammenfassung (`barPathEntry`) enthält dann
keine Geschwindigkeitslisten. **0,1 s und 0,6 sind Konstruktionsgrenzen**:
konservativ unter allem, was künstlich noch hielt (§4), nicht aus einer
Fehlergrenze abgeleitet. Echte Messreihen (Stufe 4/5) müssen sie bestätigen
oder ersetzen.

### 3.4 Geschwindigkeit und Weg

```
travelM      = y(Ende) − y(Beginn)                  (linear zwischen Bildern)
meanVelocity = travelM / concentricS                (mittlere konzentrische Geschwindigkeit)
peakVelocity = vₚ                                    (geglättete Geschwindigkeit)
relativePct  = 100 · meanVelocity / meanVelocity(schnellste gemessene)
```

### 3.5 Fehlerband (95 %, relativ) — `velocityErrRel95`

```
scale  = scaleRelErr
timing = (0,5 / fps) / concentricS
noise  = √2 · noisePx / travelPx
errRel95 = 0,02 + 1,96 · √(scale² + timing² + noise²)
```

Der Sockel 2 % deckt den systematischen Rest der Kette (Bias der
künstlichen Prüfung in Python: −2,4 %). Das Band ist eine **Untergrenze**
für echte Videos.

### 3.6 Vergleiche (Regel 7: nur gegen den Messfehler)

- **Wiederholung gegen schnellste**: Verlust `p = 100·(1 − v/v_best)`; Band
  ohne Maßstabsanteil (er kürzt sich im Verhältnis heraus):
  `rel(r) = √(((errRel95 − 0,02)/1,96)² − scale²)`,
  `bandPct = 100 · 1,96 · hypot(rel(best), rel(r)) · v/v_best`.
  `p ≤ bandPct` → «≈», nicht vom Messfehler zu unterscheiden.
- **Tempoverlust im Satz** (Sánchez-Medina & González-Badillo 2011):
  schnellste gegen letzte Wiederholung, gleiche Rechnung. Nicht berechnet,
  wenn die letzte nicht gemessen ist (`lastUnmeasured`) oder weniger als zwei
  gemessen sind (`fewReps`).
- **Lastvergleich** (`compareLoads`): Je Satz die schnellste gemessene
  Wiederholung mit eingegebener Last (nur im Speicher, nicht gespeichert).
  Benachbarte Lasten: `Δv = v₂ − v₁`, `band = hypot(v₁·e₁, v₂·e₂)` mit dem
  **vollen** Band (jedes Video hat seinen eigenen Maßstab); `|Δv| ≤ band` →
  «im Messfehler». Keine Ausgleichsgerade, kein geschätztes Maximum, **keine
  Lastempfehlung**.

### 3.7 Seitliche Abweichung

```
lateralSpanCm = 100 · (max x − min x) über die ganze Wiederholung (oben → unten → oben)
lateralMaxCm  = 100 · max |x − x(u)| in der Konzentrik
lateralRelPct = lateralSpanCm / travelM        (skalenfrei, % des senkrechten Wegs)
```

Eine Beobachtung, keine Technikbewertung: Für «gute» Bahnen gibt es in
KYDON keine geprüfte Regel.

### 3.8 Geschwindigkeitsminimum in der Konzentrik (Beobachtung)

Formulierung in der Oberfläche: «Geschwindigkeitsminimum bei … % des
Weges (−… %)» in der Spalte «Beobachtung», erklärt als
«Geschwindigkeitsminimum in der konzentrischen Phase … eine Beobachtung,
keine Bewertung» — kein «Sticking Point»-Urteil.
In der Literatur heißt der Abschnitt vom ersten Höchstwert bis zum folgenden
Minimum «sticking region» (Elliott, Wilson & Kerr 1989; van den Tillaar &
Saeterbakken 2013; Volltexte nicht geprüft).

Erkennung mit Hysterese (`findDip`): vom Beginn der Konzentrik an einen
ersten Höchstwert `v₁ ≥ 0,25·vₚ` suchen; ein Abfall zählt erst, wenn
`v₁ − v > thr`, ein Wiederanstieg erst, wenn `v − v_min > thr`:

```
thr(i, j) = max(DIP_MIN_REL · vₚ, DIP_Z · hypot(sd_i, sd_j))
DIP_MIN_REL = 0,06,  DIP_Z = 3
sd = Streuung der geglätteten Geschwindigkeit, die allein vom Lagerauschen kommt:
     sd = |Zeile 2 von U| · velNoisePx / pxPerM
     velNoisePx = g_vel · noisePx / g_resid
```

`g_vel`, `g_resid` aus der Impulsantwort des Glätters (`smootherGains`, 241
gleichmäßige Bilder, Impuls in der Mitte): `g_vel = √Σvₖ²`,
`g_resid = √(1 − 2pₖ꜀ + Σpₖ²)`. So wird aus der gemessenen Reststreuung
der Lage (`noisePx`) die Rauschstreuung der Geschwindigkeit.

Ausgegeben: Zeitpunkt, Lage im konzentrischen Weg (0 unten … 1 oben,
skalenfrei), Einbruch in % des ersten Höchstwerts (skalenfrei); m/s nur nach
Freigabe. `DIP_Z = 3` ist eine übliche Signifikanzschwelle, keine Norm;
`DIP_MIN_REL = 6 %` liegt künstlich unter dem kleinsten geprüften echten
Einbruch (10 %) und über allem, was ohne Einbruch auftrat (§4.3).

## 4 Künstliche Messreihen (Stufe 3)

Werkzeug: `tests/barPathMessung.spec.ts` (läuft nur mit `BAR_MESSUNG=1`,
Teile über `BAR_MESSUNG_TEIL`). Künstliches Video: `tests/barPathSynth.ts`
(gerenderte Scheibe, Person-Silhouette, Bildrauschen, Bewegungsunschärfe,
Kosinus-Geschwindigkeitsprofil, wahlweise Lücken, Neigung, Minimum).

Drei Läufe: Messreihe 1 (erster Stand, vor Gütegewicht, Rauschmodell und
Unschärfe-Korrektur), Messreihe 2 (Minimum, nach den Korrekturen) und
**Messreihe 3 (Endstand dieses Pakets, Auswertung 1.1.0, alle Teile)**. Die
Tabellen zeigen Messreihe 3; wo Messreihe 1 abweicht, steht es dabei.

### 4.1 Lücken in der Konzentrik

Lücke an Beginn, Spitze oder Ende der Konzentrik, 30 und 60 B/s, je 3
Zufallsstarts × 3 Wiederholungen = 54 Werte je Lückenlänge. Grenzen für den
Lauf aufgehoben (`maxGapS: Infinity`, `minCoverage: 0`; nur die Messreihe
setzt diese Optionen), damit der Fehler HINTER der Grenze sichtbar wird.

| Lücke s | n | außerhalb des Bandes | größter Fehler Mittel | größter Fehler Spitze |
|---|---|---|---|---|
| 0,05 | 54 | 0 | 2,7 % | 1,0 % |
| 0,075 | 54 | 0 | 2,7 % | 1,0 % |
| 0,1 | 54 | 0 | 2,9 % | 1,2 % |
| 0,133 | 54 | 0 | 3,0 % | 1,2 % |
| 0,167 | 54 | 0 | 3,2 % | 1,1 % |
| 0,2 | 54 | 0 | 3,4 % | 1,9 % |
| 0,3 | 54 | 0 | 3,9 % | 4,8 % |

Messreihe 1 (erster Stand): ebenfalls 0 außerhalb, größter Fehler Mittel
3,0–4,2 %, Spitze 3,4–5,7 %.

### 4.2 Zufällig fehlende Bilder

60 B/s, 3 Zufallsstarts × 3 Wiederholungen je Ausfallwahrscheinlichkeit p.

| p | n | außerhalb | größter Fehler Mittel | kleinste Abdeckung | längste Lücke s |
|---|---|---|---|---|---|
| 0,1 | 9 | 0 | 2,2 % | 0,79 | 0,050 |
| 0,2 | 9 | 0 | 2,6 % | 0,68 | 0,083 |
| 0,3 | 9 | 0 | 3,1 % | 0,67 | 0,067 |
| 0,4 | 9 | 0 | 2,8 % | 0,42 | 0,150 |
| 0,5 | 9 | 0 | 3,8 % | 0,33 | 0,167 |

Folgerung: Die glatte künstliche Bewegung verzeiht weit mehr als 0,1 s /
0,6. Echte Bewegungen haben Rucke, die in einer Lücke verschwinden — deshalb
bleiben die Grenzen konservativ (§3.3). In der App wären bei p 0,4 und 0,5
einzelne dieser Wiederholungen bereits «nicht bestimmbar» (Abdeckung < 0,6
bzw. Lücke > 0,1 s).

### 4.3 Geschwindigkeitsminimum

30 und 60 B/s, Bildrauschen σ 6 und 14, je 2 Zufallsstarts × 3
Wiederholungen = 24 Wiederholungen je Tiefe. Messreihe 2 und 3 ergaben
dieselben Zahlen.

| Tiefe (Parameter) | wahrer Einbruch | gefunden | gemessener Einbruch | Lagefehler (Anteil des Wegs) |
|---|---|---|---|---|
| 0 | 0 % | 0 von 24 (keine Fehlmeldung) | – | – |
| 0,3 | 10,0 % | 24 von 24 | 9,5–14,1 % | ≤ 0,039 |
| 0,4 | 20,3 % | 24 von 24 | 19,3–24,3 % | ≤ 0,031 |
| 0,6 | 44,4 % | 24 von 24 | 42,5–46,9 % | ≤ 0,011 |

Fehler der mittleren Geschwindigkeit dabei ≤ 1,41 %.

Lücke mitten über dem Minimum (60 B/s, Tiefe 0,5, 2 × 3 Wiederholungen):
Minimum in allen Wiederholungen gefunden bis 0,2 s Lücke; Lagefehler ≤ 0,013
bis 0,167 s, 0,036 bei 0,2 s; Mittel- und Spitzenfehler unverändert
(≤ 1,18 % bzw. ≤ 0,89 %).

In Messreihe 1 (vor den Korrekturen) wurde **kein** Minimum gefunden und bei
σ 14 **keine** Wiederholung — daraus stammen die Fehler 3 und 5 in §9;
Fehler 6 zeigte sich danach als falsche Minima bei 30 B/s.

### 4.4 Prüffälle (dauerhaft, `tests/barPath.spec.ts`)

Neu in R12.11 u. a.: Verdeckung in der Konzentrik → `gap`; einzelne fehlende
Bilder → `coverage` bzw. gemessen; Video endet in der Bewegung →
`truncated` + Hinweis «unterbrochen»; Kopf über der Scheibe; zwei gleiche
Kreise / Kreis anderer Größe; Perspektive waagrecht (Neigung 35°, Weg < 3 %
Fehler) und senkrecht (seitlich < 0,6 cm); Phasen mit Pause unten 0,3 s;
Rauschen σ 14 bei 30 B/s (alle Bilder `ok`, keine Verwechslung);
Minimum Tiefe 0,4 gefunden (Lage < 0,05, Zeit < 0,05 s, Einbruch < 5 pp) und
ohne Minimum keine Meldung bei 30 und 60 B/s; Wiederholungs- und
Lastvergleich; Freigabe je Stufe.

## 5 Freigabe nach Entwicklungsstufe

`barPathRelease({ stage, review }, mode)`:

| Bedingung | absolute Werte (m/s, cm, Lastvergleich, Phasen in s) | Lastempfehlung |
|---|---|---|
| Stufe ≥ 5 **und** fachlich geprüft (`review.state = reviewed`) | `released` — überall | nein (`noRule`: keine geprüfte Regel) |
| sonst, Vorschaubau (`VITE_TRAINING_PLAN=preview`) | `preview` — «ungeprüft · nicht validiert · Entwicklungsstufe 3 von 6» | nein (`notValidated`) |
| sonst | `hidden` | nein |

`loadAdvice.allowed` ist heute **immer** `false`. Eine Lastempfehlung
bräuchte zusätzlich eine belegte, geprüfte Regel im Regelregister
(Regel 11) — die gibt es nicht. Skalenfreie Werte (relatives Tempo,
Tempoverlust, Lage des Minimums, seitlich in % des Wegs) erscheinen immer,
mit «Schätzung».

Die Stufe steht in `src/data/barPathValidation.ts` (`stage: 3`). Der
Prüfstand (§7) setzt keine Stufe; er liefert die Zahlen, über die eine
Prüfung mit Name und Datum entscheidet.

## 6 Hantel und Körperpunkte gemeinsam (Untersuchung)

Frage: Was lässt sich aus Hantelbahn und Körperpunkten (Pose-Erkennung im
selben Video) **robust** gemeinsam auswerten?

**Umgesetzt (Logik, `src/domain/barPathBody.ts`)** — nur Zeitbezüge:
Beide Reihen haben dieselben Bildzeitpunkte (kein Uhrenabgleich); der
Zeitpunkt eines Extrems hängt weder am Maßstab noch an der Raumtiefe.
`syncBodyBar` rechnet je Wiederholung den Versatz *tiefster Punkt der Hüfte
− tiefster Punkt der Hantel*, auf ein Bild genau (`resolutionS` = 1/fps; kein
Fehlerband behauptet). Die Hüfte muss in der Wiederholung dieselbe
Abdeckungsregel erfüllen wie die Hantel (≥ 0,6, keine Lücke > 0,1 s), sonst
`omit: 'hipHidden'`; Wiederholungen ohne Hantelmessung werden übersprungen.
Prüffälle:
`tests/barPathBody.spec.ts` (3).

**Nicht umgesetzt, weil nicht belastbar:**
- Abstände Hantel ↔ Körper in cm: Die Scheibe liegt eine halbe Stangenlänge
  vor der Körpermitte — anderer Maßstab, Perspektive je nach Bildlage.
- Gelenkwinkel als anatomische Winkel: 2D-Bildwinkel (zuständig R12.6).
- Jede Bewertung («Hüfte zu früh»): keine geprüfte Regel.

**Nicht in der Oberfläche:** Die Pose-Erkennung müsste je Bild zusätzlich
laufen (zusätzliche Rechenzeit je Bild, nicht gemessen); Pose-Modelle und
ihre Einbindung gehören anderen Paketen. Anschluss, sobald beides in einem
Durchlauf verfügbar ist: `BodyFrame[]` aus denselben Bildern übergeben.

## 7 Prüfstand: Kamera gegen Linearwegaufnehmer

`src/domain/barPathBench.ts`, Prüffälle `tests/barPathBench.spec.ts`.

### 7.1 Datenformate (Herkunft ist Pflicht)

**Kamera** (`kydon-hantel-kamera`, JSON): in der Vorschau über «Messdaten
für den Prüfstand sichern» (`bar-path-export`) nur auf ausdrücklichen Wunsch. Inhalt: je
Wiederholung Beginn/Ende, Mittel, Spitze, Weg, Band (nicht bestimmbare als
`null`) und die Zeitreihe der Hantel (t, y, v). **Kein Bild, keine
Körperpunkte**, keine automatische Übertragung. Herkunft `real`; künstliche
Videos mit `synthetisch` erzeugt der Prüfcode.

**Referenz** (`kydon-hantel-referenz`, CSV oder JSON). CSV-Kopf:

```
# herkunft: referenz          (Pflicht: referenz | synthetisch)
# geraet: <Hersteller Modell>  (frei)
# cluster: P01                 (pseudonym; Person oder Sitzung, kein Name)
```

Zwei Formen, Spaltennamen (Groß/Klein egal, Komma/Semikolon/Tab; bei
Semikolon/Tab Dezimalkomma):
- je Wiederholung: `wdh, mittel_ms` [, `spitze_ms, beginn_s, ende_s, weg_m`]
- Zeitreihe: `t_s` oder `t_ms`, dazu `pos_m` / `pos_cm` / `pos_mm` und/oder `v_ms`.
  Wiederholungen daraus: zusammenhängend `v > 0`, Beginn/Ende am linear
  eingepassten Nulldurchgang, Hub ≥ 0,15 m, Mittel = Weg / Dauer.
  **Keine Glättung** — verrauschte Rohdaten vorher filtern und angeben.

### 7.2 Herkunft strikt getrennt

Zulässig nur `synthetisch ↔ synthetisch` (prüft die Rechenkette, stützt
höchstens Stufe 3) oder `real ↔ referenz` (Datenlage für Stufe 5). Gemischte
oder andere Paare werden abgewiesen (`herkunftGemischt`,
`herkunftUnzulaessig`).

### 7.3 Zuordnung der Wiederholungen

Mit Beginnzeiten auf beiden Seiten: Uhrenversatz aus allen Paaren gesucht
(meiste Treffer innerhalb 0,25 s, bei Gleichstand kleinste Restabweichung),
dann als Median verfeinert; übrig bleibende Wiederholungen werden als «nur
Kamera» / «nur Referenz» ausgewiesen. Ohne Zeiten nur über die Reihenfolge
und nur bei gleicher Anzahl. Kamera-Wiederholungen «nicht bestimmbar» gehen
nicht in die Fehlermaße ein, werden aber gezählt.

### 7.4 Fehlermaße

Für mittlere und höchste Geschwindigkeit und Weg, Differenz `d = Kamera − Referenz`:

- Bias `d̄`, SD der Differenzen, **95-%-Grenzen der Übereinstimmung
  `d̄ ± 1,96·SD`** (Bland & Altman 1986),
- MAE, MAPE, Bias in % des Referenzmittels,
- proportionaler Fehler: Steigung von `d` über dem Mittel beider Werte,
- mit Gruppen (mehrere Wiederholungen je Person sind nicht unabhängig):
  Einweg-Varianzanalyse der Differenzen,
  `n₀ = (N − Σmᵢ²/N)/(k − 1)`, `σ²_b = max(0, (MS_b − MS_w)/n₀)`,
  `SD_gesamt = √(σ²_b + MS_w)`, Grenzen `d̄ ± 1,96·SD_gesamt`
  (Bland & Altman 2007),
- Anteil der Paare, deren Abweichung im Band der App liegt (ein ehrliches
  95-%-Band hält etwa 95 %).

### 7.5 Bericht

`benchReport` → Markdown (deutsch) mit Herkunft, Aussagekraft
(Stufe 3 bzw. Datenlage für 5, **gibt nichts frei**), Zuordnung,
Fehlermaß-Tabelle, Grenzen, Quellen. Reale Dateien:

```bash
BAR_BENCH_KAMERA=a.json,b.json BAR_BENCH_REFERENZ=a.csv,b.csv \
BAR_BENCH_BERICHT=/pfad/bericht.md \
KYDON_NO_SERVER=1 npx playwright test tests/barPathBench.spec.ts --project=phone --workers=1
```

Ohne diese Variablen wird der Fall übersprungen (Absicht: es gibt noch keine
realen Daten).

### 7.6 Wichtig für die echte Messung

- Geräte liefern oft eigene Kennzahlen (z. B. «mean propulsive velocity»);
  sie sind **nicht** dieselbe Größe wie die mittlere konzentrische
  Geschwindigkeit. Zeitreihe des Geräts exportieren und hier auswerten.
- Kamera und Gerät am selben Satz; Uhren müssen nicht abgeglichen sein.
- Verschiedene Personen, Übungen, Lasten, Bildraten, Abstände, Licht.

## 8 Voraussetzungen der Aufnahme

- Seitlich, Hantelachse zur Kamera (Scheibe möglichst rund; Neigung wird
  zurückgerechnet — künstlich geprüft bei 35°, an echten Videos ungeprüft).
- Ganze Scheibe im Bild, nicht am Rand; Scheibe ≥ 50 px Durchmesser im
  Analysebild.
- Wenn möglich 60 B/s (unter 50 B/s Hinweis «lowFps»: Beginn und Ende der
  Phase werden ungenauer).
- Bekannter Scheibendurchmesser (Standard 45 cm).
- Kamera ruhig (Stativ); Zoom/Bewegung der Kamera verfälscht Weg und m/s.

## 9 Gefundene und behobene Fehler (R12.11)

| # | Schwere | Fehler | Ort | Behebung | Prüffall |
|---|---|---|---|---|---|
| 1 | hoch | R11 O1: Bei fehlender Scheibe interpolierte der Filter die Geschwindigkeit und zeigte sie als Messwert | `analyzeBarPath` | Abdeckung je Phase, «nicht bestimmbar» mit Grund, geteilte Bahn, leere Listen im Eintrag | «R11 O1 …», «einzelne fehlende Bilder …» |
| 2 | hoch | R11 O3: Abgebrochene Auswertung (Hintergrund/Decoder) wirkte vollständig | `barPathRun.ts`, `analyzeBarPath` | Videodauer übergeben, Hinweis «interrupted», `truncated` | «Video endet mitten in der Konzentrik …» |
| 3 | hoch (selbst eingeführt, vor Commit behoben) | Bei starkem Bildrauschen galten Zufallskreise als zweite Scheibe; jedes Bild «mehrdeutig», 0 Wiederholungen | `PlateTracker` | Güte `Q` im Gewicht, zweistufige Suche, Mehrdeutigkeit nur zwischen gleich großen Kreisen | «Bildrauschen σ 14 …» |
| 4 | mittel | Startwahl maß die Bewegung im eigenen Radius jeder Gruppe: der mitbewegte Kopf konnte die Scheibe schlagen | `chooseAnchor` | gemeinsames Maß `r_ref`, Größenfaktor, Güte statt Abdeckung | «Kopf über der Scheibe» |
| 5 | mittel | Minimum nie gefunden: Streuung aus der Filterkovarianz (~0,29 m/s) statt aus dem gemessenen Rauschen | `findDip`, `PlateTracker.finish` | `smootherGains`, `velNoisePx` | «Geschwindigkeitsminimum …» |
| 6 | niedrig (nur Prüfcode) | Gerade Box-Unschärfe im künstlichen Video verschob das Bild um ½ px → falsche Minima bei 30 B/s | `tests/barPathSynth.ts` | zentrierte Trapez-Unschärfe | «… ohne Minimum keine Meldung» |

## 10 Fehlerquellen und Grenzen

- **Nur künstlich geprüft.** Echte Scheiben: Beschriftung, Farbe, Glanz,
  Gegenlicht, teilverdeckt durch Hände/Ständer — die Erkennung ist dort
  ungeprüft.
- Maßstab gilt nur in der Ebene der Scheibe. Bewegt sich die Hantel aus
  dieser Ebene (zur Kamera hin), stimmen Weg und m/s nicht.
- Schwache Perspektive: nahe Kamera, Weitwinkel und Linsenverzeichnung
  sind nicht modelliert.
- Rollverschluss der Telefonkamera (Rolling Shutter) bei schneller Bewegung verzerrt
  die Scheibe; nicht modelliert.
- Variable Bildrate von Telefonvideos: Zeitstempel werden verwendet, aber
  der Browser liefert Bilder nicht immer exakt.
- Konstruktionsgrenzen 0,1 s / 0,6 und Schwellen des Minimums sind nur
  künstlich begründet.
- Fehlerband ist eine Untergrenze; im Prüfstand zeigt der Anteil «im Band»,
  ob es für echte Videos zu schmal ist.
- Keine Diagnosen, keine Aussagen über Verletzungsrisiken, keine
  Technikurteile.

## 11 Quellen

Alle in `BAR_PATH_SOURCES` (`src/data/barPathValidation.ts`), Volltext
jeweils **nicht** geprüft (`fullTextChecked: false`).

- Sánchez-Medina L, González-Badillo JJ (2011). Velocity loss as an indicator of neuromuscular fatigue during resistance training. Med Sci Sports Exerc 43(9): 1725–1734.
- González-Badillo JJ, Sánchez-Medina L (2010). Movement velocity as a measure of loading intensity in resistance training. Int J Sports Med 31(5): 347–352. doi:10.1055/s-0030-1248333 — Hintergrund zur mittleren Geschwindigkeit; **keine** Last-Geschwindigkeits-Tabelle übernommen.
- Elliott BC, Wilson GJ, Kerr GK (1989). A biomechanical analysis of the sticking region in the bench press. Med Sci Sports Exerc 21(4): 450–462. PMID 2779404.
- van den Tillaar R, Saeterbakken AH (2013). Fatigue effects upon sticking region and electromyography in a six-repetition maximum bench press. J Sports Sci 31(16): 1823–1830. doi:10.1080/02640414.2013.803593.
- International Weightlifting Federation: Technical and Competition Rules & Regulations, Ausrüstung — größte Scheiben 450 mm, ±1 mm (Angabe aus dem Suchauszug der IWF-Ausrüstungsseite iwf.sport/weightlifting_/equipment/; Seite und Regelwerk nicht vollständig eingesehen).
- Hartley R, Zisserman A (2004). Multiple View Geometry in Computer Vision, 2. Aufl., Cambridge University Press — affine Kamera.
- Bland JM, Altman DG (1986). Statistical methods for assessing agreement between two methods of clinical measurement. Lancet 1(8476): 307–310. PMID 2868172.
- Bland JM, Altman DG (2007). Agreement between methods of measurement with multiple observations per individual. J Biopharm Stat 17(4): 571–582. doi:10.1080/10543400701329422.

Nicht belegt und deshalb nicht verwendet: ein IPF-Scheibendurchmesser
(nicht auffindbar geprüft), Normwerte für Hantelbahnen, Last-Geschwindigkeits-
Tabellen für Empfehlungen.

## 12 Offen

- **Stufe 4**: echte Aufnahmen (verschiedene Scheiben, Licht, Übungen,
  Telefone; z. B. Pixel 10 Pro XL über den Prüfmodus R12.17).
- **Stufe 5**: Vergleich mit einem Linearwegaufnehmer über den Prüfstand
  (§7), mit Gruppen nach Person; danach fachliche Prüfung mit Name und Datum.
- Grenzen 0,1 s / 0,6 und Schwellen des Minimums an echten Reihen prüfen.
- **Schema (Wunsch an R12.9, Besitzer von `schema.ts`) — mit Schema 49 umgesetzt** (`repDetail`, `loadKg`,
  `stage`; `docs/r12/bewegungsdaten.md`). Ursprünglicher Wunsch: Der Eintrag
  `bar_path` speichert heute nur vollständige Listen (`relativePct`,
  `meanVelocity`) — fehlt eine Messung, bleiben beide leer. Gewünscht:
  je Wiederholung nullable Werte mit Grund (`omit`), Phasendauern,
  Lage/Einbruch des Minimums, seitlich in %, optional Last in kg und
  Entwicklungsstufe zum Zeitpunkt der Messung. Keine Zeitreihe, keine
  Bilder.
- Körperpunkte in der Oberfläche (§6), sobald Pose und Hantel in einem
  Durchlauf laufen.
- Keine neue Bibliothek und kein Modell nötig.
