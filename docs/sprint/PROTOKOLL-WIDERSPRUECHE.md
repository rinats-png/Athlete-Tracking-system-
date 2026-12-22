# Widersprüche zwischen den Anleitungen (160 Tests)

Geprüft: Katalog (`src/data/testCatalog*.ts`), `testProcedureLibrary.ts`,
`testProcedure.ts`, `testClassification.ts` und `protocolV1.ts` auf Gerät,
Startstellung, Ablauf, Versuche, Pause, Strecke/Last, Kennzahl, Einheit,
Bestwert/Mittel und Richtung. Gelesen wurde je Test der zusammengeführte
deutsche Text. Kein Abgleich mit den Originalquellen, kein Feldversuch.

Zeilennummern: Stand nach diesem Durchgang. Pfade ohne Ordner liegen in `src/data/`.

## Was beim Messen zu sehen ist

`procedureFor` (`testProcedure.ts`) setzt die Vorschrift so zusammen:

1. Eigene Vorschrift in `TEST_PROCEDURES`, darüber die Felder aus
   `testProcedureLibrary.ts` (Ziel, Aufbau, Schritte, Wertungstext). Vorbereitung,
   Versuche, Gültigkeit, Abbruch bleiben aus `testProcedure.ts`.
2. Sonst die vollständige Vorschrift aus der Bibliothek.
3. Sonst eine allgemeine Vorschrift (als «allgemein» gekennzeichnet).
4. Zusätze aus `protocolV1.ts` werden angehängt.

Auf dem Bildschirm stehen **zusätzlich** immer Kurzbeschreibung, Anleitung und
Material aus dem Katalog. Ein Widerspruch zwischen Katalog und Bibliothek ist
deshalb gleichzeitig sichtbar. `testClassification.ts` (Richtung, Geräte­bindung)
ergab keinen Widerspruch.

## Behoben

Nur Fälle, in denen der übrige Bestand die richtige Fassung vorgibt und sich
der Ablauf gespeicherter Messungen nicht ändert.

| Schwere | Test | Widerspruch | Jetzt | Stelle |
|---|---|---|---|---|
| verfälscht | `vertical_jump_reach` | Name und Anleitung: Reichhöhe. Bibliothek: «Kraftplatte», «CMJ» (Hände an der Hüfte, damit ist keine Reichhöhe messbar); Material nur Sprungmatte; «Perzentile verwenden» ohne Norm | Reichhöhe an der Wand, Massband, ehrlicher Wertungstext | `testProcedureLibrary.ts:793`, `testCatalogAdditions.ts:192` |
| verfälscht | `shuttle_5_10_5` | Katalog: Linie mit der Hand berühren. Vorschrift: «berührt oder umlaufen» | Berührung mit der Hand | `testProcedure.ts:680` |
| verfälscht | `shuttle_5x5m` | Katalog beschrieb nur hin und zurück (10 m), Name, Bibliothek und Strecke 25 m | fünf Abschnitte zu 5 m | `testCatalogLibrary.ts:342` |
| verfälscht | `repeated_sprint_bike` | Anleitung: «niedrigste» Leistung eintragen; Feld und Ermüdungsindex: letzter Sprint | letzter Sprint | `testCatalogDocument.ts:521` |
| verfälscht | Halte-, Zähl-, Sprungtests und Serien mit Stoppuhr (z. B. `grip_hang_time`, `drop_jump_rsi`, `critical_speed_run`) | Allgemeiner Text «Ein Versuch auf Zeit, volle Strecke» gegen drei Versuche oder mehrere Läufe | verweist auf die Anleitung | `testProcedure.ts:1022`, `:1060` |
| verfälscht | `fatigue_circuit_4x30s`, `repeated_sprint_bike`, `opener_simulation`, `dips_max_reps`, `inverted_row_max_reps` | «Mehrere Versuche mit voller Pause, der beste zählt» gegen feste Serien oder einen Satz | verweist auf die Anleitung | `testProcedure.ts:1039` |
| verfälscht | `vt1_talk_test`, `lactate_step_test` | «bis zur Ausbelastung» gegen Schwellentest | verweist auf die Anleitung | `testProcedure.ts:1039` |
| verwirrt | `ruffier_dickson_test`, `hr_drift_test`, `submax_efficiency_bike`, `hr_recovery_60s` | «Aufwärmen bis zur Zielintensität» gegen Ruhe bzw. ruhiges Einfahren | Satz entfällt | `testProcedure.ts:1050` |
| verwirrt | `clean_1rm`, `snatch_1rm`, `clean_and_jerk_1rm` | «drei bis fünf» gegen sechs Versuche in Katalog und Protokoll v1.0 | sechs | `testProcedure.ts:263` |
| verwirrt | `illinois_agility` | «zwei bis drei» gegen zwei Versuche | zwei | `testProcedure.ts:701` |
| verwirrt | `burpee_test_3min`, `sprawl_test_60s`, `rope_climb` | «Runden + Wiederholungen», erfasst werden nur Wiederholungen | Wiederholungen | `testProcedure.ts:1060` |
| verwirrt | `plank_hold` | «AFT-Regel», «maximaler Score», «Punktzahl» ohne Tabelle in der App | Abbruch beim Absinken der Hüfte (wie Katalog) | `testProcedureLibrary.ts:1088` |
| verwirrt | `hand_release_push_up` | «AFT-Zeitvorgabe speichern», «gemäß AFT-Version», Punktzahl | 2 Minuten und T-Haltung wie im Katalog | `testProcedureLibrary.ts:1054` |
| verwirrt | `run_2_mile`, `deadlift_3rm_aft` | Punktzahl bzw. Scoringtabellen, die die App nicht hat | «AFT-Punkte berechnet die App nicht» | `testProcedureLibrary.ts:1100`, `:1142` |
| verwirrt | `swim_incremental` | «App-Audio», «Audio-/Stufendatei» gibt es nicht | eigener Taktgeber, Stufen wie im Katalog | `testProcedureLibrary.ts:581` |
| verwirrt | `critical_power_test` | Versuchstabelle lädt ein, die Leistung einzelner Zeitfahren als CP einzutragen | Hinweis: berechnete CP eintragen | `testProcedureLibrary.ts:626` |
| verwirrt | `sprint_20m` | «Wie 10-m-Sprint» | Schritte ausgeschrieben | `testProcedureLibrary.ts:488` |
| verwirrt | `sprint_40yd` | Ziel nur «bei Fast Bowlern» | neutral | `testProcedureLibrary.ts:817` |
| verwirrt | `standing_broad_jump` | «Bestweite cm», Feld in m | m | `testProcedureLibrary.ts:87` |
| Wortlaut | `countermovement_jump` | «Hände gemäß gewählter Variante» (es gibt keine) | «Hände an Hüften» | `testProcedureLibrary.ts:38` |
| Wortlaut | `force_velocity_jump_profile`, `trunk_peak_torque` | «keine Norm in Quelle» (einmal «Karate») | «Die App hat dafür keine Norm» | `testProcedureLibrary.ts:359`, `:275` |
| Wortlaut | alle 1RM | «Aufbau der Bankdrücken» | «Den Aufbau (Bankdrücken) …» | `testProcedure.ts:282` |

Nebenbefund, mitbehoben (harte Regel 10): die allgemeinen Vorschriften und alle
Zusätze aus `protocolV1.ts` fehlten in den sechs Zusatzsprachen und erschienen
englisch; angehängte Sätze fielen ebenfalls auf Englisch zurück
(`contentRegistry.ts`, `testProcedure.ts:1103`). Die neuen Übersetzungen sind
maschinell und nicht muttersprachlich geprüft.

## Versuchstabelle (behoben)

Die Tabelle schreibt den gewerteten Versuch in ein Feld. Bei 14 Tests
überschrieb sie damit eine Einzeleingabe. Sie steht jetzt nur noch, wo ein
Versuch genau einer Kennzahl entspricht (`attemptContextFor`,
`src/domain/assessment.ts`); sonst gelten die Einzelfelder. Dieselben Tests
nimmt auch der Kiosk nicht mehr an. Beim 1RM bleibt die Tabelle (ein Versuch =
eine Last); die Wiederholungen werden einmal für die gewertete Last eingetragen.

| Test | überschriebenes Feld |
|---|---|
| `repeated_sprint_ability` | `sprint1S` |
| `fatigue_circuit_4x30s` | `repsSet1` |
| `strength_3rm`, `strength_5rm`, `strength_10rm` | Kniebeuge |
| `single_leg_hop` | `hopLeftCm` |
| `eccentric_adductor_strength`, `isometric_adduction_single_leg` | `forceLeftN` |
| `repeated_sprint_bike` | `peakPowerW` (bei Wertung «bester» inhaltlich richtig) |
| `multiple_jump_test` | `meanJumpHeightCm` |
| `critical_power_test`, `fv_profile_ergometer`, `force_velocity_jump_profile` | die Modellgrösse (CP, Pmax) |
| `opener_simulation` | `successfulAttempts` (grösste Einzelzahl statt Summe) |

Nebenbefund, mitbehoben: 47 Eingabefelder hatten in keiner Sprache eine
Beschriftung; angezeigt wurde der Schlüssel (`fields.sprint1S`).

### Bereits gespeicherte Messungen

Nichts wird umgerechnet. **Betroffen ist erkennbar:** ein Ergebnis eines dieser
Tests mit nicht leerem `attempts` (im CSV: Anzahl Versuche grösser 0). Dort
steht im genannten Feld der gewertete Versuch; daraus gerechnete Werte (Mittel,
Abfall, Summe, Asymmetrie, Bestwert) folgen ihm. **Ob der Wert falsch ist, ist
nicht sicher erkennbar:** die überschriebene Eingabe wurde nicht gespeichert.
Anhaltspunkt bei RSA: weicht `sprint1S` vom ersten Versuch ab, wurde
wahrscheinlich die Zeit eines anderen Sprints eingesetzt. Berichtigen lässt
sich der Wert unter «Wert korrigieren»; die Versuche bleiben stehen. Ob es
solche Ergebnisse gibt, ist offen (kein Zugriff auf Nutzerdaten). Ein Hinweis
am Ergebnis in der App ist nicht gebaut.

`tests/versuche.spec.ts` prüft die Regel über alle 160 Tests und je einen
Ablauf für RSA und 5RM im Browser.

## Offen: nur gemeldet

| Schwere | Test | Widerspruch | Vorschlag | Stelle |
|---|---|---|---|---|
| verfälscht | `squat_jump` | Halten: Katalog 3 s, Vorschrift und Bibliothek 2 s | «mindestens 2 Sekunden»; neue Protokollfassung | `testCatalogAdditions.ts:181`, `testProcedure.ts:616`, `testProcedureLibrary.ts:51` |
| verfälscht | `grip_strength` | Pause 1 min / mindestens 30 s / 30–60 s; Drücken 2–3 s / 3–5 s; Stehen / Sitzen | eine Fassung festlegen (z. B. 60 s, 3 s), neue Protokollfassung | `testCatalogSportSpecific.ts:116`, `testProcedure.ts:929`, `testProcedureLibrary.ts:25` |
| verfälscht | `lunge_time` | Zeit ab «Signal/Bewegungsbeginn» — unterscheidet sich um die Reaktionszeit | ab Signal oder ab Bewegung festlegen | `testCatalogLibrary.ts:362` |
| verfälscht | `peak_punch_force`, `powerkube_punch_power` | Jab, Cross, Hook getrennt, aber nur ein Feld ohne Schlagart | Schlagart als Verfahrensangabe erfassen | `testProcedureLibrary.ts:292`, `:309` |
| verwirrt | `pull_up_max_reps` | «bis zum ersten unsauberen Versuch» und «unvollständige zählen nicht» | eine Abbruchregel | `testCatalogAdditions.ts:300`, `testProcedure.ts:972` |
| verwirrt | `countermovement_jump`, `squat_jump` | Verfahren «Reichhöhe» wählbar, obwohl Hände an der Hüfte | `reach_height` dort nicht anbieten (alte Werte behalten) | `protocolV1.ts:102` |
| verwirrt | `bear_complex` | Verfahren heisst «Direkt getestet (Maximallast)» | eigene Bezeichnung für Komplexe | `protocolV1.ts:235` |
| verwirrt | `modified_push_up_test`, `judogi_chin_up_reps` | «definierte Position/Tiefe/Griffhöhe» wird nirgends definiert | Masse aus der Quelle nachtragen | `testProcedureLibrary.ts:905`, `:155` |
| verwirrt | `taikt_kick_test`, `taaa_test`, `fencing_endurance_test`, `pencak_silat_agility` | Intervallfolge, Ablauf, Audio oder Parcours fehlen | Ablauf aus der Quelle nachtragen oder als unvollständig kennzeichnen | `testProcedureLibrary.ts:374`, `:391`, `:410`, `:459` |
| verwirrt | `punch_test_180s` | 1-min-Erholungspuls verlangt, kein Feld | Feld ergänzen oder Satz streichen | `testProcedureLibrary.ts:138` |
| verwirrt | `hr_drift_test` | Anleitung mindestens 60 min, Feld erlaubt 30 min | Untergrenze oder Anleitung angleichen | `testCatalogDocument.ts:444` |
| verwirrt | `fv_profile_ergometer` | Pmax stammt aus der Regression, die Tabelle wählt den «besten Versuch» | Modus ohne Versuchstabelle | `testProcedureLibrary.ts` (`fv_profile_ergometer`) |
| verwirrt | `vertical_jump_reach` | «mit Anlaufschritt oder aus dem Stand» ergibt zwei verschiedene Werte | Variante als Feld erfassen | `testCatalogAdditions.ts:192` |
| Wortlaut | `back_squat_1rm` | Katalog «2–5», Vorschrift «drei bis fünf» Versuche | angleichen | `testCatalog.ts:274` |
| Wortlaut | `standing_broad_jump` | «hinterste Ferse» und «hinterster Bodenkontakt» | «hinterster Bodenkontakt» | `protocolV1.ts:292` |
| Wortlaut | Sprints | Aufbau nennt nur Lichtschranken, Handzeit ist erlaubt | «Lichtschranke oder Stoppuhr» | `testProcedureLibrary.ts:488` |
| Wortlaut | Rampentest, `punch_test_180s` | «MAP» neben Spitzenleistung; «Round-decrement» | deutsche Begriffe | `testProcedureLibrary.ts:562`, `:153` |
| Wortlaut | `sled_push`, `wall_balls_75` | «Quellenlast», «Quellenball» mit Lasten von damals | gegen das gültige Reglement prüfen | `testProcedureLibrary.ts:1036`, `:1052` |
| Wortlaut | `countermovement_jump` | «Mit gestreckten Beinen in der Flugphase landen» | neu formulieren | `testProcedureLibrary.ts:46` |

## Prüfung

`tests/anleitungen.spec.ts` (ohne Browser): Versuchszahl gegen Katalog, «ein
Versuch auf Zeit» nur bei echten Zeitläufen, keine allgemeinen Sätze gegen
eigene Serien, Reichhöhe ohne CMJ, Handberührung, keine Verweise auf fehlende
Normen, jeder Vorschriftensatz übersetzt. Sinngemässe Widersprüche (Haltezeit,
Pause, Startstellung) findet er nicht.
