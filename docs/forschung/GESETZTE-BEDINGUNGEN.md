# Gesetzte Bedingungen: Was KYDON annimmt und die Quelle nicht nennt

Stand 23.12.2026, Zweig `cloud/b-referenzen-2`. Grundlage für die einheitliche Regel der Koordination.
Geprüft sind alle 135 Gruppen des Bestands, 753 Einträge. Der Wortlaut der Quelle stammt aus den gespeicherten Lesungen (`angabeQuelle`, Hinweise), teils übersetzt; die Originale sind dafür nicht noch einmal geöffnet worden.
«Vergleiche» zählt die Einträge, also Geschlecht, Alter und Untergruppe einzeln. 68 der 135 Gruppen sind das Wettkampffeld aus OpenPowerlifting: Alter, Geschlecht und Klasse stehen dort je Start, dort ist nichts gesetzt.

## A. Altersgrenze gesetzt, Quelle nennt sie nicht

Seit Commit 34b93e03 ohne Vergleich. Die Entscheidung der Koordination steht noch aus; jede Gruppe lässt sich einzeln wieder einschalten.

| Test | Gruppe | Quelle | Die Quelle nennt | KYDON hat gesetzt | Vergleiche | Danach am Test noch |
|---|---|---|---|---|---|---|
| `run_1_5_mile` | `lauf24_singapur` | 10.3389/fpubh.2023.1076065 | beim Lauf im Mittel 20,7 Jahre, SD 1,8 | 18–24 | 1 | keiner |
| `fv_profile_ergometer` | `fv_ergometer_fussball` | 10.3389/fpsyg.2021.729247 | 22,6 ± 3,9 Jahre | 18–35 | 1 | keiner |
| `fv_profile_ergometer` | `fv_ergometer_marathon` | 10.3389/fphys.2018.01563 | 40,0 ± 8,9 Jahre | 22–58 | 1 | keiner |
| `bronco_shuttle_1200m` | `bronco_super_rugby` | 10.1519/jsc.0000000000005381 | Mittel je Position 22 bis 25 Jahre, SD rund 4 | 18–35 | 7 | keiner |
| `weighted_pull_up_1rm` | `klimmzug1rm_polizei` | 10.1186/s13102-022-00502-5 | kein Alter genannt | 21–50 | 2 | keiner |
| `lactate_step_test` | `laktat_dmax_kader` | 10.1007/s00421-022-05084-1 | 15,8 ± 1,4 und 15,2 ± 1,1 Jahre, unter 19 | ab 13 | 2 | keiner |
| `lactate_step_test` | `laktat4_fussball` | 10.3389/fphys.2019.00886 | über 18,0 Jahre, 24,7 ± 4,4 | bis 35 | 1 | keiner |
| `multiple_jump_test` | `sprung105_drei_durchgaenge` | 10.3390/sports14110482 | ab 18 Jahren, im Mittel 37 Jahre, SD 8 bis 11 | bis 60 | 2 | keiner |
| `wingate_30s` | `wingate_fussball_erw` | 10.3389/fphys.2018.01619 | ≥ 22 Jahre | bis 39 | 1 | 9 |
| `row_2000m` | `rudern_regatta` | 10.3390/jfmk11010039 | über 18 Jahre | bis 39 (nur Gruppe ab 19) | 1 | 4 |
| `squat_jump` | `sj2_handball` | 10.7717/peerj.5937 | 23,5 ± 5,2 Jahre (16–34), alle Sportarten zusammen | 16–34 auf diese Sportart übertragen | 1 | keiner |
| `squat_jump` | `sj2_fussball` | 10.7717/peerj.5937 | 23,5 ± 5,2 Jahre (16–34), alle Sportarten zusammen | 16–34 auf diese Sportart übertragen | 1 | keiner |

Zusammen 21 Vergleiche. Sieben Tests verlieren damit ihren einzigen Fremdvergleich; nutzbar sind 21 statt 28 Tests. Wird nur der 2,4-km-Lauf zurückgezogen, bleiben 27.

### Regelvorschlag der Koordination, je Gruppe geprüft

Vorgeschlagen ist die Rückkehr nur für Erwachsene, nur als Orientierung, und nur wenn die Quelle Mittel und Streuung des Alters nennt und unsere Grenzen innerhalb von Mittel ± 2 SD liegen. Wissenschaft 1 entscheidet, noch gilt nichts davon.

| Gruppe | Alter in der Quelle | Mittel ± 2 SD | Unsere Grenzen | Erfüllt |
|---|---|---|---|---|
| `lauf24_singapur` | 20,7 ± 1,8 | 17,1–24,3 | 18–24 | **ja** |
| `fv_ergometer_marathon` | 40,0 ± 8,9 | 22,2–57,8 | 22–58 | nein, knapp; mit 23–57 ja |
| `fv_ergometer_fussball` | 22,6 ± 3,9 | 14,8–30,4 | 18–35 | nein; mit 18–30 ja |
| `bronco_super_rugby` | je Position 22,2 bis 25,3, SD 3,0 bis 5,7 | je Position verschieden | 18–35 | nein; die Grenze müsste je Position stehen |
| `laktat4_fussball` | über 18,0; 24,7 ± 4,4 | 15,9–33,5 | bis 35 | nein; mit 18–33 ja |
| `sprung105_drei_durchgaenge`, Männer | ab 18; 37,2 ± 10,5 | 16,2–58,2 | 18–60 | nein; mit 18–58 ja |
| `sprung105_drei_durchgaenge`, Frauen | ab 18; 36,8 ± 8,3 | 20,2–53,4 | 18–60 | nein; mit 21–53 ja |
| `rudern_regatta`, Männer ab 19 | über 18; 21,5 ± 5,0 | 11,5–31,5 | 19–39 | nein; mit 19–31 ja |
| `sj2_fussball`, `sj2_handball` | 23,5 ± 5,2 (16–34), nicht je Sportart | 13,1–33,9 | 16–34 | nein; Jugendliche dabei, Alter der Sportart unbekannt |
| `klimmzug1rm_polizei` | kein Alter | – | 21–50 | nein |
| `laktat_dmax_kader` | 15,8 ± 1,4 und 15,2 ± 1,1 | 13,0–18,6 und 13,0–17,4 | ab 13 | nein, Jugendliche |
| `wingate_fussball_erw` | «22–39 years old» | – | 22–39 | **Regel nicht nötig, siehe unten** |
| FMS Frauen, Iran (10.1038/s41598-024-64518-2) | 22,2 ± 3,4 | 15,5–29,0 | ab 18, offen | nein; mit 18–28 ja |
| FMS Frauen, Polen (10.3390/ijerph18168872) | 21,7 ± 1,6 | 18,6–24,9 | ab 18, offen | nein; mit 19–24 ja |

Engere Grenzen sind hier nur ausgerechnet, nicht eingebaut. Die FMS-Werte für Frauen sind seit cfd6e5bc entfernt und zählen nicht zu den 21 Vergleichen.

**Berichtigung `wingate_fussball_erw`:** Die Obergrenze 39 ist nicht von KYDON gesetzt. Zusammenfassung und Schlussfolgerung der Quelle nennen «a single adult age group (22–39 years old)», nur die Tabelle schreibt «≥ 22». Unsere erste Lesung hatte das übersehen. Die Gruppe gehört damit nicht unter A. Sie bleibt gesperrt, bis jemand anderes die Stelle gegengelesen hat.

## B. Aus Angaben der Quelle abgeleitet, noch sichtbar

| Test | Gruppe | Quelle | Die Quelle nennt | KYDON hat daraus gelesen | Vergleiche, die wegfielen |
|---|---|---|---|---|---|
| `standing_broad_jump` | `sprung_handball` | 10.3390/jfmk11030250 | U11, U13, U15; Titel: 9 bis 15 Jahre | U11, U13, U15 als 9–10, 11–12, 13–14 | 6 |
| `vo2max_ergospirometry` | `vo2_laufband` | 10.1371/journal.pone.0064319 | 70+; Stichprobe 20 bis 90 Jahre | Gruppe 70+ endet bei 90 | 2 |
| `cooper_12min` | `cooper_finnland_anteile` | 10.1007/s10266-022-00717-5 | Jahrgänge 1990 bis 1992, im Mittel 19,6 Jahre, gemessen 2011 | 18–21 | 1 |
| `cooper_12min` | `cooper_finnland` | 10.3389/fpubh.2017.00206 | 17,5 bis 24,8 Jahre | ab 18 statt 17,5; bis 24 | 1 |

## C. Alter gesetzt, aber schon aus anderem Grund ohne Vergleich

| Test | Gruppe | Die Quelle nennt | KYDON hat gesetzt | Ohne Vergleich wegen |
|---|---|---|---|---|
| `yo_yo_ir1` | `yyir1_*` | ab 16 Jahren | bis 39 | Stichprobe |
| `grace`, `fran` | `crossfit_selbst` | ab 35 Jahren | bis 59 (nur Gruppen ab 35) | Selbstauskunft, Stichprobe |
| `farmers_carry` | `carry_feuerwehr` | über 18 Jahre | bis 40 | Ablauf |
| `multiple_jump_test` | `sprung105_freizeit` | ab 18 Jahren | bis 60 | Ablauf |
| `special_wrestling_fitness_test` | `ringen_rs` | nur Gruppenmittel 20 bis 23 | 18–29 | Ablauf |
| `special_judo_fitness_test` | `judo_meta_maenner` | Junioren bis 21, Senioren über 21 | ab 18 bei den Junioren | Stichprobe |
| `standing_broad_jump` | `sprung_momo` | 4,5 Jahre, 5,5 Jahre … | halbe Jahre als vollendete Jahre | Stichprobe |
| `beep_test_20m` | `beep_galicien` | 10 Jahre, 11 Jahre … | als vollendete Jahre gelesen | Stichprobe |
| `countermovement_jump` | `cmj_valencia` | Alter je Person in der Datei; niemand ist 18 | 18–24 | Datenzweifel |
| `squat_jump` | `sj4_valencia` | Alter je Person in der Datei; niemand ist 18 | 18–24 | Datenzweifel |

## D. Ablauf oder Ort: Die Quelle schweigt, der Vergleich ist sichtbar

Entscheidung der Koordination vom 23.12.2026: Die Vergleiche bleiben, nur als Orientierung. Am Vergleich steht sichtbar, was die Quelle nicht nennt und dass KYDON den gleichen Ablauf annimmt (`src/domain/protocolDeviation.ts`).

| Test | Gruppe | Nicht genannt | Vergleiche |
|---|---|---|---|
| `cooper_12min` | `cooper_finnland` | Ablauf und Ort des Laufs kaum beschrieben | 1 |
| `cooper_12min` | `cooper_finnland_anteile` | Ablauf und Ort des Laufs kaum beschrieben | 1 |
| `vertical_jump_reach` | `reichhoehe_norwegen` | Zahl der Versuche, Wertung, Armschwung | 8 |
| `seated_med_ball_throw` | `medball_basketball` | Beinstellung, Messpunkt | 3 |
| `standing_broad_jump` | `sprung_fussball` | Messpunkt der Landung | 5 |
| `shuttle_5x5m` | `shuttle55_quebec` | Art der Zeitnahme, Start | 14 |
| `shuttle_5_10_5` | `shuttle5105_volleyball` | Höhe, Ort und Auslösung der Lichtschranke | 1 |
| `row_2000m` | `rudern_ungarn` | Dämpfer, Zahl der Versuche | 3 |
| `row_2000m` | `rudern_regatta` | Dämpfer, Vorermüdung | 1 |
| `wingate_30s` | `wingate_fussball_jung` | Start, Sitzhaltung | 9 |
| `inverted_row_max_reps` | `klimmzugband_usa` | Tempo, Abbruchregel | 4 |
| `bench_press_1rm` | `bjj_bank` | ob die Stange die Brust berührt und die Arme gestreckt sind; in der App Pflicht | 1 |
| `taaa_test` | `taaa_taekwondo` | ob ein Tritt beim Schlusssignal zählt | 1 |

Zusammen 52 Vergleiche.

Umgekehrt nennt die Quelle etwas, das die App nicht abfragt: Kegel mit der Hand berührt (`t_test_agility`), Bremsart des Rads (`wingate_30s`), 400-m-Bahn (`cooper_12min`, Südkorea), Ausbelastung (`vo2max_ergospirometry`), zweite Hand und hydraulisches Gerät (`grip_strength`, Tomkinson).
Das steht jeweils im Hinweis am Vergleich, sperrt ihn aber nicht.

## E. Leistungsniveau: Zuordnung von KYDON

Die Stufen der App («Wettkampf», «Elite» …) nennt keine Quelle. KYDON ordnet ihre Beschreibung einer oder mehreren Stufen zu. Auch diese Vergleiche bleiben nur als Orientierung, mit einem sichtbaren Satz zur Zuordnung.

| Test | Gruppe | Die Quelle nennt | Stufen in der App | Vergleiche |
|---|---|---|---|---|
| `countermovement_jump` | `cmj_optisch` | Eliteschulen des Sports, mindestens 10 h Training pro Woche | competitive, elite | 6 |
| `standing_broad_jump` | `sprung_handball` | Vereine und regionale Zentren, mindestens 2 Jahre und 6 h Training pro Woche | trained, advanced, competitive | 6 |
| `row_2000m` | `rudern_ungarn` | Lizenzierte Ruderer aus sieben Vereinen, laut Quelle typisch und nicht herausragend | competitive | 3 |
| `row_2000m` | `rudern_regatta` | Nationale Elite aus zehn Ländern, internationale Regatta | elite | 1 |
| `seated_med_ball_throw` | `medball_basketball` | Regionalauswahlen U14 und U16 | competitive, elite | 3 |
| `standing_broad_jump` | `sprung_fussball` | Akademie eines Profivereins | competitive, elite | 5 |
| `t_test_agility` | `ttest_taekwondo` | regional, mindestens drei Jahre Training, Rot- und Schwarzgurt | advanced, competitive | 1 |
| `standing_broad_jump` | `bjj_sprung` | Wettkämpfer, international, national oder lokale Meisterklasse, Blau- bis Schwarzgurt | competitive, elite | 1 |
| `bench_press_1rm` | `bjj_bank` | Wettkämpfer, international, national oder lokale Meisterklasse, Blau- bis Schwarzgurt | competitive, elite | 1 |
| `taaa_test` | `taaa_taekwondo` | mindestens drei Jahre Training, Rot- und Schwarzgurt | advanced, competitive | 1 |

Zusammen 28 Vergleiche.

## F. Geschlecht

In den gespeicherten Lesungen ist an keiner Stelle ein Geschlecht als gesetzt vermerkt. Eine Gruppe ist gemischt und gilt für beide Geschlechter, wie in der Quelle: `plank_band` (`plank_hold`).

## Grenze dieser Liste

Sie findet, was bei der Lesung als gesetzt oder nicht genannt vermerkt wurde. Eine Annahme, die niemand vermerkt hat, findet sie nicht. Dafür müssten die Originale gezielt noch einmal gelesen werden.
