# Nachladen: was geschieht, wenn ein Baustein nicht ankommt

Stand: 23. Dezember 2026

## Der gemessene Umstand

`node scripts/cloud/messung-nachladen.mjs chromium firefox webkit`: ein eigener Server
kappt die Leitung wirklich, danach ist sie wieder da, neu geladen wird nicht.

| Danach mit Netz | Chrome 151 | Firefox 153 | WebKit 26.5 | Chrome 159 |
|---|---|---|---|---|
| dieselbe Adresse noch einmal | scheitert | scheitert | scheitert | lädt |
| geänderte Adresse (`?n=1`) | lädt | lädt | lädt | lädt |
| ein mitgeladener Teil fehlte, geänderte Adresse des Bausteins | scheitert | scheitert | scheitert | lädt |
| `modulepreload` war gescheitert | scheitert | scheitert | lädt | lädt |
| `fetch()` war gescheitert | lädt | lädt | lädt | lädt |

Geprüft sind die Fassungen, die Playwright mitbringt, kein echtes iPhone. Vite setzt
vor jedes `import()` selbst ein `modulepreload`; ein einziger verpasster Teil konnte
deshalb auch Bausteine sperren, die ihn nur mitbenutzen.

## Die Behebung

- `src/lib/bausteine.ts`, eingesetzt von `scripts/nachladen.ts` beim Bau: jede Datei wird
  mit `fetch()` geholt, erst dann geladen. Gilt für jedes `import()` in `src`.
- `vorab.js` holt ebenso mit `fetch()`.
- `src/lib/nachladen.ts`: `nachladen()` versucht es von selbst wieder, sobald das Netz
  zurück ist, die App wieder vorn ist, spätestens nach einer Minute.

**Grenze.** Reisst die Leitung zwischen Holen und Laden, nimmt der Browser die Datei aus
seinem Zwischenspeicher; in WebKit gelang das in der Messung nicht. Dort hilft dann nur
das Neuladen. Nach dem ersten Besuch liefert der Service Worker beides vom Gerät.

**Falscher Inhalt.** Fehlt eine Datei, schickt der Server die Startseite. Der Browser hob sie ein
Jahr auf, der Service Worker bis zur nächsten Fassung; «Neu laden» half nicht (Fremdprüfung N5).
Kommt kein Skript an, holt `bausteine.ts` es an beiden vorbei und legt das richtige zurück.

**Ein einzelner Abriss.** Reisst ein Abruf ab, folgt nach 0,2 s ein zweiter. Vorher stand die App in der
Ausweichsprache, bis zufällig der Zusatzteil ankam und einen neuen Versuch anstiess; auf langsamen Rechnern
dauerte das über 5 s (`abnahme-ladezeit.spec.ts`, in Actions zweimal rot).

**Hängende Leitung.** Kommt 30 Sekunden lang kein Byte an, gilt der Versuch als gescheitert (N1).
Eine langsame Leitung liefert weiter und ist nicht betroffen.

**Verlassen der Seite.** Dabei bricht der Browser laufende Abrufe ab. Die Fehleransicht hielt
das für einen Fehlschlag und lud neu, mitten in den Weg hinaus (WebKit: 18 von 80 Durchläufen,
ohne die Behebung 0). Während die Seite verlassen wird, meldet `bausteine.ts` deshalb keinen
Fehlschlag; bleibt sie nach fünf Sekunden doch stehen, holt es die Dateien neu.

## Späte Arbeit nach Abmelden, Leeren und Löschen

Durchgesehen am 23.12.2026: jede Stelle, die nach dem Warten auf Netz oder IndexedDB schreibt.

| Was noch ankommen kann | Was es verhindert |
|---|---|
| Bezahlstufe, Trainerstand | Prüfung des Kontos vor dem Ablegen; `signOut` räumt danach noch einmal, denn bis zur Antwort des Dienstes gilt die Sitzung noch |
| Laufende Zweitschrift (`writeBackup`), Sicherung (`keepUnsent`), abgewiesene Eingabe (`foreignKeep`) | `clearedSince()` in `backup.ts`, auch wenn ein anderes Fenster geräumt hat |
| Gesundheitsschlüssel, Kalenderadresse, Push, Einwilligungen (KI, Gesundheitsangaben) | Prüfung des Kontos vor dem Ablegen; Push meldet den Browser wieder ab |
| Alles andere im selben Fenster, bis die Seite geht | Nach dem Leeren und nach «Konto löschen» wird beim Gehen noch einmal geräumt (`wipeDevice.ts`) |
| Abgleich, Gesundheitsabgleich | eigene Bindung an Konto und Räumungsstand (`holds`), hier nicht geändert |

Mit eigenem Gegenfall: Bezahlstufe (gleiches und zweites Fenster), fremde Zweitschrift. Die
übrigen sind am Code gefunden; der Fall zur laufenden Zweitschrift in
`tests/spaetes-schreiben.spec.ts` war schon ohne die Änderung grün und belegt sie nicht.

## Stellen mit Folgen für Daten oder Datenschutz

| Stelle | Nächster Versuch |
|---|---|
| Freigabe zurückziehen (`useShareRetraction`) | Netz zurück, App wieder vorn |
| Abgleich (`useAutoSync`), Verbindung zum Konto (`client.ts`) | Wiederholung mit wachsendem Abstand, Netz zurück |
| Widerrufenes aus den Kopien nehmen (`withdrawnCopies`) | `nachladen()` |
| Abgewiesenes aufheben (`quarantine`) | steckt im Startpaket, kann nicht ausbleiben |
| Fremde Zweitschrift weglegen (`unsent`) | braucht keinen Baustein mehr. Wartete sie auf einen, überschrieb der Bestand des neuen Kontos sie inzwischen |
| Eingabe vor fremdem Bestand sichern (`foreignKeep`) | Hinweis «nicht gesichert» sofort; geladen wird im Hintergrund weiter |
| Neuer eigener Bestand (`beginOwnStore`) | Hinweis; der Knopf versucht es erneut, verworfen wird nichts |
| Einwilligung (`sensitiveConsent`) | Im Profil fest enthalten; bei der Registrierung geht das Absenden nicht durch, der nächste Druck versucht es erneut |
| Vergessene Einheit speichern (`saveForgotten`) | jede Minute, App wieder vorn |
| Kalender-Abo nachführen (`useCalendarFeedRefresh`) | Netz zurück, Änderung am Plan |
| Neu anmelden (`SyncAttentionNotice`) | der Knopf versucht es erneut; der Bestand bleibt |
| Wörterbücher (`i18n/index.ts`) | bis dahin eine Sprache, die schon da ist; `naechsterAnlass()`, auch auf dem offenen Bildschirm. Fehlt der Zusatzteil in jeder Sprache, gilt der Bildschirm als nicht geladen: Hinweis mit «Neu laden», nie Schlüsselnamen (`loadExtra`) |
| «Noch nicht geprüft» am Plan (`ReviewMark`, Regel 11) | `nachladen()`; bis dahin fehlt der Hinweis |

## Alle übrigen Stellen

| Stelle | Was bei einem Fehlschlag geschieht |
|---|---|
| Alle Bildschirme (`App.tsx`, `screen()`), Einstieg, Anmeldung, Zurücksetzen, Vorspann | React merkt sich den Fehlschlag: mit Netz lädt die Fehleransicht einmal von selbst neu, ohne Netz sagt sie es und bietet «Neu laden» an. |
| Ziele der unteren Leiste vorab (`ladeLeistenziele`), Trainerstart (`coachStart`) | Nichts zu sehen; der Wechsel auf den Bildschirm lädt selbst noch einmal. |
| Teile von Übersicht, «Heute», Training und Anmeldung (`InsightsSummary`, `ReadinessContextPanel`, `CompetitionPanel`, `ReviewChip`, `QuickStarts`, `MuscleMap`, Einwilligungsfeld), Kamera im Prüfmodus | Kein eigener Auffang: der ganze Bildschirm geht in die Fehleransicht. |
| Leiste der laufenden Einheit, Hinweis auf eine vergessene Einheit, Hinweis auf nicht lesbare Daten, Kurzzeitmesser (`AppShell`), Kamera im Satzprotokoll, Wiederherstellung im Profil | Der Bildschirm bleibt stehen, ein Hinweis bietet «Neu laden» an (`LoadablePart`). |
| Hinweis auf eine gelöschte Person (`GoneNotice`) | Der Bildschirm bleibt stehen, ein Hinweis bietet «Neu laden» an (`LoadablePart`). |
| Push-Angebot (`PushOffer`), Mitteilungen über fällige Tests und Training | `nachladen()`: erscheinen, sobald es ankommt; nie mit Schlüsselnamen. |
| Hinweis auf einen fremden Bestand (`ForeignStore`) | Eine kurze Fassung des Hinweises steht bis zum Neuladen; der Bestand bleibt geschützt. |
| Beispieldaten (`demoSeed`) | Der Start wartet höchstens 4 Sekunden, dann lädt die Ansicht selbst; danach Fehleransicht. |
| Trainingsbibliothek (`data/library`, `useLibrary`) | Die Liste bleibt im Ladezustand; beim nächsten Öffnen lädt sie neu. Fehlt nur die Übersetzung, erscheint der deutsche Text. |
| Plandatei einlesen (`usePlanReader`) | Der Import prüft ohne Bibliotheksplan; ein zweiter Versuch lädt ihn erneut. |
| Durchführung im Beobachtungsbogen (`testProcedureLibrary`) | Die Beschreibung fehlt, bis der Bildschirm neu geöffnet wird. |
| Trainingserinnerung (`trainingReminder`) | Beim nächsten Durchgang nach fünf Minuten gestellt; bis dahin fehlt sie. |
| Sicherungsdatei im Profil (`localStore`) | Kann nicht scheitern, das Modul steckt im Startpaket. |
| Inhaltsmodule der Übersetzung (`contentRegistry`) | Inhalte bleiben englisch; neuer Versuch mit den Wörterbüchern. |
| Bewegungserkennung (`pose.ts`) | Die Kamera meldet, dass sie nicht startet; der nächste Start lädt erneut. |
