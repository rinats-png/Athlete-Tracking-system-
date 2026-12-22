# Eigene Referenzdatenbank: Konzept

Stand 22.12.2026. Auftrag: Nachsteuerung 16:00, Ziffer 7. Grundlage: Produktdoktrin §40.

**Das ist ein Konzept. Es wird nichts erhoben.** In der App gibt es keinen Schalter, keine Tabelle, keine Übertragung. Vorhanden sind nur:

- `src/domain/communityCohort.ts`: die Regeln, wann ein Ergebnis beitragen dürfte. Kein Bildschirm ruft sie auf.
- `scripts/forschung/eigeneReferenzSim.mjs`: eine Rechenprobe mit künstlichen Zahlen, nicht eingebunden.

Jeder Schritt ab §12 Stufe 1 braucht eine eigene Freigabe des Betreibers.

## Empfehlung in Kürze

1. Nicht mit einer offenen Sammlung beginnen, sondern mit **einer geplanten Erhebung**: ein bis drei Tests, feste Vorschrift, geschulte Messende, benannte Gruppe.
2. Freiwillige App-Daten höchstens als **«Verteilung unter Teilnehmenden»** zeigen, nie als Norm. Sie sind verzerrt, und mehr Daten beheben das nicht (§7).
3. Vor jeder Erhebung: Datenschutz-Folgenabschätzung, Rechtsprüfung, schriftlicher Auswertungsplan, unabhängige Prüfperson.

## 1. Teilnahmeentscheidung

- Eigene, ausdrückliche Einwilligung. Getrennt von Konto, Abgleich, Vertrag und den Einwilligungen für Gesundheitsangaben. Voreinstellung: aus.
- Sie wird nie beim Start, am Testtag oder vor einer Funktion verlangt. Ein Nein ändert an App, Preis und Auswertung nichts.
- Vor dem Ja steht in einfachen Worten: welche Angaben, wofür, wie lange, wer sie sieht, was nach dem Widerruf geschieht und was nicht mehr rückholbar ist.
- Sie gilt **nur für Messungen ab der Zustimmung**. Ältere Messungen brauchen eine zweite, ausdrückliche Wahl.
- Trainer, Vereine und Eltern können nicht für jemanden zustimmen. Der Trainer erfährt nicht, wer teilnimmt: In einer Mannschaft wäre ein Nein sonst nicht frei.
- Die App speichert Fassung des Textes, Zeitpunkt und Widerruf.
- Neuer Zweck, neue Empfänger oder Weitergabe an Dritte: neue Einwilligung.

**Minderjährige nehmen nicht teil.** `cohortContribution` lehnt unter 18 ab. Vergleichswerte für Jugendliche kämen nur aus einer eigenen Studie mit
Einwilligung der Eltern, Zustimmung des Kindes und Ethikvotum.

## 2. Datenschutz und Datenminimierung

Leistungswerte zusammen mit Alter, Geschlecht und Gewicht können Gesundheitsdaten sein (Art. 9 DSGVO, [Abgleich](../datenschutz-art9-abgleich.md)).
Das Konzept behandelt sie so.

| Angabe | Geht mit | Form |
|---|---|---|
| Test, Kennzahl, Variante, Protokollfassung, Messverfahren | ja | wie gemessen |
| Messwert | ja | auf den Ableseschritt gerundet |
| Alter | ja | Altersgruppe, nie Geburtsdatum |
| Geschlecht | ja | wie für den Vergleich angegeben |
| Datum | ja | nur das Jahr |
| Sportart, Niveau | nur wo die Gruppe es braucht | feste Liste |
| Körpergewicht | nur bei Tests, die es brauchen | Klasse |
| Name, E-Mail, Ort, Verein, Trainer, Gerätekennung, Notizen, Fotos, Gesundheitsangaben | **nie** | – |

- **Pseudonym, nicht anonym.** Für «ein Wert je Person» und den Widerruf braucht es eine Kennung. Damit bleiben die Rohdaten personenbezogen, und alle
  Betroffenenrechte gelten.
- Die Kennung ist zufällig und gilt nur für diesen Zweck. Die Zuordnung zum Konto liegt getrennt, mit eigenem Zugriff.
- Nur zusammengefasste Verteilungen verlassen den Rohdatenbereich. Kleine Gruppen werden unterdrückt, auch dann, wenn sie sich aus Summen errechnen liessen.
- Seltene Kombinationen (Sportart, Niveau, Altersgruppe, Extremwert) können eine Person verraten. Deshalb keine Einzelwerte, kein Minimum, kein Maximum.
- **Widerruf:** Rohdaten werden gelöscht, die nächste Verteilung entsteht ohne sie. Eine bereits veröffentlichte Verteilung bleibt; das steht vor dem Ja.
- Speicherfrist festlegen, Löschlauf prüfen, Zugriffe aufzeichnen, Speicherort EU.
- Vor der Umsetzung: Folgenabschätzung (Art. 35). Ob eine Verteilung als anonym gilt, ist an den Leitlinien des Europäischen Datenschutzausschusses zu
  prüfen ([01/2025 Pseudonymisierung und 02/2026 Anonymisierung](https://www.edpb.europa.eu/topics/ai-and-technology/anonymisation-pseudonymisation_en); hier nur gefunden, nicht ausgewertet).

## 3. Qualität der Messung

Ein Wert zählt nur, wenn alles bekannt und zulässig ist:

- Test mit fester Vorschrift, Protokollfassung, zugelassenes Messverfahren, keine vermerkte Abweichung, kein Abbruch (heute schon in `cohortContribution`).
- **Messvariante** (Griff, Haltung, Haltezeit, Bahnlänge, Bremslast …). Sie fehlt im heutigen `CohortRecord`. Ohne sie würden sitzende und stehende
  Griffkraft zusammengezählt. Vor jeder Nutzung muss der Schlüssel dieselbe Variantentrennung verwenden wie Verlauf und Bestwert (`protocolKey`).
- Gerät oder Geräteklasse, wo das Verfahren allein nicht reicht.
- Wer gemessen hat: selbst, Trainer oder geschulte Person. Selbst gemeldete und beaufsichtigte Werte ergeben getrennte Gruppen.
- Geschätzte Werte (hochgerechnetes 1RM, VO2max aus Formel) nie zusammen mit gemessenen.

## 4. Plausibilität

1. **Harte Grenzen** beim Eingeben: unmögliche Werte und falsche Einheiten. Die Grenzen liegen vor der Auswertung fest.
2. **Innere Widersprüche:** Bestwert unter Durchschnitt, relative Kraft passt nicht zum Gewicht.
3. **Sprung gegen die eigene Reihe**, gemessen am Messfehler (`src/domain/change.ts`): Rückfrage an die Person, keine stille Löschung.
4. **Auffällige Werte in der Gruppe** werden markiert und geprüft, nicht automatisch entfernt. Echte Spitzenwerte sehen aus wie Fehler.

Jeder Ausschluss bekommt einen Grund. Die Zahl der Ausschlüsse steht im Bericht.

## 5. Mehrere Messungen derselben Person

**Eine Person zählt je Gruppe einmal.** Vorschlag: die erste gültige Messung nach der Zustimmung. Nicht der Bestwert, denn der bevorzugt, wer oft misst.

Rechenprobe mit künstlichen Daten (jede fünfte Person misst zehnmal und ist im Mittel 10 Punkte besser): Zählt jede Messung, liegt der Median bei
107,0; mit einer Messung je Person bei 101,8.

Weitere Messungen dienen nur zwei anderen Zwecken, jeweils getrennt ausgewertet: dem Messfehler (kurzer Abstand, gleiche Bedingungen) und
Übungseffekten. Wechselt eine Person die Altersgruppe, darf sie dort einmal neu zählen. Zweitkonten lassen sich nicht sicher erkennen; das ist als Grenze zu nennen.

## 6. Mindeststichprobe

Die Zahl entscheidet über Genauigkeit, nicht über Repräsentativität. Wo ein geschätztes Perzentil in Wahrheit liegt (90 % der Läufe, unverzerrte künstliche Daten):

| Personen je Gruppe | P5 | P50 | P95 |
|---|---|---|---|
| 30 | 0,7–11,4 | 35,8–64,7 | 88,6–99,3 |
| 50 | 1,2–10,1 | 38,7–61,5 | 90,0–98,7 |
| 120 | 2,2–8,7 | 42,7–57,5 | 91,4–97,8 |
| 200 | 2,8–7,8 | 44,1–55,7 | 92,4–97,2 |
| 400 | 3,3–6,9 | 45,8–54,1 | 93,1–96,7 |
| 1000 | 4,0–6,2 | 47,4–52,6 | 93,8–96,1 |

Zum Vergleich: In der Labormedizin gelten 120 Personen **je Untergruppe** als Minimum für Referenzgrenzen ohne Verteilungsannahme
([Übersicht](https://pmc.ncbi.nlm.nih.gov/articles/PMC10932992/), Regel CLSI EP28; die Norm selbst ist kostenpflichtig und wurde nicht gelesen).

**Vorschlag, noch nicht entschieden:**

| Personen je Gruppe | Anzeige |
|---|---|
| unter 120 | nichts, nur «noch zu wenige Teilnehmende» mit der Zahl |
| 120 bis 399 | P25, P50, P75 mit Unsicherheit |
| ab 400 | zusätzlich P10 und P90 |

P5 und P95 erst, wenn eine Fachperson die Verteilung geprüft hat. Im Code steht bewusst keine Vorgabe: `cohortStanding` verlangt die Zahl ausdrücklich.

## 7. Repräsentativität und Verzerrung

Das ist die grösste Schwäche. Teilnehmende einer Leistungs-App sind trainierter, motivierter und besser ausgestattet als die Bevölkerung.

Rechenprobe: Steigt die Teilnahme mit der Leistung von 5 auf 35 %, ist der angezeigte Median in Wahrheit das 66. Perzentil. **Mit 20 000 Personen genauso.**
Jemand mit durchschnittlicher Leistung bekäme dann etwa Rang 31 statt 50 angezeigt.

| Verzerrung | Gegenmassnahme | Bleibt |
|---|---|---|
| Wer besser ist, misst und teilt eher | Teilnahmequote je Gruppe berichten; Teilnehmende gegen Nichtteilnehmende nur vergleichen, wenn dafür eine Rechtsgrundlage besteht | ja |
| Schlechte Werte werden nicht gespeichert | Zustimmung vor der Messung; jeder gültige Versuch zählt | teils |
| Ein Verein oder Trainer stellt viele | Anteil begrenzen; dafür müsste eine Vereinskennung getrennt und nur zur Zählung vorliegen | teils |
| Land, Sprache, Gerät, Bezahlstufe | Zusammensetzung offenlegen | ja |
| Übungseffekt | erste Messung zählt | teils |

Gewichten hilft nur, wenn die wahre Zusammensetzung der Gruppe bekannt ist. Für «Judoka in Vereinen» gibt es sie selten.
Folge: Die Bezeichnung lautet immer «KYDON-Teilnehmende», nie «Bevölkerung» und nie «Norm».

## 8. Altersgruppen und Sportarten

- Die heutigen Dekaden (`ageClass`) sind eine Anzeige. Für jede Kennzahl ist vorher festzulegen, ob sie taugen. Die Gruppe «unter 20» enthielte nur 18- und 19-Jährige.
- Gruppe = Test × Kennzahl × Variante × Protokollfassung × Verfahren × Geschlecht × Altersgruppe, bei Sportlern zusätzlich Sportart × Niveau.
- Beispiel: 6 Altersgruppen × 2 Geschlechter × 120 Personen sind **1440 Personen für eine einzige Variante eines Tests**. Mit drei Niveaus einer Sportart 4320.
  Deshalb wenige Tests, nicht der ganze Katalog.
- Zu kleine Gruppen werden nicht mit Nachbarn zusammengelegt, nur um die Zahl zu erreichen. Zusammenlegen ist erlaubt, wenn es vorher im Plan stand.
- Kämpfende verschiedener Gewichtsklassen nie ohne Prüfung zusammenfassen.

**Womit beginnen:** Tests mit genauer Vorschrift, billigem Gerät, geringem Risiko und einer freien Quelle zum Gegenprüfen. Kandidaten: Griffkraft stehend,
Counter Movement Jump mit einem Verfahren. Tests ohne jede freie Quelle bringen den grössten Nutzen, lassen sich aber nicht gegenprüfen.

## 9. Wissenschaftliche Validierung

1. **Plan vor Daten:** Fragestellung, Gruppen, Ausschlüsse, Mindestzahl, Rechenweg. Mit Datum abgelegt, danach nicht geändert.
2. **Messgüte:** Wiederholbarkeit in einer Teilgruppe. Der Messfehler gehört neben jede Verteilung.
3. **Übereinstimmung:** App- oder Kameraverfahren gegen das anerkannte Verfahren, an anderen Personen als bei der Entwicklung.
4. **Gegenprobe:** Verteilung neben eine freie veröffentlichte Quelle gleicher Vorschrift legen. Abweichung erklären, nicht wegrechnen.
5. **Stabilität:** Verteilung aus zwei zufälligen Hälften und aus zwei Zeiträumen vergleichen.
6. Bericht mit Teilnahmequote, Ausschlüssen und Grenzen. Ob ein Ethikvotum nötig ist, klärt eine Fachstelle vor Beginn.

## 10. Unabhängige Prüfung

- Freigeben darf nur, wer weder erhoben noch gebaut noch ausgewertet hat: eine Fachperson aus Sportwissenschaft oder Statistik. **Eine KI-Prüfung genügt nicht.**
- Die Prüfperson bekommt Plan, Rechenweg, Verteilungen und Ausschlussliste, keine Rohdaten mit Kennung.
- Name oder Einrichtung, Datum und Ergebnis stehen an der Verteilung, soweit die Person zustimmt. Eine Ablehnung wird ebenso festgehalten.
- Freigabe gilt für einen Stand und eine Gruppe. Neuer Stand, neue Prüfung.

## 11. Kennzeichnung in der App

- Eigene Bezeichnung «KYDON-Teilnehmende», optisch und im Text getrennt von veröffentlichten Quellen. Nie gemittelt oder in einer Zahl vermischt.
- Direkt am Wert: Zahl der Personen, Zeitraum, Variante, Verfahren, beaufsichtigt oder selbst gemeldet, Prüfstand, Satz zur Selbstauswahl.
- Nur Orientierung: keine Stufe, kein Einfluss auf Profil, Empfehlung oder Plan. Mehr erst nach §9 und §10.
- Passt eine veröffentlichte Quelle, steht sie an erster Stelle.
- «Besser» und «schlechter» bleiben allein dem Eigenvergleich gegen den Messfehler vorbehalten.
- Jeder Stand ist versioniert und archiviert wie die übrige Referenzbasis, damit eine alte Einordnung nachrechenbar bleibt.
- Die Zählung «tatsächlich nutzbar» führt KYDON-Daten getrennt ([TESTSTATUS.md](TESTSTATUS.md)).

## 12. Stufen

| Stufe | Inhalt | Freigabe | Abbruch, wenn |
|---|---|---|---|
| 0 | Konzept und Rechenprobe | liegt vor | – |
| 1 | Rechtsprüfung, Folgenabschätzung, Auswertungsplan, Prüfperson | Betreiber | keine tragfähige Rechtsgrundlage |
| 2 | Geplante Erhebung mit einem Test ausserhalb der App-Daten | Betreiber, Fachstelle | Messfehler zu gross, Gruppe nicht erreichbar |
| 3 | Technik: Einwilligung, getrennte Tabellen mit RLS in derselben Migration, Zusammenfassung nur auf dem Server, Löschlauf | Betreiber, Sicherheitsprüfung | Widerruf oder Unterdrückung kleiner Gruppen nicht nachweisbar |
| 4 | Freiwillige Beiträge für wenige Tests, noch ohne Anzeige | Betreiber | Teilnahmequote zu gering oder stark einseitig |
| 5 | Anzeige als Orientierung | unabhängige Prüfperson | Gegenprobe weicht ungeklärt ab |

## 13. Technische Vorbereitung heute

Vorhanden: Ausschlussregeln, Gruppenschlüssel und Einordnung ohne Hochrechnung (`communityCohort.ts`); Perzentil mit Randregel, «eine Messung je
Person» und die drei Rechenproben (`eigeneReferenzSim.mjs`, etwa sechs Sekunden, fester Startwert, prüft sich selbst).

Vor Stufe 3 zu ändern: Messvariante in Datensatz und Schlüssel; Angabe «beaufsichtigt oder selbst gemeldet»; Sportart und Niveau als freiwilliger Teil des Schlüssels.

## 14. Entscheidungen des Betreibers

1. Soll es überhaupt eine eigene Datenbank geben? Empfehlung: ja, aber zuerst Stufe 1 und 2, keine offene Sammlung.
2. Mindestzahlen aus §6. Empfehlung: 120 und 400, von der Prüfperson bestätigen lassen.
3. Erster Test. Empfehlung: Griffkraft stehend.
4. Wer prüft unabhängig, und welches Budget gibt es für Rechtsprüfung und Fachperson?

## Nicht geprüft

Rechtliche Aussagen sind keine Rechtsberatung und von keiner Fachperson bestätigt. Die Leitlinien des Datenschutzausschusses und die Norm CLSI EP28 wurden nicht
im Volltext gelesen. Die Rechenproben zeigen Grössenordnungen für frei gewählte künstliche Annahmen, keine Erwartung für echte Nutzer.
