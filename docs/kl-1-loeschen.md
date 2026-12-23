# KL-1: Kontolöschung, getrennt auslieferbar (Server und App)

**Nicht ausgeliefert. Die Freigabe erteilt der Betreiber gesondert.**

## Inhalt

Gegenüber `main` genau zwei Dateien der Funktion `delete-account`:

- `supabase/functions/delete-account/index.ts`
- `supabase/functions/_shared/stripe.ts` (wird je Funktion mitgebündelt; andere Funktionen bleiben, wie sie sind)

Keine Migration, keine Änderung an Preisen, Regeln oder Rechtstexten. Die App-Änderungen stehen unten.

Behoben: Abbruch nach den Daten (nichts wirkt weiter: Kalender-Abo, Push, Gesundheitsverbindungen, leeres Team),
verlorene Antwort des Anmeldedienstes (drei Versuche, «schon weg» ist erledigt), zweites Fenster (beide «erledigt»),
Teaminhaber mit Mitgliedern (409 ohne jede Änderung, unmittelbar vor dem Löschen noch einmal geprüft),
vor dem Löschen beendet die Funktion die Abos und offenen Kassen, die sie beim
Anbieter findet (Grenzen unten).

## App-Teil (Linie `main`, alter Abgleich)

- **Halber Abbruch:** die Meldung sagt, dass die Serverdaten weg sind und das Anmeldekonto noch steht, auch wenn
  ein zweiter Anlauf scheitert. «Es wurde nichts entfernt» erscheint nur bei einer Ablehnung vor dem Löschen.
- **Verlorene Antwort:** die App fragt den Kontozustand beim Server. Konto weg: erledigt, Gerät wird geleert.
  Vermerk am Konto: halb gelöscht. Sonst: «offen», ohne Behauptung.
- **Zweites Gerät oder Fenster:** Abgleich, Gesundheitsabgleich und -freigabe, Check-in-Freigabe und
  Push-Einträge laden nichts hoch, sobald der Server `data_deleted` meldet. Der Abgleich fragt vor jedem
  Schreibblock erneut (`src/lib/supabase/accountState.ts`).
- **Zweites Fenster:** wird der Bestand in einem Fenster entfernt, schreiben die anderen nichts mehr und beginnen neu.
- **Kassen ohne Kunden:** die Funktion sucht offene und in den letzten vier Tagen bezahlte Kassen auch über die
  Konto-Kennung, weil `create-checkout` auf `main` keinen Kunden kennzeichnet. `cloud/b-kasse` ist dafür nicht nötig.
- **Ältere Abos:** zusätzlich Suche beim Anbieter nach der Konto-Kennung (zwei Käufe derselben Stufe).
- **409 Teaminhaber:** eigene Meldung mit dem nächsten Schritt. Kommt das Nein erst, nachdem Abos beendet sind
  (jemand tritt währenddessen bei) oder scheitert danach ein Schritt, sagt die Funktion `subscriptions_ended` und
  die App nennt es.
- Ist der Kontozustand nicht abfragbar, behauptet die App weder «nichts entfernt» noch eine Löschung.

## Grenzen

- Der Schutz greift nur auf Geräten, die den **neuen App-Stand geladen** haben. Ein zweites Gerät mit dem alten
  Stand kann weiter hochladen.
- Scheitert serverseitig das Setzen des Vermerks (steht im Protokoll), werden andere Geräte nicht gebremst.
- Ein bereits laufender Schreibblock wird nicht unterbrochen; ohne Migration B nimmt die Datenbank ihn an.
- Ein halb gelöschtes Konto gleicht nicht mehr ab, bis die Löschung abgeschlossen ist. Will der Mensch es doch
  weiter nutzen, muss der Betreiber den Vermerk entfernen; die App bietet dafür nichts an.
- Lädt der Inhaber während der Löschung neu ein und jemand tritt zwischen letzter Teamprüfung und Löschen bei,
  verliert dieses Mitglied das Team ohne Meldung. Schliessen lässt sich das nur in der Datenbank (Migration).
- Die Suche nach Kassen liest alle offenen und die jüngsten bezahlten Kassen des Stripe-Kontos, höchstens 2000 je
  Art; darüber wird nichts gelöscht und der Fall steht in `security_events`. Am echten Anbieter ist sie nicht geprüft.
- Hängt ein Schreiben des eigenen Abgleichs während eines halben Abbruchs, kann ein Dokument liegen bleiben; der
  zweite Anlauf entfernt es.
- Eine Kasse, die ein zweites Fenster anlegt, nachdem die offenen Kassen gelesen sind, bleibt zahlbar; ein daraus
  entstehendes Abo beendet der Webhook auf `main` nicht. Der Betreiber muss es beim Anbieter kündigen.
- Schreibt ein zweites Fenster im selben Augenblick, in dem das erste räumt, kann der Bestand wieder daliegen.
- Die Abo-Suche des Anbieters hinkt etwa eine Minute nach.
- Nach vollständiger Löschung bleibt der lokale Bestand auf anderen Geräten liegen.
- Ist die Sitzung abgelaufen und das Konto schon weg, sagt die App «Sitzung abgelaufen».
- Die Wege Gesundheitsabgleich und -freigabe haben keinen eigenen Prüffall.

## Prüfen vor der Auslieferung

1. Nachgebauter Server, mit Platzhalter-Projekt im Bau (kein echter Dienst, alle Aufrufe werden abgefangen):

   ```bash
   VITE_SUPABASE_URL=https://pruef.supabase.co VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_pruef \
   VITE_CHECKIN_SHARE=on npx playwright test tests/loeschen-app.spec.ts tests/loeschen-abbruch-server.spec.ts --project=phone
   ```

   Vorher darf kein Vorschau-Server auf Port 4173 laufen, sonst wird ein alter Bau geprüft.
2. Lokaler Stapel (`supabase start`, vorher die Cron-Adresse neutralisieren) und `supabase functions serve`:
   ein Testkonto mit Kalender-Abo, Push-Eintrag und eigenem Team löschen; danach sind die Zeilen weg.
3. Stripe nur im Testmodus.

4. Von Hand mit dem lokalen Stapel, zwei Browserfenster desselben Testkontos: halben Abbruch erzwingen, im
   zweiten Fenster «Jetzt abgleichen» (Meldung, keine neuen Zeilen), dann erneut löschen.

Schritte 2 bis 4 sind **noch nicht gelaufen**.

## Ausliefern und zurücknehmen

- Vorher den Stand merken: `git log -1 --format=%H origin/main`.
- Ausliefern: `supabase functions deploy delete-account`.
- Zurück: in einem Arbeitsordner auf dem gemerkten Stand denselben Befehl ausführen. Es gibt keine Datenbankänderung,
  also nichts weiter zurückzusetzen. Bereits gelöschte Konten bleiben gelöscht.
- Danach beobachten: Funktionsprotokoll (`delete-account:`) und `security_events` (`account_deletion_blocked`).

### App

- Reihenfolge: **erst die Funktion, dann die App.** Ohne die neue Funktion fehlt der Vermerk, der andere Geräte bremst.
- Die App wird mit dem Zusammenführen nach `main` ausgeliefert (Netlify); das ist ein eigener, freizugebender Schritt.
- Zurück: den App-Commit mit `git revert` zurücknehmen und erneut ausliefern. Schema und lokaler Bestand sind
  unverändert. Die Funktion kann dabei stehen bleiben.
