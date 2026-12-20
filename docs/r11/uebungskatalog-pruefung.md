# R11.2 – Fachliche Prüfung des Übungskatalogs (128 Übungen)

Stand: 20.12.2026, Zweig `worktree-agent-a967419995fbe7f6a` (Basis `kydon-redesign` 8e883e3).
Prüfung durch Durchsicht der Daten und automatische Prüffälle — **keine
Trainer- oder Expertenabnahme**. Alle Korrekturen sind fachlich begründete
Entwürfe; die Freigabe durch einen Kraft- und Athletiktrainer steht aus (§6).

## 1 Methode

1. **Quellen**: Rohquelle `content/library/kydon_exercise_registry_128_v1_1.json`
   (seit dem Import 50e697c unverändert), daraus `scripts/buildLibrary.mjs` →
   `src/data/library/exerciseRegistry.json` und `exerciseTexts/<Kategorie>.json`;
   Übersetzungen `src/data/library/i18n/<Sprache>/*.json` (Schlüssel = FNV-1a des
   deutschen Textes); Pläne `src/data/library/plans/*.json`; Bilder
   `src/data/exerciseImages.ts` mit den Bildaufträgen `design/redesign/r9|r10/prompts.json`.
2. **Durchsicht je Übung**: Kennung ↔ Kategorie, deutscher Name, Ausführung
   (Start, Ablauf, Ende), Technikpunkte, Fehlerbilder, Muskeln, Fähigkeiten,
   Muster, Gerät, Komplexität, Parametervertrag (inkl. Seite, Strecke), Varianten
   (Regression/Progression), Ersatzkette (für alle 128 Übungen berechnet und
   gelesen), Belastungshinweise, Trainerpflicht, Verwendung in Plänen (59 der 128
   Übungen kommen in Plänen vor), Bildzuordnung. Übersetzungen: Vollständigkeit,
   deutsche Reste, wörtlich übernommene Texte, Zahlen/Kennungen (`libraryI18n.mjs check`).
3. **Automatische Prüffälle** (`tests/exerciseCatalog.spec.ts`, 25 Fälle):
   Präfix = Kategorie und laufende Nummer; Gerät im Namen ⇒ Gerät in der Liste;
   Varianten aufgelöst, nie selbstbezüglich, Richtungen widerspruchsfrei, in
   derselben Bewegungsfamilie (begründete Ausnahmen); einseitige Übungen ⇒
   Seitenparameter; Carries ⇒ Strecke statt Wiederholungen; Muster passt zur
   Bewegung (Mobilisation ⇒ MOBILITY_ROM, Sprung ⇒ JUMP_PLYOMETRIC); kein
   Ausführungsschritt ohne Inhalt; Sonderfälle 033, 123, 126, 128; je Sprache
   jeder Name und Text übersetzt, ohne deutsche Reste, Texte nie wörtlich
   deutsch; gleiche Schlüssel in allen Tabellen; Ersatzkette (s. §4); geplante
   Dosis (Strecke/Dauer/Wiederholungen) und alle Carry-Dosen der Pläne.
4. **Korrekturweg**: Die Rohquelle bleibt unangetastet. Korrekturen stehen mit
   Begründung in `content/library/kydon_exercise_registry_korrekturen.json`
   (54 Einträge, ganzer Feldwert `from → to` oder Teilersetzung
   `replace → with`); `buildLibrary.mjs` wendet sie an und bricht ab, wenn ein
   Ausgangswert nicht mehr genau passt. Geänderte deutsche Texte: Übersetzungen
   aller 7 Sprachen neu verschlüsselt (Wert übernommen, wo der Sinn gleich blieb;
   neu übersetzt bei 033 Name und Schritt 1, 067 Name, 077, 089, 126, 128),
   verwaiste Schlüssel mit `libraryI18n.mjs prune` entfernt.

## 2 Befund je Übung

| # | Kennung | Name (de) | Befund | Kurzbegründung |
|---|---|---|---|---|
| 1 | `EX_STR_BAR_001_KNIEBEUGE` | Kniebeuge (Back Squat) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 2 | `EX_STR_BAR_002_FRONTKNIEBEUGE` | Frontkniebeuge (Front Squat) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 3 | `EX_STR_BAR_003_KREUZHEBEN` | Kreuzheben (Deadlift, konventionell) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 4 | `EX_STR_BAR_004_RUMANISCHES_KREUZHEBEN` | Rumänisches Kreuzheben (RDL) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 5 | `EX_STR_BAR_005_BANKDRUCKEN` | Bankdrücken (Bench Press) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 6 | `EX_STR_BAR_006_VORGEBEUGTES_RUDERN` | Vorgebeugtes Rudern (Bent-Over Row) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 7 | `EX_STR_BAR_007_UBERKOPFDRUCKEN` | Überkopfdrücken (Overhead Press / Military Press) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 8 | `EX_STR_BAR_008_POWER_CLEAN` | Power Clean (Power-Umsetzen) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 9 | `EX_STR_BAR_009_SUMO_KREUZHEBEN` | Sumo-Kreuzheben | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 10 | `EX_STR_BAR_010_GOOD_MORNING` | Good Morning | offen | Komplexität LOW für Good Morning eher niedrig angesetzt (Lendenlast) – fachliche Abnahme |
| 11 | `EX_STR_BAR_011_HIP_THRUST_BECKENHEBEN_MIT_L` | Hip Thrust / Beckenheben mit Langhantel | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 12 | `EX_STR_BAR_012_ZERCHER_KNIEBEUGE` | Zercher-Kniebeuge | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 13 | `EX_STR_BAR_013_PENDLAY_RUDERN` | Pendlay Rudern (explosives vorgebeugtes Rudern) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 14 | `EX_STR_BAR_014_PAUSEN_KNIEBEUGE` | Pausen-Kniebeuge (Pause Squat) | korrigiert | Komplexität LOW→MODERATE (Pause im tiefsten Punkt verlangt Spannungskontrolle); leerer Schritt «1–» aus «1–2)» entfernt |
| 15 | `EX_STR_BAR_015_SNATCH_GRIP_DEADLIFT` | Snatch-Grip Deadlift (Kreuzheben mit Reißgriff) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 16 | `EX_STR_BAR_016_AUSFALLSCHRITT_MIT_LANGHANTE` | Ausfallschritt mit Langhantel (Barbell Lunge) | korrigiert | Seitenparameter ergänzt (Wiederholungen je Bein) |
| 17 | `EX_STR_BAR_017_STEP_UP` | Step-Up (Kurzhantel-Step-Up, alternativ Langhantel) | korrigiert | Seitenparameter ergänzt |
| 18 | `EX_STR_ACC_018_KURZHANTEL_BANKDRUCKEN` | Kurzhantel-Bankdrücken (flach/schräg) | korrigiert | Tippfehler «pronier» → «proniert» |
| 19 | `EX_STR_ACC_019_EINARMIGES_KURZHANTEL_RUDERN` | Einarmiges Kurzhantel-Rudern | korrigiert | Seitenparameter ergänzt |
| 20 | `EX_STR_ACC_020_SCHULTERDRUCKEN_MIT_KURZHANT` | Schulterdrücken mit Kurzhanteln (stehend/sitzend) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 21 | `EX_STR_ACC_021_GOBLET_SQUAT` | Goblet Squat (Kurzhantel/Kettlebell) | offen | Dublette zu KB_082 (Goblet Squat Kettlebell) – Betreiberentscheidung |
| 22 | `EX_STR_ACC_022_BEINPRESSE` | Beinpresse (45°/horizontal) | offen | Beinpresse als ACCESSORY_ISOLATION (Vokabular hat kein «Maschine Kniestreckung»); Ersatzliste jetzt leer |
| 23 | `EX_STR_ACC_023_BEINBEUGER_LIEGEND` | Beinbeuger liegend (Lying Leg Curl) | korrigiert | «Kniebeuge-Funktion» → «Kniebeuger-Funktion»; Progression Nordic Hamstring Curl verknüpft |
| 24 | `EX_STR_ACC_024_BEINSTRECKER` | Beinstrecker (Leg Extension) | korrigiert | Polsterlage: «über den Vorderfußknöcheln» → «vorn über den Sprunggelenken» |
| 25 | `EX_STR_ACC_025_WADENHEBEN_STEHEND` | Wadenheben stehend (Smith/Maschine/Langhantel) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 26 | `EX_STR_ACC_026_KABEL_RUDERN_SITZEND` | Kabel-Rudern sitzend (enger Griff) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 27 | `EX_STR_ACC_027_LATZUG_ZUR_BRUST` | Latzug zur Brust (Lat Pulldown) | korrigiert | unverständlicher Schritt («volle Armkontrolle zurücklassen») neu formuliert |
| 28 | `EX_STR_ACC_028_FACE_PULL` | Face Pull (Kabelzug zum Gesicht) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 29 | `EX_STR_ACC_029_BUTTERFLY_CABLE_FLY` | Butterfly / Cable Fly (Kabel-Fliegende) | offen | Cable Fly als HORIZONTAL_PUSH – vertretbar, aber Isolation; Ersatz Bankdrücken/Liegestütz |
| 30 | `EX_STR_ACC_030_BIZEPSCURL_MIT_KURZHANTELN` | Bizepscurl mit Kurzhanteln | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 31 | `EX_STR_ACC_031_TRIZEPSDRUCKEN_AM_KABEL` | Trizepsdrücken am Kabel (Pushdown) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 32 | `EX_STR_ACC_032_SEITHEBEN_MIT_KURZHANTELN` | Seitheben mit Kurzhanteln | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 33 | `EX_STR_ACC_033_HIP_THRUST_MASCHINE_SISSY_SQ` | Beinbeuger stehend am Kabel (Standing Cable Leg Curl) | korrigiert | Sonderfall: Name an Inhalt angeglichen, Ausrichtung zur Seilrolle, Gerät nur Kabel, Seite, Progression Nordic (siehe Abschnitt 3) |
| 34 | `EX_BW_034_LIEGESTUTZ` | Liegestütz (Push-up) | korrigiert | Regression Inverted Row entfernt (Zug statt Druck; eigene Ausführung nennt Hände erhöht/Knie) |
| 35 | `EX_BW_035_KLIMMZUG` | Klimmzug (Pull-up, Obergriff) | korrigiert | Progression «Hanging Knee Raise → T2B» entfernt (Rumpfübung; eigene Ausführung nennt Zusatzgewicht) |
| 36 | `EX_BW_036_CHIN_UP` | Chin-up (Untergriff-Klimmzug) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 37 | `EX_BW_037_DIPS` | Dips (Barrenstütz) | offen | Dips als HORIZONTAL_PUSH (in vielen Systematiken vertikal) – fachliche Abnahme |
| 38 | `EX_BW_038_INVERTED_ROW_AUSTRALIAN_PULL` | Inverted Row / Australian Pull-up (waagerechtes Ziehen) | offen | Komplexität MODERATE für Inverted Row eher hoch |
| 39 | `EX_BW_039_DIAMANT_LIEGESTUTZ` | Diamant-Liegestütz (Diamond Push-up) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 40 | `EX_BW_040_PIKE_PUSH_UP_HANDSTAND_LIEGE` | Pike Push-up / Handstand-Liegestütz (progressiv) | korrigiert | Muster HORIZONTAL_PUSH → VERTICAL_PUSH (Pike/Handstand drückt über Kopf); Ersatz war Bankdrücken |
| 41 | `EX_BW_041_PISTOL_SQUAT` | Pistol Squat (Einbein-Kniebeuge) | korrigiert | Seitenparameter ergänzt |
| 42 | `EX_BW_042_NORDIC_HAMSTRING_CURL` | Nordic Hamstring Curl (nordische Beinbeugung) | korrigiert | Regressionen: beide Beinbeuger (liegend, stehend am Kabel) |
| 43 | `EX_BW_043_BULGARISCHE_SPLIT_KNIEBEUGE` | Bulgarische Split-Kniebeuge (Bulgarian Split Squat) | korrigiert | Seitenparameter ergänzt |
| 44 | `EX_BW_044_BURPEE` | Burpee | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 45 | `EX_BW_045_MOUNTAIN_CLIMBERS` | Mountain Climbers | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 46 | `EX_BW_046_EINBEINIGE_BECKENHEBUNG` | Einbeinige Beckenhebung (Single-Leg Glute Bridge) | korrigiert | Seitenparameter ergänzt |
| 47 | `EX_BW_047_HANGENDES_BEINHEBEN` | Hängendes Beinheben (Hanging Leg Raise) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 48 | `EX_BW_048_HOLLOW_BODY_HOLD` | Hollow Body Hold | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 49 | `EX_BW_049_SEITSTUTZ` | Seitstütz (Side Plank) | korrigiert | Seitenparameter ergänzt |
| 50 | `EX_BW_050_BEAR_CRAWL` | Bear Crawl (Bärengang) | offen | Bear Crawl als ACCESSORY_ISOLATION (Vokabular fehlt Lokomotion/Kriechen); kein Ersatz mehr |
| 51 | `EX_BW_051_SUPERMAN_RUCKENSTRECKEN_HALT` | Superman / Rückenstrecken-Halteübung (Prone Back Extension) | offen | nur Sammelmuster; kein Ersatz mehr |
| 52 | `EX_PLYO_052_BOX_JUMP` | Box Jump (Kastensprung) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 53 | `EX_PLYO_053_DEPTH_JUMP` | Depth Jump (Tiefsprung) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 54 | `EX_PLYO_054_COUNTERMOVEMENT_JUMP` | Countermovement Jump (CMJ, Strecksprung mit Gegenbewegung) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 55 | `EX_PLYO_055_WEITSPRUNG_AUS_DEM_STAND` | Weitsprung aus dem Stand (Broad Jump) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 56 | `EX_PLYO_056_HOCKSTRECKSPRUNG` | Hockstrecksprung (Tuck Jump) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 57 | `EX_PLYO_057_HURDEN_HOPS` | Hürden-Hops (Hurdle Hops, ein-/beidbeinig) | korrigiert | Muster HINGE → JUMP_PLYOMETRIC; Hinweise knee_load, achilles_foot_impact statt Hamstring-Hinweis |
| 58 | `EX_PLYO_058_EINBEINIGER_HOP_HOP_SERIE` | Einbeiniger Hop / Hop-Serie (Single-Leg Hop) | korrigiert | Seitenparameter ergänzt |
| 59 | `EX_PLYO_059_BOUNDING` | Bounding (Sprungläufe) | korrigiert | Name «Sprengläufe/Sprungläufe» → «Sprungläufe» |
| 60 | `EX_PLYO_060_SEITLICHE_BOUNDS` | Seitliche Bounds (Lateral Bounds / Skater Jumps) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 61 | `EX_PLYO_061_PLYO_LIEGESTUTZ` | Plyo-Liegestütz (Plyometric Push-up) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 62 | `EX_PLYO_062_MEDIZINBALL_UBERKOPF_WURF_NA` | Medizinball-Überkopf-Wurf nach vorn (Overhead Slam Throw) | offen | Zahl «3–6 % der Körperlast» ohne Quelle im Coachingtext |
| 63 | `EX_PLYO_063_MEDIZINBALL_ROTATIONSWURF_SE` | Medizinball-Rotationswurf seitlich (Rotational Scoop Toss) | korrigiert | Seitenparameter ergänzt |
| 64 | `EX_PLYO_064_SEILSPRINGEN` | Seilspringen (Jump Rope / Double Unders) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 65 | `EX_PLYO_065_DROP_LANDING_LANDUNGSTRAININ` | Drop Landing / Landungstraining | offen | Landungstraining als ACCESSORY_ISOLATION; kein Ersatz mehr |
| 66 | `EX_PLYO_066_SPRINT_START_BESCHLEUNIGUNG_` | Sprint-Start-Beschleunigung mit Sled (Sled Sprint, resisted) | offen | Schlittenlast «10–25 %» ohne Quelle |
| 67 | `EX_PLYO_067_ZWEIBEINIGER_SPRUNG_AUF_TIEF` | Squat Jump (Strecksprung ohne Gegenbewegung) | korrigiert | Name «Sprung auf tiefe Hocke» war falsch → «Strecksprung ohne Gegenbewegung» |
| 68 | `EX_OLY_068_REIEN` | Reißen (Snatch) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 69 | `EX_OLY_069_UMSETZEN_UND_STOEN` | Umsetzen und Stoßen (Clean & Jerk) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 70 | `EX_OLY_070_HANG_POWER_CLEAN` | Hang Power Clean (Hängendes Power-Umsetzen) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 71 | `EX_OLY_071_POWER_SNATCH` | Power Snatch | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 72 | `EX_OLY_072_CLEAN_PULL_SNATCH_PULL` | Clean Pull / Snatch Pull (Zug ohne Umschwenken) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 73 | `EX_OLY_073_PUSH_PRESS` | Push Press | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 74 | `EX_OLY_074_SPLIT_JERK` | Split Jerk (Stoßen im Ausfallschritt) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 75 | `EX_OLY_075_OVERHEAD_SQUAT` | Overhead Squat (Überkopf-Kniebeuge) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 76 | `EX_OLY_076_FRONT_SQUAT_THRUSTER` | Front Squat → Thruster (Kurzhantel/Langhantel) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 77 | `EX_OLY_077_MUSCLE_SNATCH` | Muscle Snatch (Reißen ohne Umschwenken unter die Hocke) | korrigiert | «nur Viertelabfuß» widersprach dem Muscle Snatch → «ohne erneutes Beugen der Knie» |
| 78 | `EX_KB_078_KETTLEBELL_SWING` | Kettlebell Swing (beidhändig) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 79 | `EX_KB_079_KETTLEBELL_SNATCH` | Kettlebell Snatch | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 80 | `EX_KB_080_KETTLEBELL_CLEAN_AND_PRESS` | Kettlebell Clean & Press (einarmig) | korrigiert | Muster + VERTICAL_PUSH (Press), Seitenparameter |
| 81 | `EX_KB_081_TURKISH_GET_UP` | Turkish Get-Up (TGU) | korrigiert, offen | Seitenparameter ergänzt. Offen: als ACCESSORY_ISOLATION; Ersatz nur noch Windmill (Variante) |
| 82 | `EX_KB_082_GOBLET_SQUAT` | Goblet Squat (Kettlebell) | offen | Dublette zu STR_ACC_021, in 7 Plänen verwendet – Betreiberentscheidung (Alias oder ausblenden) |
| 83 | `EX_KB_083_KETTLEBELL_FRONT_RACK_SQUAT` | Kettlebell Front Rack Squat (doppelt/einarmig) | korrigiert | Seitenparameter ergänzt |
| 84 | `EX_KB_084_KETTLEBELL_WINDMILL` | Kettlebell Windmill | korrigiert, offen | Seitenparameter ergänzt. Offen: als ACCESSORY_ISOLATION; Ersatz nur noch TGU |
| 85 | `EX_KB_085_FARMERS_WALK` | Farmers Walk (Kettlebells/Kurzhanteln) | korrigiert | Parameter: Strecke statt Wiederholungen (Satz-Log zählte «45 m» als 45 Wdh. ins Volumen) |
| 86 | `EX_KB_086_EINBEINIGE_RUMANISCHE_KETTLE` | Einbeinige rumänische Kettlebell-Deadlift-Variante (Single-Leg RDL) | korrigiert | Seitenparameter ergänzt |
| 87 | `EX_SPD_087_MAXIMAL_SPRINTS` | Maximal-Sprints (frei, 10–60 m) | offen | «1 min pro 10 m» Pausenregel ohne Quelle |
| 88 | `EX_SPD_088_BERGSPRINTS` | Bergsprints (Hill Sprints) | offen | «3–8 %, >10 %» Steigungsangaben ohne Quelle |
| 89 | `EX_SPD_089_SLED_PUSH_PROWLER_PUSH` | Sled Push / Prowler Push | korrigiert | doppelte «Waden» in den Muskeln entfernt |
| 90 | `EX_SPD_090_5_10_5_SHUTTLE_RUN` | 5-10-5 Shuttle Run (Pro-Agility) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 91 | `EX_SPD_091_REAKTIVE_AGILITAT` | Reaktive Agilität (Spiegel-/Reaktionsdrill) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 92 | `EX_SPD_092_LEITERDRILLS` | Leiterdrills (Agility Ladder: Ickey Shuffle, Two-in) | korrigiert | Leerzeichen-Tippfehler |
| 93 | `EX_SPD_093_A_SKIP_B_SKIP` | A-Skip / B-Skip (Lauf-ABC) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 94 | `EX_SPD_094_ABBREMS_DRILL` | Abbrems-Drill (Deceleration: Sprint-to-Stop) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 95 | `EX_SPD_095_SEITWARTS_SHUFFLE_CROSSOVER_` | Seitwärts-Shuffle + Crossover-Steps (Defensive Slides) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 96 | `EX_SPD_096_REAKTIVE_BALL_PARTNER_RICHTU` | Reaktive Ball-/Partner-Richtungsspiele (Small-Sided-Style) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 97 | `EX_MOB_097_WORLD_S_GREATEST_STRETCH` | World's Greatest Stretch (Komplex-Hüftmobilisierung) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 98 | `EX_MOB_098_TIEFE_HOCKEN_HALTEPOSITION` | Tiefe Hocken-Halteposition (Deep Squat Hold) | korrigiert, offen | «unwillkürliches Runde» → «Runden». Offen: «<30 s» ohne Quelle |
| 99 | `EX_MOB_099_90_90_HIP_SWITCH` | 90/90 Hip Switch (Hüft-Rotationswechsel) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 100 | `EX_MOB_100_SPRUNGGELENK_DORSALFLEXIONS_` | Sprunggelenk-Dorsalflexions-Mobilisierung (Knee-to-Wall) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 101 | `EX_MOB_101_OPEN_BOOK` | Open Book (Brustwirbelsäulen-Rotation) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 102 | `EX_MOB_102_COUCH_STRETCH` | Couch Stretch (Hüftbeuger-/Quadrizeps-Dehnung) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 103 | `EX_MOB_103_PIGEON_POSE_FIGURE_4` | Pigeon Pose / Figure-4 (Gluteus-/Piriformis-Dehnung) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 104 | `EX_MOB_104_KATZE_KUH_SEGMENTALE_WIRBELS` | Katze-Kuh (Cat-Cow) / Segmentale Wirbelsäulen-Mobilisation | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 105 | `EX_MOB_105_BAND_SHOULDER_DISLOCATE` | Band Shoulder Pass-Through (Schulter-Mobilisierung mit Band, vormals Dislocate) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 106 | `EX_MOB_106_AKTIVE_BEINSCHWINGEN` | Aktive Beinschwingen (Leg Swings, sagittal & lateral) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 107 | `EX_CORE_107_UNTERARMSTUTZ` | Unterarmstütz (Plank) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 108 | `EX_CORE_108_AB_WHEEL_ROLLOUT` | Ab Wheel Rollout (Bauchrad-Rollout) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 109 | `EX_CORE_109_PALLOF_PRESS` | Pallof Press (Anti-Rotations-Drücken) | korrigiert | Seitenparameter ergänzt |
| 110 | `EX_CORE_110_DEAD_BUG` | Dead Bug (toter Käfer) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 111 | `EX_CORE_111_BIRD_DOG` | Bird Dog | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 112 | `EX_CORE_112_COPENHAGEN_ADDUKTION` | Copenhagen-Adduktion (Side Plank Adduction) | korrigiert, offen | Seitenparameter ergänzt. Offen: Hinweis avoid_forced_rom statt eines Leisten-/Adduktoren-Hinweises (Vokabular fehlt) |
| 113 | `EX_CORE_113_LANDMINE_ROTATION` | Landmine Rotation (Kreuzhebel-Rotation) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 114 | `EX_CORE_114_KABEL_WOODCHOP` | Kabel-Woodchop (Kabelzug-Holzhacken) | korrigiert | Seitenparameter ergänzt |
| 115 | `EX_CORE_115_SUITCASE_CARRY` | Suitcase Carry (einseitiges Tragen) | korrigiert | Strecke + Seite statt Wiederholungen |
| 116 | `EX_CORE_116_STIR_THE_POT` | Stir the Pot (Plank-Kreise am Gymnastikball) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 117 | `EX_CORE_117_HANGING_KNEE_RAISE_TOES_TO_B` | Hanging Knee Raise → Toes-to-Bar (Progression) | offen | Regression «Hängendes Beinheben» ist schwerer als Knieheben – Reihenfolge fachlich prüfen; Komplexität HIGH |
| 118 | `EX_CORE_118_RUSSIAN_TWIST_MIT_MEDIZINBAL` | Russian Twist mit Medizinball (kontrolliert) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 119 | `EX_COND_119_RUDERERGOMETER` | Ruderergometer (Concept2) | offen | «~84 % der Muskulatur» ohne Quelle |
| 120 | `EX_COND_120_SKIERG` | SkiErg (Skilanglauf-Ergometer) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 121 | `EX_COND_121_ASSAULT_BIKE_AIR_BIKE` | Assault Bike / Air Bike (Intervalle) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 122 | `EX_COND_122_BATTLE_ROPES` | Battle Ropes (Schlachtseile) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 123 | `EX_COND_123_WALL_BALLS` | Wall Balls (Medizinball-Würfe an die Wand) | korrigiert, offen | «Kurzhantel-Ball-Würfe» → Medizinball; Gerät nur Medizinball (Bild zeigt Medizinball). Offen: «75–150 Wiederholungen am Stück» ohne Quelle |
| 124 | `EX_COND_124_SANDBAG_CARRY_SANDBAG_TO_SHO` | Sandbag Carry / Sandbag-to-Shoulder | korrigiert | Parameter: Strecke statt generischem Kraftsatz (pct_1rm, tempo, rir) |
| 125 | `EX_COND_125_SLED_DRAG_RUCKWARTS_SCHLITTE` | Sled Drag / Rückwärts-Schlittenziehen | offen | Sled Drag als ACCESSORY_ISOLATION; kein Ersatz mehr |
| 126 | `EX_COND_126_BOX_STEP_OVERS` | Box Step-Overs (Kasten-Übersteige mit Gewicht) | korrigiert, offen | erfundene «HYROX-Station»/«50 Wdh. am Stück» entfernt (Box Step-overs sind keine HYROX-Station); «ganzes Fuß». Offen: Sporttransfer-Entwurf nennt POWERLIFTING (DRAFT_UNREVIEWED) |
| 127 | `EX_COND_127_MEDIZINBALL_BRUSTWURF_AUS_DE` | Medizinball-Brustwurf aus dem Knien (Chest Pass) | ok | Name, Texte, Muster, Gerät, Parameter, Varianten, Übersetzungen ohne Befund; Bildzuordnung vorhanden |
| 128 | `EX_COND_128_ISOMETRISCHER_MID_THIGH_PULL` | Isometrischer Mid-Thigh Pull (IMTP, Racks) | korrigiert, offen | Fehlerbild «> 6 s – aerob statt maximal» physiologisch falsch → «Ermüdung statt Maximalkraft». Offen: Muster WEIGHTLIFTING_TECHNIQUE für einen isometrischen Test fraglich |

## 3 Sonderfall `EX_STR_ACC_033_HIP_THRUST_MASCHINE_SISSY_SQ`

**Alter Name**: «Hip-Thrust-Maschine / Sissy-Squat-Alternative: nordic-artige
Beinbeugung stehend am Kabel (Cable Leg Curl)» — drei verschiedene Übungen in
einem Namen (Hüftstreckung an der Maschine, kniedominante Kniebeuge,
Kniebeugung am Kabel).

**Belege für die Bedeutung «Beinbeuger stehend am Kabel»**:

- Ausführung (alle Schritte), Technikpunkte und Fehlerbilder beschreiben eine
  Kniebeugung am Kabel mit Fußschlaufe; kein Wort zu Hüftstoß oder Sissy Squat.
- Muskeln «Primär: Hamstrings (Kniebeuge-Funktion)», Fähigkeiten und Transfer
  ebenso; Muster ACCESSORY_ISOLATION; Hinweis `hamstring_high_tension`.
- Der Bildauftrag R10 (`design/redesign/r10/prompts.json`, Nr. 21) und das
  freigestellte Bild zeigen einen stehenden Kabel-Beinbeuger mit Blick zur
  niedrigen Seilrolle — **das Bild passt zum korrigierten Inhalt**, die
  Zuordnung bleibt.
- Keine Quell-IDs (`source_repo_ids` leer), Rohname = Name: der Name ist ein
  Zusammenschnitt, kein eigener Datensatz.
- Hip Thrust gibt es bereits (`EX_STR_BAR_011`), Sissy Squat nirgends sonst.

**Korrigiert**: Name «Beinbeuger stehend am Kabel (Standing Cable Leg Curl)»;
Schritt 1 «seitlich zur Seilrolle» → «mit Blick zur niedrigen Seilrolle, Hände
am Gerät abgestützt» (seitlich zieht das Kabel quer zur Bewegung; die Bildvorlage
zeigt die Frontstellung); «Kniebeuge-Funktion» → «Kniebeuger-Funktion» (auch bei
023); Gerät nur `eq_cable`; Seitenparameter; Progression Nordic Hamstring Curl
und umgekehrt beide Beinbeuger als Regression des Nordic; Übersetzungen des
Namens und des Schritts in 7 Sprachen neu.

**Kennung**: bleibt unverändert (gespeicherte Pläne, Satz-Logs, Bildzuordnung
und Sync verweisen darauf). Ein Alias ist nicht nötig. Abhängigkeiten: in keinem
Plan verwendet, nicht in `legacyExerciseMap.ts`; bereits übernommene
Nutzerpläne behalten ihren gespeicherten Namen (keine Datenumschreibung).

## 4 Korrekturen (Überblick)

| Bereich | Was | Wirkung |
|---|---|---|
| Namen | 033, 059, 067, 123 | Name passte nicht zum Inhalt bzw. Gerät |
| Muster | 040 vertikal drückend, 057 Sprung, 080 + vertikal drückend | falscher Ersatz (Pike Push-up → Bankdrücken, Hurdle Hops → Hüftstrecker) |
| Varianten | 034, 035 entfernt; 023/033 ↔ 042 verknüpft | Liegestütz → Rudern und Klimmzug → Rumpfübung waren falsch |
| Parameter | Strecke für 085, 115, 124; Seite für 19 einseitige Übungen | Satz-Log zeigte Wiederholungen statt Strecke bzw. keine Seite |
| Texte | 014 leerer Schritt, 018, 024, 027, 077, 089, 092, 098, 126, 128 | Tippfehler, widersprüchliche oder falsche Aussagen |
| Gerät | 033 nur Kabel, 123 nur Medizinball | Gerätefilter zeigte die Übung bei falschem Gerät |
| Komplexität | 014 LOW → MODERATE | Pausen-Kniebeuge nicht leichter als die Kniebeuge |
| Ersatzkette (`src/domain/library.ts`) | Sammelmuster ACCESSORY_ISOLATION/MOBILITY_ROM allein ergeben keinen Ersatz mehr, außer bei verknüpften Varianten; Mobilisation ↔ Kraft nie; Varianten zuerst | vorher u. a. Beinbeuger → Bizepscurl/Bear Crawl, Face Pull → Bear Crawl, Good Morning → Beinschwingen, Pallof → 90/90, Deep Squat Hold → Goblet Squat |
| Satz-Log (`plannedDose`, `SetLogger.tsx`) | «45 m»/«20 m pro Seite» belegen die Strecke vor | vorher 45 «Wiederholungen», die ins Volumen kg × Wdh. eingingen |
| Progression (`targetRepsOf`) | Strecke ist kein Wiederholungsziel | Steigerungshinweis hätte «45 m» als 45 Wdh. gelesen |
| Werkzeug (`libraryI18n.mjs prune`) | schreibt das Tabellenformat des Repos | vorher änderte jeder Lauf alle Zeilen aller Tabellen |

Fehler nach Schwere:

- **hoch**: 033 (Name beschreibt drei andere Übungen); Carries 085/115/124
  (falsche Zahl im Satz-Log und im Volumen); Ersatzkette über Sammelmuster
  (fachlich unsinniger Tausch im Training angeboten).
- **mittel**: 040, 057, 080 Muster; 034/035 Varianten; 123 Gerät; 067 Name
  (falsche Bewegung); 077 widersprüchliche Ausführung; 126 erfundene
  HYROX-Station; 128 physiologisch falsche Begründung; 014 leerer Schritt.
- **niedrig**: Seitenparameter, Tippfehler, 059, 089, 014 Komplexität.

Ohne Befund: alle Kennungen passen zu ihrer Kategorie und Nummer; alle
Regressions-/Progressionsnamen werden aufgelöst, keiner zeigt auf die Übung
selbst; keine fehlende Übersetzung, keine deutschen Reste, keine wörtlich
übernommenen Texte (gleichlautende Namen nur bei internationalen Bezeichnungen:
Sled Push, Sandbag Carry, 5-10-5 Shuttle Run).

## 5 Grenzen der Prüfung

- Bilder: geprüft wurden die Zuordnung (jede Kennung hat ein Bild oder das
  neutrale Ersatzbild) und für 033/123 der Bildauftrag; die Sichtabnahme aller
  Bilder ist R11.3/Trainerabnahme.
- Die Ersatzkette liefert für reine Isolations- und Mobilisationsübungen ohne
  verknüpfte Variante jetzt keinen Vorschlag mehr (Beinpresse, Beinstrecker,
  Wadenheben, Face Pull, Bizeps-/Trizepsübungen, Seitheben, Bear Crawl,
  Superman, Drop Landing, Sled Drag und die meisten Mobilisationsübungen) —
  ehrlicher als ein falscher Tausch, aber eine Lücke: Das Mustervokabular kennt
  keine Körperregion. Lösung wäre ein Feld «Zielregion» je Übung (fachliche
  Pflege nötig, §6).

## 6 Offene fachliche Fragen und Betreiberentscheidungen

1. **Dublette Goblet Squat** (`EX_STR_ACC_021` Kurzhantel/Kettlebell und
   `EX_KB_082` Kettlebell; 082 steht in 7 Plänen): zusammenführen per Alias oder
   082 in Suche/Bibliothek ausblenden? Betreiberentscheidung, Kennungen bleiben.
2. **Zahlen ohne Quelle in Coachingtexten** (Regel 6/11): 062 «3–6 % der
   Körperlast», 066 «10–25 %», 087 «1 min Pause pro 10 m», 088 «3–8 %, > 10 %
   Steigung», 098 «< 30 s», 119 «~84 % der Muskulatur», 123 «75–150
   Wiederholungen am Stück». Belegen oder streichen — fachliche Entscheidung.
3. **Muster mit Sammelbecken**: 022 Beinpresse, 050 Bear Crawl, 051 Superman,
   065 Drop Landing, 081 TGU, 084 Windmill, 125 Sled Drag als
   ACCESSORY_ISOLATION; Vokabular um Lokomotion/Landung/Zielregion erweitern?
4. **Zuordnungen zum Abnehmen**: 037 Dips horizontal oder vertikal drückend;
   029 Cable Fly als HORIZONTAL_PUSH; 128 IMTP als WEIGHTLIFTING_TECHNIQUE;
   089 Sled Push und 126 Step-overs als SQUAT-Ersatz.
5. **Komplexität**: 010 Good Morning LOW, 038 Inverted Row MODERATE, 117 HIGH.
6. **Varianten-Reihenfolge**: 117 nennt «Hängendes Beinheben» (gestreckte
   Beine, schwerer) als Regression des Hanging Knee Raise.
7. **Parameterverträge**: generische Kraftsätze (pct_1rm, tempo, rir) bei
   Schlitten, Wall Balls, Kettlebell-Ballistik — die Satzmaske zeigt dadurch
   Gewicht/Wiederholungen/RIR, wo Zeit oder Strecke passender wären.
8. **Belastungshinweis 112 Copenhagen**: `avoid_forced_rom` statt eines
   Adduktoren-/Leistenhinweises (Vokabular fehlt).
9. **Sporttransfer-Entwürfe** (`sportTransfer`, alle DRAFT_UNREVIEWED), z. B.
   126/127 POWERLIFTING, 125 HYPERTROPHY: fachlich prüfen, bevor sie sichtbar
   werden.
10. **Trainerabnahme** aller 54 Korrekturen dieses Pakets.
