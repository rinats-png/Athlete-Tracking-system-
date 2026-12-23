# Vergleichsgruppen je Stufe und Quelle, vorher und nachher

Stand 22.12.2026, aus dem Code gezählt (Zweig `cloud/s-referenzen-abnahme-2`), nicht geschätzt. Regel der Stufen: [GRUPPENGROESSEN.md](GRUPPENGROESSEN.md).

- **Gruppen** sind Vergleichswerte in der App: eine Personengruppe, eine Kennzahl. Dieselben Personen können in mehreren Gruppen stecken (Last und Last je Körpergewicht, mehrere Tests). Die Zahlen sind deshalb keine Personenzahlen.
- Ein Test kann Gruppen auf mehreren Stufen haben. Die Testzahlen je Stufe lassen sich deshalb nicht addieren.

## Tests mit Vergleich

| Stand | Tests | Gruppen |
|---|---|---|
| Integration heute | 9 | 145 |
| Vorher: Zweig vor der Grössenregel (4e67124c, nie in der Integration) | 21 | 590 |
| Nachher | 26 | 589 |

Die übrigen 134 der 160 Tests zeigen nachher nur den persönlichen Vergleich.

## Nachher je Stufe

| Stufe | Tests mit solchen Gruppen | Gruppen |
|---|---|---|
| Orientierung, 30–49 Personen | 20 | 48 |
| Median oder Mittel mit Abstand | 19 | 135 |
| Quartile | 6 | 32 |
| P10/P90 | 6 | 70 |
| P5/P95 | 6 | 304 |

Vorher gab es diese Stufen nicht. Damals: 4 Tests mit Note (22 Gruppen), 14 mit Orientierung (519), 8 mit Gruppenmittel (49).
«Median oder Mittel» enthält auch grössere Gruppen, wenn die Quelle keine Quartile nennt.

## Je Quelle

| Quelle | Tests | Vorher | 30–49 | Mitte | Quartile | P10/P90 | P5/P95 |
|---|---|---|---|---|---|---|---|
| [10.1007/s00421-021-04784-4](https://doi.org/10.1007/s00421-021-04784-4) | `pull_up_max_reps` | Orientierung 2 | – | – | – | – | 2 |
| [10.1007/s00421-022-05084-1](https://doi.org/10.1007/s00421-022-05084-1) | `lactate_step_test` | neu | 1 | 1 | – | – | – |
| [10.1007/s00421-025-05978-w](https://doi.org/10.1007/s00421-025-05978-w) | `vo2max_ergospirometry` | Orientierung 8 | 2 | 6 | – | – | – |
| [10.1007/s11357-021-00410-5](https://doi.org/10.1007/s11357-021-00410-5) | `grip_strength` | Orientierung 12 | – | – | 2 | 1 | 9 |
| [10.1016/j.jsams.2024.07.005](https://doi.org/10.1016/j.jsams.2024.07.005) | `bench_press_1rm`, `deadlift_1rm`, `back_squat_1rm` | Stufe 18 | gesperrt |  |  |  |  |
| [10.1016/j.jshs.2024.101014](https://doi.org/10.1016/j.jshs.2024.101014) | `grip_strength` | Orientierung 34 | – | 2 | – | 8 | 12 |
| [10.1038/s41598-023-31190-x](https://doi.org/10.1038/s41598-023-31190-x) | `run_1000m` | Mittel 2 | gesperrt |  |  |  |  |
| [10.1111/sms.70322](https://doi.org/10.1111/sms.70322) | `countermovement_jump` | Mittel 13 | 2 | 11 | – | – | – |
| [10.1186/s12889-018-5891-x](https://doi.org/10.1186/s12889-018-5891-x) | `plank_hold` | Orientierung 10 | – | – | – | – | 10 |
| [10.1186/s13102-016-0059-4](https://doi.org/10.1186/s13102-016-0059-4) | `modified_push_up_test`, `vertical_jump_reach` | Orientierung 19 | 8 | 11 | – | – | – |
| [10.1186/s13102-022-00502-5](https://doi.org/10.1186/s13102-022-00502-5) | `weighted_pull_up_1rm` | neu | 2 | – | – | – | – |
| [10.1186/s40798-018-0156-x](https://doi.org/10.1186/s40798-018-0156-x) | `fran`, `grace` | Mittel 6 | gesperrt |  |  |  |  |
| [10.1371/journal.pone.0064319](https://doi.org/10.1371/journal.pone.0064319) | `vo2max_ergospirometry` | Mittel 12 | – | 12 | – | – | – |
| [10.1371/journal.pone.0113637](https://doi.org/10.1371/journal.pone.0113637) | `grip_strength` | Orientierung 6 | – | – | – | 4 | 2 |
| [10.1371/journal.pone.0237423](https://doi.org/10.1371/journal.pone.0237423) | `countermovement_jump` | Orientierung 8 | 2 | 4 | – | – | – |
| [10.1371/journal.pone.0264910](https://doi.org/10.1371/journal.pone.0264910) | `t_test_agility` | neu | 1 | – | – | – | – |
| [10.1371/journal.pone.0335194](https://doi.org/10.1371/journal.pone.0335194) | `run_1000m` | Mittel 1 | gesperrt |  |  |  |  |
| [10.1519/jsc.0000000000005381](https://doi.org/10.1519/jsc.0000000000005381) | `bronco_shuttle_1200m` | neu | 4 | 3 | – | – | – |
| [10.3389/fphys.2018.00870](https://doi.org/10.3389/fphys.2018.00870) | `yo_yo_ir1` | Mittel 8 | gesperrt |  |  |  |  |
| [10.3389/fphys.2018.01563](https://doi.org/10.3389/fphys.2018.01563) | `fv_profile_ergometer` | neu | 1 | – | – | – | – |
| [10.3389/fphys.2018.01619](https://doi.org/10.3389/fphys.2018.01619) | `wingate_30s` | Orientierung 10 | 2 | 6 | 1 | 1 | – |
| [10.3389/fphys.2019.00886](https://doi.org/10.3389/fphys.2019.00886) | `lactate_step_test` | neu | – | – | 1 | – | – |
| [10.3389/fphys.2024.1502694](https://doi.org/10.3389/fphys.2024.1502694) | `standing_broad_jump` | Orientierung 5 | – | 5 | – | – | – |
| [10.3389/fpsyg.2021.627834](https://doi.org/10.3389/fpsyg.2021.627834) | `beep_test_20m` | Orientierung 18 | gesperrt |  |  |  |  |
| [10.3389/fpsyg.2021.729247](https://doi.org/10.3389/fpsyg.2021.729247) | `fv_profile_ergometer` | neu | – | 1 | – | – | – |
| [10.3389/fpubh.2020.00458](https://doi.org/10.3389/fpubh.2020.00458) | `standing_broad_jump` | Orientierung 26 | gesperrt |  |  |  |  |
| [10.3389/fspor.2021.629453](https://doi.org/10.3389/fspor.2021.629453) | `seated_med_ball_throw` | Orientierung 3 | – | 3 | – | – | – |
| [10.3390/ijerph19138115](https://doi.org/10.3390/ijerph19138115) | `row_2000m` | Mittel 3 | 1 | 2 | – | – | – |
| [10.3390/ijerph192113918](https://doi.org/10.3390/ijerph192113918) | `farmers_carry` | neu | 1 | 1 | – | – | – |
| [10.3390/ijerph22030417](https://doi.org/10.3390/ijerph22030417) | `shuttle_5x5m` | neu | – | 14 | – | – | – |
| [10.3390/jcm15135176](https://doi.org/10.3390/jcm15135176) | `bench_press_1rm`, `judogi_chin_up_reps`, `standing_broad_jump` | neu | 3 | – | – | – | – |
| [10.3390/jfmk11010039](https://doi.org/10.3390/jfmk11010039) | `row_2000m` | Mittel 2 | – | 2 | – | – | – |
| [10.3390/jfmk11030250](https://doi.org/10.3390/jfmk11030250) | `standing_broad_jump` | Orientierung 6 | 2 | 4 | – | – | – |
| [10.3390/sports14110482](https://doi.org/10.3390/sports14110482) | `multiple_jump_test` | neu | 2 | – | – | – | – |
| [10.3390/sports7080194](https://doi.org/10.3390/sports7080194) | `special_judo_fitness_test` | Stufe 4 | gesperrt |  |  |  |  |
| [10.47206/ijsc.v1i1.40](https://doi.org/10.47206/ijsc.v1i1.40) | `strength_10rm` | neu | 1 | 6 | – | 1 | – |
| [10.7717/peerj.5937](https://doi.org/10.7717/peerj.5937) | `squat_jump` | Mittel 2 | 2 | – | – | – | – |
| NCHS Data Brief 139 (2013) | `inverted_row_max_reps` | neu | – | 4 | – | – | – |
| OpenPowerlifting | `back_squat_1rm`, `bench_press_1rm`, `deadlift_1rm` | Orientierung 352 | 11 | 37 | 28 | 55 | 269 |
