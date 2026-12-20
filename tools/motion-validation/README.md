# tools/motion-validation — Prüfpipeline für reale Bewegungsdaten (R13)

Nur Entwicklung. Nichts hiervon gelangt in den Produktionsbau der App.
Rohdaten, Videos, Punktfolgen und Zwischenergebnisse liegen im gemeinsamen
Datenbereich `KYDON_DATEN` (Standard `/home/user/kydon-daten`), **nie** im
Repository. Ins Repository gehen nur aggregierte, anonyme Ergebnisse
(`docs/r13/`).

| Ordner | Inhalt |
|---|---|
| `lib/` | gemeinsame Hilfen, Auswahl mit Sperre der Testgruppe |
| `baseline/` | Ausgangsbasis R13.0 → `docs/r13/benchmark-baseline.json` |
| `importers/` | Formaterkennung, Datensatz-Adapter, Manifeste |
| `inference/` | Benchmark-Laufzeit: Chromium + echter KYDON-Code (`seite/appAdapter.ts` ist die einzige Stelle mit App-Code) |
| `statistics/`, `reports/` | Auswertung und aggregierte Berichte |
| `sources/`, `download/` | R13-D |
| übrige | Platz für spätere Pakete |

Ablauf und Aufrufketten: `docs/r13/datenpipeline.md`.

```bash
npm run motion:import -- --datensatz mydeadlift
npm run motion:extract -- --datensatz mydeadlift          # Entwicklungsgruppe
npm run motion:benchmark -- --datensatz mydeadlift        # nach Codeänderungen: neu auswerten ohne neue Erkennung
npm run motion:report -- --datensatz mydeadlift
npm run motion:extract -- --video /pfad/zum/video.mp4      # Einzelvideo
```

Die offizielle Testgruppe (und jedes Video ohne bekannte Gruppe) läuft nur mit
`--endtest` — erst zur Endbewertung.
