# Gegenprüfung Formelregister, Teil K: Gesamtprüfung aller 53 Schlüssel

Geprüfter Stand: Produktcode von 892656e4 (`cloud/s-korrektur-register`). Unabhängige Gegenprüfung ohne Produktcode. Dies ist
keine Abnahme.

## 1. Urteil

**Zweig freigabereif: nein, wegen eines Hindernisses (K1).** Die Laufseite zeigt mit denselben Daten ein Belastungsverhältnis von
0,00, während das Cockpit 1,00 zeigt. K2 gehört zur selben Regel und sollte mit K1 behoben werden. Danach steht aus Sicht dieser
Prüfung nichts mehr im Weg; K3 bis K8 sind klein.

| Nr. | Schwere | Befund |
|---|---|---|
| K1 | **Hindernis** | Lauf: Trainingstage, die nur im Tagebuch stehen, gelten als bekannt und zählen mit Last 0 |
| K2 | mittel | Lauf: Die Zunahme prüft nur 7 Tage, ihr Ausgangswert enthält aber ungeklärte Tage als 0; ebenso Form und Fitness |
| K3 | klein | Dieselbe Einheit aus zwei Quellen (App und Uhr, zwei Portale) zählt doppelt; alter Zustand |
| K4 | klein | `speed_reserve_ratio`: Formeltext im Register und in den Sprachdateien (auch Deutsch) verschieden |
| K5 | klein | `race_station_change`: Text nennt «verschiedene Tage» und «ohne die beiden jüngsten» nicht; Anzeige rundet knapp über 3 % auf «3 %, ab 3 %» |
| K6 | klein | `mas_kmh`: Berthon 1997 steht weiter für zwei Arbeiten |
| K7 | klein | Laufseite: Vorleseprogramme lesen eine Rohzahl wie «0.5138477211893865»; alter Zustand |
| K8 | klein | Übersetzungen: Leerzeichen vor dem Strichpunkt in `load_monotony` (en, es, nl, sv, nb, da), Doppelpunkt vor Grossbuchstabe im Sprungbefund (alle ausser Deutsch) |

## 2. K1 und K2: Belastung auf der Laufseite

Gerechnet mit 20 000 zufälligen Beständen gegen eine eigene Umsetzung. Nach der Regel, wie der **Code** sie beschreibt, stimmen Verhältnis
(2952 Bestände mit Wert) und Monotonie ohne eine Abweichung. Die geforderte Eigenschaft «dieselben Tage bekannt wie im Tagebuch» ist
aber nicht erfüllt:

| Tag | Laufseite | Tagebuch |
|---|---|---|
| Aktivität ohne Tagebucheintrag | bekannt | unbekannt (sachlich erklärbar: Das RPE fehlt) |
| Einheit im Tagebuch mit RPE, keine Aktivität | bekannt, **Last 0** | bekannt, echte Last |
| Einheit im Tagebuch ohne RPE, keine Aktivität | bekannt, **Last 0** | **unbekannt** |
| Ruhetag im Tagebuch | bekannt, Last 0 | bekannt, Last 0 |
| kein Eintrag, keine Aktivität | unbekannt | unbekannt |

**K1, Folgen** (am Bildschirm in de, fr und sv gesehen, wo genannt):

- Läufe bis vor einer Woche importiert, seither täglich 40 Minuten Ausdauer nur im Tagebuch: Laufseite «Letzte 7 Tage gegen die 4 Wochen
  davor: 0,00», Cockpit mit denselben Daten «1,00». Kein Hinweis. (Bildschirm)
- Jeden zweiten Tag Lauf, dazwischen Kraft nur im Tagebuch: 1,14 und Monotonie 1,2. (Bildschirm) Dieselbe Kraft als importierte
  Aktivität: 1,015 und Monotonie 9,59. Das Ergebnis hängt also davon ab, wo die Einheit steht.
- Registertext und Hinweis sagen, bekannt seien nur «Aktivität oder im Tagebuch eingetragener Ruhetag». Der Code tut etwas anderes.

Die Lauflast rechnet Kraft und Rad ausdrücklich mit. «Last 0» ist an einem Trainingstag deshalb falsch, nicht nur ungenau.
**Herkunft:** Erst 892656e4 hat das eingeführt (`trainedDays`). Der Stand
davor, 2b6035b7, wertete solche Tage als ungeklärt (Code gelesen).

**Kleinste Lösung:** zurück zu dieser Regel: Ein Tag mit Tagebucheinheit ohne Aktivität gilt als ungeklärt. Dann gibt es keinen Wert, und ein eigener Satz nennt den
Grund. Der Prüffall «ein Tagebuchtag mit Training ohne Lauf ist bekannt» (`tests/register-nachpruefung.spec.ts`) schreibt das heutige
Verhalten fest und muss mit geändert werden. Folge für Menschen, die Kraft nur im Tagebuch führen: kein Verhältnis auf der Laufseite.
Wer das nicht will, müsste diese Einheiten mit einer Last versehen; das wäre eine neue Regel und ein Entscheid des Betreibers.

**K2.** 30 ungeklärte Tage, danach sieben lückenlose Lauftage: Die Kachel zeigt «Anstieg 7 Tage +3» (ohne Lücke 0). Ein Lauf vor 34 Tagen und
dann sieben Tage: +13,7, Form −44, Befundart `overload`. Zunahme, Form und Fitness sind geglättete Reihen über 42 Tage; die Lücke
steckt im Ausgangswert. Der neue Hinweis sagt dazu, die Zunahme brauche nur die letzten sieben Tage. Vorschlag: dieselbe 35-Tage-Bedingung wie beim Verhältnis
für die Zunahme; bei Form und Fitness mindestens der Satz, dass ungeklärte Tage als Ruhe zählen (steht auch nicht in `run_form_banister`).

**Übrige verlangte Fälle:**

| Fall | Ergebnis |
|---|---|
| Datei doppelt importiert | gleiche Kennung, zählt einmal |
| Einheit aus zwei Quellen | wird nicht erkannt, zählt doppelt (K3) |
| zwei Läufe je Tag | Verhältnis 1,0, richtig |
| Mitternacht (Zürich, Sommer) | 21:59 UTC → 20.7., 22:01 UTC → 21.7., richtig |
| Zeitumstellung März und Oktober, Jahreswechsel | Verhältnis 2,0 wie von Hand |
| 20 und 27 Tage Bestand | keine Werte |
| 28 Tage | Form und Zunahme, kein Verhältnis |
| 34 / 35 Tage | kein Verhältnis / 1,0 |
| Pause seit 5 oder 6 Tagen, Lücken, jeder zweite Tag ohne Eintrag | kein Wert, mit Hinweis |

## 3. Frühere Befunde

| Punkt | Stand | Bemerkung |
|---|---|---|
| H1 gemessen ohne Vergleichswert | behoben | Vergleich und Gruppenbericht am Bildschirm (de, fr, sv) |
| H2 Pause, Jahresbild, Rekorde, alte Läufe | behoben | kein Verhältnis, sobald ein Tag bis gestern ungeklärt ist (Ausnahme K1); Hinweis nach einem Jahr gesehen |
| I1 Lücken | **teilweise** | Tage ohne Eintrag behoben; offen: K1, K2 |
| I2 HRV-Regel | Text behoben, Regel offen | Schwelle unverändert, wie gemeldet; Entscheid des Betreibers |
| I3 falscher Umfangssprung | behoben | mit vier vollen Vergleichswochen: +50 % und +31 % gemeldet, +29 % und eine leere Woche nicht |
| I4 «0 Anstieg» | behoben | Zahl entfällt |
| I5, I9 ungenutzte Rechnungen | behoben | Notiz «auf keinem Bildschirm» |
| I6, J10 Einheiten | behoben | alle in J10 genannten Werte am Bildschirm mit Einheit; W/kg ab 10 mit einer Stelle |
| I7 Zahlenformat | behoben | «1,14» in de, fr, sv |
| I8, I10, I11 Notizen | behoben | |
| J1 deutsche Formeln | behoben | fr und sv am Bildschirm übersetzt |
| J2 30-15 IFT, J3 Pmax | teilweise, wie gemeldet | Vorbehalt steht bei jedem Ergebnis; 65,62 mit 50 Jahren und 83,2 W/kg erscheinen weiter. Grenze: Entscheid des Betreibers |
| J4 Messfehler Pmax | behoben | |
| J5 abgebrochener Lauf | behoben | kein Wert |
| J6 gleicher Tag | behoben | Ortstag |
| J7, J8, J9 Notizen | behoben | |
| J11 unmögliche Eingaben | behoben | Hinweis bei Ruffier, Bosco, Drop Jump. Bosco ab 1 s je Sprung ist eine eigene Festlegung; 60 Sprünge mit 55 s (264,6 W/kg) bleiben ohne Hinweis |
| J12 andere Läufe im Sportmodul | teilweise, wie gemeldet | Satz steht auch ohne Wert; Laufauswahl und 60 s unverändert |
| Wochenlast | behoben | Cockpit und Belastung 1050; im offenen Tag kann sich das Fenster um einen Tag verschieben (1387,5 gegen 1297,5) |

**Kein Hindernis:** J2 und J3 mit Vorbehalt, I2 und J12.

## 4. race_station_change

**Rechnung richtig.** Früher 260/262/258/261 s: Median 260,5 s, Streuung 0,844 %, Grenze 3,7 %.

| Zwei jüngste | Ergebnis |
|---|---|
| 275 / 276 | langsamer, +6,0 % |
| 268 / 269 (höchstens 3,3 %) | ohne Urteil |
| 248 / 247 | schneller |
| nur eine über der Grenze | ohne Urteil |
| genau 3,0 % / 3,04 % (ohne Streuung früher) | ohne Urteil / langsamer |
| fünf Simulationen, zwei am selben Tag, abgebrochene | ohne Urteil |

**Fehlalarme** (4000 simulierte Verläufe, Streuung 2 bis 10 %, sechs oder acht Simulationen): je Station 0,34 bis 0,80 % «langsamer»; irgendeine
der acht Stationen «langsamer» in 1,5 bis 3,2 % der Auswertungen, irgendein Urteil in 2,7 bis 6,2 %. Das ist vertretbar.

**Text:** Sinn und Zahlen in acht Sprachen gleich; am Bildschirm in de, fr und sv «+6,0 %, ab 3,7 %». Der Methodentext am Bildschirm ist
vollständig, der Registertext verkürzt (K5). **Quelle:** keine, richtig als vorläufig geführt. Nach PubMed (Suche «HYROX», 11 Treffer, Abstracts gelesen) gibt es
keinen veröffentlichten Messfehler je Station. Am nächsten kommen Brandt 2025
([10.3389/fphys.2025.1519240](https://doi.org/10.3389/fphys.2025.1519240), 11 Personen, eine Simulation) und Fernández-Navarrete 2026
([10.23736/S0022-4707.26.17926-2](https://doi.org/10.23736/S0022-4707.26.17926-2), Rennresultate); beide ohne Wiederholungsmessung.

## 5. Rückschritte

23 frühere Rechenskripte liefen mit 461f18dc und 892656e4. 17 geben Zeile für Zeile dasselbe aus. Die Unterschiede in den übrigen sechs sind
beabsichtigte Korrekturen aus Abschnitt 3. Gegenüber 461f18dc gibt es **keinen Rückschritt**; dort galt noch jeder Tag ohne Aktivität als Ruhe. Gegenüber dem
Zwischenstand 2b6035b7 ist K1 einer. Ein Skript (`i1`) bricht mit beiden Ständen an derselben Stelle ab; der Teil danach ist so nicht verglichen.

## 6. Offen gemeldete Punkte

| Punkt | Einstufung |
|---|---|
| `mas_kmh`, Berthon 1997 | kein Hindernis. Beide Aussagen sind belegt, nur die Zuordnung fehlt: «1997a, 1997b» genügt |
| 60 s Mindestdifferenz nur im Sportmodul | kein Hindernis. Die Rechnung ist gleich, das Sportmodul ist strenger. Als eigene Festlegung in die Notiz |
| Gruppenbericht, Leertext bei 320 px | kein Hindernis. Die Tabelle lässt sich seitlich verschieben und per Tastatur erreichen, die Seite selbst läuft nicht über. Die Spalte «Spanne» liegt auch bei Zahlen ausserhalb. Besser: Text umbrechen |

## 7. Sprachen und Bildschirm

Alle 32 neuen oder geänderten Texte liegen in acht Sprachen vor. Sinn, Zahlen und Einheiten verglichen: keine inhaltliche Abweichung, nur K4 und K8.
Übersetzungen durch Muttersprachler sind nicht geprüft. Am Bildschirm bei 320 px in de, fr und sv: Laufseite in fünf Fällen, Tagebuch, Cockpit, sechs
Ergebnisse, Sportmodul, Sportanalyse, Profil, Vergleich, Gruppenbericht. Kein seitliches Überlaufen der Seiten.

Den neuen HRV-Ablehnungstext habe ich in den Sprachdateien gelesen, nicht am Bildschirm ausgelöst.

## 8. Alle 53 Schlüssel

Quelle: **V** Volltext oder einschlägige Stellen daraus, **A** nur Abstract, **Z** über eine andere gelesene Arbeit oder Seite, **–** nicht gelesen, **keine** im Register
als vorläufig ohne Quelle geführt. Die Fundstellen stehen in GEGENPRUEFUNG-1, GEGENPRUEFUNG-REGISTER, Teil I und Teil J.
«ok» bei der Rechnung heisst: wie im Register beschrieben gerechnet, nicht wissenschaftlich bestätigt.

| Schlüssel | Rechnung | Text | Quelle gelesen als |
|---|---|---|---|
| one_rm_kg | ok | ok | Reynolds 2006 A; Epley 1985 – |
| vo2max_ml_kg_min | ok | ok | Léger 1988 A; Cooper 1968 Z |
| peak_power_w | ok | ok | Sayers 1999 A |
| sjft_index | ok | ok | Sterkowicz 1995 Z (Ceylan 2022 V) |
| swft_index | ok | ok | Marković 2022 V |
| ftp_watt | ok | ok | Borszcz 2018 A; Allen & Coggan – |
| grip_score | ok | ok | keine |
| fight_endurance_score | ok | ok | keine |
| run_economy_score | ok | ok | keine |
| bike_threshold_score | abgeschaltet | ok | keine |
| swim_technique_score | abgeschaltet | ok | keine (Post 2023 V zum Begriff) |
| fatigue_index_percent | ok | ok | keine (Glaister 2004, 2008 A) |
| load_spike | ok | ok | keine (Nielsen 2014, Frandsen 2025 A) |
| durability_retention_pct | ok | ok | keine (Maunder 2021 A) |
| run_load | ok; Tage: K1 | ok | keine |
| run_form_banister | ok; Lücken: **K2** | Lückenregel fehlt | Hellard 2006 A; Banister 1975 – |
| run_threshold_hr | ok | ok | keine |
| run_vdot | ok | ok | Daniels & Gilbert 1979 Z (Drake 2022 V) |
| run_race_riegel | ok | ok | Riegel 1981 Z (Drake 2022 V) |
| run_pace_same_hr | ok | ok | keine |
| run_intensity_rules | ok | ok | keine |
| run_volume_jump | ok | ok; K8 | keine |
| run_taper_projection | ok, nicht angezeigt | ok | Bosquet 2007 A |
| fuel_carbs_g_per_kg | ok | ok | Morton 2018 V; Thomas 2016 A, Tabelle Z; Burke 2011 A |
| fuel_sport_carbs_g_per_kg | ok | ok | keine |
| fuel_load_level | ok | ok | keine |
| intra_carbs_g_per_h | ok | ok | Jeukendrup 2014 V; Thomas 2016 A |
| sweat_rate_l_per_h | ok | ok | Sawka 2007 A; Baker 2017 V |
| hrv_rmssd_ms | ok | ok | Task Force 1996 Z (Shaffer 2017 V); Plews 2013 A |
| hrv_artifact_rule | ok, zu streng bei Jungen (I2) | ok | keine; Karlsson 2012 V, Lipponen 2019 A |
| sinclair_points | abgeschaltet | ok | Tafeln der Zweitquelle V; IWF – |
| avg_power_w | ok | ok | Concept2, Herstellerseite V |
| typical_error_percent | ok | ok | Hopkins 2000 A und Seite des Autors |
| load_monotony | Tagebuch ok; Lauf **K1** | Lauf falsch (K1); K8 | Foster 1998, 2001 A |
| acute_chronic_ratio | Tagebuch ok; Lauf **K1** | Lauf falsch (K1) | Impellizzeri 2020 A; Lolli 2019 nur Titel |
| lactate_threshold_4mmol | ok, nicht angezeigt | ok | Heck 1985 –; Beneke 1996, 2000 A |
| readiness_band | ok | ok | keine (Plews 2012, 2013 A) |
| e1rm_block_compare | ok | ok | keine |
| race_station_change | ok | ok, verkürzt (K5) | keine; Suche siehe Abschnitt 4 |
| critical_speed_m_s | ok | ok; 60 s ergänzen | Galbraith 2014, Pettitt 2012 A; Poole 2016 V; Monod 1965 – |
| d_prime_m | ok | ok | Galbraith 2014, Zagatto 2012 A; Monod 1965 – |
| cs_see_m | ok | ok | Galbraith 2014 A |
| mas_kmh | ok | K6 | Dabonneville 2003, Berthon 1997 (zwei Arbeiten) A |
| vo2max_ift_ml_kg_min | ok, ohne Altersgrenze (J2) | ok | Buchheit 2008 A; Cheng 2025 V |
| ruffier_index | ok | ok | Ruffier 1950 – |
| dickson_index | ok | ok | Dickson 1950 –; Sartor 2016 V |
| stair_power_w | ok | ok | Huskey 1989 A; Margaria 1966, Kalamen 1968 – |
| rsi_m_s | ok | ok | Markwick 2015, Bosco 1983 A; Young 1995 – |
| bosco_power_w_per_kg | ok | ok | Bosco 1983 A, Gleichung nicht im Abstract |
| pmax_w_per_kg_fv | ok, zwei Lasten unsicher (J3) | ok | Samozino 2008, 2014 A; Lindberg 2021 V |
| speed_reserve_ratio | ok | K4 | Sandford 2019, 2021 A |
| eccentric_utilization_ratio | ok | ok | McGuigan 2006 A; Newbould 2025 V |
| cs_intensity_domains | ok | ok | Hunter 2024 A; Poole 2016 A und V in Teilen |

Angaben zu Fachartikeln nach PubMed oder aus dem frei zugänglichen Volltext. In diesem Teil neu gelesen sind nur die beiden HYROX-Arbeiten; alles andere ist aus den
früheren Teilen übernommen.

## 9. Prüfläufe und Grenzen

- Bau von 892656e4: 280 Prüffälle aus 22 passenden Dateien bestanden (Telefon, ein Worker), `npm run lint` ohne Fehler, `checkLocale` für sieben Sprachen ohne
  Befund. Kein Prüffall fängt K1; einer schreibt das Verhalten fest.
- Eigene Bildschirmläufe in drei Sprachen; die eigene Prüfdatei ist wieder entfernt.
- Nicht ausgeführt: die volle Prüfsammlung, andere Browser, echte Geräte und Brustgurte.
