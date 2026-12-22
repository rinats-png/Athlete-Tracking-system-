# Vergleichsgruppen nach Grösse: Neubewertung aller Einträge

Stand 22.12.2026. Grundlage: [Betreiberentscheid](../masterauftraege/06-BETREIBERENTSCHEIDUNGEN-1900.md), Ziffer 1. Regel im Code: `src/domain/groupSize.ts`,
Prüffälle an jeder Grenze: `tests/gruppengroesse.spec.ts`. Von einer KI erarbeitet, keine menschliche Fachprüfung.

## Die Regel

Interne Produktregel, keine Schwelle aus einer Quelle. Sie öffnet nie etwas: Protokoll, Alter, Geschlecht, Niveau und Rechte müssen zusätzlich passen.

| Personen | Was erscheint |
|---|---|
| unter 30, oder Zahl nicht belegt | kein Fremdvergleich |
| 30–49 | Mitte der Gruppe, sichtbar als «kleine Stichprobe, n Personen»; kein Abstand, kein Rang, keine Stufe |
| 50–119 | Mitte und Abstand in Prozent; im 95-%-Bereich der Mitte steht statt des Abstands «im Bereich der Mitte», wo der Bereich bekannt ist |
| 120–199 | in welchem Viertel der Wert liegt, kein genauer Rang. Nennt die Quelle nicht alle drei Quartile, bleibt es beim Median |
| 200–399 | dazu Rang von P10 bis P90 |
| ab 400 | dazu P5 und P95; erst hier auch Klassen einer Quelle |

Jede Person zählt einmal. Ausserhalb der äussersten erlaubten Marke steht nur «unter» oder «über». Ein Mittelwert heisst Mittel und wird nie zum Rang.

### Was ab 120 Personen auf dem Bildschirm steht

- **Kniebeuge, Bankdrücken, Kreuzheben (352 Gruppen):** Das Viertel in Worten, «Unterstes Viertel», «Zweites Viertel von unten», «Zweites Viertel von oben» oder «Oberstes
  Viertel innerhalb des Wettkampffelds». Ab 200 Personen steht der Rang dabei. **Das ist die grobe Einstufung des Entscheids.**
- **Andere Tests mit Quartilen:** ein Bereich oder Rang, als Orientierung gekennzeichnet, zum Beispiel «zwischen Perzentil 25 und 50». Dieselbe Auskunft, aber ohne das Wort «Viertel».
- **Quellen ohne Quartile (etwa VO₂max, CMJ mit Mittelwert):** nur der Abstand zur Mitte. Ein Viertel lässt sich daraus nicht ablesen und wird nicht errechnet.
- **Nirgends:** eine Note von «Schwach» bis «Elite». Sie verlangt zusätzlich eine Gruppe, die zur Person und zum Protokoll passt, nicht nur zum Wettkampffeld. Deshalb erscheint auch
  «Bis zur nächsten Stufe» bei keinem Test.

## Ergebnis

**Tests mit Fremdvergleich: vorher 21, nachher 15. Tests mit Note («Schwach» bis «Elite»): vorher 4, nachher keiner. Grobe Einstufung nach Vierteln: Kniebeuge, Bankdrücken und Kreuzheben.** «Vorher» ist Stand 4e67124c, «nachher» dieser Umbau.
Eine Stufe braucht mindestens 120 belegte Personen **und** ein passendes Protokoll. Bei den beiden Quellen, die bisher Stufen trugen, zählen Personen mehrfach oder vielleicht mehrfach;
alle übrigen dienen aus fachlichen Gründen nur zur Orientierung oder nennen nur Mittelwerte.

| Test | Vorher (Gruppen) | 30–49 | Mitte und Abstand | Viertel | P10–P90 | P5–P95 | Ohne Vergleich | Grund |
|---|---|---|---|---|---|---|---|---|
| Kniebeuge 1RM | 6 Stufe, 102 Orientierung | 3 | 11 | 8 | 17 | 77 | 6 | van den Hoek zählt Einträge; Ersatz OpenPowerlifting, 14 kleinere Gruppen neu |
| Bankdrücken 1RM | 6 Stufe, 125 Orientierung | 4 | 13 | 10 | 18 | 97 | 6 | wie oben, 17 neu |
| Kreuzheben 1RM | 6 Stufe, 125 Orientierung | 4 | 13 | 10 | 20 | 95 | 6 | wie oben, 17 neu |
| Griffkraft | 52 Orientierung | – | 2 | 2 | 13 | 23 | 12 | Tomkinson: Personen nur für 25–79 Jahre belegt |
| Judo-Fitnesstest (SJFT) | 4 Stufe | – | – | – | – | – | 4 | Personen in der Metaanalyse vielleicht mehrfach |
| Beep-Test 20 m | 18 Orientierung | – | – | – | – | – | 18 | Personen je Lebensjahr nicht genannt |
| Fran | 2 Mittel | – | – | – | – | – | 2 | Personen je Workout nicht genannt |
| Grace | 4 Mittel | – | – | – | – | – | 4 | wie Fran |
| Standweitsprung | 37 Orientierung | 2 | 9 | – | – | – | 26 | MoMo nennt keine Personen je Lebensjahr |
| Countermovement-Jump | 13 Mittel, 8 Orientierung | 4 | 15 | – | – | – | 2 | bei zwei Gruppen ist der Median widersprüchlich, mehr trägt die Grösse nicht |
| Liegestütz 40 s | 11 Orientierung | 6 | 5 | – | – | – | – | 30–119 Personen, Quelle nennt Mittelwerte |
| Sprung-Reichhöhe | 8 Orientierung | 2 | 6 | – | – | – | – | wie Liegestütz |
| VO₂max gemessen | 8 Orientierung, 12 Mittel | 2 | 18 | – | – | – | – | Fahrrad 34–94 Personen: nur Median |
| Wingate 30 s | 10 Orientierung | 2 | 6 | 1 | 1 | – | – | 40–211 Personen |
| Medizinballstoss sitzend | 3 Orientierung | – | 3 | – | – | – | – | 70–97 Personen |
| Rudern 2000 m | 5 Mittel | 1 | 4 | – | – | – | – | eine Gruppe unter 50 |
| Yo-Yo IR1 | 8 Mittel | – | – | – | – | – | 8 | gepoolte Studien, einzelne mehrfach in einer Gruppe |
| Squat Jump | 2 Mittel | 2 | – | – | – | – | – | beide unter 50 |
| Unterarmstütz | 10 Orientierung | – | – | – | – | 10 | – | unverändert, 531–1580 Personen |
| Klimmzüge | 2 Orientierung | – | – | – | – | 2 | – | unverändert, über 11 000 Personen |
| Lauf 1000 m | 3 Mittel | – | – | – | – | – | 3 | nicht die Grösse: mögliche Schreibfehler in den Zeiten, siehe unten |

Zusammen 590 Gruppen vorher, 541 nachher (Stand vor den Bewegungsdaten; mit ihnen 545 Gruppen in 17 Tests, mit den festen Messvarianten 589 in 26, siehe EINBAU.md). Der Ringertest bleibt gesperrt (anderer Ablauf); nach der Grösse (50–119) wäre ohnehin keine Stufe erlaubt.
Schwimmen und HYROX: keine Nutzung. Die Schwimmwerte stehen auch nicht mehr im Auslieferungspaket.

Gespeicherte Ergebnisse bleiben unverändert. Eine früher gezeigte Einordnung aus einer Gruppe, die heute keine belegte Grösse hat, wird nicht mehr wiederholt.

## Bisher zurückgestellte Gruppen

| Gruppe | Ergebnis |
|---|---|
| Kraftdreikampf, 100 Gruppen mit 30–119 Personen | 97 freigegeben (75 mit Median, 22 als kleine Stichprobe), 3 bleiben wegen Unsicherheit über 15 % zurück. Die App zeigt je Personengruppe eine der beiden Kennzahlen (Last in der Gewichtsklasse, sonst Last je Körpergewicht): zusammen 400 von 801 |
| Kraftdreikampf, 110 Gruppen mit 200–399 Personen | jetzt mit P10 und P90 |
| Kraftdreikampf unter 20 Jahren, mit Stützausrüstung, Nachwuchsklassen | bleiben zurück: fachliche Gründe, nicht die Grösse |
| Illinois, Ruffier-Dickson | unter 30 Personen, nur persönlicher Vergleich |
| Schwimmen | auch nach einem Ja zu den Rechten gesperrt: Die Quelle nennt keine Personen je Alter. Eine Lizenzanfrage sollte danach fragen |
| Bewegung und Kampfsport | geprüft ([Neubewertung](referenzdb/NEUBEWERTUNG-BEWEGUNG.md)); eingebaut sind T-Test Taekwondo (33) und Jiu-Jitsu (44) als Orientierung, die Sportstudierenden aus Valencia sind gesperrt ([EINBAU.md](EINBAU.md)) |

## Personenzahl nicht unmittelbar aus der Quelle

| Quelle | Was belegt ist | Entscheid |
|---|---|---|
| van den Hoek 2024, Kraftdreikampf | Wettkampfeinträge; dieselbe Person mehrfach | kein Vergleich |
| Sterkowicz-Przybycień 2019, SJFT ([10.3390/sports7080194](https://doi.org/10.3390/sports7080194)) | Metaanalyse; Arbeitsgruppen stehen mit mehreren Studien darin. Sicher ist nur die grösste Einzelstudie: 53 Senioren, 45 Junioren. Die Klassen sind aus Mittel und Streuung gerechnet | kein Vergleich |
| Schmitz 2018, Yo-Yo IR1 ([10.3389/fphys.2018.00870](https://doi.org/10.3389/fphys.2018.00870)) | gepoolte Mittel; `n` ist über die Studien aufsummiert. Laut Zusatzdatei steht dieselbe Studie bis zu fünfmal in einer Gruppe (Profis international: eine Arbeit fünfmal unter 21; nationales Niveau: eine fünfmal unter 37), Personen je Studie nennt sie nicht. Sicher ist nur der Durchschnitt je Studie, höchstens 23 | kein Vergleich, gleicher Massstab wie beim SJFT |
| Tomkinson 2025, Griffkraft | Personen je Altersklasse nicht genannt. Untergrenze aus einer der vereinten Studien, Landi 2020 ([10.1002/jcsm.12610](https://doi.org/10.1002/jcsm.12610)), Tab. 2 und 3: 25 bis 79 Jahre | 25–79 mit dieser Untergrenze, darunter und darüber kein Vergleich |
| Dodds 2014, Griffkraft | mit 5 Jahren bis zu zwei Messungen je Kind: gezählt wird die Hälfte. 10 und 15 Jahre: Angabe der Quelle, gezählt über ±2,5 Jahre. Mit genau 15 hat keine der Studien gemessen; der Wert ist geschätzt, das steht am Vergleich | nur mit genau 5, 10 und 15 Jahren |
| MoMo, Standweitsprung (PMC7516256) | nur Altersbänder, siehe unten | kein Vergleich |
| DAFIS, Beep-Test (PMC7932997) | 4868 Jungen und 4916 Mädchen über 10–18 Jahre zusammen, siehe unten | kein Vergleich |
| Mangine 2018, Fran und Grace (PMC6102159) | Personen je Workout nicht genannt | kein Vergleich |
| AMCOHF 2026, VO₂max Fahrrad ([10.1007/s00421-025-05978-w](https://doi.org/10.1007/s00421-025-05978-w)) | Gruppengrösse abzüglich aller Personen desselben Geschlechts ohne gemessenen Wert: Männer 34, 61, 87, 79; Frauen 60, 85, 94, 45 | mit dieser Untergrenze |
| OpenPowerlifting | jede Person einmal, mit ihrem jüngsten Wettkampf. Vertauschte Vor- und Nachnamen sind seit [Nachtrag 13](referenzdb/PRUEFUNG.md) zusammengeführt; dadurch sind Männer 70–79 bis 59 kg nur noch 48 Personen | Personenzahl der Auswertung |

### Lauf 1000 m: gesperrt wegen möglicher Schreibfehler

Die drei Gruppen stammen aus dem Schul- und Hochschultest in China: Schüler auf dem Land 2019 ([Li 2023](https://doi.org/10.1038/s41598-023-31190-x)) und Studenten in Jiangsu 2021
([Yin 2025](https://doi.org/10.1371/journal.pone.0335194)). In zwei anderen Dateien desselben Tests sind die Sekunden beschädigt: aus 4:10 wurde vermutlich 4:01 (VORSCHLAG-98.md,
Zweig `cloud/r-daten-verzeichnis`). Li gibt die Daten nur auf Anfrage heraus, Yin nur über das chinesische Bildungsministerium; beide Arbeiten drucken nur Mittelwert und Streuung.
Der Fehler ist hier also weder belegt noch ausgeschlossen. Bis jemand die Rohzeiten prüft, gibt es keinen Vergleich.

### Gesucht: Personen je Lebensjahr bei Beep-Test und Standweitsprung

Gelesen am 22.12.2026, niemand angeschrieben. Für beide Tests fand sich keine belegte Zahl und keine belegte Untergrenze je Lebensjahr.

| Unterlage | Was sie nennt | Warum es nicht reicht |
|---|---|---|
| MoMo, Zusatzdatei Tab. 1 | Jungen/Mädchen: 4–5 J. 165/165, 6–10 J. 571/594, 11–13 J. 441/425, 14–17 J. 463/454 | Altersbänder; Teilnehmende insgesamt, nicht je Test |
| MoMo, Fact Sheet Kraft (KIT) | Standweitsprung Welle 1, Jungen: 4–5 J. 215, 6–10 J. 512, 11–13 J. 367, 14–17 J. 433 | Altersbänder; andere Zählung als im Artikel |
| MoMo, Abschlussbericht der ersten Erhebung 2003–2006 | Mittelwerte je Lebensjahr, Personen nur gesamt (4504) | andere Erhebung als die Perzentile, keine Zahl je Lebensjahr |
| DAFIS, Schwesterarbeit [10.3390/ijerph19073963](https://doi.org/10.3390/ijerph19073963), Zusatztabellen S1–S12 | dieselben 15 287 Personen in Zweijahresgruppen, etwa 3060 mit 10–12 J. | beide Geschlechter und alle Tests zusammen; der Beep-Test nur als Summe (4837 Jungen, 4886 Mädchen) |

Aus einem Altersband auf ein Lebensjahr zu teilen wäre eine Schätzung. Eine Zählung je Lebensjahr können nur die Autoren liefern; das bräuchte eine Freigabe des Betreibers.

Übrige Quellen: Personenzahl je Gruppe wie gedruckt. Bei Nowak 2024 (Sprung Fussball, eine Akademie, 2018–2022) ist offen, ob Spieler in mehreren Jahren
vorkommen. Gemessen wurde einmal im Jahr, im Juni; innerhalb eines Lebensjahrs steht dieselbe Person damit in der Regel nur einmal.

## Altersangaben

Nur zwei Quellen geben Werte für ein genaues Alter statt für eine Altersgruppe an. Dodds gilt nur im gedruckten Lebensjahr. MoMo druckt halbe Jahre; die App nahm die Jahresmitte,
heute gibt es dort keinen Vergleich. Käme MoMo zurück, wäre zuerst diese Zuordnung zu prüfen. Alle anderen Quellen nennen Altersgruppen. Bei CMJ optisch, Unterarmstütz,
Sprung und Wingate Fussball sowie Beep-Test sagt die Quelle nicht, ob mit «12 Jahre» das vollendete Lebensjahr gemeint ist; die App liest es so.

## Offen

- **Tomkinson:** Die Perzentile stammen aus simulierten Daten (Mittel und Streuung vieler Studien, danach eine Kurve). Die App zeigt sie weiter als veröffentlichte Perzentile zur
  Orientierung. Ob das zum Grundsatz «nichts aus Mittel und Streuung in Perzentile umrechnen» passt, entscheidet die Fachstelle; umgerechnet hat hier die Quelle, nicht KYDON.
- **Griffkraft mit 15 Jahren (Dodds):** Darf ein Modellwert als Vergleich stehen, wenn niemand in diesem Alter gemessen wurde?
- **Unsicherheit ab 120 Personen:** Für Viertel und Rang ist kein Unsicherheitsbereich hinterlegt. Nahe einer Grenze kann das Viertel zufällig sein.
- **Vergleich im eigenen Team** des Trainers: Der Entscheid nennt ihn nicht, er ist hier nicht geändert (Frage V14 der [Abnahmekriterien](../sprint/ABNAHMEKRITERIEN-NEU.md)).
