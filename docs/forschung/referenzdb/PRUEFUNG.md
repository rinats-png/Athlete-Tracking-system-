# Unabhängige Prüfung von vier Referenzdatensätzen

Stand 22.12.2026. Geprüft von einer KI, die an Daten, Skripten und Protokollen nicht beteiligt war. **Keine menschliche Prüfung.**
Grundlage: Rohdaten, [STATISTIKPLAN.md](STATISTIKPLAN.md), [SCHEMA.md](SCHEMA.md), [PROTOKOLLE.md](PROTOKOLLE.md), Testkatalog. Zahlen ohne Quelle sind eigene Rechnungen.

## Urteile

| Datensatz | Urteil | Kernpunkt |
|---|---|---|
| OpenPowerlifting | **freigabefähig mit Auflagen**, nur ab 20 Jahren und nur Raw; 14–19 Jahre und Stützausrüstung vorerst **nicht** | Rechnung fehlerfrei; fehlendes Alter schliesst schwächere Jugendliche systematisch aus |
| Schwimmen (Born 2022) | **freigabefähig mit Auflagen** | Tabellen richtig übernommen; Bedingungen in der Wertedatei unvollständig |
| CMJ (15525532) | **freigabefähig mit Auflagen**, nur zwei Gruppen und nur als Median; in der App heute nicht anzeigbar | KYDON wertet den besten Sprung, die Quelle das Mittel |
| Sprint (PJONBM) | **nicht**, solange die Rechte ungeklärt sind; fachlich mit Auflagen brauchbar | CC0 der Ablage gegen «cannot be shared» im Artikel |

## Rechenprobe

Eigenes Skript aus den Rohdaten, nicht nur eine Stichprobe, sondern alle Gruppen. Verglichen wurden n und die gerundeten Perzentile.

| Datensatz | Gruppen | Abweichungen |
|---|---|---|
| OpenPowerlifting | 1760 (8596 Perzentile) | 0 |
| Schwimmen | 264 gegen die Tabellen der Zusatzdatei | 0 |
| CMJ | 24 | 0 |
| Sprint | 40 | 0 |

- Schwimmen zusätzlich aus L, M, S mit ungerundetem z: grösste Differenz 0,034 s. Das passt zur Erklärung im Plan (z auf drei Stellen).
- OpenPowerlifting: Alle Perzentile steigen monoton, jedes Intervall enthält seinen Schätzwert. Die Intervallgrenzen selbst wurden in keinem Datensatz nachgerechnet.

## Mängel nach Schwere

**Schwer**
1. **OpenPowerlifting, 14–19 Jahre:** Das Feld ist nach oben verzerrt (siehe unten). Ein Jugendlicher erschiene schlechter, als er unter allen Startenden steht.
2. **OpenPowerlifting, Single-ply:** 70 % der gewerteten Dreikampf-Zeilen haben kein Alter, fast alle aus zwei texanischen Schulverbänden. Die Gruppe 14–17 besteht trotzdem zur Hälfte aus dem Rest dieser Verbände. Nicht anzeigen.
3. **Bedingungen fehlen in den Wertedateien.** PROTOKOLLE.md verlangt mehr, als `bedingungen` enthält. Wer nur die Datei liest, vergleicht falsch. Einzelheiten je Datensatz.
4. **Sprint, Feld `lizenz`:** `CC0-1.0` gibt den Widerspruch nicht wieder. Nach SCHEMA.md gehört dort `ungeklaert` oder `vorbehalt` hin.

**Mittel**
5. **Gegenläufige Richtung:** Beim Schwimmen heisst P95 «schneller als 95 %», beim Sprint ist P95 die langsame Seite. Die Anzeige muss `perzentil_richtung` und `besser` auswerten; dafür braucht es einen Prüffall.
6. **CMJ, zwei Mediane je Gruppe:** Flugzeit 31,4 cm, Absprunggeschwindigkeit 30,8 cm. PROTOKOLLE.md lässt nur den Impuls zu, die Datei führt beide als `variante`. KYDON erfasst nur «Kraftplatte», nicht das Berechnungsverfahren.
7. **CMJ, Alter fehlt:** `alter_von` und `alter_bis` sind leer, obwohl überwiegend Jugendliche gemessen wurden (17,5 ± 1,8 Jahre). So würde auch ein 35-Jähriger eingeordnet. Der Artikel druckt keine Spanne, deshalb bleiben die Felder leer; ohne eigene Altersgrenze darf nichts gezeigt werden.
8. **Klassen 43 kg (Frauen) und 53 kg (Männer)** gibt es laut IPF-Regelwerk 2026 §1.2 nur für Sub-Junioren und Junioren. Die Datei führt sie in allen Altersgruppen. Ab 24 Jahren gehören diese Personen in 47 und 59 kg.

**Leicht**
9. CMJ, `zuschreibung`: Der Titel ist nicht der des Originals. Richtig: «DATASET FOR STUDY: The Contribution of Braking Rate of Force Development and Braking Impulse to Push-Off Force Distribution and Jump Performance: An Exploratory Study.» Auch der Hinweis auf die eigene Auswertung fehlt.
10. CC BY 4.0 verlangt einen Link zur Lizenz. Er fehlt bei Schwimmen und CMJ.
11. Sprint, `auswahl`: «ein Platz im unteren Bereich» ist zweideutig, weil ein tiefes Perzentil dort schnell bedeutet. Besser: «eine langsamere Zeit als die meisten dieser Gruppe».
12. «Kniestulpen» ist unklar; üblich ist «Kniehülsen (Sleeves)».
13. PROTOKOLLE.md nennt beim Sprint 235 Frauen und 431 Männer. So steht es im Text des Artikels, seine Tabelle 1 ergibt aber **246 und 420**. Der Widerspruch liegt in der Quelle und war nicht vermerkt.

## 1. OpenPowerlifting

**Zuordnung `wettkampffeld`: richtig.** Die README definiert `Best3…Kg` als «Maximum of the first three successful attempts» und Raw als «Bare knees or knee sleeves». KYDON misst dagegen meist im Training:
- Bankdrücken verlangt eine «kurze, sichtbare Pause», kennt aber kein Kommando.
- Kreuzheben: «Konventionelles Kreuzheben ist der Standard. Sumo ist eine eigene Methode» (`protocolV1.ts`). Der Datensatz trennt die Stile nicht.

**Lizenz: richtig.** LICENSE.txt: «contributed to the public domain»; Nennung ist erbeten, nicht Pflicht.

**Fehlendes Alter.** 483 331 Zeilen entfallen. Der grösste Teil liegt ausserhalb der Hauptgruppe (Raw, Dreikampf, geprüft); dort sind es 81 369 von 630 489 Zeilen (12,9 %). Der Ausfall ist **nicht zufällig**:

| Anteil ohne Alter in der Hauptgruppe | |
|---|---|
| Schulkategorien («Boys», «Girls») | 96 % |
| Norwegen / Kanada / England | 65 % / 61 % / 29 % |
| USA gesamt | 9 % |
| Frankreich, Spanien, Finnland, Niederlande | unter 1 % |
| Jahr 2020 / 2026 | 9 % / 21 % |

Kniebeuge je Körpergewicht, jüngster Wettkampf je Person:

| Gruppe | mit Alter P10 / P50 / P90 | ohne Alter P10 / P50 / P90 |
|---|---|---|
| Männer, alle | 1,58 / 2,21 / 2,80 | 1,35 / 2,05 / 2,64 |
| Frauen, alle | 1,08 / 1,64 / 2,22 | 0,92 / 1,45 / 2,02 |
| Männer, nur offene Klasse | 1,68 / 2,27 / 2,86 | 1,64 / 2,22 / 2,76 |
| Frauen, nur offene Klasse | 1,16 / 1,70 / 2,27 | 1,14 / 1,66 / 2,18 |
| Männer, Altersklasse 18–19 | 1,69 / 2,25 / 2,80 | 1,37 / 1,95 / 2,49 |
| Männer, Altersklasse 20–23 | 1,81 / 2,35 / 2,89 | 1,79 / 2,34 / 2,85 |

- Median in Kilogramm, alle Personen: Kniebeuge Männer 192,5 gegen 175, Frauen 112,5 gegen 100. Bankdrücken und Kreuzheben zeigen dieselbe Richtung.
- **Erwachsene: kleine Folge.** In der offenen Klasse liegt der Median «mit Alter» bei Rang 51 des Gesamtfelds. Der Fehler beträgt also etwa einen Prozentpunkt.
- **Jugend: grosse Folge.** Schüler ohne Alter haben einen Median von 1,62, die veröffentlichte Gruppe 14–17 (Männer) 2,04. Rund 24 000 Schulzeilen fehlen fast vollständig.
- Innerhalb einzelner Verbände sind Personen ohne Alter ebenfalls schwächer (Kanada, offene Klasse: Dots 370 gegen 408). Vermutlich ist das Alter eher bei häufig Startenden bekannt; belegt ist das nicht.
- 156 113 der Zeilen ohne Alter tragen eine Alters- oder Jahrgangsklasse. Einige davon passen eindeutig in eine Gruppe des Plans (18–19). Eine Nutzung bräuchte einen Nachtrag.

**Weitere Verzerrungen**
- 47 % der Männer und 45 % der Frauen zwischen 20 und 29 haben nur einen Start. Ihr Median liegt tiefer (Männer 2,21 gegen 2,44). Ein typisches Teilnehmerfeld ist stärker als diese Personenliste: je Start gerechnet 2,40 statt 2,33.
- Rund 45 % dieser Personen starteten in den USA.
- Wer im Wettkampf keinen gültigen Versuch schaffte oder disqualifiziert wurde, fehlt (95 688 Zeilen).
- Ungenaue Alter an Gruppengrenzen (51 095 Zeilen der Hauptgruppe) treffen vor allem 17,5 und 19,5 Jahre, also nochmals die Jugend.

**Kleine Gruppen.** Von 880 Gruppen je Kennzahl liegen 132 unter 50 und tragen richtig keinen Wert; 77 haben nur einen Median. Betroffen sind Multi-ply, sehr leichte Klassen und hohe Alter. Leer heisst «zu wenige Daten», nicht «niemand hebt das»; die App muss das so sagen.

**Plausibilität.** Die Last steigt mit der Klasse, die Last je Körpergewicht sinkt ab 59 kg (Männer) und ab 47 kg (Frauen). Der Altersverlauf ist stimmig, mit dem Gipfel bei 20–39 Jahren.
Eigene Nachbildung (18–35 Jahre, 2020–2022, je Start, P90) gegen das Abstract von van den Hoek u. a. 2024 ([10.1016/j.jsams.2024.07.005](https://doi.org/10.1016/j.jsams.2024.07.005), gelesen über PubMed):

| P90 | Männer eigene / Quelle | Frauen eigene / Quelle |
|---|---|---|
| Kniebeuge | 2,87 / 2,83 | 2,31 / 2,26 |
| Bankdrücken | 1,89 / 1,95 | 1,35 / 1,35 |
| Kreuzheben | 3,30 / 3,25 | 2,72 / 2,66 |

Gleiche Rohdaten, also **kein unabhängiger Beleg**, nur eine Plausibilitätsprobe.

**Auflagen**
1. Nur Raw und ab 20 Jahren anzeigen. 14–19 Jahre und jede Stützausrüstung (Wraps, Single-ply, Multi-ply) zurückhalten.
2. In `bedingungen` ergänzen: genau eine Wiederholung, nicht geschätzt; Körpergewicht der Wettkampfwaage; Alter am Wettkampftag; Kreuzheben «Stil nicht getrennt».
3. Erst anzeigen, wenn die App nach Wettkampf, Ausrüstung und Wertung fragt.
4. `auswahl` ergänzen: «Viele sind nur einmal angetreten, fast die Hälfte in den USA. Starts ohne bekanntes Alter fehlen.»
5. Klassen 43 und 53 kg ab 20 Jahren nicht anzeigen.
6. Je Test nur diese Quelle oder van den Hoek 2024, nie beide.

## 2. Schwimmen (Born 2022)

**Zuordnung `wettkampffeld`: richtig.** Der Artikel wertet «individual annual best times» aus Kurzbahnrennen. KYDON erlaubt bei `swim_50m` «25/50-m-Becken, elektronische oder Handzeit». Ein Testwert ist also nicht von selbst vergleichbar.

**Lizenz: richtig.** Artikel, Rights and permissions: CC BY 4.0. Die Zusatzdatei trägt keinen eigenen Vermerk. Die Rechte an der Ausgangsdatenbank sind offen, wie in PROTOKOLLE.md vermerkt.

**Plausibilität.** In allen 264 Gruppen ist ein höheres Perzentil schneller. Zu wissen:
- Von 20 auf 21–26 Jahre wird der Median in fast allen Gruppen langsamer. Im Querschnitt wird P95 zugleich schneller. Eine 21-Jährige mit gleicher Zeit steigt also im Rang, ohne schneller zu sein. Das kommt aus der breiten Altersgruppe und den Personen darin, nicht aus einem Rechenfehler.
- Der Längsschnitt ist fast überall schneller, weil nur zählt, wer mit 21–26 Jahren noch antrat.
- Die langsamsten 3,06 % der Zeiten haben die Autoren entfernt. Am langsamen Ende wirkt ein Wert dadurch etwas schlechter.
- Daten von 2003 bis 2019. Dieselbe Person zählt in mehreren Jahren. Personenzahlen je Gruppe sind unbekannt.

**Auflagen**
1. Nur den Querschnitt anzeigen. Den Längsschnitt höchstens getrennt und benannt.
2. In `bedingungen` ergänzen: Lage der Strecke (400 m nur Freistil), Alter als Wettkampfjahr minus Geburtsjahr, kein Neopren.
3. Ohne Angabe der Bahnlänge kein Vergleich. `swim_50m`, `swim_100m` und `swim_400m` haben dafür kein Pflichtfeld.
4. Als modellierte Werte kennzeichnen, Lizenzlink ergänzen, Zeitraum nennen.
5. Beim Wechsel zu 21–26 Jahren keinen Fortschritt und keinen Rückschritt aus dem Rang ableiten.

## 3. CMJ (Zenodo 15525532)

**Zuordnung `variante`: richtig.** KYDON: «Drei Versuche, Bestwert»; die Quelle verwendet laut PROTOKOLLE.md das Mittel aus drei Sprüngen. Hände an der Hüfte stimmt überein. Der KYDON-Wert liegt nie unter dem Mittel und erscheint deshalb zu gut.

**Lizenz: richtig.** Zenodo führt CC BY 4.0 (heute neu abgefragt).

**Umfang.** Brauchbar sind nur Mediane der Basketballer: 97 Männer und 54 Frauen. Studierende (30 und 25) liegen unter der Mindestzahl. Damit gibt es **kein Perzentil** für einen Athleten, nur «über oder unter dem Median».
Das Alter zählt: Männer unter 17 Jahren haben einen Median von 30,0 cm, ab 17 Jahren 32,0 cm (58 und 39 Personen).
Beide Berechnungsverfahren weichen je Person um −1,9 bis +5,7 cm voneinander ab, im Mittel um 0,7 cm.

**Auflagen**
1. Nur die zwei Basketball-Gruppen aus der Absprunggeschwindigkeit, nur für Jugendliche und junge Erwachsene (Grenze vor einer Anzeige festlegen, der Artikel druckt keine Spanne) und nur mit Hauptsportart Basketball.
2. Nur gegen das Mittel aus drei Sprüngen. Solange die App nur den Bestwert führt: nicht anzeigen.
3. Berechnungsverfahren abfragen. Flugzeit-Gruppen auf `nicht` setzen.
4. Altersgrenzen, Originaltitel, Hinweis auf die eigene Auswertung und Lizenzlink eintragen.

## 4. Sprint (PJONBM, zurückgehalten)

**Zuordnung `variante`: richtig.** Haugen u. a. 2019 (10.1371/journal.pone.0215551), Methods: «0.5 s was added to all sprint times»; Schranke «60 cm in front of the start line and 50 cm above ground level». KYDON startet 0,5 m hinter der Schranke.
Der Abzug von genau 0,5 s ist sachlich richtig, und die Mittelwerte der Datei stimmen mit Tabelle 1 überein, sie enthalten den Zuschlag also. Übrig bleiben 10 cm Startabstand und zwei Messsysteme (Matte bis 2011), je Zeile nicht erkennbar.
`flying_sprint_20m`: KYDON erlaubt «etwa 20–30 m Anlauf». Nur genau 20 m passen, denn das Tempo steigt danach oft noch.

**Rechte.** Die Ablage nennt CC0 1.0. Der Artikel sagt, die Daten gehörten dem Verband, einzelne Personen könnten erkennbar sein und die Daten «cannot be shared». Das Zurückhalten ist richtig.

**Plausibilität.** Geprüft und stimmig. Zahlen und Zählungen aus der Datei stehen wegen der offenen Rechte nicht hier. Viele Sportarten sind gemischt; der Sportmix prägt das Ergebnis.

**Auflagen, falls die Rechte geklärt werden**
1. `lizenz` bis dahin auf `ungeklaert` setzen.
2. Den Rest von 10 cm Startabstand und den Systemwechsel in `bedingungen` nennen.
3. Anlauf beim fliegenden Sprint abfragen; ohne Angabe kein Vergleich.
4. Gruppen unter 50 Personen auch mit ihrer Zahl nicht zeigen, weil Einzelne erkennbar sein könnten.

## 5. Ausdauer: 1,5-Meilen-Lauf (USA), 20-m-Shuttle-Run (Barcelona, Tschechien)

Zweite Prüfung am 22.12.2026 durch einen Agenten, der nicht mitgearbeitet hat. **Keine Gruppe wird übergeben.** Alle 10 Gruppen nachgerechnet: n und Perzentile stimmen überein.

**1,5-Meilen-Lauf.** Vorgesehen war `direkt`, das widerspricht §9: Strecke, Zeitmessung und Laufregel sind nicht beschrieben. Alter liegt nur für 2016 und 2018–2023 vor. Innerhalb der
Gruppe steigt der Median von 2016–2019 auf 2020–2023 bei Männern um 7 %, bei Frauen um 17 %; ein gemeinsames Perzentil beschreibt keine einheitliche Gruppe. Zieht man ganze Kurse statt
einzelner Messungen, wird das Intervall des Medians breiter (Männer 669–694 statt 672–690 s, Frauen 845–900 statt 855–878 s). 9 % der «gelaufenen» Zeiten der Frauen liegen im Gehtempo.
Die 2-%-Regel ist bei den Frauen richtig angewandt, misst aber den Zeittrend und nicht das Alter.
Freigabe frühestens mit belegtem Protokoll, engem Zeitraum, Intervallen nach Kursen und engerer Altersgrenze.

**Shuttle-Run Barcelona.** Die Fassung (Start 8,5 km/h, +0,5 je Minute) passt zu KYDON. Offen ist, ob die begonnene oder die letzte vollständige Stufe zählt und was eine halbe Stufe bedeutet;
eine halbe Stufe verschiebt den Rang um rund 10 Punkte. Der Median liegt etwa zwei bis drei Stufen über europäischen Referenzwerten (Gegenprobe, nicht übernommen).
**KYDON beschreibt die Wertung selbst uneinheitlich:** `testProcedure.ts` wertet die letzte vollständige Stufe, `protocolV1.ts` die letzte vollständige Strecke. Das ist vor jeder Übergabe zu klären.

**Shuttle-Run Tschechien.** Zu Recht nur Variante. Falls KYDON sie führt: ohne 15–16 Jahre, nur Quartile, 12–14 Jahre nicht als eine Gruppe.

## 6. Sprung, Sprint, Wurf und Unterarmstütz: sieben Studien

Prüfung am 22.12.2026 durch einen Agenten, der nicht mitgearbeitet hat. **Keine Gruppe wird übergeben.** Aus jedem Datensatz nachgerechnete Gruppen stimmen überein. Abgleich beider Rechnungen: 51 Gruppen,
n und Perzentile ohne Abweichung; 6 von 245 Intervallen knapp ausserhalb der Toleranz (gestufte Werte, wenige Vereine).

**CMJ Schottland, vorgesehen war `direkt`.** Von der Sitzung nachgerechnet und bestätigt: In der Saison 2005/06 sind 96 % der 57 Werte ganze Zentimeter, später 6 bis 17 %. Der Median der U11 liegt bei 33,5 cm,
in den Folgejahren zwischen 20 und 25 cm. Von 37 Personen, die auch 2006/07 gemessen wurden, sanken 32, im Median um 9,1 cm. Das spricht für ein anderes Gerät oder Armschwung (Vermutung).
Die Regel «erste Messung» zog diese Werte in die Gruppen und verdeckte den Zeittrend. Ohne 2005/06 beträgt die Abweichung der Zeithälften U11 2,9 %, U12 4,0 %, U13 6,7 %, U14 4,8 %, U17 5,1 % (Grenze 5 %).
Auch später springen die Werte zwischen Testterminen, ohne dass sich der Sprint entsprechend ändert (nur vom Prüfagenten gerechnet). Ausserdem kennt KYDON unter 20 Jahren keine Altersklassen U11 bis U17.
Freigabe frühestens für U11 und U12, ohne 2005/06, mit neuem Nachtrag vor neuer doppelter Rechnung und einer Lösung für die Altersklassen.

**Unterarmstütz Irland.** 29 Jungen und 24 Mädchen stehen auf genau 180 s, die meisten aus wenigen Schulen, in denen kein Wert darüber liegt. Wahrscheinlich wurde dort bei 180 s beendet. P75, P90 und P95 sind nicht belastbar.

**Übrige.** Alle Zurückstellungen sind begründet. In Ecuador übertrifft P75 der 15- und 16-Jährigen (46 und 48 cm) die trainierten U15-Fussballer aus Kroatien (44 cm); die Aussage, Sporttreibende lägen über der Mitte, ist deshalb gestrichen.

## 7. Kraftdreikampf, kleine Gruppen nach den neuen Mindestgrössen

Anlass: Betreiberentscheid vom 22.12.2026 (Statistikplan Nachtrag 11). 100 Gruppen mit 30 bis 119 Personen hingen bisher nur an der Personenzahl.

**Zweite Rechnung (blind, eigenes Skript):** alle 100 Gruppengrössen und Mediane gleich, 92 von 100 Intervallen innerhalb der Toleranz, die übrigen knapp daneben (Ziehungsrauschen, zum Teil Rundung).
Je Kennzahl 41 Gruppen mit 50–119 und 9 mit 30–49 Personen, 472 fachlich zurückgestellt, 6 unter 30. Beide Kennzahlen zusammen: 82, 18, 944 und 12, wie von der Koordination gerechnet.

**Unabhängige Prüfung: 97 übergeben, 3 zurückgestellt** (Unsicherheit über 15 %, Nachtrag 12): Kniebeuge Frauen 70–79 in der Klasse 84+ (beide Kennzahlen) und Kniebeuge je Körpergewicht Frauen 70–79, Kategorie nicht als geprüft vermerkt.

- **Doppelzählung:** hier nicht gefunden, in der späteren Nachrechnung doch (vertauschte Vor- und Nachnamen, siehe unten). 75 von 342 Frauen (70–79, geprüft) stehen in mehreren Gewichtsklassen; Personenzahlen der Klassen deshalb nie addieren.
- **Fehlendes Alter:** in den Altersklassen 50–79 höchstens 7 %, bei 70–79 (geprüft) 1–2 %.
- **Alter 70–79:** Ab 75 liegt die Last je Körpergewicht meist tiefer, in der Hauptgruppe um 0 bis 11 %.
- **Herkunft:** Ein Land oder Verband kann den Median kleiner Gruppen verschieben. Ohne die USA steigt das Bankdrücken der Frauen bis 76 kg von 42,5 auf 50 kg; ohne den japanischen Verband sinkt die Kniebeuge der Männer 70–79 bis 59 kg von 100 auf 90 kg (Stand vor Nachtrag 13, heute 97,5 kg).
- **Umkehrungen, nicht geglättet, Intervalle überlappen:** Männer 70–79 bis 59 kg über bis 66 kg (nach Nachtrag 13 nicht mehr beim Kreuzheben in Kilogramm); Frauen 70–79 Kniebeuge bis 57 über bis 63 kg, Kreuzheben bis 69 über bis 76 kg, Kniebeuge und Kreuzheben bis 84 über 84+; Bankdrücken Frauen 50–59 bis 47 über bis 52 kg.
- **Datenschutz:** Mediane ab 30 Personen aus öffentlicher, gemeinfreier Quelle sind unbedenklich. Kein Minimum, kein Maximum, keine Einzelwerte.

**Zweite unabhängige Nachrechnung ([PRUEFUNG-KDK-KLEIN.md](PRUEFUNG-KDK-KLEIN.md)) und Umsetzung (Nachtrag 13).** Der Bericht beschreibt den Stand davor. Umgesetzt sind:
- Vertauschte Vor- und Nachnamen zählen als eine Person. Nur Männer 70–79 bis 59 kg wechselt die Stufe: 48 statt 50 Personen, sechs Einträge vom Median zum Orientierungswert. Kein Median ändert sich um mehr als 2,5 %.
- Bleiben 97 kleine Gruppen: jetzt 75 mit Median und 22 mit Orientierungswert. Insgesamt weiter 801 übergeben, 3 wegen Unsicherheit zurück.
- Blinde Zweitrechnung nach Nachtrag 13: alle 804 Personenzahlen und alle 4584 Werte gleich, alle 100 Urteile zur Unsicherheit gleich.
- Herkunft jetzt mit eigener Zahl je kleiner Gruppe, nach dem Wettkampfort. Startende ohne Altersangabe hoben im Median weniger, in Kilogramm (3 bis 15 %) und je Körpergewicht (1 bis 8 %, vom Gegenleser gerechnet, alle Altersgruppen zusammen). Der Hinweis «keine klare Richtung» entfällt deshalb ganz.
- Gegengelesen von einem unbeteiligten Agenten: alle 888 Raw-Einträge ab 20 Jahren nachgerechnet, Personenzahlen und Mittelwerte gleich, Herkunftsanteile gleich. Der Bericht oben nennt für das Bankdrücken je Körpergewicht der Männer 70–79 bis 59 kg 1,14; alle drei übrigen Rechnungen ergeben 1,13.
- Knapp an der Grenze von 15 %: Kniebeuge je Körpergewicht Frauen 70–79 bis 52 kg (übergeben) und nicht als geprüft vermerkt (zurück). Mit anderen Ziehungen könnte es anders ausgehen.

**Auflagen für die Anzeige**
1. Personenzahl und Intervall zeigen. **Pflicht:** Innerhalb des Intervalls heisst es «im Bereich der Mitte», nicht besser oder schlechter.
2. 30–49 Personen: «kleine Stichprobe», ohne Note, Ampel, Rang und Prozentabweichung.
3. Die Hinweise zu Alter 70–79, Herkunft, Untergrenze der leichtesten Klasse und offener Klasse stehen in `bedingungen` und gehören in die Anzeige.
4. «Geprüft» heisst: Kategorie mit Dopingprüfung, nicht: diese Person wurde getestet.

**Übrige Datensätze:** Keine zurückgestellte Gruppe hing einzig an der Personenzahl. CMJ (Slowenien): bleibt zurück, weil die Quelle das Mittel aus drei Sprüngen nennt und KYDON den besten wertet. Tschechien 15–16 Jahre: andere Testfassung.

## Nicht geprüft

- Bootstrap-Intervalle, in keinem Datensatz nachgerechnet.
- CMJ-Artikel (10.1177/09593020261446743): Verlagsseite gesperrt (403). Mittel aus drei Sprüngen, Armhaltung und Gerät stammen aus PROTOKOLLE.md.
- Volltext van den Hoek 2024 und dessen Lizenz: nur das Abstract gelesen, Crossref war nicht abrufbar.
- Regelwerke anderer Verbände als der IPF und die Richtigkeit der Einträge in OpenPowerlifting.
- Rechte an der Ausgangsdatenbank der Schwimmzeiten.
- Ob gleichnamige Heber falsch zusammengeführt sind.

## 8. 1000 m, 5 km, 10 km, Marathon, Ruffier-Dickson (Nachtrag 14)

Zwei getrennte Rechnungen: 37 Gruppengrössen und 88 Perzentile gleich, die zweite ohne Blick auf die erste. Die Läufe prüfte danach ein unbeteiligter Agent. Alles KI, nichts menschlich. **Keine Gruppe wird übergeben.**

- **1000 m:** verworfen. Zeiten mit 10, 20, 30, 40 oder 50 Sekunden fehlen in allen Blättern beider Quellen, 1 bis 5 Sekunden sind mehr als doppelt so häufig wie üblich. Vermutlich ging beim Speichern die Schlussnull verloren. Auch 800 m betroffen.
- **Ruffier-Dickson:** Männer 18–29, 37 Personen, halbes Intervall 20 % der Mitte (Grenze 15 %). Übrige Gruppen unter 30.
- **Läufe, Rechnung:** Die gedruckten Mediane des Artikels sind auf die Sekunde getroffen. Der Speicherfehler der 1000 m kommt hier nicht vor. Unstimmige Streckenpaare bei 50 von 1387 (5 km), 66 von 946 (10 km) und 17 von 1022 Personen (Marathon); P10 und P90 sind deshalb nicht belastbar.
- **Läufe, Auswahl:** Im Marathon 16 bis 17 % schneller als New York 2013, je rund 43 Minuten. Für 5 und 10 km fehlt ein Aussenvergleich.
- **5 km:** Männer 18–59 und Frauen 30–49 (sechs Gruppen) wären nach dem Plan als `variante` möglich, höchstens Median und Quartile. KYDON hat kein Merkmal «Rennen», deshalb zurück.
- **10 km und Marathon:** ganz zurück. Nur einzelne Altersgruppen halten die Regeln ein; das lädt zum falschen Übertragen auf andere ein. Für die Marathonzeiten gilt zudem der Entscheid der Koordination: Wettkampfergebnisse sind keine Testwerte.
- **Prüfrechnung «ohne Zeiten auf volle Minuten»:** untauglich. Langsamere runden öfter; streicht man diese Zeiten, wird der Rest zwingend schneller. Sie misst also Tempo, nicht Rundung. Sie bleibt trotzdem in Kraft, bis der Betreiber sie ersetzt.
  Vorschlag: alle vollen Minuten gleichsinnig um 30 s verschieben, Vielfache von 5 Minuten um 150 s, Grenze 2 % für jedes gezeigte Perzentil. Danach blieben zurück: 5 km Männer 60–69; 10 km Männer 18–29, 40–49 und 60–69. Milder und strenger zugleich, aber nach Kenntnis der Ergebnisse vorgeschlagen.
- **Versäumnis:** Nachtrag 14 rechnete eine Quelle, die Nachtrag 7 ausgeschlossen hatte, ohne das zu begründen.
