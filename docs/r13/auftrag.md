# R13 – Reale Bewegungsdatensätze, automatisierte Validierung, hybride Bewegungserkennung, wissenschaftlicher Vergleich

Auftrag des Betreibers vom 20.12.2026 (inhaltlich vollständig, gekürzt in der Form). R12 und R12.19 laufen weiter
und werden abgeschlossen. A1–A18 bleiben zurückgestellt. Kein Merge in main, kein Deployment, keine
Servermigration, keine kostenpflichtigen Dienste, keine Bildcredits, keine produktiven Datenbankzugriffe.
Rohdaten, personenbezogene Videos und große Datensätze gehören **nicht** ins Repository
(lokaler Arbeitsbereich: `/home/user/kydon-daten`, gemeinsam für alle Worktrees).

## Ziel
Weg von überwiegend synthetischer Validierung: Kamera-, Bewegungs-, Lauf-, Sprung- und Hantelanalyse an realen
Bewegungen und unabhängigen biomechanischen Referenzen prüfen und verbessern; dauerhaft wiederverwendbare
automatisierte Prüf- und Entwicklungsinfrastruktur. Implementierungsauftrag – reine Recherche/Doku genügt nicht.

## Pakete
- **R13.0 Ausgangsbasis:** produktive Rechenwege ermitteln (inkl. R12.19); reproduzierbar speichern: Commit,
  Modell-, Algorithmusversion, Konfiguration, Parameter, Testdatenversion, Laufzeitumgebung, aktuelle Matrix.
  Synthetische Daten bleiben unabhängige Regressionstests.
- **R13.1 Beschaffung:** Quellen an Originaleinträgen prüfen (Struktur, Version, Lizenz, Verfügbarkeit,
  Aufnahmebedingungen, Referenzqualität, Eignung); zulässige, erreichbare Daten automatisiert über offizielle
  APIs laden; wiederaufnehmbar, Prüfsummen, Cache, Skripte; Speicherplatz vorher prüfen; erst Stichproben, dann
  vollständig. Keine Umgehung von Zugangs-/Anmeldepflichten; Ursache dokumentieren, weiterarbeiten.
- **Verbindliche Quellen** (Priorität 1–7 zuerst):
  1. B MyDeadlift – Mendeley 10.17632/w5prmmxyt9.1, CC BY 4.0, 191 Videos, 7 Personen, je 1 Wiederholung,
     1920×1080, 30 fps, seitlich, 21.813 Bildzeilen mit Winkeln (aus MediaPipe – keine Goldreferenz; Kategorien
     sind Datensatzlabels). Alle 191 automatisiert verarbeiten; je Video: 0/1/mehrere Wdh., Dauer, Umfang, Hüft-,
     Kniewinkel, Rumpfneigung, Erkennungsqualität, Trackingverluste, Merkmalsabweichungen. Offizielle Trennung
     131 Entwicklung (5 Personen) / 60 Test (2 Personen); Testgruppe bis zur Endbewertung unangetastet.
  2. A Multi-View Fitness – Mendeley 10.17632/kgbb3yn47p.3, CC BY 4.0, 26 Personen, 7 Übungen, frontal/seitlich/
     diagonal, Smartphone im Studio, manuelle Übungs- und Qualitätslabels. Videoverarbeitung, Perspektivvergleich,
     Erkennung, Klassifikation, Matrix, Robustheit, 2D/räumlich/adaptiv, Ausführungsqualität. Videos evtl. in drei
     Ordnerstrukturen: Duplikate über Prüfsumme und visuellen Fingerabdruck erkennen, nie mehrfach zählen oder auf
     Gruppen verteilen. Wiederholungsmarken prüfen; fehlen sie, gesondert annotieren mit Herkunft.
  3. C 3D Keypoints for Squats – Zenodo 10.5281/zenodo.24918574, CC BY 4.0, 19 Personen, 132 Aufzeichnungen à 10 Wdh.,
     7 Bedingungen, 14 Gelenkwinkel, 3D-Punkte, KSP, Segmentierung. Zählung, Tiefe, Segmentierung, Winkel, KSP,
     Abweichungen, Referenzbewegungen, Geschwindigkeiten, Robustheit. Reale Daten, rekonstruierte 3D-Punkte, Rohvideos trennen.
  4. D Synchronized Dual-System Mocap – Zenodo 10.5281/zenodo.18399031 (PMC13740320), CC BY 4.0, 21 Personen,
     OptiTrack 7 Kameras 120 Hz + 2 Smartphones 30 Hz, ~1,1 GB; Gehen langsam/schnell, Laufen, Kniebeuge,
     Ausfallschritt, Kniehebelauf, Hampelmann. Tatsächliche Dateien nutzen (Eintrag und Artikel widersprechen sich
     zu Video/C3D/TRC/CSV). Adapter für Punktmodelle, Koordinatensysteme, Zeitbasen; nur vergleichbare Größen;
     Markerreferenz getrennt von Smartphone-Schätzungen.
  5. E Running Posture – Mendeley 10.17632/9cr3fjhrzy.1, CC BY 4.0, >30 Personen, 8–13 km/h. Schrittfrequenz,
     Haltung, Variabilität, Kniehub, Arme, Seiten, Stabilität, Erkennungsqualität; zuerst prüfen, welche Referenzen enthalten sind.
  6. F UI-PRMD – idahofallshighered.org/vakanski/ui-prmd.html, PDDL 1.0. Kniebeuge, Ausfallschritt, seitliche und
     Schulterbewegungen, Aufstehen, Segmentierung, korrekte/fehlerhafte Ausführung.
  7. G Georgia Tech Lower-Limb (Scherpereel 2023) 10.35090/gatech/70296 – Bedingungen prüfen; Sprünge, Kniebeugen,
     Ausfallschritte, zyklisch/nichtzyklisch, Gelenke, Bodenreaktionskräfte, Phasen.
  - H Fukuchi Running 10.6084/m9.figshare.4543435 – Laufkinematik, Kontaktzeit, Fußaufsatz, Frequenz, Geschwindigkeit, Winkel.
  - I Weightlifting Clean 10.6084/m9.figshare.13333937.v1 – Clean, Lasten, Verwechslung Clean/Kniebeuge/Thruster/Strecksprung, Phasen.
  - J Benchmarking Markerless 10.57745/LQI2MJ, github lbmc-lyon/Benchmarking_markerless – 9 Kameras + Marker, ~25 GB, Stichprobe.
  - K FootNet researchdata.bath.ac.uk/965, github adrianrivadulla/FootNet – Initial Contact, Toe-Off, Kontaktzeit, Phasen.
  - L BioCV researchdata.bath.ac.uk/1258 – gesonderte Zustimmung nötig: nur Importadapter nach öffentlicher Doku;
    keine Antragstellung, keine Zustimmung zu Verträgen.
- **R13.2 Erweiterte Recherche:** weitere reale Datensätze (Mendeley, Zenodo, Figshare, PhysioNet, OSF, Harvard
  Dataverse, Recherche Data Gouv, DataCite, Dryad, Kaggle, Hugging Face, Google Dataset Search, NLM, Unis, IEEE
  DataPort, Supplements, auch andere Sprachen). Schwerpunkte: Übungsvideos, Wiederholungszählung, Qualität,
  Multi-View, Gewichtheben-Mocap, Hantelweg, VBT-Geschwindigkeitsreferenz, Kniebeuge/Kreuzheben-Biomechanik,
  Klimmzug, Liegestütz, Kettlebell, CMJ, Drop Jump, Bodenreaktionskraft, Lauf, Fußaufsatz, markerlos, synchron
  RGB+Mocap, Smartphone-Validierung. Je Datensatz: Name, Herkunft, DOI, URL, Version, Lizenz, Bedingungen,
  Personen, Übungen, Videos, Wiederholungen, Perspektiven, Auflösung, Bildrate, Referenzverfahren, Volumen,
  tatsächliche Dateien, Eignung, Einschränkungen.
- **R13.3 Lizenz/Datenschutz:** je Datensatz getrennt Daten-, Video-, Modell-, Softwarelizenz, kommerziell,
  Produktentwicklung, Klassifikatortraining, Benchmarking, Veröffentlichung abgeleiteter Daten, Persönlichkeits-
  rechte, Datenschutz. Non-Commercial (z. B. Fit3D, Fitness-AQA, FLAG3D, REHAB26-ViewAngles, Human3.6M, AMASS)
  nicht ohne Freigabe für Produktentwicklung. Rohdaten lokal, keine Videos an externe KI-Dienste, keine unnötigen
  Identifikationsmerkmale. Vollständiges Quellen- und Lizenzregister mit Attributionen.
- **R13.4 Pipeline** `tools/motion-validation/` (sources, download, importers, preprocessing, inference,
  annotations, reference, comparison, classification, statistics, reports, tests); Befehle `npm run motion:sources|
  download|verify|import|annotate|extract|benchmark|compare|report|all`. Fortsetzen, Prüfsummen, Versionen,
  Deduplizierung, Fehlerprotokoll, Wiederaufnahme, Teilmengen, Formaterkennung, Fortschritt, Ressourcengrenzen,
  Zwischenspeicher, reproduzierbar. Formate: MP4, MOV, AVI, WebM, CSV, JSON, C3D, TRC, MAT, HDF5, NPY, NPZ.
  Fremde Archive sicher prüfen; keine fremden Skripte ausführen, keine unsichere Deserialisierung (kein pickle).
- **R13.5 Echte KYDON-Verarbeitung:** dieselben Schritte wie die App (MediaPipe-Modelle und -Konfiguration,
  Winkel, Modelle, Glättung, Qualität, Zählung, Technikmerkmale, Kalibrierung) in einer lokalen browserbasierten
  Benchmark-Laufzeit (Playwright), echte Bildzeitstempel, keine Mehrfachverarbeitung, simulierte Leistungsstufen
  und ausgelassene Bilder. Python nur für Import, Vergleich, Statistik, unabhängige Referenzen. Keine Abweichung
  Prüfstand/App (R12.18).
- **R13.6 Annotation:** vorhandene unabhängige Marken zuerst; sonst lokales halbautomatisches Werkzeug (prüfen:
  theontho/exercise-video-annotator, cvat-ai/cvat, Kinovea) mit Einzelbild, Zeitlupe, Start/Ende, konzentrisch/
  exzentrisch, Pausen, Teilwdh., Vorbereitung, Fehlversuch, Trackingverlust, Verdeckung, Korrektur, Export/Import.
  Strikt trennen: Original-Datensatzlabels, menschlich geprüft, Sensor, automatisch vorgeschlagen, synthetisch.
  KYDON darf nie seine eigene Referenz erzeugen. `kydon.bewegung.v1` nutzen soweit kompatibel, Datenschutzgrenzen wahren.
- **R13.7 Hybride Erkennung:** vergleichen A Regeln 2D, B räumlich, C adaptiv, D Klassifikation normalisierter
  Posen (Google Pose Classification, kNN), E zeitlicher Vergleich (DTW, multivariat, normierte Verläufe), F
  Kombination; Zustandsautomaten, Phasen, Referenzbibliotheken, unbekannte Bewegung, falsch gewählte Übung.
  Normalisierung nach Körperproportionen; Merkmale: Abstände, Winkel, Geschwindigkeiten, Richtung, KSP, Start-/
  End-/Zwischenposition, Orientierung, Reihenfolge, Symmetrie, Dauer, Sichtbarkeit. Vorgelagerte Prüfung
  «Bewegung mit gewählter Übung vereinbar?»; bei Widerspruch keine Übung erzwingen. Regeln bleiben Rückfall.
  Nur Verfahren mit belegtem Mehrwert (Qualität, Laufzeit, mobil) integrieren.
- **R13.8 Open Source prüfen:** ezc3d, Benchmarking_markerless, FootNet, force-plate-jump-analyses,
  BarTracker_app_vbt_validation, pose2sim, opencap-monocular, CFRep – Lizenz, Gewichte, Abhängigkeiten, Wartung,
  Kompatibilität vor Installation; bevorzugt isolierte Vergleichswerkzeuge; keine ungeprüfte Übernahme.
- **R13.9 Datentrennung:** Entwicklung/Validierung/Test nach Personen und Aufnahmeereignissen; keine Person in
  Entwicklung und Endtest (bei personengeneralisierenden Aussagen); keine Perspektiven derselben Aufnahme,
  Duplikate oder künstlichen Varianten über Gruppen; personengruppierte Kreuzvalidierung; offizielle Testgruppen
  beibehalten; datensatzübergreifender Test; Endtest bis Parameterabschluss unangetastet.
- **R13.10 Reale Verwechslungsmatrix:** jede geeignete reale Bewegung durch jede Regel: richtig, fremd gezählt,
  übersehen, doppelt, unvollständig gezählt, wegen Qualität abgelehnt, falsche Perspektive, Trackingverlust,
  Verzögerung. Bekannte Paare (Schulterdrücken/Latzug, /Klimmzug, Kniebeuge, Frontkniebeuge, Ausfallschritt,
  Strecksprung je /C&J, Thruster/Strecksprung, Hip Hinge/KB C&P). Negativkontrollen: Gehen, Hinsetzen, Aufstehen,
  Gerätevorbereitung, Trinken, Hanteln aufheben/ablegen, Dehnen, Verdeckung, Kamerabewegung, Personenwechsel.
  Beobachtbar vs. grundsätzlich nicht unterscheidbar trennen.
- **R13.11 Messgenauigkeit:** gegen optische Erfassung, Kraftplatten, manuell markierte Ereignisse, Gelenkwinkel,
  Wegaufnehmer, Zeitreferenzen: MAE, RMSE, Bias, SD, Median, P95, 95-%-KI, Bland-Altman, LoA, Wiederholbarkeit,
  Unsicherheit, Reliabilität; Abhängigkeit wiederholter Messungen derselben Person (gruppiert); keine
  inkompatiblen Koordinatensysteme/Winkeldefinitionen; Frequenzen und Synchronisierung beachten.
- **R13.12 Lauf/Sprung/Hantel** mit realen Daten erweitern (Lauf: Frequenz, Kontaktzeit, IC, TO, Schrittlänge,
  Fußaufsatz, Kniehub, Rumpf, Seiten; Sprung: Absprung, Landung, Flugzeit, Höhe, Kontaktzeit, CMJ, DJ, Serien,
  Rauschen; Hantel: Scheibe, rel./abs. Geschwindigkeit, Weg, Umkehr, konzentrisch, über Wdh., Verdeckung,
  Interpolation, Abdeckung). Fehlende Referenzen offen ausweisen; Übereinstimmung mit anderem Kameraverfahren ist
  keine Referenzvalidierung.
- **R13.13 Störungen** auf realen Aufnahmen: Auflösung, 8–60 fps, ungleichmäßige Zeitpunkte, Bildverlust, Unschärfe,
  Kompression, Unter-/Überbelichtung, Spiegelung, Teilverdeckung, Ausschnitt, Neigung, Verschiebung, Entfernung.
  2D-Transformation ≠ neue Perspektive; Original und verändert statistisch getrennt.
- **R13.14 Verbesserungsschleife:** importieren → KYDON ausführen → Fehler finden → gruppieren → Ursache im Code →
  Verbesserung → Regressionstest → Entwicklung/Validierung neu → vorher/nachher → nur belegte Änderungen → Endtest.
  Keine Verschlechterung anderer Übungen unbemerkt; keine Sonderbehandlung einzelner Dateien/Personen; keine
  Dateinamen oder Labels als Eingabe der Erkennung; keine pauschale Ablehnung schwieriger Aufnahmen.
- **R13.15 Kennzahlen:** getrennt synthetisch / reale Videos / reale Punktdaten / unabhängige Referenz: Precision,
  Recall, F1, FP, FN, exakte Sätze, absoluter Zählfehler, nicht bewertbar, Abdeckung, Performance, Zeit, Speicher;
  je Übung, Person, Datensatz, Perspektive, Bildrate, Auflösung, Bedingung, Modell, Algorithmus. Ziele (P ≥ 98 %,
  R ≥ 95 %, ≥ 95 % exakte Sätze) sind Entwicklungsziele; Ergebnisse vollständig und unverändert berichten,
  Stichprobengröße und Grenzen nennen.
- **R13.16 Dashboard** (intern, nie im Produktionsbau, keine Uploads): Datensätze, Personen, Videos, Bewegungen,
  Wiederholungen, Fortschritt, Matrix-Heatmap, je Übung/Perspektive, Fehlerverteilung, alt/neu, 2D/3D/adaptiv,
  Winkelverläufe, Referenz vs. KYDON, fehlerhafte Einzelaufnahmen, Filter, CSV/JSON-Export; Einzelvideo mit
  Original, Skelett, Referenz, Winkeln, erkannten und tatsächlichen Wdh., Abweichungen.
- **R13.17 Stufen:** 0 Konzept, 1 vorbereitet, 2 implementiert, 3 synthetisch, 4 reale Aufnahmen, 5 unabhängige
  Referenz, 6 Echtgerät unter Zielbedingungen – je Funktion und Messgröße; Punktdaten validieren nur die
  nachgelagerte Logik; Rechner-Videoauswertung ersetzt keine Smartphone-Abnahme; eine Aufnahme gibt keine
  Übungsgruppe frei; bestanden oder Mängel dokumentieren.
- **R13.18 Unabhängige Prüfung** der ganzen Pipeline: Leckage, Duplikate, Personen über Gruppen, Labels in der
  Erkennung, Selbstbestätigung, ungeeignete Referenzen, Zeitbasen, Koordinatentransformationen, geschönte oder
  unvollständige Kennzahlen, Prüfstand vs. App, fremde Rohdaten im Repo, ungeklärte Bedingungen. Beheben, dann
  Endbenchmarks und volle Suite.

## Dokumentation `docs/r13/`
status, wiederanlauf, datensaetze (.md/.json), lizenzen, attribution, datenpipeline, importformate,
referenzqualitaet, annotation, benchmark-baseline.json, benchmark-aktuell.json, verwechslungsmatrix-real.json,
verwechslungsmatrix-synthetisch.json, klassifikationsverfahren, bewegungserkennung, gelenkwinkel, laufanalyse,
sprunganalyse, hantelanalyse, performance, validierungsstufen, unabhaengige-pruefung, offene-punkte,
abschlussbericht. Nur anonymisierte bzw. aggregierte Ergebnisse ins Repository.

## Berichte
Kompakt und ohne erfundene Fortschritte: geladene Datensätze, tatsächliche Dateien, verarbeitete Videos,
Bewegungen, geprüfte Wiederholungen, Erkennungsergebnisse, Fehler gefunden/behoben, Verbesserung gegenüber R12,
Einschränkungen, externe Abhängigkeiten, Ressourcen.

## Aufteilung (Koordination)
| Paket | Inhalt | Start |
|---|---|---|
| R13-D | Datenbeschaffung, Lizenzen, Download-Skripte, Register (R13.1, R13.3, Teil R13.4) | sofort |
| R13-P | Pipeline-Gerüst, Ausgangsbasis, browserbasierte Benchmark-Laufzeit mit echtem KYDON-Code, MyDeadlift Ende-zu-Ende (R13.0, R13.4, R13.5) | sofort |
| R13-R | Erweiterte Recherche (R13.2), Open-Source-Prüfung (R13.8) | sofort |
| R13-A | Annotation und Datentrennung (R13.6, R13.9) | nach ersten Importen |
| R13-M | Reale Matrix, Multi-View, hybride Erkennung (R13.7, R13.10, R13.14) | nach R12.19a/b und R13-P |
| R13-B | Referenzvergleich, Statistik, Lauf/Sprung/Hantel (R13.11, R13.12) | nach Import D/C/H/G |
| R13-S | Störungen, Dashboard, Performance (R13.13, R13.16) | nach R13-P |
| R13-Q | Unabhängige Prüfung, Endbenchmarks, volle Suite, Abschlussbericht (R13.18) | zuletzt |
