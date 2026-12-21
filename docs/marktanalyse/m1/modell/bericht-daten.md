# Berichtsbasis KYDON-Finanzmodell v2 (Paket H, Marktanalyse M1)

Stand: 21.12.2026. Alle Zahlen aus `pruefung.py` (Python), im Excel `KYDON-Finanzmodell-v2.xlsx` über LibreOffice-Neuberechnung abgeglichen (Blatt Pruefung: 52 Prüfwerte, 0 Abweichungen). Organik-Schalter im Blatt Eingaben, Basis = Szenario mittel.

## 1 Empfehlung

- **Keine bezahlte Werbung.** Der Basisfall rechnet mit 0 EUR. Der Kundenwert nach Gebühren und variablen Kosten liegt bei rund 85 EUR, die Kosten je zahlendem Kunden über bezahlte Werbung bei rund 286 EUR (3 EUR je Registrierung / 1,05 % Konversion). Bezahlte Werbung ist damit im Modell unwirtschaftlich.
- **Das schlanke Modell ist im Basisfall nicht wirtschaftlich.** Mit dem Organik-Szenario mittel ergibt sich ein operatives Ergebnis von -6.831 EUR in Jahr 1 und -6.803 EUR in Jahr 5. Der Nettoumsatz liegt in Jahr 5 bei 55 EUR. Kein Break-even innerhalb von 120 Monaten; keine Umsatzschwelle von 1.000 EUR je Monat.
- **Der Hauptgrund ist die Reichweite.** Im Organik-Szenario mittel entstehen nur rund 34 Registrierungen in Jahr 1, also rund 3 je Monat. Die Festkosten von 570 EUR je Monat (inklusive KI/API und Video) brauchen dagegen ein Vielfaches an zahlenden Kunden. Bei der Konversion des Modells (aktiv 35 %, 3 % aktiv zu zahlend, ca. 1,05 % je Registrierung) bleiben nur 0,61 zahlende Kunden in Monat 60.
- **Konflikt mit dem Organik-Modell offen:** Das Organik-Modell rechnet mit ca. 6 % je Registrierung (Testabo 15 % mal Trial-zu-Bezahl 39,9 %) und 10 % monatlicher Kündigung. Mit dieser Konversion (Sensitivität in Abschnitt 6) ändert sich das Ergebnis bei 0 EUR Werbung kaum: OE Jahr 5 -6.673 EUR statt -6.803 EUR. Die Reichweite begrenzt die Zahlungen, nicht die Konversion allein. Beide Konversionsketten müssen trotzdem vor jeder Festlegung geklärt werden.
- **Entscheidende Messgröße: Reichweite.** Auch bei 100 % Konversion aktiv zu zahlend wird im Organik-Szenario mittel bei 570 EUR Fixkosten kein nicht negatives Ergebnis ab Monat 60 erreicht. Die Reichweite muss um ein Vielfaches steigen, bevor Konversion die Entscheidung bestimmt.
- **Vor Festkosten messen:** drei Monate Kohorten-Daten (Registrierung, aktiv, zahlend, Kündigung je Monat, Verlängerung nach 12 Monaten). Erst dann Festkosten oder Personal freigeben.
- **Zusätzliche KI-, API-, Automatisierungs- und Videokosten** (Platzhalter 50 EUR + 30 EUR je Monat) sind getrennt ausgewiesen. Bestehende KI-Abos sind kein Zuschlag. Eigenarbeit (60 h je Monat) fließt nicht in die Zahlungen ein.
- **Internationale Expansion nicht planen.** DACH und International haben keine belegten Marktdaten. Die Ergebnisse dort beruhen auf Platzhaltern (Zusatzkosten, Wachstums-Personal 4.000 EUR je Monat).

## 2 Kernzahlen je Modell

| Modell | Zahler Jahr 1 (Ende) | Zahler Jahr 5 (Ende) | Netto-Umsatz Jahr 1 | Netto-Umsatz Jahr 5 | OE Jahr 5 | Liquiditätsbedarf 60 M. | Break-even |
|---|---|---|---|---|---|---|---|
| Ursprüngliches ChatGPT-Modell (Vorlage, Werte übernommen) | 248 | 1.954 | 8.704 | 97.111 | 23.352 (nicht reproduzierbar) | - | - |
| ChatGPT-Modell nachgerechnet (ohne 0,98-Abzug) | 248 | 1.954 | 8.882 | 99.093 | nicht bestimmbar (Kosten fehlen) | - | - |
| Ursprüngliche Analyse H (Realistisch, 2.500 EUR, cached Werte) | 64 (Monat 12) | 232 (Monat 60) | nicht angegeben | nicht angegeben | -2.653 EUR (Monat 60) | 175.014 EUR | nicht erreicht |
| **Korrigierte Basis: DE, schlank, 0 EUR, Organik mittel** | 0,33 | 0,61 | 14 | 55 | -6.803 | 35.661 | nicht im Horizont |
| Sensitivität: DE, schlank, 500 EUR Werbung | 4,48 | 0,73 | 285 | 66 | -6.802 | 36.855 | nicht im Horizont |
| Internationales Wachstum: INT, Wachstumsmodell, 0 EUR | 0,33 | 0,61 | 14 | 55 | -62.003 | 263.661 | nicht im Horizont |
| Sensitivität: Kaufquote 5 % je Registrierung (ChatGPT-Annahme), DE, schlank, 0 EUR | 1,52 | 2,73 | 61 | 219 | -6.681 | 35.164 | nicht im Horizont |

Alle Modellwerte vor Steuern. Liquidität zählt Zahlungseingänge (Jahresabos bei Kauf) und den Einmalaufwand von 1.613 EUR.

## 3 Organik-Szenarien (Schalter in Eingaben, DE, schlank, 0 EUR Werbung)

| Szenario | Registrierungen Monat 1 | Registrierungen Jahr 1 | Zahler Monat 12 | Zahler Monat 60 | Netto Jahr 1 | Netto Jahr 5 | OE Jahr 5 | Liquidität 120 M. |
|---|---|---|---|---|---|---|---|---|
| niedrig | 0,20 | 2 | 0,02 | 0,04 | 1 | 4 | -6.837 | 69.988 |
| mittel | 2,71 | 34 | 0,33 | 0,61 | 14 | 55 | -6.803 | 69.650 |
| hoch | 13,54 | 182 | 1,75 | 3,41 | 73 | 304 | -6.633 | 68.004 |
| vergleich300 | 300,00 | 3.600 | 34,44 | 60,94 | 1.504 | 5.447 | -3.136 | 33.788 |
| Referenz Organik-Modell, mittel (nur Anzeige, eigene Konversionskette) | - | 34 | 1,3 | 2,2 | 55 | 141 | -720 | 7.304 (Tiefpunkt) |

Szenario **vergleich300** ist eine Annahme ohne Quelle (ChatGPT-Vorlage: 300 Registrierungen im ersten Monat). Es ist nur Vergleich, nicht Basis. Die Organik-Werte stammen aus dem Organik-Modell (Branch research/kydon-marktanalyse-m1, Ordner docs/marktanalyse/m1/modell/organisch/). Die Festkosten im Organik-Modell (70 EUR je Monat Zusatzkosten, keine Fixkosten) sind nicht übernommen; im Finanzmodell gelten 490 EUR Fixkosten plus 80 EUR KI/Video.

## 4 Monat der Umsatzschwellen (erster Monat mit Monatsnettoumsatz >= Schwelle)

| Fall | 1.000 EUR | 2.500 EUR | 5.000 EUR | 10.000 EUR | 25.000 EUR | 50.000 EUR | 100.000 EUR |
|---|---|---|---|---|---|---|---|
| Basis: DE, schlank, 0 EUR Werbung, Organik mittel | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont |
| Organik hoch, DE, schlank, 0 EUR | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont |
| Vergleich 300 (Annahme ohne Quelle), DE, schlank, 0 EUR | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont |
| Sensitivität: DE, schlank, 500 EUR Werbung (Regel aktiv) | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont |
| Internationales Wachstum: INT, Wachstumsmodell, 0 EUR | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont |

Operativer Gewinn in der jeweiligen Schwellenmonat: siehe Blatt Gitter. Ohne Werbung erreicht kein Szenario die 1.000-EUR-Schwelle im Basisfall.

## 5 ChatGPT-Gegenrechnung

| Prüfpunkt | Ergebnis |
|---|---|
| Zahler Jahr 1 bis 5 | 247,7 / 461,0 / 757,4 / 1.219,0 / 1.953,8. Stimmt mit 248 / 461 / 757 / 1.219 / 1.954 überein. |
| Nettoumsatz Jahr 1 bis 5 | Ohne Abzug: 8.882 / 22.487 / 38.166 / 61.760 / 99.093. Vorlage: 8.704 / 22.037 / 37.403 / 60.524 / 97.111. Abweichung +2,0 % (Jahr 1) bis +2,0 % (Jahr 5). Der bisherige Faktor 0,98 ist entfernt: Die Vorlage nennt keine Herkunft. Die Restabweichung ist ungeklärt. |
| Gesamtregistrierungen | Die Zahler stimmen nur, wenn die Gesamtregistrierungen (300 + 500 EUR / 3 EUR) mit 4 % je Monat wachsen. Das bezahlte Budget bleibt aber konstant. Die implizite Kosten je werblicher Registrierung fallen damit bis Monat 60 auf rund 0,30 EUR. Das ist unplausibel. |
| Operatives Ergebnis Jahr 5 (23.352 EUR) | Nicht reproduzierbar, weil die Kostenstruktur fehlt. Aus der Differenz zu 44.603 EUR ohne Werbung folgt ein impliziter Zusatzaufwand von 7,44 EUR je Zahlermonat bei einem Nettoumsatz von 5,20 EUR je Zahlermonat. Die Vorlage ist in dieser Form nicht konsistent. |
| Kundenwert 46,46 EUR | Nicht herleitbar. Ohne Gebühren und variable Kosten ergibt die Preis-, Kündigungs- und Verlängerungslogik der Vorlage rund 58 EUR netto. Mit Gebühren und variablen Kosten liegt der Wert näher, aber nicht exakt bei 46,46 EUR. |
| CAC 60 EUR | Rechnerisch korrekt (3 EUR / 5 %). Mit der Vorlage selbst ist Werbung unwirtschaftlich, weil 60 EUR über dem Kundenwert von 46,46 EUR liegen. |
| Kündigung 15 % / Verlängerung 35 % | Ohne Quelle (Annahmenprüfung: 15 % U; 35 % oberes Viertel der Quelle). Korrigiert: 5,3 % (K07, D) und 25 % (K05-Median, C). |
| Organisches Wachstum 4 % je Monat | Ohne Kanalbeleg. Basis: Organik-Szenario (0 / 1 / 2 % je Monat). Sensitivität 1,5 % (H) und 4 % (ChatGPT). |

## 6 Was-wäre-wenn (DE, schlank; Python-Lauf, im Blatt Sensitivitaet)

| Fall | Netto Jahr 5 (0 EUR) | OE Jahr 5 (0 EUR) | OE Jahr 5 (500 EUR) | OE Jahr 5 (2.500 EUR) | Break-even (0 EUR) |
|---|---|---|---|---|---|
| Korrigierte Basis (0 € Werbung) | 55 | -6.803 | -6.802 | -6.797 | nicht im Horizont |
| Kündigung 15 % (CG, ohne Quelle) | 43 | -6.813 | -6.821 | -6.852 | nicht im Horizont |
| Kündigung 5 % (H) | 56 | -6.802 | -6.799 | -6.788 | nicht im Horizont |
| Verlängerung 35 % (CG, oberes Viertel) | 57 | -6.801 | -6.798 | -6.787 | nicht im Horizont |
| Kaufquote 5 % der Registrierungen (CG) | 219 | -6.681 | -6.138 | -3.964 | nicht im Horizont |
| Organik niedrig (Szenario) | 4 | -6.837 | -6.836 | -6.832 | nicht im Horizont |
| Organik hoch (Szenario) | 304 | -6.633 | -6.632 | -6.628 | nicht im Horizont |
| Vergleich 300 Registrierungen/Monat (Annahme ohne Quelle) | 5.447 | -3.136 | -3.135 | -3.130 | nicht im Horizont |
| Konversion nach Organik-Modell (17,1 % aktiv→zahlend, ca. 6 % je Registrierung) | 209 | -6.673 | -3.927 | 7.056 | nicht im Horizont |
| Kündigung 10 % (Organik-Modell) | 46 | -6.810 | -6.817 | -6.846 | nicht im Horizont |
| Organik +1,5 %/Monat (H, Sensitivität) | 58 | -6.801 | -6.800 | -6.795 | nicht im Horizont |
| Organik +4 %/Monat (CG, Sensitivität) | 75 | -6.789 | -6.788 | -6.784 | nicht im Horizont |
| Jahresabo-Anteil 40 % (CG) | 56 | -6.802 | -6.799 | -6.788 | nicht im Horizont |
| Regel aus (Marketing bleibt konstant) | 55 | -6.803 | -11.580 | -30.687 | nicht im Horizont |

Regel aus (Marketing konstant bei 2.500 EUR): Liquiditätsbedarf 60 Monate 158.770 EUR. Mit Regel: 41.631 EUR.

## 7 Annahmen: was belegt ist und was nicht

Stufen nach `annahmen-pruefung.csv`. Keine Mittelwerte. Gewählter Wert je Modell und Grund.

| Größe | Gewählt (Basis) | ChatGPT | Paket H | Organik-Modell | Stufe | Grund |
|---|---|---|---|---|---|---|
| Organische Registrierungen Monat 1 | 2,71 (mittel); 0,20 (niedrig); 13,55 (hoch) | 300 | - | 2,7 / 0,2 / 13,5 | E (Organik-Modell) | Views, Profil-, Link-, Installations- und Registrierungsquote; Views je Beitrag ohne belegten Median |
| Wachstum organisch je Monat | 1 % (mittel); 0 % (niedrig); 2 % (hoch) | 4 % | 1,5 % | 0 / 1 / 2 % | E | Kein Kanalbeleg; nur 11 Schritte |
| Kündigung je Monat (Monatsabo) | 5,3 % | 15 % | 5 % | 10 % | D / E | K07 kategorieübergreifend; 15 % ohne Quelle |
| Erste Verlängerung Jahresabo | 25 % | 35 % | - | 44,1 % nach 12 Monaten | C / B | K05-Median Health & Fitness; Organik-Modell mit anderer Quelle (Datierung widersprüchlich) |
| Konversion | 1,05 % je Registrierung (3 % aktiv zu zahlend, 35 % aktiv) | 5 % je Registrierung | 1,05 % | ca. 6 % je Registrierung (15 % Testabo x 39,9 % Trial-zu-Bezahl) | U / B | Konflikt offen; siehe Sensitivität |
| Kosten je werblicher Registrierung | 3 EUR | 3 EUR | - | - | U | Keine Quelle; Werbung im Basisfall 0 EUR |
| Monatspreise Privat | 4,99 / 9,99 EUR | 7,99 EUR | 4,99 / 9,99 EUR | 7,99 EUR | E / U | Repo: nur Jahrespreise belegt (49 / 99 EUR) |
| Jahrespreise Privat | 49 / 99 EUR (Mix 60/40) | 59,99 EUR | 49 / 99 EUR | 59,99 EUR | A (intern) | Repo-Stand; Preisdifferenz zwischen Quellen offen |
| Jahresabo-Anteil | 50 % | 40 % | 50 % | 40 % | U | Quellen widersprechen sich (K04) |
| Store- und Stripe-Gebühren | 30/15 %, 15 %; Stripe 1,5 % + 0,25 EUR | nicht berücksichtigt | gleich | 15 % | A | S02, S03, S04 |
| Coach-Preise | Repo-Staffel 149 / 349 / 649 / 999 EUR | 19 EUR netto je Monat | 149-999 EUR | - | A (intern) | Einheit der ChatGPT-Angabe unklar |
| Variable Kosten je Zahler | 0,10 EUR je Athlet | Kundenwert 46,46 EUR | 0,10 EUR | - | U | Keine Quelle |
| Fixkosten schlank | 490 EUR je Monat (ohne externe Entwicklung) plus 50 EUR KI/API und 30 EUR Video | - | 790 EUR | 70 EUR Zusatzkosten | H / E | Betreiber und KI-Agenten; keine externe Entwicklung angesetzt |

## 8 Grenzen

- Die Modelle sind Rechnungen auf Eingaben, keine Prognose. Der Basisfall stützt sich auf Werte ohne belegte Konversion, Kohorte oder Marktgröße.
- Zwei Konversionsketten (Paket H / Finanzmodell und Organik-Modell) widersprechen sich um den Faktor rund 6. Bis dazu keine Klärung erfolgt, ist das Ergebnis nur als Spanne zu lesen.
- Segmente Coach, Personal Trainer, Studio und Verein: Anteile und Konversion sind Platzhalter (E). Der Athletenbezug (10/30/75/150) stammt aus dem Repo. Ein Athlet zählt nur im Segment seines Zahlers.
- Steuern (Umsatzsteuer AT/CH, OSS, Steuerrücklage) nicht modelliert; Gebühren für Nicht-EWR nicht belegt.
- Eigenarbeitszeit (60 h je Monat) nicht bewertet. Personal (4.000 EUR je Monat im Wachstumsmodell) ist ein Platzhalter ohne Quelle.
- Monatsbasis: Monatsabos bis Kündigung, Jahresabos ratierlich in der Gewinnrechnung, bei Kauf in der Liquidität.

## 9 Dateien

- `KYDON-Finanzmodell-v2.xlsx`: Modell (Formeln, 46 Blätter). Organik-Schalter und alle Eingaben im Blatt `Eingaben`.
- `pruefung.py`: Gegenrechnung. Schreibt `ergebnis-python.json`.
- `bauen_xlsx.py`: erzeugt das Excel aus denselben Parametern.
- `bericht.py`: erzeugt diese Datei und das PDF.
