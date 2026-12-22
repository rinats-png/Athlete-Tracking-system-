# Korrektur der zehn Formeltexte: Nachweis je Nummer

Lesetiefe «heute» = bei der Korrektur selbst über PubMed nachgelesen.
Alles andere stützt sich auf die Lesungen in [formeln.md](formeln.md).
Kein Originaltext wurde übernommen.

| Nr. | Rechnung | Originalquelle gelesen | Referenzrechnung (Prüffall) | Offen |
|---|---|---|---|---|
| 0 1RM | unverändert, Text ergänzt | Epley: **nein** (nur Drittzitat). [Reynolds 2006](https://doi.org/10.1519/R-15304.1): Abstract heute | B-01, B-09, B-61 | Zehnergrenze nur an Brust- und Beinpresse gezeigt |
| 6 Kampfausdauer | unverändert, Text ergänzt | **keine Quelle** (eigene Verrechnung) | B-46, B-62 | Achse streichen ist Produktfrage |
| 10 Ermüdungsindex | Zirkel: erster gegen letzten Satz; alte Zahlen werden nie verrechnet | Glaister 2008: **heute nein** (laut formeln.md teilweise) | zirkel.spec, formeln-korrektur, B-38, B-40, B-63 | Percentage decrement nicht übernommen |
| 11 Lastsprung | unverändert, Text ergänzt | [Foster 2001](https://doi.org/10.1519/00124278-200102000-00019) und [Nielsen 2014](https://doi.org/10.2519/jospt.2014.5164): Abstracts heute; keine nennt die 30 % als Grenze | B-70, B-71, C-03 | 30 % bleibt Festlegung |
| 12 Ermüdungsresistenz | Schwelle ohne gesetzte 3 Punkte; Brick nur 5 km; sechs Tage | [Maunder 2021](https://doi.org/10.1007/s40279-021-01459-0): Abstract heute; keine Schwelle | C-18, C-19, C-76, durability.spec | Quotient und Schwelle ohne Quelle |
| 14 Disziplinspannen | Abzeichen nimmt die schwächere Nähe, Stärke «moderate» | Thomas 2016, Shaw 2014: **heute nein** (laut formeln.md teilweise bzw. Abstract) | B-66, C-39, formeln-korrektur | Spannen selbst nicht am Primärtext geprüft |
| 29 Monotonie | Tage mit Einheit ohne RPE zählen nicht; kein Wert statt «0» | [Foster 1998](https://doi.org/10.1097/00005768-199807000-00023): Abstract heute; [Haddad 2017](https://doi.org/10.3389/fnins.2017.00612): Volltext heute (Mittel der Tageslast / Standardabweichung über eine Woche) | C-04, C-28, C-33, B-72, formeln-korrektur | siehe «Fehlende Tage» |
| 30 Belastungsverhältnis | erst bei vier Wochen Abdeckung, 14 Tagen und Einträgen in jeder Woche | [Impellizzeri 2020](https://doi.org/10.1123/ijspp.2019-0864): Abstract heute (rät vom Verhältnis ab); [Lolli 2019](https://doi.org/10.1136/bjsports-2017-098110): kein Abstract | C-05, diary.spec | Fehlende Tage zählen weiter 0 |
| 34 Erholungsband | unverändert, Text ergänzt | [Plews 2012](https://doi.org/10.1007/s00421-012-2354-4): Abstract heute (zwei Personen) | C-09, B-76, B-77 | ln rMSSD ist Produktfrage |
| 37 Kritische Geschwindigkeit | Gerade d = CS·t + D′, D′ = Achsenabschnitt, nur Läufe 2–15 min, auch in der Sportart-Ansicht | Monod & Scherrer 1965: **nein**. [Galbraith 2014](https://doi.org/10.1123/ijspp.2013-0507): Abstract heute | B-28, sport-module.spec, rechnung-rest.spec | 5-km-Läufe über 15 min zählen nicht mehr |

## Fehlende Tage

Nach Gegenprüfung 1: Ein Eintrag ohne Einheit ist ein Ruhetag (0). Kein Eintrag
und Einheiten ohne RPE sind unbekannt. Gilt für Belastungsverhältnis,
Lastsprung, Erholungsband und Tagebuch-Monotonie; eine Woche zählt ab fünf
bekannten Tagen und wird auf sieben gerechnet. Die Lauf-Auswertung zählt Tage
ohne Aktivität weiter als 0.

Folge: Wer nur Trainingstage einträgt, bekommt seltener einen Hinweis, und eine
höhere Zahl an Einheiten fällt im Lastsprung weniger auf.

## Aus Gegenprüfung 1 nicht umgesetzt

- M4: Registertexte nur auf Deutsch (Entscheidung zum Umfang steht aus).
- S2: Alte Zirkelwerte werden ausgeschlossen, nicht neu berechnet (keine stille
  Neuberechnung gespeicherter Ergebnisse).
- M5: Keine Obergrenze für die Monotonie bei fast gleichen Tagen (dafür fehlt
  eine Quelle), keine eigene Ruhetag-Eingabe.
- Nr. 10: Bei Steigerung steht weiter keine Erklärung.
- Nr. 14: Prüfdatum unverändert, die Quellen wurden nicht neu gelesen.
- Wochenrückblick: zeigt Summen, fehlende Tage zählen dort als 0.

## Zusammenführung mit der Integration

Power 30–70 %: Die Integration streicht die Wiederholungszahl (geprüft, eingemischt).
Die Fassung «24 über alle Sätze» aus diesem Zweig ist samt Prüffall entfernt.
