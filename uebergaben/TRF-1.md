# Übergabe TRF-1 an die Gegenprüfung

**Stand:** `cloud/b-trainerfreigabe` 98706272, Basis `cloud/integration` 64f1592e. Gebaut, nicht abgenommen.

**Änderung:** Migration `20261223190000_plan_share_consent.sql` (Vorgabe aus, `share_details_confirmed_at`, `plan_share_events` mit RLS, `set_plan_shares`), planAssign.ts, AssignmentShares, PlanOffersPanel, Texte in 8 Sprachen, Datenschutzerklärung de/en (es gibt sie nur in zwei Sprachen).

**Nachweis:** roter Fall 1. Commit; danach trainerfreigabe, planAssign, kalenderErinnerung, legal, trainingAudit (85) und abnahme-training, a10Maengel (41) grün (Telefon); lint, RLS-Prüfung, Geheimnissuche ohne Befund; npm audit 4 moderat (nicht durch TRF-1). DB-Teil: `TRF_DB_URL=postgresql://postgres@127.0.0.1:<Port>/postgres`, Postgres mit Gerüst, nicht der echte Stack. Ohne Variable wird er übersprungen.

**Rest:** Rechtsprüfung; Aufbewahrung des Nachweises; Übersetzungen ungeprüft; Migration B (`a_refuse_deleted`) darf Widerruf nicht blockieren (an Sitzung Supabase gemeldet); voller Lauf erst auf Integrationsstand.
