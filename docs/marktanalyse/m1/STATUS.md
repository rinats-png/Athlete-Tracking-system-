# Status M1

Stand: 21.12.2026. Branch: research/kydon-marktanalyse-m1. Basis dieser Aktualisierung: Commit 710e765.

Dieser Stand ersetzt die Fassung vom selben Tag, die I bis Q als ausstehend und A bis H als laufend führte. Diese Fassung war veraltet: Die Berichte I bis M lagen bereits vor.

| Paket | Inhalt | Status |
|---|---|---|
| A | KYDON-Bestandsaufnahme und Leistungsinventar | Bericht vorhanden (paket/A.md) |
| B | Markt Deutschland und DACH | Bericht vorhanden (paket/B.md) |
| C | Internationale Märkte | Bericht vorhanden (paket/C.md) |
| D1 | Wettbewerber Krafttraining, KI-Coaching, Trainerplattformen | Bericht vorhanden (paket/D1.md) |
| D2 | Wettbewerber Bewegungsanalyse, Leistungsdiagnostik, Ausdauer, Wearables | Bericht vorhanden (paket/D2.md) |
| E | App-Store-Daten (öffentliche Seiten) | Bericht vorhanden (paket/E.md); Zeilenzuordnung der Quellen fehlt |
| F | Nutzerprobleme aus öffentlichen Quellen | Bericht vorhanden (paket/F.md); Stichprobenwerte ohne Zeilen-ID |
| G | Kamera- und Bewegungsanalyse, Hardware-Ersatz | Bericht vorhanden (paket/G.md) |
| H | Preise, Gebühren, Finanzmodell | Bericht vorhanden (paket/H.md); Modellwerte in Tabellen ungekennzeichnet; Kündigung und CAC widersprechen K |
| I | Zielgruppen und Zahlungsbereitschaft | fertig (paket/I.md) |
| J | B2B und Großkunden | fertig (paket/J.md) |
| K | Marketing und Markteintritt | fertig (paket/K.md); Widerspruch Kündigung und CAC offen |
| L | Produktstrategie, Marktlücken, TAM/SAM/SOM | fertig (paket/L.md) |
| M | Red-Team, Risiken, Entscheidungsfragen | fertig (paket/M.md) |
| N | Ausgabe: Dashboard, Excel, PDF, HTML, ZIP | Plan vorhanden (paket/N-plan.md); Endprodukte noch nicht gebaut; wartet auf Szenarienrechnung |
| Q | Quellenprüfung und Abschlusskontrolle | Bericht vorhanden (paket/Q.md); Quellenverzeichnis erstellt (quellenverzeichnis.csv) |

Zusätzliche Dateien in dieser Runde:
- `quellenverzeichnis.csv`: 399 eindeutige Quellen aus 537 Registerzeilen.
- `paket/Q.md`: Prüfbericht, Zahlenprüfung, Abgleich der ChatGPT-Annahmen.
- `paket/N-plan.md`: Gliederung der Auswertungen 01 bis 22 und der Endprodukte (Vorschlag, siehe dort).

## Offen (Kurzfassung, Details in paket/Q.md Abschnitt 7)

- Die 22 Auswertungen 01 bis 22 sind im Repo nicht definiert. N-plan ist ein Vorschlag und braucht eine Bestätigung.
- Kündigungsrate (5 % in H, 5,3 % in K07, 57 % Renewal in K05) und CAC (365 € in H, rund 48 USD in K): nicht aufgelöst.
- 127 Quellen ohne Veröffentlichungsdatum; 2 ohne Abrufdatum.
- Die ChatGPT-Annahmen sind nicht durch Quellen gedeckt. Sie wurden nicht übernommen.
- Der Auftrag nannte einen Abschnitt zur Marktanalyse in `docs/offen.md`. Auf diesem Branch gibt es keinen. Die Datei wurde nicht geändert.

## Wiederanlaufstand
Jedes Paket schreibt bei Abschluss eine Zeile hier und committet seine Dateien.

- 21.12.2026, Paket Q: Quellenregister konsolidiert, Quellenverzeichnis und Prüfbericht erstellt. Paketdateien unverändert. Commit auf eigenem Worktree-Branch, nicht gepusht.
- 21.12.2026, Paket N: Gliederung der Auswertungen und Endprodukte geplant. Keine Endprodukte gebaut.
