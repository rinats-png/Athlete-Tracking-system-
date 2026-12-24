# Fachliche Gegenprüfung der Fachänderungen im Designzweig

Stand 24.12.2026, Zweig `cloud/s-design-fachpruefung` (`bfe739fc`, fertiger Bau dazu).
Gegenstand: `git diff origin/cloud/integration HEAD -- src/domain` (20 Dateien).
Geprüft von jemandem, der nichts davon gebaut hat. Nichts in `src/` geändert. **Keine Abnahme.**

**Gesamturteil: nicht bestanden** wegen M1 bis M3 (falsche Aussagen). P9 selbst hält,
ein Punktwert 0–100 entsteht nicht.

## Rangliste der Mängel

Prüffälle zu M1–M3: `tests/abnahme-design-5.spec.ts` (5 Fälle, alle rot).
«Ausgeführt» heisst in Knoten oder Browser beobachtet, «gelesen» nur am Code.

| Nr | Schwere | Mangel | Nachstellen und Beobachtung | Ort | Beleg |
|---|---|---|---|---|---|
| M1 | S1 | Eine **abgebrochene** Messung ist «persönlicher Ausgangswert» und «aktueller Stand» | Eine 30-m-Messung mit Abbruchgrund: Startseite «Dein Start ist gemacht», Liste «Erste Messung, Ausgangswert»; Ergebnis «Das ist dein persönlicher Ausgangswert» mit Funken, «Damit vergleichst du alles …». Nach gültigen Messungen ein abgebrochener Wert 3,2 s: Hauptkarte «Dein aktueller Stand 3,2 s», ohne Vermerk, «Ausgangswert unter diesen Bedingungen» | `coreStatement.ts` `standingOf`/`coreStatement` (`incomparableReason` kennt keinen Abbruch); `startFocus.ts` `startFocus`; `nextTest.ts` `diagnosticFocus`; `resultCaveats.ts` `resultMark` | ausgeführt |
| M2 | S1 | Ein abgebrochener Versuch **löscht den belegten Rückschritt** | Vier Werte um 4,0 s, dann 4,8 s: ein Rückschritt. Danach ein abgebrochener Versuch: «Kein belegter Rückschritt.»; Achsenentwicklung `first` | `profilBezug.ts` `focusWithoutComparison`, `developmentRows`, `latestOf` (nehmen die jüngste Messung ohne `notAborted`) | ausgeführt |
| M3 | S1 | Ein erreichtes Ziel **verdeckt ein offenes** derselben Achse | 30 m erreicht, 10 m offen mit nur einer Messung: «Schnellkraft 100 % des Wegs», darunter «10 m … noch 0,40 s». Im Gruppenfuss zählt die Achse als erreicht (dieselbe Funktion, dort nur gerechnet). Widerspricht dem eigenen Satz «zählt das fernste» | `profilBezug.ts` `axisGoal` (Ziele mit `percent == null` fallen aus der Wahl), `countReached` | ausgeführt |
| M4 | S2 | «Schwerpunkte» und Stärkenliste sagen **dasselbe doppelt** und nach **anderen Regeln** | `/analyse` und `/uebersicht`: derselbe Rückschritt und dasselbe Ziel stehen je zweimal. Abweichende Regeln siehe unten | `Schwerpunkte.tsx`, `AnalysisHome.tsx`, `OverviewScreen.tsx`; `profilBezug.ts` gegen `staerken.ts` | Doppelung ausgeführt, Regeln gelesen |
| M5 | S2 | Karte «**Grösste** Veränderung» zeigt die **neueste** belegte Veränderung | `recentChanges` sortiert nach Urteil, dann Datum. Stand schon in der Integration | `performanceView.ts` `recentChanges`; `PerformanceScreen.tsx` `change` | gelesen |
| M6 | S2, zurzeit ohne Wirkung | «Grösste **Stärke**» ab Perzentil 50 aus jeder Grundlage; `staerken.ts` vergibt «Stärke» nur bei geprüfter Norm im oberen Viertel | Wirkt, sobald eine Achse eine Einstufung bekommt | `performanceView.ts` `athleteToday` (`strongest`) | gelesen |
| M7 | S2 | Aus Reihenfolge bzw. Perzentilhöhe entsteht doch ein **Schwerpunkt** im Testvorschlag | `nextTests` nimmt die erste ungemessene Achse der Profilreihenfolge, sonst das **niedrigste Perzentil über verschiedene Gruppen** (+2,5). Fussball ohne Ausdauer und Agilität: Vorschlag Illinois mit «grösster offener Informationsbedarf». Unverändert gegenüber der Integration | `nextTest.ts` `weakest` | Text ausgeführt, Regel gelesen |
| M8 | S3, zurzeit ohne Wirkung | Trainerseite «Muster im Team» nennt nur `patterns[0]`; bei Gleichstand entscheidet die Profilreihenfolge, ohne Hinweis auf weitere | | `coachToday.ts` `top`, `groupHeatmap.ts` `patterns` | gelesen |
| M9 | S3 | Kernsatz «Du hast dein Ziel erreicht» steht vor «zwei Messungen schwächer» und ohne «knapp», auch innerhalb der Schwankung; jede spätere Messung über dem Ziel feiert erneut | | `coreStatement.ts` `keyOf`; `ResultViews.tsx` `goalReached` | gelesen |
| M10 | S3 | Lage «Wiedereinstieg» ist mit der Vorgabe 42 Tage unerreichbar: «Wiederholung fällig» steht davor | nur mit eigenem Abstand über 90 Tagen | `startFocus.ts` Rangfolge; `reminders.ts` `dueTests` | gelesen |
| M11 | S3 | Die Schwerpunktwahl im Bewertungstor wird nicht nach `/plan/neu` mitgenommen | | `PlanGateScreen.tsx`, `PlanPreviewScreen.tsx` | gelesen |

## Antworten

1. **P9** hält in `requirementGap`, Karte, «Heute», Leistungsprofil, Planvorschlag und
   Empfehlung. Ausgeführt für Judo, Fussball, HYROX mit drei offenen Achsen:
   Profilreihenfolge, `focusDimension` = null, ohne Wahl keine Einheit (Judo, HYROX).
   Mit Wahl zählt die Klickreihenfolge im Block (gelesen). Die Empfehlung aus der
   Bibliothek nennt ohne Wahl weiter einen Plan, aber ohne Lückenbegründung.
   Ausnahmen: M6, M7, M8. «Preistext verspricht Rangfolge» (`offen.md`) trifft am
   Oberflächentext nicht mehr zu; nur der Kommentar `pricing.ts:138` sagt es noch.
2. **Kein Gesamtwert 0–100.** `overall`, `performanceScore`, Ausgewogenheit sind weg.
   Die 0–100-Darstellung im Sportprofil ist je Achse. Die drei Reiter führen je eine
   Bezugsgrösse; `strongest` bleibt innerhalb einer Gruppe.
3. **Besser/schlechter** kommt überall aus `change.ts` (`judgeDifference`);
   `coreStatement`, `startFocus`, `profilBezug` rechnen nicht selbst. «Bester Wert»
   ist keine Veränderungsaussage. Randfälle: nicht vergleichbar in Ordnung; gleicher
   Tag → `same_day`, kein Urteil; fehlender Messfehler → «noch nicht sagbar»;
   Zukunftsdatum wird wie jede Messung behandelt (kein Absturz; die Eingabesperre
   wurde nicht geprüft); **abgebrochen** fehlerhaft (M1, M2). `profilBezug`
   urteilt für Rückschritte mit `changeReport` ohne Literaturwert, sonst gilt
   `judgedChange` — zurzeit ohne Wirkung, weil beide Literaturwerte unbenutzbar sind.
4. **Doppelt: ja.** Rückschritt = «Entwicklungsmöglichkeit (Entwicklung)», offenes Ziel
   = «Entwicklungsmöglichkeit (Ziel)». Regelunterschiede: `staerken.ts` lässt zu alte
   Messungen und Ziele mit unklarer Variante weg und nennt Abbrüche; `Schwerpunkte`
   nicht. **Empfehlung:** eine Quelle (`staerkenProfil`) für Rückschritt und Ziele,
   ein Name. Wo die Stärkenlisten stehen (Analyse, Übersicht, Bericht), von den
   Schwerpunkten nur «Wieder zu testen» zeigen; im Leistungsprofil die volle Liste aus
   derselben Quelle. Die Entscheidung liegt beim Betreiber.
5. **Gelöschtes** (`performanceScore`, `missingAxesForScore`, `performanceBalance`,
   `biggestLever`, `leverage`, `largestGap`, `overall`, `EA_FORMULA`): in `src/` nicht
   mehr benutzt, Typprüfung grün. Schutzregeln bestehen weiter (`axesByBasis` für den
   Vergleich innerhalb einer Gruppe; «nicht gemessen ist nicht schwach»; Schwelle 3
   heisst jetzt `MIN_AXES_FOR_FINDINGS`). Die Energieformel steht im Oberflächentext.
6. **Keine neuen Referenzwerte.** Neu sind App-Festlegungen: 14 Tage (Wettkampf nah),
   90 Tage (Wiedereinstieg), 10 Minuten (Filter); `strongest` nutzt die vorhandene
   Grenze 50. Im Code gekennzeichnet, 14 und 90 Tage nicht an der Oberfläche.

## Urteil je Datei (`src/domain`)

| Datei | Urteil | Bemerkung |
|---|---|---|
| `analytics.ts` | bestanden | nur Entfernung |
| `analyticsCompare.ts` | bestanden | nur Entfernung |
| `availability.ts` | bestanden | Achsen in Profilreihenfolge, keine Hebel-Zahl |
| `coach.ts` | bestanden | Gesamtwert entfernt |
| `coachCopilot.ts` | bestanden | Zählung aus `status` (gelesen) |
| `coachRecommend.ts` | bestanden | M11 liegt in der Oberfläche |
| `coreStatement.ts` | **nicht bestanden** | M1, M9 |
| `flags.ts` | bestanden | Texte für beide Lagen vorhanden; erbt M1 |
| `health.ts` | bestanden | |
| `meaning.ts` | bestanden | Literaturwert gekennzeichnet (gelesen; zurzeit ohne Wirkung) |
| `performanceScore.ts` | bestanden | |
| `performanceView.ts` | bestanden mit Mängeln | M5, M6 |
| `plates.ts` | bestanden | gelesen |
| `profilBezug.ts` | **nicht bestanden** | M2, M3, M4 |
| `readableIds.ts` | bestanden | gelesen |
| `requirementGap.ts` | bestanden | |
| `scatter.ts` | bestanden | gelesen |
| `startFocus.ts` | **nicht bestanden** | M1, M10 |
| `testFilter.ts` | bestanden | gelesen, nicht gegen den Katalog gezählt |
| `trainingPlan.ts` | bestanden | nur Kommentar |

## Nicht geprüft

Gestaltung, Breiten, Schriftgrösse, axe, Tastatur, offline. Die acht Sprachen (nur
Vorhandensein einzelner Schlüssel). Die übrige Prüfsuite, auch die bestehenden
Abnahmefälle. Schwerpunktwahl am Bildschirm (keine Achse hat eine Einstufung).
Gruppenansicht am Bildschirm. Ob M1 schon in der Integration in anderer Form besteht.
Speicherlogik und `src/lib`. Trainingsregeln und ihre Quellen.
