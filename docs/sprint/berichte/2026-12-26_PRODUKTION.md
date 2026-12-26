# Abschlussbericht Produktionsfreigabe (26.12.2026)

## Umgesetzt
- Eingespielt: die zwei freigegebenen SQL-Dateien (Berechtigungskorrektur, dann Sofortkorrektur), 14:06–14:08 UTC.
  Migrationsliste der Produktion: `20261226140657 zuordnung_fest`, `20261226140807 health_delete_withdraw`
  (andere Nummern als die Dateinamen; ein späteres `db push` spielte sie erneut ein. Abgleich nur mit Freigabe).
- App: Commit `e189058c8774a58dda28694b93bca3abdd2c7393`, Netlify-Deploy `6b2fca5b67ac6969f8678cb3`, live seit 14:09 UTC.

## Geprüft (unabhängig, Produktion nur lesend)
- Funktionen, 16 neue Trigger, Zeilenschutz und Rechte wie in den Dateien; alle Trigger aktiv.
- 43 Tabellen gegen die Sicherung: keine Zeile geändert oder fehlend. 4 Konten; keine Gesundheits- oder Trainerzeilen vorhanden.
- Live-Bau bytegleich mit dem Commit; Start, Anmeldemaske, Datenschutzseite, Offline-Start in Ordnung.
- Wechsel von der alten zur neuen App (lokal nachgestellt): Gerätebestand unverändert.
- Protokolle 14:00–14:22 UTC: ein 401/503 der Funktion `push`, das schon vor der Auslieferung regelmäßig vorkam (eigener Punkt).

## Nicht geprüft in Produktion
Anmeldung, Zwei-Geräte-Abgleich, Trainerzugriff, Löschen und Widerruf mit echtem Schreiben; iPhone/Safari, Firefox,
installierte App. Deshalb **keine fachliche Abnahme**.

Prüfung mit eigenen Testkonten und erfundenen Werten:
1. Gerät A anmelden, Gewicht eintragen; Gerät B anmelden: Wert da? Auf B ändern: auf A da?
2. Verschlüsselte Zweitschrift einrichten, zwei Einträge; einen auf A löschen: auf B weg und bleibt weg.
3. Eine Kategorie widerrufen: auf B leer, auch nach erneutem Abgleich.
4. Zweites Testkonto als Trainer verbinden: nur Freigegebenes sichtbar, nach Trennung nichts.

## Rückweg
1. App: in Netlify den Deploy `6ae8c8a86d99a4de06027bde` wieder veröffentlichen (Stand `d951eec98`, Gerätebestand bleibt).
2. Datenbank nur danach: die zwei Rückbau-Dateien (liegen beim Betreiber, nicht im Repository). Der Rückbau der
   Sofortkorrektur bricht bei geltenden Widerrufen ab.

## Sicherung
Schema `sicherung_20261225` in derselben Datenbank (nur `public`) und die verschlüsselte Außer-Haus-Sicherung beim
Betreiber. Das Schema enthält Personendaten ohne eigene Löschfrist: nach der Abnahme entfernen (eigene Freigabe).

## Folgepunkte
90-Tage-Aufräumen der Löschnachweise (läuft bisher nur beim nächsten Löschen); `push` 401/503; GitHub-Prüfung `gate`
rot wegen `npm audit` (seit November).
