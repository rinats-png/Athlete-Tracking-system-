# Gegenprüfung der «bedingten» Orientierungen an den Originalarbeiten

Stand 23.12.2026. Geprüfte Grundlage: `cloud/b-bewertung`, Commit 616fd897, `docs/forschung/AUSWERTUNGSARTEN.md`.

**KI-Lesung.** Je Quelle zwei unabhängige Lesungen, bei Abweichung ein dritter Prüfer. Freigegeben ist damit nichts;
eine fachliche Prüfung durch einen Menschen fehlt.

## Ergebnis

| | kann rein | Betreiber muss entscheiden | kann nicht rein |
|---|---|---|---|
| 18 Tests, denen nur eine Festlegung in der App fehlte | 1 | 12 | 5 |
| 20 weitere bedingte Tests (Auskunft, Rechte oder Volltext fehlt) | 1 | 2 | 17 |
| Stichprobe: 8 der 24 Tests mit Orientierung «ja» | 5 | 3 | 0 |
| Die übrigen 16 der 24 | 9 | 6 | 0; einer nicht prüfbar |

- «Kann rein» heisst: als Orientierung für die genannte Gruppe. Es heisst nie Norm und nie Stufe.
- Drei der 18 führt der geprüfte Commit nicht mehr als «Festlegung fehlt»: `special_wrestling_fitness_test` und
  `jjapt` stehen auf «nein», `repeated_sprint_ability` wartet auf den Volltext. Alle 18 wurden trotzdem gelesen.
- Die Stichprobe ist per Zufall gezogen (Startwert 20261223).
- Das Urteil gilt der Quelle. Ob die App einen Wert zeigt, regelt zusätzlich die Sperrliste in
  `src/data/referencesBase.ts`; sie ist an mehreren Stellen strenger, und das bleibt so.
- `special_judo_fitness_test` ist gesondert aufgeführt.

## Die 18 Tests

| Test | Urteil | Begründung | Quelle, Rechte |
|---|---|---|---|
| `deadlift_3rm_aft` | **kann rein**, nur Frauen 18–29 | Gleiche Stange und Aufgabe, erste Übung ohne Vorermüdung, 83 Kadettinnen (186,60 ± 30,49 lb); bei den Männern sind mindestens 46 % beim Höchstgewicht 340 lb gekappt (eigene Herleitung aus der Abbildung). | 10.1371/journal.pone.0283566, CC0 |
| `hand_release_push_up` | **Betreiber** | Ausführung passt, gemessen wurde aber im Armeetest nach Kreuzheben und Ballwurf; bei Männern endet die Skala bei 60 Wiederholungen, mindestens 13 % liegen dort. | wie oben |
| `sprint_drag_carry` | **Betreiber** | Strecke, Last und Zeitnahme passen, gemessen wurde aber nach drei anderen Übungen. | wie oben |
| `run_2_mile` | **Betreiber** | Grosse Gruppen nach Alter und Geschlecht, aber von 1988 und nach je 2 min Liegestützen und Sit-ups; die Kadettenwerte (0283566) scheiden aus: letzte von sechs Übungen, unmögliche Streuung bei den Frauen. | 10.21236/ada274547, gemeinfrei nur abgeleitet (Werk der US-Bundesregierung) |
| `sprint_10m`, `sprint_20m`, `sprint_30m` | **Betreiber** (3 Tests) | Nur Jungen eines Fussballklubs, gegliedert nach körperlicher Reife statt Alter; Zwischenzeiten aus einem 40-m-Lauf. | 10.3389/fphys.2023.1285952, CC BY |
| `shuttle_4x10m` | **Betreiber** | Die Kinder tauschten Schwämme aus, die App verlangt das nicht; die Personenzahl je Alter fehlt in der Quelle. | 10.3389/fpsyg.2021.627834, CC BY |
| `side_plank_endurance` | **Betreiber** | Rohdaten tragen 51 Frauen (schwächere Seite: Median 55,0 s, Viertel 39,0 und 67,5 s, eigene Rechnung), aber der obere Fuss stand vorn; 17 Männer sind zu wenig. | 10.7717/peerj.14469, CC BY |
| `ckcuest` | **Betreiber** | Gross genug nur mit 18–25 Jahren (rund 74 Frauen, 52 Männer, aus Tabelle 1 zurückgerechnet); Mittel aus drei Versuchen, Frauen mit gebeugten Beinen. Das legt die App nicht fest. | 10.1590/s1980-657420220009921, CC BY |
| `isometric_mid_thigh_pull` | **Betreiber** | 41 Männer und 31 Frauen aus dem CrossFit, mit Zughilfen, festen Gelenkwinkeln und zwei Zügen zu 5 s. | 10.3390/jfmk11010118, CC BY |
| `taaa_test` | **Betreiber** | Die Quelle kennt keinen Punktwert; mit «mittlere gültige Tritte je 20-s-Intervall» trägt sie 39 Männer ab 18 mit Rot- oder Schwarzgurt (11,07 ± 1,01, aus den Rohdaten gerechnet). | 10.1371/journal.pone.0264910, CC BY |
| `illinois_agility` | **Betreiber** | Volltext inzwischen gelesen: 237 Männer und 31 Frauen einer US-Feuerwehr, Start aus der Bauchlage, Stoppuhr ab der ersten Bewegung. Den Beginn der Zeitnahme legt die App nicht fest; brauchbar nur als Variante und nur für Männer. | 10.3390/su14116548, CC BY |
| `single_leg_hop` | **kann nicht rein** | 22 Frauen und 20 Männer; gewertet ist das Mittel, nicht die Bestweite. | 10.1007/s11332-017-0410-5, CC BY |
| `fv_profile_jump` | **kann nicht rein** | Profil aus fünf bis acht Zusatzlasten, die App nutzt höchstens zwei. | 10.7717/peerj.5937, CC BY |
| `special_wrestling_fitness_test` | **kann nicht rein** | Puppe statt Partner, jede Gruppe unter 30. | 10.2478/hukin-2022-0069, CC BY |
| `jjapt` | **kann nicht rein** | Vorabdruck mit 23 Personen und anderem Ablauf. | 10.64898/2026.06.24.26356347, CC BY |
| `repeated_sprint_ability` | **kann nicht rein** | Keine Vergleichswerte für 6 × 30 m mit 20 s Pause. | 10.1007/s40279-025-02188-4, CC BY |

## Stichprobe aus den Tests mit «ja»

| Test | Urteil | Begründung | Quelle |
|---|---|---|---|
| `bronco_shuttle_1200m` | **kann rein** | Ablauf passt zur vorhandenen Variante; bei Frauen nur drei Positionen mit mindestens 30 Spielerinnen. Perzentile sind Modellwerte. Rechte: CC BY laut Hochschularchiv, nur für das Autorenmanuskript. | 10.1519/jsc.0000000000005381 |
| `fv_profile_ergometer` | **kann rein** | Gerät und Lasten passen (158 Fussballer; 33 Läuferinnen). Bei den Läuferinnen begann der Test fliegend, das gehört in die Angaben. | 10.3389/fpsyg.2021.729247, 10.3389/fphys.2018.01563 |
| `modified_push_up_test` | **kann rein** | Variante vorhanden; Altersgruppen unter 30 auslassen. | 10.1186/s13102-016-0059-4 |
| `t_test_agility` | **kann rein** | Median 11,32 s der 33 regionalen Kämpfer ab 18 aus den Rohdaten bestätigt. Die App sollte erfassen, ob die Kegel berührt wurden, und nur dann vergleichen. | 10.1371/journal.pone.0264910 |
| `standing_broad_jump` | **kann rein** (zwei von drei Quellen) | 10.3390/jfmk11030250 passt; bei 10.3390/jcm15135176 ist das Zusammenfassen der beiden Gruppen vor dem Training zulässig (n = 44). 10.3389/fphys.2024.1502694 nennt den Messpunkt nicht: Frage 5. | siehe links |
| `shuttle_5x5m` | **Betreiber** | Grosse Gruppen von 6 bis 12 Jahren, aber die Zeitnahme ist nicht beschrieben: Frage 5. | 10.3390/ijerph22030417 |
| `seated_med_ball_throw` | **Betreiber** | Die Beinhaltung ist nicht beschrieben; nur Basketball-Jungen von 13 bis 15: Frage 5. | 10.3389/fspor.2021.629453 |
| `multiple_jump_test` | **Betreiber** | Bester von drei Sätzen mit steifen Sprüngen gegen einen Satz in der App; ein Hinweis genügt hier nicht: Frage 3. | 10.3390/sports14110482 |

## Die übrigen 16 Tests mit «ja»

| Test | Urteil | Begründung | Quelle |
|---|---|---|---|
| `bench_press_1rm` | **kann rein** | Wettkampfdaten: Die Einträge zählen laut Feldangabe Personen, nicht Starts; den Rechenweg haben wir nicht nachvollzogen. Jiu-Jitsu: n = 44 zulässig zusammengefasst. Die dritte Quelle (10.1016/j.jsams.2024.07.005) ist im Bestand wegen Mehrfachzählung gesperrt; wir kamen nur an die Kurzfassung, zwei frühere Lesungen hatten den Volltext. | openpowerlifting.org (gemeinfrei), 10.3390/jcm15135176 |
| `countermovement_jump` | **kann rein** (zwei von drei Quellen) | Kontaktmatte und optische Messung passen. Die dritte Quelle bleibt gesperrt, siehe «Datensatz Valencia». | 10.1111/sms.70322, 10.1371/journal.pone.0237423 |
| `squat_jump` | **kann rein** (eine von zwei Quellen) | Nur Fussballer mittleren Niveaus (34) und Elite-Handballer (31). | 10.7717/peerj.5937 |
| `grip_strength` | **kann rein** | Höchster Wert beider Hände. | 10.1371/journal.pone.0113637 |
| `weighted_pull_up_1rm` | **kann rein** | 47 Männer, nur Obergriff und eine Wiederholung; ob aus gestreckten Armen, sagt die Quelle nicht. | 10.1186/s13102-022-00502-5 |
| `row_2000m` | **kann rein**; zweite Quelle Betreiber | Zeiten: Jungen 15–18, Mädchen 15–16. Die Regattawerte gibt es nur in Watt; die App rechnet sie aus der Zeit. Empfehlung: behalten, die Umrechnung ist ausgewiesen. | 10.3390/ijerph19138115; 10.3390/jfmk11010039 |
| `wingate_30s` | **kann rein** | Nur mittlere Leistung bei 7,5 % Bremslast; Jahrgänge unter 30 auslassen. | 10.3389/fphys.2018.01619 |
| `lactate_step_test` | **kann rein** | Beide Schwellenverfahren sind als Variante vorhanden. | 10.3389/fphys.2019.00886, 10.1007/s00421-022-05084-1 |
| `vo2max_ergospirometry` | **kann rein** | Laufband und Fahrrad getrennt halten. Personenzahlen innerhalb beider Arbeiten widersprüchlich. | 10.1371/journal.pone.0064319, 10.1007/s00421-025-05978-w |
| `pull_up_max_reps` | **Betreiber** | Obergriff und Zählweise passen, gezogen wurde aber an einem Balken. Die App lässt die Werte für waagrechtes Ziehen richtig weg. Frage 5. | 10.1007/s00421-021-04784-4 |
| `vertical_jump_reach` | **Betreiber** | Versuchszahl und Wertung fehlen auch in der Zusatzdatei; 30–64 Jahre. Frage 5. | 10.1186/s13102-016-0059-4 |
| `judogi_chin_up_reps` | **Betreiber** | Die Quelle zählt bei grösster Beugung im Ellbogen, die App mit dem Kinn über der Griffhöhe; n = 44. Frage 5. | 10.3390/jcm15135176 |
| `farmers_carry` | **Betreiber** | Letzter von acht Tests, unter anderem nach Lauf bis zum Abbruch und Kreuzheben. Wie bei den Armeetests: Frage 1. | 10.3390/ijerph192113918 |
| `plank_hold`, `strength_10rm` | **Betreiber** | Siehe oben, Frage 3. | siehe oben |
| `inverted_row_max_reps` | **nicht prüfbar** | Die Tabellen stehen nur auf einer Seite, die wir nicht abrufen; gelesen ist nur die Kurzfassung. | NCHS Data Brief 139, gemeinfrei |

## Die 20 weiteren bedingten Tests

| Test | Urteil | Begründung | Quelle |
|---|---|---|---|
| `run_1000m` | **kann rein**, im Bestand weiter gesperrt | Jungen 13–15 und 16–18, nur Abstand zum Mittel. Die Zeiten sind stimmig. Gesperrt wegen möglicher Schreibfehler in verwandten Dateien; die Rohzeiten sind nicht einsehbar. | 10.1038/s41598-023-31190-x |
| `mcgill_flexor_endurance` | **Betreiber** | 51 Frauen; Füsse laut Abbildung frei, in der App fixiert. Frage 2. | 10.7717/peerj.14469 |
| `shuttle_5_10_5` | **Betreiber** | Nur 80 Jungen aus dem Eishockey; den Linienabstand nennt nur der Testname. Der Frauenwert 5,65 s gehört zu einer Teilgruppe und bleibt draussen. Frage 5. | 10.3390/ijerph19158952 |
| `beep_test_20m` | **kann nicht rein** | Ablauf passt, aber die Personenzahl je Altersjahr und Geschlecht fehlt. Gegen beide Lesungen. | 10.3389/fpsyg.2021.627834 |
| `yo_yo_ir1` | **kann nicht rein** | Personenzahl je Studie fehlt, Mehrfachzählung nicht auszuschliessen. Gegen beide Lesungen. | 10.3389/fphys.2018.00870 |
| `flying_sprint_20m` | **kann nicht rein** | Alle vier Quellen scheiden aus: nicht nach Geschlecht getrennt, nur Modellwerte, widersprüchliche Zeiten, Gruppen unter 30. | 10.3389/fped.2018.00115, 10.5114/biolsport.2026.161105, 10.1186/s13102-021-00327-8, 10.3390/sports7020046 |
| `trunk_extension_endurance` | **kann nicht rein** | Ablauf nicht beschrieben, nur drei von acht Gruppen ab 30. | 10.3389/fspor.2026.1804617 |
| `fran`, `grace` | **kann nicht rein** | Selbst gemeldet, Personenzahl je Workout fehlt; bei `fran` andere Frauenlast. | 10.1186/s40798-018-0156-x |
| `dips_max_reps` | **kann nicht rein**, nur Rechte | Ablauf passt, 38 Männer; keine offene Lizenz. | 10.3233/ies-202206 |
| `gi_grip_hang`, `judogi_chin_up_hold` | **kann nicht rein**, nur Rechte | Alle vier Gruppen ab 30, aber CC BY-NC. | 10.12965/jer.1836020.010 |
| `row_500m` | **kann nicht rein**, nur Rechte | 196 inaktive Studentinnen, Dämpfer 10; CC BY-NC. | 10.5604/20831862.1133936 |
| `row_30s_power` | **kann nicht rein** | Lizenzangaben widersprechen sich; Spitze ist dort das Mittel der fünf stärksten Schläge. | 10.2478/hukin-2014-0041 |
| `row_1000m` | **kann nicht rein** | 16 Männer, 12 Frauen, unmögliche Wattwerte, CC BY-SA. | 10.18276/cej.2022.1-09 |
| `critical_speed_run` | **kann nicht rein** | Aus Trainingsdaten geschätzt und CC BY-NC-ND, oder nur Kurzfassung. | 10.1249/mss.0000000000002412, 10.1016/j.jbmt.2024.12.027 |
| `run_3min_all_out`, `run_5min_mas`, `overhead_press_1rm` | **kann nicht rein** | Nur Kurzfassung lesbar, keine offene Lizenz. | 10.1007/s00421-020-04325-5, 10.1519/jsc.0000000000001880; 10.1007/s004210050153; 10.1177/17479541211020452 |
| `trunk_peak_torque` | **kann nicht rein**, vorerst | Lizenz CC BY, aber der Volltext war nicht abrufbar. | 10.1016/j.jbiomech.2026.113575 |

Eine Lizenzanfrage kann sich bei `dips_max_reps`, `gi_grip_hang`, `judogi_chin_up_hold` und eventuell `row_500m`
lohnen. Angefragt ist nichts; das braucht die Freigabe des Betreibers.

## Datensatz Valencia (10.5281/zenodo.18190244)

Die bestehende Sperre von `cmj_valencia` und `sj4_valencia` ist richtig. Eigene Rechnung an der veröffentlichten Datei:

- Die Körpergrössen wechseln in der Reihenfolge der Datei auffällig zwischen gross und klein (Zusammenhang benachbarter
  Zeilen r = −0,51; in 20 000 zufälligen Reihenfolgen nie erreicht).
- Die 28 Frauen sind im Mittel grösser und schwerer als die 128 Männer (1,76 m und 64,4 kg gegen 1,73 m und 62,5 kg).
- Sprunghöhen und Geschlecht passen dagegen zusammen, und unsere Quartile sind richtig gerechnet.

Die Ursache kennen wir nicht. Ohne Auskunft der Autoren bleibt die Datei ungeeignet.

## Zusätzlich gelesen (Bitte der Sitzung Referenzen)

| Test | Urteil | Begründung | Quelle |
|---|---|---|---|
| `grip_strength`, sitzend | **kann rein** | Ablauf gleich; Höchstwert beider Hände, Gerätebauart erfassen, als Modellwerte kennzeichnen. Personenzahlen je Altersgruppe nennt die Quelle nicht. | 10.1016/j.jshs.2024.101014 |
| `grip_strength`, stehend | **Betreiber** | Beide Lesungen stört nur die Zahl der Versuche (zwei statt drei); mit Frage 6 erledigt. Ab 80 Jahren unter 30 Personen. | 10.1007/s11357-021-00410-5 |
| `plank_hold` | **Betreiber** | Die Quelle zählt jeden Formfehler, die App nur das Absinken der Hüfte; nur 8 bis 12 Jahre. | 10.1186/s12889-018-5891-x |
| `strength_10rm` | **Betreiber** | Nur Bankdrücken, Männer 18 bis 25; die App legt nicht fest, wie man sich an das Gewicht herantastet. | 10.47206/ijsc.v1i1.40 |
| `special_judo_fitness_test` | **kann rein**, mit Auflagen; im Bestand weiter gesperrt | Nur Männer über 21, nur Abstand zum Mittel. Index 12,96 ± 1,99 (eigene Rechnung aus Tabelle 1). Die gedruckten Marken sind zu eng und bleiben draussen. | 10.3390/sports7080194 |

**Judo, zur Frage der Mehrfachzählung:** weder belegt noch ausgeschlossen. Zählt man nur die grösste Stichprobe je
Erstautor, bleiben 318 Personen mit 13,13 ± 2,20. Die 515 deshalb als «Summe von 34 Stichproben» bezeichnen. Der Bestand
sperrt die Quelle wegen der Personenzahl, und die Sitzung Referenzen hält die Sperre vorerst aufrecht: 38 von 65
Literaturangaben tragen keine Kennung und liessen sich nicht prüfen. Die
Rückzugsprüfung der eingeschlossenen Studien ist unvollständig (nur Arbeiten mit DOI oder PubMed-Eintrag).

## Zahlenabgleich

130 Einträge der App aus 16 Quellen gegen die Originale gehalten: **kein Übertragungsfehler gefunden.** Den Median beim
T-Test und die zusammengerechneten Jiu-Jitsu-Werte haben wir nachgerechnet.

Bei den 16 weiteren Tests ebenso kein Übertragungsfehler, auch nicht bei den Umrechnungen (Dezimalminuten in Sekunden,
m/s in km/h). Nicht abgeglichen: die 142 eigenen Auswertungen aus openpowerlifting.org, die sechs gesperrten
Bankdrück-Einträge aus 10.1016/j.jsams.2024.07.005 und die vier Einträge aus dem NCHS Data Brief 139.

## Zwei statt drei Versuche

Der beste von zwei Versuchen liegt im Schnitt um 0,28 typische Messfehler unter dem besten von drei, meist etwa ein
Zehntel der Streuung in der Gruppe. Das ist eine **eigene Rechnung** mit angenommenen Messfehlern und normalverteilten,
unabhängigen Versuchen. Veröffentlicht ist nur der Faktor bei der Griffkraft: 1,020 (Zusatztabelle 3C zu
10.1016/j.jshs.2024.101014). Ein Hinweis genügt; still umrechnen darf die App nicht. **Ein** Versuch gegen drei oder
Mittelwert gegen Bestwert bleibt ein Trennungsgrund.

## Fragen an den Betreiber, gebündelt

1. **Varianten «in der Testreihe gemessen»** für `hand_release_push_up` (zuerst nur Frauen), `sprint_drag_carry` und `run_2_mile`,
   Vergleich nur dort? Empfehlung: ja, beim Lauf mit dem Zusatz «US-Heer, 1988».
   `farmers_carry` fällt unter dieselbe Regel, zeigt heute aber einen Vergleich. Empfehlung: ausblenden, keine Variante.
2. **Abweichende Ausführung als wählbare Variante** für `side_plank_endurance`, `shuttle_4x10m`,
   `isometric_mid_thigh_pull`, `ckcuest`, `mcgill_flexor_endurance` und `illinois_agility` (Handzeit ab der ersten
   Bewegung)? Empfehlung: ja, alte Messungen bleiben so vergleichbar.
3. **Anleitung ändern** bei `taaa_test` (Tritte statt Punkte), `plank_hold` (jeder Formfehler zählt), `strength_10rm`
   (Suchweg festlegen) und `multiple_jump_test` (drei Sätze)? Empfehlung: ja; bis dahin bei den drei letzten, die heute
   einen Vergleich zeigen, die Abweichung sichtbar nennen oder den Vergleich ausblenden.
4. **Körperliche Reife** erheben, um die Sprintwerte zu nutzen? Empfehlung: vorerst nein, es ist ein einziger Klub.
5. **Quelle lässt eine Einzelheit offen** (`shuttle_5x5m`, `seated_med_ball_throw`, eine Quelle beim
   `standing_broad_jump`) oder weicht in einer Kleinigkeit ab (`pull_up_max_reps`, `vertical_jump_reach`,
   `judogi_chin_up_reps`): genügt ein sichtbarer Hinweis? Empfehlung: ja. Bei `shuttle_5_10_5` eher nein, solange der
   Linienabstand nicht belegt ist.
6. **Zwei statt drei Versuche:** genügt ein Hinweis? Empfehlung: ja.

## Wo der dritte Prüfer entschied

- Gegen eine der beiden Lesungen: `hand_release_push_up`, `sprint_drag_carry`, `side_plank_endurance`, `ckcuest`,
  `taaa_test`, `t_test_agility`, `plank_hold`, `strength_10rm`, `special_judo_fitness_test`, `standing_broad_jump`
  (10.3389/fphys.2024.1502694).
- Gegen beide Lesungen: `deadlift_3rm_aft` (kann rein statt nicht oder Betreiber) und `standing_broad_jump`
  (10.3390/jcm15135176).
- Zweite Runde, gegen eine Lesung: `run_1000m`, `vertical_jump_reach`, `bench_press_1rm` (Wettkampfdaten). Gegen beide:
  `shuttle_5_10_5`, `beep_test_20m`, `yo_yo_ir1`, `judogi_chin_up_reps`, `farmers_carry`, `bench_press_1rm` (Jiu-Jitsu).

## Abgleich mit den Akten der Sitzung Referenzen

Verglichen erst nach den eigenen Lesungen, mit `welle2/varianten.md` und `welle2/gruppe-b.md`.

- **Übereinstimmung** bei den Armeetests samt Kreuzheben nur für Frauen, beim TAAA-Test und bei der Fussstellung im
  Seitstütz.
- **Illinois, geklärt:** Der Volltext liegt frei im Archiv der Bond University (Verlagsfassung, CC BY). Die Sitzung
  Referenzen und diese Sitzung haben ihn am 23.12.2026 unabhängig gelesen; alle zehn Zeilen der Tabelle 2 stimmen mit
  den Akten überein. Die Angabe «voll gelesen» ist damit in der Sache richtig. Wer den Text früher woher hatte, ist nicht
  festgehalten.

## Weitere Angaben «voll gelesen»

Alle 331 Quellen mit dieser Angabe (309 DOI) maschinell geprüft: 240 stehen in PubMed Central, 64 weitere sind frei
zugänglich. Von den restlichen fünf sind drei geklärt (10.21236/ada274547, 10.3758/s13428-010-0024-1,
10.5281/zenodo.18190244). Zwei konnten wir heute nicht öffnen: 10.13189/saj.2025.130125 und 10.3233/ies-202206.
**Eine falsche Angabe haben wir nicht gefunden.** Geprüft ist nur, ob ein Volltext zugänglich ist, nicht, ob ihn jemand
ganz gelesen hat. Keine der Arbeiten ist als zurückgezogen vermerkt.

## Unpassende Kennungen in den Teststatus-Listen

In `teststatus.json`, `TESTSTATUS.md` und `AUSWERTUNGSARTEN.md` verweist die DOI bei zwei Tests auf eine andere Arbeit
als der Begründungstext. Prüfbar waren nur 21 von 150 Zeilen.

- `critical_speed_run`: Der Text nennt Follador 2020 (10.1080/02640414.2020.1847504) und Barbosa 2025
  (10.1016/j.jbmt.2024.12.027), die DOI gehört zu Smyth 2020.
- `run_5min_mas`: Der Text nennt Samardzija 1988 (ohne DOI), die DOI gehört zu Berthon 1997.

## Grenzen

- Der Armeebericht ADA274547 wurde über eine Kopie im Internet Archive gelesen, weil die amtliche Seite 403 lieferte.
- Beim `ckcuest` kam eine Lesung nur an die Kurzfassung; der dritte Prüfer las das offene PDF des Verlags.
- Nicht gelesen: Zusatzdatei zu 10.3389/fphys.2024.1502694, Tabellen des Vorabdrucks zu `jjapt` (nur Bilder), Rohdaten
  zu 10.7717/peerj.5937, erste CAPL-Fassung zum Unterarmstütz, heutige Pausenvorgabe des Armeetests.
- Bei der Übersicht zur Griffkraft (10.1016/j.jshs.2024.101014) liessen sich 75 von 162 eingeschlossenen Studien nicht
  auf Rückzug prüfen; bei vier weiteren gibt es Korrekturen, die wir nicht gelesen haben.

## Namensnennung zu den genannten Zahlen

Smith u. a. 2023 (10.1371/journal.pone.0283566, CC0); Petrič u. a. 2022 (10.7717/peerj.14469, CC BY 4.0, Quartile daraus
gerechnet); Teixeira u. a. 2022 (10.1590/s1980-657420220009921, CC BY 4.0); Taati u. a. 2022
(10.1371/journal.pone.0264910, CC BY 4.0, Kennwerte aus den Rohdaten gerechnet); Sterkowicz-Przybycień u. a. 2019
(10.3390/sports7080194, CC BY 4.0, Streuung neu gerechnet); Tomkinson u. a. 2025 (10.1016/j.jshs.2024.101014,
CC BY 4.0).
