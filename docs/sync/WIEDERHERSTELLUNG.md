# Wiederherstellungsprobe und Schemaverträglichkeit 48 → 58

Stand: 26. Dezember 2026. Geprüft wurde die verschlüsselte Datensicherung vom 26.12.2026 auf einem frischen lokalen Stapel
(Datenbank, Anmeldedienst, Schnittstelle) in einem Netz ohne Ausgang. Kein Zugriff auf die Produktion, keine Änderung am Produkt.
Klartext lag nur im Arbeitsspeicher und ist vernichtet. Hier stehen nur Zahlen, keine Inhalte.

**Kurz:** Die Daten lassen sich vollständig und inhaltsgleich zurückspielen. Eine vollständige Wiederherstellung des Betriebs ist damit
allein nicht möglich: Schlüssel und Einstellungen fehlen, siehe Abschnitt 2. Die Migration auf Format 58 verliert auf dieser Kopie nichts.

## 1. Zurückspielen

Schema: die 46 Migrationen der ausgelieferten App (`d951eec9`). Beim Einspielen waren die Auslöser aus, damit Zeitstempel bleiben.

| Prüfung | Ergebnis |
|---|---|
| Tabellen und Spalten | 45 von 45 Tabellen, keine Spalte fehlt auf einer Seite (zwei berechnete Spalten der Anmeldung rechnet die Datenbank selbst) |
| Zeilen | 961 von 961, je Zeile normalisiert und per Prüfsumme verglichen: alle gleich |
| Beziehungen | 61 Fremdschlüssel nachgeprüft, 0 verwaiste Zeilen |
| Konten | 4 von 4: Kennung, Anbieterzeile und Kennwort-Prüfwert vollständig; der Anmeldedienst liest alle vier |
| Anmeldung mit Kennwort | mit einem erfundenen Konto auf demselben Weg belegt (gesichert, gelöscht, zurückgespielt, angemeldet; falsches Kennwort abgewiesen). Mit den echten Konten nicht versucht: Kennwörter sind unbekannt |

Zu beachten beim Ernstfall:

- **Zähler nachstellen.** Der Stand der Zähler ist nicht gesichert. `push_log` stand nach dem Einspielen auf 1, die höchste Nummer ist 5: Ohne `setval` scheitern die nächsten Einträge.
- Vorgabezeilen der Migrationen (Testkatalog) vor dem Einspielen entfernen, sonst stehen sie doppelt oder das Einspielen scheitert.
- Laufende Anmeldungen sind nicht gesichert: Alle melden sich neu an.

## 2. Was nicht in der Datensicherung steht

| Bestandteil | Aus dem Repository? | Bemerkung |
|---|---|---|
| Schema, Beziehungen, Funktionen, Auslöser, RLS, Rechte im Schema `public`, Auslöser an der Anmeldung | ja | 46 Migrationen laufen ohne Fehler durch. Ob die Produktion genau so aussieht, ist nur für Tabellen und Spalten belegt; dafür fehlt ein Schemaabzug |
| Rollen und Grundrechte der Plattform | vom Anbieter | kommen mit einem neuen Projekt |
| Migrationshistorie | nein | Die Liste der Produktion endet bei `20260925160845`, eine Nummer, die es im Repository nicht gibt. 14 Dateien haben höhere Nummern |
| Storage | 3 Behälter samt Regeln ja | laut Auftrag 0 Dateien, darum kein Verlust; hier nicht nachprüfbar |
| 10 Cron-Aufträge | ja | 5 davon rufen fest die heutige Projektadresse auf. In jedem anderen Projekt zuerst abschalten, dann anpassen |
| 3 Vault-Einträge (Push-Schlüsselpaar, Cron-Geheimnis) | **nein** | Geht das Push-Paar verloren, müssen alle Push neu einschalten |
| 9 Edge Functions | Quelltext ja | Welche Fassung läuft und welche ohne Anmeldeprüfung eingerichtet ist, steht nur in der Doku; eine `config.toml` fehlt |
| Geheimnisse der Functions (Zahlung, KI-Anbieter, Dienstschlüssel, Herkunft) | **nein** | nur Namen im Quelltext |
| Auth-Einstellungen (Adressen, E-Mail-Versand und -Vorlagen, Kennwortregeln) | **nein** | nur teilweise beschrieben |
| Signaturschlüssel der Anmeldung | **nein** | neuer Schlüssel: alle melden sich neu an, die App braucht neue Zugangswerte |
| Weitere Anmeldetabellen (Sitzungen, Zweitfaktor) | nein | im Export nicht enthalten |
| Umgebungswerte der Auslieferung | **nein** | beim Hoster |

Nicht auf dem Server und darum in keiner Sicherung: Eingaben, die noch auf einem Gerät warten, und gesundheitsnahe Angaben ohne Einwilligung.
Die Tabelle der Einwilligungen ist leer; solche Angaben bleiben dann mit Absicht auf dem Gerät. Eine der drei Tagebuchzeilen ist auf dem Server ohne Werte,
was dazu passt. Die Phrase für Gesundheitsangaben kennt nur der Mensch; heute liegt keine solche Zeile vor.

## 3. Migrationen auf der Kopie

| Prüfung | Ergebnis |
|---|---|
| 18 fehlende Migrationen von `cloud/integration` in Nummernfolge | ohne Fehler; alle 961 Zeilen unverändert. Neu: je 3 Zeilen in `athletes` und `profiles` für Konten, denen sie fehlten |
| `revision`, `sync_revisions` | 5 Datensätze, Nummern 1 bis 5 lückenlos, Zähler 5 |
| `person_uid` | bleibt bei der vorhandenen Person leer. Das ist so festgelegt (`null` heisst unbekannt) und kein Fehler |
| Sofortkorrektur zuerst (`20261224130000`), die 17 übrigen später | ohne Fehler; das Schema ist danach gleich wie in Nummernfolge (Abzug verglichen, 0 Unterschiede) |
| Rückbau von `20261224130000` | ohne Fehler; Schema gleich wie vorher, Daten gleich |
| Serverprüfungen `tests/real/serverschutz/` auf dieser Kopie | `pruefung.mjs` 25 bestanden, 1 ausgelassen; `entscheidungen.mjs` 27 bestanden, 1 ausgelassen. Die echten Zeilen blieben unberührt |

**Nicht blind nachspielen.** Die Dateien mit höherer Nummer als `20260925160845` erneut über den bestehenden Stand auszuführen, scheitert bei zweien
(`20260930100000`, `20261005100000`) und setzt eine Funktion der Kontolöschung auf eine ältere Fassung zurück. Zuerst die Migrationsliste der Produktion mit
dem tatsächlichen Schema abgleichen und berichtigen (`supabase migration repair`), erst dann einspielen.

## 4. Dokument 48 → 58

- Alle zehn Stufen (49 bis 58) einzeln durchlaufen; ab jeder Zwischenstufe entsteht dasselbe Ergebnis. Nichts abgewiesen, nichts beiseitegelegt.
- Vorher und nachher: 3 Testergebnisse, 2 Trainingsblöcke mit 84 Einheiten, 1 Körperwert, 2 Beurteilungen, 3 Tagebuchtage, 1 Einheit. Kein bestehendes
  Feld ist verändert, fünf neue leere Felder kommen dazu. Kennungen gleich und eindeutig.
- Gegenprobe mit erfundenen Personen: Laborwerte, geltende und widerrufene Einwilligung bleiben je bei ihrer Person.

## 5. Abgleich der Apps gegen die Kopie

Node-Lauf mit dem unveränderten Quelltext der drei Fassungen gegen den echten Stapel. Die Steuerung aus der Oberfläche ist nachgebildet; ein Browserlauf war es nicht.
Alles Gelöschte und alle Gesundheitsangaben sind erfunden, denn die Sicherung enthält davon nichts.

| Fall | Neue App (58) | Sofortkorrektur (48) |
|---|---|---|
| Gerät aktualisiert, zweimal abgeglichen | vollständig, keine Fragen, zweiter Lauf schreibt nichts | vollständig, keine Fragen; schreibt das Dokument bei jedem Lauf neu |
| Neues, leeres Gerät | holt alles. Zeigt 2 statt 3 Tagebuchtage: der Tag ohne Werte wird nicht angezeigt, seine Zeile bleibt | holt alles |
| Doppelte Personen oder Einträge, verwechselte Personen | keine | keine |
| Person auf Gerät 1 gelöscht, Gerät 2 mit alter App | bleibt gelöscht, auch auf Gerät 2 | bleibt gelöscht |
| Einzelnes Ergebnis gelöscht, Gerät 2 hat es noch | bleibt im Konto gelöscht; Gerät 2 fragt nach der Aktualisierung | bleibt im Konto gelöscht; Gerät 2 meldet einen Konflikt |
| Tagebuchtag gelöscht | bleibt gelöscht | bleibt gelöscht |
| Widerruf bei Gesundheitsangaben | Angaben weg auf dem Server und beiden Geräten, auch neben einer alten App | ebenso |
| Rückfall auf die ausgelieferte App | Bestand auf dem Gerät gesperrt und unverändert, Server unberührt; nach erneuter Aktualisierung alles da | läuft weiter, mit und ohne Migration; keine Verluste |
| Danach Sofortkorrektur → neue App | vollständig | – |

## 6. Risiken

1. **Neues Gerät mit der ausgelieferten App** (bekannt als W1): Es holt die erste Person nicht, zeigt sie leer und meldet einen Konflikt. Wer dann «Diesen Bestand hochladen» wählt,
   ersetzt das vollständige Dokument im Konto durch ein leeres. Auf der Kopie nachgestellt, auch neben der Sofortkorrektur. Mit den Migrationen
   und einem Dokument im Format 58 weist der Server das ab. **Bis zur Aktualisierung diesen Knopf auf einem neuen Gerät nicht benutzen.** Für den Ernstfall heisst das auch: Zurückgespielte Daten
   erreichen ein neues Gerät erst mit der Sofortkorrektur oder der neuen App.
2. Die ausgelieferte App und die Sofortkorrektur schreiben das Dokument bei jedem Lauf neu. Zwei Geräte melden darum Konflikte, ohne dass jemand etwas geändert hat.
3. Einen einzelnen Gesundheitseintrag, den die ausgelieferte App gelöscht hat, meldet sie dem Server nicht. Er bleibt dort und auf anderen Geräten; keine spätere Fassung holt das nach. Heute liegt keine Gesundheitszeile vor.
4. Die Sicherung enthält ein einziges Dokument und keine Teams, Widerrufe oder Löschungen. Für diese Fälle tragen nur erfundene Daten den Nachweis.

## 7. Voraussetzungen für die produktive Migration

1. Schemaabzug der Produktion (nur Struktur, auch Rechte, Cron und Storage-Regeln) ziehen und mit den 46 Migrationen vergleichen; Migrationsliste berichtigen.
2. Die in Abschnitt 2 mit «nein» bezeichneten Schlüssel und Einstellungen getrennt und verschlüsselt sichern.
3. Unmittelbar vorher eine frische Datensicherung samt Zählerständen, und sie wie hier zurückspielen.
4. Alle Geräte einmal mit Netz öffnen und von jedem eine Sicherungsdatei ausgeben: Nur sie enthält, was nie auf dem Server war.
5. Alle Migrationen vor der App, `person_uid` eingeschlossen. Danach zählen: Dokumente, Reihen, `revision`, `sync_revisions`.
6. Rückweg: Nach dem ersten Abgleich im Format 58 kann die ausgelieferte App den Bestand nicht mehr öffnen. Zurück geht es nur nach vorn oder über die Sicherung.
