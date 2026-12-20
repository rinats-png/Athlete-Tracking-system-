# Gemeinsames Briefing R11 (für alle Teilagenten)

Projekt: KYDON, PWA für Leistungsdiagnostik und Training (React 19, Vite, Tailwind 4, localStorage, Supabase-Abgleich).
Hauptcheckout: /home/user/Athlete-Tracking-system- , Zweig `kydon-redesign` (Stand 077b5a8, R10 abgeschlossen).

## Pflichtlektüre (nur was du brauchst)
- CLAUDE.md (harte Regeln), docs/architecture.md §16–§21, docs/produktdoktrin.md, docs/offen.md
- docs/redesign.md (R0–R10, Redesign ist verbindlich; KEIN Redesign, keine Änderung der visuellen Identität)

## Harte Regeln (Auszug, verbindlich)
- Alles auf Deutsch (Doku, Kommentare, Bericht). Stil der umgebenden Dateien.
- Jeder Oberflächentext in allen 8 Sprachen (de en fr es nl da nb sv; `src/i18n/<l>.json` und `<l>.extra.json`), Prüfung `node scripts/checkLocale.mjs <lang>`.
- Fachlogik nur in `src/domain` (rein). Schemaänderung = Migration in `src/lib/store/schema.ts` + Version +1; keine destruktiven Änderungen, bestehende Nutzerdaten bleiben.
- Keine Referenzwerte, Grenzwerte, Formeln oder Trainingsregeln ohne Quelle; keine erfundene Genauigkeit. «Besser/schlechter» nur gegen den Messfehler (`src/domain/change.ts`).
- Keine neuen Bibliotheken. Keine Geheimnisse ins Repo. Preise, RLS, Rechtstexte und Nutzerdaten NICHT ändern (nur dokumentieren und als Entscheidung vorschlagen).
- Keine Modellnamen in Code, Commits oder Doku. Keine kostenpflichtigen externen Dienste. Kein Merge, kein Push, kein Deployment, keine Servermigration, keine Supabase-Schreibzugriffe.
- Tests nie entfernen, abschwächen oder überspringen.

## Wenn du Code änderst (nur in deinem Worktree)
- In deinem Worktree zuerst: `ln -s /home/user/Athlete-Tracking-system-/node_modules node_modules`
- Bau: `export VITE_TRAINING_PLAN=preview; while IFS='=' read -r k v; do [[ "$k" =~ ^[A-Z_]+$ ]] && export "$k=$v"; done < .env.example; npm run build`
- Prüffälle NUR gezielt, mit eigenem Port (der Rechner hat 4 Kerne und andere Agenten laufen parallel):
  lege eine UNVERSIONIERTE Datei `playwright.r11.config.ts` an:
  `import base from './playwright.config'; export default { ...base, use: { ...base.use, baseURL: 'http://127.0.0.1:<PORT>' }, webServer: { command: 'npm run preview -- --port <PORT> --host 127.0.0.1 --strictPort', url: 'http://127.0.0.1:<PORT>', reuseExistingServer: false, timeout: 180_000 } }`
  dann `npx playwright test -c playwright.r11.config.ts tests/<datei>.spec.ts --project=phone --workers=2`. Diese Datei NIE committen.
- `npm run lint` (tsc) vor jedem Commit. Kleine, geprüfte Commits auf DEINEM Worktree-Zweig, Nachricht deutsch, mit Abschluss:
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01B8JS5CYAPUiDUfS1QDEwqQ
- NICHT pushen. Im Abschlussbericht Zweigname und Commit-Liste nennen.
- Neue Prüffälle für jede Fehlerbehebung (Regression).

## Abschlussbericht an den Koordinator (kurz, deutsch)
1. Was geprüft, 2. gefundene Fehler nach Schwere (kritisch/hoch/mittel/niedrig) mit Datei:Zeile, 3. was behoben (Commits), 4. was offen und warum, 5. Betreiberentscheidungen, die wirklich nötig sind, 6. Testergebnisse mit Zahlen. Keine erfundenen Prozentangaben.
