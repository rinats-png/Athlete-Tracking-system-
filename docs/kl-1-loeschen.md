# KL-1: Kontolöschung, getrennt auslieferbar (Serverteil)

**Nicht ausgeliefert. Die Freigabe erteilt der Betreiber gesondert.**

## Inhalt

Gegenüber `main` genau zwei Dateien der Funktion `delete-account`:

- `supabase/functions/delete-account/index.ts`
- `supabase/functions/_shared/stripe.ts` (wird je Funktion mitgebündelt; andere Funktionen bleiben, wie sie sind)

Keine Migration, keine Änderung an der App, an Preisen, Regeln oder Rechtstexten.

Behoben: Abbruch nach den Daten (nichts wirkt weiter: Kalender-Abo, Push, Gesundheitsverbindungen, leeres Team),
verlorene Antwort des Anmeldedienstes (drei Versuche, «schon weg» ist erledigt), zweites Fenster (beide «erledigt»),
Teaminhaber mit Mitgliedern (409 ohne jede Änderung, unmittelbar vor dem Löschen noch einmal geprüft),
laufende Abos und offene Kassen enden vorher.

## Nicht enthalten (braucht Änderungen an der App)

- Die App auf `main` meldet nach einem halben Abbruch «Es wurde nichts entfernt» und bei 409 nur einen allgemeinen Fehler.
- Ein zweites Gerät mit der App auf `main` kann nach einem halben Abbruch gelöschte Daten erneut hochladen.
- Ohne Migration B kann eine Anfrage, die während der Löschung unterwegs ist, noch eine Zeile schreiben.

Diese Punkte sind im neuen Stand der App (`cloud/b-laufmarke-p0`) bearbeitet, nicht auf `main`.

## Prüfen vor der Auslieferung

1. `npx playwright test tests/loeschen-abbruch-server.spec.ts --project=phone` (nachgebauter Server).
2. Lokaler Stapel (`supabase start`, vorher die Cron-Adresse neutralisieren) und `supabase functions serve`:
   ein Testkonto mit Kalender-Abo, Push-Eintrag und eigenem Team löschen; danach sind die Zeilen weg.
3. Stripe nur im Testmodus.

Schritt 2 und 3 sind **noch nicht gelaufen**.

## Ausliefern und zurücknehmen

- Vorher den Stand merken: `git log -1 --format=%H origin/main`.
- Ausliefern: `supabase functions deploy delete-account`.
- Zurück: in einem Arbeitsordner auf dem gemerkten Stand denselben Befehl ausführen. Es gibt keine Datenbankänderung,
  also nichts weiter zurückzusetzen. Bereits gelöschte Konten bleiben gelöscht.
- Danach beobachten: Funktionsprotokoll (`delete-account:`) und `security_events` (`account_deletion_blocked`).
