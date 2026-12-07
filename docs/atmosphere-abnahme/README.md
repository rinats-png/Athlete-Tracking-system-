# KYDON ATMOSPHERE · Abnahme zur unabhängigen Prüfung

**Ausgangsstand der Abnahme:** `9bc198d431d158727341a9be8fe00dde968bff45` im Branch `design/kydon-atmosphere`. Die Soll-Ist-Matrix weist Ausgangsbelege und die Weiterentwicklung ab `80781b6` aus. Den aktuellen Stand belegen die [Arbeitsliste R01–R38](offene-arbeit.md) und die neuen Abschnitte der [Prüfprotokolle](pruefprotokolle.md).

## Bericht und Prüfunterlagen

| Dokument | Inhalt |
| --- | --- |
| [Integrations- und Abnahmebericht](../kydon-atmosphere-integration.md) | Ausgangsbasis, implementierte Teile und Freigabegrenzen A0–A10 |
| [Soll-Ist gegen den Masterauftrag](soll-ist.md) | Detaillierte Anforderungen, sechs Status und 14 Abnahmeszenarien |
| [Mobbin-Abgleich](mobbin-abgleich.md) | Screen-IDs, 40 Motion-Ereignisse und 18 Handoff-Abnahmeszenarien |
| [Offene Arbeitspakete](offene-arbeit.md) | 38 abnahmefähige Restpunkte mit Aufwandsspannen und Abhängigkeiten |
| [Funktionserhalt und Rollen](funktionserhalt.md) | Tatsächliche Änderungen, Routenparität und der noch ausstehende Berechtigungsnachweis |
| [Prüfprotokolle](pruefprotokolle.md) | Versionierte Buildbelege, ursprüngliche Prüfläufe, unabhängiger Wiederlauf und Grenzen |
| [Unabhängige Regression R33](r33-regression.md) | Vorher-Vergleich, reproduzierte Testfehler und gezielt nachgeprüfte Korrekturen |
| [Medienbericht](../kydon-atmosphere-medien.md) · [Medienregister](../atmosphere-medien.csv) | Herkunft, Verwendungszweck und ausstehende Freigaben |
| [Lehrmedien-Pilot](medienpilot.md) · [Testprotokoll-Review](protokollreview.md) | Motive für Aufnahme, Rechte und Fachprüfung. Abgeleitetes Inventar für alle 160 Tests. |
| [Sync-Vertrag und Prüfsetup](sync-vertrag.md) | Bestehender Abgleich, Verträglichkeit und Voraussetzungen für die Freigabe neuer Daten |
| [Download- und Kaltstartmessung](downloadgroesse.md) | Archivgröße, gerenderter Erstaufruf und separat quantifizierter Offline-Cache |

## Kernaussagen der ursprünglichen Abnahme

- **Mehrgeräte-Sync:** Routinen, Blockhistorie, Benchmarks, Wettkampfprofile und Trainingskontext bleiben im lokalen Modell 49. Die Übertragung an den Server lässt diese Felder aus und bleibt bei Version 48. Ein lokaler JSON-Export enthält sie.
- **Intelligence:** Belegte Vergleichbarkeit, Zielhinweise, automatische Gegenläufigkeitsregel und ein begrenzter Modellvertrag sind vorhanden. Eine automatische individuelle Übungs-/Dosisauswahl und adaptive Planung sind nur teilweise vorhanden oder freigabepflichtig.
- **Import und Wettkampf:** Text und ein eng begrenzter direkter PDF-Textpfad sind nutzbar. Foto/Scan nutzen manuelle Erfassung. Persönliche Benchmark-Vergleiche, HYROX-Zwischenzeiten und manuelle Retests sind vorhanden. OCR und eine validierte Wettkampfprognose fehlen.
- **Erhalt und Motion:** Keine der 95 bisherigen Routerzuordnungen entfiel. Der Nachweis der Routenöffnung ersetzt keine Vollprüfung je Rolle, Berechtigung und Aktion. Der Timer arbeitet aus realen Zeitstempeln. Vollständige Motion-, Hardware- und Nutzerabnahme bleiben offen.

## Umfang der GitHub-Sicherung

Der Arbeitsbaum war vor dem ersten Push für verfolgte und unbekannte Dateien sauber. Lokale ignorierte Abhängigkeiten, generierte MediaPipe-Dateien und Prüfergebnisordner blieben separat. Geprüft wurden der Delta-Bestand seit `d951eec`, darunter 404 lokale Blob-Versionen an 297 Pfaden, sowie die zusätzliche Dokumentation. Die Binärdateien im ersten Delta sind App-Icons und redaktionelle Motive. Die E-Mail-Muster in Quelldateien waren synthetische Domänen, bestehende Funktionsadressen oder Lizenzattribution. Bestehende Git-Autor-/Committer-Metadaten gehören zum exakt gesicherten Commit. Es wurden keine Nutzerexporte, zugangsdatenhaltigen Dateien oder Build- und Downloadarchive in den Ref aufgenommen. Die Prüfung umfasst Quelltext und typische Geheimnismuster sowie eine Sichtung der Dateitypen und der Zusatznachweise.

Der erste Push und seine Remote-Rückprüfung bestätigten exakt `9bc198d431d158727341a9be8fe00dde968bff45`. Die Dokumentation wird als nachfolgender Commit auf demselben Branch hinterlegt. `main` und der dokumentierte Produktbranch zeigen auf die bisherigen Commits. Die GitHub-Workflowdatei enthält für Branch-Pushes einen Sicherheits-/Testjob. Ich habe kein Hosting- oder Datenbankdeployment ausgeführt. Separate Branch-Preview-Einstellungen des Hostinganbieters wurden nicht geprüft.
