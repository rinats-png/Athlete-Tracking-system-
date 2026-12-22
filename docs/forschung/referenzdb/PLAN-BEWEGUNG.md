# Rechenregeln, Teil Kampfsport und Bewegung

Ergänzt [STATISTIKPLAN.md](STATISTIKPLAN.md) (Fassung 1, Zweig der Leistungsdaten) um eigene Datensätze. Dessen Mindestzahlen, Quantilverfahren (Typ 7) und Intervalle
(Bootstrap, 2000 Ziehungen über Personen) gelten unverändert. Unter 50 Personen je Gruppe nennen wir nur die Zahl.

**Zur Reihenfolge, offen gesagt:** Die Regeln wurden je Datensatz im Arbeitsordner festgehalten, bevor gerechnet wurde (Uhrzeiten unten). Hier eingecheckt wurden sie
erst danach. Wo Teilergebnisse schon bekannt waren, steht es dabei. Die zweite Rechnung kennt die Ergebnisse der ersten nicht.

| Datensatz | Festgelegt (22.12.2026, UTC) | Person und gezählter Wert | Ausschluss | Gruppen und Grössen | Vorher bekannt |
|---|---|---|---|---|---|
| Sprunglandungen (10.6084/m9.figshare.28890545) | 16:56 | je Person der beste von bis zu drei unermüdeten Versuchen; Flugzeit aus der Bodenkraft (Schwelle 20 N) | Flugzeit unter 0,05 oder über 1 s, Höhe unter 2 oder über 80 cm | Geschlecht, nur ohne frühere Knieverletzung; CMJ beidbeinig | einzelne Sprunghöhen eines Beins im Protokoll der Autoren |
| Sportstudierende (10.5281/zenodo.18190244) | zwischen 17:01 und 17:03 | ein Wert je Person wie geliefert | leer, 0 oder kleiner, Sprung über 90 cm | Geschlecht; CMJ, Squat Jump, Rumpfstrecker-Halten, Beugehang | keine Werte |
| Oberkörper-Y-Balance (10.6084/m9.figshare.5705479) | 17:04 | je Arm Mittel der drei normierten Richtungen | fehlende Richtung, Composite unter 40 oder über 160 % | alle; Geschlecht | keine Werte |

Kleine Datensätze (unter 50 Personen: Sit-and-Reach mit Dorsalflexion, Schulterrotation Handball, Volleyball und Tennis, Einbeinsprung Fussball) liefern keine
Gruppenwerte. Nicht gerechnet werden Datensätze mit auffälliger Integrität oder unbekanntem Protokoll; Gründe stehen im Verzeichnis.

## Nachtrag nach der blinden Zweitrechnung (22.12.2026, 17:14 UTC)

Geschrieben, als die Ergebnisse beider Rechnungen bekannt waren. Es ändert nur, was veröffentlicht wird, keine Rechenregel.

- **Sportstudierende:** Werte beider Rechnungen gleich. Übernommen werden CMJ, Squat Jump und Rumpfstrecker der Männer, jeweils als eigene Variante. Der Beugehang
  entfällt, weil die App den gestreckten Hang misst. Die Intervalle rechnet `scripts/referenzdb/sportstudierende.py`; sie können von anderen
  Ziehungen um wenige Einheiten abweichen (Rumpfstrecker, oberes Quartil: obere Grenze 117 oder 120 s).
- **Oberkörper-Y-Balance:** zurückgestellt. Die Autoren werten vermutlich das Mittel aus dem zweiten und dritten Versuch, gerechnet wurde eine andere Spalte. Ein Wechsel
  der Spalte nach Kenntnis der Werte braucht zuerst einen Beleg aus dem Volltext.
- **Sprunglandungen:** nur 10 bis 12 Personen je Gruppe, keine Werte. Zwei Gruppen wichen um höchstens 0,1 cm ab, weil der Umgang mit kurzen Unterbrechungen der
  Flugphase nicht geregelt war.

- **Rundung:** Das Modul läuft über den gemeinsamen Befehl `scripts/referenzdb/laden.py` und rundet wie dort auf die Auflösung der Quelle. Der Rumpfstrecker steht
  deshalb in ganzen Sekunden (Median 77,5 wird 78).

## Publizierte Tabellen (22.12.2026, 17:17 UTC)

Festgelegt nach der ersten und zweiten Lesung der Griffsport-Tabellen, also in Kenntnis dieser Werte; für Schlag- und Trittsport und Beweglichkeit vor deren Ergebnis.

- Zwei unabhängige Lesungen am Original; die zweite kennt die erste nicht. Abweichungen werden am Original geklärt, sonst bleibt der Wert draussen.
- Nur Mittel und Standardabweichung, wie gedruckt. Keine Perzentile, keine Stufe, keine Zusammenlegung von Gruppen. Bei Trainingsstudien nur der Vortest.
- Mindestens 20 Personen je Gruppe, und dann höchstens Orientierung. Die Durchsicht in `docs/forschung/welle2/gruppe-b.md` verlangte 30; ob Gruppen von 20 bis 29 in der
  App erscheinen, ist nicht entschieden.
- Nur wenn ein Athlet die Messung nachstellen kann. Lässt die Quelle Haltung, Tiefe, Armeinsatz oder Nullpunkt offen, wird nichts übernommen.
- Gleiche Personen in mehreren Arbeiten zählen einmal (kroatische Ringer: drei Arbeiten mit derselben Genehmigungsnummer).
- Gedruckte Perzentile gelten nur, wenn die Gruppe die Mindestzahl aus STATISTIKPLAN.md erreicht; kleinere stehen als `null`. Ausnahme seit dem Betreiberentscheid: ein gedruckter Median ab 30 Personen, nur als Orientierung. Ergänzt um 17:24 UTC, nachdem die
  Tabellen zur Beweglichkeit gelesen waren. Ohne diese Regel stünden mehr Werte da, nicht andere.
- Zusammengerechnet wird nur, was sich in Sportart, Geschlecht, Niveau und Protokoll nicht unterscheidet. BJJ: eine Stichprobe, vom Zufall in zwei Trainingsgruppen geteilt, Vortest;
  zulässig und als `zusammengerechnet` gekennzeichnet. Ringen: geteilt nach Medaille bei der Landesmeisterschaft, also nach Niveau; unzulässig und gelöscht.

## Mindestgrössen nach dem Betreiberentscheid (22.12.2026, umgesetzt 18 Uhr UTC, alle Werte bekannt)

Altersgrenzen stehen nur so da, wie die Quelle sie nennt, nie als kleinstes und grösstes Alter der Rohdaten.
Einzige Ausnahme: eine feste Altersstufe, die wir selbst setzen und nach der wir die Personen aus den Einzelangaben auswählen.

**Sportstudierende, berichtigt am 22.12.2026, etwa 19 Uhr UTC:** Der Vermerk «keine Altersangabe in der Quelle» war falsch, die Datei nennt das Alter je Person. Festgelegt ist jetzt die Stufe 18 bis 24 Jahre;
gewählt nach der Zahl der Personen je Stufe und in Kenntnis der alten Werte (ohne Altersgrenze), aber bevor die Werte der Stufe gerechnet waren. Fünf Männer ab 25 fallen weg, es bleiben 123.
Gezeigt werden die Quartile nur Männern von 18 bis 24.

Unter 30 Personen kein Fremdvergleich. Ab 30 Orientierung, ab 50 Median, ab 120 Quartile, ab 200 P10/P90, ab 400 P5/P95. Diese Zahlen ersetzen die früheren Anzeigegrenzen in diesem Dokument.
Die Grösse erlaubt nur, sie verpflichtet nicht: Fachliche Gründe senken die Anzeige weiter. Mischt die Quelle Niveaus, muss ein Niveau allein die Grösse sicher erreichen, sonst
wird nichts gezeigt (Taekwondo: nur die 33 Regionalen ab 18; Tennis: Mädchen ab 15 nicht). Ergebnis je Gruppe: [NEUBEWERTUNG-BEWEGUNG.md](NEUBEWERTUNG-BEWEGUNG.md).

## Sit-and-Reach (22.12.2026, nach beiden Lesungen festgelegt, alle Werte bekannt)

Norwegen: ein Wert je Person wie geliefert, Altersstufen wie im Artikel (20–29 bis 60–64), Quantile Typ 7. Die gedruckten Quartile folgen Typ 6 und weichen deshalb leicht ab.
Basketball Portugal: nur die Altersstufen ab 30 Personen, davon nur Median, Mittel und Streuung. Beide zeigen nichts, bis die App den Nullpunkt festlegt. Werte mit verschiedenem Nullpunkt
werden nicht ineinander umgerechnet.

## Gleichgewicht (22.12.2026, nach beiden Lesungen festgelegt, alle Werte bekannt)

Abgelegt wird nur, wo die Quelle einen Median und eine widerspruchsfreie Personenzahl von mindestens 30 je Gruppe druckt. Reine Mittelwerte bleiben im Verzeichnis und werden nicht in Mediane
oder Perzentile umgerechnet. Alles liegt unter `wartend/`, weil es Beobachtungswerte sind.

Oberkörper-Y-Balance Ruhrgebiet: rechter und linker Arm stehen als eigene Gruppen da, es sind dieselben Personen. Der Median ist geglättet, Mittel und Streuung nicht.

Keine brauchbare Quelle fand sich für den Star Excursion Balance Test im Ablauf der App, den Storchenstand, den Stabilitätsindex und den Gelenksinn von Knie und Schulter. Nach
Copenhagen-Halten, einbeiniger Beinbeuger-Brücke (`single_leg_hamstring_bridge`), Adduktorenkraft, Ausfallschritten auf Zeit, Wandsitz und Pistol Squat wurde nur kurz gesucht; der Leerbefund belegt dort wenig.
