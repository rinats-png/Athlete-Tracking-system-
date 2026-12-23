# Dauer und Eignung vor dem Test: Herkunft je Angabe

Stand 23. Dezember 2026, zu den Abnahmemängeln A08-4 und A08-12. KI-Lesung der eigenen Anleitungen (Katalog und Vorschrift in der App); neue Quellen wurden nicht gesucht, freigegeben ist damit nichts. Die Prüfung macht eine andere Sitzung.

Erzeugt aus `testvorbereitung.json`; dieselben Angaben stehen in `src/data/testPreparation.ts`. `tests/testvorbereitung.spec.ts` prüft, dass beide übereinstimmen und jede Fundstelle wörtlich in der Anleitung steht.

## Regeln

- **Dauer** ist die Summe der Zeiten, die die Anleitung nennt. Was sie ohne Zeit verlangt, steht als «+ Aufwärmen», «+ die Versuche selbst» daneben und ist nicht geschätzt. Aufbau zählt nicht.
- «Mindestens» in der Anleitung zählt mit dem genannten Wert; gilt es dem ganzen Test (`hr_drift_test`), steht «mindestens» auch in der App.
- Nennt die Anleitung eines maximalen Tests kein Aufwärmen, steht «Aufwärmen nicht eingerechnet: Die Anleitung nennt keins» dabei. Ergänzt wird keins. «Höchstens sechs Versuche» ergibt «bis zu».
- Die Dauer eines Laufs, eines Haltens oder eines Stufentests hängt von der Person ab. Dafür steht «deine Zeit über die Strecke» und Ähnliches, keine Zahl.
- Gibt die Anleitung nichts her, fehlt die Zeile. Das betrifft 32 Tests. Bei 4 davon steht stattdessen die Zeitvorgabe der Vorschrift (`whole_body_isometric_force`, `ckcuest`, `isometric_adduction_single_leg`, `isometric_mid_thigh_pull`).
- `docs/forschung/dauer/` nennt weitergehende Gesamtzeiten, die auf Annahmen beruhen. Sie sind hier bewusst nicht übernommen.
- **Eignung** nennt Zielgruppe und Ausschlüsse nur aus der eigenen Beschreibung, dazu «braucht ein Institut» bei Labortests und «nicht an die Leistungsgrenze» bei `hr_drift_test`, `submax_efficiency_bike` und `vt1_talk_test`, immer zusammen mit dem Schutzhinweis. Sagt die Anleitung nichts Eigenes, fehlt die Zeile. Der Schutzhinweis «Teste nicht mit Fieber …» (`prep.notToday`) steht auf der Startseite jedes Tests genau einmal, ausser bei den zwei Reaktionstests: vor der Bestätigung, bei den drei Tests ohne Bestätigung unter «Eignung»; «KYDON prüft nicht, ob dieser Test für dich geeignet ist» steht unter den Angaben jedes Tests.
- **Altersgrenzen:** Im Katalog und in den Vorschriften steht bei keinem Test eine. Deshalb nennt die App keine. Altersspannen der Vergleichsgruppen sind keine Eignungsgrenze und stehen unter «Einordnung».

## Ausgelegte Stellen

- `assault_bike_10min_cal`: Die Anleitung nennt «etwa 10 Minuten» Aufwärmen und «dann fünf Minuten locker». Ob die fünf dazugehören, ist offen; daher 10–15 min.
- `grip_strength`: Untergrenze eine Hand, Obergrenze beide Hände mit Pause nach jedem Versuch.
- `agility_505`: Ob auch zwischen den Beinen pausiert wird, ist offen; daher zwei bis drei Pausen.
- `reaction_*`: Zahl der Durchgänge mal 1–3 s Wartezeit; die Reaktionszeit selbst ist vernachlässigt.
- `critical_power_test`: Die 3, 7 und 12 min sind in der Anleitung ein Beispiel («z.B.»).
- `casualty_drag_20m`: Die Beschreibung nennt auch den Rettungsdienst; dafür gibt es in der App keine eigene Disziplin.
- `peak_punch_force`: Pausen sind «je Schlagart» angegeben, die Zahl der Schlagarten ist offen; daher keine Dauer.
- `modified_push_up_test`: Eine Form dauert 40 s, die andere hat keine Zeitgrenze; daher keine Dauer.

## Dauer (130 Tests)

| Test | Anzeige | Fundstellen in der Anleitung |
|---|---|---|
| Cooper-Test (12 Minuten) (`cooper_12min`) | etwa 27 min | «Zehn Minuten locker einlaufen» · «fünf Minuten Ruhe» · «genau 12 Minuten» |
| 20 m Shuttle Run (Beep-Test) (`beep_test_20m`) | etwa 10 min + Stufen bis zu deinem Abbruch | «Standardisiertes Aufwärmen von etwa 10 Minuten» · «Stufen etwa 1 min.» |
| 2000 m Rudern (`row_2000m`) | etwa 10 min + deine Zeit über die Strecke | «Zehn Minuten locker einfahren» · «Ein Versuch über die» |
| Kniebeuge (Back Squat) 1RM (`back_squat_1rm`) | etwa 16–30 min + die Versuche selbst | «Standardisiertes Aufwärmen von etwa 10 Minuten» · «höchstens drei bis fünf schwere Einzelversuche mit 3 bis 5 Minuten Pause» |
| Kreuzheben (Deadlift) 1RM (`deadlift_1rm`) | etwa 16–30 min + die Versuche selbst | «Standardisiertes Aufwärmen von etwa 10 Minuten» · «höchstens drei bis fünf schwere Einzelversuche mit 3 bis 5 Minuten Pause» |
| Bankdrücken (Bench Press) 1RM (`bench_press_1rm`) | etwa 16–30 min + die Versuche selbst | «Standardisiertes Aufwärmen von etwa 10 Minuten» · «höchstens drei bis fünf schwere Einzelversuche mit 3 bis 5 Minuten Pause» |
| Umsetzen und Stossen (Clean & Jerk) (`clean_and_jerk_1rm`) | bis zu 35 min + die Versuche selbst | «Standardisiertes Aufwärmen von etwa 10 Minuten» · «höchstens sechs schwere Einzelversuche mit 3 bis 5 Minuten Pause» |
| Reissen (Snatch) (`snatch_1rm`) | bis zu 35 min + die Versuche selbst | «Standardisiertes Aufwärmen von etwa 10 Minuten» · «höchstens sechs schwere Einzelversuche mit 3 bis 5 Minuten Pause» |
| Bear Complex (Maximallast) (`bear_complex`) | etwa 22–30 min + die Versuche selbst | «Standardisiertes Aufwärmen von etwa 10 Minuten» · «5 Runden zu 7 Wiederholungen» · «Zwischen den Runden 3–5 Minuten Pause» |
| Cindy (20 Min AMRAP) (`cindy_20min_amrap`) | etwa 30 min | «Standardisiertes Aufwärmen von etwa 10 Minuten» · «Ein Versuch über die feste Zeit.» |
| Assault Bike — 10 Minuten (`assault_bike_10min_cal`) | etwa 20–25 min | «Standardisiertes Aufwärmen von etwa 10 Minuten» · «Aufwärmen, bis die Zielintensität kurz anliegt, dann fünf Minuten locker.» |
| Illinois Agility Test (`illinois_agility`) | etwa 13 min + die Versuche selbst | «Standardisiertes Aufwärmen von etwa 10 Minuten» · «Zwei Versuche mit mindestens 3 Minuten Pause.» |
| Standweitsprung (`standing_broad_jump`) | etwa 12 min + die Versuche selbst | «Standardisiertes Aufwärmen von etwa 10 Minuten» · «Drei Versuche mit mindestens einer Minute Pause.» |
| 10 m Sprint (`sprint_10m`) | etwa 21–25 min + die Versuche selbst | «Mindestens 15 Minuten aufwärmen» · «Drei Versuche mit voller Pause (3 bis 5 Minuten).» |
| 20 m Sprint (`sprint_20m`) | etwa 21–25 min + die Versuche selbst | «Mindestens 15 Minuten aufwärmen» · «Drei Versuche mit voller Pause (3 bis 5 Minuten).» |
| 30 m Sprint (`sprint_30m`) | etwa 21–25 min + die Versuche selbst | «Mindestens 15 Minuten aufwärmen» · «Drei Versuche mit voller Pause (3 bis 5 Minuten).» |
| 40 Yards Sprint (`sprint_40yd`) | etwa 21–25 min + die Versuche selbst | «Mindestens 15 Minuten aufwärmen» · «Drei Versuche mit voller Pause (3 bis 5 Minuten).» |
| 5-10-5 Shuttle (Pro Agility) (`shuttle_5_10_5`) | etwa 3–6 min + Aufwärmen + die Versuche selbst | «Zwei bis drei Versuche mit mindestens 3 Minuten Pause.» · «Aufwärmen mit Läufen» |
| T-Test (`t_test_agility`) | etwa 3–6 min + Aufwärmen + die Versuche selbst | «Zwei bis drei Versuche mit mindestens 3 Minuten Pause.» · «Aufwärmen mit Läufen» |
| Countermovement Jump (`countermovement_jump`) | etwa 60 s + Aufwärmen + die Versuche selbst | «Drei gültige Versuche mit mindestens 30 Sekunden Pause.» · «Aufwärmen mit Hüpfen» |
| Squat Jump (`squat_jump`) | etwa 60 s + Aufwärmen + die Versuche selbst | «Drei gültige Versuche mit mindestens 30 Sekunden Pause.» · «Aufwärmen mit Hüpfen» |
| Vertikalsprung (Reichhöhe) (`vertical_jump_reach`) | etwa 60 s + Aufwärmen + die Versuche selbst | «Drei gültige Versuche mit mindestens 30 Sekunden Pause.» · «Aufwärmen mit Hüpfen» |
| Wiederholungssprünge 15 s (`repeated_jump_15s`) | etwa 5 min + Aufwärmen | «Aufwärmen, bis die Zielintensität kurz anliegt, dann fünf Minuten locker.» |
| Schulterdrücken (Overhead Press) (`overhead_press_1rm`) | etwa 6–20 min + Aufwärmen + die Versuche selbst | «höchstens drei bis fünf schwere Einzelversuche mit 3 bis 5 Minuten Pause» · «Allgemein aufwärmen» |
| Umsetzen (Clean) (`clean_1rm`) | bis zu 25 min + Aufwärmen + die Versuche selbst | «höchstens sechs schwere Einzelversuche mit 3 bis 5 Minuten Pause» · «Allgemein aufwärmen» |
| Klimmzüge maximal (`pull_up_max_reps`) | ein Satz, bis keine saubere Wiederholung mehr gelingt + Aufwärmen | «Ein Satz bis zum Ende.» · «Schultern und Rücken aufwärmen» |
| Klimmzug mit Zusatzgewicht (`weighted_pull_up_1rm`) | etwa 6–20 min + Aufwärmen + die Versuche selbst | «höchstens drei bis fünf schwere Einzelversuche mit 3 bis 5 Minuten Pause» · «Allgemein aufwärmen» |
| 1,5 Meilen Lauf (2414 m) (`run_1_5_mile`) | etwa 10–15 min + deine Zeit über die Strecke | «Zehn bis fünfzehn Minuten locker einlaufen» |
| 5 km Lauf (`run_5k`) | etwa 10–15 min + deine Zeit über die Strecke | «Zehn bis fünfzehn Minuten locker einlaufen» |
| Fran (21-15-9) (`fran`) | deine Zeit für den ganzen Durchgang + Aufwärmen | «Aufwärmen mit steigender Belastung bis nahe an das erwartete Tempo.» · «Ein Versuch auf Zeit.» |
| Grace (30 Clean & Jerks) (`grace`) | deine Zeit für den ganzen Durchgang + Aufwärmen | «Aufwärmen mit steigender Belastung bis nahe an das erwartete Tempo.» · «Ein Versuch auf Zeit.» |
| Murph (`murph`) | deine Zeit für den ganzen Durchgang + Aufwärmen | «Aufwärmen mit steigender Belastung bis nahe an das erwartete Tempo.» · «Ein Versuch auf Zeit.» |
| Special Judo Fitness Test (`special_judo_fitness_test`) | etwa 3 min | «15 s/10 s/30 s/10 s/30 s; HF zusätzlich nach 1 min.» |
| Griffkraft (Handdynamometer) (`grip_strength`) | etwa 1–6 min + Aufwärmen | «3–5 s je Versuch; 30–60 s Pause.» · «Drei Versuche je Hand» · «Hände und Unterarme locker aufwärmen» |
| Hang am gestreckten Arm (`grip_hang_time`) | so lange, wie du die Position hältst + Aufwärmen | «Gemessen wird bis zum Loslassen.» · «Allgemein aufwärmen» |
| Wiederholte Würfe 30 s (`repeated_throws_30s`) | etwa 6 min + Aufwärmen | «Aufwärmen, bis die Zielintensität kurz anliegt, dann fünf Minuten locker.» |
| Gerade Schläge 30 s (`straight_punches_30s`) | etwa 30 s + Aufwärmen | «Aufwärmen, danach locker am Sack schlagen» · «30 Sekunden gerade Schläge» |
| Schlagtest 60 s (`punch_test_60s`) | etwa 6 min + Aufwärmen | «Aufwärmen, bis die Zielintensität kurz anliegt, dann fünf Minuten locker.» |
| Tritttest 60 s (`kick_test_60s`) | etwa 6 min + Aufwärmen | «Aufwärmen, bis die Zielintensität kurz anliegt, dann fünf Minuten locker.» |
| Unterarmstütz (isometrisch) (`plank_hold`) | so lange, wie du die Position hältst + Aufwärmen | «Bis zum Abbruch nach der gewählten Regel.» · «Kurz aufwärmen» |
| Farmers Carry (`farmers_carry`) | deine Zeit über die Strecke + Aufwärmen | «Aufwärmen mit steigender Belastung bis nahe an das erwartete Tempo.» · «Ein Versuch auf Zeit.» |
| Sled Push (`sled_push`) | deine Zeit über die Strecke | «Schlitten über gesamte vorgeschriebene Bahnlänge schieben.» |
| Sled Drag / Ziehen (`sled_drag`) | deine Zeit über die Strecke + Aufwärmen | «Aufwärmen mit steigender Belastung bis nahe an das erwartete Tempo.» · «Ein Versuch auf Zeit.» |
| Treppensteigen unter Last (`stair_climb`) | deine Zeit für den ganzen Durchgang + Aufwärmen | «Aufwärmen mit steigender Belastung bis nahe an das erwartete Tempo.» · «Ein Versuch auf Zeit.» |
| Marsch unter Last (`loaded_march`) | deine Zeit über die Strecke + Aufwärmen | «Aufwärmen mit steigender Belastung bis nahe an das erwartete Tempo.» · «Ein Versuch auf Zeit.» |
| Wall Balls (75 Wdh.) (`wall_balls_75`) | deine Zeit für den ganzen Durchgang | «75 Wiederholungen auf Zeit» |
| Burpee Broad Jump 80 m (`burpee_broad_jump_80m`) | deine Zeit über die Strecke + Aufwärmen | «Aufwärmen mit steigender Belastung bis nahe an das erwartete Tempo.» · «Ein Versuch auf Zeit.» |
| 1000 m Rudern (`row_1000m`) | etwa 10 min + deine Zeit über die Strecke | «Zehn Minuten locker einfahren» · «Ein Versuch über die» |
| 10 km Lauf (`run_10k`) | etwa 10–15 min + deine Zeit über die Strecke | «Zehn bis fünfzehn Minuten locker einlaufen» |
| 30-Minuten-Schwellentest (`threshold_run_30min`) | etwa 35 min + Aufwärmen | «Aufwärmen, bis die Zielintensität kurz anliegt, dann fünf Minuten locker.» |
| FTP-Test (20 Minuten) (`ftp_20min`) | etwa 40 min + Erholung dazwischen | «Zwanzig Minuten einfahren» · «Nach Erholung 20 min maximal» |
| Rampentest (Rad) (`ramp_test_bike`) | Stufen bis zu deinem Abbruch + Aufwärmen | «Stufen von einer Minute mit fester Steigerung bis zum Abbruch.» · «Standardisiertes Warm-up.» |
| Wingate-Test (30 s) (`wingate_30s`) | etwa 6–11 min | «Fünf bis zehn Minuten locker einfahren» · «Ein Versuch über 30 Sekunden» |
| Laktatstufentest (`lactate_step_test`) | so viele Stufen, wie der Test bei dir braucht + Aufwärmen | «Stufen von 3–5 Minuten» · «Allgemein aufwärmen» |
| 100 m Schwimmen (`swim_100m`) | deine Zeit über die Strecke | «100 m Freistil maximal absolvieren.» |
| 400 m Schwimmen (`swim_400m`) | deine Zeit über die Strecke + Aufwärmen | «Aufwärmen mit steigender Belastung bis nahe an das erwartete Tempo.» · «Ein Versuch auf Zeit.» |
| Inkrementeller Schwimmtest (`swim_incremental`) | Stufen bis zu deinem Abbruch + Aufwärmen | «Bis Tempo nicht mehr gehalten wird.» · «Standardisiert einschwimmen.» |
| Brick-Test (Rad auf Lauf) (`brick_bike_run`) | deine Zeit für den ganzen Durchgang + Aufwärmen | «Aufwärmen mit steigender Belastung bis nahe an das erwartete Tempo.» · «Ein Versuch auf Zeit.» |
| HYROX-Simulation (`hyrox_simulation`) | deine Zeit für den ganzen Durchgang | «8 × 1 km Lauf plus 8 Stationen.» |
| Kampfsport-Runden (`combat_rounds`) | die Runden und Pausen deines Wettkampfs + Aufwärmen | «Rundenlänge und Pause wie im eigenen Wettkampf» · «Allgemein aufwärmen» |
| Special Wrestling Fitness Test (`special_wrestling_fitness_test`) | etwa 3 min | «Drei Serien à 30 s» · «dazwischen 20 s Pause» · «nach einer Minute Pause erfassen» |
| Uchi-komi Fitness Test (`uchi_komi_fitness_test`) | etwa 7 min + Aufwärmen | «Aufwärmen, bis die Zielintensität kurz anliegt, dann fünf Minuten locker.» |
| JJAPT (BJJ-Anaerobtest) (`jjapt`) | etwa 9 min + Aufwärmen | «Aufwärmen, bis die Zielintensität kurz anliegt, dann fünf Minuten locker.» · «nach einer Minute erfassen» |
| Schlagtest über 3 Minuten (`punch_test_180s`) | etwa 3–4 min | «3:00 min; optional 1-min Recovery.» |
| Grappling-Zirkel 5 Minuten (`grappling_circuit_5min`) | etwa 5 min + Aufwärmen | «Aufwärmen und jede Übung» · «Ein Versuch über die feste Zeit.» |
| Ermüdungszirkel 4 × 30 s (`fatigue_circuit_4x30s`) | etwa 4 min + Aufwärmen | «Vier Sätze à 30 s» · «jeweils 30 s Pause» · «Allgemein aufwärmen» |
| Seilklettern (`rope_climb`) | etwa 5 min + Aufwärmen | «Aufwärmen und jede Übung» · «Ein Versuch über die feste Zeit.» |
| Seilspringen 3 Minuten (`rope_skipping_3min`) | etwa 8 min + Aufwärmen | «Aufwärmen, bis die Zielintensität kurz anliegt, dann fünf Minuten locker.» |
| Ski-Ergometer 1000 m (`ski_erg_1000m`) | etwa 10 min + deine Zeit über die Strecke | «Zehn Minuten locker einfahren» · «Ein Versuch über die» |
| Kriechen 30 m (`crawl_30m`) | deine Zeit über die Strecke + Aufwärmen | «Aufwärmen mit steigender Belastung bis nahe an das erwartete Tempo.» · «Ein Versuch auf Zeit.» |
| Hindernisbahn (`obstacle_course_sim`) | deine Zeit für den ganzen Durchgang + Aufwärmen | «Aufwärmen mit steigender Belastung bis nahe an das erwartete Tempo.» · «Ein Versuch auf Zeit.» |
| Bergauflauf (`uphill_run_test`) | deine Zeit über die Strecke + Aufwärmen | «Aufwärmen mit steigender Belastung bis nahe an das erwartete Tempo.» · «Ein Versuch auf Zeit.» |
| Bergablauf (`downhill_run_test`) | deine Zeit über die Strecke + Aufwärmen | «Aufwärmen mit steigender Belastung bis nahe an das erwartete Tempo.» · «Ein Versuch auf Zeit.» |
| Herzfrequenzdrift (`hr_drift_test`) | mindestens 60 min | «Mindestens 60 Minuten» |
| Submaximaler Effizienztest (`submax_efficiency_bike`) | etwa 25 min | «Zehn Minuten bei fest eingestellter Leistung» · «nach 15 Minuten Einfahren» |
| Wiederholter Sprint auf dem Rad (`repeated_sprint_bike`) | etwa 4 min + Aufwärmen | «Sechs Sprints à 10 s» · «dazwischen 30 s locker» · «Allgemein aufwärmen» |
| Rücken 100 m (`swim_100m_backstroke`) | deine Zeit über die Strecke + Aufwärmen | «Aufwärmen mit steigender Belastung bis nahe an das erwartete Tempo.» · «Ein Versuch auf Zeit.» |
| Brust 100 m (`swim_100m_breaststroke`) | deine Zeit über die Strecke + Aufwärmen | «Aufwärmen mit steigender Belastung bis nahe an das erwartete Tempo.» · «Ein Versuch auf Zeit.» |
| Schmetterling 100 m (`swim_100m_butterfly`) | deine Zeit über die Strecke + Aufwärmen | «Aufwärmen mit steigender Belastung bis nahe an das erwartete Tempo.» · «Ein Versuch auf Zeit.» |
| Kritische Schwimmgeschwindigkeit (CSS) (`swim_css_test`) | etwa 10 min + deine Zeit über die Strecke + Aufwärmen | «ausreichend erholen (mindestens zehn Minuten locker)» · «400 m maximal schwimmen» · «Standardisiert einschwimmen.» |
| Griffausdauer am Anzug (`gi_grip_hang`) | so lange, wie du die Position hältst + Aufwärmen | «bis die Position nicht mehr gehalten wird» · «Allgemein aufwärmen» |
| Liegestütz mit Handlösen (`hand_release_push_up`) | etwa 2 min | «2 Minuten.» |
| Sprint-Drag-Carry (`sprint_drag_carry`) | deine Zeit für den ganzen Durchgang | «Zeit vom Start bis zur letzten Linie» |
| 2-Meilen-Lauf (`run_2_mile`) | etwa 10–15 min + deine Zeit über die Strecke | «Zehn bis fünfzehn Minuten locker einlaufen» |
| Judogi-Klimmzug (dynamisch) (`judogi_chin_up_reps`) | ein Satz, bis keine saubere Wiederholung mehr gelingt | «Maximal viele gültige Wiederholungen ohne Loslassen» |
| Judogi-Klimmzug (isometrisch) (`judogi_chin_up_hold`) | so lange, wie du die Position hältst | «Maximale Haltezeit.» |
| Klimmzug im Untergriff (maximal) (`chin_up_max_reps`) | ein Satz, bis keine saubere Wiederholung mehr gelingt | «Maximal viele saubere Wiederholungen.» |
| Rumpfbeuger-Ausdauer (McGill) (`mcgill_flexor_endurance`) | so lange, wie du die Position hältst | «Maximale Haltezeit.» |
| Seitstütz-Ausdauer (`side_plank_endurance`) | so lange, wie du die Position hältst, je Seite | «Maximale Haltezeit.» · «Beide Seiten testen.» |
| Rumpfstrecker-Ausdauer (`trunk_extension_endurance`) | so lange, wie du die Position hältst | «Maximale Haltezeit.» |
| VO₂max (Spiroergometrie) (`vo2max_ergospirometry`) | Stufen bis zu deinem Abbruch | «Belastung bis Ausbelastung steigern.» |
| Karate Specific Aerobic Test (KSAT) (`ksat_karate`) | Stufen bis zu deinem Abbruch | «Belastungsstufen gemäß festem KSAT-Audio» · «Bis Ausbelastung.» |
| TAAA-Test (Taekwondo) (`taaa_test`) | etwa 3 min + Aufwärmen | «6 × 20 s Arbeit; 10 s Pause.» «Aufwärmen, dann einige Probetritte» |
| Fencing Endurance Test (FET) (`fencing_endurance_test`) | Stufen bis zu deinem Abbruch | «Geschwindigkeit/Stufe steigt» · «Bis Ausbelastung.» |
| Marathon-Zielzeit (`marathon_finish_time`) | deine Zeit über die Strecke | «42,195 km.» |
| Critical-Power-Test (`critical_power_test`) | etwa 22 min + Erholung dazwischen | «z.B. 3, 7 und 12 min maximal; ausreichende Erholung.» |
| 50 m Freistil auf Zeit (`swim_50m`) | deine Zeit über die Strecke | «50 m Freistil maximal schwimmen.» |
| Zugleinen-Schwimmen (30 s maximal) (`tethered_swim_30s`) | etwa 30 s + Aufwärmen | «30 s maximal.» · «Standardisiert einschwimmen.» |
| Sprint-Triathlon (Gesamtzeit) (`triathlon_sprint_time`) | deine Zeit über die Strecke | «Typisch 750 m Swim +20 km Bike +5 km Run» |
| Olympische Distanz (Gesamtzeit) (`triathlon_olympic_time`) | deine Zeit über die Strecke | «1,5 km +40 km +10 km.» |
| 500 m Ergometer auf Zeit (`row_500m`) | deine Zeit über die Strecke + Aufwärmen | «500 m maximal absolvieren.» · «Standardisiert aufwärmen.» |
| 30-s-Anaerobe Leistung (Ruderergometer) (`row_30s_power`) | etwa 30 s + Aufwärmen | «30 s maximal rudern.» · «Standardisiert aufwärmen.» |
| 1000-m-Lauf (`run_1000m`) | deine Zeit über die Strecke | «1.000 m maximal laufen.» |
| Yo-Yo Intermittent Recovery Test, Stufe 1 (`yo_yo_ir1`) | Stufen bis zu deinem Abbruch | «Geschwindigkeit steigt stufenweise.» · «bei zweitem Fehler Testende» |
| Repeated Sprint Ability (6 × 30 m) (`repeated_sprint_ability`) | etwa 100 s + Aufwärmen + die Versuche selbst | «6 Sprints; 20 s Pause.» · «Standardisiert aufwärmen.» |
| Halb-HYROX-Simulation (`hyrox_half_sim`) | deine Zeit für den ganzen Durchgang + Aufwärmen | «Aufwärmen mit steigender Belastung bis nahe an das erwartete Tempo.» · «Ein Versuch auf Zeit.» |
| Standardisierter GPP-Zirkel (`gpp_circuit`) | deine Zeit für den ganzen Durchgang + Aufwärmen | «Aufwärmen mit steigender Belastung bis nahe an das erwartete Tempo.» · «Ein Versuch auf Zeit.» |
| Herzfrequenz-Rückgang 60 s (`hr_recovery_60s`) | etwa 60 s + die Belastung davor | «nach 60 s Ruhe» · «Nach definierter Intervallbelastung» |
| Critical-Speed-Test (2–3 Läufe) (`critical_speed_run`) | etwa 34–105 min + Aufwärmen | «Zwei oder drei maximale Läufe» · «mindestens 30 Minuten Pause» · «zwischen 2 und 15 Minuten» · «Allgemein aufwärmen» |
| 3-Minuten-All-Out-Lauf (`run_3min_all_out`) | etwa 8 min + Aufwärmen | «Aufwärmen, bis die Zielintensität kurz anliegt, dann fünf Minuten locker.» |
| 5-Minuten-Lauf (MAS) (`run_5min_mas`) | etwa 10 min + Aufwärmen | «Aufwärmen, bis die Zielintensität kurz anliegt, dann fünf Minuten locker.» |
| Bronco-Test (1200 m Pendel) (`bronco_shuttle_1200m`) | deine Zeit über die Strecke + Aufwärmen | «Aufwärmen mit steigender Belastung bis nahe an das erwartete Tempo.» · «Ein Versuch auf Zeit.» |
| 30-15 Intermittent Fitness Test (`ift_30_15`) | Stufen bis zu deinem Abbruch + Aufwärmen | «30 s laufen, 15 s gehen» · «in festen Stufen bis zur Ausbelastung» · «Locker aufwärmen» |
| Talk-Test (erste Schwelle) (`vt1_talk_test`) | so viele Stufen, wie der Test bei dir braucht + Aufwärmen | «Stufen von 2–3 Minuten» · «Allgemein aufwärmen» |
| Ruffier-Dickson-Test (`ruffier_dickson_test`) | etwa 7 min | «Fünf Minuten ruhig liegen» · «30 tiefe Kniebeugen in 45 Sekunden» · «nach einer Minute Ruhe im Liegen» |
| Bosco-Sprungtest (60 s) (`bosco_jump_60s`) | etwa 6 min + Aufwärmen | «Aufwärmen, bis die Zielintensität kurz anliegt, dann fünf Minuten locker.» |
| Explosive Liegestütze (10 s) (`plyo_push_up_10s`) | etwa 5 min + Aufwärmen | «Aufwärmen, bis die Zielintensität kurz anliegt, dann fünf Minuten locker.» |
| Wandsitz (90°) (`wall_sit_hold`) | so lange, wie du die Position hältst + Aufwärmen | «Zeit bis zum Abbruch» · «Allgemein aufwärmen» |
| Einbeinige Kniebeuge (Pistol) (`pistol_squat_test`) | je Seite ein Satz, bis keine saubere Wiederholung mehr gelingt + Aufwärmen | «Je Bein bis zum Abbruch» · «Allgemein aufwärmen» |
| Dips (maximal) (`dips_max_reps`) | ein Satz, bis keine saubere Wiederholung mehr gelingt + Aufwärmen | «Ohne Pause bis zum Abbruch.» · «Allgemein aufwärmen» |
| Körperrudern (maximal) (`inverted_row_max_reps`) | ein Satz, bis keine saubere Wiederholung mehr gelingt + Aufwärmen | «Maximale Wiederholungen» · «Allgemein aufwärmen» |
| Copenhagen-Adduktorenhalten (`copenhagen_adductor_hold`) | so lange, wie du die Position hältst, je Seite + Aufwärmen | «Haltezeit je Seite» · «Allgemein aufwärmen» |
| Einbeinige Hamstring-Brücke (`single_leg_hamstring_bridge`) | je Seite ein Satz, bis keine saubere Wiederholung mehr gelingt + Aufwärmen | «Je Bein bis zum Abbruch» · «Allgemein aufwärmen» |
| Sandbag Lunges 100 m (`sandbag_lunges_100m`) | deine Zeit über die Strecke + Aufwärmen | «Aufwärmen mit steigender Belastung bis nahe an das erwartete Tempo.» · «Ein Versuch auf Zeit.» |
| 3-Minuten-Burpee-Test (`burpee_test_3min`) | etwa 3 min + Aufwärmen | «Aufwärmen und jede Übung» · «Ein Versuch über die feste Zeit.» |
| Sprawl-Test (60 s) (`sprawl_test_60s`) | etwa 60 s + Aufwärmen | «Aufwärmen und jede Übung» · «Ein Versuch über die feste Zeit.» |
| Personenrettung ziehen (20 m) (`casualty_drag_20m`) | deine Zeit über die Strecke + Aufwärmen | «Aufwärmen mit steigender Belastung bis nahe an das erwartete Tempo.» · «Ein Versuch auf Zeit.» |
| 505-Richtungswechsel (je Bein) (`agility_505`) | etwa 3–5 min + Aufwärmen + die Versuche selbst | «Zwei Versuche je Drehbein mit mindestens 90 Sekunden Pause.» · «Aufwärmen mit Läufen» |
| Einfachreaktion am Bildschirm (`reaction_simple_tap`) | etwa 1 min | «Nach 1–3 s (zufällig)» · «8 Übungsdurchgänge, dann 20 gewertete» |
| Wahlreaktion am Bildschirm (4 Felder) (`reaction_choice_tap`) | etwa 1–2 min | «Nach 1–3 s (zufällig)» · «8 Übungsdurchgänge, dann 40 gewertete» |

## Ohne Dauer (32 Tests)

`peak_power_5s`, `reactive_agility_test`, `trunk_peak_torque`, `peak_punch_force`, `powerkube_punch_power`, `force_velocity_jump_profile`, `taikt_kick_test`, `shuttle_5x5m`, `lunge_time`, `pencak_silat_agility`, `fv_profile_ergometer`, `whole_body_isometric_force`, `single_leg_hop`, `approach_vertical_jump`, `ckcuest`, `modified_push_up_test`, `eccentric_adductor_strength`, `isometric_adduction_single_leg`, `isometric_mid_thigh_pull`, `multiple_jump_test`, `deadlift_3rm_aft`, `strength_5rm`, `strength_3rm`, `strength_10rm`, `opener_simulation`, `margaria_kalamen_stair`, `flying_sprint_20m`, `drop_jump_rsi`, `five_bound_test`, `seated_med_ball_throw`, `fv_profile_jump`, `shuttle_4x10m`

## Eignung aus der Beschreibung (25 Tests)

| Test | Anzeige | Fundstellen |
|---|---|---|
| 5 km Lauf (`run_5k`) | Nicht am selben Tag wie andere Ausdauertests. | «An einem anderen Tag als andere Ausdauertests durchführen.» |
| Special Judo Fitness Test (`special_judo_fitness_test`) | Gedacht für: Judo | «Judokaspezifische» |
| Sled Push (`sled_push`) | Gedacht für: HYROX | «innerhalb des HYROX-Standards» |
| 10 km Lauf (`run_10k`) | Nicht am selben Tag wie andere Ausdauertests. | «An einem anderen Tag als andere Ausdauertests durchführen.» |
| Wingate-Test (30 s) (`wingate_30s`) | Nicht am selben Tag wie andere Maximaltests. | «nicht am selben Tag wie andere Maximaltests» |
| HYROX-Simulation (`hyrox_simulation`) | Gedacht für: HYROX | «standardisierten HYROX-Rennformat» |
| Special Wrestling Fitness Test (`special_wrestling_fitness_test`) | Gedacht für: Ringen | «Ringerspezifische» |
| JJAPT (BJJ-Anaerobtest) (`jjapt`) | Gedacht für: BJJ | «BJJ-Anaerobtest» |
| Schlagtest über 3 Minuten (`punch_test_180s`) | Gedacht für: Boxen | «boxspezifische Runde» |
| Bergablauf (`downhill_run_test`) | Nicht in der Woche vor einem Wettkampf. | «Nicht in der Woche vor einem Wettkampf durchführen» |
| Submaximaler Effizienztest (`submax_efficiency_bike`) | Nicht nach harten Einheiten und nicht bei Hitze. | «Nicht nach harten Einheiten und nicht bei Hitze durchführen.» |
| Judogi-Klimmzug (dynamisch) (`judogi_chin_up_reps`) | Gedacht für: Judo | «Judojacke» |
| Judogi-Klimmzug (isometrisch) (`judogi_chin_up_hold`) | Gedacht für: Judo | «judospezifische» |
| Maximale Schlagkraft (`peak_punch_force`) | Gedacht für: Boxen | «Boxschlags» |
| Karate Specific Aerobic Test (KSAT) (`ksat_karate`) | Gedacht für: Karate | «Karatespezifische» |
| TAIKT (Taekwondo-Kicktest) (`taikt_kick_test`) | Gedacht für: Taekwondo | «Taekwondospezifische» |
| TAAA-Test (Taekwondo) (`taaa_test`) | Gedacht für: Taekwondo | «TAAA-Test (Taekwondo)» |
| Fencing Endurance Test (FET) (`fencing_endurance_test`) | Gedacht für: Fechten | «Fechtspezifische» |
| Ausfallzeit (Fechten) (`lunge_time`) | Gedacht für: Fechten | «Ausfallzeit (Fechten)» |
| Agility-Test (Pencak Silat) (`pencak_silat_agility`) | Gedacht für: Pencak Silat | «Sportartspezifische» · «(Pencak Silat)» |
| 3RM Kniebeuge, Bankdrücken, Kreuzheben (`strength_3rm`) | Nur für Erfahrene, mit sicherer Technik und Sicherung. | «nur für Erfahrene» · «Nur mit sicherer Technik und Sicherung.» |
| Halb-HYROX-Simulation (`hyrox_half_sim`) | Gedacht für: HYROX | «Halb-HYROX-Simulation» |
| Bronco-Test (1200 m Pendel) (`bronco_shuttle_1200m`) | Stammt aus dem Mannschaftssport. | «Ausdauertest aus dem Mannschaftssport.» |
| Sandbag Lunges 100 m (`sandbag_lunges_100m`) | Gedacht für: HYROX | «Die HYROX-Station als Einzeltest.» |
| Personenrettung ziehen (20 m) (`casualty_drag_20m`) | Gedacht für: Feuerwehr, Polizei, Militär | «Feuerwehr, Polizei, Militär und Rettungsdienst» |

Dazu aus Kennfeldern: «Braucht Geräte oder Personal, die es meist nur in einem Institut gibt.» bei `setting: 'lab'` (`wingate_30s`, `lactate_step_test`, `trunk_peak_torque`, `peak_punch_force`, `powerkube_punch_power`, `vo2max_ergospirometry`, `force_velocity_jump_profile`, `fv_profile_ergometer`, `tethered_swim_30s`, `whole_body_isometric_force`, `eccentric_adductor_strength`, `isometric_adduction_single_leg`, `isometric_mid_thigh_pull`) und «Geht nach seiner Anleitung nicht an die Leistungsgrenze.» bei `hr_drift_test`, `submax_efficiency_bike`, `vt1_talk_test`.
