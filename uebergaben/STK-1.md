# Übergabe Profil (STK-1, DEMO-1, Bedienmängel)

- STK-1: `cloud/b-staerken` 507a2466, gepusht. Basis basis-12. Befunde M1–M9 der ersten Prüfung behoben, lint/checkLocale/betroffene Fälle grün. Nächster Schritt: Nachprüfung Bewertung A.
  Offen: `evaluation.ts` goalOf wertet abgebrochene Messungen ausserhalb von staerken.ts weiter (M4-Ursache, Zuständigkeit klären). Viertelgrenze bei norm als Festlegung belassen (Prüfer: herausnehmen oder begründen; Koordination wollte automatisches Etikett).
  `abnahme-trainer-formeln:63` rot schon auf dem Ausgangsstand.
- DEMO-1: Zweig `cloud/b-demo-frisch` (ab basis-12), Arbeitsordner mit ungecommittetem Stand: `src/data/demoSeed.ts`, `tests/demo-frisch.spec.ts`. Lint und eigene Fälle grün; breiter Demo-Lauf läuft. Danach committen und pushen. Schon befüllte Demobestände behalten ihre alten Daten.
- `cloud/b-bedienung` 30f21b91, gepusht. Voller Lauf (Bau 0e9c5ae2): 6201 grün, 20 rot, 4 abgebrochen, 107 übersprungen, 10 nicht gelaufen. Rote Fälle noch nicht eingeordnet (bedienung.spec:13 erklärt: alter Bau).
- Danach laut Koordination: Prüfung `b-ganzzahlfelder`.
