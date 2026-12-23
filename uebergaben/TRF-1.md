# Übergabe TRF-1 (Trainerfreigabe), nicht begonnen

**Grund:** Die Sitzung Korrekturen liegt weit über 5 Verdichtungen.

**Ziel:** `cloud/integration` 64f1592e, `docs/masterauftraege/12-BETREIBER-UND-NACHTSPRINT-2312-1900.md`, A.3: vier getrennte Freigaben, nichts vorausgewählt, Erklärung, Widerruf, Nachweis, unklare Bestandsfreigaben prüfen, Rechtstext in 8 Sprachen; Rechtsprüfung bleibt menschlich. Berührt A.6 (Einwilligung am Server): mit Sitzung Supabase abstimmen.

**Stand:** kein Code geändert, kein Zweig angelegt.

**Einstieg:** `src/features/coach/ConsentPanel.tsx`, `src/features/health/ConsentPanel.tsx`, `src/features/legal/texts.ts`, `supabase/migrations/` (letzte: 20261222120000_account_both.sql).

**Zu beachten:** Schema nur als Migration mit RLS; Migration nur isoliert testen.

**Nächster Schritt:** Bestand der heutigen Freigaben und ihre Vorauswahl erfassen, roten Prüffall schreiben.
