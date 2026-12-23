# Gegenprüfung Formelregister, Teil I: Paket 3 (Vorabprüfung)

Geprüfter Stand: 461f18dc. Unabhängige Gegenprüfung ohne Produktcode. Dies ist keine Abnahme.

## 1. Umfang

**Geprüft (10 Schlüssel):** acute_chronic_ratio (Lauf und Tagebuch), hrv_artifact_rule, sinclair_points, avg_power_w,
typical_error_percent, run_volume_jump, run_taper_projection, lactate_threshold_4mmol, e1rm_block_compare, d_prime_m.
Mitgeprüft, weil es zum Verhältnis gehört: load_monotony und die Zunahme («Anstieg 7 Tage»).

**Danach offen:** Das Register hat 52 Einträge.

| Gruppe | Zahl | Schlüssel |
|---|---|---|
| Voller Massstab: Paket 1, Paket 2, dieses Paket samt load_monotony | 32 | 11 + 10 + 11 |
| Noch nie geprüft | 12 | cs_see_m, mas_kmh, vo2max_ift_ml_kg_min, ruffier_index, dickson_index, stair_power_w, rsi_m_s, bosco_power_w_per_kg, pmax_w_per_kg_fv, speed_reserve_ratio, eccentric_utilization_ratio, cs_intensity_domains |
| Voll geprüft in GEGENPRUEFUNG-1.md (sechs Runden, zuletzt an f3a9d2cc, samt 8 Sprachen) | 8 | one_rm_kg, fight_endurance_score, fatigue_index_percent, load_spike, durability_retention_pct, fuel_sport_carbs_g_per_kg, readiness_band, critical_speed_m_s |

Offen sind also **12**: 52 − 32 − 8 (load_monotony ist der 52. Schlüssel).

Berichtigung: Hier stand zuerst, die acht Schlüssel seien nur in Runde 1 geprüft, offen seien also 20. Das war falsch. In diesem
Arbeitsverzeichnis lag nur die erste Fassung von GEGENPRUEFUNG-1.md; die vollständige (ee77283d, «Letzte Prüfung der zehn Nummern»)
führt sie über sechs Runden bis zur Freigabereife. Nicht erfasst war dort nur die zweite Rechnung in `runMetrics.ts`.

## 2. Ergebnis

| Schlüssel | Rechnung | Text und Anzeige |
|---|---|---|
| acute_chronic_ratio, Tagebuch | stimmt, entspricht der Betreiberregel | stimmt |
| acute_chronic_ratio, Lauf | **I1** | **I1**, I7 |
| load_monotony | Tagebuch stimmt, Lauf **I1** | Lauf **I1** |
| hrv_artifact_rule | Code wie beschrieben, Regel ungeeignet: **I2** | **I2** |
| run_volume_jump | **I3** | **I3**, **I4** |
| sinclair_points | stimmt | stimmt, abgeschaltet |
| avg_power_w | stimmt | I6 |
| typical_error_percent | stimmt | I8 |
| run_taper_projection | stimmt, wird nicht verwendet | I9 |
| lactate_threshold_4mmol | stimmt, wird nicht verwendet | I5, I9 |
| e1rm_block_compare | stimmt | stimmt, I10 |
| d_prime_m | stimmt | I6, I11 |

Vor einer Freigabe zu beheben: I1 bis I4. I5 bis I11 sind kleiner.

## 3. Hindernisse

### I1 Laufauswertung: Verhältnis, Monotonie und Zunahme füllen Lücken mit null

Massstab ist die Betreiberregel: Fenster bis heute, fehlende Tage sind keine dokumentierten Ruhetage, bei ungeklärten Tagen kein
Verhältnis und ein Satz dazu. Die Laufauswertung (`dailySeries`, `acuteChronic`, `monotony`, `ramp` in `src/domain/runMetrics.ts`) weicht
zweifach ab: Sie setzt Tage ohne Aktivität auf 0, und ihr Fenster endet am Tag der letzten Einheit.

| Fall | Ausgabe | nach Betreiberregel |
|---|---|---|
| täglich gleicher Lauf, sieben Tage ohne Eintrag mitten im Verlauf | 1,33 | kein Verhältnis, Satz |
| täglich gleicher Lauf, seit 5 oder 6 Tagen kein Eintrag | 1,00 | kein Verhältnis, Satz |
| ein kurzer Lauf vor 34 Tagen, dann erst wieder die letzten 7 Tage | **280** | kein Verhältnis, Satz |
| Lauf jeden zweiten Tag, dazwischen kein Eintrag | 1,14, Monotonie 1,15 | kein Verhältnis, Satz |

Der letzte Fall ist der Alltag: Wer nur Läufe einliest und kein Tagebuch führt, hat fast immer ungeklärte Tage und bekommt nach der Regel
meist keinen Wert. Die Tage ohne Lauf müssen deshalb aus dem Tagebuch geklärt werden können.
Der Registertext nennt die Null-Regel bei load_monotony, bei acute_chronic_ratio nicht. Beide sind nach der Korrektur in 8 Sprachen nachzuführen.

Das Tagebuch macht es richtig: 28 Tage bekannt 1,60 (Handrechnung 1,60); ein Tag ohne Eintrag oder ohne RPE: kein Wert; als Ruhetag
eingetragen 1,647 (Handrechnung 1,647); heutiger Tag noch offen: Fenster endet gestern, 1,529 (Handrechnung 1,529). Am Bildschirm in allen
8 Sprachen gesehen: Wert mit «7 zu 28 Tage», bei der Lücke «kein Vergleich: in den 28 Tagen fehlen Angaben».

### I2 HRV: Die 20-%-Regel verwirft gesunde Messungen und nennt eine falsche Ursache

**Was die Quellen sagen**

- Die 20-%-Regel wird Malik et al. 1989 (Med Biol Eng Comput 27) zugeschrieben. **Dieses Original habe ich nicht gelesen.** Vom verwandten
  Aufsatz im Eur Heart J ([10.1093/oxfordjournals.eurheartj.a059428](https://doi.org/10.1093/oxfordjournals.eurheartj.a059428)) lag nur das
  Abstract vor: Langzeit-EKG nach Herzinfarkt, vier Filter im Vergleich, keine 20 %. Task Force 1996: Volltext nicht erreichbar.
  Eine Eignung für morgendliche Kurzmessungen junger Sportler ist damit nicht belegt.
- Karlsson et al. 2012 ([10.1186/1475-925X-11-2](https://doi.org/10.1186/1475-925X-11-2), Volltext): Schwellen bis 20 % entfernten bei
  Jüngeren viele normale Schläge und senkten die HRV deutlich. Vorschlag dort: altersabhängig, 40 % mit 15 Jahren, linear fallend auf 20 %
  mit 75 Jahren. Der Filter vergleicht mit dem Mittel aus vorigem und folgendem Intervall, nicht mit dem vorigen allein.
- Itaborahy et al. ([10.1007/s42978-022-00210-z](https://doi.org/10.1007/s42978-022-00210-z), Abstract): 117 Spitzenathleten, Morgenmessung;
  strengere Filter überschritten 5 % Korrektur je nach Stufe bei 3,4, 28,2 und 95 %; geeigneter waren die schwachen Stufen.
- Berntson et al. 1990 ([10.1111/j.1469-8986.1990.tb01982.x](https://doi.org/10.1111/j.1469-8986.1990.tb01982.x), Abstract) und Lipponen &
  Tarvainen 2019 ([10.1080/03091902.2019.1640306](https://doi.org/10.1080/03091902.2019.1640306), Abstract): Schwelle aus der eigenen
  Verteilung der Schlagdifferenzen.
- Die 5 %: Das Kubios-Handbuch 2026 (Hersteller, gelesen) warnt ab 5 %. Laut Alcantara et al. 2020
  ([10.3390/jcm9020325](https://doi.org/10.3390/jcm9020325), Volltext) ist diese Grenze nicht in grossen, verschiedenen Gruppen geprüft.

**Rechnung mit künstlicher Atemschwankung.** Meine frühere Aussage «ab ±20 % wird jede Messung verworfen» war zu allgemein.
Entscheidend ist der Sprung von Schlag zu Schlag, also auch Puls und Atemfrequenz:

| Puls, Atemzüge je Minute | ±15 % | ±20 % | ±25 % |
|---|---|---|---|
| 45, 12 | 28,7 % verworfen | 47,4 % | 51,0 % |
| 60, 12 | 0 % | 46,6 % | 53,3 % |
| 45, 6 | 0 % | 0 % | 34,4 % |
| 60, 6 | 0 % | 0 % | 0,7 % |

Über 5 % gilt die Messung als nicht auswertbar. Wird die Schwelle überschritten, springt der Anteil sofort weit darüber.

**Rechnung mit echten Reihen.** PhysioNet «RR interval time series from healthy subjects» ([10.13026/51yd-d219](https://doi.org/10.13026/51yd-d219), CC BY 4.0),
29 Gesunde ab 10 Jahren, je das ruhigste Viertel der 90-Sekunden-Fenster. Anteil der Fenster, den die App verwerfen würde (Median der Personen, Spanne):

| Alter | 20 % (App) | 30 % | 40 % |
|---|---|---|---|
| 10 bis 17 (20 Personen) | **28 %** (0 bis 99) | 10 % (0 bis 88) | 4 % (0 bis 65) |
| 24 bis 55 (9 Personen) | 9 % (0 bis 23) | 1 % (0 bis 10) | 0 % (0 bis 3) |

Bei Personen mit hohem RMSSD (über 120 ms) verwarf die Regel 86 bis 99 % der Fenster. Betroffen sind also vor allem Junge und Personen mit
hoher HRV; gemessen wird bei ihnen oft gar nichts.
Grenzen: Langzeit-EKG statt Morgenmessung im Liegen, keine Athleten; Störungen wurden herausgeschnitten und die Enden zusammengefügt,
Reste bis 8 % sind möglich. Ein Teil der Verwerfungen kann echt sein. Der Rückgang bei 30 und 40 % spricht dagegen, dass es die meisten sind.

**Anzeige.** In allen 8 Sprachen heisst es bei Ablehnung, meist sitze der Gurt nicht richtig oder die Elektroden seien trocken, bitte noch
einmal messen. Bei starker Atemschwankung ist das die falsche Ursache, und erneutes Messen hilft nicht.
«Eine übliche Festlegung, keine Norm» stimmt, verschweigt aber die Grenze bei jungen Personen.

**Vorschlag.** Kurzfristig: Ablehnungstext um «oder dein Puls schwankt mit der Atmung stark; dann ist diese Regel zu streng» ergänzen, im
Register die Grenze nennen. Danach: individuelle Schwelle nach einem veröffentlichten Verfahren, geprüft an echten Gurtmessungen.
Die 20 % einfach auf 40 % zu setzen, empfehle ich nicht: Dann bleiben mehr Extraschläge unerkannt. Wegen der Vergleichbarkeit mit
gespeicherten Werten braucht jede Änderung eine neue Algorithmusversion.

### I3 Umfangssprung: Wochen vor dem ersten Eintrag zählen als 0 km, unmögliche Läufe zählen mit

`volumeJump` verlangt fünf abgeschlossene Wochen. Die Wochenliste enthält aber immer 53 Zeilen, auch vor dem ersten Lauf. Die Sperre greift nie.

| Fall (jeweils gleichmässig alle zwei Tage 10 km) | Meldung |
|---|---|
| erster Eintrag vor 15 Tagen | «433 Prozent über dem Schnitt davor» |
| erster Eintrag vor 22 Tagen | 167 % |
| erster Eintrag vor 29 Tagen | 60 % |
| erster Eintrag vor 36 Tagen | keine, richtig |
| ein kurzer Lauf vor 34 Tagen, dann erst die letzten 7 | 15 900 % |

Damit begrüsst die App neue Personen mit «Dein Umfang ist gesprungen» samt Hinweis auf Beschwerden, obwohl nichts gesprungen ist. In allen
8 Sprachen am Bildschirm gesehen. Ein Lauf mit 60 km in 83 Minuten zählt ebenfalls: gemeldet werden 80 km und 433 %, richtig wären 20 km und keine Meldung.
Dieselbe Seite nennt diese Strecke weiter unten unplausibel.

Soll: nur melden, wenn der erste Eintrag vor der ältesten der vier Vergleichswochen liegt, und unplausible Läufe auslassen. Für Lücken im
Verlauf gilt sinngemäss die Betreiberregel. `derivedWeeklyGoal` mittelt über dieselben Nullwochen und ist mitzuprüfen.

Zur Quelle: Nielsen et al. 2014 ([10.2519/jospt.2014.5164](https://doi.org/10.2519/jospt.2014.5164), Abstract) ist richtig wiedergegeben,
874 Anfänger, HR 1,59, KI 0,96 bis 2,66, nicht signifikant.

### I4 Befund zeigt «Anstieg 0», wenn es keinen Wert gibt

`runFinding.ts` ersetzt eine fehlende Zunahme durch 0 (`m.ramp ?? 0`). Bei allen neuen Verläufen aus I3 steht darum «0 Anstieg» neben
«433 % Sprung», in allen 8 Sprachen. Die Kachel «Anstieg 7 Tage» macht es richtig («–»). Soll: die Zahl weglassen oder «–».

## 4. Kleineres

- **I5 lactate_threshold_4mmol, Notiz.** «Bei Ausdauertrainierten liegt das maximale Laktat-Steady-State oft unter 4 mmol/l» ist durch das Gelesene
  so nicht gedeckt. Beneke & von Duvillard 1996 ([10.1097/00005768-199602000-00013](https://doi.org/10.1097/00005768-199602000-00013), Abstract): Rudern 3,1, Rad 5,4,
  Eisschnelllauf 6,6 mmol/l. Beneke et al. 2000 ([10.1097/00005768-200006000-00016](https://doi.org/10.1097/00005768-200006000-00016), Abstract): 4,9 ± 1,4,
  unabhängig von der Leistung. Vorschlag: «Das maximale Laktat-Steady-State liegt je nach Person und Sportart unter oder über 4 mmol/l.» Heck 1985: weder Abstract noch Volltext lag vor.
- **I6 Einheiten fehlen auf der Ergebnisseite.** «D′ (Distanzreserve) 189,50» und «Ø Leistung 302,34» stehen ohne m und W. Bei D′ täuschen zwei Nachkommastellen
  zudem eine Genauigkeit vor, die es bei 13 bis 27 % Streuung nicht gibt. In `METRIC_UNITS` fehlen d_prime_m und critical_speed_m_s.
- **I7 Dezimalpunkt im Fliesstext.** Laufseite, deutsch: gross «1,33», im Satz darunter «1.33», ebenso «Monotonie 0.8». Die Zahl wird unformatiert eingesetzt.
  Am Bildschirm deutsch gesehen; die Stelle ist für alle Sprachen dieselbe, falsch wird es überall mit Dezimalkomma.
- **I8 typical_error_percent, Notiz.** «Ein gleichmässiger Anstieg vergrössert ihn nicht» gilt nur, wenn der Anstieg je Messung klein gegen die Streuung ist.
  Reiner Anstieg um d ergibt s = d/√2: 100, 102, 104, 106 liefert 1,41, Hopkins' Verfahren 0, weil es die mittlere Änderung abzieht.
  Folge: Bei völlig stetigem Anstieg erkennt die Regel mit vier oder fünf früheren Messungen nie einen Fortschritt (Abstand 2,5 d, Grenze 3,11 d und 2,57 d), ab sechs schon (2,31 d).
  Das ist die vorsichtige Richtung und das Trendwort fängt es teils auf. Vorschlag: «ein langsamer Anstieg kaum». Betrifft alle 8 Sprachen.
- **I9 Ohne Verwendung.** `taperProjection` und `powerAtLactateThreshold` ruft nur die Testsammlung auf. Kein Bildschirm zeigt die Werte. Im Register fehlt dieser Hinweis,
  `NOT_COMPUTED` nennt sie nicht. Vor einem Einbau: Die Taperrechnung beginnt am letzten Lauftag statt heute und füllt Lücken mit null (wie I1).
- **I10 e1rm_block_compare.** Fehlalarm in der Simulation (je 6000 Läufe): unabhängige Tage 0,2 bis 2,9 %. Hängen Nachbartage zusammen (Korrelation 0,6), 11,7 % bei je 8
  und 8,3 % bei je 12 Tagen. Die Begrenzung auf vier Tage mildert das, beseitigt es nicht. Die Notiz sollte es nicht als gelöst erscheinen lassen.
- **I11 d_prime_m, Notiz.** Es fehlt die schwache Gültigkeit: Galbraith et al. 2014 ([10.1123/ijspp.2013-0507](https://doi.org/10.1123/ijspp.2013-0507), Abstract, 10 Läufer)
  fand Feld gegen Laufband einen Schätzfehler von 88 m und keinen signifikanten Zusammenhang. Der Beleg «kein Mass der anaeroben Kapazität»
  (Zagatto & Gobatto 2012, [10.1055/s-0032-1304648](https://doi.org/10.1055/s-0032-1304648), Abstract) stammt aus dem Tischtennis mit 9 Personen; das gehört dazu.
  Im 3-Minuten-Test verschieben 5 m Fehler bei 2:30 die D′ um 30 m.
- **hrv_artifact_rule, Formeltext.** Der erste Bezug ist der Median der ersten fünf Schläge; der Text nennt nur das vorige gültige Intervall.
- **acute_chronic_ratio, Formeltext.** «Ab 35 Tagen nach dem ersten Lauf»: Der Code verlangt 35 Tage einschliesslich des ersten, also 34 danach, gezählt ab der ersten Aktivität jeder Sportart.

## 5. Referenzrechnungen, die stimmen

| Schlüssel | Eigene Rechnung oder Quelle | App |
|---|---|---|
| sinclair_points | Tafeln 2021–2024 (Alberta Weightlifting Association): 1617 Werte Männer, 1259 Frauen | Männer 0,0000 % Abweichung, Frauen höchstens 0,077 % (bei 28 kg), wie im Register angegeben |
| avg_power_w | Concept2: 2:05 je 500 m ergibt 179,2 W | 179,2 W; 2000 m in 7:00 ergibt 302,3 W |
| typical_error_percent | Hopkins-Beispiel mit Differenzen 5, −2, 6, 0, −3: 2,89 | 2,72 nach der eigenen Formel, weil die mittlere Änderung nicht abgezogen wird |
| run_taper_projection | gleichbleibende Last, 14 Tage mit 55 % | 23,8; Bosquet et al. 2007 ([10.1249/mss.0b013e31806010e0](https://doi.org/10.1249/mss.0b013e31806010e0), Abstract) richtig wiedergegeben |
| lactate_threshold_4mmol | 200 W/2,5 und 250 W/5,0: 230 W; Ruhewert über 4 zu Beginn: 216,7 W | 230; 216,7; ohne Überschreiten kein Wert |
| e1rm_block_compare | 118,42 gegen 129,5: +9,36 % | +9,36 %, «up»; 120,75: «within_noise»; drei Tage davor: kein Urteil. Text in 8 Sprachen gesehen |
| d_prime_m | 1200 m/240 s und 3600 m/810 s: 189,5 m; 3-Minuten-Test 900/770 m: 120 m | 189,5; 120; negative Reserve: kein Wert |

Quellen zu acute_chronic_ratio und load_monotony: Impellizzeri et al. 2020 ([10.1123/ijspp.2019-0864](https://doi.org/10.1123/ijspp.2019-0864), Abstract) und
Foster 1998 ([10.1097/00005768-199807000-00023](https://doi.org/10.1097/00005768-199807000-00023), Abstract) tragen die Aussagen. Von Lolli et al. 2019
([10.1136/bjsports-2017-098110](https://doi.org/10.1136/bjsports-2017-098110)) lag nur der Titel vor; er deckt den Satz zur Scheinkorrelation.
Zu Hopkins 2000 ([10.2165/00007256-200030010-00001](https://doi.org/10.2165/00007256-200030010-00001)): Abstract und die Seite des Autors gelesen.
Die Angaben zu Fachartikeln stammen aus PubMed oder aus dem frei zugänglichen Volltext.

## 6. Sprachen

Formel und Notiz der elf Einträge in den 7 Übersetzungen gelesen und mit dem Deutschen verglichen: Zahlen und Aussagen stimmen überein, keine Abweichung.
Die inhaltlichen Mängel I2, I5, I8 und I11 stehen deshalb in allen 8 Sprachen gleich.

## 7. Prüfläufe

Bau von 461f18dc, ein Arbeiter, 320 px. Eigene Bildschirmläufe: Laufseite, Tagebuch, Cockpit, Belastung, Ergebnis, Bericht, Profil, Sportmodul, Training in
8 Sprachen (zusätzliche Lauffälle nur deutsch); in den 131 mitgeschriebenen Aufnahmen kein seitliches Überlaufen. 460 Prüffälle aus den passenden Dateien bestanden,
`npm run lint` und `checkLocale` für 7 Sprachen ohne Fehler. Die Prüffälle fangen I1 bis I4 nicht.

## 8. Nicht geprüft

- Malik 1989 (Med Biol Eng Comput), Task Force 1996, Heck 1985, Monod & Scherrer 1965: Volltext nicht gelesen. Dokument der IWF zu Sinclair: nicht erreichbar.
- HRV mit echtem Brustgurt; die Ablehnungstexte sind aus den Sprachdateien gelesen, nicht am Bildschirm ausgelöst.
- Übersetzungen durch Muttersprachler.
