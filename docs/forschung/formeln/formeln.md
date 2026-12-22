# Formelregistratur gegen die Originalquellen

KI-Lesung in zwei getrennten Durchgängen mit abschließendem Urteil. Freigegeben oder eingebaut ist damit nichts; der Code wurde nicht geändert. «Abstract» oder «sekundär» heißt: der Volltext wurde nicht gelesen.

Fertig: 25 von 51.

| Nr. | Formel | Urteil | Dringlichkeit |
|---|---|---|---|
| 0 | `one_rm_kg` | nicht am Original prüfbar | niedrig |
| 1 | `vo2max_ml_kg_min` | stimmt mit Auflage | niedrig |
| 2 | `peak_power_w` | Abweichung | mittel |
| 3 | `sjft_index` | stimmt | niedrig |
| 4 | `ftp_watt` | stimmt mit Auflage | niedrig |
| 5 | `grip_score` | Festlegung der App | niedrig |
| 6 | `fight_endurance_score` | Festlegung der App | mittel |
| 7 | `run_economy_score` | Festlegung der App | mittel |
| 8 | `bike_threshold_score` | Festlegung der App | mittel |
| 9 | `swim_technique_score` | Festlegung der App | mittel |
| 10 | `fatigue_index_percent` | Abweichung | hoch |
| 11 | `load_spike` | Festlegung der App | niedrig |
| 12 | `durability_retention_pct` | Festlegung der App | niedrig |
| 26 | `sinclair_points` | Abweichung | mittel |
| 27 | `avg_power_w` | stimmt mit Auflage | niedrig |
| 28 | `typical_error_percent` | Festlegung der App | niedrig |
| 29 | `load_monotony` | stimmt mit Auflage | mittel |
| 30 | `acute_chronic_ratio` | Abweichung | hoch |
| 31 | `run_volume_jump` | stimmt mit Auflage | niedrig |
| 32 | `run_taper_projection` | stimmt mit Auflage | niedrig |
| 33 | `lactate_threshold_4mmol` | nicht am Original prüfbar | niedrig |
| 34 | `readiness_band` | Festlegung der App | mittel |
| 35 | `e1rm_block_compare` | Festlegung der App | hoch |
| 36 | `hrv_artifact_rule` | Festlegung der App | mittel |
| 37 | `critical_speed_m_s` | Abweichung | hoch |

## 0 one_rm_kg

- **code:** src/lib/metrics/strength.ts:33 · src/lib/metrics/derive.ts:80 · src/domain/training.ts:57 · src/data/testCatalog.ts:260 · src/domain/validation.ts:31
- **register gleich code:** nein
- **gleichung in quelle:** 1RM = w · (1 + r/30) (Epley, nur sekundär)
- **koeffizienten stimmen:** ja
- **einheiten:** quelle: kg; app: kg; stimmt: ja
- **gueltigkeitsbereich:** quelle: Reynolds: Grenze 10 Wdh, belegt für Bein- und Brustpresse; app: Testeingabe 1–10 Wdh (overhead_press_1rm ebenso; clean_1rm und Sinclair-Tests 1–3); angewendet auf Kniebeuge, Kreuzheben, Überkopfdrücken, Umsetzen u. a. Im Log zählt Wdh+RIR ≤ 10; stimmt: nein
- **rundung:** quelle: keine Angabe; app: Metriken werden in src/lib/metrics/derive.ts auf 3 Nachkommastellen gerundet (put); relative_strength_bw aus ungerundetem 1RM; befund: unkritisch
- **rechenprobe:** eingabe: 100 kg × 5; 100 kg × 10; 100 kg × 1; erwartet nach quelle: 116,667; 133,333; (Formel: 103,33, Festlegung: 100); code ergibt: 116,667; 133,333; 100; gleich: ja
- **zitat richtig:** Epley 1985 nicht am Original prüfbar; Reynolds 2006, 20(3):584–592 bestätigt
- **zusatzaussagen im register:** aussage: Streuung wächst mit der Wiederholungszahl; höchstens zehn bei linearen Gleichungen; befund: belegt; fundstelle: Reynolds, Abstract · aussage: Testeingabe höchstens zehn; Log: Wdh+RIR über zehn zählt nicht; befund: belegt; fundstelle: testCatalog.ts:260, training.ts:40-55 · aussage: (nicht im Register) r = 1 gibt die Last selbst; im Log wird RIR zu den Wdh addiert; befund: nicht pruefbar; fundstelle: Festlegungen der App: strength.ts:39, training.ts:50-61
- **urteil:** nicht am Original prüfbar
- **vorschlag:** Behalten. Registertext ergänzen: 1 Wiederholung = Last selbst, im Trainingslog zählen Wiederholungen plus RIR. Geltung ehrlich nennen: die Zehnergrenze ist nur an Brust- und Beinpresse gezeigt. Kommentar «gut belegt» in src/lib/metrics/strength.ts abschwächen.
- **dringlichkeit:** niedrig
- **dringlichkeit grund:** Rechnung entspricht der überall gleich zitierten Formel; Schätzwert ist als Schätzung bekannt
- **Quelle:** Epley B 1985: [Poundage chart, in: Boyd Epley Workout](https://www.topendsports.com/testing/calculators/1repmax.htm) (S. 86 (nur über Drittzitat); gelesen: sekundaer). Dort: 1RM = Last × (1 + Wdh/30)
- **Quelle:** Genç S, Günay AR, Günay E 2025: [The effects of resistance based post-activation performance enhancement on reaction time and change of direction in basketball players](https://doi.org/10.1371/journal.pone.0320437) (Methods, One repetition maximum test; gelesen: sekundaer). Dort: 1RM = Last × Wdh × 0,0333 + Last
- **Quelle:** Reynolds JM, Gordon TJ, Robergs RA 2006: [Prediction of one repetition maximum strength from multiple repetition maximum testing and anthropometry](https://doi.org/10.1519/R-15304.1) (Abstract; gelesen: abstract). Dort: ≤ 10 Wdh
- **Quelle:** Nuzzo JL, Pinto MD, Nosaka K, Steele J 2023: [Maximal Number of Repetitions at Percentages of the One Repetition Maximum: A Meta-Regression and Moderator Analysis of Sex, Age, Training Status, and Exercise](https://doi.org/10.1007/s40279-023-01937-7) (Abstract; gelesen: abstract). Dort: keine Zahl übernommen
- **Endurteil:** Beide Lesungen stützen sich auf dieselben Zweitzitate. Das belegt die Verbreitung der Formel, nicht das Original. Zweitlesung: gleich

## 1 vo2max_ml_kg_min

- **code:** src/lib/metrics/endurance.ts:18 · src/lib/metrics/endurance.ts:37 · src/lib/metrics/endurance.ts:67 · src/data/testCatalog.ts:168
- **register gleich code:** ja
- **gleichung in quelle:** Cooper: VO2max = (d − 504,9)/44,73 (sekundär). Léger: Y = 31,025 + 3,238·X − 3,248·A + 0,1536·A·X, X = 8 + 0,5·Stufe
- **koeffizienten stimmen:** ja
- **einheiten:** quelle: ml/kg/min; m; km/h; Jahre; app: gleich; stimmt: ja
- **gueltigkeitsbereich:** quelle: Cooper: Männer US Air Force. Léger: 8–19 J., Erwachsene 18–50 J.; app: Cooper: alle Geschlechter und Alter, 500–6000 m. Léger: ab 8 Jahren ohne Obergrenze, halbe Stufen linear; Feld shuttle wird nicht verrechnet; stimmt: nein
- **rundung:** quelle: keine Angabe; app: Metriken werden in src/lib/metrics/derive.ts auf 3 Nachkommastellen gerundet (put); befund: unkritisch
- **rechenprobe:** eingabe: Cooper 2800 m; 500 m; 6000 m. Léger Stufe 1 mit 8 J.; Stufe 10 mit 30 J.; erwartet nach quelle: 51,31; kein sinnvoller Wert; 122,9 (Extrapolation); 43,01; 50,60; code ergibt: 51,310; null; 122,850; 43,009; 50,597; gleich: ja
- **zitat richtig:** Cooper JAMA 203(3):201–204 und Léger J Sports Sci 6(2):93–101 bestätigt
- **zusatzaussagen im register:** aussage: r = 0,71 (Kinder) bzw. 0,90 (Erwachsene); befund: belegt; fundstelle: Léger, Abstract · aussage: unter 505 m gibt es keinen Wert; befund: belegt; fundstelle: rechnerisch: Nullstelle 504,9 m (505 m ergibt 0,002) · aussage: Cooper gilt für 12-Minuten-Lauf auf ebener, vermessener Strecke; befund: nicht pruefbar; fundstelle: Volltext nicht frei
- **urteil:** stimmt mit Auflage
- **vorschlag:** Behalten. Im Register ergänzen: Cooper an 115 Männern der US Air Force; Léger Erwachsene 18–50 Jahre. Die Feldobergrenze 6000 m (src/data/testCatalog.ts:171) ergibt rund 123 ml/kg/min und taugt nicht als Plausibilitätsgrenze; für einen neuen Wert liegt hier keine Quelle vor.
- **dringlichkeit:** niedrig
- **dringlichkeit grund:** Rechnung richtig; die Stichproben sind im Register nicht vollständig genannt
- **Quelle:** Cooper KH 1968: [A means of assessing maximal oxygen intake. Correlation between field and treadmill testing](https://doi.org/10.1001/jama.1968.03140030033008) (Abstract (Datenbankeintrag); gelesen: abstract). Dort: r = 0,897
- **Quelle:** Jegatheesan SL, Kumbamoorthy SS, Sanjaykumar S, Rajkumar NCJ 2025: [Unlocking the connection: hematological status, dietary iron intake and endurance in Indian female athletes](https://doi.org/10.20463/pan.2025.0005) (Methods, Endurance assessment; gelesen: sekundaer). Dort: (d − 504,9)/44,73
- **Quelle:** Léger LA, Mercier D, Gadoury C, Lambert J 1988: [The multistage 20 metre shuttle run test for aerobic fitness](https://doi.org/10.1080/02640418808729800) (Abstract; gelesen: abstract). Dort: r = 0,71 (188 Kinder 8–19 J.); r = 0,90 (77 Erwachsene 18–50 J.)
- **Endurteil:** Rechenproben nachgerechnet: 2800 m 51,31; Stufe 10 mit 30 Jahren 50,60; Stufe 6 mit 12 Jahren 47,94. Zweitlesung: gleich

## 2 peak_power_w

- **code:** src/lib/metrics/index.ts:27-43 · src/lib/metrics/derive.ts:70-75 · src/data/testCatalogAdditions.ts:145-200 · src/data/testCatalogLibrary.ts:705-722
- **register gleich code:** ja
- **gleichung in quelle:** PP (W) = 60,7·Höhe(cm) + 45,3·Masse(kg) − 2055
- **koeffizienten stimmen:** ja
- **einheiten:** quelle: W; cm (Jump-and-Reach); kg; app: W; cm; kg; stimmt: ja
- **gueltigkeitsbereich:** quelle: College-Alter, m/w; SJ und CMJ auf Kraftmessplatte, Höhe gleichzeitig mit Jump-and-Reach; kein Anlauf beschrieben; app: alle Alter; CMJ und SJ (CMJ mit Händen in den Hüften), Reichhöhe «mit Anlaufschritt oder aus dem Stand», dazu Anlaufsprung mit 2–3 Schritten; 15–90 cm; stimmt: nein
- **rundung:** quelle: keine Angabe; app: Metriken werden in src/lib/metrics/derive.ts auf 3 Nachkommastellen gerundet (put); befund: unkritisch
- **rechenprobe:** eingabe: 40 cm/75 kg; 15 cm/40 kg; 14,9 cm; erwartet nach quelle: 3770,5; 667,5; (App: kein Wert); code ergibt: 3770,5; 667,5; null; gleich: ja
- **zitat richtig:** Med Sci Sports Exerc 31(4):572–577 bestätigt
- **zusatzaussagen im register:** aussage: an SJ-Daten aufgestellt, SEE 355 W, CMJ 2,7 % zu hoch; befund: belegt; fundstelle: Abstract (gilt für Jump-and-Reach-Höhe) · aussage: 15–90 cm ist App-Grenze; befund: belegt; fundstelle: Abstract nennt keine Spanne · aussage: Codekommentar: «für den Countermovement Jump ermittelte Gleichung»; befund: falsch; fundstelle: src/lib/metrics/index.ts:8-9; Abstract: aus SJ-Daten abgeleitet (derselbe Kommentar sagt es weiter unten richtig)
- **urteil:** Abweichung
- **vorschlag:** 1. src/lib/metrics/derive.ts:71 nur rechnen, wenn der Test peak_power_w in derivedMetrics führt; damit entfällt der Anlaufsprung. 2. Reichhöhe: Stand oder Anlaufschritt festlegen (Produktentscheid); mit Anlauf keinen Wattwert. 3. Register: Höhe in der Quelle per Jump-and-Reach gemessen, kein Anlauf. 4. Kommentar in src/lib/metrics/index.ts:8-9 berichtigen. Keine Ersatzgleichung einbauen (Canavan: 20 Frauen, nur Abstract).
- **dringlichkeit:** mittel
- **dringlichkeit grund:** Bei der Reichhöhe mit Anlaufschritt sieht der Nutzer einen Wattwert außerhalb des geprüften Protokolls, ohne Hinweis
- **Quelle:** Sayers SP, Harackiewicz DV, Harman EA, Frykman PN, Rosenstein MT 1999: [Cross-validation of three jump power equations](https://doi.org/10.1097/00005768-199904000-00013) (Abstract; gelesen: abstract). Dort: 60,7·h + 45,3·m − 2055
- **Quelle:** Canavan PK, Vescovi JD 2004: [Evaluation of power prediction equations: peak vertical jumping power in women](https://doi.org/10.1249/01.MSS.0000139802.96395.AC) (Abstract; gelesen: abstract). Dort: R = 0,92
- **Quelle:** Tessier JF, Basset FA, Simoneau M, Teasdale N 2013: [Lower-limb power cannot be estimated accurately from vertical jump tests](https://doi.org/10.2478/hukin-2013-0040) (Results, Minimal Difference; gelesen: teilweise). Dort: 821,7 W bzw. 689,3 W
- **Endurteil:** Beim Anlaufsprung wird der Wert berechnet und gespeichert, aber auf Eingabe- und Ergebnisseite nicht gezeigt (derivedMetrics leer). Er erscheint nur mittelbar: der Bericht führt die Formel als verwendet auf (src/features/report/ReportScreen.tsx:86-88). Sichtbar ist der Wert bei CMJ, SJ und Reichhöhe. Tessier 2013 rät ausdrücklich davon ab, die Schätzung zur Verlaufsbeobachtung Einzelner zu nutzen (Mindestdifferenz 689–822 W). Zweitlesung: gleich

## 3 sjft_index

- **code:** src/lib/metrics/index.ts:66 · src/data/testCatalogSportSpecific.ts:76 · src/data/testProcedureLibrary.ts:104,116
- **register gleich code:** ja
- **gleichung in quelle:** Index = (HF_final + HF_1min)/Würfe
- **koeffizienten stimmen:** ja
- **einheiten:** quelle: Schläge/min je Wurf; app: bpm/Wurf; stimmt: ja
- **gueltigkeitsbereich:** quelle: Judo, Standardprotokoll mit 3 m Abstand je Partner; app: Kurzanleitung ohne Abstand, die ausführliche Vorschrift nennt 3 m je Partner (6 m gesamt); Partner ähnlicher Größe steht beim Material; stimmt: ja
- **rundung:** quelle: Tabellenwerte auf 0,01; app: Metriken werden in src/lib/metrics/derive.ts auf 3 Nachkommastellen gerundet (put); befund: unkritisch
- **rechenprobe:** eingabe: Würfe gesamt 27, HF 170 und 140; Würfe 0; erwartet nach quelle: 11,48; nicht definiert; code ergibt: 11,481; null; gleich: ja
- **zitat richtig:** Register 'Sterkowicz' ohne Jahr; laut Metaanalyse 1995. Originalarbeit nicht beschafft
- **zusatzaussagen im register:** aussage: Kleinerer Wert ist besser; befund: belegt; fundstelle: Abschnitt 1 · aussage: nur mit 15/30/30 s und zwei Partnern vergleichbar; befund: belegt; fundstelle: Abschnitt 1 (Protokollbeschreibung)
- **urteil:** stimmt
- **vorschlag:** Behalten. Quelle im Register vervollständigen: Sterkowicz 1995 nach Sterkowicz-Przybycień et al. 2019. Der Ringer-Index (swft_index) nutzt dieselbe Funktion, hat aber keinen eigenen Registereintrag: ergänzen.
- **dringlichkeit:** niedrig
- **dringlichkeit grund:** Rechnung und Protokoll stimmen; nur die Quellenangabe ist dünn
- **Quelle:** Sterkowicz-Przybycień K, Fukuda DH, Franchini E 2019: [Meta-Analysis to Determine Normative Values for the Special Judo Fitness Test in Male Athletes: 20+ Years of Sport-Specific Data and the Lasting Legacy of Stanisław Sterkowicz](https://doi.org/10.3390/sports7080194) (Einleitung, Abschnitt 1, Gl. (1); gelesen: voll). Dort: Protokoll und Formel wie angegeben
- **Endurteil:** Die Erstlesung kannte nur die Kurzanleitung. src/data/testProcedureLibrary.ts:104 und :116 nennen 3 m je Partner und 6 m gesamt. Zweitlesung: gleich

## 4 ftp_watt

- **code:** src/lib/metrics/index.ts:171 · src/data/testCatalogSportSpecific.ts:478 · src/data/testProcedure.ts:816-821
- **register gleich code:** ja
- **gleichung in quelle:** FTP = 0,95 × mittlere Leistung über 20 min (Allen & Coggan, Buch, nur sekundär)
- **koeffizienten stimmen:** ja
- **einheiten:** quelle: W; app: W; stimmt: ja
- **gueltigkeitsbereich:** quelle: trainierte Radfahrer. Borszcz: 46 min Aufwärmen mit 5 min maximal. Karsten: nur 5 min bei 100 W; app: alle; Vorschrift: 20 min Einfahren mit drei kurzen Antritten und 1 min nahe Zieltempo (src/data/testProcedure.ts:816-821), kein 5-min-Maximalabschnitt; 50–600 W; stimmt: nein
- **rundung:** quelle: keine Angabe; app: Metriken werden in src/lib/metrics/derive.ts auf 3 Nachkommastellen gerundet (put); W/kg aus ungerundeter FTP; befund: unkritisch
- **rechenprobe:** eingabe: 200 W; 280 W; erwartet nach quelle: 190; 266; code ergibt: 190; 266; gleich: ja
- **zitat richtig:** Int J Sports Med 39(10):737–742 bestätigt
- **zusatzaussagen im register:** aussage: Übereinstimmungsgrenzen etwa ±40 bis ±60 W; befund: belegt; fundstelle: Abstract: [−40;32] bis [−62;60] W · aussage: im Mittel kaum Abweichung zur IAT; befund: belegt; fundstelle: Abstract
- **urteil:** stimmt mit Auflage
- **vorschlag:** Behalten. Codekommentar («nur für das Standardprotokoll mit vorangehendem Öffnungsintervall») und Vorschrift widersprechen sich: entweder Aufwärmen nach Allen & Coggan übernehmen (Produktentscheid, 8 Sprachen) oder im Register sagen, dass die App ohne 5-min-Maximalabschnitt misst.
- **dringlichkeit:** niedrig
- **dringlichkeit grund:** Wert ist als Feldschätzung mit weiten Grenzen gekennzeichnet; Richtung und Größe eines Protokolleffekts sind nicht belegt
- **Quelle:** Borszcz FK, Tramontin AF, Bossi AH, Carminatti LJ, Costa VP 2018: [Functional threshold power in cyclists: validity of the concept and physiological responses](https://doi.org/10.1055/s-0044-101546) (Abstract; Methoden, 20-min-Zeitfahren (Autorenmanuskript, Z. 172–183); gelesen: teilweise). Dort: 0,95
- **Quelle:** Karsten B, Petrigna L, Klose A, Bianco A, Townsend N, Triska C 2021: [Relationship between the critical power test and a 20-min functional threshold power test in cycling](https://doi.org/10.3389/fphys.2020.613151) (Einleitung; Methoden; gelesen: teilweise). Dort: 0,95
- **Endurteil:** Die Aussage «ohne Vorbelastung ungeprüft» war zu stark: Karsten et al. nutzten 0,95 nach nur 5 min Einfahren und nennen den Einfluss des Aufwärmens ungeklärt. Zweitlesung: gleich

## 5 grip_score

- **code:** src/domain/sportScores.ts:60 · src/domain/sportScores.ts:83
- **register gleich code:** ja
- **gleichung in quelle:** ohne Quelle
- **koeffizienten stimmen:** nicht pruefbar
- **einheiten:** quelle: —; app: kg/kg und s → 0–100; stimmt: ja
- **gueltigkeitsbereich:** quelle: —; app: Spannen 0,4–1,0 (nur rechte Hand/Feld gripKg) und 20–120 s, ohne Geschlecht; wird in keiner Oberfläche berechnet (Import nur in tests/sport-scores.spec.ts); stimmt: nein
- **rundung:** quelle: —; app: keine; befund: 
- **rechenprobe:** eingabe: Griff 0,7·KG, Hang 70 s; erwartet nach quelle: —; code ergibt: 50,0; gleich: ja
- **zitat richtig:** keine Quelle angegeben
- **zusatzaussagen im register:** aussage: Kombination ist nicht belegt; befund: nicht pruefbar; fundstelle: keine passende Arbeit gefunden
- **urteil:** Festlegung der App
- **vorschlag:** Produktentscheid: Eintrag und Funktion entfernen oder erst bei einer Anzeige wieder aufnehmen. Kein belegter Ersatz gefunden.
- **dringlichkeit:** niedrig
- **dringlichkeit grund:** Wird in keiner Oberfläche berechnet; das Profil führt die Formel trotzdem in der Liste der vorläufigen Rechnungen
- **Endurteil:** Aufrufe gesucht: außer in src/domain/sportScores.ts nur in tests/sport-scores.spec.ts. Zweitlesung: entfällt (keine Quelle)

## 6 fight_endurance_score

- **code:** src/domain/sportScores.ts:69-70 · src/domain/sportScores.ts:113-137 · src/data/profileAxes.ts:107-115 · src/data/sportProfiles.ts:234,293 · src/lib/scoring.ts:72-116
- **register gleich code:** nein
- **gleichung in quelle:** ohne Quelle (Verrechnung)
- **koeffizienten stimmen:** nicht pruefbar
- **einheiten:** quelle: —; app: Index und % → 0–100; stimmt: ja
- **gueltigkeitsbereich:** quelle: SJFT-Werte gelten nicht für SWFT (3×30 s, 20 s Pause); app: nimmt das Minimum aus SJFT- und SWFT-Index und den kleinsten Abfall aus sechs verschiedenen Tests; stimmt: nein
- **rundung:** quelle: —; app: keine; befund: 
- **rechenprobe:** eingabe: SJFT 10,47, bester Abfall 20 %; erwartet nach quelle: —; code ergibt: Teilwerte 69,1 und 57,1 → 63,1; gleich: ja
- **zitat richtig:** keine Quelle angegeben
- **zusatzaussagen im register:** aussage: 'normierter SJFT-Index' (Code: auch SWFT-Index, kleinerer von beiden); befund: falsch; fundstelle: sportScores.ts:118-121 · aussage: Kommentar '16 (sehr gut) bis 8 (Weltklasse)' in SCORE_SCALES; befund: falsch; fundstelle: 16 ergibt 0 Punkte und liegt laut Table 3 bei very poor
- **urteil:** Festlegung der App
- **vorschlag:** Kleinste Lösung: Achse fight_endurance aus src/data/sportProfiles.ts:234 und :293 nehmen (Produktentscheid). Kommentar in src/domain/sportScores.ts:69 berichtigen: 16 ist das schlechte Ende (0 Punkte), 8 das gute (100 Punkte), beide gesetzt; «Weltklasse» streichen. Vor einer Anzeige: SJFT und SWFT nicht mischen und nicht das Minimum aus sechs verschiedenen Ermüdungstests nehmen.
- **dringlichkeit:** mittel
- **dringlichkeit grund:** Der Wert wird nie gebildet, die Achse «Kampfausdauer» bleibt bei Judo und BJJ immer leer; die App kann dazu «Hier fehlt noch jede Messung — die grösste Lücke im Profil» zeigen, auch nach einem SJFT
- **Quelle:** Sterkowicz-Przybycień K, Fukuda DH, Franchini E 2019: [Meta-Analysis to Determine Normative Values for the Special Judo Fitness Test in Male Athletes: 20+ Years of Sport-Specific Data and the Lasting Legacy of Stanisław Sterkowicz](https://doi.org/10.3390/sports7080194) (Table 3 (im Repo entries.generated.ts übernommen); gelesen: teilweise). Dort: 10,47; 15,44; 11,04; 15,93
- **Endurteil:** Rechenrichtung der Skala ist richtig, der Kommentar ist falsch. Nachgerechnet: Index 16 → 0; 15,44 → 7,0; 14,22 → 22,2; 11,69 → 53,9; 10,47 (excellent) → nur 69,1; 8 → 100. Leere Achse: src/features/overview/OverviewScreen.tsx:95,259 und src/features/analysis/AnalysisHome.tsx:92,116. Zweitlesung: gleich

## 7 run_economy_score

- **code:** src/domain/sportScores.ts:148 · src/domain/areas.ts:34 · src/data/profileAxes.ts:132 · src/data/sportProfiles.ts:639,658,675,691,709,984,1002
- **register gleich code:** ja
- **gleichung in quelle:** ohne Quelle
- **koeffizienten stimmen:** nicht pruefbar
- **einheiten:** quelle: —; app: s/km / s/km → 0–100; stimmt: ja
- **gueltigkeitsbereich:** quelle: —; app: Verhältnis 1,15–0,92; 10-km- hat Vorrang vor 5-km-Zeit; Ergebnis hängt von Renndauer ab; stimmt: nein
- **rundung:** quelle: —; app: keine; befund: 
- **rechenprobe:** eingabe: Verhältnis nach Riegel-Exponent 1,06 (Annahme nur zur Probe): 10 km in 40 min; in 60 min; 5 km in 20 min; erwartet nach quelle: —; code ergibt: 58,1; 47,8; 75,1 bei gleicher relativer Ausdauer; gleich: ja
- **zitat richtig:** keine Quelle angegeben
- **zusatzaussagen im register:** aussage: ersetzt Spiroergometrie nicht; befund: nicht pruefbar; fundstelle: Aussage zur Laufökonomie, hier nicht recherchiert
- **urteil:** Festlegung der App
- **vorschlag:** Kleinste Lösung: Achse run_economy aus den sieben Disziplinen nehmen (Produktentscheid). Sollte der Wert je gezeigt werden, anderer Name: er vergleicht Tempi und misst keine Laufökonomie.
- **dringlichkeit:** mittel
- **dringlichkeit grund:** Wie Kampfausdauer: Achse «Laufökonomie (Näherung)» in sieben Disziplinen, die nie gefüllt wird und als fehlende Messung erscheinen kann
- **Endurteil:** Aufrufe gesucht: Funktion nur in Prüffällen genutzt, Achse aber in src/data/profileAxes.ts:126-134 und in den Sportprofilen aktiv. Zweitlesung: entfällt (keine Quelle)

## 8 bike_threshold_score

- **code:** src/lib/metrics/index.ts:116 · src/data/testCatalogSportSpecific.ts:493
- **register gleich code:** ja
- **gleichung in quelle:** ohne Quelle
- **koeffizienten stimmen:** nicht pruefbar
- **einheiten:** quelle: W/kg; app: W/kg → 0–100; stimmt: ja
- **gueltigkeitsbereich:** quelle: —; app: 1,5–6,0 W/kg, gleich für Frauen, Männer und jedes Alter; stimmt: nein
- **rundung:** quelle: —; app: Metriken werden in src/lib/metrics/derive.ts auf 3 Nachkommastellen gerundet (put); befund: 
- **rechenprobe:** eingabe: 280 W/70 kg; FTP ≤ 1,5 W/kg; erwartet nach quelle: —; code ergibt: 51,1; 0; gleich: ja
- **zitat richtig:** keine Quelle angegeben
- **zusatzaussagen im register:** aussage: W/kg an der Schwelle ist etabliert; befund: nicht pruefbar; fundstelle: hier keine Quelle geprüft · aussage: braucht ein belegtes Referenzkollektiv; befund: belegt; fundstelle: keines im Code
- **urteil:** Festlegung der App
- **vorschlag:** Produktentscheid: Punktwert ausblenden. W/kg (ftp_watt_per_kg) wird bereits daneben gezeigt und trägt auch die Profilachse.
- **dringlichkeit:** mittel
- **dringlichkeit grund:** Punktwert 0–100 steht auf der Ergebnisseite; seine Grenzen wirken wie eine Norm, haben aber keine Quelle. Er ist als «vorläufig» markiert
- **Endurteil:** 280 W bei 70 kg ergeben 51,1 Punkte. Verhältnis zu Regel 6 (keine Platzhalter-Normen) ist ungeklärt. Zweitlesung: entfällt (keine Quelle)

## 9 swim_technique_score

- **code:** src/lib/metrics/index.ts:143 · src/data/testCatalogSportSpecific.ts:643
- **register gleich code:** ja
- **gleichung in quelle:** SI = v · SL (Stroke index; v in m/s, SL in m je Armzyklus)
- **koeffizienten stimmen:** ja
- **einheiten:** quelle: m²·s⁻¹ je Zyklus; app: m × m/s; das Feld sagt nicht, ob je Zyklus oder je Armzug; stimmt: nein
- **gueltigkeitsbereich:** quelle: Kraul, Geschwindigkeit, bei der die Zuglänge gemessen wurde; app: beliebige Lage; Schwellenpace; Skala 0,8–3,2 ohne Quelle, ohne Geschlecht/Alter; stimmt: nein
- **rundung:** quelle: —; app: Metriken werden in src/lib/metrics/derive.ts auf 3 Nachkommastellen gerundet (put); befund: 
- **rechenprobe:** eingabe: SL 2,0 m, Pace 90 s/100 m; SL 1,0 m bei gleicher Pace; erwartet nach quelle: SI 2,222; 1,111; code ergibt: Punkte 59,3; 13,0 (Skalierung der App); gleich: ja
- **zitat richtig:** Register nennt keine Quelle; das Produkt selbst ist publiziert
- **zusatzaussagen im register:** aussage: «Wirkungsgrad» und «Verrechnung ist hier gesetzt»; befund: falsch; fundstelle: Das Produkt v · Zuglänge ist der veröffentlichte Stroke Index (Post et al. 2023), kein Wirkungsgrad. Gesetzt ist nur die Streckung 0,8–3,2 auf 0–100
- **urteil:** Festlegung der App
- **vorschlag:** Zuerst das Feld klären: Strecke je Armzyklus (Eintauchen derselben Hand), beim Schwellentempo gemessen. Dann Produktentscheid: Stroke Index als Rohwert (m²/s) statt Punktwert. Registertext berichtigen. Costill 1985 vor einer Nennung als Formelquelle im Volltext prüfen; Post et al. 2023 definiert die Größe.
- **dringlichkeit:** mittel
- **dringlichkeit grund:** Punktwert ohne belegte Skala wird gezeigt (als «vorläufig»); wer je Armzug statt je Zyklus misst, bekommt etwa den halben Rohwert
- **Quelle:** Costill DL, Kovaleski J, Porter D, Kirwan J, Fielding R, King D 1985: [Energy expenditure during front crawl swimming: predicting success in middle-distance events](https://doi.org/10.1055/s-2008-1025849) (Abstract; gelesen: abstract). Dort: r = 0,97 (Kombination) und r = 0,88
- **Quelle:** Post AK, Koning RH, Visscher C, Elferink-Gemser MT 2023: [Tracking performance and its underlying characteristics in talented swimmers: a longitudinal study during the junior-to-senior transition](https://doi.org/10.3389/fphys.2023.1221567) (Methoden, Stroke index; gelesen: teilweise). Dort: SI = v·SL
- **Endurteil:** 2,0 m bei 90 s/100 m ergibt 2,22 m²/s und 59,3 Punkte; 1,0 m ergibt 13,0 Punkte. Zweitlesung: gleich

## 10 fatigue_index_percent

- **code:** src/lib/metrics/index.ts:95-102 · src/data/testCatalogDocument.ts:188-196 · src/data/testCatalogDocument.ts:201 · src/data/testCatalogDocument.ts:534 · src/data/testCatalogSportSpecific.ts:578 · src/data/testDeriveShared.ts:20-45 · src/data/testCatalogLibrary.ts:620 · src/domain/durability.ts:128-130
- **register gleich code:** nein
- **gleichung in quelle:** F1 = (letzter − erster) / erster × 100; F2 = (langsamster − schnellster) / schnellster × 100; F4 = 100 × Gesamtzeit / (Anzahl × beste Zeit) − 100 (alle für Sprintzeiten)
- **koeffizienten stimmen:** nicht pruefbar
- **einheiten:** quelle: %; app: %; stimmt: ja
- **gueltigkeitsbereich:** quelle: Sprintserien mit allen Einzelwerten; app: Zirkel: max−min; Radsprint: bester gegen letzten; Schlag/JJAPT: erste 30 s gegen Rest je 30 s; Griff: Seitenunterschied mit derselben Funktion; stimmt: nein
- **rundung:** quelle: —; app: Metriken werden in src/lib/metrics/derive.ts auf 3 Nachkommastellen gerundet (put); testCatalogLibrary rundet zusätzlich auf 0,1; befund: unkritisch; doppelte Rundung nur beim 30-s-Ruderergometer (0,1)
- **rechenprobe:** eingabe: Zirkel 30/28/26/24; 30/28/26/29; 28/30/26/24; 20/24/26/28; erwartet nach quelle: laut Nutzertext (erster gegen letzten Satz): 20,0; 3,3; 14,3; kein Abfall; code ergibt: 20,0; 13,3; 20,0; 28,6; gleich: nein
- **zitat richtig:** Register nennt keine Quelle
- **zusatzaussagen im register:** aussage: Rechnung in der Sprintliteratur üblich; befund: belegt; fundstelle: Glaister 2008, F2 (für Sprintzeiten); empfohlen wird dort F4 · aussage: Formel (bester − schlechtester) / bester; befund: falsch; fundstelle: gilt für Zirkel, Wingate und 30-s-Ruderergometer; beim Radsprint bester gegen letzten, bei Schlag- und Wiederholungstests erste 30 s gegen den Rest
- **urteil:** Abweichung
- **vorschlag:** Kleinste Lösung: in src/data/testCatalogDocument.ts:194 fatigueIndexPercent(repsSet1, repsSet4) rechnen. Das passt zum Nutzertext und zur Ermüdungsresistenz; bei Steigerung entsteht kein Wert. Gespeicherte Ergebnisse tragen den alten Wert: aus den Rohsätzen neu rechnen (Migration mit Version +1), sonst mischt der Verlauf zwei Rechnungen. Alternative (Produktentscheid): Percentage decrement über alle vier Sätze samt neuem Text; die Formel ist an Sprints geprüft, nicht an Wiederholungen, und zeigt bei steigenden Sätzen ebenfalls einen Abfall. Register um die Varianten je Test ergänzen.
- **dringlichkeit:** hoch
- **dringlichkeit grund:** Nachgewiesen falsche Aussage beim Zirkel: bei steigenden Sätzen zeigt die App einen Abfall, obwohl der Text den Abfall vom ersten zum letzten Satz ankündigt
- **Quelle:** Glaister M, Howatson G, Pattison JR, McInnes G 2008: [The Reliability and Validity of Fatigue Measures During Multiple-Sprint Work: An Issue Revisited](https://doi.org/10.1519/JSC.0b013e318181ab80) (Autorenmanuskript, Formeln F1–F8 und Diskussion; gelesen: teilweise). Dort: F4 = 100 × Gesamtzeit / (Anzahl × beste Zeit) − 100
- **Quelle:** Glaister M, Stone MH, Stewart AM, Hughes M, Moir GL 2004: [The reliability and validity of fatigue measures during short-duration maximal-intensity intermittent cycling](https://doi.org/10.1519/1533-4287(2004)18<459:TRAVOF>2.0.CO;2) (Abstract; gelesen: abstract). Dort: ICC 0,78–0,86 (übrige Formeln)
- **Endurteil:** Für 20/24/26/28 zeigt die App 28,6 % Ermüdungsindex, die Ermüdungsresistenz desselben Ergebnisses 140 % Erhalt (src/domain/durability.ts:129). Bei gleichmäßig fallenden Sätzen sind beide Rechnungen gleich. Percentage decrement löst den Fehler nicht: 12,5 % «Abfall» bei demselben Beispiel. Erster gegen letzten ist laut Glaister 2004 weniger zuverlässig, daher weiter als vorläufig führen. Zweitlesung: gleich zur Quelle; den Widerspruch zum Nutzertext nennt nur die Erstlesung

## 11 load_spike

- **code:** src/domain/load.ts:151 · src/domain/load.ts:153 · src/domain/insightEngine.ts:338 · src/features/load/LoadScreen.tsx:151
- **register gleich code:** nein
- **gleichung in quelle:** keine Gleichung zur 30-%-Schwelle
- **koeffizienten stimmen:** nicht pruefbar
- **einheiten:** quelle: AU (sRPE); app: AU; stimmt: ja
- **gueltigkeitsbereich:** quelle: Studien: Laufdistanz; app: alle Sportarten; laufende Woche ≥ 3 Tage mit Eintrag, Vergleich nur mit Vorwochen mit ≥ 3 Tagen, mindestens 2 von 4; stimmt: nein
- **rundung:** quelle: —; app: typicalWeek wird vor dem Vergleich auf ganze Einheiten gerundet (src/domain/load.ts, Rückgabe von loadSummary); Vergleich danach ungerundet, Anzeige gerundet; befund: Zwischenrundung kann den Grenzfall kippen: Mittel 1000,5 und Woche 1301 sind 30,03 %, der Code sieht 29,97 % und meldet nichts. Praktisch belanglos
- **rechenprobe:** eingabe: Vorwochen 1000 AU, diese 1300; 1304; nur eine gültige Vorwoche; erwartet nach quelle: —; code ergibt: false; true (30 %); false; gleich: ja
- **zitat richtig:** Foster 1998, Med Sci Sports Exerc 30(7):1164–1168 und 2001 J Strength Cond Res per DOI bestätigt
- **zusatzaussagen im register:** aussage: 30 % ist Festlegung, kein Verletzungsgrenzwert; befund: belegt; fundstelle: Nielsen nur explorativ und auf Laufkilometer · aussage: Vergleich mit 'vier Wochen davor'; befund: falsch; fundstelle: load.ts: nur Wochen mit ≥ 3 Einträgen, ab 2 Wochen
- **urteil:** Festlegung der App
- **vorschlag:** Behalten. Registertext ergänzen: nur Vorwochen mit mindestens drei Einträgen, mindestens zwei davon, laufende Woche mindestens drei. Bei Gelegenheit ungerundet vergleichen.
- **dringlichkeit:** niedrig
- **dringlichkeit grund:** Ehrlich als Festlegung gekennzeichnet; keine Aussage zum Verletzungsrisiko
- **Quelle:** Foster C et al. 2001: [A new approach to monitoring exercise training](https://doi.org/10.1519/00124278-200102000-00019) (Abstract (PMID 11708692); gelesen: abstract). Dort: keine Schwelle
- **Quelle:** Nielsen RØ, Parner ET, Nohr EA, Sørensen H, Lind M, Rasmussen S 2014: [Excessive Progression in Weekly Running Distance and Risk of Running-Related Injuries: An Association Which Varies According to Type of Injury](https://doi.org/10.2519/jospt.2014.5164) (Abstract; gelesen: abstract). Dort: 30 %
- **Quelle:** Schuster Brandt Frandsen J, Hulme A, Parner ET, Møller M, Lindman I, Abrahamson J, Sjørup Simonsen N, Sandell Jacobsen J, Ramskov D, Skejø S, Malisoux L, Bertelsen ML, Nielsen RO 2025: [How much running is too much? Identifying high-risk running sessions in a 5200-person cohort study](https://doi.org/10.1136/bjsports-2024-109380) (Abstract; gelesen: abstract). Dort: 10 %
- **Endurteil:** 1300 gegen 1000 löst nicht aus, 1301 löst aus. Die Anzeige kann «30 %» lauten, obwohl die Regel «mehr als 30» heißt. Zweitlesung: gleich

## 12 durability_retention_pct

- **code:** src/domain/durability.ts:38 · src/domain/durability.ts:125 · src/domain/durability.ts:214 · src/features/load/DurabilityPanel.tsx:26
- **register gleich code:** nein
- **gleichung in quelle:** ohne Quelle (Quotient und 3-Punkte-Untergrenze)
- **koeffizienten stimmen:** nicht pruefbar
- **einheiten:** quelle: —; app: % von frisch; stimmt: ja
- **gueltigkeitsbereich:** quelle: Durability in der Literatur: lange Ausdauerbelastung; app: kurze Tests (Zirkel, Sprint, SJFT C/A, Brick, HYROX, Kampfrunden); Urteil erst ab 6 Punkten; stimmt: nein
- **rundung:** quelle: —; app: retentionPct auf 0,1 gerundet, Median und Schwelle daraus; detectablePp auf 0,1; befund: unkritisch
- **rechenprobe:** eingabe: Zirkel Satz1 30, Satz4 24; fresh = 0; erwartet nach quelle: 80,0; kein Punkt; code ergibt: 80,0; null; gleich: ja
- **zitat richtig:** Register nennt keine Quelle
- **zusatzaussagen im register:** aussage: Liste der Quotienten; befund: falsch; fundstelle: unvollständig: HYROX-Läufe und Kampfrunden fehlen; der Kommentar in src/domain/durability.ts:117 spricht noch von vier Quellen, der Dateikopf nennt alle sechs · aussage: Schwelle aus eigener Streuung mit 3 Prozentpunkten Untergrenze; befund: belegt; fundstelle: durability.ts:214 · aussage: Untergrenze durch publizierten Messfehler je Test ersetzen; befund: nicht pruefbar; fundstelle: kein solcher Messfehler für diese Quotienten gefunden
- **urteil:** Festlegung der App
- **vorschlag:** Behalten. Registerformel um HYROX (Mittel Läufe 1–2 / 7–8, Zeit) und Kampfrunden (letzte / erste) ergänzen. Kommentar in src/domain/durability.ts:117 berichtigen.
- **dringlichkeit:** niedrig
- **dringlichkeit grund:** Registertext unvollständig, aber kein falsches Urteil: die Veränderung wird gegen die eigene Streuung geprüft
- **Quelle:** Maunder E, Seiler S, Mildenhall MJ, Kilding AE, Plews DJ 2021: [The importance of 'durability' in the physiological profiling of endurance athletes](https://doi.org/10.1007/s40279-021-01459-0) (Abstract; gelesen: abstract). Dort: keine Schwelle
- **Quelle:** Glaister M, Howatson G, Pattison JR, McInnes G 2008: [The Reliability and Validity of Fatigue Measures During Multiple-Sprint Work: An Issue Revisited](https://doi.org/10.1519/JSC.0b013e318181ab80) (Autorenmanuskript, F7; gelesen: teilweise). Dort: keine 3-Punkte-Schwelle
- **Endurteil:** Urteil erst ab vier früheren und zwei jüngsten Werten, beide jenseits der Schwelle. Die Untergrenze von 3 Punkten ist gesetzt und im Register so benannt. Zweitlesung: gleich

## 26 sinclair_points

- **code:** src/lib/metrics/strength.ts:65 · src/lib/metrics/strength.ts:71 · src/lib/metrics/derive.ts:83 · src/data/testCatalog.ts:296 · src/data/testCatalogAdditions.ts:284
- **register gleich code:** ja
- **gleichung in quelle:** Tabellen geben nur Zahlenwerte; die Form 10^(A·(log10(x/b))²), x<b, reproduziert sie vollständig (eigene Nachrechnung).
- **koeffizienten stimmen:** nein
- **einheiten:** quelle: kg, Punkte; app: kg, Punkte; stimmt: ja
- **gueltigkeitsbereich:** quelle: Zweikampfergebnis (Reißen + Stoßen) im Wettkampf; app: auch Einzellift clean_1rm (keine Wettkampfübung), snatch_1rm, clean_and_jerk_1rm, und zwar auf das nach Epley geschätzte 1RM bei 2-3 Wiederholungen; stimmt: nein
- **rundung:** quelle: keine Rundungsvorschrift in der Quelle gelesen; app: derive.ts put(): 3 Nachkommastellen; befund: unkritisch
- **rechenprobe:** eingabe: Frauen, Last 100 kg bei 49 / 59 / 64 kg Körpermasse; 120 kg bei 71 kg; 150 kg bei 120 kg; Mann 81 kg, 300 kg; Rand Körpermasse >= b; erwartet nach quelle: Tabelle 2021-2024: 156,36 / 136,83 / 130,03; 147,17; 153,18; Mann 380,74; ab b: Last × 1; code ergibt: 156,27 / 136,77 / 129,98; 147,11; 153,17; Mann 380,74; ab b: Last × 1; gleich: nein
- **zitat richtig:** Kein Dokument mit Band/Seite. 'IWF, Sinclair-Koeffizienten 2021-2024': das IWF-Original war nicht abrufbar (HTTP 403).
- **zusatzaussagen im register:** aussage: Zyklus 2021-2024 (beide Geschlechter); befund: falsch; fundstelle: Tabelle selbst geladen und ausgeglichen: A = 0,787004 gehört zu 2021-2024, b = 153,655 zu 2017-2020 (dort mit A = 0,783497) · aussage: Ob für 2025-2028 neue Werte gelten, ist zu prüfen; befund: nicht pruefbar; fundstelle: iwf.sport und iwf.net antworten 403; Webarchiv durch Netzregel gesperrt; in keinem geöffneten Dokument ein Satz 2025-2028. Kein amtlicher Wert belegt. · aussage: Für olympisches Gewichtheben; befund: belegt; fundstelle: Sinclair 1985, Abstract
- **urteil:** Abweichung
- **vorschlag:** 1) src/lib/metrics/strength.ts: Frauen-b von 153.655 auf 153.757 (Tabelle 2021-2024); Beleg als «sekundär, IWF-Blatt nicht eingesehen» kennzeichnen. 2) Produktentscheid: Sinclair bei clean_1rm entfernen (Umsetzen ohne Ausstoßen ist keine Wettkampfübung; betrifft auch src/data/sportModules.ts:91) und bei Reißen bzw. Stoßen «Einzelübung, geschätztes 1RM, nicht der Zweikampf» danebenstellen. 3) 2025-2028: nichts schätzen; der Zyklus 2021-2024 ist abgelaufen, das sollte neben dem Wert stehen.
- **dringlichkeit:** mittel
- **dringlichkeit grund:** Konstante nachweislich falsch, die Wirkung (höchstens rund 0,1 Punkte) ändert aber keine Aussage. Schwerer wiegt die Anwendung auf eine Einzelübung mit geschätztem 1RM: drei Wiederholungen heben den Wert über Epley um 10 %.
- **wirkung:** Punkte der Frauen immer zu niedrig: 0,02 bis 0,08 Punkte in den gerechneten Beispielen (45–120 kg Körpermasse, 60–150 kg Last), das sind 0,01 bis 0,06 %. Zum Vergleich: 1 kg mehr Last sind bei 64 kg Körpermasse 1,30 Punkte. Sichtbar, weil Ergebnis und Vorschau zwei Nachkommastellen zeigen.
- **Quelle:** Alberta Weightlifting Association (Erstellung laut PDF-Metadaten: M. Poretti), bereitgestellt vom polnischen Verband PZPC 2022: [Female / Male Sinclair Coefficients (2021-2024), Tabellenblätter](https://pzpc.pl/download/file/5813) (Frauentabelle (file/5813) und Männertabelle (file/5814), alle Zeilen; gelesen: sekundaer). Dort: Frauen b = 153,757 (aus Tabelle zurückgerechnet)
- **Quelle:** Fédération d’haltérophilie du Québec –: [Total Sinclair 2021-2024 / Femmes (und / Hommes)](https://www.fedhaltero.qc.ca/Uploads/Chartes_sinclair_2021_2024_Femmes.pdf) (Kopfzeile «Coefficients» der ersten Tabelle; gelesen: sekundaer). Dort: nur Koeffizienten, A und b nicht gedruckt
- **Quelle:** Torokhtiy Weightlifting (kommerzielle Rechnerseite) –: [Sinclair Calculator](https://torokhtiy.com/blogs/tools/sinclair-calculator) (Tabelle Coefficient / Maximum BWT; gelesen: sekundaer). Dort: Frauen b = 153,757
- **Quelle:** wie oben 2017: [2017-2020 Female Sinclair Coefficients](https://pzpc.pl/download/file/2009) (gesamte Tabelle; gelesen: sekundaer). Dort: b = 153,655 gehört zum Zyklus 2017-2020
- **Quelle:** Wikipedia 2026: [Sinclair coefficient (Lexikonartikel)](https://en.wikipedia.org/wiki/Sinclair_coefficient) (Koeffiziententabelle; gelesen: sekundaer). Dort: 153,655 (2017-2020)
- **Quelle:** Sinclair RG 1985: [Normalizing the performances of athletes in Olympic weightlifting](https://pubmed.ncbi.nlm.nih.gov/4017158/) (Abstract; gelesen: abstract). Dort: keine Koeffizienten im Abstract
- **Endurteil:** Tabellen selbst geladen und zurückgerechnet: freie Anpassung an 1259 Frauenwerte ergibt A 0,787004 / b 153,757 (größte Abweichung 5·10⁻⁷, also reine Rundung); mit dem b des Codes weichen 1256 von 1259 Werten ab (bis 0,0021 bei 28 kg). Tabelle 2017-2020: A 0,783497 / b 153,655. Männer stimmen (1617 von 1617). Damit mischt strength.ts:68 zwei Zyklen. IWF-Seiten antworten weiter mit 403, daher sekundär. Wert und Registerformel mit «International Weightlifting Federation» stehen im Bericht (ReportScreen.tsx:675-690). Zweitlesung: gleich (A 0,787004341, b 153,757)

## 27 avg_power_w

- **code:** src/lib/metrics/endurance.ts:89 · src/data/testDeriveShared.ts:13 · src/data/testCatalog.ts:232 · src/data/testCatalogLibrary.ts:597 · src/data/testCatalogSportSpecific.ts:413
- **register gleich code:** ja
- **gleichung in quelle:** watts = 2.80/pace³
- **koeffizienten stimmen:** ja
- **einheiten:** quelle: s/m, W; app: s/m, W; stimmt: ja
- **gueltigkeitsbereich:** quelle: Concept2-Ergometer; app: row_500m/1000m/2000m, Ergometermarke nicht erfasst oder geprüft; stimmt: ja
- **rundung:** quelle: Beispiel rundet Anzeige auf 0,1 W; app: derive.ts put(): 3 Nachkommastellen; befund: unkritisch
- **rechenprobe:** eingabe: 500 s für 2000 m; Rand 0 s; erwartet nach quelle: 179,2 W; kein Wert; code ergibt: 179,2 W; null; gleich: ja
- **zitat richtig:** Herstellerangabe, richtig benannt
- **zusatzaussagen im register:** aussage: Andere Ergometer rechnen anders; befund: nicht pruefbar; fundstelle: auf der gelesenen Seite nicht behandelt
- **urteil:** stimmt mit Auflage
- **vorschlag:** Behalten; im Test nach Gerätemarke fragen oder Anleitung auf Concept2 festlegen.
- **dringlichkeit:** niedrig
- **Quelle:** Concept2 (Herstellerseite) 2026: [Watts Calculator](https://www.concept2.com/training/watts-calculator) (Abschnitt Formulas Used; gelesen: voll). Dort: 2,80
- **Endurteil:** Herstellerformel und Beispiel (2:05/500 m = 179,2 W) stimmen mit dem Code überein, von beiden Lesungen unabhängig nachgerechnet; hier nicht erneut geladen. Zweitlesung: gleich

## 28 typical_error_percent

- **code:** src/domain/change.ts:152 · src/domain/change.ts:168 · src/domain/change.ts:341 · src/domain/studentT.ts:28
- **register gleich code:** ja
- **gleichung in quelle:** s = s_diff/√2
- **koeffizienten stimmen:** nein
- **einheiten:** quelle: Einheit des Tests, CV %; app: ebenso; stimmt: ja
- **gueltigkeitsbereich:** quelle: Gruppe, wiederholte Messung ohne Veränderung; app: eine Person, aufeinanderfolgende Differenzen aus dem Verlauf, Mittel der Differenzen nicht abgezogen; stimmt: nein
- **rundung:** quelle: keine Rundungsvorschrift in der Quelle gelesen; app: change.ts round2 (nur Prozentanzeige); Schwelle ungerundet; befund: unkritisch
- **rechenprobe:** eingabe: 100,102,101,103; 100,102,104,106 (gleichmäßiger Anstieg ohne Rauschen); Rand 3 Werte; erwartet nach quelle: Hopkins (SD der Differenzen/√2): 1,225; 0,000; –; code ergibt: 1,225 (1,21 %, df 2,25, Grenze 5,38); 1,414 (Grenze 6,21); kein Wert; gleich: nein
- **zitat richtig:** Band 30(1):1-15 bei Crossref bestätigt
- **zusatzaussagen im register:** aussage: Schwelle ist Festlegung der App; befund: belegt; fundstelle: Quelle nennt 2,77 × TE, nicht t·s·√(1+1/k) · aussage: Ab vier früheren Messungen; befund: belegt; fundstelle: change.ts MIN_POINTS_FOR_ERROR = 4 · aussage: Schätzer mit aufeinanderfolgenden Differenzen stammt aus Hopkins; befund: falsch; fundstelle: Hopkins: SD der Differenzen/√2 (mittlere Veränderung abgezogen). Der Code nimmt das quadratische Mittel der Folgedifferenzen. Die Freiheitsgrade 2(n−1)²/(3n−4) stehen dort nicht, sind aber rechnerisch richtig (eigene Herleitung über die Varianz korrelierter Differenzen) · aussage: ein einzelner Sprung vergrößert ihn, ein gleichmäßiger Anstieg nicht; befund: falsch; fundstelle: src/domain/change.ts:152-159: die mittlere Differenz wird nicht abgezogen; Anstieg um d je Messung ergibt auch ohne Rauschen s = d/√2
- **urteil:** Festlegung der App
- **vorschlag:** Rechnung behalten, nur den Registertext berichtigen.
- **dringlichkeit:** niedrig
- **registertext vorschlag:** reference: In Anlehnung an Hopkins (2000), Sports Med 30(1):1–15; Schätzer und Schwelle sind Festlegungen der App; note: Hopkins teilt die Standardabweichung der Differenzen durch √2 und zieht dabei die mittlere Veränderung ab. Hier wird sie nicht abgezogen: auch ein gleichmäßiger Anstieg vergrößert die Streuung (bei d je Messung um d/√2, wenn sonst nichts schwankt). Das Urteil wird dadurch vorsichtiger. Der t-Wert berücksichtigt die unsichere Schätzung aus wenigen Messungen. Ab vier früheren Messungen.
- **dringlichkeit grund:** Der falsche Satz steht nur im Register (Hinweise veröffentlichter Formeln werden in der App nicht angezeigt); die Wirkung geht zur vorsichtigen Seite.
- **Quelle:** Hopkins WG 2000: [Measures of reliability in sports medicine and science](https://doi.org/10.2165/00007256-200030010-00001) (Abstract; gelesen: abstract). Dort: -
- **Quelle:** Hopkins WG (sportsci.org, eigene Seite des Autors) 2000: [Reliability (A New View of Statistics), precision.html und relycalc.html](http://sportsci.org/resource/stats/relycalc.html) (Abschnitt Typical Error; gelesen: teilweise). Dort: √2; 2,77
- **Endurteil:** Selbst gerechnet: Anstieg +2 je Messung ohne Rauschen gilt bei der 5. und 6. Messung noch als «innerhalb der Schwankung» (Differenz 5 gegen Grenze 6,21 bzw. 5,14), ab der 7. als besser. Simulation ohne echte Veränderung: Fehlalarme 3,7 % (4 frühere Messungen) und 4,6 % (8). Die Schwelle ist also nicht zu locker. Zweitlesung: abweichend: die Zweitlesung fand den falschen Satz zum gleichmäßigen Anstieg; bestätigt

## 29 load_monotony

- **code:** src/domain/load.ts:106 · src/domain/runMetrics.ts:278 · src/domain/diary.ts:31
- **register gleich code:** nein
- **gleichung in quelle:** Monotonie = mean(Tageslast)/SD; Strain = Wochenlast × Monotonie
- **koeffizienten stimmen:** ja
- **einheiten:** quelle: AU = min × RPE; app: Tagebuch: min × RPE; Laufpfad: pulsbasierte Last; stimmt: nein
- **gueltigkeitsbereich:** quelle: Woche mit allen Tagen, Ruhetage zählen; app: load.ts: ab 5 Tagen mit Eintrag; runMetrics.monotony: 7 Tage, fehlende Tage = 0, andere Lastgröße; stimmt: nein
- **rundung:** quelle: Art der SD nicht angegeben (in den gelesenen Texten); app: load.ts round 2 Stellen; Strain aus gerundeter Monotonie; befund: unkritisch
- **rechenprobe:** eingabe: Trainingstage 300,300,400,200,500, zwei Ruhetage; vier Tage je 300, drei Ruhetage; Rand: alle gleich; erwartet nach quelle: alle sieben Tage, Ruhe = 0: 1,38; 1,15; kein Wert; code ergibt: Tagebuch ohne Eintrag an Ruhetagen: 3,33; kein Wert (unter 5 Einträgen); kein Wert. Mit eingetragenen Ruhetagen: 1,38 und 1,15; gleich: nein
- **zitat richtig:** Foster 1998 30(7):1164-1168 und Foster et al. 2001 15(1):109-115 bei Crossref bestätigt; 2001 nicht gelesen
- **zusatzaussagen im register:** aussage: Keine allgemeinen Grenzwerte, nur individuell erkennbare; befund: belegt; fundstelle: Foster 1998, Abstract (individually identifiable thresholds) · aussage: Nur Tage mit Tagebucheintrag zählen; befund: falsch; fundstelle: gilt nur für das Tagebuch (load.ts:107-117), nicht für die Laufanalyse (runMetrics.ts:279-285: sieben Kalendertage, fehlende = 0). Eine Einheit ohne RPE zählt im Tagebuch als Last 0 und damit wie Ruhe · aussage: Session-Last = Dauer × Session-RPE; befund: belegt; fundstelle: Haddad 2017
- **urteil:** stimmt mit Auflage
- **vorschlag:** 1) Laufanalyse: fehlt die Monotonie (null), den Satz weglassen statt «0» zu zeigen (src/domain/runFinding.ts:119). 2) Tagebuch: Tage mit unbewerteter Einheit nicht als Last 0 einrechnen. 3) Neben den Wert die Zahl erfasster Tage und «Ruhetage bitte eintragen» stellen. 4) Register: beide Fassungen nennen; «ab fünf Einträgen» als Festlegung. Produktentscheid: ob der Wert erst bei sieben von sieben erfassten Tagen erscheint, wie es der Quelle entspräche.
- **dringlichkeit:** mittel
- **dringlichkeit grund:** Wer Ruhetage nicht einträgt, sieht eine mehr als doppelt so hohe Monotonie (3,33 statt 1,38) und entsprechend mehr Strain; die Laufanalyse zeigt «Monotonie 0», wenn es keinen Wert gibt.
- **Quelle:** Foster C 1998: [Monitoring training in athletes with reference to overtraining syndrome](https://doi.org/10.1097/00005768-199807000-00023) (Abstract; gelesen: abstract). Dort: -
- **Quelle:** Haddad M, Stylianides G, Djaoui L, Dellal A, Chamari K 2017: [Session-RPE method for training load monitoring](https://doi.org/10.3389/fnins.2017.00612) (Abschnitt «Session-RPE method: derived simple calculations» (CC BY), selbst nachgelesen; gelesen: teilweise). Dort: -
- **Endurteil:** Ein fehlender Tag ist unbekannt, die Entscheidung gegen stilles Auffüllen ist vertretbar und im Methodentext genannt («ab 5 erfassten Tagen»). Falsch ist die «0»: runFinding.ts:119 setzt mono = 0, wenn die Rechnung null liefert, etwa nach sieben lauffreien Tagen; der Text lautet dann «Monotonie 0». Zweitlesung: gleich im Kern; die Zweitlesung ergänzt das Beispiel 3,33 gegen 1,38 (nachgerechnet, stimmt)

## 30 acute_chronic_ratio

- **code:** src/domain/diary.ts:147 · src/domain/runMetrics.ts:270 · src/features/diary/DiaryScreen.tsx:135 · src/domain/runFinding.ts:118
- **register gleich code:** nein
- **gleichung in quelle:** keine Gleichung in den gelesenen Teilen
- **koeffizienten stimmen:** nicht pruefbar
- **einheiten:** quelle: Verhältnis; app: Verhältnis; stimmt: ja
- **gueltigkeitsbereich:** quelle: keine; app: Tagebuch: ab 14 Einträgen in 28 Tagen, geteilt wird aber immer durch 28 (diary.ts:145-154), fehlende Tage zählen als Last 0; Laufpfad: ab 35 Tagen seit dem ersten Lauf; stimmt: nein
- **rundung:** quelle: keine Rundungsvorschrift in der Quelle gelesen; app: Anzeige 2 Stellen; befund: unkritisch
- **rechenprobe:** eingabe: neues Tagebuch, jeden Tag 300 AU; Tag 13 / 14 / 18 / 21 / 24 / 27 / 28. Rand: 21 Tage erfasst, letzte 7 nicht; 7 Tage nur Schlaf, dann 7 Tage Training; erwartet nach quelle: keine Quelle; bei gleichbleibendem Training sachlich 1,00; code ergibt: kein Wert / 2,00 / 1,56 / 1,33 / 1,17 / 1,04 / 1,00. Rand: 0,00; 4,00; gleich: nein
- **zitat richtig:** Lolli: Band 53(15):921-922 stimmt (online 2017, Heft 2019); Impellizzeri 15(6):907-913 stimmt
- **zusatzaussagen im register:** aussage: Kein Beleg, dass Steuern Verletzungen verhindert; befund: belegt; fundstelle: Impellizzeri 2020, Abstract · aussage: Gekoppelte Form erzeugt Scheinkorrelationen; befund: belegt; fundstelle: Lolli, Titel (PMID 29101104) · aussage: Die beiden Fassungen sind nicht dieselbe Zahl; befund: belegt; fundstelle: Code
- **urteil:** Abweichung
- **vorschlag:** 1) Kleinste Lösung ohne neue Zahl: acuteChronic erst liefern, wenn der erste Tagebucheintrag mindestens 27 Tage vor dem Endtag liegt (Fenster ganz abgedeckt), wie es der Kommentar schon verspricht; die 14-Einträge-Grenze bleibt. Text diary.stats.ratioNeeds in allen 8 Sprachen anpassen («Verhältnis ab vier Wochen Tagebuch»). Prüffall tests/diary.spec.ts:98-105 bleibt gültig, einer für Tag 14 kommt dazu. 2) Lücken später: Zahl der erfassten Tage danebenstellen. Produktentscheid: ob nicht erfasste Tage als Ruhe zählen; das sollte für Verhältnis und Monotonie gleich sein.
- **dringlichkeit:** hoch
- **dringlichkeit grund:** Zwei Wochen lang sieht jeder, der neu und lückenlos erfasst, ein bis doppelt zu hohes Verhältnis ohne jede Laststeigerung; der Text nennt dabei «28 Tage».
- **erste vier wochen:** Tag 1–13: «Verhältnis ab 14 erfassten Tagen von 28». Tag 14–27 bei täglichem Eintrag und gleichbleibender Last: «Belastungsverhältnis 2,00 (7 zu 28 Tage)», fallend nach 28/Tag bis 1,04. Ab Tag 28: 1,00. Sichtbar im Tagebuch und im Cockpit.
- **widerspruch zur monotonie:** Ja. Dasselbe Tagebuch wird gegensätzlich gelesen: load.ts:104-106 sagt «Ein Tag ohne Eintrag ist nicht erfasst, nicht Ruhetag» und lässt ihn weg; diary.ts:132-134 zählt ihn als Last 0, auch Tage vor dem ersten Eintrag. Der Kommentar über acuteChronic («Null, solange keine vier Wochen da sind») beschreibt eine Sperre, die der Code nicht hat.
- **Quelle:** Lolli L, Batterham AM, Hawkins R, et al. 2019: [Mathematical coupling causes spurious correlation within the conventional acute-to-chronic workload ratio calculations](https://doi.org/10.1136/bjsports-2017-098110) (Titel; Editorial ohne Abstract; gelesen: abstract). Dort: -
- **Quelle:** Impellizzeri FM, Tenan MS, Kempton T, et al. 2020: [Acute:Chronic Workload Ratio: conceptual issues and fundamental pitfalls](https://doi.org/10.1123/ijspp.2019-0864) (Abstract; gelesen: abstract). Dort: -
- **Endurteil:** Mit dem echten Code nachgerechnet. Anzeigeorte: DiaryScreen.tsx:135 und 484-486, CockpitScreen.tsx:103. Verworfen: der Schlüssel «risk» in runFinding.ts ist nur ein interner Name, der Nutzer liest «Belastungsverhältnis … Beschreibend, keine Ampel». Der Laufpfad ist zu Beginn nicht betroffen (35 Tage ab erstem Lauf). Verwandt: das Lastband in readinessContext.ts:159-183 bildet den Bezug zu Beginn ebenfalls aus angebrochenen Wochen. Zweitlesung: gleich in der Rechnung; die Zweitlesung nannte die fehlenden Tage, nicht aber die Folge zu Beginn

## 31 run_volume_jump

- **code:** src/domain/runMetrics.ts:353
- **register gleich code:** ja
- **gleichung in quelle:** keine Gleichung
- **koeffizienten stimmen:** ja
- **einheiten:** quelle: km, %; app: km, %; stimmt: ja
- **gueltigkeitsbereich:** quelle: Laufanfänger, 2-Wochen-Zeitraum, Vergleich gegen <10 %; app: alle Läufer ab 30 km, gegen 4-Wochen-Schnitt; stimmt: nein
- **rundung:** quelle: keine Rundungsvorschrift in der Quelle gelesen; app: Vergleich ungerundet, Prozentanzeige ganzzahlig; befund: unkritisch
- **rechenprobe:** eingabe: Schnitt 30, Woche 39 / 39,5 / 45; Rand 28 km bei Schnitt 20; erwartet nach quelle: (Festlegung) >30 %: 39 nein, 39,5 ja; code ergibt: 39 null; 39,5 -> 32 %; 45 -> 50 %; 28 null; gleich: ja
- **zitat richtig:** 44(10):739-747 stimmt
- **zusatzaussagen im register:** aussage: HR 1,59; KI 0,96-2,66; nicht signifikant; befund: belegt; fundstelle: Abstract · aussage: Explorative Kohorte mit Laufanfängern; befund: belegt; fundstelle: Abstract · aussage: Vergleichsbasis und 30 km sind Festlegungen; befund: belegt; fundstelle: Abstract nennt beides nicht
- **urteil:** stimmt mit Auflage
- **vorschlag:** Im note 'gegenüber unter 10 %' ergänzen; Nutzertext nicht als belegte Schwelle für Geübte lesen lassen.
- **dringlichkeit:** niedrig
- **Quelle:** Nielsen RØ, Parner ET, Nohr EA, et al. 2014: [Excessive progression in weekly running distance and risk of running-related injuries](https://doi.org/10.2519/jospt.2014.5164) (Abstract; gelesen: abstract). Dort: 30 %
- **Endurteil:** Beide Abstract-Lesungen stimmen überein; Code (runMetrics.ts:353-359) entspricht der Beschreibung. Angezeigt wird nur «+x %» über dem Wochenbalken (RunsDashboard.tsx:299-303), ohne Risikoaussage. Zweitlesung: gleich

## 32 run_taper_projection

- **code:** src/domain/runMetrics.ts:298
- **register gleich code:** ja
- **gleichung in quelle:** keine Gleichung
- **koeffizienten stimmen:** ja
- **einheiten:** quelle: Trainingsumfang; app: Last (pulsbasiert, enthält Intensität); stimmt: nein
- **gueltigkeitsbereich:** quelle: Umfang exponentiell, Intensität gehalten; app: ein Schritt auf 55 % ab Renntag-14 bis einschließlich Renntag (15 Tage); taperProjection wird von keinem Bildschirm aufgerufen, nur von Prüffällen; stimmt: nein
- **rundung:** quelle: keine Rundungsvorschrift in der Quelle gelesen; app: keine; befund: unkritisch
- **rechenprobe:** eingabe: Basislast 100; Rand Renntag in der Vergangenheit; erwartet nach quelle: Restlast 40-59 je Umfang; code ergibt: 55; null; gleich: ja
- **zitat richtig:** 39(8):1358-1365 (Europe PMC, PMID 17762369) stimmt
- **zusatzaussagen im register:** aussage: zwei Wochen, 41-60 %, Intensität gehalten; befund: belegt; fundstelle: Abstract · aussage: Sprung statt exponentiell ist Vereinfachung; befund: belegt; fundstelle: Code
- **urteil:** stimmt mit Auflage
- **vorschlag:** Kein Eingriff in die Rechnung. Im Register «derzeit nicht angezeigt» vermerken oder die ungenutzte Funktion entfernen; im Hinweis ergänzen, dass die Last statt des Umfangs sinkt und der Renntag mitzählt.
- **dringlichkeit:** niedrig
- **Quelle:** Bosquet L, Montpetit J, Arvisais D, Mujika I 2007: [Effects of tapering on performance: a meta-analysis](https://doi.org/10.1249/mss.0b013e31806010e0) (Abstract; gelesen: abstract). Dort: 41-60 %, 2 Wochen
- **Endurteil:** In src gibt es nur die Definition (runMetrics.ts:298). Der Nutzer sieht den Wert nicht. Zweitlesung: gleich

## 33 lactate_threshold_4mmol

- **code:** src/lib/metrics/endurance.ts:118 · src/data/testCatalogSportSpecific.ts:596
- **register gleich code:** ja
- **gleichung in quelle:** lineare Interpolation in keiner gelesenen Quelle
- **koeffizienten stimmen:** nicht pruefbar
- **einheiten:** quelle: mmol/l; W oder km/h; app: ebenso; stimmt: ja
- **gueltigkeitsbereich:** quelle: Stufenprotokoll (Dauer beeinflusst Kurve); app: Funktion wird von keinem Bildschirm aufgerufen; lactate_step_test erfasst die Schwellengeschwindigkeit direkt und lässt das Schwellenmodell offen; stimmt: nein
- **rundung:** quelle: keine Rundungsvorschrift in der Quelle gelesen; app: keine; befund: unkritisch
- **rechenprobe:** eingabe: 200/1,5 250/2,5 300/3,9 350/6,0; Rand erste Stufe 4,5 dann 2 und 3; erwartet nach quelle: 302,38 W; kein Wert; code ergibt: 302,38 W; null; gleich: ja
- **zitat richtig:** 6(3):117-130 stimmt
- **zusatzaussagen im register:** aussage: Bei Ausdauertrainierten liegt das MLSS oft unter 4 mmol/l; befund: nicht pruefbar; fundstelle: gestützt nur indirekt durch Płoszczyca 2020 (Leistung an 4 mmol/l über MLSS) · aussage: individuelle Schwelle braucht mehr Stufen und Kurvenanpassung; befund: nicht pruefbar; fundstelle: nicht nachgesucht
- **urteil:** nicht am Original prüfbar
- **vorschlag:** Registereintrag als 'derzeit nicht angezeigt' markieren oder die Funktion anschliessen; Referenz um Wackerhage 2022 ergänzen.
- **dringlichkeit:** niedrig
- **Quelle:** Heck H, Mader A, Hess G, et al. 1985: [Justification of the 4-mmol/l lactate threshold](https://doi.org/10.1055/s-2008-1025824) (kein Abstract; Volltext nicht frei; gelesen: sekundaer). Dort: -
- **Quelle:** Wackerhage H, Gehlert S, Schulz H, et al. 2022: [Lactate thresholds and the simulation of human energy metabolism](https://doi.org/10.3389/fphys.2022.899670) (Abschnitte zu Mader 1976 und Heck 1985 (CC BY); gelesen: teilweise). Dort: 4 mmol/l
- **Quelle:** Płoszczyca K, Jazic D, Piotrowicz Z, et al. 2020: [Comparison of maximal lactate steady state with anaerobic threshold ... 3-minute stages in elite cyclists](https://doi.org/10.1186/s13102-020-00219-3) (Ergebnisse und Diskussion (CC BY); gelesen: teilweise). Dort: mittlere Differenz -43 W
- **Endurteil:** powerAtLactateThreshold (endurance.ts:118) hat in src keinen Aufrufer, nur Prüffälle; keine Anzeige beim Nutzer. Zweitlesung: gleich

## 34 readiness_band

- **code:** src/domain/readinessContext.ts:35 · src/domain/readinessContext.ts:165 · src/domain/readinessContext.ts:184
- **register gleich code:** nein
- **gleichung in quelle:** keine für /z/>1
- **koeffizienten stimmen:** nicht pruefbar
- **einheiten:** quelle: HRV: ln rMSSD; app: HRV: RMSSD in ms, nicht logarithmiert; stimmt: nein
- **gueltigkeitsbereich:** quelle: HRV, Ausdauersportler; app: alle Selbstangaben, Last, HRV, Ruhepuls; Einzelwert bis 2 Tage alt; stimmt: nein
- **rundung:** quelle: keine Rundungsvorschrift in der Quelle gelesen; app: z auf 1 Stelle angezeigt, Status aus ungerundetem z; befund: unkritisch
- **rechenprobe:** eingabe: Schlaf 6,7,8,7,6,8,7 und heute 5,4; Rand 7×7,0 und 3,5; 6 Werte; erwartet nach quelle: Median 7, MAD×1,4826=1,48, z=-1,08; Untergrenze 0,25; unter 7 keine Bandbreite; code ergibt: below; below mit scaleFloored; insufficient; gleich: ja
- **zitat richtig:** kein Zitat (provisional)
- **zusatzaussagen im register:** aussage: Literatur empfiehlt ln RMSSD und 7-Tage-Mittel; befund: belegt; fundstelle: Plews 2012 Abstract (Fallstudie) · aussage: das wäre die belegte Fassung; befund: nicht pruefbar; fundstelle: Plews 2012 ist ein Fallvergleich an zwei Personen, Vesterinen 2016 nennt im Abstract keine Zahl; «belegte Fassung» ist zu stark
- **urteil:** Festlegung der App
- **vorschlag:** Vorläufig lassen. Register ergänzen: Untergrenze der Streuung je Größe (minScale, readinessContext.ts:62-71), jüngster Wert höchstens 2 Tage alt, Wochenlast gegen gleitende Wochensummen der Tage 7 bis 34 zurück. HRV auf ln RMSSD und 7-Tage-Mittel umzustellen ist ein Produktentscheid; eine Grenze dafür erst aus dem Volltext übernehmen, hier keine Zahl vorgeschlagen.
- **dringlichkeit:** mittel
- **dringlichkeit grund:** Die Einordnung «unter/über deiner Bandbreite» beruht auf selbst gesetzten Grenzen; sie ist als vorläufig gekennzeichnet und im Profil offengelegt.
- **Quelle:** Plews DJ, Laursen PB, Kilding AE, Buchheit M 2012: [Heart rate variability in elite triathletes ... A case comparison](https://doi.org/10.1007/s00421-012-2354-4) (Abstract; gelesen: abstract). Dort: 7 Tage
- **Quelle:** Plews DJ, Laursen PB, Stanley J, et al. 2013: [Training adaptation and heart rate variability in elite endurance athletes](https://doi.org/10.1007/s40279-013-0071-8) (Abstract; gelesen: abstract). Dort: -
- **Quelle:** Vesterinen V, Nummela A, Heikura I, et al. 2016: [Individual endurance training prescription with heart rate variability](https://doi.org/10.1249/mss.0000000000000910) (Abstract; gelesen: abstract). Dort: Grenze im Abstract nicht beziffert
- **Endurteil:** Am Code bestätigt: minScale greift in evaluate (Zeile 212), das steht nicht im Register. Der Registertext samt Hinweis ist im Profil sichtbar. Zweitlesung: abweichend: die Zweitlesung fand, dass Register und Code nicht deckungsgleich sind; bestätigt

## 35 e1rm_block_compare

- **code:** src/domain/training.ts:178 · src/domain/training.ts:190 · src/features/training/TrainingScreen.tsx:200 · src/domain/cockpit.ts:143 · src/domain/insightEngine.ts:463
- **register gleich code:** ja
- **gleichung in quelle:** keine für 1 %
- **koeffizienten stimmen:** nicht pruefbar
- **einheiten:** quelle: %; app: %; stimmt: ja
- **gueltigkeitsbereich:** quelle: keine; app: je Block ab 2 Einheiten, Sätze bis 10 Wdh+RIR; stimmt: ja
- **rundung:** quelle: keine Rundungsvorschrift in der Quelle gelesen; app: Verdikt ungerundet, Anzeige gerundet; befund: unkritisch
- **rechenprobe:** eingabe: Block 100 gegen 100,9 und gegen 101; erwartet nach quelle: Festlegung: <1 % unverändert; code ergibt: unchanged; up; gleich: ja
- **zitat richtig:** kein Zitat
- **zusatzaussagen im register:** aussage: 1-%-Grenze ohne Quelle; befund: belegt; fundstelle: keine gefunden · aussage: liegt unter der üblichen Tagesschwankung; befund: nicht pruefbar; fundstelle: Für das geschätzte 1RM keine Quelle zur Tagesschwankung gefunden. Median-CV 4,2 % (Grgic 2020) gilt für das gemessene 1RM und ist nicht übertragbar. Eigene Rechnung: eine Wiederholung bzw. ein RIR mehr verschiebt den e1RM um 2,5–3,0 % · aussage: change.ts rechnet 1,96·√2·typischer Fehler; befund: falsch; fundstelle: change.ts:168-172 rechnet mit eigener Streuung t(0,975; df) · s · √(1/m + 1/k); 1,96 nur bei veröffentlichtem Messfehler (change.ts:196)
- **urteil:** Festlegung der App
- **vorschlag:** In `blockCompare` die feste Grenze streichen und die vorhandenen Funktionen aus change.ts nutzen, ohne neue Zahl: (1) je Trainingstag ein Bestwert, zeitlich sortiert, je Block; (2) `limit = detectionLimit(ownScatter(prev), prev.length, schritt, cur.length)`: der vierte Parameter `valueCount` ist genau für ein Mittel gegen ein Mittel da; `judgeDifference` passt hier nicht, weil es ihn nicht weiterreicht; (3) `schritt` = e1RM-Änderung durch eine Wiederholung bei der zuletzt benutzten Last (Last/30, folgt aus der schon verwendeten Formel); ohne ihn gäbe es bei lauter gleichen Sätzen kein Urteil; (4) /Differenz/ > limit: «up»/«down», sonst «within_noise»; weniger als MIN_POINTS_FOR_ERROR (4) Trainingstage im früheren Block: kein Urteil, nur die beiden Mittel und die Differenz zeigen; BLOCK_MIN_SESSIONS gilt weiter für den jüngsten Block. Text statt «unverändert»: «kein Unterschied über deine übliche Schwankung hinaus» (alle 8 Sprachen). BLOCK_THRESHOLD entfällt. Anzupassen: tests/training.spec.ts:64-77 und der Vergleichsnachbau in tests/r11Performance.spec.ts:27.
- **dringlichkeit:** hoch
- **dringlichkeit grund:** Nutzer sieht Auf/Ab- und Plateau-Urteile, die innerhalb der Tagesschwankung liegen; im Code nicht als vorläufig markiert (nur im Register).
- **registertext vorschlag:** metricKey: e1rm_block_compare; source: provisional (bleibt, weil 28 Tage und die Mindestzahlen Festlegungen sind); reference: –; formula: Mittel der besten e1RM je Trainingstag der letzten 28 Tage gegen die 28 davor; belastbar erst über t(0,975; df) · s · √(1/n₁ + 1/n₂), mindestens über einer Wiederholung (Last/30); s aus den Differenzen aufeinanderfolgender Einheiten des früheren Blocks; note: Eigene Streuung wie in change.ts, ab vier Trainingstagen im früheren Block; darunter kein Urteil. Fensterlänge und Mindestzahlen sind Festlegungen dieser App. Innerhalb der Schwankung heißt nicht «gleich geblieben». Veröffentlichte Werte zum gemessenen 1RM gelten nicht für den geschätzten.; berichtigung: Der heutige Hinweis nennt als Ersatz «1,96 · √2 · typischer Fehler wie in change.ts»; für die eigene Streuung rechnet change.ts inzwischen mit t und √(1 + 1/k).
- **grenzen des vorschlags:** Wechsel zwischen schweren und leichten Tagen vergrößert s: die Regel wird dann vorsichtiger, nicht falscher. Bei wenigen Einheiten erkennt sie wenig: angenommene Streuung 3 %, echte Zunahme 5 %: bei 4 + 4 Einheiten in 29 %, bei 8 + 8 in 76 % der Fälle.
- **abgleich:** Nein. Die 1 % haben keine Quelle. Der Wert 4,2 % (Grgic 2020) ist NICHT übertragbar und darf nicht als Schwelle oder als `sem` eingesetzt werden: er gilt für das gemessene, nicht für das aus Wdh. + RIR geschätzte 1RM; für einen Einzeltest, nicht für ein Blockmittel; er ist ein Median über Studien und Übungen mit der Spanne 0,5–12,1 %; mit Krafterfahrung ist der Median 3,3 %, ohne 5,5 %. Er taugt nur als Hinweis, dass 1 % zu eng ist. Zur Wiederholbarkeit des e1RM aus Wdh. + RIR im Trainingslog wurde auch in der Nachsuche keine passende Quelle gefunden. Eine Wiederholung RIR mehr oder weniger verschiebt den e1RM bereits um 2,5–3,0 % (1/(30 + Wdh + RIR), eigene Rechnung), Restwiederholungen werden im Mittel um 0,95 unterschätzt (Halperin 2021).
- **schwellenregister:** training-block-threshold
- **Quelle:** Grgic, Lazinica, Schoenfeld, Pedisic 2020: [Test-Retest Reliability of the One-Repetition Maximum (1RM) Strength Assessment: a Systematic Review](https://doi.org/10.1186/s40798-020-00260-z) (Abstract/Results (CC BY); gelesen: teilweise). Dort: CV 0,5-12,1 %, Median 4,2 %
- **Quelle:** Halperin, Malleron, Har-Nir, Androulakis-Korakakis et al. 2021: [Accuracy in Predicting Repetitions to Task Failure in Resistance Exercise: A Scoping Review and Exploratory Meta-analysis](https://doi.org/10.1007/s40279-021-01559-x) (Abstract; gelesen: abstract). Dort: 0,95 Wdh.; Streuung zwischen Personen 1,45 Wdh.
- **Endurteil:** Am Code bestätigt: training.ts:178 und 219; sichtbar in TrainingScreen.tsx:200-203. Abgeschwächt: «x % über/unter den 4 davor» ist eine richtige Zahl ohne Wertung; unbelegt ist das Wort «unverändert» und die Trennlinie. Simulation ohne jede echte Veränderung (angenommene Streuung je Einheit 1–4,2 %, 4 + 4 Einheiten): die 1-%-Regel meldet in 16–74 % der Fälle auf/ab, die neue Regel in rund 4 %. Der Registereintrag räumt den Mangel selbst ein. Zweitlesung: gleich; Einschränkung auf das gemessene 1RM bestätigt

## 36 hrv_artifact_rule

- **code:** src/domain/hrv.ts:46 · src/domain/hrv.ts:113 · src/domain/hrv.ts:144
- **register gleich code:** ja
- **gleichung in quelle:** keine für 20 % / 300-2000 ms
- **koeffizienten stimmen:** nicht pruefbar
- **einheiten:** quelle: ms, %; app: ms, %; stimmt: ja
- **gueltigkeitsbereich:** quelle: -; app: kurze Ruhemessung; stimmt: ja
- **rundung:** quelle: keine Rundungsvorschrift in der Quelle gelesen; app: Artefaktanteil auf 0,1 % gerundet vor Vergleich > 5; befund: 5,04 % gilt als 5,0
- **rechenprobe:** eingabe: Auswerteteil mit 90 sauberen Schlägen (980/1020 ms, Puls 60, RMSSD 40): a) sauber, b) davor ein Schlag 500 ms, c) davor 1800 ms, d) davor 250 ms, e) derselbe 500-ms-Schlag in der Mitte, f) 70 Schläge um 1000, dann 20 zu 750 ms, g) wie b mit 270 Schlägen; erwartet nach quelle: keine Quelle; sachlich: ein verworfener Schlag, RMSSD 40, Puls 60 (a–e, g); code ergibt: a) 40 ms, Puls 60. b) 90 von 91 verworfen, 98,9 % Artefakte, 1 s ausgewertet, kein RMSSD, Ruhepuls 120, «too_short». c) ebenso, Ruhepuls 33. d) und e) 40 ms, Puls 60, 1,1 % Artefakte. f) 22,2 % Artefakte, kein RMSSD, «too_many_artifacts». g) 99,6 %, kein RMSSD, Ruhepuls 120; gleich: nein
- **zitat richtig:** nur 'z. B.'-Verweis; Titel/Autoren stimmen
- **zusatzaussagen im register:** aussage: In der HRV-Praxis üblich; befund: nicht pruefbar; fundstelle: für 20 % und 300-2000 ms keine Quelle gelesen; 5 % nur als Softwareempfehlung (sekundär) · aussage: Zu ersetzen durch Lipponen & Tarvainen 2019; befund: belegt; fundstelle: Verfahren existiert (Abstract); Schwellenformeln nur im Volltext, nicht gelesen
- **urteil:** Festlegung der App
- **vorschlag:** 1) Bei abgelehnter Messung keinen Ruhepuls zeigen (hrv.ts: meanHr null, wenn rejected). 2) validBeats: als Startbezug den Median der Intervalle im gültigen Bereich nehmen statt des ersten Schlags; keine neue Zahl. Probe: Fälle b, c und ein atemvariabler Verlauf (700–1100 ms) verwerfen dann je 1 statt 90, 90 und 100 Schläge; der vorhandene Prüffall mit [800, 1300, 810, 250, 820] bleibt gleich. HRV_VERSION erhöhen. Ein echter Pegelsprung mitten in der Messung (Fall f) führt weiter zur Ablehnung; das ist die vorsichtige Seite. 3) Text «In der HRV-Praxis üblich» abschwächen: 5 % ist eine Empfehlung im Handbuch einer Auswertesoftware, für 20 % und 300–2000 ms ist keine Quelle gelesen.
- **dringlichkeit:** mittel
- **dringlichkeit grund:** Kein falscher HRV-Wert und nichts Falsches gespeichert, aber ein falscher Ruhepuls auf dem Bildschirm, ein irreführender Ablehnungsgrund und eine unnötig verworfene Messung; tritt nur auf, wenn gerade der erste ausgewertete Schlag gestört ist.
- **was der nutzer sieht:** Abbruch, kein falscher HRV-Wert: «—» beim RMSSD und kein Speichern-Knopf. Aber daneben steht ein falscher Ruhepuls (im Beispiel 120 statt 60 bpm, aus dem einen Fehlschlag gerechnet), «98,9 % Artefakte» und als Grund «Zu wenig verwertbare Schläge», obwohl 90 gute Schläge vorlagen. Gespeichert wird nichts davon (HrvMeasureScreen.tsx:148-149).
- **Quelle:** Lipponen JA, Tarvainen MP 2019: [A robust algorithm for heart rate variability time series artefact correction using novel beat classification](https://doi.org/10.1080/03091902.2019.1640306) (Abstract; gelesen: abstract). Dort: -
- **Quelle:** Alcantara JMA et al. 2020: [Impact of using different levels of threshold-based artefact correction ...](https://doi.org/10.3390/jcm9020325) (Diskussion (CC BY); gelesen: sekundaer). Dort: 5 %
- **Quelle:** Bourdillon N, Yazdani S, Vesin JM, et al. 2022: [RMSSD is more sensitive to artifacts than frequency-domain parameters](https://doi.org/10.52082/jssm.2022.260) (Abstract; gelesen: abstract). Dort: 0,9 %
- **Endurteil:** Mit dem echten Code ausgeführt. Ursache hrv.ts:114-126: der erste Schlag im Bereich 300–2000 ms gilt ungeprüft als Bezug, danach wird alles mit mehr als 20 % Abstand verworfen und der Bezug nie erneuert. Der Ruhepuls wird in hrv.ts:154 und 161 auch bei Ablehnung berechnet und in HrvMeasureScreen.tsx:276 im Ergebnis gezeigt. Zweitlesung: gleich (beide fanden den hängenbleibenden Bezug)

## 37 critical_speed_m_s

- **code:** src/domain/fieldPhysiology.ts:80 · src/domain/fieldPhysiology.ts:119 · src/data/testCatalogFieldV2.ts:76 · src/domain/sportModule.ts:117 · src/data/sportModules.ts:160
- **register gleich code:** nein
- **gleichung in quelle:** d = CS·t + D′ (Original nicht gelesen); 3MT: CS = Geschwindigkeit der letzten 30 s
- **koeffizienten stimmen:** ja
- **einheiten:** quelle: m, s, m/s; app: ebenso; stimmt: ja
- **gueltigkeitsbereich:** quelle: Feld: 3 maximale Läufe von etwa 3-12 min, 30 min Pause; app: Testpfad: 2-15 min geprüft; Sportmodul (sportModule.criticalSpeed): 1,5 mi, 2 mi, 5 km, Cooper, bis 90 Tage auseinander, ohne 2-15-min-Prüfung; stimmt: nein
- **rundung:** quelle: keine Rundungsvorschrift in der Quelle gelesen; app: derive.ts put(): 3 Nachkommastellen; Sportmodul ungerundet; befund: unkritisch
- **rechenprobe:** eingabe: Cooper 2800 m/720 s + 5 km 1500 s; Testpfad 3MT 900 m gesamt, 750 m bei 150 s; erwartet nach quelle: 5-km-Lauf von 25 min zählt laut Register nicht -> kein Wert; CS 5,0 m/s; code ergibt: Sportmodul: CS 2,82 m/s, D′ 769 m; 3MT 5,0 m/s; gleich: nein
- **zitat richtig:** Galbraith 9(6):931-935 und Pettitt 33(6):426-431 stimmen; Monod 8(3):329-338
- **zusatzaussagen im register:** aussage: Schätzfehler gegen Laufband 0,14 m/s; befund: belegt; fundstelle: Galbraith Abstract · aussage: kein Messfehler zwischen Testtagen; befund: belegt; fundstelle: Für 0,14 m/s richtig (Schätzfehler gegen das Laufband). Unvollständig: derselbe Abstract nennt für Wiederholungen CV 0,4 % (0,3–0,8 %), 10 Läufer · aussage: CS rund 8 % über MLSS (Nixon); befund: belegt; fundstelle: 16,4 gegen 15,2 km/h · aussage: Läufe unter 2 min zählen nicht (Fenster 2-15 min); befund: falsch; fundstelle: gilt nicht für sportModule.criticalSpeed (nach oben offen)
- **urteil:** Abweichung
- **vorschlag:** Kleinste Lösung: in src/domain/sportModule.ts:117 nur Läufe zwischen CS_MIN_SECONDS und CS_MAX_SECONDS (120–900 s, vorhanden in fieldPhysiology.ts) zulassen; besser eine gemeinsame Rechnung über criticalSpeedFromRuns (§16). Folge: 5-km-Läufe über 15 min zählen nicht mehr; ohne zweiten Lauf im Fenster keine Zahl. Register: CV 0,4 % als Wiederholstreuung ergänzen, nicht als Schwelle verwenden (10 männliche Läufer).
- **dringlichkeit:** hoch
- **dringlichkeit grund:** Die App zeigt eine kritische Geschwindigkeit samt Tempobereichen aus Läufen, die nach ihrer eigenen Regel nicht zählen; ein 5-km-Lauf dauert meist länger als 15 min.
- **Quelle:** Galbraith A, Hopker J, Lelliott S, et al. 2014: [A single-visit field test of critical speed](https://doi.org/10.1123/ijspp.2013-0507) (Abstract; gelesen: abstract). Dort: 0,14 m/s; CV 0,4 %
- **Quelle:** Nixon RJ, Kranen SH, Vanhatalo A, Jones AM 2021: [Steady-state VO2 above MLSS: evidence that critical speed better represents maximal metabolic steady state](https://doi.org/10.1007/s00421-021-04780-8) (Abstract und Ergebnisse (CC BY); gelesen: teilweise). Dort: rund 7,9 % (eigene Rechnung)
- **Quelle:** Pettitt RW, Jamnick N, Clark IE 2012: [3-min all-out exercise test for running](https://doi.org/10.1055/s-0031-1299749) (Abstract; gelesen: abstract). Dort: 4,46 gegen 4,55 m/s
- **Quelle:** Lipková L, Struhár I, Krajňák J, Puda D 2025: [Field-based tests for determining critical speed among runners and its practical application: a systematic review](https://doi.org/10.3389/fspor.2025.1520914) (Tabelle der Protokolle (CC BY); gelesen: sekundaer). Dort: 30 s
- **Quelle:** Monod H, Scherrer J 1965: [The work capacity of a synergic muscular group](https://doi.org/10.1080/00140136508930810) (nur bibliografisch geprüft, 8(3):329-338; gelesen: sekundaer). Dort: -
- **Endurteil:** Nachgerechnet: Cooper 2800 m + 5 km in 25:00 ergibt (5000−2800)/(1500−720) = 2,82 m/s, D′ 769 m; angezeigt in SportModuleScreen.tsx:90-120 bei Laufen und Triathlon. Die Erstlesung zu cs_intensity_domains (formeln-4) fand unabhängig dasselbe. Zweitlesung: abweichend: die Zweitlesung prüfte nur den Testpfad (dort stimmt alles) und nicht das Sportmodul; Befund am Code bestätigt

