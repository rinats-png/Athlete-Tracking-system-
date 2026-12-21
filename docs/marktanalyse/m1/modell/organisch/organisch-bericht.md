# KYDON: Organisches Wachstumsmodell (Bericht)

Stand: 21.12.2026. Basis: Betreibervorgabe 0 EUR bezahlte Werbung, Deutschland zuerst. Dateien in diesem Ordner; Quellen und Lesestatus in `organisch-quellen.md`.

## 1. Kernbefunde

1. **Die Reichweite ist die entscheidende Größe, und sie ist nicht belegt.** Es gibt keine belastbare Quelle für den Median-Views eines Fitnesskontos je Beitrag. Die einzige geöffnete Verteilungsquelle nennt für TikTok einen Mittelwert von 2.533 Views bei einem Modus von rund 100 (Stufe B, nur Mittelwert). Der Median liegt also weit darunter; der Mittelwert darf nicht als Basis dienen. Die Modellwerte (300 / 1.200 / 4.000 Views je Veröffentlichung, alle Plattformen zusammen) sind Annahmen (Stufe E).
2. **Die Konversionskette ist kurz, aber jede Stufe ist schwach belegt.** Einzig die Trial-zu-Bezahl-Quote ist belastbar: 39,9 % Median für Health & Fitness (Stufe B, RevenueCat 2025). Profilbesuche je View, Linkklicks je Profilbesuch (Stufe D, Herstellerspanne 1 bis 4 %), Installation und Registrierung sind Annahmen.
3. **Bei den Modellannahmen bleibt organisches Wachstum klein.** Mit 43 Veröffentlichungen im Monat ergeben sich in der Mittel-Variante rund 3 Registrierungen im Monat und etwa 2 zahlende Kunden nach fünf Jahren. Die hohe Variante kommt auf etwa 12 zahlende Kunden nach fünf Jahren. Keine der drei Varianten erreicht die Break-even-Schwelle im Zehn-Jahres-Horizont.
4. **Ein viraler Einzelbeitrag ist kein tragfähiger Basisfall.** Ein Beitrag mit 100.000 Views bringt in der Mittel-Variante rechnerisch rund 0,3 zahlende Kunden (Erwartungswert). Die Basis darf deshalb nicht auf einzelnen Spitzen beruhen.
5. **Die Kosten bestimmen das Ergebnis mit, die Reichweite bestimmt den Umsatz.** Zusätzliche zahlungswirksame Kosten von 40 bis 120 EUR im Monat (Stufe E) machen jede Variante negativ. Ohne diese Kosten läge die Mittel-Variante bei Monat 60 bei rund +10 EUR im Monat (11,8 EUR Netto minus 15 % Store-Gebühr; Rechnung von Hand). Das zeigt: Die Frage ist nicht das Wachstum allein, sondern ob die Kosten niedrig genug sind.

## 2. Kernzahlen je Szenario

Die Werte stammen aus dem Modell (Monatsmodell, 120 Monate). Registrierungen und Neuzahler sind Monatswerte; Jahreswerte stehen in Klammern.

| Größe | niedrig (dauerhaft niedrige Reichweite) | mittel | hoch |
|---|---|---|---|
| Views je Veröffentlichung (Annahme, Stufe E) | 300 | 1.200 | 4.000 |
| Registrierungen je Monat (Jahressumme Jahr 1) | 0,2 (2) | 3,0 (34) | 16,8 (182) |
| Zahlende Kunden Monat 12 | 0,09 | 1,3 | 7,1 |
| Zahlende Kunden Monat 36 | 0,14 | 2,1 | 11,4 |
| Zahlende Kunden Monat 60 | 0,15 | 2,2 | 12,0 |
| Nettoumsatz Jahr 1 (EUR) | 4 | 55 | 288 |
| Nettoumsatz Jahr 5 (EUR) | 9,5 | 141 | 785 |
| Operatives Ergebnis Jahr 5 (EUR) | -472 | -720 | -773 |
| Liquiditätsbedarf über 10 Jahre (kumulierter Tiefpunkt, EUR) | -4.726 | -7.304 | -8.327 |
| Break-even (operatives Ergebnis ≥ 0) | nicht im Horizont | nicht im Horizont | nicht im Horizont |
| Erster Monat mit 1.000 EUR Netto je Monat | nicht im Horizont | nicht im Horizont | nicht im Horizont |

**Sensitivität (Blatt `Sensitivitaet`):** Bei Mittel-Konversionsraten braucht es rund 100.000 Views je Veröffentlichung, um im Monat 60 etwa 1.000 EUR Netto je Monat zu erreichen (983 EUR). Bei 250.000 Views wird die Schwelle in Monat 7 überschritten. Mit hohen Konversionsraten und 25.000 Views liegt Monat 60 bei 411 EUR Netto je Monat. Eine Veränderung der Jahres-Retention (36,0 % bzw. 53,7 %, Widerspruch in der Quelle) oder der monatlichen Kündigung (5 % bzw. 15 %) verschiebt die Ergebnisse nur um wenige Euro.

**Umsatzschwellen (Netto je Monat):** Die Schwellen 1.000, 2.500, 5.000, 10.000, 25.000, 50.000 und 100.000 EUR werden in keinem der drei Szenarien erreicht. Die einzige Ausnahme ist die Sensitivität mit 250.000 Views (1.000 EUR in Monat 7).

## 3. Belegte gegen unbelegte Größen

Von 23 Eingangsgrößen des Modells sind:
- **3 extern belegt:** Trial-zu-Bezahl (B), 1-Jahres-Retention Jahresabo (B), Linkklick je Profilbesuch (D, nur Herstellerspanne).
- **2 aus dem Repo belegt:** Umsatzsteuer 19 % und Store-Gebühr 15 % (A, Repo-Quelle S01 und H.md).
- **2 Betreibervorgaben:** 43 Veröffentlichungen je Monat und 0 EUR Werbung.
- **1 berechnet:** Kündigung Jahresabo als Monatswert aus der Retention.
- **15 Annahmen ohne belastbare Quelle (E oder U):** unter anderem Views je Veröffentlichung (Median), Wachstum, Mehrfachkontakte, Profilbesuche, Installations- und Registrierungsquote, Anteil Jahresabos, monatliche Kündigung, Preise, Zusatzkosten und Aktivitätsquote.

## 4. Größte Unsicherheit

Der Median-Views je Veröffentlichung. Er bestimmt alle nachgelagerten Größen, und er ist nicht belegt. Bei 4.000 Views statt 1.200 steigen die zahlenden Kunden in Monat 60 nur auf 7,2, der Netto-Umsatz auf 39 EUR je Monat (Sensitivität). Erst eine Größenordnung von 100.000 Views je Veröffentlichung oder deutlich höhere Konversionsraten ändern das Ergebnis grundlegend. Beides ist aus den vorliegenden Quellen nicht ableitbar.

## 5. Segmente und Expansion

- **Privatkunden:** die einzige Erlösquelle im Modell (Preise 7,99 EUR und 59,99 EUR brutto als Vergleichsvorgabe; Repo H.md führt für das Jahresabo Pro 99 EUR als Hypothese, der Konflikt ist offen).
- **Coaches, Personal Trainer, Studios, Vereine:** nicht bepreist. Es gibt keine belastbare Preis- oder Volumenquelle, daher ohne Umsatz und ohne Zählung neben Privatkunden. Keine Doppelzählung betreuter Athleten. Dies ist eine bewusste Lücke.
- **DACH und international:** nicht Teil dieses Modells. Die Lokalisierung ab Monat 1 mit Englisch ist nicht gerechnet, weil keine Reichweitendaten für englischsprachige Märkte vorliegen (U).

## 6. Plattformunterschiede

Die Quellen zeigen Unterschiede, sind aber nur Sekundärquellen (Stufe D). Instagram-Reichweite je Follower 3,20 % (Carousel 4,50 %, Reel 4,10 %); Facebook-Reel 0,55 %; TikTok-Reichweite -28,73 % im Jahresvergleich; YouTube-Shorts-Views +127 %. Das Modell rechnet mit einem Wert je Veröffentlichung über alle Plattformen. Eine Aufteilung nach Plattform ist nicht gerechnet, weil keine Median-Werte je Plattform vorliegen.

## 7. Kosten: getrennt ausgewiesen

- **Zusätzliche zahlungswirksame Kosten** (KI-API, Automation, Videotools): 40 / 70 / 120 EUR im Monat (Stufe E, nicht belegt). Im Modell als Zusatzkosten berücksichtigt.
- **Bestehende KI-Abos:** nicht neu zugerechnet und nicht im Modell gerechnet. Ihr Betrag ist nicht belegt (U) und wird separat betrachtet.
- **Eigenarbeit:** 40 Stunden im Monat, nicht in Euro bewertet und nicht in den Zahlungen enthalten.
- **Externe Entwicklungskosten:** nicht angesetzt, weil Betreiber und bestehende KI-Agenten die Arbeit übernehmen.
- **Marketing:** 0 EUR im Basismodell. Die Varianten 100 bis 2.500 EUR sind nicht Teil dieses Auftrags.

## 8. Grenzen

- Die Modellwerte sind Annahmen. Das Modell beschreibt, unter welchen Bedingungen das Ergebnis trägt, nicht welches Ergebnis zu erwarten ist.
- Die Monatstabelle hat 120 Monate; die Anforderung verlangt 60, die Jahresübersicht zehn Jahre. Die Monate 61 bis 120 dienen nur der Jahresübersicht.
- Registrierungen und Installationen sind nicht getrennt nach Quelle (Web, App-Store) gerechnet; Websitebesucher entsprechen den Linkklicks (1:1).
- Die Zeitstruktur der Jahresabos ist vereinfacht: Die Kündigung wird als gleichmäßige monatliche Rate modelliert, nicht als Kohorte.
- Die Preise sind nicht freigegeben. Die Preisfrage ist eine Entscheidung des Betreibers.
- Das Excel-Modell ist eine `.xlsx` mit Formeln. Es wurde mit LibreOffice neu berechnet; keine Fehlerzellen; Abweichung zu Python 0,0. Die Sensitivitätstabelle ist als Werte abgelegt, weil sie Szenarien neu rechnet, die Excel nicht direkt abbildet.

## 9. Empfehlung

1. **Organisches Wachstum nicht als tragfähige Geschäftsgrundlage annehmen.** Das Modell trägt nicht, solange der Median-Views je Veröffentlichung unter der Größenordnung von 100.000 bleibt und die Konversionsraten nicht höher als angenommen sind. Es gibt keinen Pfad zu 1.000 EUR Netto im Monat, der aus belegten Größen ableitbar ist.
2. **Vor einem Launch messen statt planen.** Ein Test von 90 Tagen mit dem geplanten Veröffentlichungsrhythmus, gemessen je Veröffentlichung: Views (Median), Profilbesuche, Linkklicks, Installationen, Registrierungen und Trial-Starts. Diese Werte ersetzen die E-Annahmen. Damit lässt sich die Mittel-Variante prüfen.
3. **Festlegen, wann der Test als gescheitert gilt**, bevor er beginnt, zum Beispiel wenn der Median-Views unter 300 je Veröffentlichung bleibt oder die Registrierungsquote unter 1 % der Linkklicks liegt. Die Schwelle ist eine Entscheidung des Betreibers.
4. **Zusatzkosten minimieren.** Die Fixkosten von 40 bis 120 EUR je Monat entscheiden über das Vorzeichen. Vor jeder Ausweitung sollte klar sein, welche davon tatsächlich zahlungswirksam sind.
5. **Keine Werbung als Ersatz einsetzen.** Mit 0 EUR Werbung bleibt das Modell im Basisfall negativ; eine Werbeanalyse wäre eine separate Rechnung mit eigenen Quellen.

## 10. Dateien

- `organisch-quellen.md`: Quellen, Stufen, Lesestatus, nicht belegte Größen
- `organisch-annahmen.csv`: 23 Eingangsgrößen mit Stufe, Quelle und Begründung
- `organisch-monate.csv`: 60 Monate je Szenario (Monatstabelle)
- `organisch-monate-{niedrig,mittel,hoch}.csv`: 120 Monate je Szenario
- `organisch-jahre.csv`: zehn Jahre je Szenario
- `organisch-sensitivitaet.csv`: Sensitivität und Umsatzschwellen
- `organisch-modell.xlsx`: vollständiges Modell mit Formeln, gelbe Zellen sind veränderbar
- `organisch-rechnung.py` und `organisch-xlsx.py`: Rechenskripte, reproduzierbar
