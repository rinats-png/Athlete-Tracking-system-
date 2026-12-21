# Paket I – Zielgruppen und Zahlungsbereitschaft

Stand: 21.12.2026 · Auftrag M1, Paket I · Branch `research/kydon-marktanalyse-m1`
Quellenregister: `docs/marktanalyse/m1/quellen/I.csv`. Quellen aus anderen Paketen (B, D1, D2, F, H) sind dort mit ihrer Paketkennung übernommen (z. B. `B09`, `H-S07`, `D2-S22`).
Dieses Paket verändert keinen Produktcode und trifft keine Betreiberentscheidung.

## 0. Lesehilfe

- **Stufen** nach `README.md`: A Primärquelle/Studie · B unabhängige Marktdaten · C Sekundärquelle · D Herstellerangabe/Einzelmeinung · E eigene Annahme/Hochrechnung · **U** unbekannt bzw. nicht belegt.
- **Keine Zahl ohne Quelle.** Wo nur ein Stellvertreter vorliegt (z. B. Studio-Mitglieder statt Krafttrainierende), steht das ausdrücklich dabei.
- **Abrufe:** Alle Quellen sind Paket-Abrufe vom 21.12.2026 aus den Paketen B, D1, D2, F und H. Zwei eigene Websuchen in diesem Paket (Krafttraining-Anteil, Zahlungsbereitschaft Fitness-Apps) brachten **keine belegbaren Kennzahlen**: Die Treffer waren Statista-Titel hinter Paywall oder ältere Suchauszüge ohne Zahlen. Sie werden nicht verwendet (I-S01 bis I-S03 im Register, Stufe U).

## 1. Kurzfassung

1. **Keine der fünf Zielgruppen ist in Deutschland mit einer belastbaren Personenzahl belegt.** Vorhanden sind Mitgliedschaften (Studios ca. 12,4 Mio., Vereine ca. 30,1 Mio. Mitgliedschaften), Gerätebesitz im Haushalt (27,2 %, Stand 2022) und Smartphone-Verbreitung (86 % ab 16 J.). Krafttrainierende, Home-Gym-Nutzer, Personal-Trainer-Kunden und Ausdauer-Sporttreibende sind **U**.
2. **Mitgliedschaften sind kein Zielgruppenmaß.** Eine Studio-Mitgliedschaft sagt nichts über Krafttraining, Nutzung oder App-Interesse. Vereins-Mitgliedschaften sind Mehrfachzählungen. Diese Zahlen dürfen nicht als KYDON-Zielgröße verwendet werden.
3. **Zahlungsbereitschaft ist als Preisspanne belegt, als Nachfrage nicht.** Der Markt zeigt, was Anbieter verlangen (Premium-Apps ca. 10–15 €/Monat bzw. 80–120 €/Jahr, KI-Planung 80–120 USD/Jahr, Tagebücher 30–70 USD/Jahr). Ob Nutzer so zahlen, ist nicht gemessen. Konversion Gratis → Abo ist **U** für alle Anbieter.
4. **Die Fehlerquelle der Preisfrage liegt in der Zielgruppe.** Die Zahlungsbereitschaft eines Athleten für eine Auswertung und die eines Trainers für Kundenberichte unterscheiden sich nach den Repo-Dokumenten deutlich (`docs/preise.md`). Das ist Herstellerbegründung (Stufe E), keine Marktdaten.
5. **Beschwerden in Bewertungen zielen auf Abo und Bezahlschranke, nicht auf Preishöhe.** In der Stichprobe (F, 90 Bewertungen, 6 Produkte) betreffen die häufigsten Beschwerden Abo, Kündigung und Erstattung (Stufe C/D, kleine Stichprobe).

## 2. Zielgruppen

Die Gruppen folgen `docs/prd.md` §3 (Ambitionierte Athleten, Trainer, Trainerteams/Vereine, Test-Termin-Kunden) und den Vorgaben des Auftrags (Krafttrainierende, Home-Gym, Kunden von Personal Trainern, Ausdauer, Vereinsathleten). Beide Listen überlappen; Zuordnung unten.

| Zielgruppe | Größe (Deutschland, sofern belegt) | Stellvertreter / Quelle | Stufe | Lücke |
|---|---|---|---|---|
| **Krafttrainierende** | **U**. Keine regelmäßige Erhebung gefunden. | Studio-Mitglieder 12,36–12,4 Mio. (Ende 2025, B09/B10); 14,8 % der Bevölkerung trainieren in Anlagen (B09, ohne Aggregatoren). Mitglieder ≠ Krafttrainierende. | B (Stellvertreter) / U | Sportentwicklungsbericht oder Destatis-Tabellen prüfen (B36/B37 nicht ausgewertet). |
| **Home-Gym** | **U** für Nutzung. Gerätebesitz: 27,2 % der Haushalte (Stand 01.01.2022, Laufende Wirtschaftsrechnungen, B20). | Gerät ≠ Nutzung. Haushalte ab 18.000 € Netto und Selbstständige ausgenommen (B20). | A (veraltet) / U | Nutzungsanteil und aktuelle Haushaltsdaten fehlen. |
| **Kunden von Personal Trainern** | **U**. Keine Zählung der Trainer und Kunden in DE gefunden. | AT: 3.575 Fitnesstrainer/-innen, Beschäftigte, Zeitpunkt unklar (B34, C). CH: rund 20 % der Erwachsenen in Anlagen angemeldet (B15, B, Stellvertreter). | C / U | Kundenzahl bei Trainern und Berufsklassifikation (Bundesagentur) fehlen. |
| **Ausdauer** | **U** für DE. | AT: „Ausdauer- und Muskelkräftigung“ zusammen 23,6 % (2019, 18–64 J., B22, A). Nicht trennbar. Laufen-Plattformen (D2) ohne Nutzerzahlen. | A (AT, veraltet, Mischkategorie) / U | Getrennte Ausdauerzahl für DE fehlt. |
| **Vereinsathleten** | **Mitgliedschaften** 30.082.466 (Stichtag 01.01.2026, DOSB, ca. 85.000 Vereine, B19). **Personen U**: Mehrfachmitgliedschaften möglich. | Leistungs- und Wettkampfsport im Verein nicht getrennt ausgewiesen. Hochschulsport: nur ca. 12.000 Wettkampfteilnehmende genannt (B33, C, Teilbereich). | A (Mitgliedschaften) / U (Personen) | Personenzahl und Leistungsanteil fehlen. |
| *Allgemein:* Smartphone-Nutzer | 86 % der Personen ab 16 J. (2026, n=1.006, Bitkom, B25). | Nutzung, nicht Besitz. Fitness-App-Nutzung 69 % (Stand 2023, veraltet, B23). | B / B (veraltet) | Keine aktuelle App-Nutzung nach Altersgruppe. |
| *Allgemein:* Sport im Alltag | Ø 34 Min. Sport pro Tag ab 10 J. (Zeitverwendung 2022, B21). | Zeitaufwand, keine Teilnehmerzahl. | A (Zeit) | – |

**Einordnung (Stufe E):** Für KYDON sind **Ambitionierte Athleten** und **Trainer** die Kerngruppen laut `prd.md`. Für beide gibt es in diesem Paket keine Personenzahl. Eine Größenabschätzung in Euro oder Nutzern wäre eine Hochrechnung ohne Basis und wird nicht gemacht.

## 3. Zahlungsbereitschaft

### 3.1 Belegt: Preise im Markt (Stufe C oder D)

Preise sind Angebotspreise, keine Nachfrage. Sie sind datiert oder nach Quelle gekennzeichnet.

| Segment | Preisspanne | Quelle | Stufe |
|---|---|---|---|
| Fitnessstudio (Durchschnittsbeitrag brutto) | 48,55 €/Monat (Kette 40,54 €, Einzel 59,24 €), 2025 | B10 | C (DSSV-Daten, über Sekundärquelle) |
| Premium-Fitness-Apps allgemein | 5–20 €/Monat; typisch 10–15 €/Monat oder 80–120 €/Jahr | B32 (Vergleichsportal), Befund B | C |
| Gymondo / fitnessRAUM (App Store DE) | 14,99 €/Monat, 89,99 €/Jahr · 15,99 €/Monat, 96,99 €/Jahr | B31 | D (undatiert) |
| Apple Fitness+ (DE) | 9,99 €/Monat, 79,99 €/Jahr | B30 | D (Suchauszug) |
| Runna (Laufplan) | 119,99 €/Jahr (Repo-Umrechnung 9,99 €/Monat) | H-S07 | D |
| Strava | 79,99 USD/Jahr (US) | H-S08 | D |
| KI-Trainingsplanung | Alpha Progression 79,99 USD/Jahr; Fitbod 79,99–119,99 USD/Jahr; Juggernaut hochgerechnet ca. 420 USD/Jahr | D1-S08, D1-S09, D1 Abschnitt 7 (Punkt 2, Juggernaut Hochrechnung E) | D / E |
| Training-Tagebuch | Hevy, Strong, JEFIT, Lyfta, StrongLifts Pro: ca. 30–70 USD/Jahr oder kostenlose Basis | D1 Abschnitt 7 (Punkt 1) | C/D |
| Bar-Geschwindigkeit (VBT-App) | Metric Ultra 89,99 USD/Jahr (Pricing-Seite) | D2 Abschnitt 4.2 | D |

### 3.2 Belegt: Nutzerverhalten aus Bewertungen (Stufe C/D, kleine Stichprobe)

- In einer Stichprobe von 90 Bewertungen aus sechs Produkten (F) nennen Nutzer am häufigsten Abo, Kündigung und Erstattung. Genannt als Problem: Bezahlschranken bei kostenloser Version 7,8 %; Preis als angemessen eingeschätzt: 1,1 % (eine Nennung).
- Die Stichprobe ist klein, nicht repräsentativ und Freeletics-lastig. **Keine Schlüsse auf Zahlungsquote.**

### 3.3 Nicht belegt (U)

| Frage | Status |
|---|---|
| Anteil zahlender Nutzer je Gratis-App (Konversion) | **U** bei allen geprüften Anbietern |
| Zahlungsbereitschaft für Analysen, Berichte oder Diagnostik-Ergebnisse | **U** (keine Befragung im Paket, keine Quelle) |
| Preisakzeptanz bei Athleten vs. Trainern | **U** (Unterschied nur als E-Begründung in `docs/preise.md`) |
| Monatsabo vs. Jahresabo Präferenz | **U** |
| Kündigungsrate Fitness-Apps | **U** (nur Einzelbeschwerden) |
| Conjoint- oder Preistest für DE/AT/CH | **U**. Nicht erhoben. Eine eigene Befragung ist ohne Kontakt zu Dritten in diesem Auftrag nicht zulässig. |

## 4. Konsequenzen für KYDON (Stufe E, Hypothesen)

1. **Preisrahmen ist eingrenzbar, aber nicht bestätigt.** Das Jahresabo Plus 49 € liegt zwischen Tagebüchern (30–70 USD) und KI-Planung (80–120 USD). Pro 99 € liegt im Bereich von Runna und Fitbod. Beide Stufen sind damit *marktfähig im Preisraum*, ihre Zahlungsbereitschaft ist nicht gemessen (Abhängigkeit von H).
2. **Der Erstkontakt sollte kostenlos bleiben.** Gratis-Konversion ist **U**; ein Bezahlmodell ohne Konversionsdaten ist ein Risiko. Die Repo-Entscheidung „Messung und Export frei“ bleibt damit eine Geschäftsentscheidung mit offenem Nachweis.
3. **Trainer-Pfad ist die Hypothese mit dem klarsten Zahlungsmotiv, aber ohne Größe.** Der Trainerpreis (Stufen 149–999 €/Jahr) ist nach Repo-Dokumentation auf Kundenberichte ausgelegt. Für die Größe des Trainermarkts fehlt jede Zahl (U). Vor einer Preisentscheidung braucht es entweder eine Trainer-Erhebung, die der Betreiber genehmigt, oder Verbandsdaten.
4. **Monatsabo nur als Test.** Ob ein Monatsabo Neukunden bringt oder Kündigungen senkt, ist **U**. Der Stripe-Festbetrag (H) spricht gegen niedrige Monatspreise.
5. **Mitgliederzahlen nicht als Zielgröße übernehmen.** Studio- und Vereinszahlen (B09, B19) sind Obergrenzen des Umfelds, keine Kundenzahlen.
6. **Kamera- und Krafttrainings-Nachfrage nicht aus Mitgliederzahlen ableiten.** Das gilt auch für Paket G (Filmen im Studio, Zahlungsbereitschaft für Hardware-Alternativen: U).
7. **Vor einer Preisentscheidung nötig (nur mit Betreiberfreigabe und ohne Kontakt zu Dritten):** In-App-Messung auf Konversionshinweise (Repo-Konzept Z07 in `docs/preise.md`), Auswertung der Nutzung nach Gruppe, Datenschutzprüfung.

## 5. Größte Lücken (U)

1. **Krafttrainierende in DE** (regelmäßig, nach Alter): U. Quelle: Statista/YouGov 2025 hinter Paywall (B36), Sportentwicklungsbericht nicht gefunden (B37).
2. **Home-Gym-Nutzung** (nicht nur Besitz): U. Aktuelle Haushaltsdaten fehlen (B20 von 2022).
3. **Personal Trainer in DE** (Zahl und Kunden): U. Keine Berufsstatistik abgerufen.
4. **Ausdauer-Sporttreibende in DE** getrennt: U.
5. **Vereinsathleten** als Personen (nicht Mitgliedschaften) und Leistungssportanteil: U.
6. **Konversion Gratis → Abo** bei allen Wettbewerbern: U.
7. **Zahlungsbereitschaft** für Analyse- und Diagnostikprodukte: U.
8. **Preisdaten** mehrerer Wettbewerber datiert und ohne Regionsangabe (Hevy, Fitbod: Store-Varianz; B30/B31 undatiert).
