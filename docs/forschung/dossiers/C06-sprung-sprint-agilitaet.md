# C06 — Sprung, Sprint, Agilität

Stand 2026-12-22. **KI-Erstlesung.** Alle Werte «wartet auf Zweitlesung»; freigegeben ist damit nichts. Kein App-Code geändert.

Lizenzangaben aus dem Lizenzfeld der Volltexte bzw. Europe PMC, gegen Crossref geprüft (S1–S9 ohne S10, S12–S14: keine Korrektur- oder Rückzugsmeldung gefunden; S10 hat ein Erratum; S11: kein Korrekturverweis im Volltext-XML, Crossref-Abfrage gescheitert). Zahlen stehen nur aus CC-BY-Quellen hier.

## 1. Tests, Protokoll der App, heutiger Vergleichsstand

| Kennung | App-Protokoll (Kurz) | Messverfahren wird gespeichert? | Vergleich heute |
|---|---|---|---|
| `countermovement_jump` | Hände an der Hüfte, 3 gültige Versuche, höchster zählt; Kraftmessplatte, Kontaktmatte, optisch oder Video | **nein** | Eigenvergleich; Bevölkerungsreferenz als Lücke geführt. Lesinski liegt mit «zweitlesung_fehlt» in der Referenzbasis |
| `standing_broad_jump` | Armschwung erlaubt, beidbeinig, Maßband bis hinterster Bodenkontakt (Ferse), 3 Versuche | ja (`tape_measure`) | Eigenvergleich |
| `sprint_10m` / `_20m` / `_30m` | Stand, Selbststart, 3 Versuche; «Start 0,5 m hinter erster Lichtschranke» (Bibliothek) **und** «Zeit beginnt mit der ersten Bewegung» (Ablauftext) | **nein** | Eigenvergleich; 20/30 m als Lücke (Ruf 2024); brianmac-30-m entfernt (Lizenz unklar) |
| `shuttle_5_10_5` | 5-10-5 yd (4,57 m), Start Mitte, Linie mit Hand berühren, 3 Versuche | **nein** | Eigenvergleich |
| `t_test_agility` | 9,14 m / 4,57 m, seitlich ohne Überkreuzen, rückwärts zurück, 3 Versuche | **nein** | Eigenvergleich; Lesinski als Quelle vorgemerkt |
| `illinois_agility` | 10 × 5 m, Bauchlage, 2 Versuche | ja (`light_gate` / `hand_stopwatch`, Vorgabe `light_gate`) | Eigenvergleich |

## 2. Fundstellen

Gelesen: **voll** = Methoden und Ergebnistabellen; **teilw.** = nur Abschnitte; **Abstract**; **nein**.

| ID | Zitat | DOI / PMID | Lizenz | Population, n | Kennzahl, Einheit | Messverfahren | Tabelle | gelesen |
|---|---|---|---|---|---|---|---|---|
| S1 | Koivunen, Laakkonen, Ahtiainen, Walker 2026, Scand J Med Sci Sports | 10.1111/sms.70322 · 42316776 | CC BY 4.0 | Finnland, 6–75 J., 24 804 m / 5 413 w, fünf gepoolte Datensätze, viele Fußball/Floorball-Jugend | CMJ, cm, Mittel (SD) | **Kontaktmatte** (Flugzeit) | 1, 2 | voll |
| S2 | Lesinski et al. 2020, PLoS One | 10.1371/journal.pone.0237423 · 32790710 | CC BY 4.0 | Deutschland, Sportschul-Athleten 8–18 J., 18 Sportarten, 703; Perzentile nur 12–15 J. | CMJ cm; T-Test s; P20–P80 | CMJ **optisch** (Optojump); T-Test **Doppellichtschranke** | 3 (Alter), 4 (Reife) | voll |
| S3 | Krichen et al. 2026, J Funct Morphol Kinesiol | 10.3390/jfmk11030250 · 42496389 | CC BY 4.0 | Tunesien, Handball U11–U15, 370 | Standweitsprung m, CMJ cm; P5–P95 | SBJ **Stahlmaßband**; CMJ **optisch** | 2, 5 | voll |
| S4 | Nowak et al. 2024, Front Physiol | 10.3389/fphys.2024.1502694 · 39844899 | CC BY 4.0 | Polen, Fußball-Akademie m 12–16 J., 495 (97–102 je Jahrgang) | 5/10/30 m s; Standweitsprung cm; P3–P97 | Sprint **Lichtschranke** (FITLIGHT, 95 cm, 20 cm Vorlauf); SBJ **Maßband** | 2, 3 | voll |
| S5 | Ramos et al. 2021, Front Sports Act Living | 10.3389/fspor.2021.629453 · 34179772 | CC BY 4.0 | Portugal, Basketball m 12–16 J., 281 | 20 m, T-Test, CMJ; P10–P90 | Sprint/T-Test **Lichtschranke**; CMJ **Kontaktplattform** | 4 | voll |
| S6 | Thomas, Dos'Santos, Comfort, Jones 2017, Sports (Basel) | 10.3390/sports5010015 · 29910375 | CC BY 4.0 | ~17 J., 8 m / 9 w | CMJ, Standweitsprung: ICC, CV, SEM, SDD | CMJ **Kraftmessplatte**; SBJ Hände an der Hüfte | 1, 2 | voll |
| S7 | Wilczyński et al. 2026, Front Physiol | 10.3389/fphys.2026.1902583 · 42666427 | CC BY 4.0 | Profi-Volleyball m, 20 (Retest 10–11) | CMJ: Bias, SEM, MDC95 | **Kraftmessplatte**, **App** (MyJump Lab 3), **IMU** (Baiobit) | 1, 2 | voll |
| S8 | Gençoğlu et al. 2023, Sci Rep (Meta-Analyse My Jump) | 10.1038/s41598-023-46935-x · 37978338 | CC BY 4.0 | 21 Studien | App gegen Kraftmessplatte | **App** (Flugzeit) | Ergebnisse | teilw. |
| S9 | Haugen et al. 2019, PLoS One | 10.1371/journal.pone.0215551 · 31339890 | CC BY 4.0 | Norwegen, Nationalkader 23 Sportarten, 666 | 10/20/30/40 m s, Mittel (SD) | **Lichtschranke** + Startmatte, +0,5 s rechnerisch auf «erste Bewegung» | 1 | teilw. |
| S10 | Hildebrandt et al. 2015, KSSTA; Erratum PMC4643576 (Tab. 3: cm statt m) | 10.1007/s00167-015-3529-4 · 25682164 | CC BY 4.0 | Österreich, 434, 10–50 J. | CMJ cm, ICC | **Beschleunigungssensor** (Myotest) | 1–5 | voll |
| S11 | Kjær et al. 2016, BMC Sports Sci Med Rehabil | 10.1186/s13102-016-0059-4 · 27891234 | CC BY 4.0 | Norwegen, Zufallsstichprobe 20–65 J., 726 | «Vertical jump» und Sprung auf Kraftplattform, cm | Protokoll nur in Zusatzdatei | 2 | teilw. (Zusatzdatei nein) |
| S12 | Matulaitis et al. 2019, Front Psychol | 10.3389/fpsyg.2019.01677 · 31379689 | CC BY | 7–17 J., 1 051 | Illinois **mit Ball**, 20 m Dribbling | Zeitmessung | — | teilw. |
| S13 | PLoS One 2026, Jugend 10–16 J. | 10.1371/journal.pone.0362757 | CC BY 4.0 | 140 | 30 m, CMJ, Standweitsprung; nur Mittelwerte | Lichtschranke, optisch | — | teilw. |
| S14 | Rugby-League-Profis, CMJ, Sensors 2022 | 10.3390/s22228669 | CC BY 4.0 | 121 | CMJ | **Kraftmessplatte** | — | teilw. |

Nur Fundstelle (Verlag, CC BY-NC oder Lizenz ungeklärt — keine Zahlen übernommen):

| ID | Thema | DOI / PMID | gelesen |
|---|---|---|---|
| F1 | Štefan et al. 2022, Perzentile Standweitsprung, Polizei Kroatien 19–28 J. | 10.1519/JSC.0000000000003853 · 33009346 | Abstract |
| F2 | Marins et al. 2025, Perzentile Standweitsprung, Autobahnpolizei Brasilien 21–70 J. | 10.1519/JSC.0000000000004980 · 39590513 | Abstract |
| F3 | Ramírez-Vélez et al. 2017, FUPRECOL Standweitsprung 9–17 J. | 10.1519/jsc.0000000000001633 · 27642854 | Abstract |
| F4 | Ramírez-Vélez et al. 2017, FUPRECOL CMJ 9–17 J. (Takei-Gerät, anderes Verfahren) | 10.1519/jsc.0000000000001550 · 28328716 | Abstract |
| F5 | Ruf et al. 2024, Sprintzentile 5/30 m Nachwuchsfußball (mit Methodendebatte, 10.1123/pes.2024-0085) | 10.1123/pes.2023-0186 · 38537629 | Abstract |
| F6 | Hachana et al. 2013, Illinois: Reliabilität, MDC | 10.1519/jsc.0b013e3182890ac3 · 23439329 | Abstract |
| F7 | Illinois-Reliabilität nach Alter, Jugendfußball 2017 (CC BY-NC-ND) | 10.1515/hukin-2017-0079 · 28828092 | nein |
| F8 | Pro-Agility/10 yd, Reliabilität, College-Football 2016 (handgestoppt) | 10.1519/jsc.0000000000001329 · 26808859 | Abstract |
| F9 | Haugen et al. 2012, Startart und Auslöser verändern Sprintzeiten | 10.1519/jsc.0b013e318226030b · 22233797 | Abstract |
| F10 | Startabstand zur ersten Schranke verändert Sprintzeiten 2015 | 10.1519/jsc.0000000000000865 · 25647648 | Abstract |
| F11 | Altmann et al. 2017, Lichtschrankenhöhe verändert Sprintzeiten | 10.1519/jsc.0000000000001889 · 28277431 | Abstract |
| F12 | Hetzler et al. 2008, Handstoppuhr gegen Elektronik (200 m) | 10.1519/jsc.0b013e318185f36c · 18978613 | Abstract |
| F13 | Glatthorn et al. 2011, Optojump gegen Kraftmessplatte | 10.1519/jsc.0b013e3181ccb18d · 20647944 | Abstract |
| F14 | Adult-Fit, Standweitsprung Validität/Reliabilität Erwachsene (CC BY-NC) | 10.1002/ejsc.12182 · 39167610 | Abstract |
| F15 | Reliabilität Handball Frauen (CMJ, mod. T-Test, 15 m — nur CMJ ist App-Test) | 10.1016/j.jsams.2024.11.008 · 39645439 | Abstract |

## 3. Protokollabgleich

| Test | Quelle | Urteil |
|---|---|---|
| CMJ | S1 | **passt**, nur für Kontaktmatte (Hände an der Hüfte; teils bis 6 statt 3 Versuche) |
| CMJ | S2 | **passt**, nur für optische Messung (bester von 3) |
| CMJ | S3 | **unklar** — Armhaltung nicht genannt, Kniewinkel ~90° vorgegeben |
| CMJ | S5 | **unklar** — Armhaltung nicht genannt, 2 Versuche, Tabellenwiderspruch |
| CMJ | S10, S11, S14 | **weicht ab** (Beschleunigungssensor, Kraftmessplatte) bzw. unklar (S11) |
| Standweitsprung | S3 | **passt** (Armschwung, hinterste Ferse, Stahlmaßband, bester von 3) |
| Standweitsprung | S4 | **weicht gering ab**: 2 statt 3 Versuche, Messpunkt der Landung nicht genannt |
| Standweitsprung | S6 | **weicht ab** (Hände an der Hüfte) |
| 10/30 m | S4 | **weicht ab**: 20 cm Vorlauf (App 0,5 m), Schranken 95 cm, 2 Versuche |
| 10/20/30 m | S9 | **weicht ab**: Startmatte plus rechnerischer Zuschlag |
| 20 m | S5 | **unklar** — Startposition und Vorlauf nicht genannt |
| 5-10-5 | — | keine passende Normquelle gefunden |
| T-Test | S2 | **unklar** — Lichtschranke, Start ohne Signal, 2 Versuche; Maße im Artikel nicht genannt, nur Verweis auf die Protokollquelle |
| T-Test | S5 | **unklar** — Aufbau nicht beschrieben |
| Illinois | S12 | **weicht ab** (mit Ball). Nichts Passendes mit freier Lizenz gefunden |

## 4. Übernahmefähige Werte (alle «wartet auf Zweitlesung»)

Voraussetzung für jede Anzeige: Die App erfasst das Messverfahren (siehe 6.1). Ohne das ist auch ein passender Wert nicht zuordenbar. Auswahl und Umstellung der Tabellen durch uns.

### 4.1 CMJ, nur Kontaktmatte — Mittel (SD) in cm, **keine Perzentile ableiten**

Quelle: Koivunen et al. 2026 (S1), CC BY 4.0. Nur Zellen mit n ≥ 30.

| Alter | Männer n | cm (SD) | Frauen n | cm (SD) | Fundstelle |
|---|---|---|---|---|---|
| 6–10 | 1205 | 22,1 (3,4) | 184 | 21,5 (4,1) | Tab. 1 / 2 |
| 11–15 | 21492 | 27,3 (5,3) | 3496 | 24,5 (4,0) | Tab. 1 / 2 |
| 16–20 | 1764 | 35,3 (4,7) | 402 | 26,9 (4,0) | Tab. 1 / 2 |
| 21–25 | 39 | 34,6 (10,3) | 50 | 27,9 (8,8) | Tab. 1 / 2 |
| 26–30 | 54 | 34,9 (8,5) | 64 | 23,5 (6,4) | Tab. 1 / 2 |
| 31–35 | 71 | 32,4 (7,8) | 75 | 22,8 (7,0) | Tab. 1 / 2 |
| 36–40 | 50 | 30,3 (5,9) | 102 | 21,8 (6,0) | Tab. 1 / 2 |
| 41–45 | 63 | 28,6 (5,3) | 70 | 19,5 (5,3) | Tab. 1 / 2 |
| 46–50 | 35 | 27,2 (5,7) | 380 | 19,8 (4,6) | Tab. 1 / 2 |
| 51–55 | (10) | — | 502 | 18,7 (3,9) | Tab. 2 |
| 61–65 | (4) | — | 45 | 13,3 (3,2) | Tab. 2 |

Grenzen: bis 20 J. vor allem Fußball/Floorball; Erwachsenenzellen klein und nicht repräsentativ; Frauen 46–55 überwiegend aus einer Kohorte zur Menopause.

### 4.2 CMJ, nur optische Messung, 12–15 J. — cm

Quelle: Lesinski et al. 2020 (S2), CC BY 4.0, Tab. 3.

| Geschlecht, Alter | n | P20 | P40 | P50 | P60 | P80 |
|---|---|---|---|---|---|---|
| m 12 | 43 | 20,6 | 24,4 | 24,8 | 27,3 | 30,1 |
| m 13 | 86 | 24,4 | 26,3 | 27,4 | 28,4 | 30,2 |
| m 14 | 51 | 25,4 | 27,7 | 28,5 | 30,8 | 33,8 |
| m 15 | 61 | 29,9 | 32,6 | 34,4 | 36,9 | 41,1 |
| w 12 | 42 | 20,1 | 22,3 | 23,5 | 25,3 | 26,8 |
| w 13 | 53 | 21,4 | 23,6 | 25,3 | 26,5 | 28,5 |
| w 14 | 55 | 23,0 | 25,3 | 26,7 | 27,3 | 30,1 |
| w 15 | 47 | 23,0 | 25,0 | 26,4 | 27,7 | 31,6 |

Unstimmigkeiten derselben Arbeit, für die Zweitlesung: Tab. 1, CMJ Jungen 12 J. (Mittel außerhalb des Vertrauensintervalls); Tab. 3, Drop Jump Jungen 13 J. (P50 > P60). Die übernommenen CMJ-Zeilen sind monoton.

### 4.3 Standweitsprung, Nachwuchs-Handball (Tunesien) — m

Quelle: Krichen et al. 2026 (S3), CC BY 4.0, Tab. 5. n je Zelle: U11 75 m / 55 w, U13 67 / 91, U15 40 / 42.

| Geschlecht, Klasse | P5 | P10 | P25 | P50 | P75 | P90 | P95 |
|---|---|---|---|---|---|---|---|
| m U11 | 1,04 | 1,10 | 1,20 | 1,35 | 1,45 | 1,58 | 1,63 |
| m U13 | 1,12 | 1,16 | 1,30 | 1,45 | 1,64 | 1,75 | 1,80 |
| m U15 | 1,26 | 1,27 | 1,40 | 1,52 | 1,63 | 1,81 | 1,87 |
| w U11 | 0,80 | 0,83 | 0,98 | 1,07 | 1,23 | 1,29 | 1,36 |
| w U13 | 1,03 | 1,08 | 1,19 | 1,32 | 1,45 | 1,54 | 1,65 |
| w U15 | 1,11 | 1,18 | 1,31 | 1,44 | 1,56 | 1,65 | 1,72 |

### 4.4 Bedingt (Koordination entscheidet; bis dahin nicht anzeigen)

**Standweitsprung, Nachwuchsfußball Polen, männlich, cm** — Nowak et al. 2024 (S4), CC BY 4.0, Tab. 3. Offen: 2 statt 3 Versuche, Messpunkt nicht genannt.

| Alter (n) | P3 | P10 | P25 | P50 | P75 | P90 | P97 |
|---|---|---|---|---|---|---|---|
| 12 (97) | 170 | 177 | 180 | 195 | 204 | 214 | 227 |
| 13 (97) | 180 | 187 | 196 | 203 | 218 | 232 | 246 |
| 14 (101) | 195 | 201 | 210 | 223 | 234 | 248 | 268 |
| 15 (102) | 201 | 212 | 222 | 232 | 240 | 246 | 252 |
| 16 (98) | 201 | 212 | 228 | 235 | 244 | 255 | 260 |

Der Abstand zu 4.3 im gleichen Alter ist groß: solche Werte gelten nur für die benannte Sportart und Gruppe, nie als allgemeine Norm.

**T-Test, Sportschul-Athleten Deutschland, Lichtschranke, s** — Lesinski et al. 2020 (S2), CC BY 4.0, Tab. 3; höheres Perzentil = schneller. Offen: Kursmaße gegen die zitierte Protokollquelle prüfen.

| Geschlecht, Alter | n | P20 | P40 | P50 | P60 | P80 |
|---|---|---|---|---|---|---|
| m 12 | 34 | 12,28 | 11,99 | 11,86 | 11,66 | 10,71 |
| m 13 | 75 | 11,96 | 11,21 | 10,93 | 10,76 | 10,30 |
| m 14 | 51 | 11,38 | 11,03 | 10,71 | 10,50 | 9,98 |
| m 15 | 62 | 10,67 | 10,22 | 9,99 | 9,89 | 9,64 |
| w 12 | 42 | 12,79 | 12,47 | 12,32 | 12,04 | 11,46 |
| w 13 | 52 | 12,41 | 12,10 | 11,84 | 11,66 | 10,76 |
| w 14 | 51 | 11,91 | 11,34 | 11,09 | 10,79 | 10,47 |
| w 15 | 48 | 11,65 | 10,83 | 10,71 | 10,53 | 10,20 |

**Sprint:** keine Werte. S4 hat brauchbare Perzentile (Tab. 2), aber anderen Vorlauf; erst wenn die App den Startabstand festlegt oder erfasst, neu prüfen.

## 5. Reliabilität, Messfehler, kleinste relevante Veränderung

Die App bestimmt «besser/schlechter» aus dem eigenen Messfehler (`src/domain/change.ts`). Die folgenden Zahlen sind Einordnung, **kein** Ersatz dafür, und gelten nur für Verfahren und Gruppe.

| Test, Verfahren | Befund | Fundstelle |
|---|---|---|
| CMJ, Kraftmessplatte (Flugzeit), Jugendathleten, 7 Tage | ICC 0,94; CV 2,6 %; SEM 1 cm; SDD 3 cm (9,7 %) | S6, Tab. 1 |
| CMJ, Kraftmessplatte (Schwerpunktweg), ebenda | ICC 0,99; CV 1,5 %; SDD 2 cm (6,7 %) | S6, Tab. 1 |
| CMJ, Kraftmessplatte (Impuls), Profi-Volleyball, 12 Tage | SEM 1,01 cm; MDC95 2,79 cm; CV 2,5 % | S7, Tab. 2 |
| CMJ, App MyJump Lab 3, ebenda | SEM 1,39 cm; MDC95 3,86 cm; CV 3,1 % | S7, Tab. 2 |
| CMJ, IMU Baiobit, ebenda | SEM 3,11 cm; MDC95 8,63 cm; CV 8,3 % | S7, Tab. 2 |
| CMJ, App gegen Kraftmessplatte (Impuls) | Bias +4,16 cm (95 %-Grenzen −1,24 bis 9,56) | S7, Tab. 1 |
| CMJ, IMU gegen Kraftmessplatte | Bias −2,59 cm (−10,92 bis 5,74) | S7, Tab. 1 |
| CMJ, My Jump gegen Kraftmessplatte, Meta-Analyse | im Mittel kein Unterschied (g −0,05), aber hohe Heterogenität (I² 70 %) | S8 |
| CMJ, Kontaktmatte, innerhalb einer Sitzung | SEM 0,5–1 cm; CV 3,6–8,8 % | S1 |
| CMJ, Beschleunigungssensor | ICC 0,92 (Test–Retest) | S10, Tab. 3 (Erratum) |
| Standweitsprung **ohne Armschwung** | ICC 0,98; CV 1,8 %; SEM 3 cm; SDD 10 cm | S6, Tab. 2 (nicht auf App-Protokoll übertragbar) |
| Sprint, Illinois, 5-10-5, Standweitsprung mit Armschwung | keine Zahlen aus freier Quelle zum passenden Protokoll; Fundstellen F6, F8, F14 | — |

S7 ist der deutlichste Beleg für die Verfahrenstrennung: Der Unterschied zwischen App und Platte entsteht vor allem durch die Rechenmethode (Flugzeit gegen Impuls).

## 6. Lücken, Widersprüche zum App-Stand, Vorschlag

### 6.1 Handlungsbedarf

1. **Messverfahren wird nicht gespeichert** bei CMJ, 10/20/30 m, 5-10-5, T-Test (kein Eintrag in `src/data/protocolV1.ts`). `MEASUREMENT_METHODS` kennt zudem weder Kontaktmatte, Kraftmessplatte, optisches System, Video/App noch Reichhöhe.
2. **Verfahren werden als gleiches Protokoll verglichen.** `sameProtocol` (`src/domain/protocolMatch.ts`) und `bestKey` (`src/lib/scoring.ts`) trennen nach Gerät nur bei `deviceBound === 'critical'`; Sprints und Sprünge stehen auf `high`. Hand- gegen Lichtschrankenzeit und App gegen Matte gehen damit in Bestwert und Veränderung ein — gegen den eigenen Ablauftext und Regel 7.
3. **Widerspruch Sprintstart:** «Zeit beginnt mit der ersten Bewegung» und «0,5 m hinter erster Lichtschranke» stehen gemeinsam im zusammengeführten Ablauf. Beides sind verschiedene Zeitnahmen (F9, F10).
4. **Illinois:** ohne Auswahl wird still `light_gate` gespeichert (`TestRunScreen.tsx`, `ProtocolFields.tsx`), auch bei Handstoppung.
5. **Unbelegtes Zahlenband** in `testProcedureLibrary.ts`, `sprint_20m`: «Quellenband Jugend/Profi ca. 2,5–3,5 s» wird in der App gezeigt, ohne Quelle (Regel 6). Vorschlag: streichen.
6. **Leistungsformel:** `formulaRegistry.ts` nutzt eine Sayers-Gleichung aus Squat-Jump-Daten auf CMJ-Höhen (dort bereits vermerkt). S1 nennt unter «Sayers» eine **andere** Gleichung. Originalarbeit nicht gelesen; vor jeder Änderung prüfen.

### 6.2 Lücken

Keine passende freie Norm für: 10/20/30 m (alle Altersgruppen), 5-10-5, Illinois, T-Test Erwachsene, Standweitsprung Erwachsene, CMJ Erwachsene als Perzentil. Kraftmessplatte, Video-App und Reichhöhe: keine Referenz. Der Lückentext zu Hildebrandt in `src/data/references.ts` passt zum Befund (keine CMJ-Normtabelle im maschinenlesbaren Volltext); ergänzen ließe sich, dass dort mit Beschleunigungssensor gemessen wurde.

### 6.3 Vorschlag

| Test | Vorschlag |
|---|---|
| CMJ | Erst Verfahren erfassen und trennen. Danach S2 (optisch, 12–15) und S1 (nur Matte, Mittel ± SD als Orientierung) nach Zweitlesung. Sonst Eigenvergleich; Kamera-Diagnostik bleibt Vorschau |
| Standweitsprung | S3 nach Zweitlesung, nur Nachwuchs-Handball; S4 bedingt; Erwachsene Eigenvergleich |
| 10/20/30 m | Eigenvergleich, F5 nur Fundstelle. Zuerst Start und Verfahren festlegen |
| 5-10-5 | Eigenvergleich |
| T-Test | Eigenvergleich; S2 nach Prüfung der Kursmaße |
| Illinois | Eigenvergleich; F6 nur Fundstelle |

Nicht erreichbar bzw. offen: Originalquellen zu T-Test und 5-10-5-Protokoll nicht gefunden/gelesen; Zusatzdatei zu S11 nicht gelesen; PubMed-Werkzeug wiederholt am Abfragelimit, Suche deshalb überwiegend über Europe PMC — die Suche ist **nicht** systematisch oder vollständig.
