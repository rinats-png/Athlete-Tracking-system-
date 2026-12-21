# Paket N: Ausgabe-Plan (Gliederung, nicht die Endprodukte)

Stand: 21.12.2026. Branch: `research/kydon-marktanalyse-m1`, Basis 710e765.

Dieser Plan legt Gliederung, Inhaltsverzeichnis und Eingaben für die Ausgabe fest. Die Endprodukte werden erst gebaut, wenn die Szenarienrechnung (Finanzmodell, Ergebnis aus der ChatGPT-Vergleichsrunde) vorliegt. Keine Zahl wird hier übernommen.

## 0. Vorab: Die Auswertungen 01 bis 22 sind nicht definiert

Im Repo gibt es keine Liste der Auswertungen 01 bis 22. Die Gliederung unten ist deshalb ein **Vorschlag**, abgeleitet aus den Paketen A bis M. Sie muss vor dem Bau bestätigt oder geändert werden. Die Zuordnung zu Paketen steht in der Tabelle.

## 1. Eingaben (Stand dieser Runde)

| Eingabe | Datei | Status |
|---|---|---|
| Quellenverzeichnis | `quellenverzeichnis.csv` | vorhanden (399 Quellen) |
| Prüfbericht | `paket/Q.md` | vorhanden |
| Berichte A bis M | `paket/A.md` bis `M.md` | vorhanden |
| Finanzmodell | `finanz/KYDON-Finanzmodell.xlsx` (H) | vorhanden, Stand Platzhalter |
| Zahlen-Audit | `paket/Q.md` Abschnitt 3 | vorhanden |
| Szenarienrechnung (konservativ, realistisch, optimistisch) | U | fehlt, wird von anderem Agenten erstellt |
| ChatGPT-Vergleich | U | fehlt im Repo |

Jede Auswertung muss ihre Zahlen auf eine ID aus `quellenverzeichnis.csv` zurückführen. Zahlen ohne Quelle werden als U oder Annahme markiert, nicht gelöscht.

## 2. Auswertungen 01 bis 22 (Vorschlag)

| Nr. | Auswertung | Hauptquellen (Paket) | Hinweis |
|---|---|---|---|
| 01 | Bestand KYDON: Leistungsinventar | A | Repo-Befunde, keine Marktquellen |
| 02 | Markt Deutschland: Größe und Mitglieder | B | Sport- und Studiomärkte |
| 03 | Markt DACH: Österreich und Schweiz | B, C | Unterschiedliche Erhebungsjahre |
| 04 | Internationale Märkte: Auswahl | C | Keine Expansion ohne Daten |
| 05 | Wettbewerber Krafttraining | D1 | Preise nur mit Quelle |
| 06 | KI-Coaching-Wettbewerber | D1 | |
| 07 | Trainerplattformen | D1, J | Abgrenzung zu B2B |
| 08 | Wettbewerber Bewegungsanalyse | D2 | Genauigkeitsversprechen als Herstellerangabe |
| 09 | VBT und Performance-Hardware | D2, G | |
| 10 | Ausdauer und Wearables | D2 | |
| 11 | App-Store-Befunde | E | Zeilenzuordnung fehlt (siehe Q 2.2) |
| 12 | Nutzerprobleme aus öffentlichen Quellen | F | Stichproben, Hilfsmodell-Extraktion |
| 13 | Kamera und Bewegungsanalyse: Stand | G | Validierungsstudien |
| 14 | Hardware-Ersatz und Kosten | G, H | |
| 15 | Rechtsrahmen Kamera und Video | G, M | Keine Rechtsfreigabe |
| 16 | Preise und Gebühren | H | Store- und Stripe-Gebühren |
| 17 | Finanzmodell: Szenarien | H, Szenarienrechnung | Ergebnis aus anderem Agenten |
| 18 | Kapitalbedarf und Liquidität | H, Szenarienrechnung | Platzhalter markieren |
| 19 | Zielgruppen und Zahlungsbereitschaft | I | |
| 20 | B2B und Großkunden | J | Studio-, Verein- und Hochschulmarkt |
| 21 | Marketing, CAC und Markteintritt | K, H | Widerspruch CAC offen (Q 2.7) |
| 22 | Produktstrategie, Marktlücken, Risiken | L, M | Red-Team und Entscheidungsfragen |

Hinweis: Die Nummern 01 bis 22 sind eine Vorgabe, die im Repo nicht belegt ist. Wenn die Liste anders gedacht war, wird die Gliederung angepasst.

## 3. Endprodukte

| Produkt | Eingaben | Abnahme | Abhängigkeit |
|---|---|---|---|
| Interaktives Dashboard | Auswertungen 01 bis 22, Szenarienrechnung | Filter nach Szenario; alle Zahlen mit Quellen-ID; Annahmen sichtbar | Szenarienrechnung |
| Excel-Kalkulation mit veränderbaren Annahmen | `finanz/KYDON-Finanzmodell.xlsx`, Annahmenblatt aus Szenarien | Annahmen in eigenen Zellen; Formeln ohne Fehlerwerte; Kontrolle gegen Python | Szenarienrechnung |
| PDF-Bericht (vollständig) | Auswertungen 01 bis 22, Q, Szenarien | Quellenangaben, Annahmenliste, Abschnitt Abgleich mit ChatGPT | Szenarienrechnung |
| HTML-Bericht | identisch zu PDF | Gleiche Inhalte wie PDF | PDF |
| Quellenverzeichnis | `quellenverzeichnis.csv` | Keine Dubletten ohne Vermerk; U sichtbar | fertig (Q) |
| ZIP-Gesamtpaket | alle Produkte und Register | Prüfsummen; Liste der Dateien | alle anderen |
| Priorisierte Handlungsempfehlungen für KYDON | M, Q, Szenarien | Jede Empfehlung mit Quelle oder als Annahme; keine Produktentscheidung | Szenarien |

## 4. Reihenfolge

1. Auswertungen 01 bis 22 bestätigen (Abschnitt 0).
2. Szenarienrechnung und ChatGPT-Abgleich abwarten (anderer Agent).
3. Auswertungen 01 bis 22 als Markdown-Entwürfe in `paket/` erstellen, je mit Quellen-ID.
4. Excel und Dashboard aus dem Finanzmodell und den Auswertungen bauen.
5. PDF und HTML aus denselben Quellen erzeugen.
6. Quellenverzeichnis und ZIP packen, Prüfsummen erstellen.
7. Handlungsempfehlungen zuletzt, weil sie auf allem beruhen.

## 5. Nicht Teil dieses Plans

- Keine Veröffentlichung, keine Kontakte, keine kostenpflichtigen Dienste.
- Keine Änderungen in `src/`.
- Keine Entscheidung über Preise oder Kündigungsraten; die Szenarien zeigen Bandbreiten.
