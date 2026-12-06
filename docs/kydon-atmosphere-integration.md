# KYDON ATMOSPHERE · Entwicklungsfassung

## Grundlage

Der Repository-Default und der offene Entwurfs-PR standen bei `d951eec`, `main` bei `fcb5f5c`. Der angegebene Vorbereitungscommit `236cb75add68cc38599fd1f9cd825fe26da3b08a` enthielt gegenüber dem Produktcommit Auftragsdokumente und Designwerte. Als Arbeitsbasis dient `a8cbe2a`, die zuletzt geprüfte TERRA-Integration auf demselben Produktstand. Der Vorbereitungsschritt ist im neuen Branch als `8e5ce6a` enthalten. Die Diff-Grundlage ist damit eindeutig. Die drei Ausgangs- und Referenzzweige wurden nicht als Entwicklungsarbeitsbaum verwendet.

## Umsetzung und Befund je Arbeitspaket

| Paket | Integrierter Stand | Noch offen oder externe Abnahme |
| --- | --- | --- |
| A0 · Bestand | 43 vorhandene Featureordner und 95 Routerzuordnungen inventarisiert. Vier neue Pfade ergänzen den Bestand. Die Referenzbilder stammen aus der TERRA-Entwicklungsfassung. | Ein Routenaufruf dokumentiert Erreichbarkeit und Rollenreaktion. Er ist keine Abnahme jedes Unterzustands. |
| A1 · Produktbasis | Sportziel, Tests und Trainingskontext greifen zusammen. Ausstattung ist dort geteilt, wo dieselben Geräte eindeutig zugeordnet werden können. Planempfehlungen verwerfen bestätigte Geräte-, Termin-, Wochentags- und Zeitkonflikte. Nicht prüfbare harte Anforderungen werden ausgewiesen. Messvergleiche und Wiederholungsqualität verwenden die gemeinsame Fachlogik. | Materialisierte Bibliothekspläne können manuell angepasst werden. Eine automatische Umplanung auf freie Tage erfordert eine belegte Regel. |
| A2 · Design | Rauchgrau und Schiefer, Bernstein und lokale Typografie. Eine Farbrolle je Bedeutung, Hell/Dunkel, untere Navigation und Desktop-Leiste. CTAs, Eingabefelder, Dialoge, Analyseflächen und Overlays nutzen dieselben Tokens. Vier realistische redaktionelle Motive. | Technische Fotofreigaben je Test und Übung, mehrere noch fehlende Sportmotive sowie physische Accessibility-Prüfung. |
| A3 · Einstieg und Tests | Sport vor Ziel, sinnvoller Profilblock, Erhalt gespeicherter Zwischenschritte. Ergebnisdatum für alte manuelle Werte, ein begründeter Test als Einstieg, gefilterte nächste Testaktion mit direktem Protokoll. Alle 160 Tests zeigen ihren individuellen vorhandenen Ablauf. 88 besitzen eine eigene Ablaufvorschrift, 72 einen gekennzeichneten allgemeinen Rahmen mit dem vorhandenen spezifischen Aufbau. | Unabhängige fachliche Prüfung der 72 allgemeinen Rahmen, reales Verständnis der Erläuterungen beim Einstieg. |
| A4 · Training | Routinen mit Kraft-, gruppierten und zeit- oder laufbasierten Blöcken im vorhandenen Player, genau eine Logbuch-/Tagebuchbuchung. Deadline, Pause, Cap, Fortsetzen und erfasste Blockhistorie. EMOM-Intervalle speichern Einzelaufgabe und manuelle Markierung. Die Abschlusswertung wird bewusst gesetzt. Bibliotheksübernahme kopiert alle Wochen, der Block erlaubt die Auswahl und Bearbeitung künftiger Wochen. Ersatz des aktiven Blocks ist atomar. | Spezialparameter für Rad, Rudern und Schwimmen sowie reale Audio-, Hintergrund- und Gerätekontrollen. Die Dateivorlage beschreibt die Belastung, echte Durchführungswerte bleiben getrennt. |
| A5 · Import und Benchmarks | Überprüfbarer Text- und lokaler PDF-Entwurf, Foto-/Screenshot-Vorschau mit manueller Übertragung, explizite Übungszuordnung im bestehenden Builder. Persönliche Benchmark-Protokollversion, Verlauf, vergleichbare Retests und PR. | OCR, komplexe PDF-Dateien und gescannte Dokumente nutzen den manuellen Weg. Kein fremder Benchmark-Katalog. |
| A6 · Wettkampf und Entwicklung | Allgemeines Wettkampfprofil mit Sportanforderungen, HYROX-Zwischenzeiten und nachvollziehbarem Quellenstatus, manuelle Baseline und verknüpfbare Entwicklungsblöcke/Retests. | Eine produktive Zielzeitprognose braucht geeignete Daten, eine nachvollziehbare fachliche Regel und Freigabe. Unvollständige Zeiten bleiben sichtbar. |
| A7 · Leistung und Intelligence | Gemeinsames Vergleichsurteil, Zielverläufe und gegenläufige Tendenzen in den vorhandenen Ansichten, Bewegungsmuster nach tatsächlich erfassten Sätzen sowie Planumfang. Optionaler Modellvertrag übernimmt nur erlaubte Faktenreihenfolge. Offline kann der Coach dieselben geprüften Kernaussagen bilden. | Freiform-Interpretation von Zielen, automatisierte Modellaufrufe und sportwissenschaftlich neue Trainingsregeln benötigen eigene Freigaben. |
| A8 · Video und Sensoren | Bestehende Kamera-/Videosensorpfade, lokale Prüfung, Decoderfehler und Abbruch, klare Herkunft der Bildraten, seekbare Wiederholungszeitpunkte. Fuel übernimmt die geplante Dauer und bleibt korrigierbar. | Physische Video-, Sensor- und HRV-Abnahme. Kein neuer Anbieter und keine validierende Coaching-Aussage aus einem ungeprüften Indikator. |
| A9 · Trainer und weitere Ansichten | Bestehende Rechts-, Admin-, Profil-, Konto-, Reporting- und Trainerpfade im neuen Theme. Testtage, Kiosk und Gruppenprotokoll binden Teilnehmer an die konkrete Station oder Testtag-ID. Fehlgeschlagene Speicherungen werden nicht als Erfolg quittiert. | Reale Zugriffe, tatsächliche Trainerzuweisung, Annahme/Widerruf und RLS unter echten Konten gehören zur externen Abnahme. |
| A10 · Abnahme | Reale Chromium-/WebKit-Aufnahmen, Routenmatrix, Funktions- und Offlinefälle sowie acht statisch geprüfte Sprachen. Die Prüfläufe stehen mit Browser- und Buildbezug im Begleitpaket. | Der Nutzertest mit fünf Personen, echte mobile Geräte und produktive Zwei-Geräte-Synchronisierung wurden nicht ausgeführt. |

## Schutz der Daten und Freigaben

Schema 49 ergänzt den lokalen Athletenbestand. Das vorhandene Synchronisierungsformat 48 bleibt auf der Schnittstelle maßgeblich. Routinen, neue Historie, Benchmarks, Wettkampf- und Trainingskontext bleiben im lokalen JSON-Export nachvollziehbar. Die Oberfläche kennzeichnet die Gerätebindung. Bestehende Daten, Freigaben und Preisrollen behalten ihre bisherigen Wege. Für die neu hinzugekommenen Felder wurde kein Server-Schema ausgerollt.

Eine manuelle Prognoseeingabe ist ein Ziel und wird als solches angezeigt. Zwischenzeiten aus der Simulation behalten ihre Herkunft. Ein Modellvorschlag löst weder Schreibzugriff noch eine Planänderung aus. [Intelligence-Entscheidungen](kydon-atmosphere-intelligence.md)

## Nachweise

- [Bestandsaufnahme, Prüfbauten und Routenbelege](atmosphere-verification.md)
- [Bildherkunft und Freigabestand](kydon-atmosphere-medien.md)
- [Katalogweises Medienregister](atmosphere-medien.csv)

Der ausgelieferte Prüfbericht und die Vorher-nachher-Galerie befinden sich zusätzlich im Abnahmepaket. Synthetische Daten und Ergebnisse sind an den jeweiligen Prüfbuild gebunden. Das Git-Bundle enthält den integrierten Entwicklungszweig, der PWA-Build wurde lokal erzeugt. Eine Produktionsauslieferung, ein Merge und Veröffentlichungen in App-Stores fanden nicht statt.

## Unabhängige Prüfung und GitHub-Sicherung

Die Sicherung des App-Commits `9bc198d` ist durch deklarierten Branchref, historische Nachweise und einen erneuten fokussierten Paketbuild-Lauf dokumentiert. Der anschließende Dokumentationsstand enthält die sechs Soll-Ist-Kategorien und konkrete Aufwände je Restpaket. [Abnahme zur unabhängigen Prüfung](atmosphere-abnahme/README.md)
