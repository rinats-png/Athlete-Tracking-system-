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
7. Welle 2 ist verdrahtet (Commits 42d9065, 2991f4c, 65917e7):
   - Kalibrierung (R12.7) liegt dauerhaft im Store (`useCalibrations`, Schema v49), `calibrationStore.ts` ist entfernt.
   - Feedback-Vergleich mit früheren Einheiten (R12.8) liest `toPastSets`/`motionHistory` (R12.9); Zusatzlast geht über `setStrain`.
   - Biomechanik-Sammler (R12.6) läuft in `CameraCounter.tsx` mit und liefert Merkmale an Satzzusammenfassung und Bewegungsdaten
     (nur Seitenzählung; Frontzählung nicht verdrahtet).
   - Gemeinsamer Vertrag: `src/domain/biomech/types.ts` (nur additiv geändert).
   Noch offen aus Welle 2: R12.2b (Befunde aus R12.3, bringt R12.3-Zweig und neue Matrix mit), R12.16 Teil 1 (Leistung),
   R12.12b (Sprung speichern). Danach R12.3-Matrix neu rechnen (`KYDON_NO_SERVER=1 MOTION_MATRIX=1 npx playwright test
   tests/motion/matrix.spec.ts --project=phone --workers=1`, ≈ 8 min) und R12.16 Teil 2 (Kamera öffnen/schließen,
   Modellwechsel, Akku und Wärme über den Prüfmodus, Sammler-Kosten).
8. Welle 3: R12.18 unabhängige Abschlussprüfung erst, wenn alle Pakete zusammengeführt sind; danach volle Suite
   und `docs/r12/abschlussbericht.md`, `offene-punkte.md`.
9. **R12.19** (Auftrag `docs/r12/auftrag-r12-19.md`, Aufteilung a–g dort unten). Gestartet auf 7c50d0c:
   R12.19a Skelett im Livepfad, 2D/räumlich/adaptiv, Perspektivstufen (Port 4322, Doku `raeumlich.md`);
   R12.19b Verwechslungen und Kennzahlen (Port 4323, Doku `kennzahlen.md`); R12.19c Tempo, Vorzeichen, danach
   Referenzwiederholungen (Port 4324, Doku `tempo.md`). Zuerst R12.16 Teil 2 und die technischen Reste zusammenführen,
   dann den Agenten a–c `git merge kydon-redesign` melden (c wartet für Teil 2 auf die Reste). Danach R12.19d
   (Pixel-Prüfablauf, USB-Anleitung) und R12.19e (Laufwinkel 3/7, kompakte Speicherung, Worker-Vergleich,
   Vorabspeicher) starten. Zum Schluss f (Integrationsprüfung), g (unabhängige Abschlussprüfung, Gesamttest, Bericht).
10. Betreiberentscheidungen 20.12. (`docs/r13/entscheidungen-2026-12-20.md`): zusätzlich gestartet auf 090cfa7 –
    R12.19d Pixel Weg A (4341), R12.19e GPU-Leck/Belastung/Restpunkte (4342), R12.19h Auslieferungsprüfung (4340),
    R12.19i Biomechanik-Abweichungen (4343). Nach dem Merge von R12.19a: d, e, i zum `git merge kydon-redesign` auffordern.
