# Prüfprotokolle und Provenienz

App-Commit `9bc198d431d158727341a9be8fe00dde968bff45`. Erneute Prüfungen für die GitHub-Sicherung wurden an diesem Quellstand und am gebündelten Paket `index-BJYXrvd8.js` durchgeführt. Ältere Prüfbuilds und Vorher-Bilder bleiben mit ihrer tatsächlichen Herkunft bezeichnet. Tests verwenden synthetische Daten und beschränken den Netzwerkzugriff auf lokale Prüfserver.

## Weiterentwicklung ab `f1d034f` · Security Gate

Die Läufe [47694372257](https://github.com/rinats-png/Athlete-Tracking-system-/actions/runs/47694372257) und [47695770749](https://github.com/rinats-png/Athlete-Tracking-system-/actions/runs/47695770749) scheiterten bei `npm audit --audit-level=high`. Der zweite Runner meldete sechs mittlere, einen hohen und einen kritischen Befund. Build, Suche im Build und Browsertests wurden danach übersprungen.

| Befund | Korrektur im Sperrdateistand |
| --- | --- |
| React Router 7.18.3 mit Befunden zu serverseitigem Rendering, Deserialisierung und HTML-Escaping | `react-router-dom` und `react-router` 7.18.7. [GHSA-2rq8-3rm6-2w8f](https://github.com/advisories/GHSA-2rq8-3rm6-2w8f) · [GHSA-qhgm-jj2j-75wj](https://github.com/advisories/GHSA-qhgm-jj2j-75wj) · [GHSA-mjj8-rxh9-q8f5](https://github.com/advisories/GHSA-mjj8-rxh9-q8f5) |
| `cross-spawn` in der Workbox-/Glob-Kette, dazu Einträge für Glob und Minimatch | Workbox lädt unter 7.4.1 gezielt Glob 15.0.2. Diese Version benötigt `cross-spawn` nicht und zieht Minimatch 11.0.10. Der Override betrifft nur Workbox. [GHSA-w3gc-668g-rf8f](https://github.com/advisories/GHSA-w3gc-668g-rf8f) · [GHSA-c6wh-w8c3-cv3g](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g) · [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4) |
| i18next 24.2.3 | Upgrade auf 26.7.2 innerhalb der Peer-Anforderungen der vorhandenen React-Anbindung. [GHSA-6jcc-5g8w-32mx](https://github.com/advisories/GHSA-6jcc-5g8w-32mx) |
| Terser 5.51.2 | Reguläres Update der Sperrdatei auf 5.51.4. [GHSA-6jpm-p5cq-9q44](https://github.com/advisories/GHSA-6jpm-p5cq-9q44) |

Das Gate behält `npm ci`, die Audit-Schwelle und sämtliche Schritte. Der Testschritt baut separat mit synthetischem Fixture-Host und Testschaltern für vorhandene Abläufe. Der Chromium-Runner sperrt die DNS-Auflösung dieses Hosts. Die geprüften Routen reagieren über Playwright-Fixtures. Das Auslieferungspaket und dessen Geheimnissuche liegen weiter vor diesem Testschritt. Glob bleibt gezielt übersteuert, bis Workbox eine gepatchte Version selbst zulässt. Ein späteres Workbox-Update soll den Override neu bewerten und den Offline-Start erneut prüfen.

Eine frische Installation mit Node 22.23.5 und `npm ci` meldete `found 0 vulnerabilities` beim unveränderten Audit. Der lokale Vite-Build erzeugte einen Service Worker mit 420 Vorab-Cache-Einträgen für 414 eindeutige URLs. Ein Vergleich prüfte Kern-Assets und die bisherigen Ausnahmen für Testbilder, Modelle, MediaPipe und Sprachansagen. Die Geheimnissuche in Quelle und gebautem Paket war grün. Auf [GitHub](https://github.com/rinats-png/Athlete-Tracking-system-/actions/runs/47752577898) liefen nach der Korrektur Typprüfung, Sprachen, statische Richtlinienprüfung, Audit, Build und Geheimnissuche erfolgreich. Die Browser-Gesamtabnahme wird separat verfolgt.

Die Läufe auf dem Produktbranch wurden wiederholt nach rund 30 Minuten abgebrochen, unter anderem [46478840045](https://github.com/rinats-png/Athlete-Tracking-system-/actions/runs/46478840045). Die Browsertests verteilen sich deshalb auf je zwei Shards für Desktop und Phone. Bei einem Fehler läuft die restliche Matrix weiter. Der bisherige Status `gate` entscheidet erst nach den statischen Sicherheitsprüfungen und allen vier Browserjobs. Sein Erfolg verlangt beide vollständigen Ergebnisse. [Workflow](../../.github/workflows/security-gate.yml)

Der ungeteilte Lauf `47752577898` erreichte erneut das Zeitlimit. Für `0f08202` ergab ein lokaler Vergleich der Playwright-Sammlung exakt dieselben 4.288 Fälle mit und ohne Teilung. Der [erste geteilte GitHub-Lauf](https://github.com/rinats-png/Athlete-Tracking-system-/actions/runs/47754427816) bestand die statische Stufe. Die ersten beiden abgeschlossenen Browserteile meldeten jeweils 1.050 bestanden, 7 übersprungen und dieselben 15 Fehler. Weitere vorherige Prüferwartungen wurden im zweiten Teil sichtbar. Die Korrekturen prüfen die heute vorgesehenen Wege und Randbedingungen, unter anderem die fünf Hauptziele für Athleten, sechs für Trainer, den Profilzugang über Mehr, die beiden ATMOSPHERE-Druckfarben, nicht freigegebene Archivbilder und vergleichbare Griffkraftdaten mit dokumentiertem Gerät. Keine fachliche Schutzregel und keine Audit-Schwelle wurden gelockert.

Der lokale Phone-Teil 2/2 am Ausgangsstand dieser Regression meldete 1.052 bestanden, 18 fehlgeschlagen und 2 übersprungen. Die gezielten Wiederholungen prüften die identifizierten Fälle nach der Korrektur. Darunter waren 60 Vergleichsregressionen auf Desktop und Phone, 15 Einstiegs-/Diagnostikfälle, 18 Übungen-/Archivprüfungen, 21 unabhängige Fälle für Tagebuch, Testprotokoll, Ausreißer und Jahresrückblick sowie 15 gezielte Prüfungen für Navigation, Bericht, Datenimport, Abmelden, Kalender-Abo und Doktrin. Die Zahlen werden wegen möglicher Überschneidungen nicht addiert. Der vollständige GitHub-Wiederlauf ist ein eigener Nachweis.

Die Desktop-Hälfte des ersten geteilten Browserlaufs deckte außerdem einen veralteten Selektor für das zweispaltige Dashboard auf. Der korrigierte Test prüft die tatsächliche Kartenposition bei 810 Pixel Breite und bestand in Chromium mit Tablet- und Desktop-Profil. Der erweiterte lokale Wiederlauf zeigte zwei instabile Konto-Fixtures. Online verweigerte Anmeldung sperrt Push sowohl auf dem Anmeldebildschirm als auch bei bereits sichtbaren Einstellungen. Der Testserver für sensible Einwilligungen speichert Zustimmung und Widerruf jetzt über den Reload. Die vier fokussierten Wiederholungen dieser beiden Kontofälle bestanden auf Phone und Desktop.

## Weiterentwicklung ab `f1d034f` · Funktionsregression

| Paket | Ausgeführte Prüfung und Umfang |
| --- | --- |
| R01/R02 | 12 Chromium-Fälle mit bestehendem Wireformat gegen einen synthetischen Dienst und ein separater Chromium-Kontowechsel mitten im Abruf. Zusätzlich 18 Serien-/Store-Regressionsprüfungen und ein isoliertes PostgreSQL-16-Szenario mit vorhandenen Teamrichtlinien, Fremdzugriff, Widerruf und Versionsprädikat. [Sync-Vertrag und Prüfsetup](sync-vertrag.md) |
| R03/R04/R07 | Im integrierten Build `index-TVPpnA0_.js` 6 von 6 Chromium-Fällen, darunter Judo, 5 km und HYROX bis zum Termin beziehungsweise Testprotokoll, Gerätesuche, Zielbestätigung und manuelle Plananpassung. Separat 16 Empfehlungs-/Ausrüstungs- und 39 Adaptions-/Kalender-/Bibliotheksfälle. |
| R08 | 5 von 5 Chromium-Fällen am Vite-Build `index-Dlm4XEAo.js`, darunter konsistente Gegenläufigkeit über sechs Ansichten, Offline-Gerätewechsel und historischer Stichtag ohne später hinzugekommene Daten. |
| R09 | Zehn Chromium-Fälle auf Phone und Desktop zu Monatsgrenze, Anbieterausfall, alter Edge-Antwort, Zeitüberschreitung und Widerruf während einer Antwort. Alle zehn bestanden mit abgefangenen Antworten. Ein tatsächlicher Aufruf des Anbieters war kein Bestandteil. |
| R11–R14/R16 | Im integrierten Build 26 von 26 ausgewählte Chromium-Fälle über Kalender in Ortszeit, echte Überschneidung, Bibliothek, geplanten Abschluss, zweistufigen Start, Übungsauswahl und Offline-Wiederaufnahme. Separat bestand der Browserweg für Kopieren und Wiederherstellen einer Routine, ebenso der fehlgeschlagene Speicherzugriff mit erfolgreichem Retry ohne doppelten Eintrag. Die abschließende 8-von-8-Stichprobe prüfte zusätzlich die Tagebuchverknüpfung nach Satzkorrektur und den bestehenden automatischen Abgleich. |
| R21/R25 | Für denselben Build `index-cs6B6y-o.js` bestanden nach Wiederholung korrigierter Test-Fixtures 30 unterschiedliche Browserfälle über Chromium Phone, Chromium Desktop und WebKit Phone. Geprüft wurden unfreigegebene Medien, Fokus, Gesten, unterbrochene Schließanimation, verzögerte Animation und beide Reduced-Motion-Einstellungen. |
| R33 | Unabhängiger Vorherlauf 293 bestanden, vier Fehler und drei übersprungen. Fokussierte Wiederholungen prüften die Korrekturen und bestätigten auf der integrierten Fassung den geplanten Kraftstart, die Mehrfachauswahl und unterbrochenes Öffnen/Schließen. Details und verbleibende Reichweite stehen im [R33-Protokoll](r33-regression.md). |

Die Prüfläufe überschneiden sich. Die Zahlen werden deshalb nicht addiert. Die statische Prüfung und der lokale Datenbanktest belegen keinen vollständigen Test mit realen Supabase-Konten. Die fachliche Medien-, Dosis- und Geräteabnahme bleibt gesondert sichtbar. [Arbeitsliste](offene-arbeit.md)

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
