# Dossier C08: Beweglichkeit, Koordination, Gleichgewicht

Stand: 22.12.2026. **KI-Erstlesung**; nichts ist freigegeben, alle Werte warten auf unabhängige Zweitlesung. Suche und Abruf über PubMed und Europe PMC.
Deckt die Auftragsbereiche C08 (Beweglichkeit/Mobilität) und C09 (Koordination/Gleichgewicht) ab. Nicht enthalten: Agilität (C10), Sprünge/Einbeinsprung (C06), Jugendbatterien (C11), Senior Fitness Test als Ganzes (C12).

## 0. Kurzbefund

- Der Testkatalog enthält **keinen** Beweglichkeits- oder Gleichgewichtstest (`DELIBERATELY_OMITTED: mobility`). Alles läuft als Beobachtungswert (`src/data/observations.ts`), ohne Bewertung und ohne Fremdvergleich. Einzige Ausnahme im Randbereich: `ckcuest` (Katalog, Kraftausdauer).
- Ein Beobachtungswert speichert nur Kennung, Zahl, Datum, Gerät und Notiz (`schema.ts`, `observationSchema`): **keine Seite, keine Richtung, keine Protokollvariante**. Damit sind Seitenvergleich (Y-Balance, Dorsalflexion, Schulter, Storch) und jeder Fremdvergleich derzeit nicht sauber möglich.
- Übernahmefähig unter Auflagen: nur `sit_and_reach_cm` (Erwachsene, Kjær 2016) und `uq_y_balance_pct` (10–17 Jahre, Schwiertz 2021). Beide erst nach Festlegung im App-Protokoll (Abschnitt 6).

## 1. Tests im Bereich

Vergleichsstand heute für alle Zeilen: kein Fremdvergleich, keine Referenz in `referenceBase` (nur Fundstellen-Eintrag `pmc5116214` für `sit_and_reach`, Grund «Zweitlesung fehlt»).

| Kennung | Art, Richtung in der App | App-Protokoll (Kern) | Im Protokoll nicht festgelegt |
|---|---|---|---|
| `sit_and_reach_cm` | Beobachtung, higher | Box, barfuß, Knie gestreckt, Hände übereinander, 2 s halten, 3 Versuche | **Nullpunkt der Box**, Aufwärmen, Bestwert/Mittel |
| `ankle_dorsiflexion_deg` | Beobachtung, higher, Grad | Goniometer **oder** Weight-Bearing-Lunge, 3 Versuche je Seite | Verfahren, Knie gebeugt/gestreckt, Messpunkt, Seite |
| `shoulder_rom_deg` | Beobachtung, neutral, Grad | IR und ER «in standardisierter Position», 2–3 Messungen je Seite | **welche Bewegung** (ein Feld für alle), Position, aktiv/passiv, Seite |
| `y_balance_composite` | Beobachtung, higher, % | 3 Richtungen, Summe der Maxima / (3 × Beinlänge ASIS–Malleolus) × 100 | Armregel, Übungsversuche, Schuhe (nur «gleich»), Seite |
| `sebt_composite_pct` | Beobachtung, higher, % | 8 Richtungen «oder reduzierte Version» | Richtungssatz, Formel, Versuchszahl |
| `uq_y_balance_pct` | Beobachtung, higher, % | Kit, medial/inferolateral/superolateral, 3 Versuche je Richtung und Seite | Landmarke der Armlänge, Formel, Arm |
| `stork_balance_s` | Beobachtung, higher, s | barfuß, Fuß am Knie, Hände an Hüfte, **Ferse angehoben**, 3 Versuche je Seite | Höchstdauer, Augen, Seite |
| `flamingo_falls` | Beobachtung, lower | Balken, freien Fuß greifen, 60 s, Balanceverluste zählen | Balkenmaße, Abbruchschwelle als Zahl, Schuhe |
| `stability_index` | Beobachtung, lower | Kraftplatte, «definierte Aufgabe» | Gerät, Aufgabe, Dauer (nur «identisch») |
| `jps_knee_deg`, `shoulder_jps_deg` | Beobachtung, lower, Grad | Zielwinkel 5 s, ohne Sicht reproduzieren, 3 Versuche | Zielwinkel, aktiv/passiv, Gerät, Seite |
| `fms_total` | Beobachtung, higher, 0–21 | 7 Aufgaben, offizielle Regeln, geschulte Testperson | Rohpunkte/Asymmetrie nicht erfassbar |
| `lateral_scapular_slide_cm` | Beobachtung, neutral, cm | Abstand Skapula–Wirbelsäule beidseits; Wert = **Seitendifferenz** | Armpositionen («Position 1» nicht beschrieben), Referenzpunkt |
| `ckcuest` | Katalogtest, higher, Berührungen/15 s | Liegestütz, Marken 91,4 cm, 3 Versuche | Position für Frauen (Knie?), Bestwert/Mittel |

## 2. Fundstellen

Gelesen: «voll» = ganzer Text; «Teil» = Methoden, Ergebnisse, Tabellen; «Abstract» = nur Abstract. Lizenz laut Europe-PMC-Lizenzfeld; «keine» = dort keine CC-Lizenz genannt, also nur Fundstelle.

| ID | Zitat | DOI / PMID | Lizenz | Population, n | Kennzahl, Verfahren | Stelle | gelesen |
|---|---|---|---|---|---|---|---|
| F01 | Kjær, Torstveit, Kolle 2016, BMC Sports Sci Med Rehabil | 10.1186/s13102-016-0059-4 / 27891234 | CC BY | Norwegen, 20–64,9 J., Zufallsstichprobe Bevölkerung, n=726 | Sit-and-Reach (cm), Back Scratch, Einbeinstand (Summe offen+blind), m/w | Table 2; Additional file 1 | voll (mit Anhang) |
| F02 | Gill et al. 2020, BMC Musculoskelet Disord | 10.1186/s12891-020-03665-9 / 33046038 | CC BY | Australien (Adelaide), ≥20 J. ohne Schulterbeschwerden, n=2404 | aktive Flexion, Abduktion (Inklinometer), Außenrotation (visuell, 5°-Schritte), eine Messung | Tables 1–3 | voll |
| F03 | Schwiertz, Bauer, Muehlbauer 2021, PLoS One | 10.1371/journal.pone.0253144 / 34143826 | CC BY | Deutschland, Schulkinder 10–17 J., n=665 (325 w, 340 m) | UQ-YBT, % Armlänge, Composite | Tables 2–6 | voll |
| F04 | Pavithran et al. 2025, PLoS One | 10.1371/journal.pone.0335443 / 41144395 | CC BY | Indien, 18–36 J., aktiv, n=190 | UQ-YBT, Median; **Mittel aus 3** Versuchen | Tables 1–3 | Teil |
| F05 | Albrecht, Stalling, Bammann 2021, BMC Geriatr | 10.1186/s12877-021-02188-9 / 33902490 | CC BY | Deutschland (Bremen), 65–75 J., n=1657 | **Stuhl**-Sit-and-Reach, Back Scratch (Senior Fitness Test) | Table 2; Additional file 4 (nicht gelesen) | Teil |
| F06 | McBride et al. 2026, Musculoskelet Sci Pract | 10.1016/j.msksp.2026.103525 / 41723909 | CC BY (Europe PMC; Volltext nicht abrufbar) | Kanada, Spanien, Iran; Erwachsene, n=899 | Knee-to-wall als **Distanz** (cm), Alters-/Geschlechtsgruppen | Tabellen unbekannt | Abstract |
| F07 | Searle, Spink, Chuter 2018, BMC Musculoskelet Disord | 10.1186/s12891-018-2113-8 / 29859538 | CC BY | Australien, Reliabilität: 30 mit, 30 ohne Diabetes | Lunge mit gestrecktem Knie (Grad) | Tables 1–3 | Teil |
| F08 | Banwell et al. 2019, J Foot Ankle Res | 10.1186/s13047-019-0347-9 / 31333763 | CC BY | Australien, Studierende, n=21 | Lunge, digitales Inklinometer / iPhone (Grad) | Tables 2–3 | Teil |
| F09 | Onofrei et al. 2019, PeerJ | 10.7717/peerj.6999 / 31223524 | CC BY | Rumänien, Leistungssport 18–35 J., n=122 | modifizierter SEBT (3 Richtungen), % Beinlänge, nur innerhalb einer Sitzung | Tables 2–3 | Teil |
| F10 | Zając, Olszewski, Mika 2024, Front Physiol | 10.3389/fphys.2024.1415887 / 39156827 | CC BY | systematische Übersicht, Gesunde | Einfluss der Protokollvarianten SEBT/mSEBT/YBT | Abstract, Tables 2–3 | Teil |
| F11 | Tucci et al. 2014, BMC Musculoskelet Disord | 10.1186/1471-2474-15-1 / 24387196 | CC BY 2.0 | Brasilien, n=108 (inkl. Impingement) | CKCUEST, Test-Retest 7 Tage; Frauen kniend | Tables 2–5 | Teil |
| F12 | Busch et al. 2023, Sci Rep | 10.1038/s41598-022-26932-2 / 36599861 | CC BY | Deutschland/Schweiz (Potsdam, Bern), 18–50 J. aktiv, n=20 | Knie-JPS aktiv, offene Kette, Zielwinkel 50°, Elektrogoniometer | Ergebnisse, Tables 1–2 | Teil |
| F13 | Pontillo et al. 2026, Sports Med Open | 10.1186/s40798-026-00984-4 / 41724878 | CC BY | Übersicht, Sportler, 60 Studien | Reliabilität CKCUEST, UQ-YBT | Abstract | Abstract |
| F14 | Cooke et al. 2025, BMJ Open Sport Exerc Med | 10.1136/bmjsem-2024-002389 / 40510458 | CC BY-NC | Übersicht, Sportler >16 J. | Messeigenschaften YBT, Knee-to-wall, FMS u. a. | Abstract | Abstract |
| F15 | Plisky et al. 2021, Int J Sports Phys Ther | 10.26603/001c.27634 / 34631241 | CC BY-NC-SA | Meta-Analyse | YBT-LQ Reliabilität, Gruppen, Verletzung | Abstract | Abstract |
| F16 | Powden, Dodds, Gabriel 2019, Int J Sports Phys Ther | 10.26603/ijspt20190683 / 31598406 | keine | Übersicht, gesunde Erwachsene | SEBT/YBT ICC, MDC | Abstract | Abstract |
| F17 | Powden, Hoch, Hoch 2015, Man Ther | 10.1016/j.math.2015.01.004 / 25704110 | keine | Übersicht, 12 Studien | Lunge ICC, MDC (Grad, cm) | Abstract | Abstract |
| F18 | Mayorga-Vega et al. 2014, J Sports Sci Med | PMID 24570599, PMC3918544 | keine | Meta-Analyse, 34 Studien | Validität Sit-and-Reach | Abstract | Abstract |
| F19 | Schwiertz et al. 2020, Gait Posture | 10.1016/j.gaitpost.2020.05.041 / 32505979 | keine | Deutschland?, 10–17 J., n=669 | YBT-LQ Perzentile | Abstract | Abstract |
| F20 | Gorman et al. 2012, J Strength Cond Res | 10.1519/jsc.0b013e3182472fdb / 22228174 | keine | aktive Erwachsene, n=95 | UQ-YBT | Abstract | Abstract |
| F21 | Bonazza et al. 2017, Am J Sports Med | 10.1177/0363546516641937 / 27159297 | keine | Meta-Analyse | FMS Reliabilität, Verletzung | Abstract | Abstract |
| F22 | Cuchna, Hoch, Hoch 2016, Phys Ther Sport | 10.1016/j.ptsp.2015.12.002 / 26777566 | keine | Meta-Analyse | FMS Reliabilität | Abstract | Abstract |
| F23 | Shultz et al. 2013, J Athl Train | 10.4085/1062-6050-48.2.11 / 23675792 | keine | USA, College, n=39 | FMS Test-Retest, zwischen Bewertenden | Abstract | Abstract |
| F24 | Moran et al. 2017, Br J Sports Med | 10.1136/bjsports-2016-096938 / 28360142 | keine | Meta-Analyse, 24 Studien | FMS und Verletzung | Abstract | Abstract |
| F25 | Smith, Davies, Hing 2013, Knee | 10.1016/j.knee.2012.06.010 / 22819143 | keine | Übersicht, 18 Studien | Knie-JPS Reliabilität | Abstract | Abstract |
| F26 | Odom et al. 2001, Phys Ther | 10.1093/ptj/81.2.799 / 11235656 | keine | n=46, 18–65 J. | Lateral Scapular Slide Test | Abstract | Abstract |
| F27 | Shadmehr et al. 2014, Biomed Res Int | 10.1155/2014/384149 / 24900963 | CC BY | Basketballer, n=30 | **modifizierter** Scapular Slide Test | Abstract | Abstract |
| F28 | Arifin et al. 2014, J Appl Biomech | 10.1123/jab.2013-0130 / 23878204 | keine | Studierende, n=20 | Biodex-Stabilitätsindex | Abstract | Abstract |
| F29 | García-Liñeira et al. 2023, J Bodyw Mov Ther | 10.1016/j.jbmt.2023.05.006 / 37949550 | keine | Kinder 6–11 J., n=282 | **modifizierter** Flamingo-Test | Abstract | Abstract |

Retraktion/Korrektur: Europe PMC führt für die geprüften Einträge keine; Crossref ohne Aktualisierung für F01, F11, F10, F12, F13. Für die übrigen war Crossref wegen Ratenbegrenzung nicht abrufbar (**offen für die Zweitlesung**, besonders F03).

## 3. Protokollabgleich

| Test | Quelle | Urteil | Abweichung / offen |
|---|---|---|---|
| Sit-and-Reach | F01 | **passt nur mit Auflage** | F01: Box an der Wand, Fersen an der Box, Knie und Rücken gestreckt, Hände übereinander, 2 s, auf 0,5 cm; **Fußlinie = 23 cm**; 10–15 min Aufwärmen; Zahl der Versuche und Schuhe nicht genannt. App nennt keinen Nullpunkt. |
| Sit-and-Reach | F05 | weicht ab | Stuhlvariante, einbeinig; negative Werte möglich. Anderer Test. |
| UQ-YBT | F03 | **passt unter Auflage** | F03: Armlänge C7 – Spitze Mittelfinger (Arm seitlich), 3 Übungs- und 3 Wertungsversuche, Maximum, Composite = Summe / (3 × Armlänge) × 100, je Arm. App lässt Landmarke und Formel offen und speichert keinen Arm. |
| UQ-YBT | F04 | weicht ab | Mittel statt Maximum; nur Mediane; Tabellenfehler möglich (Überschrift «Mean», Inhalt Median). |
| YBT-LQ | F19 | unklar, nicht nutzbar | Lizenz; Volltext nicht gelesen. |
| SEBT | F09 | weicht ab / unklar | nur 3 Richtungen; App lässt den Richtungssatz offen. |
| Dorsalflexion | F06 | weicht ab | Distanz in cm, App-Feld in Grad. |
| Schulter-ROM | F02 | weicht ab | F02 misst Flexion, Abduktion, ER (Arm am Körper, visuell); App nennt IR/ER und hat nur ein Feld. Zahlen erst übernehmen, wenn die App Bewegung und Seite erfasst. |
| Storch | F01 (Einbeinstand) | weicht ab | F01: ohne angehobene Ferse, Arme hängen, Deckel 60 s, offen + blind summiert. |
| Flamingo | F29 | weicht ab | modifizierte Variante, Kinder. Keine passende freie Normquelle gefunden. |
| CKCUEST | F11 | Männer passt, Frauen weicht ab | F11: Frauen in Knieposition. Keine Normstichprobe (20 je Gruppe). |
| JPS, Stabilitätsindex, FMS, Scapular Slide | – | unklar | Geräte-/winkelabhängig bzw. keine freie Normquelle. |

## 4. Übernahmefähige Werte (**wartet auf Zweitlesung**; noch nicht in die App)

Nur CC-BY-Quellen mit passendem Protokoll. Keine Perzentile aus Mittelwert/SD ableiten, nichts interpolieren oder über die Altersgrenzen ausdehnen.

### 4.1 Sit-and-Reach, Erwachsene (cm, Fußlinie = 23 cm)

Kjær IG, Torstveit MK, Kolle E. *BMC Sports Sci Med Rehabil* 2016, CC BY 4.0, DOI 10.1186/s13102-016-0059-4. Norwegische Bevölkerungsstichprobe (Teilnahmequote niedrig, laut Autoren eher Überschätzung). Auflage: App-Protokoll auf Nullpunkt 23 cm, gestreckten Rücken und Aufwärmen festlegen; ältere Einträge ohne Nullpunkt nie vergleichen.

| ID | Geschlecht | Alter | n | Mittel ± SD | Q1–Q3 | Stelle |
|---|---|---|---|---|---|---|
| K-SR-w-alle | weiblich | 20–64,9 | 348 | 24,3 ± 13,2 | 17,3–33,9 | Table 2, Zeile «Sit and reach», Spalten Females |
| K-SR-w-20 | weiblich | 20–29,9 | 37 | 24,4 ± 14,8 | 19,0–33,8 | Table 2, Zeile «Sit and reach», Spalten Females |
| K-SR-w-30 | weiblich | 30–39,9 | 73 | 29,0 ± 14,3 | 22,0–38,5 | Table 2, Zeile «Sit and reach», Spalten Females |
| K-SR-w-40 | weiblich | 40–49,9 | 103 | 22,3 ± 13,1 | 15,0–31,5 | Table 2, Zeile «Sit and reach», Spalten Females |
| K-SR-w-50 | weiblich | 50–59,9 | 88 | 23,8 ± 10,6 | 16,0–30,9 | Table 2, Zeile «Sit and reach», Spalten Females |
| K-SR-w-60 | weiblich | 60–64,9 | 47 | 22,1 ± 13,1 | 14,5–32,0 | Table 2, Zeile «Sit and reach», Spalten Females |
| K-SR-m-alle | männlich | 20–64,9 | 373 | 18,9 ± 12,0 | 11,0–28,0 | Table 2, Zeile «Sit and reach», Spalten Males |
| K-SR-m-20 | männlich | 20–29,9 | 40 | 20,8 ± 11,0 | 15,0–28,4 | Table 2, Zeile «Sit and reach», Spalten Males |
| K-SR-m-30 | männlich | 30–39,9 | 78 | 21,1 ± 12,2 | 13,0–31,6 | Table 2, Zeile «Sit and reach», Spalten Males |
| K-SR-m-40 | männlich | 40–49,9 | 100 | 20,2 ± 12,6 | 10,6–30,4 | Table 2, Zeile «Sit and reach», Spalten Males |
| K-SR-m-50 | männlich | 50–59,9 | 100 | 16,5 ± 11,8 | 8,0–25,5 | Table 2, Zeile «Sit and reach», Spalten Males |
| K-SR-m-60 | männlich | 60–64,9 | 55 | 16,8 ± 10,9 | 9,0–25,0 | Table 2, Zeile «Sit and reach», Spalten Males |

### 4.2 UQ-YBT Composite, 10–17 Jahre (% Armlänge), geglättete Perzentile

Schwiertz G, Bauer J, Muehlbauer T. *PLoS One* 2021, CC BY, DOI 10.1371/journal.pone.0253144. Schulkinder aus dem Ruhrgebiet; die Altersverläufe sind nicht monoton (kein «mit dem Alter besser»). Arm = Reicharm laut Tabellenüberschrift (Zuordnung Stütz-/Reicharm in der Zweitlesung prüfen). Gruppen mit n=21 (Jungen 10–11) sind klein. Vertrauensbereiche stehen in der Quelle und sind hier nicht übertragen. P-Werte monoton geprüft (Skript).

| ID | Geschlecht | Alter | Arm | n | P5 | P10 | P20 | P30 | P40 | P50 | P60 | P70 | P80 | P90 | P95 | Stelle |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| S-3-10 | männlich | 10–11 | rechts | 21 | 69,9 | 74,7 | 75,7 | 80,4 | 81,6 | 88,5 | 94,7 | 95,9 | 98,8 | 105,2 | 112,4 | Table 3 |
| S-3-12 | männlich | 12–13 | rechts | 84 | 64,4 | 67,2 | 71,5 | 74,8 | 77,4 | 79,5 | 83,0 | 86,5 | 90,0 | 95,0 | 100,5 | Table 3 |
| S-3-14 | männlich | 14–15 | rechts | 130 | 73,4 | 77,1 | 81,8 | 85,3 | 89,9 | 93,3 | 96,3 | 100,4 | 103,3 | 106,8 | 110,3 | Table 3 |
| S-3-16 | männlich | 16–17 | rechts | 105 | 67,0 | 72,1 | 77,0 | 80,6 | 85,3 | 88,0 | 91,2 | 94,0 | 100,6 | 107,0 | 110,9 | Table 3 |
| S-4-10 | männlich | 10–11 | links | 21 | 69,0 | 77,0 | 78,7 | 79,7 | 80,6 | 85,3 | 94,2 | 98,3 | 103,0 | 105,1 | 109,0 | Table 4 |
| S-4-12 | männlich | 12–13 | links | 84 | 62,9 | 65,5 | 70,4 | 72,9 | 76,8 | 80,5 | 82,1 | 84,9 | 89,1 | 94,6 | 101,0 | Table 4 |
| S-4-14 | männlich | 14–15 | links | 130 | 71,6 | 76,0 | 79,0 | 83,5 | 88,7 | 91,5 | 95,3 | 99,4 | 101,3 | 106,2 | 109,6 | Table 4 |
| S-4-16 | männlich | 16–17 | links | 105 | 67,1 | 69,9 | 74,9 | 79,4 | 83,9 | 87,4 | 90,9 | 95,4 | 99,0 | 104,0 | 108,6 | Table 4 |
| S-5-10 | weiblich | 10–11 | rechts | 35 | 66,1 | 68,1 | 78,3 | 87,1 | 89,8 | 92,2 | 94,2 | 97,1 | 101,2 | 107,6 | 110,6 | Table 5 |
| S-5-12 | weiblich | 12–13 | rechts | 91 | 68,5 | 71,5 | 74,6 | 76,4 | 79,7 | 83,1 | 86,3 | 89,9 | 96,9 | 100,0 | 104,9 | Table 5 |
| S-5-14 | weiblich | 14–15 | rechts | 88 | 64,3 | 68,9 | 76,6 | 78,6 | 80,4 | 84,0 | 87,9 | 90,8 | 94,1 | 98,5 | 101,9 | Table 5 |
| S-5-16 | weiblich | 16–17 | rechts | 111 | 65,9 | 68,8 | 74,6 | 78,4 | 80,2 | 84,4 | 88,1 | 90,9 | 94,3 | 102,1 | 104,8 | Table 5 |
| S-6-10 | weiblich | 10–11 | links | 35 | 65,9 | 71,9 | 79,9 | 85,5 | 88,5 | 89,1 | 90,9 | 92,8 | 97,6 | 104,1 | 107,9 | Table 6 |
| S-6-12 | weiblich | 12–13 | links | 91 | 65,4 | 69,7 | 73,5 | 76,7 | 80,3 | 82,3 | 85,6 | 92,0 | 94,5 | 99,6 | 102,8 | Table 6 |
| S-6-14 | weiblich | 14–15 | links | 88 | 68,3 | 70,4 | 73,3 | 76,6 | 78,5 | 81,5 | 85,9 | 90,3 | 92,8 | 95,3 | 101,2 | Table 6 |
| S-6-16 | weiblich | 16–17 | links | 111 | 65,4 | 69,1 | 72,2 | 76,5 | 79,8 | 81,7 | 85,3 | 88,1 | 94,2 | 100,9 | 107,4 | Table 6 |

## 5. Reliabilität, Messfehler, kleinste relevante Veränderung

Zahlen nur aus CC-BY-Quellen. Eine belastbare **kleinste relevante (praktisch bedeutsame) Veränderung** wurde für keinen Test gefunden; MDC/SDC beschreiben nur den Messfehler. Fremde MDC-Werte gelten nur für das jeweilige Verfahren; in der App bleibt `domain/change.ts` (eigene Streuung) maßgeblich.

| Test | Befund | Fundstelle |
|---|---|---|
| Lunge (Grad, Knie gestreckt, Gesunde) | zwischen Testenden MDC 5,5° (ICC 0,93); innerhalb einer testenden Person MDC 6,4–7,6° (ICC 0,85–0,89) | F07 Table 3 |
| Lunge (Grad, digitales Inklinometer, innerhalb einer Person, eine Sitzung) | MDC 2,4–5,0°; iPhone-Wasserwaage 3,1–5,0° | F08 Table 2 |
| mSEBT Composite (% Beinlänge, **innerhalb** einer Sitzung, Leistungssport, mSEBT-erfahren) | ICC 0,93/0,95; SDC95 4,8 (rechts) / 4,6 (links). Anterior 2,5/4,6; posteromedial 7,2/7,3; posterolateral 7,0/7,9. Tag-zu-Tag nicht untersucht | F09 Table 3 |
| SEBT/YBT Protokoll | Maximum statt Mittel und freie Armbewegung erhöhen die Werte; 4–6 Gewöhnungsversuche empfohlen | F10 Abstract |
| CKCUEST | Test-Retest (Gesunde) ICC 0,85–0,96; MDC 2,1–3,9 Berührungen. **Vorbehalt:** Formeln und 90/95-%-Angabe uneinheitlich; Zeilen in Table 2 und 3 passen nicht zusammen. Nicht ohne Prüfung verwenden | F11 Tables 2–5 |
| CKCUEST / UQ-YBT (Übersicht) | ICC 0,73–0,98 bzw. 0,47–0,97 (UQ-YBT uneinheitlich) | F13 Abstract |
| Knie-JPS | innerhalb der Sitzung ICC 0,72, MDC 4,7°; zwischen Sitzungen ICC **0,42**, MDC 6,8° | F12 Ergebnisse |

Nur Fundstelle (keine Zahlen übernommen): F16 (SEBT/YBT MDC je Richtung), F17 (Lunge MDC in cm), F14/F15 (YBT), F20 (UQ-YBT), F21–F23 (FMS; in F23 Übereinstimmung zwischen Bewertenden schlecht, in F21/F22 gut), F28 (Biodex).

## 6. Lücken, Widersprüche zum App-Stand, Vorschläge

### Widersprüche und Handlungsbedarf

1. **Sit-and-Reach ohne Nullpunkt.** Werte verschiedener Boxen sind nicht vergleichbar. Die Anleitung sagt «Normen alters-/geschlechtsspezifisch», die App zeigt aber keine. Nullpunkt (Vorschlag: 23 cm = Fußlinie, passend zu F01) in Anleitung und Eingabe festlegen. Außerdem: Das Ziel «Flexibilität der hinteren Muskelkette» ist weit gefasst; laut F18 (nur Abstract) ist der Test mäßig valide für die Ischiocrurale und schwach für die Lendenwirbelsäule.
2. **`shoulder_rom_deg` ist eine Zahl ohne Bewegung.** IR, ER, Flexion, Abduktion landen im selben Verlauf. In getrennte Kennungen mit Seite aufteilen oder Bewegung als Pflichtangabe.
3. **`ankle_dorsiflexion_deg` mischt Verfahren** (Goniometer unbelastet vs. belasteter Lunge; F07 fand zwischen beiden nur mäßigen bzw. keinen Zusammenhang). Verfahren festlegen; für Normen zusätzlich ein cm-Feld (Knee-to-wall) erwägen, dann F06 im Volltext lesen.
4. **`lateral_scapular_slide_cm`:** F26 hält den Test für nicht zuverlässig und nicht zur Unterscheidung geeignet. Die App speichert genau die dort als unzuverlässig beschriebene Seitendifferenz. Vorschlag: aus der Neueingabe nehmen (Bestand lesbar lassen) oder deutlich nur als Eigenvergleich führen. Produktentscheidung.
5. **`fms_total`:** Die Gesamtpunktzahl taugt laut F24 nicht zur Verletzungsvorhersage; keine Schwelle (≤14) anzeigen. Der bestehende Hinweistext ist zurückhaltender, als er sein müsste, aber nicht falsch. Nutzungsrechte am Verfahren/Namen ungeklärt.
6. **Y-Balance:** keine allgemeinen Schwellen oder «Risiko»-Aussagen (F15, Abstract: allgemeine Grenzwerte sagen Verletzungen ggf. nicht voraus). Anleitung um Armregel (Hände an der Hüfte), Gewöhnungsversuche und Seite ergänzen.
7. **SEBT:** Richtungssatz fixieren (Vorschlag: anterior, posteromedial, posterolateral wie F09) oder Kennung mit Y-Balance zusammenführen.
8. **Gelenkpositionssinn:** Zielwinkel und Gerät als Pflichtangabe; Tag-zu-Tag-Vergleich beim Knie schwach (F12).
9. **Ausgelassene Mobilität:** Die Begründung in `testCatalogAdditions.ts` (es bräuchte Winkelmessungen, die die Eingabefelder nicht hergeben) ist teilweise überholt, da Beobachtungswerte Winkel bereits erfassen; ein echter Katalogtest braucht aber Seite und Protokollvariante.

### Vorschlag je Test

| Test | Vorschlag |
|---|---|
| `sit_and_reach_cm` | F01 nach Zweitlesung und Nullpunktfestlegung übernehmen; F05 nur Fundstelle |
| `uq_y_balance_pct` | F03 nach Zweitlesung, Protokollfestlegung und Armerfassung übernehmen (nur 10–17 J.); Erwachsene: Eigenvergleich |
| `ankle_dorsiflexion_deg` | Eigenvergleich; F06 nur Fundstelle |
| `shoulder_rom_deg` | Eigenvergleich; F02 nach Umbau des Feldes erneut prüfen |
| `y_balance_composite`, `sebt_composite_pct`, `ckcuest` | Eigenvergleich; Fundstellen |
| `stork_balance_s`, `flamingo_falls`, `stability_index`, `jps_knee_deg`, `shoulder_jps_deg`, `fms_total` | Eigenvergleich |
| `lateral_scapular_slide_cm` | sperren (Neueingabe) |

### Offene Lücken

- Keine freie, protokollgleiche Norm für: YBT-LQ Erwachsene, SEBT, Storch, Flamingo (Erwachsene), CKCUEST, Schulter IR/ER bei Sportlern, Gelenkpositionssinn, Stabilitätsindex. Koordinationstests im engeren Sinn (z. B. Hand-Auge, KTK, Seitliches Hin- und Herspringen) fehlen in der App und wurden nicht recherchiert.
- Keine Para- oder sportartspezifischen Daten geprüft.
- Nicht erreichbar: Volltext F06, F19; Europe-PMC-Volltexte von F16, F18, F23; Additional file 4 von F05 nicht gelesen; Brown 1998 (DOI 10.1007/s004210050390) und Onate 2018 (DOI 10.4085/1062-6050-458.16) nur Abstract, nicht freigegeben.
- Weitere nur im Abstract gesehene, nicht tabellierte Fundstellen: Xu et al. 2022 (Stuhlvariante, ≥60 J., CC BY, DOI 10.3389/fphys.2022.1063888), Štefan 2022 (Polizei, DOI 10.1519/JSC.0000000000003853, nicht frei).
- Nebenbefund für C05: in F01 nennt der Fließtext für die Griffkraft der Männer einen anderen Mittelwert als Table 2.
