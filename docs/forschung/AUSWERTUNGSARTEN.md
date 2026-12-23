# Auswertungsarten je Test

Erzeugt mit `npm run status:auswertungen -- --stand`. Nicht von Hand ändern. Referenzstand 2026-12-23T07:45. Bedeutung und Regeln: `docs/BEWERTUNGSARCHITEKTUR.md`.

- **ja**: Die App kann die Auswertung heute für mindestens eine passende Person zeigen. Es heisst nicht, dass jede Person sie bekommt.
- **bedingt**: Quelle oder Nutzen vorhanden, eine benannte Bedingung ist offen. Bei Entwicklung und Ziel heisst es: nur aussagekräftig, wenn die Bedingung bei jeder Messung gleich ist.
- **nein**: keine passende Quelle im Bestand. Kein Dauerzustand: Mit einer passenden Quelle wäre die Auswertung zulässig.
- **unzulässig**: fachlich nicht sinnvoll, auch mit Quelle, solange der Test bleibt, wie er ist.

| Anzeige | fachlich zulässig | in der App möglich |
|---|---|---|
| ja | ja | ja |
| bedingt (Norm, Empirisch, Orientierung) | erst mit der genannten Bedingung | noch nicht eingebaut |
| bedingt (Entwicklung, Ziel) | nur unter der genannten Bedingung | ja |
| nein | ja, sobald eine Quelle passt | nein |
| unzulässig | nein | nein |

Ein Test kann mehrere Arten tragen; die Spalten ergeben zusammen nicht 161.

| Auswertungsart | ja | bedingt | nein | unzulässig |
|---|---|---|---|---|
| Norm | 0 | 15 | 141 | 5 |
| Empirisch | 3 | 10 | 143 | 5 |
| Orientierung | 20 | 38 | 98 | 5 |
| Entwicklung | 88 | 72 | 0 | 1 |
| Ziel | 88 | 72 | 0 | 1 |

Keine sinnvolle Auswertung: **1** von 161 Tests (`taaa_test`). Heute nur Entwicklung und Ziel, kein Fremdvergleich: 138.

## Was für die bedingten Orientierungen fehlt

| Nötig | Anzahl | Tests |
|---|---|---|
| Variante oder Angabe in der App festlegen | 15 | `illinois_agility`, `sprint_10m`, `sprint_20m`, `sprint_30m`, `hand_release_push_up`, `sprint_drag_carry`, `run_2_mile`, `deadlift_3rm_aft`, `side_plank_endurance`, `ckcuest`, `isometric_mid_thigh_pull`, `shuttle_4x10m`, `single_leg_hop`, `fv_profile_jump`, `taaa_test` |
| Auskunft: Die Quelle lässt eine nötige Angabe offen | 8 | `shuttle_5_10_5`, `beep_test_20m`, `fran`, `grace`, `yo_yo_ir1`, `special_judo_fitness_test`, `trunk_extension_endurance`, `mcgill_flexor_endurance` |
| Nutzungsrechte klären | 7 | `overhead_press_1rm`, `gi_grip_hang`, `judogi_chin_up_hold`, `row_500m`, `row_30s_power`, `dips_max_reps`, `flying_sprint_20m` |
| Volltext beschaffen und lesen | 7 | `row_1000m`, `critical_speed_run`, `run_3min_all_out`, `run_5min_mas`, `trunk_peak_torque`, `bosco_jump_60s`, `repeated_sprint_ability` |
| Rohdaten prüfen | 1 | `run_1000m` |

## Übersicht

| Test | Norm | Empirisch | Orientierung | Entwicklung | Ziel |
|---|---|---|---|---|---|
| Cooper-Test (12 Minuten) (`cooper_12min`) | nein | nein | nein | ja | ja |
| 20 m Shuttle Run (Beep-Test) (`beep_test_20m`) | bedingt | nein | bedingt | ja | ja |
| 2000 m Rudern (`row_2000m`) | nein | nein | ja | ja | ja |
| Kniebeuge (Back Squat) 1RM (`back_squat_1rm`) | nein | ja | nein | ja | ja |
| Kreuzheben (Deadlift) 1RM (`deadlift_1rm`) | nein | ja | nein | ja | ja |
| Bankdrücken (Bench Press) 1RM (`bench_press_1rm`) | nein | ja | ja | ja | ja |
| Umsetzen und Stossen (Clean & Jerk) (`clean_and_jerk_1rm`) | nein | bedingt | nein | ja | ja |
| Reissen (Snatch) (`snatch_1rm`) | nein | bedingt | nein | ja | ja |
| Bear Complex (Maximallast) (`bear_complex`) | nein | nein | nein | ja | ja |
| Cindy (20 Min AMRAP) (`cindy_20min_amrap`) | nein | nein | nein | ja | ja |
| Assault Bike — 10 Minuten (`assault_bike_10min_cal`) | nein | nein | nein | ja | ja |
| Illinois Agility Test (`illinois_agility`) | nein | nein | bedingt | ja | ja |
| Standweitsprung (`standing_broad_jump`) | bedingt | nein | ja | ja | ja |
| 10 m Sprint (`sprint_10m`) | nein | nein | bedingt | bedingt | bedingt |
| 20 m Sprint (`sprint_20m`) | nein | nein | bedingt | bedingt | bedingt |
| 30 m Sprint (`sprint_30m`) | nein | nein | bedingt | bedingt | bedingt |
| 40 Yards Sprint (`sprint_40yd`) | nein | nein | nein | bedingt | bedingt |
| 5-10-5 Shuttle (Pro Agility) (`shuttle_5_10_5`) | nein | nein | bedingt | ja | ja |
| T-Test (`t_test_agility`) | nein | nein | ja | ja | ja |
| Countermovement Jump (`countermovement_jump`) | bedingt | nein | ja | bedingt | bedingt |
| Squat Jump (`squat_jump`) | bedingt | nein | ja | bedingt | bedingt |
| Vertikalsprung (Reichhöhe) (`vertical_jump_reach`) | nein | nein | ja | bedingt | bedingt |
| Wiederholungssprünge 15 s (`repeated_jump_15s`) | nein | nein | nein | ja | ja |
| Schulterdrücken (Overhead Press) (`overhead_press_1rm`) | nein | nein | bedingt | ja | ja |
| Umsetzen (Clean) (`clean_1rm`) | nein | nein | nein | ja | ja |
| Klimmzüge maximal (`pull_up_max_reps`) | bedingt | nein | ja | ja | ja |
| Klimmzug mit Zusatzgewicht (`weighted_pull_up_1rm`) | nein | nein | ja | ja | ja |
| 1,5 Meilen Lauf (2414 m) (`run_1_5_mile`) | nein | nein | nein | ja | ja |
| 5 km Lauf (`run_5k`) | nein | nein | nein | ja | ja |
| Fran (21-15-9) (`fran`) | nein | nein | bedingt | ja | ja |
| Grace (30 Clean & Jerks) (`grace`) | nein | nein | bedingt | ja | ja |
| Murph (`murph`) | nein | nein | nein | ja | ja |
| Special Judo Fitness Test (`special_judo_fitness_test`) | bedingt | nein | bedingt | bedingt | bedingt |
| Griffkraft (Handdynamometer) (`grip_strength`) | bedingt | nein | ja | bedingt | bedingt |
| Hang am gestreckten Arm (`grip_hang_time`) | nein | nein | nein | ja | ja |
| Wiederholte Würfe 30 s (`repeated_throws_30s`) | nein | nein | nein | ja | ja |
| Schlagtest 60 s (`punch_test_60s`) | nein | nein | nein | ja | ja |
| Tritttest 60 s (`kick_test_60s`) | nein | nein | nein | ja | ja |
| Unterarmstütz (isometrisch) (`plank_hold`) | bedingt | nein | nein | ja | ja |
| Farmers Carry (`farmers_carry`) | nein | nein | nein | bedingt | bedingt |
| Sled Push (`sled_push`) | nein | nein | nein | bedingt | bedingt |
| Sled Drag / Ziehen (`sled_drag`) | nein | nein | nein | bedingt | bedingt |
| Treppensteigen unter Last (`stair_climb`) | nein | nein | nein | bedingt | bedingt |
| Marsch unter Last (`loaded_march`) | nein | nein | nein | bedingt | bedingt |
| Wall Balls (75 Wdh.) (`wall_balls_75`) | nein | nein | nein | bedingt | bedingt |
| Burpee Broad Jump 80 m (`burpee_broad_jump_80m`) | nein | nein | nein | ja | ja |
| 1000 m Rudern (`row_1000m`) | nein | nein | bedingt | ja | ja |
| 10 km Lauf (`run_10k`) | nein | nein | nein | ja | ja |
| 30-Minuten-Schwellentest (`threshold_run_30min`) | nein | nein | nein | ja | ja |
| FTP-Test (20 Minuten) (`ftp_20min`) | nein | nein | nein | bedingt | bedingt |
| Rampentest (Rad) (`ramp_test_bike`) | nein | nein | nein | bedingt | bedingt |
| Spitzenleistung 5 s (`peak_power_5s`) | nein | nein | nein | bedingt | bedingt |
| Wingate-Test (30 s) (`wingate_30s`) | bedingt | nein | ja | bedingt | bedingt |
| Laktatstufentest (`lactate_step_test`) | bedingt | nein | ja | ja | ja |
| 100 m Schwimmen (`swim_100m`) | nein | bedingt | nein | ja | ja |
| 400 m Schwimmen (`swim_400m`) | nein | bedingt | nein | ja | ja |
| Inkrementeller Schwimmtest (`swim_incremental`) | nein | nein | nein | ja | ja |
| Brick-Test (Rad auf Lauf) (`brick_bike_run`) | nein | nein | nein | bedingt | bedingt |
| HYROX-Simulation (`hyrox_simulation`) | nein | bedingt | nein | bedingt | bedingt |
| Kampfsport-Runden (`combat_rounds`) | unzulässig | unzulässig | unzulässig | bedingt | bedingt |
| Special Wrestling Fitness Test (`special_wrestling_fitness_test`) | bedingt | nein | nein | bedingt | bedingt |
| Uchi-komi Fitness Test (`uchi_komi_fitness_test`) | nein | nein | nein | ja | ja |
| JJAPT (BJJ-Anaerobtest) (`jjapt`) | nein | nein | nein | ja | ja |
| Schlagtest über 3 Minuten (`punch_test_180s`) | nein | nein | nein | ja | ja |
| Grappling-Zirkel 5 Minuten (`grappling_circuit_5min`) | nein | nein | nein | ja | ja |
| Ermüdungszirkel 4 × 30 s (`fatigue_circuit_4x30s`) | unzulässig | unzulässig | unzulässig | bedingt | bedingt |
| Seilklettern (`rope_climb`) | nein | nein | nein | bedingt | bedingt |
| Seilspringen 3 Minuten (`rope_skipping_3min`) | nein | nein | nein | ja | ja |
| Ski-Ergometer 1000 m (`ski_erg_1000m`) | nein | nein | nein | ja | ja |
| Kriechen 30 m (`crawl_30m`) | nein | nein | nein | ja | ja |
| Hindernisbahn (`obstacle_course_sim`) | nein | nein | nein | bedingt | bedingt |
| Bergauflauf (`uphill_run_test`) | nein | nein | nein | bedingt | bedingt |
| Bergablauf (`downhill_run_test`) | nein | nein | nein | bedingt | bedingt |
| Herzfrequenzdrift (`hr_drift_test`) | nein | nein | nein | ja | ja |
| Submaximaler Effizienztest (`submax_efficiency_bike`) | nein | nein | nein | bedingt | bedingt |
| Wiederholter Sprint auf dem Rad (`repeated_sprint_bike`) | nein | nein | nein | bedingt | bedingt |
| Rücken 100 m (`swim_100m_backstroke`) | nein | bedingt | nein | bedingt | bedingt |
| Brust 100 m (`swim_100m_breaststroke`) | nein | bedingt | nein | bedingt | bedingt |
| Schmetterling 100 m (`swim_100m_butterfly`) | nein | bedingt | nein | bedingt | bedingt |
| Kritische Schwimmgeschwindigkeit (CSS) (`swim_css_test`) | nein | nein | nein | ja | ja |
| Griffausdauer am Anzug (`gi_grip_hang`) | nein | nein | bedingt | ja | ja |
| Liegestütz mit Handlösen (`hand_release_push_up`) | nein | nein | bedingt | ja | ja |
| Sprint-Drag-Carry (`sprint_drag_carry`) | nein | nein | bedingt | ja | ja |
| 2-Meilen-Lauf (`run_2_mile`) | bedingt | nein | bedingt | ja | ja |
| Judogi-Klimmzug (dynamisch) (`judogi_chin_up_reps`) | nein | nein | ja | ja | ja |
| Judogi-Klimmzug (isometrisch) (`judogi_chin_up_hold`) | nein | nein | bedingt | ja | ja |
| Klimmzug im Untergriff (maximal) (`chin_up_max_reps`) | nein | nein | nein | ja | ja |
| Rumpfbeuger-Ausdauer (McGill) (`mcgill_flexor_endurance`) | nein | nein | bedingt | ja | ja |
| Seitstütz-Ausdauer (`side_plank_endurance`) | nein | nein | bedingt | ja | ja |
| Rumpfstrecker-Ausdauer (`trunk_extension_endurance`) | nein | nein | bedingt | ja | ja |
| Reactive Agility Test (`reactive_agility_test`) | nein | nein | nein | bedingt | bedingt |
| Rumpf-Spitzendrehmoment (`trunk_peak_torque`) | nein | nein | bedingt | bedingt | bedingt |
| Maximale Schlagkraft (`peak_punch_force`) | nein | nein | nein | bedingt | bedingt |
| Schlagleistung (PowerKube) (`powerkube_punch_power`) | nein | nein | nein | bedingt | bedingt |
| VO₂max (Spiroergometrie) (`vo2max_ergospirometry`) | nein | nein | ja | bedingt | bedingt |
| Karate Specific Aerobic Test (KSAT) (`ksat_karate`) | nein | nein | nein | bedingt | bedingt |
| Kraft-Geschwindigkeits-Sprungprofil (Messsystem) (`force_velocity_jump_profile`) | unzulässig | unzulässig | unzulässig | bedingt | bedingt |
| TAIKT (Taekwondo-Kicktest) (`taikt_kick_test`) | nein | nein | nein | ja | ja |
| TAAA-Test (Taekwondo) (`taaa_test`) | nein | nein | bedingt | unzulässig | unzulässig |
| Fencing Endurance Test (FET) (`fencing_endurance_test`) | nein | nein | nein | ja | ja |
| 5×5-m-Shuttle (`shuttle_5x5m`) | nein | nein | ja | bedingt | bedingt |
| Ausfallzeit (Fechten) (`lunge_time`) | nein | nein | nein | bedingt | bedingt |
| Agility-Test (Pencak Silat) (`pencak_silat_agility`) | unzulässig | unzulässig | unzulässig | bedingt | bedingt |
| Marathon-Zielzeit (`marathon_finish_time`) | nein | nein | nein | bedingt | bedingt |
| Critical-Power-Test (`critical_power_test`) | nein | nein | nein | bedingt | bedingt |
| Kraft-Geschwindigkeits-Profil (Ergometer) (`fv_profile_ergometer`) | nein | nein | ja | bedingt | bedingt |
| 50 m Freistil auf Zeit (`swim_50m`) | nein | bedingt | nein | ja | ja |
| Zugleinen-Schwimmen (30 s maximal) (`tethered_swim_30s`) | nein | nein | nein | bedingt | bedingt |
| Sprint-Triathlon (Gesamtzeit) (`triathlon_sprint_time`) | nein | nein | nein | bedingt | bedingt |
| Olympische Distanz (Gesamtzeit) (`triathlon_olympic_time`) | nein | nein | nein | bedingt | bedingt |
| Ganzkörper-Isometrik-Kraft (`whole_body_isometric_force`) | unzulässig | unzulässig | unzulässig | bedingt | bedingt |
| Einbeinsprung auf Weite (`single_leg_hop`) | nein | nein | bedingt | ja | ja |
| 500 m Ergometer auf Zeit (`row_500m`) | nein | nein | bedingt | ja | ja |
| 30-s-Anaerobe Leistung (Ruderergometer) (`row_30s_power`) | nein | nein | bedingt | ja | ja |
| 1000-m-Lauf (`run_1000m`) | nein | nein | bedingt | ja | ja |
| Yo-Yo Intermittent Recovery Test, Stufe 1 (`yo_yo_ir1`) | nein | nein | bedingt | ja | ja |
| Repeated Sprint Ability (6 × 30 m) (`repeated_sprint_ability`) | nein | nein | bedingt | bedingt | bedingt |
| Sprunghöhe mit Anlauf (`approach_vertical_jump`) | nein | bedingt | nein | bedingt | bedingt |
| Liegestütz-Berührungstest (CKCUEST) (`ckcuest`) | nein | nein | bedingt | ja | ja |
| Modifizierter Liegestütztest (`modified_push_up_test`) | nein | nein | ja | ja | ja |
| Exzentrische Adduktorenkraft (`eccentric_adductor_strength`) | nein | nein | nein | bedingt | bedingt |
| Isometrische Adduktion (ein Bein) (`isometric_adduction_single_leg`) | nein | nein | nein | bedingt | bedingt |
| Isometric Mid-Thigh Pull (IMTP) (`isometric_mid_thigh_pull`) | nein | nein | bedingt | bedingt | bedingt |
| Multiple-Jump-Test (10 Sprünge) (`multiple_jump_test`) | nein | nein | nein | bedingt | bedingt |
| Kreuzheben 3RM (AFT-MDL) (`deadlift_3rm_aft`) | nein | nein | bedingt | ja | ja |
| 5RM Kniebeuge, Bankdrücken, Kreuzheben (`strength_5rm`) | nein | nein | nein | ja | ja |
| 3RM Kniebeuge, Bankdrücken, Kreuzheben (`strength_3rm`) | nein | nein | nein | ja | ja |
| 10RM Kniebeuge- und Drückvariante (`strength_10rm`) | bedingt | nein | nein | bedingt | bedingt |
| Halb-HYROX-Simulation (`hyrox_half_sim`) | nein | nein | nein | bedingt | bedingt |
| Standardisierter GPP-Zirkel (`gpp_circuit`) | nein | nein | nein | ja | ja |
| Herzfrequenz-Rückgang 60 s (`hr_recovery_60s`) | nein | nein | nein | bedingt | bedingt |
| Wettkampf-Simulation mit Openern (`opener_simulation`) | nein | nein | nein | bedingt | bedingt |
| Critical-Speed-Test (2–3 Läufe) (`critical_speed_run`) | nein | nein | bedingt | ja | ja |
| 3-Minuten-All-Out-Lauf (`run_3min_all_out`) | bedingt | nein | bedingt | ja | ja |
| 5-Minuten-Lauf (MAS) (`run_5min_mas`) | bedingt | nein | bedingt | ja | ja |
| Bronco-Test (1200 m Pendel) (`bronco_shuttle_1200m`) | nein | nein | ja | ja | ja |
| 30-15 Intermittent Fitness Test (`ift_30_15`) | nein | nein | nein | ja | ja |
| Talk-Test (erste Schwelle) (`vt1_talk_test`) | nein | nein | nein | ja | ja |
| Ruffier-Dickson-Test (`ruffier_dickson_test`) | nein | nein | nein | ja | ja |
| Margaria-Kalamen-Treppensprint (`margaria_kalamen_stair`) | nein | nein | nein | bedingt | bedingt |
| Fliegender 20-m-Sprint (`flying_sprint_20m`) | nein | nein | bedingt | bedingt | bedingt |
| Drop Jump (Reaktivkraftindex) (`drop_jump_rsi`) | nein | nein | nein | bedingt | bedingt |
| Fünfersprung (5-Bound-Test) (`five_bound_test`) | nein | nein | nein | ja | ja |
| Bosco-Sprungtest (60 s) (`bosco_jump_60s`) | nein | nein | bedingt | bedingt | bedingt |
| Medizinballstoss im Sitzen (`seated_med_ball_throw`) | nein | nein | ja | bedingt | bedingt |
| Explosive Liegestütze (10 s) (`plyo_push_up_10s`) | nein | nein | nein | ja | ja |
| Wandsitz (90°) (`wall_sit_hold`) | nein | nein | nein | ja | ja |
| Einbeinige Kniebeuge (Pistol) (`pistol_squat_test`) | nein | nein | nein | ja | ja |
| Dips (maximal) (`dips_max_reps`) | nein | nein | bedingt | ja | ja |
| Körperrudern (maximal) (`inverted_row_max_reps`) | nein | nein | ja | ja | ja |
| Copenhagen-Adduktorenhalten (`copenhagen_adductor_hold`) | nein | nein | nein | ja | ja |
| Einbeinige Hamstring-Brücke (`single_leg_hamstring_bridge`) | nein | nein | nein | ja | ja |
| Kraft-Geschwindigkeits-Profil (Squat Jump) (`fv_profile_jump`) | nein | nein | bedingt | bedingt | bedingt |
| Sandbag Lunges 100 m (`sandbag_lunges_100m`) | nein | nein | nein | bedingt | bedingt |
| 3-Minuten-Burpee-Test (`burpee_test_3min`) | nein | nein | nein | ja | ja |
| Sprawl-Test (60 s) (`sprawl_test_60s`) | nein | nein | nein | ja | ja |
| Personenrettung ziehen (20 m) (`casualty_drag_20m`) | nein | nein | nein | bedingt | bedingt |
| 4 × 10 m Pendellauf (`shuttle_4x10m`) | nein | nein | bedingt | bedingt | bedingt |
| 505-Richtungswechsel (je Bein) (`agility_505`) | nein | nein | nein | bedingt | bedingt |
| Einfachreaktion am Bildschirm (`reaction_simple_tap`) | nein | nein | nein | bedingt | bedingt |
| Wahlreaktion am Bildschirm (4 Felder) (`reaction_choice_tap`) | nein | nein | nein | bedingt | bedingt |

## Gründe und Quellen

Entwicklung und Ziel haben dieselbe Bedingung und stehen deshalb in einer Spalte.

| Test | Norm | Empirisch | Orientierung | Entwicklung und Ziel |
|---|---|---|---|---|
| `cooper_12min` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Freie Werte gibt es nur für 6 und 9 Minuten bei Kindern (BEDARF-98.md, Rang 33) [10.1371/journal.pone.0142393] | ja: Gleiche Anleitung genügt |
| `beep_test_20m` | bedingt: Verteilung vorhanden, gesperrt: Personenzahl zu klein oder nicht belegt [10.3389/fpsyg.2021.627834] | nein: Kein geeigneter Datensatz im Bestand | bedingt: Quelle geprüft; sie nennt keine Personenzahl je Lebensjahr, deshalb kein Vergleich [10.3389/fpsyg.2021.627834] | ja: Gleiche Anleitung genügt |
| `row_2000m` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | ja: Abstand zum Mittelpunkt der Gruppe, 36 bis 75 Personen je Gruppe [10.3390/ijerph19138115, 10.3390/jfmk11010039] | ja: Gleiche Anleitung genügt |
| `back_squat_1rm` | nein: Keine geprüfte Norm im Bestand | ja: Einordnung im Wettkampffeld, so fein wie die Gruppengrösse zulässt, 32 bis 67609 Personen je Gruppe [openpowerlifting.org] | nein: Nur Wettkampfdaten, siehe empirischer Vergleich [10.1016/j.jsams.2024.07.005] | ja: Gleiche Anleitung genügt |
| `deadlift_1rm` | nein: Keine geprüfte Norm im Bestand | ja: Einordnung im Wettkampffeld, so fein wie die Gruppengrösse zulässt, 31 bis 67609 Personen je Gruppe [openpowerlifting.org] | nein: Nur Wettkampfdaten, siehe empirischer Vergleich [10.1016/j.jsams.2024.07.005] | ja: Gleiche Anleitung genügt |
| `bench_press_1rm` | nein: Keine geprüfte Norm im Bestand | ja: Einordnung im Wettkampffeld, so fein wie die Gruppengrösse zulässt, 31 bis 67607 Personen je Gruppe [openpowerlifting.org] | ja: Abstand zum Mittelpunkt der Gruppe, 44 Personen [10.3390/jcm15135176] | ja: Gleiche Anleitung genügt |
| `clean_and_jerk_1rm` | nein: Keine geprüfte Norm im Bestand | bedingt: WM-Ergebnisse vorhanden; bräuchte die Variante «Wettkampfergebnis», und die Gewichtsklassen der Quelle gelten nicht mehr [10.47206/ijsc.v4i1.252] | nein: Nur Wettkampfdaten, siehe empirischer Vergleich [10.47206/ijsc.v4i1.252] | ja: Gleiche Anleitung genügt |
| `snatch_1rm` | nein: Keine geprüfte Norm im Bestand | bedingt: WM-Ergebnisse vorhanden; bräuchte die Variante «Wettkampfergebnis», und die Gewichtsklassen der Quelle gelten nicht mehr [10.47206/ijsc.v4i1.252] | nein: Nur Wettkampfdaten, siehe empirischer Vergleich [10.47206/ijsc.v4i1.252] | ja: Gleiche Anleitung genügt |
| `bear_complex` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Weder Normen noch Reliabilitätsdaten zur Maximallast im Bear Complex gefunden | ja: Gleiche Anleitung genügt |
| `cindy_20min_amrap` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Eine freie Quelle mit n = 34 Männern, aber strengere Klimmzugregel, ungeklärte Kniebeugentiefe und ungeklärte Zählung angefangener Runden. Kein Fremdvergleich; keine Frauenwerte [10.1371/journal.pone.0181855] | ja: Gleiche Anleitung genügt |
| `assault_bike_10min_cal` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Keine Vergleichswerte | ja: Gleiche Anleitung genügt |
| `illinois_agility` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Feld, Laufweg und Bauchlage der US-Feuerwehranwärter-Tabelle (CC BY) stimmen mit der App überein. Die Zeit läuft dort aber ab der ersten Bewegung, nicht ab dem Kommando; die App legt den Zeitstart nicht fest. Höchstens Orientierung: Männer und Frauen in gemeinsamen Zeitbändern, Personenzahl ungeklärt, nur Handzeit. [10.3390/su14116548] | ja: Gleiche Anleitung genügt |
| `standing_broad_jump` | bedingt: Verteilung vorhanden, gesperrt: Personenzahl zu klein oder nicht belegt [10.3389/fpubh.2020.00458] | nein: Kein geeigneter Datensatz im Bestand | ja: Abstand zum Mittelpunkt der Gruppe, 40 bis 102 Personen je Gruppe [10.3390/jcm15135176, 10.3390/jfmk11030250, 10.3389/fphys.2024.1502694] | ja: Gleiche Anleitung genügt |
| `sprint_10m` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Vorlauf 0,5 m wie App; Gruppen nach Reife (APHV), nicht Alter [10.3389/fphys.2023.1285952] | bedingt: Nur mit demselben Gerät |
| `sprint_20m` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Vorlauf 0,5 m wie App; Gruppen nach Reife (APHV), nicht Alter [10.3389/fphys.2023.1285952] | bedingt: Nur mit demselben Gerät |
| `sprint_30m` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Vorlauf 0,5 m wie App; Gruppen nach Reife (APHV), nicht Alter [10.3389/fphys.2023.1285952] | bedingt: Nur mit demselben Gerät |
| `sprint_40yd` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Freie Werte zum 36,58-m-Sprint stammen aus dem Football mit Drei-Punkt-Start; die App verlangt den Start aus dem Stand. Eine freie Norm mit stehendem Start wurde auch in der Gegensuche nicht gefunden. [10.3390/sports4030041] | bedingt: Nur mit demselben Gerät |
| `shuttle_5_10_5` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Eishockey-Jugend Québec (CC BY, m n = 80, w n = 107, Lichtschranke) wäre als enge Zusatzvariante brauchbar. Es fehlt eine Angabe: Keine der beiden Arbeiten nennt den Linienabstand. [10.3390/ijerph19158952] | ja: Gleiche Anleitung genügt |
| `t_test_agility` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | ja: Abstand zum Mittelpunkt der Gruppe, 33 Personen [10.1371/journal.pone.0264910] | ja: Gleiche Anleitung genügt |
| `countermovement_jump` | bedingt: Verteilung vorhanden, gesperrt: Personenzahl zu klein oder nicht belegt; Zweifel an den Ausgangsdaten [10.1371/journal.pone.0237423, 10.5281/zenodo.18190244] | nein: Kein geeigneter Datensatz im Bestand | ja: Abstand zum Mittelpunkt der Gruppe, 35 bis 502 Personen je Gruppe [10.1111/sms.70322, 10.1371/journal.pone.0237423] | bedingt: Nur mit demselben Gerät |
| `squat_jump` | bedingt: Verteilung vorhanden, gesperrt: Zweifel an den Ausgangsdaten [10.5281/zenodo.18190244] | nein: Kein geeigneter Datensatz im Bestand | ja: Abstand zum Mittelpunkt der Gruppe, 31 bis 34 Personen je Gruppe [10.7717/peerj.5937] | bedingt: Nur mit demselben Gerät |
| `vertical_jump_reach` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | ja: Abstand zum Mittelpunkt der Gruppe, 30 bis 84 Personen je Gruppe [10.1186/s13102-016-0059-4] | bedingt: Nur mit demselben Gerät |
| `repeated_jump_15s` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Freie Perzentile der Sprunghöhe im 15-s-Test gibt es nur für spanische Skirennkinder von 11 bis 14 Jahren (8 Mädchen, 20 Jungen). Handhaltung und Bildung der Sprunghöhe sind nicht angegeben [10.24310/JPEHMjpehm.v1i2.6394] | ja: Gleiche Anleitung genügt |
| `overhead_press_1rm` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Die passendste Arbeit (Soriano u. a. 2021: stehendes Overhead Press 1RM, 61 Männer, 21 Frauen) ist als CC BY-NC-ND geführt und im Repositorium zugriffsbeschränkt; gelesen nur das Abstract ohne geschlechtsgetrennte Werte [10.1177/17479541211020452] | ja: Gleiche Anleitung genügt |
| `clean_1rm` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Für den vollen Clean keine Norm gefunden [10.13189/saj.2025.130125] | ja: Gleiche Anleitung genügt |
| `pull_up_max_reps` | bedingt: Verteilung vorhanden und als Orientierung gezeigt; für eine Norm müssten Protokoll und Gruppe zur Quelle passen [10.1007/s00421-021-04784-4] | nein: Kein geeigneter Datensatz im Bestand | ja: Platz zwischen den Marken der Quelle, ohne Stufe, 11927 bis 18847 Personen je Gruppe [10.1007/s00421-021-04784-4] | ja: Gleiche Anleitung genügt |
| `weighted_pull_up_1rm` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | ja: Abstand zum Mittelpunkt der Gruppe, 47 Personen [10.1186/s13102-022-00502-5] | ja: Gleiche Anleitung genügt |
| `run_1_5_mile` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Kein nutzbarer Fremdvergleich [10.7759/cureus.63391] | ja: Gleiche Anleitung genügt |
| `run_5k` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Keine Vergleichswerte zum Zeitlauf der App über 5 km. Die zwei freien Verteilungen beruhen auf Selbstauskunft (Rennzeiten bzw. bestes Tempo) und sind kein Fremdvergleich [10.1186/s13102-016-0052-y] | ja: Gleiche Anleitung genügt |
| `fran` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Quelle geprüft; sie nennt keine Personenzahl je Workout, deshalb kein Vergleich [10.1186/s40798-018-0156-x] | ja: Gleiche Anleitung genügt |
| `grace` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Quelle geprüft; sie nennt keine Personenzahl je Workout, deshalb kein Vergleich [10.1186/s40798-018-0156-x] | ja: Gleiche Anleitung genügt |
| `murph` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Die Westenfrage ist geklärt: In Carreker und Grosicki (2020, CC BY, Volltext) lief der Murph ohne Weste [10.3390/sports8070092] | ja: Gleiche Anleitung genügt |
| `special_judo_fitness_test` | bedingt: Verteilung vorhanden, gesperrt: Personenzahl zu klein oder nicht belegt [10.3390/sports7080194] | nein: Kein geeigneter Datensatz im Bestand | bedingt: Metaanalyse geprüft; Personen können mehrfach zählen, deshalb kein Vergleich [10.3390/sports7080194] | bedingt: Nur mit gleichen Wurfpartnern (Anleitung) |
| `grip_strength` | bedingt: Verteilung vorhanden und als Orientierung gezeigt; für eine Norm müssten Protokoll und Gruppe zur Quelle passen [10.1007/s11357-021-00410-5, 10.1371/journal.pone.0113637, 10.1016/j.jshs.2024.101014] | nein: Kein geeigneter Datensatz im Bestand | ja: Platz zwischen den Marken der Quelle, ohne Stufe, 120 bis 3339 Personen je Gruppe [10.1007/s11357-021-00410-5, 10.1371/journal.pone.0113637, 10.1016/j.jshs.2024.101014] | bedingt: Nur mit demselben Gerät |
| `grip_hang_time` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Keine Streckhang-Normen für Erwachsene. Vorhandenes ist gedeckelt und geschlechtsgemischt, klein oder in Wahrheit ein Beugehang [10.3390/jfmk11040400] | ja: Gleiche Anleitung genügt |
| `repeated_throws_30s` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Keine Vergleichswerte für 30 s Partnerwürfe gefunden. Gleiche Dauer nur an der Wurfpuppe: DT30 (Bai u. a. 2024, CC BY, 28 Elite-Ringerinnen) [10.5114/jhk/187855] | ja: Gleiche Anleitung genügt |
| `punch_test_60s` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Keine Vergleichswerte für die maximale Schlagzahl am Sack in 60 s gefunden. Gefundene Verfahren dauern 8 s, 30 s oder 3 min oder sind taktgeführt | ja: Gleiche Anleitung genügt |
| `kick_test_60s` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Keine Vergleichswerte für die Trittzahl in 60 s gefunden (auch koreanische Elite-Taekwondo-Referenzwerte, 10.24985/kjss.2025.36.1.110, enthalten keine Trittzahl) | ja: Gleiche Anleitung genügt |
| `plank_hold` | bedingt: Verteilung vorhanden, gesperrt: Protokoll weicht ab [10.1186/s12889-018-5891-x] | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Ausgeblendet am 23.12.2026, bis der Betreiber entscheidet: Die Quelle (8 bis 12 Jahre) wertet jeden Formfehler, die App nur das Absinken der Hüfte [10.1186/s12889-018-5891-x] | ja: Gleiche Anleitung genügt |
| `farmers_carry` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Ausgeblendet am 23.12.2026, bis der Betreiber entscheidet: Die Quelle misst den Test als letzten von acht, unter anderem nach einem Lauf bis zum Abbruch und Kreuzheben; die App misst ihn einzeln [10.3390/ijerph192113918] | bedingt: Nur bei gleicher Vorgabe (Gewicht, Distanz) |
| `sled_push` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Eine frische 50-m-Messung mit HYROX-Open-Last gefunden, aber nur 15 Männer je Gruppe, Lizenz unklar und Qualität zweifelhaft. Sonst Rennzeiten. Nichts einbaufähig [10.25236/fsr.2026.080302] | bedingt: Nur bei gleicher Vorgabe (Gewicht, Distanz) |
| `sled_drag` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Keine Werte für Schlitten-/Gurtzug mit freier Last und Strecke. Freie Daten nur zu Puppenzug (Polizei, gemischte Geschlechter) und Rennzeiten des HYROX-Seilzugs [10.3390/ijerph15112477] | bedingt: Nur bei gleicher Vorgabe (Gewicht, Distanz) |
| `stair_climb` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Feuerwehrwerte betreffen andere Höhen, Lasten und Kleidung, teils ausdrücklich nicht maximales Tempo. Stockwerke und Last sind in der App frei; kein Fremdvergleich belegbar. [10.1186/s12889-023-17487-6] | bedingt: Nur bei gleicher Vorgabe (Gewicht, Distanz) |
| `loaded_march` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Strecke und Last sind in der App frei. Die britischen 2-km-Werte sind frei lizenziert, aber nach 4 km Vormarsch, in Gruppen, auf verschiedenen Strecken und ohne Trennung der Geschlechter erhoben. [10.1002/ejsc.12227] | bedingt: Nur bei gleicher Vorgabe (Gewicht, Distanz) |
| `wall_balls_75` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Kein frischer 75er-Test mit Normen oder Reliabilität gefunden. Vorhanden sind nur HYROX-Rennzeiten der Schlussstation (100 Wiederholungen, maximal vorermüdet) [10.3389/fphys.2025.1519240] | bedingt: Nur bei gleicher Vorgabe (Gewicht) |
| `burpee_broad_jump_80m` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Distanz von 80 m stimmt nur mit den HYROX-Rennstationen überein; diese sind vorermüdet. Keine frische Einzelmessung mit Normen gefunden [10.3389/fphys.2025.1519240] | ja: Gleiche Anleitung genügt |
| `row_1000m` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Keine freien, passenden Werte mit n ≥ 30 je Gruppe. Neu gefunden: 48 männliche Ruderer von 12–13 Jahren (Bezahlschranke, nur Abstract) und 43 estnische Kaderruderer in drei Gruppen um 14 [10.18276/cej.2022.1-09] | ja: Gleiche Anleitung genügt |
| `run_10k` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Keine Vergleichswerte zum Zeitlauf der App über 10 km. Die zwei freien Verteilungen beruhen auf Selbstauskunft (Rennzeiten bzw. bestes Tempo) und sind kein Fremdvergleich [10.1186/s13102-016-0052-y] | ja: Gleiche Anleitung genügt |
| `threshold_run_30min` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Keine Normen für die 30-min-Distanz gefunden (BEDARF-98.md, Rang 50) [10.1519/15444.1] | ja: Gleiche Anleitung genügt |
| `ftp_20min` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Keine freie Normtabelle zum 20-min-Test (95 %). Vorhanden sind Bestwert-Leistungsprofile von Profis aus Renn- und Trainingsdaten (Verlag) und kleine Studien [10.1123/ijspp.2021-0263] | bedingt: Nur mit demselben Gerät |
| `ramp_test_bike` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Große Datensätze zur maximalen Rampenleistung existieren, aber mit anderem Stufenschema (30 s, körpermassebezogen) ohne passende Alters-/Geschlechtsgruppen (CC BY) oder unter CC BY-NC-ND (LowLands) [10.3389/fphys.2024.1456331] | bedingt: Nur mit demselben Gerät |
| `peak_power_5s` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Keine frei lizenzierte, im Volltext geprüfte Norm für 5 s aus dem Rollen mit Leistungsmesser gefunden [10.1371/journal.pone.0307325] | bedingt: Nur mit demselben Gerät |
| `wingate_30s` | bedingt: Verteilung vorhanden und als Orientierung gezeigt; für eine Norm müssten Protokoll und Gruppe zur Quelle passen [10.3389/fphys.2018.01619] | nein: Kein geeigneter Datensatz im Bestand | ja: Platz zwischen den Marken der Quelle, ohne Stufe, 40 bis 211 Personen je Gruppe [10.3389/fphys.2018.01619] | bedingt: Nur mit demselben Gerät |
| `lactate_step_test` | bedingt: Verteilung vorhanden und als Orientierung gezeigt; für eine Norm müssten Protokoll und Gruppe zur Quelle passen [10.3389/fphys.2019.00886] | nein: Kein geeigneter Datensatz im Bestand | ja: Platz zwischen den Marken der Quelle, ohne Stufe, 45 bis 152 Personen je Gruppe [10.1007/s00421-022-05084-1, 10.3389/fphys.2019.00886] | ja: Gleiche Anleitung genügt |
| `swim_100m` | nein: Keine geprüfte Norm im Bestand | bedingt: Wettkampfergebnisse vorhanden; die Rechte an der Ergebnisdatenbank sind offen [10.1038/s41598-022-13837-3] | nein: Nur Wettkampfdaten, siehe empirischer Vergleich [10.1038/s41598-022-13837-3] | ja: Gleiche Anleitung genügt |
| `swim_400m` | nein: Keine geprüfte Norm im Bestand | bedingt: Wettkampfergebnisse vorhanden; die Rechte an der Ergebnisdatenbank sind offen [10.1038/s41598-022-13837-3] | nein: Nur Wettkampfdaten, siehe empirischer Vergleich [10.1038/s41598-022-13837-3] | ja: Gleiche Anleitung genügt |
| `swim_incremental` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Keine passenden Vergleichswerte für die Schwellenpace je 100 m [10.5960/dzsm.2017.297] | ja: Gleiche Anleitung genügt |
| `brick_bike_run` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Nur kleine Studien zu Rad-Lauf-Übergängen mit eigenen Protokollen; keine Norm möglich, weil Radlast, Dauer und Laufstrecke in der App frei gewählt werden. Eigenvergleich [10.3390/sports7050115] | bedingt: Nur bei gleicher Vorgabe (Radzeit, Laufdistanz) |
| `hyrox_simulation` | nein: Keine geprüfte Norm im Bestand | bedingt: Rennergebnisse vorhanden; bräuchte die Variante «offizielles Rennen», eine Simulation ist eine andere Messung [10.3390/app162110832] | nein: Nur Wettkampfdaten, siehe empirischer Vergleich [10.3390/app162110832] | bedingt: Nur bei gleichem Aufbau und gleichen Lasten; ein Rennen ist keine Wiederholung der Simulation |
| `combat_rounds` | unzulässig: Kein Vergleich mit anderen möglich, solange der Test so offen ist: die Aktion ist frei wählbar | unzulässig: Kein Vergleich mit anderen möglich, solange der Test so offen ist: die Aktion ist frei wählbar | unzulässig: Kein Vergleich mit anderen möglich, solange der Test so offen ist: die Aktion ist frei wählbar | bedingt: Nur bei gleicher Aktion; sie ist frei wählbar. Nur bei gleicher Vorgabe (Rundenlänge, Pause zwischen den Runden) |
| `special_wrestling_fitness_test` | bedingt: Verteilung vorhanden, gesperrt: Protokoll weicht ab [10.2478/hukin-2022-0069] | nein: Kein geeigneter Datensatz im Bestand | nein: Grösste veröffentlichte Gruppe 26 Personen, gezeigt wird erst ab 30; alle mit Puppe gemessen [10.2478/hukin-2022-0069] | bedingt: Nur mit gleichem Partnergewicht (Anleitung) |
| `uchi_komi_fitness_test` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Das Original (Almansba 2007, Bezahlschranke, nicht gelesen) ist nach der freien Beschreibung bei Eken 2022 ein Intervalltest mit sechs 20-s-Abschnitten, Judogi-Halten und zwei Uke; die App misst 120 s am Stück an einem Partner [10.3389/fpsyg.2022.1059727] | ja: Gleiche Anleitung genügt |
| `jjapt` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Grösste veröffentlichte Gruppe 25 Personen, gezeigt wird erst ab 30; dazu anderes Protokoll (5 × 1 min) [10.64898/2026.06.24.26356347] | ja: Gleiche Anleitung genügt |
| `punch_test_180s` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Nur amtliche russische Mindestwerte für 3-min-Sackschläge (je Ausbildungsstufe und Geschlecht); Ausführung nicht beschrieben, keine Verteilung. Keine Zahlen übernommen [10.7717/peerj.17271] | ja: Gleiche Anleitung genügt |
| `grappling_circuit_5min` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Eigenes Verfahren der App; keine Studie mit diesem Zirkel (Wurf, Positionswechsel, Aufstehen, 5 min) gefunden. Die Anleitung sagt selbst, dass er nur gegen sich selbst vergleichbar ist | ja: Gleiche Anleitung genügt |
| `fatigue_circuit_4x30s` | unzulässig: Kein Vergleich mit anderen möglich, solange der Test so offen ist: die Technik ist frei wählbar | unzulässig: Kein Vergleich mit anderen möglich, solange der Test so offen ist: die Technik ist frei wählbar | unzulässig: Kein Vergleich mit anderen möglich, solange der Test so offen ist: die Technik ist frei wählbar | bedingt: Nur bei gleicher Technik; sie ist frei wählbar |
| `rope_climb` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Keine Werte für «so viele Aufstiege wie möglich in 5 min». Die Literatur misst den einzelnen Aufstieg auf Zeit [10.1123/ijspp.2014-0334] | bedingt: Nur bei gleicher Vorgabe (Seilhöhe) |
| `rope_skipping_3min` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Keine Norm für 3 min Einfachsprünge. Gefunden nur 3-min-Doppelsprünge bei chinesischen Elite-Boxerinnen/-Boxern und 1-min-Seilspringen bei Schulkindern [10.7717/peerj.18311] | ja: Gleiche Anleitung genügt |
| `ski_erg_1000m` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Keine Vergleichswerte. Verlässlichkeit des 1000-m-Tests nur an 10 Nationalkader-Langläufern (CC BY); größere Studien mit SkiErg messen andere Tests | ja: Gleiche Anleitung genügt |
| `crawl_30m` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Neu gefunden: ein schwedischer 30-m-Kriechtest für Feuerwehrleute. Er läuft auf den Knien und hat höchstens 12 Personen je Gruppe, daher kein Vergleich für Bärengang oder Gleiten. [10.1371/journal.pone.0068047] | ja: Gleiche Anleitung genügt |
| `obstacle_course_sim` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Keine passende Quelle | bedingt: Nur bei gleicher Vorgabe (Stationen) |
| `uphill_run_test` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Bergauflauf: Das Ergebnis hängt an der selbst gewählten Strecke (Länge, Gefälle/Steigung, Untergrund); keine streckenunabhängigen Normen gefunden. Wettkampfzeiten wären nicht dieselbe Messung | bedingt: Nur bei gleicher Vorgabe (Distanz, Höhenmeter aufwärts) |
| `downhill_run_test` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Bergablauf: Das Ergebnis hängt an der selbst gewählten Strecke (Länge, Gefälle/Steigung, Untergrund); keine streckenunabhängigen Normen gefunden. Wettkampfzeiten wären nicht dieselbe Messung | bedingt: Nur bei gleicher Vorgabe (Distanz, Höhenmeter abwärts) |
| `hr_drift_test` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Keine Normen für die Drift im gleichmässigen 60-min-Lauf gefunden. Die grosse Entkopplungsstudie (Smyth 2022) misst das Verhältnis HF/Tempo im Marathonwettkampf und ist nicht vergleichbar [10.1007/s40279-022-01680-5] | ja: Gleiche Anleitung genügt |
| `submax_efficiency_bike` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Leistung je Herzschlag ist als Verlaufsgröße beschrieben, aber nur als Mittel ganzer Trainingseinheiten bei 19 Profis [10.5114/biolsport.2026.162049] | bedingt: Nur bei gleicher Vorgabe (Vorgegebene Leistung) |
| `repeated_sprint_bike` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Nur kleine Stichproben oder andere Schemata (6 × 3 s, 5 × 6 s) gefunden; kein Fremdvergleich für 6 × 10 s mit rollendem Start [10.5114/jhk/175862] | bedingt: Nur bei gleicher Vorgabe (Anzahl Sprints) |
| `swim_100m_backstroke` | nein: Keine geprüfte Norm im Bestand | bedingt: Wettkampfergebnisse vorhanden; die Rechte an der Ergebnisdatenbank sind offen [10.1038/s41598-022-13837-3] | nein: Nur Wettkampfdaten, siehe empirischer Vergleich [10.1038/s41598-022-13837-3] | bedingt: Nur bei gleicher Vorgabe (Bahnlänge) |
| `swim_100m_breaststroke` | nein: Keine geprüfte Norm im Bestand | bedingt: Wettkampfergebnisse vorhanden; die Rechte an der Ergebnisdatenbank sind offen [10.1038/s41598-022-13837-3] | nein: Nur Wettkampfdaten, siehe empirischer Vergleich [10.1038/s41598-022-13837-3] | bedingt: Nur bei gleicher Vorgabe (Bahnlänge) |
| `swim_100m_butterfly` | nein: Keine geprüfte Norm im Bestand | bedingt: Wettkampfergebnisse vorhanden; die Rechte an der Ergebnisdatenbank sind offen [10.1038/s41598-022-13837-3] | nein: Nur Wettkampfdaten, siehe empirischer Vergleich [10.1038/s41598-022-13837-3] | bedingt: Nur bei gleicher Vorgabe (Bahnlänge) |
| `swim_css_test` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Keine Norm- oder Perzentilwerte für die kritische Schwimmgeschwindigkeit mit freier Lizenz gefunden [10.3390/sports7010025] | ja: Gleiche Anleitung genügt |
| `gi_grip_hang` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Inhaltlich derselbe Versuch wie judogi_chin_up_hold; passende Werte nur für Judo-Nachwuchs unter CC BY-NC, für erwachsene BJJ-Athleten nichts Ausreichendes [10.12965/jer.1836020.010] | ja: Gleiche Anleitung genügt |
| `hand_release_push_up` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Freie Werte (CC0) von 83 Kadettinnen und 156 Kadetten. Ausführung wie in der App, aber als dritte Disziplin einer Testbatterie, also vorermüdet. [10.1371/journal.pone.0283566] | ja: Gleiche Anleitung genügt |
| `sprint_drag_carry` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Freie Werte (CC0) von 83 Kadettinnen und 156 Kadetten mit gleicher Last und Abfolge, aber als vierte Disziplin einer Batterie. Nur als benannte Variante vergleichbar. [10.1371/journal.pone.0283566] | ja: Gleiche Anleitung genügt |
| `run_2_mile` | bedingt: Gemeinfreie Perzentile des US-Heeres (1988); gemessen nach Liegestützen und Sit-ups, daher nur als benannte Variante [10.21236/ada274547] | nein: Kein geeigneter Datensatz im Bestand | bedingt: Neu gefunden: gemeinfreie Perzentile des US-Heeres (Erhebung 1988) nach Geschlecht und Alter. Gemessen wurde der Lauf nach Liegestützen und Sit-ups, daher nur als benannte Variante. [10.21236/ada274547] | ja: Gleiche Anleitung genügt |
| `judogi_chin_up_reps` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | ja: Abstand zum Mittelpunkt der Gruppe, 44 Personen [10.3390/jcm15135176] | ja: Gleiche Anleitung genügt |
| `judogi_chin_up_hold` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Protokoll passt zu Agostinho 2018 (Ende bei Armstreckung; App: Kinn sinkt), Lizenz CC BY-NC. Freie BJJ-Quelle zu klein und anderes Abbruchkriterium [10.12965/jer.1836020.010] | ja: Gleiche Anleitung genügt |
| `chin_up_max_reps` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Keine freie, geprüfte Normquelle für den strikten Klimmzug im Untergriff gefunden (Europe PMC, OpenAlex, Websuche; Nachsuche ohne neuen Treffer) | ja: Gleiche Anleitung genügt |
| `mcgill_flexor_endurance` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Geschlechter in der Quelle zusammen [10.7717/peerj.14469] | ja: Gleiche Anleitung genügt |
| `side_plank_endurance` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Die McGill-Stellung heisst: oberer Fuss vor dem unteren; die App schreibt «Füsse übereinander» [10.7717/peerj.14469] | ja: Gleiche Anleitung genügt |
| `trunk_extension_endurance` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Armhaltung und Abbruchregel nicht beschrieben [10.3389/fspor.2026.1804617] | ja: Gleiche Anleitung genügt |
| `reactive_agility_test` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Die untersuchten reaktiven Agilitätstests sind sportartspezifische Eigenaufbauten (Y-Form, Handball, Fussball, Badminton) mit kleinen Gruppen. Zum App-Aufbau (3 Ziele je 3 m, 6 Versuche, Median) wurde keine Quelle und keine freie Norm gefunden. [10.3389/fphys.2018.00506] | bedingt: Nur mit demselben Gerät |
| `trunk_peak_torque` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Die passendste freie Quelle (J Biomech 2026, 150 Frauen, isokinetisch bei 60/90/120 °/s, laut Metadaten CC BY) ist hier weiterhin nur als Abstract zugänglich (Verlagsseite gesperrt, kein Repositorium) [10.1016/j.jbiomech.2026.113575] | bedingt: Nur mit demselben Gerät |
| `peak_punch_force` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Keine gerätepassenden Normen: die App lässt jedes System zu. Frei sind kleine Kraftmessplatten-Studien (n=10 bis 27) und chinesische Bewertungsstufen mit unklarem Messgerät. Die Variantenlesung nennt eine Kraftmessplatte als mögliche Variante; ihre zehn Boxer sind keine Norm, und die App speichert Gerät, Polster und Schlagart nicht. [10.7717/peerj.17271] | bedingt: Nur mit demselben Gerät |
| `powerkube_punch_power` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: PowerKube-Werte (W/kg, Gerade und Haken) von 69 männlichen Boxtreibenden eines Gyms, CC BY. Nicht vergleichbar: Auswertung (Bestwert oder Mittel, Führ- und Schlaghand) ist nicht beschrieben. Die Variantenlesung hält reine Orientierung für denkbar; solange die Auswertung offen ist, bleibt der strengere Status. [10.3390/sports13080281] | bedingt: Nur mit demselben Gerät |
| `vo2max_ergospirometry` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | ja: Abstand zum Mittelpunkt der Gruppe, 34 bis 526 Personen je Gruppe [10.1007/s00421-025-05978-w, 10.1371/journal.pone.0064319] | bedingt: Nur mit demselben Gerät |
| `ksat_karate` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Nur sechs Personen veröffentlicht, gezeigt wird erst ab 30 (BEDARF-98.md, Rang 85) [10.3389/fspor.2024.1433117] | bedingt: Der Test nennt weder Schlag- und Trittfolge noch Stufen; nur bei gleichem Ablauf |
| `force_velocity_jump_profile` | unzulässig: Kein Vergleich mit anderen möglich, solange der Test so offen ist: Laststufen und Sprungform sind nicht festgelegt | unzulässig: Kein Vergleich mit anderen möglich, solange der Test so offen ist: Laststufen und Sprungform sind nicht festgelegt | unzulässig: Kein Vergleich mit anderen möglich, solange der Test so offen ist: Laststufen und Sprungform sind nicht festgelegt | bedingt: Der Test legt weder Laststufen noch Sprungform fest. Nur mit demselben Gerät |
| `taikt_kick_test` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Nur 22 Personen veröffentlicht, gezeigt wird erst ab 30 (BEDARF-98.md, Rang 86) [10.3389/fphys.2026.1825858] | ja: Gleiche Anleitung genügt |
| `taaa_test` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: TAAA steht für Taekwondo-specific Aerobic-Anaerobic-Agility (Taati u. a. 2022, CC BY); der Ablauf ist vollständig beschrieben. Einen Punktwert kennt die Quelle nicht, die App-Kennzahl «TAAA Score» ist unbelegt. [10.1371/journal.pone.0264910] | unzulässig: Der Punktwert hat in der Quelle keine Rechenregel. Zwei Ergebnisse sind nicht nachweislich dieselbe Grösse (Umstellung auf Tritte je Intervall offen, docs/offen.md) |
| `fencing_endurance_test` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Für die App-Fassung ohne Stufen passt keine Quelle. Werte deutscher Kaderfechter (Ulmer Fassung) stehen nicht unter freier Lizenz, die polnische Fassung nennt den Signaltakt nicht. Neu prüfen, sobald die App ein Stufenprotokoll festlegt [10.18725/oparu-4274] | ja: Gleiche Anleitung genügt |
| `shuttle_5x5m` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | ja: Abstand zum Mittelpunkt der Gruppe, 101 bis 277 Personen je Gruppe [10.3390/ijerph22030417] | bedingt: Nur mit demselben Gerät |
| `lunge_time` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Keine freie Quelle | bedingt: Nur mit demselben Gerät |
| `pencak_silat_agility` | unzulässig: Kein Vergleich mit anderen möglich, solange der Test so offen ist: kein Parcours beschrieben | unzulässig: Kein Vergleich mit anderen möglich, solange der Test so offen ist: kein Parcours beschrieben | unzulässig: Kein Vergleich mit anderen möglich, solange der Test so offen ist: kein Parcours beschrieben | bedingt: Der Test beschreibt keinen Parcours; nur auf demselben Aufbau. Nur mit demselben Gerät |
| `marathon_finish_time` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Entschieden: Wettkampfergebnis, kein Testwert (BEDARF-98.md, Rang 62) [10.3390/ijerph16112022] | bedingt: Strecke, Höhenprofil und Wetter wechseln von Rennen zu Rennen |
| `critical_power_test` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Literatur gibt es reichlich, aber keine Normtabelle [10.3389/fphys.2020.613151] | bedingt: Nur mit demselben Gerät |
| `fv_profile_ergometer` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | ja: Abstand zum Mittelpunkt der Gruppe, 33 bis 158 Personen je Gruppe [10.3389/fpsyg.2021.729247, 10.3389/fphys.2018.01563] | bedingt: Nur mit demselben Gerät |
| `swim_50m` | nein: Keine geprüfte Norm im Bestand | bedingt: Wettkampfergebnisse vorhanden; die Rechte an der Ergebnisdatenbank sind offen [10.1038/s41598-022-13837-3] | nein: Nur Wettkampfdaten, siehe empirischer Vergleich [10.1038/s41598-022-13837-3] | ja: Gleiche Anleitung genügt |
| `tethered_swim_30s` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Freie Studien mit Zugkraft am Seil sind für einen Fremdvergleich zu klein (höchstens 15 je Geschlecht) oder nutzen andere Dauer bzw. Teilbewegung. Die Kraftwerte hängen zudem vom Aufbau ab [10.1371/journal.pone.0339480] | bedingt: Nur mit demselben Gerät |
| `triathlon_sprint_time` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Für Altersklassen/Freizeit keine frei nutzbare Verteilung gefunden; die gelesene CC-BY-Arbeit betrifft nur Profis. Eigenvergleich beibehalten (Kurs, Distanz, Windschattenregel) [10.3389/fphys.2021.654552] | bedingt: Strecke, Höhenprofil und Wetter wechseln von Rennen zu Rennen |
| `triathlon_olympic_time` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Gelesen/gefunden nur Elite-Auswertungen (CC BY); keine frei nutzbaren Altersklassen-Werte. Eigenvergleich beibehalten [10.3389/fphys.2021.654552] | bedingt: Strecke, Höhenprofil und Wetter wechseln von Rennen zu Rennen |
| `whole_body_isometric_force` | unzulässig: Kein Vergleich mit anderen möglich, solange der Test so offen ist: Position, Gelenkwinkel und Gerät sind nicht festgelegt | unzulässig: Kein Vergleich mit anderen möglich, solange der Test so offen ist: Position, Gelenkwinkel und Gerät sind nicht festgelegt | unzulässig: Kein Vergleich mit anderen möglich, solange der Test so offen ist: Position, Gelenkwinkel und Gerät sind nicht festgelegt | bedingt: Der Test legt weder Position noch Gelenkwinkel noch Gerät fest. Nur mit demselben Gerät |
| `single_leg_hop` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Das Zusatzmaterial von Leister 2018 beschreibt das Protokoll vollständig: mindestens 3 Probeversuche, 3 gültige Maximalversuche je Bein, Armschwung frei, Messung Zehe bis Ferse, Mittel der gültigen Versuche [10.1007/s11332-017-0410-5] | ja: Gleiche Anleitung genügt |
| `row_500m` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Passend: 500-m-Werte für 196 inaktive Studentinnen (Polen), aber CC BY-NC-ND – nur Fundstelle. Für Männer eine nicht gelesene Schwesterarbeit (NC-ND) [10.5604/20831862.1133936] | ja: Gleiche Anleitung genügt |
| `row_30s_power` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Zwei relevante Quellen für männliche Ruderer: n=38 (Lizenz widersprüchlich) und n=297 Nachwuchs 12–18 J. (nur Abstract, Bezahlschranke) [10.2478/hukin-2014-0041] | ja: Gleiche Anleitung genügt |
| `run_1000m` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Rohzeiten nicht einsehbar; in zwei verwandten Dateien desselben Tests sind die Sekunden beschädigt. Gesperrt, bis die Rohzeiten geprüft sind [10.1038/s41598-023-31190-x] | ja: Gleiche Anleitung genügt |
| `yo_yo_ir1` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Übersicht geprüft; Studien stehen mehrfach in einer Gruppe, Personen je Studie fehlen, deshalb kein Vergleich [10.3389/fphys.2018.00870] | ja: Gleiche Anleitung genügt |
| `repeated_sprint_ability` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Für 6×30 m gerade mit 20 s Pause (App) fand sich keine freie Norm. Der im Männerfussball häufigste Test ist 6×40 m mit Wende (20+20) und 20 s passiver Pause; ein CC-BY-Review listet dafür Mittel ± SD aus acht Elitestudien. [10.1007/s40279-025-02188-4] | bedingt: Nur mit demselben Gerät |
| `approach_vertical_jump` | nein: Keine geprüfte Norm im Bestand | bedingt: Perzentile aus dem NBA Draft Combine (n = 1048); die Nutzungsbedingungen der Datenquelle sind enger als die Lizenz des Artikels [10.47206/ijsc.v6i1.496] | nein: Nur Wettkampfdaten, siehe empirischer Vergleich [10.47206/ijsc.v6i1.496] | bedingt: Nur mit demselben Gerät |
| `ckcuest` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Teixeira u. a. (CC BY 4.0, vierfach belegt) passt nahe: 92 statt 91,4 cm, 15 s, ein Übungs- und drei Wertungsversuche, 30 s Pause, Mittelwert, Frauen mit gebeugten Beinen [10.1590/s1980-657420220009921] | ja: Gleiche Anleitung genügt |
| `modified_push_up_test` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | ja: Abstand zum Mittelpunkt der Gruppe, 32 bis 96 Personen je Gruppe [10.1186/s13102-016-0059-4] | ja: Gleiche Anleitung genügt |
| `eccentric_adductor_strength` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Zwei freie niederländische Quellen beschreiben die Messung gut (Seitlage, Dynamometer 8 cm über dem Außenknöchel), ihre Zahlen tragen aber keine Norm: Bei den Fußballerinnen zählt n Untersuchungen statt Personen, bei den Hockeyspielern widersprechen sich die Streuungen. [10.1016/j.ptsp.2024.06.005] | bedingt: Nur mit demselben Gerät |
| `isometric_adduction_single_leg` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Zwei freie Quellen in Rückenlage, beide in Nm/kg, aber keine mit belastbaren absoluten Werten [10.1186/s13102-024-00838-0] | bedingt: Nur mit demselben Gerät |
| `isometric_mid_thigh_pull` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Zwei freie Quellen (CC BY) mit Werten: Perzentile einer kleinen Gruppe trainierter CrossFit-Athleten auf der Kraftmessplatte (41 m, 31 w) und Mittel/SD einer gesunden Schweizer Bevölkerungsstichprobe ab 20 Jahren mit Zugdynamometer bei 110° Kniewinkel, bezogen auf fettfreie Masse [10.3390/jfmk11010118] | bedingt: Nur mit demselben Gerät |
| `multiple_jump_test` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Ausgeblendet am 23.12.2026, bis der Betreiber entscheidet: Die Quelle wertet den besten von drei Sätzen, die App führt nur einen Satz [10.3390/sports14110482] | bedingt: Nur mit demselben Gerät |
| `deadlift_3rm_aft` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Belegt, aber noch nicht eingebaut. Für Frauen 18–29 Jahre freie Werte (CC0, 83 Kadettinnen), erste Disziplin und damit ausgeruht. Männer dort durch die Obergrenze von 340 lb verfälscht. Nur für Ergebnisse mit höchstens zwei Wertungsversuchen. [10.1371/journal.pone.0283566] | ja: Gleiche Anleitung genügt |
| `strength_5rm` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Keine Vergleichswerte für die Summe oder die Einzellifts als direktes 5RM unter passendem Protokoll gefunden | ja: Gleiche Anleitung genügt |
| `strength_3rm` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Für die 3RM-Summe der drei Langhantel-Lifts keine Quelle [10.1371/journal.pone.0283566] | ja: Gleiche Anleitung genügt |
| `strength_10rm` | bedingt: Verteilung vorhanden, gesperrt: Protokoll weicht ab [10.47206/ijsc.v1i1.40] | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Ausgeblendet am 23.12.2026, bis der Betreiber entscheidet: Die Quelle (nur Bankdrücken) beschreibt den Suchweg zum Gewicht, die App legt ihn nicht fest [10.47206/ijsc.v1i1.40] | bedingt: Nur bei gleicher Kniebeuge- und Drückvariante; beide sind frei wählbar |
| `hyrox_half_sim` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Eigenes Format (4 × 1 km + verkürzte Stationen); keine Studie dazu gefunden. Daten voller HYROX-Rennen sind nicht übertragbar | bedingt: Nur bei gleichem Aufbau und gleichen Lasten. Nur mit demselben Gerät |
| `gpp_circuit` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Eigener Zirkel; keine Studie zu 3 × (10 Goblet Squats, 10 Liegestütze, 250 m Rudern) gefunden | ja: Gleiche Anleitung genügt |
| `hr_recovery_60s` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Für die Intervallbelastung der App gibt es keine Referenzwerte. Freie Mittelwerte nur nach dem Bruce-Laufbandtest, ohne Personenzahl der Teilgruppe [10.3389/fphys.2024.1437962] | bedingt: Nur mit demselben Gerät |
| `opener_simulation` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Aus gemeinfreien Wettkampfdaten lässt sich der Anteil gültiger Erstversuche berechnen [10.1519/jsc.0000000000005276] | bedingt: Nur vier mögliche Werte (0 bis 3): eine Veränderung lässt sich kaum von Zufall trennen |
| `critical_speed_run` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Zwei Arbeiten prüfen einen 10-min-Laufbandtest und messen zum Vergleich auf der Bahn über 1200, 2400 und 3600 m, das sind die Beispielstrecken der App: Follador 2020 (42 Läufer, Läufe an getrennten Tagen) und Barbosa 2025 (10.1016/j.jbmt.2024.12.027, 43 Marathon-Freizeitläufer). Nur die Kurzfassungen gelesen; Werte dort nicht nach Geschlecht getrennt, keine offene Lizenz [10.1080/02640414.2020.1847504] | ja: Gleiche Anleitung genügt |
| `run_3min_all_out` | bedingt: Zwei Normarbeiten bekannt, nur als Abstract gelesen [10.1007/s00421-020-04325-5] | nein: Kein geeigneter Datensatz im Bestand | bedingt: Zwei Normarbeiten zum 3MT-Lauf (Kramer 2018 Rugby; Kramer 2020 Sportler/Nichtsportler), beide geschlossen und nur als Abstract gelesen. Gelesene freie 3MT-Arbeiten haben zu kleine Gruppen [10.1007/s00421-020-04325-5] | ja: Gleiche Anleitung genügt |
| `run_5min_mas` | bedingt: Normarbeit bekannt (Perzentile, Hochschulalter), Volltext nicht abrufbar [Samardzija 1988, Loma Linda University (ohne DOI)] | nein: Kein geeigneter Datensatz im Bestand | bedingt: Es gibt eine Normarbeit: Samardzija 1988 (Masterarbeit, Loma Linda University; 195 Männer, 191 Frauen im Hochschulalter, Perzentile), sie hat keine DOI. Der Volltext war nicht abrufbar, eine offene Lizenz fehlt. Berthon 1997 (10.1007/s004210050153) belegt nur das Verfahren [Samardzija 1988, Loma Linda University (ohne DOI)] | ja: Gleiche Anleitung genügt |
| `bronco_shuttle_1200m` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | ja: Abstand zum Mittelpunkt der Gruppe, 31 bis 80 Personen je Gruppe [10.1519/jsc.0000000000005381] | ja: Gleiche Anleitung genügt |
| `ift_30_15` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Gelesene freie Quellen nennen keine zeigbaren Werte. Die Metaanalyse zum Frauenfussball (10.1007/s40279-025-02251-0) nennt für diesen Test keine Personenzahl und enthält drei zurückgezogene Studien, deshalb nur Fundstelle (zweitlesung/entscheide.md) [10.3389/fphys.2016.00510] | ja: Gleiche Anleitung genügt |
| `vt1_talk_test` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Keine Normen für das Tempo der ersten erschwerten Stufe gefunden. Mehrere Laufbandarbeiten (n = 15 bis 28) berichten Intensität je Sprechstufe, nicht das Tempo als Norm [10.1007/s40279-022-01690-3] | ja: Gleiche Anleitung genügt |
| `ruffier_dickson_test` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Die Formeln der App (Ruffier (P0+P1+P2−200)/10, Dickson ((P1−70)+2(P2−P0))/10) stimmen mit der gelesenen Fachliteratur überein [10.1371/journal.pone.0168154] | ja: Gleiche Anleitung genügt |
| `margaria_kalamen_stair` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Freie Werte nur aus litauischen Eliteathleten-Studien mit unbeschriebenem Treppenprotokoll und gemischten bzw. genetisch geteilten Gruppen; ältere Normarbeit (Mayhew 1991) nicht zugänglich [10.1186/1471-2156-15-58] | bedingt: Nur mit demselben Gerät |
| `flying_sprint_20m` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Freie Arbeiten gibt es, aber mit Gruppen unter 30, nur als Kurven, mit widersprüchlichen Zeilen oder mit unklarem Anlauf. Keine belastbare Vergleichstabelle. [10.3390/sports7020046] | bedingt: Nur mit demselben Gerät |
| `drop_jump_rsi` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Für den beidbeinigen Drop Jump aus 30 cm wurde keine freie Vergleichstabelle gefunden; die Lesinski-Werte bleiben gesperrt [10.3390/sports14010015] | bedingt: Nur mit demselben Gerät. Nur bei gleicher Vorgabe (Fallhöhe (Box)) |
| `five_bound_test` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Die Studierendenwerte aus Tunesien sind frei, aber die Tabelle ist in sich unstimmig und der Start weicht ab. Die Jugendwerte (Handball, Basketball) nennen kein n je Zelle. [10.1186/s13102-021-00376-z] | ja: Gleiche Anleitung genügt |
| `bosco_jump_60s` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Für 60 s mit Händen an den Hüften und etwa 90° Kniebeugung liegt keine freie Normtabelle vor. Die passenden Arbeiten sind nur als Abstract gelesen, die Originalarbeit von 1983 gar nicht [10.3389/fphys.2018.00543] | bedingt: Nur mit demselben Gerät |
| `seated_med_ball_throw` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | ja: Abstand zum Mittelpunkt der Gruppe, 70 bis 97 Personen je Gruppe [10.3389/fspor.2021.629453] | bedingt: Nur bei gleicher Vorgabe (Ballgewicht) |
| `plyo_push_up_10s` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Keine frei nutzbare Quelle mit Vergleichswerten gefunden | ja: Gleiche Anleitung genügt |
| `wall_sit_hold` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Kein brauchbarer Vergleich. Die saudische Schülerinnenstudie druckt keine Einheit zum Wandsitz und nennt weder Armhaltung noch Abbruch noch Versuche. [10.7717/peerj.20353] | ja: Gleiche Anleitung genügt |
| `pistol_squat_test` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Keine Norm für maximale saubere Wiederholungen einbeinig zur kniehohen Box gefunden. Nur eine kleine NC-Reliabilitätsstudie mit 30-s-Zeitvorgabe (n=20). [10.26603/ijspt20200388] | ja: Gleiche Anleitung genügt |
| `dips_max_reps` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Eine Studie mit passendem Protokoll (n = 38 trainierte junge Männer, Italien) ist eine Verlagspublikation ohne freie Lizenz, daher keine Zahlen. Eine freie schwedische Turnerstudie passt im Ablauf, hat aber je Gruppe weniger als 30 Personen und zeigt die Werte nur im Diagramm. [10.3233/IES-202206] | ja: Gleiche Anleitung genügt |
| `inverted_row_max_reps` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | ja: Abstand zum Mittelpunkt der Gruppe, 231 bis 370 Personen je Gruppe [National Center for Health Statistics (2013), NCHS Data Brief 139, https://www.cdc.gov/nchs/data/databriefs/db139.pdf, gemeinfrei] | ja: Gleiche Anleitung genügt |
| `copenhagen_adductor_hold` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Nur eine Haltezeit-Studie an Profi-Balletttänzern gefunden (CC BY), aber andere Ausführung (beide Füße klemmen den Stepper) und Deckel bei 46 s. [10.1186/s13102-026-01836-0] | ja: Gleiche Anleitung genügt |
| `single_leg_hamstring_bridge` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Freie Mittelwerte griechischer Fußballer liegen vor, wurden aber am Ende einer langen Testreihe erhoben, teils nach anderen Ausdauertests bis zur Erschöpfung. Das ist kein ehrlicher Vergleich für einen frischen Einzeltest. [10.3390/sports13090295] | ja: Gleiche Anleitung genügt |
| `fv_profile_jump` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Jiménez-Reyes 2018 (CC BY, 553 Sportler) nutzt genau Samozino-Methode, SJ 90°/2 s und den Abdruckweg der App, aber 5–8 Zusatzlasten statt 1–2. Mit einem Mehrlast-Modus werden F0, v0 und Pmax nach Sportart/Niveau als Orientierung verfügbar, meist mit n < 30. Das heutige 2–3-Punkte-Profil passt nicht [10.7717/peerj.5937] | bedingt: Nur mit demselben Gerät |
| `sandbag_lunges_100m` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Nur HYROX-Rennzeiten (vorermüdet, divisionsabhängige Last). Kein frischer 100-m-Test mit Normen gefunden [10.3389/fphys.2025.1519240] | bedingt: Nur bei gleicher Vorgabe (Gewicht) |
| `burpee_test_3min` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Gefundene freie Quelle nennt nur Reliabilität oder Gültigkeit, keine Vergleichswerte | ja: Gleiche Anleitung genügt |
| `sprawl_test_60s` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Keine Werte für 60 s Sprawls gefunden. Nächste Quelle: 15-s-Beinabwehrtest ohne Partner (LD15, Bai u. a. 2024, CC BY, 28 Elite-Ringerinnen), gleiche Bewegung, aber ein Viertel der Dauer [10.5114/jhk/187855] | ja: Gleiche Anleitung genügt |
| `casualty_drag_20m` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Britische Heereswerte und tschechische Rohdaten für 20 m mit 110 kg sind frei, aber vorermüdet, mit Gefechtsausrüstung und (Heer) ohne Trennung der Geschlechter. Kein ehrlicher Vergleich möglich. [10.1002/ejsc.12227] | bedingt: Nur bei gleicher Vorgabe (Gewicht) |
| `shuttle_4x10m` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | bedingt: Variante mit Schwammwechsel; die App läuft ohne [10.3389/fpsyg.2021.627834] | bedingt: Nur mit demselben Gerät |
| `agility_505` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Bewusst ohne Norm. Ablauf nach 10.3390/sports7010029; die Gruppenmittel dort sind keine Bevölkerungsnorm und nicht übernommen | bedingt: Nur mit demselben Gerät |
| `reaction_simple_tap` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Große freie Web-Stichproben zur Einfachreaktion (CC BY) existieren, aber mit Tastatur oder gemischten Geräten und anderem Ablauf [10.1038/s41514-021-00067-6] | bedingt: Nur mit demselben Gerät |
| `reaction_choice_tap` | nein: Keine geprüfte Norm im Bestand | nein: Kein geeigneter Datensatz im Bestand | nein: Quelle misst etwas anderes: Keine Normen für eine Vier-Felder-Wahlreaktion per Touch gefunden; die freien großen Wahlreaktionsdaten nutzen eine andere Aufgabe, die Vier-Feld-Aufgabe liegt frei nur mit Tastatur und n = 20 vor [10.3389/fnagi.2020.00062] | bedingt: Nur mit demselben Gerät |
