# C11 — Kinder und Jugendliche

Stand: 22.12.2026. **KI-Erstlesung.** Nichts hier ist freigegeben; alle Zahlen **warten auf Zweitlesung**.
Die Wertetabellen sind per Skript aus den frei lizenzierten Volltexten bzw. dem Supplement ausgelesen, nicht abgetippt. Geprüft wurde nur, dass jede Zeile über die Perzentile monoton ist.

## 0. Rahmen: Alter und Einwilligung

- `docs/produktdoktrin.md` enthält **keine eigene Kinderregel**. Für Jugendreferenzen gelten die allgemeinen Sätze: keine Norm ohne ausreichende Datenbasis, Alters- und Geschlechtsgruppe und n offenlegen, kein scheingenauer Gesamtscore, schweigen, wo nichts belegbar ist.
- Heute in der App: volljährig ab 18 (`src/domain/consent.ts`, `src/domain/minor.ts`); ohne Geburtsdatum greift keine Sperre; nachweislich Minderjährige brauchen vor der Erfassung die Einwilligung der Sorgeberechtigten; Minderjährige fließen nie in Community-Werte ein; Art.-9- und KI-Einwilligung ab 16; Gesundheitsbereich ab 18.
- **Offen beim Betreiber:** Nutzung ab 16 oder 18 (`docs/markt-altersgrenze.md`; die Registrierung fragt kein Alter). Davon hängt ab, ob Jugendnormen über den Trainerbereich hinaus überhaupt gebraucht werden.
- Bedingungen für jede Jugendreferenz (Vorschlag): nur bei bekanntem Geburtsdatum (Alter **am Messtag**) und Geschlecht; keine Extrapolation außerhalb der Altersspanne der Quelle; Perzentil beschreibend, keine Noten, Ranglisten oder Wettbewerbe unter Schülern; Hinweis, dass die biologische Reife (früh/spät entwickelt) das Ergebnis mitbestimmt (belegt u. a. in Q9, Q6). Die Anzeige einer externen Norm erhebt keine zusätzlichen Daten; Reifestatus **nicht** neu abfragen, ohne die Einwilligungsfrage zu klären.

## 1. Tests im Bereich

| Kennung | App-Protokoll (Kurz) | Heutiger Jugend-Vergleichsstand |
|---|---|---|
| `standing_broad_jump` | Armschwung erlaubt, beidbeinig, 3 Versuche, weitester; gemessen bis zum hintersten Kontakt; Einheit **m** | keiner |
| `beep_test_20m` | Léger-Audio, 8,5 km/h, +0,5 je Stufe, Ende nach zweimal verfehlt; Stufe + Shuttle; Geschwindigkeit 8 + 0,5·Stufe | keine Norm; Tomkinson 2017 als zurückgehaltener Text in `references.ts` |
| `grip_strength` | 3 Versuche je Hand, Bestwert; `gripKg` rechts, `gripLeftKg` links | **Jugendwerte vorhanden:** Dodds 2014 (CC BY), Stützstellen 5/10/15 mit Fenster ±2 Jahre (13–17 → Zeile «15») und 20 für 18–19; siehe C03 |
| `shuttle_4x10m` | 4 × 10 m, ein Fuß hinter die Linie, 2 Versuche, **ohne Schwammwechsel**; kein Eintrag in `testProcedure*.ts` | keiner |
| `countermovement_jump` | Hände an der Hüfte, 3 Versuche | keiner (Lesinski `zweitlesung_fehlt`; siehe C06) |
| `t_test_agility` | 9,14 m / 4,57 m | keiner (siehe C06) |
| `sprint_10m/20m/30m` | Lichtschranke, 3 Versuche | keine Norm; unbelegtes Band im Text zu `sprint_20m` (bereits in C06 gemeldet) |

Nicht im Katalog, aber Kern der Jugendbatterien: Sit-ups, Liegestütze 40 s, Sit-and-Reach/Stand-and-Reach, seitliches Hin- und Herspringen, Rückwärtsbalancieren, Einbeinstand, Flamingo, Plate Tapping, Beugehang, 10×5 m, 6-/9-min-Lauf, 50 m, Medizinball-/Ballstoß, Dreierhop, PWC170, Curl-up, Trunk Lift, 1-Meilen-Lauf, ALPHA-Körpermaße.

## 2. Fundstellen

«Abschnitte» = Methoden und Ergebnistabellen (bzw. die genannten Teile) gelesen, nicht der ganze Text.

| ID | Zitat | DOI / PMID | Lizenz | Population, n | Kennzahl, Messverfahren, Stelle | gelesen |
|---|---|---|---|---|---|---|
| Q1 | Niessner C et al. 2020, Front Public Health 8:458 (**MoMo**) | 10.3389/fpubh.2020.00458 · 33014968 | CC BY 4.0 (Crossref) | Deutschland, repräsentativ, 2009–2012, 4–17 J.; LMS-Basis n=3742 | SLJ cm (Suppl. Tab. 5); außerdem PWC170, Sit-ups, Liegestütze, Springen, Balance, Stand-and-Reach (Suppl. Tab. 2–4, 6–9) | voll inkl. Supplement |
| Q2 | Iglesias-Soler E et al. 2021, Front Psychol 12:627834 (**DAFIS**) | 10.3389/fpsyg.2021.627834 | CC BY (Crossref) | Galicien, Schulsport, nicht zufällig, 6–18 J., n=15 287 | Handkraft (Summe beider Hände), SLJ cm, 4×10 m s, 20 m Stufen (ab 10 J.), Tab. 3 | Abschnitte |
| Q3 | Golle K et al. 2015, PLoS ONE 10:e0142393 | 10.1371/journal.pone.0142393 | CC BY (Crossref) | Brandenburg, 9–12 J., Längsschnitt 2006–2009 | 50 m, Ballstoß, Dreierhop, Stand-and-Reach, Sternlauf, 9 min; Tab. 1–3 — **kein Katalogtest** | Abschnitte |
| Q4 | Fühner T et al. 2021, Sci Rep (EMOTIKON) | 10.1038/s41598-021-97000-4 | CC BY | Brandenburg, 3. Klasse, n=108 295 | nur Modellschätzungen, **keine Perzentile**; SLJ 2 Versuche | Abschnitte |
| Q5 | Ramírez-Vélez R et al. 2017, Am J Hum Biol (FUPRECOL 20 m) | 10.1002/ajhb.22902 | CC BY (Crossref) | Bogotá (2625 m), 9–17,9 J., n=7244 | Gesamtzahl Shuttles, Tab. 3 | Abschnitte |
| Q6 | Gómez-Campos R et al. 2018, PLoS ONE | 10.1371/journal.pone.0201033 | CC BY (Crossref) | Chile, 6–17,9 J., n=4604 | Handkraft je Hand in **lbf**; Jamar sitzend, 2 Versuche, bester; Tab. 3 | Abschnitte |
| Q7 | Zárate-Osuna F et al. 2025, Children 12:471 | 10.3390/children12040471 | CC BY | Spanien, 3–16 J., n=3281 | Handkraft rechts, stehend, Arm gestreckt, 2 Versuche, bester; Tab. 2 | Abschnitte |
| Q8 | Rostamzadeh S et al. 2021, Ital J Pediatr | 10.1186/s13052-021-01113-5 | CC BY | Iran, 7–18 J., n=2637 | Jamar sitzend, **Mittel** aus 3 | Abschnitte |
| Q9 | Lesinski M et al. 2020, PLoS ONE | 10.1371/journal.pone.0237423 · 32790710 | CC BY 4.0 (Crossref) | Deutschland, Sportschul-Athleten 8–18 J., n=703; Perzentile 12–15 J. | CMJ optisch; T-Test Lichtschranke; Handkraft dominant, sitzend, 3 Versuche; Tab. 3 | Abschnitte |
| Q10 | Sagat P et al. 2023, PLoS ONE (Zagreb) | 10.1371/journal.pone.0284410 | CC BY 4.0 | Kroatien, 7–14 J., n=1612 | 20 m «Levels», Tab. 1–3 | Abschnitte |
| Q11 | Ramírez-Vélez R et al. 2015, PLoS ONE (Reliabilität) | 10.1371/journal.pone.0140875 | CC BY (Crossref) | Kolumbien, 9–17,9 J., n=229, Retest 1 Woche | Tab. 1 | Abschnitte |
| Q12 | Gąsior JS et al. 2020, IJERPH | 10.3390/ijerph17218026 | CC BY (Europe PMC) | Polen, 7–13 J., n=306 laut Tabelle (Abstract nennt 338), Retest 1 Tag | ICC, SEM, SDD Handkraft | Abschnitte |
| F1 | Ortega FB et al. 2023, Br J Sports Med 57:299 (**FitBack**) | 10.1136/bjsports-2022-106176 · 36623866 | **CC BY-NC** → nur Fundstelle | 34 Länder, 6–18 J. | 20 m (Tab. 1), Handkraft als **Mittel** beider Hände (Tab. 2), SLJ (Tab. 3); Protokolle uneinheitlich | Abschnitte |
| F2 | Tomkinson GR et al. 2018, Br J Sports Med (**EUROFIT**) | 10.1136/bjsports-2017-098253 · 29191931 | alle Rechte vorbehalten → nur Fundstelle | 30 Länder, 9–17 J. | Eurofit-Batterie | nur Abstract |
| F3 | Tomkinson GR et al. 2017, Br J Sports Med (20 m international) | 10.1136/bjsports-2016-095987 · 27208067 | keine freie Lizenz → nur Fundstelle | 9–17 J. | 20 m | nur Abstract |
| F4 | Ortega FB et al. 2011, Br J Sports Med (**HELENA**) | 10.1136/bjsm.2009.062679 · 19700434 | keine freie Lizenz → nur Fundstelle | 10 Städte, 12,5–17,49 J., n=3428 | Batterie inkl. 4×10 m | nur Abstract |
| F5 | Ruiz JR et al. 2011, Br J Sports Med (**ALPHA**) | 10.1136/bjsm.2010.075341 · 20961915 | keine freie Lizenz → nur Fundstelle | — | 20 m, Handkraft, SLJ, BMI, Hautfalte, Taille | nur Abstract |
| F6 | Ortega FB et al. 2008, Int J Obes (HELENA-Reliabilität) | 10.1038/ijo.2008.183 · 19011654 | nicht ausgewiesen | 13,6 ± 0,8 J., n=123 | Retest 2 Wochen | nur Abstract |
| F7 | Welk GJ et al. 2011, Am J Prev Med (**FITNESSGRAM**) | 10.1016/j.amepre.2011.07.007 · 21961610 | Verlag (Elsevier) → nur Fundstelle | USA (NHANES) | gesundheitsbezogene Grenzwerte Ausdauer, **keine Perzentile** | nur Abstract |
| F8 | Welk GJ et al. 2011, Am J Prev Med (Einführung FITNESSGRAM) | 10.1016/j.amepre.2011.07.012 · 21961614 | Verlag → nur Fundstelle | — | — | nein (kein Abstract) |
| F9 | Starker A et al. 2007, Bundesgesundheitsblatt (**KiGGS**) | 10.1007/s00103-007-0240-8 · 17514463 | keine freie Lizenz (nur TDM) | Deutschland, 4–17 J. | Motorik-Kurztests | nur Abstract |
| F10 | Opper E et al. 2007, Bundesgesundheitsblatt (KiGGS) | 10.1007/s00103-007-0251-5 · 17514474 | keine freie Lizenz | — | — | nein |
| F11 | Krug S et al. 2019, Bundesgesundheitsblatt (KiGGS Welle 2) | 10.1007/s00103-019-03016-7 · 31529188 | keine freie Lizenz (nur TDM) | 4–10 J. | Einbeinstand, Stand-and-Reach, seitliches Springen — **kein Katalogtest** | nur Abstract |
| F12 | Bös K et al., Deutscher Motorik-Test 6–18 (**DMT**), Manual | — | Buch, nicht frei | — | — | nein; keine frei lizenzierte Normtabelle gefunden |
| F13 | Bchini S et al. 2025, Medicina 61:1383 | 10.3390/medicina61081383 | CC BY | Tunesien, 13–19 J., n=950 | Handkraft | nur Abstract |
| F14 | Godoy-Cumillaf A et al. 2026, Children 13:1200 | 10.3390/children13091200 | CC BY | Chile, 4–6 J. | Handkraft | nur Abstract |

**Korrektur/Retraktion:** Für die geprüften Arbeiten (Crossref `updated-by` bzw. Europe PMC) kein Vermerk; nicht alle Einträge ließen sich über Crossref prüfen (Ratenbegrenzung).

## 3. Protokollabgleich

| Test | Quelle | Urteil | Worin |
|---|---|---|---|
| `standing_broad_jump` | Q1 MoMo | **passt weitgehend** | 2 statt 3 Versuche (App-Bestwert aus 3 liegt tendenziell etwas höher); cm statt m; Armschwung im Artikel nicht genannt, Testmanual nicht gelesen |
| `standing_broad_jump` | Q2 DAFIS | **passt weitgehend** | Armschwung erlaubt, nächster Kontakt, 2 statt 3 Versuche, cm |
| `beep_test_20m` | Q2 DAFIS | **passt** | 8,5 km/h, +0,5 je Minute, Ende nach zweimal verfehlt, letzte volle Stufe; App-Stufe 1 = 8,5 km/h. Quelle gibt geglättete Dezimalstufen. Gilt nur, wenn Nutzer die Léger-Zählung verwenden |
| `beep_test_20m` | Q5 | weicht ab | Höhe 2625 m; Shuttle-Summe statt Stufe |
| `beep_test_20m` | Q10 | unklar, **sperren** | n in Tab. 3 (Jungen Σ 847, Mädchen Σ 765) passt nicht zu Tab. 1 (766 / 846); Median 7-Jährige über 8-Jährigen (Jungen); Schreibweise der «Levels» unklar (deckt sich mit C01) |
| `shuttle_4x10m` | Q2 | **weicht ab** | Quelle mit Aufnehmen/Tauschen von Schwämmen, App ohne |
| `grip_strength` | Q2 / F1 | **weicht ab** | Summe bzw. Mittel beider Hände; App Bestwert je Hand. Nie auf `gripKg` abbilden |
| `grip_strength` | Q6 | weicht ab (klein) | sitzend, 2 statt 3 Versuche; Werte in lbf (Umrechnung ×0,45359 wäre eigene Bearbeitung und muss als solche benannt werden) |
| `grip_strength` | Q7 | weicht ab | Arm gestreckt, nur rechts, 2 Versuche |
| `grip_strength` | Q8 | weicht ab | Mittel statt Bestwert |
| `grip_strength` | Q9 | **unklar** | passt zum Protokoll (sitzend, 90°, 3, bester), aber nur **dominante** Hand; die App speichert rechts/links, keine Händigkeit |
| `countermovement_jump` | Q9 | passt nur für optische Messung | Hände an der Hüfte, 3 Versuche |
| `t_test_agility` | Q9 | unklar | Kursmaße im Artikel nicht genannt (nur Verweis); 2 Versuche |

## 4. Übernahmefähige Werte (CC BY, Protokoll passend) — **wartet auf Zweitlesung**

Vorschlag für die Vorgabe beim Standweitsprung: **MoMo** (repräsentativ); DAFIS nur als benannte zweite Gruppe (nicht mischen).

### 4.1 `standing_broad_jump`, Deutschland (MoMo), cm, 4–17 J.

Quelle: Niessner et al. 2020 (Q1), CC BY 4.0, https://doi.org/10.3389/fpubh.2020.00458, Supplement Tab. 5. Zeilen sind exakte Alter in Halbjahresschritten (LMS); Zuordnungsregel für Zwischenalter vor Einbau festlegen. n je Gruppe (männlich 4–5: 165, 6–10: 571, 11–13: 441, 14–17: 463; weiblich 165, 594, 425, 454), **nicht je Zeile**. Höhere Perzentile = weiter.

| Geschl. | Alter (J.) | P5 | P10 | P15 | P30 | P50 | P70 | P85 | P90 | P95 |
|---|---|---|---|---|---|---|---|---|---|---|
| m | 4 | 55,57 | 62,07 | 66,31 | 74,83 | 83,18 | 91,21 | 98,79 | 102,34 | 107,51 |
| m | 4,5 | 58,63 | 65,35 | 69,73 | 78,53 | 87,13 | 95,39 | 103,18 | 106,82 | 112,13 |
| m | 5 | 63,05 | 70,08 | 74,65 | 83,81 | 92,75 | 101,32 | 109,39 | 113,15 | 118,63 |
| m | 5,5 | 67,54 | 74,86 | 79,61 | 89,12 | 98,37 | 107,22 | 115,53 | 119,41 | 125,05 |
| m | 6 | 72,07 | 79,66 | 84,57 | 94,39 | 103,93 | 113,03 | 121,57 | 125,55 | 131,33 |
| m | 6,5 | 76,62 | 84,44 | 89,49 | 99,59 | 109,37 | 118,71 | 127,45 | 131,52 | 137,43 |
| m | 7 | 81,17 | 89,17 | 94,34 | 104,66 | 114,67 | 124,20 | 133,13 | 137,29 | 143,32 |
| m | 7,5 | 85,70 | 93,83 | 99,09 | 109,59 | 119,78 | 129,50 | 138,59 | 142,83 | 148,98 |
| m | 8 | 90,12 | 98,35 | 103,68 | 114,33 | 124,68 | 134,55 | 143,80 | 148,10 | 154,35 |
| m | 8,5 | 94,32 | 102,64 | 108,04 | 118,83 | 129,31 | 139,32 | 148,69 | 153,06 | 159,40 |
| m | 9 | 98,24 | 106,67 | 112,13 | 123,06 | 133,67 | 143,79 | 153,27 | 157,69 | 164,10 |
| m | 9,5 | 101,89 | 110,44 | 115,98 | 127,05 | 137,78 | 148,02 | 157,60 | 162,05 | 168,52 |
| m | 10 | 105,29 | 114,00 | 119,63 | 130,87 | 141,74 | 152,08 | 161,75 | 166,24 | 172,75 |
| m | 10,5 | 108,46 | 117,38 | 123,13 | 134,57 | 145,60 | 156,06 | 165,81 | 170,33 | 176,88 |
| m | 11 | 111,46 | 120,64 | 126,53 | 138,21 | 149,42 | 160,02 | 169,86 | 174,42 | 181,01 |
| m | 11,5 | 114,37 | 123,85 | 129,92 | 141,89 | 153,32 | 164,07 | 174,03 | 178,63 | 185,27 |
| m | 12 | 117,28 | 127,12 | 133,39 | 145,68 | 157,37 | 168,32 | 178,41 | 183,07 | 189,78 |
| m | 12,5 | 120,28 | 130,52 | 137,00 | 149,66 | 161,64 | 172,80 | 183,07 | 187,79 | 194,58 |
| m | 13 | 123,47 | 134,09 | 140,80 | 153,84 | 166,11 | 177,52 | 187,97 | 192,77 | 199,67 |
| m | 13,5 | 126,92 | 137,89 | 144,80 | 158,19 | 170,76 | 182,41 | 193,07 | 197,95 | 204,96 |
| m | 14 | 130,71 | 141,93 | 148,99 | 162,68 | 175,50 | 187,38 | 198,25 | 203,22 | 210,37 |
| m | 14,5 | 134,78 | 146,14 | 153,30 | 167,19 | 180,23 | 192,32 | 203,38 | 208,45 | 215,73 |
| m | 15 | 138,95 | 150,37 | 157,58 | 171,61 | 184,81 | 197,08 | 208,32 | 213,48 | 220,89 |
| m | 15,5 | 143,03 | 154,46 | 161,69 | 175,81 | 189,13 | 201,54 | 212,93 | 218,17 | 225,69 |
| m | 16 | 146,92 | 158,32 | 165,56 | 179,72 | 193,13 | 205,64 | 217,16 | 222,45 | 230,07 |
| m | 16,5 | 150,53 | 161,89 | 169,12 | 183,30 | 196,76 | 209,36 | 220,96 | 226,30 | 233,99 |
| m | 17 | 153,79 | 165,11 | 172,33 | 186,51 | 200,01 | 212,66 | 224,33 | 229,70 | 237,45 |
| w | 4 | 58,98 | 63,71 | 66,81 | 73,09 | 79,27 | 85,23 | 90,87 | 93,52 | 97,38 |
| w | 4,5 | 62,40 | 67,46 | 70,76 | 77,41 | 83,93 | 90,20 | 96,12 | 98,88 | 102,91 |
| w | 5 | 67,10 | 72,60 | 76,17 | 83,35 | 90,34 | 97,02 | 103,30 | 106,23 | 110,48 |
| w | 5,5 | 71,73 | 77,68 | 81,53 | 89,21 | 96,65 | 103,74 | 110,37 | 113,45 | 117,92 |
| w | 6 | 76,25 | 82,63 | 86,74 | 94,91 | 102,79 | 110,27 | 117,23 | 120,46 | 125,14 |
| w | 6,5 | 80,60 | 87,38 | 91,73 | 100,36 | 108,65 | 116,49 | 123,78 | 127,15 | 132,04 |
| w | 7 | 84,72 | 91,84 | 96,41 | 105,46 | 114,13 | 122,31 | 129,91 | 133,43 | 138,51 |
| w | 7,5 | 88,57 | 95,97 | 100,72 | 110,12 | 119,13 | 127,64 | 135,54 | 139,19 | 144,48 |
| w | 8 | 92,16 | 99,76 | 104,65 | 114,34 | 123,66 | 132,46 | 140,64 | 144,43 | 149,92 |
| w | 8,5 | 95,51 | 103,24 | 108,23 | 118,14 | 127,72 | 136,79 | 145,26 | 149,19 | 154,87 |
| w | 9 | 98,62 | 106,41 | 111,45 | 121,54 | 131,34 | 140,68 | 149,41 | 153,48 | 159,38 |
| w | 9,5 | 101,45 | 109,24 | 114,33 | 124,54 | 134,53 | 144,11 | 153,12 | 157,33 | 163,45 |
| w | 10 | 103,98 | 111,74 | 116,84 | 127,15 | 137,31 | 147,12 | 156,41 | 160,76 | 167,11 |
| w | 10,5 | 106,19 | 113,91 | 119,00 | 129,39 | 139,71 | 149,74 | 159,30 | 163,80 | 170,38 |
| w | 11 | 108,11 | 115,77 | 120,86 | 131,30 | 141,76 | 152,01 | 161,84 | 166,49 | 173,32 |
| w | 11,5 | 109,78 | 117,37 | 122,45 | 132,94 | 143,54 | 154,00 | 164,10 | 168,90 | 175,97 |
| w | 12 | 111,21 | 118,75 | 123,82 | 134,35 | 145,07 | 155,74 | 166,09 | 171,03 | 178,34 |
| w | 12,5 | 112,42 | 119,91 | 124,98 | 135,55 | 146,40 | 157,25 | 167,85 | 172,92 | 180,45 |
| w | 13 | 113,41 | 120,89 | 125,95 | 136,58 | 147,54 | 158,56 | 169,39 | 174,59 | 182,33 |
| w | 13,5 | 114,21 | 121,68 | 126,75 | 137,44 | 148,51 | 159,70 | 170,73 | 176,05 | 183,98 |
| w | 14 | 114,83 | 122,30 | 127,39 | 138,14 | 149,32 | 160,66 | 171,88 | 177,30 | 185,40 |
| w | 14,5 | 115,30 | 122,79 | 127,89 | 138,71 | 149,99 | 161,47 | 172,86 | 178,38 | 186,62 |
| w | 15 | 115,67 | 123,18 | 128,31 | 139,19 | 150,57 | 162,17 | 173,70 | 179,29 | 187,66 |
| w | 15,5 | 115,98 | 123,51 | 128,66 | 139,61 | 151,07 | 162,77 | 174,43 | 180,09 | 188,57 |
| w | 16 | 116,30 | 123,84 | 129,01 | 140,01 | 151,54 | 163,33 | 175,10 | 180,81 | 189,39 |
| w | 16,5 | 116,65 | 124,21 | 129,39 | 140,42 | 152,01 | 163,88 | 175,73 | 181,50 | 190,15 |
| w | 17 | 117,03 | 124,60 | 129,80 | 140,86 | 152,49 | 164,42 | 176,34 | 182,14 | 190,85 |

### 4.2 `standing_broad_jump`, Galicien (DAFIS), cm, 6–18 J.

Quelle: Iglesias-Soler et al. 2021 (Q2), CC BY, https://doi.org/10.3389/fpsyg.2021.627834, Tab. 3. Die Tabelle sagt nicht, ob «6» das exakte Alter oder das vollendete Lebensjahr meint (Modell mit Dezimalalter). Kein n je Zeile.

| Geschl. | Alter (J.) | P5 | P10 | P20 | P30 | P40 | P50 | P60 | P70 | P80 | P90 | P95 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| m | 6 | 69.16 | 76.89 | 85.77 | 91.91 | 97.00 | 101.65 | 106.20 | 110.96 | 116.41 | 123.77 | 129.70 |
| m | 7 | 75.24 | 83.01 | 92.09 | 98.44 | 103.75 | 108.62 | 113.41 | 118.46 | 124.27 | 132.17 | 138.57 |
| m | 8 | 81.59 | 89.44 | 98.73 | 105.29 | 110.82 | 115.92 | 120.97 | 126.32 | 132.50 | 140.96 | 147.85 |
| m | 9 | 88.33 | 96.33 | 105.89 | 112.71 | 118.48 | 123.83 | 129.15 | 134.80 | 141.38 | 150.41 | 157.81 |
| m | 10 | 94.91 | 103.14 | 113.02 | 120.10 | 126.11 | 131.71 | 137.29 | 143.23 | 150.15 | 159.70 | 167.55 |
| m | 11 | 101.02 | 109.54 | 119.79 | 127.13 | 133.38 | 139.20 | 145.01 | 151.19 | 158.40 | 168.36 | 176.55 |
| m | 12 | 107.56 | 116.53 | 127.28 | 134.98 | 141.51 | 147.59 | 153.64 | 160.08 | 167.58 | 177.92 | 186.41 |
| m | 13 | 115.86 | 125.53 | 137.06 | 145.26 | 152.20 | 158.64 | 165.02 | 171.81 | 179.69 | 190.51 | 199.36 |
| m | 14 | 124.97 | 135.55 | 148.04 | 156.86 | 164.28 | 171.12 | 177.89 | 185.04 | 193.31 | 204.61 | 213.81 |
| m | 15 | 133.66 | 145.25 | 158.77 | 168.21 | 176.10 | 183.34 | 190.45 | 197.93 | 206.54 | 218.22 | 227.66 |
| m | 16 | 140.46 | 153.04 | 167.49 | 177.46 | 185.72 | 193.25 | 200.60 | 208.30 | 217.09 | 228.94 | 238.45 |
| m | 17 | 145.10 | 158.63 | 173.90 | 184.29 | 192.81 | 200.52 | 208.00 | 215.78 | 224.61 | 236.43 | 245.85 |
| m | 18 | 148.70 | 163.17 | 179.18 | 189.92 | 198.65 | 206.48 | 214.04 | 221.84 | 230.65 | 242.34 | 251.60 |
| w | 6 | 66.93 | 73.02 | 80.27 | 85.41 | 89.76 | 93.79 | 97.78 | 102.02 | 106.94 | 113.69 | 119.20 |
| w | 7 | 72.54 | 78.79 | 86.30 | 91.68 | 96.26 | 100.52 | 104.76 | 109.29 | 114.57 | 121.85 | 127.83 |
| w | 8 | 78.55 | 84.98 | 92.78 | 98.41 | 103.23 | 107.73 | 112.25 | 117.07 | 122.73 | 130.59 | 137.08 |
| w | 9 | 85.44 | 92.11 | 100.28 | 106.22 | 111.33 | 116.13 | 120.96 | 126.15 | 132.26 | 140.79 | 147.89 |
| w | 10 | 92.42 | 99.38 | 107.94 | 114.22 | 119.65 | 124.77 | 129.94 | 135.52 | 142.12 | 151.39 | 159.14 |
| w | 11 | 98.56 | 105.79 | 114.74 | 121.34 | 127.07 | 132.50 | 137.99 | 143.95 | 151.03 | 161.01 | 169.40 |
| w | 12 | 103.43 | 110.90 | 120.20 | 127.08 | 133.07 | 138.76 | 144.55 | 150.84 | 158.32 | 168.93 | 177.89 |
| w | 13 | 106.64 | 114.29 | 123.85 | 130.94 | 137.14 | 143.03 | 149.03 | 155.57 | 163.37 | 174.45 | 183.82 |
| w | 14 | 108.58 | 116.38 | 126.14 | 133.40 | 139.74 | 145.79 | 151.95 | 158.66 | 166.68 | 178.10 | 187.78 |
| w | 15 | 109.71 | 117.61 | 127.51 | 134.88 | 141.33 | 147.48 | 153.76 | 160.60 | 168.78 | 180.44 | 190.33 |
| w | 16 | 109.96 | 117.91 | 127.89 | 135.33 | 141.84 | 148.05 | 154.38 | 161.30 | 169.58 | 181.37 | 191.40 |
| w | 17 | 109.41 | 117.37 | 127.38 | 134.83 | 141.36 | 147.60 | 153.96 | 160.91 | 169.23 | 181.10 | 191.19 |
| w | 18 | 108.37 | 116.32 | 126.31 | 133.76 | 140.28 | 146.52 | 152.89 | 159.85 | 168.18 | 180.07 | 190.19 |

### 4.3 `beep_test_20m`, Galicien (DAFIS), Stufen, 10–18 J.

Quelle wie 4.2, Tab. 3. Geglättete Dezimalstufen; Werte unter 1 liegen unter dem Eingabeminimum der App. Alterszuordnung wie 4.2 offen.

| Geschl. | Alter (J.) | P5 | P10 | P20 | P30 | P40 | P50 | P60 | P70 | P80 | P90 | P95 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| m | 10 | 0.91 | 1.13 | 1.53 | 1.97 | 2.49 | 3.09 | 3.81 | 4.64 | 5.63 | 6.93 | 7.92 |
| m | 11 | 0.99 | 1.31 | 1.85 | 2.41 | 3.03 | 3.73 | 4.52 | 5.39 | 6.40 | 7.68 | 8.64 |
| m | 12 | 1.17 | 1.60 | 2.29 | 2.95 | 3.64 | 4.37 | 5.16 | 6.00 | 6.94 | 8.12 | 9.00 |
| m | 13 | 1.14 | 1.73 | 2.64 | 3.44 | 4.22 | 5.03 | 5.86 | 6.74 | 7.70 | 8.91 | 9.81 |
| m | 14 | 1.39 | 2.14 | 3.20 | 4.08 | 4.90 | 5.71 | 6.52 | 7.35 | 8.27 | 9.42 | 10.30 |
| m | 15 | 1.51 | 2.40 | 3.69 | 4.71 | 5.63 | 6.51 | 7.38 | 8.27 | 9.25 | 10.51 | 11.48 |
| m | 16 | 2.06 | 3.08 | 4.44 | 5.46 | 6.34 | 7.16 | 7.95 | 8.77 | 9.68 | 10.86 | 11.79 |
| m | 17 | 2.75 | 3.86 | 5.25 | 6.22 | 7.03 | 7.75 | 8.46 | 9.18 | 10.01 | 11.11 | 11.98 |
| m | 18 | 2.92 | 4.18 | 5.84 | 7.03 | 8.01 | 8.90 | 9.78 | 10.70 | 11.77 | 13.22 | 14.39 |
| w | 10 | 0.94 | 1.08 | 1.37 | 1.74 | 2.18 | 2.74 | 3.42 | 4.26 | 5.28 | 6.55 | 7.37 |
| w | 11 | 1.03 | 1.21 | 1.55 | 1.93 | 2.39 | 2.93 | 3.57 | 4.33 | 5.23 | 6.39 | 7.23 |
| w | 12 | 1.19 | 1.44 | 1.85 | 2.24 | 2.65 | 3.12 | 3.65 | 4.25 | 4.98 | 6.01 | 6.86 |
| w | 13 | 1.16 | 1.47 | 1.95 | 2.38 | 2.83 | 3.31 | 3.85 | 4.46 | 5.22 | 6.33 | 7.30 |
| w | 14 | 1.30 | 1.63 | 2.13 | 2.58 | 3.03 | 3.50 | 4.03 | 4.61 | 5.31 | 6.31 | 7.14 |
| w | 15 | 1.38 | 1.76 | 2.31 | 2.78 | 3.23 | 3.70 | 4.19 | 4.75 | 5.42 | 6.39 | 7.21 |
| w | 16 | 1.35 | 1.83 | 2.47 | 2.98 | 3.44 | 3.89 | 4.36 | 4.90 | 5.58 | 6.62 | 7.55 |
| w | 17 | 1.35 | 1.84 | 2.52 | 3.07 | 3.58 | 4.08 | 4.61 | 5.19 | 5.89 | 6.91 | 7.77 |
| w | 18 | 1.07 | 1.54 | 2.26 | 2.92 | 3.58 | 4.27 | 5.00 | 5.76 | 6.61 | 7.67 | 8.46 |

### 4.4 Bedingt (noch nicht anzeigen)

- **`countermovement_jump` (12–15 J., optisch) und `t_test_agility`:** Werte stehen in `C06-sprung-sprint-agilitaet.md` §4.2/§4.4 (Q9); meine getrennte Auslesung derselben Tabelle ergibt dieselben Zahlen (ersetzt keine Zweitlesung). T-Test erst nach Prüfung der Kursmaße.
- **`grip_strength`, Sportschul-Athleten, dominante Hand, kg** (Q9, CC BY 4.0, https://doi.org/10.1371/journal.pone.0237423, Tab. 3) — erst nutzbar, wenn die App die Händigkeit kennt; Athletengruppe, keine Bevölkerungsnorm:

| Geschl. | Alter (J.) | n | P20 | P40 | P50 | P60 | P80 |
|---|---|---|---|---|---|---|---|
| m | 12 | 40 | 22.9 | 25.8 | 29.2 | 30.0 | 33.3 |
| m | 13 | 74 | 25.1 | 29.4 | 30.8 | 33.5 | 40.7 |
| m | 14 | 47 | 26.7 | 29.7 | 30.5 | 33.2 | 40.8 |
| m | 15 | 48 | 30.9 | 37.0 | 40.1 | 44.8 | 51.7 |
| w | 12 | 40 | 22.6 | 25.3 | 26.4 | 27.5 | 30.1 |
| w | 13 | 47 | 26.5 | 28.4 | 29.5 | 30.2 | 36.0 |
| w | 14 | 39 | 27.3 | 31.0 | 32.7 | 33.7 | 36.0 |
| w | 15 | 30 | 29.1 | 32.1 | 32.6 | 34.2 | 37.3 |

- **`grip_strength`, Chile (Q6):** frei lizenziert, je Hand, 6–17,9 J.; wegen lbf und 2 Versuchen nur Fundstelle, bis die Zweitlesung die Umrechnung bestätigt.

## 5. Reliabilität und Messfehler

**Handkraft, dominante Hand, Jamar Plus+, sitzend, Mittel aus 3, Retest nach 1 Tag** (Q12, CC BY, Ergebnistabelle):

| Alter | ICC | SEM | kleinste nachweisbare Differenz |
|---|---|---|---|
| 7–9 J. | 0,95 | 0,74 kg (5,48 %) | 2,05 kg |
| 10–13 J. | 0,98 | 0,78 kg (3,44 %) | 2,16 kg |

Gilt für den Mittelwert aus 3 Versuchen, nicht für den Bestwert der App: nur Orientierung.

**Retest nach 1 Woche, 9–17,9 J.** (Q11, CC BY, Tab. 1): mittlere Differenz T2−T1 ± SD, Jungen / Mädchen. Die SD der Differenz ist **kein SEM**; nicht ohne ausgewiesene eigene Rechnung umwandeln.

| Test | Jungen | Mädchen |
|---|---|---|
| Handkraft (kg) | 0,6 ± 2,0 | 0,4 ± 1,6 |
| Standweitsprung (cm) | 3,5 ± 18,1 | 1,1 ± 15,3 |
| Vertikalsprung (cm) | −0,4 ± 12,9 | −2,1 ± 5,6 |
| 4×10 m (s) | −0,3 ± 1,5 | −0,2 ± 1,8 |
| 20 m (Stufen) | −0,1 ± 0,8 | −0,2 ± 0,7 |

Widerspruch in Q11: laut Abstract wurde der 20-m-Test nur einmal durchgeführt, die Tabelle führt zwei Durchgänge. MoMo (Q1) nennt nur Gesamtwerte für die Batterie (Reliabilität 0,97; Objektivität 0,98–0,99, aus dem Manual zitiert), keinen Messfehler je Test. Für «besser/schlechter» bei Kindern (§19 Regel 7) reicht das bei Sprung und Lauf **nicht**; Wachstum verändert die Werte zusätzlich.

## 6. Lücken, Widersprüche, Vorschlag

**Befunde mit Handlungsbedarf**

1. **Handkraft-Jugendwerte sind grob zugeordnet.** `referencesBase.ts` legt jede Dodds-Stützstelle über ±2 Jahre: 13- und 17-Jährige sehen die Zeile «15». Nach den vorhandenen Basiszeilen steigt der männliche Median von 17 kg (10 J.) auf 29 kg (15 J.), also rund 2,4 kg je Jahr — zwei Jahre Abstand sind damit mehr als die Spanne P50–P75 der Zeile 15 (4 kg). Das Gruppenlabel nennt «±2,5 Jahre», rechtfertigt das in der Pubertät aber nicht. Vorschlag: bei Minderjährigen nur exaktes Stützalter anzeigen oder die Zeilen der Quelle je Jahr aufnehmen (mit C03 abstimmen).
2. **`shuttle_4x10m` hat keine Ablaufbeschreibung** und weicht vom HELENA/DAFIS-Ablauf (Schwämme) ab, obwohl die Zusammenfassung «HELENA-Batterie» sagt. Protokoll festlegen oder den Verweis streichen.
3. **Neue freie Quelle für die Beep-Test-Lücke:** DAFIS (Q2) passt zum App-Protokoll; C01 §6.6 führt die Lücke noch.
4. **Standweitsprung** hat noch keine Jugendreferenz; MoMo schließt das (Einheit m↔cm beachten).
5. **Lesinski Tab. 3:** Drop Jump Jungen 13 J. P50 > P60 (32,4 > 24,7); auch die Bodenkontaktzeit ist stellenweise nicht monoton. Drop Jump nicht übernehmen.
6. **Zuordnungsfalle Handkraft:** DAFIS = Summe, FitBack = Mittel, Q6 = lbf, Q9 = dominant. Jede Zuordnung braucht Hand, Kennzahl und Einheit.

**Widerspruch zwischen Quellen (Standweitsprung, P50 cm, MoMo / DAFIS):** Jungen 6 J. 103,9 / 101,7 · 10 J. 141,7 / 131,7 · 14 J. 175,5 / 171,1 · 17 J. 200,0 / 200,5; Mädchen 102,8 / 93,8 · 137,3 / 124,8 · 149,3 / 145,8 · 152,5 / 147,6. Ursachen offen (Land, Stichprobe, Jahrgang, Altersdefinition) → Gruppe immer benennen, nie mitteln.

**Vorschlag je Test**

| Test | Vorschlag |
|---|---|
| `standing_broad_jump` | MoMo nach Zweitlesung übernehmen; DAFIS optional |
| `beep_test_20m` | DAFIS nach Zweitlesung übernehmen; Q5/Q10 sperren; Tomkinson/FitBack nur Fundstelle |
| `grip_strength` | Dodds-Fenster für Minderjährige neu entscheiden; DAFIS/FitBack nie zuordnen; Q9/Q6 bedingt |
| `shuttle_4x10m` | zuerst Protokoll; bis dahin Eigenvergleich |
| `countermovement_jump`, `t_test_agility` | wie C06 |
| Sprint | Eigenvergleich |
| nicht katalogisierte Batterietests | keine Normen; Aufnahme ist eine Produktentscheidung |

**Lücken:** keine frei lizenzierten Normen gelesen für EUROFIT, ALPHA, HELENA, FITNESSGRAM, DMT und KiGGS selbst (nur Fundstellen; MoMo ist die frei nutzbare deutsche Quelle). Nicht vertieft gesichtet: weitere CC-BY-Kandidaten (Polen 4–7 J., 10.1038/s41598-021-86903-x; Lateinamerika, 10.3390/ijerph16203889; Florenz 14–15 J., 10.3390/healthcare10122486). Keine Anfragen an Rechteinhaber.
