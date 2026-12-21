# Annahmenprüfung: Modell H und ChatGPT-Basismodell

Stand: 21.12.2026. Basis: Branch `research/kydon-marktanalyse-m1` (Head 710e765). Tabelle: `annahmen-pruefung.csv` (29 Größen). Begriffe: `glossar.md`.

## 1. Vorgehen

- Jede Annahme aus H (Blatt Eingaben, Szenarien) und aus dem ChatGPT-Basismodell wurde einzeln geprüft. Keine Annahme wurde wegen ihrer Herkunft übernommen.
- Geprüft gegen: Quellenregister `quellen/H.csv`, `quellen/K.csv`, Preisstand `src/data/pricing.ts` (nur gelesen), und einen Abruf der RevenueCat-Seite zur Renewal-Definition (K05).
- Nicht übernommen: keine Mittelwerte zwischen H und ChatGPT. Unbelegtes ist `U` oder Annahme (E).
- Das ChatGPT-Modell liegt nicht als Datei im Repo vor. Die Jahreswerte (248 bis 1.954 Zahler, 8.704 bis 97.111 € netto, Jahr-5-Ergebnis 23.352 €) konnte ich nicht nachrechnen. Der Kundenwert 46,46 € ist nicht herleitbar, weil keine Eingaben (Gebühren, Kosten) angegeben sind.
- Repo unverändert (`src/` nicht angefasst).

## 2. Befunde zu Kündigung und Renewal

1. **Die 57 % (K05) sind keine Monatskündigung.** RevenueCat nennt für Health & Fitness Erstverlängerungsraten: wöchentlich 54 %, monatlich 57 %, jährlich 25 % (Median; Quartile 39/54/64, 46/57/68, 16/25/37). Die Seite definiert „first renewal rate“ nicht formal (Zähler, Nenner, Kohorte fehlen). Eine Umrechnung in eine Monatskündigung ist daher nicht möglich. Stufe C.
2. **Die Quelle ist datiert widersprüchlich.** Titel „2026“, Abruf-Veröffentlichungsdatum laut Seite 13.10.2022. Stufe C mit Vorbehalt.
3. **Die 5,3 % (K07) sind kategorieübergreifend** und aus einem Suchtreffer; die Zuordnung zur URL ist nicht geprüft. Stufe D.
4. **Das Ergebnis für die Monatskündigung ist eine Spanne ohne Fitness-Beleg:** 5 % (H) bis 15 % (ChatGPT). Belegt ist nur der Kategoriewert 5,3 % (D). 15 % hat keine Quelle.
5. **Auswirkung:** Verbleib nach 12 Monaten: 54 % bei 5 %, 14 % bei 15 %. Die Lebensdauer beträgt 20 bzw. 6,7 Monate. Das ist der größte Hebel auf den LTV und nicht entscheidbar, bevor Kohortendaten vorliegen.
6. **Jahresabo:** Erstverlängerung median 25 % (K05, Band 16–37 %). Der ChatGPT-Wert 35 % liegt im oberen Viertel. H hat keine Jahresverlängerung und keinen Trial.

## 3. Befunde zu CAC

1. **Die Definitionen sind verschieden.** H teilt Gesamtmarketing eines Jahres durch alle neuen Zahler (auch organische). Die 365 € sind damit ein Blended-CAC im Realistik-Szenario, kein Kanal-CAC. ChatGPT teilt Werbekosten durch werbliche Zahler (3 € ÷ 5 % = 60 €). Die 48 USD (K01, K03) sind CPI ÷ Install-zu-Zahler-Konversion, US-Markt, Install-Basis.
2. **Die Lücke erklärt sich durch die Konversion, nicht durch den CPI.** H rechnet mit 1,05 % Registrierung→Zahler (35 % aktiv × 3 %). Nimmt man den CPI von 3,77 USD und 1,05 %, ergibt sich 3,77 ÷ 0,0105 = 359 USD (Währung U). Das liegt nahe an H's 365. Der Markt-Benchmark von 7,80 % (K03, Install-Basis) würde 48 USD ergeben.
3. **Währung:** Keine Umrechnung ohne belegten Kurs. Platzhalter: `[Kurs U]` €. Damit ist keine Aussage über die Größe der Abweichung in EUR möglich, nur über die Größenordnung in USD.
4. **ChatGPT-CAC 60 €** ist intern konsistent (3 ÷ 5 %), aber die 3 € je werblicher Registrierung sind nicht belegt. CPT (1,68 USD) und CPI (3,77 USD) messen etwas anderes.

## 4. Preise gegen Repo-Stand

| Tarif | Repo (`src/data/pricing.ts`) | H | ChatGPT | Befund |
|---|---|---|---|---|
| Plus | 49 €/Jahr; `monthlyEur` 4,9 | 49 €/Jahr; Monat 4,99 € (Hypothese) | nicht im Plan | H-Text sagt „im Repo nur Jahresabo“; das Feld `monthlyEur` existiert. |
| Pro | 99 €/Jahr; `monthlyEur` 9,9 | 99 €/Jahr; Monat 9,99 € | 7,99 €/Monat, 59,99 €/Jahr | ChatGPT-Werte passen zu keinem Repo-Tarif. |
| Elite | 199 €/Jahr; `monthlyEur` 19,9 | nicht im Modell | nicht im Plan | Im Repo, im Modell nicht geführt. |
| Coach | Start 149 €/Jahr bis Club 999 €/Jahr; `monthlyEur` 15 bis 99 | 149 bis 999 €/Jahr | 19 € netto/Monat | Einheit und Netto/Brutto unvereinbar. 19 € netto = 22,61 € brutto (19 %, Rechenwert). |
| Termin-Pass | 69 € einmalig | 69 € | nicht im Plan | Im Repo; Produktdoktrin (D04) kann Verkauf einschränken. |

- `monthlyEur` folgt offenbar dem Schema Jahr ÷ 10 (49→4,9; 99→9,9; 199→19,9). Das ist kein Monatspreis. Ob das Absicht ist, ist zu klären. Stufe: Vermutung.
- Die Monatspreise 4,99 € (H), 9,99 € (H) und 7,99 € (ChatGPT) haben keine Quelle. Der Preisvergleich mit Wettbewerbern ist lückenhaft: Runna 19,99 €/Monat bzw. 119,99 €/Jahr (S07, D), Strava 79,99 $/Jahr (S08, D). K15 nennt für Strava 11,99 $/Monat; das ist mit S08 nicht vereinbar (6,67 $ Monatsäquivalent). Ungeklärt.

## 5. Weitere Größen

- **Installationen, Registrierungen, aktive Nutzer, Testabonnenten, zahlende Kunden** sind in beiden Modellen nicht sauber getrennt (siehe Glossar). Kennzahlen aus dem Markt (K01–K03) beziehen sich auf Installationen. Die Konversion ist deshalb nur mit Basiswechsel vergleichbar.
- **Organisches Wachstum:** H hat 600 Registrierungen im Realistisch-Szenario ohne Beleg. ChatGPT setzt 300 im Monat 1 und 4 % Wachstum je Monat dauerhaft voraus. Beides ist Annahme (E). Der Auftrag verlangt, organische Reichweite nicht unbegrenzt anzunehmen; das ChatGPT-Wachstum tut das.
- **Store-Gebühren:** Apple 30 % im ersten Abo-Jahr, danach 15 % (S02, A). ChatGPT berücksichtigt keine Gebühren. Stripe EWR 1,5 % + 0,25 € (S04, A). Nicht-EWR nicht belegt.
- **Umsatzsteuer:** DE 19 % (Gesetz; in dieser Prüfung nicht gegen Primärquelle abgerufen). Auslands-OSS nicht modelliert.
- **Variable Kosten:** H 0,10 €/Zahler/Monat (Platzhalter); ChatGPT-Kundenwert 46,46 € nicht herleitbar.

## 6. Die drei größten Abweichungen zwischen H und ChatGPT

1. **Konversion Registrierung→Zahler:** H 1,05 % (aktiv-basiert) gegenüber ChatGPT 5 %. Das ist Faktor ~4,8 und wirkt direkt auf CAC und Zahlerzahl. Keine der beiden Zahlen ist belegt; der Install-Benchmark 7,8 % (K03) liegt über beiden.
2. **Kündigung/Lebensdauer:** H 5 %/Monat gegenüber ChatGPT 15 %/Monat (Lebensdauer 20 gegenüber 6,7 Monate). Der Kategoriewert 5,3 % (D) stützt H; die 15 % haben keine Quelle; die 57 % aus K05 betreffen eine andere Größe.
3. **CAC:** H 365 € (Blended, Realistisch) gegenüber ChatGPT 60 € (werblich). Die Lücke entsteht vor allem durch die Konversion (Punkt 1) und die unterschiedliche Zurechnung. Der Markt-Benchmark (48 USD, US) liegt bei einer ähnlichen Größenordnung wie ChatGPT, aber nur in USD.

## 7. Was belegt ist, was Annahme bleibt

- **Belegt (A/B):** Apple- und Google-Gebühren (S02, S03 eingeschränkt), Stripe EWR (S04), Interne Tarife Plus 49, Pro 99, Elite 199, Termin 69 (S09, Repo-Stand 25.09.2026), Apple Ads CPI und CPT USA 2025 (K01, B, Median).
- **Quelle mit Vorbehalt (C/D):** Install-zu-Zahler 7,8 % (K03, Suchtreffer); Erstverlängerung H&F (K05, Datierung widersprüchlich); Churn 5,3 % (K07, kategorieübergreifend); Trial-zu-Zahler 37,7 % (K04).
- **Annahme (E) oder U:** alle Registrierungszahlen, Wachstum, Marketingkosten je Registrierung, aktive Quote, Konversion im Modell, Monatspreise, Jahresabo-Anteil, Monatskündigung 15 %, Kundenwert 46,46 €, EUR/USD-Kurs, variable Kosten.

## 8. Offen

1. **K05 Original prüfen**, insbesondere Datum und Definition. Erst dann kann eine Renewal-Rate als Kohortengröße verwendet werden.
2. **K03 am Volltext prüfen** (Install- oder Registrierungsbasis).
3. **EUR/USD-Kurs mit Datum** aus einer offiziellen Quelle (z. B. EZB-Referenzkurs) beschaffen. Bis dahin `[Kurs U]`.
4. **Repo-Feld `monthlyEur`** klären (Absicht oder Rechenhilfe?). H-Text „im Repo nur Jahresabo“ korrigieren.
5. **Coach-Stufen und Netto/Brutto** gegenüber ChatGPT abgleichen; Einheit (Monat/Jahr) festlegen.
6. **ChatGPT-Modell als Datei** erhalten, um die Jahreswerte und das Jahr-5-Ergebnis nachzurechnen. Ohne diese Datei ist die Prüfung auf die Annahmen beschränkt.
7. **Kohortendaten** aus eigenen Messungen (Paket I/Pilot) sind die einzige belastbare Quelle für Kündigung, Verlängerung und Konversion.

## 9. Nicht in diesem Lauf

Der Auftrag „Szenarien konservativ/realistisch/optimistisch mit Umsatz, Kundenbestand, Deckungsbeitrag, Kapitalbedarf“ sowie das Excel-Finanzmodell und die Monats- und Zehn-Jahres-Tabellen sind nicht erledigt. Sie hängen an den hier geprüften Werten; die CSV ist die Eingabe dafür (Datei `modell/` wird von einem anderen Agenten gebaut).
