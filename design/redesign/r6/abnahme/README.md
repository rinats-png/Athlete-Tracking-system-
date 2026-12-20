# Abnahmebelege R5 nach R6 (19.12.2026)

- `bogen/` — Kontaktbögen (je 12 Bilder, 390 × 844): `athlete-{light,dark}-1…8`, `coach-{light,dark}-1`
  aus `mockups/redesign-alle.spec.ts`, `zusatz-{light,dark}-*` aus `mockups/redesign-zusatz.spec.ts`
  (leerer Bestand, Dialoge, Belegschublade, Orb 1280, Hinweise, Testtag, Admin).
- `ergebnis/` — je Lauf: erreichte Adresse, Überschrift, seitlicher Überlauf, Fehler (`routen-*.json`,
  `zusatz-*.json`), Überlauf je Sprache (`sprache-<lang>-<breite>.json`).

Die Einzelbilder (44 MB) liegen nicht im Repo; sie entstehen mit
`SHOTS=<ordner> npx playwright test -c playwright.mockups.config.ts mockups/redesign-alle.spec.ts --project=phone`
(im selben Befehl `.env.example` und `VITE_TRAINING_PLAN=preview` setzen).
