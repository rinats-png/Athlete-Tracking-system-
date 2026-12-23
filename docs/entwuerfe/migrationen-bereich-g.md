# Migrationen aus Bereich G (Zahlung und Konto)

Stand 23.12.2026. **Keine davon ist als Migration angelegt oder irgendwo eingespielt.** Stufe 1 und 2 der
Kontofunktionen brauchen keine Migration.

| Name | Zweck | Abhängigkeit | Heutige App | Rückweg | Kann warten |
|---|---|---|---|---|---|
| Löschschutz (`docs/vorschlag-loeschschutz.md`, Zweig `cloud/b-zahlung-konto`); nicht gebaut | Nach halber Löschung schreibt kein Gerät zurück | `20261222100000_sync_revisions`; zusammen mit `delete_person` in eine Datei, gleiche Sperrreihenfolge | Abgleich bricht ab, Daten bleiben auf dem Gerät (aus dem Code gelesen, nicht gemessen) | `delete_account_data` zurück, Auslöser, 2 Funktionen, Tabelle entfernen | **ja**; bis dahin bleibt der Rest |
| Team-Übertragung (`docs/entwuerfe/team-uebertragung.sql`); Entwurf, lokal geprüft, unvollständig | Inhaber übergibt, Mitglied nimmt an | Teams, `entitlements`, `sync_revisions`; Entfernen der gesundheitsnahen Felder; Messung des Abgleichs; Oberfläche | Ohne Angebot keine Wirkung. Nach einer Übergabe: Bestandswechsel, **nicht gemessen** | 3 Funktionen und Tabelle entfernen. Vollzogene Übergaben macht das **nicht** rückgängig | **ja**; der Teamschutz wirkt ohne sie |
| Kulanz am Server; nicht geschrieben | `coach_product_of` und `has_coach_plan` lassen `past_due` N Tage ab Periodenbeginn gelten (Vorgabe 7, abschaltbar) | Entscheidung, Kulanz einzuschalten; dann `VITE_PAYMENT_GRACE=on` | Unverändert | Beide Funktionen auf den Stand davor | **ja**; aber **vor** dem Einschalten des Schalters |
