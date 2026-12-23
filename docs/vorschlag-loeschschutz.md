# Vorschlag: Löschschutz am Server (zwei Reste der Kontolöschung)

Stand 23.12.2026. **Nicht gebaut, nicht gemessen.** Zusammen mit `VORSCHLAG-PERSON-LOESCHEN.md`
(Zweig `cloud/s-supabase`) als **eine** Freigabe gedacht: eine Migration, ein Einspielen.

## 1. Andere Geräte laden nach halber Löschung wieder hoch

**Heute:** Nur nach `auth_delete_failed`: Die Daten sind weg, die Anmeldung besteht, und jedes noch angemeldete
Gerät (auch mit alter App) schreibt seinen Stand zurück. Gelingt die Löschung ganz, kann niemand mehr schreiben.

**Vorschlag, kleinste Migration:**

- Tabelle `account_deletions(user_id uuid primary key references auth.users on delete cascade, started_at)`,
  RLS eingeschaltet, **ohne** Regeln: Die App liest und schreibt sie nicht direkt. Gelingt die Löschung ganz,
  verschwindet der Vermerk mit dem Konto.
- `delete_account_data` sperrt zuerst die Dokumente des Kontos, dann den Zähler in `sync_revisions` (dieselbe
  Reihenfolge wie `delete_person`, sonst Verklemmungen), setzt den Vermerk und räumt wie bisher.
- Ein Auslöser **vor Einfügen und Ändern** an `athlete_documents`, `athlete_series`, `health_entries`,
  `shared_checkins`, `plan_assignments` (Trainer): sperrt den Zähler, liest den Vermerk, lehnt mit `42501` ab.
  Ein Auslöser statt einer RLS-Regel, weil eine RLS-Regel einen gleichzeitig wartenden Schreibvorgang mit dem
  alten Stand durchlassen kann und Funktionen mit Sonderrechten sie umgehen. Löschen bleibt erlaubt.
- Zwei Funktionen für angemeldete Nutzer, nur für das eigene Konto: `my_account_deletion()` (ja/nein) und
  `resume_account()` (Vermerk entfernen, nur auf ausdrücklichen Tipp «Konto doch weiter nutzen»).

**Alte Apps:** Der Abgleich bricht bei der Ablehnung ab, die Daten bleiben auf dem Gerät, es geht nichts verloren.
Sie zeigen nur einen gescheiterten Abgleich und können die Sperre nicht aufheben: dafür neue App oder erneut löschen.

**Rückweg:** `delete_account_data` auf den Stand davor, Auslöser, beide Funktionen und die Tabelle entfernen. Nutzdaten
sind nicht betroffen. Die neue App muss fehlende Funktionen als «kein Vermerk» behandeln.

**Rest:** Wer die Sperre aufhebt, bekommt danach auch den Stand alter Geräte zurück. Das steht dann im Hinweistext.

## 2. Halb gelöscht **und** die Antwort geht verloren

**Heute:** Die App weiss nur «unklar», der Abgleich bleibt an und lädt wieder hoch.

- **Empfohlen (mit Migration oben):** Der Server lehnt das Wiederhochladen schon ab. Die App fragt beim nächsten
  Start mit Netz `my_account_deletion()`; bei «ja» behandelt sie es wie «halb gelöscht» (Abgleich aus, Meldung).
  Kein neuer Weg für Nutzer, nur ein Aufruf.
- **Ohne Migration möglich:** Bei «unklar» hält die App den Abgleich an, bis der Nutzer erneut löscht oder ihn
  selbst wieder einschaltet. Schützt nur dieses Gerät. Preis: Auch wenn nichts gelöscht wurde, ruht der Abgleich.

## Reihenfolge und Prüfung vor dem Einspielen

1. Eine Migration: `delete_person` und Löschschutz. Beide ändern keine vorhandenen Daten.
2. Danach die Funktion `delete-account` (unverändert nötig: keine neue Fassung für den Schutz), dann die App.
3. Vorher am lokalen Stapel: Schreiben gegen Löschen in beiden Reihenfolgen und ein Dauerlauf ohne Verklemmungen,
   alte App gegen neuen Stand, Rückweg.
