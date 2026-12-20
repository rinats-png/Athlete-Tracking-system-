# Bilder für die Übungen (72)

**Stand:** 3. Oktober 2026. Quelle: `src/data/exercises.ts`. Die Anzeige im Trainingslog kennt für Übungen noch keine Bilder; sie wird nach der Lieferung gebaut. Dateiname: `U_<key>.jpg`.

**Stil, Format, Prompt-Vorlage:** `docs/bildauftrag.md` (Particle Athlete: dunkles Foto-Composite, 3:2 quer, kühles Weiß mit Jade-Stich, nasser Boden, ein Athlet, kein Text im Bild, unten ca. 9 % frei, keine Marken).

**Für alle Übungen gilt:** ein Athlet führt die Übung sauber aus. Bei dynamischen Übungen 2–3 Phasen als Mehrfachbelichtung, bei statischen eine Haltung. Das Gerät ist realistisch, schwarz oder anthrazit, ohne Logos. Keine Zahlen, keine Technikhinweise, keine Beschriftung. Wechselnde Athleten (männlich und weiblich) sind erwünscht.

## Freigestellte Vorschaubilder (R7, Dezember 2026)

Neben den Bewegungssequenzen (`U_<key>.jpg`, für ausführliche Anleitungen) gibt es einen zweiten Pfad für
kleine Vorschaubilder: **ein** Athlet, **eine** Phase, freigestellt (transparent), natürliche Haut, gleiches
Licht und gleiche Kleidung für alle Motive, Gerät vollständig, keine Partikel, keine Mehrfachbelichtung.

- Dateien: `public/uebungen/<schlüssel>-<80|128|184|276>.webp` (quadratisch, Alpha), erzeugt mit
  `python3 design/redesign/r7/freisteller.py <png> <schlüssel> [zielordner]` aus einer transparenten PNG.
- **Schlüssel (R8):** eine Auflösung für alle 128 Datenbankübungen — `exerciseImageKey` in
  `src/data/exerciseImages.ts`: mit alter Zuordnung (`legacyExerciseMap.ts`) der alte Schlüssel
  (`back_squat`), sonst die Datenbankkennung (`EX_STR_ACC_021_GOBLET_SQUAT`). Keine Doppeldateien.
- Freischalten: Schlüssel in `EXERCISE_CUTOUT_KEYS` eintragen; der Prüffall `tests/exerciseImages.spec.ts`
  verlangt alle vier Breiten, keine verwaisten Dateien und einen gültigen Schlüssel.
- Anzeige: Übersichten und Vorschaubilder über `exerciseThumbUrl` (Freisteller, sonst neutrales Ersatzbild
  `/bilder/kydon-neutral.svg`, klein `kydon-neutral-klein.svg`), Tests über `testThumbImage`
  (`src/data/testImages.ts`), Karten über `CoverImage`; ausführliche Anleitungen weiter `exerciseImageUrl`
  (Sequenz). `pictureProps` liefert das srcset je Anzeigegröße (40/44/48/64/92 px). Auf Fotos keine Filter,
  keine Invertierung, keine Mischmodi.
- Stand (R10, 20.12.): **125 Freisteller** von 128 Datenbankübungen (R8/R9: 64, R10: 61). Zurückgestellt,
  weil das Modell sie wiederholt fachlich falsch zeigte, und darum beim neutralen Ersatzbild:
  Pendlay-Rudern, Copenhagen-Adduktion, Einbeiniger Hop (Empfehlung: Foto oder Schemazeichnung). Originale
  `design/redesign/r{9,10}/originale/` (R8-Piloten `r8/piloten/`), Prompts `r{9,10}/prompts.json`, Kosten,
  Ausschuss und Sichtprüfung `r{9,10}/kostenprotokoll.md`, Kontaktbögen `r10/kontakt/`. Prüffall
  «R10.5 Bildzuordnung» prüft alle 128 einzeln. **Die fachliche Freigabe aller Motive steht aus.**

## Beine (13)

| Übung (Dateiname) | Was auf dem Bild zu sehen sein soll |
|---|---|
| Kniebeuge (Langhantel) (`U_back_squat`) | Langhantel im Nacken, tiefste Position der Hocke, 3 Phasen (stehen, tief, aufstehen). Rack und Scheiben. |
| Frontkniebeuge (`U_front_squat`) | Stange im Frontrack auf den Schultern, Ellbogen hoch, tiefe Hocke, 2–3 Phasen. |
| Hackenschmidt-Kniebeuge (`U_hack_squat`) | Athlet in der Hackenschmidt-Maschine, Schultern unter den Polstern, Phasen von oben nach unten. |
| Beinpresse (`U_leg_press`) | Athlet liegt in der Beinpresse, Knie angewinkelt und gestreckt als 2 Phasen, Gewichtsplatten. |
| Bulgarian Split Squat (`U_bulgarian_split_squat`) | Hinterer Fuß auf einer Bank, Kurzhanteln in den Händen, tiefste Stellung, 2 Phasen. |
| Ausfallschritte (`U_lunge`) | Kurzhanteln in den Händen, 3 Phasen eines Ausfallschritts im Gehen, hinteres Knie nahe am Boden. |
| Beinstrecker (`U_leg_extension`) | Sitzend an der Maschine, Beine gestreckt und gebeugt als 2 Phasen, Fokus Oberschenkelvorderseite. |
| Beinbeuger liegend (`U_leg_curl_lying`) | Bauchlage an der Maschine, Unterschenkel in 2 Phasen zum Gesäß gezogen. |
| Beinbeuger sitzend (`U_leg_curl_seated`) | Sitzend an der Maschine, Unterschenkel unter dem Polster nach hinten gebeugt, 2 Phasen. |
| Rumänisches Kreuzheben (`U_romanian_deadlift`) | Langhantel nah am Körper, Hüfte nach hinten, Rücken gerade, 3 Phasen bis Schienbeinmitte. |
| Sumo-Kreuzheben (`U_sumo_deadlift`) | Breiter Stand, Füße nach außen, Hantel zwischen den Beinen, 3 Phasen vom Boden zur Streckung. |
| Adduktoren-Maschine (`U_adductor_machine`) | Sitzend an der Maschine, Beine werden zusammengeführt, 2 Phasen. |
| Box Jumps (`U_box_jump`) | Mehrfachbelichtung: Hocke, Absprung, Landung auf einer stabilen Plyo-Box. |

## Rücken (10)

| Übung (Dateiname) | Was auf dem Bild zu sehen sein soll |
|---|---|
| Kreuzheben konventionell (`U_deadlift`) | Langhantel vom Boden, hüftbreiter Stand, 3 Phasen bis zur vollen Streckung, Scheiben. |
| Klimmzüge (`U_pull_up`) | Am Reck, 3 Phasen vom Hang bis Kinn über der Stange. |
| Latzug breit (`U_lat_pulldown_wide`) | Sitzend am Kabelzug, breite Stange wird zur oberen Brust gezogen, 2 Phasen. |
| Latzug eng (`U_lat_pulldown_close`) | Sitzend, enger Griff (V-Griff), Zug zur Brust, 2 Phasen. |
| Langhantelrudern (`U_barbell_row`) | Vorgebeugt, Langhantel wird zum Bauch gezogen, Rücken gerade, 2 Phasen. |
| Kurzhantelrudern einarmig (`U_db_row`) | Eine Hand und ein Knie auf der Bank, Kurzhantel wird zur Hüfte gezogen, 2 Phasen. |
| Kabelrudern sitzend (`U_cable_row`) | Sitzend am Kabelzug, Griff wird zum Bauch gezogen, aufrechter Oberkörper, 2 Phasen. |
| T-Bar-Rudern (`U_t_bar_row`) | Vorgebeugt über der T-Bar, Gewicht wird zur Brust gezogen, 2 Phasen. |
| Rudermaschine (Chest Supported) (`U_chest_supported_row`) | Brust am Polster der Maschine, Griffe werden zurückgezogen, 2 Phasen. |
| Überzüge (Kabel) (`U_cable_pullover`) | Stehend am Kabelzug, gestreckte Arme ziehen das Seil in einem Bogen nach unten, 2 Phasen. |

## Gesäß (3)

| Übung (Dateiname) | Was auf dem Bild zu sehen sein soll |
|---|---|
| Hip Thrust (`U_hip_thrust`) | Oberer Rücken auf einer Bank, Langhantel auf der Hüfte, Hüfte gestreckt, 2 Phasen. |
| Glute Bridge (`U_glute_bridge`) | Rückenlage auf einer Matte, Hüfte angehoben bis zur geraden Linie, 2 Phasen. |
| Abduktoren-Maschine (`U_abductor_machine`) | Sitzend, Beine werden nach außen gegen die Polster gedrückt, 2 Phasen. |

## Waden (2)

| Übung (Dateiname) | Was auf dem Bild zu sehen sein soll |
|---|---|
| Wadenheben stehend (`U_calf_raise_standing`) | An der Maschine, Schultern unter Polstern, Fersen tief und hoch als 2 Phasen. |
| Wadenheben sitzend (`U_calf_raise_seated`) | Sitzend, Knie unter dem Polster, Fersen in 2 Phasen angehoben. |

## Brust (9)

| Übung (Dateiname) | Was auf dem Bild zu sehen sein soll |
|---|---|
| Bankdrücken (Langhantel) (`U_bench_press`) | Auf der Flachbank, Stange an der Brust und gestreckt, 2 Phasen, Rack. |
| Schrägbankdrücken (Langhantel) (`U_incline_bench_press`) | Auf der Schrägbank, Stange zur oberen Brust und nach oben, 2 Phasen. |
| Kurzhantel-Bankdrücken (`U_db_bench_press`) | Flachbank, zwei Kurzhanteln, unten und oben als 2 Phasen. |
| Kurzhantel-Schrägbankdrücken (`U_db_incline_press`) | Schrägbank, zwei Kurzhanteln, 2 Phasen. |
| Brustpresse Maschine (`U_chest_press_machine`) | Sitzend an der Maschine, Griffe vorn gestreckt, 2 Phasen. |
| Fliegende (Kabel) (`U_cable_fly`) | Stehend zwischen zwei Kabelzügen, Arme in einem Bogen zusammengeführt, 2 Phasen. |
| Butterfly (`U_pec_deck`) | Sitzend an der Butterfly-Maschine, Arme vor der Brust zusammengeführt, 2 Phasen. |
| Dips (`U_dip`) | Zwischen Barren, Körper oben und tief unten, 2 Phasen. |
| Liegestütze (`U_push_up`) | Auf dem Boden, oben und unten als 2 Phasen, gerader Körper. |

## Unterer Rücken (1)

| Übung (Dateiname) | Was auf dem Bild zu sehen sein soll |
|---|---|
| Hyperextensions (`U_hyperextension`) | Bauchlage auf der Hyperextension-Bank, Oberkörper in 2 Phasen auf- und abgesenkt. |

## Schultern (9)

| Übung (Dateiname) | Was auf dem Bild zu sehen sein soll |
|---|---|
| Face Pulls (`U_face_pull`) | Stehend am Kabelzug in Gesichtshöhe, Seil zum Gesicht gezogen, Ellbogen hoch, 2 Phasen. |
| Schulterdrücken (Langhantel) (`U_overhead_press`) | Stehend, Stange von der Schulter nach oben gedrückt, 2 Phasen. |
| Schulterdrücken (Kurzhantel) (`U_db_shoulder_press`) | Sitzend oder stehend, zwei Kurzhanteln über Kopf, 2 Phasen. |
| Schulterpresse Maschine (`U_shoulder_press_machine`) | Sitzend an der Maschine, Griffe nach oben gedrückt, 2 Phasen. |
| Seitheben (Kurzhantel) (`U_lateral_raise`) | Stehend, Arme seitlich bis auf Schulterhöhe, 2 Phasen. |
| Seitheben (Kabel) (`U_cable_lateral_raise`) | Seitlich zum Kabelzug, ein Arm zieht diagonal bis Schulterhöhe, 2 Phasen. |
| Reverse Flys (`U_reverse_fly`) | Sitzend an der Maschine, Brust am Polster, Arme nach hinten geöffnet, 2 Phasen. |
| Frontheben (`U_front_raise`) | Stehend, Kurzhanteln werden vorn bis Schulterhöhe gehoben, 2 Phasen. |
| Arnold Press (`U_arnold_press`) | Sitzend, Kurzhanteln drehen sich beim Drücken von vorn nach außen, 3 Phasen. |

## Nacken (1)

| Übung (Dateiname) | Was auf dem Bild zu sehen sein soll |
|---|---|
| Shrugs (`U_shrug`) | Stehend, Kurzhanteln seitlich, Schultern in Richtung Ohren gezogen, 2 Phasen. |

## Bizeps (6)

| Übung (Dateiname) | Was auf dem Bild zu sehen sein soll |
|---|---|
| Bizepscurls (Langhantel) (`U_barbell_curl`) | Stehend, Stange wird von der Hüfte zur Schulter gebeugt, 2 Phasen. |
| Bizepscurls (Kurzhantel) (`U_db_curl`) | Stehend oder sitzend, Kurzhanteln gebeugt, 2 Phasen. |
| Hammercurls (`U_hammer_curl`) | Stehend, Kurzhanteln im Hammergriff (Daumen oben), 2 Phasen. |
| Scottcurls (`U_preacher_curl`) | Arme auf dem Scottpult, SZ-Stange gebeugt, 2 Phasen. |
| Kabelcurls (`U_cable_curl`) | Stehend am unteren Kabelzug, Griff zur Schulter gebeugt, 2 Phasen. |
| Konzentrationscurls (`U_concentration_curl`) | Sitzend, Ellbogen an der Innenseite des Oberschenkels, eine Kurzhantel gebeugt, 2 Phasen. |

## Trizeps (5)

| Übung (Dateiname) | Was auf dem Bild zu sehen sein soll |
|---|---|
| Trizepsdrücken (Kabel) (`U_triceps_pushdown`) | Stehend am hohen Kabelzug, Seil nach unten gestreckt, Ellbogen am Körper, 2 Phasen. |
| Overhead-Trizepsdrücken (`U_overhead_triceps_extension`) | Stehend, Seil hinter dem Kopf, Arme nach vorn oben gestreckt, 2 Phasen. |
| Skullcrusher (`U_skull_crusher`) | Rückenlage auf der Bank, SZ-Stange über der Stirn gebeugt und gestreckt, 2 Phasen. |
| Enges Bankdrücken (`U_close_grip_bench`) | Flachbank, enger Griff, Ellbogen nah am Körper, 2 Phasen. |
| Trizeps-Kickbacks (`U_triceps_kickback`) | Vorgebeugt, Oberarm parallel zum Körper, Kurzhantel nach hinten gestreckt, 2 Phasen. |

## Rumpf (6)

| Übung (Dateiname) | Was auf dem Bild zu sehen sein soll |
|---|---|
| Crunches (`U_crunch`) | Rückenlage, Oberkörper hebt sich vom Boden, 2 Phasen. |
| Beinheben hängend (`U_hanging_leg_raise`) | Am Reck hängend, gestreckte Beine bis waagerecht gehoben, 2 Phasen. |
| Kabel-Crunches (`U_cable_crunch`) | Kniend am hohen Kabelzug, Oberkörper zusammengerollt, 2 Phasen. |
| Plank (`U_plank`) | Statisch auf den Unterarmen, gerade Linie von Kopf bis Ferse. |
| Russian Twist (`U_russian_twist`) | Sitzend mit gehobenen Füßen, Oberkörper rotiert zur Seite, 2–3 Phasen. |
| Ab-Wheel Rollout (`U_ab_wheel`) | Kniend, Rad wird nach vorn gerollt und zurückgezogen, 2 Phasen. |

## Ganzkörper (3)

| Übung (Dateiname) | Was auf dem Bild zu sehen sein soll |
|---|---|
| Farmers Walk (`U_farmers_walk`) | Zwei schwere Kurzhanteln, aufrechter Gang, 3 Phasen hintereinander. |
| Kettlebell Swing (`U_kettlebell_swing`) | Kettlebell schwingt von zwischen den Beinen bis Brusthöhe, 3 Phasen. |
| Umsetzen (Power Clean) (`U_power_clean`) | Langhantel vom Boden auf die Schultern gefangen, 3 Phasen. |

## Ausdauergeräte (4)

| Übung (Dateiname) | Was auf dem Bild zu sehen sein soll |
|---|---|
| Laufband (`U_treadmill`) | Läufer auf dem Laufband, 3 Phasen des Laufschritts, Display ohne Ziffern. |
| Stepper (`U_stair_climber`) | Athlet auf dem Stepper, abwechselnd Stufen steigend, Phasen. |
| Rudergerät (`U_rowing_erg`) | Athlet am Concept2-ähnlichen Rudergerät, Auszug und Rückführung als 3 Phasen. |
| Fahrrad-Ergometer (`U_bike_erg`) | Athlet auf dem Ergometer in aufrechter Haltung, Trittbewegung als Lichtspur. |

