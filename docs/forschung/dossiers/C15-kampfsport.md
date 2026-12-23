# C15 – Kampfsport und Judo

Stand 22.12.2026. **KI-Erstlesung; nichts ist freigegeben.** Kein App-Code geändert. «voll» = Text samt benötigter Tabellen gelesen,
«teilweise» = nur die genannten Abschnitte, «nur Abstract», «nicht gelesen». Zahlenreihen stehen hier nur aus Quellen mit freier Lizenz.
Recherche über PubMed, Europe PMC, Crossref und medRxiv (englische und spanische Treffer); keine Sportverbände durchsucht.

## 0. Kurzbefund (nach Dringlichkeit)

| Nr. | Befund | Vorschlag |
|---|---|---|
| K1 | **UFT:** App misst 120 s Uchi-komi am Stück an einem Partner. Die Sekundärbeschreibung des Originals (F8) nennt einen intermittierenden Test (243 s, 6 Abschnitte à 20 s, Judogi-Halten dazwischen, zwei Uke). | Umbenennen in eigenes Protokoll **oder** Original als neue Protokollversion; vorher F9 lesen |
| K2 | **JJAPT:** App misst 180 s am Stück «Aufnahme aus der Wächterposition». Original (F10, F12): 4 bzw. 5 Serien à 1 min mit 45 s Pause, Anheben aus der Butterfly-Guard. | wie K1 |
| K3 | **SWFT:** App hat die Zeitstruktur der Dummy-Variante (3×30 s, 20 s Pause), aber **einen Partner**. Das passt zu keiner der zwei publizierten Fassungen (§3.2). | Fremdvergleich bleibt gesperrt; Protokollentscheidung nötig |
| K4 | **Quellenzahlen ohne benannte Quelle im Durchführungstext** (`src/data/testProcedureLibrary.ts`: `peak_punch_force` Z. 307, `powerkube_punch_power` Z. 323, `ksat_karate` Z. 354, `pencak_silat_agility` Z. 472; dazu Z. 1121 bei C03). Die Pencak-Zahl führt `references.ts` selbst als «nicht zuordenbar». Widerspricht Regel 6. | Zahlen aus den Texten entfernen (alle Sprachen) |
| K5 | `testBatteries.ts`, `judo_performance_check`: «Die fünf Grössen, für die es im Judo publizierte Referenzen gibt.» Hinterlegt ist für Judo nur SJFT (und allgemeine Griffkraft); für Griffhaltezeit, Klimmzüge und Cooper nicht. | Satz streichen |
| K6 | `sportProfiles.ts`, Judo: `grip_hang_time` (Hang an der Stange, Arme gestreckt) steht als «Judogi-Grip-Tests»; die Judogi-Tests sind nur optional. Die Texte «einzige … Kohortenwerte» (`gi_grip_hang`) und «Kohortenwerte aus neun Studien» (BJJ) sind nach der Rücknahme der Werte veraltet. | Zuordnung und Texte berichtigen |
| K7 | `gi_grip_hang` und `judogi_chin_up_hold` beschreiben denselben Test (isometrisches Halten am Judogi, Kinn über den Händen). | Als einen Test führen, vorhandene Ergebnisse beider Kennungen behalten |
| K8 | SJFT-Altersgrenze: F1 schreibt «junior (≤21 years old)», «senior (>21)»; die App ordnet 18–20 als Junior, ab 21 als Senior zu (IJF-Junioren sind U21 – der Wortlaut der Quelle passt dazu nicht sauber). | Zweitlesung entscheidet über 21-Jährige |

**Agostinho 2018 (PMID 29740559):** enthält SJFT sowie dynamischen und isometrischen Judogi-Klimmzug, **keinen Sprungtest**.
In der App ist sie **keinem Sprungtest** zugeordnet (Suche nach PMID, PMC-Nummer und Autorennamen): `sources.generated.ts` und
`referencesExtended.ts` führen sie nur bei `special_judo_fitness_test` und den Judogi-Tests, als zurückgehalten (NC). Kleine Mängel:
`EXTENDED_WITHHELD` hat keinen Eintrag für die Judogi-Tests, und die Lücken-Einträge in `references.ts` (SJFT Kadetten/Juniorinnen,
Judogi-Klimmzug, SWFT) haben keine `testSlugs`, erscheinen also nicht am Test.

**SJFT-Uhr und Partner:** passen zum Original (§3.1).

## 1. Tests im Bereich

| Test (Kennung) | App-Protokoll (Kurzform) | Kennzahl | Vergleich heute |
|---|---|---|---|
| `special_judo_fitness_test` | 15/30/30 s, je 10 s Pause (Uhr 95 s); Ippon-seoi-nage an zwei Partnern, 6 m auseinander | `sjft_index`, `totalThrows` | Männer Junior/Senior (F1, Stufen); Frauen und Kadetten zurückgehalten |
| `special_wrestling_fitness_test` | 3×30 s, je 20 s Pause (130 s); ein Partner gleicher Gewichtsklasse | `swft_index` | hinterlegt (F3), gesperrt |
| `judogi_chin_up_reps` | aus dem Hang bis Kinn über die Hände, am Judogi | Wiederholungen | keiner (NC) |
| `judogi_chin_up_hold`, `gi_grip_hang` | Beugehang an zwei Revers, Kinn über den Händen, Füsse frei | Haltezeit | keiner (NC / zurückgezogen) |
| `uchi_komi_fitness_test` | 120 s Eingänge ohne Wurf, ein Partner | Wiederholungen | keiner |
| `jjapt` | 180 s Aufnahmen aus der Guard, HF danach | Wiederholungen | keiner |
| `ksat_karate` | «gemäss festem KSAT-Audio» (Ablauf nicht angegeben) | Zeit bis Abbruch | keiner |
| `taikt_kick_test` | «gemäss TAIKT-Intervallfolge» (nicht angegeben) | Tritte | keiner |
| `taaa_test` | 6×20 s, 10 s Pause, 4-m-Pendel mit Kicks (Sequenz nicht angegeben) | Punkte (Rechnung nicht angegeben) | keiner |
| `pencak_silat_agility` | «vorgegebener Parcours» (nicht beschrieben) | Zeit | keiner |
| `grappling_circuit_5min`, `fatigue_circuit_4x30s`, `combat_rounds`, `repeated_throws_30s`, `punch_test_60s/180s`, `kick_test_60s` | eigene Verfahren der App | Zählwerte | keiner; nur Eigenvergleich |
| `peak_punch_force`, `powerkube_punch_power` | Kraftmessgerät | N bzw. W/kg | keiner (geräteabhängig) |

Nicht recherchiert: eigene Verfahren, Schlagkraft, `rope_climb`. `grip_strength` → C03/C05. Frühere Kampfsportwerte zu VO2max,
Sprint und Griff stehen in `referencesWithdrawn.ts`; sie wurden hier nicht neu geprüft.

## 2. Fundstellen

| ID | Zitat | DOI / PMID | Lizenz (nachgeschlagen) | Population, n | Kennzahl, Verfahren | Stelle | gelesen |
|---|---|---|---|---|---|---|---|
| F1 | Sterkowicz-Przybycień, Fukuda, Franchini 2019, Sports 7:194 | [10.3390/sports7080194](https://doi.org/10.3390/sports7080194) / 31426342 (PMC6723689) | CC BY 4.0 | männliche Judoka, international; 515 Senioren, 209 Junioren (37 Studien, 51 Stichproben) | SJFT: Würfe, HF, HF nach 1 min, Index | Tab. 3 | voll |
| F2 | Agostinho, Junior, Stankovic, Escobar-Molina, Franchini 2018, J Exerc Rehabil 14:244 | [10.12965/jer.1836020.010](https://doi.org/10.12965/jer.1836020.010) / 29740559 (PMC5931161) | **CC BY-NC** (PMC: 4.0; Crossref: 3.0) → nur Fundstelle | Kadetten und Junioren beider Geschlechter, Nationalkader BRA/SRB/ESP, 266 Athleten | SJFT; Judogi-Klimmzug dynamisch (Wdh.) und isometrisch (s), auch mal Körpermasse | Tab. 1–2 (Mittelwerte), 3–6 (SJFT-Klassen), 7–10 (Klimmzug-Klassen) | voll |
| F3 | Marković et al. 2022, J Hum Kinet 83:267 | [10.2478/hukin-2022-0069](https://doi.org/10.2478/hukin-2022-0069) / 36157957 (PMC9465761) | CC BY 4.0 | erwachsene Ringer, Serbien, 61 Personen, Geschlecht nicht genannt (Nationalkader, 1. und 2. Liga) | SWFT: 3×30 s, 20 s Pause, Suplex auf Dummy (22/27/32 kg nach Körpermasse) | Tab. 4 | voll |
| F4 | Martínez-Abellán, Rabadán Iniesta 2016, Sport TK 5(1):27 (spanisch) | [10.6018/249081](https://doi.org/10.6018/249081) | **ungeklärt** (© Universidad de Murcia; keine Lizenz in Crossref oder auf der Seite gefunden) → nur Fundstelle | Spanien, 62 Junioren/Kadetten im Ringen, 15–20 J. | SWFT als SJFT-Anpassung: 15/30/30 s, 10 s Pause, zwei Helfer 6 m, «brazo al vuelo» | Tab. 1–4 | teilweise (Methode, Ergebnisse) |
| F5 | Herrera-Valenzuela et al. 2023, IJERPH 20:2570 | [10.3390/ijerph20032570](https://doi.org/10.3390/ijerph20032570) (PMC9915859) | CC BY 4.0 | Chile, Nationalteam, 13 Jugendliche (6 m, 7 w), Freistil | SWFT mit zwei Partnern 6 m, 15/30/30 s, 10 s Pause, Schulterwurf (fireman's carry) | Methode | teilweise (Methode) |
| F6 | Francino et al. 2022, IJERPH 19:9325 | [10.3390/ijerph19159325](https://doi.org/10.3390/ijerph19159325) / 35954682 (PMC9368167) | CC BY 4.0 | Chile, international, 13 (7 w), um 20 J. | wie F5; Wurftechnik je nach Ringstil | Methode, Statistik | teilweise |
| F7 | Razazan et al. 2025, J Int Soc Sports Nutr 22:2564238 | [10.1080/15502783.2025.2564238](https://doi.org/10.1080/15502783.2025.2564238) (PMC12456047) | CC BY-NC 4.0 → nur Fundstelle | Ringer | Dummy-Variante wie F3 | Methode | teilweise |
| F8 | Eken et al. 2022, Front Psychol 13:1059727 | [10.3389/fpsyg.2022.1059727](https://doi.org/10.3389/fpsyg.2022.1059727) (PMC9714342) | CC BY 4.0 | Türkei, 10 Judoka (w), um 18 J. | Beschreibung des UFT (nach Almansba) | Methode | teilweise (Methode) |
| F9 | Almansba et al. 2007, Science & Sports 22 (französisch, Original UFT) | [10.1016/j.scispo.2007.06.006](https://doi.org/10.1016/j.scispo.2007.06.006) | nur Verlags-TDM | – | UFT | – | nicht gelesen |
| F10 | Villar et al. 2018, J Strength Cond Res 32:432 | [10.1519/jsc.0000000000001536](https://doi.org/10.1519/jsc.0000000000001536) / 27379962 | keine freie Lizenz | 9 männliche Elite-BJJ | JJAPT: 5×1 min, 45 s Pause, Butterfly-Lifts | Abstract | nur Abstract |
| F11 | da Silva Junior et al. 2022, J Strength Cond Res 36:174 | [10.1519/jsc.0000000000003429](https://doi.org/10.1519/jsc.0000000000003429) / 31800472 | keine freie Lizenz | 60 BJJ-Athleten | JJAPT-Reliabilität | Abstract | nur Abstract |
| F12 | Soares et al. 2026, medRxiv (**Preprint, nicht begutachtet**) | [10.64898/2026.06.24.26356347](https://doi.org/10.64898/2026.06.24.26356347) | CC BY 4.0 | Brasilien, 23 Amateur-BJJ | JJAPT 4 und 5 Serien à 1 min, 45 s Pause | Methode, Tab. 1 | voll (Text; Tabellenwerte nicht ausgewertet) |
| F13 | de Almeida-Neto et al. 2026, Medicine 105(2):e44255 | [10.1097/md.0000000000044255](https://doi.org/10.1097/md.0000000000044255) (PMC12794994) | CC BY 4.0 | Brasilien, 150 männliche Grappler (94 Junioren, 56 Erwachsene) | SJFT und Juji-gatame-Variante, Test-Retest | Tab. 2 | teilweise |
| F14 | Tayech et al. 2022, Biol Sport (TAIKT, Kopfhöhe) | [10.5114/biolsport.2022.109459](https://doi.org/10.5114/biolsport.2022.109459) (PMC9536368) | CC BY-SA | Taekwondo | 6×5 s Tritte, 10 s aktive Pause | Methode | teilweise |
| F15 | Chaabene et al. 2015, Asian J Sports Med (KSAT) | [10.5812/asjsm.23807](https://doi.org/10.5812/asjsm.23807) (PMC4594135) | CC BY-NC → nur Fundstelle | Karate | KSAT am Sack, Pausen werden kürzer | Einleitung | teilweise |
| F16 | Branco et al. 2017, Sport Sci Health (Klassifikationstabellen Judogi-Klimmzug) | [10.1007/s11332-016-0331-8](https://doi.org/10.1007/s11332-016-0331-8) | nur Verlags-TDM | Judo | Judogi-Klimmzug | – | nicht gelesen |
| F17 | Sterkowicz-Przybycień, Fukuda 2014, J Strength Cond Res (SJFT Frauen) | [10.1519/jsc.0000000000000561](https://doi.org/10.1519/jsc.0000000000000561) / 24910957 | keine freie Lizenz | Judoka (w) | SJFT | – | nicht gelesen |

Keine Retraktion oder Korrektur in Crossref zu F1–F3 und Kaminsky 2015 (abgefragt am 22.12.2026); übrige nicht einzeln geprüft
ausser auf ein `updated-by`-Feld bei F4, F9–F12 (keines).

## 3. Protokollabgleich

### 3.1 SJFT – **passt**

| Merkmal | App | F1 / F2 |
|---|---|---|
| Abschnitte | 15 + 30 + 30 s, je 10 s Pause; Uhr 95 s | gleich (Protokoll nach Sterkowicz 1995) |
| Partner | zwei, 6 m auseinander (B in der Mitte, je 3 m) | gleich |
| Technik | Ippon-seoi-nage | gleich |
| Puls | direkt und nach 1 min; Index = Summe / Würfe | gleich |
| Partnerwahl | «ähnlicher Grösse» | ähnliche Grösse **und Körpermasse** → Text ergänzen |

F13 nennt im Methodenteil «without intervals» und widerspricht damit der eigenen Einleitung; nicht als Protokollbeleg verwenden.

### 3.2 SWFT – **weicht ab**

Zwei verschiedene Tests tragen denselben Namen:

| Merkmal | Fassung A (F3, F7) | Fassung B (F4, F5, F6) | App |
|---|---|---|---|
| Serien / Pause | 3×30 s / 20 s | 15+30+30 s / 10 s | wie A |
| Wurfziel | **ein Dummy**, Gewicht nach Körpermasse | **zwei Partner**, 6 m | **ein Partner** |
| Technik | Suplex | Schulter-/Armwurf je Studie und Stil | «gleiche Wurftechnik» |
| Freie Normen | ja (nur erwachsene Männer, Serbien) | keine gefunden | – |

Die Angabe «ein Partner … wie in der Quelle ein Wurfziel» (Commit vom 22.12.) setzt Dummy und Partner gleich; F3 verwendet
ausdrücklich die Puppe mit festgelegtem Gewicht. Ein lebender Partner ist schwerer und verhält sich anders.

Wege: (a) Material auf gewichtsangepasste Puppe umstellen (= Fassung A, neue Protokollversion; F3 wird nach Zweitlesung nutzbar,
Altersgrenzen sind in der Quelle nicht genannt), (b) auf Fassung B umstellen (ohne Fremdvergleich), (c) belassen und nur Eigenvergleich.

### 3.3 Judogi-Tests

| Test | Abgleich mit F2 (Protokoll nach Franchini 2011) |
|---|---|
| `judogi_chin_up_reps` | passt im Kern (volle Streckung, Kinn über die Hände, bis Abbruch). F2 verlangt zusätzlich gestreckte Knie, kein Anheben der Knie und kein Beugen des Rumpfs – fehlt im App-Text |
| `judogi_chin_up_hold` | passt (Beugehang, Kinn über den Händen, Ende beim Strecken) |
| `gi_grip_hang` | wie `judogi_chin_up_hold` (K7) |
| relative Werte | F2 gibt zusätzlich Leistung × Körpermasse an; die App verlangt kein Körpergewicht |

### 3.4 Übrige publizierte Verfahren

| Test | Urteil | Begründung |
|---|---|---|
| `uchi_komi_fitness_test` | **weicht ab** | F8: 243 s Gesamtdauer, 6 Abschnitte à 20 s Uchi-komi, davor je ein isometrischer Judogi-Halt (6–18 s), Pausen 4–12 s, zwei Uke 4 m auseinander, zwei Techniken, Kennzahl Gesamtzahl und zwei beste Abschnitte. Sekundärquelle; Original nicht gelesen |
| `jjapt` | **weicht ab** | F10/F12: 1-min-Serien mit 45 s Pause, Partner kniet passiv, Butterfly-Lift; App: 180 s durchgehend |
| `taikt_kick_test` | unklar (Text unvollständig) | F14: 6×5 s mit 10 s aktiver Pause – die App nennt die Folge nicht |
| `ksat_karate` | unklar (Text unvollständig) | Ablauf und Audiodatei fehlen |
| `taaa_test`, `pencak_silat_agility` | unklar | Original nicht ermittelt; Ablauf in der App nicht ausführbar beschrieben |

Der Kopfkommentar in `src/data/testCatalogDocument.ts` («wo ein Verfahren publiziert ist (SWFT, UFT, JJAPT), steht in der Anleitung das
Originalprotokoll») trifft für alle drei nicht zu (K1–K3).

## 4. Übernahmefähige Werte (freie Lizenz **und** passendes Protokoll) – wartet auf Zweitlesung

Nur SJFT. Quelle: F1, Tab. 3, CC BY 4.0, Sterkowicz-Przybycień, Fukuda, Franchini (2019). Männliche Judoka.
Die Werte sind bereits als `sjft-meta-*` hinterlegt; diese Lesung findet sie deckungsgleich, eine Neuübernahme ist nicht nötig.

| Klasse | Würfe Junior | Würfe Senior | Index Junior | Index Senior | Fundstelle |
|---|---|---|---|---|---|
| Excellent | ≥ 29 | ≥ 30 | ≤ 11.04 | ≤ 10.47 | Tab. 3, Zeile Excellent |
| Good | 27–28 | 28–29 | 11.05–12.23 | 10.48–11.68 | Tab. 3, Zeile Good |
| Regular | 23–26 | 24–27 | 12.24–14.73 | 11.69–14.22 | Tab. 3, Zeile Regular |
| Poor | 21–22 | 22–23 | 14.74–15.92 | 14.23–15.43 | Tab. 3, Zeile Poor |
| Very poor | ≤ 20 | ≤ 21 | ≥ 15.93 | ≥ 15.44 | Tab. 3, Zeile Very poor |

Index in Schlägen je Minute je Wurf. Tab. 3 enthält auch HF-Klassen; die App bewertet die Herzfrequenz nicht einzeln.
F2 gehört zu den in F1 gepoolten Arbeiten (männliche Junioren) – nicht zusätzlich als unabhängigen Beleg zählen.

SWFT: keine Werte, solange K3 offen ist. Judogi, UFT, JJAPT, Karate, Taekwondo, Silat: keine.

## 5. Reliabilität, Messfehler, kleinste relevante Veränderung

| Test | Angabe | Fundstelle | Einschränkung |
|---|---|---|---|
| SJFT-Index | Test-Retest (7 Tage) ICC 0.972 (95 %-KI 0.962–0.980) | F13, Tab. 2 | Protokollangabe widersprüchlich (§3.1); Kinder mit im Kollektiv |
| SJFT-Index | Cronbachs α 0.807, Fehler 4.5 % (dort zitiert nach Štefanovský 2021, [10.2478/afepuc-2021-0009](https://doi.org/10.2478/afepuc-2021-0009)) | F13, Einleitung | Original CC BY-NC-ND, nicht gelesen |
| SJFT, Judogi-Klimmzüge | ICC, typischer Fehler, Übereinstimmungsgrenzen | F2, Methode (dort zitiert) | NC → nur Fundstelle |
| SWFT Fassung A | ICC 0.779–0.977, α 0.721–0.958 | F3, Einleitung | für die Kennwerte der Testreihe insgesamt, nicht je Index; dort zitiert |
| SWFT Fassung B | ICC: Würfe 0.870, Index 0.867, HF Ende 0.751, HF 1 min 0.703 | F6, Abschnitt 2.4 | dort zitiert |
| SWFT Fassung B | typischer Fehler: Index 0.73; HF Ende 5.27, HF 1 min 9.67, HF-Summe 11.81 Schläge/min; Würfe 1.34 | F6, Abschnitt 2.5 | n = 13, international |
| JJAPT | ICC 0.74–0.82 | F12, Abstract/Tab. 1 | Preprint; 1-min-Serien, gilt nicht für das App-Protokoll |

Keine kleinste relevante Veränderung für SJFT oder SWFT aus freier Quelle gefunden. Die App schätzt den Messfehler aus der eigenen
Messreihe (`src/domain/change.ts`); daran ist nichts zu ändern, Literaturwerte dienen nur der Einordnung.

## 6. Lücken, Widersprüche, Vorschlag

| Test | Vorschlag |
|---|---|
| SJFT Männer | **übernehmen** wie hinterlegt; Altersgrenze klären (K8) |
| SJFT Frauen, Kadetten | **nur Fundstelle** (F2, F17); Nutzungsanfrage F2 als Entwurf in [../anfragen.md](../anfragen.md) |
| SWFT | **sperren** bis Protokollentscheidung (K3) |
| Judogi-Klimmzug | **nur Fundstelle** (F2, F16); Anfrage wie oben; Testdoppel auflösen (K7) |
| UFT, JJAPT | **Eigenvergleich**; Namen oder Protokoll berichtigen (K1, K2) |
| KSAT, TAIKT, TAAA, Silat-Agility | **Eigenvergleich**; Anleitung vervollständigen oder Test als nicht standardisiert kennzeichnen; Zahlen aus den Texten (K4) |
| eigene Verfahren der App | **Eigenvergleich** |

Offen: F9, F16, F17 und die SWFT-Originale von Marković (2017, 2021) nicht gelesen; Franchini 2009 (SJFT-Klassifikationstabelle,
Arch Budo) weder gelesen noch Lizenz geklärt; Frauen im Ringen und Ringen unter 18 ohne freie Norm; zu Boxen, Kickboxen, MMA und
Sambo keine eigene Recherche. `docs/offen.md` führt «Quellenstufen als Text» bei SJFT, SWFT und Judogi-Halten noch als offen – im
heutigen `testProcedureLibrary.ts` stehen dort keine Stufen mehr (Punkt kann nach Prüfung geschlossen werden).
