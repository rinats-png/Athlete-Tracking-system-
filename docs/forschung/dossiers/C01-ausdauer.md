# C01 – Aerobe Ausdauer (VO2max, Cooper, Beep-Test, Yo-Yo, 30-15 IFT, FRIEND)

Stand 22.12.2026. **KI-Erstlesung. Alle Zahlen warten auf Zweitlesung; freigegeben ist damit nichts.**
Kein App-Code wurde geändert.

## 0. Ergebnis in Kürze

- Für keinen Ausdauertest ist heute eine externe Referenz aktiv (`references.ts` enthält keine, die früheren stehen in `referencesWithdrawn.ts`).
- **Frei lizenziert und zum Protokoll passend:** YYIR1 (Mittelwert/SD nach Sportart und Niveau, ab 16 Jahren) und gemessene VO2max (Laufband: HUNT3; Fahrrad: LowLands, niederländische 55–75-Jährige). VO2max nur, wenn die App den Ergometer-Modus erfasst.
- **Nicht übernahmefähig:** FRIEND (alle Fassungen), FitBack, Cooper-Normen für Erwachsene (keine frei lizenzierte gefunden), 20-m-Shuttle-Normen für Kinder (Protokoll, Einheit, Höhenlage oder Datenfehler).
- **Handlungsbedarf in der App:** siehe §6.

## 1. Tests im Bereich

| Kennung | App-Protokoll (Kurz) | Kennzahl in der App | Heutiger Vergleich |
|---|---|---|---|
| `cooper_12min` | 12 min gleichmäßig maximal, Bahn oder vermessene Strecke, auf 10 m; optional HF/RPE | Distanz (m), abgeleitet `vo2max_ml_kg_min` = (d − 504,9)/44,73 | keiner; `cooper-1968` zurückgezogen |
| `beep_test_20m` | 20-m-Pendellauf, Stufe 1–21 (Schritt 0,5) und Shuttle; Ende nach zweimal verfehlter Linie in Folge; gewertet wird die letzte vollständige Stufe | Stufe; VO2max nach Léger 1988 (8 + 0,5·Stufe km/h, Alter bei 18 gedeckelt, ab 8 Jahren) | keiner; Kinder-/Jugendnormen als Lücke geführt |
| `vo2max_ergospirometry` | Rampe/Stufen bis Ausbelastung, Laufband **oder** Fahrrad; ein Feld | gemessene VO2max | keiner; FRIEND als Lücke geführt, frühere Einträge zurückgezogen |
| `yo_yo_ir1` | 2 × 20 m + 5 m Erholungszone, 10 s aktiv, Original-Audio | `totalDistanceM` | keiner |
| `ift_30_15` | 40-m-Pendellauf 30 s / 15 s, Start 8 km/h, +0,5 je Stufe, letzte vollständige Stufe | `vIftKmh`; VO2max-Schätzung nach Buchheit 2008 (Fehlerangabe ~±5) | keiner |

**Nicht recherchiert** (gehören teils zu C16): `run_1000m`, `run_1_5_mile`, `run_2_mile`, `run_5min_mas`, `run_3min_all_out`, `critical_speed_run`, `bronco_shuttle_1200m`, Laktat-/Schwellentests, Ruffier-Dickson, sportartspezifische Ausdauertests.

## 2. Fundstellen

«voll» = relevante Teile und Tabellen im Volltext gelesen; «Abstract» = nur Abstract; «nein» = nicht gelesen.

| ID | Zitat | DOI / PMID | Lizenz | Population, n | Kennzahl, Einheit, Verfahren | Tabelle/Seite | gelesen |
|---|---|---|---|---|---|---|---|
| F1 | Loe et al. 2013, PLOS ONE (HUNT3) | 10.1371/journal.pone.0064319 · 23691196 | CC BY 4.0 | gesunde Erwachsene 20–90, Norwegen; n≈3679 (s. §6) | VO2max ml/kg/min, Laufband individuell gestuft, Atemgas | Tab. 1–2 | voll |
| F2 | LowLands Fitness Registry 2021, Eur J Appl Physiol | 10.1007/s00421-021-04596-6 · 33521869 | CC BY 4.0 | 6–65 J., Niederlande/Flandern; 3671 m, 941 w; ohne Leistungssportler, Rauchende, BMI > 30 | VO2max, **Fahrrad**, Atemgas, RER ≥ 1,0 und ≥ 85 % HFmax | Tab. 1–4 | voll |
| F3 | Niederländische Kohorte 55–75 (AMCOHF), Eur J Appl Physiol | 10.1007/s00421-025-05978-w · 40965602 | CC BY 4.0 | selbstständig lebende Ältere; n=632 (323 w, 309 m) | VO2peak, **Fahrrad**-Rampe 8–12 min | Tab. 1–2 | voll |
| F4 | Schmitz et al. 2018, Front Physiol (Yo-Yo-Übersicht) | 10.3389/fphys.2018.00870 · 30026706 | CC BY 4.0 | ≥ 16 J.; YYIR1: 239 Studien/Teilgruppen, n=4726 | Distanz (m), gepoolt | Abb. 2 (aus der Grafik abgelesen) | voll (ohne Supplement) |
| F5 | Frauenfußball-Benchmarks 2025/26, Sports Med (Korrektur 10.1007/s40279-025-02337-9, betrifft keine Werte hier) | 10.1007/s40279-025-02251-0 | CC BY 4.0 | Fußballerinnen Stufen 2–5 | YYIR1, V-IFT, VO2max gepoolt | Tab. 3, Abb. 2 | voll (Abb. nein) |
| F6 | Kaminsky et al. 2015, Mayo Clin Proc (FRIEND Laufband) | 10.1016/j.mayocp.2015.07.026 · 26455884 (PMC4919021) | keine CC-Lizenz | USA, 20–79; n=7783 | VO2max, Laufband, RER ≥ 1,0, Perzentile je Dekade | Tab. 3 | voll (**nur Fundstelle**) |
| F7 | FRIEND-Aktualisierung 2022, Mayo Clin Proc | 10.1016/j.mayocp.2021.08.020 · 34809986 | CC BY-NC-ND | USA, 20–89 | VO2max Laufband und Fahrrad | – | Abstract (nur Fundstelle) |
| F8 | FRIEND Fahrrad 2017, Mayo Clin Proc | 10.1016/j.mayocp.2016.10.003 · 27938891 | nur TDM-Lizenz | USA, 20–79; n=4494 | VO2max Fahrrad, RER ≥ 1,1 | – | Abstract (nur Fundstelle) |
| F9 | FRIEND international 2020, Mayo Clin Proc | 10.1016/j.mayocp.2019.06.013 · 31883698 | nur TDM-Lizenz | international | VO2max | – | nein |
| F10 | Korea 2019, J Clin Med (KISS FitS) | 10.3390/jcm8122191 · 31842294 | CC BY | gesunde Erwachsene; 1119 m, 1527 w | VO2max **aus Bruce-Belastungszeit geschätzt** | Tab. 2 | voll |
| F11 | Fleury-/Brasilien-Kohorte, Arq Bras Cardiol (VO2max-Kategorien) | 10.36660/abc.20190189 (PMC9363094) | CC BY-NC laut Volltext | Brasilien | VO2max-Kategorien | – | Volltext geladen, nicht ausgewertet (nur Fundstelle) |
| F12 | Ruderer Junioren/U23, J Hum Kinet 2014 | 10.2478/hukin-2014-0117 · 25713672 | CC BY 3.0 | Elite-Ruderer, Polen | VO2max auf Ruderergometer | – | voll |
| F13 | Léger et al. 1988, J Sports Sci | PMID 3184250 | keine freie Lizenz | 8–19 J. und Erwachsene 18–50 | 20-m-Shuttle, VO2max-Gleichung, Reliabilität | Abstract | Abstract |
| F14 | Cooper 1968, JAMA | 10.1001/jama.1968.03140030033008 · 5694044 | keine freie Lizenz | – | 12-min-Lauf | – | nein (kein Abstract) |
| F15 | Mayorga-Vega et al. 2016, PLOS ONE | 10.1371/journal.pone.0151671 · 26987118 | CC BY | Meta-Analyse; 12 min: 26 Studien, n=1204 | Validität Lauf-/Gehtests | Ergebnisse | voll |
| F16 | Mayorga-Vega et al. 2015, J Sports Sci Med | PMID 26336340 (PMC4541117) | ungeklärt | Meta-Analyse, 57 Studien | Validität 20-m-Shuttle | – | Abstract |
| F17 | Grgic et al. 2019, Sports Med (Yo-Yo-Reliabilität) | 10.1007/s40279-019-01143-4 · 31270753 | keine freie Lizenz | 19 Studien | ICC, CV | – | Abstract |
| F18 | Grgic et al. 2020, J Sport Health Sci (30-15-Reliabilität) | 10.1016/j.jshs.2020.04.010 · 32422345 | CC BY-NC-ND | 7 Studien | ICC, CV | – | Abstract |
| F19 | Krustrup et al. 2003, Med Sci Sports Exerc | PMID 12673156 | keine freie Lizenz | Fußball | YYIR1 | – | Abstract |
| F20 | Bangsbo et al. 2008, Sports Med | PMID 18081366 | keine freie Lizenz | Übersicht | Yo-Yo | – | Abstract |
| F21 | Čović et al. 2016, Front Physiol | 10.3389/fphys.2016.00510 | CC BY 4.0 | 17 Elite-Fußballerinnen | 30-15: V-IFT, Reliabilität | Tab. 1, 3 | voll |
| F22 | 30-15 bei Soldaten (Slowenien), Sci Rep 2022 | 10.1038/s41598-022-20315-3 · 36167789 | CC BY 4.0 | 34 Infanteristen | 30-15 Reliabilität/Validität | Tab. 2–3 | voll |
| F23 | Cheng et al. 2025, Front Physiol | 10.3389/fphys.2025.1668250 · 41178987 | CC BY 4.0 | 20 Studenten-Fußballer | 30-15 Reliabilität/Validität | Tab. 2–3 | voll |
| F24 | FUPRECOL Kolumbien, Am J Hum Biol | 10.1002/ajhb.22902 · 27500986 | CC BY | 9–17,9 J., Bogotá (2625 m); n=7244 | 20-m-Shuttle, **Gesamtzahl Shuttles** | Tab. 3–4 | voll |
| F25 | Kroatien 2023, PLOS ONE | 10.1371/journal.pone.0284410 · 37093827 | CC BY | 7–14 J., Zagreb; n=1612 | 20-m-Shuttle, Stufen | Tab. 2–4 | voll |
| F26 | Tibet 2022, Int J Environ Res Public Health | 10.3390/ijerph191912703 · 36232003 | CC BY | 7–18 J., 3650–4700 m; n=4667 | 20-m-Shuttle (FitnessGram), Laps | Tab. 1–3 | voll (Tabellen) |
| F27 | Tomkinson et al. 2017 und 2018 (Eurofit), Br J Sports Med | 10.1136/bjsports-2016-095987 · 10.1136/bjsports-2017-098253 | keine freie Lizenz | Kinder/Jugend international | 20-m-Shuttle | – | nein (nur Fundstelle) |
| F28 | FitBack (Ortega et al. 2023), Br J Sports Med | 10.1136/bjsports-2022-106176 · 36623866 | CC BY-NC | Europa, Kinder/Jugend | Fitnessbatterie | – | nein (nur Fundstelle) |
| F29 | Polizei Brasilien, J Strength Cond Res 2025 | PMID 39590513 | Verlag | 21–70 J.; n=8628 | 12-min-Lauf, Perzentile | – | Abstract (nur Fundstelle) |
| F30 | Polizeianwärter Australien, J Strength Cond Res 2024 (Campbell et al.) | über Consensus gefunden | Verlag | Rekruten; n≈1500 | 20-m-Shuttle, 2,4 km, Perzentile | – | Abstract (nur Fundstelle) |

## 3. Protokollabgleich

| Test | Urteil | Begründung |
|---|---|---|
| `vo2max_ergospirometry` ↔ F1 (Laufband) | passt **nur bei Modus Laufband** | Die App speichert den Modus nicht und hat keine Ausbelastungskriterien. |
| `vo2max_ergospirometry` ↔ F2, F3 (Fahrrad) | passt **nur bei Modus Fahrrad** | Laufband- und Fahrradwerte nicht mischen. |
| ↔ F10 (Korea) | weicht ab | geschätzt statt gemessen. |
| ↔ F12 (Ruderer) | weicht ab | Ruderergometer. |
| `cooper_12min` ↔ Literatur | unklar | Originalarbeit nicht gelesen; keine frei lizenzierte Erwachsenen-Norm für den 12-min-**Lauf** gefunden. |
| `beep_test_20m` ↔ F13 (Gleichung) | passt | Gleichung, Geschwindigkeit je Stufe und Altersdeckel der App stimmen mit dem Abstract überein. Die Halbstufen sind eine App-Festlegung. |
| `beep_test_20m` ↔ F24 | weicht ab | Start 8,5 km/h und Abbruchregel passen, aber Kennzahl = Shuttles gesamt, Höhenlage 2625 m. |
| `beep_test_20m` ↔ F25 | Protokoll passt, Daten nicht | siehe §6.5. |
| `beep_test_20m` ↔ F26 | weicht ab | große Höhe, Laps. |
| `yo_yo_ir1` ↔ F4 | passt | Originaltest YYIR1. Gepoolte Studien, Protokolltreue je Studie nicht prüfbar. |
| `ift_30_15` ↔ F21–F23 | passt | gleicher Test; für F5 gilt dasselbe. |

## 4. Übernahmefähige Werte (wartet auf Zweitlesung)

### 4.1 VO2max Laufband – HUNT3 (F1, Loe et al. 2013, CC BY 4.0, Tab. 2)

Mittelwert ± SD, ml/kg/min. **Nur Mittelwertvergleich**: keine Perzentile, keine Stufen ableiten.

| Alter | Männer | n | Frauen | n |
|---|---|---|---|---|
| 20–29 | 54,4 ± 8,4 | 199 | 43,0 ± 7,7 | 215 |
| 30–39 | 49,1 ± 7,5 | 324 | 40,0 ± 6,8 | 359 |
| 40–49 | 47,2 ± 7,7 | 526 | 38,4 ± 6,9 | 493 |
| 50–59 | 42,6 ± 7,4 | 466 | 34,4 ± 5,7 | 428 |
| 60–69 | 39,2 ± 6,7 | 300 | 31,1 ± 5,1 | 240 |
| 70+ | 35,3 ± 6,5 | 76 | 28,3 ± 5,2 | 53 |

### 4.2 VO2max Fahrrad – LowLands (F2, CC BY 4.0, Tab. 3)

Gleichungen mit Alter in Jahren, ml/kg/min. Gültig höchstens 6–65; nicht darüber hinaus rechnen. Die Spalte «70 Jahre» in Tab. 4 liegt außerhalb der Daten und wird nicht übernommen.

| Geschlecht | Linie | Gleichung (Tab. 3) | R² | SEE |
|---|---|---|---|---|
| m | Median | −0,0049·A² + 0,0884·A + 48,263 | 0,9859 | 1,4364 |
| m | Untergrenze (P3) | 0,0002·A³ − 0,0227·A² + 0,5809·A + 31,909 | 0,9996 | 1,4934 |
| m | Obergrenze (P97) | 0,00005·A³ − 0,0065·A² + 0,0655·A + 64,801 | 0,9758 | 0,5529 |
| w | Median | −0,0021·A² − 0,1407·A + 43,066 | 0,9989 | 0,5775 |
| w | Untergrenze (P3) | 0,0017·A² − 0,3995·A + 35,084 | 0,9982 | 0,4981 |
| w | Obergrenze (P97) | 0,0001·A³ − 0,0153·A² + 0,5674·A + 51,612 | 0,9894 | 1,3213 |

Schwach besetzt: ab 60 Jahren 32 Männer und 10 Frauen; 5–9 Jahre 40 / 31.

### 4.3 VO2peak Fahrrad 55–75 Jahre (F3, CC BY 4.0, Tab. 2)

ml/kg/min. Perzentile aus einem Modell, **ausgewertet bei medianer Größe und Masse des Bandes** (nicht rohe Perzentile).

| Gruppe (Größe cm / Masse kg) | P3 | P10 | P25 | P50 | P75 | P90 | P97 |
|---|---|---|---|---|---|---|---|
| w 55–59 (169 / 73,3) | 20,2 | 23,1 | 26,0 | 29,3 | 32,5 | 35,4 | 38,3 |
| w 60–64 (168 / 69,9) | 19,3 | 22,2 | 25,1 | 28,4 | 32,6 (?) | 34,5 | 37,4 |
| w 65–69 (166 / 67,6) | 18,3 | 21,1 | 24,1 | 27,3 | 30,5 | 33,5 | 36,3 |
| w 70–75 (165 / 66,6) | 16,9 | 19,7 | 22,7 | 25,9 | 29,1 | 32,1 | 34,9 |
| m 55–59 (183 / 87,4) | 27,2 | 30,0 | 33,0 | 36,2 | 39,4 | 42,4 | 45,2 |
| m 60–64 (182 / 85,4) | 24,8 | 27,7 | 30,6 | 33,8 | 37,1 | 40,0 | 42,9 |
| m 65–69 (180 / 83,9) | 22,3 | 25,1 | 28,1 | 31,3 | 34,5 | 37,5 | 40,3 |
| m 70–75 (180 / 83,2) | 19,7 | 22,6 | 25,5 | 28,8 | 32,0 | 34,9 | 38,8 (?) |

(?) = fällt aus dem Muster der Tabelle; so in der Quelle, nicht korrigiert. Vor Übernahme prüfen.

### 4.4 Yo-Yo IR1, Distanz in m (F4, Schmitz et al. 2018, CC BY 4.0, Abb. 2)

Mittelwert / SD, nach n gewichtet über Studien. **Nur Mittelwertvergleich zur Orientierung, ab 16 Jahren.** Die Perzentile der Arbeit sind aus einer Normalverteilung abgeleitet und werden nicht übernommen. Werte aus der Grafik abgelesen – Zweitlesung zwingend. Niveaus laut Arbeit: Top-Elite = international professionell, Elite = professionell, Sub-Elite = national, Amateur = regional.

| Sportart, Geschlecht, Niveau | Mittel / SD | Studien | n |
|---|---|---|---|
| Fußball m Top-Elite | 2302 / 509 | 21 | 288 |
| Fußball m Elite | 2126 / 456 | 22 | 429 |
| Fußball m Sub-Elite | 1891 / 466 | 37 | 802 |
| Fußball m Amateur | 1743 / 529 | 15 | 340 |
| Fußball w Sub-/Elite | 1197 / 502 | 15 | 212 |
| Fußball w Amateur | 920 / 322 | 3 | 19 |
| Basketball m Elite | 1891 / 694 | 7 | 109 |
| Basketball m Sub-Elite | 1408 / 514 | 5 | 68 |
| Basketball m Amateur | 996 / 464 | 1 | 14 |
| Basketball w Sub-/Elite | 738 / 255 | 3 | 44 |
| Handball m Elite | 1845 / 406 | 4 | 89 |
| Handball m Sub-Elite | 1371 / 401 | 3 | 103 |
| Handball w Elite | 1576 / 311 | 2 | 47 |
| Rugby/Rugby-Sevens/Gaelic m Elite | 1536 / 385 | 10 | 369 |
| Rugby/Gaelic m Sub-Elite | 1519 / 482 | 23 | 652 |
| Rugby/Sevens w Elite | 894 / 327 | 3 | 52 |
| Rugby m Amateur | 955 / 416 | 4 | 75 |
| «Football» (Bezeichnung der Arbeit) m Sub-/Elite | 1903 / 735 | 4 | 62 |
| Futsal m Elite | 1362 / 366 | 7 | 105 |
| Futsal w Amateur | 1319 / 249 | 1 | 29 |
| Hockey w Elite | 1255 / 344 | 2 | 44 |
| Hockey w Sub-Elite | 1140 / 405 | 2 | 40 |
| Schiedsrichter m Elite | 1791 / 505 | 8 | 129 |
| Schiedsrichter m Sub-Elite | 1221 / 284 | 2 | 25 |
| Schiedsrichter m Amateur | 1363 / 351 | 2 | 31 |
| Schiedsrichterinnen Sub-Elite | 408 / 125 | 1 | 5 |
| Cricket m Elite | 1929 / 251 | 2 | 24 |
| Cricket m Sub-Elite | 1049 / 285 | 1 | 27 |
| Skilanglauf m Elite | 2180 / 617 | 1 | 8 |
| Skilanglauf m Amateur | 1553 / 451 | 1 | 18 |
| Netball w Sub-Elite | 1311 / 119 | 3 | 26 |
| Tennis m Elite | 2216 / 123 | 1 | 14 |
| Squash m Elite | 1182 / 414 | 1 | 9 |
| Volleyball w Elite | 556 / 206 | 1 | 13 |
| Hurling m Elite | 2468 / 409 | 1 | 30 |
| Ultimate Frisbee m Sub-Elite | 1790 / 382 | 1 | 15 |
| Freizeitsportler m | 1339 / 534 | 13 | 211 |
| Freizeitsportlerinnen | 864 / 298 | 2 | 47 |
| Inaktive m | 706 / 584 | 4 | 102 |

Vorschlag: Zeilen mit nur 1–2 Studien nicht als Vergleich anbieten.

### 4.5 Nur zur Kenntnis (nicht zur Übernahme empfohlen)

F5 (CC BY 4.0, Tab. 3), Fußballerinnen **über alle Leistungsstufen gemischt**: YYIR1 gepoolt 1143 m, SD 275 (66 Studien); V-IFT 18,0 km/h, SD 1,1 (11 Studien); VO2max 49,0, SD 4,1 ml/kg/min (61 Studien). Ohne Trennung nach Niveau und Alter kein brauchbarer Vergleich; die stufenbezogenen Werte (Abb. 2) sind nicht gelesen.

## 5. Reliabilität, Messfehler, kleinste relevante Veränderung

| Test | Angabe | Quelle (Lizenz) |
|---|---|---|
| VO2max Laufband | Test-Retest r = 0,99; CV 1,8 % (Protokoll der Studie, nicht allgemein) | F1 (CC BY) |
| YYIR1 | CV 4,9 % (n=13), 7,3 % (junge Fußballer, n=24), 8,1 % (n=28), 8,7 % (Freizeit, n=16) | zitiert in F4 (CC BY) |
| 30-15, V-IFT | ICC 0,91; TE 0,31 km/h; CV 1,8 %; SWC 0,20 km/h (w Fußball) | F21 (CC BY) |
| 30-15, Endgeschwindigkeit | ICC 0,971; TE 0,24; CV 1,72 %; SWC 0,34 (Tabelle nennt «m/s», die Werte um 17 sprechen für km/h) | F22 (CC BY) |
| 30-15, V-IFT | ICC 0,92; CV 1,69 %; TE 0,35; SWC 0,27 km/h (m Studenten) | F23 (CC BY) |
| 30-15 VO2max-Schätzung | im Mittel rund 4 ml/kg/min über Laufband (54,05 gegen 49,97) | F23 (CC BY) |
| 12-min-Lauf | Validität gegen gemessene VO2max: korrigierte r = 0,78 (95-%-KI 0,72–0,83); Reliabilität: keine frei lizenzierte Angabe für Erwachsene gelesen | F15 (CC BY) |
| 20-m-Shuttle | Reliabilität und Validität: nur Fundstelle | F13, F16; adulte Reliabilität: PMID 36990865 (CC BY-NC-ND, nicht gelesen) |
| Yo-Yo allgemein / 30-15 Übersicht | nur Fundstelle | F17, F18 |

Die App bildet den Messfehler aus den eigenen Wiederholungen (`src/domain/change.ts`); die Werte oben sind Plausibilitätsanker, kein Ersatz.

## 6. Lücken, Widersprüche, Vorschläge

### 6.1 Befunde in der App (Handlungsbedarf)

1. **Gemessene VO2max ohne Modus.** `vo2max_ergospirometry` lässt Laufband und Fahrrad zu, speichert aber nicht, welches. Vorschlag: Pflichtfeld Modus (Schemaänderung → Migration), sinnvoll auch Ausbelastungskriterium (RER, HFmax). Ohne Modus kein externer Vergleich.
2. **Veränderung über zwei verschiedene Verfahren.** `src/domain/sportModule.ts` (`pick`) mischt für `vo2max_ml_kg_min` die Schätzungen aus `cooper_12min` und `beep_test_20m`; `SportModuleScreen` zeigt «latest − previous» auch dann, wenn beide aus verschiedenen Tests stammen. Das ist keine echte Veränderung. Vorschlag: Differenz nur innerhalb desselben Tests. (Dasselbe Muster betrifft `avg_pace_s_per_km` über verschiedene Strecken – an C16.) Am Code gelesen, nicht in der Oberfläche nachgestellt.
3. **Gemessene VO2max fehlt in den Sportmodulen** (`fromTests` nennt nur die Feldtests). Fachlich prüfen.
4. **Schätzwerte nie gegen Messreferenzen.** VO2max aus Cooper, Beep oder IFT darf nicht mit F1–F3 oder FRIEND verglichen werden.

### 6.2 FRIEND

Keine Zahlen ins Repository: 2015 ohne CC-Lizenz (auch wenn das Autorenmanuskript in PMC frei lesbar ist), 2022 CC BY-NC-ND, 2017/2020 nur TDM. Die Lückennotizen in `references.ts` (Fahrrad «Kaminsky et al. 2016», Laufband «Peterman et al. 2019») nennen nur zwei belegte Dekaden. Ergänzung zum Laufband: F6 (2015) enthält die vollständige Perzentiltabelle für 20–79 (Tab. 3), bleibt aber mangels Lizenz gesperrt. Eine Rechteanfrage nur mit Freigabe des Nutzers.

### 6.3 Cooper

Die Regression (d − 504,9)/44,73 und ihre Herkunft sind an der Originalarbeit **nicht geprüft** (F14 nicht gelesen). Keine frei lizenzierte Erwachsenen-Norm gefunden → Eigenvergleich; die Bänder `cooper-1968` bleiben gesperrt.

### 6.4 Beep-Test

Die App speichert die Audiofassung nicht; die Anleitung verlangt «dasselbe Audio-Protokoll». Andere Fassungen (Start, Stufenlänge) wurden nicht geprüft. Vorschlag: Fassung als Protokollmerkmal erfassen.

### 6.5 Datenfehler in freien Quellen

- F25 (Kroatien): In Tab. 4 ist die Spalte P95 in **allen** Zeilen gleich der Spalte P5. In Tab. 3 sind die «geglätteten» Stufen über das Alter nicht monoton (Jungen 7 J. höher als 8 J.), und die Zählweise der Stufen ist unklar. → **sperren**.
- F1 (HUNT3): Titel nennt 3816, Tab. 1 «All» 3678 bei 1929 m + 1881 w = 3810; die Altersgruppen in Tab. 2 ergeben 1891 + 1788 = 3679. Werte aus Tab. 2 verwenden, Widerspruch ausweisen.
- F3: Abstract und Tab. 1 nennen verschiedene Gesamtzahlen (611 gegen 661; 632 mit VO2peak); zwei Einzelwerte verdächtig (§4.3), in der Watt-Tabelle ebenfalls.

### 6.6 Kinder und Jugendliche

Für den Beep-Test fehlt weiter eine passende, frei lizenzierte Norm: F24 Höhenlage und Shuttle-Zählung, F25 Datenfehler, F26 große Höhe, F27/F28 Lizenz. → Lücke bleibt; Eigenvergleich.

### 6.7 Vorschlag je Test

| Test | Vorschlag |
|---|---|
| `yo_yo_ir1` | **übernehmen** (§4.4) als Mittelwertvergleich nach Sportart/Niveau, ab 16, nach Zweitlesung |
| `vo2max_ergospirometry` | **übernehmen** (§4.1–4.3), erst nach Einführung des Modusfelds; bis dahin sperren |
| `cooper_12min` | Eigenvergleich |
| `beep_test_20m` | Eigenvergleich; Fundstellen F27, F28 |
| `ift_30_15` | Eigenvergleich; Messfehler aus §5 als Anker |
| FRIEND | nur Fundstelle |

### 6.8 Nicht erreichbar oder nicht geleistet

Cooper 1968 (kein Abstract); Supplemente von F4 (Europe PMC Zeitüberschreitung, Verlagsseite liefert Bot-Schutz) – die YYIR1-Werte stammen daher aus Abb. 2; Volltexte F7–F9; Druck-Tabellen F27; Elicit (Zugang nicht freigeschaltet); Lizenzabfrage über PubMed (Ratenlimit, stattdessen PMC-XML und Crossref). Eine Retraktionsmeldung wurde bei den über Crossref geprüften Kernquellen nicht gefunden; nicht jede Zeile in §2 wurde dort geprüft.
