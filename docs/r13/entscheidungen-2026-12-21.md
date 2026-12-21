# Betreiberentscheidungen vom 21.12.2026

Verbindlich für alle folgenden Pakete. Die Entscheidungen gelten zusätzlich zu den Regeln in
`CLAUDE.md` und `docs/r13/auftrag-r13-20.md`.

## 1. Personenlisten und Datensatzaufteilung
- Die eigenständige Rekonstruktion der Personenlisten und Aufteilungen für A, F, M, N und P ist freigegeben.
- Quellen: Repo-Dokumentation, offizielle Datensatzbeschreibungen, Veröffentlichungen der Autoren,
  Metadatendateien, bestehende Manifeste, zulässige Dateinamen und Verzeichnisstrukturen.
- Die Freigabe zur Metadatenuntersuchung ist **keine** Freigabe zum Öffnen gesperrter Video-, Bild-,
  Winkel- oder Bewegungsdaten.
- Keine Person anhand ihres Aussehens identifizieren.
- Jede Aufteilung mit Herkunftsnachweis. Kategorien mindestens: Entwicklung, Kalibrierung,
  unangetasteter Endtest, bereits ausgewerteter historischer Test, vorzeitig ausgewertete Testgruppe,
  unklarer Zugriffsstatus, unbekannt oder gesperrt.
- Bereits ausgewertete Testgruppen von N und P gesondert kennzeichnen.
- Nicht eindeutig zuordenbare Daten bleiben gesperrt.

## 2. Parameterabschluss
- Die technische Vorbereitung ist freigegeben.
- Der endgültige Abschluss erst, wenn: Zählabweichungen untersucht; zulässige Modellvergleiche
  durchgeführt oder Hindernisse dokumentiert; Vergleichsvarianten definiert; Übereinstimmung von App,
  Prüfmodus und Prüfstand nachgewiesen; Metriken festgeschrieben; Aufteilungen geprüft; Herkunft und
  Unabhängigkeit der Testgruppen geklärt.
- Möglichst getrennt je Verfahren und Fragestellung.
- Keine nachträgliche Optimierung mit denselben Endtestdaten. Keine Öffnung gesperrter Testgruppen
  zur Fehlersuche oder für einen Bericht.

## 3. Teilwiederholungsschutz
- Die Medianlösung 1.3.0 bleibt vorläufig die Ausgangsbasis.
- Zusätzlich eine hybride individuelle Referenz entwickeln und vergleichen. Varianten:
  A Satzmedian verlässlich gezählter Wiederholungen; B individuelle Referenz aus der Kalibrierung;
  C Kombination B und A; D übungsspezifische Referenz mit individueller Anpassung; E robuste Referenz
  aus mehreren vorherigen vergleichbaren Sätzen.
- Eine statische Körperkalibrierung ist nicht gleich einer ausgeführten Referenzwiederholung.
- Anforderungen: freiwillig, nicht Pflicht für Trainingsbeginn; getrennt nach Übung und Perspektive;
  Ausführung und Variante berücksichtigen; keine Vermischung von Bewegungsvarianten; Schutz gegen
  fehlerhafte erste Wiederholungen; Schutz gegen schrittweise Verfälschung; keine automatische
  Bewertung jeder kleineren Bewegungsweite als Ermüdung; Zurücksetzen der persönlichen Referenz;
  lokale Speicherung ohne Videoaufbewahrung; Rückfall auf 1.3.0.
- Eine neue produktive Variante nur bei belegtem Vorteil gegenüber 1.3.0.

## 4. ViTPose+ und Modellrechte
- Die bisher als unzulässig eingestufte ViTPose+-Variante bleibt ausgeschlossen.
- Alternative Gewichte mit eindeutig geeigneten Nutzungsbedingungen dürfen geprüft werden.
- Keine Umgehung bestehender Lizenzbeschränkungen.
- Bereits heruntergeladene Modelle mit ungeklärten Rechten: vollständig inventarisieren, Herkunft und
  Prüfsummen dokumentieren, von produktiven Builds ausschließen, automatische Nachladevorgänge
  verhindern, keine weitere Ausführung ohne Berechtigung, unnötige Kopien entfernen, soweit keine
  Nachvollziehbarkeit nötig ist.

## 5. Commit-Trailer
- Ab sofort ohne Modellnamen: `Co-Authored-By: Claude <noreply@anthropic.com>` und die Session-Zeile.
- Bestehende Git-Historie wird nicht umgeschrieben.
- Die technische Nachvollziehbarkeit verwendeter Modelle bleibt in Benchmark-Doku und Ergebnisprotokollen erhalten.

## 6. Pseudonyme
- Entbehrliche personenbezogene Pseudonyme aus gemeinsam sichtbaren Dokumenten entfernen,
  insbesondere `docs/r13/datensaetze.json`. Ersatz: neutrale projektspezifische Kennungen.
- Zuordnung neutral → ursprünglich nur lokal außerhalb des Repos.
- Reproduzierbarkeit der Aufteilungen bleibt vollständig erhalten.
- Keine Namen, E-Mail-Adressen oder unnötigen Identifikationsmerkmale in neue Commits.
- Berichte, Dashboards, Testprotokolle und Beispieldateien ebenfalls prüfen.
- Keine eigenständige Umschreibung der Git-Historie.

## 7. H-Modellvergleich vollständig abschließen
- Höchste Priorität: vollständige Läufe über alle 131 zulässigen MyDeadlift-Entwicklungsvideos für
  MediaPipe Lite, Full, Heavy (soweit verfügbar und zulässig), MoveNet Thunder und Lightning.
- Vorhandene korrekte Läufe wiederverwenden, wenn Modellversion, Vorverarbeitung und Zählalgorithmus
  vergleichbar sind.
- Weitere Modelle nur mit geklärter Nutzungsberechtigung.
- Zusätzlich: MediaPipe und MoveNet mit optischem Fluss; bedarfsweise Nachprüfung unsicherer
  Bewegungen; verschiedene Konfidenzverarbeitungen; verschiedene Modellkombinationen. Wirkung auf
  echte Mehrfachsätze und Negativbeispiele, soweit geeignete Daten vorhanden.
- Rechenintensive Aufgaben koordiniert ausführen. Lange Laufzeiten sind kein Grund, vollständige
  Läufe nicht zu starten. Wenn ein Lauf die Umgebung nachweislich überschreitet: reproduzierbare,
  wiederaufnehmbare Aufgabe für den Lenovo vorbereiten.

## 8. Ungeklärte Zählabweichungen
- Untersuchen: MoveNet Thunder 21 statt 22; MoveNet Lightning 20 statt 21; Verlust bei
  `ec553c872134`; bisherige Abweichung 117 gegenüber 123; Unterschiede der Algorithmusversionen.
- Je Fall Gegenüberstellung: neutrale Kennung, alte und neue Modellversion, Vorverarbeitung,
  Gelenkpunkte, Konfidenz, Körperseite, Bewegungsbeginn, Umkehrpunkt, Bewegungsende,
  Ablehnungsgrund, Algorithmusversion, tatsächliche Ursache.
- Prüfen, ob Teilwiederholungslogik, Zyklus-Ruhe, Bildzeitstempel oder Skelettadapter die Ursache sind.
- Keine Erwartungswerte an neue Ergebnisse anpassen.

## 9. Smartphone-Vorbereitung
- Vorhanden: `docs/r13/pixel-pruefung.md`, `scripts/pixel/pixel-messung.sh`. Vollständig prüfen.
- Simulation ohne echtes Smartphone ausführen.
- Ziel: gemeinsames Startskript für Lenovo ThinkPad P15 Gen 2 unter WSL2 mit Pixel 10 Pro XL:
  Abhängigkeiten, USB-Prüfung, lokaler Vorschau-Build, Kamera-Prüfmodus, Modellvergleich,
  Leistungsbenchmark, Ergebnisexport, automatische Zusammenfassung. Keine externe Bereitstellung.

## 10. Testsperren und vorherige H-Läufe
- Anhand von Protokollen, Manifesten, Prüfsummen und Metadaten untersuchen, ob die Läufe von
  MediaPipe Heavy und RTMPose-s ausschließlich Entwicklungsdaten verwendeten.
- Nicht zweifelsfrei nachweisbar: „Zugriffsstatus nicht vollständig nachweisbar“ kennzeichnen.
- Keine unbelegte Behauptung, gesperrte Daten seien verwendet worden, und keine unbelegte Behauptung,
  die Sperren seien eingehalten worden.
- Prüfen, ob die betroffenen Testgruppen weiterhin unabhängige Referenz sind.

## 11. Testsuite und Integration
- Vollständige reguläre Software-Testsuite, getrennt von der wissenschaftlichen Endvalidierung.
- Trennen: Lint, Typprüfung, Sprachprüfung, Unit-Tests, Integrationstests, Playwright, Offline-Tests,
  Kamera- und Bewegungsregressionen, synthetische Prüfungen, Entwicklungsdatenprüfungen,
  unabhängige Endvalidierung, echte Gerätemessungen.
- Fehlende wissenschaftliche Testgruppen dürfen gewöhnliche Softwaretests nicht blockieren.
- Kein Überspringen oder Abschwächen bestehender Prüffälle.

## 12. Konsolidierter Abschluss
- R12.19g, R13-Q und offene Integrationsarbeiten entsprechend den verfügbaren Daten.
- Statusdateien aktualisieren.
- Konsolidierter Bericht: Produktcode, Prüfstand, vollständige Modellvergleiche, Ergebnisse je Übung,
  nachweislich verbesserte Funktionen, fehlende wissenschaftliche Nachweise, Testsuite-Ergebnisse,
  verbleibende Smartphone-Prüfungen, Aufgaben für den Lenovo, tatsächlich noch nötige Betreiberentscheidungen.
- Screenshots aller Kamera- und Bewegungsansichten (Unsicherheitsstufe, Kalibrierung, Satzabschluss,
  Dashboard).

## Grenzen (unverändert)
- Kein Merge in main. Kein Deployment. Keine kostenpflichtigen Dienste. Keine Kontaktaufnahme mit Dritten.
- Gesperrte Testgruppen werden nicht geöffnet, außer ausdrücklich für einen freigegebenen Endtest.
- Schwere Posenläufe nur unter `flock /home/user/kydon-daten/_rechenlauf.lock`.
