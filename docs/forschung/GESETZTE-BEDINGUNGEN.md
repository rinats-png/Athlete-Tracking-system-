# Gesetzte Bedingungen: Was KYDON annimmt und die Quelle nicht nennt

Stand 23.12.2026, Zweig `cloud/b-referenzen-2`. Grundlage für die einheitliche Regel der Koordination.
Geprüft sind alle 135 Gruppen des Bestands, 753 Einträge. Der Wortlaut der Quelle stammt aus den gespeicherten Lesungen (`angabeQuelle`, Hinweise), teils übersetzt; die Originale sind dafür nicht noch einmal geöffnet worden.
«Vergleiche» zählt die Einträge, also Geschlecht, Alter und Untergruppe einzeln. 68 der 135 Gruppen sind das Wettkampffeld aus OpenPowerlifting: Alter, Geschlecht und Klasse stehen dort je Start, dort ist nichts gesetzt.

## A. Altersgrenze gesetzt, Quelle nennt sie nicht

Seit Commit 34b93e03 ohne Vergleich. **Entschieden am 23.12.2026 (Urteil Wissenschaft 1, Weitergabe durch die Koordination): Gruppe A bleibt gesperrt.** Die Regel «Mittel ± 2 SD» trägt nicht.
`sj2_handball` und `sj2_fussball` gehören nach dem Urteil zu Teil B und vergleichen seit T18:30 wieder.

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
| `row_2000m` | `rudern_regatta` | 10.3390/jfmk11010039 | über 18 Jahre | bis 39 (nur Gruppe ab 19) | 1 | 4 |

Zusammen waren es 21 Vergleiche; Squat Jump (2) und Wingate Erwachsene (1) sind wieder frei. Sechs Tests bleiben ohne ihren einzigen Fremdvergleich.

**Berichtigung `wingate_fussball_erw`:** Die Obergrenze 39 ist nicht von KYDON gesetzt. Zusammenfassung und Schlussfolgerung der Quelle nennen «a single adult age group (22–39 years old)», nur die Tabelle schreibt «≥ 22». Unsere erste Lesung hatte das übersehen. Referenzdatenbank 2 hat die Stellen am Original bestätigt. Der Methodenteil widerspricht: Dort heissen die Altersgruppen «from 11 to 35 years». KYDON folgt Zusammenfassung und Schluss, die dieselbe Zahl nennen. Die Gruppe gehört damit nicht unter A und vergleicht seit T19:00 wieder.

## B. Aus Angaben der Quelle abgeleitet

Fachlich geprüft durch Wissenschaft 1 (`PRUEFUNG-ZUSATZVARIANTEN.md` auf `cloud/s-varianten-pruefung`; KI-Prüfung, keine Fachfreigabe).
Zulässige Ableitungen stehen im Bestand unter `alter.abgeleitet`, weder als gedruckt noch als Annahme. Beim Squat Jump folgt die Grenze nicht zwingend; er trägt den eigenen Vermerk `alter.gesamtspanne`. Welche Einträge das dürfen, hält ein Prüffall fest.

| Test | Gruppe | Quelle | Die Quelle nennt | KYDON hat daraus gelesen | Ergebnis |
|---|---|---|---|---|---|
| `vo2max_ergospirometry` | `vo2_laufband_70` | 10.1371/journal.pone.0064319 | 70+; Stichprobe 20 bis 90 Jahre | 70–90 | bleibt, abgeleitet; Hinweis zur Altersverteilung (2 Vergleiche) |
| `cooper_12min` | `cooper_finnland_anteile` | 10.1007/s10266-022-00717-5 | Jahrgänge 1990 bis 1992, gemessen 2011 | 18–21 | bleibt, abgeleitet (1) |
| `cooper_12min` | `cooper_finnland` | 10.3389/fpubh.2017.00206 | 17,5 bis 24,8 Jahre | ab 18 statt 17,5; bis 24 | bleibt; engere Spanne innerhalb der gedruckten (1) |
| `squat_jump` | `sj2_handball`, `sj2_fussball` | 10.7717/peerj.5937 | 23,5 ± 5,2 Jahre (16–34), alle Sportarten zusammen | 18–34, im Namen «Spanne aller Sportarten» | nur Orientierung, nur Erwachsene (2) |
| `standing_broad_jump` | `sprung_handball` | 10.3390/jfmk11030250 | U11, U13, U15 ohne Stichtag | 9–10, 11–12, 13–14 | **ruht seit T18:00** (6 Vergleiche) |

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
| `squat_jump` | `sj2_handball`, `sj2_fussball` | ob der beste oder der mittlere Versuch zählt | 2 |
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
