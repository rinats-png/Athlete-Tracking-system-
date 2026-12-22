# B06 — Messfehler: Regel «besser/schlechter», hinterlegte Werte, Reliabilität

Stand 2026-12-22. **KI-Erstlesung.** Alle Werte «wartet auf Zweitlesung»; freigegeben ist damit nichts. Kein App-Code geändert.

Kennung: Im Sprintauftrag (`docs/masterauftraege/02-SPRINTAUFTRAG.md:258`) heisst B06 «Quellenstatus und Nutzungsrechte». Dieses Dossier behandelt den Messfehler, wie beauftragt, und liegt inhaltlich näher an B05 «Statistische Validierung».

Zahlen stehen hier nur aus CC-BY-Quellen. Bei anderen Quellen steht die Fundstelle und ob die **bereits in der App stehende** Zahl dort zu finden ist. Zeilennummern: Zweig `cloud/integration`, Arbeitsstand vom 2026-12-22.

## 0. Kurzbefund

1. Die Regel ist im Grundsatz richtig: eigener Messfehler, kein Urteil ohne Streuung, Schwelle 1,96·√2·TE. Die **Umsetzung** hält das versprochene 95-%-Band aber nicht ein.
2. Bei genau vier Messungen kann ein einzelner Sprung nach drei gleichen Werten **nie** als Veränderung gelten, auch nicht bei +900 %. Ab fünf Messungen gilt dagegen **jeder** Sprung nach sonst gleichen Werten, auch +1 %.
3. Vergleiche «erste gegen letzte Messung» melden bei vier Messungen in 14,6 % der Fälle eine Veränderung, wo keine ist (Soll 5 %).
4. Das Band der Formvorhersage enthält den künftigen Messwert bei vier Messungen nur in 57–72 % der Fälle (Soll 95 %).
5. Handzeit und Lichtschranke, Kontaktmatte und Video werden bei 10/20/30-m-Sprint und CMJ **vermischt**, obwohl der Kommentar in `protocolMatch.ts` das Gegenteil sagt.
6. Kein Literaturwert steuert heute ein Urteil. Von den angezeigten Angaben ist **eine der falschen Arbeit zugeschrieben** (MAS), **eine passt nicht zum Protokoll** (RSI), **eine gilt nicht für die Hauptkennzahl** (Sprungprofil), **fünf Notizen in Programmen sind ohne Quelle**.
7. Freie Reliabilitätswerte gefunden für Sprint 10/20/30 m, Schwimmen 200/400 m und CSS, Sprungprofil, Burpee 3 min und Drop-Jump-Kontaktzeit. Zum App-Protokoll passt davon weitgehend nur der Burpee-Test.

## 1. Heutiger Stand im Code

| Baustein | Ort | Inhalt |
|---|---|---|
| Urteil | `src/domain/change.ts:90` | `abs(Änderung) <= TE · 1,96·√2` → im Rauschen |
| Schätzung TE | `change.ts:191-205` | Standardabweichung der prozentualen Folgedifferenzen / √2, ab 4 Werten (`:39`) |
| Einzelvergleich | `change.ts:214-250` | gegen die vorige Messung; TE aus der **ganzen** Reihe, die beurteilte Messung eingeschlossen |
| Vergleichbarkeit | `src/domain/protocolMatch.ts:26-72` | Protokollversion, Methode, Abweichung, Abbruch, Versuchswahl, Bedingungsfelder; Gerät nur bei `deviceBound: 'critical'` |
| Programme | `src/data/library/programIndex.json` | alle 10 `typical_error` sind leer (Seed-Korrekturen 28–37); die Freitextnotizen sind geblieben |

Weitere Rechenstellen mit eigener Logik: `analytics.ts:126,268`, `personalComparison.ts:65`, `coachProof.ts:121`, `yearReview.ts:101-107`, `HistoryHome.tsx:80-92`, `AnalysisScreen.tsx:212`, `insightEngine.ts:311-319`, `cockpit.ts:209-225`, `durability.ts:184-223`, `raceSim.ts:107-111`, `formProjection.ts:143-163`, `workoutSummary.ts:100`, `feedback/history.ts:114`, `jump.ts:844`.

Schon bekannt: `docs/r11/sportwissenschaft.md` U1 mit Vorschlag V10 (Vier-Punkte-Problem), U1b (Trendlinie), U2 (Formvorhersage) sowie die Prüfbögen M1–M3 in `docs/r12/abnahmemappe/messgenauigkeit-belastung.md`. Neu sind hier die Zahlen dazu, die Verfahrensmischung und die Quellenbefunde.

## 2. Methodische Prüfung

### 2.1 Formel

- **TE = SD(Differenzen)/√2** ist die übliche Rechnung (H1, nur Abstract). Sie setzt voraus, dass sich zwischen den Messungen nichts verändert hat.
- **Schwelle:** 1,96·√2·TE ist rechnerisch gleich 1,96·SD(Differenzen). √2 hebt sich auf; geschätzt wird also nur **eine** Grösse aus n−1 Differenzen.
- **z statt t:** 1,96 gilt bei bekannter Streuung. Bei kleiner Stichprobe muss der Faktor grösser sein; H2 (CC BY, Tab. 2) nennt für 95 % 2,78 bei n = 5, 2,26 bei n = 10, 2,10 bei n = 20.
- **Folgedifferenzen sind nicht unabhängig** (jede Messung steckt in zwei Differenzen). Die Schätzung ist unsicherer, als n−1 vermuten lässt.
- **Kommentar `change.ts` («eher zu gross als zu klein») stimmt nur teilweise.** Ein gleichmässiger Anstieg fällt durch den Abzug des Mittelwerts heraus: 100, 101, 102, 103 ergibt TE ≈ 0,01 % und das Urteil «besser». Ein einzelner Sprung bläht die Schätzung dagegen auf. Derselbe Satz steht in `formulaRegistry.ts:235`.

### 2.2 Grenzfälle (mit dem echten Code gerechnet)

| Reihe | Änderung | angezeigte Schwelle | Urteil | Bewertung |
|---|---|---|---|---|
| 100, 100, 100, 150 | +50 % | 56,6 % | im Rauschen | falsch |
| 100, 100, 100, 1000 | +900 % | 1018 % | im Rauschen | falsch; Tippfehler fällt ebenfalls nicht auf |
| 100, 100, 100, 100, 101 | +1 % | 1 % | besser | nicht belegbar; Anzeige «1 % > 1 %» |
| 10, 10, 10, 10, 11 (Wdh.) | +10 % | 9,8 % | besser | eine Wiederholung = Zählauflösung |
| 100, 101, 102, 103 | +1 % | 0 % | besser | Schwelle 0 |
| 100, 101, 99, 120 | +21,2 % | 24,7 % | im Rauschen | Sprung hebt seine eigene Schwelle |
| `hr_drift_test` 3, 2, 1, −1, −3 | «+200 %» | 179,7 % | besser | Prozent von Prozent, ohne Sinn |

Grund: Bei einem einzelnen Sprung D nach sonst gleichen Werten ist die Schwelle 1,96·|D|/√k mit k = Zahl der Differenzen. Für k = 3 liegt sie immer über D, für k ≥ 4 immer darunter. Die Grösse des Sprungs spielt keine Rolle.

### 2.3 Trefferquote (Simulation)

40 000 Läufe je Zelle, wahre Tagesstreuung 3 %, normalverteilt, unabhängig. Verfahren A und C liefen mit dem App-Code, B und D sind nachgerechnet. n = Zahl der Messungen **vor** der beurteilten, bei A und C Zahl aller Messungen.

| Verfahren | Kennzahl | 4 | 5 | 6 | 8 | 12 | 20 |
|---|---|---|---|---|---|---|---|
| **A** App, letzte gegen vorletzte | Fehlalarm % | 3,6 | 1,5 | 1,1 | 2,3 | 3,6 | 4,6 |
| | echte +10 % erkannt | 11,3 | 12,2 | 24,9 | 42,0 | 52,8 | 57,2 |
| | echte +20 % erkannt | 9,5 | 27,8 | 73,7 | 91,4 | 96,3 | – |
| **B** Streuung nur aus den Messungen davor, z (so `insightEngine.ts`) | Fehlalarm % | 14,7 | 11,4 | 9,8 | 8,4 | 7,0 | 6,2 |
| **C** App, erste gegen letzte | Fehlalarm % | **14,6** | 11,0 | 9,2 | 7,5 | 6,5 | – |
| **D** neue Messung gegen Mittel davor, t·SD·√(1+1/n) | Fehlalarm % | 4,9 | 4,9 | 5,1 | 5,0 | 5,2 | 4,9 |
| | echte +10 % erkannt | 53,0 | 62,8 | 69,5 | 76,9 | 83,2 | 87,1 |
| | echte +20 % erkannt | 96,6 | 99,2 | 99,8 | 100 | 100 | 100 |

Lesart: Der direkte Vergleich (A) ist zu vorsichtig und übersieht bei wenigen Messungen fast alles. C ist zu grosszügig und betrifft Verlauf, Trainernachweis, Jahresrückblick und persönlichen Vergleich. D hält 5 % ein und erkennt mehr. D setzt allerdings eine **stabile Ausgangslage** voraus und ist während eines laufenden Trends nicht gültig.

### 2.4 Formvorhersage

`formProjection.ts:143-150` legt ±1,96·TE um den vorhergesagten Punkt. Es fehlen die Unsicherheit der Geraden, die mit dem Abstand zum Stichtag wächst, und das t-Quantil.

| Messungen | Abdeckung bei 0,25 / 0,5 / 1 × Zeitspanne (Soll 95 %) | «erreicht/verfehlt», obwohl wahrer Wert = Ziel |
|---|---|---|
| 4 | 72,1 / 66,9 / 56,8 % | 18,4 / 26,4 / 39,9 % |
| 6 | 80,1 / 73,4 / 61,6 % | 10,1 / 17,0 / 32,5 % |
| 10 | 84,0 / 80,2 / 70,7 % | 4,0 / 9,0 / 22,4 % |

Richtig wäre das Vorhersageintervall der Regression: t(n−2)·s·√(1 + 1/n + (x−x̄)²/Sxx).

### 2.5 Weitere Punkte

- **Nullwerte** fallen aus der Reihe (`change.ts:125,192`); danach werden Werte verglichen, die nicht aufeinanderfolgen.
- **Prozent ist nicht symmetrisch:** 5→6 sind +20 %, 6→5 sind −16,7 %. Die Log-Skala vermeidet das.
- **Frühere Urteile ändern sich nachträglich**, weil `changeReport` auch spätere Messungen in die Streuung nimmt.
- **Mehrfachvergleich:** «grösster Fortschritt» und «grösster Rückgang» sind das Maximum über viele Tests; der Fehlalarm steigt mit der Zahl der Tests.
- **Streuung 0 ergibt Schwelle 0:** `cockpit.ts:219-224` meldet 5,00 → 5,01 als «über dem Rauschen»; `insightEngine.ts:311-313` hat dieselbe Lücke (dort nur gelesen, nicht ausgeführt).
- **Ersatz `?? 0`** in `durability.ts:215` und `raceSim.ts:108`: greift bei der heutigen Mindestzahl nicht; dann trüge allein die gesetzte Untergrenze (3 Prozentpunkte bzw. 3 %, ohne Quelle).
- **Median** in `insightEngine.ts:315`: bei gerader Anzahl wird der obere statt des mittleren Werts genommen.
- **`jump.ts:844`** nutzt «Bänder überlappen sich» statt der √2-Regel. Bei 95-%-Bändern ist das strenger als die Hauptregel und damit eine zweite Schwelle.
- **Sprache:** «Die Verbesserung ist belegt» und «liegt also nicht am Messrauschen» (`src/i18n/de.json:1264-1265`, dazu 7 Sprachen) sagt mehr, als ein 95-%-Band hergibt.
- **Anzeige ohne Urteil:** `ReportScreen.tsx:436,524` und `OnePagerScreen.tsx:187` zeigen Prozentänderungen ohne Hinweis auf den Messfehler, obwohl `compareAssessments` das Urteil liefert (`analytics.ts:279`).

### 2.6 Richtung je Kennzahl

Alle 160 Tests durchgesehen: **keine falsche Richtung** gefunden. Für Prozentänderungen ungeeignet sind Kennzahlen, die 0 oder negativ werden können oder sehr klein sind: `hr_drift_test`, `ruffier_dickson_test`, `opener_simulation` (0–3 Versuche), `hr_recovery_60s` und kleine Wiederholungszahlen. Dort braucht es eine absolute Schwelle.

Grobe Auflösung: `beep_test_20m` beurteilt nur die Stufe, nicht den Shuttle; `cindy_20min_amrap` und `grappling_circuit_5min` nur volle Runden, nicht die angebrochene.

### 2.7 Mischung verschiedener Messverfahren

| Fall | Ort | Folge |
|---|---|---|
| Sprint und CMJ haben kein Methodenfeld; «unbekannt» gilt als gleich | `protocolMatch.ts:58,68`, `protocolV1.ts` | gerechnet: 5× Handzeit um 1,75 s, dann Lichtschranke 1,99 s → «schlechter», −13,7 %, kein Hinweis |
| 23 Katalogeinträge mit `deviceBound: 'high'` werden nicht nach Gerät getrennt | `change.ts:141,171`, `protocolMatch.ts:69` | Gerätewechsel erscheint als Entwicklung |
| Prüfbogen M3 sagt «Durch die Gerätebindung wird nichts Falsches verglichen» | `docs/r12/abnahmemappe/messgenauigkeit-belastung.md:113 ff.` | **Aussage falsch** |
| Methode still vorbelegt, wenn nichts gewählt wird | `TestRunScreen.tsx:205`, `ProtocolFields.tsx:27` | Illinois: «Lichtschranke», 1RM: «direkt gemessen», auch wenn es aus Wiederholungen geschätzt ist |
| `combat_rounds`: Rundenzahl und Pause fehlen als Bedingung | `protocolMatch.ts:39`, `testCatalogRaceSim.ts:87` | gerechnet: 3 → 5 Runden = «besser», +66,7 % |
| `hyrox_simulation`: Roxzone-Zeit freiwillig, zählt aber zur Gesamtzeit | `testCatalogRaceSim.ts:43` | mit und ohne Roxzone vermischt |
| Schwimmtests ausser Rücken/Brust/Schmetterling: Bahnlänge nicht erfasst | `protocolMatch.ts:41-43` | 25-m- und 50-m-Bahn vermischt. Die CSS-Anleitung (`testCatalogExtended.ts:73`) warnt selbst davor, ein Feld dafür gibt es nicht |
| `critical_speed_run`, `fv_profile_jump`, `hr_drift_test`, `strength_10rm`, `obstacle_course_sim`: Strecken, Lasten, Dauer, Übung, Strafen keine Bedingung | `protocolMatch.ts:26-48` | wie oben |
| Freitext in Abweichung und Abbruchgrund ist Teil des Schlüssels | `protocolMatch.ts:59-60` | jede andere Formulierung beginnt eine neue Reihe |

Beleg für die Trennung: In R2 massen vier Verfahren **dieselben** Läufe. Über 0–10 m lag das Mittel bei 1,98 s (Seilzug-Messgerät), 2,10 s (Lichtschranke) und 2,08 s (Video); rund 6 % Unterschied allein durch das Verfahren (Tab. 4). Für den CMJ siehe C06 §5 (App gegen Kraftmessplatte +4,16 cm).

## 3. Quellenprüfung der hinterlegten Angaben

| Angabe in der App | Ort | Befund |
|---|---|---|
| MAS «SEM 0,15–0,34 km/h», Berthon 1997 | `formulaRegistry.ts:319-320`, `testCatalogFieldV2.ts:36` | **Falsche Quelle.** Steht in Q1 (Dabonneville 2003). r = 0,94 gehört zu Berthon 1997 (Q2) |
| RSI «CV 2–3 % bei 20–50 cm» | `formulaRegistry.ts:355`, `fieldPhysiology.ts:209` | **Passt nicht zum Protokoll.** Q3: Zahl gerundet richtig, aber innerhalb einer Sitzung, 13 Basketballprofis, Kontaktmatte. Für 30 cm (Standard der App) nennt das Abstract keinen CV |
| Sprungprofil «Sfv CV 14–30 %» | `formulaRegistry.ts:369`, `fieldPhysiology.ts:256` | **Belegt** (R3), aber über alle Verfahren und auch für CMJ. Für das App-Verfahren (Squat Jump, Flugzeit) sind es 13,9–18,5 %. Für die Hauptkennzahl Pmax fehlt die Angabe; CV siehe §5 |
| Burpee «CV unter 3 %» | `testCatalogFieldV2.ts:702-703`, `src/i18n/content/*.json` | Ohne Quellenangabe in der App. **Belegbar** mit R5: 2,6 %, 20 Nationalkader-Athleten, nach Eingewöhnung (so auch C02) |
| D′ «CV 13 %», CS-Schätzfehler 0,14 m/s, Galbraith 2014 | `formulaRegistry.ts:299,306`, `fieldPhysiology.ts:15,72` | Belegt (Q4, Abstract; 10 Läufer) |
| 3-Minuten-Test «SEM 1,3–2,2 %» für CS, «27 %» für D′ | `fieldPhysiology.ts:15,105-106` | Belegt (Q5, Abstract; 12 Läufer). Die Spanne gilt dort für CS **und** weitere Kennwerte gemeinsam |
| 30-15 «Standardfehler 4,9, Bias +4,1 (2025)» | `formulaRegistry.ts:327`, `fieldPhysiology.ts:166` | Belegt (R6): SEE 4,91; 54,05 gegen 49,97 ml/kg/min. Im Register fehlt der Name der Quelle. n = 20, nur Studenten |
| Treppentest «etwa 9 %», Huskey 1989 | `formulaRegistry.ts:348` | Sinngemäss belegt (Q6), aber Unterschied zweier Aufbauten, **kein Messfehler** |
| Bosco «r = 0,95» | `formulaRegistry.ts:362` | Belegt (Q7, Abstract). Eine Korrelation sagt nichts über die Grösse des Messfehlers |
| Typischer Fehler, Hopkins 2000 | `formulaRegistry.ts:234` | Rechenweg belegt. Der Faktor 1,96·√2 ist **nicht** Hopkins' Empfehlung; laut Abstract zieht die Arbeit den typischen Fehler den 95-%-Grenzen vor |
| «je nach Test um 2 bis 8 %» | `change.ts:13` | Ohne Quelle (nur Kommentar) |
| 5 km «~1–2 %», 10 km «~1–2 %», 3RM «~2,5 kg», 5RM «~2,5–5 kg», 10RM «~5 %» | `programIndex.json`, sichtbar über `ProgramDetailScreen.tsx:164` | **Ohne Quelle, sichtbar** (Regel 6; siehe M1) |
| Untergrenzen 3 Prozentpunkte / 3 % | `durability.ts:39`, `raceSim.ts:109` | Ohne Quelle. Erste ist im Register als vorläufig geführt, zweite nicht |
| «unter 1 % unverändert» im Blockvergleich | `formulaRegistry.ts:282` | Ohne Quelle, im Register so benannt |

## 4. Fundstellen

Freie Lizenz (CC BY), Zahlen übernommen:

| ID | Zitat | DOI / PMID | Population, n | Kennzahl | Messverfahren | Stelle | gelesen |
|---|---|---|---|---|---|---|---|
| R1 | Holmberg et al. 2025, Sensors | 10.3390/s25072077 · 40218589 | 30 hochtrainierte Teamsportler (m), 7 Tage Abstand | Sprint 0–10, 10–20, 0–20 m | Lichtschranke, Start durch Bewegungssensor am hinteren Bein | Tab. 1 | Methoden, Ergebnisse |
| R2 | Grimbert Le Mer et al. 2026, Sports | 10.3390/sports14080339 · 42646877 | 17 Elite-Rugbyspieler, 3 Termine, je 1 Woche | Sprint 5–30 m, Vmax | Seilzug, GPS, Lichtschranke, Video zugleich | Tab. 1–4 | Tabellen, Teile |
| R3 | Lindberg et al. 2021, PLoS One | 10.1371/journal.pone.0245791 · 33524058 | 27 Athleten (m), gepoolt bis 82 | F0, V0, Pmax, Sfv, Sprunghöhe | Kraftmessplatte, Seilzug, Flugzeit | Tab. 3–4 | Ergebnisse, Tabellen |
| R4 | Scott, Burden, Dekerle 2024, J Hum Kinet | 10.5114/jhk/170882 · 38380294 | 32 nationale Schwimmer (17–19 J.), 3 Termine in 3 Wochen | 200 m, 400 m, CS, D′ | Video mit Auswertung der Zwischenzeiten, 25-m-Bahn | Tab. 2–4 | Methoden, Tabellen |
| R5 | Tai et al. 2022, Int J Environ Res Public Health | 10.3390/ijerph19105928 · 35627465 | 20 Nationalkader (10 m, 10 w), 3–7 Tage | Burpees in 3 min | Zählung | Tab. 2–3 | Methoden, Tabellen (auch C02 F9) |
| R6 | Cheng et al. 2025, Front Physiol | 10.3389/fphys.2025.1668250 · 41178987 | 20 Fussballer (Studenten, m) | 30-15, VO2max | Laufband-Spirometrie | Abstract, Tab. 2–3 | siehe C01 F23 |
| R7 | Tenelsen et al. 2019, Sports | 10.3390/sports7050114 · 31100833 | 49 aktive Erwachsene, 1 Woche | Kontaktzeit im Drop Jump, 24/43/62 cm | Kontaktmatte, Kraftmessplatte, Lichtschrankensystem | Tab. 1–4 | Tabellen |
| R8 | Grgic et al. 2020, Sports Med Open | 10.1186/s40798-020-00260-z · 32681399 | 32 Studien, n = 1595 | 1RM | Hantel, Geräte | Abstract | Abstract (voll in C19) |
| H2 | Swinton et al. 2018, Front Nutr | 10.3389/fnut.2018.00041 · 29892599 | Methodenarbeit | TE-Faktoren nach n | – | Tab. 2 | Teile |

Keine freie Lizenz, **nur Fundstelle**, alle nur im Abstract gelesen:

| ID | Zitat | DOI / PMID | wofür |
|---|---|---|---|
| H1 | Hopkins 2000, Sports Med | 10.2165/00007256-200030010-00001 · 10907753 | typischer Fehler |
| H3 | Hopkins et al. 2001, Sports Med | 10.2165/00007256-200131030-00005 · 11286357 | Reliabilität von Leistungstests, Übersicht |
| H4 | Haugen & Buchheit 2016, Sports Med | 10.1007/s40279-015-0446-0 · 26660758 | Sprintmessung: rät bei 10–20 m von Handzeit und einfacher Lichtschranke ab |
| Q1 | Dabonneville et al. 2003 | 10.1007/s00421-002-0617-1 · 12527963 | 5-Minuten-Lauf, 132 Personen, Wiederholung binnen 3 Wochen |
| Q2 | Berthon et al. 1997 | 10.1007/s004210050153 · 9088842 | 5-Minuten-Lauf, Gültigkeit |
| Q3 | Markwick et al. 2015 | 10.1123/ijspp.2014-0265 · 25394213 | RSI |
| Q4 | Galbraith et al. 2014 | 10.1123/ijspp.2013-0507 · 24622815 | kritische Geschwindigkeit |
| Q5 | Busso 2024 | 10.1123/ijspp.2023-0518 · 38897573 | 3-Minuten-Lauf |
| Q6 | Huskey 1989 | 2806226 | Treppentest |
| Q7 | Bosco, Luhtanen, Komi 1983 | 10.1007/bf00422166 · 6681758 | Sprungserie |
| Q8 | Klitzke Borszcz et al. 2020 | 10.1055/a-1018-1965 · 31952081 | FTP 20 min, 25 Radsportler, mit 45-min-Aufwärmen |
| Q9 | MacInnis et al. 2019 | 10.1123/ijspp.2018-0100 · 29809063 | 4- und 20-min-Zeitfahren, 8 Radsportler |
| Q10 | Hachana et al. 2013 | 10.1519/jsc.0b013e3182890ac3 · 23439329 | Illinois, SEM und MDC, 89 Sportler |
| Q11 | Munro & Herrington 2011 | 10.1519/jsc.0b013e3181d83335 · 21116200 | T-Test und Hop-Tests, Lerneffekt |
| Q12 | Bosquet et al. 2008; Arduini et al. 2011 | 17614018; 21450521 | HF-Erholung: Differenz nach 60 s **schlecht** wiederholbar |
| Q13 | Hopkins & Hewson 2001 | 10.1097/00005768-200109000-00023 · 11528349 | Laufwettkämpfe, Streuung von Rennen zu Rennen |
| Q14 | Marín-Jiménez et al. 2023 (CC BY-NC-ND) | 10.1016/j.jsams.2023.03.005 · 36990865 | 20-m-Shuttle, Erwachsene |
| Q15 | Marin-Jimenez et al. 2024 (CC BY-NC) | 10.1002/ejsc.12182 · 39167610 | Standweitsprung, Erwachsene |
| Q16 | Hetzler et al. 2010 | 10.1519/jsc.0b013e3181b2ba42 · 19996779 | abgewandelter Treppentest |

Rückzug und Korrektur: Für R1–R8, H1, H2 und Q1–Q5 führt Europe PMC keine solche Meldung (Abfrage 2026-12-22). Die übrigen Fundstellen sind darauf nicht geprüft; ein Abgleich mit Crossref steht aus.

## 5. Reliabilität für Tests ohne Wert

Einordnung, **kein Ersatz** für die eigene Streuung. TE/SEM beschreiben eine Einzelmessung; für den Vergleich zweier Messungen gilt der Faktor 2,77.

| Test der App | Wert | Quelle | Protokollabgleich |
|---|---|---|---|
| `sprint_10m` | CV 0,67 %; TE 0,012 s; ICC 0,93 | R1 | weicht ab: Startsensor am hinteren Bein |
| `sprint_20m` | CV 0,52 %; TE 0,016 s; ICC 0,95 | R1 | wie oben |
| `sprint_10m`, Lichtschranke | SEM 4,26 %; Mindestunterschied 11,80 %; ICC 0,39 | R2 | näher am Feld; Startabstand bei Zweitlesung prüfen |
| `sprint_20m`, Lichtschranke | SEM 2,45 %; 6,80 %; ICC 0,74 | R2 | wie oben |
| `sprint_30m`, Lichtschranke | SEM 1,80 %; 4,98 %; ICC 0,85 | R2 | wie oben |
| Sprint 10/20/30 m, Video | SEM 1,52 / 1,30 / 0,95 % | R2 | nur für Bildauswertung |
| `fv_profile_jump` (Pmax; Squat Jump, Flugzeit) | CV 4,4–5,8 % | R3, Tab. 3 | weicht ab: dort fünf Lasten (0–80 kg), in der App zwei bis drei |
| `fv_profile_jump` (Sfv; Squat Jump, Flugzeit) | CV 13,9–18,5 % | R3, Tab. 3 | wie oben |
| Sprunghöhe CMJ/SJ | TE 1,2 cm; CV 6,8 % | R3, Ergebnisse | siehe auch C06 §5 |
| `swim_400m` (Kraul) | TE 3,30 s; CV 1,25 % | R4, Tab. 2 | nur 25-m-Bahn; Start (Block/Abstoss) prüfen |
| `swim_css_test` (200/400 m, Kraul) | TE 0,04 m/s; CV 3,07 % | R4, Tab. 3 | weicht ab: gleiche Strecken, dort aber an getrennten Tagen (mindestens 48 h), in der App 400 m und 200 m in einer Einheit mit mindestens 10 min Pause |
| D′ Schwimmen (Kraul) | CV 42 % | R4, Tab. 4 | nicht für ein Urteil geeignet |
| `burpee_test_3min` | CV 2,6 %; TE 2,80 Wdh.; ICC 0,94 | R5 | passt weitgehend; nach Eingewöhnung |
| `drop_jump_rsi`, nur Kontaktzeit | 24 cm: SEM 11,8 ms, CV 5,1 %; 43 cm: 10,5 ms, 4,3 % (Matte, beidbeinig) | R7, Tab. 3 | weicht ab: andere Fallhöhen, **nicht** RSI |
| 1RM-Tests | Median-CV 4,2 % (0,5–12,1 %) | R8 | passt für direkt gemessenes 1RM |

In anderen Dossiers: CMJ je Verfahren, Standweitsprung ohne Armschwung (C06 §5); Yo-Yo, 30-15 (C01 §5); Griffkraft (C03 §5); Wingate (C16 §5); Rudern 2000 m (C19 §5); SJFT (C15 §5).

**Nur Fundstelle:** FTP 20 min (Q8, Q9), Illinois (Q10), T-Test (Q11), HF-Erholung (Q12), 20-m-Shuttle (Q14), Standweitsprung mit Armschwung (Q15).

**Nichts Passendes gefunden:** Klimmzüge, Dead Hang, Plank und Liegestütze bei Erwachsenen, 5-/10-km-Feldlauf (nur Wettkampfstreuung, Q13), Cooper-Lauf bei Erwachsenen, HYROX, Fran, Cindy. Die Suche lief nur über Europe PMC und ist nicht erschöpfend.

**Unstimmigkeiten in den Quellen, vor Übernahme klären:**
- R1: «MDC95» entspricht 1,96·SEM, der Faktor √2 fehlt; ausserdem nennt die Tabelle TE und SEM verschieden (0–20 m: 0,016 und 0,029 s). MDC95 von dort nicht übernehmen.
- R1 und R2 unterscheiden sich über 10 m um ein Mehrfaches. Startverfahren und Gruppe bestimmen den Messfehler mit; **ein** Literaturwert für «10-m-Sprint» wäre irreführend.
- R4, Tab. 3: Die Prozentangaben zur kleinsten nachweisbaren Änderung sind dieselben wie in Tab. 2 für 200 m und passen nicht zu den m/s-Werten daneben. Vermutlich ein Übertragungsfehler.

## 6. Fehlerliste und Vorschlag

Änderungen an der Regel verschieben, **wann** die App «besser» sagt. Das ist in `docs/r11/sportwissenschaft.md` (E5) als Entscheidung geführt und bleibt beim Betreiber.

### P1 — falsche Aussage möglich

1. `change.ts:242-243` (Streuung aus der ganzen Reihe): beurteilte Messung herausnehmen und t-Faktor nach Zahl der Messungen verwenden (Verfahren D bei stabiler Ausgangslage). **Nicht** nur herausnehmen: Mit 1,96 stiege der Fehlalarm bei vier Vormessungen auf 14,7 %.
2. `personalComparison.ts:65`, `coachProof.ts:121-122`, `yearReview.ts:101-107`, `HistoryHome.tsx:92`: erste gegen letzte Messung mit t-Faktor, sonst kein Urteil unter etwa 8 Messungen.
3. `protocolMatch.ts:58,69`, `change.ts:141,171`: bei `deviceBound: 'high'` nach Gerät/Verfahren trennen; «unbekannt» gegen «bekannt» nicht vergleichen. Sprint und Sprungtests brauchen ein Methodenfeld in `protocolV1.ts`.
4. `TestRunScreen.tsx:205`, `ProtocolFields.tsx:27`: Methode bei mehreren Möglichkeiten nicht vorbelegen; 1RM mit mehr als einer Wiederholung als geschätzt speichern.
5. `protocolMatch.ts:26-48`: fehlende Bedingungen ergänzen (`combat_rounds` Rundenzahl und Pause; `hyrox_simulation` Roxzone; Bahnlänge aller Schwimmtests; übrige aus §2.7).
6. `formProjection.ts:143-163`: Vorhersageintervall statt ±1,96·TE; bis dahin «erreicht/verfehlt» nicht ausgeben.
7. `change.ts:93-98`, `cockpit.ts:219-224`, `insightEngine.ts:311-313`: Untergrenze der Schwelle = Ablese- oder Zählschritt des Tests, nie 0.

### P2 — Quelle oder Wortlaut

8. `formulaRegistry.ts:319-320`, `testCatalogFieldV2.ts:36`: SEM auf Dabonneville et al. 2003 umschreiben.
9. `programIndex.json` (sichtbar `ProgramDetailScreen.tsx:164`): fünf Zahlennotizen ohne Quelle entfernen (Seed-Korrektur, wie bei `typical_error`).
10. `formulaRegistry.ts:355`, `fieldPhysiology.ts:209`: «innerhalb einer Sitzung, 20/40/50 cm» ergänzen oder Zahl streichen.
11. `formulaRegistry.ts:369`: CV von Pmax ergänzen und Sfv auf Squat Jump/Flugzeit eingrenzen (R3).
12. `testCatalogFieldV2.ts:702-703` und Sprachdateien: Quelle R5 nachtragen, «bei trainierten Athleten nach Eingewöhnung».
13. `formulaRegistry.ts:327`: Quelle nennen (Cheng et al. 2025, n = 20).
14. `formulaRegistry.ts:235`, `change.ts:118-122`: Satz «eher zu gross» berichtigen; Faktor als eigene Festlegung kennzeichnen.
15. `de.json:1264-1265` und 7 Sprachen: «liegt über deiner üblichen Schwankung» statt «ist belegt».
16. Prüfbogen M3: falschen Satz zur Gerätebindung berichtigen.

### P3 — Genauigkeit

17. `hr_drift_test`, `ruffier_dickson_test`, `opener_simulation`, `hr_recovery_60s`: absolute statt prozentuale Änderung.
18. `testCatalog.ts:193,334`, `testCatalogDocument.ts:145`: Shuttle bzw. angebrochene Runde in die Kennzahl nehmen.
19. `protocolMatch.ts:59-60`: Abweichung und Abbruch als Auswahl statt Freitext vergleichen.
20. `insightEngine.ts:315` Median; `jump.ts:844` gemeinsame Regel; `ReportScreen.tsx:436,524` und `OnePagerScreen.tsx:187` Urteil anzeigen; `raceSim.ts:109` als vorläufig ins Register.

### Literaturwerte in der App

Vorschlag: **nicht** als Ersatz verwenden, solange die eigene Streuung fehlt; «keine Aussage» bleibt richtig. Denkbar ist nach Zweitlesung ein Hinweis («in Studien rund x %»), nur mit gleichem Verfahren und genannter Gruppe. Dafür kommen heute nur `burpee_test_3min` (R5) und direkt gemessenes 1RM (R8, C19) in Frage. CSS (R4), Sprungprofil (R3) und Sprint (R1, R2) weichen im Protokoll ab; beim Sprint müssten zuerst Startabstand und Verfahren gespeichert werden.

### Grenzen dieser Prüfung

Die Simulation nimmt unabhängige, normalverteilte Tagesschwankung von 3 % an. Echte Reihen haben Trends, Lerneffekte und Ausreisser; die Prozentwerte zeigen die Richtung, nicht die genaue Fehlerrate in der App. PubMed-Werkzeuge wurden nicht benutzt; Suche und Volltexte über Europe PMC.
