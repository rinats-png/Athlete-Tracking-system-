# Paket H: Preise, Gebühren, Finanzmodell

Stand: 21.12.2026. Alle Abrufe am 21.12.2026. Quellenregister: `docs/marktanalyse/m1/quellen/H.csv` (S01–S11). Modell: `docs/marktanalyse/m1/finanz/KYDON-Finanzmodell.xlsx`.

Vertrauensstufen wie in `docs/marktanalyse/m1/README.md`: A Primärquelle, B unabhängige Marktdaten, C Sekundärquelle, D Herstellerangabe, E Annahme.

## Kurzfassung

- **Preisempfehlung (Hypothese, Stufe E):** Jahresabo Plus um 49 €, Pro um 99 € (entspricht dem Repo-Stand vom 25.09.2026). Ein Monatsabo ist nur als Option sinnvoll, weil Stripe und Store je Zahlung einen Festbetrag oder Prozentsatz nehmen. Begründung unten.
- **Gebühren:** Store-Zahlungen kosten je nach Apple-Satz 15 % bis 30 %, Google Play rund 15 %; Stripe-Web-Zahlungen 1,5 % + 0,25 € (EWR-Standard). Bei einem Bruttopreis von 4,99 € bleiben nach Apple (Jahr 1) 2,94 € netto. Keine Doppelanrechnung im Modell.
- **Wirtschaftlichkeit (Realistisch-Szenario, Platzhalter-Annahmen):** Das Ergebnis ist im 60-Monats-Horizont negativ (−2.653 € im Monat 60); der Liquiditätsbedarf beträgt rund 175.000 €. Die Break-even-Zahl ohne Marketing liegt bei rund 176 zahlenden Nutzern, mit 2.500 € Marketing je Monat bei rund 734.
- **Kritischste Lücke:** Die Anmelde-, Aktiv- und Konversionszahlen sind nicht belegt. Ohne Messdaten aus dem Markt ist keine belastbare Wahrscheinlichkeit für 1.000 oder 10.000 zahlende Nutzer ableitbar.

## 1 Preisanalyse

### 1.1 Geschäftsmodelle (Bewertung für KYDON)

| Modell | Passt zum Repo? | Gebührenlage | Belegstufe | Anmerkung |
|---|---|---|---|---|
| Kostenlos mit Premium (Freemium) | Ja, bereits geplant (Frei + Stufen) | Gebühren nur bei Zahlung | A/E | Das Repo hält Messung, Verlauf und Export dauerhaft frei (docs/preise.md). |
| Monatsabo | Nur als Option | Festbetrag Stripe fällt je Monat an | E | Hypothese, nicht im Repo. Bei 4,99 € brutto wirkt der Festbetrag stark (Tabelle 1.3). |
| Jahresabo | Ja (Plus 49 €, Pro 99 €, Elite 199 €) | Eine Zahlung je Jahr, dafür längere Bindung | A/E | Interner Stand, Stufe intern (S09). |
| Lifetime | Nicht im Repo | Einmalzahlung, kein laufender Ertrag | E | Bei Historie als Kernwert wenig sinnvoll; Churn-Problem wird nicht gelöst. |
| Einzelmodule / Einmalkauf | Ja: „Termin-Pass" 69 € einmalig | Einmalzahlung | intern | Vgl. My Jump Lab 29,99 €/Jahr (Repo-Hinweis, nicht geprüft). |
| Trainerabo (Coach) | Ja: Coach Start 149 / Team 349 / Pro 649 / Club 999 €/Jahr | Zahlung durch Trainer | intern | Staffelung nach gemessenen Athleten (10/30/75/150). |
| Studioabo / Team / Verein | Teilweise (Staffeln im Repo) | Vertrieb im B2B-Rahmen | E | Nicht untersucht: Käuferstruktur und Kündigung fehlen. |
| White-Label, Enterprise, API | Nicht im Repo | Individualverträge | E | Keine Marktdaten; kein Angebot vorhanden. |
| B2B/B2C-Kombination | Ja (Trainer + Athleten) | Zwei Zahlungswege | E | Trainerstaffel und Athletenabo müssen zueinander passen. |

Die Paketnamen aus dem Auftrag (Free, Basic, Pro, Performance, Coach, Team, Studio, Enterprise) sind Hypothesen. Im Repo heißen die Athletenstufen Kydon (Frei), Kydon Plus, Kydon Pro, Kydon Elite und Kydon Termin; die Trainerstufen Coach Free, Coach Start, Coach Team, Coach Pro und Coach Club (Stand src/data/pricing.ts). Eine Umbenennung ist eine Betreiberentscheidung.

### 1.2 Wettbewerber-Preise (öffentliche Preisseiten, abgerufen 21.12.2026)

| Anbieter | Befund | Stufe | Quelle |
|---|---|---|---|
| Runna | Monat 19,99 € bzw. 19,99 $; Jahr 119,99 € bzw. 119,99 $ (Umrechnung 9,99 €/Monat); Copyright 2025 | D | S07 |
| Strava | Individual 79,99 $/Jahr (6,67 $/Monat); Family, Student, Bundle mit Runna; Monatsabo-Preis nicht angegeben | D | S08 |
| TrainingPeaks | Keine Preise auf der Seite; nur „Premium" genannt | — | S06 |
| Hevy, Fitbod, Freeletics | Abruf nicht möglich (HTTP 403/404) | Lücke | S10 |

Die Abfrage war auf wenige Seiten beschränkt. Eine vollständige Wettbewerberliste mit Datum ist nicht erstellt; die Lücke ist offen (siehe Abschnitt 5). Kein Preis hier ist belegt, außer den Herstellerangaben selbst.

### 1.3 Netto je Store und je Web-Zahlung (je Zahlung, ohne USt, Stripe-Gebühr auf Bruttopreis)

| Brutto | Netto ohne USt | Apple Jahr 1 (−30 %) | Apple ab Jahr 2 (−15 %) | Google (−15 %) | Web Stripe EWR (netto nach Gebühr) |
|---|---|---|---|---|---|
| 2,99 € | 2,51 € | 1,76 € | 2,14 € | 2,14 € | 2,22 € |
| 4,99 € | 4,19 € | 2,94 € | 3,56 € | 3,56 € | 3,87 € |
| 5,99 € | 5,03 € | 3,52 € | 4,28 € | 4,28 € | 4,69 € |
| 7,99 € | 6,71 € | 4,70 € | 5,71 € | 5,71 € | 6,34 € |
| 9,99 € | 8,39 € | 5,88 € | 7,14 € | 7,14 € | 8,00 € |
| 12,99 € | 10,92 € | 7,64 € | 9,28 € | 9,28 € | 10,47 € |
| 14,99 € | 12,60 € | 8,82 € | 10,71 € | 10,71 € | 12,12 € |
| 19,99 € | 16,80 € | 11,76 € | 14,28 € | 14,28 € | 16,25 € |
| 24,99 € | 21,00 € | 14,70 € | 17,85 € | 17,85 € | 20,38 € |

Lesart: Der Stripe-Festbetrag von 0,25 € trifft kleine Preise stärker (bei 2,99 € gut 12 % Gebühr je Zahlung). Bei Apple im ersten Jahr beträgt der Satz 30 %; danach 15 % (S02). Die Tabelle zeigt nur einen Monat; Jahresabos werden im Modell über das Monatsäquivalent berücksichtigt.

### 1.4 Jahres- und Lifetime-Modelle

- Jahresabo: Eine Zahlung je Jahr senkt die Stripe-Festbetrag-Last (ein Festbetrag je Jahr statt zwölf). Im Modell gilt ein Anteil von 50 % Jahresabos (Annahme).
- Lifetime: Im Modell nicht abgebildet. Ein Einmalpreis trägt keine laufenden Kosten, bringt aber auch keinen wiederkehrenden Umsatz für Pflege und Hosting.

### 1.5 Preisempfehlung (Hypothese)

- Plus 49 € im Jahr und Pro 99 € im Jahr bleiben als Hauptangebot. Begründung im Repo (docs/preise.md) ist plausibel; ein Vergleich mit My Jump Lab (29,99 €/Jahr) wurde nicht geprüft.
- Ein Monatsabo nur, wenn es die Kündigungsrate senkt oder Neukunden bringt. Ohne Messung ist das nicht belegbar. Wenn es angeboten wird, sollte es nicht unter etwa 5 € liegen, damit der Festbetrag nicht den Deckungsbeitrag auffrisst.
- Belegstufe: E (Annahme). Die Preisfrage hängt an der Zahlungsbereitschaft, die nicht gemessen ist (Paket I).

## 2 Gebühren (Primärquellen, abgerufen 21.12.2026)

| Position | Befund | Stufe | Quelle |
|---|---|---|---|
| Apple Small Business Program | 15 % bis 1 Mio. USD Vorjahresumsatz; wer darüber liegt, zahlt ab dem laufenden Jahr den Standardsatz. Verbundene Accounts werden zusammengerechnet. | A | S01 |
| Apple Standardsatz und Abo-Regel | 30 % im ersten bezahlten Jahr eines Abos, danach 15 % (85 % Auszahlung). Die Zählung läuft nach bezahlter Nutzung. Im SBP gelten durchgehend 15 %. | A | S02 |
| Google Play Servicegebühr | Übrige Märkte: 15 % für Abos. EWR-Tarif laut Seite: 10 % plus 5 % Abrechnungsgebühr, also 15 % gesamt. Stichtage laut Seite: 30.06.2026 (EWR, UK, USA), 30.09.2026 (AU, JP). Die Extraktion war nicht eindeutig; der Abo-Satz über 1 Mio. USD ist ungeklärt. | A (eingeschränkt) | S03 |
| Stripe Europa | Karten EWR-Standard 1,5 % + 0,25 €; Premium 2,8 % + 0,25 € (Link-Hinweis); Terminal 1,4 % + 0,10 €. Nicht-EWR-Satz nicht auf der Seite. | A (Herstellerangabe) | S04 |
| EU-Umsatzsteuer, digitale Dienste | Für Privatkunden gilt der Steuersatz am Kundensitz. Bis 10.000 € EU-weit grenzüberschreitender B2C-Leistungen darf der Anbieter den Heimatsatz verwenden; darüber gilt der Kundensatz. Über OSS wird quartalsweise gemeldet. | A | S05 |
| Rückerstattungen | Nicht recherchiert. Im Modell nicht berücksichtigt. | Lücke | — |

Keine doppelte Anrechnung: Store-Zahler haben keine Stripe-Gebühr, Web-Zahler keine Store-Gebühr. Die Store-Provision wird auf den Preis ohne USt berechnet (S02), die Stripe-Gebühr auf den vollen Zahlbetrag (S04).

## 3 Finanzmodell (Excel)

**Aufbau.** Blätter: Hinweise, Eingaben (alle Annahmen, farbig nach Status), Gebühren (Ableitung und Preistabelle), Nutzer, Umsatz, Kosten, Deckungsbeitrag, Kennzahlen (CAC, LTV, LTV/CAC, Amortisation, Break-even, Zielwerte, Umsatzszenarien 100 bis 100.000 Nutzer), Szenarien (sieben Szenarien über 60 Monate), Sensitivität (Preis, Kündigung, Konversion, Marketing). Alle Formeln verweisen auf benannte Zellen; im Modell stehen keine festen Zahlen in Formeln.

**Prüfung.**
- LibreOffice-Neuberechnung: keine Fehlerwerte in 10 Blättern.
- Unabhängige Python-Gegenrechnung des Realistisch-Szenarios: Zahler nach 60 Monaten 232,34 (Excel 232,34), Ergebnis Monat 60 −2.652,97 € (Excel −2.652,97 €), Liquiditätsbedarf 175.014,36 € (Excel 175.014,36 €). Übereinstimmung auf den Cent.
- Die Excel-Datei enthält die LibreOffice-berechneten Werte, Formeln und Namen; Excel rechnet beim Öffnen neu.

**Ergebnisse je Szenario (Platzhalter-Annahmen, nicht belegt):**

| Szenario | Zahler Monat 12 | Zahler Monat 60 | Ergebnis Monat 60 vor Steuern | Liquiditätsbedarf (60 M.) | Erster Monat mit Gewinn |
|---|---|---|---|---|---|
| 1 Scheitern | 0 | 0 | −801 € | 49.294 € | nie |
| 2 Pessimistisch | 3 | 6 | −1.114 € | 67.347 € | nie |
| 3 Konservativ | 20 | 54 | −1.721 € | 104.701 € | nie |
| 4 Realistisch | 64 | 232 | −2.653 € | 175.014 € | nie |
| 5 Optimistisch | 229 | 1.118 | −2.977 € | 290.525 € | nie |
| 6 Sehr erfolgreich | 804 | 4.368 | +591 € | 469.128 € | Monat 59 |
| 7 Außergewöhnlich | 2.969 | 17.148 | +26.470 € | 801.545 € | Monat 40 |

Die Szenarien unterscheiden sich vor allem durch Anmeldezahlen, Konversion und Marketingbudget. Diese Werte sind keine Marktdaten. Das Marketingbudget ist im Realistisch-Szenario mit 2.500 € je Monat das größte Kostenstück.

**Kennzahlen (Realistisch, Monat 1–12 gemittelt):**
- Nettoumsatz je zahlendem Nutzer: 5,35 € je Monat; Gebühren 0,77 €; Deckungsbeitrag 4,48 € je Monat.
- Kündigungsrate 5 % je Monat, mittlere Laufzeit 20 Monate, LTV (undiskontiert) rund 90 €.
- CAC rund 365 €, LTV/CAC 0,25, Amortisation rund 81 Monate. Das Szenario verliert also Geld bei jedem Neukunden.
- Break-even ohne Marketing rund 176 zahlende Nutzer; mit Marketing rund 734.

**Zielwerte (zahlende Nutzer für Gewinn vor Steuern je Monat, Realistisch-Kosten):**

| Gewinn je Monat | zahlende Nutzer | Nettoumsatz je Monat |
|---|---|---|
| 1.000 € | 957 | 5.125 € |
| 5.000 € | 1.850 | 9.903 € |
| 10.000 € | 2.966 | 15.876 € |
| 25.000 € | 6.313 | 33.794 € |
| 50.000 € | 11.892 | 63.658 € |
| 100.000 € | 23.050 | 123.387 € |

Die Zahlen gelten mit dem Marketing des Realistisch-Szenarios (2.500 €/Monat). Ohne Marketing sinkt die Zahl deutlich.

**Umsatz-Stufen (Netto je Monat, ohne Marketing):** 100 Zahler 535 €; 1.000 Zahler 5.353 €; 10.000 Zahler 53.529 €; 100.000 Zahler 535.294 € (Jahr 6,42 Mio. €). Gebühren und Deckungsbeitrag stehen im Blatt Kennzahlen.

**Sensitivität (Realistisch, Ergebnis nach 36 Monaten):** Ein Preisanstieg um 50 % verbessert das Ergebnis nur um rund 243 € je Monat. Die Konversion ist der stärkste Hebel: 1 % gegen 7 % ändert die Zahler nach 36 Monaten von 35 auf 248. Der CAC hängt linear am Marketing; ohne Werbung liegt das Ergebnis bei −314 € je Monat.

## 4 Kapitalbedarf-Annahmen

- Einmalkosten im Modell: 1.613 € (Rechtsprüfung Start 1.500 €, Apple-Konto 90 €, Google-Konto 23 €). Beträge für Apple und Google sind Platzhalter; die USD-Gebühren wurden nicht abgerufen.
- Laufende Fixkosten: 790 € je Monat (alles Platzhalter, außer Summe der Positionen); ohne Personal, Entwicklung und Modelllizenzen (U, auf 0 gesetzt).
- Liquiditätsbedarf je Szenario: 49.000 € (Scheitern) bis rund 800.000 € (Außergewöhnlich). Der realistische Kapitalbedarf liegt bei 175.000 € plus Sicherheitsreserve; die Reserve ist nicht berechnet.
- Nicht enthalten: Gründerlöhne, Steuerzahlungen (nur als Rücklage von 30 %), Zinsen, Währungsrisiko.

## 5 Kritische Lücken

1. **Nutzerzahlen unbekannt.** Anmeldungen, Aktivität und Konversion sind nicht gemessen. Alle Szenarien hängen daran.
2. **Kündigungsrate unbekannt.** Die Laufzeit bestimmt den LTV direkt.
3. **Wettbewerber-Preise lückenhaft.** Hevy, Fitbod und Freeletics ließen sich nicht abrufen; TrainingPeaks zeigt keine Preise.
4. **Betriebskosten nicht angebotsgeprüft.** Hosting, Datenbank und Backup sind Platzhalter.
5. **Google-Gebühr über 1 Mio. USD und Abo-Satz nicht eindeutig.** Vor Entscheidung bei Google Play Console prüfen.
6. **Rückerstattungen und Chargebacks** nicht recherchiert.
7. **Modelllizenzen (KI) und Personal** als U gesetzt.
8. **Steuern:** USt-Satz des Auslands und OSS-Pflicht nur grob; Steuerberatung nötig.
9. **Zahlungsbereitschaft** (Paket I) nicht untersucht; der Preis ist damit nicht bestätigt.

## 6 Offene Annahmen (Auswahl)

- Monatsabo-Preise 4,99 € (Plus) und 9,99 € (Pro) sind Hypothesen.
- Anteil Jahresabo 50 %, Anteil Plus 60 %, Store-Anteil 70 %, iOS-Anteil am Store 50 %, Anteil Jahr 1 bei iOS 50 %.
- Aktive Quote 35 %; variable Kosten 0,02 € je aktivem und 0,10 € je zahlendem Nutzer.
- Steuerrücklage 30 % (keine Steuerberatung).
- Alle Szenario-Werte (Anmeldungen, Wachstum, Konversion, Kündigung, Marketing) sind Platzhalter ohne Marktdaten.

## Hinweis zur Einordnung

Diese Datei beschreibt Rechnungen auf Basis der Eingaben, keine Prognose. Eine Entscheidung zu Preis oder Geschäftsmodell ist aus Paket H allein nicht ableitbar. Die Gebühren- und Preisfakten sind belastbar (Stufe A/D mit Datum), das Umsatzmodell ist es nicht.
