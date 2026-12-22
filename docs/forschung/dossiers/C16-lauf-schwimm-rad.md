# C16: Lauf-, Schwimm-, Rad- und Triathlontests (FTP, CSS)

Stand 22.12.2026. **KI-Erstlesung, nichts freigegeben.** Quellen: PubMed und Europe PMC (Metadaten, Lizenzfeld, Korrekturvermerke, Volltext-XML).
Lesestand: «Teile» = Methode und/oder Tabellen im Volltext, «Abstract» = nur Abstract, «nein» = nicht gelesen.
Zahlen stehen nur aus CC-BY-Quellen oder aus dem App-Code hier. Die Suche war nicht systematisch (PubMed-Kontingent, wenige Suchstrings je Test);
«nichts gefunden» heißt nicht «existiert nicht».

Nicht in diesem Dossier: Rudern, Ski-Erg, Sprint- und Agilitätstests, HYROX, `vo2max_ergospirometry`, FRIEND-Register.

## 0. Befund 5 aus WISSENSCHAFT.md: geprüft

| Teil | Stand im Code | Bewertung |
|---|---|---|
| FTP-Bänder aus Zwift-Gruppengrenzen (`ftp_20min`) | entfernt mit Commit `d44be59`; nur noch Fundstelle `zwift-pace-groups` («abgelehnt») in `referenceBase/sources.generated.ts` | erledigt. Herkunft aus Zwift selbst nicht nachgeprüft (Seite nicht gelesen) |
| 30-m-Sprint «brianmac» (`sprint_30m`) | im selben Commit entfernt; Fundstelle `brianmac` («lizenz_ungeklaert») | erledigt |
| Cooper-Bänder Männer «1968 JAMA» | in `referencesWithdrawn.ts` (`cooper-1968`, Grund «review»), vergleichen nicht mehr | erledigt. Cooper 1968 hat keinen Abstract und wurde nicht gelesen; die Zuschreibung bleibt ungeklärt |

**Rest:** FTP und 30 m haben keinen Eintrag in `WITHDRAWN_REFERENCES` (anders als Cooper). Alte Ergebnisse mit diesen Regelkennungen
bekommen damit vermutlich keinen Zurückziehungsgrund angezeigt. Nicht in der Oberfläche geprüft.

Für **keinen Test dieses Bereichs** ist derzeit ein Fremdvergleich aktiv (Referenzbasis: nur Griffkraft, SJFT, SWFT).

## 1. Tests und Protokollstand

| Kennung | App-Protokoll (Kurz) | Stand der Fundstellen |
|---|---|---|
| `cooper_12min` | 12 min maximal, Distanz auf 10 m; VO2max = (m − 504,9) / 44,73 | Gültigkeit belegt (F12), keine nutzbare Erwachsenennorm |
| `run_1_5_mile`, `run_2_mile` | Zeitlauf 2414 m bzw. 3219 m | 1,5 Meilen: F12; 2 Meilen: nur Behördentabelle (zurückgezogen) |
| `run_1000m`, `run_5k`, `marathon_finish_time` | Zeitlauf / Rennzeit | keine passende offene Norm gefunden |
| `beep_test_20m` | 20 m, Ergebnis Stufe (Shuttle optional); Léger 1988, ab 18 Jahren Alter = 18 | F13, F14, F5 |
| `yo_yo_ir1` | 2×20 m, 10 s Pause; Distanz | F6, F7; Kindernormen F8 (nur Abstract) |
| `ift_30_15` | 40 m, 30/15 s, Start 8 km/h, +0,5; vIFT | F9 bis F11 |
| `run_5min_mas` | 5 min, mittlere km/h | nichts gefunden |
| `critical_speed_run`, `run_3min_all_out` | 2–3 Läufe 2–15 min bzw. 3-min-All-out | F15 (Laufband-Submax, anderes Verfahren); für den 3MT Lauf nichts gefunden |
| `bronco_shuttle_1200m` | 5 × 20-40-60 m | nichts gefunden |
| `threshold_run_30min`, `lactate_step_test` | 30 min maximal; Stufentest | nicht gezielt gesucht |
| `uphill_run_test`, `downhill_run_test`, `hr_drift_test` | strecken- bzw. personengebunden | Fremdnorm fachlich nicht sinnvoll (eigene Einschätzung) |
| `swim_50m`, `swim_100m`, `swim_400m` | Zeitfahren; Becken und Start nur als Notiz | keine passende offene Norm gefunden |
| `swim_css_test` | CSS = (T400 − T200) / 2, volle Erholung | F16 bis F19 |
| `swim_incremental`, `tethered_swim_30s` | Stufen 100/200 m; Zugleine 30 s | nicht gezielt gesucht |
| `ftp_20min` | 20 min maximal, FTP = 0,95 × mittlere Leistung | F1, F2 |
| `ramp_test_bike` | 1-min-Stufen, Stufenhöhe nur in der Notiz | keine Reliabilität zum passenden Protokoll gefunden |
| `peak_power_5s` | 3 Versuche 5 s aus dem Rollen | F20 (6 s, anderes Protokoll); Profinormen F21, F22 |
| `wingate_30s` | 30 s, Widerstand «nach Körpergewicht», **Last und Spitzenwert-Definition nicht festgelegt** | F3, F4, F23 |
| `critical_power_test`, `fv_profile_ergometer`, `repeated_sprint_bike`, `submax_efficiency_bike` | geräte- und modellgebunden | nicht gezielt gesucht |
| `triathlon_sprint_time`, `triathlon_olympic_time`, `brick_bike_run` | Rennzeit bzw. selbst gewählte Radlast | keine Norm; Rennzeiten sind laut App-Lückenliste bewusst kein Testwert, beizubehalten |

## 2. Fundstellen

| ID | Zitat | DOI / PMID | Lizenz | Population, n | Kennzahl, Verfahren, Stelle | gelesen |
|---|---|---|---|---|---|---|
| F1 | Borszcz u. a. 2020, Int J Sports Med (Reliabilität FTP20) | [10.1055/a-1018-1965](https://doi.org/10.1055/a-1018-1965) / 31952081 | nicht frei | trainierte Radsportler (Männer), n = 25, Brasilien (Affiliation) | FTP20 nach rund 45-min-Aufwärmen mit 5-min-Zeitfahren | Abstract |
| F2 | Borszcz u. a. 2018, Int J Sports Med (Validität) | [10.1055/s-0044-101546](https://doi.org/10.1055/s-0044-101546) / 29801189 | nicht frei | trainierte Radsportler, männlich, n = 23 | FTP20 gegen FTP60 und individuelle anaerobe Schwelle | Abstract |
| F3 | Nikolaidis u. a. 2018, Front Physiol (Wingate-Perzentile) | [10.3389/fphys.2018.01619](https://doi.org/10.3389/fphys.2018.01619) / 30498457 | CC BY | männliche Fußballer, Griechenland, 3./4. Liga bzw. Nachwuchs, n = 995, je Altersjahr 18–211 | Monark 874, Last 0,075 kg/kg; Spitzen- und Mittelleistung in W und W/kg, Ermüdungsindex; Table 3 | Teile |
| F4 | Sitkowski u. a. 2025, Biol Sport (Eisschnelllauf) | [10.5114/biolsport.2025.144407](https://doi.org/10.5114/biolsport.2025.144407) / 40182707 | CC BY | polnische Nationalkader, 13–36 J., 72 m / 48 w, 635 Tests | Monark 874E, 7,5 % KM, Spitze = beste einzelne Umdrehung; Table 1, 2 (7 Stufen, W/kg) | Teile |
| F5 | Ramírez-Vélez u. a. 2017, Am J Hum Biol (FUPRECOL) | [10.1002/ajhb.22902](https://doi.org/10.1002/ajhb.22902) / 27500986 | CC BY | Schulkinder 9–17,9 J., Bogotá (2625 m Höhe), n = 7244 | Léger-Protokoll, Start 8,5 km/h; Zahl der Shuttles Table 3, geschätzte VO2peak Table 4 | Teile |
| F6 | Zemková, Pacholek 2023, J Funct Morphol Kinesiol | [10.3390/jfmk8020075](https://doi.org/10.3390/jfmk8020075) / 37367239 | CC BY | Fallstudie, 1 Freizeitfußballer | Übungseffekt Yo-Yo IR1 | Teile |
| F7 | Grgic u. a. 2019, Sports Med (Review Reliabilität Yo-Yo) | [10.1007/s40279-019-01143-4](https://doi.org/10.1007/s40279-019-01143-4) / 31270753 | nicht frei | 19 Studien, v. a. Fußball | ICC, CV | Abstract |
| F8 | Schmitz u. a. 2019, J Sci Med Sport | [10.1016/j.jsams.2019.05.016](https://doi.org/10.1016/j.jsams.2019.05.016) / 31202616 | nicht frei | Jungen 6–16 J., Review | Perzentilkurven YYIR1 | Abstract |
| F9 | Grgic u. a. 2021, J Sport Health Sci (30-15 IFT) | [10.1016/j.jshs.2020.04.010](https://doi.org/10.1016/j.jshs.2020.04.010) / 32422345 | CC BY-NC-ND | Review, 7 Studien zur Geschwindigkeit | ICC, CV | Abstract |
| F10 | Nowak u. a. 2024, Front Physiol (Nachwuchsfußball) | [10.3389/fphys.2024.1502694](https://doi.org/10.3389/fphys.2024.1502694) / 39844899 | CC BY | männlich 12–16 J., ein Verein, Polen, n = 495 | P3–P97 der **abgeleiteten** MAS (= vIFT × 0,8) in m/s; Table 4 | Teile |
| F11 | Buchheit 2008, J Strength Cond Res (30-15 IFT) | [10.1519/JSC.0b013e3181635b2e](https://doi.org/10.1519/JSC.0b013e3181635b2e) / 18550949 | nicht frei | Nachwuchs, Spielsport | Originalprotokoll | nein |
| F12 | Mayorga-Vega u. a. 2016, PLoS One (Meta-Analyse Lauftests) | [10.1371/journal.pone.0151671](https://doi.org/10.1371/journal.pone.0151671) / 26987118 | CC BY | gesunde Kinder und Erwachsene, 123 Studien | Korrelation mit gemessener VO2max | Abstract |
| F13 | Léger u. a. 1988, J Sports Sci | [10.1080/02640418808729800](https://doi.org/10.1080/02640418808729800) / 3184250 | nicht frei | 188 Kinder/Jugendliche; 77 Erwachsene | Originalformel und Protokoll | Abstract |
| F14 | Penry u. a. 2011, J Strength Cond Res | [10.1519/JSC.0b013e3181cc2423](https://doi.org/10.1519/JSC.0b013e3181cc2423) / 20647946 | nicht frei | junge Erwachsene, n = 60 (Labor n = 21) | Cooper und Beep-Test: Reliabilität, Bland-Altman | Abstract |
| F15 | Follador u. a. 2021, J Sports Sci | [10.1080/02640414.2020.1847504](https://doi.org/10.1080/02640414.2020.1847504) / 33190620 | nicht frei | Läufer, n = 42 | Vergleich gegen CS aus 1200/2400/3600 m | Abstract |
| F16 | Dekerle u. a. 2002, Int J Sports Med (CSS) | [10.1055/s-2002-20125](https://doi.org/10.1055/s-2002-20125) / 11842355 | nicht frei | gut trainierte Schwimmer | CSS aus 200/400 m gegen 30-min-Test | Abstract |
| F17 | Dekerle u. a. 2005, Int J Sports Med | [10.1055/s-2004-821227](https://doi.org/10.1055/s-2004-821227) / 16195984 | nicht frei | gut trainierte Schwimmer, n = 8 | CSS gegen maximales Laktat-Steady-State (CSS dort aus vier Ausbelastungen, nicht 200/400) | Abstract |
| F18 | Toubekis, Tokmakidis 2013, J Strength Cond Res (Review) | [10.1519/JSC.0b013e31828dde1e](https://doi.org/10.1519/JSC.0b013e31828dde1e) / 23449237 | nicht frei | Nachwuchs und Erwachsene | Einordnung CS gegen Schwellen | Abstract |
| F19 | Zacca u. a. 2016, J Strength Cond Res | [10.1519/JSC.0000000000001239](https://doi.org/10.1519/JSC.0000000000001239) / 26473520 | nicht frei | 14–16 J., n = 10 | CS aus 400 m allein (anderes Verfahren) | Abstract |
| F20 | Falk Neto u. a. 2024, PLoS One (6-s-Wingate) | [10.1371/journal.pone.0307325](https://doi.org/10.1371/journal.pone.0307325) / 39240856 | CC BY | Ausdauertrainierte, 22 m / 5 w | Spitzenleistung 6 s | Abstract |
| F21 | Valenzuela u. a. 2022, Int J Sports Physiol Perform | [10.1123/ijspp.2021-0263](https://doi.org/10.1123/ijspp.2021-0263) / 35193109 | nicht frei | männliche Profis, n = 144 | Rekordwerte aus Training und Rennen, **kein Testprotokoll** | Abstract |
| F22 | Mateo-March u. a. 2022, Int J Sports Physiol Perform | [10.1123/ijspp.2021-0372](https://doi.org/10.1123/ijspp.2021-0372) / 35168197 | nicht frei | weibliche Profis, n = 44 | wie F21 | Abstract |
| F23 | Ozkaya u. a. 2018, Sports (Basel) | [10.3390/sports6020031](https://doi.org/10.3390/sports6020031) / 29910335 | CC BY | trainierte Männer, n = 32 | Wingate 30 s, Test-Retest | Abstract |
| F24 | Zupan u. a. 2009, J Strength Cond Res | [10.1519/JSC.0b013e3181b1b21b](https://doi.org/10.1519/JSC.0b013e3181b1b21b) / 19910814 | nicht frei | US-College, 1374 m / 211 w Tests | Wingate-Klassen | Abstract |

Für die CC-BY-Fundstellen F3–F6, F10, F12, F20, F23 führt Europe PMC keine Retraktion und kein Erratum (Abruf 22.12.2026).
Bei den übrigen nicht einzeln geprüft. F5: Der Fließtext nennt für den Median der Jungen eine andere Spanne (17,5–52,0 Shuttles) als Table 3 (16,0–54,0);
vor jeder Nutzung klären.

Eine Aouichaoui-Handballstudie (CC BY, [10.3390/clinpract14010024](https://doi.org/10.3390/clinpract14010024)) enthält VO2max-Perzentile aus dem 20-m-Test
nach biologischer Reife (Table 7, teilweise gelesen): nur Fundstelle, sehr enge Gruppe.

## 3. Protokollabgleich

| Test / Quelle | Ergebnis | Worin |
|---|---|---|
| `beep_test_20m` / F13 | weicht in einem Punkt ab | Formel und Geschwindigkeit passen. Léger wertet die zuletzt **angesagte** Stufe, die App-Anleitung die zuletzt **vollständig erreichte**. Halbe Stufen sind eine Festlegung der App |
| `beep_test_20m` / F5 | weicht ab (Kennzahl) | Quelle: Zahl der Shuttles; App: Stufe. Umrechnung braucht die Shuttlezahl je Stufe, die die App nicht führt. Zudem Höhenlage |
| `wingate_30s` / F3, F4 | unklar | App schreibt weder Last noch Gerät noch Spitzenwert-Definition vor |
| `ift_30_15` / F10 | weicht ab (Kennzahl) | Quelle zeigt MAS = 0,8 × vIFT, gerundet; Rückrechnung wäre eine eigene Ableitung |
| `ftp_20min` / F1 | weicht ab | Validiertes Vorgehen hat ein längeres Aufwärmen mit 5-min-Zeitfahren; die App ein 20-min-Einfahren ohne dieses (`testProcedure.ts`). Das Formelregister nennt selbst, der Faktor gelte nur mit vorangehendem Öffnungsintervall |
| `swim_css_test` / F16 | passt (Strecken, Formel) | Pause, Startart und Becken in der Quelle nicht gelesen |
| `peak_power_5s` / F20 | weicht ab | 6 s statt 5 s, anderes Gerät/Start |
| `critical_speed_run` / F15 | passt nur zum Vergleichsverfahren (1200/2400/3600 m) | |

## 4. Übernahmefähige Werte

**Keine.** Keine Quelle erfüllt zugleich freie Lizenz, passendes Protokoll und passende Zielgruppe.

Bedingt, nach Produktentscheidung (dann Zahlen aus der Quelle übernehmen, Status «wartet auf Zweitlesung»):

1. `wingate_30s`, F3 Table 3: nur wenn die App Last 7,5 % der Körpermasse, mechanisch gebremstes Ergometer und Spitzenwert-Definition vorgibt und am Ergebnis festhält.
   Gilt dann nur für männliche Fußballer; die Definition der Spitzenleistung in F3 ist im gelesenen Teil nicht genannt.
2. `wingate_30s`, F4 Table 1/2: gleiche Bedingung, Spitzenwert als beste Umdrehung; nur Eisschnelllauf.
3. `beep_test_20m` (9–17 J.), F5 Table 3: nur mit Erfassung der Shuttlezahl; Höhenlage macht die Gruppe für Europa zweifelhaft. Empfehlung: nicht übernehmen.

## 5. Reliabilität, Messfehler, kleinste relevante Veränderung

| Test | Beleg |
|---|---|
| Spitzenleistung kurz (F20, 6 s, CC BY) | ICC 0,95; SEM 40,0 W (3,7 %); Mittel bzw. Bestwert je Tag 2,7 bzw. 2,9 % |
| `wingate_30s` (F23, CC BY) | klassische Kennwerte (5-s-Mittel): ICC ≥ 0,94, CV ≤ 2,8 %, SEM ≤ 12,28, SRD ≤ 7,7 % |
| `yo_yo_ir1` (F6, CC BY, n = 1) | CV 7,2 bzw. 9,1 %; deutlicher Übungseffekt über vier Wiederholungen. Nicht verallgemeinerbar |
| `cooper_12min`, `run_1_5_mile` (F12, CC BY) | Gültigkeit, nicht Messfehler: r = 0,78 (12 min), 0,79 (1,5 Meilen) gegen VO2max |
| `beep_test_20m` (F13, F14) | Abstracts berichten hohe Wiederholbarkeit (Werte an der Fundstelle) |
| `ftp_20min` (F1) | Abstract berichtet gute Wiederholbarkeit; gilt für das Aufwärmprotokoll der Quelle |
| `yo_yo_ir1` (F7), `ift_30_15` (F9) | Reviews berichten gute bis sehr gute Wiederholbarkeit; Zahlen nur an der Fundstelle |
| `run_5k` | nur Laufband ohne Motor ([10.1055/s-0034-1398680](https://doi.org/10.1055/s-0034-1398680), Abstract); nicht auf Bahn oder Straße übertragbar |

Eine kleinste relevante Veränderung aus freier Quelle für die App-Protokolle wurde nicht gefunden. Beim bisherigen Verfahren bleiben
(eigene Streuung, `src/domain/change.ts`).

## 6. Lücken, Widersprüche zum App-Stand, Vorschlag

**Handlungsbedarf im Code** (hier nichts geändert):

1. **Zielbänder ohne prüfbare Quelle in Anleitungstexten** (`testProcedureLibrary.ts`, Feld `scoring`, sichtbar über `ProcedurePanel`):
   `marathon_finish_time` («Quellenbänder» nach Zielzeit). Ein Eliteanker steht auch bei `run_10k` (kein solcher Test im Katalog). Regel 6: entfernen
   oder mit Fundstelle belegen. Ähnliche Anker bei Tests anderer Bereiche sollten deren Bearbeiter prüfen.
2. **`bike_threshold_score` und `swim_technique_score`**: 0–100 auf selbst gesetzten Spannen (1,5–6,0 W/kg; 0,8–3,2), im Code als «vorläufig» vermerkt,
   ohne Referenzkollektiv. `swim_technique_score` speist eine Profilachse. Vorschlag: sperren, bis belegt.
3. **CSS-Text überzieht:** «Die Schwelle im Wasser … Gegenstück zur FTP». F17 und F18: kritische Geschwindigkeit liegt über dem Laktat-Steady-State und
   ist nicht austauschbar. Vorschlag: «Schätzwert für das Schwellentempo».
4. **FTP-Text überzieht:** «die genaueste Zahl, die ohne Labor erreichbar ist» ist unbelegt; F2 rät bei individuellen Schwellenaussagen zur Vorsicht.
   Aufwärmprotokoll an F1 angleichen oder die Abweichung nennen (Protokollversion erhöhen).
5. **Beep-Test-Wertungsregel** an F13 angleichen oder als App-Festlegung kennzeichnen (vorher Volltext lesen).
6. **Wingate, Rampentest, Becken:** Last (Wingate), Stufenhöhe (Rampe) und Beckenlänge (Schwimmen) als Pflichtfelder statt Notiz; sonst bleibt jeder
   Fremdvergleich ausgeschlossen.
7. FTP und 30 m in `WITHDRAWN_REFERENCES` nachtragen (Abschnitt 0).

**Je Gruppe:** Lauf-, Schwimm-, Triathlon- und FTP-Tests: Eigenvergleich. Cooper/Beep: VO2max-Schätzung wie bisher, ohne Fremdband.
Alle Fundstellen oben: nur Fundstelle.

**Offen:** Volltexte Tomkinson 2017 (20-m-Test, Jugend), Buchheit 2008, Léger 1988, Cooper 1968 nicht frei bzw. nicht gelesen;
keine offene Primärnorm für Cooper (alle Alter und Geschlechter), Läufe, Schwimmstrecken, CSS, FTP oder Triathlon gefunden;
CC-BY-Volltext F12 nur als Abstract ausgewertet.
