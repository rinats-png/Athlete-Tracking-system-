# Fremdquellen: was KYDON von anderen Projekten nimmt, und was nicht

*Stand: 27. Oktober 2026. Grundlage: Prüfung von 30 öffentlichen Repositories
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
| free-exercise-db | Unlicense (gemeinfrei) | Englische Übungsnamen als Suchwörter und für die Zuordnung beim Import | `src/data/exerciseAliases.ts` |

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
