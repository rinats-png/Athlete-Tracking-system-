# Übergabe Sitzung «Supabase und Abgleich», 23.12.2026, 19:00

**Ziel für die Nachfolge:** SRV-1 (docs/masterauftraege/12, A.4 und A.6). Nicht begonnen, kein Code.

**Fertig, Fremdprüfung offen:** `cloud/b-freigaben-seiten` `baf22536`, `cloud/b-push-menge` `c4247ad1`, Migration B `59860090` gemessen (9 von 9), gemeinsame Funktionen und Reihenfolge in [MIGRATIONEN-LISTE.md](MIGRATIONEN-LISTE.md), Rückfallfassung `770a6d40` (8 von 9, F4 rot).

**Befunde für SRV-1**
- Einwilligung: `health_entries` nimmt ohne Einwilligung an (201, B6). `entry_id` und Tabelle nennen keine Kategorie, der Inhalt ist verschlüsselt: Der Server kann nur «irgendeine geltende Zusage in `sensitive_consents`» prüfen, zuerst klären. Lesen, Löschen und Widerruf müssen frei bleiben.
- Alte Fassungen: [KONZEPT-ALTE-FASSUNGEN.md](KONZEPT-ALTE-FASSUNGEN.md), Variante B, `tests/real/abweisung.sql` und `abweisung.real.ts`. **Verworfen:** nur Schreiben sperren (Widerruf geht verloren, V3), RLS (Gerät hält das Konto für leer), alles sperren (V4). Die «frühere Schreibsperre» aus A.4 widerspricht V3, vor dem Bau klären.

**Stapel:** nur auf der Maschine dieser Sitzung. Neu aufbauen: [ABGLEICH-REAL.md](ABGLEICH-REAL.md) «Wiederholen»; Laufskripte in `tests/real/skripte/` (Pfade anpassen). Zuerst die Zeitpläne nach aussen abschalten.

**Danach offen:** Schlusslauf auf dem Endstand des Abgleichs, F4, W5 und X1 nach dessen Behebung, geteilte Check-ins in Seiten (Vorschlag im [Bericht](berichte/seitenweises-lesen-f3713e50.md)), Löschschutz für Einladung und Rolle nach B, Rolle Schritte 5 bis 7.
