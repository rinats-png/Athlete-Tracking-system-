# Offen: Vereinsverwaltung (AP-12, P12-09)

Stand: 22.12.2026. **Nur Entwurf.** Benannte Gruppen und Rechte je Gruppe
brauchen neue Felder im Bestand (Schema und Version), Regeln im Abgleich
(`src/domain/sync*`, `src/lib/supabase`) und für Rechte neue Zugriffsregeln.
Nichts davon ist gebaut.

## Was ohne Schemaänderung gebaut ist

- Als Gruppe gilt die Sportart im Profil: Filter (auch weitere Sportarten) in
  Athletenliste, Gruppentest, Kiosk, Testtag, Vergleich und Testtagsbericht.
- Gruppenbericht und Heatmap je Hauptsportart.
- Mehrfachaufnahme mit Sportart für alle neuen Personen.

Damit nicht möglich: zwei Gruppen derselben Sportart (U15/U18, Trainingszeiten),
Trainer, die nur ihre Gruppe sehen, Bericht je selbst benannter Gruppe.

## Entwurf in zwei Stufen

**Stufe 1 — benannte Gruppen (nur Bestand, keine neuen Rechte)**

- `StoredData.groups: { id, name, disciplineId | null, createdAt }[]`, höchstens 50.
- `athlete.groupIds: string[]` (höchstens 10). Zuordnung an der Person, damit Löschen
  und Abgleich je Person greifen.
- Migration mit Version +1: beide Felder leer.
- Abgleich: Gruppen je Kennung zusammenführen, Löschmarke wie bei Testtagen;
  Zuordnung je Person. Prüffälle für zwei Geräte.
- Oberfläche: derselbe Filter bekommt «Gruppe» neben «Sportart»; Testtag und
  Berichte nutzen ihn unverändert.

**Stufe 2 — Rechte je Gruppe (Server)**

- Heute arbeiten alle Trainer eines Teams im ganzen Bestand des Inhabers
  (`20260925110000_teams.sql`, `can_use_pool`). Eine Sicht nur auf die eigene
  Gruppe verlangt, dass der Bestand je Person getrennt auf dem Server liegt;
  RLS allein über das eine Dokument kann das nicht.
- Braucht: Aufteilung des Dokuments, Tabelle Gruppenmitgliedschaft mit RLS in
  derselben Migration, Neuprüfung von Einwilligung und Datenschutztext.

## Zu entscheiden (Betreiber)

| Nr. | Frage | Empfehlung |
|---|---|---|
| 1 | Stufe 1 bauen? | Ja, wenn Vereine Zielkunde sind; ein eigenes Paket, weil der Abgleich betroffen ist |
| 2 | Stufe 2 bauen? | Erst bei belegtem Bedarf |
| 3 | 250 Athleten liegen über der grössten Trainerstufe (Coach Club: 150, `src/data/pricing.ts`) | Vereinsstufe oder Grenze bewusst so lassen |
