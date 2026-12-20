# Abnahmemappe Sportwissenschaft (R12.15)

Stand 2026-12-20. Diese Mappe bereitet die fachliche Abnahme durch
Trainerinnen, Trainer oder Sportwissenschaftler vor. Sie entscheidet nichts:
**kein Bogen ist freigegeben, keine Entscheidung ist eingetragen.** Alle
Methodenregeln stehen im Code weiter auf `DRAFT_UNREVIEWED` (Regel 11) und
erscheinen im Live-Betrieb nicht.

## Inhalt

| Datei | Bögen | Was |
|---|---|---|
| [methodenregeln.md](methodenregeln.md) | 37 | alle Methodenregeln des Programm-Seeds: Aussage, Dosis, Reichweite in den Plänen, Quellen mit PMID/DOI, Befund, Zielpopulation, Gültigkeit, Einschränkungen, Evidenzqualität, offene Fragen, Vorschlag |
| [katalog-korrekturen.md](katalog-korrekturen.md) | 70 | 54 Übungskatalog-Korrekturen aus R11.2 und 16 Quellenkorrekturen aus R12.15, je Zeile ein Bogen; dazu nicht korrigierte Funde zur Entscheidung |
| [formeln.md](formeln.md) | 27 | alle Formeln der Evidenzklassen B und C aus `docs/r11/sportwissenschaft.md`: Rechnung und Code-Ort, Quelle, Gültigkeit, Fehler, unabhängige Nachrechnung |
| [messgenauigkeit-belastung.md](messgenauigkeit-belastung.md) | 5 | typischer Fehler und Retest-Zuverlässigkeit je Testart, Belastungskennzahlen (sRPE, Monotonie, A:C) mit der Kritik aus der Literatur; Bögen M1–M5 |
| [quellenpruefung.md](quellenpruefung.md) | — | Vorgehen der Quellenprüfung, gefundene Fehler, Korrekturen, Offenes |
| [pruefboegen.json](pruefboegen.json) | 139 | maschinenlesbares Verzeichnis aller Bögen (Kennung, Art, Priorität, Datei, Anker, leere Entscheidungsfelder) |

## Priorität

| | Bedeutung | Regeln | Korrekturen | Formeln | Messgenauigkeit | Summe |
|---|---|---|---|---|---|---|
| **P1** | wirkt in vielen Plänen oder zeigt eine Zahl, die der Quelle widerspricht bzw. keine hat | 11 | 10 | 8 | 2 | 31 |
| **P2** | Quelle trägt nur einen Teil der Aussage, oder fachliches Urteil nötig | 24 | 28 | 10 | 3 | 65 |
| **P3** | geringe Reichweite, sprachlich oder schon behoben (nur bestätigen) | 2 | 32 | 9 | 0 | 43 |
| | | 37 | 70 | 27 | 5 | **139** |

Empfohlene Reihenfolge: zuerst alle P1-Bögen (31), darin die Regeln mit
der grössten Reichweite (MR_TS19 mit 930 Positionen in 14 Plänen, MR_TS28,
MR_TS9) und die Bögen, bei denen eine sichtbare Zahl keine Quelle hat
(M1, M4, U1–U3).

### P1 im Überblick

- **Methodenregeln:** MR_H3, MR_K3, MR_K4, MR_K6, MR_L3, MR_L7, MR_TS5,
  MR_TS9, MR_TS19, MR_TS25, MR_TS28
- **Katalog:** K-01 bis K-06 (Beinbeuger am Kabel: Name und Inhalt
  widersprachen sich), K-20, K-21, K-52 (Tragen über Strecke dosiert), K-70
  (zurückgezogene Arbeit)
- **Formeln:** K5, E11, D5, U1, U1b, U2, U3, U6
- **Messgenauigkeit:** M1 (Fehlerwerte der Seed-Tests), M4 (zwei
  A:C-Definitionen)

## Legende

- **Evidenzqualität** in den Regelbögen: Metaanalyse / systematische
  Übersicht, RCT, Beobachtungsstudie, Konsens oder Positionspapier,
  Expertenmeinung; «keine tragende Quelle» heisst: gesucht, nichts gefunden,
  das die konkrete Dosis stützt.
- **Volltext:** «nicht geprüft» heisst, die Aussage wurde am Abstract
  geprüft. Neue Quellen tragen deshalb `fulltext_checked: false`.
- **neu (R12.15):** Quelle in dieser Runde ergänzt, über
  `content/library/kydon_program_seed_korrekturen.json` (mit erwartetem
  altem Wert; der Bau bricht bei Abweichung ab).
- **Art** bei Katalogkorrekturen: katalogintern, sprachlich, fachlich,
  Quelle (siehe Kopf von katalog-korrekturen.md).
- **Evidenzklassen** der Formeln wie in `docs/r11/sportwissenschaft.md`
  (B: publiziert, aber Übertragung oder Parameter unsicher; C: Festlegung
  der App oder ohne tragende Quelle).

## So wird geprüft

1. Bogen lesen, Quelle bei Bedarf über den DOI-Link öffnen.
2. Ein Feld ankreuzen: **freigegeben**, **abgelehnt** oder **ändern**
   (mit Anmerkung, was geändert werden soll). Name und Datum eintragen.
3. Entscheidungen zusätzlich in `pruefboegen.json` übertragen (`entscheidung`
   = `"freigegeben"`, `"abgelehnt"` oder `"ändern"`, dazu `pruefer`,
   `datum`, `anmerkung`). Daraus lassen sich die Änderungen im Seed
   maschinell ableiten.
4. Eine Freigabe im Code (`review_status: REVIEWED`) setzt erst die
   Umsetzung nach der Abnahme — nicht diese Mappe und nicht ein Agent.

## Was die Mappe nicht ist

- Keine Freigabe und keine Empfehlung, Regeln live zu schalten.
- Keine Aussage über Verletzungsrisiken; wo Literatur dazu zitiert wird
  (A:C, Lastsprung), steht ausdrücklich, dass KYDON keine solche Aussage
  macht.
- Keine Vorwegnahme von Betreiberentscheidungen (A1–A18).
