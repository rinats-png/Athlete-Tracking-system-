# Formelregistratur gegen die Originalquellen

KI-Lesung in zwei getrennten Durchgängen mit abschließendem Urteil. Freigegeben oder eingebaut ist damit nichts; der Code wurde nicht geändert. «Abstract» oder «sekundär» heißt: der Volltext wurde nicht gelesen.

Fertig: 13 von 51.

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

