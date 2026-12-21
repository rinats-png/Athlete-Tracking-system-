# Marktreihenfolge (D12)

Stand: 21.12.2026 · Auftrag D12 · Basis `kydon-redesign` (30ded73)

## 1. Festlegung

**Betreiberentscheidung D12:** 1. Deutschland, 2. DACH (Deutschland, Österreich, Schweiz), 3. internationale Expansion.

Diese Datei hält die Reihenfolge fest und verweist auf die Marktanalyse. Sie enthält **keine Marktzahlen**. Zahlen stehen
ausschließlich in den Analysepaketen und sind dort mit Quelle und Prüfstatus geführt.

## 2. Abweichungen im Repo (zu klären)

| Stelle | Aussage | Abweichung |
|---|---|---|
| `docs/prd.md` (Zeile 49) | «Primärmarkt DACH, dann Nord- und Westeuropa.» | Widerspricht D12 in der Reihenfolge (DE allein zuerst). |
| `docs/kydon-gesamtumfang.md` (Zeile 35) | «Primärmarkt ist DACH, danach Nord- und Westeuropa.» | wie oben |
| `docs/sprachen.md` (Zeile 43) | Übersetzungen nicht von Muttersprachlern geprüft; vor Markteintritt prüfen. | Für DE ist die Sprache bereits im Produkt; für AT und CH ist Schweizerdeutsch- und Österreich-Wortschatz zu prüfen. Kein Widerspruch, aber ein Vorbereitungspunkt. |
| `docs/r11/wettbewerbsvergleich.md` (Zeile 18) | Preise in USD (US-Store); DACH-Preise nicht geprüft. | Ergänzung nötig für den Start in DE. |

**Vorschlag:** `docs/prd.md` und `docs/kydon-gesamtumfang.md` auf D12 bringen (Satz «Primärmarkt Deutschland, danach DACH,
danach international»). Nicht geändert, weil das Produkt-Dokumente sind und die Entscheidung vom Betreiber kommt.

## 3. Verweis auf die Marktanalyse

Die Analysepakete liegen auf dem Branch `research/kydon-marktanalyse-m1` unter `docs/marktanalyse/m1/paket/`, nicht im
Basisbranch. Relevante Pakete für die Reihenfolge:

| Paket | Inhalt für die Reihenfolge | Hinweis |
|---|---|---|
| **B** (`B.md`) | Markt Deutschland (Priorität 1), dann Österreich und Schweiz (DACH) | Die Österreich-Anlagen sind dort als Ableitung gekennzeichnet (Annahme). |
| **C** (`C.md`) | Internationale Märkte, Einordnung nach Reihenfolge | Frankreich wird dort als plausibler nächster Markt nach DACH genannt, mit fehlenden Daten. |
| **D1 / D2** | Preise und Konkurrenz | Store-Preise gelten je Storefront (meist US); nicht auf Deutschland umgerechnet. |
| **E** | Krafttraining und Trainingstagebuch (Auswahl) | Eigene Liste, Paketdateien D1/D2 zum Zeitpunkt nicht vorhanden. |
| **Q** und **N** | in der Freigabe der Gesamtrunde genannt | auf dem Branch nicht geprüft. |

Stand der Pakete: siehe `docs/marktanalyse/m1/STATUS.md` auf dem Research-Branch. Diese Datei ist dort veraltet (Auftrag
Marktanalyse, Abschnitt 4); sie wird in der Analyse-Runde aktualisiert, nicht hier.

## 4. Was für jeden Schritt gebraucht wird

| Schritt | Voraussetzung | Stand |
|---|---|---|
| 1. Deutschland | Betreiberangaben (Impressum), Preise in EUR und mit Steuerhinweis, deutsche Rechtstexte, Store-Eintrag in DE | Betreiberangaben leer (`src/data/operator.ts`); Rechtstexte in Juristenprüfung (`docs/rechtsfragen-strukturiert.md`) |
| 2. DACH | Österreich (§ 5 ECG, Rechtsform), Schweiz (Datenschutzgesetz, Rechtstexte), Preisangaben in CHF für die Schweiz, Sprachprüfung AT und CH | Nicht begonnen |
| 3. International | Sprachen (acht im Produkt; weitere in `docs/sprachen.md`), Datenstandort (heute Frankfurt, Angabe in `src/features/legal/texts.ts`), Rechtsprüfung je Land, Preisbildung je Land | Nicht begonnen |

Die Datenhaltung liegt in Frankfurt (Supabase, AWS eu-central-1). Ob das für DE und DACH ausreicht, ist juristisch zu
bestätigen (J). Übermittlungen in Drittländer sind gesondert zu prüfen (`rechtsfragen-strukturiert.md`, Abschnitt 7).

## 5. Offene Punkte

1. Betreiber bestätigt D12 gegen die Produktdokumente (Abschnitt 2).
2. Marktanalyse-Pakete zusammenführen (Branch-Frage, nicht Teil dieses Auftrags).
3. Preisbildung je Markt: D06 (Szenarien) mit Zahlen aus der Analyse. Kein Wert in diesem Dokument.
