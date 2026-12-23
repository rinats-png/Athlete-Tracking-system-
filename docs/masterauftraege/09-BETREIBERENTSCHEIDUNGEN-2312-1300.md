# KYDON – Betreiberentscheidungen und Nachsteuerung, 23.12.2026, 13:00

Wortlaut des Betreibers. Weggelassen sind nur der Ablageort des Formelpakets und die Zeilen zu Modellnamen
(Regeln des Repositorys). Die Nummern beziehen sich auf `docs/sprint/berichte/2026-12-23_1300-fragen.md`.
Alle Entscheidungen sind verbindlich; was hier entschieden ist, wird nicht erneut vorgelegt.

Arbeite ohne Unterbrechung weiter.

## A. Externes Formelpaket – sofort

Dateiname: KYDON-Formelvergleich-V2.zip, Grösse: 207606 Byte,
SHA-256: `bb118e320f3f5bb34e6c66f5077759725159eeffb0fb7a75d066f0d942f82efe`

Bestätige Abruf, Dateigrösse und Prüfsumme unmittelbar.

Bearbeite anschliessend CLAUDE.md (des Pakets) vollständig. Vergleiche die 342 eigenen Rechenwege, 54 Registereinträge
und 100 extern geprüften Kennzahlenschlüssel.

Erstelle eine vollständige Zuordnungsmatrix. Keine ungeprüfte Übernahme externer Befunde.

## B. Synchronisation – höchste Priorität

Starte zusätzlich eine unabhängige Architekturprüfung.

Untersuche, ob die wiederkehrenden Datenverlustfälle gemeinsame strukturelle Ursachen haben.

Prüfe insbesondere: Versionsverwaltung je Datensatz · Atomare Schreibvorgänge · Optimistische Nebenläufigkeitskontrolle ·
Idempotente Wiederholungen · Konflikterkennung · Löschvermerke · Offline-Warteschlangen · Kontowechsel ·
Veraltete Clientversionen · Gleichzeitige Änderungen auf zwei bis fünf Geräten · Verlorene und verspätete Serverantworten ·
Prozessabbrüche zwischen jedem Speicherschritt · Abweichende Geräteuhren · Wiederherstellung aus Sicherungen

Formuliere verbindliche, automatisiert prüfbare Datenintegritätsregeln.

- Kein stiller Datenverlust.
- Keine Wiederherstellung widerrufener Gesundheitsangaben.
- Keine kontenübergreifende Sichtbarkeit.
- Keine stille Überschreibung konkurrierender Änderungen.
- Keine Duplikate durch Wiederholungen.
- Kein erfolgreicher Abgleichstatus bei unvollständiger Übertragung.

Mindestens 2000 neue reproduzierbare Zufallsdurchläufe auf dem endgültigen Stand. Zusätzlich gezielte Prüfungen
sämtlicher bekannten Fehler gegen echtes lokales Supabase.

Bei strukturellen Problemen zuerst einen belastbaren Korrekturvorschlag erstellen. Kein unkontrollierter Neubau.

## C. Wissenschaftliche Entscheidungen

- 02: Nur belegte Perzentilbereiche anzeigen.
- 03: Sprachliche Quartil-Einordnung ab 120 Personen zulassen, wenn aussagekräftige Quartile und passende Gruppen vorliegen. Keine künstlichen Noten.
- 04: Pratt-Gruppen bei geeigneter Datenbasis als empirischen Vergleich kennzeichnen.
- 05: Simulierte Perzentile getrennt als modellierte Referenzen führen. Keine ungeprüfte Normfreigabe.
- 12: Verlagsarbeiten weiter recherchieren.
- 17: TAAA-Test um Tritte je Intervall ergänzen, sofern das Originalprotokoll dies fachlich trägt.
- 19: Handballstudie und Nutzungsrechte prüfen.
- 20: Fehlerhafte Altwerte bei Anzeige korrekt neu ableiten. Gespeicherte Originalwerte erhalten.
- 21: Fehlende Last oder Strecke bis zur Ergänzung vom regulären Vergleich ausschliessen.
- 22: Passende publizierte Beobachtungswerte zur Orientierung ohne Noten, Rang oder diagnostische Freigabe zulassen.
- 23: Strecke bei relevanten neuen Tests als Pflichtfeld.
- 24: Messfehler nur bei passender Population, Messmethode und nachvollziehbarer Geräte- und Prüferzuordnung verwenden.
- 25: Wissenschaftlich belegte Protokolle als zusätzliche Testvarianten implementieren, sofern sinnvoll.

Prüfe insbesondere die Rückgewinnung der vier entfallenen Fremdvergleiche durch passende zusätzliche Testprotokolle.

Bestehende Testvarianten und Altdaten erhalten. Varianten getrennt auswerten. Keine Erhebung körperlicher Reife.
Abweichende Versuchszahlen transparent kennzeichnen.

- 27: Houtkamp-Rohdaten nach Lizenzprüfung untersuchen.
- 28: Sprungprofil mit Vorbehalt, ohne Bestleistung und Ziel. Mathematisch instabile Ergebnisse nicht regulär interpretieren.

## D. Produkt und Training

- 13: Methoden 17 und 20 nach erfolgreicher technischer und fachlicher Sicherheitsprüfung mit Hinweis freigeben. 63 bis zur Fachprüfung zurückhalten.
- 14: Bereits getroffene Entscheidung umsetzen.
- 29: Preistext ändern in: „Erkenne deine Stärken und Entwicklungsmöglichkeiten.“
- 30: Durchführung, Belastung null, Ruhetag und fehlende Dokumentation als unterschiedliche Zustände behandeln. Gesammelte Bestätigung vergangener Ruhetage ermöglichen. Keine Vorauswahl, sichtbare Tagesliste und Rückgängig. Trainerübertragung nur mit ausdrücklicher Freigabe.
- 31: Unbeantwortete Nachfragen nach 14 Tagen schliessen. Fehlende Antworten niemals als Beschwerdefreiheit werten.
- 32: Beschwerden keiner lediglich angesehenen Einheit automatisch zuordnen.
- 33: Unzutreffenden Platzhaltertext ersetzen und Herkunft, Gültigkeitsbereich und Grenzen der Werte erläutern.

Das Leistungsprofil darf nicht dauerhaft leer bleiben. Persönliche Entwicklung und Zielerreichung müssen als eigenständige,
verständliche Darstellungen verfügbar sein, auch wenn keine externe Norm vorliegt.

## E. Technik und Betrieb

- 01: Kontolöschung mit höchster Priorität vorbereiten. Zusätzlich auth_delete_failed und verlorene Serverantworten vollständig prüfen. Keine irreführenden Erfolgsmeldungen oder Fehlermeldungen.
- 06: Sieben Tage Kulanz als konfigurierbaren Vorschlag vorbereiten. Sofortige transparente Benachrichtigung.
- 07: Folgen einer Kontolöschung für Abonnements vorab erklären.
- 08: Teamverlust verhindern und Eigentumsübertragung anbieten.
- 09: Ungesendete Daten kontogebunden verschlüsselt sichern. Schlüsselverwaltung und Wiederherstellung prüfen.
- 10: Einrichtung von kydon.app technisch vorbereiten.
- 11: Formelpaket siehe Abschnitt A.
- 15: Aufbewahrungskonzept zur gesonderten Freigabe vorbereiten.
- 16: Fehlende Datenbankmigrationen lesend feststellen.
- 18 und 26: Lizenzanfragen vollständig vorbereiten. Noch nichts versenden.

Keine produktiven Änderungen, keine DNS-Änderungen, keine Migrationen und keine externen Nachrichten ohne gesonderte Freigabe.

## F. Arbeitsorganisation

Maximale sinnvolle Parallelisierung fortsetzen. Freie Sitzungen unmittelbar mit sinnvollen Aufgaben belegen.
Doppelte Arbeit und konkurrierende Änderungen verhindern. Unabhängige Prüfer erhalten keine vorgegebenen Ergebnisse.
Priorität für tatsächlich integrierte und nachgeprüfte Arbeitspakete gegenüber weiteren isolierten Teilständen.

## G. Bericht um 19:00 Uhr

Zusätzlich berichten:

- Erfolgreicher Abruf des Formelpakets
- Ergebnis des externen Formelvergleichs
- Ergebnis der Architekturprüfung
- Neue und geschlossene Datenverlustfälle
- Anzahl integrierter und abnahmefähiger Pakete
- Fortschritt der 33 Betreiberfragen
- Zurückgewonnene wissenschaftliche Vergleichsmöglichkeiten
- Funktionsfähigkeit des persönlichen Leistungsprofils
- Tatsächlich aktive Worker und deren Aufgaben
- Wartende Prüfungen und konkrete Engpässe
- Aktualisierte Fertigstellungsprognose

Ab jetzt nur noch tatsächlich neue Betreiberentscheidungen vorlegen. Bereits entschiedene Punkte dauerhaft dokumentieren
und nicht erneut zur Entscheidung stellen.

Eigenständig weiterarbeiten.
