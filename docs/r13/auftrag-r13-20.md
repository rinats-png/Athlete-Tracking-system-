# R13.20 – Adaptive Bewegungserkennung und systematische Optimierung anhand realer Bewegungsdaten

Stand: 20.12.2026. Erweitert den laufenden Auftrag (R12.19, R13). Alle
bestehenden Pakete laufen weiter; R13.20 läuft parallel.

**Ziel:** möglichst zuverlässige, personenunabhängige und auf handelsüblichen
Smartphones ausführbare Bewegungsanalyse.

## Inhalt (Kurzfassung des Betreiberauftrags)

1. **Vollständige Fehleranalyse MyDeadlift**, gepaart MediaPipe gegen RTMPose
   für alle 131 Entwicklungsvideos:
   - Vier Fälle: beide richtig, nur MediaPipe richtig, nur RTMPose richtig, beide falsch.
   - Je Fall: Ursachen, Personen, linke/rechte Seite, Sichtbarkeit je Gelenk,
     Perspektive, Geschwindigkeit, Ausgangsstellung.
   - Keine kausalen Aussagen allein aus aggregierten Quoten.
   - Die 27. Nullzählung klären.
2. **Adaptive Seitenauswahl** im Prüfstand. Varianten: fest (bisher),
   sichtbarere Seite, mittlere Gelenkqualität, zeitlich stabilisiert,
   gewichtete Kombination, gelenkweise mit anatomischer Plausibilität. Keine
   Scheinbewegung durch häufige Seitenwechsel. Vergleich an realen
   Entwicklungsdaten und unabhängigen synthetischen Fällen.
3. **Adaptive Grenzwerte und Körperproportionen** (u. a. Knie-Hüft-Verhältnis
   0,85). Zu vergleichen: fest, proportionsabhängig, kalibrierungsabhängig,
   phasenabhängig, Kombination unabhängiger Merkmale, wahrscheinlichkeitsbasiert.
   Nicht lockern, nur damit MyDeadlift besser abschneidet. Jede Verbesserung
   gegen Kniebeuge, Hip Hinge, RDL, Ausfallschritt und KB-Schwung prüfen.
4. **Unterdrückung von Fehlzählungen**:
   - Scheinzyklen beim Start, unvollständige Wiederholungen, doppelte Zählungen.
   - Kurze Aussetzer, verdeckte Gelenke, Posenwechsel.
   - Bewegung beim Einrichten der Kamera sowie vor und nach dem Satz.
   - Teil- und Federwiederholungen, Unterbrechungen.
   - Zeitliche und bewegungsabhängige Zustandsautomaten vergleichen.
   - Schnelle gültige Wiederholungen nicht pauschal ausschließen.
5. **Systematischer Modellvergleich**:
   - Modelle: MediaPipe Lite/Full/Heavy, RTMPose in mehreren Größen, MoveNet
     Lightning/Thunder, ViTPose, weitere.
   - Rechte je Modell: Lizenz von Code und Gewichten, Bedingungen der
     Trainingsdaten, kommerzielle Einsetzbarkeit.
   - Technik je Modell: Browser, ONNX Runtime Web, WASM, WebGPU, offline.
   - Messung je Modell: Größe, Speicher, Start- und Bildlaufzeit, Qualität je
     Gelenk, Wirkung auf die Zählung.
   - Ungeklärte Rechte: nicht in die App; nur zulässige Varianten ausführen.
6. **Hybride Architektur** A–F:
   - A: ein Modell.
   - B: ein schnelles Modell mit Nachprüfung bei Bedarf.
   - C: zwei Modelle parallel.
   - D: Wechsel bei schlechter Sichtbarkeit.
   - E: Wahl nach Geräteleistung.
   - F: nachträgliche genauere Satzauswertung.
   - Nutzen gegen Rechenleistung, Wärme und Akku stellen.
   - Kein paralleler Dauerbetrieb als Standard ohne Leistungsnachweis.
7. **Mehrfachwiederholungen**:
   - Vorrang haben die Ermüdungs-Kniebeugen und weitere echte Mehrfachsätze.
   - Negativbeispiele: 0 Wiederholungen, Abbruch, nur Vorbereitung,
     Fremdbewegung, wechselnde Zahlen, Pausen, Geschwindigkeiten.
   - Kennzahlen: exakte Sätze, MAE, Über- und Unterzählung, P/R/F1 je
     Ereignis, Zeitfehler Start/Ende/Umkehr.
   - Aufschlüsselung je Person, Übung und Perspektive; dazu der Anteil
     auswertbarer und der Anteil bewusst abgelehnter Aufnahmen.
8. **Personenunabhängig**:
   - Leave-One-Subject-Out über die fünf MyDeadlift-Entwicklungspersonen.
   - Alles Lernende, Grenzwerte und Kalibrierungen nur innerhalb der
     Trainingsaufteilung.
   - Die 60 Testvideos bleiben vollständig gesperrt; Vorfall §5b in
     `lizenzen.md` bei der Unabhängigkeitsbewertung berücksichtigen.
   - Keine weiteren manuellen Zugriffe.
9. **Entwicklungsziele** (keine Leistungsversprechen):
   - ≥ 97 % richtig gezählte Einzelwiederholungen.
   - ≥ 95 % exakte Mehrfachsätze unter geeigneten Bedingungen.
   - ≥ 90 % je ausreichend untersuchter Person.
   - < 1 % Fehlzählung bei Negativbeispielen.
   - Stabile Echtzeit auf dem Pixel 10 Pro XL, möglichst ≥ 20 ausgewertete
     Bilder je Sekunde.
   - Keine dauerhafte Speicherzunahme.
   - Statistische Aussagekraft jedes Ergebnisses bewerten. Keine Anpassung
     der Prüfdaten und keine Abschwächung von Tests.
10. **Technische Entscheidungen:**
    - Im Prüfstand eigenständig erlaubt: Grenzwerte, Regeln, Prüffiguren,
      zulässige Modelle, adaptive Verfahren, Kalibrierung, Leistung.
    - Übernahme in die App nur mit nachvollziehbarem Beleg.
    - Betreiber-, Lizenz- und Datenschutzentscheidungen bleiben unberührt.
11. **Dashboard** mit direktem Vergleich aller Verfahren: bestes Verfahren je
    Übung, Perspektive und Person; dazu Rechenaufwand, statistische Sicherheit,
    verbleibende Fehler und Verbesserung gegenüber R12. Diagramme, Matrizen,
    Tabellen.
12. **Arbeitsweise:**
    - Frei werdende Kapazität für R13.20; Rechenlast koordinieren.
    - Große Vergleichsläufe für den Lenovo P15 Gen 2 (WSL2) vorbereiten.
    - Alle Sperren bleiben; keine Betreiberentscheidung vorziehen.
    - Kein Deployment, kein Merge in main.

## Aufteilung

| Paket | Inhalt | Eigene Dateien |
|---|---|---|
| R13.20-K | Punkte 1, 2, 3, 4, 8: gepaarte Fehleranalyse, Varianten für Seitenauswahl, Grenzwerte und Fehlzählschutz, LOSO-Rahmen | `tools/motion-validation/varianten/`, `docs/r13/r13-20-erkennung.md` |
| R13.20-V | Punkt 7: Mehrfachsätze und Negativbeispiele als gemeinsamer Prüfsatz, Kennzahlen je Ereignis | `tools/motion-validation/mehrfach/`, `docs/r13/r13-20-mehrfach.md` |
| R13.20-H | Punkte 5, 6: Modellvergleich mit Rechteprüfung, hybride Architekturen, Lenovo-Läufe | `tools/motion-validation/modelle/`, `docs/r13/r13-20-modelle.md`, `scripts/r13/modelle-*.sh` |
| R13.20-D | Punkt 11: Dashboard-Vergleich aller Verfahren | `tools/motion-validation/dashboard/` (nach K/V/H) |

**Rechenlast:** Schwere Posenläufe nur nacheinander, über eine gemeinsame
Sperrdatei: `flock /home/user/kydon-daten/_rechenlauf.lock <befehl>`.
Erkennung je Video und Modell nur einmal, danach aus Zwischenspeichern neu
auswerten.

**Produktive Übernahme:** Änderungen in `src` erst nach Beleg in den
Abschnitten 3, 7 und 8; durch den Koordinator zusammengeführt.

## Ergänzung R13.21 (Betreiber, 20.12.): Prioritäten und Verteilung

Die neuen Anforderungen werden möglichst direkt in K, V, H und D eingearbeitet.
Begonnene Untersuchungen werden nicht neu gestartet; vorhandene Ergebnisse und
gespeicherte Gelenkkoordinaten werden wiederverwendet. Zusätzliche Agenten für
unabhängige Recherche, Umsetzung und Auswertung sind zulässig. Modellläufe
bleiben über die Rechensperre koordiniert, weil nur 4 Kerne zur Verfügung stehen.

| Prio | Anforderung | Paket |
|---|---|---|
| P0 | MoveNet Thunder und Lightning mit echten Bewegungsdaten vergleichen | H |
| P0 | Unabhängig klären, welchen Anteil die Konfidenzverarbeitung an RTMPose 106 → 120 hat | R13.21-C (neu, unabhängig von K) |
| P0 | Mehrfachwiederholungen, Negativbeispiele, personenunabhängige Validierung | V (Prüfsatz), K (LOSO) |
| P1 | MediaPipe bzw. MoveNet jeweils mit optischem Fluss kombinieren, gegen die Einzelverfahren | H (Hybride) |
| P1 | ViTPose+ Small und LiteHRNet: tatsächliche kommerzielle Nutzbarkeit, lokale Ausführung | R13.21-R (Recherche), Ausführung ggf. H |
| P1 | Austauschbare Modellarchitektur im Prüfstand, Smartphone-Benchmarks vorbereiten | H |
| P2 | Kommerzielle SDKs und weitere Alternativen recherchieren | R13.21-R |

## Ergänzung R13.22 (20.12., Betreiber): Freigaben und verbindliche Punkte

Freigegeben: Umsetzung des Teilwiederholungsschutzes im Produktcode samt Oberfläche, 8 Sprachen und Regressionstests. Behebung der Scheinwiederholungen durch Seitenwechsel. Bestehende Untersuchungen nicht unnötig wiederholen.

| Punkt | Inhalt | Paket |
|---|---|---|
| 1 | Teilwiederholungsschutz in den App-Code (Bezug der 50-%-Grenze dokumentieren; vollständig / unvollständig / bewusst verkürzt / nicht zuverlässig auswertbar; bewusst verkürzte Bewegungen wie Rack Pull, Pin Squat, Board Press, Lengthened Partial nicht pauschal fehlerhaft; individuelle Bewegungsumfänge nur prüfen, Ausgangsvariante nicht ändern; verworfene Wiederholung im Prüfmodus nachvollziehbar, in der Trainingsansicht manuell korrigierbar; Versionskennung des Verfahrens erhöhen) | R13.22-T |
| 2 | Höchste Priorität: Scheinwiederholungen durch Seitenwechsel/falsche Gelenkpunkte (Varianten im Prüfstand, beste ohne Regression übernehmen; keine pauschalen Wartezeiten/Mindestgeschwindigkeiten; gezielte Negativtests Stillstand 30/60 s, Seitenwechsel, Einrichten, Hantel aufnehmen/ablegen, Vorbeilaufende, Teilverdeckung, Positionswechsel, Verwackeln) | R13.22-S |
| 3 | Höchste Priorität: 10,6 % Fehlzählungen einzeln untersuchen, Ursachenmatrix, zweistufige Erkennung (Stufe 1 Vereinbarkeit mit gewählter Übung, Stufe 2 vollständige Wiederholung) gegen direkte Zählung; Ziele < 5 % / < 2 % / < 1 %; Bezugsgröße ausweisen, Fehlzählungen je Minute | R13.22-N |
| 4 | Modellvergleich: MoveNet Thunder/Lightning vollständig im Prüfstand, MediaPipe optimiert, RTMPose mit angepasster Konfidenz, MediaPipe/MoveNet + Fluss, Nachprüfung mit zweitem Modell; Schnittstelle für späteren Modellwechsel vorbereiten; Entscheidung über ein zweites Modell erst nach R13.20-H | R13.20-H |
| 5 | Statistik getrennt je Video, Person, Übung, Perspektive, Ereignis; Streuung, Intervalle, schlechteste Person, Median je Person, Anteil auswertbarer Aufnahmen; «zufällig richtige Gesamtzahl» ≠ erkannte Wiederholung (Scheinbewegung gezählt + echte verworfen = falsch) | alle Pakete, Dashboard |
| 6 | Testsperren bleiben; vor der Endauswertung Verfahren, Parameter, Metriken, Kriterien festschreiben und versionieren; gesperrte Gruppen nicht zum Optimieren; spätere Anpassungen als nachträgliche Entwicklung kennzeichnen | R13-Q, alle |
| 7 | Pixel 10 Pro XL: Prüfweg A über USB vollständig vorbereiten (Anleitung, automatische Protokollierung, gemeinsamer Export); keine öffentliche Bereitstellung, kein Tunnel | R13.22-P |
| 8 | Dashboard: korrekt erkannte Wiederholungen, zufällig richtige Summen, falsch positiv/negativ, Teilwiederholungen, Stillstands-Fehlzählungen, vor/nach Korrekturen, Person-/Modellunterschiede, Zielerreichung, Aussagekraft, kommerzieller Status | R13.22-D (nach T, S, N) |
| 9 | Danach Integrationsprüfung, unabhängige Abschlussprüfung, volle Suite; Abschlussbericht trennt: Produktcode / Prüfstand / synthetisch / reale Entwicklungsdaten / unabhängige Testdaten / echte Smartphones / wissenschaftlich validiert | R12.19f/g, R13-Q |

Grenzen unverändert: kein Merge in main, kein Deployment, keine kostenpflichtigen Dienste, keine Kontaktaufnahme mit Dritten, keine Betreiberentscheidungen vorziehen.

## Ergänzung R13.23 (20.12., Betreiber): bedingte Übernahme fuss2 und Ergebnisstufen

Freigegeben: `fuss2` (R13.22-N) in die Fachlogik **nach** der unabhängigen Endprüfung R13-Q, nur bei bestätigter Verbesserung und ohne relevante Regressionen. Bis dahin bleibt die Variante im Prüfstand. TensorFlow.js und ONNX Runtime Web sind als lokale Laufzeiten freigegeben (Auflagen: lokal, offline, keine unnötige Übertragung, Nachladen nur bei Bedarf, keine Vergrößerung des initialen Downloads, keine parallele Initialisierung mehrerer Modelle). MoveNet nur bei nachgewiesener Eignung und geklärter Lizenz. RTMPose und LiteHRNet bleiben bis zur Klärung ihrer Rechte ausgeschlossen.

**Vor der Übernahme verbindlich zu prüfen:** Identische Berechnung in Prüfstand und Produktcode, Zeitfenster, Bezugsgrößen, Behandlung fehlender Gelenkpunkte, Sichtbarkeit, Rumpflänge und Grenzwertlogik. Automatisierter Vergleich mit identischen Eingaben.

**Wahrheitstabelle der Regel:** Verworfen wird genau dann, wenn `abhebenP80 > 0,5` UND `knoechelWechsel > 0,6` gilt, und nur bei ausreichender Datengrundlage. Zu prüfen (Tests): beide unterschritten; nur der erste überschritten; nur der zweite überschritten; beide überschritten; Grenzwert exakt erreicht; ein Knöchel fehlt; beide fehlen; Sichtbarkeit unzureichend; wechselnde Körperseite.
**Befund zur Diff-Skizze §8:** Die dort gewählte Verknüpfung über zwei `atMost`-Bedingungen in einer Anforderung verwirft bei Überschreitung **eines** der beiden Werte (ODER). Das weicht von der verlangten UND-Regel ab und muss vor der Übernahme korrigiert werden.

**Bezeichnung:** Die Bezeichnung «Ein Fuß bleibt am Boden» wird ersetzt, etwa durch `excessiveFootLift` bzw. `incompatibleFootMovement`. Nutzertext sinngemäß: «Die Fußbewegung passt möglicherweise nicht zur ausgewählten Übung.» In allen 8 Sprachen; keine endgültige Aussage über eine fehlerhafte Ausführung, nur über eine Unsicherheit der Erkennung.

**Übungsspezifische Ausnahmen:** Vor Aktivierung prüfen: gehende und rückwärtige Ausfallschritte, seitliche Ausfallschritte, Bulgarian Split Squat, einbeiniges Kreuzheben, einbeinige Kniebeuge, bewusster Fußwechsel, angepasste Ausführungen. Die Regel gilt nur für Übungen, für die sie fachlich geeignet und technisch geprüft ist; keine Aktivierung für eine ganze Bewegungsfamilie.

**Ergebnisstufen (Oberfläche):** A zuverlässig erkannt (automatisch zählen); B unsicher erkannt (als Vorschlag vormerken, nach dem Satz bestätigen lassen); C nicht zuverlässig auswertbar (keine automatische Übernahme, verständlicher Hinweis, manuelle Eingabe). Beispiel: «8 Wiederholungen erkannt. 2 weitere möglicherweise ausgeführt.» Während des Satzes keine Dialoge. Keine Prozentangaben zur Sicherheit, solange sie nicht an unabhängigen Daten kalibriert sind.

**Seitausfallschritt:** Die verbleibenden 64 Fehlzählungen mit Vorrang untersuchen (Gelenkpunkte beider Seiten, Frontal- und Schrägansicht, Hüftverschiebung, Standbreite, Knieasymmetrie, Schwerpunkt, Knierichtung, Fußposition relativ zur Hüfte). Ergebnis je Perspektive: zuverlässig verfügbar oder nicht. Künstlich ergänzte Körperseiten gelten nicht als unabhängige Messdaten. Sonst Status «unsicher» oder Anforderung einer geeigneteren Perspektive.

**Satzkontext:** Phasen unterscheiden (Vorbereitung, Einnahme der Ausgangsstellung, aktiver Satz, Pause, Satzende, Ablegen des Geräts, Verlassen der Kameraposition). Einzelbewegung beim Aufheben oder Ablegen zählt nicht automatisch als Wiederholung. Keine starren Wartezeiten, die schnelle Bewegungen oder direkt beginnende Sätze verhindern.

**Reale Daten:** Priorität Multi-View-Datensatz A, dann F-Kinect, soweit Lizenz und Datenschutz es erlauben. Marker-, Tiefen- und RGB-Daten getrennt ausweisen. Die Verbesserung 10,6 → 3,9 % ist im Dashboard ausdrücklich als Ergebnis auf Entwicklungsdaten mit Markerpunkten zu kennzeichnen, nicht als allgemeine Fehlerquote der Smartphone-Kamera.

**Pixel-Benchmark:** Erfassen: Analysebilder pro Sekunde, Kamerabildrate getrennt, Ende-zu-Ende-Latenz (P50/P95/P99), Speicher, Modellwechsel, Akku, Wärme (soweit messbar), Leistungseinbruch nach 5/15/30 Minuten, Netzverlust, App-Wechsel. Nicht Verfügbares als nicht verfügbar kennzeichnen.

**Dashboard-Zusatz:** bestätigte, unsichere, verworfene und manuell korrigierte Wiederholungen; Anteil automatischer Entscheidungen; Anteil nötiger Bestätigungen; Fehlerquote vor und nach Bestätigung; Fehlzählungen je Minute; Herkunft und Aussagekraft der Referenzdaten. Eine Verbesserung durch häufigeres Ablehnen gilt nicht als uneingeschränkte Verbesserung.

Testsperren bleiben. Kein Merge in main, kein Deployment, keine kostenpflichtigen Dienste.
