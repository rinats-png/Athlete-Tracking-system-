# R12 – Wiederanlauf

Wenn die Sitzung neu startet oder der Kontext verdichtet wurde:

1. `git fetch origin kydon-redesign && git log --oneline -20` — was ist integriert?
2. `docs/r12/status.md` (Stand je Paket) und `docs/r12/aufgabenregister.json` (Besitz, Port, Basis, Zweig).
3. `git worktree list` — laufende Agenten-Worktrees unter `.claude/worktrees/`. Fertige Zweige mit
   `git merge --no-ff <zweig>` integrieren; Sprachdateien bei Konflikten JSON-weise zusammenführen
   (`scripts/mergeLocale.py`), dann `npm run lint`, `checkLocale` für 7 Sprachen, betroffene Prüffälle.
4. Briefing für Teilagenten: `docs/r12/agenten-briefing.md`. Neue Worktrees gehen immer vom aktuellen
   integrierten Stand aus; Basis-Commit im Register notieren.
5. Prüfwerkzeuge (R12.0):
   - Bau: `scripts/pruefbau.sh <verzeichnis>` (Variablen aus `.env.example`, `VITE_TRAINING_PLAN=preview`).
   - Prüfen: `KYDON_DIST=<verzeichnis> KYDON_PORT=<port> npx playwright test …`.
   - Reine Fachlogik: `KYDON_NO_SERVER=1 npx playwright test …` (kein Bau, kein Server).
   - Volle Suite: `--project=phone --project=tablet --project=desktop --workers=2` (≈ 60 min bei Last).
6. Zurückgestellt: Betreiberentscheidungen A1–A18. Nie: Merge in `main`, Deployment, Servermigration,
   Supabase-Schreibzugriff, Preis-/RLS-/Rechtstextänderung, Bildcredits, kostenpflichtige Dienste.
7. Nach Welle 2 vom Koordinator zu verdrahten (die Agenten halten es bis dahin nur im Speicher):
   - Kalibrierung (R12.7, `src/features/workout/calibrationStore.ts`) → Store-Methoden aus R12.9 (Schema v49).
   - Feedback-Vergleich mit früheren Einheiten (R12.8) → Lesefunktionen aus R12.9.
   - Biomechanik-Sammler (R12.6) → `CameraCounter.tsx` → Satzzusammenfassung (R12.9) und Feedback (R12.8).
   - Gemeinsamer Vertrag: `src/domain/biomech/types.ts` (nur additiv geändert).
   Danach R12.3-Matrix neu rechnen (`KYDON_NO_SERVER=1 MOTION_MATRIX=1 npx playwright test tests/motion/matrix.spec.ts
   --project=phone --workers=1`, ≈ 8 min) und R12.16 Teil 2 (Kamera, Welle 2, Akku und Wärme über den Prüfmodus).
8. Welle 3: R12.18 unabhängige Abschlussprüfung erst, wenn alle Pakete zusammengeführt sind; danach volle Suite
   und `docs/r12/abschlussbericht.md`, `offene-punkte.md`.
