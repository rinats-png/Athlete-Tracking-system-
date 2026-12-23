# Messfehler, Welle 3: Kraft, Ausdauer, Wasser, Rad, Functional

Stand 23.12.2026. Ergänzt [messfehler.md](messfehler.md) und ändert dort nichts.
Daten: [welle3-kraft-ausdauer.json](welle3-kraft-ausdauer.json). KI-Lesung; freigegeben ist damit nichts.

## Ergebnis

- 107 Tests durchgesehen, 37 neue Quelleneinträge. **Kein neuer Messfehler trägt ein Urteil «besser» oder «schlechter».**
- Acht Einträge enthalten Zahlen. Alle acht stammen aus Arbeiten mit CC-BY-Lizenz, sind zweimal unabhängig gelesen und haben den Status `protokoll_abweichend`: Der Test lief dort anders ab als in der App.
- Übrige Einträge sind Verweise ohne Zahlen: keine offene Lizenz, strittige Lizenz oder nur die Kurzfassung gelesen.
- 37 Tests haben weiterhin keine Quelle.
- Für die App heisst das: Bei diesen Tests urteilt die persönliche Entwicklung weiter nur nach der eigenen Schwankung. Vorher zeigt sie den Verlauf ohne Urteil.

## Abstand bis zur Wiederholung

Für keinen der 107 Tests lässt sich eine Zahl als belegter Abstand übernehmen. Zwei Texte aus Institutionen gibt es, beide ohne Studienbeleg und ohne passende Lizenz, deshalb nur als Verweis:

| Quelle | gilt für | Aussage |
|---|---|---|
| Australian Institute of Sport, National Protocols for the Assessment of Strength and Power, Version 3 (2025), Abschnitt 2.3 | Kraft und Schnellkraft | Mindestzeitraum, um eine Veränderung zu beurteilen; keine Fälligkeit |
| Hanley & Shaw 2022, BASES-Leitfaden, 10.4324/9781003045281 | submaximale Laktatstufen im Laufen | Zeitraum, nach dem wiederholt werden kann |

Abstände aus Reliabilitätsstudien stehen getrennt unter `studienabstand`. Sie beschreiben den Versuchsplan und sind keine Empfehlung. Zum Herzfrequenz-Drift-Test und zum 30-Minuten-Schwellenlauf fanden sich nur eine Anbieterseite und ein Trainerblog; beides ist nicht übernommen.

Folge: Die App darf keinen Abstand als wissenschaftlich belegt ausgeben. Stellen, die das betrifft:

- `src/domain/nextTest.ts`: `DEFAULT_RETEST_DAYS = 42` ist eine Hausregel ohne Quelle im Code.
- `assessments.nextSuggested`: «auf Basis des üblichen Abstands» behauptet eine Üblichkeit, die nicht belegt ist. Vorschlag: «nach der KYDON-Vorgabe».
- `development.retest` und `reminders.intervalsHint` nennen den Abstand als Vorschlag oder Vorgabe. Das ist richtig, ein Zusatz «KYDON-Regel» wäre klarer, wie er bei den Schwerpunkten schon steht.
- `dashboard.retestHint` («Empfohlener Abstand: 4 Monate») wird nicht verwendet und kann weg.
- `src/data/library/programIndex.json` nennt feste Schwellen für den Wiederholungstest (etwa beim 5RM, 10RM und 10-km-Lauf), für die hier kein tragender Messfehler vorliegt.

## Offen

- 10.1016/j.jsams.2026.03.021 (Schwimmen, Schwellengeschwindigkeit) wirkt nach der Kurzfassung passend. Der Verlag behält sich die maschinelle Auswertung vor; ein Mensch müsste den Text lesen.
- 10.1016/j.bjpt.2017.09.008 (Rumpfbeuger-Halten) beschreibt das App-Protokoll, hat aber keine offene Lizenz.
- Taylor 2012 (Triathlon): Lizenz am 23.12.2026 geklärt (CC BY 3.0). Trotzdem keine Zahlen: nur 7 Männer, Labor statt Feld.
- `taaa_test` hat weiterhin keine Rechenregel.

## Tests mit neuen Einträgen

| Test | bisher | jetzt | Befund |
|---|---|---|---|
| `sled_drag` | keine_quelle | protokoll_abweichend | Eine freie Wiederholung (106 kg, 20 m, Vorwärtszug am Schultergurt, ≥7 Tage, n=14): ICC 0,67; CV und ICC passen nicht zusammen. Nur Beleg, nicht auf freie Last/Strecke übertragbar. |
| `casualty_drag_20m` | keine_quelle | quelle_ungeprueft | Zwei Wiederholungsstudien nur als Abstract (Pihlainen 2026, Foulis 2017); keine Werte. |
| `obstacle_course_sim` | keine_quelle | protokoll_abweichend | Zwei freie Parcours-Wiederholungen (CRA SEM 6,4 s; Feuerwehr SEM 40 s); andere Bahnen, für die eigene Bahn nicht verwendbar. |
| `clean_and_jerk_1rm` | keine_quelle | nur_verweis | Zwei Quellen zum Stossen: Wochen-Wiederholung bei Jugendlichen (CC BY-NC) und Wettkampfvariabilität der Elite (nur Abstract). Keine Zahlen. |
| `snatch_1rm` | keine_quelle | nur_verweis | Zwei Quellen zum Reissen: Wochen-Wiederholung bei Jugendlichen (Lizenz widersprüchlich) und Wettkampfvariabilität der Elite (nur Abstract). Keine Zahlen. |
| `strength_10rm` | keine_quelle | protokoll_abweichend | Werte nur für Beinpresse und Bankdrücken bei untrainierten Frauen nach Brustkrebs; MDC der Quelle falsch. Nicht auf die Summe der App übertragbar. |
| `weighted_pull_up_1rm` | keine_quelle | quelle_ungeprueft | Eine passende Studie (Klimmzug-1RM, 7 Tage) nur als Kurzfassung lesbar. |
| `mcgill_flexor_endurance` | quelle_ungeprueft | nur_verweis | Neu: eine im Volltext gelesene Studie mit dem App-Protokoll und gedrucktem SEM/MDC (de Oliveira 2018), aber ohne freie Lizenz und mit widersprüchlichem «typical error». Evans 2007 und Dekkers 2025 weiterhin ohne freien Volltext (OpenAlex: closed). |
| `wall_sit_hold` | keine_quelle | protokoll_abweichend | Chiwaridzo 2021 (CC BY) misst den einbeinigen Wandsitz, die App den beidbeinigen: nicht übertragbar. Zu Jugendlichen nur eine Kurzfassung (Lubans 2011). |
| `cooper_12min` | quelle_ungeprueft | nur_verweis | Zwei Studienarbeiten aus DiVA gelesen (n=14 Erwachsene, n=12 Jugendliche, widersprüchliches Bild), ohne freie Lizenz: nur Verweis. Alvero-Cruz (CC BY-NC-ND, 400-m-Bahn) nicht im Volltext gelesen (Abruf 403/503). |
| `loaded_march` | quelle_ungeprueft | quelle_ungeprueft | Spiering 2012 weiter ohne freien Volltext; drei weitere Märsche nur als Abstract. Keine Werte. |
| `vt1_talk_test` | quelle_ungeprueft | nur_verweis | Ballweg 2013 jetzt frei lesbar (PMC), aber ohne freie Lizenz und auf dem Rad: nur Verweis. |
| `marathon_finish_time` | keine_quelle | quelle_ungeprueft | Eine Arbeit zur Rennen-zu-Rennen-Streuung (Hopkins & Hewson 2001), nur Kurzfassung, nicht frei: keine Zahlen. |
| `triathlon_olympic_time` | keine_quelle | nur_verweis | Nur Wettkampfschwankung (Paton & Hopkins 2005, ohne freie Lizenz); keine Testwiederholung. |
| `triathlon_sprint_time` | keine_quelle | nur_verweis | Laborsimulation mit 7 Männern (Taylor 2012), Lizenz geklärt (CC BY 3.0); keine Feldwiederholung. |
| `submax_efficiency_bike` | keine_quelle | protokoll_abweichend | Keine Quelle für W/Schlag bei fester Leistung. Nur Herzfrequenz: Metaanalyse Mannschaftssport (Shushan 2023, CC BY) und Zinner 2023 (nur Verweis). |
| `rope_skipping_3min` | keine_quelle | protokoll_abweichend | Chow 2023 (CC BY): 3 min nach maximalem 30-s-Test, 23 junge Erwachsene, SEM 32,9 Sprünge, MDC95 91 (Kampfrichter). Protokoll weicht ab: Vorbelastung, Atemgasgerät nur an Tag 2, Video-Zählung. |
| `swim_100m` | keine_quelle | quelle_ungeprueft | Nur Kurzfassungen: Wettkampfschwankung (Stewart & Hopkins 2000) und Trainingstest ohne genannte Strecke (Alberty 2006). |
| `swim_100m_backstroke` | keine_quelle | quelle_ungeprueft | Nur Wettkampfschwankung über alle Lagen gemeinsam (Stewart & Hopkins 2000, Abstract); Pyne 2004 (10.1080/02640410310001655822) ebenso. Alshdokhi 2020 (CC BY, gelesen) berichtet Jahresfortschritt, keinen Messfehler. |
| `swim_100m_breaststroke` | keine_quelle | quelle_ungeprueft | Nur Wettkampfschwankung über alle Lagen gemeinsam (Stewart & Hopkins 2000, Abstract); Pyne 2004 (10.1080/02640410310001655822) ebenso. |
| `swim_100m_butterfly` | keine_quelle | quelle_ungeprueft | Nur Wettkampfschwankung über alle Lagen gemeinsam (Stewart & Hopkins 2000, Abstract); Pyne 2004 (10.1080/02640410310001655822) ebenso. |
| `swim_incremental` | keine_quelle | protokoll_abweichend | Passendste Quelle (JSAMS 2026, Schwellengeschwindigkeit) nur als Abstract gelesen (Mining-Vorbehalt); Monteiro 2022 (CC BY) liefert nur Zugfrequenz/-länge. |
| `cindy_20min_amrap` | keine_quelle | quelle_ungeprueft | Eine Dissertation mit Cindy-Wiederholung gefunden, Volltext nicht abrufbar; keine Werte. |

## Neue Quellen

| Test | Quelle | gelesen | Lizenz | Lesestand | Status |
|---|---|---|---|---|---|
| `sled_drag` | Sax van der Weyden M, Black CD, Larson DJ, Rollberg B, Campbell JA. Development of a Fitness Test Battery for Special Weapons and Tactics (SWAT) Operators-A Pilot Study. Int J Environ Res Public Health 2021;18:7992 · 10.3390/ijerph18157992 | voll | CC BY 4.0 | zwei | protokoll_abweichend |
| `casualty_drag_20m` | Pihlainen K, Mussalo J, Saari A, Vänttinen T et al. Reliability and physical performance predictors of a military casualty emergency evacuation test. Ergonomics 2026 · 10.1080/00140139.2026.2630002 | nur Abstract | keine freie Lizenz belegt | Erstlesung | quelle_ungeprueft |
| `casualty_drag_20m` | Foulis SA, Redmond JE, Frykman PN, Warr BJ et al. U.S. Army Physical Demands Study: Reliability of Simulations of Physically Demanding Tasks Performed by Combat Arms Soldiers. J Strength Cond Res 2017;31:3245 · 10.1519/jsc.0000000000001894 | nur Abstract | keine freie Lizenz belegt | Erstlesung | quelle_ungeprueft |
| `obstacle_course_sim` | Moore DC, Tayler MA, Moore SC. The Short-Term Reliability of the Conceptualised 'Combat Readiness Assessment'. Int J Environ Res Public Health 2022;19:6486 · 10.3390/ijerph19116486 | voll | CC BY 4.0 | zwei | protokoll_abweichend |
| `obstacle_course_sim` | Plat MJ, Frings-Dresen MHW, Sluiter JK. Clinimetric quality of the fire fighting simulation test as part of the Dutch fire fighters Workers' Health Surveillance. BMC Health Serv Res 2010;10:32 · 10.1186/1472-6963-10-32 | voll | CC BY 2.0 | zwei | protokoll_abweichend |
| `obstacle_course_sim` | Pandorf CE, Nindl BC, Montain SJ, Castellani JW et al. Reliability assessment of two militarily relevant occupational physical performance tests. Can J Appl Physiol 2003;28:27 · 10.1139/h03-003 | nur Abstract | keine freie Lizenz belegt | Erstlesung | quelle_ungeprueft |
| `clean_and_jerk_1rm` | Chen Z et al. 2026, Kinesiology 58(1):53-61: Evaluating lifting velocity for predicting one-repetition maximum in the clean and jerk · 10.26582/k.58.1.6 | voll | CC BY-NC 4.0 | Erstlesung | nur_verweis |
| `clean_and_jerk_1rm` | McGuigan MR, Kane MK 2004, J Strength Cond Res 18(3):650-653: Reliability of performance of elite Olympic weightlifters · 10.1519/12312.1 | nur Abstract | ungeklärt | Erstlesung | quelle_ungeprueft |
| `snatch_1rm` | Mao Y et al. 2026, J Sports Sci Med 25:130: Evaluating Velocity-Based Approaches for Predicting One-Repetition Maximum in the Snatch · 10.52082/jssm.2026.130 | voll (jssm.org) | ungeklärt | zwei | nur_verweis |
| `snatch_1rm` | McGuigan MR, Kane MK 2004, J Strength Cond Res 18(3):650-653: Reliability of performance of elite Olympic weightlifters · 10.1519/12312.1 | nur Abstract | ungeklärt | Erstlesung | quelle_ungeprueft |
| `strength_10rm` | Santos WDN et al. 2019, Front Oncol 9:918: Reliability and Agreement of the 10-Repetition Maximum Test in Breast Cancer Survivors · 10.3389/fonc.2019.00918 | voll | CC BY 4.0 | zwei | protokoll_abweichend |
| `strength_10rm` | Monteiro ER, Vingren JL, Corrêa Neto VG, Neves EB, Steele J, Novaes JS. Effects of Different Between Test Rest Intervals in Reproducibility of the 10-Repetition Maximum Load Test: A Pilot Study with Recreationally Resistance Trained Men. Int J Exerc Sci 2019;12(4):932 · 10.70252/rypo6126 | nur Abstract | CC BY-ND laut OpenAlex; keine CC-BY-Angabe | zwei | nur_verweis |
| `weighted_pull_up_1rm` | Coyne JOC et al. 2015, J Aust Strength Cond 23(4):21-27: Reliability of pull up and dip maximal strength tests  | nur Abstract | ungeklärt | Erstlesung | quelle_ungeprueft |
| `mcgill_flexor_endurance` | de Oliveira IO, Pilz B, Santos RLG u. a. Reference values and reliability for lumbopelvic strength and endurance in asymptomatic subjects. Braz J Phys Ther 2018;22:33–41 · 10.1016/j.bjpt.2017.09.008 | voll | keine offene Lizenz (PMC5816085: «All rights reserved»; Crossref nur Elsevier-TDM-Nutzerlizenz) | Erstlesung | nur_verweis |
| `mcgill_flexor_endurance` | Waldhelm A, Li L. Endurance tests are the most reliable core stability related measurements. J Sport Health Sci 2012;1:121–128 · 10.1016/j.jshs.2012.07.007 | abstract | CC BY-NC-ND 4.0 | Erstlesung | nur_verweis |
| `wall_sit_hold` | Chiwaridzo M et al. 2021, S Afr J Sports Med 33(1): Absolute and relative reliability of SCRuM test battery components assembled for schoolboy rugby players · 10.17159/2078-516x/2021/v33i1a12220 | voll (Haupttext und beide Zusatzdateien) | CC BY 4.0 | zwei | protokoll_abweichend |
| `wall_sit_hold` | Lubans DR, Morgan P, Callister R u. a. Test-retest reliability of a battery of field-based health-related fitness measures for adolescents. J Sports Sci 2011;29:685–693 · 10.1080/02640414.2010.551215 | abstract | nicht offen | Erstlesung | quelle_ungeprueft |
| `cooper_12min` | Anstrén LJ 2015, The Reliability of Cooper's Test in Subjects Between 28-60 Years of Age, Bachelorarbeit, Halmstad University, urn:nbn:se:hh:diva-28413  | volltext | keine freie Lizenz | zwei | nur_verweis |
| `cooper_12min` | Sundquist P 2016, A Test-Retest Reliability Study of Cooper's Test In Adolescents Aged 16-19 Years, Bachelorarbeit, Halmstad University, urn:nbn:se:hh:diva-31033  | volltext | keine freie Lizenz | zwei | nur_verweis |
| `loaded_march` | Faghy MA, Brown PI. Preloaded Time Trial to Assess Load Carriage Performance. J Strength Cond Res 2014;28:3354 · 10.1519/jsc.0000000000000555 | nur Abstract | keine freie Lizenz belegt | Erstlesung | quelle_ungeprueft |
| `loaded_march` | Foulis SA et al. U.S. Army Physical Demands Study: Reliability of Simulations … J Strength Cond Res 2017;31:3245 · 10.1519/jsc.0000000000001894 | nur Abstract | keine freie Lizenz belegt | Erstlesung | quelle_ungeprueft |
| `loaded_march` | Reilly TJ, Walsh E, Stockbrugger B. Reliability of FORCE COMBAT: A Canadian army fitness objective. J Sci Med Sport 2018;22:591 · 10.1016/j.jsams.2018.11.013 | nur Abstract | keine freie Lizenz belegt | Erstlesung | quelle_ungeprueft |
| `vt1_talk_test` | Ballweg J u. a. Reliability of the talk test as a surrogate of ventilatory and respiratory compensation thresholds. J Sports Sci Med 2013;12(3):610-611 (Leserbrief), PMC3772610  | volltext | keine freie Lizenz (© Journal of Sports Science and Medicine) | zwei | nur_verweis |
| `marathon_finish_time` | Hopkins WG, Hewson DJ. Variability of competitive performance of distance runners. Med Sci Sports Exerc 2001;33(9):1588-1592 · 10.1097/00005768-200109000-00023 | abstract | keine freie Lizenz belegt | zwei | quelle_ungeprueft |
| `triathlon_olympic_time` | Paton CD, Hopkins WG (2005). Competitive performance of elite Olympic-distance triathletes: reliability and smallest worthwhile enhancement. Sportscience 9, 1-5 (sportsci.org/jour/05/wghtri.htm)  | voll | keine freie Lizenz erkennbar (Copyright-Vermerk ©2005 auf der Seite) | Erstlesung | nur_verweis |
| `triathlon_sprint_time` | Taylor D, Smith MF, Vleck VE (2012). Reliability of performance and associated physiological responses during simulated sprint-distance triathlon. J Sci Cycling 1(1), 21-29 (jsc-journal.com/index.php/JSC/article/download/7/32)  | voll | CC BY 3.0 (Artikelseite, PDF und Richtlinien der Zeitschrift, 23.12.2026) | Erstlesung | nur_verweis |
| `submax_efficiency_bike` | Shushan T, Lovell R, Buchheit M, Scott TJ, Barrett S, Norris D, McLaren SJ (2023). Submaximal fitness test in team sports: a systematic review and meta-analysis of exercise heart rate measurement properties. Sports Med Open 9 · 10.1186/s40798-023-00564-w | voll | CC BY 4.0 | zwei | protokoll_abweichend |
| `submax_efficiency_bike` | Zinner C, Gerspitzer A, Düking P, Boone J, Schiffer T, Holmberg HC, Sperlich B (2023). The magnitude and time-course of physiological responses to 9 weeks of incremental ramp testing. Scand J Med Sci Sports · 10.1111/sms.14347 | abstract | CC BY-NC-ND 4.0 | Erstlesung | nur_verweis |
| `rope_skipping_3min` | Chow GCC, Sun F, Kam KWK, Kong YH, Zhang B (2023). Short vs. long bouts of all-out rope skipping: effects on metabolic and perceptual responses. Appl Sci 13(12), 7072 · 10.3390/app13127072 | voll | CC BY 4.0 | zwei | protokoll_abweichend |
| `swim_100m` | Stewart AM, Hopkins WG (2000). Consistency of swimming performance within and between competitions. Med Sci Sports Exerc 32(5), 997-1001 · 10.1097/00005768-200005000-00018 | abstract | Verlag (keine freie Lizenz) | Erstlesung | quelle_ungeprueft |
| `swim_100m` | Alberty M et al. (2006). Reproducibility of performance in three types of training test in swimming. Int J Sports Med · 10.1055/s-2005-865814 | abstract | Verlag (keine freie Lizenz) | Erstlesung | quelle_ungeprueft |
| `swim_100m_backstroke` | Stewart AM, Hopkins WG (2000). Consistency of swimming performance within and between competitions. Med Sci Sports Exerc 32(5), 997-1001 · 10.1097/00005768-200005000-00018 | abstract | Verlag (keine freie Lizenz) | Erstlesung | quelle_ungeprueft |
| `swim_100m_breaststroke` | Stewart AM, Hopkins WG (2000). Consistency of swimming performance within and between competitions. Med Sci Sports Exerc 32(5), 997-1001 · 10.1097/00005768-200005000-00018 | abstract | Verlag (keine freie Lizenz) | Erstlesung | quelle_ungeprueft |
| `swim_100m_butterfly` | Stewart AM, Hopkins WG (2000). Consistency of swimming performance within and between competitions. Med Sci Sports Exerc 32(5), 997-1001 · 10.1097/00005768-200005000-00018 | abstract | Verlag (keine freie Lizenz) | Erstlesung | quelle_ungeprueft |
| `swim_incremental` | Reliability of novel diagnostic protocols for metabolic performance determinants in swimming. J Sci Med Sport (2026) · 10.1016/j.jsams.2026.03.021 | abstract | CC BY 4.0 laut Crossref/OpenAlex | Erstlesung | quelle_ungeprueft |
| `swim_incremental` | Monteiro AS, Carvalho DD, Elói A, Silva F, Vilas-Boas JP, Buzzachera CF, Fernandes RJ (2022). Repeatability of ventilatory, metabolic and biomechanical responses to an intermittent incremental swimming protocol. Physiol Meas 43, 075009 · 10.1088/1361-6579/ac7c51 | voll | CC BY 4.0 | zwei | protokoll_abweichend |
| `cindy_20min_amrap` | Guedes da Silva A. Efeitos da suplementação de beta-alanina e bicarbonato de sódio no desempenho do CrossFit®. Dissertation, Universidade de São Paulo 2023 · 10.11606/d.5.2023.tde-21022024-145838 | nur Abstract | Lizenz nicht geprüft (teses.usp.br nicht erreichbar) | Erstlesung | quelle_ungeprueft |

## Ohne neuen Fund

`burpee_broad_jump_80m` (keine_quelle), `sprint_drag_carry` (keine_quelle), `sled_push` (keine_quelle), `stair_climb` (keine_quelle), `crawl_30m` (keine_quelle), `back_squat_1rm` (passt_mit_auflage), `bench_press_1rm` (protokoll_abweichend), `deadlift_1rm` (nur_verweis), `overhead_press_1rm` (nur_verweis), `clean_1rm` (keine_quelle), `strength_3rm` (protokoll_abweichend), `strength_5rm` (keine_quelle), `isometric_mid_thigh_pull` (protokoll_abweichend), `deadlift_3rm_aft` (protokoll_abweichend), `opener_simulation` (keine_quelle), `grip_strength` (nur_variante), `pull_up_max_reps` (nur_variante), `modified_push_up_test` (protokoll_abweichend), `hand_release_push_up` (nur_verweis), `chin_up_max_reps` (keine_quelle), `dips_max_reps` (keine_quelle), `inverted_row_max_reps` (keine_quelle), `grip_hang_time` (keine_quelle), `rope_climb` (keine_quelle), `farmers_carry` (keine_quelle), `whole_body_isometric_force` (keine_quelle), `plank_hold` (nur_variante), `side_plank_endurance` (nur_variante), `trunk_extension_endurance` (passt_mit_auflage), `trunk_peak_torque` (protokoll_abweichend), `single_leg_hamstring_bridge` (protokoll_abweichend), `copenhagen_adductor_hold` (keine_quelle), `eccentric_adductor_strength` (protokoll_abweichend), `isometric_adduction_single_leg` (protokoll_abweichend), `pistol_squat_test` (keine_quelle), `yo_yo_ir1` (protokoll_abweichend), `beep_test_20m` (passt_mit_auflage), `ift_30_15` (passt_mit_auflage), `bronco_shuttle_1200m` (quelle_ungeprueft), `run_1_5_mile` (keine_quelle), `run_2_mile` (keine_quelle), `run_1000m` (keine_quelle), `run_5min_mas` (quelle_ungeprueft), `run_3min_all_out` (quelle_ungeprueft), `critical_speed_run` (protokoll_abweichend), `vo2max_ergospirometry` (passt_mit_auflage), `lactate_step_test` (protokoll_abweichend), `threshold_run_30min` (keine_quelle), `run_5k` (nur_verweis), `run_10k` (keine_quelle), `hr_recovery_60s` (protokoll_abweichend), `hr_drift_test` (protokoll_abweichend), `ruffier_dickson_test` (protokoll_abweichend), `uphill_run_test` (keine_quelle), `downhill_run_test` (keine_quelle), `brick_bike_run` (keine_quelle), `wingate_30s` (protokoll_abweichend), `ftp_20min` (nur_verweis), `ramp_test_bike` (protokoll_abweichend), `critical_power_test` (passt_mit_auflage), `peak_power_5s` (nur_variante), `row_2000m` (quelle_ungeprueft), `row_500m` (quelle_ungeprueft), `row_1000m` (keine_quelle), `row_30s_power` (quelle_ungeprueft), `repeated_sprint_bike` (quelle_ungeprueft), `fv_profile_ergometer` (passt_mit_auflage), `assault_bike_10min_cal` (keine_quelle), `ski_erg_1000m` (passt_mit_auflage), `swim_50m` (passt_mit_auflage), `swim_400m` (passt_mit_auflage), `swim_css_test` (nur_variante), `tethered_swim_30s` (nur_verweis), `burpee_test_3min` (passt_mit_auflage), `fran` (keine_quelle), `grace` (keine_quelle), `murph` (keine_quelle), `bear_complex` (keine_quelle), `wall_balls_75` (keine_quelle), `hyrox_simulation` (keine_quelle), `hyrox_half_sim` (keine_quelle), `gpp_circuit` (keine_quelle), `sandbag_lunges_100m` (keine_quelle), `lunge_time` (keine_quelle)
