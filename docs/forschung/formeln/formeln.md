# Formelregistratur gegen die Originalquellen

KI-Lesung in zwei getrennten Durchgängen mit abschließendem Urteil. Freigegeben oder eingebaut ist damit nichts; der Code wurde nicht geändert. «Abstract» oder «sekundär» heißt: der Volltext wurde nicht gelesen.

Fertig: 51 von 51.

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
| 13 | `fuel_carbs_g_per_kg` | stimmt mit Auflage | niedrig |
| 14 | `fuel_sport_carbs_g_per_kg` | Festlegung der App | hoch |
| 15 | `run_vdot` | nicht am Original prüfbar | niedrig |
| 16 | `run_race_riegel` | stimmt mit Auflage | hoch |
| 17 | `run_form_banister` | nicht am Original prüfbar | mittel |
| 18 | `run_load` | Festlegung der App | niedrig |
| 19 | `run_threshold_hr` | Festlegung der App | mittel |
| 20 | `run_pace_same_hr` | Festlegung der App | niedrig |
| 21 | `run_intensity_rules` | Festlegung der App | hoch |
| 22 | `fuel_load_level` | Festlegung der App | niedrig |
| 23 | `intra_carbs_g_per_h` | Abweichung | hoch |
| 24 | `sweat_rate_l_per_h` | Abweichung | hoch |
| 25 | `hrv_rmssd_ms` | stimmt mit Auflage | mittel |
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
| 38 | `d_prime_m` | stimmt mit Auflage | niedrig |
| 39 | `cs_see_m` | Festlegung der App | niedrig |
| 40 | `mas_kmh` | stimmt | niedrig |
| 41 | `vo2max_ift_ml_kg_min` | stimmt mit Auflage | hoch |
| 42 | `ruffier_index` | Abweichung | niedrig |
| 43 | `dickson_index` | stimmt mit Auflage | niedrig |
| 44 | `stair_power_w` | stimmt mit Auflage | niedrig |
| 45 | `rsi_m_s` | stimmt mit Auflage | niedrig |
| 46 | `bosco_power_w_per_kg` | stimmt mit Auflage | niedrig |
| 47 | `pmax_w_per_kg_fv` | stimmt mit Auflage | mittel |
| 48 | `speed_reserve_ratio` | stimmt mit Auflage | niedrig |
| 49 | `eccentric_utilization_ratio` | stimmt mit Auflage | niedrig |
| 50 | `cs_intensity_domains` | Abweichung | hoch |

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

## 13 fuel_carbs_g_per_kg

- **code:** src/domain/fueling.ts:44 · src/domain/fueling.ts:56 · src/domain/fueling.ts:85
- **register gleich code:** ja
- **gleichung in quelle:** Thomas: 3–5 / 5–7 / 6–10 / 8–12 g/kg/d; Protein 1,2–2,0 g/kg/d. Morton: Knickpunkt 1,62 (95 %-KI 1,03–2,20) g/kg/d.
- **koeffizienten stimmen:** ja
- **einheiten:** quelle: g je kg Körpermasse und Tag; app: g/kg/d × kg = g/d; stimmt: ja
- **gueltigkeitsbereich:** quelle: Kohlenhydrate: Athleten, Stufen nach Dauer und Intensität. Protein 1,6: Krafttraining gesunder Erwachsener.; app: alle Sportarten; Protein 1,6–2,2 auch für Ausdauer; stimmt: nein
- **rundung:** quelle: keine; app: Math.round je Grenze nach Multiplikation (fueling.ts); befund: unkritisch
- **rechenprobe:** eingabe: 70 kg, moderat; Rand: Gewicht 0; erwartet nach quelle: KH 350–490 g; Protein nach Thomas 84–140 g, nach Morton-KI bis 154 g; code ergibt: KH 350–490 g; Protein 112–154 g; Gewicht ≤0 → null; gleich: ja
- **zitat richtig:** Thomas 2016 MSSE und Morton (BJSM 52:376–384) per DOI aufgelöst; Protein-Spanne 1,6–2,2 stammt nicht aus Thomas. Burke 2011 nur Abstract: trägt die Tagesspannen hier nicht nachgewiesen.
- **zusatzaussagen im register:** aussage: Spannen, keine Ziele; befund: belegt; fundstelle: Thomas, Vorbemerkung zur Tabelle: individuell anzupassen · aussage: 2,2 als obere Grenze; befund: belegt; fundstelle: Morton: obere Grenze des 95 %-KI, kein empfohlener Höchstwert; Regression p=0,079
- **urteil:** stimmt mit Auflage
- **vorschlag:** Behalten. Im Register und im Nutzertext ergänzen: Das Proteinband stammt aus Daten zum Krafttraining (Morton); 2,2 ist der obere Rand des Vertrauensbereichs, keine Empfehlung der Autoren. Thomas nennt 1,2–2,0. Der Wechsel auf 1,6–2,2 war ein Produktentscheid des Auftraggebers und bleibt bei ihm.
- **dringlichkeit:** niedrig
- **dringlichkeit grund:** Zahlen stehen in den genannten Quellen; nur die Geltung des Proteinbands ist zu weit
- **Quelle:** Thomas, Erdman, Burke 2016: [Nutrition and Athletic Performance (gelesen: freie Fassung der Dietitians of Canada)](https://doi.org/10.1249/MSS.0000000000000852) (Tabelle Kohlenhydrate (Daily needs; during exercise); Abschnitt Protein; Hydration; gelesen: teilweise). Dort: wie beschrieben
- **Quelle:** Morton, Murphy, McKellar, Schoenfeld u. a. 2018: [A systematic review, meta-analysis and meta-regression of the effect of protein supplementation on resistance training-induced gains in muscle mass and strength in healthy adults](https://doi.org/10.1136/bjsports-2017-097608) (Results; Abb. 5 (segmentierte Regression); Korrektur 10.1136/bjsports-2017-097608corr1 vorhanden, nicht gelesen; gelesen: teilweise). Dort: 1,62 (1,03–2,20)
- **Quelle:** Burke, Hawley, Wong, Jeukendrup 2011: [Carbohydrates for training and competition](https://doi.org/10.1080/02640414.2011.585473) (Abstract; gelesen: abstract). Dort: 30–60; bis 90 g/h
- **Endurteil:** Tabelle und Knickpunkt am Text geprüft. Knickpunktregression nicht signifikant (p = 0,079). Zweitlesung: gleich

## 14 fuel_sport_carbs_g_per_kg

- **code:** src/data/fuelRules.ts:138 · src/data/fuelRules.ts:165 · src/domain/fuel.ts:20 · src/domain/fuel.ts:36 · src/features/nutrition/FuelingPanels.tsx:227
- **register gleich code:** nein
- **gleichung in quelle:** keine Disziplintabelle in Thomas; einzelne Disziplinquellen siehe quellen
- **koeffizienten stimmen:** nein
- **einheiten:** quelle: g/kg/d; app: g/kg/d × kg; stimmt: ja
- **gueltigkeitsbereich:** quelle: Schwimmen 3–10; Ultra typisch 5–8 (7–10 bei hohem Umfang); Rudern und Allgemein nach Trainingslast; app: Schwimmen 5–8, Marathon/Ultra 6–10, Rad 5–12, Rudern 5–8, Lauf 5–10 km 5–8, Triathlon 5–10/6–12; stimmt: nein
- **rundung:** quelle: keine; app: Math.round der Grammwerte (fuel.ts); befund: unkritisch
- **rechenprobe:** eingabe: 70 kg, Schwimmen; Rand: ohne Regel; erwartet nach quelle: Shaw: 210–700 g; code ergibt: 350–560 g; ohne Regel null; gleich: nein
- **zitat richtig:** Regeln nennen thomas2016 und burke2011 als sourceIds; Thomas enthält keine Disziplinspannen.
- **zusatzaussagen im register:** aussage: aus den Konsensuspapieren auf die Disziplin übertragen, nicht am Primärtext geprüft; befund: belegt; fundstelle: Stimmt: Thomas gliedert nach Trainingslast, nicht nach Disziplin · aussage: Register nennt nur Ausdauer; befund: falsch; fundstelle: Code führt zusätzlich Regeln für Kampfsport, Fechten und Spielsport (fuelRules.ts) · aussage: Anzeige «Evidenz hoch · Konsensuspapier · Gleiche Sportart» (Code, nicht Register); befund: falsch; fundstelle: src/features/nutrition/FuelingPanels.tsx:227; src/data/fuelRules.ts:149–152
- **urteil:** Festlegung der App
- **vorschlag:** 1. Abzeichen richtigstellen: src/features/nutrition/FuelingPanels.tsx:227 und :289 übergeben die Zuordnung der Disziplin (same_sport) statt der Belegnähe der Regel (evidence.specificity). 2. Evidenzstärke in src/data/fuelRules.ts nicht als «hoch» führen, solange die Spanne übertragen ist. 3. Produktentscheid: Disziplinspannen durch die belegten Laststufen nach Thomas ersetzen, oder Schwimmen auf 3–10 (Shaw 2014) und Ultra auf 5–8 bzw. 7–10 bei hohem Umfang (ISSN 2019) setzen. Für Triathlon wurde keine disziplineigene Quelle gelesen.
- **dringlichkeit:** hoch
- **dringlichkeit grund:** Die App zeigt «Evidenz hoch», «Konsensuspapier» und «Gleiche Sportart» an Spannen, die in den gelesenen Konsensuspapieren nicht für diese Disziplin stehen
- **Quelle:** Thomas, Erdman, Burke 2016: [Nutrition and Athletic Performance (gelesen: freie Fassung der Dietitians of Canada)](https://doi.org/10.1249/MSS.0000000000000852) (Tabelle Kohlenhydrate (Daily needs; during exercise); Abschnitt Protein; Hydration; gelesen: teilweise). Dort: wie beschrieben
- **Quelle:** Shaw, Boyd, Burke, Koivisto 2014: [Nutrition for Swimming](https://doi.org/10.1123/ijsnem.2014-0015) (Abstract; gelesen: abstract). Dort: 3–10
- **Quelle:** Tiller u. a. 2019: [International Society of Sports Nutrition Position Stand: nutritional considerations for single-stage ultra-marathon training and racing](https://doi.org/10.1186/s12970-019-0312-9) (Abschnitt Training, Kohlenhydrate; gelesen: teilweise). Dort: 5–8; 7–10; 5–12
- **Quelle:** Kim, Kim 2020: [Nutritional Strategies to Optimize Performance and Recovery in Rowing Athletes](https://doi.org/10.3390/nu12061685) (Abschnitt Kohlenhydrate; gelesen: teilweise). Dort: Stufen nach Last
- **Quelle:** Jeukendrup, Redegeld, Martins u. a. 2026: [UCI Sports Nutrition Project: Race Nutrition for Road Cycling](https://doi.org/10.1123/ijsnem.2025-0239) (Autorenfassung, Abschnitt Daily intake; Renntage; gelesen: teilweise). Dort: keine Tagesspanne
- **Quelle:** Burke, Castell, Casa u. a. 2019: [International Association of Athletics Federations Consensus Statement 2019: Nutrition for Athletics (gelesen: Autorenfassung)](https://doi.org/10.1123/ijsnem.2019-0065) (Volltext nach g/kg durchsucht; gelesen: teilweise). Dort: —
- **Endurteil:** Die Spannen selbst sind als vorläufig geführt und tragen «Noch nicht am Primärtext geprüft». Falsch ist das gleichzeitige «Gleiche Sportart»: Die Regeldaten selbst sagen «general_athlete» (Ausdauer, Team) oder «related_sport» (Kampf, Fechten), die Oberfläche zeigt bei direkter Zuordnung immer «Gleiche Sportart». Zweitlesung: gleich in den Spannen; Abzeichen dort nicht geprüft

## 15 run_vdot

- **code:** src/domain/runMetrics.ts:61 · src/domain/runMetrics.ts:95 · src/domain/runMetrics.ts:108
- **register gleich code:** ja
- **gleichung in quelle:** VO2 = −4,60 + 0,182258·v + 0,000104·v²; %VO2max = 0,8 + 0,2989558·e^(−0,1932605·t) + 0,1894393·e^(−0,012778·t); VDOT = VO2/%VO2max (Drake schreibt t in Sekunden/60)
- **koeffizienten stimmen:** ja
- **einheiten:** quelle: v m/min, t min, ml/kg/min; app: Meter / Minuten; stimmt: ja
- **gueltigkeitsbereich:** quelle: Gleichungen für Wettkampfleistungen (maximal); Gültigkeitsspanne am Original nicht gelesen; app: jeder Lauf ab 3 km der letzten 150 Tage, auch Training; Trail ausgeschlossen; stimmt: nein
- **rundung:** quelle: keine; app: VDOT ungerundet; Zeit aus Bisektion auf ganze Sekunden; befund: unkritisch
- **rechenprobe:** eingabe: 5000 m in 20:00; Rand 3000 m in 12:00; erwartet nach quelle: 49,81; 47,85; code ergibt: 49,81; 47,85; gleich: ja
- **zitat richtig:** Daniels & Gilbert 1979 (Buch) nicht gelesen, Koeffizienten sekundär über Drake bestätigt; Daniels 2014 nicht gelesen.
- **zusatzaussagen im register:** aussage: bester Lauf ab 3 km, 150 Tage, Bewegungszeit, ohne Trail; befund: belegt; fundstelle: Code: diff<150, movingS ?? elapsedS, sport run
- **urteil:** nicht am Original prüfbar
- **vorschlag:** Behalten. Drake als Zweitbeleg nennen. Als Festlegung der App kennzeichnen: ab 3 km, 150 Tage, auch Trainingsläufe. Ein Trainingslauf ergibt eher einen zu niedrigen Wert, Bewegungszeit ohne Pausen eher einen zu hohen.
- **dringlichkeit:** niedrig
- **dringlichkeit grund:** Koeffizienten stimmen mit der Wiedergabe bei Drake; die App nennt den Lauf, aus dem der Wert stammt
- **Quelle:** Drake, Finke, Ferguson 2022: [Modelling human endurance: Power laws vs critical power (Preprint v1; begutachtet: 10.1007/s00421-023-05274-5)](https://doi.org/10.1101/2022.08.31.506028) (Anhang D.1 Gl. 16–17; Tabelle 1; Abschnitt 5.3; gelesen: teilweise). Dort: Koeffizienten wie genannt
- **Endurteil:** Nachgerechnet: 5000 m in 20:00 = 49,81; 3000 m in 12:00 = 47,85; daraus Marathon 3:11:17. Zweitlesung: gleich

## 16 run_race_riegel

- **code:** src/domain/riegel.ts:14 · src/domain/riegel.ts:23 · src/data/paceRules.ts:57 · src/domain/runMetrics.ts:119 · src/domain/runMetrics.ts:142
- **register gleich code:** ja
- **gleichung in quelle:** T2 = T1·(D2/D1)^F; F: Männer 1,07732, Frauen 1,08283, Männer >40 1,05352
- **koeffizienten stimmen:** ja
- **einheiten:** quelle: Zeit und Strecke beliebig, gleich; app: s, m; stimmt: ja
- **gueltigkeitsbereich:** quelle: aus Weltrekorden; bei Freizeitläufern bis Halbmarathon brauchbar; app: 5 km bis Marathon, aus längstem «Rennen» (≥4,9 km, VDOT höchstens 2,5 unter dem Jahresbesten); stimmt: nein
- **rundung:** quelle: keine; app: Math.round auf Sekunden; befund: unkritisch
- **rechenprobe:** eingabe: 10 km 40:00 → Marathon; Rand d2=d1; erwartet nach quelle: Männer 11319 s, Frauen 11409 s, Männer 40+ 10938 s; 1,06: 11040 s; code ergibt: gleich; d2=d1 → t1; gleich: ja
- **zitat richtig:** American Scientist 69(3):285–290 (1981) nicht gelesen; Werte sekundär über Drake, Tabelle 1.
- **zusatzaussagen im register:** aussage: Exponenten aus Riegels Tabelle 1; befund: belegt; fundstelle: Drake Tab. 1 (sekundär) · aussage: 1,06 gebräuchliche Näherung; befund: belegt; fundstelle: Drake Abschnitt 5.3 · aussage: aus dem längsten Rennen der zwölf Monate; befund: belegt; fundstelle: Code: «Rennen» ist eine Heuristik, keine Wettkampfmarke
- **urteil:** stimmt mit Auflage
- **vorschlag:** Kleinste Lösung: beim Marathon die Wörter «Sicher» und «Realistisch» weglassen (src/domain/runMetrics.ts:160, Anzeige src/features/runs/RunsDashboard.tsx:366) und den belegten Hinweis zeigen, dass Riegel beim Marathon für viele Freizeitläufer zu schnell ist (Vickers & Vertosick 2016). Keine neue Zahl nötig. Später prüfen: deren Modell mit Wochenumfang; Koeffizienten stehen im Zusatzmaterial und wurden nicht gelesen. Im Register sagen, dass «Rennen» aus Strecke und VDOT vermutet wird. Kommentar «Gültig für 3,5–230 min» (src/data/paceRules.ts:44 und :83) belegen oder streichen.
- **dringlichkeit:** hoch
- **dringlichkeit grund:** Beim Marathon nennt die App ein Ziel knapp über der Spanne «Sicher», obwohl die Vorhersage laut gelesener Studie bei Freizeitläufern häufig zu schnell ist
- **Quelle:** Drake, Finke, Ferguson 2022: [Modelling human endurance: Power laws vs critical power (Preprint v1; begutachtet: 10.1007/s00421-023-05274-5)](https://doi.org/10.1101/2022.08.31.506028) (Anhang D.1 Gl. 16–17; Tabelle 1; Abschnitt 5.3; gelesen: teilweise). Dort: Koeffizienten wie genannt
- **Quelle:** Vickers, Vertosick 2016: [An empirical study of race times in recreational endurance runners](https://doi.org/10.1186/s13102-016-0052-y) (Ergebnisse, Abb. 2, Tabelle zu Vorhersagefehlern; gelesen: teilweise). Dort: k = 1,07 und 1,08
- **Endurteil:** Rechenprobe 10 km in 40:00, Mann unter 40: VDOT 3:04:38, Riegel 3:08:39; ein Ziel von 3:10:00 heißt «Sicher». Vickers & Vertosick: Mit k = 1,07 etwa die Hälfte mindestens 10 min zu schnell vorhergesagt, mit 1,08 noch etwa 75 % zu hohes Tempo. Die App-Exponenten für Männer (1,077) und Frauen (1,083) liegen nahe daran; für Männer ab 40 (1,054) und ohne Angabe (1,06) sagt sie noch schnellere Zeiten voraus. Einschränkung: Die App rechnet oft aus Trainingsläufen, das wirkt in die Gegenrichtung. Zweitlesung: gleich (dort ebenfalls Marathonvorbehalt)

## 17 run_form_banister

- **code:** src/domain/runMetrics.ts:233 · src/domain/runMetrics.ts:262
- **register gleich code:** ja
- **gleichung in quelle:** Banister 1975 nicht gelesen
- **koeffizienten stimmen:** nicht pruefbar
- **einheiten:** quelle: Lasteinheiten, τ in Tagen; app: run_load-Punkte, 42/7 Tage; stimmt: ja
- **gueltigkeitsbereich:** quelle: an Leistungen angepasstes Modell; app: feste Parameter, alle Sportarten; stimmt: nein
- **rundung:** quelle: keine; app: keine; befund: Faktor 1/τ statt 1−e^(−1/τ): kleine Abweichung zur exponentiellen Schreibweise
- **rechenprobe:** eingabe: Start 50/50, 7 Tage Last 100; Rand konstante Last; erwartet nach quelle: nach App-Formel: Fitness 57,8, Ermüdung 83,0, Form −25,2; konstant → 0; code ergibt: gleich (Wort very_loaded); gleich: ja
- **zitat richtig:** Hellard: J Sports Sci, 2006, DOI aufgelöst. Banister 1975 ohne DOI, nicht beschafft.
- **zusatzaussagen im register:** aussage: Hellard fand sehr weite Vertrauensbereiche; befund: belegt; fundstelle: Abstract · aussage: 42/7 Praxiskonvention; befund: nicht pruefbar; fundstelle: nur Softwarehersteller-Beiträge in der Websuche gesehen, nicht begutachtet · aussage: Wortgrenzen −25/−10/+5/+15 Festlegung der App; befund: belegt; fundstelle: Code formWord
- **urteil:** nicht am Original prüfbar
- **vorschlag:** Im Register als Festlegung/vorläufig führen; «published» gilt nur für die Modellidee. Nutzertext «Banister, 42 und 7 Tage» trennen: Idee nach Banister, Zeitkonstanten Festlegung der App. «Stark belastet» (unter −25) nicht mit «Belegt durch deine Daten» auszeichnen (src/domain/runFinding.ts:60). Bei kurzer Historie kein Formwort zeigen; die nötige Mindestdauer ist ein Produktentscheid.
- **dringlichkeit:** mittel
- **dringlichkeit grund:** 42/7 und die Formwörter haben keine gelesene Quelle; die App schreibt sie Banister zu
- **Quelle:** Hellard, Avalos, Lacoste u. a. 2006: [Assessing the limitations of the Banister model in monitoring training](https://doi.org/10.1080/02640410500244697) (Abstract; gelesen: abstract). Dort: τ 38 / 19 d
- **Endurteil:** Nachgerechnet: 50/50, sieben Tage Last 100 ergibt −25,2 («Stark belastet»). Eine einzige Einheit ergibt Fitness = Ermüdung, also Form 0 und «Ausgewogen», ohne dass Daten das tragen. Zweitlesung: abweichend: dort «festlegung_der_app», in der Sache gleich

## 18 run_load

- **code:** src/domain/runMetrics.ts:205 · src/domain/runMetrics.ts:213
- **register gleich code:** ja
- **gleichung in quelle:** TRIMP = D·x·0,64·e^(1,92·x), x = Anteil der Pulsreserve bezogen auf HRmax (Männer)
- **koeffizienten stimmen:** nein
- **einheiten:** quelle: TRIMP (D in min); app: Punkte, 1 h an der Schwelle = 100; stimmt: ja
- **gueltigkeitsbereich:** quelle: Pulsreserve bis HRmax; app: Bezug Schwellenpuls, nach oben offen; Ruhepuls sonst 50 angenommen; stimmt: nein
- **rundung:** quelle: —; app: keine; befund: 
- **rechenprobe:** eingabe: 1 h, Ø150, Ruhe 50, Schwelle 170; ohne Puls Lauf 1 h; Rand Ø< Ruhe; erwartet nach quelle: App-Formel: 69,4; 56,25; 0; code ergibt: 69,4; 56,25; 0; gleich: ja
- **zitat richtig:** Banister 1991 nicht gelesen.
- **zusatzaussagen im register:** aussage: quadrierter Anteil und Faktoren sind Festlegungen; befund: belegt; fundstelle: Code · aussage: wie viele Einheiten geschätzt wurden steht dabei; befund: belegt; fundstelle: estimatedLoadCount
- **urteil:** Festlegung der App
- **vorschlag:** Kennzeichnung behalten. Belegte Alternative wäre Session-RPE (Foster 2001), braucht aber eine Anstrengungsangabe. Banister-TRIMP erst nach Prüfung der Koeffizienten am Original.
- **dringlichkeit:** niedrig
- **dringlichkeit grund:** Als eigene Annahme gekennzeichnet, geschätzte Einheiten werden gezählt
- **Quelle:** Teixeira, Forte u. a. 2021: [Monitoring Accumulated Training and Match Load in Football: A Systematic Review](https://doi.org/10.3390/ijerph18083906) (Methodentabelle, Zeile Banister TRIMP; gelesen: sekundaer). Dort: b=1,92 (Männer)
- **Quelle:** Foster, Florhaug, Franklin u. a. 2001: [A New Approach to Monitoring Exercise Training](https://doi.org/10.1519/00124278-200102000-00019) (Abstract; gelesen: abstract). Dort: —
- **Endurteil:** Nachgerechnet: 69,4; ohne Puls 56,25 (1 h Lauf); 45,4 (1,5 h Kraft). Zweitlesung: gleich

## 19 run_threshold_hr

- **code:** src/domain/runMetrics.ts:183 · src/domain/runMetrics.ts:196
- **register gleich code:** ja
- **gleichung in quelle:** keine Gleichung; Verfahren 30-min-Zeitlauf
- **koeffizienten stimmen:** nicht pruefbar
- **einheiten:** quelle: Schläge/min; app: Schläge/min; stimmt: ja
- **gueltigkeitsbereich:** quelle: maximaler 30-min-Lauf unter Testbedingungen; app: stärkster Lauf 9,5–21,5 km ohne Altersgrenze des Belegs; stimmt: nein
- **rundung:** quelle: —; app: Math.round nach Faktor; Zonen einzeln gerundet; befund: unkritisch
- **rechenprobe:** eingabe: 10 km Ø172; 16 km Ø172; Zonen 170; erwartet nach quelle: App-Regel: 169; 172; 145/153/162/170; code ergibt: 169; 172; 145/153/162/170; gleich: ja
- **zitat richtig:** kein Zitat im Register
- **zusatzaussagen im register:** aussage: Schätzwert aus einem Lauf, kein Laktattest; befund: belegt; fundstelle: Code
- **urteil:** Festlegung der App
- **vorschlag:** Kleinste Lösung: dasselbe Zeitfenster wie beim VDOT (150 Tage, bereits Festlegung der App) auch in src/domain/runMetrics.ts:183. Faktor 0,98 und Zonen 85/90/95/100 % bleiben Festlegungen. Belegte Alternative: eigener 30-min-Zeitlauf nach McGehee 2005 (Produktentscheid).
- **dringlichkeit:** mittel
- **dringlichkeit grund:** Der Schwellenpuls trägt Zonen, Belastung und Befunde, kann aber aus einem beliebig alten Lauf stammen
- **Quelle:** McGehee, Tanner, Houmard 2005: [A comparison of methods for estimating the lactate threshold](https://doi.org/10.1519/15444.1) (Abstract (PubMed); gelesen: abstract). Dort: SEE 8,0
- **Endurteil:** Datum und Strecke des Laufs stehen unter «Daten und Annahmen», nicht bei den Zonen. Der Schätzfehler von 8 Schlägen ist etwa so groß wie eine Zone der App breit ist. Zweitlesung: gleich

## 20 run_pace_same_hr

- **code:** src/domain/runMetrics.ts:420
- **register gleich code:** ja
- **gleichung in quelle:** Formel nicht im Abstract
- **koeffizienten stimmen:** nicht pruefbar
- **einheiten:** quelle: —; app: s/km; stimmt: ja
- **gueltigkeitsbereich:** quelle: Dauerläufe; app: saubere Läufe nach App-Filtern; stimmt: ja
- **rundung:** quelle: —; app: Mediane auf ganze Sekunden, Differenz aus gerundeten Werten; befund: unkritisch
- **rechenprobe:** eingabe: Band ab 140 → 140–145; Monat mit 2 Läufen; Quartal mit 2 Läufen; erwartet nach quelle: App-Regel; code ergibt: 6 Schläge inklusiv; Monat entfällt; Quartal null; gleich: ja
- **zitat richtig:** kein Zitat im Register
- **zusatzaussagen im register:** aussage: 6–25 km, ≤12 hm/km, ±25 % Median, kein Rennen, kein Qualitätsname; befund: belegt; fundstelle: Code; fehlende Höhenmeter zählen als 0 · aussage: Monatsmedian; befund: belegt; fundstelle: Code verlangt zusätzlich mindestens 3 Läufe je Monat und Quartal, im Register nicht genannt
- **urteil:** Festlegung der App
- **vorschlag:** Behalten. Register ergänzen: mindestens drei Läufe je Monat und Quartal. Befund ab 10 s/km (src/domain/runFinding.ts:73) hat keine Quelle und keinen Bezug zum Messfehler; vor einer Deutung als Fortschritt eigene Streuung nutzen (Hausregel 7).
- **dringlichkeit:** niedrig
- **dringlichkeit grund:** Als vorläufig gekennzeichnet, der Nutzertext bleibt beschreibend
- **Quelle:** Vesterinen, Hokka, Hynynen u. a. 2014: [Heart rate-running speed index may be an efficient method of monitoring endurance training adaptation](https://doi.org/10.1519/JSC.0000000000000349) (Abstract (PubMed); gelesen: abstract). Dort: r 0,43–0,61
- **Endurteil:** Der Text sagt nur «hat sich bewegt» und nennt den Unterschied; der interne Name «progress» wird nicht angezeigt. Zweitlesung: gleich

## 21 run_intensity_rules

- **code:** src/domain/runMetrics.ts:401 · src/domain/runMetrics.ts:492
- **register gleich code:** ja
- **gleichung in quelle:** keine
- **koeffizienten stimmen:** nicht pruefbar
- **einheiten:** quelle: —; app: min je Zone, Anzahl Einheiten; stimmt: ja
- **gueltigkeitsbereich:** quelle: Einheit nach Ziel oder RPE; app: Schlüsselwörter nur Deutsch/Englisch bei 8 App-Sprachen; Durchschnittspuls für ganze Einheit; stimmt: nein
- **rundung:** quelle: —; app: Tempo gerundet, Strecke auf 0,1 km; befund: 
- **rechenprobe:** eingabe: «6×800», «Seuil 3x10», «Fractionné court», «Lockerer Lauf ohne Tempo»; erwartet nach quelle: die ersten drei hart, der letzte nicht; code ergibt: hart: die ersten zwei (über ×/x); «Fractionné» nicht erkannt; «ohne Tempo» zählt als hart; gleich: nein
- **zitat richtig:** kein Zitat im Register
- **zusatzaussagen im register:** aussage: Lockerer Lauf 5–22 km, langsamer als Marathonprognose; befund: belegt; fundstelle: Code; zusätzlich nur die letzten 84 Tage, im Register nicht genannt · aussage: jede Einheit komplett in der Zone des Durchschnittspulses; befund: belegt; fundstelle: Code, 365 Tage, Lauf und Trail · aussage: harte Einheit: Intervall, Schwelle, Tempo, ×; befund: belegt; fundstelle: Code auch «n x m», threshold, interval; Rennen ausgenommen · aussage: Nutzertext «Verteilung der letzten 12 Wochen auf fünf Pulszonen» (nicht Register); befund: falsch; fundstelle: src/domain/runMetrics.ts:496–497: 365 Tage
- **urteil:** Festlegung der App
- **vorschlag:** 1. Untertitel oder Zeitraum angleichen: src/domain/runMetrics.ts:496 nimmt 365 Tage, Text runs.dash.int.sub sagt in allen acht Sprachen 12 Wochen. 2. Einheiten ohne Namen (FIT-Dateien) oder ohne erkanntes Wort als «nicht einzuordnen» zählen und den Befund «nicht locker» daraus nicht als «Belegt durch deine Daten» zeigen (src/domain/runFinding.ts:24–35). 3. Wörter der übrigen sechs Sprachen ergänzen; das hilft nicht bei leeren Namen. Belegte Alternative: Einordnung über Session-RPE oder Einheitenziel (Seiler & Kjerland 2006; Sylta 2014).
- **dringlichkeit:** hoch
- **dringlichkeit grund:** Zwei nachweislich falsche Anzeigen: harte Läufe ohne deutsches oder englisches Schlüsselwort zählen als locker; «letzte 12 Wochen» steht über Daten aus 12 Monaten
- **Quelle:** Sylta, Tønnessen, Seiler 2014: [From heart-rate data to training quantification: a comparison of 3 methods of training-intensity analysis](https://doi.org/10.1123/IJSPP.2013-0298) (Abstract (PubMed); gelesen: abstract). Dort: 96,1 % / 86,6 %
- **Quelle:** Seiler, Kjerland 2006: [Quantifying training intensity distribution in elite endurance athletes](https://doi.org/10.1111/j.1600-0838.2004.00418.x) (Abstract; gelesen: abstract). Dort: drei Zonen um VT1/VT2
- **Endurteil:** Nachgebaut: «Fractionné court», «Séance au seuil», «Umbral 20 min», «Terskeløkt», «Tröskelpass», «Drempeltraining», «Fartlek» und leerer Name werden nicht als hart erkannt; «Lockerer Lauf ohne Tempo» und «Contemporary run» schon. 9 km Intervalle mit 5:30 min/km und Puls 156 gelten bei Schwelle 169 dann als lockerer Lauf über Zone 2. Ab sechs lockeren Läufen und der Hälfte über Zone 2 folgt «Deine lockeren Läufe sind nicht locker». Zweitlesung: gleich zur Namensregel; falscher Zeitraum im Text dort nicht bemerkt

## 22 fuel_load_level

- **code:** src/domain/fueling.ts:59 · src/domain/fueling.ts:85
- **register gleich code:** ja
- **gleichung in quelle:** Moderat ~1 h/d; High 1–3 h/d moderat bis hoch; Very High >4–5 h/d
- **koeffizienten stimmen:** nein
- **einheiten:** quelle: Stunden je Tag plus Intensität; app: Minuten je erfasstem Tag, ohne Intensität; stimmt: ja
- **gueltigkeitsbereich:** quelle: Dauer und Intensität; app: nur Dauer; stimmt: nein
- **rundung:** quelle: —; app: Stufe aus ungerundetem Mittel, Anzeige gerundet; befund: 89,6 min zeigt 90 und bleibt «moderat»
- **rechenprobe:** eingabe: 44 / 45 / 75 / 90 / 210 / 240 min; Rand kein Eintrag; erwartet nach quelle: 75 min eher «high» (1–3 h) bei entsprechender Intensität; 210 min zwischen den Quellstufen; code ergibt: light / moderate / moderate / high / high / very_high; null; gleich: nein
- **zitat richtig:** kein Zitat im Register; die Note gibt Thomas richtig wieder
- **zusatzaussagen im register:** aussage: Stufenbeschreibung der Quelle; befund: belegt; fundstelle: Thomas, Tabelle Daily needs · aussage: Minutengrenzen sind Übersetzung der App; befund: belegt; fundstelle: Code
- **urteil:** Festlegung der App
- **vorschlag:** Behalten. Keine gelesene Quelle nennt Minutengrenzen. Zu überlegen: Ab wie vielen erfassten Tagen eine Stufe gezeigt wird (heute genügt einer), ist ein Produktentscheid.
- **dringlichkeit:** niedrig
- **dringlichkeit grund:** Der Nutzertext nennt die Stufe ausdrücklich eine Festlegung von KYDON
- **Quelle:** Thomas, Erdman, Burke 2016: [Nutrition and Athletic Performance (gelesen: freie Fassung der Dietitians of Canada)](https://doi.org/10.1249/MSS.0000000000000852) (Tabelle Kohlenhydrate (Daily needs; during exercise); Abschnitt Protein; Hydration; gelesen: teilweise). Dort: wie beschrieben
- **Endurteil:** Grenzen 45/90/240 min am Code geprüft; Zahl der erfassten Tage wird angezeigt. Zweitlesung: gleich

## 23 intra_carbs_g_per_h

- **code:** src/domain/fueling.ts:116-121 · src/domain/fueling.ts:143-144 · src/domain/fueling.ts:200-207 · src/domain/fuelPlan.ts:85-88 · src/domain/fuelPlan.ts:165 · src/features/nutrition/FuelingPanels.tsx:124-125
- **register gleich code:** ja
- **gleichung in quelle:** unter 45 min nichts; 45–75 min klein; 1–2,5 h 30–60 g/h; über 2,5–3 h bis zu 90 g/h. Je Wettbewerb: Marathon 30–60, 50 km Gehen 60–90, Ultra 30–90
- **koeffizienten stimmen:** nein
- **einheiten:** quelle: g/h; app: g/h; stimmt: ja
- **gueltigkeitsbereich:** quelle: Ausdauer und Stop-and-go; Jeukendrup: gut Trainierte; app: jede Einheit nach Dauer, auch Krafttraining; stimmt: nein
- **rundung:** quelle: —; app: g/h gerundet vor dem Vergleich; befund: unkritisch
- **rechenprobe:** eingabe: 120 g in 150 min; 120 g in 151 min; erwartet nach quelle: beide 48 g/h und innerhalb (bis 90 g/h ist Obergrenze); code ergibt: 150 min: in der Spanne; 151 min: «unter der Spanne» (Untergrenze 60); gleich: nein
- **zitat richtig:** Thomas 2016; Jeukendrup 2014 Sports Med 44 Suppl 1 (DOI aufgelöst).
- **zusatzaussagen im register:** aussage: <45 min keine, 45–75 min kleine Mengen; befund: belegt; fundstelle: Thomas · aussage: 90 g/h nur mit Glukose-Fruktose und Gewöhnung; befund: belegt; fundstelle: Jeukendrup · aussage: 60–90 g/h darüber; befund: falsch; fundstelle: Keine allgemeine Leitlinie nennt 60 als Untergrenze (Thomas: bis zu 90). 60–90 steht nur als Wettkampfziel für 50 km Gehen (Konsens Leichtathletik 2019, Tabelle 3)
- **urteil:** Abweichung
- **vorschlag:** Über 150 min die Spanne 30–90 statt 60–90 g/h setzen (src/domain/fueling.ts:120). 30–90 steht so in Tabelle 3 des Konsenses 2019 für Ultraläufe; die Übertragung auf andere lange Einheiten ist im Register zu kennzeichnen. Mitziehen: src/domain/fuelPlan.ts:88 (Langdistanz-Triathlon, 60–90 schon ab 120 min), Text fueling.rule.intra.g60_90, Register, Formelbeschreibung, tests/fueling.spec.ts:93. Alternativ für über 150 min nur «bis zu 90 g/h» ohne Warnung (Produktentscheid). Krafttraining von der Warnung ausnehmen, die Quelle spricht von Ausdauer und Spielsport.
- **dringlichkeit:** hoch
- **dringlichkeit grund:** Ab 151 min nennt die App 60 g/h als Untergrenze einer «publizierten Spanne»; die genannten Quellen Thomas und Jeukendrup tun das nicht
- **Quelle:** Thomas, Erdman, Burke 2016: [Nutrition and Athletic Performance (gelesen: freie Fassung der Dietitians of Canada)](https://doi.org/10.1249/MSS.0000000000000852) (Tabelle Kohlenhydrate (Daily needs; during exercise); Abschnitt Protein; Hydration; gelesen: teilweise). Dort: wie beschrieben
- **Quelle:** Jeukendrup 2014: [A Step Towards Personalized Sports Nutrition: Carbohydrate Intake During Exercise](https://doi.org/10.1007/s40279-014-0148-z) (Abstract, Abb. 1 (Bildunterschrift), Fazit; gelesen: teilweise). Dort: ~60 g/h; ~90 g/h
- **Quelle:** Burke, Hawley, Wong, Jeukendrup 2011: [Carbohydrates for training and competition](https://doi.org/10.1080/02640414.2011.585473) (Abstract; gelesen: abstract). Dort: 30–60; bis 90 g/h
- **Quelle:** Burke, Castell, Casa u. a. 2019: [International Association of Athletics Federations Consensus Statement 2019: Nutrition for Athletics (gelesen: Autorenfassung)](https://doi.org/10.1123/ijsnem.2019-0065) (Tabelle 3, Zeile «In race fueling goals»; gelesen: teilweise). Dort: 30–60; bis 90; 60–90 nur 50 km Gehen; 30–90 Ultra
- **Quelle:** Tiller u. a. 2019: [International Society of Sports Nutrition Position Stand: nutritional considerations for single-stage ultra-marathon training and racing](https://doi.org/10.1186/s12970-019-0312-9) (Tabelle zu Beispielnahrungsmitteln (Fußnote) und Empfehlungen für das Rennen; gelesen: teilweise). Dort: 30–50 g/h
- **Quelle:** Jeukendrup, Redegeld, Martins u. a. 2026: [UCI Sports Nutrition Project: Race Nutrition for Road Cycling](https://doi.org/10.1123/ijsnem.2025-0239) (Autorenfassung, Tabelle 2; gelesen: teilweise). Dort: 60; 90 g/h als Beispielwerte
- **Endurteil:** Der Nutzer liest: «Spanne für diese Dauer: 60–90 g/h · unter der Spanne» (src/features/nutrition/FuelingPanels.tsx:124–125) und ab zwei Einheiten in 14 Tagen den Hinweis «lagen unter der publizierten Spanne für ihre Dauer» (src/domain/fueling.ts:200–207, alle acht Sprachen). Rechenprobe: 120 g in 150 min = 48 g/h, in der Spanne; 120 g in 151 min = 48 g/h, darunter. Allgemeine Leitlinien nennen über 2,5 h nur «bis zu 90»; der ISSN empfiehlt im Ultralauf 30–50, der Leichtathletik-Konsens beim Marathon 30–60. Auch die Regelkarte der App für den Marathon sagt «bis etwa 90» und widerspricht damit dem Band. Betroffen ist ebenso die Auswertung «Energie nach Zufuhr» (src/domain/fuelPlan.ts:165). Zweitlesung: gleich im Kern

## 24 sweat_rate_l_per_h

- **code:** src/domain/fueling.ts:151 · src/features/nutrition/FuelingPanels.tsx:132 · src/domain/fuelPlan.ts:130
- **register gleich code:** ja
- **gleichung in quelle:** Masseänderung, korrigiert um Trinkmenge und Urin, je Zeit (in Worten)
- **koeffizienten stimmen:** ja
- **einheiten:** quelle: l/h (kg ≈ l); app: kg + ml/1000, je h; stimmt: ja
- **gueltigkeitsbereich:** quelle: nackte bzw. trockene Wägung, Urin erfasst; app: fehlende Trinkmenge wird als 0 gerechnet; stimmt: nein
- **rundung:** quelle: —; app: 0,01 l/h; Verlust 0,1 %; Vergleich >2 auf gerundetem Wert; befund: unkritisch
- **rechenprobe:** eingabe: 70→69 kg, 500 ml, 60 min; ohne Trinkangabe; Zunahme 70→70,5 ohne Trinken; erwartet nach quelle: 1,5 l/h (mit 300 ml Urin 1,2); ohne Angabe unbestimmt; negativ unplausibel; code ergibt: 1,5 l/h, 1,4 %; ohne Angabe 1,0; −0,5 wird angezeigt (im Profil ausgefiltert); gleich: nein
- **zitat richtig:** Sawka: MSSE 39(2):377–390 (DOI aufgelöst), nur Abstract.
- **zusatzaussagen im register:** aussage: Urin und Atemwasser nicht abgezogen; befund: belegt; fundstelle: Code; Baker: deshalb Überschätzung · aussage: >2 % Marke; befund: belegt; fundstelle: Sawka Abstract; Thomas
- **urteil:** Abweichung
- **vorschlag:** src/domain/fueling.ts:151: Ohne Trinkangabe keine Rate, nur den Masseverlust zeigen; eingetragene 0 ml zählt weiter als 0. Ist das Ergebnis null oder kleiner, keine Rate zeigen, sondern die Eingaben prüfen lassen. Eine Gewichtszunahme nicht als «Masseverlust −0,7 %» ausgeben, sondern als Zunahme; nicht verstecken, die App nennt sie selbst ein Warnzeichen. Text fueling.form.why ergänzen: Es braucht auch die Trinkmenge. Ein optionales Urinfeld (Baker 2017) ist Produktentscheid.
- **dringlichkeit:** hoch
- **dringlichkeit grund:** Ohne Trinkangabe zeigt die App eine zu niedrige Schweißrate als Messwert; Werte unter null werden angezeigt
- **Quelle:** Sawka u. a. 2007: [American College of Sports Medicine position stand. Exercise and fluid replacement](https://doi.org/10.1249/mss.0b013e31802ca597) (Abstract; gelesen: abstract). Dort: >2 %
- **Quelle:** Baker 2017: [Sweating Rate and Sweat Sodium Concentration in Athletes: A Review of Methodology and Intra/Interindividual Variability](https://doi.org/10.1007/s40279-017-0691-5) (Abschnitt Sweating Rate; gelesen: teilweise). Dort: 5–15 %
- **Quelle:** Thomas, Erdman, Burke 2016: [Nutrition and Athletic Performance (gelesen: freie Fassung der Dietitians of Canada)](https://doi.org/10.1249/MSS.0000000000000852) (Tabelle Kohlenhydrate (Daily needs; during exercise); Abschnitt Protein; Hydration; gelesen: teilweise). Dort: wie beschrieben
- **Endurteil:** Rechenprobe: 70 auf 69 kg in 2 h bei 1500 ml ergibt 1,25 l/h; ohne Eintrag zeigt die App 0,50. Zunahme 70 auf 70,5 kg in 1 h ohne Eintrag: −0,50 l/h. Widerspricht der eigenen Datenregel in src/lib/store/schema.ts: leer heißt «nicht erfasst». Der Text im Formular legt nahe, dass die Masse allein genügt. Zu niedrige positive Werte gehen in «Deine Werte» ein (src/domain/fuelPlan.ts:131), negative werden dort ausgefiltert. Zweitlesung: gleich

## 25 hrv_rmssd_ms

- **code:** src/domain/hrv.ts:39 · src/domain/hrv.ts:128 · src/domain/hrv.ts:136 · src/features/hrv/HrvMeasureScreen.tsx:152 · src/data/testProcedureLibrary.ts:1597
- **register gleich code:** ja
- **gleichung in quelle:** RMSSD = √(Mittel der (RRi+1 − RRi)²)
- **koeffizienten stimmen:** ja
- **einheiten:** quelle: ms; app: Gurtwerte 1/1024 s → ms (gerundet) → ms; stimmt: ja
- **gueltigkeitsbereich:** quelle: 60 s belegt nach ausgiebiger Ruhe (lnRMSSD, Athleten); app: Standard 120 s gesamt, 30 s Einschwingen, ≥60 s gültige RR; Testbibliothek nennt 5 min; stimmt: nein
- **rundung:** quelle: —; app: RR auf ms, RMSSD auf 0,1, beim Speichern auf ganze ms (Math.round); befund: doppelte Rundung, Wirkung gering
- **rechenprobe:** eingabe: RR 1000, 1050, 980, 1010; Rand: nur ein Schlag; erwartet nach quelle: 52,6 ms; nicht berechenbar; code ergibt: 52,6 ms; null (zusätzlich Ablehnung unter 60 s); gleich: ja
- **zitat richtig:** Task Force 1996 nicht gelesen; Esco & Flatt und Plews 2013 stimmen als Angaben (DOI von Plews aufgelöst; für Esco & Flatt keine DOI verwendet).
- **zusatzaussagen im register:** aussage: mindestens 60 s ausgewertet; befund: belegt; fundstelle: Esco & Flatt · aussage: 30 s Einschwingen; befund: nicht pruefbar; fundstelle: Esco & Flatt: 10 min Rückenlage, Empfehlung 5 min Ruhe, andere Arbeiten 1 min; keine gelesene Quelle nennt 30 s · aussage: Nur gegen eigene Bandbreite; Lage/Zeit/Gerät verschieben den Wert; befund: nicht pruefbar; fundstelle: nicht gesondert recherchiert · aussage: Artefaktgrenzen; befund: nicht pruefbar; fundstelle: eigener Registereintrag, nicht Teil dieser Spanne
- **urteil:** stimmt mit Auflage
- **vorschlag:** Kleinste Lösung: Vorschrift in src/data/testProcedureLibrary.ts:1597–1612 an die App angleichen: 2, 3 oder 5 min; liegend; gestörte Schläge werden verworfen; kein SDNN. Hinweis auf dem Messbildschirm: «ab einer Minute verlässlich» gilt nach vorheriger Ruhe (Esco & Flatt empfehlen 5 min). 30 s Einschwingen als Festlegung kennzeichnen. Immer dieselbe Messdauer empfehlen. Ob 5 min Standard wird oder eine Ruhezeit vorgeschaltet wird, ist Produktentscheid.
- **dringlichkeit:** mittel
- **dringlichkeit grund:** Formel richtig, aber die gezeigte Messvorschrift beschreibt eine andere Messung als die App, und die zitierte Quelle verlangt mehr Ruhe
- **Quelle:** Shaffer, Ginsberg 2017: [An Overview of Heart Rate Variability Metrics and Norms](https://doi.org/10.3389/fpubh.2017.00258) (Abschnitt RMSSD; gelesen: teilweise). Dort: Definition
- **Quelle:** Esco, Flatt 2014: [Ultra-Short-Term Heart Rate Variability Indexes at Rest and Post-Exercise in Athletes: Evaluating the Agreement with Accepted Recommendations](https://www.jssm.org/jssm-13-535.xml-Fulltext) (J Sports Sci Med 13(3):535–541, Methoden und Ergebnisse; gelesen: teilweise). Dort: ≥ 60 s nach 5 min Ruhe; ICC 0,98
- **Quelle:** Plews, Laursen, Stanley u. a. 2013: [Training adaptation and heart rate variability in elite endurance athletes: opening the door to effective monitoring](https://doi.org/10.1007/s40279-013-0071-8) (Abstract; gelesen: abstract). Dort: —
- **Quelle:** Task Force ESC/NASPE 1996: [Heart rate variability: standards of measurement, physiological interpretation, and clinical use](https://doi.org/10.1093/oxfordjournals.eurheartj.a014868) (nur bibliografisch; Volltext nicht abrufbar (403); gelesen: nein). Dort: —
- **Endurteil:** Sichtbar für den Nutzer: Unter «Beobachtung» steht «App-Standard: 5 min Messung», «liegen oder sitzen», «Artefakte korrigieren» und SDNN (src/features/observations/ObservationScreen.tsx:203). Der Messbildschirm misst standardmäßig 2 min im Liegen, verwirft Artefakte und liefert nur RMSSD (src/domain/hrv.ts:39–51). Mildernd: Gemessen wird morgens nach dem Aufwachen im Liegen, und der Wert wird nur mit eigenen Werten verglichen. Zweitlesung: gleich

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

## 38 d_prime_m

- **code:** src/domain/fieldPhysiology.ts:80-103 · src/domain/fieldPhysiology.ts:109-115 · src/data/testCatalogFieldV2.ts:89-99 · src/data/testCatalogFieldV2.ts:125-131 · src/domain/formulaRegistry.ts:301-307
- **register gleich code:** ja
- **gleichung in quelle:** Lineares Distanz-Zeit-Modell d = CS·t + D′ (Gleichung in keiner frei gelesenen Primärquelle abgeschrieben; Standardform). 3MT: D′ = Strecke über CS.
- **koeffizienten stimmen:** nicht pruefbar
- **einheiten:** quelle: m; app: m; stimmt: ja
- **gueltigkeitsbereich:** quelle: maximale Läufe etwa 2–15 min (Poole 2016, Abb. 1: 2–15 min bei konstanter Leistung); 3MT an Läuferinnen; app: Läufe außerhalb 120–900 s zählen nicht; 3MT-Felder 400–2000 m; stimmt: ja
- **rundung:** quelle: keine Angabe gefunden; app: put() rundet jede Kennzahl auf 3 Dezimalen (src/lib/metrics/derive.ts), sonst keine Zwischenrundung; befund: unauffällig; D′ auf 0,001 m gespeichert, weit feiner als die Messgenauigkeit (CV 13 %)
- **rechenprobe:** eingabe: (1200 m,240 s),(2400,520),(3600,810); 3MT 900 m gesamt, 780 m bei 150 s; Rand: 3MT mit D′=0 (gleichmäßiger Lauf); erwartet nach quelle: OLS: CS 4,210 m/s, D′ 196,7 m; 3MT: CS 4,0 m/s, D′ 180 m; D′=0 zulässig; code ergibt: 196,717; 180; 0 wird ausgegeben (nur D′<0 ergibt null); gleich: ja
- **zitat richtig:** Galbraith, Pettitt, Busso: Autoren/Jahr/DOI bestätigt (nur Abstracts). Monod & Scherrer: nur bibliografisch; Arbeit betrifft eine Muskelgruppe, nicht das Laufen.
- **zusatzaussagen im register:** aussage: CV 13 % (Galbraith 2014); befund: belegt; fundstelle: Abstract · aussage: SEM 27 % im 3MT (Busso 2024); befund: belegt; fundstelle: Abstract · aussage: kein Maß der anaeroben Kapazität (Zagatto & Gobatto 2012); befund: nicht pruefbar; fundstelle: Abstract: Tischtennis, n=9, vorsichtig formuliert; auf Laufen nicht direkt übertragbar
- **urteil:** stimmt mit Auflage
- **vorschlag:** Behalten als Rohwert. Zagatto-Satz abschwächen (nur Tischtennis, n=9); Monod & Scherrer als Ursprung des Modells an Muskelarbeit kennzeichnen.
- **dringlichkeit:** niedrig
- **Quelle:** Galbraith, Hopker, Lelliott, Diddams u. a. 2014: [A Single-Visit Field Test of Critical Speed](https://doi.org/10.1123/ijspp.2013-0507) (Abstract; gelesen: abstract). Dort: CV D′ 13 %
- **Quelle:** Busso, Lloria-Varella, Sabater-Pastor u. a. 2024: [Reliability and Validity of Predicted Performance in the Severe-Intensity Domain From the 3-Minute All-Out Running Test](https://doi.org/10.1123/ijspp.2023-0518) (Abstract; gelesen: abstract). Dort: SEM D′ 27 %
- **Quelle:** Pettitt, Jamnick, Clark 2012: [3-min All-out Exercise Test for Running](https://doi.org/10.1055/s-0031-1299749) (Abstract; gelesen: abstract). Dort: keine Gleichung im Abstract
- **Quelle:** Zagatto, Gobatto 2012: [Relationship between Anaerobic Parameters Provided from MAOD and Critical Power Model in Specific Table Tennis Test](https://doi.org/10.1055/s-0032-1304648) (Abstract; gelesen: abstract). Dort: keine Korrelation
- **Quelle:** Monod, Scherrer 1965: [The Work Capacity of a Synergic Muscular Group](https://doi.org/10.1080/00140136508930810) (nur Titel und Metadaten; gelesen: sekundaer). Dort: —
- **Endurteil:** Nachgerechnet: (1200 m/240 s, 2400/520, 3600/810) ergibt CS 4,21 m/s und D′ 196,7 m. Auch das Sportmodul zeigt ein D′, dort aber ohne Zeitfenster (Beispiel 769 m aus Cooper 2800 m und 5 km in 25:00); das ist derselbe Befund wie bei critical_speed_m_s (formeln-3) und cs_intensity_domains, kein eigener. Der Registerhinweis wird für diese Formel nicht angezeigt. Zweitlesung: gleich; die Zweitlesung nennt zusätzlich die zweite CS-Rechnung im Sportmodul ohne 2–15-min-Filter

## 39 cs_see_m

- **code:** src/domain/fieldPhysiology.ts:96-101 · src/data/testCatalogFieldV2.ts:98 · src/domain/formulaRegistry.ts:308-314
- **register gleich code:** ja
- **gleichung in quelle:** Keine Gleichung in Galbraith (Abstract). Code: SEE = sqrt(Σ(d−d̂)²/(n−2)), allgemeine Regressionsstatistik.
- **koeffizienten stimmen:** nicht pruefbar
- **einheiten:** quelle: Galbraith: Fehler in m/s (CS) und m (D′) Feld gegen Laufband; app: m (Residuen der Strecke); stimmt: nein
- **gueltigkeitsbereich:** quelle: nicht anwendbar; app: ab 3 Läufen; bei 3 Läufen nur 1 Freiheitsgrad; stimmt: ja
- **rundung:** quelle: keine Angabe gefunden; app: put() rundet jede Kennzahl auf 3 Dezimalen (src/lib/metrics/derive.ts), sonst keine Zwischenrundung; befund: unauffällig
- **rechenprobe:** eingabe: (1200,240),(2400,520),(3600,810); Rand: 2 Läufe; erwartet nach quelle: 17,19 m; bei 2 Läufen kein SEE; code ergibt: 17,189; null; gleich: ja
- **zitat richtig:** Verweis «Galbraith et al. (2014)» trägt die Formel nicht: der Abstract nennt einen typischen Fehler gegen das Laufbandverfahren, nicht den SEE der Feldgeraden (Volltext nicht zugänglich).
- **zusatzaussagen im register:** aussage: Bei zwei Läufen gibt es keinen; befund: belegt; fundstelle: Mathematik: n−2 = 0
- **urteil:** Festlegung der App
- **vorschlag:** Quellenangabe in src/domain/formulaRegistry.ts:308–314 auf «Standardfehler der Regression (allgemeine Statistik); Laufprotokoll: Galbraith et al. (2014)» ändern. Bei nur drei Läufen erwähnen, dass die Zahl sehr unsicher ist.
- **dringlichkeit:** niedrig
- **Quelle:** Galbraith, Hopker, Lelliott, Diddams u. a. 2014: [A Single-Visit Field Test of Critical Speed](https://doi.org/10.1123/ijspp.2013-0507) (Abstract; gelesen: abstract). Dort: CV D′ 13 %
- **Endurteil:** Galbraith nennt im Abstract einen Schätzfehler Feld gegen Laufband (0,14 m/s; 88 m bei D′), nicht den Standardfehler der eigenen Geraden. Der Verweis «Galbraith et al. (2014)» steht im Bericht (ReportScreen.tsx:679–693) und deckt die Zahl nicht. Die Rechnung selbst ist richtige Standardstatistik, deshalb niedrig. Zweitlesung: gleich

## 40 mas_kmh

- **code:** src/domain/fieldPhysiology.ts:155-158 · src/data/testCatalogFieldV2.ts:146-156 · src/domain/formulaRegistry.ts:315-321
- **register gleich code:** ja
- **gleichung in quelle:** MAS = in 5 min gelaufene Strecke / 300 s (Berthon: Vamax(5)).
- **koeffizienten stimmen:** ja
- **einheiten:** quelle: km/h; app: m und s, ×3,6 → km/h; stimmt: ja
- **gueltigkeitsbereich:** quelle: Erwachsene verschiedener Fitness; Berthon nur Männer, Dabonneville auch Frauen; app: alle Nutzer, auch Kinder; Feld 500–2500 m; stimmt: nein
- **rundung:** quelle: keine Angabe gefunden; app: put() rundet jede Kennzahl auf 3 Dezimalen (src/lib/metrics/derive.ts), sonst keine Zwischenrundung; Eingabe in 5-m-Schritten; befund: unauffällig (5 m = 0,06 km/h)
- **rechenprobe:** eingabe: 1500 m; Rand 500 m; erwartet nach quelle: 18,0 km/h; 6,0 km/h; code ergibt: 18,0; 6,0; gleich: ja
- **zitat richtig:** Autoren/Jahr/DOI beider Arbeiten bestätigt.
- **zusatzaussagen im register:** aussage: SEM 0,15–0,34 km/h (Dabonneville 2003); befund: belegt; fundstelle: Abstract · aussage: r = 0,94 gegen Laufband-MAS (Berthon 1997); befund: belegt; fundstelle: Abstract · aussage: Berthon hält die VO2max-Schätzung nicht für ausreichend genau; befund: nicht pruefbar; fundstelle: Abstract: «to a lesser degree» für VO2max; der Registersatz ist schärfer, Volltext nicht gelesen
- **urteil:** stimmt
- **vorschlag:** Behalten. Satz zur VO2max auf «weniger genau als für die MAS» ändern; Geltung Erwachsene nennen.
- **dringlichkeit:** niedrig
- **Quelle:** Dabonneville, Berthon, Vaslin, Fellmann 2003: [The 5 min running field test: test and retest reliability on trained men and women](https://doi.org/10.1007/s00421-002-0617-1) (Abstract; gelesen: abstract). Dort: SEM 0,15–0,34 km/h
- **Quelle:** Berthon, Fellmann, Bedu, Beaune u. a. 1997: [A 5-min running field test as a measurement of maximal aerobic velocity](https://doi.org/10.1007/s004210050153) (Abstract; gelesen: abstract). Dort: r = 0,94
- **Endurteil:** 1500 m ergeben 18,0 km/h. Gleichung und Zahlen stimmen; nur der Satz zur VO2max ist schärfer als der Abstract. Der Hinweis wird nicht angezeigt. Zweitlesung: gleich

## 41 vo2max_ift_ml_kg_min

- **code:** src/domain/fieldPhysiology.ts:172-184 · src/data/testCatalogFieldV2.ts:203-207 · src/domain/formulaRegistry.ts:322-328
- **register gleich code:** ja
- **gleichung in quelle:** VO2max-IFT = 28.3 − (2.15 × gender) − (0.741 × age) − (0.0357 × body mass) + (0.0586 × age × VIFT) + (1.03 × VIFT); gender 1 = männlich, 2 = weiblich (abgeschrieben aus Cheng 2025, sekundär)
- **koeffizienten stimmen:** ja
- **einheiten:** quelle: VIFT km/h, Alter Jahre, Masse kg, VO2max ml·min⁻¹·kg⁻¹; app: gleich; stimmt: ja
- **gueltigkeitsbereich:** quelle: laut Cheng abgeleitet an 59 Jugendlichen 16,2 ± 2,3 Jahre; Protokoll 40 m, 30 s/15 s, +0,5 km/h ab 8 km/h; app: jedes Alter (0–120), jede Masse, VIFT 8–26 km/h; ohne Alters-/Gruppenhinweis. Der Term 0,0586·A·V − 0,741·A wird ab V > 12,6 km/h mit dem Alter positiv: ältere Personen erhalten bei gleicher VIFT höhere Werte; stimmt: nein
- **rundung:** quelle: keine Angabe gefunden; app: put() rundet jede Kennzahl auf 3 Dezimalen (src/lib/metrics/derive.ts), sonst keine Zwischenrundung; Alter in ganzen Jahren (ageAt); befund: keine Zwischenrundung; 3 Dezimalen täuschen Genauigkeit vor (SEE 4,9)
- **rechenprobe:** eingabe: Normalfall m, 20 J, 70 kg, V 19; w, 16 J, 55 kg, V 17; Rand m, 60 J, 80 kg, V 18 (zum Vergleich 20 J: 48,1); erwartet nach quelle: 50,67; 43,63; 60,66; code ergibt: identisch; gleich: ja
- **zitat richtig:** Buchheit 2008 (J Strength Cond Res), DOI und Titel bestätigt; Band/Seiten nicht am Original geprüft. Cheng 2025 bestätigt (PMID 41178987 wie im Codekommentar).
- **zusatzaussagen im register:** aussage: Standardfehler 4,9 ml/kg/min, Bias +4,1 bei Fußballern (Cheng 2025); befund: belegt; fundstelle: Abstract und 3.2; n=20, nur Männer – diese Einschränkung fehlt · aussage: Braucht Alter, Geschlecht und Körpergewicht; befund: belegt; fundstelle: Gleichung
- **urteil:** stimmt mit Auflage
- **vorschlag:** 1. Kleinste Lösung: sichtbarer Satz am Ergebnis und in der Testbeschreibung (src/data/testCatalogFieldV2.ts:194–225, alle 8 Sprachen): «Formel an 59 Jugendlichen (16,2 ± 2,3 Jahre) abgeleitet. Bei Erwachsenen steigt der Wert mit dem Alter, auch wenn die Leistung gleich bleibt. Für den Verlauf V_IFT verwenden.» 2. Produktentscheid: außerhalb des Altersbereichs keine VO2max, nur V_IFT. Ohne neue Zahl möglich sind (a) höchstens 40 Jahre, die obere Altersgrenze der gelesenen Prüfstudien (Paravlic 2022), oder (b) streng 12–20 Jahre nach der Hausregel «Mittel ± 2 SD, nach innen gerundet» (src/data/measurementError.ts). Beides ist eine Festlegung der App. Empfehlung: Satz 1 plus (a). Bei (b) muss tests/fieldPhysiology.spec.ts:88 (Alter 25) angepasst werden. Das Alter nicht bei einem festen Wert einfrieren; dafür gibt es hier keine Quelle.
- **dringlichkeit:** hoch
- **dringlichkeit grund:** Erwachsene sehen eine VO2max, die bei gleicher Leistung mit dem Alter steigt; dafür fehlt jeder Beleg, und über 40 Jahre wurde keine Prüfung gelesen.
- **wirkung:** Ergebnis- und Testbildschirm, Bericht und Verlauf zeigen die Zahl; bei unverändertem V_IFT 18 entsteht zwischen 21 und 40 Jahren ein scheinbarer Zuwachs von 6,0 ml/kg/min.
- **Quelle:** Cheng, Lin, Song, Pan u. a. 2025: [Re-examining the reliability and validity of 30-15IFT for VO2max prediction in male collegiate soccer players: a pilot study](https://doi.org/10.3389/fphys.2025.1668250) (Abschnitt 1, 2.4, 3.2, 3.3 (PMC12575123, CC BY); gelesen: voll). Dort: 28,3; 2,15; 0,741; 0,0357; 0,0586; 1,03; SEE 4,91
- **Quelle:** Buchheit 2008: [The 30-15 Intermittent Fitness Test: Accuracy for Individualizing Interval Training of Young Intermittent Sport Players](https://doi.org/10.1519/JSC.0b013e3181635b2e) (Abstract; gelesen: abstract). Dort: keine Zahl der Gleichung
- **Quelle:** Paravlic AH, Simunic B, Pisot R, Rauter S et al. 2022: [The reliability, validity and usefulness of the 30–15 intermittent fitness test for cardiorespiratory fitness assessment in military personnel](https://doi.org/10.1038/s41598-022-20315-3) (Methoden, Tab. 3 und 4 (CC BY); gelesen: teilweise). Dort: +4,4 ml/kg/min im Mittel (eigene Differenz)
- **Quelle:** Ghazzagh A, Niknam A, Shahrbanian S 2026: [Validity and agreement of the 30–15 Intermittent Fitness Test for estimating aerobic and performance-related parameters: a systematic review and meta-analysis](https://doi.org/10.1186/s13102-026-01616-w) (Abstract, Tab. 1, Ergebnisse (CC BY-NC-ND, nur Verweis); gelesen: teilweise). Dort: 95-%-Übereinstimmungsgrenzen −5,3 bis +9,0 ml/kg/min; r je Studie 0,51–0,77
- **Endurteil:** Ja, die Formel steigt mit dem Alter: Änderung je Lebensjahr = 0,0586·V − 0,741, also positiv ab V_IFT 12,65 km/h. Nachgerechnet, Mann 80 kg, V 18: 20 Jahre 48,1; 60 Jahre 60,7 ml/kg/min. Ein Erwachsener sieht «VO2max (geschätzt, 30-15 IFT)» mit zwei Nachkommastellen; bei gleicher Leistung wächst der Wert Jahr für Jahr, und die App führt höher als besser (metricDirection.ts:17). Cheng schreibt, der Alter-mal-Tempo-Term sei vor allem für Jugendliche wichtig, und ließ ihn weg. Der Hinweis im Test («etwa ±5 ml/kg/min») verschweigt Herkunft und Altersgang, ist für einzelne Personen zu knapp (Übersicht 2026: −5,3 bis +9,0) und ist über 40 Jahre durch nichts Gelesenes gedeckt. Deshalb hoch. V_IFT selbst ist nicht betroffen. Zweitlesung: gleich in Gleichung, Stichprobe und Altersanstieg; die Zweitlesung vergab keine Dringlichkeit

## 42 ruffier_index

- **code:** src/domain/fieldPhysiology.ts:308-311 · src/data/testCatalogFieldV2.ts:249-266 · src/domain/formulaRegistry.ts:329-335
- **register gleich code:** ja
- **gleichung in quelle:** RI = (P1 + P2 + P3 − 200)/10 (Trovato 2023, sekundär)
- **koeffizienten stimmen:** ja
- **einheiten:** quelle: bpm → Index ohne Einheit; app: gleich; stimmt: ja
- **gueltigkeitsbereich:** quelle: Ruhe liegend, Kniebeugen bis 90°, danach liegend messen (Sartor 2016); app: Ruhe liegend, «tiefe» Kniebeugen, Puls sofort danach im Stehen, 1 min später liegend; Felder 30–140 / 40–220 / 30–220 bpm; stimmt: nein
- **rundung:** quelle: keine Angabe gefunden; app: put() rundet jede Kennzahl auf 3 Dezimalen (src/lib/metrics/derive.ts), sonst keine Zwischenrundung; befund: unauffällig
- **rechenprobe:** eingabe: (70,120,90); Rand (50,90,55); erwartet nach quelle: 8,0; −0,5; code ergibt: 8,0; −0,5; gleich: ja
- **zitat richtig:** Ruffier (1950): Primärquelle nicht gefunden, nicht prüfbar.
- **zusatzaussagen im register:** aussage: Zusammenhang mit der Ausdauerleistung schwach (r = −0,40, Sartor 2016); befund: falsch; fundstelle: Tab. 2: r = −0,40 gehört zum Ruffier-DICKSON-Index, nicht zum Ruffier-Index; Codekommentar ebenso ungenau · aussage: Klassengrenzen in der Primärliteratur nicht auffindbar; befund: nicht pruefbar; fundstelle: für den Ruffier-Index keine Primärquelle gefunden; Sartor nennt Klassen nur für den RDI, aus einer Sekundärarbeit
- **urteil:** Abweichung
- **vorschlag:** In src/domain/formulaRegistry.ts:329–335 und im Kommentar bei src/domain/fieldPhysiology.ts:308 den Satz mit r = −0,40 zum Dickson-Index verschieben, genau: «r = −0,40 zur absoluten VO2max, 81 Gesunde (Sartor 2016)». Ruffier (1950) als nicht am Original geprüft kennzeichnen.
- **dringlichkeit:** niedrig
- **dringlichkeit grund:** Falscher Satz nur im internen Registerhinweis; die angezeigte Zahl stimmt.
- **Quelle:** Trovato, Roggio, Petrigna, Musumeci u. a. 2023: [Modified Isoinertial-Based Ruffier Test in Healthy Individuals: A Feasibility Study](https://doi.org/10.3390/jfmk8020036) (2.2 (PMC10123694, CC BY); gelesen: voll). Dort: beide Formeln
- **Quelle:** Sartor, Bonato, Papini, Bosio u. a. 2016: [A 45-Second Self-Test for Cardiorespiratory Fitness: Heart Rate-Based Estimation in Healthy Individuals](https://doi.org/10.1371/journal.pone.0168154) (Methoden, Tab. 2 (PMC5154562, CC BY); gelesen: voll). Dort: r(RDI) = −0,40
- **Endurteil:** Die Zuordnung ist falsch: r = −0,40 gehört bei Sartor zum Ruffier-Dickson-Index, der Ruffier-Index wurde dort nicht geprüft. Der Satz steht aber nur im Registerhinweis und im Codekommentar; angezeigt werden für veröffentlichte Formeln nur Formel und Quelle (Hinweise nur für vorläufige, ProfileScreen.tsx:339). Zur abweichenden Durchführung siehe dickson_index. Zweitlesung: gleich

## 43 dickson_index

- **code:** src/domain/fieldPhysiology.ts:308-311 · src/data/testCatalogFieldV2.ts:249-266 · src/domain/formulaRegistry.ts:336-342
- **register gleich code:** ja
- **gleichung in quelle:** RDI = ((P1 − 70) + 2·(P2 − P0))/10 (Zählung nach Sartor: P0 Ruhe, P1 nach Belastung, P2 nach 1 min)
- **koeffizienten stimmen:** ja
- **einheiten:** quelle: bpm → Index; app: gleich; stimmt: ja
- **gueltigkeitsbereich:** quelle: Ruhe liegend, Kniebeugen bis 90°, danach liegend messen (Sartor 2016); app: Ruhe liegend, «tiefe» Kniebeugen, Puls sofort danach im Stehen, 1 min später liegend; Felder 30–140 / 40–220 / 30–220 bpm; stimmt: nein
- **rundung:** quelle: keine Angabe gefunden; app: put() rundet jede Kennzahl auf 3 Dezimalen (src/lib/metrics/derive.ts), sonst keine Zwischenrundung; befund: unauffällig
- **rechenprobe:** eingabe: (70,120,90); Rand (50,90,55); erwartet nach quelle: 9,0; 3,0; code ergibt: 9,0; 3,0; gleich: ja
- **zitat richtig:** Dickson (1950): Primärquelle nicht gefunden. Sartor 2016 bestätigt (Autoren, Titel, DOI).
- **zusatzaussagen im register:** aussage: keine Klassen; befund: nicht pruefbar; fundstelle: Sartor verwendet ≤5/6–10/≥11 nach Joussellin 2007 (Sekundärarbeit); Weglassen ist vertretbar
- **urteil:** stimmt mit Auflage
- **vorschlag:** Kleinste Lösung: im Registerhinweis nennen, dass Tiefe und Körperlage von Sartor abweichen, und r = −0,40 hierher verschieben. Produktentscheid: Anleitung auf 90° und Liegen angleichen (ältere Messungen sind dann nicht mehr vergleichbar). Produktentscheid: Zuordnung zur Ausdauer (src/data/testClassification.ts:860) mit der eigenen Beschreibung in Einklang bringen.
- **dringlichkeit:** niedrig
- **dringlichkeit grund:** Keine Norm und keine Klasse hängt daran; Verlauf bei gleicher Durchführung bleibt vergleichbar.
- **Quelle:** Sartor, Bonato, Papini, Bosio u. a. 2016: [A 45-Second Self-Test for Cardiorespiratory Fitness: Heart Rate-Based Estimation in Healthy Individuals](https://doi.org/10.1371/journal.pone.0168154) (Methoden, Tab. 2 (PMC5154562, CC BY); gelesen: voll). Dort: r(RDI) = −0,40
- **Quelle:** Trovato, Roggio, Petrigna, Musumeci u. a. 2023: [Modified Isoinertial-Based Ruffier Test in Healthy Individuals: A Feasibility Study](https://doi.org/10.3390/jfmk8020036) (2.2 (PMC10123694, CC BY); gelesen: voll). Dort: beide Formeln
- **Endurteil:** Formel stimmt. Sartor maß nach Kniebeugen bis 90° (volle Hocke vermieden) und danach im Liegen; die App verlangt «tiefe» Kniebeugen und den Puls sofort danach im Stehen. Die App vergleicht den Index mit keiner Norm und zeigt keine Klassen; die Abweichung macht daher keine angezeigte Aussage falsch. Auffällig: die Testbeschreibung sagt «kein Maß für die Ausdauerleistung», die Einordnung (testClassification.ts:860) führt den Index trotzdem bei Ausdauer. Zweitlesung: gleich

## 44 stair_power_w

- **code:** src/domain/fieldPhysiology.ts:245-248 · src/data/testCatalogFieldV2.ts:282-306 · src/domain/formulaRegistry.ts:343-349
- **register gleich code:** ja
- **gleichung in quelle:** P = (m · g · h)/T, g = 9,81 m/s² (Nedeljkovic 2007)
- **koeffizienten stimmen:** ja
- **einheiten:** quelle: kg, m, s → W; app: gleich; stimmt: ja
- **gueltigkeitsbereich:** quelle: junge Aktive; Kontakt Stufe 3 bis 9; app: Höhe 0,5–2 m, Zeit 0,2–3 s; Stoppuhr als Zeitmessung erlaubt (bei etwa 0,5 s sehr ungenau); stimmt: nein
- **rundung:** quelle: keine Angabe gefunden; app: put() rundet jede Kennzahl auf 3 Dezimalen (src/lib/metrics/derive.ts), sonst keine Zwischenrundung; befund: unauffällig
- **rechenprobe:** eingabe: 75 kg, 1,05 m, 0,50 s; Rand 100 kg, 2 m, 0,2 s; erwartet nach quelle: 1545,1 W; 9810 W; code ergibt: 1545,075; 9810 (ohne Plausibilitätsgrenze); gleich: ja
- **zitat richtig:** Huskey, Nedeljkovic bestätigt. Margaria 1966: DOI/Titel bestätigt, Text nicht gelesen. Kalamen (1968, Dissertation) nicht auffindbar.
- **zusatzaussagen im register:** aussage: Rampe und Treppe etwa 9 % verschieden (Huskey 1989); befund: belegt; fundstelle: Abstract: 9,4 % · aussage: begünstigt schwere Athleten (Nedeljkovic 2007); befund: belegt; fundstelle: Abstract
- **urteil:** stimmt mit Auflage
- **vorschlag:** Behalten. Handstoppung in der Anleitung ausdrücklich abraten oder aus der Gerätewahl nehmen.
- **dringlichkeit:** niedrig
- **Quelle:** Nedeljkovic, Mirkov, Pazin, Jaric 2007: [Evaluation of Margaria staircase test: the effect of body size](https://doi.org/10.1007/s00421-007-0401-3) (Abstract; gelesen: abstract). Dort: P = m·g·h/T
- **Quelle:** Huskey, Mayhew, Ball, Arnold 1989: [Factors affecting anaerobic power output in the Margaria-Kalamen test](https://doi.org/10.1080/00140138908966857) (Abstract; gelesen: abstract). Dort: 9,4 %
- **Quelle:** Beitia, Stamatis, Amasay, Papadakis 2022: [Predicting Firefighters’ Physical Ability Test Scores from Anaerobic Fitness Parameters & Mental Toughness Levels](https://doi.org/10.3390/ijerph192215253) (Methoden, MK-Treppentest (PMC9691205, CC BY); gelesen: teilweise). Dort: Stufe 3 bis 9
- **Quelle:** Margaria, Aghemo, Rovelli 1966: [Measurement of muscular power (anaerobic) in man](https://doi.org/10.1152/jappl.1966.21.5.1662) (nur Metadaten; gelesen: sekundaer). Dort: —
- **Endurteil:** Nachgerechnet: 75 kg, 1,05 m, 0,50 s ergibt 1545 W. Auflage bleibt nur wegen der Stoppuhr, die bei etwa einer halben Sekunde Laufzeit sehr ungenau ist. Zweitlesung: gleich in der Formel; die Zweitlesung urteilte «stimmt»

## 45 rsi_m_s

- **code:** src/domain/fieldPhysiology.ts:203-216 · src/data/testCatalogFieldV2.ts:340-365 · src/domain/formulaRegistry.ts:350-356
- **register gleich code:** ja
- **gleichung in quelle:** RSI = Sprunghöhe / Kontaktzeit (Definition; Young 1995 nicht zugänglich). h = g·t²/8 folgt aus der Wurfbewegung bei gleicher Absprung- und Landehaltung.
- **koeffizienten stimmen:** nicht pruefbar
- **einheiten:** quelle: m/s; app: cm/100 und ms/1000 → m/s; stimmt: ja
- **gueltigkeitsbereich:** quelle: Markwick: männliche Basketballprofis, 20–50 cm, innerhalb eines Tages; app: Fallhöhe 10–80 cm, Kontakt 80–600 ms, Flug 150–1000 ms; alle Nutzer; stimmt: ja
- **rundung:** quelle: keine Angabe gefunden; app: put() rundet jede Kennzahl auf 3 Dezimalen (src/lib/metrics/derive.ts), sonst keine Zwischenrundung; Höhe ungerundet an RSI übergeben; befund: unauffällig
- **rechenprobe:** eingabe: Flug 500 ms, Kontakt 200 ms; 600 ms, 150 ms; erwartet nach quelle: 30,66 cm, 1,533; 44,15 cm, 2,943; code ergibt: identisch; gleich: ja
- **zitat richtig:** Markwick 2015 (10:482–488) bestätigt. Young (1995, New Studies in Athletics) ohne DOI, nicht geprüft; Bosco 1983 bestätigt, h-Formel dort nicht im Abstract.
- **zusatzaussagen im register:** aussage: CV 2–3 % bei 20–50 cm, innerhalb eines Tages (Markwick 2015); befund: belegt; fundstelle: Abstract: 2,1–3,1 % · aussage: für 30 cm kein Wert belegt; befund: nicht pruefbar; fundstelle: Abstract nennt 20, 40, 50 cm von vier Höhen; Wert der vierten nur im Volltext · aussage: Werte verschiedener Fallhöhen nicht vergleichbar; befund: nicht pruefbar; fundstelle: plausibel, nicht gesondert belegt
- **urteil:** stimmt mit Auflage
- **vorschlag:** Behalten. Young (1995) als nicht am Original geprüft führen; «für 30 cm ist kein Wert belegt» zu «uns ist für 30 cm kein Wert bekannt».
- **dringlichkeit:** niedrig
- **Quelle:** Markwick, Bird, Tufano, Seitz, Haff 2015: [The intraday reliability of the Reactive Strength Index calculated from a drop jump in professional men’s basketball](https://doi.org/10.1123/ijspp.2014-0265) (Abstract; gelesen: abstract). Dort: CV 2,1–3,1 %
- **Quelle:** Bosco, Luhtanen, Komi 1983: [A simple method for measurement of mechanical power in jumping](https://doi.org/10.1007/BF00422166) (Abstract; gelesen: abstract). Dort: r = 0,95
- **Endurteil:** Definition und Flugzeitformel sind rechnerisch richtig: 500 ms Flug und 200 ms Kontakt ergeben 30,7 cm und 1,53 m/s. Der Abstract von Markwick nennt Werte für 20, 40 und 50 cm; ob 30 cm im Volltext steht, ist offen. Zweitlesung: abweichend: die Zweitlesung nennt die Formel nicht am Original prüfbar (Young 1995 lag nicht vor)

## 46 bosco_power_w_per_kg

- **code:** src/domain/fieldPhysiology.ts:235-239 · src/data/testCatalogFieldV2.ts:400-418 · src/domain/formulaRegistry.ts:357-363
- **register gleich code:** ja
- **gleichung in quelle:** W = g²·Tv·60 / (4n·(60 − Tv)) [W/kg] (Storniolo 2012, sekundär)
- **koeffizienten stimmen:** ja
- **einheiten:** quelle: s, Anzahl → W/kg; app: gleich; stimmt: ja
- **gueltigkeitsbereich:** quelle: Test 15–60 s, maximale Folgesprünge; app: fest 60 s; Sprünge 10–150, Flugsumme 3–50 s, keine gemeinsame Plausibilität (mittlere Flugzeit je Sprung unbegrenzt); stimmt: nein
- **rundung:** quelle: keine Angabe gefunden; app: put() rundet jede Kennzahl auf 3 Dezimalen (src/lib/metrics/derive.ts), sonst keine Zwischenrundung; befund: unauffällig
- **rechenprobe:** eingabe: Tv 30 s, n 60; Rand Tv 50 s, n 10 (5 s Flug je Sprung); erwartet nach quelle: 24,06 W/kg; Rand physikalisch unmöglich; code ergibt: 24,059; 721,8 W/kg wird ausgegeben; gleich: ja
- **zitat richtig:** Bosco, Luhtanen & Komi 1983 (Eur J Appl Physiol 50:273–282) laut Storniolo; DOI bestätigt.
- **zusatzaussagen im register:** aussage: Reproduzierbarkeit r = 0,95; befund: belegt; fundstelle: Abstract Bosco 1983 · aussage: Messfehler in W/kg nicht publiziert; befund: nicht pruefbar; fundstelle: Volltext nicht gelesen; Negativaussage
- **urteil:** stimmt mit Auflage
- **vorschlag:** Keine Zahl ausgeben, wenn Flugsumme ÷ Sprünge über 1,5 s liegt. Diese Grenze nutzt die App schon bei der Sprunghöhe (jumpHeightFromFlightTime, src/domain/fieldPhysiology.ts:203); sie ist eine Festlegung der App. «nicht publiziert» zu «uns ist kein Wert bekannt».
- **dringlichkeit:** niedrig
- **dringlichkeit grund:** Unmögliche Werte nur bei grobem Eingabefehler.
- **Quelle:** Storniolo, Fischer, Peyré-Tartaruga 2012: [Comparação entre dois métodos para determinação de potência mecânica em saltos verticais](https://doi.org/10.4025/reveducfis.v23i2.15018) (Gleichung 1 (laut OpenAlex CC BY); gelesen: teilweise). Dort: g²·Tv·60/(4n(60−Tv))
- **Quelle:** Bosco, Luhtanen, Komi 1983: [A simple method for measurement of mechanical power in jumping](https://doi.org/10.1007/BF00422166) (Abstract; gelesen: abstract). Dort: r = 0,95
- **Quelle:** Geantă u. a. 2025: [Differences in Average Power Output Values from Computational Models of Repeated Vertical Jump Tests: A Single-Group Quasi Experimental Approach](https://doi.org/10.3390/jfmk10040397) (Gleichung 2 (PMC12551000); gelesen: teilweise). Dort: Faktor 2
- **Endurteil:** Gleichung wie bei Storniolo 2012, dort gelesen; 30 s Flug und 60 Sprünge ergeben 24,06 W/kg. Der Faktor 2 bei Geantă 2025 widerspricht dem. 50 s Flug bei 10 Sprüngen ergibt 721,8 W/kg und wird angezeigt (5 s Flug je Sprung), geprüft wird nur Flugzeit < Testdauer (fieldPhysiology.ts:235–239). Das setzt aber einen groben Tippfehler voraus; bei richtiger Eingabe ist nichts falsch. Zweitlesung: abweichend: die Zweitlesung urteilte «stimmt», nennt aber dieselbe fehlende Prüfung

## 47 pmax_w_per_kg_fv

- **code:** src/domain/fieldPhysiology.ts:268-304 · src/data/testCatalogFieldV2.ts:624-655 · src/domain/formulaRegistry.ts:364-370
- **register gleich code:** ja
- **gleichung in quelle:** F = m·g·(h/hPO + 1); v = sqrt(g·h/2); Regression F(v); Pmax = F0·v0/4 (sekundär: Rivière 2020, Qin 2025)
- **koeffizienten stimmen:** ja
- **einheiten:** quelle: N, m/s, W; app: m kg, h und hPO in m; Ausgabe je kg Körpermasse; stimmt: ja
- **gueltigkeitsbereich:** quelle: Squat Jumps ohne Ausholbewegung, mehrere Lasten (üblich um 5); app: 2 bis 3 Lasten; Abdruckweg 15–70 cm; keine Prüfung von R² oder Lastspanne; stimmt: nein
- **rundung:** quelle: keine Angabe gefunden; app: put() rundet jede Kennzahl auf 3 Dezimalen (src/lib/metrics/derive.ts), sonst keine Zwischenrundung; CAT übergibt pushOffCm/100; befund: unauffällig
- **rechenprobe:** eingabe: 75 kg, Abdruckweg 0,35 m: (0 kg; 35 cm), (20; 26), (40; 19). Rand: (0; 35), (5; 34,5); erwartet nach quelle: F0 33,32 N/kg, v0 3,20 m/s, Pmax 26,64 W/kg; Rand: Lasten zu nah für eine belastbare Gerade; code ergibt: Normalfall identisch; Rand: Pmax 66,6 W/kg, v0 1,47 m/s, ohne Warnung; gleich: ja
- **zitat richtig:** Samozino 2008 (41:2940–2945) bestätigt. «Samozino 2014» (Int J Sports Med, DOI 10.1055/s-0033-1354382) vorhanden. Lindberg 2021 bestätigt.
- **zusatzaussagen im register:** aussage: Sfv CV 14–30 % (Lindberg 2021); befund: belegt; fundstelle: Lindberg 2021; gehört aber zur Steigung. Für Pmax aus Sprüngen nennt dieselbe Arbeit CV 3,9–12,1 %, für v0 und Steigung 8,4–30,1 % · aussage: Optimales Profil fehlt bewusst; befund: belegt; fundstelle: Code enthält keine Imbalance
- **urteil:** stimmt mit Auflage
- **vorschlag:** 1. Kleinste Lösung ohne neue Zahl: Warnung am Ergebnis, wenn die größte Zusatzlast unter der eigenen Empfehlung von 25 % der Körpermasse liegt («Lasten liegen zu nah beieinander, Wert nicht verwenden»). 2. Produktentscheid: in diesem Fall Pmax, F0 und v0 gar nicht ausgeben, auch nicht für die Kraftdimension (src/data/testClassification.ts:944). Beides ist eine Festlegung der App. Eine R²-Prüfung hilft bei zwei Punkten nicht, dort ist R² immer 1. Register: Pmax CV 3,9–12,1 % nennen und dazusagen, dass Lindberg mit mehr Lasten maß.
- **dringlichkeit:** mittel
- **dringlichkeit grund:** Unmögliche Pmax-Werte erscheinen ohne Warnung, aber nur bei Lasten entgegen der Anleitung.
- **wirkung:** Pmax, F0 und v0 im Ergebnis; Pmax geht zusätzlich in die Kraftdimension ein.
- **Quelle:** Rivière, Peyrot, Cross, Messonnier, Samozino 2020: [Strength-Endurance: Interaction Between Force-Velocity Condition and Power Output](https://doi.org/10.3389/fphys.2020.576725) (Gl. 1 und 3 (PMC7583360); gelesen: teilweise). Dort: beide Gleichungen
- **Quelle:** Qin u. a. 2025: [The role of starting knee angle in squat jump force-velocity profiles: interactions with subjects’ strength levels and imputed push-off distance](https://pmc.ncbi.nlm.nih.gov/articles/PMC11860981/) (Methoden; gelesen: teilweise). Dort: Pmax = F0·v0/4
- **Quelle:** Samozino, Morin, Hintzy, Belli 2008: [A simple method for measuring force, velocity and power output during squat jump](https://doi.org/10.1016/j.jbiomech.2008.07.028) (Abstract; gelesen: abstract). Dort: < 3 %
- **Quelle:** Lindberg, Solberg, Bjørnsen, Helland u. a. 2021: [Force-velocity profiling in athletes: Reliability and agreement across methods](https://doi.org/10.1371/journal.pone.0245791) (Abstract, Tab. 3, Diskussion (PMC7850492); gelesen: teilweise). Dort: Sfv CV 14–30 %
- **Endurteil:** Vorhandene Prüfungen (fieldPhysiology.ts:271–297): endliche Zahlen, Last ≥ 0, Höhe > 0, mindestens zwei Punkte, nicht alle Geschwindigkeiten gleich, fallende Gerade, F0 > 0. Es fehlt jede Prüfung von Lastabstand und Plausibilität; auch validation.ts prüft nur Feldgrenzen. Mit +5 kg (Feldminimum) ändert ein Zentimeter alles: 34,5 cm ergibt Pmax 66,6, 33,5 cm 29,0, 31 cm 79,7 W/kg. Simuliert mit 1,2 cm Streuung je Sprung (Lindberg) und wahrem Pmax 26,6: bei 0/5 kg liegen 90 % der Werte zwischen 25 und 161 W/kg, bei den empfohlenen 25 und 50 % der Körpermasse zwischen 25 und 33. Wer die Anleitung befolgt, ist also nicht betroffen; daher mittel, nicht hoch. Zweitlesung: abweichend: die Zweitlesung fand die unmöglichen Werte bei schlecht gespreizten Lasten; bestätigt

## 48 speed_reserve_ratio

- **code:** src/domain/fieldPhysiology.ts:192-195 · src/domain/combinedMetrics.ts:56-69 · src/features/sport/SportModuleScreen.tsx:128-145 · src/domain/formulaRegistry.ts:371-377
- **register gleich code:** ja
- **gleichung in quelle:** ASR = MSS − MAS; SRR = MSS/MAS
- **koeffizienten stimmen:** ja
- **einheiten:** quelle: m/s; SRR ohne Einheit; app: MSS m/s (avg_velocity), MAS km/h/3,6; ASR wird als km/h angezeigt; stimmt: ja
- **gueltigkeitsbereich:** quelle: Elite-Mittelstreckler; MSS 50-m-Sprint, MAS aus 1500-m-Zeit; app: alle Nutzer; MSS fliegende 20 m, MAS 5-min-Lauf, höchstens 30 Tage auseinander (Festlegung der App); keine Einordnung; stimmt: nein
- **rundung:** quelle: keine Angabe gefunden; app: SRR 2, ASR 1 Dezimale in der Anzeige; Eingangswerte auf 3 Dezimalen; befund: unauffällig
- **rechenprobe:** eingabe: MSS 9 m/s, MAS 5 m/s (18 km/h); Rand MSS ≤ MAS; erwartet nach quelle: SRR 1,8, ASR 4 m/s; null; code ergibt: 1,8; 4; null; gleich: ja
- **zitat richtig:** Sandford 2019 (14:501–508) und 2021 (51:2017–2028) bestätigt.
- **zusatzaussagen im register:** aussage: Profilgrenzen nur für männliche Elite-Mittelstreckler; befund: belegt; fundstelle: Abstract 2019 nennt nur diese; dass es sonst keine gibt, wurde nicht systematisch geprüft · aussage: Fasertypen lassen sich daraus nicht ableiten; befund: nicht pruefbar; fundstelle: 2021: Zusammenhang wird erst untersucht
- **urteil:** stimmt mit Auflage
- **vorschlag:** Behalten; in Formeltext/Hinweis erwähnen, dass die Erhebung von MSS und MAS von Sandford abweicht.
- **dringlichkeit:** niedrig
- **Quelle:** Sandford, Allen, Kilding, Ross, Laursen 2019: [Anaerobic Speed Reserve: A Key Component of Elite Male 800-m Running](https://doi.org/10.1123/ijspp.2018-0163) (Abstract; gelesen: abstract). Dort: 1,36/1,48/1,58
- **Quelle:** Sandford, Laursen, Buchheit 2021: [Anaerobic Speed/Power Reserve and Sport Performance: Scientific Basis, Current Applications and Future Directions](https://doi.org/10.1007/s40279-021-01523-9) (Abstract; gelesen: abstract). Dort: Definition
- **Endurteil:** MSS 9 m/s und MAS 5 m/s ergeben 1,8 und 4 m/s. Die Definition stimmt; MSS und MAS werden anders gemessen als bei Sandford, deshalb ist es richtig, keine Profilgrenzen zu zeigen. Zweitlesung: gleich

## 49 eccentric_utilization_ratio

- **code:** src/domain/fieldPhysiology.ts:222-225 · src/domain/combinedMetrics.ts:80-91 · src/features/sport/SportModuleScreen.tsx:147-162 · src/domain/formulaRegistry.ts:378-384
- **register gleich code:** ja
- **gleichung in quelle:** EUR = CMJ / SJ (Sprunghöhe oder Spitzenleistung)
- **koeffizienten stimmen:** ja
- **einheiten:** quelle: ohne Einheit; app: cm/cm; stimmt: ja
- **gueltigkeitsbereich:** quelle: Teamsportler, Kraftmessplatte; app: alle; nur gleicher Kalendertag; Messsystem wird nicht verglichen; stimmt: ja
- **rundung:** quelle: keine Angabe gefunden; app: Anzeige 2 Dezimalen; befund: unauffällig
- **rechenprobe:** eingabe: CMJ 38 cm, SJ 34 cm; Rand SJ 0; erwartet nach quelle: 1,118; null; code ergibt: 1,1176; null; gleich: ja
- **zitat richtig:** McGuigan 2006 (20:992–995) bestätigt.
- **zusatzaussagen im register:** aussage: Reliabilität ist nicht publiziert; befund: falsch; fundstelle: Feldmann et al. 2012, Abstract: Wiederholbarkeit der EUR wurde untersucht; ICC ≥ 0,70 galt für alle Größen außer der EUR, CV ≤ 15 % wurde erreicht · aussage: Beide Sprünge vom selben Tag und Messsystem; befund: nicht pruefbar; fundstelle: Festlegung der App; nur der Tag wird geprüft
- **urteil:** stimmt mit Auflage
- **vorschlag:** Satz in src/domain/formulaRegistry.ts:378–384 und Kommentar bei src/domain/fieldPhysiology.ts:222 ersetzen: «Die Wiederholbarkeit ist schwach: ICC unter 0,70 (Feldmann et al. 2012, Abstract)». Weiterhin keine Bewertung und kein besser/schlechter. Vor der Übernahme den Volltext lesen.
- **dringlichkeit:** niedrig
- **dringlichkeit grund:** Falscher Satz nur im internen Registerhinweis.
- **Quelle:** McGuigan, Doyle, Newton, Edwards, Nimphius, Newton 2006: [Eccentric utilization ratio: effect of sport and phase of training](https://doi.org/10.1519/r-19165.1) (Abstract; gelesen: abstract). Dort: CMJ/SJ
- **Quelle:** Kozinc, Pleša, Šarabon 2021: [Questionable Utility of the Eccentric Utilization Ratio in Relation to the Performance of Volleyball Players](https://doi.org/10.3390/ijerph182211754) (Ergebnisse, Tabellen (PMC8623165, CC BY); gelesen: teilweise). Dort: EUR (Höhe) 1,11 ± 0,11
- **Quelle:** Feldmann, Weiss, Schilling, Whitehead et al. 2012: [Association of Drop Vertical Jump Displacement with Select Performance Variables](https://doi.org/10.1519/JSC.0b013e318242a311) (Abstract; gelesen: abstract). Dort: EUR: ICC-Kriterium 0,70 nicht erreicht; CV ≤ 15 %
- **Endurteil:** Feldmann et al. 2012 haben die Wiederholbarkeit der EUR veröffentlicht: der Abstract nimmt sie als einzige Größe von ICC ≥ 0,70 aus, die Streuung lag bei CV ≤ 15 %. Der falsche Satz steht nur im Registerhinweis und in einem Codekommentar und wird nicht angezeigt; deshalb niedrig. Er stützt sogar die Zurückhaltung der App: Verhältnis zeigen, nicht bewerten. Zweitlesung: abweichend: die Erstlesung fand keine Arbeit zur Reliabilität, die Zweitlesung eine; bestätigt

## 50 cs_intensity_domains

- **code:** src/domain/fieldPhysiology.ts:126-140 · src/features/sport/SportModuleScreen.tsx:41-47,106-118 · src/domain/sportModule.ts:90-150 · src/data/sportModules.ts:160-165 · src/domain/formulaRegistry.ts:385-391
- **register gleich code:** ja
- **gleichung in quelle:** moderat/schwer: 82,3 % CS (Hunter 2024); schwer/sehr schwer: CS (Poole 2016)
- **koeffizienten stimmen:** ja
- **einheiten:** quelle: Anteil der CS (m/s); app: m/s, angezeigt als Tempo je km; stimmt: ja
- **gueltigkeitsbereich:** quelle: CS aus maximalen Läufen im Modellbereich etwa 2–15 min; app: Die Anzeige nutzt NICHT die Rechnung aus fieldPhysiology, sondern criticalSpeed() in sportModule.ts: 1,5 Meilen, 2 Meilen, 5 km, Cooper – ohne 2–15-min-Filter (5 km dauern meist länger als 15 min), bis 90 Tage auseinander; Ergebnisse von critical_speed_run und run_3min_all_out fließen nicht ein; stimmt: nein
- **rundung:** quelle: keine Angabe gefunden; app: CS ungerundet, Tempo über formatPace; befund: Sekundengenaues Tempo ohne Hinweis auf die Spanne
- **rechenprobe:** eingabe: CS 4,2857 m/s; Randfall 1,5 Meilen 600 s + 5 km 1320 s; erwartet nach quelle: moderat bis 3,527 m/s; Randfall: keine CS, da 1320 s > 900 s; code ergibt: 3,527; Randfall: CS 3,59 m/s, moderat bis 2,96 m/s (5:38 je km) wird angezeigt; gleich: nein
- **zitat richtig:** Hunter 2024 und Poole 2016: Autoren, Jahr, DOI bestätigt.
- **zusatzaussagen im register:** aussage: Belegt sind nur diese zwei Grenzen; befund: belegt; fundstelle: Hunter, Poole · aussage: Feste Zonen 65/76/87/96/102/112 % CS nicht publiziert; befund: nicht pruefbar; fundstelle: Negativaussage, nicht systematisch gesucht
- **urteil:** Abweichung
- **vorschlag:** Gemeinsam mit critical_speed_m_s (formeln-3) beheben: in src/domain/sportModule.ts:117 nur Läufe zwischen CS_MIN_SECONDS und CS_MAX_SECONDS (120–900 s, src/domain/fieldPhysiology.ts) zulassen, besser eine gemeinsame Rechnung über criticalSpeedFromRuns (§16). Folge: ohne zweiten Lauf im Fenster keine Tempobereiche; tests/sport-module.spec.ts (5 km in 1200 und 1300 s) anpassen. Danach: neben der moderaten Grenze «Schätzung, 81–84 % der CS» nennen (Hunter 2024). Produktentscheid: Ergebnisse aus critical_speed_run und run_3min_all_out bevorzugen.
- **dringlichkeit:** hoch
- **dringlichkeit grund:** Die App zeigt Tempobereiche aus Läufen, die nach ihrer eigenen Regel nicht zählen; ein 5-km-Lauf dauert meist länger als 15 min.
- **wirkung:** Sportmodul bei Laufen und Triathlon (SportModuleScreen.tsx:41–47, 90–120): CS, D′ und Trainingstempo je km.
- **Quelle:** Hunter, Meyler, Maunder, Cox u. a. 2024: [The Relationship Between the Moderate-Heavy Boundary and Critical Speed in Running](https://doi.org/10.1123/ijspp.2024-0101) (Abstract; gelesen: abstract). Dort: 82,3 %
- **Quelle:** Poole, Burnley, Vanhatalo, Rossiter, Jones 2016: [Critical Power: An Important Fatigue Threshold in Exercise Physiology](https://doi.org/10.1249/MSS.0000000000000939) (Text, Abb. 1 (erste 100 000 Zeichen); gelesen: teilweise). Dort: CS als Grenze
- **Endurteil:** Die Faktoren stimmen, die eingesetzte CS nicht. Die Tempobereiche erscheinen nur im Sportmodul, und dessen criticalSpeed() (sportModule.ts:117–150) nimmt 1,5 Meilen, 2 Meilen, 5 km und Cooper ohne 2–15-min-Filter. Nachgerechnet: 1,5 Meilen in 10:00 und 5 km in 22:00 ergeben CS 3,59 m/s, «moderat bis 5:38 je km»; nach der eigenen Regel zählt der 5-km-Lauf nicht, und es gäbe keine Zahl. Unterschied zu critical_speed_run: jener Test rechnet über criticalSpeedFromRuns (fieldPhysiology.ts:80) mit 120–900 s und ist in Ordnung, zeigt aber keine Tempobereiche und fließt nicht ins Sportmodul ein. Eine Ursache, eine Korrektur, nicht zwei Befunde. Zweitlesung: abweichend im Urteil: die Zweitlesung urteilte «stimmt mit Auflage», nennt aber denselben fehlenden 2–15-min-Filter; am Code bestätigt

