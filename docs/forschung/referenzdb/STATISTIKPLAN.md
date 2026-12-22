# Statistikplan der Referenzdatenbank (Leistungsdaten)

Fassung 1, 22.12.2026. **Festgelegt und eingecheckt, bevor eine Verteilung berechnet wurde.** Bekannt waren zu diesem Zeitpunkt nur Spaltennamen,
Beschreibungen, Lizenzen, wenige Beispielzeilen und die Hinweise eines fremden Recherchepakets, darunter einzelne seiner Sprint-Mediane.
Änderungen kommen als datierter Nachtrag ans Ende, mit Grund und Angabe, ob Ergebnisse schon bekannt waren.

## 1. Drei Arten von Werten, nie gemischt

| Art | Bedeutung |
|---|---|
| `empirisch` | Von uns aus Einzelwerten berechnet |
| `modelliert` | Aus einem Kurvenmodell der Autoren (z. B. LMS), von uns nur übernommen oder nachgerechnet |
| `publiziert` | Gedruckte Gruppenwerte der Autoren |

Aus Mittelwert und Standardabweichung werden keine Perzentile berechnet. Keine Werte ausserhalb belegter Altersgruppen, Strecken oder Klassen.

## 2. Eine Zählung je Person und Gruppe

- Bei Mehrfachmessungen derselben Person zählt je Gruppe **eine** Messung. Welche, steht unten je Datensatz fest.
- Lässt sich eine Person nicht wiedererkennen, heisst die Zahl «Messungen» und nicht «Personen».
- Namen dienen nur beim Einlesen zum Zusammenführen, werden sofort durch zufällige Laufnummern ersetzt und nie geschrieben oder ausgegeben.
- Interventionsstudien: nur der Wert vor der Massnahme.

## 3. Ausschlüsse

- Nur nach vorab festgelegten Regeln: unmögliche Werte, innere Widersprüche (Zwischenzeiten nicht steigend), fehlendes Pflichtmerkmal.
- Auffällige, aber mögliche Werte bleiben. Keine Entfernung nach Standardabweichung oder Quartilsabstand.
- Keine Ersetzung fehlender Werte. Jeder Ausschluss wird mit Grund gezählt.

## 4. Perzentile

- Verfahren: lineare Interpolation der Ordnungsstatistik (Typ 7 nach Hyndman und Fan 1996, Voreinstellung in R und NumPy).
- **Richtung:** `p10` ist immer das 10. Perzentil des **Rohwerts**. Bei Zeiten ist das die schnelle Seite. Das Feld `besser` sagt, welche Seite besser ist.

Mindestzahl je Gruppe. Massstab ist, wie weit der wahre Rang eines geschätzten Perzentils abweichen kann: 1,96 · √(p(1−p)/n).

| Angabe | Mindestens | Rang ± (95 %) bei dieser Zahl |
|---|---|---|
| Median | 50 | 14 Punkte |
| P25, P75 | 120 | 8 Punkte |
| P10, P90 | 200 | 4 Punkte |
| P5, P95 | 400 | 2 Punkte |

- 120 entspricht zugleich dem Minimum je Untergruppe, das in der Labormedizin für Referenzgrenzen ohne Verteilungsannahme gilt
  ([Übersicht zu CLSI EP28](https://pmc.ncbi.nlm.nih.gov/articles/PMC10932992/)). Die übrigen Grenzen sind **unsere Setzung** nach der Formel, keine Norm.
- Das Konzept in [EIGENE-REFERENZDATENBANK.md](../EIGENE-REFERENZDATENBANK.md) §6 schlägt strenger 120 für alle Angaben und 400 für P10/P90 vor. Jede Gruppe
  trägt deshalb das Feld `hausvorschlag` (`keine`, `quartile`, `p10p90`). Welche Grenze für die Anzeige gilt, entscheidet der Betreiber.
- Unter 50 wird nichts berechnet, nur die Zahl genannt. Gruppen werden nicht nachträglich zusammengelegt.

## 5. Unsicherheit

95-%-Intervall je Perzentil durch Bootstrap über Personen (Perzentilmethode, 2000 Ziehungen, fester Startwert). Für grosse Gruppen darf die
gleichwertige Ziehung über Ordnungsstatistiken (Beta-Verteilung der Ränge) verwendet werden. Das Intervall beschreibt nur den Zufall der Stichprobe,
**nicht** die Verzerrung der Auswahl.

## 6. Rundung

Gerechnet wird ungerundet. Ausgabe auf die Auflösung der Quelle: Zeiten 0,01 s, Lasten 0,5 kg, Last je Körpergewicht 0,01, Sprunghöhe 0,1 cm,
VO2 0,1 ml/kg/min.

## 7. Festlegungen je Datensatz

**Sprint 40 m (10.18710/PJONBM).** Zeilen mit nicht streng steigenden Zeiten 10 < 20 < 30 < 40 m entfallen ganz. Grössen: t10, t20, t30, t40, Abschnitt 20–40 m.
Gruppen: Geschlecht; Geschlecht × Alter (unter 20, 20–29, 30–39 vollendete Jahre); Geschlecht × Sportart. Keine Dreifachkreuzung.

**OpenPowerlifting.** Wettkämpfe ab 01.01.2020 bis zum Stand der Datei, `Sanctioned` = Yes, Platzierung eine Zahl oder G (keine Disqualifikation, kein
Nichtantritt, kein positiver Dopingbefund), Geschlecht M oder F, Alter und Körpergewicht vorhanden.
- Wert: `Best3…Kg` > 0 (bester gültiger von drei Versuchen). Vierte Versuche zählen nicht.
- Getrennt: Ausrüstung (Raw, Wraps, Single-ply, Multi-ply; Unlimited und Straps entfallen); Dreikampf und Einzelwettkampf; Doping-geprüft (`Tested` = Yes) und
  «nicht als geprüft vermerkt».
- Alter: 14–17, 18–19, 20–29, 30–39, 40–49, 50–59, 60–69, 70–79. Ungenaue Alter (`n,5` = n oder n+1) nur, wenn beide möglichen Alter in dieselbe Gruppe fallen.
- Körpergewicht in den heutigen IPF-Klassengrenzen, zugeteilt nach gewogenem Gewicht: Frauen 43, 47, 52, 57, 63, 69, 76, 84, darüber; Männer 53, 59, 66, 74, 83,
  93, 105, 120, darüber.
- Je Person und Gruppe zählt der **jüngste** Wettkampf (heutiger Stand der Person). Gegenprobe mit dem ersten und dem besten Wettkampf, nur im Bericht.
- Grössen: Last in kg und Last je Körpergewicht. Ebenen: Geschlecht × Alter; Geschlecht × Gewichtsklasse × Alter. Hauptgruppe: Raw, Dreikampf, geprüft.
- Verband: Gegenprobe IPF-Familie gegen übrige geprüfte Verbände, nur im Bericht.

**Schwimmen (Born 2022).** Art `modelliert`, kein eigenes Rechnen ausser der Nachprüfung der Tabellen aus L, M und S. Querschnitt (`cross`) und Längsschnitt (`long`)
getrennt, 25-m-Bahn, 21–26 Jahre eine Gruppe. Dort heisst P99 «schneller als 99 %».

**Jugendfussball (14518979) und CMJ (15525532).** Nur Eingangswerte, je Zeile eine Person, Gruppen wie in der Quelle, Geschlecht getrennt.

**Dublin-Stufentests (6325735).** Je Person und Sportart ein Test (der erste), sofern Personen erkennbar sind; sonst «Messungen». Laufen, Rad, Rudern und Kajak getrennt.

**Weitere Datensätze** bekommen vor dem Rechnen einen Nachtrag.

## 8. Doppelte Rechnung und Prüfung

Zwei Agenten rechnen mit getrennten Skripten und ohne Blick aufeinander. Übereinstimmung heisst: gleiche Gruppengrösse und gleiche Perzentile vor der Rundung
(Toleranz 1e-6). Bootstrap-Grenzen dürfen um höchstens einen Rundungsschritt oder 10 % der Intervallbreite abweichen. Abweichungen werden geklärt und
festgehalten. Danach prüft ein Agent, der nicht beteiligt war. Nichts davon ist eine menschliche Prüfung.

## 9. Passung zum KYDON-Test

| Stufe | Bedeutung |
|---|---|
| `direkt` | Protokoll, Verfahren und Kennzahl stimmen überein |
| `variante` | nur als eigene, benannte Messvariante |
| `wettkampffeld` | nur Einordnung eines Wettkampfergebnisses unter Wettkämpfenden |
| `nicht` | kein Vergleich |

Unklares Protokoll wird nie als `direkt` geführt.

## Nachträge

**1, 22.12.2026, vor jeder Rechnung.** Dublin-Stufentests (6325735) werden **nicht** gerechnet. Zenodo führt CC BY 4.0, die Beschreibung des Datensatzes
beschränkt die Nutzung unter «4.1 Terms of Use» aber auf Forschung und Lehre. Bis das geklärt ist, gilt der Vorbehalt. Die Dateien enthalten ausserdem
Geburts- und Testdatum; die geladene Kopie wurde gelöscht.

**2, 22.12.2026, nach der ersten und zweiten Rechnung der kleinen Datensätze (Ergebnisse bekannt).** Klärungen, keine Änderung der Gruppen:
- Sprint: Die Datei erlaubt kein sicheres Wiedererkennen von Personen. Die Zahl heisst deshalb «Messungen»; einzelne Personen können mehrfach vorkommen.
- Schwimmen: Die Tabellen der Autoren lassen sich nur mit auf drei Stellen gerundetem z nachrechnen. Übernommen werden die gedruckten Tabellenwerte.
  Personenzahlen je Altersgruppe nennt die Quelle nicht, `n` ist dort `null`.
- Jugendfussball: Die Datei nennt weder Geschlecht noch Alter, und beide Gruppen sind kleiner als 50. Es wird nichts berechnet.
- CMJ: Beide Verfahren der Sprunghöhe (Flugzeit, Absprunggeschwindigkeit) bleiben getrennt. Die Werte stammen aus einem Querschnitt; «Eingangswerte» entfällt.
- Abgleich: Alle Gruppengrössen und Perzentile stimmen überein. Beim Sprint lagen 2 von 120 Intervallen knapp ausserhalb der Toleranz aus §8. Eine Probe
  mit 200 000 Ziehungen zeigt reines Ziehungsrauschen bei 2000 Ziehungen. Die Toleranz bleibt unverändert.

**3, 22.12.2026, nach beiden Rechnungen (Ergebnisse bekannt). Korrektur Sprint.** Grundlage: Methodenteil und Datenerklärung von
[10.1371/journal.pone.0215551](https://doi.org/10.1371/journal.pone.0215551), selbst gelesen, siehe [PROTOKOLLE.md](PROTOKOLLE.md).
- Die Autoren haben zu **jeder** Zeit 0,5 s addiert, um auf «erste Bewegung» umzurechnen. Wir ziehen genau diese 0,5 s wieder ab. Der Abschnitt 20–40 m
  ändert sich nicht. Ohne Abzug sähe jede Schrankenzeit rund 0,5 s zu gut aus.
- Laut Artikel ist jede Person mit ihrem besten Lauf enthalten. Die Zahl heisst deshalb «Personen»; das ersetzt den ersten Punkt aus Nachtrag 2.
- **Rechte ungeklärt:** Die Ablage steht unter CC0. Der Artikel sagt dagegen, die Daten gehörten dem norwegischen Verband, einzelne Personen könnten erkennbar
  sein und die Daten könnten nicht geteilt werden. Die Werte werden zurückgehalten und stehen nicht mehr im Repository, bis der Betreiber entscheidet.
  Gruppen Sport × Geschlecht entfallen ganz.

**4, 22.12.2026, nach beiden Rechnungen (Ergebnisse bekannt). OpenPowerlifting, Klärungen.** Keine Änderung der Gruppen aus §7.
- Der jüngste Wettkampf wird je Übung bestimmt: es zählt der jüngste mit gültigem Wert in dieser Übung. Bei zwei Einträgen am selben Tag zählt die höhere Last.
- Personen werden über den Namen der Quelle zusammengeführt. Gleichnamige unterscheidet die Quelle durch Nummern; verbleibende Verwechslungen sind möglich.
- Einzelwettkämpfe nur in Raw (Bankdrücken, Kreuzheben). Einzelwettkämpfe in Stützausrüstung werden nicht übernommen.
- Zeilen ohne Altersangabe entfallen (rund 483 000). Ob das bestimmte Verbände stärker trifft, ist nicht geprüft.
- Auffällige Körpergewichte unter 25 kg bleiben stehen; es wird nichts nach Gefühl entfernt.
- Die Datei ändert sich laufend. Werte gelten für den genannten Datenstand; ein neuer Stand wird gemeldet und vor der Übernahme neu geprüft.
- Abgleich: 1760 Gruppen, alle Gruppengrössen und alle 8596 Perzentile stimmen überein. 448 von 8596 Intervallen (5,2 %) liegen ausserhalb der Toleranz aus §8.
  Die Abweichungen haben keine Richtung (mittlere Differenz der Grenzen höchstens 0,03 kg) und betragen höchstens 5 kg. Gehobene Lasten springen in Stufen,
  deshalb springt auch eine Intervallgrenze. Die Toleranz bleibt; die Intervalle gelten als Näherung mit dieser Unschärfe.

**5, 22.12.2026, nach der unabhängigen Prüfung ([PRUEFUNG.md](PRUEFUNG.md)).** Keine Zahl ändert sich. Jede geprüfte Gruppe trägt jetzt `zurueck_grund`; nur `null` wird übergeben.
- OpenPowerlifting: übergeben werden nur Raw, ab 20 Jahren, ohne die Klassen 43 kg (Frauen) und 53 kg (Männer), mit mindestens 50 Personen. Unter 20 Jahren und in
  Stützausrüstung fehlt das Alter nicht zufällig.
- Nachgerechnet für alle übrigen Raw-Gruppen (Einzelwettkampf, nicht als geprüft vermerkt), offene Klasse, je Person der jüngste Start, Last je Körpergewicht: Der Median mit
  Altersangabe weicht vom Median aller Starts höchstens 0,01 kg/kg ab. Das stützt die Übergabe auch dieser Erwachsenengruppen; es ist eine einfache, nicht doppelte Rechnung.
- Schwimmen: nur der Querschnitt. CMJ: nur Basketball, 14–20 Jahre, Absprunggeschwindigkeit, nur gegen das Mittel aus drei Sprüngen; Flugzeit jetzt `nicht`.
- Sprint: Lizenz `ungeklaert`, weiter zurückgehalten. Bedingungen, Auswahlsätze und Lizenzlinks nach den Auflagen ergänzt.

**6, 22.12.2026, Festlegung der Koordination, Ergebnisse bekannt.** Bis der Betreiber entscheidet, gilt strenger: übergeben wird erst ab 120 Personen, P10/P90 erst ab 400
(`hausvorschlag`). Berechnete Werte kleinerer Gruppen bleiben in den Dateien, tragen aber `zurueck_grund`. Damit entfällt die CMJ-Übergabe.
Schwimmen ist zurückgestellt, bis die Rechte an der Ausgangsdatenbank geklärt sind. Jede Kraftdreikampf-Gruppe nennt den Anteil der Starts ohne Altersangabe ihrer Wertung.

**7, 22.12.2026, vor der Rechnung der Ausdauerdatensätze.** Bekannt waren bereits Gruppengrössen, Wertebereiche und Mediane je Jahrzehnt oder Zeitraum, noch keine
Perzentile der hier festgelegten Gruppen. Quantile, Intervalle und Mindestzahlen wie §4, §5 und Nachtrag 6. Fehlende oder nicht lesbare Werte entfallen, sonst wird nichts entfernt.
- `conte-college-15-meilen`, Test `run_1_5_mile`, Zeit in s (Schritt 1, weniger ist besser): nur `Mode` = R (gelaufen), `Year` ab 2010, `Age` angegeben und 18 bis 24,
  je Geschlecht (Leerzeichen im Geschlechtsfeld entfernen). Ältere Jahrgänge bleiben draussen, weil sich die Zeiten über 50 Jahre stark verschoben haben. Gezählt werden
  «Messungen»: Eine Person kann in mehreren Kursen vorkommen, die Datei erlaubt kein Wiedererkennen. Prüfrechnungen, nicht übergeben: (a) ohne Zeilen, die bis auf `SID`
  gleichlautend sind, (b) alle Gelaufenen ab 2010 ohne Altersbedingung. Weicht der Median in (a) oder (b) um mehr als 2 % ab, wird die Gruppe zurückgestellt.
- `katalonien-20m-shuttle`, Test `beep_test_20m`, Stufe (Schritt 0,5, mehr ist besser): Zeiträume 3 und 4 (2010–2019), 15 bis 16 Jahre, je Geschlecht. Personen.
  Alle Werte bleiben, auch solche ausserhalb des Halbstufenrasters. Prüfrechnung, nicht übergeben: alle vier Zeiträume zusammen.
- `rubin-tschechien-fitness-jugend`, Test `beep_test_20m`, nur als eigene Variante: Die Quelle nutzt die FitnessGram-Fassung (Start 8,0 km/h, zweite Stufe 9,0, dann +0,5) und
  zählt Bahnen; KYDON nutzt die Fassung nach Léger (Start 8,5) und Stufen. Keine Umrechnung. Bahnen (Schritt 1, mehr ist besser), je Geschlecht (1 = Jungen, 2 = Mädchen) und Alter
  12–14, 15–16, 17–18. Alle Gruppen sind zurückgestellt, solange KYDON diese Variante nicht führt.
- Nicht gerechnet: selbst angegebene Rennzeiten (Vickers; in Welle 2 als nicht passend beurteilt), Yo-Yo IR1 in der Kinderfassung über 16 m (Test fehlt in KYDON),
  geschätzte VO2peak (Ingle), sowie Datensätze unter 120 Personen je Gruppe (Chongqing, Moreno) oder mit widersprüchlichen Angaben (Almeida-Neto).

**8, 22.12.2026, nach der unabhängigen Prüfung der Ausdauerdatensätze (Ergebnisse bekannt).** Keine Zahl ändert sich, keine Gruppe aus Nachtrag 7 wird übergeben. Gründe: [PRUEFUNG.md](PRUEFUNG.md) §5.
Für künftige Datensätze gilt zusätzlich:
- Erstreckt sich die Erhebung über mehr als zwei Jahre, wird der Median der ersten und der zweiten Zeithälfte verglichen. Weichen beide um mehr als 5 % voneinander ab, wird die Gruppe zurückgestellt.
- Nennt die Datei Schule, Verein oder Kurs, werden für die Intervalle diese Einheiten gezogen, nicht einzelne Personen. Fehlt die Angabe bei einer Klumpenstichprobe, nennt eine Bedingung, dass die Intervalle zu schmal sind.
- `direkt` nur, wenn Strecke oder Gerät, Messung, Ausführung und Wertung in der Quelle beschrieben sind.
