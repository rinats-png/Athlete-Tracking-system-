# R13 Nachtrag – Visuelle Videoauswertung, KI-gestützte Annotation, unabhängige Mehrfachprüfung

Auftrag des Betreibers vom 20.12.2026 (inhaltlich vollständig, in der Form gekürzt). Ergänzt R12.19 und R13.
Ziel: reale Videos weitgehend automatisch auswerten, ohne dass ein Mensch jedes Video ansieht.

1. **Visuelle Videoauswertung:** prüfen video-context/video-tools-mcp, keigoly/video-frame-analyzer, LaloHao/video-context,
   theontho/exercise-video-annotator; sonst selbst über FFmpeg/OpenCV/Python/TS: Video öffnen, Metadaten, echte
   Bildzeitpunkte, Einzelbilder, zeitlich sortierte Kontaktbögen, Abschnitte, Phasen vergrößern, Zeitangaben,
   Körperpunkte und Winkel einzeichnen, Referenz vs. KYDON, fehlerhafte Bilder zusammenstellen. Eigene visuelle
   Fähigkeiten nur, soweit die Übermittlung zulässig und autorisiert ist; nicht freigegebene personenbezogene
   Aufnahmen nur lokal. Keine kostenpflichtigen APIs.
2. **Adaptive Extraktion:** A Übersicht (gleichmäßig, Abschnitte, Start/Ende, Qualität) – B Bewegungsanalyse (dichter,
   Umkehrpunkte, Extremwinkel, Phasen, Teilwiederholungen, Verdächtiges) – C Detail (volle Bildrate, echte Zeitpunkte,
   nichts erfinden, keine Zwischenbilder als Referenz) – D visuelle Gegenprüfung (Kontaktbögen mit Bildnummer und
   Zeit, Roh und Skelett getrennt). Szenenwechselerkennung allein genügt nicht.
3. **Alternative Posenerkennung** (Tau-J/rtmlib: RTMPose, ViTPose, ONNX Runtime, OpenVINO, CPU, kleine Modelle) als
   getrennter Vergleichsweg: Punkte, Sichtbarkeit, Winkel, Umfang, Phasen, Wiederholungen, Geschwindigkeit,
   Trackingverlust, Seitentausch, schräge Kamera; nachvollziehbare Punktzuordnung. Übereinstimmung zweier Modelle ist
   keine biomechanische Referenz.
4. **Neuronale Wiederholungserkennung** (devstar9981/pose-rep-counter, hohe Priorität): Architektur, Merkmale,
   Vorverarbeitung, Normalisierung, Training, Größe, Quantisierung, Browser, CPU, Phasen, Trainingsdaten, Code- und
   Gewichtslizenzen; bei unklaren Gewichten eigenes Training der Architektur mit zulässigen Daten prüfen. Vergleich
   A Regelzähler – B räumlich – C neuronal – D DTW – E adaptive Kombination auf identischen Entwicklungs- und
   Testdaten; nur belegte Verbesserungen in die App.
5. **Optische Bewegungsverfolgung** (google-deepmind/tapnet, OpenCV): optischer Fluss, Lucas-Kanade, Farnebäck,
   Merkmalspunkte, Bahnen, Richtungswechsel, Maxima, Periodizität, Autokorrelation, Frequenz – Wiederholungen ohne
   vollständiges Skelett; Plausibilitätskontrolle bei Verdeckung, schlechten Punkten, Hantel, Sprung, Liegestütz,
   Kniebeuge, Klimmzug, schnellen Bewegungen; Rechenlast begrenzen.
6. **Automatische Annotation:** Originalannotationen zuerst; sonst Kombination unabhängiger Verfahren: Übung, Beginn,
   Ende, vollständige und Teilwiederholungen, Umkehrpunkte, konzentrisch/exzentrisch, Pausen, Vorbereitung,
   Trackingverlust, Abbruch, ungeeignete Perspektive, unsichere Abschnitte – mit Zeit und Konfidenz. Herkunft je
   Annotation: Original | professionelles Messsystem | menschlich geprüft | automatisch Einzelmodell | automatisch
   Mehrmodell | visuell durch KI geprüft | synthetisch. Automatische Annotationen nie als menschlich oder professionell ausgeben.
7. **Blinde visuelle Gegenprüfung:** zeitlich sortierte Originalbilder mit Zeit, ohne KYDON-Ergebnis, erwartete Zahl,
   andere Vorhersagen, vermutetes Problem oder verräterische Dateinamen; Einschätzung erst speichern, dann vergleichen;
   bei Widerspruch nachextrahieren; möglichst getrennte Agentenkontexte.
8. **Mehrmodell-Vergleich und Konfidenz:** gezielt die Bewegung untersuchen, in der ein Verfahren abweicht; gemeinsame
   Abhängigkeiten berücksichtigen (zwei Zähler auf denselben MediaPipe-Punkten sind nicht unabhängig); Konfidenz aus
   Übereinstimmung, Qualität, Sichtbarkeit, Zeit, Perspektive, Vollständigkeit, Referenz, gemeinsamen Fehlerquellen;
   an echten Referenzen kalibrieren; keine erfundenen Wahrscheinlichkeiten.
9. **Fehleranalyse:** Video → Zeitraum → Bilder davor/während/danach → Punkte und Winkel → Zustände des produktiven
   Zählers → Ursache → Korrektur → Regressionstest → neu auswerten → andere Übungen prüfen; Ursachen automatisch
   gruppieren; allgemeine Verbesserungen statt Sonderfälle.
10. **Kontingent:** überwiegend lokal und algorithmisch; visuelle KI nur für Problemfälle, Unklares, Widersprüche,
    Stichproben, neue Merkmale, systematische Fehlzählungen. Pilotserie; messen: Zeit, Speicher, CPU, Bilderzahl,
    Modellaufrufe, Token soweit verfügbar, Qualitätsgewinn; dann skalieren.
11. **Erster Praxistest MyDeadlift:** Stichprobe aus den 131 Entwicklungsvideos, dann alle: Originalreferenz, KYDON,
    alternative Posen, neuronal, optisch, visuelle KI bei ausgewählten Fällen. Bericht: exakt, übersehen, doppelt,
    unsicher, Abweichungen, Ursachen, Korrekturen. 60 Testvideos gesperrt.
12. **Erweiterung** auf alle geeigneten R13-Datensätze (Kniebeuge, Liegestütz, Curls, Schulterdrücken, Rudern,
    Kreuzheben, Ausfallschritt, Hampelmann, Lauf, Sprung, Hantel …); automatische reale Matrix; Bewegungserkennung und
    Übungsklassifikation getrennt prüfen.
13. **Ziel:** eindeutige Fälle vollautomatisch; Widersprüche erst mit weiteren Verfahren; verbleibende Fälle in eine
    priorisierte Liste für spätere menschliche Sichtprüfung mit Ausschnitten und konkreter Frage.
14. Sofort beginnen; Verfahren tatsächlich an realen Daten prüfen. Keine kostenpflichtigen Dienste, keine
    unautorisierten Videoübertragungen, keine produktiven Serverzugriffe, kein Merge in main, kein Deployment.

## Umsetzung der Zulässigkeit (Koordination)
- Visuelle KI-Prüfung nur an Bildern aus Datensätzen, deren Lizenz die Weitergabe erlaubt (CC BY 4.0, PDDL) und deren
  Teilnehmende der Veröffentlichung zugestimmt haben (laut Datensatzbeschreibung); Bilder werden in der laufenden
  Sitzung gelesen, an keinen weiteren Dienst übertragen. Eigene oder nicht freigegebene Aufnahmen: nur lokal.
- Alternative Posenmodelle (RTMPose u. a.) nur in der lokalen Validierungsumgebung; ihre Verwendung im Produkt bleibt
  an F4/K2 (Gewichtsrechte) gebunden.

## Aufteilung
| Paket | Inhalt |
|---|---|
| R13-V | Videowerkzeuge (1, 2), Annotationsformat mit Herkunft (6), blinde Bildpakete (7), Fehleranalyse und Prüfliste (9, 13) |
| R13-X1 | Alternative Posen (3) und optischer Fluss (5) als lokale Vergleichswege |
| R13-X2 | Neuronaler Zähler und DTW (4), Vergleich A–E, Konfidenz (8), MyDeadlift-Gesamtbericht (11) |
| Koordinator | blinde visuelle Prüfungen in getrennten Agentenkontexten (7) |

## Methodischer Nachtrag (Betreiber, 20.12.2026)
- MyDeadlift-Entwicklung: 5 Personen, je genau 1 Wiederholung → kein Verfahren darf durch konstante Ausgabe «1» scheinbar
  perfekt sein. Jedes lernende Verfahren wird gegen triviale Baselines verglichen (mindestens konstant 1).
- Negativkontrollen/Vergleichsfälle: 0 Wiederholungen, verschiedene Anzahlen, mehrere hintereinander, Teilwiederholungen,
  Abbrüche, Geschwindigkeiten, Pausen, fremde Bewegungen, Perspektiven. Zusammengesetzte oder künstlich veränderte
  Videos getrennt von unveränderten realen Aufnahmen ausweisen.
- 60 MyDeadlift-Testvideos bleiben gesperrt.
- Mehrere Agenten desselben Modells sind keine unabhängigen Messsysteme (blinde Prüfung zählt als eine Quelle).
- Vor Übermittlung von Datensatzbildern an ein KI-Modell neben der Lizenz auch Datenschutz- und Nutzungsbedingungen
  prüfen (`kiBildpruefung: zulaessig | nicht_zulaessig | ungeklaert`, mit Quelle).
