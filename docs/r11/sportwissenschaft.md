# R11.4 — Sportwissenschaftliche Validierung

Stand: 20. Dezember 2026, Zweig `worktree-agent-af6a2c6103bad3cef` (Basis
`fcb5f5c`, Commits `585242e`, `91e9c61`). Geprüft wurde jede Rechnung,
Schwelle und Entscheidungsregel mit sportwissenschaftlichem Inhalt in
`src/domain`, `src/lib/metrics`, `src/data` (Testkatalog, Regelregister,
Programm-Seed) und `docs/training-engine.md`.

**Vorgehen.** Jede Formel wurde gegen die Originalarbeit geprüft, soweit sie
in PubMed liegt (Abstract; Volltext nur, wo angegeben). Zitiert ist nur, was
tatsächlich gefunden wurde, mit PMID und, wo PubMed sie liefert, DOI. Bücher
und Herstellerangaben (Daniels, Allen & Coggan, Friel, Concept2, IWF) sind
als solche gekennzeichnet und **nicht am Original gegengelesen**. Erwartete
Messunsicherheiten stehen nur, wo die Quelle sie nennt.

**Drei Klassen.**

- **A — belegt:** Formel oder Schwelle steht so in einer Originalarbeit,
  einem Positionspapier oder einer Normdefinition; Anwendungsbereich bekannt.
- **B — plausible Heuristik:** auf eine Quelle gestützt, aber vereinfacht,
  übertragen, nur auf Gruppenebene belegt oder aus einem Lehrbuch.
- **C — unvalidierte Annahme:** Festlegung dieser App ohne Quelle. Im
  Produkt als «vorläufig» geführt oder hier erstmals so benannt.

**Zählung (68 geprüfte Formeln und Regeln):** A 30 · B 18 · C 20.
Dazu die 37 Methodenregeln des Programm-Seeds und die 5 Regeln des
Regelregisters (Abschnitt 6), getrennt gezählt.

---

## 1. Korrekturen in diesem Paket

| Schwere | Fehler | Ort (vorher) | Korrektur | Prüffall |
|---|---|---|---|---|
| **kritisch** | 20-m-Shuttle-Run: die Jugendgleichung bekam das Erwachsenenalter, und ohne Altersangabe galt 30. Stufe 10 mit 30 Jahren ergab 31,7 statt 50,6 ml/kg/min (−37 %). Laut Léger 1988 bleibt das Alter für Erwachsene konstant bei 18. | `src/data/testCatalog.ts:197`, `src/lib/metrics/endurance.ts:29` | Alter auf 18 begrenzt; ohne Alter oder unter 8 Jahren kein Wert | `sportwissenschaft.spec.ts` «Erwachsene rechnen mit Alter 18», «ohne Alter …» |
| **hoch** | Shuttle-Run-Geschwindigkeit: `8 + 0,5·(Stufe−1)` statt `8 + 0,5·Stufe` (Léger 1988). Jede Stufe war 0,5 km/h zu langsam, die VO2max systematisch 2–3 ml/kg/min zu niedrig. | `src/lib/metrics/endurance.ts:20` | Formel der Quelle | «Shuttle-Run-Stufe → Geschwindigkeit» |
| **hoch** | Regel 7: Markierungen «deutliche Verbesserung/Verschlechterung», die Meldung «Grösste Verschlechterung» und die grün/rote Färbung in der Analyse hingen an einer festen 5-%-Schwelle ohne Quelle, nicht an `change.ts`. Ein Sprint (typische Abweichung ~1–2 %) kam so zu grob weg, Sprung- und Ausdauertests zu fein; schon nach zwei Messungen gab es ein Urteil. | `src/domain/flags.ts:43,79,166`, `src/features/analysis/AnalysisScreen.tsx:341` | `flagsFor`/`largestRegression` nutzen `changeReport`; neue Funktion `changeBeyondError` für Tabellenfärbung; Text in 8 Sprachen | `flags-emphasis.spec.ts` «Regel 7: …» (4 neue Fälle, 7 angepasst) |
| **mittel** | e1RM-Extrapolation: Sätze bis 100 Wdh gingen in Bestwert, Verlauf und Blockvergleich ein (40 kg × 30 ergab einen «Bestwert» von 80 kg). Die Grenze 12 hatte keine Quelle und widersprach der Grenze 10 der Testeingabe. | `src/domain/training.ts:30,57,85` | Grenze 10 Wdh + RIR (Reynolds 2006); darüber nur als «unsicher» angezeigt, kein Bestwert; Text in 8 Sprachen | «Hochwiederholungssätze werden kein Bestwert», «eine Grenze …» |
| **mittel** | Sinclair-Punkte wurden für Kniebeuge, Bankdrücken, Kreuzheben und Schulterdrücken gerechnet und gespeichert. Der IWF-Koeffizient gilt nur für Gewichtheben. | `src/lib/metrics/derive.ts:83` | nur wo der Test `sinclair_points` ausweist | «Sinclair nur für olympisches Gewichtheben» |
| **mittel** | Regel 11: Ohne Vorschauschalter (`live`) zeigte die Programmbibliothek alle ungeprüften Pläne, und das Plandetail prüfte den Modus gar nicht. `planReviewed` gab für einen Plan ohne Regeln `true` zurück. | `src/features/library/ProgramLibraryScreen.tsx:38`, `ProgramDetailScreen.tsx:51`, `src/domain/library.ts:156` | `libraryPlanUsable`: `live` zeigt nur geprüfte Pläne, deren Regeln eine Quelle tragen; leere Regelliste gilt als ungeprüft | Block «Regel 11» |
| niedrig | Cooper lieferte unter 504,9 m eine VO2max von null oder darunter (die Eingabe erlaubt 500 m). | `src/lib/metrics/endurance.ts:13` | kein Wert ≤ 0 | «Cooper 1968 …» |
| niedrig | Sayers in Kommentar und Register: die Gleichung sei für den CMJ aufgestellt und der SJ streue mehr. Laut Quelle ist es umgekehrt. Die Spanne 15–90 cm war als «Gültigkeitsbereich der Quelle» ausgegeben, steht dort aber nicht. | `src/lib/metrics/index.ts:14`, `formulaRegistry.ts` | Text korrigiert, Spanne als Plausibilitätsgrenze der App benannt | — (Text) |
| niedrig | Formelregister: der Shuttle-Run fehlte (Ergebnisse zeigten die Cooper-Formel), und Banister war als «gleitendes Mittel» mit dem individuellen Modell verwechselt. 10 Rechnungen hatten keinen Eintrag. | `src/domain/formulaRegistry.ts` | Einträge ergänzt/korrigiert | «Formelregister …» |

Bestehende Ergebnisse tragen ihre damals berechneten Kennzahlen weiter
(`result.metrics` wird beim Speichern gebildet). Neu gerechnet wird erst bei
neuer Messung oder Bearbeitung — siehe Entscheidung E1. Die Markierungen aus
`flags.ts` werden dagegen bei jeder Anzeige neu gebildet und sind sofort
richtig.

---

## 2. Kraft

### K1 Epley — `one_rm_kg` (A, mit Grenze)
- **Rechnung:** 1RM = Last · (1 + Wdh/30); 1 Wdh = Last.
  `src/lib/metrics/strength.ts:estimateOneRepMax`.
- **Quelle:** Epley (1985), Poundage Chart. Das ist ein Trainerhandbuch,
  nicht peer-reviewed und nicht am Original geprüft.
- **Gültigkeitsgrenze:** Reynolds JM, Gordon TJ, Robergs RA (2006) J Strength
  Cond Res 20(3):584–592, PMID 16937972, DOI 10.1519/R-15304.1 — «no more
  than 10 repetitions should be used in linear equations to estimate 1RM».
  Am besten sagt der 5RM vorher.
- **Eingaben/Einheiten:** kg, ganze Wdh. Testeingabe 1–10 Wdh
  (Gewichtheben 1–3).
- **Grenzfälle:** Last ≤ 0 oder Wdh ≤ 0 ergibt 0. Für Tests ist das
  unerreichbar, weil die Eingabe mindestens 1 verlangt. Vorschlag: `null`
  statt 0.
- **Unsicherheit:** Reynolds nennt einen SEE der 5RM-Gleichung von 2,98 kg
  (Bankdrücken) und 16,2 kg (Beinpresse). Das gilt für die eigene Gleichung
  der Studie, nicht für Epley.
- **Einschränkung:** Für Reissen und Stossen (Technikübungen) ist Epley
  nicht untersucht (für diese Tests B).
- **Tests:** «Epley: …», `training.spec.ts`.

### K2 e1RM mit RIR im Trainingslog (B)
- **Rechnung:** kg · (1 + (Wdh + RIR)/30). `src/domain/training.ts:e1rm`.
- **Bewertung:** Wdh + RIR als Wiederholungen bis zum Versagen zu nehmen,
  ist eine Übertragung. Die RIR-Skala ist beschrieben (Zourdos et al. 2016,
  J Strength Cond Res 30(1):267–275, PMID 26049792; Helms et al. 2016,
  Strength Cond J 38(4):42–49, PMID 27531969), aber die Selbsteinschätzung
  ist fehlerbehaftet.
- **Neu:** Bestwert, Verlauf und Blockvergleich nur aus Sätzen mit
  Wdh + RIR ≤ 10 (`e1rmReliable`). Tests: Block «Kraft».

### K3 Relativkraft, Volumen, Satzzahl je Muskel (A / A / B)
- 1RM / Körpermasse und Σ kg × Wdh sind Definitionen (A).
- Arbeitssätze je Primärmuskel (Sekundärmuskeln zählen nicht): eine
  Festlegung aus Coaching-System v4. Plausibel, aber eine Konvention (B).

### K4 Sinclair (A)
- **Rechnung:** 10^(A·log10(m/b)²) unterhalb von b, sonst 1.
- **Koeffizienten 2021–2024:** Männer A = 0,722762521, b = 193,609; Frauen
  A = 0,787004341, b = 153,655. Am IWF-Dokument nicht geprüft. **Berichtigt:**
  b bei den Frauen stammt aus 2017–2020; die Tabellen 2021–2024 ergeben 153,757
  (nur Zweitquellen). Wirkung unter 0,1 %.
- **Stand:** Berechnung und Anzeige abgeschaltet (`src/domain/retiredMetrics.ts`);
  gespeicherte Werte bleiben im Bestand und im Export.
- **Tests:** Koeffizient für einen 80 kg schweren Mann = 1,277863 (von Hand).
- **Offen:** Ob die IWF für 2025–2028 neue Koeffizienten führt, war nicht
  festzustellen (E4).

### K5 Blockvergleich / Plateau (C)
- **Rechnung:** Mittel der besten e1RM je Einheit, 28 gegen 28 Tage.
  |Δ| < 1 % gilt als «unverändert» und löst den Hinweis `strength_plateau`
  aus (`insightEngine.ts:454`, `cockpit.ts:131`).
- **Befund:** Die 1-%-Grenze hat keine Quelle und liegt unter der
  Tagesschwankung eines e1RM. «up/down» ab 1 % widerspricht dem Geist von
  Regel 7. Jetzt im Register als vorläufig geführt. Vorschlag V2.

### K6 Klimmzug mit Zusatzlast (B)
- Epley auf Körpermasse + Zusatzlast (`testCatalogAdditions.ts:333`), 1–5
  Wdh. Eine Übertragung, nicht untersucht.

---

## 3. Ausdauer

### E1 Cooper — `vo2max_ml_kg_min` (A)
- **Rechnung:** (d − 504,9)/44,73.
- **Quelle:** Cooper KH (1968) JAMA 203(3):201–204, PMID 5694044.
  Stichprobe: Männer der US-Luftwaffe. r = 0,90 ist aus der Literatur
  bekannt; das Abstract ist in PubMed nicht verfügbar.
- **Neu:** unter 505 m kein Wert.
- **Einschränkung:** Für Frauen und Jugendliche wurde die Gleichung nicht
  aufgestellt. Ein Hinweis darauf fehlt in der Oberfläche (V5).

### E2 20-m-Shuttle-Run — `vo2max_ml_kg_min` (A, korrigiert)
- **Rechnung:** v = 8 + 0,5·Stufe (km/h); VO2max = 31,025 + 3,238·v
  − 3,248·A + 0,1536·v·A, mit A = Alter, ab 18 konstant 18.
- **Quelle:** Léger LA, Mercier D, Gadoury C, Lambert J (1988) J Sports Sci
  6(2):93–101, PMID 3184250, DOI 10.1080/02640418808729800.
- **Unsicherheit:** r = 0,71 bei 188 Kindern und Jugendlichen (8–19 J.),
  r = 0,90 bei 77 Erwachsenen (18–50 J.). Test-Retest 0,89 bzw. 0,95.
- **Halbe Stufen:** linear interpoliert (Festlegung, B). Andere
  Tonbandfassungen (z. B. Stufe 1 = 8,0 km/h) ergeben ab Stufe 2 dieselbe
  Geschwindigkeit.

### E3 Rudern, Pace und Watt (A)
- Watt = 2,80/(s/m)³. Herstellerdefinition von Concept2, gilt nur für
  Concept2-Geräte.

### E4 FTP = 0,95 × 20 min (B)
- **Quelle der Formel:** Allen & Coggan (Buch).
- **Prüfung:** Borszcz FK et al. (2018) Int J Sports Med 39(10):737–742,
  PMID 29801189, DOI 10.1055/s-0044-101546. Im Mittel kein Unterschied zur
  individuellen anaeroben Schwelle (Bias −1 bis −5 W), aber
  Übereinstimmungsgrenzen bis etwa ±60 W. Für den Einzelnen sind die Werte
  damit nicht austauschbar.
- Register ergänzt.

### E5 Laktat 4 mmol/l (A, feste Schwelle)
- **Rechnung:** lineare Interpolation, keine Extrapolation
  (`powerAtLactateThreshold`). Test: 275 W.
- **Quelle:** Heck H, Mader A, Hess G et al. (1985) Int J Sports Med
  6(3):117–130, PMID 4030186, DOI 10.1055/s-2008-1025824.
- **Befund (niedrig):** Die Punkte werden nach Laktat sortiert, nicht nach
  Stufe. Bei nicht monotonem Verlauf (Abfall zu Beginn) kann das die falschen
  Nachbarn wählen (V6).

### E6 Critical Swim Speed (A)
- (T400 − T200)/2 je 100 m. Wakayoshi et al. (1993) Int J Sports Med
  14(7):368–372, PMID 8244602.

### E7 VDOT, Riegel (A)
- **VDOT:** Daniels & Gilbert (1979, Buch). VO2 = −4,60 + 0,182258·v
  + 0,000104·v²; Anteil = 0,8 + 0,1894393·e^(−0,012778·t)
  + 0,2989558·e^(−0,1932605·t). Die Konstanten stimmen. Test: 5 km in 20:00
  ergibt 49,81 (Daniels-Tabelle ≈ 50).
- **Riegel:** Riegel (1981, American Scientist), t2 = t1·(d2/d1)^1,06.
  Test: 2502 s.
- **Einschränkung:** Hochgerechnet aus einem 5-km-Rennen unterschätzt Riegel
  die Marathonzeit erfahrungsgemäss, wenn wenig Umfang dahintersteht. Die App
  zeigt deshalb eine Spanne aus beiden Verfahren und keine
  Wahrscheinlichkeit. Das ist richtig so.

### E8 Fitness/Ermüdung/Form (B)
- **Rechnung:** EWMA mit 1/42 und 1/7, Form = Differenz, beide Gewichte 1.
- **Bewertung:** Das ist das Banister-Modell (1975) vereinfacht. Die feste
  Parametrisierung ist die Praxisform (Performance-Manager), kein angepasstes
  Modell. Hellard P et al. (2006) J Sports Sci 24(5):509–520,
  PMID 16608765, DOI 10.1080/02640410500244697, fanden selbst für angepasste
  Parameter sehr weite Vertrauensbereiche (τ_a 17–59 Tage).
- **Wortgrenzen** −25/−10/+5/+15: C.

### E9 Taper-Projektion (B)
- **Rechnung:** 14 Tage, 55 % der mittleren Last.
- **Quelle:** Bosquet L et al. (2007) Med Sci Sports Exerc
  39(8):1358–1365, PMID 17762369, DOI 10.1249/mss.0b013e31806010e0:
  2 Wochen, Umfang −41 bis −60 %, Intensität halten.
- **Vereinfachung:** Last statt Umfang, Stufe statt exponentiellem Abfall.

### E10 Wochenumfang-Sprung (B)
- **Regel:** mehr als 30 % über dem Vier-Wochen-Schnitt, ab 30 km.
- **Quelle:** Nielsen RØ et al. (2014) J Orthop Sports Phys Ther
  44(10):739–747, PMID 25155475, DOI 10.2519/jospt.2014.5164. Anfänger,
  mehr als 30 % in 2 Wochen, HR 1,59 (0,96–2,66), explorativ.
- Die «10-%-Regel» ist nicht belegt (Buist et al. 2008, Am J Sports Med
  36(1):33–39, PMID 17940147).
- **Tests:** Grenze genau 30 %.

### E11 Belastung aus Puls und Ohne-Puls-Faktoren (C)
- **Rechnung:** Stunden · Pulsanteil² · 100; ohne Puls Faktoren 0,55–0,8.
- **Bewertung:** an TRIMP angelehnt, Form und Faktoren gesetzt. Fehlt der
  Ruhepuls, wird 50 angenommen; das ist in der Oberfläche sichtbar. Im
  Register als vorläufig geführt.

### E12 Schwellenpuls, Zonen, Maximalpuls (C / B / C)
- **Schwellenpuls:** Durchschnittspuls des stärksten Laufs über
  9,5–21,5 km; unter 15 km mal 0,98. C.
- **Zonen:** 85/90/95/100 % des Schwellenpulses. Entspricht der
  Lauf-Zonierung nach Friel (Buch, B, nicht gegengelesen).
- **Maximalpuls:** höchstens 215, bestätigt durch einen zweiten Lauf bis auf
  3 Schläge. C.
- `TRAINING_ZONES` in `src/lib/metrics/endurance.ts`
  (0,81/0,89/0,96/1,02): ohne Quelle und nirgends verwendet (C, V7:
  entfernen).

### E13 Lockeres Tempo 62–70 % VDOT (B)
- Daniels’ E-Bereich (Buch) liegt nach verbreiteter Angabe bei 59–74 %
  VO2max; die App nimmt einen engeren Ausschnitt. Nicht gegengelesen.

### E14 Regeln nach Einheitennamen, Tempo bei gleichem Puls (C)
- Wortlisten, 6-Schläge-Band, 12 Hm/km, ±25 % vom Median: alles
  Festlegungen, im Register als vorläufig geführt. Wetter und Tagesform sind
  nicht herausgerechnet.

### E15 Herzfrequenzdrift (B)
- (2. Hälfte − 1. Hälfte)/1. Hälfte · 100. Eine Definition; aussagekräftig
  nur bei gleichem Tempo, was so in der Anleitung steht.

### E16 Ermüdungsresistenz, Wettkampfsimulation (B / C / A)
- Quotient ermüdet/frisch: B.
- Untergrenze 3 Prozentpunkte: C, als vorläufig geführt.
- Veränderung gegen die eigene Streuung (1,96·√2) wie in `change.ts`: A.

---

## 4. Athletik und Diagnostik

### D1 Sayers — `peak_power_w` (A; Spanne C)
- **Rechnung:** 60,7·h(cm) + 45,3·m(kg) − 2055.
- **Quelle:** Sayers SP et al. (1999) Med Sci Sports Exerc 31(4):572–577,
  PMID 10211854, DOI 10.1097/00005768-199904000-00013. Aus SJ-Daten
  aufgestellt, SEE 355 W; mit CMJ-Höhen um 2,7 % zu hoch.
- **Spanne 15–90 cm:** Plausibilitätsgrenze der App (C).
- **Tests:** 40 cm/80 kg = 3997 W, Ränder.

### D2 SJFT-Index (A, nicht gegengelesen)
- (HF Ende + HF 1 min)/Würfe (Sterkowicz). Nicht in PubMed geprüft.

### D3 Ermüdungsindex (B)
- (bester − schlechtester)/bester · 100. Wann ein Wert «auffällig» ist, hat
  keine Quelle (als vorläufig geführt). Tests: Grenzfälle.

### D4 Seitenunterschied (A/B)
- |L − R| / stärkere Seite · 100 (`testCatalogLibrary.ts:114, 778`). Die
  übliche Formel für unilaterale Tests. Das Produkt setzt keine Schwelle
  «auffällig» (gut).
- **Befund (niedrig):** Sind beide Seiten 0, ergibt sich 0 %. Richtig wäre
  «kein Wert» (V8).

### D5 Vorläufige Werte 0–100 (C)
- Griff-, Kampfausdauer-, Laufökonomie-, Rad-Schwellen- und
  Schwimmtechnik-Wert: Skalierungen ohne Referenzkollektiv. Im Register und
  in der Oberfläche als vorläufig markiert.

### D6 Einordnung «schwach … Elite» (B)
- **Rechnung:** Perzentilgrenzen 15,9/50/84,1/97,7 (ganze SD-Abstände) bei
  angenommener Normalverteilung aus Mittelwert ± SD. Die Annahme ist in
  `rating.ts` benannt; die Grenzen sind eine Konvention.
- **Referenzwerte:** Die 68 Einträge tragen Quelle, n, Kohorte und Güte A–D.
  Ein Volltextabgleich jedes Werts gehörte nicht zu diesem Paket (V9).

### D7 Sprint, RSI, Reaktionszeit
- Geschwindigkeit = Strecke/Zeit (A). Der RSI wird eingegeben, nicht
  gerechnet.

---

## 5. Übergreifende Steuerung

### U1 Messfehler und «besser/schlechter» (A)
- **Rechnung:** SD der prozentualen Differenzen / √2. Nachweisbar ist eine
  Änderung über 1,96·√2·TE. `src/domain/change.ts`.
- **Quelle:** Hopkins WG (2000) Sports Med 30(1):1–15, PMID 10907753.
- **Abweichung von Hopkins (benannt):** Geschätzt wird aus dem Verlauf statt
  aus Wiederholungsmessungen; der Wert fällt deshalb eher zu gross aus. Die
  Mindestzahl von 4 Messungen ist C.
- **Folge, hier erstmals ausgewiesen:** Die zu bewertende Änderung geht
  selbst in die Streuung ein. Bei k Differenzen, von denen nur eine (D) von 0
  abweicht, ergibt sich als Schwelle 1,96·D/√k. Mit genau vier Messungen
  (k = 3) kann ein einzelner Sprung deshalb **nie** als nachweisbar gelten,
  auch bei sonst völlig stabilen Werten. Ab fünf Messungen geht es. Das ist
  vorsichtig und im Sinn von Regel 7, aber für Nutzer nicht offensichtlich
  (Vorschlag V10).
- **Tests:** TE 2,33 % (`sportwissenschaft.spec.ts`); TE 2,02 % und
  Schwelle 5,6 % (`flags-emphasis.spec.ts`), beide von Hand gerechnet.

### U1a Markierungen und Analyse (A, korrigiert)
- **Vorher:** feste 5 % gegenüber der Vormessung (C, ohne Quelle, Verstoss
  gegen Regel 7).
- **Jetzt:** `flagsFor`, `largestRegression` und die Färbung in
  `AnalysisScreen` folgen `changeReport` bzw. `typicalErrorPercent × DETECTION_FACTOR`
  (`changeBeyondError` wurde nach der Zusammenführung als ungenutzt entfernt, R11.13).
- **Eingaben:** alle Messungen desselben Tests, richtungsbereinigt.
- **Grenzfälle:** weniger als 4 Messungen oder Vormessung 0 ergeben keine
  Bewertung. Die Bestleistung bleibt als Tatsache stehen.
- **Effizienzgewinn** (mehr Leistung bei niedrigerem RPE): nur noch, wenn
  die Leistungsänderung über der Streuung liegt.
- **Tests:** `flags-emphasis.spec.ts`, Block «Markierungen» und «Grösste
  Verschlechterung».

### U1b Trendlinie (C, Befund mittel — nicht behoben)
- **Rechnung:** `testTrend` (`src/domain/analytics.ts:38,91`) nennt
  «verbessert/verschlechtert», sobald die Regressionssteigung ±0,5 % je
  30 Tage übersteigt (ab 3 Messungen).
- **Befund:** Die Schwelle ist ohne Quelle und ohne Bezug zur Streuung.
  Angezeigt werden zwar Punktzahl und r², aber das Wort steht trotzdem da.
  Das ist der gleiche Regel-7-Konflikt wie bei U1a, nur für Trends.
  Vorschlag V11.

### U2 Formvorhersage (B, Fehler mittel — nicht behoben)
- **Rechnung:** Gerade durch die Messungen, Band ±1,96·TE
  (`formProjection.ts`).
- **Befund:** Das Band enthält nur den Messfehler, nicht die Unsicherheit
  der Geraden. Das Vorhersageintervall einer Regression wächst mit dem
  Abstand und bei kleinem n. Bei drei Messungen ist «erreicht das Ziel»
  damit zu sicher. Vorschlag V1.

### U3 Last: sRPE, Monotonie, Strain, A:C (A / A / A / A ohne Korridor)
- **Session-Last** = Dauer × RPE: Foster C et al. (2001) J Strength Cond Res
  15(1):109–115, PMID 11708692.
- **Monotonie** = Mittel/SD, **Strain** = Last × Monotonie: Foster C (1998)
  Med Sci Sports Exerc 30(7):1164–1168, PMID 9662690,
  DOI 10.1097/00005768-199807000-00023. Die App teilt die SD durch n; die
  Quelle lässt das offen. Test: 1,37 / 2672.
- **A:C-Quotient:** nur beschreibend, ohne Ampel. Das ist richtig nach
  Impellizzeri FM et al. (2020) Int J Sports Physiol Perform 15(6):907–913,
  PMID 32502973, DOI 10.1123/ijspp.2019-0864, und Lolli L et al. (2019)
  Br J Sports Med 53(15):921–922, PMID 29101104,
  DOI 10.1136/bjsports-2017-098110.
- **Befund (niedrig):** Das Tagebuch rechnet den A:C gekoppelt
  (`diary.ts:105`), die Läufe entkoppelt (`runMetrics.ts:268`). Es gibt
  also zwei Zahlen gleichen Namens.
- **Lastsprung** über 30 % gegenüber vier Wochen (`load.ts`): C, als
  vorläufig geführt.

### U4 Bereitschaft (C, ausdrücklich)
- **Rechnung:** Selbstauskunft gleich gewichtet (`readiness.ts`). Der
  Tageskontext wird gegen Median ± MAD·1,4826 über 28 Tage gelesen, |z| > 1
  (`readinessContext.ts`).
- **Bewertung:** Der robuste Massstab ist Statistik-Standard; Schwelle und
  Fenster sind gesetzt.
- **Literatur:** Die HRV-Steuerung arbeitet mit ln RMSSD und einem
  7-Tage-Mittel (Plews DJ et al. 2012, Eur J Appl Physiol
  112(11):3729–3741, PMID 22367011, DOI 10.1007/s00421-012-2354-4; Plews et
  al. 2013, Sports Med 43(9):773–781, PMID 23852425). Vorschlag V3.
- **Kommentar:** «mittlere absolute Abweichung» meint den Median der
  Abweichungen.

### U5 HRV-Messung (A / C)
- RMSSD nach Task Force 1996, ausgewertet ab 60 s. Esco MR, Flatt AA (2014)
  J Sports Sci Med 13(3):535–541, PMID 25177179: 60 s genügen für
  ln RMSSD (A).
- Artefaktgrenzen 300–2000 ms, 20 %, 5 %: C, als vorläufig geführt.

### U6 Ernährung (A / B / C)
- **Grundumsatz:** Mifflin-St Jeor (Mifflin et al. 1990, Am J Clin Nutr
  51(2):241–247, PMID 2305711): A. 7700 kcal/kg ist eine statische Näherung
  (B). PAL-Stufen: B.
- **Kohlenhydrate:** 3–5/5–7/6–10/8–12 g/kg, in der Einheit 30–60 bzw.
  60–90 g/h (Vermerk 23.12.2026: «60–90» ist überholt; über 2,5–3 h nur «bis
  90», keine publizierte Untergrenze). Thomas DT et al. (2016) Med Sci Sports Exerc 48(3):543–568,
  PMID 26891166; Jeukendrup (2014) Sports Med 44 Suppl 1:S25–S33,
  PMID 24791914: A.
- **Protein:** 1,6–2,2 g/kg. Morton RW et al. (2018) Br J Sports Med
  52(6):376–384, PMID 28698222: A.
- **Schweissrate:** Sawka MN et al. (2007) Med Sci Sports Exerc
  39(2):377–390, PMID 17277604: A. Belastungsstufe aus Minuten: C.

### U7 Interferenz Kraft/Ausdauer, Einsteiger, Pausen, Plateaus, Steigerung, Daten
- **Interferenz:** Planregel 6 (Schlüsseleinheiten nicht an Folgetagen) ist
  eine Produktregel. Belegt ist, dass Laufen die Kraftentwicklung stärker
  dämpft als Radfahren, ebenso mehr Häufigkeit und Dauer der Ausdauer
  (Wilson JM et al. 2012, J Strength Cond Res 26(8):2293–2307,
  PMID 22002517, DOI 10.1519/JSC.0b013e31823a3e2d). Den Abstand der
  Einheiten selbst untersucht die Arbeit nicht (B).
- **Einsteiger/Fortgeschrittene:** Das Regelregister kennt
  `minimumTrainingAgeYears`; die Bibliothek nennt «Einsteiger» oder
  «Fortgeschritten» nur im Titel. Eine Dosisanpassung nach Trainingsalter
  gibt es nicht (Lücke, V4).
- **Pausen/Wiedereinstieg:** Es gibt keine Regel. Belegt ist (Spiering BA
  et al. 2021, J Strength Cond Res 35(5):1449–1458, PMID 33629972,
  DOI 10.1519/JSC.0000000000003964):
  - Ausdauer bleibt bis 15 Wochen erhalten bei 2 Einheiten pro Woche oder
    einem um 33–66 % reduzierten Umfang.
  - Kraft bleibt bis 32 Wochen erhalten mit 1 Einheit und 1 Satz, wenn die
    Intensität bleibt.
  
  Vorschlag V4.
- **Plateaus:** nur K5 (C).
- **Übermässige Steigerung:** E10 (B) und Lastsprung (C). Die adaptive
  Steigerung um ±10/20/30 % bleibt in den Regelgrenzen und ist bei Schmerz
  gesperrt (`adaptation.ts`). Als Produktregel ist das C und korrekt
  deklariert.
- **Fehlende/widersprüchliche Daten:** durchgängig gut gelöst.
  - Fehlende Tage gelten als «nicht erfasst», nicht als null (`load.ts`,
    `fueling.ts`).
  - Vor jeder Aussage gelten Mindestmengen (`metricContract`).
  - Neu: Der Shuttle-Run liefert ohne Alter nichts statt einer Annahme, und
    die Markierungen bewerten ohne bekannte Streuung nicht.

---

## 6. Regel 11 — Trainingsregeln

**Regelregister (`src/data/trainingRules.ts`, 5 Regeln): eingehalten.**
- Jede Regel trägt Quelle (DOI), Evidenzstärke, Spezifität, Grenzen und den
  Prüfstatus `unreviewed`.
- `ruleUsable` lässt ungeprüfte Regeln nur in `preview` zu.
- `validateRegistry` erzwingt Quelle und Grenzen.
- Helgerud 2007 (PMID 17414804) stützt 4 × 4 min bei 90–95 % HFmax.

**Programm-Seed (`src/data/library/programIndex.json`, 37 Methodenregeln,
16 Pläne): Konflikt mit Regel 11.**
- Alle Regeln sind `DRAFT_UNREVIEWED`. Die Oberfläche zeigt das Banner
  «Ungeprüft» und markiert Regeln ohne Quelle im Plandetail als «ohne
  Quelle».
- **18 Regeln haben keine Studienquelle** (`evidence_refs` leer): MR_H1–H4,
  MR_TS5 (Deload), TS9, TS11, TS13–TS16, TS25–TS29, MR_K3, MR_K8.
- **Jeder der 16 Pläne enthält mindestens eine davon.** MR_TS28 (Rumpf)
  steckt in allen.
- Das widerspricht Regel 11 («keine Trainingsregel ohne Quelle») auch hinter
  dem Vorschauschalter. Dazu ist der Vorschauschalter im Betrieb für alle an
  (Entscheidung C5).
- Nicht geändert: Die Folge wäre, alle Pläne auszublenden, und das ist eine
  Betreiberentscheidung (siehe E2).

Belegte Kandidaten für eine Nachprüfung (gefunden, nicht eingetragen):

| Regel | Kandidat |
|---|---|
| MR_TS13 Drop Sets | Sødal LK et al. (2023) Sports Med Open 9:66, PMID 37523092, DOI 10.1186/s40798-023-00620-5 (Meta-Analyse, kein Unterschied zu normalen Sätzen) |
| MR_TS13–15 Drop, Rest-Pause, Supersätze | Krzysztofik M et al. (2019) Int J Environ Res Public Health 16(24):4897, PMID 31817252, DOI 10.3390/ijerph16244897 (systematische Übersicht; «keine spezifischen Dosierungsempfehlungen möglich») |
| MR_TS25 Priming | Seitz LB, Haff GG (2016) Sports Med 46(2):231–240, PMID 26508319, DOI 10.1007/s40279-015-0415-7 |
| MR_TS26 Erhaltungsdosis | Spiering et al. (2021), siehe oben |
| MR_K8, MR_H2 Concurrent | Wilson et al. (2012), siehe oben; im Register: Huiberts 2024, Held 2026 |
| MR_TS29 Erholung | Dupuy O et al. (2018) Front Physiol 9:403, PMID 29755363, DOI 10.3389/fphys.2018.00403 |
| MR_TS5 Deload | keine belastbare Quelle für feste Prozentsätze gefunden; das steht so auch in der Regel selbst |

**Neu behoben:** `live` zeigt nur Pläne, deren Regeln geprüft sind und eine
Quelle tragen (`libraryPlanUsable`), auch über den Direktlink.

---

## 7. Vorschläge (nicht gebaut)

- **V1** Formvorhersage: als Band das Vorhersageintervall der Regression
  (t-Quantil, √(1 + 1/n + (x−x̄)²/Sxx)), kombiniert mit dem Messfehler.
  «erreicht/verfehlt» erst danach. Ändert sichtbare Aussagen, braucht also
  eine Abnahme.
- **V2** Blockvergleich gegen die eigene e1RM-Streuung (wie `change.ts`)
  statt gegen 1 %.
- **V3** HRV-Bandbreite auf ln RMSSD und 7-Tage-Mittel umstellen (Plews
  2012/2013).
- **V4** Wiedereinstieg nach Pause und Trainingsalter: die belegte
  Erhaltungsdosis (Spiering 2021) als ungeprüfte Regel ins Register.
- **V5** Bei Cooper und Shuttle-Run angeben, für welche Gruppe die
  Gleichung aufgestellt wurde.
- **V6** Laktatschwelle nach Stufenreihenfolge statt nach Laktat sortieren.
- **V7** `TRAINING_ZONES` (unbelegt, unbenutzt) entfernen. — erledigt (Schwellenvorschlag 244).
- **V8** Seitenunterschied bei 0/0 ohne Wert; `estimateOneRepMax` gibt
  `null` statt 0 zurück.
- **V9** Volltextabgleich der 68 Referenzwerte (Mittelwert, SD, n je
  Quelle).
- **V10** Bei 4 Messungen sagen, dass ein einzelner Sprung erst ab der
  fünften Messung nachweisbar werden kann. Alternativ die zu bewertende
  Differenz aus der Streuungsschätzung herauslassen (Leave-one-out). Das ist
  weniger vorsichtig und braucht deshalb eine fachliche Entscheidung.
- **V11** Trendwort «verbessert/verschlechtert» nur, wenn der
  Vertrauensbereich der Steigung (oder die Änderung über die Spanne) die
  eigene Streuung übersteigt; sonst «kein belegter Trend».

## 8. Offene fachliche Entscheidungen

- **E1** Bestehende Shuttle-Run-Ergebnisse tragen die alte, zu niedrige
  VO2max. Sie aus den gespeicherten Rohwerten (Stufe, Alter zum
  Messzeitpunkt) neu zu rechnen, wäre verlustfrei. Es ändert aber
  gespeicherte Nutzerdaten und braucht eine Migration, also eine Freigabe
  des Betreibers. Dasselbe gilt für die fälschlich gespeicherten
  `sinclair_points` an Kniebeuge, Bankdrücken und Kreuzheben.
- **E2** 18 Methodenregeln ohne Quelle stecken in allen 16 Plänen. Möglich
  sind: Quellen nachtragen und prüfen lassen, die betroffenen Positionen
  entfernen, oder die Pläne bis dahin ausblenden.
- **E3** Fachliche Prüfung (Name, Datum) der 5 Registerregeln und der 37
  Methodenregeln durch eine fachkundige Person. Das ist die Voraussetzung
  für `live`.
- **E4** Sinclair-Koeffizienten 2025–2028 bei der IWF klären.
- **E5** Trendwort (V11) und Leave-one-out (V10): Beides ändert, wann die
  App «besser/schlechter» sagt.

## 9. Prüffälle

- `tests/sportwissenschaft.spec.ts`: 24 Fälle, alle grün. Die
  Erwartungswerte sind von Hand aus den Originalgleichungen gerechnet; der
  Rechenweg steht im Kommentar.
- `tests/flags-emphasis.spec.ts`: 4 neue Regel-7-Fälle. Dazu 7 Fälle von
  Zwei-Punkt-Reihen auf Messreihen umgestellt, weil zwei Messungen nach
  Regel 7 kein Urteil tragen. Kein Fall entfernt; die alten Zwei-Punkt-Fälle
  prüfen jetzt ausdrücklich, dass **keine** Bewertung erscheint.
- Gegen den Produktionsbau grün:
  - Paket 1: `training`, `library`, `change`, `durability`, `stages`,
    `referenceGaps`, `planLibrary`, `planHub` (78 Fälle).
  - Paket 2: `flags-emphasis`, `change`, `analysis-history-profile`,
    `analytics`, `insights` (71 Fälle).
- Logikanteile ebenfalls grün: `disciplines`, `derive`, `runMetrics`,
  `rating`, `classification`, `validation`, `fuelRules`, `trainingEngine`.

## Nachtrag bei der Integration (Koordinator)

Diese Prüfung lief versehentlich auf dem Ausgangsstand `fcb5f5c`, also vor dem Umbau R0–R10. Beim
Zusammenführen in `kydon-redesign` (Merge `9f6d494`) habe ich jeden Befund am aktuellen Code nachgeprüft:

- **Regel 7, Analysetabellen (`AnalysisScreen.tsx`):** Im aktuellen Stand erfüllt. Die Tabellen färben nur,
  wenn die Veränderung über `typicalErrorPercent × DETECTION_FACTOR` liegt; ohne bekannten Messfehler steht
  dort «keine Aussage». Den Konflikt habe ich zugunsten des aktuellen Codes gelöst; die
  `changeBeyondError`-Variante wurde dort nicht übernommen (in R11.13 als toter Code entfernt).
- **Regel 7, `flags.ts` (feste 5 %):** Im aktuellen Stand war die Regel noch verletzt. Die Korrektur aus
  diesem Paket ist übernommen.
- **Trendwort «verbessert/verschlechtert» (`analytics.ts`):** Im aktuellen Stand schon erfüllt. `trendFor`
  urteilt über `judgeChange` gegen den eigenen Messfehler, `unclear` heißt: kein Urteil. Der Punkt ist
  **erledigt** und nicht mehr offen.
- **e1RM (`training.ts`):** Die Grenze von 10 Wiederholungen ist übernommen und mit den Sätzen auf Zeit oder
  Strecke aus Schema 45 vereinbar gemacht. `setEffort` behandelt `reps = null` als 0, und `hasLoad` schließt
  solche Sätze vom Bestwert aus.
- **Regel 11, Bibliothekspläne (`ProgramDetailScreen.tsx`):** übernommen, zusammen mit den aktuellen
  Bild-Importen.

Zeilenangaben in den Abschnitten oben beziehen sich auf `fcb5f5c`.
