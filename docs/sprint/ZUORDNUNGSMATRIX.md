# Zuordnungsmatrix

Erzeugt mit `node scripts/cloud/zuordnungsmatrix.mjs`. Nicht von Hand ändern.

## Drei Zählweisen, die nicht gleichgesetzt werden

| Zählweise | Anzahl | Was gezählt wird | Quelle |
|---|---|---|---|
| Formelregister | 54 | Kennzahlen, für die das Register Formel und Beleg führt | `src/domain/formulaRegistry.ts` |
| Rechenwege | 379 | Stellen im Code, an denen gerechnet, geschwellt oder gerundet wird | `docs/sprint/MATHEMATIK-PRUEFUNG.md`, `RECHENWEGE-NACHTRAG.md` |
| Externe Kennzahlenschlüssel | 100 | Schlüssel, die eine externe Prüfung beurteilt hat; hier steht nur unser eigenes Urteil | `docs/sprint/EXTERNER-ABGLEICH.csv` |

Der Auftrag nennt 52 Registereinträge; das ist der Stand von `cloud/integration`. Mit `cloud/s-korrektur-register` kommt `swft_index` dazu, mit diesem Zweig `css_pace_s_100m`.
Von den 100 externen Schlüsseln heissen 53 wie ein Registereintrag, 47 gibt es nur im Testkatalog. Keinen externen Schlüssel haben im Register `race_station_change` und 271 der Rechenwege; für sie sagt der Abgleich nichts.
Bis zum 23.12. nannte diese Matrix 342 Rechenwege. Dazu kommen 37 seit dem Prüfstand neue; Zählregel und Grenzen stehen im Nachtrag.
Die Nummern 00 bis 99 sind Prüfnummern des Abgleichs, keine Kennungen von KYDON.
Ein Registereintrag kann mehrere Rechenwege haben, ein Rechenweg mehrere Registereinträge oder keinen.
78 der 379 Rechenwege gehören zu mindestens einem Registereintrag, 301 zu keinem (Regeln der App, Anzeige, Zeit- und Bildrechnung, Hilfsrechnungen).
Die Zuordnung Register zu Rechenweg ist von Hand gesetzt (`WEGE` im Skript) und in Stichproben gegengeprüft (155 von 379 Wegen); die dort gefundenen Fehler sind berichtigt, die übrigen Zeilen sind ungeprüft. Alles Übrige liest das Skript.
Stand auf diesem Zweig: 320 geprüft, 33 behoben, 1 entfallen, 4 weiter abweichend, 21 nicht geprüft. «Geprüft» stammt aus der Mathematikprüfung vom 22.12., bei den Nummern F aus dem Nachtrag vom 23.12.; ob eine Abweichung noch besteht, bestimmt das Skript aus den Prüffällen.
Die Dateistellen stammen aus der Mathematikprüfung und gelten für deren Prüfstand; heutige Zeilennummern können abweichen.

## A. Vom Register aus

| Kennzahl | Beleglage | Rechenwege | Tests im Katalog | Externer Schlüssel |
|---|---|---|---|---|
| `one_rm_kg` | publiziert | B-01, B-06, C-50 | `back_squat_1rm`, `deadlift_1rm`, `bench_press_1rm`, `clean_and_jerk_1rm`, `snatch_1rm`, `overhead_press_1rm`, `clean_1rm` | 00 |
| `vo2max_ml_kg_min` | publiziert | A-72, B-19, B-20 | `cooper_12min`, `beep_test_20m`, `vo2max_ergospirometry` | 01 |
| `peak_power_w` | publiziert | B-10a, B-11 | `countermovement_jump`, `squat_jump`, `vertical_jump_reach` | 02 |
| `sjft_index` | publiziert | B-37 | `special_judo_fitness_test` | 03 |
| `swft_index` | publiziert | B-37 | `special_wrestling_fitness_test` | 74 |
| `ftp_watt` | publiziert | B-26a | `ftp_20min` | 04 |
| `grip_score` | vorläufig | B-45 | – | 05 |
| `fight_endurance_score` | vorläufig | B-46 | – | 06 |
| `run_economy_score` | vorläufig | B-47 | – | 07 |
| `bike_threshold_score` | vorläufig | B-26b | `ftp_20min` | 08 |
| `swim_technique_score` | vorläufig | B-24b | `swim_incremental` | 09 |
| `fatigue_index_percent` | vorläufig | B-38a, B-38b, B-39, B-40a, B-40b, B-40c, B-41 | `punch_test_60s`, `kick_test_60s`, `wingate_30s`, `uchi_komi_fitness_test`, `jjapt`, `punch_test_180s`, `fatigue_circuit_4x30s`, `repeated_sprint_bike`, `row_30s_power` | 10 |
| `load_spike` | vorläufig | C-03 | – | 11 |
| `durability_retention_pct` | vorläufig | C-18, C-19 | – | 12 |
| `fuel_carbs_g_per_kg` | publiziert | C-40 | – | 13 |
| `fuel_sport_carbs_g_per_kg` | vorläufig | C-39 | – | 14 |
| `run_vdot` | publiziert | C-24, C-25 | – | 15 |
| `run_race_riegel` | publiziert | C-23, C-25 | – | 16 |
| `run_form_banister` | publiziert | C-28 | – | 17 |
| `run_load` | vorläufig | C-27 | – | 18 |
| `run_threshold_hr` | vorläufig | C-26 | – | 19 |
| `run_pace_same_hr` | vorläufig | C-31 | – | 20 |
| `run_intensity_rules` | vorläufig | C-32 | – | 21 |
| `fuel_load_level` | vorläufig | C-40 | – | 22 |
| `intra_carbs_g_per_h` | publiziert | C-41, C-42 | – | 23 |
| `sweat_rate_l_per_h` | publiziert | C-41, C-44 | – | 24 |
| `hrv_rmssd_ms` | publiziert | C-14 | – | 25 |
| `sinclair_points` | publiziert | B-04, B-05 | `clean_and_jerk_1rm`, `snatch_1rm`, `clean_1rm` | 26 |
| `avg_power_w` | publiziert | B-21b | `row_2000m`, `row_1000m`, `row_500m` | 27 |
| `typical_error_percent` | publiziert | A-04, A-05, A-11, A-21, D-19 | – | 28 |
| `load_monotony` | publiziert | C-04, C-28 | – | 29 |
| `acute_chronic_ratio` | publiziert | C-05, C-28 | – | 30 |
| `run_volume_jump` | vorläufig | C-30 | – | 31 |
| `run_taper_projection` | publiziert | A-34, C-29 | – | 32 |
| `lactate_threshold_4mmol` | publiziert | B-33 | – | 33 |
| `readiness_band` | vorläufig | C-09, C-10 | – | 34 |
| `e1rm_block_compare` | vorläufig | C-52 | – | 35 |
| `race_station_change` | vorläufig | C-35 | – | – |
| `hrv_artifact_rule` | vorläufig | C-15 | – | 36 |
| `critical_speed_m_s` | publiziert | B-28a, B-29, B-35, B-36 | `critical_speed_run`, `run_3min_all_out` | 37 |
| `d_prime_m` | publiziert | B-28b, B-29, B-35, B-36 | `critical_speed_run`, `run_3min_all_out` | 38 |
| `cs_see_m` | publiziert | B-28c | `critical_speed_run` | 39 |
| `css_pace_s_100m` | publiziert | B-24a, B-25 | `swim_css_test` | 83 |
| `mas_kmh` | publiziert | B-30a | `run_5min_mas` | 40 |
| `vo2max_ift_ml_kg_min` | publiziert | A-72, B-30b | `ift_30_15` | 41 |
| `ruffier_index` | publiziert | B-31a | `ruffier_dickson_test` | 42 |
| `dickson_index` | publiziert | B-31b | `ruffier_dickson_test` | 43 |
| `stair_power_w` | publiziert | B-15 | `margaria_kalamen_stair` | 44 |
| `rsi_m_s` | publiziert | B-13b, B-17b | `drop_jump_rsi` | 45 |
| `bosco_power_w_per_kg` | publiziert | B-14 | `bosco_jump_60s` | 46 |
| `pmax_w_per_kg_fv` | publiziert | B-16 | `fv_profile_jump` | 47 |
| `speed_reserve_ratio` | publiziert | B-18b | – | 48 |
| `eccentric_utilization_ratio` | publiziert | B-18a | – | 49 |
| `cs_intensity_domains` | publiziert | B-34b | – | 50 |

## B. Vom Rechenweg aus

| Nr. | Rechenweg | Datei | Stand auf diesem Zweig | Registereintrag | Externer Schlüssel |
|---|---|---|---|---|---|
| A-01 | t-Quantil 97,5 %, Tabelle df 1–30 | `domain/studentT.ts:8` | geprüft (22.12.) | – | – |
| A-02 | t-Quantil über df 30 | `domain/studentT.ts:14` | geprüft (22.12.) | – | – |
| A-03 | t-Quantil bei gebrochenem df | `domain/studentT.ts:27` | geprüft (22.12.) | – | – |
| A-04 | Streuung aus Folgedifferenzen und Satterthwaite-df | `domain/change.ts:152` | geprüft (22.12.) | `typical_error_percent` | 28 |
| A-05 | Nachweisgrenze (kleinste nachweisbare Veränderung) | `domain/change.ts:168` | geprüft (22.12.) | `typical_error_percent` | 28 |
| A-06 | Urteil besser/schlechter/im Messfehler | `domain/change.ts:194` | geprüft (22.12.) | – | – |
| A-07 | Urteil mit veröffentlichtem Messfehler | `domain/change.ts:194` | geprüft (22.12.) | – | – |
| A-08 | Reihenurteil und Prozentwerte | `domain/change.ts:213` | geprüft (22.12.) | – | – |
| A-09 | gerichtete Prozentänderung | `domain/change.ts:259` | geprüft (22.12.) | – | – |
| A-10 | Ableseschritt | `domain/change.ts:266` | geprüft (22.12.) | – | – |
| A-11 | typischer Fehler in % des Mittels | `domain/change.ts:277` | geprüft (22.12.) | `typical_error_percent` | 28 |
| A-12 | vergleichbare Messungen (Zeitfolge, Gerät, Protokoll, Tagesabstand) | `domain/change.ts:316` | geprüft (22.12.) | – | – |
| A-14 | Vergleichsfenster: letzte vier Tage, je Tag die letzte Messung | `domain/change.ts:374` | geprüft (22.12.) | – | – |
| A-15 | Urteil gegen Vergleichswert | `domain/change.ts:393` | geprüft (22.12.) | – | – |
| A-16 | Veränderungsbericht | `domain/change.ts:432` | geprüft (22.12.) | – | – |
| A-17 | passender veröffentlichter Messfehler | `domain/performanceAssessment.ts:112` | geprüft (22.12.) | – | – |
| A-18 | Stufe, persönliche Beste, Ausreisser (Dixon), langer Abstand | `domain/performanceAssessment.ts:139` | geprüft (22.12.) | – | – |
| A-21 | Trend: Gerade, Änderung, %, Urteil | `domain/analytics.ts:109` | geprüft (22.12.) | `typical_error_percent` | 28 |
| A-22 | vorläufige Richtung | `domain/analytics.ts:171` | geprüft (22.12.) | – | – |
| A-23 | erste gegen letzte Messung; Terminvergleich | `domain/analytics.ts:207` | geprüft (22.12.) | – | – |
| A-24 | Belastbarkeit des Profils | `domain/analytics.ts:342` | geprüft (22.12.) | – | – |
| A-24b | Qualitätsurteil «1RM aus vielen Wiederholungen» | `domain/dataQuality.ts:73` | behoben (M-A04), Prüffall verlangt den richtigen Wert | – | – |
| A-25 | Balance über die Achsen | `domain/analytics.ts:428` | geprüft (22.12.) | – | – |
| A-26 | Formvorhersage: Gerade | `domain/formProjection.ts:149` | geprüft (22.12.) | – | – |
| A-27 | Vorhersageband | `domain/formProjection.ts:149` | geprüft (22.12.) | – | – |
| A-28 | Aussenrundung und Zielaussicht | `domain/formProjection.ts:106` | geprüft (22.12.) | – | – |
| A-29 | Bestimmtheitsmass | `domain/formProjection.ts:149` | geprüft (22.12.) | – | – |
| A-30 | Grenzen der Vorhersage | `domain/formProjection.ts:77` | geprüft (22.12.) | – | – |
| A-31 | Nachkommastellen aus dem Werteraster | `domain/formProjection.ts:94` | geprüft (22.12.) | – | – |
| A-32 | Lage auf dem Balken | `domain/formProjection.ts:116` | geprüft (22.12.) | – | – |
| A-33 | Reihenfolge vorhersagbarer Tests | `domain/formProjection.ts:251` | geprüft (22.12.) | – | – |
| A-34 | Taper-Vorschau | `domain/runMetrics.ts:298` | geprüft (22.12.) | `run_taper_projection` | 32 |
| A-40 | Gesamtwert, Abdeckung, fehlende Achsen | `domain/performanceScore.ts:60` | geprüft (22.12.) | – | – |
| A-41 | Bündelung nach Vergleichsgrundlage | `domain/comparisonBasis.ts:30` | geprüft (22.12.) | – | – |
| A-42 | Netzdiagramm eigene Bestleistung | `lib/scoring.ts:118` | geprüft (22.12.) | – | – |
| A-42b | Fenster 18 Monate des Netzdiagramms | `lib/scoring.ts:133` | behoben (M-A01), Prüffall verlangt den richtigen Wert | – | – |
| A-43 | Netzdiagramm Perzentilmodus | `lib/scoring.ts:255` | geprüft (22.12.) | – | – |
| A-44 | Abdeckung je Fähigkeit, persönliche Bestleistung | `domain/benchmark.ts:52` | geprüft (22.12.) | – | – |
| A-45 | Zielfortschritt | `domain/testGoal.ts:38` | geprüft (22.12.) | – | – |
| A-46 | vertauschte Zielrichtung | `domain/testGoal.ts:79` | geprüft (22.12.) | – | – |
| A-47 | Vertrauen und Güte abgeleiteter Kennzahlen | `domain/metricContract.ts:92` | geprüft (22.12.) | – | – |
| A-48 | Auswahl der führenden Achsengrundlage (eigene Disziplin, veröffentlicht vor Modell) | `lib/scoring.ts:255` | geprüft (22.12.) | – | – |
| A-50 | Stationsauswertung: Median, Quartile, Bestes | `domain/groupStats.ts:39` | geprüft (22.12.) | – | – |
| A-51 | Rang, Anteil am Besten, Zeitspanne | `domain/groupCompare.ts:111` | geprüft (22.12.) | – | – |
| A-52 | Median/Min/Max je Achse, ungerade Zahl | `domain/groupCompare.ts:229` | geprüft (22.12.) | – | – |
| A-52b | Median je Achse, gerade Zahl | `domain/groupCompare.ts:244` | behoben (M-A02), Prüffall verlangt den richtigen Wert | – | – |
| A-53 | Gruppen-Heatmap: Anteil offen und Muster | `domain/groupHeatmap.ts:71` | geprüft (22.12.) | – | – |
| A-53b | Muster-Schwelle 50 % | `domain/groupHeatmap.ts:108` | behoben (M-A03), Prüffall verlangt den richtigen Wert | – | – |
| A-54 | Anforderungslücke (Hebel) | `domain/requirementGap.ts:82` | geprüft (22.12.) | – | – |
| A-54b | Evidenzstufe der Anforderung | `domain/requirementGap.ts:76` | geprüft (22.12.) | – | – |
| A-54c | Zahl hinter «aus N Messungen» bei der Anforderungslücke | `domain/requirementGap.ts:95` | behoben (M-A05), Prüffall verlangt den richtigen Wert | – | – |
| A-55 | Community-Perzentil zwischen Stützpunkten | `domain/communityCohort.ts:162` | geprüft (22.12.) | – | – |
| A-55b | Ausschlussgründe und Kohortenschlüssel | `domain/communityCohort.ts:85` | geprüft (22.12.) | – | – |
| A-56 | Wirksamkeitsnachweis: Zähler, Nenner, Median | `domain/coachProof.ts:136` | geprüft (22.12.) | – | – |
| A-57 | Rückmeldung an den Trainer: Deckel und Gruppierung | `domain/assignmentReport.ts:38` | geprüft (22.12.) | – | – |
| A-60 | Perzentil aus Stützstellen | `data/references.ts:441` | geprüft (22.12.) | – | – |
| A-60b | Richtung je Kennzahl | `data/metricDirection.ts:30` | geprüft (22.12.) | – | – |
| A-61 | Perzentil aus Mittelwert und SD | `data/references.ts:283` | geprüft (22.12.) | – | – |
| A-62 | Abstand zu Median/Mittel/Bezugswert | `data/references.ts:375` | geprüft (22.12.) | – | – |
| A-63 | Rundung auf das Quellraster | `data/references.ts:424` | geprüft (22.12.) | – | – |
| A-64 | Band und Stufe daraus | `domain/referenceSelection.ts:45` | geprüft (22.12.) | – | – |
| A-65 | Stufe aus Perzentil und Kurzform | `domain/referenceSelection.ts:25` | geprüft (22.12.) | – | – |
| A-66 | Ausschlussregeln (Alter, Geschlecht, Disziplin, Methode) | `domain/referenceSelection.ts:351` | geprüft (22.12.) | – | – |
| A-67 | Auswahlreihenfolge der Referenzen | `domain/referenceSelection.ts:277` | geprüft (22.12.) | – | – |
| A-68 | Lückengründe, gesperrte Normen, Varianten | `domain/referenceSelection.ts:493` | geprüft (22.12.) | – | – |
| A-69 | Wert der nächsten Stufe | `domain/targetValue.ts:120` | geprüft (22.12.) | – | – |
| A-70 | Alter am Messdatum | `domain/age.ts:41` | geprüft (22.12.) | – | – |
| A-71 | Altersklasse | `domain/ageClass.ts:11` | geprüft (22.12.) | – | – |
| A-72 | Kennzahlen beim Messalter (IFT, Beep) | `domain/measurementAge.ts:36` | geprüft (22.12.) | `vo2max_ml_kg_min`, `vo2max_ift_ml_kg_min` | 01, 41 |
| A-73 | Höchstalter einer Messung | `domain/testMaxAge.ts:41` | geprüft (22.12.) | – | – |
| A-80 | Vergleichsliste: eigene Messungen (letzte, Ausgangswert, Schnitt, Bestleistung, Verlauf) | `domain/performanceAssessment.ts:211` | geprüft (22.12.) | – | – |
| A-80c | eigener Durchschnitt: ab welcher Messung | `domain/performanceAssessment.ts:211` | behoben (M-A06), Prüffall verlangt den richtigen Wert | – | – |
| A-80b | Vergleichsliste: Referenzgruppe, Sportart, Organisation | `domain/performanceAssessment.ts:229` | geprüft (22.12.) | – | – |
| A-81 | Urteil bei Gerätewechsel (stark gerätegebunden) | `domain/change.ts:393` | geprüft (22.12.) | – | – |
| A-81b | gerätekritische Tests: nur dasselbe Gerät | `domain/change.ts:316` | geprüft (22.12.) | – | – |
| A-81c | veröffentlichter Messfehler im Bericht | `domain/change.ts:194` | geprüft (22.12.) | – | – |
| A-82 | jüngstes vergleichbares Paar, Perzentil je Ergebnis | `domain/analytics.ts:304` | geprüft (22.12.) | – | – |
| B-01 | 1RM Epley | `lib/metrics/strength.ts:23` | geprüft (22.12.) | `one_rm_kg` | 00 |
| B-02a | 1RM Brzycki (ohne Aufrufer) | `lib/metrics/strength.ts:8` | geprüft (22.12.) | – | – |
| B-02b | 1RM Lombardi (ohne Aufrufer) | `lib/metrics/strength.ts:8` | geprüft (22.12.) | – | – |
| B-03 | Relativkraft (auch Bear Complex) | `lib/metrics/strength.ts:45` | geprüft (22.12.) | – | 53 |
| B-04 | Sinclair Männer | `lib/metrics/strength.ts:65` | geprüft (22.12.) | `sinclair_points` | 26 |
| B-05 | Sinclair Frauen | `lib/metrics/strength.ts:68` | offen: abweichend (M-B05) | `sinclair_points` | 26 |
| B-06 | Zusatzlast-Klimmzug: Gesamtlast 1RM und je kg | `data/testCatalogAdditions.ts:353` | geprüft (22.12.) | `one_rm_kg` | 00, 60, 61 |
| B-07 | Summen 3RM/5RM/10RM | `data/testCatalogProgram.ts:26` | geprüft (22.12.) | – | 92, 93, 94 |
| B-08a | Last je Körpergewicht (Carry) | `lib/metrics/derive.ts:69` | geprüft (22.12.) | – | 66 |
| B-08b | Griffkraft relativ und Seitenunterschied | `data/testCatalogSportSpecific.ts:117` | geprüft (22.12.) | – | 64, 65 |
| B-10a | Sayers Spitzenleistung | `lib/metrics/index.ts:28` | geprüft (22.12.) | `peak_power_w` | 02 |
| B-10b | Sayers je kg | `lib/metrics/derive.ts:76` | geprüft (22.12.) | – | 58 |
| B-11 | Sayers beim Anlaufsprung | `lib/metrics/derive.ts:75` | behoben (M-B11), Prüffall verlangt den richtigen Wert | `peak_power_w` | 02, 58 |
| B-12 | mittlere Sprunghöhe der Serie | `data/testCatalogAdditions.ts:232` | geprüft (22.12.) | – | 59 |
| B-13a | Sprunghöhe aus Flugzeit | `domain/fieldPhysiology.ts:203` | geprüft (22.12.) | – | 97 |
| B-13b | RSI Drop Jump | `domain/fieldPhysiology.ts:213` | geprüft (22.12.) | `rsi_m_s` | 45 |
| B-14 | Bosco-Leistung | `domain/fieldPhysiology.ts:235` | geprüft (22.12.) | `bosco_power_w_per_kg` | 46 |
| B-15 | Treppensprint Margaria-Kalamen | `domain/fieldPhysiology.ts:245` | geprüft (22.12.) | `stair_power_w` | 44, 96 |
| B-16 | Kraft-Geschwindigkeits-Profil (F0, v0, Pmax) | `domain/fieldPhysiology.ts:268` | geprüft (22.12.) | `pmax_w_per_kg_fv` | 47, 98, 99 |
| B-17a | Videosprung: Höhe mit Messband aus Handmarken | `domain/jump.ts:1099` | geprüft (22.12.) | – | – |
| B-17b | Videosprung: Kontaktzeit und RSI mit Band | `domain/jump.ts:1099` | geprüft (22.12.) | `rsi_m_s` | 45 |
| B-17c | Zeitbasis des Clips (Bildrate) | `domain/jump.ts:283` | geprüft (22.12.) | – | – |
| B-17d | Speichern mit Rundung nach aussen | `domain/jump.ts:1274` | geprüft (22.12.) | – | – |
| B-17e | Seitendifferenz und Referenzabgleich | `domain/jump.ts:844` | geprüft (22.12.) | – | – |
| B-17f | Standweite aus Bildgeometrie | `domain/jump.ts:1048` | offen: Bildgeometrie/Skelett, gehört zur Bilderkennung. | – | – |
| B-18a | CMJ/SJ-Verhältnis | `domain/combinedMetrics.ts:79` | geprüft (22.12.) | `eccentric_utilization_ratio` | 49 |
| B-18b | Speed Reserve ASR/SRR | `domain/combinedMetrics.ts:58` | geprüft (22.12.) | `speed_reserve_ratio` | 48 |
| B-19 | VO2max Cooper | `lib/metrics/endurance.ts:20` | geprüft (22.12.) | `vo2max_ml_kg_min` | 01 |
| B-20 | VO2max Léger 20 m | `lib/metrics/endurance.ts:65` | geprüft (22.12.) | `vo2max_ml_kg_min` | 01 |
| B-21a | Rudern Tempo je 500 m | `lib/metrics/endurance.ts:74` | geprüft (22.12.) | – | 51 |
| B-21b | Rudern Watt und W/kg | `lib/metrics/endurance.ts:89` | geprüft (22.12.) | `avg_power_w` | 27, 52 |
| B-22a | Laufpace s/km (auch 2 Meilen) | `lib/metrics/index.ts:57` | geprüft (22.12.) | – | 62 |
| B-22b | Sprintgeschwindigkeit | `lib/metrics/index.ts:46` | geprüft (22.12.) | – | 57 |
| B-23a | 30-min-Schwellenlauf Pace | `data/testCatalogSportSpecific.ts:444` | geprüft (22.12.) | – | 62 |
| B-23b | Brick-Pace | `data/testCatalogSportSpecific.ts:679` | geprüft (22.12.) | – | 62 |
| B-23c | Höhenmeter je Stunde und Steigung | `data/testCatalogDocument.ts:371` | geprüft (22.12.) | – | 78, 79 |
| B-23d | Gefälle | `data/testCatalogDocument.ts:409` | geprüft (22.12.) | – | 79 |
| B-23e | Sekunden je Station | `data/testCatalogDocument.ts:333` | geprüft (22.12.) | – | 77 |
| B-23f | Herzfrequenzdrift | `lib/metrics/index.ts:178` | geprüft (22.12.) | – | 80 |
| B-23g | Effizienz Watt/Schlag und W/kg | `data/testCatalogDocument.ts:484` | geprüft (22.12.) | – | 52, 81 |
| B-24a | Critical Swim Speed | `data/testCatalogExtended.ts:38` | geprüft (22.12.) | `css_pace_s_100m` | 83, 84 |
| B-24b | Schwimm-Technikwert | `lib/metrics/index.ts:143` | geprüft (22.12.) | `swim_technique_score` | 09 |
| B-24c | Züge je 100 m | `data/testDeriveShared.ts:48` | geprüft (22.12.) | – | 82 |
| B-25 | CSS bei t400 < 2·t200 | `data/testCatalogExtended.ts:38` | behoben (M-B25), Prüffall verlangt den richtigen Wert | `css_pace_s_100m` | 83, 84 |
| B-26a | FTP aus 20 min | `lib/metrics/index.ts:165` | geprüft (22.12.) | `ftp_watt` | 04 |
| B-26b | FTP je kg und Radschwellenwert | `lib/metrics/index.ts:120` | geprüft (22.12.) | `bike_threshold_score` | 08, 67 |
| B-27 | W/kg bei Rampe, 5-s-Spitze, Wingate | `lib/metrics/derive.ts:62` | geprüft (22.12.) | – | 52 |
| B-28a | Critical Speed aus Läufen | `domain/fieldPhysiology.ts:80` | geprüft (22.12.) | `critical_speed_m_s` | 37 |
| B-28b | D′ | `domain/fieldPhysiology.ts:80` | geprüft (22.12.) | `d_prime_m` | 38 |
| B-28c | Standardfehler der Schätzung | `domain/fieldPhysiology.ts:80` | geprüft (22.12.) | `cs_see_m` | 39 |
| B-29 | 3-Minuten-All-out | `domain/fieldPhysiology.ts:109` | geprüft (22.12.) | `critical_speed_m_s`, `d_prime_m` | 37, 38 |
| B-30a | MAS 5-min-Lauf | `domain/fieldPhysiology.ts:155` | geprüft (22.12.) | `mas_kmh` | 40 |
| B-30b | VO2max aus 30-15 IFT | `domain/fieldPhysiology.ts:172` | geprüft (22.12.) | `vo2max_ift_ml_kg_min` | 41 |
| B-31a | Ruffier-Index | `domain/fieldPhysiology.ts:309` | geprüft (22.12.) | `ruffier_index` | 42 |
| B-31b | Dickson-Index | `domain/fieldPhysiology.ts:309` | geprüft (22.12.) | `dickson_index` | 43 |
| B-31c | Pulsabfall 60 s | `data/testCatalogProgram.ts:144` | geprüft (22.12.) | – | 95 |
| B-32 | HYROX-Summen und Laufabfall | `data/testCatalogRaceSim.ts:43` | geprüft (22.12.) | – | 68, 69, 70, 71 |
| B-33 | Leistung bei 4 mmol/l (ohne Aufrufer) | `lib/metrics/endurance.ts:118` | geprüft (22.12.) | `lactate_threshold_4mmol` | 33 |
| B-34a | Trainingszonen aus Schwellenpuls (ohne Aufrufer) | `lib/metrics/endurance.ts:155` | entfallen: Rechenweg nicht mehr im Code | – | – |
| B-34b | CS-Intensitätsbereiche | `domain/fieldPhysiology.ts:135` | geprüft (22.12.) | `cs_intensity_domains` | 50 |
| B-34c | Zeit aus CS und D′ | `domain/fieldPhysiology.ts:146` | geprüft (22.12.) | – | – |
| B-35 | Sportmodul: Zeitfenster 2 bis 15 min für CS und D′ | `domain/sportModule.ts:117` | behoben (M-B35), Prüffall verlangt den richtigen Wert | `critical_speed_m_s`, `d_prime_m` | 37, 38 |
| B-36 | Sportmodul: Regression über alle passenden Läufe (CS, D′) | `domain/sportModule.ts:117` | geprüft (22.12.) | `critical_speed_m_s`, `d_prime_m` | 37, 38 |
| B-37 | SJFT- und SWFT-Index | `lib/metrics/index.ts:76` | geprüft (22.12.) | `sjft_index`, `swft_index` | 03, 63, 74 |
| B-38a | Ermüdungsindex Schlag-/Tritttest 60 s | `data/testDeriveShared.ts:22` | geprüft (22.12.) | `fatigue_index_percent` | 10 |
| B-38b | Ermüdungsindex und Rate bei langen Wiederholungstests | `data/testDeriveShared.ts:31` | geprüft (22.12.) | `fatigue_index_percent` | 10, 55 |
| B-39 | erste 30 s grösser als Gesamtzahl | `data/testDeriveShared.ts:31` | behoben (M-B39), Prüffall verlangt den richtigen Wert | `fatigue_index_percent` | 10 |
| B-40a | Ermüdungsindex Wingate | `lib/metrics/index.ts:95` | geprüft (22.12.) | `fatigue_index_percent` | 10 |
| B-40b | Ermüdungsindex 30-s-Rudern | `data/testCatalogLibrary.ts:613` | geprüft (22.12.) | `fatigue_index_percent` | 10 |
| B-40c | Ermüdungsindex Radsprint-Wiederholungen | `data/testCatalogDocument.ts:521` | geprüft (22.12.) | `fatigue_index_percent` | 10 |
| B-41 | 4×30-s-Zirkel: Summe, Index | `data/testCatalogDocument.ts:175` | geprüft (22.12.) | `fatigue_index_percent` | 10, 75 |
| B-42 | Sprintwiederholungen: Mittel und Abfall | `data/testCatalogLibrary.ts:675` | geprüft (22.12.) | – | 89, 90 |
| B-43a | Cindy gesamt und je Minute | `data/testCatalog.ts:341` | geprüft (22.12.) | – | 54 |
| B-43b | Grappling-Zirkel | `data/testCatalogDocument.ts:145` | geprüft (22.12.) | – | 54 |
| B-43c | Assault Bike cal/min | `data/testCatalog.ts:373` | geprüft (22.12.) | – | 56 |
| B-43d | Seilspringen/min | `data/testCatalogDocument.ts:244` | geprüft (22.12.) | – | 55 |
| B-43e | Seilklettern Höhenmeter | `data/testCatalogDocument.ts:212` | geprüft (22.12.) | – | 76 |
| B-43f | Kampfrunden Summe und Abfall | `data/testCatalogRaceSim.ts:87` | geprüft (22.12.) | – | 72, 73 |
| B-44a | beidseitig: schwächere Seite und Asymmetrie (Pistol, Brücke, Copenhagen) | `data/testCatalogFieldV2.ts:63` | geprüft (22.12.) | – | 75, 85, 86 |
| B-44b | Seitstütz und Adduktorenkraft | `data/testCatalogLibrary.ts` (Seitstütz und `peakForceN`, zwei Stellen) | geprüft (22.12.) | – | 85, 86, 91 |
| B-44c | Einbeinsprung LSI | `data/testCatalogLibrary.ts:565` | geprüft (22.12.) | – | 87, 88 |
| B-45 | Griffwert | `domain/sportScores.ts:88` | geprüft (22.12.) | `grip_score` | 05 |
| B-46 | Kampfausdauerwert | `domain/sportScores.ts:117` | geprüft (22.12.) | `fight_endurance_score` | 06 |
| B-47 | Laufökonomie-Näherung | `domain/sportScores.ts:152` | geprüft (22.12.) | `run_economy_score` | 07 |
| B-48a | Schlagzähler: Schwelle (ungerade Zahl) | `domain/punchCounter.ts:40` | geprüft (22.12.) | – | – |
| B-48b | Schlagzähler: Zählen der Anschläge | `domain/punchCounter.ts:28` | geprüft (22.12.) | – | – |
| B-49 | Schwelle bei gerader Zahl Probeschläge | `domain/punchCounter.ts:40` | behoben (M-B49), Prüffall verlangt den richtigen Wert | – | – |
| B-50a | Körperfettmasse, fettfreie Masse, BMI | `domain/bodyComposition.ts:27` | geprüft (22.12.) | – | – |
| B-50b | Veränderung zwischen zwei Terminen | `domain/bodyComposition.ts:73` | geprüft (22.12.) | – | – |
| B-51 | Hantelbeladung | `domain/plates.ts:33` | geprüft (22.12.) | – | – |
| B-52 | Referenzwiederholungen: Ausreisser | `domain/referenceReps.ts:89` | geprüft (22.12.) | – | – |
| B-53 | Vergleich gegen Referenz (Umfang, Tempo) | `domain/referenceReps.ts:231` | geprüft (22.12.) | – | – |
| B-53b | Referenz aufbauen (Mittel und Unsicherheit) | `domain/referenceReps.ts:135` | offen: Braucht Kamera-Rohdaten/Features; nur vorhandene tests/referenceReps.spec.ts. | – | – |
| B-54a | Versuche: bester/schlechtester/Mittel/Median | `domain/assessment.ts:119` | geprüft (22.12.) | – | – |
| B-56 | Zeitformat h:mm:ss | `lib/format.ts:23` | geprüft (22.12.) | – | – |
| B-57a | Messwertformat: Sekunden und Differenzen | `lib/format.ts:145` | geprüft (22.12.) | – | – |
| B-57b | Einheitenumrechnung lb/in/mi/km und m→cm | `lib/format.ts:4` | geprüft (22.12.) | – | – |
| B-57c | Differenzanzeige | `lib/resultView.ts:84` | geprüft (22.12.) | – | – |
| B-57d | Zahl lesen (Komma/Punkt) | `lib/format.ts:83` | geprüft (22.12.) | – | – |
| B-58 | auf null gerundete negative Zeit | `lib/format.ts:145` | offen: abweichend (M-B58) | – | – |
| C-01 | Einheitenlast, 7/28/90-Tage-Last, Wochensummen | `domain/diary.ts:31; load.ts:69` | geprüft (22.12.) | – | – |
| C-02 | Veränderung zur Vorwoche % | `domain/load.ts:47` | geprüft (22.12.) | – | – |
| C-03 | Typische Woche und Lastsprung >30 % | `domain/load.ts:153` | behoben (M-C01), Prüffall verlangt den richtigen Wert | `load_spike` | 11 |
| C-04 | Monotonie und Strain | `domain/load.ts:51` | geprüft (22.12.) | `load_monotony` | 29 |
| C-05 | Akut/chronisch im Tagebuch | `domain/diary.ts:147` | behoben (M-C02), Prüffall verlangt den richtigen Wert | `acute_chronic_ratio` | 30 |
| C-06 | Wochengrenzen, Sommerzeit, Ortstag | `domain/diary.ts:80` | geprüft (22.12.) | – | – |
| C-07 | Bereitschaftswert und Einstufung | `domain/readiness.ts:40` | geprüft (22.12.) | – | – |
| C-08 | Schlafdauer lesen/schreiben | `domain/readiness.ts:77` | geprüft (22.12.) | – | – |
| C-09 | Median, MAD×1,4826, z gegen Grundlinie | `domain/readinessContext.ts:120/224` | geprüft (22.12.) | `readiness_band` | 34 |
| C-10 | Wochenlast/HRV-Vergleich, Tage ausserhalb, Beobachtungstag | `domain/readinessContext.ts:147/224` | behoben (M-C03), Prüffall verlangt den richtigen Wert | `readiness_band` | 34 |
| C-11 | Check-in: jüngste 3 gegen 28 Tage | `domain/checkin.ts:76` | behoben (M-C04), Prüffall verlangt den richtigen Wert | – | – |
| C-12 | Team-Check-in, Wochenbeginn | `domain/checkin.ts:126` | geprüft (22.12.) | – | – |
| C-13 | Bluetooth-Herzfrequenzpaket | `domain/hrv.ts:70; liveHr.ts` | geprüft (22.12.) | – | – |
| C-14 | RMSSD, Analysefenster, gültige Schläge | `domain/hrv.ts:128/136` | behoben (M-C06), Prüffall verlangt den richtigen Wert | `hrv_rmssd_ms` | 25 |
| C-14b | Mittelpuls (Ruhepuls) der HRV-Messung | `domain/hrv.ts:128/136` | offen: abweichend (M-C07) | – | – |
| C-15 | Artefaktregel und Ablehnungsgrenzen | `domain/hrv.ts:114/136` | behoben (M-C05), Prüffall verlangt den richtigen Wert | `hrv_artifact_rule` | 36 |
| C-16 | Live-Puls Zielzone, Zusammenfassung | `domain/liveHr.ts:30` | geprüft (22.12.) | – | – |
| C-17 | Zyklusstabilität | `domain/cycleStability.ts:75` | geprüft (22.12.) | – | – |
| C-18 | Durability: Erhalt je Testart | `domain/durability.ts:118` | geprüft (22.12.) | `durability_retention_pct` | 12 |
| C-19 | Durability-Urteil | `domain/durability.ts:188` | geprüft (22.12.) | `durability_retention_pct` | 12 |
| C-20 | Distanz auf der Kugel | `domain/runTrack.ts:34` | geprüft (22.12.) | – | – |
| C-21 | Punktannahme, Splits, Pausen, Runden | `domain/runTrack.ts:105` | geprüft (22.12.) | – | – |
| C-22 | Tempo je km und Anzeige | `domain/runTrack.ts:151` | geprüft (22.12.) | – | – |
| C-23 | Riegel mit Gruppenexponenten | `domain/riegel.ts:23` | geprüft (22.12.) | `run_race_riegel` | 16 |
| C-24 | VDOT, Zeit zum VDOT, Tempo zum VO2-Anteil | `domain/runMetrics.ts:61` | geprüft (22.12.) | `run_vdot` | 15 |
| C-25 | Aktueller VDOT, Prognose, Spanne, lockeres Tempo | `domain/runMetrics.ts:142` | behoben (M-C14), Prüffall verlangt den richtigen Wert | `run_vdot`, `run_race_riegel` | 15, 16 |
| C-26 | Maximalpuls, Schwellenpuls, Zonen | `domain/runMetrics.ts:183` | geprüft (22.12.) | `run_threshold_hr` | 19 |
| C-27 | Trainingslast Lauf | `domain/runMetrics.ts:213` | geprüft (22.12.) | `run_load` | 18 |
| C-28 | Fitness/Ermüdung/Form, Rampe, akut/chronisch, Monotonie | `domain/runMetrics.ts:233` | geprüft (22.12.) | `run_form_banister`, `load_monotony`, `acute_chronic_ratio` | 17, 29, 30 |
| C-29 | Taper-Projektion | `domain/runMetrics.ts:298` | geprüft (22.12.) | `run_taper_projection` | 32 |
| C-30 | Wochenumfang, Sprung, Wochenziel, Serien | `domain/runMetrics.ts:325` | geprüft (22.12.) | `run_volume_jump` | 31 |
| C-31 | Tempo bei gleichem Puls | `domain/runMetrics.ts:420` | geprüft (22.12.) | `run_pace_same_hr` | 20 |
| C-32 | Intensität, Startzeiten, Summen, Schuhe, Bestzeiten | `domain/runMetrics.ts:492` | behoben (M-C09), Prüffall verlangt den richtigen Wert | `run_intensity_rules` | 21 |
| C-33 | Befund-Schwellen und Kennzahlen | `domain/runFinding.ts:111` | behoben (M-C08), Prüffall verlangt den richtigen Wert | – | – |
| C-34 | Zieleingaben, Tempo aus Test, Abschnittszeit | `domain/targetPace.ts:147` | geprüft (22.12.) | – | – |
| C-35 | HYROX-Aufschlüsselung, Kampfrunden-Abfall | `domain/raceSim.ts:85/146` | geprüft (22.12.) | `race_station_change` | – |
| C-36 | Wetterfenster, Windumrechnung, Antwort | `domain/raceWeather.ts:89` | geprüft (22.12.) | – | – |
| C-37 | Schnell-Timer | `domain/quickTimer.ts:29` | geprüft (22.12.) | – | – |
| C-38 | Reaktionszeit-Auswertung, Bildrate | `domain/reactionTime.ts:89` | geprüft (22.12.) | – | – |
| C-39 | Tagesbedarf je Disziplin | `domain/fuel.ts:36` | geprüft (22.12.) | `fuel_sport_carbs_g_per_kg` | 14 |
| C-40 | Belastungsstufe und Tagesbedarf | `domain/fueling.ts:85` | geprüft (22.12.) | `fuel_carbs_g_per_kg`, `fuel_load_level` | 13, 22 |
| C-41 | g/h, Schweissrate, Masseverlust | `domain/fueling.ts:140` | behoben (M-C10), Prüffall verlangt den richtigen Wert | `intra_carbs_g_per_h`, `sweat_rate_l_per_h` | 23, 24 |
| C-42 | Kohlenhydrat-Spanne während der Einheit | `domain/fueling.ts:116` | behoben (M-C11), Prüffall verlangt den richtigen Wert | `intra_carbs_g_per_h` | 23 |
| C-43 | Plan vor/während/nach | `domain/fuelPlan.ts:74` | geprüft (22.12.) | – | – |
| C-44 | Schweiss-, Verträglichkeits-, Befindensprofil | `domain/fuelPlan.ts:130` | geprüft (22.12.) | `sweat_rate_l_per_h` | 24 |
| C-45 | Turniertag | `domain/fuelPlan.ts:205` | geprüft (22.12.) | – | – |
| C-46 | Protokoll 28 Tage, Gewichtsrate | `domain/fueling.ts:157/177` | geprüft (22.12.) | – | – |
| C-47 | Energie und Makros | `domain/nutrition.ts:59` | geprüft (22.12.) | – | – |
| C-48 | Grund-/Gesamtumsatz | `domain/nutrition.ts:90` | geprüft (22.12.) | – | – |
| C-49 | Beobachteter Verbrauch | `domain/nutrition.ts:110` | geprüft (22.12.) | – | – |
| C-50 | e1RM und Volumen | `domain/training.ts:57` | geprüft (22.12.) | `one_rm_kg` | 00 |
| C-51 | Bestwerte, Verlauf, Sätze je Muskel | `domain/training.ts:129` | geprüft (22.12.) | – | – |
| C-52 | Blockvergleich | `domain/training.ts:190` | geprüft (22.12.) | `e1rm_block_compare` | 35 |
| C-53 | Sitzungszusammenfassung | `domain/workoutSummary.ts:79` | geprüft (22.12.) | – | – |
| C-54 | Trainingslog aus Sätzen | `domain/setLog.ts:90` | behoben (M-C12), Prüffall verlangt den richtigen Wert | – | – |
| C-55 | WOD-Ergebnis | `domain/workoutResult.ts:63` | geprüft (22.12.) | – | – |
| C-56 | Steigerungsvorschlag und Sperren | `domain/progression.ts:38` | geprüft (22.12.) | – | – |
| C-57 | Rückmeldungen auswerten | `domain/adaptation.ts:40` | geprüft (22.12.) | – | – |
| C-58 | Anpassung Bibliothekseinheit | `domain/adaptation.ts:85` | geprüft (22.12.) | – | – |
| C-59 | Anpassung eigene Einheit, Kappung | `domain/ownAdaptation.ts:108/149` | behoben (M-C13), Prüffall verlangt den richtigen Wert | – | – |
| C-60 | Wochenrückblick | `domain/weekReview.ts:32` | geprüft (22.12.) | – | – |
| C-61 | Jahresrückblick | `domain/yearReview.ts:68` | geprüft (22.12.) | – | – |
| C-62 | Blockwoche, Erledigt je Woche | `domain/trainingBlock.ts:367` | geprüft (22.12.) | – | – |
| C-63 | Wochenleiste | `domain/weekStrip.ts:43` | geprüft (22.12.) | – | – |
| C-64 | Schwerpunkte | `domain/trainingFocus.ts:40` | geprüft (22.12.) | – | – |
| C-65 | Wiederholungstempo | `domain/repTempo.ts:190` | geprüft (22.12.) | – | – |
| C-66 | Entzerrung, Geschwindigkeitsfehler, Lastvergleich | `domain/barPath.ts:1332` | geprüft (22.12.) | – | – |
| C-67 | Hantelbahn: Weg, Geschwindigkeit, seitlich, Verlust | `domain/barPath.ts:1494` | geprüft (22.12.) | – | – |
| C-68 | Gang: Winkel aus Punkten | `domain/gaitKinematics.ts:64` | geprüft (22.12.) | – | – |
| C-69 | Gang: periodischer Umfang | `domain/gaitKinematics.ts:179` | geprüft (22.12.) | – | – |
| C-70 | Gang: Schrittzeiten, Asymmetrie, Streuung | `domain/gaitKinematics.ts:442` | geprüft (22.12.) | – | – |
| C-71 | Gang: Bänder und Vergleiche | `domain/gaitProfile.ts:190` | geprüft (22.12.) | – | – |
| C-72 | Bildverfolgung Hantelscheibe (Kandidaten, Spur, Phasen, Massstab) | `domain/barPath.ts` | offen: Bilderkennung: ohne Referenzvideo keine unabhängige Sollgrösse | – | – |
| C-73 | Gang: Bild-/Posenerkennung, Kontakterkennung, Filter | `domain/gaitKinematics.ts, gaitProfile.ts` | offen: Bilderkennung bzw. Signalverarbeitung: braucht Referenzaufnahmen mit Goldstandard | – | – |
| C-74 | Gang: Flugzeit, Schrittlänge, Kontaktzeit-/Aufsatzwinkelband, Perspektiv- und Bildratengrenzen | `domain/gaitProfile.ts:190; domain/gait.ts:983` | geprüft (22.12.) | – | – |
| C-75 | Hantelbahn: Verlustzeile, schnellste Wiederholung, Lastsatz, gespeicherte Werte, Freigabe, Übungseignung | `domain/barPath.ts:1669` | geprüft (22.12.) | – | – |
| C-76 | Hinweisregeln an ihren Grenzen (Versorgung, Magen, Gewichtsrate, Durability, Wettkampfsimulation, Lastsprung,… | `domain/insightEngine.ts; fueling.ts; durability.ts:255; raceSim.ts` | geprüft (22.12.) | – | – |
| C-77 | Bester Fortschritt, überfällige Tests, Wochenbericht (Zahlen, Empfängerfilter), Schwerpunkt-Ergebnis | `domain/weekReview.ts:32; weeklyReport.ts; trainingFocus.ts` | geprüft (22.12.) | – | – |
| C-78 | Reaktionstest: Reizplan und Gerätevergleich | `domain/reactionTime.ts` | offen: Zufallsplan und Textvergleich, keine Sollgleichung | – | – |
| C-74b | Gang: Streuungsanteil im Band von Kontaktzeit und Aufsatzwinkel | `domain/gait.ts:1016` | behoben (M-C15), Prüffall verlangt den richtigen Wert | – | – |
| D-01 | Abstand zweier GPS-Punkte | `domain/activityFiles.ts:406` | geprüft (22.12.) | – | – |
| D-02 | GPX: Distanz, Dauer, Puls, Schrittfrequenz, Tag/Stunde | `domain/activityFiles.ts:417` | geprüft (22.12.) | – | – |
| D-03 | GPX: mehrere Abschnitte (trkseg) | `domain/activityFiles.ts:452` | behoben (M-D01), Prüffall verlangt den richtigen Wert | – | – |
| D-04 | TCX: Rundensummen und zeitgewichteter Puls | `domain/activityFiles.ts:509` | geprüft (22.12.) | – | – |
| D-05 | FIT: Session-Felder, Skalierung, CRC | `domain/activityFiles.ts:189` | geprüft (22.12.) | – | – |
| D-06 | Zeitgrenzen und Sammelbericht | `domain/activityFiles.ts:610` | geprüft (22.12.) | – | – |
| D-07 | CSV: Zahlen, Dauern, Zeitangaben | `domain/activityImport.ts:99` | geprüft (22.12.) | – | – |
| D-08 | CSV: Dezimalzeichen im Laufimport | `domain/activityImport.ts:84` | geprüft (22.12.) | – | – |
| D-09 | Ortszeit ↔ UTC mit Sommerzeit | `domain/activityImport.ts:154` | geprüft (22.12.) | – | – |
| D-10 | CSV-Abgleich: Distanzeinheit, Kadenz, Pulsgrenzen, Dubletten | `domain/activityImport.ts:212` | geprüft (22.12.) | – | – |
| D-11 | Strong/Hevy: lb→kg, Meilen, Zählung | `domain/workoutImport.ts:154` | geprüft (22.12.) | – | – |
| D-12 | RPE → RIR, ganze Stufen | `domain/workoutImport.ts:204` | geprüft (22.12.) | – | – |
| D-13 | RPE 9,5 → RIR | `domain/workoutImport.ts:204` | behoben (M-D03), Prüffall verlangt den richtigen Wert | – | – |
| D-14 | Intervalluhr: Phasen, Gesamtzeit, Zustand | `domain/workoutClock.ts:117` | geprüft (22.12.) | – | – |
| D-15 | Uhranzeige und Signale | `domain/workoutClock.ts:168` | geprüft (22.12.) | – | – |
| D-16 | Laufende Einheit: Dauer, Pausen, vergessen | `domain/activeWorkout.ts:130` | geprüft (22.12.) | – | – |
| D-17 | Freie Einheit: Sätze, Wiederholungen, Pause | `domain/freeSession.ts:29` | geprüft (22.12.) | – | – |
| D-18 | Cockpit-Signale 7 gegen 28 Tage, Datenlücken | `domain/cockpit.ts:100` | geprüft (22.12.) | – | – |
| D-19 | Übersicht, Wirkungsbericht, Entscheidungsfenster | `domain/cockpit.ts:208` | geprüft (22.12.) | `typical_error_percent` | 28 |
| D-20 | Montagsbericht: Countdown, nächste Messung, leer | `domain/mondayBrief.ts:31` | geprüft (22.12.) | – | – |
| D-21 | Wochenziel: vier Fenster und Abweichung | `domain/weeklyPlan.ts:35` | geprüft (22.12.) | – | – |
| D-22 | Verfügbarkeit und Neuzugänge | `domain/availability.ts:73` | geprüft (22.12.) | – | – |
| D-23 | Abdeckung, Dimensionszeilen, Veränderungen, Stufen | `domain/performanceView.ts:61` | geprüft (22.12.) | – | – |
| D-24 | Tempo je 100 m/km und Perzentil «von 100» | `domain/meaning.ts:89` | geprüft (22.12.) | – | – |
| D-25 | Begrenzer, Stärken, nächster Termin, Empfehlungen | `domain/insights.ts:88` | geprüft (22.12.) | – | – |
| D-26 | Fälligkeit, Überfälligkeit, Intervallvorschlag | `domain/reminders.ts:39` | geprüft (22.12.) | – | – |
| D-27 | Mengenangaben, Dosisgrenzen, Entlastungswoche, Montag | `domain/library.ts:40` | geprüft (22.12.) | – | – |
| D-28 | Vorbelegte Wiederholungen bei «AMRAP−2» | `domain/library.ts:530` | behoben (M-D04), Prüffall verlangt den richtigen Wert | – | – |
| D-29 | Ersatzübungen und Passung | `domain/library.ts:464` | geprüft (22.12.) | – | – |
| D-30 | Planvorlagen: Fassungen und Grenzen | `domain/planLibrary.ts:24` | geprüft (22.12.) | – | – |
| D-31 | Muskelstufen | `domain/muscleMap.ts:13` | geprüft (22.12.) | – | – |
| D-32 | Kiosk: bester gültiger Versuch je Test | `domain/kiosk.ts:66` | geprüft (22.12.) | – | – |
| D-33 | Open Food Facts: kcal, mg, Abrufrate | `lib/openFoodFacts.ts:104` | geprüft (22.12.) | – | – |
| D-34 | Jahreskarte: Balken und Radar | `lib/performanceCard.ts:88` | geprüft (22.12.) | – | – |
| D-35 | Zeitzonen und VTIMEZONE | `lib/export/timeZone.ts:62` | geprüft (22.12.) | – | – |
| D-36 | Kalenderdatei | `lib/export/ics.ts:161` | geprüft (22.12.) | – | – |
| D-37 | Winkel in Ebene und Raum | `domain/skeleton/geometry.ts:72` | geprüft (22.12.) | – | – |
| D-38 | Quantil, MAD, Mittel, RMS | `domain/skeleton/stats.ts:7` | geprüft (22.12.) | – | – |
| D-39 | Lokales Polynom, Lücken, Ausreisser | `domain/smoothing.ts:94` | geprüft (22.12.) | – | – |
| D-40 | Rauschen, Savitzky–Golay, Maximumschwelle, Blickwinkel | `domain/biomech/measure.ts:119` | geprüft (22.12.) | – | – |
| D-41 | Scheitelwert einer Kurve | `domain/biomech/measure.ts:177` | geprüft (22.12.) | – | – |
| D-42 | Einmessung aus künstlichen Punkten | `domain/biomech/calibration.ts:122` | geprüft (22.12.) | – | – |
| D-43 | Frontalansicht: Frequenz, Beckenbewegung | `domain/gaitFrontal.ts:61` | geprüft (22.12.) | – | – |
| D-44 | Kameraansicht und Beinfrequenz | `domain/gaitView.ts:65` | geprüft (22.12.) | – | – |
| D-45 | Satz verdichten: Mittel, SD, VK, Spannweite | `domain/motionRecord.ts:256` | geprüft (22.12.) | – | – |
| D-46 | Band «Wert ± x» im Bewegungsverlauf | `domain/motionRecord.ts:464` | behoben (M-D05), Prüffall verlangt den richtigen Wert | – | – |
| D-47 | Änderung des Bewegungsumfangs im Satz | `domain/motionRecord.ts:275` | behoben (M-D06), Prüffall verlangt den richtigen Wert | – | – |
| D-48 | Seitenunterschied: Differenz | `domain/motionRecord.ts:237` | geprüft (22.12.) | – | – |
| D-49 | Seitenunterschied: Band bei n = 2 | `domain/motionRecord.ts:241` | behoben (M-D07), Prüffall verlangt den richtigen Wert | – | – |
| D-50 | Verlauf und Phasenvergleich gegen eigene Streuung | `domain/motionRecord.ts:579` | geprüft (22.12.) | – | – |
| D-51 | Speichergrenzen und Zählungen | `domain/motionRecord.ts:366` | geprüft (22.12.) | – | – |
| D-52 | Hantelbahn-/Gangwerte beim Speichern | `domain/motionRecord.ts:775` | geprüft (22.12.) | – | – |
| D-73 | Montagsbericht: Formstand und Befund; athleteToday; Bedeutungszeilen ausser Perzentil | `domain/mondayBrief.ts` | offen: Setzen auf Kennzahlen anderer Teile auf; hier nicht nachgerechnet. | – | – |
| D-86 | Eingabe Minuten:Sekunden | `components/ui/DurationField.tsx` | offen: Umrechnung steckt in der Komponente (push), nicht als reine Funktion erreichbar. | – | – |
| D-87 | library.ts: materializePlan, auditPlan, Übungsfilter, Satzfelder | `domain/library.ts` | offen: Zuordnung/Filter, in diesem Durchgang nicht nachgerechnet. | – | – |
| D-53 | Wiederholungszählung | `domain/repCounter.ts` | offen: Erkennung aus Bildern: ohne Referenzaufnahmen mit bekanntem Ergebnis gibt es keinen unabhängigen Sollwert | – | – |
| D-54 | Gangsignale (Ereigniserkennung) | `domain/gaitSignals.ts` | offen: Erkennung aus Bildern: ohne Referenzaufnahmen mit bekanntem Ergebnis gibt es keinen unabhängigen Sollwert | – | – |
| D-55 | Bewegungsmodelle | `domain/motionModels/` | offen: Erkennung aus Bildern: ohne Referenzaufnahmen mit bekanntem Ergebnis gibt es keinen unabhängigen Sollwert | – | – |
| D-61 | Ausführungshinweise | `domain/feedback/` | offen: Erkennung aus Bildern: ohne Referenzaufnahmen mit bekanntem Ergebnis gibt es keinen unabhängigen Sollwert | – | – |
| D-74 | Merkmale der Biomechanik | `domain/biomech/compute.ts` | offen: Erkennung aus Bildern: ohne Referenzaufnahmen mit bekanntem Ergebnis gibt es keinen unabhängigen Sollwert | – | – |
| D-75 | Kamera, Bildqualität, Verzögerung | `lib/camera/` | offen: Erkennung aus Bildern: ohne Referenzaufnahmen mit bekanntem Ergebnis gibt es keinen unabhängigen Sollwert | – | – |
| E-01 | Last des Reduktionssatzes | `domain/setFormats.ts:44` | geprüft (22.12.) | – | – |
| E-02 | Satzformen: Wiederholungen, Pausen, Anteile | `data/setFormats.ts:23` | geprüft (22.12.) | – | – |
| E-03 | Satzform anwenden | `domain/setFormats.ts:68` | geprüft (22.12.) | – | – |
| E-04 | Satzform lösen und Last weitergeben | `domain/setFormats.ts:113` | geprüft (22.12.) | – | – |
| E-05 | Summe «x von y Wiederholungen» | `domain/setFormats.ts:131` | geprüft (22.12.) | – | – |
| E-06 | Supersatz: Reihenfolge und Pause (zusammenstehende Gruppen) | `domain/superset.ts:73` | geprüft (22.12.) | – | – |
| E-07 | Supersatz verbinden und lösen | `domain/superset.ts:38` | geprüft (22.12.) | – | – |
| E-08 | Verbinden nach oben bei bestehendem Paar | `domain/superset.ts:54` | behoben (M-E01), Prüffall verlangt den richtigen Wert | – | – |
| E-09 | Freies Training: Paare und Entfernen | `domain/freeSession.ts:32` | geprüft (22.12.) | – | – |
| E-10 | Kampfrunde: Seite, Aktionen, Masse, Notiz | `domain/fightLog.ts:59` | geprüft (22.12.) | – | – |
| E-11 | Freigabestand je Aufgabe | `domain/returnToTraining.ts:59` | geprüft (22.12.) | – | – |
| E-12 | Reaktion eintragen | `domain/returnToTraining.ts:71` | geprüft (22.12.) | – | – |
| E-13 | Uhr mit Blöcken, Blockpause, Auslaufen | `domain/workoutClock.ts:155` | geprüft (22.12.) | – | – |
| E-14 | Grenzen der neuen Felder, Stufen lesen | `domain/workoutClock.ts:128` | geprüft (22.12.) | – | – |
| E-15 | Angetippte Schritte und Abschluss-Wiederholungen | `domain/workoutClock.ts:196` | geprüft (22.12.) | – | – |
| E-16 | Geschaffte Runden, offene Minuten, Strecke | `domain/clockResult.ts:29` | geprüft (22.12.) | – | – |
| E-17 | Uhrformate: Zahlen und Gesamtzeit | `data/clockFormats.ts:39` | geprüft (22.12.) | – | – |
| E-18 | Beweglichkeit: Einteilung und Hinweise | `data/mobility.ts:46` | geprüft (22.12.) | – | – |
| E-19 | Athlet der Einheit, Plan-Notiz, Fehlzuordnung | `domain/activeWorkout.ts:226` | geprüft (22.12.) | – | – |
| E-20 | Nachholen nach Blockende; neuer Block | `domain/trainingBlock.ts:245` | geprüft (22.12.) | – | – |
| E-21 | Widerruf-Listen, Testtag-Grenze, Satzfelder | `domain/healthLists.ts:17` | geprüft (22.12.) | – | – |
| E-22 | Supersatz nach Lösen der mittleren Übung | `domain/superset.ts:74` | behoben (M-E02), Prüffall verlangt den richtigen Wert | – | – |
| E-23 | Uhr: trainierte Zeit, Tagebuchminuten, Zeit-Notiz «auf Zeit» | `features/workout/ClockScreen.tsx:110` | offen: Steckt in der Komponente, nicht als reine Funktion erreichbar. | – | – |
| E-24 | Vergessene Einheit bei Trainer mit mehreren Athleten | `features/workout/saveForgotten.ts:17` | offen: Braucht Speicher und Sprachdaten; nur gelesen. | – | – |
| F-01 | Hinweis zum Sprungprofil: Zusatzlast unter 25 % des Körpergewichts | `domain/entryHints.ts` | geprüft (22.12.) (23.12.), 2 Grenzfälle | – | – |
| F-02 | Hinweis: Puls nach einer Minute höher als am Ende | `domain/entryHints.ts` | geprüft (22.12.) (23.12.), 2 Grenzfälle | – | – |
| F-03 | Fliegende 20 m aus zwei Zwischenzeiten | `domain/flyingSplits.ts` | geprüft (22.12.) (23.12.), 2000 Zufallspaare | – | – |
| F-04 | Stufen der Gruppengrösse (30, 50, 120, 200, 400) | `domain/groupSize.ts` | geprüft (22.12.) (23.12.), alle Grenzen | – | – |
| F-05 | Viertel der Gruppe | `domain/groupSize.ts` | geprüft (22.12.) (23.12.), alle Grenzen | – | – |
| F-06 | 95-%-Bereich eines Rangs (Wilson) | `domain/rankDisplay.ts` | geprüft (22.12.) (23.12.), 500 Fälle gegen die quadratische Gleichung | – | – |
| F-07 | Rang nur auf Marken der Quelle, sonst Spanne | `domain/rankDisplay.ts` | geprüft (22.12.) (23.12.), Ränge 10 bis 90 gegen fünf Marken | – | – |
| F-08 | Seitenunterschied beim 505 gegen die eigene Schwankung | `domain/sideDifference.ts` | geprüft (22.12.) (23.12.), Fehlalarm 4,1 % in 6000 Reihen | – | – |
| F-09 | Termin der nächsten Messung am Ergebnis | `domain/outlook.ts` | offen: abweichend (S-5) | – | – |
| F-10 | Abstand zum Ziel gegen die Schwankung | `domain/evaluation.ts` | geprüft (22.12.) (23.12.), Fehlalarm 4,5 % in 2000 Reihen | – | – |
| F-11 | Grenzen berechneter Werte beim Import | `domain/derivedLimits.ts` | geprüft (22.12.) (23.12.), 39 Tests, 51 682 zufällige gültige Eingaben | – | – |
| F-12 | Vorbehalt «nicht ausbelastet» unter RPE 8 | `domain/testEffort.ts` | geprüft (22.12.) (23.12.), RPE 7, 7,9 und 8 | – | – |
| F-13 | Tragetest: Last und Strecke passen zur Durchführung | `domain/variantCheck.ts` | geprüft (22.12.) (23.12.), 5 Fälle | – | – |
| F-14 | Mehrfachsprung: Index passt zu Höhe und Kontaktzeit | `domain/variantCheck.ts` | geprüft (22.12.) (23.12.), Höhen 5 bis 60 cm | – | – |
| F-15 | Bosco: mittlere Flugzeit ab 1 s ist ein Eingabefehler | `domain/resultCaveats.ts` | geprüft (22.12.) (23.12.), 0,99, 1,00 und 1,01 s | – | – |
| F-16 | Gespeicherte Werte nach heutiger Regel, Toleranz 0,002 | `domain/storedRules.ts` | geprüft (22.12.) (23.12.), Abweichung 0, 0,0019 und 0,0021 | – | – |
| F-17 | Gewichtsklassen im Kraftdreikampf, unter 120 Personen nur der Median | `data/referenceBase/openpowerlifting.ts` | geprüft (22.12.) (23.12.), 5 Klassengrenzen; Median-Regel nur gelesen | – | – |
| F-18 | Bekannte und unbekannte Tageslast, letzter abgeschlossener Tag, Wochenlast | `domain/diary.ts` | geprüft (22.12.) (23.12.), 600 Zufallstagebücher | – | – |
| F-19 | Fehlende Tage im Lastvergleich | `domain/diary.ts` | geprüft (22.12.) (23.12.), 600 Zufallstagebücher | – | – |
| F-20 | CS verworfen unter 70 % des Tempos im längsten Lauf | `domain/fieldPhysiology.ts` | geprüft (22.12.) (23.12.), 2000 Laufpaare | – | – |
| F-21 | Punkte des Sprungprofils, Mindestabstand 0,5 cm | `domain/fieldPhysiology.ts` | geprüft (22.12.) (23.12.), 4 Grenzfälle | – | – |
| F-22 | Lauf über VDOT 90 gilt als Messfehler | `domain/runMetrics.ts` | geprüft (22.12.) (23.12.), 5 km knapp darüber und darunter | – | – |
| F-23 | SJFT-Index unter 6,9 gilt als Eingabefehler | `domain/referenceSelection.ts` | geprüft (22.12.) (23.12.), Herleitung ergibt 6,91 | – | – |
| F-24 | Ersatz falsch gelesener Strecken (Faktor 1000) | `domain/activityImport.ts` | geprüft (22.12.) (23.12.), 2 Fälle | – | – |
| F-25 | Eingabefehler über 1 s Flugzeit je Sprung | `domain/validation.ts` | geprüft (22.12.) (23.12.), 0,99, 1,00 und 1,01 s | – | – |
| F-26 | Gemessene Achsen ohne Einstufung verhindern den Gesamtwert | `domain/performanceScore.ts` | geprüft (22.12.) (23.12.), 3 Fälle | – | – |
| F-27 | Heatmap: gemessene Achsen ohne Einstufung | `domain/groupHeatmap.ts` | geprüft (22.12.) (23.12.), 2 Fälle | – | – |
| F-28 | Messungen in anderer Ausführung neben dem Ziel | `domain/testGoal.ts` | geprüft (22.12.) (23.12.), 1 Fall | – | – |
| F-29 | Zahl der erfassten Kampfrunden | `domain/protocolMatch.ts` | geprüft (22.12.) (23.12.), 1 Fall | – | – |
| F-30 | Untergrenze der Kohlenhydrate über 150 min als eigene Setzung | `domain/fueling.ts` | geprüft (22.12.) (23.12.), 150 und 151 min | – | – |
| F-31 | Dezimalzeichen einer Datei erkennen | `domain/activityImport.ts` | geprüft (22.12.) (23.12.), 8 Schreibweisen; Erkennung über mehrere Werte nur gelesen | – | – |
| F-32 | Bildabstand bei Bildausfall | `domain/gaitTimebase.ts` | geprüft (22.12.) (23.12.), 3 Zeitreihen | – | – |
| F-33 | Rauschen für das Fehlerband beim Gang, Obergrenze 25 px | `domain/gaitSynthetic.ts` | offen: Regel gelesen, nicht gerechnet | – | – |
| F-34 | Ableseschritt beim Leistungserhalt | `domain/durability.ts` | offen: Regel gelesen, nicht gerechnet | – | – |
| F-35 | Form erst ab 28 Tagen Verlauf | `domain/runMetrics.ts` | offen: Regel gelesen, nicht gerechnet | – | – |
| F-36 | Langsamere Seite beim 505 | `data/testCatalog*.ts` | offen: Formel gelesen, nicht gerechnet | – | – |
| F-37 | Griffkraft als Mittel beider Hände | `data/testCatalog*.ts` | offen: Formel gelesen, nicht gerechnet | – | – |

## C. Kennzahlen im Testkatalog ohne Registereintrag

Hilfsliste für den Abgleich, keine vierte Zählung der Formeln: 74 Haupt- und abgeleitete Kennzahlen des Katalogs, die das Register nicht führt.

| Schlüssel | Tests | Externer Schlüssel |
|---|---|---|
| `asymmetryPercent` | `side_plank_endurance`, `eccentric_adductor_strength`, `isometric_adduction_single_leg`, `pistol_squat_test`, `copenhagen_adductor_hold`, `single_leg_hamstring_bridge` | 86 |
| `avg_jump_height_cm` | `repeated_jump_15s` | 59 |
| `avg_pace_s_per_500m` | `row_2000m`, `row_1000m`, `ski_erg_1000m`, `row_500m` | 51 |
| `avg_pace_s_per_km` | `run_1_5_mile`, `run_5k`, `run_10k`, `threshold_run_30min`, `brick_bike_run`, `hr_drift_test`, `run_2_mile` | 62 |
| `avg_velocity_m_s` | `sprint_10m`, `sprint_20m`, `sprint_30m`, `sprint_40yd`, `flying_sprint_20m` | 57 |
| `avgPowerW` | `wingate_30s` | – |
| `calories` | `assault_bike_10min_cal` | – |
| `calories_per_minute` | `assault_bike_10min_cal` | 56 |
| `climb_meters_total` | `rope_climb` | 76 |
| `criticalPowerW` | `critical_power_test` | – |
| `css_speed_m_s` | `swim_css_test` | 84 |
| `distanceM` | `cooper_12min`, `standing_broad_jump`, `threshold_run_30min`, `five_bound_test`, `seated_med_ball_throw` | – |
| `durationSeconds` | `row_2000m`, `illinois_agility`, `sprint_10m`, `sprint_20m`, `sprint_30m`, `sprint_40yd`, `shuttle_5_10_5`, `t_test_agility`, `run_1_5_mile`, `run_5k`, `fran`, `grace`, `murph`, `grip_hang_time`, `plank_hold`, `farmers_carry`, `sled_push`, `sled_drag`, `stair_climb`, `loaded_march`, `wall_balls_75`, `burpee_broad_jump_80m`, `row_1000m`, `run_10k`, `swim_100m`, `swim_400m`, `brick_bike_run`, `ski_erg_1000m`, `crawl_30m`, `obstacle_course_sim`, `uphill_run_test`, `downhill_run_test`, `swim_100m_backstroke`, `swim_100m_breaststroke`, `swim_100m_butterfly`, `gi_grip_hang`, `sprint_drag_carry`, `run_2_mile`, `judogi_chin_up_hold`, `mcgill_flexor_endurance`, `side_plank_endurance`, `trunk_extension_endurance`, `reactive_agility_test`, `ksat_karate`, `fencing_endurance_test`, `shuttle_5x5m`, `lunge_time`, `pencak_silat_agility`, `marathon_finish_time`, `swim_50m`, `triathlon_sprint_time`, `triathlon_olympic_time`, `row_500m`, `run_1000m`, `hyrox_half_sim`, `gpp_circuit`, `bronco_shuttle_1200m`, `flying_sprint_20m`, `wall_sit_hold`, `copenhagen_adductor_hold`, `sandbag_lunges_100m`, `casualty_drag_20m`, `shuttle_4x10m` | 85 |
| `efficiency_w_per_bpm` | `submax_efficiency_bike` | 81 |
| `f0_n_per_kg` | `fv_profile_jump` | 98 |
| `ftp_watt_per_kg` | `ftp_20min` | 67 |
| `grade_percent` | `uphill_run_test`, `downhill_run_test` | 79 |
| `grip_asymmetry_percent` | `grip_strength` | 65 |
| `grip_mean_kg` | `grip_strength` | – |
| `grip_relative` | `grip_strength` | 64 |
| `gripKg` | `grip_strength` | – |
| `hopDistanceCm` | `single_leg_hop` | 87 |
| `hr_drift_percent` | `hr_drift_test` | 80 |
| `hrDropBpm` | `hr_recovery_60s` | 95 |
| `jumpHeightCm` | `countermovement_jump`, `squat_jump`, `vertical_jump_reach`, `approach_vertical_jump` | – |
| `level` | `beep_test_20m` | – |
| `limbSymmetryIndex` | `single_leg_hop` | 88 |
| `load_relative` | `farmers_carry`, `sled_push`, `sled_drag`, `stair_climb`, `loaded_march`, `sandbag_lunges_100m`, `casualty_drag_20m` | 66 |
| `load3RmKg` | `deadlift_3rm_aft` | – |
| `loadKg` | `bear_complex` | – |
| `meanJumpHeightCm` | `multiple_jump_test` | – |
| `meanSprintTimeS` | `repeated_sprint_ability` | 89 |
| `peak_power_w_per_kg` | `countermovement_jump`, `squat_jump`, `vertical_jump_reach` | 58 |
| `peakForceN` | `peak_punch_force`, `tethered_swim_30s`, `whole_body_isometric_force`, `eccentric_adductor_strength`, `isometric_adduction_single_leg`, `isometric_mid_thigh_pull` | 91 |
| `peakPowerW` | `ramp_test_bike`, `peak_power_5s`, `repeated_sprint_bike`, `row_30s_power` | – |
| `peakTorqueNm` | `trunk_peak_torque` | – |
| `pmaxW` | `fv_profile_ergometer` | – |
| `pmaxWkg` | `force_velocity_jump_profile` | – |
| `punchPowerWkg` | `powerkube_punch_power` | – |
| `reboundHeightCm` | `drop_jump_rsi` | 97 |
| `relative_strength_bw` | `back_squat_1rm`, `deadlift_1rm`, `bench_press_1rm`, `clean_and_jerk_1rm`, `snatch_1rm`, `bear_complex`, `overhead_press_1rm`, `clean_1rm` | 53 |
| `reps` | `pull_up_max_reps`, `repeated_throws_30s`, `punch_test_60s`, `kick_test_60s`, `uchi_komi_fitness_test`, `jjapt`, `punch_test_180s`, `fatigue_circuit_4x30s`, `rope_climb`, `rope_skipping_3min`, `hand_release_push_up`, `judogi_chin_up_reps`, `chin_up_max_reps`, `modified_push_up_test`, `plyo_push_up_10s`, `pistol_squat_test`, `dips_max_reps`, `inverted_row_max_reps`, `single_leg_hamstring_bridge`, `burpee_test_3min`, `sprawl_test_60s` | 75 |
| `reps_per_minute` | `cindy_20min_amrap`, `uchi_komi_fitness_test`, `punch_test_180s`, `rope_skipping_3min` | 55 |
| `round_decay_percent` | `combat_rounds` | 73 |
| `rounds` | `cindy_20min_amrap`, `grappling_circuit_5min` | – |
| `rsaDecrementPercent` | `repeated_sprint_ability` | 90 |
| `rtMedianMs` | `reaction_simple_tap`, `reaction_choice_tap` | – |
| `run_decay_percent` | `hyrox_simulation` | 71 |
| `run_total_s` | `hyrox_simulation` | 69 |
| `seconds_per_station` | `obstacle_course_sim` | 77 |
| `slowerSideTimeS` | `agility_505` | – |
| `stair_power_w_per_kg` | `margaria_kalamen_stair` | 96 |
| `station_total_s` | `hyrox_simulation` | 70 |
| `strokes_per_100m` | `swim_100m_backstroke`, `swim_100m_breaststroke`, `swim_100m_butterfly` | 82 |
| `successfulAttempts` | `opener_simulation` | – |
| `taaaScore` | `taaa_test` | – |
| `thresholdPaceS100` | `swim_incremental` | – |
| `thresholdSpeed` | `lactate_step_test`, `vt1_talk_test` | – |
| `total_actions` | `combat_rounds` | 72 |
| `total_load_bw` | `weighted_pull_up_1rm` | 61 |
| `total_load_kg` | `weighted_pull_up_1rm` | 60 |
| `total_reps` | `cindy_20min_amrap`, `grappling_circuit_5min` | 54 |
| `total_time_s` | `hyrox_simulation` | 68 |
| `total10RmKg` | `strength_10rm` | 94 |
| `total3RmKg` | `strength_3rm` | 93 |
| `total5RmKg` | `strength_5rm` | 92 |
| `totalDistanceM` | `yo_yo_ir1` | – |
| `totalKicks` | `taikt_kick_test` | – |
| `totalThrows` | `special_judo_fitness_test`, `special_wrestling_fitness_test` | 63 |
| `touches` | `ckcuest` | – |
| `v0_m_s` | `fv_profile_jump` | 99 |
| `vertical_speed_m_per_h` | `uphill_run_test` | 78 |
| `vIftKmh` | `ift_30_15` | – |
| `watts_per_kg` | `row_2000m`, `row_1000m`, `ramp_test_bike`, `peak_power_5s`, `wingate_30s`, `submax_efficiency_bike`, `repeated_sprint_bike`, `row_500m` | 52 |

## D. Die 100 externen Schlüssel

Verglichen auf `eb14f416` (Stand der externen Prüfung) und `a3197399`. Begründung und Abläufe: [EXTERNER-ABGLEICH.md](EXTERNER-ABGLEICH.md).
57 bestätigt, 31 bereits behoben, 4 nur einseitig beobachtet, 6 methodisch strittig, 2 offen. «Bestätigt» heisst: unsere Prüfung kommt zum selben Ergebnis, auch wenn es keinen Mangel gibt. Bei 29 Schlüsseln bleibt am 23.12. noch etwas zu tun.

| Nr. | Schlüssel | Rechenwege | Betrifft | Unser Befund | Gleich? | Gefunden | Entscheidung | Heute noch Mangel |
|---|---|---|---|---|---|---|---|---|
| 00 | `one_rm_kg` | B-01, B-06, C-50 | Beschreibung | Direkter Einer zählt als bewegte Last, darüber Epley. Der Registertext nennt den Einzelfall inzwischen | ja | selbst, vor dem Paket | bereits behoben | nein |
| 01 | `vo2max_ml_kg_min` | A-72, B-19, B-20 | – | Cooper und Léger rechnen richtig; zwei Schätzverfahren, die getrennt bleiben | ja | – | bestätigt | nein |
| 02 | `peak_power_w` | B-10a, B-11 | Verfahren | Beim Sprung mit Anlaufschritt wurde die Standsprung-Gleichung benutzt; heute dort keine Watt | ja | selbst, vor dem Paket | bereits behoben | nein |
| 03 | `sjft_index` | B-37 | – | Pulssumme durch Würfe stimmt; ohne Würfe kein Index | ja | – | bestätigt | nein |
| 04 | `ftp_watt` | B-26a | – | 95 % der 20-Minuten-Leistung, als Schätzung bezeichnet | ja | – | bestätigt | nein |
| 05 | `grip_score` | B-45 | Nutzung | Punktgrenzen ohne Quelle; der Wert ist seit dem 23.12. ausgeblendet | ja | selbst, vor dem Paket | bereits behoben | nein |
| 06 | `fight_endurance_score` | B-46 | Verfahren | Nimmt den besseren von zwei Kampftests mit verschiedenem Ablauf; ein zusätzlicher Ringertest hebt 50 auf 75 Punkte. Auf keinem Bildschirm | ja | erst durch den Abgleich | bestätigt | ja |
| 07 | `run_economy_score` | B-47 | Nutzung | Temporelation, keine Laufökonomie; ausgeblendet | ja | selbst, vor dem Paket | bereits behoben | nein |
| 08 | `bike_threshold_score` | B-26b | Nutzung | Punktgrenzen ohne Quelle; ausgeblendet. Eine negative Masse lässt sich nicht eingeben | teilweise | selbst, vor dem Paket | bereits behoben | nein |
| 09 | `swim_technique_score` | B-24b | Nutzung | Punktgrenzen ohne Quelle; ausgeblendet | ja | selbst, vor dem Paket | bereits behoben | nein |
| 10 | `fatigue_index_percent` | B-38a, B-38b, B-39, B-40a, B-40b, B-40c, B-41 | Eingabe | 4 × 30 s rechnet heute erster gegen letzten Abschnitt. Schlag- und Tritttest: Sind die ersten 30 s grösser als das Ganze, fehlt der Index ohne Hinweis | teilweise | Rechnung selbst, fehlender Hinweis erst durch den Abgleich | bestätigt | ja |
| 11 | `load_spike` | C-03 | – | Verglichen werden nur ganz bekannte Wochen, ungerundet; Zahl der Wochen genannt | ja | selbst, vor dem Paket | bereits behoben | nein |
| 12 | `durability_retention_pct` | C-18, C-19 | Verfahren | Drei und fünf Kampfrunden sind heute zwei Reihen, auch in der Regel zum Rundenabfall | ja | selbst, vor dem Paket | bereits behoben | nein |
| 13 | `fuel_carbs_g_per_kg` | C-40 | – | Spannen wie in der Quelle; die Proteinspanne ist als eigene Festlegung aus Krafttrainingsdaten bezeichnet | ja | – | bestätigt | nein |
| 14 | `fuel_sport_carbs_g_per_kg` | C-39 | – | Umrechnung stimmt; Zuordnung zu Sportarten ist als Übertragung bezeichnet | ja | – | bestätigt | nein |
| 15 | `run_vdot` | C-24, C-25 | Eingabe | Formel stimmt. Bewegungszeit hat Vorrang vor der verstrichenen Zeit, lange Pausen können den Wert heben | ja | erst durch den Abgleich | methodisch strittig | nein |
| 16 | `run_race_riegel` | C-23, C-25 | Beschreibung | Potenzgesetz stimmt. Gerechnet wird wie beim VDOT (15) mit der Bewegungszeit: 10 km in 46:00 bewegt und 50:00 gesamt ergibt 5 km in 22:04 statt 24:00. Der Registertext sagt das nur beim VDOT | ja | Gegenprüfung vom 23.12. | bestätigt | ja |
| 17 | `run_form_banister` | C-28 | Rechnung | Der Startwert mittelt bis zu 28 spätere Tage, frühe Tage ändern sich also nachträglich. Gezeigt wird die Form erst ab 28 Tagen, dann ist der Startwert fest | teilweise | – | methodisch strittig | nein |
| 18 | `run_load` | C-27 | Beschreibung | Eigener Lastwert, so bezeichnet. Fehlt der Ruhepuls, gilt 50: Puls 140 bei Schwelle 170 ergibt 56 je Stunde, mit Ruhepuls 70 wären es 49. Die Datenkarte sagt «angenommen», die Zahl der geschätzten Einheiten zählt diese nicht mit | ja | Gegenprüfung vom 23.12. | bestätigt | ja |
| 19 | `run_threshold_hr` | C-26 | – | Näherung aus einem Lauf, so bezeichnet; heute nur Läufe der letzten 365 Tage | ja | selbst, vor dem Paket | bereits behoben | nein |
| 20 | `run_pace_same_hr` | C-31 | Eingabe | Fehlen die Höhenmeter, gilt der Lauf als flach; am Wert steht das nicht | ja | erst durch den Abgleich | nur einseitig beobachtet | ja |
| 21 | `run_intensity_rules` | C-32 | Rechnung | «Locker ohne Tempovorgabe» gilt als harte Einheit, weil das Wort Tempo vorkommt | ja | erst durch den Abgleich | bestätigt | ja |
| 22 | `fuel_load_level` | C-40 | – | Grenzen stimmen und sind als vorläufig geführt; Zahl der erfassten Tage steht dabei | ja | – | bestätigt | nein |
| 23 | `intra_carbs_g_per_h` | C-41, C-42 | Rechnung | 59 g in 120 min sind 29,5 g je Stunde und gelten nach der Rundung nicht mehr als unter 30 | ja | erst durch den Abgleich | bestätigt | ja |
| 24 | `sweat_rate_l_per_h` | C-41, C-44 | Rechnung | Ohne Trinkmenge heute keine Rate; bei Gewichtszunahme eigener Text statt negativer Rate | ja | selbst, vor dem Paket | bereits behoben | nein |
| 25 | `hrv_rmssd_ms` | C-14 | Rechnung | 59,625 s galten als volle Minute; heute wird ungerundet geprüft | ja | selbst, vor dem Paket | bereits behoben | nein |
| 26 | `sinclair_points` | B-04, B-05 | Rechnung | Der Frauen-Beiwert weicht vom Zyklus 2021–2024 ab (rund 0,06 Punkte). Kennzahl abgeschaltet, deshalb folgenlos | ja | selbst, vor dem Paket | bestätigt | ja |
| 27 | `avg_power_w` | B-21b | – | 2,8 durch Tempo hoch drei stimmt; Leistung zur mittleren Pace | ja | – | bestätigt | nein |
| 28 | `typical_error_percent` | A-04, A-05, A-11, A-21, D-19 | Verfahren | Ein gleichmässiger Anstieg zählt als Streuung: 100/102/104/106 ergibt 1,41 statt 0. Das macht das Urteil vorsichtiger, nicht kühner. Der Registertext «kaum» trifft nur kleine Schritte | ja | erst durch den Abgleich | methodisch strittig | ja |
| 29 | `load_monotony` | C-04, C-28 | Rechnung | Strain wird aus der gerundeten Monotonie gerechnet: 2516 statt 2520 (Tageslasten 60/480/300/0/420/90/600). Lücken gelten nicht mehr als Ruhe | ja | Lücken selbst, Rundung erst durch den Abgleich | bestätigt | ja |
| 30 | `acute_chronic_ratio` | C-05, C-28 | Rechnung | Eine leere laufende Woche ergab 0; heute kein Wert | ja | selbst, vor dem Paket | bereits behoben | nein |
| 31 | `run_volume_jump` | C-30 | – | Eigene Schwelle, so bezeichnet; unvollständige Wochen zählen nicht | ja | selbst, vor dem Paket | bereits behoben | nein |
| 32 | `run_taper_projection` | A-34, C-29 | Verfahren | Der Renntag erhält im Modell noch eine Last. Auf keinem Bildschirm | ja | erst durch den Abgleich | methodisch strittig | nein |
| 33 | `lactate_threshold_4mmol` | B-33 | Rechnung | Fällt das Laktat von 5 auf 4 mmol/l, gilt das als Schwelle, obwohl der Text den ersten Anstieg verlangt. Die Sortierung nach Leistung ist Absicht. Auf keinem Bildschirm | teilweise | erst durch den Abgleich | bestätigt | ja |
| 34 | `readiness_band` | C-09, C-10 | Beschreibung | Untergrenze der Streuung steht inzwischen im Registertext | ja | selbst, vor dem Paket | bereits behoben | nein |
| 35 | `e1rm_block_compare` | C-52 | Beschreibung | «Mindestens eine Wiederholung» ist 1/30 des Blockwerts, bei 90 kg × 5 also 3,5 statt 3 kg. Vorsichtiger als der Text sagt | ja | erst durch den Abgleich | methodisch strittig | nein |
| 36 | `hrv_artifact_rule` | C-15 | Rechnung | 5,042 % ungültige Schläge gingen durch die Rundung noch durch; heute nicht mehr | ja | selbst, vor dem Paket | bereits behoben | nein |
| 37 | `critical_speed_m_s` | B-28a, B-29, B-35, B-36 | Rechnung | Widersprüchliche Strecken bei gleicher Zeit ergaben 3 m/s; heute kein Wert | ja | selbst, vor dem Paket | bereits behoben | nein |
| 38 | `d_prime_m` | B-28b, B-29, B-35, B-36 | – | Beide Verfahren rechnen richtig und bleiben getrennte Tests | ja | – | bestätigt | nein |
| 39 | `cs_see_m` | B-28c | – | Reststreuung um die Gerade stimmt; bei zwei Läufen kein Wert | ja | – | bestätigt | nein |
| 40 | `mas_kmh` | B-30a | – | Strecke durch 300 s stimmt; Näherung | ja | – | bestätigt | nein |
| 41 | `vo2max_ift_ml_kg_min` | A-72, B-30b | Beschreibung | Beiwerte stimmen. Der Text zu ±5 ml/kg/min sagt heute, dass das nicht der Messfehler ist | ja | selbst, vor dem Paket | bereits behoben | nein |
| 42 | `ruffier_index` | B-31a | – | Rechnung stimmt; keine Fitnessklassen | ja | – | bestätigt | nein |
| 43 | `dickson_index` | B-31b | – | Rechnung und Vorzeichen stimmen; eigener Schlüssel | ja | – | bestätigt | nein |
| 44 | `stair_power_w` | B-15 | – | Rechnung stimmt | ja | – | bestätigt | nein |
| 45 | `rsi_m_s` | B-13b, B-17b | – | Rechnung stimmt. Bei doppelter Angabe steht am Ergebnis, dass die Flugzeit zählt | ja | – | bestätigt | nein |
| 46 | `bosco_power_w_per_kg` | B-14 | – | Rechnung stimmt; ohne Kontaktzeit kein Wert | ja | – | bestätigt | nein |
| 47 | `pmax_w_per_kg_fv` | B-16 | Beschreibung | Registertext nennt heute den Bezug auf die Körpermasse | ja | selbst, vor dem Paket | bereits behoben | nein |
| 48 | `speed_reserve_ratio` | B-18b | – | Rechnung stimmt; der Text nennt die Näherung an die Höchstgeschwindigkeit | ja | selbst, vor dem Paket | bereits behoben | nein |
| 49 | `eccentric_utilization_ratio` | B-18a | Verfahren | Aussage zur fehlenden Reliabilität berichtigt. Fehlt bei beiden Sprüngen die Messmethode, wird trotzdem gerechnet, ohne es dort zu sagen | teilweise | Text selbst, unbekannte Methode erst durch den Abgleich | offen | ja |
| 50 | `cs_intensity_domains` | B-34b | Beschreibung | 82,3 % ist ein Gruppenmittel. Der Satz, feste Zonen seien nicht publiziert, ist als Verneinung nicht belegt | ja | erst durch den Abgleich | methodisch strittig | ja |
| 51 | `avg_pace_s_per_500m` | B-21a | – | Alle Wege liefern für dasselbe Tempo denselben Wert | ja | – | bestätigt | nein |
| 52 | `watts_per_kg` | B-21b, B-23g, B-27 | Eingabe | Wingate: ein Mittel von 900 W bei 500 W Spitze wird ohne Hinweis gespeichert | ja | erst durch den Abgleich | bestätigt | ja |
| 53 | `relative_strength_bw` | B-03 | – | Rechnung stimmt; verglichen wird nur innerhalb eines Tests | ja | – | bestätigt | nein |
| 54 | `total_reps` | B-43a, B-43b | Eingabe | Neue Eingaben im Grappling-Zirkel höchstens 2 Restwiederholungen. Ein altes Ergebnis mit 30 zeigt weiter 60 Wiederholungen und bleibt im Eigenvergleich und im Gruppenrang | ja | Eingabe selbst, Altmessung erst durch den Abgleich | bestätigt | ja |
| 55 | `reps_per_minute` | B-38b, B-43d | Eingabe | 1RM-Hinweis bei Zähltests entfernt, auch an gespeicherten Ergebnissen | ja | selbst, vor dem Paket | bereits behoben | nein |
| 56 | `calories_per_minute` | B-43c | Beschreibung | Rechnung stimmt. Dass es die Kalorien der Geräteanzeige sind, steht nicht am Wert | ja | erst durch den Abgleich | nur einseitig beobachtet | ja |
| 57 | `avg_velocity_m_s` | B-22b | Rechnung | 40 Yards sind mit 36,58 statt 36,576 m hinterlegt; Unterschied 0,001 m/s | ja | erst durch den Abgleich | nur einseitig beobachtet | nein |
| 58 | `peak_power_w_per_kg` | B-10b, B-11 | Verfahren | Wie Schlüssel 2: mit Anlaufschritt heute kein Wert | ja | selbst, vor dem Paket | bereits behoben | nein |
| 59 | `avg_jump_height_cm` | B-12 | Eingabe | 5 Sprünge mit 2000 cm Summe ergeben 400 cm im Mittel, ohne Hinweis | ja | erst durch den Abgleich | bestätigt | ja |
| 60 | `total_load_kg` | B-06 | – | Rechnung stimmt; mehrere Wiederholungen gelten als Schätzung und bleiben vom Einer getrennt | ja | – | bestätigt | nein |
| 61 | `total_load_bw` | B-06 | – | Rechnung stimmt | ja | – | bestätigt | nein |
| 62 | `avg_pace_s_per_km` | B-22a, B-23a, B-23b | Eingabe | Koppeltest: Das Feld heisst heute Gesamtzeit; bleibt keine mögliche Laufzeit, gibt es kein Tempo und keinen Vergleich. Alte Messungen verhalten sich gleich. 1,5 Meilen mit 2414 statt 2414,016 m ist belanglos | ja | selbst, vor dem Paket | bereits behoben | nein |
| 63 | `totalThrows` | B-37 | – | Summe stimmt; alle Serien sind Pflicht | ja | – | bestätigt | nein |
| 64 | `grip_relative` | B-08b | Beschreibung | Zählt die rechte Hand, sagt das am Wert aber nicht (40 und 50 kg bei 80 kg ergeben 0,5) | ja | erst durch den Abgleich | bestätigt | ja |
| 65 | `grip_asymmetry_percent` | B-08b | – | Rechnung stimmt und hängt nicht von der Seite ab; beide Hände bleiben einzeln sichtbar | ja | – | bestätigt | nein |
| 66 | `load_relative` | B-08a | Beschreibung | Rechnung stimmt. Beim Tragetest sagt das Feld «Gewicht» nicht, ob eine Hand oder beide gemeint sind | ja | erst durch den Abgleich | bestätigt | ja |
| 67 | `ftp_watt_per_kg` | B-26b | – | Rechnung stimmt; Schätzcharakter wie Schlüssel 4 | ja | – | bestätigt | nein |
| 68 | `total_time_s` | B-32 | Verfahren | Mit und ohne Wechselzeit sind heute zwei Reihen, in Verlauf und Gruppe. Am einzelnen Ergebnis steht nicht, dass die Wechselzeit fehlt | teilweise | Vergleich selbst, fehlende Angabe am Ergebnis erst durch den Abgleich | bestätigt | ja |
| 69 | `run_total_s` | B-32 | – | Summe der acht Läufe stimmt | ja | – | bestätigt | nein |
| 70 | `station_total_s` | B-32 | – | Summe der acht Stationen stimmt | ja | – | bestätigt | nein |
| 71 | `run_decay_percent` | B-32 | – | Rechnung stimmt; die Erklärung nennt Läufe 7–8 gegen 1–2 | ja | – | bestätigt | nein |
| 72 | `total_actions` | B-43f | Eingabe | Runden 1, 2, 3 und 5 ohne Runde 4 gelten als vier Runden und werden mit echten vier verglichen | ja | erst durch den Abgleich | bestätigt | ja |
| 73 | `round_decay_percent` | B-43f | – | Rechnung stimmt; die Erklärung nennt erste gegen letzte Runde | ja | – | bestätigt | nein |
| 74 | `swft_index` | B-37 | Verfahren | Rechnung stimmt. Die Quelle nutzt eine Wurfpuppe, KYDON einen Partner; der Fremdvergleich ist deshalb gesperrt | ja | selbst, vor dem Paket | bereits behoben | nein |
| 75 | `reps` | B-41, B-44a | – | Bei einbeinigen Tests die schwächere Seite, sonst die Zahl; verglichen wird nur je Test | ja | – | bestätigt | nein |
| 76 | `climb_meters_total` | B-43e | Eingabe | 1RM-Hinweis beim Seilklettern entfernt | ja | selbst, vor dem Paket | bereits behoben | nein |
| 77 | `seconds_per_station` | B-23e | – | Rechnung stimmt; der Wert enthält die Wege | ja | – | bestätigt | nein |
| 78 | `vertical_speed_m_per_h` | B-23c | – | Rechnung stimmt | ja | – | bestätigt | nein |
| 79 | `grade_percent` | B-23c, B-23d | Eingabe | 1500 Höhenmeter auf 200 m ergeben 750 %, ohne Hinweis. Offen bleibt, ob die Strecke als Weg oder waagrecht gemeint ist (20,4 statt 20 % bei 100 m auf 500 m) | ja | erst durch den Abgleich | bestätigt | ja |
| 80 | `hr_drift_percent` | B-23f | – | Rechnung stimmt; reine Pulsänderung | ja | – | bestätigt | nein |
| 81 | `efficiency_w_per_bpm` | B-23g | Beschreibung | Heisst «Watt je Herzschlag», ist aber Soll-Watt je Schlag pro Minute; in allen acht Sprachen | ja | erst durch den Abgleich | bestätigt | ja |
| 82 | `strokes_per_100m` | B-24c | Beschreibung | Zahl der Wenden im Text berichtigt. Ob ein Armzug oder ein ganzer Zyklus zählt, steht nicht da | ja | Wenden selbst, Zählweise erst durch den Abgleich | bestätigt | ja |
| 83 | `css_pace_s_100m` | B-24a, B-25 | Eingabe | Ist die 400-m-Zeit kleiner als die doppelte 200-m-Zeit, gibt es keinen Wert mehr, auch nicht bei alten Messungen. Genau doppelt bleibt zulässig | ja | selbst, vor dem Paket | bereits behoben | nein |
| 84 | `css_speed_m_s` | B-24a, B-25 | Eingabe | Wie 83: 201 und 200 s ergaben 200 m/s, heute keinen Wert | ja | selbst, vor dem Paket | bereits behoben | nein |
| 85 | `durationSeconds` | B-44a, B-44b | – | Kürzere Haltezeit stimmt; beide Seiten bleiben gespeichert | ja | – | bestätigt | nein |
| 86 | `asymmetryPercent` | B-44a, B-44b | Rechnung | 0 gegen 0 ergab 0 %; heute kein Seitenunterschied, auch bei alten Messungen | ja | selbst, vor dem Paket | bereits behoben | nein |
| 87 | `hopDistanceCm` | B-44c | – | Die schwächere Seite, heute auch so benannt | ja | selbst, vor dem Paket | bereits behoben | nein |
| 88 | `limbSymmetryIndex` | B-44c | Beschreibung | Heisst heute «Schwächere Seite in % der stärkeren», in acht Sprachen; kein klinischer Index mit Verletzungsseite | ja | selbst, vor dem Paket | bereits behoben | nein |
| 89 | `meanSprintTimeS` | B-42 | – | Mittel stimmt | ja | – | bestätigt | nein |
| 90 | `rsaDecrementPercent` | B-42 | Beschreibung | Rechnung stimmt, ist aber der Abstand zur besten Zeit. «Leistungsabfall über die Sprints» klingt nach erstem gegen letzten | ja | erst durch den Abgleich | bestätigt | ja |
| 91 | `peakForceN` | B-44b | Beschreibung | «Spitzenkraft» zeigt die Kraft der schwächeren Seite | ja | erst durch den Abgleich | bestätigt | ja |
| 92 | `total5RmKg` | B-07 | – | Summe stimmt | ja | – | bestätigt | nein |
| 93 | `total3RmKg` | B-07 | – | Summe stimmt | ja | – | bestätigt | nein |
| 94 | `total10RmKg` | B-07 | Eingabe | Summe stimmt. Die Drückübung ist heute wählbar (Bankdrücken oder andere) und trennt den Vergleich. Welche Kniebeuge es war, fragt KYDON nicht; ein Wechsel fällt nicht auf | ja | erst durch den Abgleich | offen | ja |
| 95 | `hrDropBpm` | B-31c | Eingabe | Steigt der Puls, gibt es keinen Wert, heute mit Hinweis auf vertauschte Eingaben. Ein negativer Wert wird nicht gezeigt | teilweise | selbst, vor dem Paket | bereits behoben | nein |
| 96 | `stair_power_w_per_kg` | B-15 | Nutzung | Die Masse kürzt sich heraus, der Wert ginge auch ohne sie. Vorschlag, kein Fehler | teilweise | – | nur einseitig beobachtet | nein |
| 97 | `reboundHeightCm` | B-13a | Eingabe | Ohne Flugzeit und ohne Sprunghöhe wird gespeichert, ohne die fehlende Angabe zu nennen. Bei doppelter Angabe steht am Ergebnis, was zählt | teilweise | erst durch den Abgleich | bestätigt | ja |
| 98 | `f0_n_per_kg` | B-16 | Eingabe | Mit Vorbehalt und ohne Vergleich. Fehlt zu einer Laststufe die Höhe oder die Last, wird sie weggelassen, ohne es zu sagen | ja | Instabilität selbst, halbe Laststufe erst durch den Abgleich | bestätigt | ja |
| 99 | `v0_m_s` | B-16 | Verfahren | Reagiert stark auf 0,5 cm. Heute immer mit Vorbehalt, ohne Vergleich, Bestleistung und Ziel; ohne deutlichen Höhenverlust kein Wert | ja | selbst, vor dem Paket | bereits behoben | nein |
