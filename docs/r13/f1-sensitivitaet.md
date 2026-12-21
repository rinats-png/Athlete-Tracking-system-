# F1 · Sensitivität der Zyklus-Ruhe-Schwelle

Stand: 21.12.2026 · Status: **nicht durchgeführt** (Blocker unten) · Maschinenlesbar: [`f1-sensitivitaet.json`](f1-sensitivitaet.json)

## Festgehaltener Ist-Stand (nicht verändert)

`src/domain/cycleStability.ts`, Stand dieses Commits (30ded73):

- `STABILITY_ROM_FACTOR = 2` (Umfang knapp unter dem Doppelten des Mindestumfangs)
- `STABILITY_SOURCE_JUMP_DEG = 12`, `STABILITY_SOURCE_JUMP_SHARE = 0.25`
- `STABILITY_MIN_EFFICIENCY = 0.8`, `STABILITY_MIN_REVERSALS = 2`, `STABILITY_TURN_DEG = 6`

Keine dieser Werte wurde geändert. Es wird **keine** Schwelle festgelegt; diese Datei enthält nur den Stand und das Hindernis.

## Warum keine Sweep-Zahlen

1. Die Entscheidung `isUnstableCycle` braucht je Zyklus die Merkmale Umfang, Quellensprung, Weglänge und Richtungswechsel. Diese Größen werden im Ergebnis der Zählung **nicht** gespeichert. Nur für F1 existieren sie, aus einer Instrumentierung der Prüfkopie (`belege.json`, Fall F1).
2. Ein Sweep braucht daher einen instrumentierten Zähllauf über die 131 Entwicklungsvideos (über das Gate, unter `flock /home/user/kydon-daten/_rechenlauf.lock`). Der Zähler ist TypeScript mit Pfad-Alias `@/`; dafür fehlt in dieser Umgebung ein gebündelter Lauf (`node_modules` nicht installiert).
3. In dieser Sitzung wurde der Zugriff auf die Punkt- und Ergebnisdateien nicht über das Gate abgeschlossen. Ein direkter Shell-Lesezugriff wurde durch die Berechtigungsprüfung abgelehnt und nicht wiederholt.

## Vorgehen für die Nachholung (Empfehlung)

- Bündel des Zählers in einer Prüfkopie (nicht in `src/`), Instrumentierung der Stabilitätsmerkmale je Zyklus.
- Pro Zyklus notieren: Umfang, Quellensprung, Weglänge, Richtungswechsel, Ausgangsurteil.
- Offline-Auswertung je Schwellenkombination: Zahl der Zyklen, die „unruhig“ würden, und Abweichung zur Sollzahl je Video (Ausschlüsse getrennt).
- Gültig nur, solange die Zählung je Zyklus unabhängig ist: Eine Verwerfung kann den Folgezustand ändern. Diese Näherung ist zu dokumentieren.

## Entscheidung

Keine. Die Schwelle bleibt wie sie ist. Eine Empfehlung folgt erst nach der Nachholung.
