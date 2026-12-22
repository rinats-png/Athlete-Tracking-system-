# C13 – Mannschaftssport und Fußball: Referenzen nach Sportart, Position, Niveau

Stand 22.12.2026. **KI-Erstlesung; alle Werte warten auf Zweitlesung, nichts ist freigegeben.**
Quellen über PubMed und Europe PMC gesucht; Lizenz laut Europe PMC. Korrektur-/Retraktionsvermerke
dort geprüft (einziger Treffer: Erratum zu F1). App-Stand: Zweig `cloud/integration`, Commit `51bebd5`.
Verwandte Dossiers (Werte werden hier nicht doppelt geführt): C01 (Yo-Yo, 30-15, VO2max),
C02 (Wingate), C06 (Sprint, Sprung, Agilität).

## 0. Kurzbefund

- Eine freie, positions- **und** niveaubezogene Perzentilnorm für erwachsene Mannschaftssportler
  wurde für keinen Test gefunden. Frei verfügbar sind Nachwuchsperzentile (eine Akademie bzw. ein
  Land), Gruppenmittel nach Niveau (Yo-Yo IR1), VO2peak der italienischen Serie A nach Alter/Position
  und Positionsmittel aus Einzelstudien.
- **Sprint:** keine Teamsport-Quelle passt. Die Studien messen mit Lichtschranke und Vorlauf
  (0,2 m bzw. 0,5 m) oder nennen die Startposition nicht; der App-Ablauf startet die Zeit mit der
  ersten Bewegung (Widerspruch im Ablauftext selbst, siehe C06 §6.1).
- **RSA:** Das App-Protokoll (6 × 30 m geradeaus, 20 s Pause) kommt in der Übersicht zum
  Herrenfußball (F6, Tab. 4) in keiner Studie vor.
- Die App kennt **kein Leistungsniveau**; `position` ist Freitext. Ohne beides lässt sich kein
  Vergleich nach Niveau oder Position sauber zuordnen.

## 1. Tests im Bereich und heutiger Vergleichsstand

Disziplinen mit Kerntests laut `sportProfiles` (Stern = Kern):

| Disziplin | Kerntests | weitere (Auswahl) |
|---|---|---|
| `football` | `sprint_20m`, `countermovement_jump`, `illinois_agility`, `run_5min_mas`, `ift_30_15`, `copenhagen_adductor_hold` | `yo_yo_ir1`, `repeated_sprint_ability`, `shuttle_5_10_5`, `eccentric_adductor_strength`, `isometric_adduction_single_leg`, `beep_test_20m`, `flying_sprint_20m`, `drop_jump_rsi`, `fv_profile_jump` |
| `basketball` | `countermovement_jump`, `vertical_jump_reach`, `sprint_20m`, `shuttle_5_10_5`, `beep_test_20m`, `ift_30_15` | `standing_broad_jump`, `seated_med_ball_throw`, `illinois_agility` |
| `handball` | `sprint_20m`, `t_test_agility`, `countermovement_jump`, `beep_test_20m`, `ift_30_15`, `seated_med_ball_throw` | `grip_strength`, `bench_press_1rm`, `run_5min_mas` |
| `volleyball` | `vertical_jump_reach`, `countermovement_jump`, `squat_jump`, `shuttle_5_10_5`, `drop_jump_rsi` | `wingate_30s`, `ift_30_15`, `seated_med_ball_throw` |
| `rugby` | `sprint_30m`, `back_squat_1rm`, `countermovement_jump`, `cooper_12min`, `illinois_agility`, `bronco_shuttle_1200m` | `sprint_10m`, Deadlift u. a. |
| `cricket` | `sprint_40yd`, `sprint_20m`, `countermovement_jump`, `shuttle_5_10_5` | – |

Heutiger Vergleich: für diese Tests kein Fremdvergleich nach Teamsport; `references.ts` führt u. a.
`beep_test_20m` und `sprint_*` als «nicht verfügbar» (Sprint: Ruf 2024, nicht frei). Ausnahme
außerhalb des Teamsportbezugs: Griffkraft (Bevölkerungsreferenz).

## 2. Fundstellen

Gelesen: **voll** = Methoden und Ergebnistabellen; **teilw.** = relevante Abschnitte/Tabellen;
**Abstract**; **nein** = nur Suchtreffer.

| ID | Zitat | DOI / PMID | Lizenz | Population, n | Kennzahl, Messverfahren | Tabelle | gelesen |
|---|---|---|---|---|---|---|---|
| F1 | Compton u. a. 2026 (online 2025), Sports Med, Frauenfußball-Meta-Analyse; Erratum 10.1007/s40279-025-02337-9 | [10.1007/s40279-025-02251-0](https://doi.org/10.1007/s40279-025-02251-0) · 40887564 | CC BY | Fußballerinnen ≥16 J., Stufen 2–5; 288 Studien, 18 722 | Sprint s, CMJ/SJ cm, Yo-Yo m u. a.; gemischte Geräte | Tab. 3–9 | voll (ohne Supplement: Stufenwerte dort nicht gelesen) |
| F2 | Nowak u. a. 2024, Front Physiol | [10.3389/fphys.2024.1502694](https://doi.org/10.3389/fphys.2024.1502694) · 39844899 | CC BY | Polen, eine Akademie, m 12–16 J., 495 | 5/10/30 m (FITLIGHT, 20 cm Vorlauf, 2 Versuche), Standweitsprung, 30-15; P3–P97 | 2–4 | voll |
| F3 | Portella u. a. 2023, Front Physiol | [10.3389/fphys.2023.1285952](https://doi.org/10.3389/fphys.2023.1285952) · 38028780 | CC BY | Brasilien, Profi-Akademie, m 11–16 J., 206, nach **Reife** (APHV) | CMJ (Kontaktplatte, Hüfte, 2 V.), Weitsprung, 10–40 m (0,5 m Vorlauf), Yo-Yo **Endurance** L1; P3–P97 | 4 ff. | voll |
| F4 | Silva u. a. 2022, IJERPH | [10.3390/ijerph19020998](https://doi.org/10.3390/ijerph19020998) · 35055819 | CC BY | eine Mannschaft, U15–U19, 124, nach Position | CMJ (Optojump), 30 m (0,5 m), 30-15; Mittel (SD) | 2, 4 | teilw. |
| F5 | Nikolaidis u. a. 2018, Front Physiol | [10.3389/fphys.2018.01619](https://doi.org/10.3389/fphys.2018.01619) · 30498457 | CC BY | Griechenland, 3./4. Liga, m; Wingate 995, Feldtests 190 | Wingate (7,5 %), SJ/CMJ/20 m (0,5 m) nach Alter × Position | 3, 4 | teilw. |
| F6 | Asimakidis u. a. 2025, Sports Med | [10.1007/s40279-025-02188-4](https://doi.org/10.1007/s40279-025-02188-4) · 40220211 | CC BY | Profi-/Elitefußball m >17 J. | VO2max, Yo-Yo, 30-15, RSA; Werte je Einzelstudie | 2–8 | teilw. |
| F7 | Paco u. a. 2025, Biol Sport | [10.5114/biolsport.2025.144406](https://doi.org/10.5114/biolsport.2025.144406) · 40182728 | CC BY | Italien Serie A, m, 451 Spieler, 741 Tests (727 ausgewertet) | VO2peak, Laufbandrampe (1 %, Start 8 km/h, +1 km/h/min) | 1 | voll |
| F8 | Schmitz u. a. 2018, Front Physiol | [10.3389/fphys.2018.00870](https://doi.org/10.3389/fphys.2018.00870) · 30026706 | CC BY | ≥16 J., viele Sportarten, 248 Studien, 9 440 | Yo-Yo IR1/IR2/IE; gepoolte Mittel (SD) | Abb. 2–5 | voll |
| F9 | Čović u. a. 2016, Front Physiol | [10.3389/fphys.2016.00510](https://doi.org/10.3389/fphys.2016.00510) · 27909408 | CC BY | 17 Elite-Fußballerinnen | 30-15, Reliabilität | 1–3 | teilw. |
| H1 | Krichen u. a. 2026, J Funct Morphol Kinesiol | [10.3390/jfmk11030250](https://doi.org/10.3390/jfmk11030250) · 42496389 | CC BY | Tunesien Handball, U11/13/15, 370 (182 m/188 w) | SJ/CMJ (Optojump), Weitsprung, Griffkraft (Takei), 3-kg-Wurf; P5–P95 | 5 | voll |
| H2 | Aouichaoui u. a. 2024, Clin Pract | [10.3390/clinpract14010024](https://doi.org/10.3390/clinpract14010024) · 38391410 | CC BY | Tunesien Handball, 13–19 J., 560 | Sprint, Sprung, Shuttle, RSA | 2–7 | voll – **Plausibilität verletzt** |
| BK1 | Ramos u. a. 2021, Front Sports Act Living | [10.3389/fspor.2021.629453](https://doi.org/10.3389/fspor.2021.629453) · 34179772 | CC BY | Portugal Basketball, m U14 173 / U16 108 | CMJ (Chronojump), T-Test, 20 m, 2-kg-Wurf; P10–P90 | 4 | teilw. |
| BK2 | Aouichaoui u. a. 2024, Children | [10.3390/children11111346](https://doi.org/10.3390/children11111346) · 39594921 | CC BY | Tunesien Basketball, U13–U20, 469 | CMJ, 5–20 m, Shuttle; Mittel (SD) | 2 | teilw. – **Datenfehler** |
| BK3 | Morrison u. a. 2022, Sports Med | [10.1007/s40279-021-01626-3](https://doi.org/10.1007/s40279-021-01626-3) · 35119683 | CC BY | Basketball m ≥18 J., Übersicht | Testbatterie, Werte je Einzelstudie nach Position/Niveau | 3–13 | teilw. |
| R1 | McMahon u. a. 2022, Sensors | [10.3390/s22228669](https://doi.org/10.3390/s22228669) · 36433265 | CC BY | Rugby League Profis, 121 (66 Stürmer, 55 Hintermannschaft) | CMJ Kraftmessplatte, Hüfte, Mittel aus 3 | Text, Abb. 5 | teilw. |
| R2 | Czyż u. a. 2026, J Funct Morphol Kinesiol | [10.3390/jfmk11030313](https://doi.org/10.3390/jfmk11030313) · 42647354 | CC BY | Rugby m ≥18 J., 37 Studien | Positionsunterschiede, erzählend | – | Abstract |
| R3 | Owen u. a. 2020, PLoS One | [10.1371/journal.pone.0233796](https://doi.org/10.1371/journal.pone.0233796) · 32497130 | CC BY | Rugby Union ≤U20, 42 Studien | Normwerte je Altersstufe/Position | – | Abstract |
| V1 | Stefanakis u. a. 2026, Sports | [10.3390/sports14020053](https://doi.org/10.3390/sports14020053) · 41745656 | CC BY | 38 Akademiefußballer 15–18 J. | Adduktoren-**Squeeze**, HHD/ForceFrame, Reliabilität | 2 | teilw. |
| V2 | Marušič u. a. 2022, PLoS One | [10.1371/journal.pone.0275650](https://doi.org/10.1371/journal.pone.0275650) · 36197941 | CC BY | Slowenien, Nachwuchs Fußball 118 / Basketball 109 | Adduktion isometrisch, Rückenlage, **Nm/kg** | 2, 4 | teilw. |
| V3 | Jeanguyot u. a. 2023, Biol Sport | [10.5114/biolsport.2023.125585](https://doi.org/10.5114/biolsport.2023.125585) · 37867754 | **CC BY-SA** (Weitergabe unter gleichen Bedingungen → nur Fundstelle) | Katar, U12–U18 und Profis | Nordic Hamstring (App hat keinen Test) | – | Abstract |

Nur als Suchtreffer bekannt, **nicht gelesen** (Fundstelle):

| Thema | DOI / PMID | Lizenz |
|---|---|---|
| Sprintzentile 5/30 m Nachwuchsfußball (Ruf), mit Methodendebatte | 10.1123/pes.2023-0186 · 38537629 | nicht frei |
| Profi-Fußball England, Kraftmessplatte, Normwerte | 10.1080/02640414.2025.2523671 · 40643226 | CC BY laut Index, kein Volltext in PMC – **als Nächstes beschaffen** |
| Nachwuchsfußballerinnen, Normwerte (Karolinska) | 10.1016/j.ptsp.2022.10.003 · 36270044 | CC BY laut Index – nachlesen |
| Englischer Frauenfußball, Referenzwerte | 10.1080/24733938.2022.2037156 · 35100523 | nicht frei |
| Übersicht Männerfußball nach Niveau/Position | 10.23736/s0022-4707.17.07950-6 · 29199782 | nicht frei |
| Adduktoren-Squeeze, 303 spanische Fußballer | 10.1177/2325967117747275 · 29349093 | CC BY-NC-ND |
| Exzentrische Kniebeuger, Seniorathleten | 10.3389/fspor.2026.1933413 · 42953692 | CC BY – nachlesen |
| Volleyball Nachwuchsnormen | PMID 41723516, 42298637 | CC BY-NC-ND |
| CKCUEST-Normen Handball | 10.26603/001c.175346 · 43134898 | CC BY-NC |

## 3. Protokollabgleich

| Test | Quelle | Ergebnis |
|---|---|---|
| `sprint_10m/20m/30m` | F2 (0,2 m), F3/F4/F5/H2 (0,5 m), BK1 (Start nicht genannt), F1 (gemischt) | **weicht ab / unklar**; 5 m führt die App gar nicht |
| `yo_yo_ir1` | F8 | passt (Originaltest); Protokolltreue je Studie nicht prüfbar |
| `ift_30_15` | F9, F2, F4 | Test passt; F2 Tab. 4 unbrauchbar (unten) |
| `vo2max_ergospirometry` | F7 | passt **nur bei Laufband**; die App speichert den Modus nicht |
| `countermovement_jump` | R1 (Mittel aus 3, Platte) | weicht ab |
| | F3, BK1 (2 statt 3 Versuche) | bedingt; BK1 nennt die Armhaltung nicht ausdrücklich (nur Abgrenzung zum CMJ mit Armschwung) |
| | H1, BK2, F4 | H1: Armhaltung nicht genannt (unklar); BK2 ohne Arme, aber Daten auffällig; F4 Einzelverein |
| `standing_broad_jump` | H1, F2 (2 V.) | siehe C06 §4.3/4.4 |
| `t_test_agility` | BK1 | bedingt (2 statt 3 Versuche, Kursmaße nicht genannt) |
| `seated_med_ball_throw` | BK1 (2 kg, Rücken an Wand, Brustpass) | bedingt (2 V.); nur bei `ballKg` = 2 |
| | H1 (3 kg, anderer Wurf) | weicht ab |
| `grip_strength` | H1 (stehend, Takei, 2 V.) | bedingt (2 statt 3 Versuche) |
| `repeated_sprint_ability` | F6 Tab. 4/8 | **weicht ab** (kein 6 × 30 m gerade/20 s) |
| `wingate_30s` | F5 (7,5 % Körpermasse, Monark) | unklar: App legt die Last nicht fest |
| `isometric_adduction_single_leg` | V2 (Nm/kg), V1 (beidseitiger Squeeze) | weicht ab: App erfasst N je Seite ohne Hebelarm, Position offen |
| `eccentric_adductor_strength`, `copenhagen_adductor_hold` | – | keine freie Norm gefunden (nicht systematisch gesucht) |
| `sprint_40yd`, `flying_sprint_20m`, `beep_test_20m`, `bronco_shuttle_1200m`, `run_5min_mas`, 1RM-Tests | – | keine passende freie Teamsportnorm gelesen |

## 4. Übernahmefähige bzw. bedingt übernahmefähige Werte

Alle: **wartet auf Zweitlesung**. Anzeige nur mit Sportart, Geschlecht, Alter, Niveau, Land und
Verfahren; nie als allgemeine Norm. Keine Perzentile aus Mittelwert/SD.

### 4.1 Yo-Yo IR1 nach Sportart und Niveau (F8)

Werte stehen in **C01 §4.4** (Abb. 2). Eine zweite, unabhängige Ablesung derselben Abbildung für
dieses Dossier stimmt in den Teamsportzeilen überein (ersetzt keine menschliche Zweitlesung).
Nur Zeilen mit mindestens 3 Studien anbieten. Die Perzentile der Arbeit sind aus Mittel/SD
gerechnet – nicht übernehmen. Position: laut Arbeit Torhüter niedriger, Feldpositionen ähnlich.

### 4.2 VO2peak, italienische Serie A, Männer (F7, CC BY, Tab. 1) — ml/kg/min

**Bedingt:** erst verwendbar, wenn die App «Laufband» erfasst. n zählt **Tests**, nicht Personen
(Mehrfachmessungen).

| Alter | Tests | Mittel ± SD |
|---|---|---|
| 18–20 (in der Arbeit «≤ 20») | 165 | 61,83 ± 4,87 |
| 21–25 | 234 | 61,82 ± 6,11 |
| 26–30 | 222 | 61,64 ± 5,19 |
| ≥ 31 | 108 | 59,91 ± 6,12 |

Nach Position (ohne Torhüter): Mittelfeld 62,88 ± 5,63; Sturm 61,10 ± 5,74; Abwehr 60,78 ± 5,13.
Gesamt 61,5 ± 5,96. Die T-Wert-Zeilen der Tabelle sind in ihrer Herleitung unklar – nicht übernehmen.

### 4.3 Nachwuchs-Basketball männlich, Portugal (BK1, CC BY, Tab. 4)

**Bedingt** (2 statt 3 Versuche). P10 / P25 / P50 / P75 / P90. n je Alter (12–16): 12, 97, 75, 70, 27 —
die 12-Jährigen (n = 12) nicht anbieten.

| Alter | CMJ, cm | T-Test, s (P10 = langsam) |
|---|---|---|
| 13 | 23,18 / 26,5 / 29,5 / 32,7 / 37,05 | 11,20 / 10,68 / 10,33 / 9,93 / 9,62 |
| 14 | 25,6 / 28,1 / 31,6 / 34,7 / 37,4 | 11,33 / 10,76 / 10,16 / 9,76 / 9,43 |
| 15 | 27,4 / 31,4 / 33,9 / 37,2 / 39,5 | 10,16 / 9,90 / 9,50 / 9,10 / 9,03 |
| 16 | 28,5 / 31,3 / 35,8 / 39,4 / 42,0 | 10,27 / 9,82 / 9,44 / 9,09 / 8,84 |

20-m-Zeiten derselben Tabelle nicht übernehmen (Startposition unbekannt). Auffälligkeit für die
Zweitlesung: in der Reife-Auswertung weicht beim CMJ (YAPHV 2) Mittel 38,8 stark von P50 33,8 ab.

### 4.4 Nachwuchs-Handball Tunesien: Griffkraft dominante Hand, kg (H1, CC BY, Tab. 5)

**Bedingt** (2 statt 3 Versuche). P5 / P10 / P25 / P50 / P75 / P90 / P95.
n je Zelle: U11 75 m / 55 w, U13 67 / 91, U15 40 / 42.

| Gruppe | Werte |
|---|---|
| m U11 | 12,0 / 12,6 / 13,9 / 16,2 / 19,2 / 22,3 / 23,5 |
| m U13 | 13,4 / 15,3 / 17,9 / 20,9 / 24,0 / 31,3 / 33,7 |
| m U15 | 19,9 / 22,5 / 25,3 / 31,1 / 34,5 / 39,6 / 40,0 |
| w U11 | 10,2 / 11,7 / 14,1 / 15,7 / 17,9 / 20,2 / 21,5 |
| w U13 | 11,9 / 12,7 / 15,6 / 19,2 / 23,2 / 26,6 / 30,0 |
| w U15 | 16,7 / 18,2 / 21,0 / 23,2 / 26,4 / 28,7 / 34,3 |

SJ/CMJ aus H1 erst nach Klärung der Armhaltung (sonst nur Fundstelle). Weitsprung: C06 §4.3.

### 4.5 Zur Kenntnis – nicht zur Übernahme

- **F1, Fußballerinnen, gepoolt über Stufen 2–5 (Mittel; SD):** 5 m 1,18 s (0,07); 10 m 1,99 s
  (0,09); 20 m 3,45 s (0,15); 30 m 4,88 s (0,21); CMJ optisch/Kontakt ohne Arme 31,1 cm (3,6);
  CMJ Kraftplatte ohne Arme 28,3 cm (3,7); 505 2,57 s (0,13); Illinois 17,88 s (0,62); T-Test
  11,47 s (0,58). Start, Versuchszahl, Alter und Geräte gemischt. Stufenunterschiede laut Text:
  20 m Stufe 2→4/5 −0,22 s; CMJ Stufe 3→4/5 +3,3 cm; optische Geräte liegen 1,3–4,6 cm über
  Kraftplatten. Die Stufenwerte selbst stehen im Supplement (nicht gelesen) und wären das
  eigentlich brauchbare Material.
- **R1, Rugby League (Mittel ± SD, Kraftplatte, Mittel aus 3):** CMJ Stürmer 34,1 ± 4,2 cm,
  Hintermannschaft 36,4 ± 4,5 cm. Die Bewertungsbänder in Abb. 5 sind T-Werte aus Mittel/SD → nicht
  übernehmen.
- **F5 Tab. 4** (Position × Alter, SJ/CMJ/20 m): Zellen mit n = 1–41, Protokollangaben knapp.
- **F4:** keine signifikanten Positionsunterschiede, kleine Gruppen aus einem Verein.
- **F3:** Reifekategorien APHV −1/0/+1/+2; die App kennt `pre/circa/post_phv` ohne festgelegte
  Grenzen. Zuordnung wäre eine eigene Entscheidung.
- Wingate Fußball (F5 Tab. 3): siehe C02.

### 4.6 Sperren (Plausibilität)

| Quelle | Befund |
|---|---|
| H2 (Handball 13–19) | Jungen 30 m im Mittel 3,40–3,92 s (19 J.: 3,40 s, Perzentile bis 3,04 s) – schneller als für Elitesprinter plausibel. Sprintdaten sperren, Rest nicht verwenden. |
| F2 Tab. 4 (30-15 / «MAS = VIFT × 0,8») | Median 12 J. rund 4,3 m/s → rechnerisch VIFT ≈ 19 km/h; Einheit oder Umrechnung fraglich. Nicht verwenden. |
| BK2 (Basketball Tunesien) | Mädchen 20 m: «4,66 ± 5,09 s» – offensichtlicher Fehler; Sprungwerte auffällig niedrig. Nur Fundstelle. |

## 5. Reliabilität, Messfehler, kleinste relevante Veränderung

Einordnung; maßgeblich bleibt der eigene Messfehler (`src/domain/change.ts`).

| Test | Befund | Quelle |
|---|---|---|
| 30-15 V-IFT, Elite-Frauen | ICC 0,91; TE 0,31 km/h; CV 1,8 %; SWC 0,20 km/h; sinnvolle Änderung 0,5 km/h (1 Stufe) | F9 |
| Yo-Yo IR1 | CV 4,9 % (Krustrup 2003, n = 13), 7,3 % (Nachwuchsfußball), 8,1 %, 8,7 % (Freizeit) — so in F8 zitiert, Originale nicht gelesen | F8 |
| Yo-Yo IR1, Rechenbeispiel Sub-Elite | bei CV 4,9 % erst > 92 m, bei 7,3 % > 138 m bedeutsam | F8 |
| Yo-Yo IR2 | CV 7,1–12,7 % (App hat keinen IR2) | F8 |
| Adduktoren-**Squeeze** HHD, 4 Wochen | ICC 0,90; SEM 12,3 N; MDC 34,2 N (13,6 %); CV 5,5 % — **nicht** der einbeinige App-Test | V1 |
| CMJ Kraftplatte, Rugby-Profis, innerhalb einer Sitzung | ICC 0,956 | R1 |
| Sprint, Illinois, 5-10-5, RSA, Copenhagen, exzentrische Adduktion | hier keine freie, protokollpassende Zahl erhoben (CMJ/Sprung sonst: C06 §5) | – |

## 6. Vollständige Testbatterien, Lücken, Vorschläge

### 6.1 Batterie je Sportart: was der Literatur gegenüber fehlt

| Sportart | in der Literatur üblich (Quelle) | fehlt im Katalog | Positions-/Niveaudaten frei |
|---|---|---|---|
| Fußball | 5/10/20/30 m, Vmax, 505, CMJ/SJ, Weitsprung, Yo-Yo IR1/IR2/IE, 30-15, VO2max, RSA, Adduktoren, Kniebeuger exzentrisch (F1, F6) | 5 m, **505**, Yo-Yo IR2/IE, **Nordic Hamstring**, Adduktoren-Squeeze, Arrowhead | Niveau: Yo-Yo IR1; Position: VO2peak; Torhüter: nichts |
| Basketball | Körpermaße inkl. Spannweite, Hautfalten, CMJ, Sprung mit Ausholen, SJ, 20 m (5/10/20), modifizierter T-Test, Kniebeuge/Bankdrücken 1–3RM, Yo-Yo IR1 (BK3 Tab. 13) | Spannweite, **modifizierter T-Test**, 5 m; `yo_yo_ir1` nicht in der Batterie | Position/Niveau nur als Einzelstudienmittel (BK3) |
| Handball | Sprint 5–30 m, SJ/CMJ, Weitsprung, Medizinball, Griffkraft, Shuttle, RSA (H1, H2) | 5 m; **Wurfgeschwindigkeit**; `yo_yo_ir1`, `repeated_sprint_ability` nicht in der Batterie | Niveau: Yo-Yo IR1; Position: nichts Freies gelesen |
| Volleyball | Reichhöhe/Angriffs- und Blocksprung, CMJ, SJ | Block-Reichhöhe als eigener Test (nicht systematisch gesucht) | nichts Freies gelesen |
| Rugby | 10/30–50 m, Sprintmomentum, CMJ, 1RM, Yo-Yo IR1, Bronco (R2, R3) | Sprintmomentum als abgeleiteter Wert; `yo_yo_ir1` nicht in der Batterie | Stürmer/Hintermannschaft: CMJ (R1) |
| Cricket | – (nur Yo-Yo IR1-Zeilen in F8) | – | Niveau: Yo-Yo IR1 |

Die Spalte «Literatur» stützt sich auf die genannten Arbeiten, nicht auf eine vollständige
Verbandsrecherche.

### 6.2 Handlungsbedarf

1. **Sprint vergleichbar machen:** Startabstand und Zeitnahme als erfasste Protokollvariante (deckt
   sich mit C06 §6.1). Vorher kein Fremdvergleich, obwohl CC-BY-Perzentile vorliegen (F2, F3).
2. **Leistungsniveau und Position als Auswahlfelder** (Schemaänderung → Migration, Regel 2). Ohne
   Niveau ist schon §4.1 nicht zuordenbar.
3. **VO2max-Modus Laufband/Rad erfassen** (siehe C01 §6), sonst §4.2 sperren.
4. **RSA:** entweder dauerhaft Eigenvergleich oder zusätzliche Variante 6 × 40 m (20+20) mit 20 s
   Pause – die am häufigsten belegte (F6 Tab. 8). Entscheidung des Nutzers.
5. **Adduktorentests:** Position, Messpunkt und Hebelarm festlegen und erfassen; sonst weder Nm/kg
   noch Fremdvergleich möglich.
6. **Wingate:** Widerstand (% Körpermasse) im Protokoll festlegen oder als Feld erfassen.
7. `sprint_20m`: unbelegtes Zahlenband im Bewertungstext («ca. 2,5–3,5 s») streichen (auch C06 §6.1).

### 6.3 Vorschlag je Test

| Test | Vorschlag |
|---|---|
| `yo_yo_ir1` | übernehmen als Mittelwertvergleich (C01 §4.4), sobald Niveau wählbar |
| `vo2max_ergospirometry` | §4.2 nach Modusfeld |
| `countermovement_jump`, `t_test_agility`, `seated_med_ball_throw`, `grip_strength` (Nachwuchs) | §4.3/4.4 nur, wenn die Zweitlesung die Abweichung «2 statt 3 Versuche» akzeptiert; sonst Fundstelle |
| `sprint_*`, `repeated_sprint_ability`, Adduktoren, `wingate_30s`, `ift_30_15` | Eigenvergleich |
| 5 m, 505, Nordic Hamstring, Squeeze, Yo-Yo IR2 | als neue Tests prüfen (Produktentscheidung, Doktrin §50) |

### 6.4 Offen / nicht erreicht

- Supplement von F1 (Stufenwerte Frauenfußball) nicht gelesen.
- Die zwei CC-BY-Treffer Profi-Fußball England und Nachwuchsfußballerinnen Schweden nicht gelesen.
- Volleyball, Handball erwachsen, Torhüter aller Sportarten, Hockey/Futsal: keine freie
  Positionsnorm gelesen; die Suche war nicht systematisch.
- Verbandsunterlagen (z. B. FIFA, DFB, Ligen) nicht durchsucht.
