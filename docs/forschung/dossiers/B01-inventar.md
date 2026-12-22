# B01 – Inventar: Leistungstests im Katalog

Stand: 22.12.2026. Erzeugt von einem Skript aus dem Testkatalog (`src/data/testCatalog*.ts`), dem App-Protokoll (`src/data/testProcedure.ts`, `src/data/testProcedureLibrary.ts`) und den Referenzdateien (`src/data/references.ts`, `src/data/referencesWithdrawn.ts`). Keine Quelle wurde gelesen; keine Zahl aus Referenzen ist in diesem Dossier enthalten.

## Gesamtzahlen

| Größe | Wert |
|---|---|
| Tests im Katalog (eindeutige Kennungen) | 160 |
| Tests mit eigenem App-Protokoll (spezifisch) | 88 |
| Tests nur mit generischem Protokoll (aus dem Testmodus abgeleitet) | 72 |
| Tests mit mindestens einem aktiven Fremdvergleich (`REFERENCES`) | 2 |
| Tests ohne aktiven Fremdvergleich | 158 |
| Aktive Fremdvergleich-Einträge gesamt (`REFERENCES`) | 47 |
| Tests mit zurückgezogener/gesperrter Norm (`referencesWithdrawn.ts`) | 16 |
| Gesperrte Einträge gesamt (`WITHHELD_REFERENCES`, inkl. Basis, erweitert, zurückgezogen) | 66 |
| Zurückgezogene Einträge gesamt (`WITHDRAWN_REFERENCES`) | 31 |

Verteilung nach Bereich (`category`): endurance: 45, max_strength: 20, strength_endurance: 28, agility: 7, power: 23, speed: 9, conditioning: 28.

## Abweichungen von WISSENSCHAFT.md §1

WISSENSCHAFT.md nennt: 160 Tests, 17 Tests mit Fremdvergleich, 2 unabhängig zweitgelesen, 143 ohne (bzw. Referenzbasis 76 Einträge / 17 Fundstellen).

- **Tests: 160 = 160.** Stimmt.
- **Fremdvergleich: 2 statt 17.** Die Zahl 17 in §1 bezieht sich laut WISSENSCHAFT.md auf Vergleiche in der App („irgendein Fremdvergleich ausgewählt“). Der Katalog-Abgleich über `REFERENCES` ergibt 2 Tests mit mindestens einem Eintrag, und 47 Einträge insgesamt. Die Abweichung ist nicht erklärbar, ohne die Auswahllogik der App zu prüfen (Anzeige je Geschlecht, Alter, Sportart). Offen.
- **Ohne Fremdvergleich: 158 statt 143.** Folgt aus der obigen Zahl (160 − 2), nicht aus §1.
- **Zweitlesung (2):** Nicht im Katalog ablesbar. Der Katalog enthält keine Zweitlesungs-Markierung; diese Zahl ist aus den Referenzdateien nicht prüfbar.
- **Referenzbasis 76 / 17 Fundstellen:** Nicht gezählt; `referenceBase/` wird hier nicht ausgewertet (eigene Prüfung `npm run check:refbase`).

Die Zahl der Fremdvergleich-Einträge in `REFERENCES` (47) enthält auch Einträge aus `referenceBase` (Basis). Die Zahl der Tests mit Fremdvergleich ist daher nicht identisch mit der Zahl der Quellen.

## Tabelle je Test

Spalten: Kennung (Slug), Name (de), Bereich (category), Dimension, App-Protokoll (spezifisch / generisch), Fremdvergleich (Anzahl aktiver Einträge in `REFERENCES`), gesperrt (Kennungen aus `WITHDRAWN_REFERENCES`; in Klammern Anzahl weiterer gesperrter Einträge in `WITHHELD_REFERENCES`).

| Kennung | Name | Bereich | Dimension | App-Protokoll | Fremdvergleich | gesperrt |
|---|---|---|---|---|---|---|
| `cooper_12min` | Cooper-Test (12 Minuten) | endurance | endurance | spezifisch | 0 | 16: yanez-vo2, schick-mma, cooper-1968, srivastava-male, srivastava-female, dugas-aktiv, judo-band, bjj-band, silat-bumi, silat-unja, hagan-marathon, gough-vo2, kirk-boxen, kirk-ringen, kirk-taekwondo, chaabene-karate |
| `beep_test_20m` | 20 m Shuttle Run (Beep-Test) | endurance | endurance | spezifisch | 0 | 15: yanez-vo2, schick-mma, srivastava-male, srivastava-female, dugas-aktiv, judo-band, bjj-band, silat-bumi, silat-unja, hagan-marathon, gough-vo2, kirk-boxen, kirk-ringen, kirk-taekwondo, chaabene-karate |
| `row_2000m` | 2000 m Rudern | endurance | endurance | spezifisch | 0 | – |
| `back_squat_1rm` | Kniebeuge (Back Squat) 1RM | max_strength | max_strength | spezifisch | 0 | – |
| `deadlift_1rm` | Kreuzheben (Deadlift) 1RM | max_strength | max_strength | spezifisch | 0 | – |
| `bench_press_1rm` | Bankdrücken (Bench Press) 1RM | max_strength | max_strength | spezifisch | 0 | – |
| `clean_and_jerk_1rm` | Umsetzen und Stossen (Clean & Jerk) | max_strength | max_strength | spezifisch | 0 | – |
| `snatch_1rm` | Reissen (Snatch) | max_strength | max_strength | spezifisch | 0 | – |
| `bear_complex` | Bear Complex (Maximallast) | strength_endurance | strength_endurance | generisch | 0 | – |
| `cindy_20min_amrap` | Cindy (20 Min AMRAP) | strength_endurance | strength_endurance | generisch | 0 | – |
| `assault_bike_10min_cal` | Assault Bike — 10 Minuten | strength_endurance | strength_endurance | generisch | 0 | – |
| `illinois_agility` | Illinois Agility Test | agility | agility | spezifisch | 0 | – |
| `standing_broad_jump` | Standweitsprung | power | power | spezifisch | 0 | – |
| `sprint_10m` | 10 m Sprint | speed | power | spezifisch | 0 | 1: cinarli-10m |
| `sprint_20m` | 20 m Sprint | speed | power | spezifisch | 0 | – |
| `sprint_30m` | 30 m Sprint | speed | power | spezifisch | 0 | – |
| `sprint_40yd` | 40 Yards Sprint | speed | power | spezifisch | 0 | – |
| `shuttle_5_10_5` | 5-10-5 Shuttle (Pro Agility) | agility | agility | spezifisch | 0 | – |
| `t_test_agility` | T-Test | agility | agility | spezifisch | 0 | – |
| `countermovement_jump` | Countermovement Jump | power | power | spezifisch | 0 | 1: yanez-cmj |
| `squat_jump` | Squat Jump | power | power | spezifisch | 0 | 1: yanez-sj |
| `vertical_jump_reach` | Vertikalsprung (Reichhöhe) | power | power | spezifisch | 0 | – |
| `repeated_jump_15s` | Wiederholungssprünge 15 s | power | power | generisch | 0 | – |
| `overhead_press_1rm` | Schulterdrücken (Overhead Press) | max_strength | max_strength | spezifisch | 0 | – |
| `clean_1rm` | Umsetzen (Clean) | max_strength | max_strength | spezifisch | 0 | – |
| `pull_up_max_reps` | Klimmzüge maximal | strength_endurance | relative_strength | spezifisch | 0 | 1: yanez-pullup |
| `weighted_pull_up_1rm` | Klimmzug mit Zusatzgewicht | max_strength | relative_strength | spezifisch | 0 | – |
| `run_1_5_mile` | 1,5 Meilen Lauf (2414 m) | endurance | endurance | spezifisch | 0 | – |
| `run_5k` | 5 km Lauf | endurance | endurance | spezifisch | 0 | – |
| `fran` | Fran (21-15-9) | conditioning | strength_endurance | generisch | 0 | – |
| `grace` | Grace (30 Clean & Jerks) | conditioning | strength_endurance | generisch | 0 | – |
| `murph` | Murph | conditioning | strength_endurance | generisch | 0 | – |
| `special_judo_fitness_test` | Special Judo Fitness Test | conditioning | strength_endurance | spezifisch | 4 | – (+3 in WITHHELD) |
| `grip_strength` | Griffkraft (Handdynamometer) | max_strength | relative_strength | spezifisch | 43 | 1: grip-bjj |
| `grip_hang_time` | Hang am gestreckten Arm | strength_endurance | strength_endurance | generisch | 0 | 1: diaz-hang |
| `repeated_throws_30s` | Wiederholte Würfe 30 s | conditioning | strength_endurance | generisch | 0 | – |
| `punch_test_60s` | Schlagtest 60 s | conditioning | strength_endurance | generisch | 0 | – |
| `kick_test_60s` | Tritttest 60 s | conditioning | strength_endurance | generisch | 0 | – |
| `plank_hold` | Unterarmstütz (isometrisch) | strength_endurance | strength_endurance | spezifisch | 0 | 1: aft-plank-hold |
| `farmers_carry` | Farmers Carry | strength_endurance | strength_endurance | generisch | 0 | – |
| `sled_push` | Sled Push | strength_endurance | strength_endurance | spezifisch | 0 | – |
| `sled_drag` | Sled Drag / Ziehen | strength_endurance | strength_endurance | generisch | 0 | – |
| `stair_climb` | Treppensteigen unter Last | strength_endurance | strength_endurance | generisch | 0 | – |
| `loaded_march` | Marsch unter Last | strength_endurance | strength_endurance | generisch | 0 | – |
| `wall_balls_75` | Wall Balls (75 Wdh.) | strength_endurance | strength_endurance | spezifisch | 0 | – |
| `burpee_broad_jump_80m` | Burpee Broad Jump 80 m | conditioning | strength_endurance | generisch | 0 | – |
| `row_1000m` | 1000 m Rudern | conditioning | strength_endurance | spezifisch | 0 | – |
| `run_10k` | 10 km Lauf | endurance | endurance | spezifisch | 0 | – |
| `threshold_run_30min` | 30-Minuten-Schwellentest | endurance | endurance | generisch | 0 | – |
| `ftp_20min` | FTP-Test (20 Minuten) | endurance | endurance | spezifisch | 0 | – |
| `ramp_test_bike` | Rampentest (Rad) | endurance | endurance | spezifisch | 0 | 1: gough-ppo |
| `peak_power_5s` | Spitzenleistung 5 s | power | power | generisch | 0 | – |
| `wingate_30s` | Wingate-Test (30 s) | power | power | spezifisch | 0 | – |
| `lactate_step_test` | Laktatstufentest | endurance | endurance | generisch | 0 | – |
| `swim_100m` | 100 m Schwimmen | endurance | power | spezifisch | 0 | – |
| `swim_400m` | 400 m Schwimmen | endurance | endurance | generisch | 0 | – |
| `swim_incremental` | Inkrementeller Schwimmtest | endurance | endurance | spezifisch | 0 | – |
| `brick_bike_run` | Brick-Test (Rad auf Lauf) | endurance | endurance | generisch | 0 | – |
| `hyrox_simulation` | HYROX-Simulation | endurance | strength_endurance | spezifisch | 0 | – |
| `combat_rounds` | Kampfsport-Runden | conditioning | strength_endurance | generisch | 0 | – |
| `special_wrestling_fitness_test` | Special Wrestling Fitness Test | conditioning | strength_endurance | spezifisch | 0 | – (+2 in WITHHELD) |
| `uchi_komi_fitness_test` | Uchi-komi Fitness Test | conditioning | strength_endurance | generisch | 0 | – |
| `jjapt` | JJAPT (BJJ-Anaerobtest) | conditioning | strength_endurance | generisch | 0 | – |
| `punch_test_180s` | Schlagtest über 3 Minuten | conditioning | strength_endurance | spezifisch | 0 | – |
| `grappling_circuit_5min` | Grappling-Zirkel 5 Minuten | conditioning | strength_endurance | generisch | 0 | – |
| `fatigue_circuit_4x30s` | Ermüdungszirkel 4 × 30 s | conditioning | strength_endurance | generisch | 0 | – |
| `rope_climb` | Seilklettern | strength_endurance | strength_endurance | generisch | 0 | – |
| `rope_skipping_3min` | Seilspringen 3 Minuten | conditioning | strength_endurance | generisch | 0 | – |
| `ski_erg_1000m` | Ski-Ergometer 1000 m | endurance | endurance | spezifisch | 0 | – |
| `crawl_30m` | Kriechen 30 m | conditioning | strength_endurance | generisch | 0 | – |
| `obstacle_course_sim` | Hindernisbahn | conditioning | strength_endurance | generisch | 0 | – |
| `uphill_run_test` | Bergauflauf | endurance | endurance | generisch | 0 | – |
| `downhill_run_test` | Bergablauf | endurance | endurance | generisch | 0 | – |
| `hr_drift_test` | Herzfrequenzdrift | endurance | endurance | generisch | 0 | – |
| `submax_efficiency_bike` | Submaximaler Effizienztest | endurance | endurance | generisch | 0 | – |
| `repeated_sprint_bike` | Wiederholter Sprint auf dem Rad | conditioning | power | generisch | 0 | – |
| `swim_100m_backstroke` | Rücken 100 m | endurance | endurance | generisch | 0 | – |
| `swim_100m_breaststroke` | Brust 100 m | endurance | endurance | generisch | 0 | – |
| `swim_100m_butterfly` | Schmetterling 100 m | endurance | endurance | generisch | 0 | – |
| `swim_css_test` | Kritische Schwimmgeschwindigkeit (CSS) | endurance | endurance | spezifisch | 0 | 1: css-stufen |
| `gi_grip_hang` | Griffausdauer am Anzug | strength_endurance | strength_endurance | generisch | 0 | 3: diaz-gi, follmer-gi, franchini-gi |
| `hand_release_push_up` | Liegestütz mit Handlösen | strength_endurance | strength_endurance | spezifisch | 0 | 1: aft-hand-release-push-up |
| `sprint_drag_carry` | Sprint-Drag-Carry | conditioning | strength_endurance | spezifisch | 0 | 1: aft-sprint-drag-carry |
| `run_2_mile` | 2-Meilen-Lauf | endurance | endurance | spezifisch | 0 | 1: aft-run-2-mile |
| `judogi_chin_up_reps` | Judogi-Klimmzug (dynamisch) | strength_endurance | strength_endurance | spezifisch | 0 | – |
| `judogi_chin_up_hold` | Judogi-Klimmzug (isometrisch) | strength_endurance | strength_endurance | spezifisch | 0 | – |
| `chin_up_max_reps` | Klimmzug im Untergriff (maximal) | strength_endurance | relative_strength | spezifisch | 0 | – |
| `mcgill_flexor_endurance` | Rumpfbeuger-Ausdauer (McGill) | strength_endurance | strength_endurance | spezifisch | 0 | – |
| `side_plank_endurance` | Seitstütz-Ausdauer | strength_endurance | strength_endurance | spezifisch | 0 | – |
| `trunk_extension_endurance` | Rumpfstrecker-Ausdauer | strength_endurance | strength_endurance | spezifisch | 0 | – |
| `reactive_agility_test` | Reactive Agility Test | agility | agility | spezifisch | 0 | – |
| `trunk_peak_torque` | Rumpf-Spitzendrehmoment | max_strength | max_strength | spezifisch | 0 | – |
| `peak_punch_force` | Maximale Schlagkraft | power | power | spezifisch | 0 | – |
| `powerkube_punch_power` | Schlagleistung (PowerKube) | power | power | spezifisch | 0 | – |
| `vo2max_ergospirometry` | VO₂max (Spiroergometrie) | endurance | endurance | spezifisch | 0 | 15: yanez-vo2, schick-mma, srivastava-male, srivastava-female, dugas-aktiv, judo-band, bjj-band, silat-bumi, silat-unja, hagan-marathon, gough-vo2, kirk-boxen, kirk-ringen, kirk-taekwondo, chaabene-karate |
| `ksat_karate` | Karate Specific Aerobic Test (KSAT) | endurance | endurance | spezifisch | 0 | – |
| `force_velocity_jump_profile` | Kraft-Geschwindigkeits-Sprungprofil (Messsystem) | power | power | spezifisch | 0 | – |
| `taikt_kick_test` | TAIKT (Taekwondo-Kicktest) | conditioning | strength_endurance | spezifisch | 0 | – |
| `taaa_test` | TAAA-Test (Taekwondo) | conditioning | endurance | spezifisch | 0 | – |
| `fencing_endurance_test` | Fencing Endurance Test (FET) | endurance | endurance | spezifisch | 0 | – |
| `shuttle_5x5m` | 5×5-m-Shuttle | agility | agility | spezifisch | 0 | – |
| `lunge_time` | Ausfallzeit (Fechten) | speed | power | spezifisch | 0 | – |
| `pencak_silat_agility` | Agility-Test (Pencak Silat) | agility | agility | spezifisch | 0 | – |
| `marathon_finish_time` | Marathon-Zielzeit | endurance | endurance | spezifisch | 0 | – |
| `critical_power_test` | Critical-Power-Test | endurance | endurance | spezifisch | 0 | – |
| `fv_profile_ergometer` | Kraft-Geschwindigkeits-Profil (Ergometer) | power | power | spezifisch | 0 | – |
| `swim_50m` | 50 m Freistil auf Zeit | endurance | power | spezifisch | 0 | – |
| `tethered_swim_30s` | Zugleinen-Schwimmen (30 s maximal) | power | power | spezifisch | 0 | – |
| `triathlon_sprint_time` | Sprint-Triathlon (Gesamtzeit) | endurance | endurance | spezifisch | 0 | – |
| `triathlon_olympic_time` | Olympische Distanz (Gesamtzeit) | endurance | endurance | spezifisch | 0 | – |
| `whole_body_isometric_force` | Ganzkörper-Isometrik-Kraft | max_strength | max_strength | spezifisch | 0 | – |
| `single_leg_hop` | Einbeinsprung auf Weite | power | power | spezifisch | 0 | – |
| `row_500m` | 500 m Ergometer auf Zeit | endurance | power | spezifisch | 0 | – |
| `row_30s_power` | 30-s-Anaerobe Leistung (Ruderergometer) | power | power | spezifisch | 0 | – |
| `run_1000m` | 1000-m-Lauf | endurance | endurance | spezifisch | 0 | – |
| `yo_yo_ir1` | Yo-Yo Intermittent Recovery Test, Stufe 1 | endurance | endurance | spezifisch | 0 | – |
| `repeated_sprint_ability` | Repeated Sprint Ability (6 × 30 m) | speed | power | spezifisch | 0 | – |
| `approach_vertical_jump` | Sprunghöhe mit Anlauf | power | power | spezifisch | 0 | – |
| `ckcuest` | Liegestütz-Berührungstest (CKCUEST) | strength_endurance | strength_endurance | spezifisch | 0 | – |
| `modified_push_up_test` | Modifizierter Liegestütztest | strength_endurance | strength_endurance | spezifisch | 0 | – |
| `eccentric_adductor_strength` | Exzentrische Adduktorenkraft | max_strength | max_strength | spezifisch | 0 | – |
| `isometric_adduction_single_leg` | Isometrische Adduktion (ein Bein) | max_strength | max_strength | spezifisch | 0 | – |
| `isometric_mid_thigh_pull` | Isometric Mid-Thigh Pull (IMTP) | max_strength | max_strength | spezifisch | 0 | – |
| `multiple_jump_test` | Multiple-Jump-Test (10 Sprünge) | power | power | spezifisch | 0 | – |
| `deadlift_3rm_aft` | Kreuzheben 3RM (AFT-MDL) | max_strength | max_strength | spezifisch | 0 | – |
| `strength_5rm` | 5RM Kniebeuge, Bankdrücken, Kreuzheben | max_strength | max_strength | generisch | 0 | – |
| `strength_3rm` | 3RM Kniebeuge, Bankdrücken, Kreuzheben | max_strength | max_strength | generisch | 0 | – |
| `strength_10rm` | 10RM Kniebeuge- und Drückvariante | max_strength | max_strength | generisch | 0 | – |
| `hyrox_half_sim` | Halb-HYROX-Simulation | endurance | endurance | generisch | 0 | – |
| `gpp_circuit` | Standardisierter GPP-Zirkel | endurance | endurance | generisch | 0 | – |
| `hr_recovery_60s` | Herzfrequenz-Rückgang 60 s | endurance | endurance | generisch | 0 | – |
| `opener_simulation` | Wettkampf-Simulation mit Openern | max_strength | max_strength | generisch | 0 | – |
| `critical_speed_run` | Critical-Speed-Test (2–3 Läufe) | endurance | endurance | generisch | 0 | – |
| `run_3min_all_out` | 3-Minuten-All-Out-Lauf | endurance | endurance | generisch | 0 | – |
| `run_5min_mas` | 5-Minuten-Lauf (MAS) | endurance | endurance | generisch | 0 | – |
| `bronco_shuttle_1200m` | Bronco-Test (1200 m Pendel) | endurance | endurance | generisch | 0 | – |
| `ift_30_15` | 30-15 Intermittent Fitness Test | endurance | endurance | generisch | 0 | – |
| `vt1_talk_test` | Talk-Test (erste Schwelle) | endurance | endurance | generisch | 0 | – |
| `ruffier_dickson_test` | Ruffier-Dickson-Test | conditioning | endurance | generisch | 0 | – |
| `margaria_kalamen_stair` | Margaria-Kalamen-Treppensprint | power | power | generisch | 0 | – |
| `flying_sprint_20m` | Fliegender 20-m-Sprint | speed | power | generisch | 0 | – |
| `drop_jump_rsi` | Drop Jump (Reaktivkraftindex) | power | power | generisch | 0 | – |
| `five_bound_test` | Fünfersprung (5-Bound-Test) | power | power | generisch | 0 | – |
| `bosco_jump_60s` | Bosco-Sprungtest (60 s) | power | power | generisch | 0 | – |
| `seated_med_ball_throw` | Medizinballstoss im Sitzen | power | power | generisch | 0 | – |
| `plyo_push_up_10s` | Explosive Liegestütze (10 s) | power | power | generisch | 0 | – |
| `wall_sit_hold` | Wandsitz (90°) | strength_endurance | strength_endurance | generisch | 0 | – |
| `pistol_squat_test` | Einbeinige Kniebeuge (Pistol) | max_strength | relative_strength | generisch | 0 | – |
| `dips_max_reps` | Dips (maximal) | strength_endurance | relative_strength | generisch | 0 | – |
| `inverted_row_max_reps` | Körperrudern (maximal) | strength_endurance | relative_strength | generisch | 0 | – |
| `copenhagen_adductor_hold` | Copenhagen-Adduktorenhalten | strength_endurance | strength_endurance | generisch | 0 | – |
| `single_leg_hamstring_bridge` | Einbeinige Hamstring-Brücke | strength_endurance | strength_endurance | generisch | 0 | – |
| `fv_profile_jump` | Kraft-Geschwindigkeits-Profil (Squat Jump) | power | power | generisch | 0 | – |
| `sandbag_lunges_100m` | Sandbag Lunges 100 m | conditioning | strength_endurance | generisch | 0 | – |
| `burpee_test_3min` | 3-Minuten-Burpee-Test | conditioning | strength_endurance | generisch | 0 | – |
| `sprawl_test_60s` | Sprawl-Test (60 s) | conditioning | strength_endurance | generisch | 0 | – |
| `casualty_drag_20m` | Personenrettung ziehen (20 m) | conditioning | strength_endurance | generisch | 0 | – |
| `shuttle_4x10m` | 4 × 10 m Pendellauf | agility | agility | generisch | 0 | – |
| `reaction_simple_tap` | Einfachreaktion am Bildschirm | speed | agility | spezifisch | 0 | – |
| `reaction_choice_tap` | Wahlreaktion am Bildschirm (4 Felder) | speed | agility | spezifisch | 0 | – |

## Hinweise zum Protokoll

- „Spezifisch“ = Eintrag in `TEST_PROCEDURES` oder vollständiger Eintrag in `LIBRARY_PROCEDURES`. „Generisch“ = Rückfall auf die Vorschrift des Testmodus (`GENERIC`).
- `src/data/testProtocols.ts` enthält keine Tabelle je Test, sondern die Fabrik `strikeTest(...)`; es wird hier nicht als eigene Quelle gezählt.
- Die Protokollabgleiche je Test (passt / weicht ab / unklar) sind nicht Teil dieses Inventars.
