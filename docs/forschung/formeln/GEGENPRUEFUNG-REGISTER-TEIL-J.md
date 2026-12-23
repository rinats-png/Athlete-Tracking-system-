# Gegenprüfung Formelregister, Teil J: Doppelrechnungen, Paket 4, Vorschlag HRV-Artefakte

Geprüfter Stand: Produktcode von 461f18dc; wo genannt zusätzlich `origin/cloud/integration` bei 03c1b743. Unabhängige
Gegenprüfung ohne Produktcode. Dies ist keine Abnahme.

Mit den zwölf Schlüsseln dieses Teils sind alle 52 Einträge von 461f18dc einmal geprüft. Der 53. Schlüssel auf der Integration
(`race_station_change`) ist **nicht** geprüft.

## 1. Ergebnis

| Nr. | Schwere | Befund |
|---|---|---|
| J1 | mittel | Sportmodul zeigt die Formeln von ASR/SRR und CMJ/SJ in allen acht Sprachen auf Deutsch |
| J2 | mittel | `vo2max_ift_ml_kg_min`: Gleichung aus Daten Jugendlicher wird ohne Altersgrenze auf jedes Alter angewandt |
| J3 | mittel | `pmax_w_per_kg_fv`: Fast gleiche Sprunghöhen ergeben unmögliche Werte (92,7 W/kg) ohne Hinweis |
| J4 | mittel | Notiz zu Pmax nennt den Messfehler einer anderen Grösse; die Quelle beurteilt Pmax günstiger |
| J5 | mittel | `speed_reserve_ratio` nimmt abgebrochene Läufe, das Sportmodul schliesst sie bei der kritischen Geschwindigkeit aus |
| J6 | klein | `eccentric_utilization_ratio`: «gleicher Tag» ist der UTC-Tag, nicht der Ortstag |
| J7 | klein | `eccentric_utilization_ratio`: «Reliabilität ist nicht publiziert» stimmt nicht mehr |
| J8 | klein | `ruffier_index`: Der Zusammenhang r = −0,40 gehört zum Ruffier-Dickson-Index |
| J9 | klein | `cs_see_m`: Quelle belegt den genannten Standardfehler im Abstract nicht |
| J10 | klein | Zusatzwerte auf der Ergebnisseite ohne Einheit; W/kg gross auf ganze Zahlen gerundet |
| J11 | klein | Unmögliche oder widersprüchliche Eingaben bei Ruffier, Bosco und Drop Jump bleiben ohne Hinweis |
| J12 | klein | Kritische Geschwindigkeit: Testseite und Sportmodul lesen verschiedene Läufe |

Die Grundgleichungen aller zwölf Schlüssel sind im Code so gerechnet, wie das Register sie beschreibt.

## 2. Doppelrechnungen

«gleich» = mit denselben Eingaben gerechnet und übereinstimmend, oder dieselbe Funktion. «abweichend» = andere Regel oder anderes
Ergebnis. «nicht verglichen» = gelesen, aber nicht gerechnet.

**Nicht im Register genannte Abweichungen:** J5, J12, der Prozentwert «typischer Fehler» der Trendgeraden (`analytics.ts:160`)
und HYROX-Abfall gegen Erhalt. Eine weitere vollständige Zweitrechnung wie bei `load_monotony` habe ich nicht gefunden.

| Schlüssel | Stellen | Ergebnis |
|---|---|---|
| one_rm_kg | `lib/metrics/strength.ts:24` (Test, über `derive.ts`) · `domain/training.ts:60` (Trainingslog) | **gleich** ohne RIR und bei RIR 0 (100 kg × 1/2/5/10/12 = 100/106,67/116,67/133,33/140); mit RIR **abweichend**, im Register genannt |
| vo2max_ml_kg_min | `endurance.ts:22` (Cooper), `:65` (Beep); Spiroergometrie als Eingabe | verschiedene Verfahren unter einem Schlüssel, je eine Rechnung |
| peak_power_w | `lib/metrics/index.ts:28` über `derive.ts:77` | eine Rechnung |
| sjft_index, swft_index | `lib/metrics/index.ts:76`; Aufrufe `testCatalogSportSpecific.ts:100`, `testCatalogDocument.ts:59` | **gleich** (eine Funktion) |
| ftp_watt | `testCatalogSportSpecific.ts:496` | eine Rechnung |
| grip_score, fight_endurance_score, run_economy_score | `domain/sportScores.ts:89`, `:118`, `:153` | je eine Rechnung |
| bike_threshold_score, swim_technique_score | `lib/metrics/index.ts:121`, `:144` | je eine Rechnung, abgeschaltet |
| fatigue_index_percent | `lib/metrics/index.ts:96`; `testDeriveShared.ts:28,44`, `testCatalogDocument.ts:194,533`, `testCatalogLibrary.ts:625`, `testCatalogSportSpecific.ts:138,583` | **gleich** (eine Funktion); `testCatalogLibrary.ts:625` rundet zusätzlich auf 0,1 |
| durability_retention_pct | `domain/durability.ts:95` gegen Ermüdungsindex | **gleich** als Ergänzung zu 100 (20→15: 25/75; Rad 900→700: 22,2/77,8). Bei Zunahme 20→22: kein Index, Erhalt 110 |
| – dazu HYROX-Abfall | `testCatalogRaceSim.ts:67` gegen `durability.ts` | **abweichend**: 300→330 s ergibt 10 % Abfall, aber 90,9 % Erhalt. Der eine teilt durch die frühe, der andere durch die späte Zeit |
| – dazu Rundenabfall | `testCatalogRaceSim.ts:110` | **gleich** (25/75) |
| load_spike | `domain/load.ts:172`; gelesen von `LoadScreen.tsx:71`, `insightEngine.ts:347,380` | **gleich** (eine Funktion) |
| – Wochenlast | `diary.ts:132`, `load.ts:60`, `cockpit.ts:155`, `weekReview.ts:44`, `weeklyPlan.ts:43` | **gleich**: 2100 bei vollem Tagebuch; 1800 bei offenem Tag, Lücke oder fehlendem RPE. Die Vergleichswoche (`load.ts`, `readinessContext.ts:163`) endet gestern und gibt bei Lücken keinen Wert: beabsichtigt |
| – Vergleichsbasis | `cockpit.ts:163` gegen `load.ts`, `weekReview.ts`, `readinessContext.ts` | **abweichend**: 1312,5 gegen 1050 bei derselben Reihe. Das Cockpit mittelt 28 Tage samt laufender Woche, die anderen nur die Wochen davor |
| – Vorschau Dauer × RPE | `TrainingScreen.tsx:159`, `WorkoutEditor.tsx:333`, `DiaryScreen.tsx:352` | nicht verglichen (ein Produkt) |
| load_monotony | `load.ts:117`, `runMetrics.ts:297` | **gleich** bei lückenloser Reihe (2,03/2,028); Lücken: Teil I, I1 |
| acute_chronic_ratio | `diary.ts:221`, `runMetrics.ts:288` | **abweichend**: 1,6 (gekoppelt) gegen 2,0 (entkoppelt) bei gleicher Belastung; im Register genannt |
| run_load, run_form_banister, run_taper_projection | `runMetrics.ts:229`, `:251`, `:316` | je eine Rechnung |
| run_volume_jump, run_threshold_hr, run_pace_same_hr, run_intensity_rules | `runMetrics.ts:371`, `:197`, `:439`, `:511` | je eine Rechnung; Zonen auf `RunsDashboard.tsx:588` aus derselben Funktion |
| run_vdot | `runMetrics.ts:63` | eine Rechnung |
| run_race_riegel | `riegel.ts:23`; Aufrufe `runMetrics.ts:83,164`, `startFlow.ts:110` | **gleich**: eine Funktion, beide mit dem Exponenten der Gruppe (`RunsDashboard.tsx:42`) |
| fuel_carbs_g_per_kg, fuel_sport_carbs_g_per_kg | `fueling.ts:87`, `fuel.ts:36` | **abweichend**, beabsichtigt: zwei Fragen, zwei Schlüssel; Proteinband gemeinsam |
| fuel_load_level | `fueling.ts:60` | eine Rechnung |
| intra_carbs_g_per_h | `fueling.ts:119`; Aufruf `fuelPlan.ts:85` | **gleich** (eine Funktion); Turnierplan mit eigenen 30–60 g/h: nicht verglichen |
| sweat_rate_l_per_h | `fueling.ts:145`; Median `fuelPlan.ts:130` | eine Rechnung |
| hrv_rmssd_ms, hrv_artifact_rule | `hrv.ts:134`, `:114` | je eine Rechnung |
| sinclair_points | `strength.ts:92` | eine Rechnung, abgeschaltet |
| avg_power_w | `endurance.ts:89` über `testDeriveShared.ts:18` | eine Rechnung |
| typical_error_percent | `change.ts` (`ownScatter`); Aufrufe `cockpit.ts:207`, `sideDifference.ts:57`, `durability.ts:222`, `insightEngine.ts:314`, `raceSim.ts:122`, `training.ts:239`, `motionRecord.ts:586` | **gleich** (ein Kern) |
| – Trendgerade | `analytics.ts:160` | **abweichend**: gleiche Reihe 100/103/99/101/102 ergibt 1,77 % statt 1,92 %; hier ist es die Reststreuung um die Gerade. Das Feld heisst gleich, auf einem Bildschirm habe ich es nicht gefunden |
| – Gerade und Prognose | `analytics.ts:125`, `formProjection.ts:193` | **gleich** (Wert am Zieltag 68,7 auf beiden Wegen) |
| – Gerade im Diagramm, Kamerarauschen, Ausreisser | `TrendChart.tsx`, `lib/camera/noise.ts:80`, `dataQuality.ts:119` | nicht verglichen (andere Zwecke) |
| lactate_threshold_4mmol | `lib/metrics` | nicht verwendet |
| readiness_band | `readinessContext.ts:150`; `readiness.ts`, Signale in `cockpit.ts` | eine Rechnung; die beiden anderen sind andere Grössen |
| e1rm_block_compare | `training.ts:203`; Aufruf `TrainingScreen.tsx:88` | eine Rechnung |
| critical_speed_m_s, d_prime_m | `fieldPhysiology.ts:81`; `testCatalogFieldV2.ts:95`, `sportModule.ts:162`, `dataQuality.ts:95` | **gleich** bei gleichen Läufen (4,351 m/s; 194,8 m); Laufauswahl **abweichend**: J12 |
| – 3-Minuten-Test | `fieldPhysiology.ts:114` | **abweichend**, im Register genannt |
| cs_see_m | nur `fieldPhysiology.ts:81` | eine Rechnung; das Sportmodul zeigt den Fehler auch ab drei Läufen nicht |
| mas_kmh | `testCatalogFieldV2.ts:156`; gelesen von `combinedMetrics.ts:63` | eine Rechnung |
| vo2max_ift, ruffier_index, dickson_index, stair_power_w, bosco, pmax | `fieldPhysiology.ts`, je ein Aufruf im Testkatalog | je eine Rechnung |
| rsi_m_s | `fieldPhysiology.ts:218`; Kamera `lib/camera/jump.ts:829` ruft dieselbe Funktion | **gleich** je Sprung; die Serie mittelt die Einzelwerte |
| speed_reserve_ratio, eccentric_utilization_ratio | `combinedMetrics.ts`, nur im Sportmodul gezeigt | je eine Rechnung |
| cs_intensity_domains | `fieldPhysiology.ts` | eine Rechnung |

**Bericht, Trainersicht, Fragen an KYDON:** Sie lesen gespeicherte Werte oder den gemeinsamen Vergleich (`changeReport`); eine eigene
Kennzahlformel fand ich nicht. **Edge Functions:** Die Suche nach Rechenausdrücken in `supabase/functions` ergab keine Kennzahlrechnung.
Beides ist gelesen, nicht gerechnet.

## 3. Paket 4 je Schlüssel

| Schlüssel | Referenzrechnung | Rechnung | Text und Anzeige |
|---|---|---|---|
| cs_see_m | 1200/240, 3000/660, 2400/510 → CS 4,305 m/s, D′ 176,8 m, Fehler 34,5 m | stimmt; bei zwei Läufen kein Wert | J9, J10 |
| mas_kmh | 1500 m → 18,0 km/h | stimmt | stimmt; Jahreszahl steht für zwei Arbeiten (siehe unten) |
| vo2max_ift_ml_kg_min | 20,68 km/h, 19,5 J., 68 kg, Mann → 54,2 (Cheng: Mittel 54,05) | Gleichung stimmt; **J2** | **J2**, J10 |
| ruffier_index | 60/120/75 → 5,5 | stimmt | J8, J11 |
| dickson_index | 60/120/75 → 8,0 | stimmt mit der Gleichung bei Sartor | J11 |
| stair_power_w | 75 kg, 1,05 m, 0,5 s → 1545 W | stimmt; 0,1 s Fehler ändert um 25 % | stimmt |
| rsi_m_s | 500 ms Flug, 200 ms Kontakt → 30,66 cm, 1,533 m/s | stimmt | stimmt, J11 |
| bosco_power_w_per_kg | 60 Sprünge, 28 s Flug in 60 s → 21,05 W/kg | stimmt | J10, J11 |
| pmax_w_per_kg_fv | 0/20/40/60 kg: 40/31/24/18 cm, Weg 35 cm, 75 kg → 29,95 W/kg | stimmt; **J3** | **J4**, J10 |
| speed_reserve_ratio | 2,20 s auf 20 m, 1500 m in 5 min → ASR 14,7 km/h, SRR 1,82 | stimmt; **J5** | **J1** |
| eccentric_utilization_ratio | 40/36 cm → 1,11 | stimmt; J6 | **J1**, J7 |
| cs_intensity_domains | CS 4,305 → moderat bis 3,543 m/s | stimmt | stimmt |

**Acht Sprachen:** Alle zwölf Namen, Formeln und Notizen sind vorhanden, vollständig und inhaltlich gleich. «Sehr schwer» ist überall
sinngleich übersetzt. Die Notiz zu `dickson_index` verweist in allen Sprachen auf «siehe ruffier_index»: Dieser technische Schlüssel
steht so im Bericht; dort gehört der Name «Ruffier-Index» hin.

## 4. Befunde im Einzelnen

**J1. Deutsche Formeln in anderen Sprachen (Regel 10).** `SportModuleScreen.tsx:162` und `:179` lesen die Formel direkt aus dem
Register statt aus `formulaText`. Am Bildschirm in allen Sprachen aufgerufen, in de, en, fr und da gelesen: «als MSS dient die mittlere
Geschwindigkeit …» und «CMJ-Höhe / Squat-Jump-Höhe» stehen auch auf der englischen, französischen und dänischen Seite auf Deutsch. Auf
03c1b743 besteht die Stelle weiter. Korrektur: `t('formulaText.….formula')`; die Übersetzungen gibt es schon.

**J2. VO2max aus dem 30-15 IFT steigt mit dem Alter.** Die Gleichung enthält + 0,0586 · Alter · V − 0,741 · Alter. Ab 12,6 km/h
wächst das Ergebnis deshalb mit jedem Lebensjahr. Bei 20 km/h, 75 kg, Mann:

| Alter | 14 | 16,2 | 20 | 30 | 40 | 50 | 60 |
|---|---|---|---|---|---|---|---|
| VO2max | 50,1 | 51,1 | 52,7 | 57,0 | 61,3 | 65,6 | 69,9 |

Aufgestellt ist sie an 59 jungen Spielern von 16,2 ± 2,3 Jahren (Buchheit 2008). Cheng 2025 (Volltext) nennt den Alter-mal-Tempo-Term
vor allem für Heranwachsende wichtig und fand schon mit 19,5 Jahren im Mittel 4,08 ml/kg/min zu viel (Übereinstimmungsgrenzen −1,41 bis
9,56). Mit 50 Jahren zeigt die App «65,62» ohne Einschränkung. Die kurze Beschreibung nennt «±5» und nicht die einseitige Überschätzung.
Vorschlag: ausserhalb eines belegten Altersbereichs kein Wert. Belegt sind nur diese zwei Gruppen; die genaue Grenze ist eine
Festlegung und als solche zu kennzeichnen. Die Endgeschwindigkeit selbst bleibt davon unberührt.

**J3. Pmax bei fast gleichen Höhen.** Die Gerade wird aus zwei Punkten verlängert, ein kleiner Abstand hebt das Ergebnis stark an:

| Ohne Last / mit Last | Pmax |
|---|---|
| 40 cm / +20 kg 31 cm | 29,5 W/kg |
| 40 cm / +5 kg 39 cm | 47,2 W/kg |
| 40 cm / +20 kg 38 cm | 83,2 W/kg |
| 30 cm / +20 kg 29 cm | 92,7 W/kg |
| 30 cm / +20 kg 30 oder 31 cm | kein Wert |

Erlaubt ist eine Zusatzlast ab 5 kg. Bei 1,2 cm typischem Fehler je Sprung (Lindberg) und Lasten 0/20 kg liegen 90 % der simulierten
Werte zwischen 28,6 und 36,0, bei 0/40 kg zwischen 28,3 und 32,7. Weiter auseinanderliegende Lasten helfen also deutlich. Vorschlag:
Plausibilitätsprüfung mit Hinweis, Grenze als eigene Festlegung.

**J4. Falscher Fehler zu Pmax.** Die Notiz sagt «Grosser Messfehler (Sfv CV 14–30 %, Lindberg 2021)». Sfv ist die Steigung, nicht
Pmax. Im Volltext hat Pmax im Squat Jump mit der hier genutzten Flugzeitmethode CV 4,4 und 5,8 % (ICC 0,97 und 0,93), über alle
Sprungverfahren 3,9 bis 11,5 %. Die Arbeit nennt F0 und Pmax zuverlässig, V0 und Sfv nicht. Das gilt für fünf Lasten bis 80 kg, nicht
für zwei. Zu trennen ist: Pmax mit diesen Zahlen und der Lastbedingung, der grosse Fehler bei v0 (V0-CV dort 8,6 und 11,6 %).

**J5. Tempo-Reserve aus abgebrochenem Lauf.** `latest()` in `combinedMetrics.ts` prüft weder Abbruch noch fragliche Qualität. Ein wegen
Schmerz abgebrochener 5-Minuten-Lauf liefert weiter SRR und ASR. `sportModule.ts:138` schliesst solche Läufe aus. Dieselbe Regel gehört
in beide. Dass 31 Tage Abstand keinen Wert geben, stimmt.

**J6. Gleicher Tag.** `combinedMetrics.ts` vergleicht die ersten zehn Zeichen des Zeitstempels. In Zürich im Sommer: Sprünge um 1:50 und
2:10 Uhr desselben Tages ergeben keinen Wert, Sprünge um 23:50 und 0:10 Uhr verschiedener Tage ergeben einen. Selten, aber mit
`localDay` leicht zu beheben. In anderen Zeitzonen trifft es übliche Trainingszeiten.

**J7. Reliabilität von CMJ/SJ.** Newbould 2025 (Volltext, CC BY): 17 Frauen, zwei Testtage im Abstand von 24–72 Stunden, ICC 0,738
(0,294–0,904), CV 4,4 % (2,9–5,8). «Nicht publiziert» ist in Register, Code und acht Sprachen zu ersetzen. Bei einem typischen
Verhältnis um 1,1 ist das ein Fehler von rund 0,05; das stützt die Entscheidung, nichts zu bewerten.

**J8. r = −0,40.** Sartor 2016 (Volltext) berechnet nur den Ruffier-Dickson-Index. Die Zahl steht beim Ruffier-Index und gehört zu
`dickson_index`; sie bezieht sich auf die absolute VO2max von 81 Gesunden. «Klassengrenzen in der Primärliteratur nicht auffindbar» bleibt vertretbar,
aber Sartor verwendet Klassen (bis 5, 6–10, ab 11) mit Verweis auf eine Zweitquelle und fand nur mässige Übereinstimmung (κ = 0,29).

**J9. Beleg für den Schätzfehler der Geraden.** Galbraith 2014 (Abstract) nennt 0,14 m/s Abweichung gegen das Laufband, nicht den
Standardfehler der eigenen Geraden in Metern. Die Rechnung ist Standardstatistik und richtig; die Quelle belegt den Dreiläufe-Feldtest,
nicht diese Kennzahl. Den Volltext habe ich nicht gelesen.

**J10. Einheiten.** Die Ergebnisseite zeigt «Schätzfehler CS-Gerade 34,53», «Maximalkraft F0 41,17», «Sprunghöhe 30,66» und «VO2max 65,62» ohne
Einheit, weil die Schlüssel in `METRIC_UNITS` (`lib/resultView.ts:13`) fehlen (wie I6). Der grosse Wert rundet W/kg auf ganze Zahlen:
«29 W/kg» neben «29,46», «21 W/kg» neben «21,05».

**J11. Eingaben ohne Hinweis.**
- Ruffier: Belastungspuls 60 unter Ruhepuls 100 ergibt −11 und 1,0.
- Bosco: 10 Sprünge mit 50 s Flugzeit in 60 s ergeben 721,8 W/kg (5 s je Sprung). Auch 50 Sprünge mit 50 s ergeben 144 W/kg.
- Drop Jump: Bei Flugzeit 500 ms und eingetragenen 50 cm wird die Höhe still durch 30,66 cm ersetzt.

**J12. Andere Läufe im Sportmodul.** Es liest nur 1,5 Meilen, 2 Meilen, 5 km und Cooper (`data/sportModules.ts:160`). Der eigene
Critical-Speed-Test, der 3-Minuten-Test, 1000 m und der 5-Minuten-Lauf zählen nicht. Wer den eigentlichen Test macht, sieht im Sportmodul
keine kritische Geschwindigkeit, oder später eine zweite, abweichende aus anderen Läufen. Zudem verlangt das Sportmodul mehr als 60 s
Unterschied, der Test nicht: 240 s/1200 m und 250 s/1240 m ergeben dort 4,00 m/s aus zehn Sekunden Unterschied.

## 5. RSI-Toleranz auf 03c1b743 (`domain/variantCheck.ts`)

Betroffen ist nur der eingetippte Index im Mehrfachsprung-Test, nicht `rsi_m_s`. Gerechnet:

- «Bis 60 cm mindestens 16 % höher und wird immer erkannt» **stimmt**: Bei 60 cm liegt Flugzeit/Kontaktzeit 16,6 % höher. Bei 64 cm sind es
  weniger als 15 %, dort bleibt die Verwechslung unerkannt; das ist für Sprünge dieser Art sehr selten.
- Untere Grenze −15 % und obere Grenze wirken wie beschrieben (geprüft von 10 bis 70 cm).
- Mittel aller Sprünge: keine falsche Warnung bei Streuung je Sprung bis 20 % (5000 simulierte Serien zu zehn Sprüngen, 30 cm).
- Mittel der **fünf besten** Sprünge: falsche Warnung in 0 % bei 10 %, 4,9 % bei 15 % und 36,1 % bei 20 % Streuung. Da nur gewarnt und
  nichts verworfen wird, ist das vertretbar. Der Kommentar «etwas höher» unterschätzt den Fall.

Die 15 % sind eine eigene Festlegung ohne Quelle und sollten so heissen.

## 6. Vorschlag: Artefakterkennung für die HRV-Kurzmessung

**Kurz:** Eine Regel, die an Gesunden für genau eine 60- bis 180-Sekunden-Messung am Morgen geprüft ist, habe ich **nicht** gefunden.
Am ehesten tragfähig ist die altersabhängige Regel von Karlsson 2012: vollständig veröffentlicht, frei lizenziert, an Gesunden geprüft.
Sie behebt das Verwerfen gesunder Messungen, erkennt Extraschläge aber schlechter als das Verfahren von Lipponen & Tarvainen.

### Kandidaten

| Quelle | Gelesen | Lizenz | Prüfgruppe | Eignung |
|---|---|---|---|---|
| Karlsson 2012 | Volltext | CC BY | 140 Gesunde, 1–75 Jahre, 24-h-Holter | Formel vollständig; Kurzmessung nicht geprüft |
| Lipponen & Tarvainen 2019 | nur Abstract, dazu Handbuchseite des Herstellers | Artikel nicht frei; offene Umsetzung unter MIT | Abstract nennt simulierte Fehler und echte Extraschläge, keine Personengruppe | beste Treffer; genaue Formel nicht am Original prüfbar |
| Berntson 1990 | nur Abstract | nicht frei | Menschen und Schimpansen | Formel nicht einsehbar |
| Alcantara 2020 | Volltext | CC BY | 312 sitzend lebende Personen (10, 22, 54 Jahre) | zeigt nur, dass Schwellen das Ergebnis verändern; keine Wahrheit zum Vergleich |
| Itaborahy | nur Abstract | nicht frei | 117 Elite-Athleten | wie Alcantara |

### Regel nach Karlsson

1. Ein Intervall gilt als Ausreisser, wenn |RRᵢ − m| / m > Schwelle, mit m = (vorheriges + folgendes Intervall) / 2.
2. Ausreisser entfernen und auf der verbleibenden Reihe wiederholen, bis nichts mehr entfernt wird, höchstens 20-mal.
3. Schwelle nach Alter A: 20 % + (A − 1)/14 · 20 % bis 15 Jahre, danach 40 % − (A − 15)/60 · 20 % bis 75 Jahre.
   Das sind 40 % mit 15, 38,3 % mit 20, 35 % mit 30, 28,3 % mit 50 Jahren.

Ergebnis der Quelle für RMSSD, 15–24 Jahre: von Hand bereinigt 66,6 ms, unbereinigt 103 ms, unbereinigt und gefiltert 64,9 ms. Bei
1–14 Jahren sinkt der Wert von 64,8 auf 60,1 ms. Nicht in der Quelle und offen: der Bezug am Rand der Reihe, die Grenze von 5 % Artefakten
und die Grenzen 300–2000 ms.

### Verfahren nach Lipponen & Tarvainen

Schwelle = 5,2 × Quartilabweichung der Differenzen von 90 umgebenden Schlägen; dazu Muster (kurz-lang, lang-kurz) und der Vergleich mit dem
Median von zehn umgebenden Intervallen. **Offener Punkt:** Der Hersteller schreibt, der Faktor decke bei Normalverteilung 99,95 % ab. Das trifft
zu, wenn die Quartile der Differenzen selbst gemeint sind (5,2 × 0,6745 = 3,51 Standardabweichungen). Die offene Umsetzung nimmt die Quartile der
**Beträge**; dann sind es 2,2 Standardabweichungen und rund 97 %. Welche Lesart im Artikel steht, ist ohne Volltext nicht zu
klären. Beide sind unten gerechnet. Bei 90 s Messung umfasst das Fenster fast die ganze Reihe.

### Rechnung an den freien Reihen

PhysioNet, RR-Intervalle Gesunder ([10.13026/51yd-d219](https://doi.org/10.13026/51yd-d219), CC BY 4.0): dieselben 29 Personen wie in Teil I, ruhigstes
Viertel der 90-s-Fenster, 6070 Fenster. Je Fenster wurde ein Fehler eingesetzt: Extraschlag, fehlender Schlag oder vorzeitiger Schlag
nach der Vorschrift von Karlsson (30–100 % des Mittels der vier Intervalle davor). «Restfehler» ist die Abweichung des RMSSD danach, 90. Perzentil je
Person. Angegeben ist der Median der Personen.

| Regel | Verworfene Fenster 10–17 J. (20) | 24–55 J. (9) | Vorzeitige Schläge erkannt 10–17 / 24–55 | Restfehler vorzeitiger Schlag 10–17 / 24–55 |
|---|---|---|---|---|
| heute, 20 % vom letzten gültigen | 28,1 % (höchstens 99) | 9,2 % (23) | 86 / 89 % | 5,7 / 10,3 % |
| Karlsson, altersabhängig | 0,0 % (47) | 0,0 % (0) | 68 / 76 % | 7,3 / 23,3 % |
| Karlsson, fest 20 % | 5,7 % (92) | 0,9 % (5) | 82 / 83 % | 6,2 / 8,9 % |
| Lipponen, Quartile der Beträge | 2,3 % (6) | 1,9 % (10) | 83 / 92 % | 3,0 / 2,7 % |
| Lipponen, Quartile der Differenzen | 0,0 % (3) | 0,0 % (1) | 72 / 90 % | 7,4 / 5,5 % |

Fehlende Schläge erkennen alle Regeln zu 100 %, Extraschläge zu 90–100 %. Eine reine Atemwelle von ±180 ms (Periode fünf Schläge) verwirft nur
die heutige Regel, und zwar bei 51 von 90 Schlägen.

**Grenzen:** Neun Erwachsene sind wenig, ausdrückliche Athleten fehlen, die Reihen stammen aus Holter-EKG und nicht aus Brustgurten am Morgen. Echte
Artefakte in den Reihen sind nicht gekennzeichnet; als sauber galten Fenster, die Karlsson mit 40 % und Lipponen beide nicht beanstanden, was
Lipponen begünstigt. Restfehler zählen nur Fenster mit höchstens 5 % Artefakten.

### Empfehlung

1. **Tragfähig jetzt:** Karlsson altersabhängig, weil Formel, Lizenz und Prüfung vollständig vorliegen. Bedingungen: im Register «veröffentlichte Regel, für
   24-Stunden-Aufnahmen Gesunder geprüft, für Kurzmessungen nicht»; ohne Alter kein stiller Ersatzwert; eigene Festlegungen genannt; neue
   Versionsnummer, weil Werte mit früheren nicht vergleichbar sind.
2. **Besser, aber nicht belegt umsetzbar:** Lipponen & Tarvainen, sobald der Artikel rechtmässig vorliegt und die Quartilfrage geklärt ist.
3. Nicht empfohlen: die 20 % nur anzuheben. Dafür gibt es keine Quelle, und vorzeitige Schläge verfälschen dann stärker (Restfehler bei 40 %:
   10,8 / 35,1 %).

Der Wechsel ist eine Entscheidung des Betreibers.

## 7. Quellen

Angaben nach PubMed, soweit dort geführt. **Volltext gelesen:** Cheng 2025 ([10.3389/fphys.2025.1668250](https://doi.org/10.3389/fphys.2025.1668250)), Lindberg 2021
([10.1371/journal.pone.0245791](https://doi.org/10.1371/journal.pone.0245791)), Sartor 2016 ([10.1371/journal.pone.0168154](https://doi.org/10.1371/journal.pone.0168154)),
Karlsson 2012 ([10.1186/1475-925X-11-2](https://doi.org/10.1186/1475-925X-11-2)), in Auszügen Newbould 2025
([10.1371/journal.pone.0306587](https://doi.org/10.1371/journal.pone.0306587)), Sandford & Stellingwerff 2019 ([10.3389/fspor.2019.00028](https://doi.org/10.3389/fspor.2019.00028)) und
Alcantara 2020 ([10.3390/jcm9020325](https://doi.org/10.3390/jcm9020325)).

**Nur Abstract gelesen:**

| Schlüssel | Quelle | Befund |
|---|---|---|
| cs_see_m | Galbraith 2014 ([10.1123/ijspp.2013-0507](https://doi.org/10.1123/ijspp.2013-0507)) | J9 |
| mas_kmh | Dabonneville 2003 ([10.1007/s00421-002-0617-1](https://doi.org/10.1007/s00421-002-0617-1)) | SEM 0,15–0,34 km/h bestätigt |
| mas_kmh | Berthon 1997 ([10.1007/s004210050153](https://doi.org/10.1007/s004210050153); [10.1076/apab.105.7.633.11394](https://doi.org/10.1076/apab.105.7.633.11394)) | zwei Arbeiten: r = 0,94 aus der ersten, «VO2max nicht genau genug» aus der zweiten; im Register trennen |
| vo2max_ift | Buchheit 2008 ([10.1519/JSC.0b013e3181635b2e](https://doi.org/10.1519/JSC.0b013e3181635b2e)) | Gruppe bestätigt; Gleichung über Cheng geprüft |
| stair_power_w | Huskey 1989 ([10.1080/00140138908966857](https://doi.org/10.1080/00140138908966857)), Nedeljkovic 2007 ([10.1007/s00421-007-0401-3](https://doi.org/10.1007/s00421-007-0401-3)) | rund 9 % und Vorteil Schwerer bestätigt |
| rsi_m_s | Markwick 2015 ([10.1123/ijspp.2014-0265](https://doi.org/10.1123/ijspp.2014-0265)) | CV 2,1–3,1 % bestätigt |
| bosco | Bosco 1983 ([10.1007/BF00422166](https://doi.org/10.1007/BF00422166)) | r = 0,95 und 20 W/kg über 60 s bestätigt; Gleichung steht nicht im Abstract |
| pmax | Samozino 2008 ([10.1016/j.jbiomech.2008.07.028](https://doi.org/10.1016/j.jbiomech.2008.07.028)), 2014 ([10.1055/s-0033-1354382](https://doi.org/10.1055/s-0033-1354382)) | Verfahren bestätigt; Pmax = F0 · v0 / 4 über Lindberg geprüft, die Gleichungen je Last nicht am Original |
| speed_reserve_ratio | Sandford 2019 ([10.1123/ijspp.2018-0553](https://doi.org/10.1123/ijspp.2018-0553)), 2021 ([10.1007/s40279-021-01523-9](https://doi.org/10.1007/s40279-021-01523-9)) | Formeln bestätigt; dort MSS über 50 m aus dem Stand (Sandford & Stellingwerff 2019), hier 20 m fliegend: Werte nicht mit den veröffentlichten vergleichbar |
| eccentric_utilization_ratio | McGuigan 2006 ([10.1519/R-19165.1](https://doi.org/10.1519/R-19165.1)) | Formel bestätigt |
| cs_intensity_domains | Hunter 2024 ([10.1123/ijspp.2024-0101](https://doi.org/10.1123/ijspp.2024-0101)), Poole 2016 ([10.1249/MSS.0000000000000939](https://doi.org/10.1249/MSS.0000000000000939)) | 82,3 % (81,1–83,6), 26 Studien, bestätigt; nach Niveau 80,6 bis 84,2 % |
| HRV | Lipponen & Tarvainen 2019 ([10.1080/03091902.2019.1640306](https://doi.org/10.1080/03091902.2019.1640306)), Berntson 1990 ([10.1111/j.1469-8986.1990.tb01982.x](https://doi.org/10.1111/j.1469-8986.1990.tb01982.x)), Itaborahy ([10.1007/s42978-022-00210-z](https://doi.org/10.1007/s42978-022-00210-z)) | siehe Abschnitt 6 |

**Nicht gelesen:** Ruffier 1950, Dickson 1950, Margaria 1966 ([10.1152/jappl.1966.21.5.1662](https://doi.org/10.1152/jappl.1966.21.5.1662), kein Abstract), Kalamen 1968, Young 1995.

## 8. Prüfläufe

Bau von 461f18dc: 81 Prüffälle aus neun Dateien bestanden (Telefon, ein Worker), `npm run lint` ohne Fehler, `checkLocale` für sieben Sprachen ohne
Befund. Dazu acht eigene Bildschirmläufe bei 320 px Breite: kein seitliches Überlaufen. Die eigene Prüfdatei ist wieder entfernt. Der Stand 03c1b743
wurde nicht gebaut; dort sind nur Code gelesen und `variantCheck.ts` gerechnet.
