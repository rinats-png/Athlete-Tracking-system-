# Fremdquellen: was KYDON von anderen Projekten nimmt, und was nicht

*Stand: 27. Oktober 2026 (Nachtrag Tactical-Analyse am selben Tag). Grundlage: Prüfung von 30 öffentlichen Repositories
(Analyse «KYDON Top 30 Repoanalyse»). Jede Lizenz wurde in der Datei des
Projekts selbst gelesen, nicht aus GitHub-Metadaten übernommen.*

> **Keine Rechtsberatung.** Die Einordnung liest die Lizenztexte der Projekte.
> Vor einer kommerziellen Veröffentlichung gehört sie einmal juristisch
> gegengelesen.

## 1. Regeln

1. **Code und Daten sind zweierlei.** Ein MIT-lizenzierter Code sagt nichts über
   Bilder oder Datensätze im selben Repository.
2. **AGPL und GPL nur als Vorbild.** Aus Projekten mit Copyleft (openGym, wger,
   FitTrackee, Open Food Facts Server, OpenNutriTracker, SportsLabKit) wird kein
   Code übernommen, nur Ideen und Datenmodelle. Die Umsetzung in KYDON ist eigen.
3. **MIT, BSD, Apache, Public Domain: übernehmen mit Hinweis.** Was aus solchen
   Projekten stammt, steht mit Lizenztext in `public/third-party-notices.txt`
   (wird mit der App ausgeliefert) und hier.
4. **Keine Daten unklarer Herkunft.** «Liegt öffentlich auf GitHub» ist keine Lizenz.
5. **Fachliche Regeln bleiben KYDONs Regeln.** Was ein fremdes Projekt als
   Trainingsregel oder Grenzwert führt, kommt nur mit Quelle, Evidenzangabe und
   Prüfstatus herein (CLAUDE.md Regel 11), ungeprüft nur hinter dem
   Vorschauschalter.

## 2. Übernommen

| Quelle | Lizenz | Was in KYDON | Wo |
|---|---|---|---|
| GymCoach | MIT | Leser für FIT, GPX, TCX: Aufbau, Sicherheitsregeln, FIT-Testdateien (mit dem Garmin-FIT-SDK erzeugt) | `src/domain/activityFiles.ts`, `tests/activityFiles.spec.ts` |
| GymCoach | MIT | Spalten und Formate der Strong- und Hevy-Exporte | `src/domain/workoutImport.ts` |
| GymCoach | MIT | Hantel-Beladung (Scheiben je Seite) | `src/domain/plates.ts` |
| MuscleMap (Melih Colpan) | MIT | Körperumrisse vorn/hinten, männlich/weiblich, für die Muskelkarte | `src/data/bodyMapPaths.ts`, `src/features/training/MuscleMap.tsx` |
| MediaPipe Pose Landmarker (Google) | Apache 2.0 (Bibliothek `@mediapipe/tasks-vision`; Modelle «lite» und «full», Model Card vor dem Livegang am Original bestätigen) | Posenerkennung auf dem Gerät: Kamerazähler, Laufanalyse aus Video | `src/lib/pose.ts`, `public/models/`, `docs/kamera-zaehler.md`, `docs/laufanalyse-app.md` |
| free-exercise-db | Unlicense (gemeinfrei) | Englische Übungsnamen als Suchwörter und für die Zuordnung beim Import | `src/data/exerciseAliases.ts` |
| ElevenLabs (erzeugt, Stimmen «Stephanie v2» und «Justin Harris» aus der Stimmbibliothek) | kommerzielle Nutzung auf bezahltem Plan laut Nutzungsbedingungen | Ansagen beim Training, 8 Sprachen × 2 Stimmen (docs/stimmen.md) | `public/voice/`, `src/lib/voiceClips.ts` |

## 3. Als Vorbild genutzt, kein Code

| Quelle | Lizenz | Was KYDON daraus gelernt hat |
|---|---|---|
| openGym | AGPL-3.0 | Satzarten (Aufwärmen, Drop), Satz kopieren, Löschen mit Rückgängig, Hantel-Beladung, Import aus Strong/Hevy/FitNotes, Muskelkarte nach Volumen, Supersätze, Rotation statt Wochentage |
| wger | AGPL-3.0 | Routine-Modell (Tag → Platz → Eintrag, Werte je Durchgang) als Vorbild für Progression |
| FitTrackee | AGPL-3.0 | Datei-Import als eigene, geprüfte Pipeline |
| kloppy | BSD-3-Clause | Muster «viele Anbieter → ein Modell»: CSV-Export und Uhrdateien ergeben dieselbe `ParsedActivity` |
| OpenNutriTracker | GPL-3.0 | Zitierte Zielwerte (IOM 2005, WHO TRS 916, Compendium 2024); Hinweis auf BLS 4.0 unter CC BY 4.0 (siehe §5) |

## 4. Bewusst nicht übernommen

| Quelle | Grund |
|---|---|
| OpenCap Monocular | PolyForm Noncommercial; SMPL-Körpermodelle kommerziell verboten |
| SPL Open Data | CC BY-NC-SA 4.0: nicht kommerziell |
| exercises-dataset (hasaneyldrm) | Daten MIT, Medien gehören Gym visual (nur mit eigener Lizenz). Sprachen en, es, fr, hi, it, ko, pl, ru, tr, zh: nur drei von KYDONs acht |
| RepDB | Nutzung in der App erlaubt, Weitergabe als Datensatz nicht. Solange das KYDON-Repository öffentlich ist, wäre ein Commit der Daten genau das. **Neu prüfen, sobald das Repository privat ist** |
| Open ExerciseDB | Muskelintensitäten ohne Validierung; nicht als Grundlage für Empfehlungen |
| Athlete Monitoring Ontology | Synthetische Daten, Verletzungsrisiko aus ACWR: widerspricht der Doktrin |
| MediaPipeFitnessCoach, AI-Workout-Manager, OpenRideAnalytics, strava-analytics | keine Lizenz oder kaum Inhalt |
| Monitoring Athletes Performance | Fitness/Ermüdung/Form hat KYDON schon (`runMetrics.ts`) |
| fooddata-central (TS-Client) | seit 2020 ruhend; KYDON liest USDA ohne Client (`scripts/buildFoodCore.mjs`) |
| exercisedb-pro | kommerzieller Katalog, nur bei Kaufentscheidung |
| Pose2Sim, OpenSim, OpenSim Creator | Forschung (Mehrkamera, Python); später als eigener Dienst denkbar |
| hudl/StatsBomb, Metrica, socceraction, SportsLabKit | Teamsport-Analyse, nicht in der heutigen Doktrin |

## 5. Offen

- **BLS 4.0.** `docs/lebensmitteldaten.md` bewertet den Bundeslebensmittelschlüssel
  als kostenpflichtig. OpenNutriTracker führt BLS 4.0 unter CC BY 4.0 (Max
  Rubner-Institut). Bei blsdb.de prüfen; stimmt es, ist der BLS die bessere
  Quelle für einen deutschen Lebensmittelkern.
- **USDA FoodData Central.** Die Pipeline ist gebaut, braucht aber Zugang zu
  `fdc.nal.usda.gov` (in der Entwicklungsumgebung gesperrt).
- **Impressum.** Erledigt (27. Oktober 2026, freigegeben): Das Impressum nennt
  die Open-Source-Bausteine und verlinkt `/third-party-notices.txt`.

## 6. Tactical-Analyse (27. Oktober 2026)

Grundlage: «KYDON Tactical» (30 Repositories zu Leistungsdiagnostik und
Tactical Human Performance). Lizenz und README jedes Projekts wurden in den
Dateien selbst gelesen; das Analysedokument führt viele als «Repo prüfen».
Das Repository ist seit dem 27. Oktober 2026 privat; das ändert nichts daran,
was ohne Lizenz kopiert werden darf.

| Quelle | Lizenz (Datei) | Einordnung |
|---|---|---|
| Kinemotion | MIT | Vorbild: Flugzeit-Methode, Grenzen offen genannt («pre-validation», nur Verlauf beim selben Athleten) |
| JumpMetrics (force-plate-jump-analyses) | MIT | zurückgestellt: Kraftplatten-Import erst bei echtem Bedarf |
| MVESPA | MIT | Belegquelle für Messgrenzen der Smartphone-Sprungmessung |
| pyHRV | BSD-3 | Vorbild: weitere HRV-Kennzahlen (Formeln sind Lehrbuchwissen) |
| NeuroKit2 | MIT | Vorbild: Artefaktkorrektur |
| DUSK | MIT | Vorbild: Wahlreaktionstest (10 Durchgänge); Tremor, Sprache, «Cleared for Duty» und Blockchain-Pass bewusst nicht |
| ACFT, Pull-up-Standards-Data | MIT | Vorbild: Ablauf, Trennung amtlicher Schwellen von Trainingsstufen; Punktetabellen nicht eingebaut (ändern sich, Regel 6) |
| Sports2D, Pose2Sim | BSD-3 | Python-Labor-Werkzeug; kein Bestandteil der PWA |
| OpenSim, Pyomeca | Apache-2.0 | Labor; kein Bestandteil |
| ezc3d | MIT | Labor-Dateiformat; kein Bedarf |
| Open Movement | Software BSD-2, Hardware CC BY 3.0 | Format der Axivity-Sensoren; zurückgestellt |
| Open Force Plate | GPL-3 (Software), CERN-OHL-S (Hardware) | nur Idee; Projekt ist unkalibriert |
| Liftosaur | AGPL-3.0 | nur Idee |
| AI Monitoring System | MIT | heuristische Gewichte; nicht übernommen |
| Monitoring Athletes Performance | Apache-2.0 | Fitness/Ermüdung/Form hat KYDON schon (`runMetrics.ts`) |
| OpenCap Monocular | PolyForm Noncommercial | **gesperrt** (nicht kommerziell) |
| actipy | Oxford «Academic Use Licence» | **gesperrt** (nur Hochschulforschung) |
| SPL Open Data | CC BY-NC-SA 4.0 | **gesperrt** (nicht kommerziell) |
| Human Assessment Module | Copyright INESC TEC, keine offene Lizenz | **gesperrt** |
| awesome-military-fitness-standards | nur Badge «CC BY 4.0», keine Lizenzdatei | nicht kopiert; Standards immer gegen die amtliche Quelle |
| Military-Load-Carriage-Prediction, Counter-Movement-Jump, police_fitness, usmc-pft, athlete-monitoring-ontology, OpenRideAnalytics, DTMLFERPSHM | keine Lizenzdatei | nichts kopiert; Verletzungsvorhersage widerspricht der Doktrin |

Was daraus wurde, nach Prüfung gegen den Bestand:

- **Lastmarsch:** gibt es schon (`loaded_march`, Last, Strecke, Puls, RPE, Last je
  Körpergewicht). Nichts nachzubauen.
- **Mindestgruppengröße:** gibt es in den Gruppenauswertungen schon
  (`MIN_FOR_SPREAD`, `PATTERN_MIN_ATHLETES` = 4). Eine Einheitenansicht mit
  anonymen Aggregaten für Leitungen gibt es nicht; wird sie gebaut, gilt die
  Schwelle dort ebenfalls.
- **Reaktionszeit im Check-in:** zurückgestellt. Millisekundenwerte hängen am
  Gerät (siehe `documentCoverage.ts`, Stroop-Test ohne validierte Reizsoftware
  ausgeschlossen), und der Check-in ist laut Doktrin §4/§82 eine
  Selbsteinschätzung ohne Bereitschaftsurteil. Eine Messung darin ändert seinen
  Charakter; Entscheidung des Auftraggebers. Seit 27.10. eigener Test
  (`docs/reaktionszeit.md`), nicht im Check-in.
- **Sprunghöhe aus der Flugzeit per Video:** zurückgestellt bis zur Validierung.
  Bei 30 Bildern je Sekunde ist ein Bild gut 33 ms; bei einer Flugzeit von
  0,5 s sind das rund 10 % Fehler in der Höhe je Bild Abweichung, und die
  Verarbeitung auf dem Telefon liefert nicht gleichmäßig Bilder. Kinemotion
  nennt sich selbst «pre-validation». Vorher braucht es einen Vergleich mit
  Kraftplatte oder Sprungmatte (Vorbild: MVESPA). Bis dahin trägt der CMJ-Test
  Werte aus Messsystemen ein.
- **Andere HRV-Kennzahlen (SDNN, pNN50, Poincaré):** nicht gebaut; RMSSD ist die
  Kennzahl für Erholung im Verlauf, der Mehrwert wäre gering.
- **Dienst- und Behördenstandards (Polizei, Militär):** abgelehnt
  (Auftraggeber, 27. Oktober 2026). Die Werte sind nicht wissenschaftlich
  hergeleitet und intern meist nicht belegt. KYDON bildet sie weder als Tabelle
  noch als Eingabe ab; Einsatzprofile messen gegen die eigene Streuung wie jede
  andere Disziplin.
