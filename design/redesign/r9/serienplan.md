# Serienplan Übungsfreisteller (R9)

Erzeugt von `design/redesign/r9/serie.py`. R9-Vorgabe: Pallof Press, Dead Bug und Burpee in Los 1 vorgezogen;
Butterfly, Bizepscurl und Liegestütz nach Los 2. Sonst nach Planverwendung. Jede der 62 offenen Übungen genau einmal.

- Planverwendungen der offenen Übungen: **1576**
- Zusätzlich: Rumänisches Kreuzheben, verbesserte Fassung (R9, Pilot ersetzt).

## Los 1 (20 Motive, 1027 Planverwendungen = 65 %)

| Nr | Kennung | Name | Bildschlüssel | Prio | Planverw. | Motiv / Phase |
|---:|---|---|---|:-:|---:|---|
| 1 | `EX_CORE_107_UNTERARMSTUTZ` | Unterarmstütz (Plank) | `plank` | B | 103 | Unterarmstütz, Körper in einer Linie |
| 2 | `EX_STR_BAR_005_BANKDRUCKEN` | Bankdrücken (Bench Press) | `bench_press` | B | 82 | Hantel knapp über der Brust auf der Flachbank, Füße am Boden, Unterarme senkrecht |
| 3 | `EX_STR_ACC_018_KURZHANTEL_BANKDRUCKEN` | Kurzhantel-Bankdrücken (flach/schräg) | `db_bench_press` | B | 77 | Flachbank, Kurzhanteln oben über der Brust, Arme gestreckt |
| 4 | `EX_STR_BAR_007_UBERKOPFDRUCKEN` | Überkopfdrücken (Overhead Press / Military Press) | `overhead_press` | B | 72 | Stehend, Hantel über Kopf ausgestreckt, Kopf durch die Arme, Rumpf gespannt |
| 5 | `EX_STR_ACC_025_WADENHEBEN_STEHEND` | Wadenheben stehend (Smith/Maschine/Langhantel) | `calf_raise_standing` | B | 68 | Ballen auf Stufe/Gerät, Fersen maximal gehoben |
| 6 | `EX_STR_BAR_006_VORGEBEUGTES_RUDERN` | Vorgebeugtes Rudern (Bent-Over Row) | `barbell_row` | B | 60 | Oberkörper ca. 45° vorgeneigt, Hantel zum Bauch gezogen, Rücken neutral |
| 7 | `EX_STR_ACC_028_FACE_PULL` | Face Pull (Kabelzug zum Gesicht) | `face_pull` | B | 60 | Stehend, Seil auf Gesichtshöhe gezogen, Ellbogen hoch und außen |
| 8 | `EX_STR_ACC_022_BEINPRESSE` | Beinpresse (45°/horizontal) | `leg_press` | B | 52 | 45°-Beinpresse vollständig, Knie gebeugt, Füße schulterbreit auf der Platte |
| 9 | `EX_KB_082_GOBLET_SQUAT` | Goblet Squat (Kettlebell) | `EX_KB_082_GOBLET_SQUAT` | A | 50 | Tiefe Position, Kettlebell am Griff vor der Brust (Motiv für beide Goblet-Einträge) |
| 10 | `EX_STR_ACC_027_LATZUG_ZUR_BRUST` | Latzug zur Brust (Lat Pulldown) | `lat_pulldown_wide` | B | 46 | Sitzend am Latzug, Stange zur oberen Brust gezogen |
| 11 | `EX_STR_BAR_003_KREUZHEBEN` | Kreuzheben (Deadlift, konventionell) | `deadlift` | B | 43 | Startposition: Hantel über dem Mittelfuß, Griff schulterbreit, Rücken neutral, Hüfte über Kniehöhe |
| 12 | `EX_STR_ACC_023_BEINBEUGER_LIEGEND` | Beinbeuger liegend (Lying Leg Curl) | `leg_curl_lying` | B | 42 | Gerät vollständig, bäuchlings, Fersen zum Gesäß gebeugt |
| 13 | `EX_STR_ACC_031_TRIZEPSDRUCKEN_AM_KABEL` | Trizepsdrücken am Kabel (Pushdown) | `triceps_pushdown` | B | 42 | Stehend am Kabel, Arme gestreckt nach unten, Ellbogen am Körper |
| 14 | `EX_STR_ACC_032_SEITHEBEN_MIT_KURZHANTELN` | Seitheben mit Kurzhanteln | `lateral_raise` | B | 42 | Stehend, Arme seitlich auf Schulterhöhe, Ellbogen leicht gebeugt |
| 15 | `EX_BW_042_NORDIC_HAMSTRING_CURL` | Nordic Hamstring Curl (nordische Beinbeugung) | `EX_BW_042_NORDIC_HAMSTRING_CURL` | A | 37 | Kniend, Fersen fixiert, Körper gerade halb nach vorn abgesenkt |
| 16 | `EX_STR_BAR_017_STEP_UP` | Step-Up (Kurzhantel-Step-Up, alternativ Langhantel) | `EX_STR_BAR_017_STEP_UP` | A | 36 | Ein Fuß auf dem Kasten, Körper aufgerichtet, Kurzhanteln seitlich |
| 17 | `EX_KB_085_FARMERS_WALK` | Farmers Walk (Kettlebells/Kurzhanteln) | `farmers_walk` | B | 36 | Gehend, je eine Kettlebell seitlich, aufrecht |
| 18 | `EX_CORE_109_PALLOF_PRESS` | Pallof Press (Anti-Rotations-Drücken) | `EX_CORE_109_PALLOF_PRESS` | A | 32 | Seitlich zum Kabel, Griff vor der Brust nach vorn gestreckt |
| 19 | `EX_CORE_110_DEAD_BUG` | Dead Bug (toter Käfer) | `EX_CORE_110_DEAD_BUG` | A | 27 | Rückenlage, gegengleicher Arm und gegengleiches Bein gestreckt |
| 20 | `EX_BW_044_BURPEE` | Burpee | `EX_BW_044_BURPEE` | A | 20 | Sprungphase mit gestreckten Armen über Kopf (eine Phase, keine Folge) |

## Los 2 (21 Motive, 414 Planverwendungen = 26 %)

| Nr | Kennung | Name | Bildschlüssel | Prio | Planverw. | Motiv / Phase |
|---:|---|---|---|:-:|---:|---|
| 21 | `EX_STR_ACC_029_BUTTERFLY_CABLE_FLY` | Butterfly / Cable Fly (Kabel-Fliegende) | `cable_fly` | B | 32 | Zwischen zwei Kabelsäulen, Hände vor der Brust zusammengeführt |
| 22 | `EX_STR_ACC_030_BIZEPSCURL_MIT_KURZHANTELN` | Bizepscurl mit Kurzhanteln | `db_curl` | B | 32 | Stehend, Kurzhanteln auf Schulterhöhe gecurlt, Ellbogen am Körper |
| 23 | `EX_BW_034_LIEGESTUTZ` | Liegestütz (Push-up) | `push_up` | B | 32 | Untere Position, Brust knapp über dem Boden, Körper gerade |
| 24 | `EX_CORE_108_AB_WHEEL_ROLLOUT` | Ab Wheel Rollout (Bauchrad-Rollout) | `ab_wheel` | B | 31 | Kniend, Bauchrad weit nach vorn gerollt, Rumpf gespannt |
| 25 | `EX_STR_ACC_019_EINARMIGES_KURZHANTEL_RUDERN` | Einarmiges Kurzhantel-Rudern | `db_row` | B | 30 | Knie und Hand auf der Bank, Kurzhantel zur Hüfte gezogen |
| 26 | `EX_STR_ACC_020_SCHULTERDRUCKEN_MIT_KURZHANT` | Schulterdrücken mit Kurzhanteln (stehend/sitzend) | `db_shoulder_press` | B | 26 | Sitzend, Kurzhanteln über Kopf ausgestreckt |
| 27 | `EX_KB_078_KETTLEBELL_SWING` | Kettlebell Swing (beidhändig) | `kettlebell_swing` | B | 26 | Kettlebell auf Brusthöhe, Hüfte gestreckt, Arme gestreckt |
| 28 | `EX_STR_BAR_011_HIP_THRUST_BECKENHEBEN_MIT_L` | Hip Thrust / Beckenheben mit Langhantel | `hip_thrust` | B | 20 | Schultern auf der Bank, Hüfte gestreckt, Hantel mit Polster auf dem Becken |
| 29 | `EX_STR_BAR_002_FRONTKNIEBEUGE` | Frontkniebeuge (Front Squat) | `front_squat` | B | 18 | Tiefste Position, Hantel in Frontablage auf den Schultern, Ellbogen hoch, Oberkörper aufrecht |
| 30 | `EX_BW_046_EINBEINIGE_BECKENHEBUNG` | Einbeinige Beckenhebung (Single-Leg Glute Bridge) | `EX_BW_046_EINBEINIGE_BECKENHEBUNG` | A | 18 | Rückenlage, ein Bein gestreckt in Verlängerung, Hüfte gehoben |
| 31 | `EX_STR_ACC_026_KABEL_RUDERN_SITZEND` | Kabel-Rudern sitzend (enger Griff) | `cable_row` | B | 16 | Sitzend am Kabelzug, enger Griff zum Bauch gezogen, Oberkörper aufrecht |
| 32 | `EX_BW_038_INVERTED_ROW_AUSTRALIAN_PULL` | Inverted Row / Australian Pull-up (waagerechtes Ziehen) | `EX_BW_038_INVERTED_ROW_AUSTRALIAN_PULL` | A | 16 | Unter einer Stange, Körper gerade, Brust zur Stange gezogen |
| 33 | `EX_PLYO_052_BOX_JUMP` | Box Jump (Kastensprung) | `box_jump` | B | 16 | Landung auf dem Kasten in halber Hocke |
| 34 | `EX_SPD_089_SLED_PUSH_PROWLER_PUSH` | Sled Push / Prowler Push | `EX_SPD_089_SLED_PUSH_PROWLER_PUSH` | A | 16 | Schlitten vollständig, Arme gestreckt an den Stangen, starke Vorlage |
| 35 | `EX_CORE_111_BIRD_DOG` | Bird Dog | `EX_CORE_111_BIRD_DOG` | A | 16 | Vierfüßlerstand, gegengleicher Arm und Bein waagerecht gestreckt |
| 36 | `EX_MOB_106_AKTIVE_BEINSCHWINGEN` | Aktive Beinschwingen (Leg Swings, sagittal & lateral) | `EX_MOB_106_AKTIVE_BEINSCHWINGEN` | A | 15 | Stehend, ein Bein vorn hochgeschwungen (eine Phase) |
| 37 | `EX_STR_BAR_014_PAUSEN_KNIEBEUGE` | Pausen-Kniebeuge (Pause Squat) | `EX_STR_BAR_014_PAUSEN_KNIEBEUGE` | A | 13 | Wie Kniebeuge-Pilot (Haltepunkt unten); Bild des Piloten mitnutzen prüfen |
| 38 | `EX_OLY_076_FRONT_SQUAT_THRUSTER` | Front Squat → Thruster (Kurzhantel/Langhantel) | `EX_OLY_076_FRONT_SQUAT_THRUSTER` | A | 12 | Streckphase: Hantel über Kopf, Körper gestreckt |
| 39 | `EX_BW_049_SEITSTUTZ` | Seitstütz (Side Plank) | `EX_BW_049_SEITSTUTZ` | A | 10 | Seitstütz auf dem Unterarm, Körper in einer Linie |
| 40 | `EX_MOB_097_WORLD_S_GREATEST_STRETCH` | World's Greatest Stretch (Komplex-Hüftmobilisierung) | `EX_MOB_097_WORLD_S_GREATEST_STRETCH` | A | 10 | Ausfallschritt, Hand innen am Boden, anderer Arm nach oben rotiert |
| 41 | `EX_MOB_105_BAND_SHOULDER_DISLOCATE` | Band Shoulder Pass-Through (Schulter-Mobilisierung mit Band, vormals Dislocate) | `EX_MOB_105_BAND_SHOULDER_DISLOCATE` | A | 9 | Stehend, Band mit weitem Griff über Kopf, Arme gestreckt |

## Los 3 (21 Motive, 135 Planverwendungen = 9 %)

| Nr | Kennung | Name | Bildschlüssel | Prio | Planverw. | Motiv / Phase |
|---:|---|---|---|:-:|---:|---|
| 42 | `EX_STR_BAR_009_SUMO_KREUZHEBEN` | Sumo-Kreuzheben | `sumo_deadlift` | B | 8 | Startposition mit weitem Stand, Zehen nach außen, Griff innerhalb der Knie |
| 43 | `EX_BW_048_HOLLOW_BODY_HOLD` | Hollow Body Hold | `EX_BW_048_HOLLOW_BODY_HOLD` | A | 8 | Rückenlage, Schultern und Beine angehoben, Arme über Kopf |
| 44 | `EX_PLYO_061_PLYO_LIEGESTUTZ` | Plyo-Liegestütz (Plyometric Push-up) | `EX_PLYO_061_PLYO_LIEGESTUTZ` | A | 8 | Abdruckphase, Hände knapp über dem Boden |
| 45 | `EX_PLYO_062_MEDIZINBALL_UBERKOPF_WURF_NA` | Medizinball-Überkopf-Wurf nach vorn (Overhead Slam Throw) | `EX_PLYO_062_MEDIZINBALL_UBERKOPF_WURF_NA` | A | 8 | Ball über Kopf mit gestreckten Armen, kurz vor dem Abwurf |
| 46 | `EX_PLYO_063_MEDIZINBALL_ROTATIONSWURF_SE` | Medizinball-Rotationswurf seitlich (Rotational Scoop Toss) | `EX_PLYO_063_MEDIZINBALL_ROTATIONSWURF_SE` | A | 8 | Seitlich, Ball auf Hüfthöhe, Rumpf in Rotation |
| 47 | `EX_PLYO_064_SEILSPRINGEN` | Seilspringen (Jump Rope / Double Unders) | `EX_PLYO_064_SEILSPRINGEN` | A | 8 | Schwebephase, Seil unter den Füßen |
| 48 | `EX_OLY_070_HANG_POWER_CLEAN` | Hang Power Clean (Hängendes Power-Umsetzen) | `EX_OLY_070_HANG_POWER_CLEAN` | A | 8 | Fangposition: Hantel in Frontablage, Knie leicht gebeugt |
| 49 | `EX_KB_081_TURKISH_GET_UP` | Turkish Get-Up (TGU) | `EX_KB_081_TURKISH_GET_UP` | A | 8 | Mittlere Phase: auf einer Hand abgestützt, Kettlebell senkrecht über Kopf |
| 50 | `EX_SPD_090_5_10_5_SHUTTLE_RUN` | 5-10-5 Shuttle Run (Pro-Agility) | `EX_SPD_090_5_10_5_SHUTTLE_RUN` | A | 8 | Richtungswechsel: tiefe Seitposition, Hand Richtung Boden |
| 51 | `EX_MOB_102_COUCH_STRETCH` | Couch Stretch (Hüftbeuger-/Quadrizeps-Dehnung) | `EX_MOB_102_COUCH_STRETCH` | A | 8 | Hinteres Schienbein an erhöhter Fläche, vorderer Fuß aufgestellt, Oberkörper aufrecht |
| 52 | `EX_CORE_113_LANDMINE_ROTATION` | Landmine Rotation (Kreuzhebel-Rotation) | `EX_CORE_113_LANDMINE_ROTATION` | A | 8 | Hantelende vor dem Körper, zur Seite rotiert, Arme gestreckt |
| 53 | `EX_COND_122_BATTLE_ROPES` | Battle Ropes (Schlachtseile) | `EX_COND_122_BATTLE_ROPES` | A | 8 | Halbe Kniebeuge, beide Seile in Wellenbewegung (Arme oben) |
| 54 | `EX_COND_123_WALL_BALLS` | Wall Balls (Kurzhantel-Ball-Würfe an die Wand) | `EX_COND_123_WALL_BALLS` | A | 8 | Aus der Hocke gestreckt, Ball verlässt die Hände nach oben (Wand angedeutet weglassen) |
| 55 | `EX_COND_126_BOX_STEP_OVERS` | Box Step-Overs (Kasten-Übersteige mit Gewicht) | `EX_COND_126_BOX_STEP_OVERS` | A | 8 | Auf dem Kasten stehend, Kurzhanteln seitlich, Schritt über den Kasten |
| 56 | `EX_BW_043_BULGARISCHE_SPLIT_KNIEBEUGE` | Bulgarische Split-Kniebeuge (Bulgarian Split Squat) | `bulgarian_split_squat` | B | 6 | Hinterer Fuß auf der Bank, vorderes Knie gebeugt, tiefe Position |
| 57 | `EX_CORE_115_SUITCASE_CARRY` | Suitcase Carry (einseitiges Tragen) | `EX_CORE_115_SUITCASE_CARRY` | A | 4 | Gehend, eine Kettlebell einseitig, Rumpf aufrecht |
| 58 | `EX_STR_BAR_010_GOOD_MORNING` | Good Morning | `EX_STR_BAR_010_GOOD_MORNING` | A | 3 | Hantel auf dem oberen Rücken, Hüfte gebeugt, Oberkörper nahezu waagerecht, Knie leicht gebeugt |
| 59 | `EX_MOB_098_TIEFE_HOCKEN_HALTEPOSITION` | Tiefe Hocken-Halteposition (Deep Squat Hold) | `EX_MOB_098_TIEFE_HOCKEN_HALTEPOSITION` | A | 3 | Tiefe Hocke, Fersen am Boden, Ellbogen innen an den Knien |
| 60 | `EX_MOB_101_OPEN_BOOK` | Open Book (Brustwirbelsäulen-Rotation) | `EX_MOB_101_OPEN_BOOK` | A | 3 | Seitlage, Knie gebeugt, oberer Arm zur Gegenseite geöffnet |
| 61 | `EX_STR_ACC_021_GOBLET_SQUAT` | Goblet Squat (Kurzhantel/Kettlebell) | `EX_STR_ACC_021_GOBLET_SQUAT` | A | 2 | Tiefe Position, Kurzhantel senkrecht vor der Brust |
| 62 | `EX_MOB_100_SPRUNGGELENK_DORSALFLEXIONS_` | Sprunggelenk-Dorsalflexions-Mobilisierung (Knee-to-Wall) | `EX_MOB_100_SPRUNGGELENK_DORSALFLEXIONS_` | A | 2 | Halbkniestand, vorderes Knie Richtung Wand geschoben (Wand weglassen) |
