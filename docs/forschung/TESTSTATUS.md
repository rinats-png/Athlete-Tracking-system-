# Status je Test: wissenschaftlicher Fremdvergleich

Erzeugt mit `npm run status:referenzen -- --stand`. Nicht von Hand ändern: «tatsächlich nutzbar» rechnet das Skript mit der Referenzauswahl der App nach, die übrigen Status stehen in `teststatus.json`. Referenzstand 2026-12-22T20:00.

| Status | Tests |
|---|---|
| wissenschaftlicher Fremdvergleich tatsächlich nutzbar | 9 |
| zusätzliche Testvariante möglich | 6 |
| Quelle gefunden, aber nicht ausreichend geprüft | 17 |
| Quelle vorhanden, Protokoll abweichend | 18 |
| Nutzungsstatus ungeklärt | 13 |
| keine Quelle gefunden | 98 |
| **Summe** | **161** |

Nutzbar heisst: Es gibt mindestens eine Personengruppe, für die die App nach einer passend durchgeführten Messung einen Vergleich zeigt. Es heisst nicht, dass jede Person einen bekommt. Bei 5 dieser Tests gibt es eine Stufe, bei 4 nur eine Orientierung oder ein Gruppenmittel.

| Test | Status | Quelle (DOI) | Grund oder Umfang | Zusätzlich nur Angabe |
|---|---|---|---|---|
| `back_squat_1rm` | wissenschaftlicher Fremdvergleich tatsächlich nutzbar | 10.1016/j.jsams.2024.07.005 | Stufe für m+w 18–79 J. (powerlifting) | – |
| `deadlift_1rm` | wissenschaftlicher Fremdvergleich tatsächlich nutzbar | 10.1016/j.jsams.2024.07.005 | Stufe für m+w 18–79 J. (powerlifting) | – |
| `bench_press_1rm` | wissenschaftlicher Fremdvergleich tatsächlich nutzbar | 10.1016/j.jsams.2024.07.005 | Stufe für m+w 18–79 J. (powerlifting) | – |
| `standing_broad_jump` | wissenschaftlicher Fremdvergleich tatsächlich nutzbar | 10.3390/jfmk11030250, 10.3389/fpubh.2020.00458 | Nur Orientierung oder Gruppenmittel für m+w 9–14 J. (handball); m+w 4–16 J. | – |
| `countermovement_jump` | wissenschaftlicher Fremdvergleich tatsächlich nutzbar | 10.1111/sms.70322, 10.1371/journal.pone.0237423 | Nur Orientierung oder Gruppenmittel für m+w 21–55 J.; m+w 12–15 J. | – |
| `special_judo_fitness_test` | wissenschaftlicher Fremdvergleich tatsächlich nutzbar | 10.3390/sports7080194 | Stufe für m 18+ J. (judo) | – |
| `grip_strength` | wissenschaftlicher Fremdvergleich tatsächlich nutzbar | 10.1371/journal.pone.0113637 | Stufe für m+w 3–17 J. | m+w 18–19 J.; m+w 20+ J. |
| `vo2max_ergospirometry` | wissenschaftlicher Fremdvergleich tatsächlich nutzbar | 10.1007/s00421-025-05978-w, 10.1371/journal.pone.0064319 | Nur Orientierung oder Gruppenmittel für m+w 55–75 J.; m+w 20–90 J. | – |
| `yo_yo_ir1` | wissenschaftlicher Fremdvergleich tatsächlich nutzbar | 10.3389/fphys.2018.00870 | Nur Orientierung oder Gruppenmittel für m+w 16–39 J. (basketball); m 16–39 J. (handball); m+w 16–39 J. (football) | – |
| `wingate_30s` | zusätzliche Testvariante möglich | 10.3389/fphys.2018.01619 | Quelle nutzt 7,5 % der Körpermasse als Bremslast; die App legt die Last nicht fest | – |
| `special_wrestling_fitness_test` | zusätzliche Testvariante möglich | 10.2478/hukin-2022-0069 | Variante mit Wurfpuppe und 20 s Pause; die App wirft am Partner | – |
| `side_plank_endurance` | zusätzliche Testvariante möglich | 10.7717/peerj.14469 | Fussstellung nach McGill (oberer Fuss vor dem unteren) | – |
| `modified_push_up_test` | zusätzliche Testvariante möglich | 10.1186/s13102-016-0059-4 | UKK-Ausführung über 40 s; die App legt Position und Zeit nicht fest | – |
| `isometric_adduction_single_leg` | zusätzliche Testvariante möglich | 10.1371/journal.pone.0275650 | Quelle in Nm/kg; dafür fehlen Hebelarm und Lage | – |
| `shuttle_4x10m` | zusätzliche Testvariante möglich | 10.3389/fpsyg.2021.627834 | Variante mit Schwammwechsel; die App läuft ohne | – |
| `beep_test_20m` | Quelle gefunden, aber nicht ausreichend geprüft | 10.3389/fpsyg.2021.627834 | Zweimal gelesen und entschieden; Einbau oder Bindung steht aus | – |
| `sprint_10m` | Quelle gefunden, aber nicht ausreichend geprüft | 10.3389/fphys.2023.1285952 | Vorlauf 0,5 m wie App; Gruppen nach Reife (APHV), nicht Alter | – |
| `sprint_20m` | Quelle gefunden, aber nicht ausreichend geprüft | 10.3389/fphys.2023.1285952 | Vorlauf 0,5 m wie App; Gruppen nach Reife (APHV), nicht Alter | – |
| `sprint_30m` | Quelle gefunden, aber nicht ausreichend geprüft | 10.3389/fphys.2023.1285952 | Vorlauf 0,5 m wie App; Gruppen nach Reife (APHV), nicht Alter | – |
| `t_test_agility` | Quelle gefunden, aber nicht ausreichend geprüft | 10.1371/journal.pone.0237423 | Kursmaße im Artikel nicht genannt | – |
| `squat_jump` | Quelle gefunden, aber nicht ausreichend geprüft | 10.3390/clinpract14010024 | Gruppen nach Reife, Plausibilität der Arbeit verletzt | – |
| `vertical_jump_reach` | Quelle gefunden, aber nicht ausreichend geprüft | 10.1186/s13102-016-0059-4 | Quelle misst aus dem Stand; App erlaubt auch Anlaufschritt | – |
| `fran` | Quelle gefunden, aber nicht ausreichend geprüft | 10.1186/s40798-018-0156-x | Zweimal gelesen, selbst gemeldete Zeiten; höchstens Orientierung für Männer | – |
| `grace` | Quelle gefunden, aber nicht ausreichend geprüft | 10.1186/s40798-018-0156-x | Last passt; Zeiten selbst gemeldet | – |
| `murph` | Quelle gefunden, aber nicht ausreichend geprüft | 10.3390/sports8070092 | Nur Abstract; Weste nicht genannt | – |
| `straight_punches_30s` | Quelle gefunden, aber nicht ausreichend geprüft | 10.3390/sports12090231 | Nur 12 Elite-Boxer mit eigener Sack- und Handschuhvorgabe; dient als Vorlage für den Aufbau, kein Vergleichswert | – |
| `plank_hold` | Quelle gefunden, aber nicht ausreichend geprüft | 10.3389/fspor.2026.1804617 | Abbruchregel der Quelle nicht beschrieben | – |
| `mcgill_flexor_endurance` | Quelle gefunden, aber nicht ausreichend geprüft | 10.7717/peerj.14469 | Geschlechter in der Quelle zusammen | – |
| `trunk_extension_endurance` | Quelle gefunden, aber nicht ausreichend geprüft | 10.3389/fspor.2026.1804617 | Armhaltung und Abbruchregel nicht beschrieben | – |
| `trunk_peak_torque` | Quelle gefunden, aber nicht ausreichend geprüft | 10.1016/j.jbiomech.2026.113575 | Geschwindigkeit/Richtung in der App offen (nur Abstract) | – |
| `isometric_mid_thigh_pull` | Quelle gefunden, aber nicht ausreichend geprüft | 10.3390/sports13120456 | Nur Abstract; geräteabhängig | – |
| `seated_med_ball_throw` | Quelle gefunden, aber nicht ausreichend geprüft | 10.3389/fspor.2021.629453 | Nur bei 2 kg; 2 statt 3 Versuche, Beinstellung nicht genannt | – |
| `clean_and_jerk_1rm` | Quelle vorhanden, Protokoll abweichend | 10.1371/journal.pone.0238369 | Nur Zweikampf-Total, kein Einzellift | – |
| `snatch_1rm` | Quelle vorhanden, Protokoll abweichend | 10.1371/journal.pone.0238369 | Nur Zweikampf-Total, kein Einzellift | – |
| `illinois_agility` | Quelle vorhanden, Protokoll abweichend | 10.3389/fpsyg.2019.01677 | Quelle läuft mit Ball | – |
| `repeated_jump_15s` | Quelle vorhanden, Protokoll abweichend | 10.3389/fphys.2018.00543 | 30 s statt 15 s | – |
| `peak_power_5s` | Quelle vorhanden, Protokoll abweichend | 10.1371/journal.pone.0307325 | 6 s statt 5 s, anderes Ergometer (nur Abstract) | – |
| `hyrox_simulation` | Quelle vorhanden, Protokoll abweichend | 10.3389/fphys.2026.1847569 | Wettkampfzeiten; Perzentile nur als Abbildung | – |
| `uchi_komi_fitness_test` | Quelle vorhanden, Protokoll abweichend | 10.3389/fpsyg.2022.1059727 | Original: 6 Abschnitte à 20 s mit Judogi-Halten, zwei Uke | – |
| `jjapt` | Quelle vorhanden, Protokoll abweichend | 10.64898/2026.06.24.26356347 | 1-min-Serien mit 45 s Pause statt 180 s (Preprint) | – |
| `swim_100m_backstroke` | Quelle vorhanden, Protokoll abweichend | 10.3389/fspor.2025.1631870 | Wettkampf-Bestzeiten, App Testzeiten | – |
| `swim_100m_breaststroke` | Quelle vorhanden, Protokoll abweichend | 10.3389/fspor.2025.1631870 | Wettkampf-Bestzeiten, App Testzeiten | – |
| `swim_100m_butterfly` | Quelle vorhanden, Protokoll abweichend | 10.3389/fspor.2025.1631870 | Wettkampf-Bestzeiten, App Testzeiten | – |
| `fencing_endurance_test` | Quelle vorhanden, Protokoll abweichend | 10.3390/life15101622 | Abgewandelter FET mit Deckel 15 min | – |
| `single_leg_hop` | Quelle vorhanden, Protokoll abweichend | 10.3390/jcm11010255 | Weite auf Körpermass normiert | – |
| `repeated_sprint_ability` | Quelle vorhanden, Protokoll abweichend | 10.1007/s40279-025-02188-4 | Kein 6 × 30 m gerade mit 20 s Pause | – |
| `approach_vertical_jump` | Quelle vorhanden, Protokoll abweichend | 10.3390/ijerph18168377 | Quelle: Abschlaghöhe über Boden, App: Sprunghöhe | – |
| `ckcuest` | Quelle vorhanden, Protokoll abweichend | 10.12669/pjms.42.3.13281 | 1 statt 3 Versuche | – |
| `hr_recovery_60s` | Quelle vorhanden, Protokoll abweichend | 10.1371/journal.pone.0282058 | Belastung Yo-Yo mit Auslaufen | – |
| `bosco_jump_60s` | Quelle vorhanden, Protokoll abweichend | 10.3389/fphys.2018.00543 | 30 s statt 60 s | – |
| `pull_up_max_reps` | Nutzungsstatus ungeklärt | – | Frühere Norm aus Lizenzgründen zurückgezogen | – |
| `ftp_20min` | Nutzungsstatus ungeklärt | – | Quelle mit Werten vorhanden, aber nicht frei nutzbar oder Lizenz ungeklärt | – |
| `ski_erg_1000m` | Nutzungsstatus ungeklärt | – | Quelle mit Werten vorhanden, aber nicht frei nutzbar oder Lizenz ungeklärt | – |
| `gi_grip_hang` | Nutzungsstatus ungeklärt | – | Klassentabellen nur unter CC BY-NC; Nutzungsanfrage entworfen, nicht versendet | – |
| `hand_release_push_up` | Nutzungsstatus ungeklärt | – | US-Heerestabelle zurückgezogen; Gemeinfreiheit und Protokollfassung ungeprüft | – |
| `sprint_drag_carry` | Nutzungsstatus ungeklärt | – | US-Heerestabelle zurückgezogen; Gemeinfreiheit und Protokollfassung ungeprüft | – |
| `run_2_mile` | Nutzungsstatus ungeklärt | – | US-Heerestabelle zurückgezogen; Gemeinfreiheit und Protokollfassung ungeprüft | – |
| `judogi_chin_up_reps` | Nutzungsstatus ungeklärt | – | Klassentabellen nur unter CC BY-NC; Nutzungsanfrage entworfen, nicht versendet | – |
| `judogi_chin_up_hold` | Nutzungsstatus ungeklärt | – | Klassentabellen nur unter CC BY-NC; Nutzungsanfrage entworfen, nicht versendet | – |
| `tethered_swim_30s` | Nutzungsstatus ungeklärt | – | Quelle mit Werten vorhanden, aber nicht frei nutzbar oder Lizenz ungeklärt | – |
| `deadlift_3rm_aft` | Nutzungsstatus ungeklärt | – | US-Heerestabelle zurückgezogen; Gemeinfreiheit und Protokollfassung ungeprüft | – |
| `vt1_talk_test` | Nutzungsstatus ungeklärt | – | Quelle mit Werten vorhanden, aber nicht frei nutzbar oder Lizenz ungeklärt | – |
| `five_bound_test` | Nutzungsstatus ungeklärt | – | Quelle mit Werten vorhanden, aber nicht frei nutzbar oder Lizenz ungeklärt | – |
| `cooper_12min` | keine Quelle gefunden | 10.1371/journal.pone.0151671 | Gefundene freie Quelle nennt nur Reliabilität oder Gültigkeit, keine Vergleichswerte | – |
| `row_2000m` | keine Quelle gefunden | – | Gefundene freie Quelle nennt nur Reliabilität oder Gültigkeit, keine Vergleichswerte | – |
| `bear_complex` | keine Quelle gefunden | – | Nur NC oder nichts | – |
| `cindy_20min_amrap` | keine Quelle gefunden | – | Nur NC oder nichts | – |
| `assault_bike_10min_cal` | keine Quelle gefunden | – | Nur NC oder nichts | – |
| `sprint_40yd` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `shuttle_5_10_5` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `overhead_press_1rm` | keine Quelle gefunden | – | Keine Norm gefunden | – |
| `clean_1rm` | keine Quelle gefunden | – | Keine Norm gefunden | – |
| `weighted_pull_up_1rm` | keine Quelle gefunden | – | Keine Norm gefunden | – |
| `run_1_5_mile` | keine Quelle gefunden | 10.1371/journal.pone.0151671 | Gefundene freie Quelle nennt nur Reliabilität oder Gültigkeit, keine Vergleichswerte | – |
| `run_5k` | keine Quelle gefunden | – | Quelle zum Laufband ohne Motor, nur Abstract | – |
| `grip_hang_time` | keine Quelle gefunden | – | Organisationen messen Beugehang | – |
| `repeated_throws_30s` | keine Quelle gefunden | – | Eigenes Verfahren der App | – |
| `punch_test_60s` | keine Quelle gefunden | – | Eigenes Verfahren der App | – |
| `kick_test_60s` | keine Quelle gefunden | – | Eigenes Verfahren der App | – |
| `farmers_carry` | keine Quelle gefunden | – | HYROX-Arbeit gesperrt (n = 11) | – |
| `sled_push` | keine Quelle gefunden | – | HYROX-Arbeit gesperrt (n = 11) | – |
| `sled_drag` | keine Quelle gefunden | – | HYROX-Arbeit gesperrt (n = 11) | – |
| `stair_climb` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `loaded_march` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `wall_balls_75` | keine Quelle gefunden | – | Regelwerk: 100 statt 75 Wiederholungen | – |
| `burpee_broad_jump_80m` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `row_1000m` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `run_10k` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `threshold_run_30min` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `ramp_test_bike` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `lactate_step_test` | keine Quelle gefunden | – | Nicht gezielt gesucht | – |
| `swim_100m` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `swim_400m` | keine Quelle gefunden | 10.5114/jhk/170882 | Gefundene freie Quelle nennt nur Reliabilität oder Gültigkeit, keine Vergleichswerte | – |
| `swim_incremental` | keine Quelle gefunden | – | Nicht gezielt gesucht | – |
| `brick_bike_run` | keine Quelle gefunden | – | Nicht gezielt gesucht | – |
| `combat_rounds` | keine Quelle gefunden | – | Eigenes Verfahren der App | – |
| `punch_test_180s` | keine Quelle gefunden | – | Eigenes Verfahren der App | – |
| `grappling_circuit_5min` | keine Quelle gefunden | – | Eigenes Verfahren der App | – |
| `fatigue_circuit_4x30s` | keine Quelle gefunden | – | Eigenes Verfahren der App | – |
| `rope_climb` | keine Quelle gefunden | – | Eigenes Verfahren der App | – |
| `rope_skipping_3min` | keine Quelle gefunden | – | Eigenes Verfahren der App | – |
| `crawl_30m` | keine Quelle gefunden | – | Keine passende Quelle | – |
| `obstacle_course_sim` | keine Quelle gefunden | – | Keine passende Quelle | – |
| `uphill_run_test` | keine Quelle gefunden | – | Fremdnorm fachlich nicht sinnvoll | – |
| `downhill_run_test` | keine Quelle gefunden | – | Fremdnorm fachlich nicht sinnvoll | – |
| `hr_drift_test` | keine Quelle gefunden | – | Fremdnorm fachlich nicht sinnvoll | – |
| `submax_efficiency_bike` | keine Quelle gefunden | – | Geräteabhängig | – |
| `repeated_sprint_bike` | keine Quelle gefunden | – | Geräteabhängig | – |
| `swim_css_test` | keine Quelle gefunden | 10.5114/jhk/170882 | Gefundene freie Quelle nennt nur Reliabilität oder Gültigkeit, keine Vergleichswerte | – |
| `chin_up_max_reps` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `reactive_agility_test` | keine Quelle gefunden | 10.7717/peerj.20972 | Gefundene freie Quelle nennt nur Reliabilität oder Gültigkeit, keine Vergleichswerte | – |
| `peak_punch_force` | keine Quelle gefunden | – | Geräteabhängig | – |
| `powerkube_punch_power` | keine Quelle gefunden | – | Geräteabhängig | – |
| `ksat_karate` | keine Quelle gefunden | 10.3389/fphys.2018.00386 | Nur eine Übersichtsarbeit ohne Vergleichswerte; Ablauf in der App nicht vollständig beschrieben | – |
| `force_velocity_jump_profile` | keine Quelle gefunden | 10.1371/journal.pone.0331671 | Gefundene freie Quelle nennt nur Reliabilität oder Gültigkeit, keine Vergleichswerte | – |
| `taikt_kick_test` | keine Quelle gefunden | 10.3390/sports12100278 | Nur eine Übersichtsarbeit ohne Vergleichswerte; Ablauf in der App nicht vollständig beschrieben | – |
| `taaa_test` | keine Quelle gefunden | 10.3390/sports12100278 | Nur eine Übersichtsarbeit ohne Vergleichswerte; Ablauf in der App nicht vollständig beschrieben | – |
| `shuttle_5x5m` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `lunge_time` | keine Quelle gefunden | – | Keine freie Quelle | – |
| `pencak_silat_agility` | keine Quelle gefunden | – | Parcours nicht beschrieben | – |
| `marathon_finish_time` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `critical_power_test` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `fv_profile_ergometer` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `swim_50m` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `triathlon_sprint_time` | keine Quelle gefunden | – | Rennzeiten sind bewusst kein Normwert | – |
| `triathlon_olympic_time` | keine Quelle gefunden | – | Rennzeiten sind bewusst kein Normwert | – |
| `whole_body_isometric_force` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `row_500m` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `row_30s_power` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `run_1000m` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `eccentric_adductor_strength` | keine Quelle gefunden | – | Nicht systematisch gesucht | – |
| `multiple_jump_test` | keine Quelle gefunden | 10.3390/sports14010015 | Gefundene freie Quelle nennt nur Reliabilität oder Gültigkeit, keine Vergleichswerte | – |
| `strength_5rm` | keine Quelle gefunden | – | Keine Norm für Mehrfach-Maxima | – |
| `strength_3rm` | keine Quelle gefunden | – | Keine Norm für Mehrfach-Maxima | – |
| `strength_10rm` | keine Quelle gefunden | – | Keine Norm für Mehrfach-Maxima | – |
| `hyrox_half_sim` | keine Quelle gefunden | – | Eigenes Format | – |
| `gpp_circuit` | keine Quelle gefunden | – | Eigenes Format | – |
| `opener_simulation` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `critical_speed_run` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `run_3min_all_out` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `run_5min_mas` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `bronco_shuttle_1200m` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `ift_30_15` | keine Quelle gefunden | 10.3389/fphys.2016.00510 | Gefundene freie Quelle nennt nur Reliabilität oder Gültigkeit, keine Vergleichswerte | – |
| `ruffier_dickson_test` | keine Quelle gefunden | 10.1371/journal.pone.0168154 | Gefundene freie Quelle nennt nur Reliabilität oder Gültigkeit, keine Vergleichswerte | – |
| `margaria_kalamen_stair` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `flying_sprint_20m` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `drop_jump_rsi` | keine Quelle gefunden | 10.3390/sports7050114 | Gefundene freie Quelle nennt nur Reliabilität oder Gültigkeit, keine Vergleichswerte | – |
| `plyo_push_up_10s` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `wall_sit_hold` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `pistol_squat_test` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `dips_max_reps` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `inverted_row_max_reps` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `copenhagen_adductor_hold` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `single_leg_hamstring_bridge` | keine Quelle gefunden | – | Keine frei nutzbare Quelle mit Vergleichswerten gefunden | – |
| `fv_profile_jump` | keine Quelle gefunden | 10.1371/journal.pone.0245791 | Gefundene freie Quelle nennt nur Reliabilität oder Gültigkeit, keine Vergleichswerte | – |
| `sandbag_lunges_100m` | keine Quelle gefunden | – | Keine passende Quelle | – |
| `burpee_test_3min` | keine Quelle gefunden | 10.3390/ijerph19105928 | Gefundene freie Quelle nennt nur Reliabilität oder Gültigkeit, keine Vergleichswerte | – |
| `sprawl_test_60s` | keine Quelle gefunden | – | Eigenes Verfahren der App | – |
| `casualty_drag_20m` | keine Quelle gefunden | – | Organisationsabläufe weichen ab | – |
| `agility_505` | keine Quelle gefunden | – | Bewusst ohne Norm. Ablauf nach 10.3390/sports7010029; die Gruppenmittel dort sind keine Bevölkerungsnorm und nicht übernommen | – |
| `reaction_simple_tap` | keine Quelle gefunden | – | Gerätegebunden | – |
| `reaction_choice_tap` | keine Quelle gefunden | – | Gerätegebunden | – |
