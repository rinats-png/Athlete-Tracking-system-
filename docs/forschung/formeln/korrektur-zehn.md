# Korrektur der zehn Formeltexte: Nachweis je Nummer

Lesetiefe «heute» = bei der Korrektur selbst über PubMed nachgelesen.
Alles andere stützt sich auf die Lesungen in [formeln.md](formeln.md).
Kein Originaltext wurde übernommen.

| Nr. | Rechnung | Originalquelle gelesen | Referenzrechnung (Prüffall) | Offen |
|---|---|---|---|---|
| 0 1RM | unverändert, Text ergänzt | Epley: **nein** (nur Drittzitat). [Reynolds 2006](https://doi.org/10.1519/R-15304.1): Abstract heute | B-01, B-09, B-61 | Zehnergrenze nur an Brust- und Beinpresse gezeigt |
| 6 Kampfausdauer | unverändert, Text ergänzt | **keine Quelle** (eigene Verrechnung) | B-46, B-62 | Achse streichen ist Produktfrage |
| 10 Ermüdungsindex | Zirkel: erster gegen letzten Satz; alte Zahlen werden nie verrechnet, Hinweis in Auswertung, Sportmodul und Profil | [Glaister 2004](https://doi.org/10.1519/1533-4287(2004)18%3C459:TRAVOF%3E2.0.CO;2): nur Abstract, laut Gegenprüfung (erster gegen letzten schlecht wiederholbar); Glaister 2008: **heute nein** | zirkel.spec, formeln-korrektur, B-38, B-40, B-63 | Percentage decrement nicht übernommen |
| 11 Lastsprung | Nur ganz bekannte Wochen, mindestens zwei Vorwochen; ungerundet verglichen | [Foster 2001](https://doi.org/10.1519/00124278-200102000-00019) und [Nielsen 2014](https://doi.org/10.2519/jospt.2014.5164): Abstracts; kein belegter Grenzwert (Nielsen nutzt «mehr als 30 %» als Gruppe) | B-70, B-71, C-03, formeln-korrektur | 30 % bleibt Festlegung |
| 12 Ermüdungsresistenz | Schwelle ohne gesetzte 3 Punkte; Brick nur 5 km; sechs Tage | [Maunder 2021](https://doi.org/10.1007/s40279-021-01459-0): Abstract heute; keine Schwelle | C-18, C-19, C-76, durability.spec | Quotient und Schwelle ohne Quelle |
| 14 Disziplinspannen | Abzeichen nimmt die schwächere Nähe, Stärke «moderate» | Thomas 2016, Shaw 2014: **heute nein** (laut formeln.md teilweise bzw. Abstract) | B-66, C-39, formeln-korrektur | Spannen selbst nicht am Primärtext geprüft |
| 29 Monotonie | Alle sieben Tage bekannt, sonst kein Wert; Strain nur dann; keine Monotonie bei Streuung unter 5 % des Mittels (KYDON-Regel, ungeprüft) | [Foster 1998](https://doi.org/10.1097/00005768-199807000-00023): Abstract; [Haddad 2017](https://doi.org/10.3389/fnins.2017.00612): Volltext (Mittel der Tageslast / Standardabweichung über eine Woche) | C-04, C-28, C-33, B-72, formeln-korrektur | 5 % ohne Quelle |
| 30 Belastungsverhältnis | Alle 28 Tage bekannt, sonst kein Wert; offener Tag zählt nicht | [Impellizzeri 2020](https://doi.org/10.1123/ijspp.2019-0864): Abstract (rät vom Verhältnis ab); [Lolli 2019](https://doi.org/10.1136/bjsports-2017-098110): kein Abstract | C-05, diary.spec, formeln-korrektur | Lauf-Fassung zählt Tage ohne Aktivität als 0 |
| 34 Erholungsband | Lastanteil nur aus ganz bekannten Wochen; Text ergänzt | [Plews 2012](https://doi.org/10.1007/s00421-012-2354-4): Abstract (zwei Personen) | C-09, B-76, B-77, formeln-korrektur | ln rMSSD ist Produktfrage |
| 37 Kritische Geschwindigkeit | Gerade d = CS·t + D′, nur Läufe 2–15 min, je Strecke der jüngste (90 Tage); kein Wert unter 70 % des Tempos im längsten Lauf (KYDON-Regel, ungeprüft) | Monod & Scherrer 1965: **nein**. [Galbraith 2014](https://doi.org/10.1123/ijspp.2013-0507): Abstract; [Poole 2016](https://doi.org/10.1249/MSS.0000000000000939) zum Zeitfenster, laut Gegenprüfung | B-28, sport-module.spec, rechnung-rest.spec, formeln-korrektur | 70 % ohne Quelle; 5-km-Läufe über 15 min zählen nicht |

## Fehlende Tage

Ein Eintrag ohne Einheit ist ein Ruhetag (0), aber nur nach der ersten Einheit
im Tagebuch und nicht an Tagen mit importierter Aktivität oder erfasstem
Training. Kein Eintrag und Einheiten ohne RPE sind unbekannt: weder 0 noch der
Durchschnitt. Belastungsverhältnis, Lastsprung, Monotonie, Strain und die
Wochenlast der Bereitschaft (Nr. 34) vergleichen nur ganz bekannte Wochen. Hat
der laufende Tag keine Einheit, gilt er als offen und das Fenster endet
gestern, auch in der Bereitschaft. Neben dem Wert steht, welche Tage als
Ruhetag zählen; fehlt er, steht, welche Tage fehlen. Die Lauf-Auswertung zählt
Tage ohne Aktivität weiter als 0.

Folge: Wer Ruhetage nicht einträgt, sieht diese Vergleiche nicht. Ein Check-in
ohne Einheit an einem früheren Tag zählt weiter als Ruhetag, auch wenn eine von
Hand zu erfassende Einheit nur vergessen wurde. Ein eigenes Feld «Ruhetag»
bräuchte eine Migration (Entscheidung des Betreibers offen).

## Sprung trotz Lücken (Entscheidung der Koordination)

Fehlen in der laufenden Woche Angaben und sind alle vier Vorwochen
vollständig, wird der Sprung gemeldet, wenn die eingetragenen Einheiten allein
schon mehr als 30 % darüber liegen, mit «mindestens … %» (abgerundet). Darunter
gibt es weder Meldung noch Entwarnung. Schwelle und Quelle unverändert.

## Offen aus den Gegenprüfungen

- M4: Die zehn Registertexte liegen in acht Sprachen vor (maschinell übersetzt, nicht muttersprachlich geprüft).
  Das Register der übrigen Formeln und die Quellenzeilen («Kritik:», «Gültigkeitsgrenze:») sind noch deutsch.
- S2: Alte Zirkelwerte werden ausgeschlossen, nicht neu berechnet. Wird ein
  altes Ergebnis bearbeitet, rechnet die App es ohne Ansage neu.
- Nr. 10: Bei Steigerung steht weiter keine Erklärung.
- Nr. 14: Prüfdatum unverändert, die Quellen wurden nicht neu gelesen.
- Wochenrückblick: zeigt Summen, fehlende Tage zählen dort als 0.

## Zusammenführung mit der Integration

Power 30–70 %: Die Integration streicht die Wiederholungszahl (geprüft, eingemischt).
Die Fassung «24 über alle Sätze» aus diesem Zweig ist samt Prüffall entfernt.
