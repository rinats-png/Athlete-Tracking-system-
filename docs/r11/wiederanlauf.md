# R11 – Wiederanlauf

Wenn die Sitzung neu startet oder der Kontext verdichtet wurde:

1. `git fetch origin kydon-redesign && git log --oneline -15` — was ist schon integriert?
2. `docs/r11/status.md` — Stand je Paket. `git worktree list` — laufende Teilzweige (Agenten-Worktrees
   unter `.claude/worktrees/`); fertige Zweige mit `git merge --no-ff <zweig>` integrieren, dann Lint und
   betroffene Prüffälle.
3. Briefing für Teilagenten: `docs/r11/agenten-briefing.md`.
4. Prüfwerkzeuge: Bau mit `VITE_TRAINING_PLAN=preview` und den Variablen aus `.env.example`; Prüffälle
   gegen den Produktionsbau mit eigener, unversionierter Playwright-Konfiguration (eigener Port).
   Volle Suite: `--project=phone --project=tablet --project=desktop --workers=3` (≈ 31 min).
5. Bildgenerierung: nur über das freigegebene Budget (30 Credits), Kosten vorher per Probelauf prüfen,
   Protokoll `design/redesign/r11/kostenprotokoll.md`.
6. Nie: Merge in `main`, Deployment, Servermigration, Preis-/RLS-/Rechtstextänderung ohne Rückfrage.
