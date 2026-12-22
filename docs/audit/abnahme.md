> Lokaler Prüfbericht vom 22.12.2026, bereinigt (Pfade, Modellbezeichnungen). Belege sind Quelltextstellen im Produktcode; Befunde ohne Nachweis sind als solche gekennzeichnet.

# Unabhängige Abnahme, 22.12.2026

Stand: `umbau/integration` bdf152c8, Worktree `wt/abnahme`, Port 4763. Nichts repariert. Pfade relativ zum Worktree.
«App» = im gebauten Stand nachgestellt, «Code» = nur gelesen, «Logik» = Funktion direkt aufgerufen.

## Prüfläufe (nur Projekt phone)

| Bau | Umfang | Ergebnis |
|---|---|---|
| preview | alle `umbau-*`, dazu Bewertung, Referenzen, Navigation, Bericht, Erinnerung, Kiosk, Testtag, Coach | 447 grün, 3 übersprungen |
| off | Diagnostikpfad, Navigation, Vorbereitung, `navigation` | 59 grün, 2 übersprungen |
| on | wie off | 60 grün, 1 übersprungen |
| preview | eigene Fälle: 13 Bildschirmdurchgänge, dazu Fall «leeres Datum» | Befunde unten |

Der erste `on`-Bau brach an einer eigenen Prüfdatei ab, nicht am Projekt. Nicht geprüft: volle Suite, Tablet und Desktop als eigenes Projekt, echte Geräte, Konto/Server. Texte: `meaning.*` in 8 Sprachen gelesen, die übrigen Texte nur deutsch.

## Übersicht

| Paket | Urteil |
|---|---|
| Referenzanbindung | nicht bestanden: M1, M9, M10 |
| Ergebnisansicht | nicht bestanden: M3 bis M8, M12 |
| Diagnostikpfad (mit ef18d8e1) | bestanden, Nebenwirkung N1 zu entscheiden |
| Navigation | bestanden |
| Testvorbereitung | nicht bestanden: M2; N2 |
| Coach | nicht bestanden: M11, M13 |
| Kern | teilweise: Bewertungs- und Metrikprüfungen grün; Messalter, Speicherung und Abgleich nicht abgenommen |

## Mängel

**Schwer**

- **M1 Ergebnis und Bericht widersprechen sich** (App). Judo, Mann, 28 Jahre, Cooper 2.800 m: Ergebnis und Einseiter «Gut, Judo — Reviewbandbreite», Bericht «≈P99, Nicht-athletische Erwachsene (Kontrollgruppe)». `src/features/report/ReportScreen.tsx:364` nimmt zuerst den Perzentilkandidaten, ebenso `src/lib/scoring.ts:168` (Radar) und `src/domain/benchmark.ts:29` (CSV, `src/lib/export/csv.ts:88`). Verstößt gegen VERTRAG Beispiel 7. Logik: 139.656 Fälle, 12 abweichende Kombinationen, alle Judo/BJJ, Männer, Cooper und Beep-Test. Das Radar nennt dazu «trainierte Erwachsene» (`src/i18n/de.json:130`, `src/components/charts/RadarProfile.tsx:379`).
- **M2 Leeres Messdatum blockiert das Speichern** (App). Datum löschen, Wert eintragen, speichern: `RangeError: Invalid time value`, keine Meldung. Nach Korrektur des Datums speichert der aktive Knopf weiterhin nichts. `src/features/tests/TestRunScreen.tsx:182` setzt die Sperre, `:193` wirft, sie wird nie gelöst. Die Eingabe ist nur durch Neuladen und Neueingabe zu retten.
- **M11 Unmögliche Werte werden gespeichert** (App). Griffkraft 4000 kg (Katalog 5–120) geht in Kiosk und Gruppentest durch. `src/domain/kiosk.ts:53`, `src/features/coach/KioskScreen.tsx:85`, `src/features/coach/GroupTestScreen.tsx:194` und `:208`.

**Mittel**

- **M3 Falsche Aussage «keine publizierte Vergleichsgruppe»** (App). Steht bei Griffkraft unter dem angezeigten «Perzentil 44» und bei SWFT neben «es gibt eine publizierte Norm». `src/domain/meaning.ts:146` unterscheidet die Gründe nicht.
- **M4 Richtung bei Zeiten verkehrt** (App, 8 Sprachen). 10-m-Sprint 1,95 s: «≈63 lägen unter deinem Wert». Tatsächlich sind diese 63 langsamer, liegen also darüber. `src/domain/meaning.ts:132`, `meaning.percentile`, `meaning.percentileModel`.
- **M5 Falsche Größe als Messstreuung** (App, 8 Sprachen). «Deine Messstreuung liegt bei 6.9 %», derselbe Bildschirm nennt oben 2,5 % Schwankung und 6,9 % als Nachweisgrenze. `src/domain/meaning.ts:166`. Dazu Dezimalpunkt statt Komma, `:165` und `:166`.
- **M6 Hundertstel fehlen bei Sprints** (App). 1,95 s erscheint groß als «0:01.9», Mittel, Untergrenze und eigener Wert alle als «2,0». `src/lib/format.ts:15`, `:152`.
- **M7 Ziel ohne Abstand** (App). «Für «Sehr gut» verlangt diese Referenz 0:01.9 — 0:00.0 schneller als jetzt.» `src/features/diagnostics/TargetAndShare.tsx:51`, Folge der Rundung aus M6.
- **M9 Stempel deutet die Ursache falsch** (App, Logik). Unbekannte gespeicherte Regel ergibt «neu berechnet» statt zurückgezogen, eine bloße Profiländerung «zurückgezogen». `src/domain/meaning.ts:116`, `:117`. Die passende Prüfung `src/domain/referenceSelection.ts:358` wird nirgends benutzt.
- **M10 Nächster Test ohne Alter** (Logik). Ohne Geburtsangabe gelten altersgebundene Referenzen als passend. `src/domain/nextTest.ts:193`, gegen VERTRAG b.
- **M13 Trainer zählt im Gruppenrang mit** (App). Zwei Athleten im Team, Anzeige «Rang 2 von 3». `src/features/diagnostics/MeaningPanel.tsx:88` filtert nur Archivierte.

**Klein**

- **M8** «Vier Sätze, alle aus deinen eigenen Daten gerechnet» (`meaning.hint`): Referenzsätze stammen nicht aus eigenen Daten, die Zahl der Sätze schwankt.
- **M12** Fotodatum fest deutsch in allen Sprachen, `src/features/diagnostics/ResultScreen.tsx:537` (Code).

## Zu entscheiden

- **N1 planFit** (`src/domain/library.ts:371`): Kraftdreikampf zeigt Kampfsportvorlagen als «Anderer Schwerpunkt» (App, erfüllt). Taekwondo, Karate, Ju-Jutsu, Pencak Silat und Fechten haben aber keinen Eintrag in `:331` und bekommen dieselbe Einstufung. Bei Taekwondo steht dadurch HYROX vor Kampfsport (App).
- **N2** Vorbereitung bei SWFT: «keine Vergleichsgruppe hinterlegt», ohne den Grund der Sperre (App).
- **N3** SJFT: Band «Regular» der Quelle erscheint als Stufe «Gut» (App). `src/domain/referenceSelection.ts:41` ordnet nach Rang; fachlich prüfen.
- CSV und Radar bei Bandregeln: schon offen in `docs/offen.md:17`. M1 geht darüber hinaus, weil dort eine andere Gruppe erscheint.

## Bewusst nicht abgenommen (P0)

- Messalter: Prüffall `tests/umbau-w3-vorbereitung.spec.ts:111` steht auf fixme; Bericht rechnet mit dem heutigen Alter, `src/features/report/ReportScreen.tsx:122`.
- Datenverlust, Speicherung und Abgleich.
- Protokollfragen, unter anderem SJFT, SWFT, `gi_grip_hang`, `css_speed`. Damit bleibt auch die fachliche Seite der zugehörigen Referenzen und Ergebnisse offen.

Prüfdateien außerhalb des Repos: `/tmp/abnahme/specs`, Bilder `/tmp/abnahme/bild`.
