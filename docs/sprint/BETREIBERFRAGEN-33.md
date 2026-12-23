# Die 33 Betreiberfragen vom 23.12.2026: Entscheidung und Stand

Fragen: `berichte/2026-12-23_1300-fragen.md`. Entscheidungen im Wortlaut:
`../masterauftraege/09-BETREIBERENTSCHEIDUNGEN-2312-1300.md`. **Entschiedenes wird nicht erneut vorgelegt.**
Stände: offen · in Arbeit · gebaut (Zweig) · geprüft · integriert · extern blockiert. Stand 23.12., 17:45.

| Nr. | Entscheidung (kurz) | Wer | Stand |
|---|---|---|---|
| 01 | Kontolöschung vorrangig vorbereiten, `auth_delete_failed` und verlorene Antworten vollständig prüfen | Zahlung/Konto | einfache Serverfunktion und Einspielanleitung zweimal unabhängig geprüft (Ja, auch bei Abbruch und zwei Geräten), Freigabe um 19:00 vorgelegt; neue Fassung mit Löschschutz: ein Fehler offen, Datenbankänderung noch Entwurf |
| 02 | nur belegte Perzentilbereiche | Referenzen, Design | Vergleichswerte Teil 1 integriert; Punktwert im Design überall entfernt (Zweig), Prüfung Ja, wird nachgeführt |
| 03 | Viertel in Worten ab 120 Personen bei echten Quartilen, keine Note | Referenzen | integriert; 364 Gruppen zweimal unabhängig bestimmt |
| 04 | Pratt-Gruppen empirischer Vergleich, wenn geeignet | Referenzen | integriert: nicht geeignet, bleibt Orientierung (das Original sagt nicht, wie die Tabelle entstand) |
| 05 | simulierte Perzentile als eigene Klasse «modellierte Referenz» | Referenzen | integriert als eigene Klasse «modelliert» |
| 06 | sieben Tage Kulanz als einstellbarer Vorschlag, sofortige Nachricht | Zahlung/Konto | gebaut (Zweig), ausgeschaltet; serverseitig erst mit einer Migration |
| 07 | Folgen der Löschung für das Abo vorab erklären | Zahlung/Konto | gebaut (Zweig), hängt an der App-Seite von 01 |
| 08 | Teamverlust verhindern, Eigentum übertragen | Zahlung/Konto | Verlust verhindert (Zweig), Übertragung im Entwurf |
| 09 | Ungesendetes verschlüsselt und kontogebunden | Supabase (Entwurf), Bau nach dem Abgleich | Entwurf fertig, braucht später eine Migration |
| 10 | `kydon.app` technisch vorbereiten, keine DNS-Änderung | Zahlung/Konto | Anleitung fertig (Zweig), nichts umgestellt |
| 11 | Formelpaket vergleichen | Formelabgleich, Gegenprüfung Regression | abgeschlossen: 342 Wege, 54 Einträge, 100 Schlüssel verglichen, 13 neue Fehler gefunden, alle behoben und integriert; unser Verzeichnis umfasst jetzt 379 Wege |
| 12 | Verlagsarbeiten weiter suchen | Wissenschaft 2 | geprüft: zum Schwimm-Stufentest nur eine Arbeit (24 Personen, ungeeignet), zum Rumpfdrehmoment keine freie Fassung |
| 13 | Methoden 17 und 20 nach Sicherheitsprüfung mit Hinweis frei, 63 nicht | Methoden, Prüfung Wissenschaft 1 | gebaut (Zweig), nicht wählbar; Mängel behoben, neues Urteil läuft; offen ist, ob eine KI-Prüfung als fachliche Sicherheitsprüfung genügt; 63 bleibt gesperrt |
| 14 | getroffene Entscheidung umsetzen | Methoden | integriert |
| 15 | Aufbewahrungskonzept zur gesonderten Freigabe | Supabase | Entwurf fertig, wartet auf Rechtsprüfung und gesonderte Freigabe |
| 16 | fehlende Migrationen lesend feststellen | Koordination | **erledigt**, siehe unten |
| 17 | TAAA: Tritte je Intervall, wenn das Original es trägt | Wissenschaft 2, Referenzen | gebaut (Zweig `cloud/b-referenzen-3`): Tritte je Intervall mit Orientierungsvergleich, Prüfung läuft |
| 18 | Lizenzanfragen vorbereiten, nicht senden | Referenzdatenbank 2 | Briefe fertig (`cloud/b-lueckenquellen`), Absender und Datum trägt der Betreiber ein; nichts versendet |
| 19 | Handballstudie und Rechte prüfen | Referenzdatenbank 2 | geprüft: laut Verlagsmeldung CC BY 4.0, Artikelseite noch von Hand zu bestätigen; nur Messfehler (n = 18), kein Vergleichswert |
| 20 | Altwerte bei der Anzeige neu ableiten, Original behalten | Korrekturen | integriert |
| 21 | ohne Last oder Strecke kein regulärer Vergleich, Nachtragen möglich | Korrekturen | gebaut (Zweig), Nachbesserung |
| 22 | Beobachtungswerte zur Orientierung | Referenzen | integriert |
| 23 | Strecke Pflicht bei neuen Messungen | Korrekturen | gebaut (Zweig), Nachbesserung |
| 24 | Messfehler nur bei passender Gruppe, Methode, Gerät und Prüfer | Referenzen | geprüft: 10 Tests, bei keinem passen Gruppe, Methode, Gerät und Prüfer ohne Weiteres |
| 25 | belegte Protokolle als Zusatzvarianten; vier Vergleiche zurückgewinnen | Referenzen | gebaut (Zweig `cloud/b-referenzen-3`): Unterarmstütz und 10RM zurück, dazu Cooper, 5-10-5 und TAAA; Mehrfachsprung ruht (keine Altersgrenze in der Quelle), Farmers Carry endgültig nein; vier Vergleiche mit gesetzter Altersgrenze entfallen |
| 26 | weitere Anfragen vorbereiten, nicht senden | Referenzdatenbank 2 | Briefe fertig wie bei 18; nichts versendet |
| 27 | Houtkamp-Rohdaten nach Lizenzprüfung | Referenzdatenbank 2 | geprüft: keine Lizenz gefunden, deshalb nicht geladen |
| 28 | Sprungprofil mit Vorbehalt, instabile Ergebnisse nicht deuten | Korrekturen | gebaut (Zweig) als Unsicherheitsrechnung, Nachbesserung |
| 29 | Preistext «Erkenne deine Stärken und Entwicklungsmöglichkeiten.» | Korrekturen | gebaut (Zweig), Nachbesserung des Pakets |
| 30 | vier getrennte Zustände, Ruhetage gesammelt bestätigen | Training | gebaut (Zweig `cloud/b-ruhetag-2`), Mängel behoben, Endurteil läuft; Übertragung an Trainer erst mit den Einladungen |
| 31 | Nachfragen nach 14 Tagen schliessen, nie als beschwerdefrei werten | Schutzregeln | gebaut (Zweig), Mängel behoben, neues Urteil läuft |
| 32 | Beschwerden keiner nur angesehenen Einheit zuordnen | Schutzregeln | gebaut (Zweig), Mängel behoben, neues Urteil läuft |
| 33 | falschen Platzhaltertext ersetzen | Korrekturen | gebaut (Zweig), Nachbesserung des Pakets |

Dazu: **Leistungsprofil** ohne Norm mit persönlicher Entwicklung und Zielerreichung als eigenen Ansichten
(gebaut, liegt im gemeinsamen Designstand); **Architekturprüfung des Abgleichs** (`cloud/s-architektur`, abgeschlossen: kein Neubau, aber gemeinsame Ursachen; Umsetzung läuft).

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
