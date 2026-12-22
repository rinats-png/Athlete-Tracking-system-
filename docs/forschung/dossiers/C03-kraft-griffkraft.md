# C03 – Maximalkraft, relative Kraft, Griffkraft

Stand 22.12.2026. **KI-Erstlesung; nichts ist freigegeben.** Kein App-Code geändert. «voll» = Text samt benötigter Tabellen gelesen (maschinell
oder am Text), «nur Abstract», «nicht gelesen». Zahlen stehen hier nur aus Quellen mit freier Lizenz.

## 0. Zu den vorgegebenen Ausgangspunkten

| Vorgabe | Befund |
|---|---|
| PMID 36623866 | Ist **FitBack** (Ortega et al. 2023, Kinder/Jugendliche 6–18, Tomkinson Mitautor), nicht «Tomkinson 2025». CC BY-NC 4.0 → nur Fundstelle. |
| eprints.gla.ac.uk/339600 | Tomkinson et al. 2025, Erwachsene, = PMID 39647778. CC BY 4.0. Hinterlegt sind Artikel und Supplement. |
| PMID 34809986 | **FRIEND 2022 (Kaminsky), VO2max** – enthält keine Griffkraft. Gehört zu C01. Laut Europe PMC CC BY-NC-ND → nur Fundstelle. |

## 1. Tests im Bereich

| Test (Kennung) | App-Protokoll (Kurzform) | Kennzahl in der App | Vergleich heute |
|---|---|---|---|
| `back_squat_1rm` | direktes 1RM oder Epley 2–10 Wdh.; Hüftfalte unter Knieoberkante | `one_rm_kg`, `relative_strength_bw` | keiner |
| `bench_press_1rm` | wie oben; kurze Pause auf der Brust, Gesäss auf der Bank | wie oben | keiner |
| `deadlift_1rm` | wie oben; konventionell, Gürtel ja, Zughilfen nein | wie oben | keiner |
| `overhead_press_1rm` | stehend, ohne Beineinsatz; Epley bis 10 Wdh. | wie oben | keiner |
| `clean_1rm`, `clean_and_jerk_1rm`, `snatch_1rm` | IWF-Wertung (C&J, Reissen), Epley bis 3 Wdh. | wie oben, `sinclair_points` | keiner |
| `weighted_pull_up_1rm` | Gesamtlast aus Körper- und Zusatzgewicht, Epley bis 5 Wdh. | `total_load_kg`, `total_load_bw` | keiner |
| `strength_3rm`, `strength_5rm`, `strength_10rm` | direkte Mehrfach-Maxima, Summe der Lifts | `total3RmKg` usw. | keiner |
| `isometric_mid_thigh_pull` | 3 Versuche, Kraftmessplatte/Zuggestell | `peakForceN` | keiner |
| `grip_strength` | stehend, Arm am Körper, Ellbogen 90°, 3 Versuche je Hand | `gripKg` («Griffkraft rechts»), `gripLeftKg`, `grip_relative` (kg je kg Körpergewicht) | Dodds bis 19 (Stufe), Tomkinson ab 20 (nur Orientierung) |

Nicht recherchiert: `whole_body_isometric_force`, `isometric_adduction_single_leg`, `bear_complex`; Griffausdauer (`grip_hang_time`, Judogi-Tests).

## 2. Fundstellen

| ID | Zitat | DOI / PMID | Lizenz (nachgeschlagen) | Population, n | Kennzahl, Verfahren | Stelle | gelesen |
|---|---|---|---|---|---|---|---|
| F1 | Tomkinson et al. 2025, J Sport Health Sci 14:101014 | [10.1016/j.jshs.2024.101014](https://doi.org/10.1016/j.jshs.2024.101014) / 39647778 | CC BY 4.0 | 2 405 863 Erwachsene ab 20, 69 Länder/Regionen, ohne Sport-, Berufs- und Krankheitsgruppen | Griffkraft kg und kg/m²; harmonisiert: hydraulisch, **sitzend**, Ellbogen gebeugt, beide Hände, 3 Versuche, Maximum | Tab. 2, 3; Suppl. Tab. 3a–3e | voll, Supplement in den Methodenteilen |
| F2 | Dodds et al. 2014, PLoS One 9:e113637 | [10.1371/journal.pone.0113637](https://doi.org/10.1371/journal.pone.0113637) / 25474696 | CC BY 4.0 | Grossbritannien, 12 Studien, 49 964 Personen, 4–90+ | Griffkraft kg, Maximum aller Versuche; Geräte und Haltung gemischt | Tab. 1, 2 | voll |
| F3 | Ortega et al. 2023 (FitBack), Br J Sports Med 57:299 | [10.1136/bjsports-2022-106176](https://doi.org/10.1136/bjsports-2022-106176) / 36623866 | **CC BY-NC** → nur Fundstelle | Europa 6–18, 34 Länder, Griffkraft n = 787 966 | Mittel der Bestwerte beider Hände; ALPHA-Batterie (Haltung im Artikel nicht beschrieben) | Tab. 2 | voll |
| F4 | van den Hoek et al. 2024, J Sci Med Sport 27:734 | [10.1016/j.jsams.2024.07.005](https://doi.org/10.1016/j.jsams.2024.07.005) / 39060209 | CC BY 4.0 (Artikel, Crossref) | dopingkontrollierter Kraftdreikampf ohne unterstützende Ausrüstung («unequipped»), 1968–2022, 809 986 Wettkampfeinträge (571 650 m, 238 336 w), 12–96 J. | bester gültiger Versuch je Lift / Körpergewicht | Tab. 1–4 | voll (Haupttext, UniSC-Repositorium); Suppl. S1–S5 nicht gelesen |
| F5 | Grgic et al. 2020, Sports Med Open 6:31 | [10.1186/s40798-020-00260-z](https://doi.org/10.1186/s40798-020-00260-z) / 32681399 | CC BY | 32 Studien, n = 1595 | Test-Retest 1RM | Ergebnisse, Tab. 3 | voll |
| F6 | Meta-Analyse zur Messfehlergrösse Griffkraft, J Sports Sci Med 2025 | [10.52082/jssm.2025.543](https://doi.org/10.52082/jssm.2025.543) / 40933322 | CC BY (Europe PMC) | 48 Studien, gesunde Personen | minimale Differenz (MD, %MD) | Abstract | nur Abstract (kein PMC-Volltext abrufbar) |
| F7 | Nuzzo et al. 2024, Sports Med 54:303 | [10.1007/s40279-023-01937-7](https://doi.org/10.1007/s40279-023-01937-7) / 37792272 | CC BY | 6970 Personen, 269 Studien | Wiederholungen je %1RM (v. a. Bankdrücken, Beinpresse) | Text, Abb. 2 | voll (Abbildungen nicht) |
| F8 | Reynolds et al. 2006, J Strength Cond Res 20:584 | 10.1519/R-15304.1 / 16937972 | nicht frei | 70 Erwachsene, Brust- und Beinpresse | 1RM aus Mehrfach-Maxima | Abstract | nur Abstract |
| F9 | Comfort & McMahon 2015, J Strength Cond Res 29:3089 | 10.1519/JSC.0000000000000815 / 25559912 | nicht frei | 44 unerfahrene College-Athleten | Messfehler Kniebeuge und Power Clean | Abstract | nur Abstract |
| F10 | Faigenbaum et al. 2012, J Strength Cond Res 26:432 | 10.1519/JSC.0b013e318220db2c / 22233786 | ungeklärt (PMC3561668) | 36 männliche Jugendliche | Messfehler 1RM Power Clean | Abstract | nur Abstract |
| F11 | España-Romero et al. 2010, J Strength Cond Res 24:272 | 10.1519/JSC.0b013e3181b296a5 / 19966590 | nicht frei | 66 Jugendliche 12–16 | Ellbogen gestreckt gegen 90° | Abstract | nur Abstract |
| F12 | Watanabe et al. 2005, J Hand Surg Am 30:603 | 10.1016/j.jhsa.2004.12.007 / 15925174 | nicht frei | 100 Erwachsene | stehend, sitzend, liegend | Abstract | nur Abstract |
| F13 | Xu et al. 2021, J Clin Densitom 24:638 | 10.1016/j.jocd.2021.01.005 / 33526316 | nicht frei | 764 Personen | vier Haltungen | Abstract | nur Abstract |
| F14 | Richards 1997, Arch Phys Med Rehabil 78:1154 | 10.1016/s0003-9993(97)90143-x / 9339168 | nicht frei | 74 Erwachsene | sitzend/liegend (Methodik nennt «standing», Ergebnis «supine») | Abstract | nur Abstract |
| F15 | Roberts et al. 2011, Age Ageing 40:423 | 10.1093/ageing/afr051 / 21624928 | nicht geprüft | Übersicht Messprotokolle | standardisiertes Vorgehen | Abstract | nur Abstract |
| F16 | Reliabilität IMTP, systematische Übersicht, Biol Sport 2022 | 10.5114/biolsport.2022.106149 / 35309521 | **CC BY-NC-ND** | – | IMTP Test-Retest | – | nicht gelesen |

Retraktion/Korrektur: Crossref (F1, F2, F4) und Europe PMC (F1–F3) zeigen keinen Vermerk. F5–F16 nicht gesondert geprüft.

## 3. Protokollabgleich

| Test | Quelle | Urteil | Worin |
|---|---|---|---|
| `back_squat_1rm` | F4 | **passt** (nur direktes 1RM) | Tiefe entspricht der App-Vorgabe; zu Gürtel und Bandagen sagt Tab. 1 nichts |
| `bench_press_1rm` | F4 | **passt** (nur direktes 1RM) | ruhende Stange auf der Brust, Gesäss auf der Bank; Griffweite höchstens 81 cm (App ohne Vorgabe) |
| `deadlift_1rm` | F4 | **weicht teils ab** | Wettkampfregeln schreiben die Standweite nicht vor (Tab. 1), Sumo ist damit enthalten; App-Standard ist konventionell |
| übrige 1RM, 3/5/10RM, IMTP | – | keine passende Quelle gefunden | – |
| `grip_strength` ab 20 | F1 | **weicht ab** | Quelle sitzend, App stehend; Quelle Bestwert beider Hände, App wertet `gripKg` = rechte Hand |
| `grip_strength` bis 19 | F2 | **unklar bis abweichend** | unter 16 nur sitzend mit Jamar erhoben (SWS 4–7, ALSPAC 10–14; Tab. 1), App stehend; Bestwert beider Hände |
| `grip_strength` 6–18 | F3 | **weicht ab** | Mittel beider Hände statt einer Hand; Haltung im Artikel nicht beschrieben (F11, teils gleiche Autoren, empfiehlt beim TKK-Gerät den gestreckten Arm; App 90°); Lizenz |

### 3.1 Sitzend gegen stehend (Kernfrage)
- F1 selbst schätzt aus Rohdaten (n = 366 367, Poisson-Modell): stehend/sitzend = **1,107**, Umrechnungsfaktor stehend → sitzend **0,903** (Suppl. Tab. 3a). Das ist ein Gruppenmittel aus einem Vergleich zwischen Studien, keine Messung an denselben Personen.
- F2 fand in Sensitivitätsanalysen zwischen stehend und sitzend Zentilunterschiede von in der Regel **unter 10 %**.
- F12 (nur Abstract) fand keinen Unterschied stehend/sitzend; F13 (nur Abstract) höhere Werte stehend mit gestrecktem Arm.
- Folge: Die Richtung der Abweichung ist möglich, die Grösse unsicher (0 bis etwa 10 %). Trifft der Faktor aus F1 zu, erscheint das Perzentil für stehend Gemessene deutlich zu hoch. Rechenbeispiel aus F1: Männer 30–34, Median 49,7 kg; × 1,107 = 55,0 kg, das liegt in der Sitzend-Tabelle knapp über P70 (54,4 kg).
- Die heutige Bindung «nur Orientierung» ist damit richtig. Eine stille Umrechnung wird **nicht** empfohlen.

### 3.2 Welche Hand (bisher nicht geführt)
F1 bezieht sich auf den Bestwert beider Hände. Suppl. Tab. 3c gibt bei 3 Versuchen und Maximum das Verhältnis zum Bezug an: rechts 0,977, links 0,924, dominant 0,979, nicht dominant 0,922. Die App vergleicht immer die **rechte** Hand. Linkshändige werden so im Mittel mit der schwächeren Hand verglichen. Sinnvoll: für den Fremdvergleich `max(gripKg, gripLeftKg)`, mit Hinweis, wenn nur eine Hand erfasst ist. Gilt für F2 genauso.

### 3.3 Alterszuordnung Dodds (F2)
- Tab. 2 nennt Zentile «for the exact ages shown» (GAMLSS, Alter 5, 10 … 90). Das **± 2,5 Jahre** steht nur bei der Spalte der Beobachtungszahl. Die Quelle erlaubt damit **keine** Anwendung eines Stützstellenwerts auf ein Altersfenster; die Zuordnung in `referencesBase.ts` ist eine eigene Setzung.
- Wirkung im Code (`STUETZSTELLE_SPANNE = 2`, vollendete Jahre): 3–7 → 5, 8–12 → 10, 13–17 → 15, 18–19 → 20. Eine Person mit 17 (bis 17,99 Jahre) wird mit exakt 15-Jährigen verglichen, eine mit 13 ebenfalls.
- Grössenordnung nach F2 selbst (Median Männer 17 / 29 / 40 kg bei 10 / 15 / 20 Jahren, also gut 2 kg je Jahr): an den Rändern Verschiebungen von mehreren Kilogramm; Jüngere werden zu schwach, Ältere zu stark eingeordnet. Stufen an diesen Rändern sind nicht belastbar.
- Für 8–9 und 15 Jahre enthält keine der 12 Studien Messungen (Tab. 1); die Werte dort sind Modellverlauf.
- Die App zeigt für F2 eine **Stufe ohne Protokollhinweis** (`protokollhinweis: null`), obwohl die Kinderdaten sitzend erhoben sind.

### 3.4 Prüfung des heutigen Bestands
Maschineller Vergleich `entries.generated.ts` gegen die Quelltabellen: **34/34** Einträge Tomkinson (P5–P95, F1 Tab. 2) und **36/36** Einträge Dodds (n, P10–P90, Mittel, SD, F2 Tab. 2) ohne Abweichung.

## 4. Übernahmefähige Werte (wartet auf Zweitlesung)

### 4.1 Relative Kraft Kraftdreikampf (F4, CC BY 4.0)
Einheit: gehobene Last / Körpergewicht (entspricht `relative_strength_bw`); höher = besser. Namensnennung: van den Hoek et al. (2024), J Sci Med Sport 27:734–742, https://doi.org/10.1016/j.jsams.2024.07.005, CC BY 4.0.

Bedingungen für jede Anbindung:
1. Nur **direktes 1RM** (`reps = 1`), nie Epley-Schätzung.
2. Kohorte «Wettkampf-Kraftdreikampf, dopingkontrolliert, ohne unterstützende Ausrüstung», **nicht** Bevölkerung oder allgemeine Sportler; die Autoren warnen ausdrücklich vor dieser Übertragung. Höchstens Disziplin `powerlifting`, sonst nur Orientierung.
3. Kreuzheben nur mit Protokollhinweis (Sumo enthalten).
4. Mehrfacheinträge derselben Person sind enthalten; Perzentile beschreiben Wettkampfeinträge, nicht Personen.
5. n je Zelle als «unbekannt» führen (siehe unten). Klasse 80+ nicht anbinden (sehr kleine, unsichere Zellen).

| Geschlecht | Test | Alter (J.) | P10 | P20 | P30 | P40 | P50 | P60 | P70 | P80 | P90 | Fundstelle |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| w | `back_squat_1rm` | 12–17 | 1,01 | 1,15 | 1,26 | 1,36 | 1,45 | 1,55 | 1,65 | 1,77 | 1,95 | Tab. 3, Squat |
| w | `back_squat_1rm` | 18–35 | 1,23 | 1,40 | 1,52 | 1,62 | 1,72 | 1,82 | 1,93 | 2,07 | 2,26 | Tab. 3, Squat |
| w | `back_squat_1rm` | 36–59 | 1,01 | 1,17 | 1,30 | 1,41 | 1,51 | 1,61 | 1,73 | 1,85 | 2,05 | Tab. 3, Squat |
| w | `back_squat_1rm` | 60–79 | 0,72 | 0,87 | 0,99 | 1,08 | 1,17 | 1,26 | 1,36 | 1,48 | 1,65 | Tab. 3, Squat |
| w | `back_squat_1rm` | 80+ | 0,29 | 0,32 | 0,49 | 0,55 | 0,67 | 0,78 | 0,90 | 0,96 | 1,01 | Tab. 3, Squat |
| w | `bench_press_1rm` | 12–17 | 0,56 | 0,63 | 0,70 | 0,75 | 0,81 | 0,87 | 0,94 | 1,02 | 1,14 | Tab. 3, Bench press |
| w | `bench_press_1rm` | 18–35 | 0,67 | 0,77 | 0,84 | 0,90 | 0,96 | 1,03 | 1,10 | 1,20 | 1,35 | Tab. 3, Bench press |
| w | `bench_press_1rm` | 36–59 | 0,62 | 0,70 | 0,77 | 0,84 | 0,90 | 0,97 | 1,04 | 1,14 | 1,28 | Tab. 3, Bench press |
| w | `bench_press_1rm` | 60–79 | 0,49 | 0,56 | 0,62 | 0,67 | 0,72 | 0,77 | 0,85 | 0,93 | 1,04 | Tab. 3, Bench press |
| w | `bench_press_1rm` | 80+ | 0,41 | 0,43 | 0,46 | 0,49 | 0,55 | 0,59 | 0,67 | 0,74 | 0,92 | Tab. 3, Bench press |
| w | `deadlift_1rm` | 12–17 | 1,26 | 1,43 | 1,55 | 1,66 | 1,76 | 1,87 | 1,98 | 2,11 | 2,30 | Tab. 3, Deadlift |
| w | `deadlift_1rm` | 18–35 | 1,49 | 1,68 | 1,82 | 1,94 | 2,06 | 2,17 | 2,30 | 2,45 | 2,66 | Tab. 3, Deadlift |
| w | `deadlift_1rm` | 36–59 | 1,32 | 1,50 | 1,64 | 1,76 | 1,88 | 2,00 | 2,13 | 2,28 | 2,51 | Tab. 3, Deadlift |
| w | `deadlift_1rm` | 60–79 | 1,11 | 1,27 | 1,39 | 1,49 | 1,60 | 1,71 | 1,85 | 1,98 | 2,19 | Tab. 3, Deadlift |
| w | `deadlift_1rm` | 80+ | 0,61 | 0,70 | 0,84 | 0,97 | 1,16 | 1,28 | 1,47 | 1,61 | 1,68 | Tab. 3, Deadlift |
| m | `back_squat_1rm` | 12–17 | 1,32 | 1,52 | 1,67 | 1,80 | 1,92 | 2,04 | 2,16 | 2,30 | 2,50 | Tab. 4, Squat |
| m | `back_squat_1rm` | 18–35 | 1,75 | 1,93 | 2,06 | 2,17 | 2,28 | 2,38 | 2,50 | 2,63 | 2,83 | Tab. 4, Squat |
| m | `back_squat_1rm` | 36–59 | 1,48 | 1,67 | 1,81 | 1,92 | 2,03 | 2,13 | 2,24 | 2,38 | 2,58 | Tab. 4, Squat |
| m | `back_squat_1rm` | 60–79 | 1,04 | 1,23 | 1,38 | 1,50 | 1,62 | 1,74 | 1,85 | 1,98 | 2,16 | Tab. 4, Squat |
| m | `back_squat_1rm` | 80+ | 0,52 | 0,79 | 0,89 | 0,99 | 1,11 | 1,22 | 1,37 | 1,52 | 1,72 | Tab. 4, Squat |
| m | `bench_press_1rm` | 12–17 | 0,85 | 0,99 | 1,09 | 1,17 | 1,24 | 1,32 | 1,40 | 1,49 | 1,63 | Tab. 4, Bench press |
| m | `bench_press_1rm` | 18–35 | 1,19 | 1,31 | 1,40 | 1,48 | 1,56 | 1,63 | 1,71 | 1,81 | 1,96 | Tab. 4, Bench press |
| m | `bench_press_1rm` | 36–59 | 1,13 | 1,26 | 1,36 | 1,44 | 1,51 | 1,59 | 1,67 | 1,77 | 1,92 | Tab. 4, Bench press |
| m | `bench_press_1rm` | 60–79 | 0,88 | 1,00 | 1,09 | 1,16 | 1,23 | 1,30 | 1,38 | 1,47 | 1,60 | Tab. 4, Bench press |
| m | `bench_press_1rm` | 80+ | 0,61 | 0,73 | 0,80 | 0,86 | 0,93 | 1,00 | 1,10 | 1,21 | 1,31 | Tab. 4, Bench press |
| m | `deadlift_1rm` | 12–17 | 1,61 | 1,85 | 2,01 | 2,15 | 2,28 | 2,41 | 2,53 | 2,69 | 2,90 | Tab. 4, Deadlift |
| m | `deadlift_1rm` | 18–35 | 2,03 | 2,24 | 2,40 | 2,51 | 2,63 | 2,75 | 2,87 | 3,03 | 3,25 | Tab. 4, Deadlift |
| m | `deadlift_1rm` | 36–59 | 1,75 | 1,95 | 2,09 | 2,22 | 2,34 | 2,46 | 2,59 | 2,75 | 2,98 | Tab. 4, Deadlift |
| m | `deadlift_1rm` | 60–79 | 1,42 | 1,61 | 1,75 | 1,89 | 2,02 | 2,14 | 2,27 | 2,44 | 2,64 | Tab. 4, Deadlift |
| m | `deadlift_1rm` | 80+ | 0,96 | 1,12 | 1,24 | 1,40 | 1,50 | 1,63 | 1,81 | 2,07 | 2,30 | Tab. 4, Deadlift |

Fehler in der Quelle, vor Übernahme zu beachten:
- Die N-Angaben in den Tabellenköpfen sind vertauscht bzw. doppelt: Tab. 3 «Bench press» (Frauen) trägt dieselben N wie Tab. 4 «Squat» (Männer).
- Tab. 4: Konfidenzgrenzen an drei Stellen unstimmig (Bankdrücken 20. Perzentil 36–59; Kreuzheben 70. und 30. Perzentil 18–35). Die Punktwerte sind in allen 54 Zeilen monoton.

### 4.2 Griffkraft
Keine neuen Werte. F1 Tab. 2 und F2 Tab. 2 sind bereits in der Referenzbasis. F1 Tab. 3 (kg/m²) ist frei nutzbar, aber die App bildet diese Kennzahl nicht, und das Haltungsproblem bleibt. Für `grip_relative` (kg je kg Körpergewicht) wurde keine Quelle gefunden.

## 5. Reliabilität, Messfehler, kleinste relevante Veränderung

- **1RM (F5, CC BY):** ICC 0,64–0,99 (Median 0,97); Variationskoeffizient 0,5–12,1 % (Median 4,2 %); über Übungen, Geschlecht, Alter und Trainingserfahrung überwiegend hoch, meist ohne systematische Änderung zwischen den Terminen.
- **Kniebeuge und Power Clean (F9, nur Abstract, nicht frei):** kleinste nachweisbare Differenz beziffert; Zahl an der Fundstelle. **Power Clean bei Jugendlichen (F10):** typischer Fehler und Mindeständerung beziffert; Fundstelle.
- **Griffkraft, minimale Differenz (F6, CC BY, nur Abstract):** unter 7 J. 1,9 kg (25,4 %); 7–10 J. 2,5 kg (13,8 %); 10–18 J. 4,2 kg (17,1 %); 18–35 J. 4,0 kg (11,6 %); über 60 J. 4,7 kg (16,7 %). Für 36–60 nennt das Abstract keinen Wert. Alter, Testabstand und Gerät waren keine signifikanten Einflussgrössen.
- **Kleinste relevante (praktisch bedeutsame) Veränderung:** für keinen Test des Bereichs eine belegte Schwelle gefunden. «Besser/schlechter» weiter nur gegen den Messfehler (`src/domain/change.ts`).
- **Wiederholungen je %1RM (F7, CC BY):** Die Streuung zwischen Personen wächst mit sinkender Last (SD 2,51 Wdh. bei 80 %, 4,36 bei 60 % 1RM); bei Beinpresse sind mehr Wiederholungen möglich als beim Bankdrücken. Ein geschätztes 1RM bleibt eine eigene Methode.

## 6. Lücken, Widersprüche, Vorschlag

Widersprüche zum heutigen App-Stand (Handlungsbedarf):
1. `REFERENCE_GAPS` «Kraftdreikampf – keine belegte Normerhebung» ist **überholt**: F4 liegt vor (CC BY).
2. Griffvergleich nutzt nur die rechte Hand (3.2).
3. Dodds-Altersfenster nicht durch die Quelle gedeckt; Stufe ohne Haltungshinweis (3.3).
4. Griffkraft-Anleitungen widersprechen sich: Pause «eine Minute» (Testkatalog), «mindestens 30 Sekunden» (`testProcedure.ts`), «30–60 s» (`testProcedureLibrary.ts`); dort auch «Sitz oder definierte Standposition» gegen «Aufrecht stehen». Die Haltung sollte eindeutig sein; wird auf sitzend (Protokoll F1) umgestellt, ist das eine neue Protokollversion, und alte stehende Werte dürfen nicht damit verglichen werden. Entscheidung der Leitung.
5. Epley: Die im Formelregister genannte Gültigkeitsquelle F8 untersucht nur Brust- und Beinpresse. Für Kniebeuge, Kreuzheben, Drücken über Kopf, Zusatzlast-Klimmzug und besonders die olympischen Heben wurde keine Validierung geprüft bzw. gefunden.
6. Sinclair: Die App rechnet mit dem Zyklus 2021–2024. Drittseiten nennen neue Koeffizienten für 2025–2028; das IWF-Primärdokument war nicht abrufbar (HTTP 403). Vor einer Änderung an der Primärquelle prüfen; bis dahin Zyklus sichtbar anzeigen.
7. `strength_10rm` erlaubt Lang-, Kurzhantel oder Kettlebell und summiert; vergleichbar nur bei identischer Übungswahl.

Vorschlag je Test:

| Test | Vorschlag |
|---|---|
| `back_squat_1rm`, `bench_press_1rm` | F4 nach Zweitlesung als Athletenvergleich Kraftdreikampf übernehmen; sonst Eigenvergleich |
| `deadlift_1rm` | wie oben, mit Protokollhinweis oder nur Orientierung |
| `overhead_press_1rm`, `clean_1rm`, `clean_and_jerk_1rm`, `snatch_1rm`, `weighted_pull_up_1rm` | Eigenvergleich; keine Norm gefunden |
| `strength_3rm/5rm/10rm` | Eigenvergleich |
| `isometric_mid_thigh_pull` | Eigenvergleich (geräteabhängig) |
| `grip_strength` | Orientierung behalten; Handwahl korrigieren; Dodds-Fenster und Hinweis neu entscheiden; FitBack nur Fundstelle |

Nicht erreicht: Bevölkerungsnormen für 1RM (in den Suchen kein frei nutzbarer Treffer); alters- und klassenbezogene Gewichtheber-Normen (nichts gefunden, Verbandsdaten nicht geprüft); F4-Supplement (Alter × Gewichtsklasse); neuere Längsschnittarbeit «Evolution of normative strength values in powerlifting 2000–2024» (nicht gelesen); Volltexte von F8–F15. Die Suche war gezielt, **keine** systematische Übersicht; die PubMed-Schnittstelle war zeitweise gedrosselt, ergänzend Europe PMC.
