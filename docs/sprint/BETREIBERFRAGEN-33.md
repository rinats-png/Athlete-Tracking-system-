# Die 33 Betreiberfragen vom 23.12.2026: Entscheidung und Stand

Fragen: `berichte/2026-12-23_1300-fragen.md`. Entscheidungen im Wortlaut:
`../masterauftraege/09-BETREIBERENTSCHEIDUNGEN-2312-1300.md`. **Entschiedenes wird nicht erneut vorgelegt.**
Stände: offen · in Arbeit · gebaut (Zweig) · geprüft · integriert · extern blockiert. Stand 14:15.

| Nr. | Entscheidung (kurz) | Wer | Stand |
|---|---|---|---|
| 01 | Kontolöschung vorrangig vorbereiten, `auth_delete_failed` und verlorene Antworten vollständig prüfen | Zahlung/Konto | gebaut (Zweig), Fremdprüfung läuft |
| 02 | nur belegte Perzentilbereiche | Referenzen | in Arbeit |
| 03 | Viertel in Worten ab 120 Personen bei echten Quartilen, keine Note | Referenzen, Gegenliste Bewertung | in Arbeit |
| 04 | Pratt-Gruppen empirischer Vergleich, wenn geeignet | Referenzen | in Arbeit |
| 05 | simulierte Perzentile als eigene Klasse «modellierte Referenz» | Referenzen | in Arbeit |
| 06 | sieben Tage Kulanz als einstellbarer Vorschlag, sofortige Nachricht | Zahlung/Konto | gebaut (Zweig), ausgeschaltet; serverseitig erst mit einer Migration |
| 07 | Folgen der Löschung für das Abo vorab erklären | Zahlung/Konto | gebaut (Zweig), Fremdprüfung läuft |
| 08 | Teamverlust verhindern, Eigentum übertragen | Zahlung/Konto | Verlust verhindert (Zweig), Übertragung im Entwurf |
| 09 | Ungesendetes verschlüsselt und kontogebunden | Supabase (Entwurf), Bau nach dem Abgleich | Entwurf fertig, braucht später eine Migration |
| 10 | `kydon.app` technisch vorbereiten, keine DNS-Änderung | Zahlung/Konto | Anleitung fertig (Zweig), nichts umgestellt |
| 11 | Formelpaket vergleichen | Formelabgleich | Paket abgerufen, Prüfsumme stimmt; Vergleich in Arbeit |
| 12 | Verlagsarbeiten weiter suchen | Wissenschaft 2 | geprüft: zum Schwimm-Stufentest nur eine Arbeit (24 Personen, ungeeignet), zum Rumpfdrehmoment keine freie Fassung |
| 13 | Methoden 17 und 20 nach Sicherheitsprüfung mit Hinweis frei, 63 nicht | Methoden, Prüfung Wissenschaft 1 | in Arbeit |
| 14 | getroffene Entscheidung umsetzen | Methoden | gebaut (Zweig) |
| 15 | Aufbewahrungskonzept zur gesonderten Freigabe | Supabase | Entwurf fertig, letzte Messung läuft |
| 16 | fehlende Migrationen lesend feststellen | Koordination | **erledigt**, siehe unten |
| 17 | TAAA: Tritte je Intervall, wenn das Original es trägt | Wissenschaft 2, Referenzen | geprüft: Original trägt es; Einbau in Arbeit |
| 18 | Lizenzanfragen vorbereiten, nicht senden | Referenzdatenbank 2 | Briefe fertig (`cloud/b-lueckenquellen`), Absender und Datum trägt der Betreiber ein; nichts versendet |
| 19 | Handballstudie und Rechte prüfen | Referenzdatenbank 2 | geprüft: laut Verlagsmeldung CC BY 4.0, Artikelseite noch von Hand zu bestätigen; nur Messfehler (n = 18), kein Vergleichswert |
| 20 | Altwerte bei der Anzeige neu ableiten, Original behalten | Korrekturen | gebaut (Zweig), Nachprüfung |
| 21 | ohne Last oder Strecke kein regulärer Vergleich, Nachtragen möglich | Korrekturen | in Arbeit |
| 22 | Beobachtungswerte zur Orientierung | Referenzen | in Arbeit |
| 23 | Strecke Pflicht bei neuen Messungen | Korrekturen | in Arbeit |
| 24 | Messfehler nur bei passender Gruppe, Methode, Gerät und Prüfer | Referenzen | in Arbeit |
| 25 | belegte Protokolle als Zusatzvarianten; vier Vergleiche zurückgewinnen | Wissenschaft 2, Referenzen | zweimal gelesen: drei von vier möglich, Farmers Carry nicht; Einbau in Arbeit |
| 26 | weitere Anfragen vorbereiten, nicht senden | Referenzdatenbank 2 | Briefe fertig wie bei 18; nichts versendet |
| 27 | Houtkamp-Rohdaten nach Lizenzprüfung | Referenzdatenbank 2 | geprüft: keine Lizenz gefunden, deshalb nicht geladen |
| 28 | Sprungprofil mit Vorbehalt, instabile Ergebnisse nicht deuten | Korrekturen | in Arbeit |
| 29 | Preistext «Erkenne deine Stärken und Entwicklungsmöglichkeiten.» | Korrekturen | in Arbeit |
| 30 | vier getrennte Zustände, Ruhetage gesammelt bestätigen | Training | Ruhetag gebaut (Zweig), Rest in Arbeit |
| 31 | Nachfragen nach 14 Tagen schliessen, nie als beschwerdefrei werten | Schutzregeln | in Arbeit |
| 32 | Beschwerden keiner nur angesehenen Einheit zuordnen | Schutzregeln | in Arbeit |
| 33 | falschen Platzhaltertext ersetzen | Korrekturen | in Arbeit |

Dazu: **Leistungsprofil** ohne Norm mit persönlicher Entwicklung und Zielerreichung als eigenen Ansichten
(Sitzung Leistungsprofil, in Arbeit); **Architekturprüfung des Abgleichs** (eigene Sitzung, `cloud/s-architektur`, in Arbeit).

## Zu 16: Was im ausgelieferten System fehlt

Am 23.12.2026 nur der Katalog gelesen (Namen von Tabellen, Funktionen, Rechten), keine Inhalte, keine Änderung.

Eingespielt ist alles bis `20261028100000_calendar_feed.sql`, auch `20261013110000_revoke_truncate_delete.sql`.
Es fehlen genau sechs Migrationen, alle vom 22.12.:

| Migration | Wo |
|---|---|
| `20261222100000_sync_revisions` | Integration |
| `20261222110000_new_user_identity` | Integration |
| `20261222120000_account_both` | Integration |
| `20261222130000_consent_cleared` | Abgleich-Zweig |
| `20261222140000_health_entries_touch_insert` | Abgleich-Zweig |
| `20261222150000_health_person_tombstone` | Abgleich-Zweig |

Die frühere Angabe «sieben» stimmte nicht. Das Verzeichnis der Migrationen im System endet am 25.09.2026, weil spätere
von Hand im SQL-Editor eingespielt wurden; entscheidend ist der Katalog. Auf allen Tabellen ist RLS eingeschaltet.
Die Serverfunktion `phrase` ist nicht eingespielt.
