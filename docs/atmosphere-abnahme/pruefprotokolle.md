# Prüfprotokolle und Provenienz

App-Commit `9bc198d431d158727341a9be8fe00dde968bff45`. Erneute Prüfungen für die GitHub-Sicherung wurden an diesem Quellstand und am gebündelten Paket `index-BJYXrvd8.js` durchgeführt. Ältere Prüfbuilds und Vorher-Bilder bleiben mit ihrer tatsächlichen Herkunft bezeichnet. Tests verwenden synthetische Daten und beschränken den Netzwerkzugriff auf lokale Prüfserver.

## Erneute Prüfung bei der GitHub-Sicherung

- TypeScript mit `npm run lint`, alle acht Sprachprüfungen, statische Richtlinienprüfung und Geheimnissuche liefen erfolgreich am gesicherten Quellstand.
- Die Quell- und Historiensichtung prüfte neue Dateien und Blob-Versionen auf Geheimnismuster, Nutzerdatenauszüge und Archiv-/Build-Dateien. Die Worktree-Diff der späteren Dokumentationsabgabe betrifft ausschließlich `docs/`.
- Im fokussierten Paketbuild-Lauf mit Chromium-Phone wurden Gerätewechsel und Offline-Fragen, unmittelbare Lauf-/Pausenzeiten, Version 48 → 49, synthetischer Mehrgeräte-Vertrag, Benchmark/Retest, HYROX, gemischter Player, Kiosk-Kontext, Decoder und Import erneut geprüft. 56 Fälle bestanden. Zwei per Feature-Flag übersprungene Importbrowserfälle bestanden im anschließenden Lauf mit `VITE_TRAINING_PLAN=preview` (2/2). Die Dateinamen, erwarteten Status und tatsächlich beobachteten Einzelresultate stehen in der [Prüfdatendatei](prueflaufe.json).
- Drei getrennte frische Browserkontexte ermittelten die tatsächlichen übertragenen Body-Bytes bis zur sichtbaren Anmeldung, bis Heute und mit installiertem Offline-Cache. [Downloadmessung](downloadgroesse.md)

## Historische Integrationsprüfungen

| Nachweis | Build/Umfang | Ergebnis und Grenze |
| --- | --- | --- |
| Vorher-Matrix | TERRA `a8cbe2a` | Chromium 34/34. WebKit 26/27 im ersten Lauf, betroffene Admin-Testantwort im isolierten Wiederlauf 1/1. |
| Bestehende Regression | Vorher und `index-CnrGHLH2.js` | Vorher 112/112. ATMOSPHERE zunächst 111/112. Testergebnis eines alten Protokoll-Fixtures ohne Gerätebeleg in korrigierter Fixture erfolgreich nachgeprüft. |
| Routen/Featureinventar | TERRA und integrierter ATMOSPHERE-Build | Vorher 95, nachher 99 Routerzuordnungen. 96 direkt geöffnet, ein fehlender Testtag, eine Admin-Umleitung und ein erwarteter Fallback. |
| Layout, Theme, Locale und Offline | `index-CnrGHLH2.js` | 38/38 Chromium und 29/29 WebKit nach Fixture-Korrektur. Breiten 360–1440, Querformat, Sprache, Tastatur, Zoom-Näherung, Lade-/Fehlerzustand und realer Offline-Kaltstart in Chromium. |
| Neue Hauptabläufe | `index-CnrGHLH2.js` | Erst 9/10. Einklappbarer HYROX-Kontext im gezielten Wiederlauf geöffnet und Pfad bestätigt. |
| Abschluss | `index-nHgtt2Sl.js` | 3/3 für vollständige 24 Einheiten/8 Wochen, atomaren Quotenfehler und EMOM mit korrigierbarer Intervallaufgabe. |
| Paketbuild | `index-BJYXrvd8.js` | TypeScript/Vite erfolgreich; 420 Einträge im SW. Fortschrittsanzeige 6/6 in Chromium und 6/6 in WebKit. |
| Datenauswertung | Fachlogik, zusätzlich zwei Chromium-Browserkontexte | 233 Domänenfälle und 2 Browserfälle. Gemeinsames Urteil bei Gerätewechsel, Reps, fehlende Alterseingabe, Gegenläufigkeit und sichere Modellantworten. |
| Import | Lokales Produktionsformat | Je 8 Chromium/WebKit, darunter zwei Browserwege zum Import mit kontrollierten Grenzen. Anbieter oder OCR nicht Bestandteil. [A5-Protokoll](import.md) |
| Benchmark/Synchronisierung | Lokale Browserantworten und Fachdaten | 7 neue und 38 bestehende Prüfungen. Daten bleiben lokal beziehungsweise werden im bestehenden Wireformat 48 geprüft. [A5/A6-Protokoll](benchmarks-wettkampf.md) |
| Video, Fuel, HRV, Trainer | Fachlogik, Browser und synthetischer lokaler Clip | 90 bestehende Trainer/Fuel/HRV/Import-Prüfungen, 73 bestehende Medienfälle und 1 Skip, sechs zusätzliche E2E-Fälle. Separater Wiederanlauf nach Modellabbruch dokumentiert. [A8/A9-Protokoll](video-trainer.md) |

Prüfblöcke können sich überschneiden. Die Zahlen werden deshalb nicht zu einer Gesamtzahl addiert. Existierende produktive Accounts, Zahlungen, Backend-Freigaben, echte Geräte oder Nutzerakzeptanz wurden nicht aus den synthetischen Testfällen abgeleitet. Der vorherige Audit-Lauf für Produktionsabhängigkeiten meldete einen hohen und drei mittlere Befunde in der React-Router-/i18next-Kette ohne angebotenen Fix für den geprüften Lockfile-Stand. [Offenes Paket R35](offene-arbeit.md)

## Dateien und Wiederholung

- [Fallprotokolle](prueflaufe.json) enthalten Bezeichnung, Browserrolle, Zustand, Ergebnis und gegebenenfalls Laufzeit. Gegenprüfer können Hashes der damaligen Ausgangsprotokolle vergleichen. Roh-HTML, Page-Snippets, Testkonten, Sessionzustände und Laufzeitpfade wurden weggelassen.
- [Routeninventar](routeninventar.md) und [maschinenlesbarer Pfadvergleich](routeninventar.json) belegen den Ort und die Reichweite des Routensmokes.
- [Bildmanifest und Build-Hashes](bild-validierung.json) enthalten 186 Vorher-nachher-Paare und 24 zusätzliche Aufnahmen. Die Galerie enthält 180 Nachher-Bilder aus dem integrierten Build, 12 aus dem Abschlussbuild und 18 aus dem Paketbuild. Der ursprüngliche Download enthält die Bilddateien, Rohprotokolle und Prüfprogramme. Das Repository erhält das textbasierte Prüfmaterial und die Hashes.
- Die ursprünglichen Berichte liegen ergänzend im Repository. [Integration und Abnahme](../kydon-atmosphere-integration.md) · [Verifikation der Prüfbauten](../atmosphere-verification.md) · [Fachprüfungen und Intelligence](../kydon-atmosphere-intelligence.md)

Fach- und Browserregressionen liegen unter `tests/`. Die [lokale Prüfkonfiguration](playwright.local.config.mjs) startet den vorab erzeugten Build auf Loopback. Sie verwendet einen blockierenden Proxy für externe Anfragen und einen synthetischen Kontokontext aus den vorhandenen Test-Fixtures. Live-Tests benötigen ein zugelassenes isoliertes Konto-/Backend-Setup und bleiben bis dahin offen.

```bash
npm ci
npm run lint
for lang in de en fr es sv da nb nl; do node scripts/checkLocale.mjs "$lang"; done
npm run audit:policies
npm run audit:secrets
VITE_DEMO_MODE=true VITE_TRAINING_PLAN=preview \
  VITE_SUPABASE_URL=https://kydon-stub.supabase.co \
  VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_localfixture \
  VITE_BILLING=off VITE_RACE_WEATHER=on VITE_CHECKIN_SHARE=on \
  VITE_AI_PHRASE=on VITE_PLAN_ASSIGN=on npm run build
VITE_TRAINING_PLAN=preview npx playwright test \
  -c docs/atmosphere-abnahme/playwright.local.config.mjs --project=chromium-phone \
  tests/atmosphereIntelligence.spec.ts tests/workout-benchmarks.spec.ts \
  tests/workoutBoard.spec.ts tests/universalWorkout.spec.ts \
  tests/stationContext.spec.ts tests/videoFrames.spec.ts \
  tests/sync-series.spec.ts tests/athleteDeletion.spec.ts
```

Der dokumentierte Wiederlauf nutzte das bereits zuvor vermessene Bündel und dieselben Test-Fixtures. Bei fehlendem Playwright-Chromium ist ein lokal installiertes Chromium über `CHROMIUM` wählbar. Ein realer Betriebskontext ist separat abzunehmen. [Download und lokaler Messaufbau](downloadgroesse.md)
