# Zuordnung Übung → Bild (R7, Stand R8)

Erzeugt von `design/redesign/r7/bildtabelle.py` aus dem Quellstand. Nicht von Hand ändern.

- Übungsdatenbank (`exerciseRegistry.json`): **128** Übungen
- Bewegungssequenzen `public/testbilder/U_<key>.jpg`: **72** Schlüssel (alter Katalog `data/exercises.ts`, 72 Übungen)
- Direkte Zuordnung Datenbank ↔ alter Katalog (`legacyExerciseMap.ts`): **35**
- Datenbankübungen mit Sequenzbild: **35**, ohne: **93**
- In Programmplänen verwendet: **65** Datenbankübungen, davon ohne Bild **35**
- Sequenzbilder ohne Datenbank-Gegenstück (nur alter Katalog, Logs, Import, Suche): **37**
- Freigestellte Vorschaubilder (`public/uebungen/<schlüssel>-<80|128|184|276>.webp`): **3** (back_squat, pull_up, romanian_deadlift)

Priorität: **F** = Freisteller vorhanden · **A** = in Plänen verwendet, ohne Bild · **B** = in Plänen, Sequenz vorhanden (Vorschaubild fehlt) · **C** = in keinem Plan.

## Übungsdatenbank (128)

| Nr | Kennung | Name | Kat. | Alter Schlüssel | Sequenz | Freisteller | Planverw. | Prio |
|---:|---|---|---|---|---|---|---:|:-:|
| 1 | `EX_STR_BAR_001_KNIEBEUGE` | Kniebeuge (Back Squat) | STR_BAR | `back_squat` | ja | ja | 94 | F |
| 2 | `EX_STR_BAR_002_FRONTKNIEBEUGE` | Frontkniebeuge (Front Squat) | STR_BAR | `front_squat` | ja | — | 18 | B |
| 3 | `EX_STR_BAR_003_KREUZHEBEN` | Kreuzheben (Deadlift, konventionell) | STR_BAR | `deadlift` | ja | — | 43 | B |
| 4 | `EX_STR_BAR_004_RUMANISCHES_KREUZHEBEN` | Rumänisches Kreuzheben (RDL) | STR_BAR | `romanian_deadlift` | ja | ja | 95 | F |
| 5 | `EX_STR_BAR_005_BANKDRUCKEN` | Bankdrücken (Bench Press) | STR_BAR | `bench_press` | ja | — | 82 | B |
| 6 | `EX_STR_BAR_006_VORGEBEUGTES_RUDERN` | Vorgebeugtes Rudern (Bent-Over Row) | STR_BAR | `barbell_row` | ja | — | 60 | B |
| 7 | `EX_STR_BAR_007_UBERKOPFDRUCKEN` | Überkopfdrücken (Overhead Press / Military Press) | STR_BAR | `overhead_press` | ja | — | 72 | B |
| 8 | `EX_STR_BAR_008_POWER_CLEAN` | Power Clean (Power-Umsetzen) | STR_BAR | `power_clean` | ja | — | 0 | C |
| 9 | `EX_STR_BAR_009_SUMO_KREUZHEBEN` | Sumo-Kreuzheben | STR_BAR | `sumo_deadlift` | ja | — | 8 | B |
| 10 | `EX_STR_BAR_010_GOOD_MORNING` | Good Morning | STR_BAR | — | — | — | 3 | A |
| 11 | `EX_STR_BAR_011_HIP_THRUST_BECKENHEBEN_MIT_L` | Hip Thrust / Beckenheben mit Langhantel | STR_BAR | `hip_thrust` | ja | — | 20 | B |
| 12 | `EX_STR_BAR_012_ZERCHER_KNIEBEUGE` | Zercher-Kniebeuge | STR_BAR | — | — | — | 0 | C |
| 13 | `EX_STR_BAR_013_PENDLAY_RUDERN` | Pendlay Rudern (explosives vorgebeugtes Rudern) | STR_BAR | — | — | — | 0 | C |
| 14 | `EX_STR_BAR_014_PAUSEN_KNIEBEUGE` | Pausen-Kniebeuge (Pause Squat) | STR_BAR | — | — | — | 13 | A |
| 15 | `EX_STR_BAR_015_SNATCH_GRIP_DEADLIFT` | Snatch-Grip Deadlift (Kreuzheben mit Reißgriff) | STR_BAR | — | — | — | 0 | C |
| 16 | `EX_STR_BAR_016_AUSFALLSCHRITT_MIT_LANGHANTE` | Ausfallschritt mit Langhantel (Barbell Lunge) | STR_BAR | — | — | — | 0 | C |
| 17 | `EX_STR_BAR_017_STEP_UP` | Step-Up (Kurzhantel-Step-Up, alternativ Langhantel) | STR_BAR | — | — | — | 36 | A |
| 18 | `EX_STR_ACC_018_KURZHANTEL_BANKDRUCKEN` | Kurzhantel-Bankdrücken (flach/schräg) | STR_ACC | `db_bench_press` | ja | — | 77 | B |
| 19 | `EX_STR_ACC_019_EINARMIGES_KURZHANTEL_RUDERN` | Einarmiges Kurzhantel-Rudern | STR_ACC | `db_row` | ja | — | 30 | B |
| 20 | `EX_STR_ACC_020_SCHULTERDRUCKEN_MIT_KURZHANT` | Schulterdrücken mit Kurzhanteln (stehend/sitzend) | STR_ACC | `db_shoulder_press` | ja | — | 26 | B |
| 21 | `EX_STR_ACC_021_GOBLET_SQUAT` | Goblet Squat (Kurzhantel/Kettlebell) | STR_ACC | — | — | — | 2 | A |
| 22 | `EX_STR_ACC_022_BEINPRESSE` | Beinpresse (45°/horizontal) | STR_ACC | `leg_press` | ja | — | 52 | B |
| 23 | `EX_STR_ACC_023_BEINBEUGER_LIEGEND` | Beinbeuger liegend (Lying Leg Curl) | STR_ACC | `leg_curl_lying` | ja | — | 42 | B |
| 24 | `EX_STR_ACC_024_BEINSTRECKER` | Beinstrecker (Leg Extension) | STR_ACC | `leg_extension` | ja | — | 0 | C |
| 25 | `EX_STR_ACC_025_WADENHEBEN_STEHEND` | Wadenheben stehend (Smith/Maschine/Langhantel) | STR_ACC | `calf_raise_standing` | ja | — | 68 | B |
| 26 | `EX_STR_ACC_026_KABEL_RUDERN_SITZEND` | Kabel-Rudern sitzend (enger Griff) | STR_ACC | `cable_row` | ja | — | 16 | B |
| 27 | `EX_STR_ACC_027_LATZUG_ZUR_BRUST` | Latzug zur Brust (Lat Pulldown) | STR_ACC | `lat_pulldown_wide` | ja | — | 46 | B |
| 28 | `EX_STR_ACC_028_FACE_PULL` | Face Pull (Kabelzug zum Gesicht) | STR_ACC | `face_pull` | ja | — | 60 | B |
| 29 | `EX_STR_ACC_029_BUTTERFLY_CABLE_FLY` | Butterfly / Cable Fly (Kabel-Fliegende) | STR_ACC | `cable_fly` | ja | — | 32 | B |
| 30 | `EX_STR_ACC_030_BIZEPSCURL_MIT_KURZHANTELN` | Bizepscurl mit Kurzhanteln | STR_ACC | `db_curl` | ja | — | 32 | B |
| 31 | `EX_STR_ACC_031_TRIZEPSDRUCKEN_AM_KABEL` | Trizepsdrücken am Kabel (Pushdown) | STR_ACC | `triceps_pushdown` | ja | — | 42 | B |
| 32 | `EX_STR_ACC_032_SEITHEBEN_MIT_KURZHANTELN` | Seitheben mit Kurzhanteln | STR_ACC | `lateral_raise` | ja | — | 42 | B |
| 33 | `EX_STR_ACC_033_HIP_THRUST_MASCHINE_SISSY_SQ` | Hip-Thrust-Maschine / Sissy-Squat-Alternative: nordic-artige Beinbeugung stehend am Kabel (Cable Leg Curl) | STR_ACC | — | — | — | 0 | C |
| 34 | `EX_BW_034_LIEGESTUTZ` | Liegestütz (Push-up) | BW | `push_up` | ja | — | 32 | B |
| 35 | `EX_BW_035_KLIMMZUG` | Klimmzug (Pull-up, Obergriff) | BW | `pull_up` | ja | ja | 65 | F |
| 36 | `EX_BW_036_CHIN_UP` | Chin-up (Untergriff-Klimmzug) | BW | — | — | — | 0 | C |
| 37 | `EX_BW_037_DIPS` | Dips (Barrenstütz) | BW | `dip` | ja | — | 0 | C |
| 38 | `EX_BW_038_INVERTED_ROW_AUSTRALIAN_PULL` | Inverted Row / Australian Pull-up (waagerechtes Ziehen) | BW | — | — | — | 16 | A |
| 39 | `EX_BW_039_DIAMANT_LIEGESTUTZ` | Diamant-Liegestütz (Diamond Push-up) | BW | — | — | — | 0 | C |
| 40 | `EX_BW_040_PIKE_PUSH_UP_HANDSTAND_LIEGE` | Pike Push-up / Handstand-Liegestütz (progressiv) | BW | — | — | — | 0 | C |
| 41 | `EX_BW_041_PISTOL_SQUAT` | Pistol Squat (Einbein-Kniebeuge) | BW | — | — | — | 0 | C |
| 42 | `EX_BW_042_NORDIC_HAMSTRING_CURL` | Nordic Hamstring Curl (nordische Beinbeugung) | BW | — | — | — | 37 | A |
| 43 | `EX_BW_043_BULGARISCHE_SPLIT_KNIEBEUGE` | Bulgarische Split-Kniebeuge (Bulgarian Split Squat) | BW | `bulgarian_split_squat` | ja | — | 6 | B |
| 44 | `EX_BW_044_BURPEE` | Burpee | BW | — | — | — | 20 | A |
| 45 | `EX_BW_045_MOUNTAIN_CLIMBERS` | Mountain Climbers | BW | — | — | — | 0 | C |
| 46 | `EX_BW_046_EINBEINIGE_BECKENHEBUNG` | Einbeinige Beckenhebung (Single-Leg Glute Bridge) | BW | — | — | — | 18 | A |
| 47 | `EX_BW_047_HANGENDES_BEINHEBEN` | Hängendes Beinheben (Hanging Leg Raise) | BW | `hanging_leg_raise` | ja | — | 0 | C |
| 48 | `EX_BW_048_HOLLOW_BODY_HOLD` | Hollow Body Hold | BW | — | — | — | 8 | A |
| 49 | `EX_BW_049_SEITSTUTZ` | Seitstütz (Side Plank) | BW | — | — | — | 10 | A |
| 50 | `EX_BW_050_BEAR_CRAWL` | Bear Crawl (Bärengang) | BW | — | — | — | 0 | C |
| 51 | `EX_BW_051_SUPERMAN_RUCKENSTRECKEN_HALT` | Superman / Rückenstrecken-Halteübung (Prone Back Extension) | BW | — | — | — | 0 | C |
| 52 | `EX_PLYO_052_BOX_JUMP` | Box Jump (Kastensprung) | PLYO | `box_jump` | ja | — | 16 | B |
| 53 | `EX_PLYO_053_DEPTH_JUMP` | Depth Jump (Tiefsprung) | PLYO | — | — | — | 0 | C |
| 54 | `EX_PLYO_054_COUNTERMOVEMENT_JUMP` | Countermovement Jump (CMJ, Strecksprung mit Gegenbewegung) | PLYO | — | — | — | 0 | C |
| 55 | `EX_PLYO_055_WEITSPRUNG_AUS_DEM_STAND` | Weitsprung aus dem Stand (Broad Jump) | PLYO | — | — | — | 0 | C |
| 56 | `EX_PLYO_056_HOCKSTRECKSPRUNG` | Hockstrecksprung (Tuck Jump) | PLYO | — | — | — | 0 | C |
| 57 | `EX_PLYO_057_HURDEN_HOPS` | Hürden-Hops (Hurdle Hops, ein-/beidbeinig) | PLYO | — | — | — | 0 | C |
| 58 | `EX_PLYO_058_EINBEINIGER_HOP_HOP_SERIE` | Einbeiniger Hop / Hop-Serie (Single-Leg Hop) | PLYO | — | — | — | 0 | C |
| 59 | `EX_PLYO_059_BOUNDING` | Bounding (Sprengläufe/Sprungläufe) | PLYO | — | — | — | 0 | C |
| 60 | `EX_PLYO_060_SEITLICHE_BOUNDS` | Seitliche Bounds (Lateral Bounds / Skater Jumps) | PLYO | — | — | — | 0 | C |
| 61 | `EX_PLYO_061_PLYO_LIEGESTUTZ` | Plyo-Liegestütz (Plyometric Push-up) | PLYO | — | — | — | 8 | A |
| 62 | `EX_PLYO_062_MEDIZINBALL_UBERKOPF_WURF_NA` | Medizinball-Überkopf-Wurf nach vorn (Overhead Slam Throw) | PLYO | — | — | — | 8 | A |
| 63 | `EX_PLYO_063_MEDIZINBALL_ROTATIONSWURF_SE` | Medizinball-Rotationswurf seitlich (Rotational Scoop Toss) | PLYO | — | — | — | 8 | A |
| 64 | `EX_PLYO_064_SEILSPRINGEN` | Seilspringen (Jump Rope / Double Unders) | PLYO | — | — | — | 8 | A |
| 65 | `EX_PLYO_065_DROP_LANDING_LANDUNGSTRAININ` | Drop Landing / Landungstraining | PLYO | — | — | — | 0 | C |
| 66 | `EX_PLYO_066_SPRINT_START_BESCHLEUNIGUNG_` | Sprint-Start-Beschleunigung mit Sled (Sled Sprint, resisted) | PLYO | — | — | — | 0 | C |
| 67 | `EX_PLYO_067_ZWEIBEINIGER_SPRUNG_AUF_TIEF` | Zweibeiniger Sprung auf tiefe Hocke (Squat Jump) | PLYO | — | — | — | 0 | C |
| 68 | `EX_OLY_068_REIEN` | Reißen (Snatch) | OLY | — | — | — | 0 | C |
| 69 | `EX_OLY_069_UMSETZEN_UND_STOEN` | Umsetzen und Stoßen (Clean & Jerk) | OLY | — | — | — | 0 | C |
| 70 | `EX_OLY_070_HANG_POWER_CLEAN` | Hang Power Clean (Hängendes Power-Umsetzen) | OLY | — | — | — | 8 | A |
| 71 | `EX_OLY_071_POWER_SNATCH` | Power Snatch | OLY | — | — | — | 0 | C |
| 72 | `EX_OLY_072_CLEAN_PULL_SNATCH_PULL` | Clean Pull / Snatch Pull (Zug ohne Umschwenken) | OLY | — | — | — | 0 | C |
| 73 | `EX_OLY_073_PUSH_PRESS` | Push Press | OLY | — | — | — | 0 | C |
| 74 | `EX_OLY_074_SPLIT_JERK` | Split Jerk (Stoßen im Ausfallschritt) | OLY | — | — | — | 0 | C |
| 75 | `EX_OLY_075_OVERHEAD_SQUAT` | Overhead Squat (Überkopf-Kniebeuge) | OLY | — | — | — | 0 | C |
| 76 | `EX_OLY_076_FRONT_SQUAT_THRUSTER` | Front Squat → Thruster (Kurzhantel/Langhantel) | OLY | — | — | — | 12 | A |
| 77 | `EX_OLY_077_MUSCLE_SNATCH` | Muscle Snatch (Reißen ohne Umschwenken unter die Hocke) | OLY | — | — | — | 0 | C |
| 78 | `EX_KB_078_KETTLEBELL_SWING` | Kettlebell Swing (beidhändig) | KB | `kettlebell_swing` | ja | — | 26 | B |
| 79 | `EX_KB_079_KETTLEBELL_SNATCH` | Kettlebell Snatch | KB | — | — | — | 0 | C |
| 80 | `EX_KB_080_KETTLEBELL_CLEAN_AND_PRESS` | Kettlebell Clean & Press (einarmig) | KB | — | — | — | 0 | C |
| 81 | `EX_KB_081_TURKISH_GET_UP` | Turkish Get-Up (TGU) | KB | — | — | — | 8 | A |
| 82 | `EX_KB_082_GOBLET_SQUAT` | Goblet Squat (Kettlebell) | KB | — | — | — | 50 | A |
| 83 | `EX_KB_083_KETTLEBELL_FRONT_RACK_SQUAT` | Kettlebell Front Rack Squat (doppelt/einarmig) | KB | — | — | — | 0 | C |
| 84 | `EX_KB_084_KETTLEBELL_WINDMILL` | Kettlebell Windmill | KB | — | — | — | 0 | C |
| 85 | `EX_KB_085_FARMERS_WALK` | Farmers Walk (Kettlebells/Kurzhanteln) | KB | `farmers_walk` | ja | — | 36 | B |
| 86 | `EX_KB_086_EINBEINIGE_RUMANISCHE_KETTLE` | Einbeinige rumänische Kettlebell-Deadlift-Variante (Single-Leg RDL) | KB | — | — | — | 0 | C |
| 87 | `EX_SPD_087_MAXIMAL_SPRINTS` | Maximal-Sprints (frei, 10–60 m) | SPD | — | — | — | 0 | C |
| 88 | `EX_SPD_088_BERGSPRINTS` | Bergsprints (Hill Sprints) | SPD | — | — | — | 0 | C |
| 89 | `EX_SPD_089_SLED_PUSH_PROWLER_PUSH` | Sled Push / Prowler Push | SPD | — | — | — | 16 | A |
| 90 | `EX_SPD_090_5_10_5_SHUTTLE_RUN` | 5-10-5 Shuttle Run (Pro-Agility) | SPD | — | — | — | 8 | A |
| 91 | `EX_SPD_091_REAKTIVE_AGILITAT` | Reaktive Agilität (Spiegel-/Reaktionsdrill) | SPD | — | — | — | 0 | C |
| 92 | `EX_SPD_092_LEITERDRILLS` | Leiterdrills (Agility Ladder: Ickey Shuffle, Two-in) | SPD | — | — | — | 0 | C |
| 93 | `EX_SPD_093_A_SKIP_B_SKIP` | A-Skip / B-Skip (Lauf-ABC) | SPD | — | — | — | 0 | C |
| 94 | `EX_SPD_094_ABBREMS_DRILL` | Abbrems-Drill (Deceleration: Sprint-to-Stop) | SPD | — | — | — | 0 | C |
| 95 | `EX_SPD_095_SEITWARTS_SHUFFLE_CROSSOVER_` | Seitwärts-Shuffle + Crossover-Steps (Defensive Slides) | SPD | — | — | — | 0 | C |
| 96 | `EX_SPD_096_REAKTIVE_BALL_PARTNER_RICHTU` | Reaktive Ball-/Partner-Richtungsspiele (Small-Sided-Style) | SPD | — | — | — | 0 | C |
| 97 | `EX_MOB_097_WORLD_S_GREATEST_STRETCH` | World's Greatest Stretch (Komplex-Hüftmobilisierung) | MOB | — | — | — | 10 | A |
| 98 | `EX_MOB_098_TIEFE_HOCKEN_HALTEPOSITION` | Tiefe Hocken-Halteposition (Deep Squat Hold) | MOB | — | — | — | 3 | A |
| 99 | `EX_MOB_099_90_90_HIP_SWITCH` | 90/90 Hip Switch (Hüft-Rotationswechsel) | MOB | — | — | — | 0 | C |
| 100 | `EX_MOB_100_SPRUNGGELENK_DORSALFLEXIONS_` | Sprunggelenk-Dorsalflexions-Mobilisierung (Knee-to-Wall) | MOB | — | — | — | 2 | A |
| 101 | `EX_MOB_101_OPEN_BOOK` | Open Book (Brustwirbelsäulen-Rotation) | MOB | — | — | — | 3 | A |
| 102 | `EX_MOB_102_COUCH_STRETCH` | Couch Stretch (Hüftbeuger-/Quadrizeps-Dehnung) | MOB | — | — | — | 8 | A |
| 103 | `EX_MOB_103_PIGEON_POSE_FIGURE_4` | Pigeon Pose / Figure-4 (Gluteus-/Piriformis-Dehnung) | MOB | — | — | — | 0 | C |
| 104 | `EX_MOB_104_KATZE_KUH_SEGMENTALE_WIRBELS` | Katze-Kuh (Cat-Cow) / Segmentale Wirbelsäulen-Mobilisation | MOB | — | — | — | 0 | C |
| 105 | `EX_MOB_105_BAND_SHOULDER_DISLOCATE` | Band Shoulder Pass-Through (Schulter-Mobilisierung mit Band, vormals Dislocate) | MOB | — | — | — | 9 | A |
| 106 | `EX_MOB_106_AKTIVE_BEINSCHWINGEN` | Aktive Beinschwingen (Leg Swings, sagittal & lateral) | MOB | — | — | — | 15 | A |
| 107 | `EX_CORE_107_UNTERARMSTUTZ` | Unterarmstütz (Plank) | CORE | `plank` | ja | — | 103 | B |
| 108 | `EX_CORE_108_AB_WHEEL_ROLLOUT` | Ab Wheel Rollout (Bauchrad-Rollout) | CORE | `ab_wheel` | ja | — | 31 | B |
| 109 | `EX_CORE_109_PALLOF_PRESS` | Pallof Press (Anti-Rotations-Drücken) | CORE | — | — | — | 32 | A |
| 110 | `EX_CORE_110_DEAD_BUG` | Dead Bug (toter Käfer) | CORE | — | — | — | 27 | A |
| 111 | `EX_CORE_111_BIRD_DOG` | Bird Dog | CORE | — | — | — | 16 | A |
| 112 | `EX_CORE_112_COPENHAGEN_ADDUKTION` | Copenhagen-Adduktion (Side Plank Adduction) | CORE | — | — | — | 0 | C |
| 113 | `EX_CORE_113_LANDMINE_ROTATION` | Landmine Rotation (Kreuzhebel-Rotation) | CORE | — | — | — | 8 | A |
| 114 | `EX_CORE_114_KABEL_WOODCHOP` | Kabel-Woodchop (Kabelzug-Holzhacken) | CORE | — | — | — | 0 | C |
| 115 | `EX_CORE_115_SUITCASE_CARRY` | Suitcase Carry (einseitiges Tragen) | CORE | — | — | — | 4 | A |
| 116 | `EX_CORE_116_STIR_THE_POT` | Stir the Pot (Plank-Kreise am Gymnastikball) | CORE | — | — | — | 0 | C |
| 117 | `EX_CORE_117_HANGING_KNEE_RAISE_TOES_TO_B` | Hanging Knee Raise → Toes-to-Bar (Progression) | CORE | — | — | — | 0 | C |
| 118 | `EX_CORE_118_RUSSIAN_TWIST_MIT_MEDIZINBAL` | Russian Twist mit Medizinball (kontrolliert) | CORE | — | — | — | 0 | C |
| 119 | `EX_COND_119_RUDERERGOMETER` | Ruderergometer (Concept2) | COND | `rowing_erg` | ja | — | 0 | C |
| 120 | `EX_COND_120_SKIERG` | SkiErg (Skilanglauf-Ergometer) | COND | — | — | — | 0 | C |
| 121 | `EX_COND_121_ASSAULT_BIKE_AIR_BIKE` | Assault Bike / Air Bike (Intervalle) | COND | — | — | — | 0 | C |
| 122 | `EX_COND_122_BATTLE_ROPES` | Battle Ropes (Schlachtseile) | COND | — | — | — | 8 | A |
| 123 | `EX_COND_123_WALL_BALLS` | Wall Balls (Kurzhantel-Ball-Würfe an die Wand) | COND | — | — | — | 8 | A |
| 124 | `EX_COND_124_SANDBAG_CARRY_SANDBAG_TO_SHO` | Sandbag Carry / Sandbag-to-Shoulder | COND | — | — | — | 0 | C |
| 125 | `EX_COND_125_SLED_DRAG_RUCKWARTS_SCHLITTE` | Sled Drag / Rückwärts-Schlittenziehen | COND | — | — | — | 0 | C |
| 126 | `EX_COND_126_BOX_STEP_OVERS` | Box Step-Overs (Kasten-Übersteige mit Gewicht) | COND | — | — | — | 8 | A |
| 127 | `EX_COND_127_MEDIZINBALL_BRUSTWURF_AUS_DE` | Medizinball-Brustwurf aus dem Knien (Chest Pass) | COND | — | — | — | 0 | C |
| 128 | `EX_COND_128_ISOMETRISCHER_MID_THIGH_PULL` | Isometrischer Mid-Thigh Pull (IMTP, Racks) | COND | — | — | — | 0 | C |

## Nur im alten Katalog (37, alle mit Sequenzbild)

Diese Übungen erscheinen in Trainingslogs, im Import (Strong/Hevy), in der Suche und als Zusatz im Katalog. Varianten (z. B. Latzug eng) sind bewusst keiner Datenbankübung zugeordnet.

| Schlüssel | Name | Sequenz |
|---|---|---|
| `hack_squat` | Hackenschmidt-Kniebeuge | ja |
| `lunge` | Ausfallschritte | ja |
| `leg_curl_seated` | Beinbeuger sitzend | ja |
| `adductor_machine` | Adduktoren-Maschine | ja |
| `glute_bridge` | Glute Bridge | ja |
| `abductor_machine` | Abduktoren-Maschine | ja |
| `calf_raise_seated` | Wadenheben sitzend | ja |
| `incline_bench_press` | Schrägbankdrücken (Langhantel) | ja |
| `db_incline_press` | Kurzhantel-Schrägbankdrücken | ja |
| `chest_press_machine` | Brustpresse Maschine | ja |
| `pec_deck` | Butterfly | ja |
| `lat_pulldown_close` | Latzug eng | ja |
| `t_bar_row` | T-Bar-Rudern | ja |
| `chest_supported_row` | Rudermaschine (Chest Supported) | ja |
| `cable_pullover` | Überzüge (Kabel) | ja |
| `hyperextension` | Hyperextensions | ja |
| `shoulder_press_machine` | Schulterpresse Maschine | ja |
| `cable_lateral_raise` | Seitheben (Kabel) | ja |
| `reverse_fly` | Reverse Flys | ja |
| `front_raise` | Frontheben | ja |
| `arnold_press` | Arnold Press | ja |
| `shrug` | Shrugs | ja |
| `barbell_curl` | Bizepscurls (Langhantel) | ja |
| `hammer_curl` | Hammercurls | ja |
| `preacher_curl` | Scottcurls | ja |
| `cable_curl` | Kabelcurls | ja |
| `concentration_curl` | Konzentrationscurls | ja |
| `overhead_triceps_extension` | Overhead-Trizepsdrücken | ja |
| `skull_crusher` | Skullcrusher | ja |
| `close_grip_bench` | Enges Bankdrücken | ja |
| `triceps_kickback` | Trizeps-Kickbacks | ja |
| `crunch` | Crunches | ja |
| `cable_crunch` | Kabel-Crunches | ja |
| `russian_twist` | Russian Twist | ja |
| `treadmill` | Laufband | ja |
| `stair_climber` | Stepper | ja |
| `bike_erg` | Fahrrad-Ergometer | ja |

## Bedarf nach Priorität

- **F**: 3 Übungen
- **A**: 35 Übungen — häufigste: Goblet Squat (50), Nordic Hamstring Curl (37), Step-Up (36), Pallof Press (32), Dead Bug (27), Burpee (20), Einbeinige Beckenhebung (18), Inverted Row / Australian Pull-up (16), Sled Push / Prowler Push (16), Bird Dog (16), Aktive Beinschwingen (15), Pausen-Kniebeuge (13)
- **B**: 27 Übungen — häufigste: Unterarmstütz (103), Bankdrücken (82), Kurzhantel-Bankdrücken (77), Überkopfdrücken (72), Wadenheben stehend (68), Vorgebeugtes Rudern (60), Face Pull (60), Beinpresse (52), Latzug zur Brust (46), Kreuzheben (43), Beinbeuger liegend (42), Trizepsdrücken am Kabel (42)
- **C**: 63 Übungen
- Alter Katalog ohne Gegenstück: 37 (Sequenz vorhanden; Vorschaubild nach A und B)
