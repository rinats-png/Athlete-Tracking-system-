# R11.5 – Langzeitsimulation realistischer Nutzer

Stand: 2026-12-20 · Zweig `worktree-agent-ad8cff2aa6b54b68a` · Prüffall
[`tests/r11-langzeit.spec.ts`](../../tests/r11-langzeit.spec.ts)

Geprüft wird die **Softwarelogik** über 6 und 12 Monate: ob Zählungen,
Summen, Rekorde, Pläne, Anpassungen und Kalendertage nach einem Jahr
realistischer Nutzung noch stimmen. Ob ein Athlet dabei stärker wird, prüft
die Simulation **nicht** — die Leistungskurven sind Annahmen des Generators,
keine Physiologie.

## Aufbau

- Reine Logik ohne Browser: der Prüffall importiert direkt aus `src/domain`,
  `src/data` und `src/lib/store/schema.ts`.
- Zufall nur aus `mulberry32` mit festem Startwert je Profil (101–124). Zwei
  Läufe ergeben byte-gleiche Bestände (eigener Prüffall «Determinismus»).
- Kalender unabhängig vom Produkt: Tagesnummern nach Hinnant (`civil`,
  `dayNo`), ISO-Woche selbst gerechnet, Ortszeit über
  `Intl.DateTimeFormat(… timeZoneName: 'longOffset')`.
- Jede Erwartung wird aus einem **eigenen Protokoll** des Generators
  berechnet (`ledger`, `loadByDay`, `weightByDay`, `dayChecks`), nie aus der
  Funktion, die geprüft wird.
- Prüfzeitpunkte: alle 28 Tage, dazu genau nach 6 und nach 12 Monaten.
- Laufzeit der Simulation: 1,9–3,3 s; ganze Datei 24 Prüffälle in 40 s.

Ausführen (ohne Webserver, die Config ist bewusst nicht versioniert):

```bash
# playwright.r11logic.config.ts:
#   import base from './playwright.config'
#   export default { ...base, webServer: undefined, projects: [{ name: 'phone', use: {} }] }
npx playwright test -c playwright.r11logic.config.ts tests/r11-langzeit.spec.ts
```

## Profile (24)

| Profil | Seed | Tage | Art | Besonderheit |
|---|---|---|---|---|
| anfaenger_plan | 101 | 365 | Bibliotheksplan | Einsteigerplan, 3×/Woche |
| anfaenger_frei | 102 | 365 | frei | Tippfehler |
| fortgeschritten_ppl | 103 | 365 | Plan | PPL, hohe Treue |
| fortgeschritten_ul | 104 | 365 | Plan | Ober/Unter, früh am Morgen |
| powerlifter | 105 | 365 | Plan | schwere Sätze, wenig Wiederholungen |
| leistung_hyrox | 106 | 365 | Plan + Läufe | Schmerzmeldungen, Rücknahmen |
| leistung_grappling | 107 | 365 | Plan | Schmerz, viele Anpassungen |
| freizeit_allround | 108 | 365 | Plan | niedrige Treue, Nachholen |
| laeufer_5k | 109 | 365 | Plan + Läufe | Basis/Leistung im Wechsel |
| laeufer_10k | 110 | 365 | Plan + Läufe | |
| laeufer_volumen | 111 | 365 | nur Läufe | 6×/Woche, kein Kraftlog |
| hybrid | 112 | 365 | frei + Läufe | |
| schicht | 113 | 365 | frei | Training 3:00, 0:40, 23:30 |
| wenig_zeit | 114 | 365 | frei | 1,5×/Woche, 3 Übungen |
| geraetewechsel | 115 | 365 | frei | Übungswechsel ab Monat 5 |
| lange_pause | 116 | 365 | Plan | 63 Tage Pause, Rückkehr |
| stagnation | 117 | 365 | frei | Leistung flach |
| schwankend | 118 | 365 | frei | stark schwankende Last |
| reisender | 119 | 365 | frei | Berlin → New York (Tag 120) → Tokio (200) → Berlin (290) |
| rueckgang | 120 | 365 | frei | Leistung fällt |
| fehleingaben | 121 | 365 | frei | viele Tippfehler (0, −20, 9999, NaN, leer, «abc», 1e309, «12,5») |
| nachtberlin | 122 | 365 | frei | 23:45–1:50 Berlin, über beide DST-Wechsel |
| jahreswechsel | 123 | 182 | frei | ab 2026-09-07, 6×/Woche, KW 53 2026 |
| striking | 124 | 182 | Plan | ab 2026-03-02, Kampfsportplan |

Start sonst 2026-06-01. Damit liegen DST-Ende 2026-10-25, Jahreswechsel
2026/27 (mit ISO-KW 53) und DST-Beginn 2027-03-28 im Zeitraum.

## Ereignisse

Trainingslog über `workoutFromSets` · Satz-Log mit Aufwärmsätzen ·
Bibliotheksplan über `materializePlan` (16 echte Pläne, Planwechsel nach
Blockende) · Erledigung am Plantag · Nachholen eines verpassten Termins
(`missedOccurrences`, `planDay`) · Abbruch einer Einheit · Doppelsatz ·
Doppelspeichern · Korrektur einer alten Einheit · doppelte Erledigung (wie
aus einem Abgleich) · Schmerzmeldung · Pausen bis 63 Tage · Rückmeldung
«zu leicht/zu schwer» alle 14 Tage über `reviewFeedback → proposeAdjustment
→ applyAdjustment` · Retests am Blockende · Sprungtest alle 42 Tage ·
Läufe aus dem Aktivitätenimport · Tagebuch mit sRPE-Last und Körpergewicht ·
Fehleingaben über `readInputNumber` und die Klemme des Editors ·
Zeitzonenwechsel.

## Zahlen des Laufs

| Grösse | Summe über 24 Profile |
|---|---|
| simulierte Tage | 8 394 |
| Einheiten im Trainingslog | 3 357 |
| Sätze | 52 509 |
| Tagebucheinträge | 6 098 |
| Trainingsblöcke | 59 |
| Planerledigungen | 1 917 |
| angewandte Anpassungen | 23 |
| Läufe | 880 |
| Testergebnisse | 257 |
| Eingaben mit Uhrzeit | 3 805 |
| davon UTC-Tag ≠ Ortstag (alter Rechenweg) | 187 (schicht 50, reisender 36, nachtberlin 101) |
| Steigerungshinweise gezeigt | 318 |
| Steigerungshinweise gesperrt | 201 (Entlastung 65, Rücknahmewunsch 55, Schmerz 47, Pause 34) |
| Fehleingaben / davon geklemmt | 577 / 143 |

Je Profil gibt der Prüffall «Kennzahlen» ein JSON aus.

## Invarianten (alle grün)

| Gruppe | Invariante | unabhängige Erwartung |
|---|---|---|
| Aufbau | ≥ 20 Profile, jede Ereignisart kommt vor, deterministisch | Zähler, zweiter Lauf |
| Aufbau | Jahresbestand übersteht `parseStoredData`: nichts in Quarantäne, Anzahlen gleich, < 2,5 MB | Protokoll |
| Trainingslog | keine NaN/∞/negativen Lasten, kg ≤ 1000, e1RM endlich | — |
| Trainingslog | Volumen und Arbeitssätze = Summe der Rohsätze ohne Aufwärmen, an jedem Prüfzeitpunkt | `ledger` |
| Trainingslog | bester e1RM je Übung und Verlauf (`exerciseSummary`, `e1rmHistory`) | eigene Epley-Rechnung |
| Trainingslog | Sätze je Muskel und `blockCompare` über Wochengrenzen, DST, Jahreswechsel | eigene Wochen |
| Trainingslog | Doppelspeichern idempotent, Korrektur ändert nur die korrigierte Einheit | — |
| Trainingslog | Fehleingaben → `[0,0,1000,0,0,0,0,12.5]` | Tabelle |
| Trainingslog | Zusammenfassung nach der Einheit = Trainingslog (Aufwärmen zählt nicht) | `workoutVolume` |
| Tagebuch | Last 7/28/90 Tage, 12 Wochenlasten, Mindestumfang 3/10/30 Tage | `loadByDay` |
| Tagebuch | Gewichtstrend 7 gegen 7 Tage, ≥ 3 Wägungen je Fenster | `weightByDay` |
| Pläne | Wochenprüfung, Block-Bericht, Langzeitentwicklung zählen jede Erledigung genau einmal | `ledger` |
| Pläne | doppelte Erledigung zählt im Block-Bericht nicht doppelt | — |
| Pläne | Dosis bleibt in `dose_bounds`; keine Steigerung bei Schmerz; je Anpassung nur eine Richtung | Methodenregel |
| Pläne | kein Steigerungshinweis in Entlastungswoche, bei Schmerz, nach > 14 Tagen Pause, bei Rücknahmewunsch | Sperrgründe |
| Pläne | Rückkehr nach Pause: verpasste Termine offen, Rückmeldungen zu alt, 0 Hinweise | — |
| Pläne | Blockwoche und Wochentag über DST und Jahreswechsel | eigene Tagesnummern |
| Zeit | alle Montagsfunktionen = ISO-Woche (2025-12-01 bis 2028-01-31), KW 53 2026 | Hinnant |
| Zeit | Tag einer Eingabe = Ortstag (Berlin DST, New York, Tokio, über Mitternacht) | `Intl` |
| Zeit | Läufe (Import in Ortszeit) und Training am selben Tag | `Intl` |
| Zeit | Laufumfang je Woche und Beständigkeit | eigene Summe |
| Diagnostik | typischer Messfehler, `changeReport`, `personalBests` | eigene Rechnung |
| Diagnostik | Jahresrückblick zählt eine Messung im Jahr ihres Ortstags | `Intl` |

## Befunde

### Hoch – «heute» ist ein UTC-Tag (behoben)

Fast alle Stellen, die «heute» bestimmten, rechneten
`new Date().toISOString().slice(0, 10)` oder `toDay(new Date())`, dazu
`asOf.toISOString().slice(0, 10)` in mehreren Domänenfunktionen und
`getUTCFullYear` im Jahresrückblick. Der Aktivitätenimport rechnete dagegen
schon in Ortszeit (`src/domain/activityImport.ts:162`).

Folgen in der Simulation: 187 von 3 805 Eingaben landeten nach altem
Rechenweg am falschen Tag — in Berlin zwischen 0 und 1/2 Uhr, in New York
ab 19/20 Uhr, in Tokio bis 9 Uhr. Ein Lauf und eine Krafteinheit desselben
Abends lagen dann an verschiedenen Tagen; Tageslast, Wochenstreifen,
Plantermin und Jahresrückblick verschoben sich.

Behoben in einem Commit: «heute» ist überall der Ortstag des Geräts
(`localDay()` in `src/domain/diary.ts:62`), 100 Stellen in 85 Dateien unter `src`:

| Muster | Stellen |
|---|---|
| `new Date().toISOString().slice(0, 10)` → `localDay()` | 48 |
| `toDay(new Date())` → `localDay()`, auch als Vorgabe in `cockpit.ts`, `load.ts`, `nutrition.ts`, `readinessContext.ts` | 18 |
| `asOf`/`now` als Tag oder Monat (`coachRecommend`, `insights`, `weeklyPlan` ×2, `weeklyReport`, `coach`) | 6 |
| Tageshelfer auf «jetzt» und Wochentag daraus (`coachToday` ×2, `checkin` ×2, `weekReview`, `performanceView`, `availability`, `coachProof` ×2, `insightEngine`, `journey`, `forgottenWorkout`) | 12 |
| Jahr/Monat einer Messung nach Ortstag (`yearOf` in `yearReview.ts` ×3, Jahresrückblick ×2, Analyse ×1) | 6 |
| Planstart `now.slice(0, 10)` (Vorschau, Datei, Angebote, eigene Vorlagen) | 4 |
| Fenster ab heute über `shiftDay(localDay(), −n)` statt `jetzt − n × 24 h` (Gesundheit ×2, Trainer-Check-ins, `checkinShare`, Demobestand ×2) | 6 |

`shiftDay` aus `src/domain/diary.ts` ist dafür exportiert. Bewusst in UTC
bleiben: Tagesarithmetik auf «JJJJ-MM-TT» (UTC-Mitternacht/-Mittag + n Tage,
`toDay`, `shiftDay`, `mondayOf`, `nextMonday`, `seasonPlan`), Fälligkeiten
aus `performedAt` + Intervall (`reminders.ts`, Mittag Ortszeit + n Tage
bleibt am selben Ortstag), `performedAt.slice(0, 10)` (gespeichert als
Mittag Ortszeit, sein UTC-Datum ist der Ortstag), alle gespeicherten Felder
(`day`, `performedOn`, `measuredOn` …; keine Datenmigration),
Zeitstempel `createdAt`/`updatedAt` und alles in `supabase/functions`.

Prüffälle: «Tag einer Eingabe» (Simulation) und neu in
`tests/diary.spec.ts` «Ortstag statt UTC-Tag (R11.5)»: Browser in
`America/New_York`, Uhr fest auf 2026-03-10 21:30 (UTC schon der 11.) —
neuer Tagebucheintrag, Anzeige «Heute», Wochenstreifen und Demobestand
stehen auf dem 10. März. Auf dem alten Stand scheitern beide Fälle
(«11. März 2026», «Mi»).

### Mittel – Steigerungshinweis widersprach dem Plan (behoben)

Die 2-für-2-Regel (`suggestsIncrease`, nur Vorschau) schlug eine Steigerung
auch in der Entlastungswoche, nach einer Schmerzmeldung, nach wochenlanger
Pause und trotz Rücknahmewunsch vor. Neu:
`progressionBlockers` in `src/domain/progression.ts:70` mit vier
Sperrgründen; angewandt in `src/features/plan/startFlow.ts:84` und
`src/features/plan/SetLogger.tsx:453`. Das 14-Tage-Fenster
(`PROGRESSION_MAX_GAP_DAYS`, Zeile 66) ist eine Produktfestlegung und gehört
zur fachlichen Prüfung. Simulation: 201 Hinweise gesperrt, 0 Widersprüche.

### Mittel – Zusammenfassung zählte Aufwärmsätze (behoben)

`summarizeWorkout` (`src/domain/workoutSummary.ts:78,94`) rechnete Volumen
und Satzzahl mit Aufwärmsätzen, das Trainingslog ohne. Dieselbe Einheit
zeigte so zwei verschiedene Volumen. Jetzt beide ohne Aufwärmen.

### Niedrig – doppelte Erledigung doppelt gezählt (behoben)

`blockReport` und `developmentOf` zählten eine doppelt eingetragene
Erledigung (etwa nach einem Abgleich zweier Geräte) zweimal. Neu
`uniqueCompletions` (`src/domain/trainingBlock.ts:381`, Schlüssel Einheit +
Plantag), genutzt in `blockReport` (Zeile 411) und
`src/domain/development.ts`. Die gespeicherten Daten bleiben unverändert.

### Offen – brauchen eine Entscheidung

1. **Plan nach langer Pause** (mittel): Der Bibliotheksplan läuft nach
   Kalender weiter; nach 63 Tagen Pause stand das Profil `lange_pause` in
   Woche 4 mit voller Dosis und 14 offenen Terminen. Eine Rückkehrregel ohne
   Quelle ist verboten (Regel 11). Vorschlag: belegte Rückkehrregel
   beschaffen oder bis dahin einen neutralen Hinweis «Plan neu starten?»
   (Text in 8 Sprachen).
2. **Tippfehler 9999 kg** (mittel): wird auf 1000 kg geklemmt
   (`src/features/training/WorkoutEditor.tsx:161`) und wird zum
   e1RM-Rekord. Vorschlag: Plausibilitätsfrage bei Sprung über den bisherigen
   Bestwert (Oberfläche + 8 Sprachen); die Schwelle braucht eine Festlegung.
3. **Rekord aus Sätzen über 12 Wiederholungen** (niedrig):
   `exerciseSummary` (`src/domain/training.ts:104`) nimmt jeden belasteten
   Satz, `summarizeWorkout` nur bis `E1RM_RELIABLE_MAX_REPS` = 12. Eine
   Angleichung ändert sichtbare Rekorde bestehender Nutzer – daher nur als
   Entscheidung.

## Grenzen der Simulation

- Kein Nachweis physiologischer Wirkung; Leistungsverläufe sind vorgegeben.
- Keine Oberfläche: ein Prüffall mit 12-Monats-Bestand im Browser
  (Verlauf, Statistik, Rekorde) ist nicht gebaut.
- Kein Abgleich mit Supabase, keine zwei Geräte; doppelte Erledigungen sind
  nachgestellt.
- Speicher: geprüft wird die Grösse des Jahresbestands (< 2,5 MB), nicht die
  Quote echter Browser.
- Zeitzonen über die Node-ICU-Daten; Geräte mit abweichender Zonenregel
  nicht geprüft.
- Pläne nur aus der Bibliothek; eigene Pläne und Coach-Zuweisungen nicht.
