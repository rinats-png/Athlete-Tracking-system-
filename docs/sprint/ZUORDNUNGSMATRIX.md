# Zuordnungsmatrix

Erzeugt mit `node scripts/cloud/zuordnungsmatrix.mjs`. Nicht von Hand ändern.

## Drei Zählweisen, die nicht gleichgesetzt werden

| Zählweise | Anzahl | Was gezählt wird | Quelle |
|---|---|---|---|
| Formelregister | 54 | Kennzahlen, für die das Register Formel und Beleg führt | `src/domain/formulaRegistry.ts` |
| Rechenwege | 342 | Stellen im Code, an denen gerechnet, geschwellt oder gerundet wird | `docs/sprint/MATHEMATIK-PRUEFUNG.md` |
| Externe Kennzahlenschlüssel | 100 (laut Auftrag) | noch nicht gelesen; Spalte leer | externes Paket, nicht im Repository |

Der Auftrag nennt 52 Registereinträge; das ist der Stand von `cloud/integration`. Mit `cloud/s-korrektur-register` kommt `swft_index` dazu, mit diesem Zweig `css_pace_s_100m`.
Ein Registereintrag kann mehrere Rechenwege haben, ein Rechenweg mehrere Registereinträge oder keinen.
74 der 342 Rechenwege gehören zu mindestens einem Registereintrag, 268 zu keinem (Regeln der App, Anzeige, Zeit- und Bildrechnung, Hilfsrechnungen).
Die Zuordnung Register zu Rechenweg ist von Hand gesetzt (`WEGE` im Skript) und noch nicht gegengeprüft. Alles Übrige liest das Skript.
Stand auf diesem Zweig: 290 geprüft, 33 behoben, 3 weiter abweichend, 16 nicht geprüft. «Geprüft» stammt aus der Mathematikprüfung vom 22.12.; ob eine Abweichung noch besteht, bestimmt das Skript aus den Prüffällen.
Die Dateistellen stammen aus der Mathematikprüfung und gelten für deren Prüfstand; heutige Zeilennummern können abweichen.

## A. Vom Register aus

| Kennzahl | Beleglage | Rechenwege | Tests im Katalog | Externer Schlüssel |
|---|---|---|---|---|
| `one_rm_kg` | publiziert | B-01, B-06, C-50 | `back_squat_1rm`, `deadlift_1rm`, `bench_press_1rm`, `clean_and_jerk_1rm`, `snatch_1rm`, `overhead_press_1rm`, `clean_1rm` | |
| `vo2max_ml_kg_min` | publiziert | B-19, B-20 | `cooper_12min`, `beep_test_20m`, `vo2max_ergospirometry` | |
| `peak_power_w` | publiziert | B-10a, B-11 | `countermovement_jump`, `squat_jump`, `vertical_jump_reach` | |
| `sjft_index` | publiziert | B-37 | `special_judo_fitness_test` | |
| `swft_index` | publiziert | B-37 | `special_wrestling_fitness_test` | |
| `ftp_watt` | publiziert | B-26a | `ftp_20min` | |
| `grip_score` | vorläufig | B-45 | – | |
| `fight_endurance_score` | vorläufig | B-46 | – | |
| `run_economy_score` | vorläufig | B-47 | – | |
| `bike_threshold_score` | vorläufig | B-26b | `ftp_20min` | |
| `swim_technique_score` | vorläufig | B-24b | `swim_incremental` | |
| `fatigue_index_percent` | vorläufig | B-38a, B-38b, B-39, B-40a, B-40b, B-40c, B-41 | `punch_test_60s`, `kick_test_60s`, `wingate_30s`, `uchi_komi_fitness_test`, `jjapt`, `punch_test_180s`, `fatigue_circuit_4x30s`, `repeated_sprint_bike`, `row_30s_power` | |
| `load_spike` | vorläufig | C-03 | – | |
| `durability_retention_pct` | vorläufig | C-18, C-19 | – | |
| `fuel_carbs_g_per_kg` | publiziert | C-40 | – | |
| `fuel_sport_carbs_g_per_kg` | vorläufig | C-39 | – | |
| `run_vdot` | publiziert | C-24, C-25 | – | |
| `run_race_riegel` | publiziert | C-23 | – | |
| `run_form_banister` | publiziert | C-28 | – | |
| `run_load` | vorläufig | C-27 | – | |
| `run_threshold_hr` | vorläufig | C-26 | – | |
| `run_pace_same_hr` | vorläufig | C-31 | – | |
| `run_intensity_rules` | vorläufig | C-32 | – | |
| `fuel_load_level` | vorläufig | C-40 | – | |
| `intra_carbs_g_per_h` | publiziert | C-41, C-42 | – | |
| `sweat_rate_l_per_h` | publiziert | C-41, C-44 | – | |
| `hrv_rmssd_ms` | publiziert | C-14 | – | |
| `sinclair_points` | publiziert | B-04, B-05 | `clean_and_jerk_1rm`, `snatch_1rm`, `clean_1rm` | |
| `avg_power_w` | publiziert | B-21b | `row_2000m`, `row_1000m`, `row_500m` | |
| `typical_error_percent` | publiziert | A-04, A-05, A-11 | – | |
| `load_monotony` | publiziert | C-04, C-28 | – | |
| `acute_chronic_ratio` | publiziert | C-05, C-28 | – | |
| `run_volume_jump` | vorläufig | C-30 | – | |
| `run_taper_projection` | publiziert | A-34, C-29 | – | |
| `lactate_threshold_4mmol` | publiziert | B-33 | – | |
| `readiness_band` | vorläufig | C-09 | – | |
| `e1rm_block_compare` | vorläufig | C-52 | – | |
| `race_station_change` | vorläufig | C-35 | – | |
| `hrv_artifact_rule` | vorläufig | C-15 | – | |
| `critical_speed_m_s` | publiziert | B-28a, B-29, B-35, B-36 | `critical_speed_run`, `run_3min_all_out` | |
| `d_prime_m` | publiziert | B-28b, B-29 | `critical_speed_run`, `run_3min_all_out` | |
| `cs_see_m` | publiziert | B-28c | `critical_speed_run` | |
| `css_pace_s_100m` | publiziert | B-24a | `swim_css_test` | |
| `mas_kmh` | publiziert | B-30a | `run_5min_mas` | |
| `vo2max_ift_ml_kg_min` | publiziert | A-72, B-30b | `ift_30_15` | |
| `ruffier_index` | publiziert | B-31a | `ruffier_dickson_test` | |
| `dickson_index` | publiziert | B-31b | `ruffier_dickson_test` | |
| `stair_power_w` | publiziert | B-15 | `margaria_kalamen_stair` | |
| `rsi_m_s` | publiziert | B-13b, B-17b | `drop_jump_rsi` | |
| `bosco_power_w_per_kg` | publiziert | B-14 | `bosco_jump_60s` | |
| `pmax_w_per_kg_fv` | publiziert | B-16 | `fv_profile_jump` | |
| `speed_reserve_ratio` | publiziert | B-18b | – | |
| `eccentric_utilization_ratio` | publiziert | B-18a | – | |
| `cs_intensity_domains` | publiziert | B-34b | – | |

## B. Vom Rechenweg aus

| Nr. | Rechenweg | Datei | Stand auf diesem Zweig | Registereintrag | Externer Schlüssel |
|---|---|---|---|---|---|
| A-01 | t-Quantil 97,5 %, Tabelle df 1–30 | `domain/studentT.ts:8` | geprüft | – |  |
| A-02 | t-Quantil über df 30 | `domain/studentT.ts:14` | geprüft | – |  |
| A-03 | t-Quantil bei gebrochenem df | `domain/studentT.ts:27` | geprüft | – |  |
| A-04 | Streuung aus Folgedifferenzen und Satterthwaite-df | `domain/change.ts:152` | geprüft | `typical_error_percent` |  |
| A-05 | Nachweisgrenze (kleinste nachweisbare Veränderung) | `domain/change.ts:168` | geprüft | `typical_error_percent` |  |
| A-06 | Urteil besser/schlechter/im Messfehler | `domain/change.ts:194` | geprüft | – |  |
| A-07 | Urteil mit veröffentlichtem Messfehler | `domain/change.ts:194` | geprüft | – |  |
| A-08 | Reihenurteil und Prozentwerte | `domain/change.ts:213` | geprüft | – |  |
| A-09 | gerichtete Prozentänderung | `domain/change.ts:259` | geprüft | – |  |
| A-10 | Ableseschritt | `domain/change.ts:266` | geprüft | – |  |
| A-11 | typischer Fehler in % des Mittels | `domain/change.ts:277` | geprüft | `typical_error_percent` |  |
| A-12 | vergleichbare Messungen (Zeitfolge, Gerät, Protokoll, Tagesabstand) | `domain/change.ts:316` | geprüft | – |  |
| A-14 | Vergleichsfenster: letzte vier Tage, je Tag die letzte Messung | `domain/change.ts:374` | geprüft | – |  |
| A-15 | Urteil gegen Vergleichswert | `domain/change.ts:393` | geprüft | – |  |
| A-16 | Veränderungsbericht | `domain/change.ts:432` | geprüft | – |  |
| A-17 | passender veröffentlichter Messfehler | `domain/performanceAssessment.ts:112` | geprüft | – |  |
| A-18 | Stufe, persönliche Beste, Ausreisser (Dixon), langer Abstand | `domain/performanceAssessment.ts:139` | geprüft | – |  |
| A-21 | Trend: Gerade, Änderung, %, Urteil | `domain/analytics.ts:109` | geprüft | – |  |
| A-22 | vorläufige Richtung | `domain/analytics.ts:171` | geprüft | – |  |
| A-23 | erste gegen letzte Messung; Terminvergleich | `domain/analytics.ts:207` | geprüft | – |  |
| A-24 | Belastbarkeit des Profils | `domain/analytics.ts:342` | geprüft | – |  |
| A-24b | Qualitätsurteil «1RM aus vielen Wiederholungen» | `domain/dataQuality.ts:73` | behoben (M-A04), Prüffall verlangt den richtigen Wert | – |  |
| A-25 | Balance über die Achsen | `domain/analytics.ts:428` | geprüft | – |  |
| A-26 | Formvorhersage: Gerade | `domain/formProjection.ts:149` | geprüft | – |  |
| A-27 | Vorhersageband | `domain/formProjection.ts:149` | geprüft | – |  |
| A-28 | Aussenrundung und Zielaussicht | `domain/formProjection.ts:106` | geprüft | – |  |
| A-29 | Bestimmtheitsmass | `domain/formProjection.ts:149` | geprüft | – |  |
| A-30 | Grenzen der Vorhersage | `domain/formProjection.ts:77` | geprüft | – |  |
| A-31 | Nachkommastellen aus dem Werteraster | `domain/formProjection.ts:94` | geprüft | – |  |
| A-32 | Lage auf dem Balken | `domain/formProjection.ts:116` | geprüft | – |  |
| A-33 | Reihenfolge vorhersagbarer Tests | `domain/formProjection.ts:251` | geprüft | – |  |
| A-34 | Taper-Vorschau | `domain/runMetrics.ts:298` | geprüft | `run_taper_projection` |  |
| A-40 | Gesamtwert, Abdeckung, fehlende Achsen | `domain/performanceScore.ts:60` | geprüft | – |  |
| A-41 | Bündelung nach Vergleichsgrundlage | `domain/comparisonBasis.ts:30` | geprüft | – |  |
| A-42 | Netzdiagramm eigene Bestleistung | `lib/scoring.ts:118` | geprüft | – |  |
| A-42b | Fenster 18 Monate des Netzdiagramms | `lib/scoring.ts:133` | behoben (M-A01), Prüffall verlangt den richtigen Wert | – |  |
| A-43 | Netzdiagramm Perzentilmodus | `lib/scoring.ts:255` | geprüft | – |  |
| A-44 | Abdeckung je Fähigkeit, persönliche Bestleistung | `domain/benchmark.ts:52` | geprüft | – |  |
| A-45 | Zielfortschritt | `domain/testGoal.ts:38` | geprüft | – |  |
| A-46 | vertauschte Zielrichtung | `domain/testGoal.ts:79` | geprüft | – |  |
| A-47 | Vertrauen und Güte abgeleiteter Kennzahlen | `domain/metricContract.ts:92` | geprüft | – |  |
| A-48 | Auswahl der führenden Achsengrundlage (eigene Disziplin, veröffentlicht vor Modell) | `lib/scoring.ts:255` | geprüft | – |  |
| A-50 | Stationsauswertung: Median, Quartile, Bestes | `domain/groupStats.ts:39` | geprüft | – |  |
| A-51 | Rang, Anteil am Besten, Zeitspanne | `domain/groupCompare.ts:111` | geprüft | – |  |
| A-52 | Median/Min/Max je Achse, ungerade Zahl | `domain/groupCompare.ts:229` | geprüft | – |  |
| A-52b | Median je Achse, gerade Zahl | `domain/groupCompare.ts:244` | behoben (M-A02), Prüffall verlangt den richtigen Wert | – |  |
| A-53 | Gruppen-Heatmap: Anteil offen und Muster | `domain/groupHeatmap.ts:71` | geprüft | – |  |
| A-53b | Muster-Schwelle 50 % | `domain/groupHeatmap.ts:108` | behoben (M-A03), Prüffall verlangt den richtigen Wert | – |  |
| A-54 | Anforderungslücke (Hebel) | `domain/requirementGap.ts:82` | geprüft | – |  |
| A-54b | Evidenzstufe der Anforderung | `domain/requirementGap.ts:76` | geprüft | – |  |
| A-54c | Zahl hinter «aus N Messungen» bei der Anforderungslücke | `domain/requirementGap.ts:95` | behoben (M-A05), Prüffall verlangt den richtigen Wert | – |  |
| A-55 | Community-Perzentil zwischen Stützpunkten | `domain/communityCohort.ts:162` | geprüft | – |  |
| A-55b | Ausschlussgründe und Kohortenschlüssel | `domain/communityCohort.ts:85` | geprüft | – |  |
| A-56 | Wirksamkeitsnachweis: Zähler, Nenner, Median | `domain/coachProof.ts:136` | geprüft | – |  |
| A-57 | Rückmeldung an den Trainer: Deckel und Gruppierung | `domain/assignmentReport.ts:38` | geprüft | – |  |
| A-60 | Perzentil aus Stützstellen | `data/references.ts:441` | geprüft | – |  |
| A-60b | Richtung je Kennzahl | `data/metricDirection.ts:30` | geprüft | – |  |
| A-61 | Perzentil aus Mittelwert und SD | `data/references.ts:283` | geprüft | – |  |
| A-62 | Abstand zu Median/Mittel/Bezugswert | `data/references.ts:375` | geprüft | – |  |
| A-63 | Rundung auf das Quellraster | `data/references.ts:424` | geprüft | – |  |
| A-64 | Band und Stufe daraus | `domain/referenceSelection.ts:45` | geprüft | – |  |
| A-65 | Stufe aus Perzentil und Kurzform | `domain/referenceSelection.ts:25` | geprüft | – |  |
| A-66 | Ausschlussregeln (Alter, Geschlecht, Disziplin, Methode) | `domain/referenceSelection.ts:351` | geprüft | – |  |
| A-67 | Auswahlreihenfolge der Referenzen | `domain/referenceSelection.ts:277` | geprüft | – |  |
| A-68 | Lückengründe, gesperrte Normen, Varianten | `domain/referenceSelection.ts:493` | geprüft | – |  |
| A-69 | Wert der nächsten Stufe | `domain/targetValue.ts:120` | geprüft | – |  |
| A-70 | Alter am Messdatum | `domain/age.ts:41` | geprüft | – |  |
| A-71 | Altersklasse | `domain/ageClass.ts:11` | geprüft | – |  |
| A-72 | Kennzahlen beim Messalter (IFT, Beep) | `domain/measurementAge.ts:36` | geprüft | `vo2max_ift_ml_kg_min` |  |
| A-73 | Höchstalter einer Messung | `domain/testMaxAge.ts:41` | geprüft | – |  |
| A-80 | Vergleichsliste: eigene Messungen (letzte, Ausgangswert, Schnitt, Bestleistung, Verlauf) | `domain/performanceAssessment.ts:211` | geprüft | – |  |
| A-80c | eigener Durchschnitt: ab welcher Messung | `domain/performanceAssessment.ts:211` | behoben (M-A06), Prüffall verlangt den richtigen Wert | – |  |
| A-80b | Vergleichsliste: Referenzgruppe, Sportart, Organisation | `domain/performanceAssessment.ts:229` | geprüft | – |  |
| A-81 | Urteil bei Gerätewechsel (stark gerätegebunden) | `domain/change.ts:393` | geprüft | – |  |
| A-81b | gerätekritische Tests: nur dasselbe Gerät | `domain/change.ts:316` | geprüft | – |  |
| A-81c | veröffentlichter Messfehler im Bericht | `domain/change.ts:194` | geprüft | – |  |
| A-82 | jüngstes vergleichbares Paar, Perzentil je Ergebnis | `domain/analytics.ts:304` | geprüft | – |  |
| B-01 | 1RM Epley | `lib/metrics/strength.ts:23` | geprüft | `one_rm_kg` |  |
| B-02a | 1RM Brzycki (ohne Aufrufer) | `lib/metrics/strength.ts:8` | geprüft | – |  |
| B-02b | 1RM Lombardi (ohne Aufrufer) | `lib/metrics/strength.ts:8` | geprüft | – |  |
| B-03 | Relativkraft (auch Bear Complex) | `lib/metrics/strength.ts:45` | geprüft | – |  |
| B-04 | Sinclair Männer | `lib/metrics/strength.ts:65` | geprüft | `sinclair_points` |  |
| B-05 | Sinclair Frauen | `lib/metrics/strength.ts:68` | offen: abweichend (M-B05) | `sinclair_points` |  |
| B-06 | Zusatzlast-Klimmzug: Gesamtlast 1RM und je kg | `data/testCatalogAdditions.ts:353` | geprüft | `one_rm_kg` |  |
| B-07 | Summen 3RM/5RM/10RM | `data/testCatalogProgram.ts:26` | geprüft | – |  |
| B-08a | Last je Körpergewicht (Carry) | `lib/metrics/derive.ts:69` | geprüft | – |  |
| B-08b | Griffkraft relativ und Seitenunterschied | `data/testCatalogSportSpecific.ts:117` | geprüft | – |  |
| B-10a | Sayers Spitzenleistung | `lib/metrics/index.ts:28` | geprüft | `peak_power_w` |  |
| B-10b | Sayers je kg | `lib/metrics/derive.ts:76` | geprüft | – |  |
| B-11 | Sayers beim Anlaufsprung | `lib/metrics/derive.ts:75` | behoben (M-B11), Prüffall verlangt den richtigen Wert | `peak_power_w` |  |
| B-12 | mittlere Sprunghöhe der Serie | `data/testCatalogAdditions.ts:232` | geprüft | – |  |
| B-13a | Sprunghöhe aus Flugzeit | `domain/fieldPhysiology.ts:203` | geprüft | – |  |
| B-13b | RSI Drop Jump | `domain/fieldPhysiology.ts:213` | geprüft | `rsi_m_s` |  |
| B-14 | Bosco-Leistung | `domain/fieldPhysiology.ts:235` | geprüft | `bosco_power_w_per_kg` |  |
| B-15 | Treppensprint Margaria-Kalamen | `domain/fieldPhysiology.ts:245` | geprüft | `stair_power_w` |  |
| B-16 | Kraft-Geschwindigkeits-Profil (F0, v0, Pmax) | `domain/fieldPhysiology.ts:268` | geprüft | `pmax_w_per_kg_fv` |  |
| B-17a | Videosprung: Höhe mit Messband aus Handmarken | `domain/jump.ts:1099` | geprüft | – |  |
| B-17b | Videosprung: Kontaktzeit und RSI mit Band | `domain/jump.ts:1099` | geprüft | `rsi_m_s` |  |
| B-17c | Zeitbasis des Clips (Bildrate) | `domain/jump.ts:283` | geprüft | – |  |
| B-17d | Speichern mit Rundung nach aussen | `domain/jump.ts:1274` | geprüft | – |  |
| B-17e | Seitendifferenz und Referenzabgleich | `domain/jump.ts:844` | geprüft | – |  |
| B-17f | Standweite aus Bildgeometrie | `domain/jump.ts:1048` | offen: Bildgeometrie/Skelett, gehört zur Bilderkennung. | – |  |
| B-18a | CMJ/SJ-Verhältnis | `domain/combinedMetrics.ts:79` | geprüft | `eccentric_utilization_ratio` |  |
| B-18b | Speed Reserve ASR/SRR | `domain/combinedMetrics.ts:58` | geprüft | `speed_reserve_ratio` |  |
| B-19 | VO2max Cooper | `lib/metrics/endurance.ts:20` | geprüft | `vo2max_ml_kg_min` |  |
| B-20 | VO2max Léger 20 m | `lib/metrics/endurance.ts:65` | geprüft | `vo2max_ml_kg_min` |  |
| B-21a | Rudern Tempo je 500 m | `lib/metrics/endurance.ts:74` | geprüft | – |  |
| B-21b | Rudern Watt und W/kg | `lib/metrics/endurance.ts:89` | geprüft | `avg_power_w` |  |
| B-22a | Laufpace s/km (auch 2 Meilen) | `lib/metrics/index.ts:57` | geprüft | – |  |
| B-22b | Sprintgeschwindigkeit | `lib/metrics/index.ts:46` | geprüft | – |  |
| B-23a | 30-min-Schwellenlauf Pace | `data/testCatalogSportSpecific.ts:444` | geprüft | – |  |
| B-23b | Brick-Pace | `data/testCatalogSportSpecific.ts:679` | geprüft | – |  |
| B-23c | Höhenmeter je Stunde und Steigung | `data/testCatalogDocument.ts:371` | geprüft | – |  |
| B-23d | Gefälle | `data/testCatalogDocument.ts:409` | geprüft | – |  |
| B-23e | Sekunden je Station | `data/testCatalogDocument.ts:333` | geprüft | – |  |
| B-23f | Herzfrequenzdrift | `lib/metrics/index.ts:178` | geprüft | – |  |
| B-23g | Effizienz Watt/Schlag und W/kg | `data/testCatalogDocument.ts:484` | geprüft | – |  |
| B-24a | Critical Swim Speed | `data/testCatalogExtended.ts:38` | geprüft | `css_pace_s_100m` |  |
| B-24b | Schwimm-Technikwert | `lib/metrics/index.ts:143` | geprüft | `swim_technique_score` |  |
| B-24c | Züge je 100 m | `data/testDeriveShared.ts:48` | geprüft | – |  |
| B-25 | CSS bei t400 < 2·t200 | `data/testCatalogExtended.ts:38` | behoben (M-B25), Prüffall verlangt den richtigen Wert | – |  |
| B-26a | FTP aus 20 min | `lib/metrics/index.ts:165` | geprüft | `ftp_watt` |  |
| B-26b | FTP je kg und Radschwellenwert | `lib/metrics/index.ts:120` | geprüft | `bike_threshold_score` |  |
| B-27 | W/kg bei Rampe, 5-s-Spitze, Wingate | `lib/metrics/derive.ts:62` | geprüft | – |  |
| B-28a | Critical Speed aus Läufen | `domain/fieldPhysiology.ts:80` | geprüft | `critical_speed_m_s` |  |
| B-28b | D′ | `domain/fieldPhysiology.ts:80` | geprüft | `d_prime_m` |  |
| B-28c | Standardfehler der Schätzung | `domain/fieldPhysiology.ts:80` | geprüft | `cs_see_m` |  |
| B-29 | 3-Minuten-All-out | `domain/fieldPhysiology.ts:109` | geprüft | `critical_speed_m_s`, `d_prime_m` |  |
| B-30a | MAS 5-min-Lauf | `domain/fieldPhysiology.ts:155` | geprüft | `mas_kmh` |  |
| B-30b | VO2max aus 30-15 IFT | `domain/fieldPhysiology.ts:172` | geprüft | `vo2max_ift_ml_kg_min` |  |
| B-31a | Ruffier-Index | `domain/fieldPhysiology.ts:309` | geprüft | `ruffier_index` |  |
| B-31b | Dickson-Index | `domain/fieldPhysiology.ts:309` | geprüft | `dickson_index` |  |
| B-31c | Pulsabfall 60 s | `data/testCatalogProgram.ts:144` | geprüft | – |  |
| B-32 | HYROX-Summen und Laufabfall | `data/testCatalogRaceSim.ts:43` | geprüft | – |  |
| B-33 | Leistung bei 4 mmol/l (ohne Aufrufer) | `lib/metrics/endurance.ts:118` | geprüft | `lactate_threshold_4mmol` |  |
| B-34a | Trainingszonen aus Schwellenpuls (ohne Aufrufer) | `lib/metrics/endurance.ts:155` | geprüft | – |  |
| B-34b | CS-Intensitätsbereiche | `domain/fieldPhysiology.ts:135` | geprüft | `cs_intensity_domains` |  |
| B-34c | Zeit aus CS und D′ | `domain/fieldPhysiology.ts:146` | geprüft | – |  |
| B-35 | Sportmodul: CS ohne Zeitfenster | `domain/sportModule.ts:117` | behoben (M-B35), Prüffall verlangt den richtigen Wert | `critical_speed_m_s` |  |
| B-36 | Sportmodul: Gerade durch zwei Läufe | `domain/sportModule.ts:117` | geprüft | `critical_speed_m_s` |  |
| B-37 | SJFT- und SWFT-Index | `lib/metrics/index.ts:76` | geprüft | `sjft_index`, `swft_index` |  |
| B-38a | Ermüdungsindex Schlag-/Tritttest 60 s | `data/testDeriveShared.ts:22` | geprüft | `fatigue_index_percent` |  |
| B-38b | Ermüdungsindex und Rate bei langen Wiederholungstests | `data/testDeriveShared.ts:31` | geprüft | `fatigue_index_percent` |  |
| B-39 | erste 30 s grösser als Gesamtzahl | `data/testDeriveShared.ts:31` | behoben (M-B39), Prüffall verlangt den richtigen Wert | `fatigue_index_percent` |  |
| B-40a | Ermüdungsindex Wingate | `lib/metrics/index.ts:95` | geprüft | `fatigue_index_percent` |  |
| B-40b | Ermüdungsindex 30-s-Rudern | `data/testCatalogLibrary.ts:613` | geprüft | `fatigue_index_percent` |  |
| B-40c | Ermüdungsindex Radsprint-Wiederholungen | `data/testCatalogDocument.ts:521` | geprüft | `fatigue_index_percent` |  |
| B-41 | 4×30-s-Zirkel: Summe, Index | `data/testCatalogDocument.ts:175` | geprüft | `fatigue_index_percent` |  |
| B-42 | Sprintwiederholungen: Mittel und Abfall | `data/testCatalogLibrary.ts:675` | geprüft | – |  |
| B-43a | Cindy gesamt und je Minute | `data/testCatalog.ts:341` | geprüft | – |  |
| B-43b | Grappling-Zirkel | `data/testCatalogDocument.ts:145` | geprüft | – |  |
| B-43c | Assault Bike cal/min | `data/testCatalog.ts:373` | geprüft | – |  |
| B-43d | Seilspringen/min | `data/testCatalogDocument.ts:244` | geprüft | – |  |
| B-43e | Seilklettern Höhenmeter | `data/testCatalogDocument.ts:212` | geprüft | – |  |
| B-43f | Kampfrunden Summe und Abfall | `data/testCatalogRaceSim.ts:87` | geprüft | – |  |
| B-44a | beidseitig: schwächere Seite und Asymmetrie (Pistol, Brücke, Copenhagen) | `data/testCatalogFieldV2.ts:63` | geprüft | – |  |
| B-44b | Seitstütz und Adduktorenkraft | `data/testCatalogLibrary.ts:98` | geprüft | – |  |
| B-44c | Einbeinsprung LSI | `data/testCatalogLibrary.ts:565` | geprüft | – |  |
| B-45 | Griffwert | `domain/sportScores.ts:88` | geprüft | `grip_score` |  |
| B-46 | Kampfausdauerwert | `domain/sportScores.ts:117` | geprüft | `fight_endurance_score` |  |
| B-47 | Laufökonomie-Näherung | `domain/sportScores.ts:152` | geprüft | `run_economy_score` |  |
| B-48a | Schlagzähler: Schwelle (ungerade Zahl) | `domain/punchCounter.ts:40` | geprüft | – |  |
| B-48b | Schlagzähler: Zählen der Anschläge | `domain/punchCounter.ts:28` | geprüft | – |  |
| B-49 | Schwelle bei gerader Zahl Probeschläge | `domain/punchCounter.ts:40` | behoben (M-B49), Prüffall verlangt den richtigen Wert | – |  |
| B-50a | Körperfettmasse, fettfreie Masse, BMI | `domain/bodyComposition.ts:27` | geprüft | – |  |
| B-50b | Veränderung zwischen zwei Terminen | `domain/bodyComposition.ts:73` | geprüft | – |  |
| B-51 | Hantelbeladung | `domain/plates.ts:33` | geprüft | – |  |
| B-52 | Referenzwiederholungen: Ausreisser | `domain/referenceReps.ts:89` | geprüft | – |  |
| B-53 | Vergleich gegen Referenz (Umfang, Tempo) | `domain/referenceReps.ts:231` | geprüft | – |  |
| B-53b | Referenz aufbauen (Mittel und Unsicherheit) | `domain/referenceReps.ts:135` | offen: Braucht Kamera-Rohdaten/Features; nur vorhandene tests/referenceReps.spec.ts. | – |  |
| B-54a | Versuche: bester/schlechtester/Mittel/Median | `domain/assessment.ts:119` | geprüft | – |  |
| B-56 | Zeitformat h:mm:ss | `lib/format.ts:23` | geprüft | – |  |
| B-57a | Messwertformat: Sekunden und Differenzen | `lib/format.ts:145` | geprüft | – |  |
| B-57b | Einheitenumrechnung lb/in/mi/km und m→cm | `lib/format.ts:4` | geprüft | – |  |
| B-57c | Differenzanzeige | `lib/resultView.ts:84` | geprüft | – |  |
| B-57d | Zahl lesen (Komma/Punkt) | `lib/format.ts:83` | geprüft | – |  |
| B-58 | auf null gerundete negative Zeit | `lib/format.ts:145` | offen: abweichend (M-B58) | – |  |
| C-01 | Einheitenlast, 7/28/90-Tage-Last, Wochensummen | `domain/diary.ts:31; load.ts:69` | geprüft | – |  |
| C-02 | Veränderung zur Vorwoche % | `domain/load.ts:47` | geprüft | – |  |
| C-03 | Typische Woche und Lastsprung >30 % | `domain/load.ts:153` | behoben (M-C01), Prüffall verlangt den richtigen Wert | `load_spike` |  |
| C-04 | Monotonie und Strain | `domain/load.ts:51` | geprüft | `load_monotony` |  |
| C-05 | Akut/chronisch im Tagebuch | `domain/diary.ts:147` | behoben (M-C02), Prüffall verlangt den richtigen Wert | `acute_chronic_ratio` |  |
| C-06 | Wochengrenzen, Sommerzeit, Ortstag | `domain/diary.ts:80` | geprüft | – |  |
| C-07 | Bereitschaftswert und Einstufung | `domain/readiness.ts:40` | geprüft | – |  |
| C-08 | Schlafdauer lesen/schreiben | `domain/readiness.ts:77` | geprüft | – |  |
| C-09 | Median, MAD×1,4826, z gegen Grundlinie | `domain/readinessContext.ts:120/224` | geprüft | `readiness_band` |  |
| C-10 | Wochenlast/HRV-Vergleich, Tage ausserhalb, Beobachtungstag | `domain/readinessContext.ts:147/224` | behoben (M-C03), Prüffall verlangt den richtigen Wert | – |  |
| C-11 | Check-in: jüngste 3 gegen 28 Tage | `domain/checkin.ts:76` | behoben (M-C04), Prüffall verlangt den richtigen Wert | – |  |
| C-12 | Team-Check-in, Wochenbeginn | `domain/checkin.ts:126` | geprüft | – |  |
| C-13 | Bluetooth-Herzfrequenzpaket | `domain/hrv.ts:70; liveHr.ts` | geprüft | – |  |
| C-14 | RMSSD, Analysefenster, gültige Schläge | `domain/hrv.ts:128/136` | behoben (M-C06), Prüffall verlangt den richtigen Wert | `hrv_rmssd_ms` |  |
| C-14b | Mittelpuls (Ruhepuls) der HRV-Messung | `domain/hrv.ts:128/136` | offen: abweichend (M-C07) | – |  |
| C-15 | Artefaktregel und Ablehnungsgrenzen | `domain/hrv.ts:114/136` | behoben (M-C05), Prüffall verlangt den richtigen Wert | `hrv_artifact_rule` |  |
| C-16 | Live-Puls Zielzone, Zusammenfassung | `domain/liveHr.ts:30` | geprüft | – |  |
| C-17 | Zyklusstabilität | `domain/cycleStability.ts:75` | geprüft | – |  |
| C-18 | Durability: Erhalt je Testart | `domain/durability.ts:118` | geprüft | `durability_retention_pct` |  |
| C-19 | Durability-Urteil | `domain/durability.ts:188` | geprüft | `durability_retention_pct` |  |
| C-20 | Distanz auf der Kugel | `domain/runTrack.ts:34` | geprüft | – |  |
| C-21 | Punktannahme, Splits, Pausen, Runden | `domain/runTrack.ts:105` | geprüft | – |  |
| C-22 | Tempo je km und Anzeige | `domain/runTrack.ts:151` | geprüft | – |  |
| C-23 | Riegel mit Gruppenexponenten | `domain/riegel.ts:23` | geprüft | `run_race_riegel` |  |
| C-24 | VDOT, Zeit zum VDOT, Tempo zum VO2-Anteil | `domain/runMetrics.ts:61` | geprüft | `run_vdot` |  |
| C-25 | Aktueller VDOT, Prognose, Spanne, lockeres Tempo | `domain/runMetrics.ts:142` | behoben (M-C14), Prüffall verlangt den richtigen Wert | `run_vdot` |  |
| C-26 | Maximalpuls, Schwellenpuls, Zonen | `domain/runMetrics.ts:183` | geprüft | `run_threshold_hr` |  |
| C-27 | Trainingslast Lauf | `domain/runMetrics.ts:213` | geprüft | `run_load` |  |
| C-28 | Fitness/Ermüdung/Form, Rampe, akut/chronisch, Monotonie | `domain/runMetrics.ts:233` | geprüft | `run_form_banister`, `load_monotony`, `acute_chronic_ratio` |  |
| C-29 | Taper-Projektion | `domain/runMetrics.ts:298` | geprüft | `run_taper_projection` |  |
| C-30 | Wochenumfang, Sprung, Wochenziel, Serien | `domain/runMetrics.ts:325` | geprüft | `run_volume_jump` |  |
| C-31 | Tempo bei gleichem Puls | `domain/runMetrics.ts:420` | geprüft | `run_pace_same_hr` |  |
| C-32 | Intensität, Startzeiten, Summen, Schuhe, Bestzeiten | `domain/runMetrics.ts:492` | behoben (M-C09), Prüffall verlangt den richtigen Wert | `run_intensity_rules` |  |
| C-33 | Befund-Schwellen und Kennzahlen | `domain/runFinding.ts:111` | behoben (M-C08), Prüffall verlangt den richtigen Wert | – |  |
| C-34 | Zieleingaben, Tempo aus Test, Abschnittszeit | `domain/targetPace.ts:147` | geprüft | – |  |
| C-35 | HYROX-Aufschlüsselung, Kampfrunden-Abfall | `domain/raceSim.ts:85/146` | geprüft | `race_station_change` |  |
| C-36 | Wetterfenster, Windumrechnung, Antwort | `domain/raceWeather.ts:89` | geprüft | – |  |
| C-37 | Schnell-Timer | `domain/quickTimer.ts:29` | geprüft | – |  |
| C-38 | Reaktionszeit-Auswertung, Bildrate | `domain/reactionTime.ts:89` | geprüft | – |  |
| C-39 | Tagesbedarf je Disziplin | `domain/fuel.ts:36` | geprüft | `fuel_sport_carbs_g_per_kg` |  |
| C-40 | Belastungsstufe und Tagesbedarf | `domain/fueling.ts:85` | geprüft | `fuel_carbs_g_per_kg`, `fuel_load_level` |  |
| C-41 | g/h, Schweissrate, Masseverlust | `domain/fueling.ts:140` | behoben (M-C10), Prüffall verlangt den richtigen Wert | `intra_carbs_g_per_h`, `sweat_rate_l_per_h` |  |
| C-42 | Kohlenhydrat-Spanne während der Einheit | `domain/fueling.ts:116` | behoben (M-C11), Prüffall verlangt den richtigen Wert | `intra_carbs_g_per_h` |  |
| C-43 | Plan vor/während/nach | `domain/fuelPlan.ts:74` | geprüft | – |  |
| C-44 | Schweiss-, Verträglichkeits-, Befindensprofil | `domain/fuelPlan.ts:130` | geprüft | `sweat_rate_l_per_h` |  |
| C-45 | Turniertag | `domain/fuelPlan.ts:205` | geprüft | – |  |
| C-46 | Protokoll 28 Tage, Gewichtsrate | `domain/fueling.ts:157/177` | geprüft | – |  |
| C-47 | Energie und Makros | `domain/nutrition.ts:59` | geprüft | – |  |
| C-48 | Grund-/Gesamtumsatz | `domain/nutrition.ts:90` | geprüft | – |  |
| C-49 | Beobachteter Verbrauch | `domain/nutrition.ts:110` | geprüft | – |  |
| C-50 | e1RM und Volumen | `domain/training.ts:57` | geprüft | `one_rm_kg` |  |
| C-51 | Bestwerte, Verlauf, Sätze je Muskel | `domain/training.ts:129` | geprüft | – |  |
| C-52 | Blockvergleich | `domain/training.ts:190` | geprüft | `e1rm_block_compare` |  |
| C-53 | Sitzungszusammenfassung | `domain/workoutSummary.ts:79` | geprüft | – |  |
| C-54 | Trainingslog aus Sätzen | `domain/setLog.ts:90` | behoben (M-C12), Prüffall verlangt den richtigen Wert | – |  |
| C-55 | WOD-Ergebnis | `domain/workoutResult.ts:63` | geprüft | – |  |
| C-56 | Steigerungsvorschlag und Sperren | `domain/progression.ts:38` | geprüft | – |  |
| C-57 | Rückmeldungen auswerten | `domain/adaptation.ts:40` | geprüft | – |  |
| C-58 | Anpassung Bibliothekseinheit | `domain/adaptation.ts:85` | geprüft | – |  |
| C-59 | Anpassung eigene Einheit, Kappung | `domain/ownAdaptation.ts:108/149` | behoben (M-C13), Prüffall verlangt den richtigen Wert | – |  |
| C-60 | Wochenrückblick | `domain/weekReview.ts:32` | geprüft | – |  |
| C-61 | Jahresrückblick | `domain/yearReview.ts:68` | geprüft | – |  |
| C-62 | Blockwoche, Erledigt je Woche | `domain/trainingBlock.ts:367` | geprüft | – |  |
| C-63 | Wochenleiste | `domain/weekStrip.ts:43` | geprüft | – |  |
| C-64 | Schwerpunkte | `domain/trainingFocus.ts:40` | geprüft | – |  |
| C-65 | Wiederholungstempo | `domain/repTempo.ts:190` | geprüft | – |  |
| C-66 | Entzerrung, Geschwindigkeitsfehler, Lastvergleich | `domain/barPath.ts:1332` | geprüft | – |  |
| C-67 | Hantelbahn: Weg, Geschwindigkeit, seitlich, Verlust | `domain/barPath.ts:1494` | geprüft | – |  |
| C-68 | Gang: Winkel aus Punkten | `domain/gaitKinematics.ts:64` | geprüft | – |  |
| C-69 | Gang: periodischer Umfang | `domain/gaitKinematics.ts:179` | geprüft | – |  |
| C-70 | Gang: Schrittzeiten, Asymmetrie, Streuung | `domain/gaitKinematics.ts:442` | geprüft | – |  |
| C-71 | Gang: Bänder und Vergleiche | `domain/gaitProfile.ts:190` | geprüft | – |  |
| C-72 | Bildverfolgung Hantelscheibe (Kandidaten, Spur, Phasen, Massstab) | `domain/barPath.ts` | offen: Bilderkennung: ohne Referenzvideo keine unabhängige Sollgrösse | – |  |
| C-73 | Gang: Bild-/Posenerkennung, Kontakterkennung, Filter | `domain/gaitKinematics.ts, gaitProfile.ts` | offen: Bilderkennung bzw. Signalverarbeitung: braucht Referenzaufnahmen mit Goldstandard | – |  |
| C-74 | Gang: Flugzeit, Schrittlänge, Kontaktzeit-/Aufsatzwinkelband, Perspektiv- und Bildratengrenzen | `domain/gaitProfile.ts:190; domain/gait.ts:983` | geprüft | – |  |
| C-75 | Hantelbahn: Verlustzeile, schnellste Wiederholung, Lastsatz, gespeicherte Werte, Freigabe, Übungseignung | `domain/barPath.ts:1669` | geprüft | – |  |
| C-76 | Hinweisregeln an ihren Grenzen (Versorgung, Magen, Gewichtsrate, Durability, Wettkampfsimulation, Lastsprung,… | `domain/insightEngine.ts; fueling.ts; durability.ts:255; raceSim.ts` | geprüft | – |  |
| C-77 | Bester Fortschritt, überfällige Tests, Wochenbericht (Zahlen, Empfängerfilter), Schwerpunkt-Ergebnis | `domain/weekReview.ts:32; weeklyReport.ts; trainingFocus.ts` | geprüft | – |  |
| C-78 | Reaktionstest: Reizplan und Gerätevergleich | `domain/reactionTime.ts` | offen: Zufallsplan und Textvergleich, keine Sollgleichung | – |  |
| C-74b | Gang: Streuungsanteil im Band von Kontaktzeit und Aufsatzwinkel | `domain/gait.ts:1016` | behoben (M-C15), Prüffall verlangt den richtigen Wert | – |  |
| D-01 | Abstand zweier GPS-Punkte | `domain/activityFiles.ts:406` | geprüft | – |  |
| D-02 | GPX: Distanz, Dauer, Puls, Schrittfrequenz, Tag/Stunde | `domain/activityFiles.ts:417` | geprüft | – |  |
| D-03 | GPX: mehrere Abschnitte (trkseg) | `domain/activityFiles.ts:452` | behoben (M-D01), Prüffall verlangt den richtigen Wert | – |  |
| D-04 | TCX: Rundensummen und zeitgewichteter Puls | `domain/activityFiles.ts:509` | geprüft | – |  |
| D-05 | FIT: Session-Felder, Skalierung, CRC | `domain/activityFiles.ts:189` | geprüft | – |  |
| D-06 | Zeitgrenzen und Sammelbericht | `domain/activityFiles.ts:610` | geprüft | – |  |
| D-07 | CSV: Zahlen, Dauern, Zeitangaben | `domain/activityImport.ts:99` | geprüft | – |  |
| D-08 | CSV: Dezimalzeichen im Laufimport | `domain/activityImport.ts:84` | geprüft | – |  |
| D-09 | Ortszeit ↔ UTC mit Sommerzeit | `domain/activityImport.ts:154` | geprüft | – |  |
| D-10 | CSV-Abgleich: Distanzeinheit, Kadenz, Pulsgrenzen, Dubletten | `domain/activityImport.ts:212` | geprüft | – |  |
| D-11 | Strong/Hevy: lb→kg, Meilen, Zählung | `domain/workoutImport.ts:154` | geprüft | – |  |
| D-12 | RPE → RIR, ganze Stufen | `domain/workoutImport.ts:204` | geprüft | – |  |
| D-13 | RPE 9,5 → RIR | `domain/workoutImport.ts:204` | behoben (M-D03), Prüffall verlangt den richtigen Wert | – |  |
| D-14 | Intervalluhr: Phasen, Gesamtzeit, Zustand | `domain/workoutClock.ts:117` | geprüft | – |  |
| D-15 | Uhranzeige und Signale | `domain/workoutClock.ts:168` | geprüft | – |  |
| D-16 | Laufende Einheit: Dauer, Pausen, vergessen | `domain/activeWorkout.ts:130` | geprüft | – |  |
| D-17 | Freie Einheit: Sätze, Wiederholungen, Pause | `domain/freeSession.ts:29` | geprüft | – |  |
| D-18 | Cockpit-Signale 7 gegen 28 Tage, Datenlücken | `domain/cockpit.ts:100` | geprüft | – |  |
| D-19 | Übersicht, Wirkungsbericht, Entscheidungsfenster | `domain/cockpit.ts:208` | geprüft | – |  |
| D-20 | Montagsbericht: Countdown, nächste Messung, leer | `domain/mondayBrief.ts:31` | geprüft | – |  |
| D-21 | Wochenziel: vier Fenster und Abweichung | `domain/weeklyPlan.ts:35` | geprüft | – |  |
| D-22 | Verfügbarkeit und Neuzugänge | `domain/availability.ts:73` | geprüft | – |  |
| D-23 | Abdeckung, Dimensionszeilen, Veränderungen, Stufen | `domain/performanceView.ts:61` | geprüft | – |  |
| D-24 | Tempo je 100 m/km und Perzentil «von 100» | `domain/meaning.ts:89` | geprüft | – |  |
| D-25 | Begrenzer, Stärken, nächster Termin, Empfehlungen | `domain/insights.ts:88` | geprüft | – |  |
| D-26 | Fälligkeit, Überfälligkeit, Intervallvorschlag | `domain/reminders.ts:39` | geprüft | – |  |
| D-27 | Mengenangaben, Dosisgrenzen, Entlastungswoche, Montag | `domain/library.ts:40` | geprüft | – |  |
| D-28 | Vorbelegte Wiederholungen bei «AMRAP−2» | `domain/library.ts:530` | behoben (M-D04), Prüffall verlangt den richtigen Wert | – |  |
| D-29 | Ersatzübungen und Passung | `domain/library.ts:464` | geprüft | – |  |
| D-30 | Planvorlagen: Fassungen und Grenzen | `domain/planLibrary.ts:24` | geprüft | – |  |
| D-31 | Muskelstufen | `domain/muscleMap.ts:13` | geprüft | – |  |
| D-32 | Kiosk: bester gültiger Versuch je Test | `domain/kiosk.ts:66` | geprüft | – |  |
| D-33 | Open Food Facts: kcal, mg, Abrufrate | `lib/openFoodFacts.ts:104` | geprüft | – |  |
| D-34 | Jahreskarte: Balken und Radar | `lib/performanceCard.ts:88` | geprüft | – |  |
| D-35 | Zeitzonen und VTIMEZONE | `lib/export/timeZone.ts:62` | geprüft | – |  |
| D-36 | Kalenderdatei | `lib/export/ics.ts:161` | geprüft | – |  |
| D-37 | Winkel in Ebene und Raum | `domain/skeleton/geometry.ts:72` | geprüft | – |  |
| D-38 | Quantil, MAD, Mittel, RMS | `domain/skeleton/stats.ts:7` | geprüft | – |  |
| D-39 | Lokales Polynom, Lücken, Ausreisser | `domain/smoothing.ts:94` | geprüft | – |  |
| D-40 | Rauschen, Savitzky–Golay, Maximumschwelle, Blickwinkel | `domain/biomech/measure.ts:119` | geprüft | – |  |
| D-41 | Scheitelwert einer Kurve | `domain/biomech/measure.ts:177` | geprüft | – |  |
| D-42 | Einmessung aus künstlichen Punkten | `domain/biomech/calibration.ts:122` | geprüft | – |  |
| D-43 | Frontalansicht: Frequenz, Beckenbewegung | `domain/gaitFrontal.ts:61` | geprüft | – |  |
| D-44 | Kameraansicht und Beinfrequenz | `domain/gaitView.ts:65` | geprüft | – |  |
| D-45 | Satz verdichten: Mittel, SD, VK, Spannweite | `domain/motionRecord.ts:256` | geprüft | – |  |
| D-46 | Band «Wert ± x» im Bewegungsverlauf | `domain/motionRecord.ts:464` | behoben (M-D05), Prüffall verlangt den richtigen Wert | – |  |
| D-47 | Änderung des Bewegungsumfangs im Satz | `domain/motionRecord.ts:275` | behoben (M-D06), Prüffall verlangt den richtigen Wert | – |  |
| D-48 | Seitenunterschied: Differenz | `domain/motionRecord.ts:237` | geprüft | – |  |
| D-49 | Seitenunterschied: Band bei n = 2 | `domain/motionRecord.ts:241` | behoben (M-D07), Prüffall verlangt den richtigen Wert | – |  |
| D-50 | Verlauf und Phasenvergleich gegen eigene Streuung | `domain/motionRecord.ts:579` | geprüft | – |  |
| D-51 | Speichergrenzen und Zählungen | `domain/motionRecord.ts:366` | geprüft | – |  |
| D-52 | Hantelbahn-/Gangwerte beim Speichern | `domain/motionRecord.ts:775` | geprüft | – |  |
| D-73 | Montagsbericht: Formstand und Befund; athleteToday; Bedeutungszeilen ausser Perzentil | `domain/mondayBrief.ts` | offen: Setzen auf Kennzahlen anderer Teile auf; hier nicht nachgerechnet. | – |  |
| D-86 | Eingabe Minuten:Sekunden | `components/ui/DurationField.tsx` | offen: Umrechnung steckt in der Komponente (push), nicht als reine Funktion erreichbar. | – |  |
| D-87 | library.ts: materializePlan, auditPlan, Übungsfilter, Satzfelder | `domain/library.ts` | offen: Zuordnung/Filter, in diesem Durchgang nicht nachgerechnet. | – |  |
| D-53 | Wiederholungszählung | `domain/repCounter.ts` | offen: Erkennung aus Bildern: ohne Referenzaufnahmen mit bekanntem Ergebnis gibt es keinen unabhängigen Sollwert | – |  |
| D-54 | Gangsignale (Ereigniserkennung) | `domain/gaitSignals.ts` | offen: Erkennung aus Bildern: ohne Referenzaufnahmen mit bekanntem Ergebnis gibt es keinen unabhängigen Sollwert | – |  |
| D-55 | Bewegungsmodelle | `domain/motionModels/` | offen: Erkennung aus Bildern: ohne Referenzaufnahmen mit bekanntem Ergebnis gibt es keinen unabhängigen Sollwert | – |  |
| D-61 | Ausführungshinweise | `domain/feedback/` | offen: Erkennung aus Bildern: ohne Referenzaufnahmen mit bekanntem Ergebnis gibt es keinen unabhängigen Sollwert | – |  |
| D-74 | Merkmale der Biomechanik | `domain/biomech/compute.ts` | offen: Erkennung aus Bildern: ohne Referenzaufnahmen mit bekanntem Ergebnis gibt es keinen unabhängigen Sollwert | – |  |
| D-75 | Kamera, Bildqualität, Verzögerung | `lib/camera/` | offen: Erkennung aus Bildern: ohne Referenzaufnahmen mit bekanntem Ergebnis gibt es keinen unabhängigen Sollwert | – |  |
| E-01 | Last des Reduktionssatzes | `domain/setFormats.ts:44` | geprüft | – |  |
| E-02 | Satzformen: Wiederholungen, Pausen, Anteile | `data/setFormats.ts:23` | geprüft | – |  |
| E-03 | Satzform anwenden | `domain/setFormats.ts:68` | geprüft | – |  |
| E-04 | Satzform lösen und Last weitergeben | `domain/setFormats.ts:113` | geprüft | – |  |
| E-05 | Summe «x von y Wiederholungen» | `domain/setFormats.ts:131` | geprüft | – |  |
| E-06 | Supersatz: Reihenfolge und Pause (zusammenstehende Gruppen) | `domain/superset.ts:73` | geprüft | – |  |
| E-07 | Supersatz verbinden und lösen | `domain/superset.ts:38` | geprüft | – |  |
| E-08 | Verbinden nach oben bei bestehendem Paar | `domain/superset.ts:54` | behoben (M-E01), Prüffall verlangt den richtigen Wert | – |  |
| E-09 | Freies Training: Paare und Entfernen | `domain/freeSession.ts:32` | geprüft | – |  |
| E-10 | Kampfrunde: Seite, Aktionen, Masse, Notiz | `domain/fightLog.ts:59` | geprüft | – |  |
| E-11 | Freigabestand je Aufgabe | `domain/returnToTraining.ts:59` | geprüft | – |  |
| E-12 | Reaktion eintragen | `domain/returnToTraining.ts:71` | geprüft | – |  |
| E-13 | Uhr mit Blöcken, Blockpause, Auslaufen | `domain/workoutClock.ts:155` | geprüft | – |  |
| E-14 | Grenzen der neuen Felder, Stufen lesen | `domain/workoutClock.ts:128` | geprüft | – |  |
| E-15 | Angetippte Schritte und Abschluss-Wiederholungen | `domain/workoutClock.ts:196` | geprüft | – |  |
| E-16 | Geschaffte Runden, offene Minuten, Strecke | `domain/clockResult.ts:29` | geprüft | – |  |
| E-17 | Uhrformate: Zahlen und Gesamtzeit | `data/clockFormats.ts:39` | geprüft | – |  |
| E-18 | Beweglichkeit: Einteilung und Hinweise | `data/mobility.ts:46` | geprüft | – |  |
| E-19 | Athlet der Einheit, Plan-Notiz, Fehlzuordnung | `domain/activeWorkout.ts:226` | geprüft | – |  |
| E-20 | Nachholen nach Blockende; neuer Block | `domain/trainingBlock.ts:245` | geprüft | – |  |
| E-21 | Widerruf-Listen, Testtag-Grenze, Satzfelder | `domain/healthLists.ts:17` | geprüft | – |  |
| E-22 | Supersatz nach Lösen der mittleren Übung | `domain/superset.ts:74` | behoben (M-E02), Prüffall verlangt den richtigen Wert | – |  |
| E-23 | Uhr: trainierte Zeit, Tagebuchminuten, Zeit-Notiz «auf Zeit» | `features/workout/ClockScreen.tsx:110` | offen: Steckt in der Komponente, nicht als reine Funktion erreichbar. | – |  |
| E-24 | Vergessene Einheit bei Trainer mit mehreren Athleten | `features/workout/saveForgotten.ts:17` | offen: Braucht Speicher und Sprachdaten; nur gelesen. | – |  |

## C. Kennzahlen im Testkatalog ohne Registereintrag

Hilfsliste für den Abgleich, keine vierte Zählung der Formeln: 74 Haupt- und abgeleitete Kennzahlen des Katalogs, die das Register nicht führt.

| Schlüssel | Tests | Externer Schlüssel |
|---|---|---|
| `asymmetryPercent` | `side_plank_endurance`, `eccentric_adductor_strength`, `isometric_adduction_single_leg`, `pistol_squat_test`, `copenhagen_adductor_hold`, `single_leg_hamstring_bridge` | |
| `avg_jump_height_cm` | `repeated_jump_15s` | |
| `avg_pace_s_per_500m` | `row_2000m`, `row_1000m`, `ski_erg_1000m`, `row_500m` | |
| `avg_pace_s_per_km` | `run_1_5_mile`, `run_5k`, `run_10k`, `threshold_run_30min`, `brick_bike_run`, `hr_drift_test`, `run_2_mile` | |
| `avg_velocity_m_s` | `sprint_10m`, `sprint_20m`, `sprint_30m`, `sprint_40yd`, `flying_sprint_20m` | |
| `avgPowerW` | `wingate_30s` | |
| `calories` | `assault_bike_10min_cal` | |
| `calories_per_minute` | `assault_bike_10min_cal` | |
| `climb_meters_total` | `rope_climb` | |
| `criticalPowerW` | `critical_power_test` | |
| `css_speed_m_s` | `swim_css_test` | |
| `distanceM` | `cooper_12min`, `standing_broad_jump`, `threshold_run_30min`, `five_bound_test`, `seated_med_ball_throw` | |
| `durationSeconds` | `row_2000m`, `illinois_agility`, `sprint_10m`, `sprint_20m`, `sprint_30m`, `sprint_40yd`, `shuttle_5_10_5`, `t_test_agility`, `run_1_5_mile`, `run_5k`, `fran`, `grace`, `murph`, `grip_hang_time`, `plank_hold`, `farmers_carry`, `sled_push`, `sled_drag`, `stair_climb`, `loaded_march`, `wall_balls_75`, `burpee_broad_jump_80m`, `row_1000m`, `run_10k`, `swim_100m`, `swim_400m`, `brick_bike_run`, `ski_erg_1000m`, `crawl_30m`, `obstacle_course_sim`, `uphill_run_test`, `downhill_run_test`, `swim_100m_backstroke`, `swim_100m_breaststroke`, `swim_100m_butterfly`, `gi_grip_hang`, `sprint_drag_carry`, `run_2_mile`, `judogi_chin_up_hold`, `mcgill_flexor_endurance`, `side_plank_endurance`, `trunk_extension_endurance`, `reactive_agility_test`, `ksat_karate`, `fencing_endurance_test`, `shuttle_5x5m`, `lunge_time`, `pencak_silat_agility`, `marathon_finish_time`, `swim_50m`, `triathlon_sprint_time`, `triathlon_olympic_time`, `row_500m`, `run_1000m`, `hyrox_half_sim`, `gpp_circuit`, `bronco_shuttle_1200m`, `flying_sprint_20m`, `wall_sit_hold`, `copenhagen_adductor_hold`, `sandbag_lunges_100m`, `casualty_drag_20m`, `shuttle_4x10m` | |
| `efficiency_w_per_bpm` | `submax_efficiency_bike` | |
| `f0_n_per_kg` | `fv_profile_jump` | |
| `ftp_watt_per_kg` | `ftp_20min` | |
| `grade_percent` | `uphill_run_test`, `downhill_run_test` | |
| `grip_asymmetry_percent` | `grip_strength` | |
| `grip_mean_kg` | `grip_strength` | |
| `grip_relative` | `grip_strength` | |
| `gripKg` | `grip_strength` | |
| `hopDistanceCm` | `single_leg_hop` | |
| `hr_drift_percent` | `hr_drift_test` | |
| `hrDropBpm` | `hr_recovery_60s` | |
| `jumpHeightCm` | `countermovement_jump`, `squat_jump`, `vertical_jump_reach`, `approach_vertical_jump` | |
| `level` | `beep_test_20m` | |
| `limbSymmetryIndex` | `single_leg_hop` | |
| `load_relative` | `farmers_carry`, `sled_push`, `sled_drag`, `stair_climb`, `loaded_march`, `sandbag_lunges_100m`, `casualty_drag_20m` | |
| `load3RmKg` | `deadlift_3rm_aft` | |
| `loadKg` | `bear_complex` | |
| `meanJumpHeightCm` | `multiple_jump_test` | |
| `meanSprintTimeS` | `repeated_sprint_ability` | |
| `peak_power_w_per_kg` | `countermovement_jump`, `squat_jump`, `vertical_jump_reach` | |
| `peakForceN` | `peak_punch_force`, `tethered_swim_30s`, `whole_body_isometric_force`, `eccentric_adductor_strength`, `isometric_adduction_single_leg`, `isometric_mid_thigh_pull` | |
| `peakPowerW` | `ramp_test_bike`, `peak_power_5s`, `repeated_sprint_bike`, `row_30s_power` | |
| `peakTorqueNm` | `trunk_peak_torque` | |
| `pmaxW` | `fv_profile_ergometer` | |
| `pmaxWkg` | `force_velocity_jump_profile` | |
| `punchPowerWkg` | `powerkube_punch_power` | |
| `reboundHeightCm` | `drop_jump_rsi` | |
| `relative_strength_bw` | `back_squat_1rm`, `deadlift_1rm`, `bench_press_1rm`, `clean_and_jerk_1rm`, `snatch_1rm`, `bear_complex`, `overhead_press_1rm`, `clean_1rm` | |
| `reps` | `pull_up_max_reps`, `repeated_throws_30s`, `straight_punches_30s`, `punch_test_60s`, `kick_test_60s`, `uchi_komi_fitness_test`, `jjapt`, `punch_test_180s`, `fatigue_circuit_4x30s`, `rope_climb`, `rope_skipping_3min`, `hand_release_push_up`, `judogi_chin_up_reps`, `chin_up_max_reps`, `modified_push_up_test`, `plyo_push_up_10s`, `pistol_squat_test`, `dips_max_reps`, `inverted_row_max_reps`, `single_leg_hamstring_bridge`, `burpee_test_3min`, `sprawl_test_60s` | |
| `reps_per_minute` | `cindy_20min_amrap`, `uchi_komi_fitness_test`, `punch_test_180s`, `rope_skipping_3min` | |
| `round_decay_percent` | `combat_rounds` | |
| `rounds` | `cindy_20min_amrap`, `grappling_circuit_5min` | |
| `rsaDecrementPercent` | `repeated_sprint_ability` | |
| `rtMedianMs` | `reaction_simple_tap`, `reaction_choice_tap` | |
| `run_decay_percent` | `hyrox_simulation` | |
| `run_total_s` | `hyrox_simulation` | |
| `seconds_per_station` | `obstacle_course_sim` | |
| `slowerSideTimeS` | `agility_505` | |
| `stair_power_w_per_kg` | `margaria_kalamen_stair` | |
| `station_total_s` | `hyrox_simulation` | |
| `strokes_per_100m` | `swim_100m_backstroke`, `swim_100m_breaststroke`, `swim_100m_butterfly` | |
| `successfulAttempts` | `opener_simulation` | |
| `taaaScore` | `taaa_test` | |
| `thresholdPaceS100` | `swim_incremental` | |
| `thresholdSpeed` | `lactate_step_test`, `vt1_talk_test` | |
| `total_actions` | `combat_rounds` | |
| `total_load_bw` | `weighted_pull_up_1rm` | |
| `total_load_kg` | `weighted_pull_up_1rm` | |
| `total_reps` | `cindy_20min_amrap`, `grappling_circuit_5min` | |
| `total_time_s` | `hyrox_simulation` | |
| `total10RmKg` | `strength_10rm` | |
| `total3RmKg` | `strength_3rm` | |
| `total5RmKg` | `strength_5rm` | |
| `totalDistanceM` | `yo_yo_ir1` | |
| `totalKicks` | `taikt_kick_test` | |
| `totalThrows` | `special_judo_fitness_test`, `special_wrestling_fitness_test` | |
| `touches` | `ckcuest` | |
| `v0_m_s` | `fv_profile_jump` | |
| `vertical_speed_m_per_h` | `uphill_run_test` | |
| `vIftKmh` | `ift_30_15` | |
| `watts_per_kg` | `row_2000m`, `row_1000m`, `ramp_test_bike`, `peak_power_5s`, `wingate_30s`, `submax_efficiency_bike`, `repeated_sprint_bike`, `row_500m` | |
