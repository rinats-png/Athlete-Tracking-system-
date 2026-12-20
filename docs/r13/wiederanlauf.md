# R13 – Wiederanlauf

1. `git log --oneline -20` auf `kydon-redesign`; `git worktree list` (laufende Agenten unter `.claude/worktrees/`).
2. `docs/r13/status.md` (Pakete), `docs/r13/auftrag.md`, `docs/r13/nachtrag-werkzeuge.md`; R12.19 parallel: `docs/r12/wiederanlauf.md` Punkt 9.
3. Daten liegen **nur** in `/home/user/kydon-daten/` (gemeinsam, nie im Repo): `README.md` dort beschreibt Struktur;
   Zwischenergebnisse `_ergebnisse/`, Werkzeug-venv `_venv/`, DVC-Cache `_dvc-cache/`, gelesener Fremdcode `_fremdcode/`.
   Der Container ist flüchtig: Daten sind über die Download-Skripte (`npm run motion:download`) mit Prüfsummen wiederherstellbar.
4. MyDeadlift-Testgruppe (60 Videos, 2 Personen) bleibt bis zur Endbewertung gesperrt (`--endtest`).
5. Reihenfolge der Zusammenführung: R12.19a/b/c und R13-D/P/R/W wie sie fertig werden; vor jedem Merge prüfen, dass
   nichts Neueres überschrieben wird; danach `npm run lint`, checkLocale, betroffene Prüffälle; Daten nie mitcommitten
   (`git status` prüfen). Dann R13-A, M, B, S starten; zum Schluss R12.19f/g und R13-Q.
