# Aussagen zu Beschwerden und Verletzungen: Fundliste

Die Spalte «neu» gibt den Wortlaut beim Änderungsschritt dieser Tabelle wieder, nicht den heutigen Stand nach der Vereinigung der Übungstexte; massgeblich ist `src/data/library/exerciseTexts/`.

Stand 22.12.2026. Massstab: Produktdoktrin («Keine Medizin»: keine Diagnose, keine Behandlung, keine Rückkehr-Freigabe,
keine Verletzungsvorhersage). KI-Durchsicht nach Suchwörtern, danach Satz für Satz gelesen; keine fachliche Freigabe.

**Durchsucht:** Testkatalog und Anleitungen, Sportprofile, Begründungen, 128 Übungstexte, 16 Pläne, 37 Regeln, Oberfläche.

**Trennlinie:** Geändert wurde, was bei Beschwerden oder Reha empfiehlt, Vorbeugung verspricht, Verletzungsursachen nennt
oder einem Körperteil «Gesundheit» zuschreibt, auch wenn eine Studie dabeistand. Stehen bleibt, was warnt: Abbruchzeichen,
Technikfehler mit Schmerz oder Überlastung, Hinweise wie «langsam steigern».

## Geändert

**Sportprofile und Tests (4)**

| Stelle | alt | neu |
|---|---|---|
| Begründung `enduranceWithoutRunning` | Ausdauer ohne Laufbelastung, für Athleten mit Beschwerden an der unteren Extremität. | Ausdauer ohne Laufbelastung. |
| Reichweite je Bein, Wertung | klinisch/funktionell, keine Leistungsnorm | keine Leistungsnorm |
| FMS, Wertung | Nicht als alleinigen Verletzungsprädiktor interpretieren. | Sagt keine Verletzungen voraus. |
| Sprungtest, Abbruch (`testProcedure.ts`) | Bei rutschendem Untergrund abbrechen — die Landung ist die verletzungsträchtige Stelle. | Bei rutschendem Untergrund abbrechen. |

**Übungstexte (105 Stellen, dazu 5 Sachkorrekturen).** Die Rohquelle ist unverändert; die Änderungen stehen in
`content/library/kydon_exercise_registry_korrekturen.json`. An vier Übungen entfielen auch Quellenangaben
(Nordic Curl, Copenhagen, Beinbeuger, Sumo-Kreuzheben).

| Übung | Feld | alt | neu |
|---|---|---|---|
| `EX_BW_037_DIPS` | Ausführung | zu tiefe Position bei Schulterproblemen, Schwung | zu tiefe Position, Schwung |
| `EX_BW_038_INVERTED_ROW_AUSTRALIAN_PULL` | Sportarten | Breitensport/Reha-Einstieg | Breitensport |
| `EX_BW_038_INVERTED_ROW_AUSTRALIAN_PULL` | Transfer | und skaliert vom Rehabilitations- bis zum Leistungsniveau über die Körperneigung | und lässt sich über die Körperneigung leichter oder schwerer machen |
| `EX_BW_042_NORDIC_HAMSTRING_CURL` | Fähigkeiten | Exzentrische Hamstring-Maximalkraft, Verletzungsprävention (Faserlängen-Adaptation), Sprint-spezifische Robustheit | Exzentrische Hamstring-Maximalkraft |
| `EX_BW_042_NORDIC_HAMSTRING_CURL` | Sportarten | Rugby – Hamstring-Hochrisiko | Rugby |
| `EX_BW_042_NORDIC_HAMSTRING_CURL` | Transfer | ganzer Absatz: Verletzungsprävention, Risikozahlen oder Return-to-Sport | Die Übung trainiert die Hamstrings stark exzentrisch. Exzentrisch arbeiten sie auch in der späten Schwungphase des Sprints. |
| `EX_BW_046_EINBEINIGE_BECKENHEBUNG` | Sportarten | Leichtathletik, Reha (Läuferknie/ITBS-Prävention), Skisport | Leichtathletik, Skisport |
| `EX_BW_046_EINBEINIGE_BECKENHEBUNG` | Transfer | Schwache Beckenkontrolle in der Stützphase ist mit Laufverletzungen assoziiert; die Übung ist das Basis-Assessment und der Einstieg | Die Übung ist der Einstieg |
| `EX_BW_049_SEITSTUTZ` | Sportarten | praktisch alle Sportarten (Präventionsbaustein) | praktisch alle Sportarten |
| `EX_BW_050_BEAR_CRAWL` | Sportarten | Kinder-/Nachwuchstraining, Reha (Gang-Muster) | Kinder-/Nachwuchstraining |
| `EX_BW_051_SUPERMAN_RUCKENSTRECKEN_HALT` | Transfer | Isometrische Rückenstrecken-Kapazität (Sørensen-Test-Niveau) korreliert invers mit LWS-Beschwerderaten; als bodennahe, lastfreie Übung ist sie überall einbaubar und dosierbar. | Als bodennahe Übung ohne Zusatzlast ist der Superman überall einbaubar und dosierbar. |
| `EX_COND_119_RUDERERGOMETER` | Transfer | ein gelenkschonendes (nicht-impaktives) Ausdauer-/Interval-Tool | ein Ausdauer-/Interval-Tool ohne Aufprall |
| `EX_COND_120_SKIERG` | Transfer | einen gelenkschonenden Ausdauerreiz | einen aufprallfreien Ausdauerreiz |
| `EX_COND_124_SANDBAG_CARRY_SANDBAG_TO_SHO` | Transfer | Load-Carriage-Evidenz betont spezifisches Training unter Last für taktische Leistung und Verletzungsresilienz | Load-Carriage-Evidenz betont spezifisches Training unter Last für taktische Leistung |
| `EX_COND_125_SLED_DRAG_RUCKWARTS_SCHLITTE` | Sportarten | Skisport, Reha (Knie – rückwärts schonend) | Skisport |
| `EX_COND_128_ISOMETRISCHER_MID_THIGH_PULL` | Fähigkeiten | gelenkschonende Maximalkraft (kein Verschleiß durch Bewegung) | Maximalkraft ohne Bewegungsweg |
| `EX_CORE_108_AB_WHEEL_ROLLOUT` | Ausführung | LWS kippt in Extension (der klassische Rollout-Fehler → Rückenschmerz) | LWS kippt in Extension (der klassische Rollout-Fehler) |
| `EX_CORE_110_DEAD_BUG` | Fähigkeiten | LWS-Schonendes Core-Training | Core-Training in Rückenlage |
| `EX_CORE_110_DEAD_BUG` | Sportarten | Reha/Breitensport (LWS-sicher) | Breitensport |
| `EX_CORE_110_DEAD_BUG` | Transfer | Im Gegensatz zu Sit-ups bleibt die Wirbelsäule in sicherer Position, während die Bauchwand gegen die Hebel der Gliedmaßen arbeitet – die funktionellste und sicherste Anti-Extensions-Form für Anfänger und LWS-sensible Athleten. | Im Gegensatz zu Sit-ups bleibt die Wirbelsäule in ihrer Position, während die Bauchwand gegen die Hebel der Gliedmaßen arbeitet – eine Anti-Extensions-Form, die sich für den Einstieg eignet. |
| `EX_CORE_111_BIRD_DOG` | Fähigkeiten | LWS-Gesundheit (McGill Big 3-Komponente) | McGill-Big-3-Komponente |
| `EX_CORE_111_BIRD_DOG` | Sportarten | Kampfsport, Reha (LWS!), Breitensport | Kampfsport, Breitensport |
| `EX_CORE_111_BIRD_DOG` | Transfer | Bird Dog ist eine der drei McGill-„Big 3“-Übungen zur LWS-Stabilisation: Sie trainiert die kontralaterale Rumpf-Hüft-Kopplung bei minimaler spinaler Belastung – die evidenzbasierte Basis des rückenschonenden Core-Trainings. … | Bird Dog ist eine der drei McGill-„Big 3“-Übungen: Sie trainiert die kontralaterale Rumpf-Hüft-Kopplung ohne Zusatzlast. Das diagonale Muster kommt auch beim Laufen und Werfen vor. |
| `EX_CORE_112_COPENHAGEN_ADDUKTION` | Fähigkeiten | Leisten-Verletzungsprävention, laterale | laterale |
| `EX_CORE_112_COPENHAGEN_ADDUKTION` | Sportarten | Fußball (Leisten-Prävention!) | Fußball |
| `EX_CORE_112_COPENHAGEN_ADDUKTION` | Transfer | ganzer Absatz: Verletzungsprävention, Risikozahlen oder Return-to-Sport | Die Copenhagen-Übung wurde im Fußball populär. Sie belastet die Adduktoren hoch und mit exzentrischer Betonung – Dosis langsam aufbauen. |
| `EX_CORE_117_HANGING_KNEE_RAISE_TOES_TO_B` | Transfer | Griffausdauer und Schultergesundheit | die Griffausdauer |
| `EX_CORE_118_RUSSIAN_TWIST_MIT_MEDIZINBAL` | Ausführung | eingerundete LWS unter Last (Bandscheiben-Rotationsrisiko) | eingerundete LWS unter Last |
| `EX_KB_081_TURKISH_GET_UP` | Sportarten | Schwimmen (Schulterrobustheit), Breitensport/Reha | Schwimmen, Breitensport |
| `EX_KB_081_TURKISH_GET_UP` | Transfer | für alle anderen ein Diagnose- und Korrektur-Tool für Asymmetrien und Schulter-/Hüftdefizite | für alle anderen zeigt er im Seitenvergleich, welche Seite schwerer fällt |
| `EX_KB_085_FARMERS_WALK` | Transfer | zur Leistungssteigerung und Verletzungsprävention im Tactical-Bereich | zur Leistungssteigerung im Tactical-Bereich |
| `EX_KB_086_EINBEINIGE_RUMANISCHE_KETTLE` | Sportarten | Radsport (Ergänzung), Reha-adjazent | Radsport (Ergänzung) |
| `EX_KB_086_EINBEINIGE_RUMANISCHE_KETTLE` | Transfer | und ist zugleich ein Balance-Assessment (Seitenvergleich) für läuferische Verletzungsprävention | und zeigt zugleich die Balance im Seitenvergleich |
| `EX_MOB_099_90_90_HIP_SWITCH` | Fähigkeiten | aktive Gelenkkontrolle (CARs-artig), Leisten-/Hüftgesundheit | aktive Gelenkkontrolle (CARs-artig) |
| `EX_MOB_099_90_90_HIP_SWITCH` | Transfer | Die Hüftrotation (besonders Innenrotation) ist die am häufigsten eingeschränkte und am seltensten trainierte Gelenkfunktion – mit direktem Bezug zu Leistenbeschwerden und FAI-Symptomatik. Der 90/90-Wechsel | Der 90/90-Wechsel übt die Hüftrotation, besonders die Innenrotation. Er |
| `EX_MOB_100_SPRUNGGELENK_DORSALFLEXIONS_` | Ausführung | zu aggressive Dehnung mit Schmerz vorn im Gelenk (Impingement-Verdacht) | zu aggressive Dehnung mit Schmerz vorn im Gelenk |
| `EX_MOB_100_SPRUNGGELENK_DORSALFLEXIONS_` | Fähigkeiten | Squat-/Landungs-Qualität-Basis, Verletzungsprävention | Squat-/Landungs-Qualität-Basis |
| `EX_MOB_100_SPRUNGGELENK_DORSALFLEXIONS_` | Transfer | in Squats und Landungen – drei verletzungsassoziierte Muster | in Squats und Landungen |
| `EX_MOB_101_OPEN_BOOK` | Transfer | bei BWS-Steifigkeit kompensiert die LWS (die nur ~13° Rotation hat), ein etablierter Mechanismus für Rückenbeschwerden bei Rotationssportlern | bei BWS-Steifigkeit kompensiert die LWS (die nur ~13° Rotation hat) |
| `EX_MOB_102_COUCH_STRETCH` | Transfer | verbunden mit anteriorer Beckenkippung, LWS-Überlastung und limitierter Hüftstreckung | verbunden mit anteriorer Beckenkippung und limitierter Hüftstreckung |
| `EX_MOB_103_PIGEON_POSE_FIGURE_4` | Ausführung | Alternative (rückenschonender): Figure-4 | Alternative: Figure-4 |
| `EX_MOB_103_PIGEON_POSE_FIGURE_4` | Ausführung | Knie-Schmerz ignorieren (Meniskus-Rotation), einseitiges Hüft-Hochziehen, zu aggressives Vorkippen bei Bandscheiben-Problematik | Knie-Schmerz ignorieren, einseitiges Hüft-Hochziehen, zu aggressives Vorkippen |
| `EX_MOB_103_PIGEON_POSE_FIGURE_4` | Sportarten | Rudern, Reha-adjazent (Piriformis-Beschwerden), Breitensport | Rudern, Breitensport |
| `EX_OLY_075_OVERHEAD_SQUAT` | Transfer | für andere Sportarten das wirksamste diagnostische Werkzeug für Overhead-Haltungsschwächen – und dessen Korrektur | für andere Sportarten zeigt sie, wie gut die Überkopf-Haltung unter Last gelingt |
| `EX_OLY_077_MUSCLE_SNATCH` | Transfer | eine technisch-mittelschwere Übung mit hohem Schulter-Robustheits-Nutzen | eine technisch mittelschwere Übung |
| `EX_PLYO_052_BOX_JUMP` | Ausführung | (nicht springen – Achillessehnen-Schonung) | (nicht springen) |
| `EX_PLYO_052_BOX_JUMP` | Fähigkeiten | Landetechnik (Prävention) | Landetechnik |
| `EX_PLYO_052_BOX_JUMP` | Transfer | Die Landekomponente schult zudem die Knievalgus-Kontrolle als VKB-Prävention. | Die Landekomponente schult zudem die Knievalgus-Kontrolle. |
| `EX_PLYO_055_WEITSPRUNG_AUS_DEM_STAND` | Transfer | die Landefähigkeit nach vorn schult die negative Beschleunigung (Abbremsen), eine verletzungsrelevante Qualität im Teamsport | die Landung nach vorn schult das Abbremsen |
| `EX_PLYO_058_EINBEINIGER_HOP_HOP_SERIE` | Ausführung | Valgus-Kollaps der Landung, Beckenabfall, zu frühe Distanzsteigerung nach Verletzung | Valgus-Kollaps bei der Landung, Beckenabfall, zu frühe Distanzsteigerung |
| `EX_PLYO_058_EINBEINIGER_HOP_HOP_SERIE` | Fähigkeiten | Beinachsen-Kontrolle, Return-to-Sport-Kriterium, Asymmetrie-Abbau | Beinachsen-Kontrolle |
| `EX_PLYO_058_EINBEINIGER_HOP_HOP_SERIE` | Sportarten | Kampfsport, Reha nach VKB-/Sprunggelenkverletzung | Kampfsport |
| `EX_PLYO_058_EINBEINIGER_HOP_HOP_SERIE` | Transfer | ganzer Absatz: Verletzungsprävention, Risikozahlen oder Return-to-Sport | Einbein-Hops trainieren die unilaterale Reaktivkraft: Sportartspezifische Aktionen (Einbeinabdruck Weitsprung, Schneidbewegung, Einbeinlandung nach Kopfbällen) laufen asymmetrisch einbeinig ab. Die Hop-Distanz lässt sich im … |
| `EX_PLYO_060_SEITLICHE_BOUNDS` | Transfer | Die meisten Richtungswechsel und Verletzungsmechanismen passieren in der Frontalebene | Viele Richtungswechsel passieren in der Frontalebene |
| `EX_PLYO_060_SEITLICHE_BOUNDS` | Transfer | die entscheidende Kraftkomponente von Schneidbewegungen und deren VKB-/Sprunggelenk-Protektion | eine Kraftkomponente von Schneidbewegungen |
| `EX_PLYO_065_DROP_LANDING_LANDUNGSTRAININ` | Fähigkeiten | Bewegungsqualität (Motor Control), Verletzungsprävention (VKB, Sprunggelenk) | Bewegungsqualität (Motor Control) |
| `EX_PLYO_065_DROP_LANDING_LANDUNGSTRAININ` | Sportarten | Skisport, Reha/Return-to-Sport, Kampfsport | Skisport, Kampfsport |
| `EX_PLYO_065_DROP_LANDING_LANDUNGSTRAININ` | Transfer | ganzer Absatz: Verletzungsprävention, Risikozahlen oder Return-to-Sport | Gezieltes Landungstraining („stick the landing“) mit Feedback übt, Landungen und Abbremsungen gedämpft und mit stabiler Beinachse aufzunehmen. Es ist die Pflicht-Grundlage, bevor hochintensive Plyometrie (Depth Jumps) folgt. |
| `EX_SPD_087_MAXIMAL_SPRINTS` | Fähigkeiten | Hamstring-Robustheit (hochspezifisch) | Hamstring-Kraft bei hoher Geschwindigkeit |
| `EX_SPD_088_BERGSPRINTS` | Fähigkeiten | Sprint-spezifische Kraft (reduzierter Verletzungs-Impact) | Sprint-spezifische Kraft |
| `EX_SPD_088_BERGSPRINTS` | Transfer | bei gleichzeitig reduzierter Aufprallbelastung und eingeschränkter Beinüberstreckung (Hamstring-schonend) – das macht sie zur sichersten Sprintkraft-Form für läuferisch orientierte Ausdauerathleten | bei gleichzeitig reduzierter Aufprallbelastung und eingeschränkter Beinüberstreckung |
| `EX_SPD_088_BERGSPRINTS` | Transfer | liefern sie die Schnellkraft-Komponente ohne das Verletzungsrisiko flacher Maximalsprints | liefern sie eine Schnellkraft-Komponente |
| `EX_SPD_089_SLED_PUSH_PROWLER_PUSH` | Transfer | ohne exzentrische Landebelastung (gelenkschonend, DOMS-arm) | ohne exzentrische Landebelastung (DOMS-arm) |
| `EX_SPD_090_5_10_5_SHUTTLE_RUN` | Transfer | die leistungs- und verletzungsentscheidend ist: COD-Training | die für die Leistung zählt: COD-Training |
| `EX_SPD_094_ABBREMS_DRILL` | Fähigkeiten | Exzentrische Abbremskraft (verletzungskritisch!) | Exzentrische Abbremskraft |
| `EX_SPD_094_ABBREMS_DRILL` | Sportarten | Basketball – Verletzungsprävention | Basketball |
| `EX_SPD_094_ABBREMS_DRILL` | Transfer | Abbremsen erzeugt die höchsten exzentrischen Knie-Extensor-Momente im Sport (5–7× Körpergewicht) – und ist der Moment der meisten nichtkontaktbedingten Knieverletzungen | Abbremsen belastet die Kniestrecker stark exzentrisch |
| `EX_SPD_094_ABBREMS_DRILL` | Transfer | lehrt schonende Strategien (kleine Schritte, tiefer Schwerpunkt); es ist die direkteste Intervention gegen den Mechanismus, nicht nur das Risiko | lehrt dosierte Strategien (kleine Schritte, tiefer Schwerpunkt) |
| `EX_SPD_095_SEITWARTS_SHUFFLE_CROSSOVER_` | Transfer | die Abduktoren-/Adduktoren-Interaktion der Frontalebene – die Muskelgruppen, deren Dysbalance zu Leisten- und Knieproblemen führt | die Abduktoren-/Adduktoren-Interaktion der Frontalebene |
| `EX_STR_ACC_018_KURZHANTEL_BANKDRUCKEN` | Transfer | wertvoll zur Korrektur von Links-Rechts-Defiziten, die bei Stoß- und Wurfsportarten verletzungsrelevant sind | Unterschiede zwischen links und rechts werden dabei sichtbar |
| `EX_STR_ACC_020_SCHULTERDRUCKEN_MIT_KURZHANT` | Fähigkeiten | Schultergesundheit (Stabilisation) | Schulterstabilisation |
| `EX_STR_ACC_020_SCHULTERDRUCKEN_MIT_KURZHANT` | Transfer | und schonenderer Bewegungsführung für irritierte Schulter (neutraler Griff möglich) | und freierer Bewegungsführung (neutraler Griff möglich) |
| `EX_STR_ACC_021_GOBLET_SQUAT` | Sportarten | Laufen (Einstieg Krafttraining), Reha-adjazent, Tactical | Laufen (Einstieg Krafttraining), Tactical |
| `EX_STR_ACC_021_GOBLET_SQUAT` | Transfer | eine gelenkschonende Option mit geringem Technikrisiko | eine technisch einfache Option |
| `EX_STR_ACC_022_BEINPRESSE` | Sportarten | Teamsport (Ergänzung), Reha-Rückführung, Leichtathletik | Teamsport (Ergänzung), Leichtathletik |
| `EX_STR_ACC_023_BEINBEUGER_LIEGEND` | Sportarten | Kampfsport, Reha nach Hamstring-Verletzung | Kampfsport |
| `EX_STR_ACC_023_BEINBEUGER_LIEGEND` | Transfer | decken beide Funktionen der biartikulären Hamstrings ab, die bei Sprintverletzungen differenziell betroffen sind (van Dyk et al., Br J Sports Med) | decken beide Funktionen der biartikulären Hamstrings ab |
| `EX_STR_ACC_024_BEINSTRECKER` | Ausführung | keine Schwungbewegung, bei Kniebeschwerden ggf. eingeschränkten Winkel (90–40°) nutzen | keine Schwungbewegung |
| `EX_STR_ACC_024_BEINSTRECKER` | Sportarten | Teamsport (Ergänzung/Reha) | Teamsport (Ergänzung) |
| `EX_STR_ACC_026_KABEL_RUDERN_SITZEND` | Transfer | als Volumenübung für ziehende Muskulatur beugt sie der bei Ausdauer- und Kampfsportlern häufigen Druck-Zug-Dysbalance vor | als Volumenübung für ziehende Muskulatur ergänzt sie das Drücken |
| `EX_STR_ACC_028_FACE_PULL` | Fähigkeiten | Schultergesundheit/Außenrotationskraft | Außenrotationskraft |
| `EX_STR_ACC_028_FACE_PULL` | Transfer | die bei Überkopf-Sportarten die Humeruskopf-Zentrierung sichern und Impingement-Risiken senken | die bei Überkopf-Sportarten den Oberarmkopf zentrieren |
| `EX_STR_ACC_028_FACE_PULL` | Transfer | ist er eine der wichtigsten präventiven Assistenzübungen für Schulterathleten | ist er eine Assistenzübung für Schulterathleten |
| `EX_STR_ACC_030_BIZEPSCURL_MIT_KURZHANTELN` | Fähigkeiten | Ellenbogengesundheit (Sehnenadaptation) | Sehnenadaptation |
| `EX_STR_ACC_032_SEITHEBEN_MIT_KURZHANTELN` | Transfer | unterstützt eine balancierte Schulterentwicklung als Verletzungsprophylaxe | unterstützt eine balancierte Schulterentwicklung |
| `EX_STR_BAR_004_RUMANISCHES_KREUZHEBEN` | Transfer | genau jener Kontraktionsmodus, der in der späten Schwungphase des Sprints die Hamstring-Verletzungen verursacht. Kräftige, verlängerungsfähige Hamstrings senken das Risiko und verbessern die Hüftstreckungsleistung bei … | genau jener Kontraktionsmodus, der in der späten Schwungphase des Sprints vorkommt. Schwere |
| `EX_STR_BAR_006_VORGEBEUGTES_RUDERN` | Transfer | trainiert zugleich die lumbale Ausdauerstabilität – ein protektiver Faktor bei rückenbelastenden Sportarten | trainiert zugleich die lumbale Ausdauerstabilität |
| `EX_STR_BAR_009_SUMO_KREUZHEBEN` | Transfer | Die Adduktorenbeteiligung ist relevant für Leistenstabilität in Sportarten mit Richtungswechseln (vgl. Adduktoren-Präventionsliteratur: Harøy et al., Br J Sports Med). | gestrichen |
| `EX_STR_BAR_010_GOOD_MORNING` | Transfer | dient er der Robustheit gegenüber Flexionsmomenten im Lendenbereich | trainiert er die Kraft gegen Flexionsmomente im Lendenbereich |
| `EX_SPD_087_MAXIMAL_SPRINTS` | Transfer | ; gleichzeitig ist regelmäßige High-Speed-Exposition die wirksamste dokumentierte Hamstring-Schutzstrategie im Teamsport | gestrichen |
| `EX_MOB_103_PIGEON_POSE_FIGURE_4` | Transfer | denselben Reiz ohne Knie-Rotationsstress – wichtig für Athleten mit Knie-Vorgeschichte | einen ähnlichen Reiz in Rückenlage |
| `EX_CORE_109_PALLOF_PRESS` | Transfer | und schützt die LWS vor Rotations-Schubkräften. Sie ist die sicherste Eintrittskarte in das | . Sie ist ein Einstieg in das |
| `EX_MOB_104_KATZE_KUH_SEGMENTALE_WIRBELS` | Transfer | ist die sicherste Form der Wirbelsäulen-Beweglichkeitsarbeit: ohne Last, | ist eine Form der Wirbelsäulen-Beweglichkeitsarbeit ohne Last, |
| `EX_MOB_104_KATZE_KUH_SEGMENTALE_WIRBELS` | Fähigkeiten | Warm-up/Regeneration, Nerven-Mobilisation (mild) | Warm-up/Regeneration |
| `EX_CORE_113_LANDMINE_ROTATION` | Transfer | ist die sicherste Form geladenen Rumpfrotations-Trainings | ist eine Form geladenen Rumpfrotations-Trainings |
| `EX_PLYO_058_EINBEINIGER_HOP_HOP_SERIE` | Ausführung | Seitenvergleich messen (Asymmetrie < 10 % Ziel) | Seitenvergleich messen |
| `EX_STR_ACC_030_BIZEPSCURL_MIT_KURZHANTELN` | Transfer | leistungsrelevant; progressive Bizepsarbeit adaptiert zudem die distale Bizepssehne gegen die hohen exzentrischen Zugkräfte bei Würfen und Armbar-Situationen | leistungsrelevant |
| `EX_STR_ACC_030_BIZEPSCURL_MIT_KURZHANTELN` | Fähigkeiten | Griffkraft-Unterstützung, Sehnenadaptation | Griffkraft-Unterstützung |
| `EX_COND_125_SLED_DRAG_RUCKWARTS_SCHLITTE` | Fähigkeiten | aktive Regeneration, Knie-freundliche Beinkraft | aktive Regeneration |
| `EX_COND_125_SLED_DRAG_RUCKWARTS_SCHLITTE` | Transfer | nahezu frei von Muskelkater und kniefreundlich bei hoher lokaler Belastung | nahezu frei von Muskelkater bei hoher lokaler Belastung |
| `EX_COND_128_ISOMETRISCHER_MID_THIGH_PULL` | Transfer | Muskelaktivierung ohne Bewegungsverschleiß und erlauben | Muskelaktivierung und erlauben |
| `EX_PLYO_054_COUNTERMOVEMENT_JUMP` | Transfer | als Test zeigt er Ermüdung und asymmetrische Defizite früh an | als Test zeigt er Veränderungen der Sprungleistung |
| `EX_MOB_105_BAND_SHOULDER_DISLOCATE` | Fähigkeiten | Front-Rack-/Snatch-Vorbereitung, Schwimm-/Wurf-Schulter-Pflege | Front-Rack-/Snatch-Vorbereitung |
| `EX_STR_ACC_018_KURZHANTEL_BANKDRUCKEN` | Fähigkeiten | Asymmetrie-Ausgleich, Schulterstabilisation | Schulterstabilisation |
| `EX_STR_ACC_032_SEITHEBEN_MIT_KURZHANTELN` | Ausführung | Heben über Schulterhöhe mit Impingement-Position | Heben weit über Schulterhöhe |

**Sachkorrekturen aus der Gegenlesung (5)**

| Übung | Feld | alt | neu |
|---|---|---|---|
| `EX_STR_ACC_023_BEINBEUGER_LIEGEND` | Transfer | ergänzt Hüftdominante Hamstring-Übungen (RDL, Nordic Curl) | ergänzt hüftdominante Hamstring-Übungen (RDL, Good Morning) |
| `EX_STR_ACC_028_FACE_PULL` | Transfer | Als Ausgleich zum hohen Druck-/Zugvolumen | Als Ausgleich zum hohen Druckvolumen |
| `EX_PLYO_060_SEITLICHE_BOUNDS` | Transfer | doch Krafttraining dominieren | doch im Krafttraining dominieren |
| `EX_PLYO_060_SEITLICHE_BOUNDS` | Transfer | und die Abbremse auf dem Außenbein | und das Abbremsen auf dem Außenbein |
| `EX_STR_ACC_032_SEITHEBEN_MIT_KURZHANTELN` | Transfer | Armträgheit beim Schwimm-Recovery | Armführung in der Schwimm-Rückholphase |

**Programmregeln (2):** MR_K5 «Modalitätsneutral zur Gelenkentlastung» → «Modalitätsneutral»; MR_H4
«GPP-Gesundheitsgrundgerüst» → «GPP-Grundgerüst».

**Planhinweis (1):** PLN_COMBAT_STRIKING_COND_8W, «Bei Hand-/Handgelenksbeschwerden: Bankdrücken → Kurzhantel-Neutralgriff.» gestrichen
(wurde nirgends angezeigt).

**Unverändert geblieben:** Landungstraining (`EX_PLYO_065`) ist weiterhin die «Pflicht-Grundlage» vor Depth Jumps. Das ist eine
Trainingsvoraussetzung, keine Gesundheitsaussage.

**Nachtrag nach der unabhängigen Abnahme (L5): Wirk- und Schutzaussagen ohne Quelle**

| Übung | Feld | Änderung |
|---|---|---|
| `EX_BW_038_INVERTED_ROW_AUSTRALIAN_PULL` | Transfer | «stärkt» wird «trainiert»; «Gegenprogramm zur Sitz- und Druckdominanz» gestrichen |
| `EX_CORE_109_PALLOF_PRESS` | Transfer | «trainiert … isoliert und progressiv dosierbar» wird die reine Aufgabe (Rotation verhindern) |
| `EX_CORE_114_KABEL_WOODCHOP` | Transfer, Fähigkeiten | Bewegungsmuster anderer Sportarten, «vielseitiges Kraftwerkzeug» und «sportartspezifisch» gestrichen |
| `EX_COND_122_BATTLE_ROPES` | Transfer, Sportarten | Aussage zur Arm-Ausdauer bei Boxen und MMA gestrichen |
| `EX_KB_083_KETTLEBELL_FRONT_RACK_SQUAT` | Transfer | Vergleich mit Goblet Squat und «allein trainiert … Ausdauer» gestrichen |
| `EX_STR_ACC_033_HIP_THRUST_MASCHINE_SISSY_SQ` | Transfer, Fähigkeiten | «funktionale» Übertragbarkeit und «vollständige Abdeckung» gestrichen |
| `EX_SPD_087_MAXIMAL_SPRINTS` | Technikfehler | «Verletzungsrisiko» gestrichen |
| `EX_SPD_090_5_10_5_SHUTTLE_RUN` | Technikfehler | «(Verletzungsrisiko)» gestrichen |

## Bewusst stehen gelassen

- **Abbruchhinweise** im Testkatalog («Bei Schmerz, Schwindel oder Übelkeit abbrechen») und in der Vorbereitung.
- **Technikfehler mit Warnung:** Bizepssehne bei zu schneller Progression, Handgelenk bei schlechter Handstellung,
  LWS-Schmerz bei zu hoher Amplitude, gestreckte Knie beim Abbremsen, Ziehen hinter den Nacken, Sprinten bei Ermüdung.
- **Schmerzregel des FMS** im Testkatalog und die **Schmerz-Sperre** der Oberfläche («ärztlich abklären»): Schutzlogik.
- **Last im Einsatz:** Verletztentransport, Patiententransport.

## Offen: Entscheidung nötig

| Stelle | Text | Frage |
|---|---|---|
| `lib.caution.*` (Übungsdetail) | «Knie: bei Kniebeschwerden Tiefe und Last prüfen oder eine Variante wählen.» und vier ähnliche | Warnung oder Rat bei Beschwerden? Streichen nähme einen Schutzhinweis weg, deshalb nicht geändert. |
| `lib.methodNote.running` | «Bei Anfängern gab es mit angeleitetem Hüft- und Rumpftraining weniger Beinverletzungen als mit Dehnen.» | Mit Quelle belegt, aber eine Aussage zur Vorbeugung. Behalten? |
| `runs.finding.volume_jump.text` | «Achte nach so einem Sprung genauer auf Beschwerden.» | Als KYDON-Regel gekennzeichnet. Behalten? |

## Fachlich zu prüfen (keine Medizinfrage)

- Couch Stretch: «effektivste statische Dehnung», «erzwingt» die Beckenkippung; Pigeon, Couch Stretch und World's Greatest
  Stretch: «verkürzte» Muskeln als Ursache. Ohne eigene Quelle.
- Air Bike und Battle Ropes: «minimaler Gelenk-Impact», «niedrige Gelenkbelastung». Beschreibung der Belastung, ohne Quelle.
- Übersetzungen: In da/nb steht «Rumpf» teils als «overkrop/overkropp» (Oberkörper), teils als «krop/kjerne».
  Eine muttersprachliche Durchsicht fehlt für alle Sprachen.
