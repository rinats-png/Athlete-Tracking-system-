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
  trägt deshalb das Feld `hausvorschlag` (`keine`, `quartile`, `p10p90`). Welche Grenze für die Anzeige gilt, hat der Betreiber am 22.12.2026 entschieden (Nachtrag 11).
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
- Schwimmen: nur der Querschnitt. CMJ: nur Basketball (die frühere Altersangabe stammte aus Einzelwerten und ist entfernt), Absprunggeschwindigkeit, nur gegen das Mittel aus drei Sprüngen; Flugzeit jetzt `nicht`.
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

**9, 22.12.2026, vor der Rechnung der Kraft-, Sprung- und Sprintdatensätze.** Quantile, Intervalle, Rundung und Mindestzahlen wie §4 bis §6 und Nachtrag 6, zusätzlich Nachtrag 8.

**Was vorher bekannt war.** Umfänge, Wertebereiche, Codes, Auflösung, Zahl auffälliger Werte und die Verteilung der untersten Stufen. In Artikeln gelesen: gedruckte Mittelwerte (Kosovo, Kroatien je
Geburtsquartal, Schottland je Altersklasse, Taiwan je Geschlecht). Aus der Datei gerechnet, um den Artikel zu prüfen: Mittel der Griffkraft Taiwan je Geschlecht. Kein Median und kein Perzentil der hier
festgelegten Gruppen wurde gerechnet. Die Grenzen unten sind also in Kenntnis der Wertebereiche gesetzt, nicht blind.

#### 9.1 Gemeinsame Regeln

- **Ausschluss:** nur fehlende Pflichtmerkmale, innere Widersprüche und Werte ausserhalb der Grenzen je Datensatz. Die Grenzen trennen Unmögliches ab, nicht Auffälliges. Jeder Ausschluss wird mit Grund gezählt.
- **Alter:** «13 Jahre» heisst 13,00 bis unter 14,00. Altersklassen (U11 …) bleiben Altersklassen und werden nicht in Lebensjahre übersetzt.
- **Bootstrap über Personen:** 2000 Ziehungen mit Zurücklegen, Startwert 20261222, Grenzen = 2,5. und 97,5. Perzentil (Typ 7).
- **Bootstrap über Einheiten** (Datei nennt Schule, Verein oder Ort): Je Ziehung werden so viele Einheiten mit Zurücklegen gezogen, wie die Gruppe hat; alle Personen einer gezogenen Einheit kommen so oft
  hinein, wie sie gezogen wurde. Bei weniger als 10 Einheiten zusätzliche Bedingung: «Nur k Vereine; die Intervalle sind unsicher.»
- **Fehlt die Einheit** bei einer Klumpenstichprobe: Bedingung «Die Intervalle sind zu schmal, weil Schule oder Verein in der Datei fehlt.»
- **Zeithälften** (Erhebung über mehr als zwei Jahre): Abweichung = |Median 2 − Median 1| / Median der ganzen Gruppe. Ab 5 % zurückgestellt. Fehlt das Jahr in der Datei, ist die Prüfung unmöglich und die
  Gruppe wird ebenfalls zurückgestellt.
- **Prüfrechnungen** werden nie übergeben. Sofern nichts anderes steht: Weicht der Median um mehr als 2 % vom Median der Hauptrechnung ab, wird die Gruppe zurückgestellt.
- **Versuche:** KYDON wertet bei Sprint und Sprung den besten von drei. Bester von zwei ist im Mittel etwas schlechter; solche Daten sind `variante`, nicht `direkt`.
- **Übergabe:** ab 120 Personen Median und Quartile (`quartile`), ab 400 auch P10 und P90 (`p10p90`). Keine nachträgliche Zusammenlegung.

**Entscheide zum Entwurf (vor der Rechnung).** Der Wandsprung aus Ecuador und Kroatien ist `variante`, weil Anlauf bzw. Armschwung nicht beschrieben sind (Nachtrag 8). `direkt` vorgesehen ist nur der
CMJ aus Schottland. Zwei statt drei Versuche heisst immer `variante`. Spanien und die Liegestütze aus Tschechien werden nicht gerechnet, weil sich der Zeittrend nicht prüfen lässt.

#### 9.2 Hauptdatensätze

**A. `sprung-untrainiert-17298`, Test `vertical_jump_reach`, cm, mehr ist besser**
- Datei: `peerj-12-17298-s001.zip` → `Percentiles-Gender/jumpData.sav`. Die übrigen Teildateien wiederholen dieselben Werte in anderer Ordnung und werden nicht benutzt.
- Spaltenpaare: `FEM.Jump.13_14` mit `FEM.Strata.13_14`, `MAS.Jump.13_14` mit `MAS.Strata.13_14`, `FEM.Jump.15_16` mit `FEM.Strata.15_16`, `MAS.Jump.15_16` mit `MAS.Strata.15_16`.
  Strata: 1 = 13, 2 = 14, 3 = 15, 4 = 16 Jahre. FEM = weiblich, MAS = männlich.
- Gruppen: Geschlecht × Lebensjahr, 8 Gruppen. Zählung «Personen» (eine Zeile je Person; Summe 3705 wie im Artikel).

| | 13 | 14 | 15 | 16 |
|---|---|---|---|---|
| weiblich | 452 | 455 | 453 | 401 |
| männlich | 482 | 501 | 507 | 454 |

- Grenzen: unter 5 oder über 120 cm entfällt (Eingabegrenzen des KYDON-Felds). Trifft nach heutigem Stand keinen Wert.
- Rundung: 0,1 cm. Rund 65 % der Werte sind ganze Zentimeter.
- Prüfrechnung (a): ohne Werte unter 10 und über 60 cm (weiblich) bzw. über 70 cm (männlich). Grund: Bei Untrainierten sind solche Höhen kaum glaubhaft; möglich ist, dass die Reichhöhe statt der Differenz
  eingetragen wurde. Betroffen sind je Gruppe höchstens 6 Werte. Hier gilt die 2-%-Schwelle für **jedes** übergebene Perzentil, nicht nur für den Median.
- Prüfrechnung (b): die gedruckten Perzentile des Artikels (P25, Median, P75) mit den zusammengefassten Gruppen 13–14 und 15–16 je Geschlecht vergleichen. Abweichung über 1 cm klären, bevor etwas übergeben wird.
- Schule in der Datei: nein. Erhebungsjahr: weder in der Datei noch im gelesenen Artikeltext. Die Zeithälften sind nicht prüfbar. Alle Gruppen sind zurückgestellt: «Erhebungszeitraum nicht genannt; Anlauf nicht beschrieben.»
- Bedingungen: «An der Wand gemessen: Differenz zwischen Reichhöhe und Sprunghöhe.» «Mit Arm- und Beinschwung, bester von drei Versuchen.» «Ein Anlauf ist nicht erwähnt.» «Intervalle zu schmal, Schule fehlt in der Datei.»
- Auswahlsatz: «Verglichen wird mit Schülerinnen und Schülern aus Ecuador, die nicht systematisch trainieren. Wer Sport treibt, liegt hier leicht über der Mitte, ohne im eigenen Sport vorn zu sein.»

**B. `laas-fussball-laengsschnitt-15542515`, Test `countermovement_jump`, cm, mehr ist besser**
- Datei: `Study data.xlsx`, Blatt `Seasonal Test Data`. Spalten `SubjectId`, `Season`, `TestSeason`, `TestNUmberInSeason`, `AgeGroup`, `CMJwithoutArms`.
- Filter: `CMJwithoutArms` und `AgeGroup` vorhanden. Grenzen: unter 5 oder über 120 cm entfällt (trifft keinen Wert).
- Eine Messung je Person und Altersklasse: aufsteigend nach `Season`, `TestSeason`, `TestNUmberInSeason`, dann ursprünglicher Zeilenfolge ordnen und die erste Zeile je `SubjectId` × `AgeGroup` nehmen.
- Gruppen (männlich), Personen: U11 168, U12 148, U13 169, U14 175, U15 153, U17 138. U10 (41) entfällt. Alle nur `quartile`. Dieselbe Person kann in mehreren Altersklassen stehen.
- Rundung: 0,1 cm.
- **Zeithälften (Pflicht, 2005 bis 2016):** Saison 2005-2006 bis 2009-2010 gegen 2011-2012 bis 2016-2017 (2010-2011 fehlt in der Datei). Umfang je Hälfte:
  U11 100/68, U12 86/62, U13 82/87, U14 86/89, U15 74/79, U17 61/77.
- Prüfrechnung: letzter statt erster Test je Person und Altersklasse. Schwelle hier 5 %, weil Jungen innerhalb einer Saison wachsen.
- Verein: nur einer, also keine Ziehung nach Einheiten möglich. Erhebungsjahr: ja (`Season`, `Year`).
- Bedingungen: «Mit optischem System (Infrarot-Sprungmatte) gemessen.» «Hände an der Hüfte, Tiefe frei gewählt, bester von drei Sprüngen.» «Ein einziger Verein.» «U17 heisst hier im Mittel 15,9 Jahre.»
- Auswahlsatz: «Verglichen wird mit Jungen aus der Nachwuchsakademie eines schottischen Profivereins. Sie wurden für den Fussball ausgewählt und sind eher früh im Jahr geboren.»

**C. `kroatien-u15-327878`, Test `vertical_jump_reach`, cm, mehr ist besser, zurückgestellt als Variante**
- Datei: `pone.0327878.s001.xlsx`, Blatt `doktorat`, Spalte `Sargent test` (bester der drei Einzelspalten, in allen 177 Zeilen bestätigt). `Number` eindeutig, «Personen».
- Eine Gruppe: Jungen U15, 12 bis 15 Jahre, n = 177, `quartile`. Einzelne Jahre sind zu klein (22, 54, 64, 37) und werden nicht gerechnet.
- Grenzen: unter 5 oder über 120 cm entfällt (trifft keinen Wert). Rundung: 1 cm.
- Intervalle: Ziehung nach `Club`. Die Datei nennt 6 Vereine (14 bis 46 Personen), der Artikel spricht von 9. Vereinsnamen werden nicht übernommen.
- Prüfrechnung: ohne den grössten Verein, Schwelle 5 %.
- Erhebung Juni 2016; keine Zeithälften nötig. Das Jahr steht nur im Artikel.
- Bedingungen: «An der Wand gemessen, beidbeiniger Absprung, bester von drei.» «Armschwung und Anlauf nennt die Quelle nicht.» «Nur sechs Vereine; die Intervalle sind unsicher.»
- Auswahlsatz: «Verglichen wird mit Fussballern der U15 aus Vereinen in Dalmatien, die regelmässig trainieren. Es ist keine Zufallsauswahl.»

#### 9.3 Danach rechnen, nur als `variante`

Jede Gruppe erhält zunächst `zurueck_grund` «KYDON führt diese Messvariante nicht», bis die Variante benannt ist. Weitere Gründe stehen dabei.

| Datensatz, Test | Blatt, Spalte, Filter | Gruppen und Umfang | Einheit, Schritt | Grenzen | Intervalle, Prüfrechnung, weitere Gründe |
|---|---|---|---|---|---|
| `kroatien-u15-327878`, `sprint_10m`, `sprint_20m`, `sprint_30m` | `doktorat`; `T10m-uk`, `T20m-uk`, `T30m-uk` | Jungen U15, 177 | s, 0,01, niedrig | Zeile entfällt, wenn 5 < 10 < 20 < 30 m nicht streng steigt (trifft keine) | nach `Club`; ohne grössten Verein (5 %) |
| `kroatien-u15-327878`, `standing_broad_jump` | `doktorat`; `Standing long jump ` (Leerzeichen am Ende) | Jungen U15, 177 | m, 0,01, hoch | unter 0,50 oder über 3,80 m | wie oben |
| `fussball-elite-pmc9080430`, `sprint_10m`, `sprint_30m` | `Sheet1`; `10m`, `30m` | Jungen 12,9–15,9, eine Gruppe, höchstens 167; Einzelgruppen `CA group` 59/56/52 zu klein | s, 0,01, niedrig | 10 m < 30 m, sonst Zeile weg | über Personen; Schule fehlt → Bedingung |
| `fussball-elite-pmc9080430`, `standing_broad_jump` | `Sheet1`; `SLJ` (cm, durch 100) | wie oben, 166 | m, 0,01, hoch | 0,50–3,80 m | wie oben |
| `laas-fussball-laengsschnitt-15542515`, `sprint_10m`, `sprint_20m` | `Seasonal Test Data`; `10mbest`, `20mbest`; Wahl der Zeile wie 9.2 B, aber mit beiden Zeiten vorhanden | U11 168, U12 151, U13 170, U14 173, U15 153, U17 140 (vor Ausschluss) | s, 0,01, niedrig | Zeile weg, wenn 5 < 10 < 20 m nicht streng steigt (soweit 5 m vorhanden), 10 m unter 1,50 s oder Abschnitt 10–20 m unter 1,00 s (schneller als Weltklasse) | Zeithälften und letzter Test wie 9.2 B |
| `irland-plank-235293`, `plank_hold` | `Plank_Hold`; `Gender` 1 = m, 2 = w; `Age` 13; 999 = fehlend | m 450, w 474 | s, 1, hoch | unter 0; der Wert 0 entfällt als «Haltung nicht erreicht» | nach `School_Number` (je 16 Schulen). Prüfrechnung mit den Nullen. Zusatz: sechs Jungen haben genau 300 s, wohl Höchstzeit; P90 nur, wenn unter 300 |
| `irland-plank-235293`, `standing_broad_jump` | `SBJ`, sonst wie oben | m 462, w 482 | m, 0,01, hoch | 0,50–3,80 m | nach `School_Number` |
| `china-studierende-20293`, `standing_broad_jump` | nur `Y2019`; `Standing long jump (cm)` (durch 100); `Gender`; `Age` | w 18 (1267), 19 (2034), 20 (1789), 21 (1513), 22 (556); m 18 (733), 19 (1012), 20 (959), 21 (856); m 22 (355) nur Quartile. «Personen» laut Artikel, keine Kennung | m, 0,01, hoch | 0,50 m und weniger (einzelne Einträge von genau 50 cm, wohl Eingabe-Mindestwert) oder über 3,80 m | über Personen, Bedingung «Kurs fehlt». Prüfrechnungen: `Y2020`, `Y2021`; mit den Einträgen von 50 cm |
| `rugby-league-u15-155047`, `countermovement_jump` | beide Dateien untereinander (257); `Vertical Jump` | Jungen U15, 246 | cm, 1, hoch | 5–120 cm | über Personen; Jahr fehlt (Juli 2005–2007, genau zwei Jahre) → Bedingung |
| `rugby-league-u15-155047`, `seated_med_ball_throw` | `Medicine Ball throw`, `ballKg` = 2 | 247 | m, 0,01, hoch | 1–20 m | wie oben; KYDON muss den Nullpunkt (Wand) erst festlegen |
| `rugby-league-u15-155047`, `sprint_10m` | `10 m Sprint` | 242 | s, 0,01, niedrig | unter 1,50 s (drei Werte) | wie oben; Startabstand nicht genannt |

Griffkraft Irland (`Handgrip_Avg`) ist das Mittel beider Hände. KYDON wertet je Hand; ein solches Mittel führt KYDON nicht, daher nicht rechnen.

#### 9.4 Nicht rechnen

- `kosovo-jugend-pmc5602925`: Die Datei nennt kein Geschlecht und kein Alter je Zeile. Dass die ersten 159 Zeilen die Mädchen sind, wurde geprüft und widerlegt.
- `taiwan-griff-pmc13257985`: Der Artikel nennt den Höchstwert aus drei Versuchen. Alle Werte der Datei sind Vielfache eines Drittels von 0,1 kg, nur rund ein Drittel liegt auf 0,1 kg. Das spricht für ein
  Mittel aus drei Versuchen. Auch die Mittel passen nicht zum Artikel (Datei 36,98 und 24,02 kg, Artikel 38,0 und 24,6 kg). Welche Hand gemeint ist, fehlt.
- `jiangxi-studierende-308483`: Standweitsprung ist unten abgeschnitten (fast keine Werte unter 200 cm bei 2404 Männern und unter 145 cm bei 6368 Frauen), ohne Erklärung im Artikel. Median und Quartile wären zu hoch.
- Klimmzüge aus `jiangxi-studierende-308483` und `china-studierende-20293`: «Kinn über die Stange» ist nicht genannt, gezählt wird ab einem Ellbogenwinkel über 90°.
- 4×10 m aus `irland-plank-235293`: mit Schwämmen, die aufgenommen und getauscht werden. KYDON läuft ohne Gegenstände.
- Liegestütz aus `irland-plank-235293`: 90°-Fassung im Takt, in KYDON nicht geführt. Medizinball aus `kroatien-u15-327878`: 3 kg im Stehen.
- `spanien-jugend-259087` und die Liegestütze aus `rubin-tschechien-fitness-jugend`: Erhebung über mehr als zwei Jahre, das Jahr fehlt in der Datei. Bei Spanien nennt der Artikel 1035 Personen, die Datei hat 1641 Zeilen.
- `uni-sport-valencia-18190244`: von der zweiten Datensitzung bearbeitet.

**10, 22.12.2026, nach der unabhängigen Prüfung der Daten aus Nachtrag 9 (Ergebnisse bekannt).** Keine Zahl ändert sich, keine Gruppe aus Nachtrag 9 wird übergeben. Gründe: [PRUEFUNG.md](PRUEFUNG.md) §6. Künftig zusätzlich, vor der Hauptrechnung:
- Median und Anteil ganzer Zahlen je Testtermin oder Jahr ansehen. Ein Bruch wird geklärt, bevor Gruppen gebildet werden.
- Der Vergleich der Zeithälften gilt für den Median und beide Quartile.
- Auf Häufungen an runden Grenzwerten prüfen, je Schule oder Verein, soweit die Datei sie nennt.
- Verbands-Altersklassen sind nur verwendbar, wenn KYDON sie zuordnen kann.

**11, 22.12.2026, Entscheid des Betreibers, Ergebnisse bekannt** ([Wortlaut](../../masterauftraege/06-BETREIBERENTSCHEIDUNGEN-1900.md)). Ersetzt die Übergabegrenzen aus Nachtrag 6 und 9:

| Personen | `hausvorschlag` | Darstellung |
|---|---|---|
| unter 30 | `keine` | nur persönlicher Vergleich |
| 30–49 | `orientierung` | Orientierungswert mit Hinweis auf die kleine Stichprobe, keine Note, keine Ampel, kein Rang |
| 50–119 | `median` | Median und relative Abweichung |
| 120–199 | `quartile` | zusätzlich Quartile |
| 200–399 | `p10p90` | zusätzlich P10 und P90 |
| ab 400 | `p5p95` | zusätzlich P5 und P95 |

- Die Mindestzahlen aus §4 passen dazu und bleiben. Neu ist nur der Orientierungswert für 30 bis 49 Personen: Median (Typ 7) mit Intervall, im eigenen Feld `orientierung`, nicht als `p50`.
- Jede Person zählt je Gruppe einmal. Wo die Datei keine Kennung hat, steht das im Zurückstellungsgrund oder in den Bedingungen. Gruppen werden nicht zusammengelegt.
- Alle zurückgestellten Gruppen werden neu bewertet. «Zu wenige Personen» entfällt nur, wo kein anderer Grund besteht. War dieser Grund bisher vorangestellt, werden die fachlichen Gründe aus PRUEFUNG.md eingetragen.

**12, 22.12.2026, Ergebnisse bekannt, aus der unabhängigen Prüfung der kleinen Gruppen.** Kein Wert, wenn die halbe Breite des 95-%-Intervalls über 15 % des Medians liegt
(gerechnet mit den gerundeten Ausgabewerten). Massstab: Von den 60ern zu den 70ern sinkt der Median um rund 16 %; ein ungenauerer Wert könnte die Altersgruppe nicht mehr unterscheiden.
Die Zahl 15 ist eine Setzung nach Kenntnis der Werte: Bei 12 % fielen 8 Gruppen weg, bei 20 % 2, so sind es 3. Angewandt auf alle Kraftdreikampf-Gruppen, die sonst übergeben würden.

**13, 22.12.2026, vor der Rechnung, Befund der Nachrechnung bekannt** ([PRUEFUNG-KDK-KLEIN.md](PRUEFUNG-KDK-KLEIN.md)). Nur OpenPowerlifting.
- **Vertauschte Namen.** Zwei Schreibweisen gelten innerhalb einer Gruppe als eine Person, wenn alles zutrifft: dieselben Namensteile in anderer Reihenfolge (Gross- und Kleinschreibung und die
  Unterscheidungsnummer `#n` der Quelle bleiben ausser Acht), gleiches, vorhandenes Land der Person, mögliches gemeinsames Geburtsjahr (Wettkampfjahr minus Alter oder ein Jahr davor), Körpergewicht der
  beiden gezählten Starts höchstens 10 % verschieden (grösseres durch kleineres). Es zählt der jüngste Start. Verglichen wird vom jüngsten zum ältesten Start; am selben Tag geht die höhere Last vor, bei gleicher Last die höhere Last je Körpergewicht.
- Das ist ein Verdacht, kein Beweis: Einzelne verschiedene Personen können so zusammenfallen, andere doppelt bleiben. Im Zweifel gilt die kleinere Personenzahl. Danach werden Werte und Stufen neu gebildet.
- **Gleiche Last am selben Tag mit zwei Körpergewichten:** Es zählt das kleinere Körpergewicht (bisher ungeregelt, so gerechnet).
- **Grenze von 15 % (Nachtrag 12):** eine nachträgliche Setzung, gewählt nach Kenntnis der Werte. Sie gilt ab jetzt unverändert für jeden künftigen Datenstand, mit 2000 Ziehungen und festem Startwert (§5).
  Sie unterscheidet Altersgruppen nicht zuverlässig. Pflicht für jede Anzeige ist deshalb: Innerhalb des Intervalls heisst es «im Bereich der Mitte».
- **Herkunft:** Jede Gruppe mit 30 bis 119 Personen nennt die ein oder zwei häufigsten Länder des Wettkampforts mit eigener Zahl, das zweite ab 10 von 100. Keine Sammelspannen mehr.
- **Nach dem Gegenlesen (Ergebnisse bekannt):** Der Hinweis zu Starts ohne Altersangabe lautet einheitlich «Im Mittel hoben sie weniger». Keine Zahl ändert sich.

**14, 22.12.2026, vor der Rechnung.** 1000 m, 5 km, 10 km, Marathon, Ruffier-Dickson ([VORSCHLAG-98.md](VORSCHLAG-98.md)). Bekannt waren: Gruppengrössen, gedruckte Mittelwerte der 1000 m je Jahr
(2019 240,7 s, 2020 238,9 s, 2021 247,4 s), gedruckte Mediane der Läufe je Geschlecht ohne Altersteilung, gedruckte Mittelwerte und Korrelationen zum Ruffier-Test. Nicht bekannt: Werte je Altersgruppe.

Für alle gilt: Geschlecht und Alter getrennt, keine nachträgliche Zusammenlegung. Vollständig gleiche Zeilen (ohne Kennung) zählen einmal. Fehlende oder unplausible Werte entfallen mit Zählung.
Kein Wert, wenn die halbe Breite des 95-%-Intervalls über 15 % des Medians liegt (wie Nachtrag 12). Weicht der Median einer Prüfrechnung um mehr als 2 % ab, wird die Gruppe zurückgestellt (wie bisher).
Stufen nach Nachtrag 11. Bis zur unabhängigen Prüfung wird nichts übergeben.

- **1000 m, `china-studierende-20293`.** Hauptrechnung: Männer, Blatt 2019, je Lebensjahr 18 bis 22 (jährlicher Test, deshalb nur ein Jahrgang: eine Messung je Person). 17 ist zu klein; 23 entfällt,
  weil der Artikel die Klasse «≥ 23» nennt. Plausibel: 140 bis 600 s. Schritt 1 s.
  - Prüfrechnungen: Blatt 2020 und Blatt 2021 derselben Schule.
  - Nur im Bericht, ohne Grenze: `china-studierende-335309`, Blatt 2018, andere Hochschule, gleicher Test. Die Werte beider Schulen werden nie vermischt.
  - Häufung vor den Punktgrenzen des Pflichttests ansehen (Nachtrag 10): Anteil der Zeiten in den 5 s bis zu jeder glatten Fünfergrenze gegen die 5 s danach; ein Sprung über das Doppelte wird im Bericht genannt.
  - `variante`. Beschriftung: «Studierende in China, Pflichttest, keine Sportler».
- **5 km, 10 km, Marathon, `vickers-laufzeiten-freizeit`.** Rohzeit (`k5_ti`, `k10_ti`, `mf_ti`), nicht die von der Quelle nach Streckenschwierigkeit umgerechnete. Je Person und Strecke steht eine Zeit in der Datei.
  - Gruppen: Geschlecht × Alter 18–29, 30–39, 40–49, 50–59, 60–69 (vollendete Jahre). Unter 18 und ab 70 entfällt.
  - Plausibel: 5 km 720 bis 5400 s, 10 km 1560 bis 10800 s, Marathon 7200 bis 28800 s. Schritt 1 s.
  - Prüfrechnungen: ohne Strecken «sehr schwer» und «sehr schnell»; ohne Zeiten auf volle Minuten (Hinweis auf gerundete Angaben). Bei Gruppen unter 50 zählt der Orientierungswert.
  - Keine Prüfung gegen Ergebnislisten.
  - 5 km und 10 km `variante` (Rennen statt Test auf flacher Strecke), Marathon `wettkampffeld`. Beschriftung: «Selbst angegebene Zeiten von Freizeitläufern», Umfrage 2014.
- **Ruffier-Dickson, `ruffier-dryad-vh610`.** Spalte `RDI`, dieselbe Formel wie KYDON. Männer 18–29 und 30–39; alle übrigen Gruppen sind unter 30 und werden nur gezählt. Plausibel: −10 bis 30. Schritt 0,1.
  - `variante`: Ruhepuls im Liegen, danach Aufstehen; Knie bis 90 Grad; Puls nach der Belastung im Liegen, Höchstwert der ersten 15 s. KYDON misst direkt nach der Belastung im Stehen.
  - Der Artikel zeigt, dass der Index die Ausdauer schlecht einteilt. Der Vergleich darf nicht als Fitnessurteil dargestellt werden.
- **Keine dieser Gruppen** taugt als Vergleich für Kampfsportler oder Leistungssportler. Das steht in jeder Gruppe.
- **Nach der Prüfung (Ergebnisse bekannt):** Nachtrag 7 hatte die Laufquelle als nicht passend ausgeschlossen; Nachtrag 14 hob das ohne Begründung auf. Der Ausschluss gilt wieder. Keine Regel wurde geändert. Ergebnis und Vorschlag zur Rundungsregel: [PRUEFUNG.md](PRUEFUNG.md) §8.

**15, 23.12.2026, vor der Rechnung.** Illinois-Test, `fussballerinnen-pmc13836736` (10.7717/peerj.21974). Bekannt waren: die gedruckten Werte der Quelle (96 Personen, Mittel 18,01 s, Standardabweichung 0,71 s,
Alter 14,25 ± 0,66 Jahre), die Spaltennamen und dass jede Spalte 96 Einträge hat. Nicht bekannt: Median, Spanne, Verteilung.

- Spalte `Illinois test`, Tabellenblatt der Rohdatei, eine Zeile je Spielerin. Nur dieser Test; alle anderen Spalten bleiben ungenutzt, ausser `Years` für die Altersspanne und `Player` zum Zählen doppelter Kennungen.
- **Eine Gruppe**, keine Aufteilung nach Alter: weiblich, U15. Doppelte Kennungen und vollständig gleiche Zeilen (ohne Kennung) zählen einmal. Plausibel: 10 bis 40 s wie in der App. Schritt 0,01 s.
- Ausgegeben wird bei 50 bis 119 Personen nur der Median mit 95-%-Intervall (§4, Nachtrag 11). Kein Wert bei halber Intervallbreite über 15 % des Medians (Nachtrag 12).
- **Altersgrenze 13 bis 15 Jahre:** Mittel ± 2 Standardabweichungen (12,93 bis 15,57), auf ganze Jahre nach innen. Das ist eine Festlegung von KYDON. Weicht die Spalte `Years` davon ab, wird das im Bericht genannt, die Grenze aber nicht erweitert.
- Prüfrechnung: Mittel und Standardabweichung gegen die gedruckten Werte. Weicht das gerundete Mittel um mehr als 0,01 s oder die Streuung um mehr als 0,01 s ab, wird die Gruppe zurückgestellt.
- `variante`: Der Artikel nennt Lichtschranke und Start auf ein Signal, aber nicht, wodurch die Zeit beginnt (Signal oder Durchgang). Ein unklarer Ablauf gilt nie als `direkt` (§9).
- Beschriftung: «U15-Fussballerinnen, Bosnien und Herzegowina». Kein Rang, keine Stufe, kein «besser» oder «schlechter» gegen die Gruppe.
- **Nach der Rechnung (Ergebnisse bekannt): zurückgestellt, kein Wert.** Beide Rechnungen stimmten überein (96 Zeilen, Median 17,87 s; Intervall 17,76 bis 18,12 s und 17,76 bis 18,10 s, Abweichung innerhalb der Toleranz von §8). Die zweite fand aber
  34 Zeilenpaare, die in allen Messwerten und im Körpergewicht gleich sind; nur das Alter ist jeweils um genau 0,54 Jahre verschieden. Von einer dritten Zählung bestätigt. Es gibt 62 verschiedene Messsätze.
  Damit ist «eine Zählung je Person» (§2) nicht gesichert, und die Übereinstimmung mit den gedruckten Werten belegt nichts, weil auch diese die Doppelten enthalten. Die Ursache ist unbekannt; ein Vorwurf ist damit nicht verbunden.
  Mit 62 Sätzen zu rechnen wäre keine Lösung: Unklar bleibt, welches Alter stimmt und ob die übrigen Zeilen verlässlich sind.
- **Neue Prüfregel für alle Rohdaten:** Vor jeder Rechnung werden auch Zeilen gesucht, die in fast allen Messspalten gleich sind, nicht nur vollständig gleiche. Häufen sie sich, wird die Quelle zurückgestellt.
