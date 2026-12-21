# Berichtsbasis KYDON-Finanzmodell v2 (Paket H, Marktanalyse M1)

Stand: 21.12.2026. Alle Zahlen aus `pruefung.py` (Python), im Excel `KYDON-Finanzmodell-v2.xlsx` über LibreOffice-Neuberechnung auf den Cent abgeglichen (Blatt Pruefung: 52 Prüfwerte, 0 Abweichungen).

## 1 Empfehlung

- **Keine bezahlte Werbung kaufen.** Der Kundenwert nach Gebühren und variablen Kosten liegt bei rund 85 € (LTV, Monatsbasis, Kündigung 5,3 %). Die Kosten je zahlendem Kunden über bezahlte Werbung wären rund 286 € (3 € je Registrierung ÷ 1,05 % Konversion). Werbung ist im Basisfall 0 €; die Regel (Stopp nach 3 Monaten) gilt nur für die Sensitivität.
- **Das schlanke Modell ist im korrigierten Basisfall nicht wirtschaftlich.** Operatives Ergebnis Jahr 5: -3.136 € (0 € Werbung), Zahler nach 60 Monaten 61, Liquiditätsbedarf 20.569 €. Kein Break-even innerhalb von 120 Monaten.
- **Entscheidende Messgröße: Konversion.** Für ein nicht negatives Ergebnis ab Monat 60 mit 570 € Fixkosten (inkl. KI/API und Video) braucht das Modell ca. **6,28 % Zahler je aktivem Nutzer** (≈ 2,20 % je Registrierung bei 35 % aktiv). Der Basiswert liegt bei 3 % je aktivem Nutzer (H, ungeprüft). ChatGPT nimmt 5 % je Registrierung an; damit wäre der Fall positiv (Break-even Monat 10 ohne Werbung).
- **Vor Festkosten messen:** drei Monate Kohorten-Daten (Registrierung → aktiv → zahlend, Kündigung je Monat, Verlängerung nach 12 Monaten). Erst dann Festkosten oder Personal freigeben.
- **Zusätzliche KI-, API-, Automatisierungs- und Videokosten** (Platzhalter 50 € + 30 € je Monat) sind getrennt ausgewiesen; bestehende KI-Abos sind kein Zuschlag, Eigenarbeit (60 h/Monat) ist nicht in den Zahlungen.
- **Internationale Expansion nicht planen.** DACH und International haben keine belegten Marktdaten; die Ergebnisse dort beruhen auf Platzhaltern (Zusatzkosten, Wachstums-Personal 4.000 €/Monat). Sie sind nicht entscheidungsfähig.
- **Eigenarbeitszeit** (60 h/Monat im schlanken Modell) ist nicht in den Zahlungen enthalten. Sie muss separat bewertet werden, weil sie sonst im Ergebnis unsichtbar bleibt.

## 2 Kernzahlen je Modell

| Modell | Zahler Jahr 1 (Ende) | Zahler Jahr 5 (Ende) | Netto-Umsatz Jahr 1 | Netto-Umsatz Jahr 5 | OE Jahr 5 | Liquiditätsbedarf 60 M. | Break-even |
|---|---|---|---|---|---|---|---|
| ChatGPT-Basismodell (Vorlage, Werte übernommen) | 248 | 1.954 | 8.704 | 97.111 | 23.352 (nicht reproduzierbar) | – | – |
| ChatGPT-Basismodell nachgerechnet | 248 | 1.954 | 8.704 | 97.111 | nicht bestimmbar (Kosten fehlen) | – | – |
| Paket H (ursprüngliche Analyse, Realistisch, 2.500 €, Werte aus H) | 64 (Monat 12) | 232 (Monat 60) | nicht angegeben | nicht angegeben | −2.653 € (Monat 60) | 175.014 € | nicht erreicht |
| **Basis: DE, schlank, 0 € Werbung (organisch)** | 34 | 61 | 1.504 | 5.447 | -3.136 | 20.569 | nicht im Horizont |
| **Sensitivität: DE, schlank, 500 € Werbung** | 39 | 61 | 1.774 | 5.458 | -3.135 | 21.763 | nicht im Horizont |
| **Internationales Wachstum: INT, 0 € Werbung** | 34 | 61 | 1.504 | 5.447 | -58.336 | 248.569 | nicht im Horizont |
| Sensitivität: Kaufquote 5 % je Registrierung (ChatGPT-Annahme), DE, schlank, 0 € | 158 | 271 | 6.453 | 21.792 | 8.957 | 1.680 | 10 |

Alle Modellwerte vor Steuern. Liquidität zählt Zahlungseingänge (Jahresabos bei Kauf) und den Einmalaufwand von 1.613 €.

## 3 Monat der Umsatzschwellen (Monatsnettoumsatz, korrigierter Basisfall)

| Fall | 1.000 € | 2.500 € | 5.000 € | 10.000 € | 25.000 € | 50.000 € | 100.000 € |
|---|---|---|---|---|---|---|---|
| Basis: DE, schlank, 0 € Werbung | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont |
| Sensitivität: DE, schlank, 500 € Werbung | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont |
| Internationales Wachstum: INT, 0 € Werbung | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont | nicht im Horizont |

Die Schwellen sind der erste Monat, in dem der Monatsnettoumsatz die Grenze erreicht. Operativer Gewinn in diesem Monat: siehe Blatt Gitter.

## 4 ChatGPT-Gegenrechnung

| Prüfpunkt | Ergebnis |
|---|---|
| Zahler Jahr 1–5 | 247,7 / 461,0 / 757,4 / 1.219,0 / 1.953,8 — stimmt mit 248 / 461 / 757 / 1.219 / 1.954 überein |
| Nettoumsatz Jahr 1–5 | Abweichung exakt Faktor 0,980: Vorlage 8.704 / 22.037 / 37.403 / 60.524 / 97.111. Eigene Netto-Berechnung 8.882 / 22.487 / 38.166 / 61.760 / 99.093. Der Faktor 0,98 ist in der Vorlage nicht begründet. |
| Gesamtregistrierungen | Die Zahler stimmen nur, wenn die gesamten Registrierungen (300 + 500 €/3 €) mit 4 % je Monat wachsen. Das bezahlte Budget bleibt aber konstant. Die implizite Kosten je werblicher Registrierung fallen damit bis Monat 60 auf rund 0,30 €. Das ist unplausibel. |
| Operatives Ergebnis Jahr 5 (23.352 €) | Nicht reproduzierbar: die Kostenstruktur fehlt. Aus der Differenz zu den 44.603 € ohne Werbung folgt ein impliziter Aufwand von 7,33 € je Zahlermonat zusätzlich, bei einem Nettoumsatz von 5,09 € je Zahlermonat. Die Vorlage ist in dieser Form nicht konsistent. |
| Kundenwert 46,46 € | Nicht herleitbar. Ohne Gebühren und variable Kosten ergibt die Preis-/Kündigungs-/Verlängerungslogik der Vorlage rund 57,88 € netto. Mit Gebühren und variablen Kosten liegt der Wert näher, aber nicht exakt bei 46,46 €. |
| CAC 60 € | Rechnerisch korrekt (3 € ÷ 5 %). Mit der Vorlage selbst ist Werbung unwirtschaftlich, weil 60 € über dem Kundenwert von 46,46 € liegen. |
| Kündigung 15 % / Verlängerung 35 % | Ohne Quelle (Annahmenprüfung: 15 % U; 35 % oberes Viertel der Quelle). Korrigiert: 5,3 % (K07, D) und 25 % (K05-Median, C). |
| Organisches Wachstum 4 % je Monat | Ohne Kanalbeleg. Korrigiert: 0 %. Sensitivität 1,5 % (H) und 4 % (ChatGPT). |

## 5 Was-wäre-wenn (DE, schlank; Python-Lauf, im Blatt Sensitivitaet)

| Fall | Netto Jahr 5 (0 €) | OE Jahr 5 (0 €) | OE Jahr 5 (500 €) | OE Jahr 5 (2.500 €) | Break-even (0 €) |
|---|---|---|---|---|---|
| Korrigierte Basis (0 € Werbung) | 5.447 | -3.136 | -3.135 | -3.130 | nicht im Horizont |
| Kündigung 15 % (CG, ohne Quelle) | 4.264 | -4.122 | -4.130 | -4.161 | nicht im Horizont |
| Kündigung 5 % (H) | 5.540 | -3.059 | -3.056 | -3.045 | nicht im Horizont |
| Verlängerung 35 % (CG, oberes Viertel) | 5.648 | -2.967 | -2.964 | -2.954 | nicht im Horizont |
| Kaufquote 5 % der Registrierungen (CG) | 21.792 | 8.957 | 9.500 | 11.674 | 10 |
| Organik +1,5 %/Monat (H) | 7.570 | -1.680 | -1.679 | -1.675 | nicht im Horizont |
| Organik +4 %/Monat (CG) | 13.097 | 2.112 | 2.114 | 2.118 | 34 |
| Jahresabo-Anteil 40 % (CG) | 5.547 | -3.054 | -3.052 | -3.040 | nicht im Horizont |
| Organik dauerhaft niedriger (100 Registrierungen/Monat) | 1.816 | -5.605 | -5.604 | -5.600 | nicht im Horizont |
| Regel aus (Marketing bleibt konstant) | 5.447 | -3.136 | -7.913 | -27.020 | nicht im Horizont |

Regel aus (Marketing konstant bei 2.500 €): Liquiditätsbedarf 60 Monate 143.678 €. Mit Regel: 26.539 €.

## 6 Annahmen: was belegt ist und was nicht

Stufen nach `annahmen-pruefung.csv`. Keine Mittelwerte. Gewählter Wert je Modell und Grund.

| Größe | Korrigiert (gewählt) | ChatGPT | Paket H | Stufe | Grund |
|---|---|---|---|---|---|
| Kündigung je Monat (Monatsabo) | 5,3 % | 15 % | 5 % | D | K07 kategorieübergreifend; 15 % ohne Quelle |
| Erste Verlängerung Jahresabo | 25 % | 35 % | — | C | K05-Median Health & Fitness (Datierung widersprüchlich) |
| Konversion | 1,05 % je Registrierung (3 % aktiv→zahlend, 35 % aktiv) | 5 % je Registrierung | 1,05 % | U | Keine Quelle; Benchmark Install→Zahler 7,8 % (C) nicht übertragbar |
| Organisches Wachstum | 0 % | 4 % je Monat | 1,5 % | U | Kein Kanalbeleg |
| Kosten je werblicher Registrierung | 3 € | 3 € | — | U | Keine Quelle; CPI/CPT in USD ohne Kurs nicht umrechenbar |
| Monatspreise Privat | 4,99 / 9,99 € | 7,99 € | 4,99 / 9,99 € | E/U | Repo: nur Jahrespreise belegt (49 / 99 €) |
| Jahrespreise Privat | 49 / 99 € (Mix 60/40) | 59,99 € | 49 / 99 € | A (intern) | Repo-Stand 25.09.2026 |
| Jahresabo-Anteil | 50 % | 40 % | 50 % | U | Quellen widersprechen sich (K04) |
| Store- und Stripe-Gebühren | 30/15 %, 15 %; Stripe 1,5 % + 0,25 € | nicht berücksichtigt | gleich | A | S02, S03, S04 |
| Coach-Preise | Repo-Staffel 149 / 349 / 649 / 999 € | 19 € netto/Monat | 149–999 € | A (intern) | Einheit der ChatGPT-Angabe unklar |
| Variable Kosten je Zahler | 0,10 € je Athlet | Kundenwert 46,46 € | 0,10 € | U | Keine Quelle |
| Fixkosten schlank | 540 €/Monat | — | 790 € | H/E | H-Liste ohne Wartung extern, plus KI-Werkzeuge 50 € |

## 7 Grenzen

- Die Modelle sind Rechnungen auf Eingaben, keine Prognose. Der Basisfall stützt sich auf Werte ohne belegte Konversion, Kohorte oder Marktgröße.
- Segmente Coach, Personal Trainer, Studio und Verein: Anteile und Konversion sind Platzhalter (E). Der Athletenbezug (10/30/75/150) stammt aus dem Repo. Ein Athlet zählt nur im Segment seines Zahlers.
- Steuern (Umsatzsteuer AT/CH, OSS, Steuerrücklage) nicht modelliert; Gebühren für Nicht-EWR nicht belegt.
- Eigenarbeitszeit (60 h/Monat) nicht bewertet. Personal (4.000 €/Monat im Wachstumsmodell) ist ein Platzhalter ohne Quelle.
- Monatsbasis: Monatsabos bis Kündigung, Jahresabos ratierlich in der Gewinnrechnung, bei Kauf in der Liquidität.

## 8 Dateien

- `KYDON-Finanzmodell-v2.xlsx`: Modell (Formeln, 46 Blätter). Eingaben im Blatt `Eingaben`.
- `pruefung.py`: Gegenrechnung. Schreibt `ergebnis-python.json`.
- `bauen_xlsx.py`: erzeugt das Excel aus denselben Parametern.
- `bericht.py`: erzeugt diese Datei und das PDF.
