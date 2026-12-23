# Darf das Viertel in Worten stehen? Unabhängige Prüfung aller Gruppen ab 120 Personen

Stand 23.12.2026, Zweig `cloud/s-quartile`. Grundlage: Betreiberentscheidungen 02 bis 05 ([Wortlaut](../masterauftraege/), Datei 09, Abschnitt C).
Von einer KI erarbeitet, keine menschliche Fachprüfung, nicht abgenommen. Kein Produktcode geändert. Mit der Sitzung Referenzen nicht abgesprochen.
Liste je Gruppe mit Fundstelle: [quartilpruefung.json](quartilpruefung.json), erzeugt von `node scripts/quartilpruefung.mjs`.

## Ergebnis

426 von 567 Gruppen haben mindestens 120 Personen.

| Urteil | Gruppen | Welche |
|---|---|---|
| **Viertel in Worten zulässig** | 364 | Kniebeuge, Bankdrücken, Kreuzheben im Wettkampffeld (352); Griffkraft stehend, Pratt (12) |
| **Nur Median** | 4 | Klimmzüge Männer, Laktattest Fussball, Wingate Fussball (2) |
| **Modellierte Referenz** | 28 | Griffkraft Tomkinson (22), Griffkraft Dodds (6) |
| **Nicht zulässig** | 30 | 29 Gruppen, deren Quelle nur Mittelwerte nennt; Klimmzüge Frauen |

120 Personen reichen für das Viertel in der Mitte eines Viertels, nicht an seiner Grenze. Ohne Hinweis stünde rund jede zehnte Person im falschen Viertel.
Nennt die App an der Grenze beide Viertel, sinkt das in der Simulation auf unter 1 %.

## Massstab

Ein Viertel in Worten ist zulässig, wenn alle vier Punkte zutreffen:

1. Die Quelle nennt P25, P50 und P75, direkt aus gemessenen Personen gezählt.
2. Mindestens 120 Personen, jede einmal.
3. Die App stellt sicher, dass die Person zur Gruppe gehört, oder die Gruppe wird ausdrücklich genannt.
4. Bekannte Bedingungen, die den Messwert verschieben, stimmen überein oder werden abgefragt.

Fehlt nur Punkt 4 oder fehlen die Quartile bloss im Bestand, bleibt es beim Median.

## Urteil je Quelle

Gelesen ist jeweils das Original, nicht unsere eigene Einordnung. Angaben zu den Arbeiten aus PubMed und PubMed Central.

| Quelle | Gruppen, Personen | Was die Quelle nennt | Passung zum Test der App | Urteil |
|---|---|---|---|---|
| OpenPowerlifting, Rohdatei 2026-12-19 | 352; 130–67 609 | Einzelne Starts. Quartile selbst nachgerechnet | Gleiche Übung, ein Versuch, Raw, Wertung und Wettkampfart werden abgefragt. Nur Angetretene | **Viertel**, nur «innerhalb des Wettkampffelds» |
| Pratt 2021 ([10.1007/s11357-021-00410-5](https://doi.org/10.1007/s11357-021-00410-5)) | 12; 120–1353 | Tab. 2: P5 bis P95 mit P25, P50, P75 je Altersgruppe | Stehend, Arm gestreckt, Mittel der besten Werte beider Hände: passt. Quelle zwei Versuche je Hand, App drei. Freiwillige, 82 % mit Hochschulbildung (in Irland rund die Hälfte) | **Viertel** als empirischer Vergleich |
| Aandstad 2021, Männer ([10.1007/s00421-021-04784-4](https://doi.org/10.1007/s00421-021-04784-4)) | 1; 18 847 | Tab. 1: Median 7, P25 = 3, P75 = 10. **Im Bestand fehlen P25 und P75** | Obergriff, gestreckte Arme, kein Schwung: passt. Fittere sind überrepräsentiert; bereinigt lägen die Kraftmittel 3–8 % tiefer | **Nur Median**; Viertel, sobald Tab. 1 ergänzt ist |
| Aandstad 2021, Frauen | 1; 11 927 | Im Bestand P90 und P95. Der Median 5 (2–10) in Tab. 1 gilt für **waagrechte** Klimmzüge | Kein Quartil für den senkrechten Klimmzug | **Nicht zulässig**; die 5 (2–10) nie übernehmen |
| Schwesig 2019 ([10.3389/fphys.2019.00886](https://doi.org/10.3389/fphys.2019.00886)) | 1; 152 | Tab. 2, Total: P10 bis P90 direkt | Quelle: 3-min-Stufen zu 1,8 km/h, 0 % Steigung. Die App fragt nur Laufband und 4 mmol/l ab. Mehrere Tests je Spieler sind gemittelt, die Verteilung ist dadurch eher zu eng | **Nur Median** |
| Nikolaidis 2018 ([10.3389/fphys.2018.01619](https://doi.org/10.3389/fphys.2018.01619)) | 2; 130 und 211 | Tab. 3: P5 bis P95 direkt, Verfahren nicht genannt | Bremslast 7,5 % passt. Startart nennt die Quelle nicht; die Bremsart (mechanisch) fragt die App nicht ab | **Nur Median** |
| Dodds 2014 ([10.1371/journal.pone.0113637](https://doi.org/10.1371/journal.pone.0113637)) | 6; 288–3339 | P10 bis P90 aus einem GAMLSS-Modell über alle Alter | Mischung aus Sitzen und Stehen und aus fünf Gerätearten. Auf ganze kg gerundet: mit 5 Jahren liegen P25, P50, P75 bei 7, 8, 9 kg | **Modellierte Referenz** |
| Tomkinson 2025 ([10.1016/j.jshs.2024.101014](https://doi.org/10.1016/j.jshs.2024.101014)) | 22; 139–919 (Untergrenze) | Zehnerschritte, **kein P25 und kein P75**. Monte-Carlo-Daten aus Mittel und SD, danach GAMLSS | 49 % der Studien im Stehen, auf ein Bezugsprotokoll umgerechnet | **Modellierte Referenz** |
| Loe 2013 ([10.1371/journal.pone.0064319](https://doi.org/10.1371/journal.pone.0064319)) | 10; 199–526 | Tab. 2: Mittel und SD | Laufband, ausbelastet | **Nicht zulässig**, Abstand zum Mittel |
| Koivunen 2026 ([10.1111/sms.70322](https://doi.org/10.1111/sms.70322)) | 2; 380 und 502 | Tab. 2: Mittel und SD | Kontaktmatte passt. Zusammengelegte Gelegenheitsstichproben | **Nicht zulässig**, Abstand zum Mittel |
| Nikolaidis 2021 ([10.3389/fpsyg.2021.729247](https://doi.org/10.3389/fpsyg.2021.729247)) | 1; 158 | Tab. 1: Mittel und SD | Altersgrenzen sind eine Annahme von KYDON | **Nicht zulässig**, Abstand zum Mittel |
| NNYFS 2012 ([Datentabelle](https://www.cdc.gov/nchs/data/databriefs/db139_table.pdf)) | 4; 231–370 | Mittel und Standardfehler, gewichtet | Ausführung passt | **Nicht zulässig**, Abstand zum Mittel |
| Allisse 2025 ([10.3390/ijerph22030417](https://doi.org/10.3390/ijerph22030417)) | 12; 123–277 | Mittel und SD; Perzentile nur als geglättete Kurven (LMS) im Bild | Zeitnahme und Start nicht genannt | **Nicht zulässig**, Abstand zum Mittel. Würden die Kurven je übernommen: modellierte Referenz |

### Nachweis: Wettkampfgruppen

Mit eigenem Skript aus der Rohdatei gerechnet (`scripts/quartile-openpowerlifting.py`; Regeln aus dem [Statistikplan](referenzdb/STATISTIKPLAN.md), ohne das bestehende Rechenskript zu öffnen).
**Alle 352 Personenzahlen stimmen genau, alle 1056 Quartile bis auf Rundung** (höchstens 0,25 kg oder 0,005 kg je kg).
In 136 der 352 Gruppen stammt mehr als die Hälfte der Starts aus einem einzigen Austragungsland. 115 Gruppen vergleichen über alle Gewichtsklassen die Last je Körpergewicht; das gehört an die Aussage.

### Nachweis: Pratt ist gezählt, nicht geglättet

Die Arbeit nennt LMS für die Kurven in Fig. 1, sagt aber nicht, wie Tab. 2 entstand. Geprüft an der Form: Passt man die LMS-Verteilung an die sieben Perzentile einer Zeile an,
bleibt bei echten Modellwerten nur der Rundungsfehler (rund 0,001 SD). Bei Pratt bleiben 0,019 bis 0,084 SD, in der Grössenordnung simulierter echter Stichproben gleicher Grösse
(im Median 0,071 bei 120 Personen, 0,023 bei 1100). Zudem fehlen die Perzentile ab 80 Jahren «due to limited data availability», was für ein Kurvenmodell nicht nötig wäre.
Das ist ein starkes Indiz, kein Beleg im Wortlaut. Bei Nikolaidis 2018 (0,050 und 0,070 SD) gilt dasselbe.

## Wie unsicher ist eine Viertelgrenze?

Wahrer Rang der gedruckten Grenze, 95-%-Bereich, und Anteil der Gruppe, der näher an einer Grenze liegt, als sich unterscheiden lässt:

| Personen | P25 liegt wahr bei | P50 liegt wahr bei | in Grenznähe | falsches Viertel ohne Hinweis |
|---|---|---|---|---|
| 120 | 18 bis 33 | 41 bis 59 | 49 % | 10 % |
| 200 | 20 bis 31 | 43 bis 57 | 38 % | 8 % |
| 400 | 21 bis 30 | 45 bis 55 | 27 % | 5 bis 6 % |
| 1000 | 22 bis 28 | 47 bis 53 | 17 % | nicht gerechnet |
| 10 000 | 24 bis 26 | 49 bis 51 | 5 % | nicht gerechnet |

- **Reicht das an der Grenze? Nein.** Wer genau auf einer Grenze liegt, wird etwa zur Hälfte falsch eingeordnet, unabhängig von der Gruppengrösse. Bei 120 Personen und 4 Rangpunkten Abstand sind es noch 18 bis 19 %, bei 8 Punkten 3 bis 4 %.
- **In der Mitte eines Viertels reicht es.** Deshalb ist 120 als Untergrenze haltbar, wenn die Grenze eigens behandelt wird.
- **Die Bereiche sind Untergrenzen.** Sie setzen eine Zufallsauswahl voraus. Zieht man im Kraftdreikampf ganze Verbände statt einzelner Personen, wird der Bereich im Median 1,3-mal (unter 200 Personen) und 1,4-mal (200 bis 600) so breit, in Einzelfällen bis viermal.
- **Gleiche Werte:** Auf einer Grenze liegen in den Gewichtsklassen im Median 5 % der Gruppe, höchstens 12 %, weil in 2,5-kg-Schritten geladen wird. Bei Klimmzügen fallen ganze Wiederholungen auf P25, P50 und P75.
- Der Messfehler der eigenen Messung kommt hinzu und ist hier nicht enthalten.

## Vorschlag für die Anzeige am Rand

Kein neuer Schwellenwert. Die Breite der Grenzzone folgt aus der Personenzahl, mit demselben 95-%-Bereich, den `rankInterval` in der App schon verwendet.

1. Zu jeder Viertelgrenze gehört ihr 95-%-Bereich in der Einheit des Tests. Für die Wettkampfgruppen liegt er vor (`ki95`), für Pratt folgt er aus den gedruckten Nachbarperzentilen. Alle Werte stehen als `grenzen_95` in der JSON-Datei.
2. Liegt der Messwert in keinem Bereich: ein Viertel, zum Beispiel «Zweites Viertel von oben».
3. Liegt er in einem Bereich, Ränder eingeschlossen: beide Viertel, zum Beispiel **«Zwischen zweitem und oberstem Viertel. Mit 138 Personen lässt sich das nicht genauer sagen.»**
4. Liegt er in zwei Bereichen zugleich: kein Viertel, nur der Median. Mit `ki95` kommt das in keiner der 352 Gruppen vor, bei Ziehung nach Verbänden in 11.

Beispiel Kniebeuge, Frauen 40 bis 49 Jahre, Klasse bis 47 kg, 138 Personen: Median 85 kg, Bereich 80 bis 91,5 kg. Mit 90 kg stünde dort «Zwischen zweitem Viertel von unten und zweitem Viertel von oben», mit 92,5 kg «Zweites Viertel von oben».

In der Simulation (120, 152, 200 und 400 Personen, symmetrisch und schief verteilt) war ein einzeln genanntes Viertel in 0,1 bis 0,3 % der Fälle falsch, mit ähnlichen Personen in 20 Verbänden in 0,4 %.
Der Preis: Bei 120 Personen liest etwa jede zweite Person zwei Viertel. Das ist der ehrliche Stand der Daten.

## Nebenbefunde für den Bestand

| Befund | Folge |
|---|---|
| Aandstad, Männer: P25 = 3 und P75 = 10 stehen gedruckt in Tab. 1 (CC BY 4.0) und fehlen im Eintrag | Ergänzen, danach ist das Viertel zulässig |
| Wingate: Der Hinweis am Vergleich sagt, die App starte fliegend. In Kurzanleitung und Ablauf des Tests steht keine Startart | Startart festlegen oder den Hinweis ändern |
| Dodds: Mit 5 Jahren ist die Rundung auf 1 kg so grob wie der Abstand zweier Quartile | Nur den Median zeigen, auch als modellierte Referenz |

## Nicht geprüft

- Zusatzdateien: Aandstad Online Resource 6 (P90 und P95 der Frauen, Zehnerperzentile der Männer) und Allisse (Mittel und Personen je Alter). Die Sperre bei Aandstad, Frauen, folgt schon aus Tab. 1.
- Personenzahlen je Altersklasse bei Tomkinson; unsere sind eine Untergrenze aus einer der Studien.
- Wie stark ein dritter Versuch bei der Griffkraft den Wert hebt. Bekannt ist nur die Richtung: leicht zu günstig für die App.
- Verzerrung durch fehlende Altersangaben bei OpenPowerlifting; sie steht bereits am Vergleich.
