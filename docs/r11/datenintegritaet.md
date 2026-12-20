# R11.6 — Offline-Betrieb und Datenintegrität

Stand: Zweig `worktree-agent-a469890bcf224a12a`, zusammengeführt mit
`kydon-redesign` bis `2401b96`. Prüffälle: `tests/r11-integritaet.spec.ts`
(24 Fälle, gegen den Produktionsbau, Netz gestubbt, kein echter Dienst).

Die Arbeit begann versehentlich auf einem älteren Stand (`fcb5f5c`). Nach der
Zusammenführung ist jeder Befund am neuen Stand noch einmal geprüft worden:
dieselben Prüffälle liefen gegen einen unveränderten Bau von `kydon-redesign`
(`2401b96`). Die Spalte «am neuen Stand» unten sagt, was dieser Lauf ergab.

## 1. Speicherarchitektur in Kürze

| Ort | Schlüssel | Inhalt | Schreiber |
|---|---|---|---|
| localStorage | `kydon.data.v1` | der ganze Bestand (alle Athleten, Schema 48) | `saveData` in `lib/store/localStore.ts` |
| IndexedDB `kydon` / `snapshots` | `current` | Zweitschrift desselben Bestands | `writeBackup` (`lib/store/backup.ts`), nebenher |
| localStorage | `kydon.quarantine.v1` | abgewiesene Rohdaten je Eintrag | `lib/store/quarantine.ts` |
| localStorage | `kydon.workout.active.v1` | Zwischenstand der laufenden Einheit (Sätze, ab R11.6 auch Abschlussangaben) | `lib/activeWorkout.ts` |
| localStorage | `kydon.sync.v1`, `kydon.sync.user` | Abgleichstand: gesehene Serverzeiten, Konflikte, offene Löschungen | `lib/supabase/syncState.ts` |

- **Atomar je Schreibvorgang.** `saveData` schreibt den ganzen Bestand mit
  einem `setItem`. Wirft der Browser (Quote, Sperre), bleibt der vorige Stand
  vollständig stehen; einen halben Bestand gibt es nicht.
- **Laden:** Migrationen → Prüfung des Ganzen → bei Fehlern Rettung je Feld
  und je Eintrag; was nicht passt, geht mit Rohwert in die Quarantäne.
- **Neuere Fassung:** Liegt ein Bestand mit höherer Schemanummer vor, sperrt
  `localStore` jedes Schreiben (`isWriteLocked`); auch Abgleich und Import
  schreiben dann nicht.
- **Zweitschrift:** springt nur ein, wenn kein Bestand vorliegt (geräumt) oder
  er unlesbar ist — nie über einen Bestand aus einer neueren Fassung.
- **Abgleich:** von selbst (`features/shared/useAutoSync.ts`: nach dem Start,
  12 s nach jeder Änderung, bei Netzrückkehr) und von Hand im Profil.
  Dokument je Athlet mit Vergleich-und-Setze auf `updated_at`, Zeitreihen
  (Tagebuch, Einheiten …) als einzelne Zeilen mit Upsert.

## 2. Störfälle: vorher, Ursache, Behebung, Prüffall

«alter Stand» = `fcb5f5c`, «neuer Stand» = unverändertes `kydon-redesign` `2401b96`.

### Gilt am neuen Stand weiter — behoben in R11.6

| # | Störfall | Ergebnis vorher (neuer Stand) | Ursache | Behebung | Prüffall |
|---|---|---|---|---|---|
| 1 | Zwei Tabs messen gleichzeitig | zweites Ergebnis verloren (`[2800]` statt `[2800, 3200]`) | Jeder Tab hielt seinen Stand im Arbeitsspeicher; der zuletzt schreibende überschrieb still | `storage`-Ereignis in `AppDataProvider`: fremder Stand wird über `loadData` übernommen (Migration, Prüfung, Sperre), Schreiben baut auf `storeRef` auf | `Zwei Tabs › beide messen gleichzeitig` |
| 2 | Ein Tab ersetzt den Bestand (Import) | anderer Tab brachte Altes zurück (`[3200, 2500]`) | wie 1 | wie 1 | `Zwei Tabs › ein Tab ersetzt den Bestand` |
| 3 | Ein Tab löscht alles | anderer Tab zeigte und schrieb den alten Stand (4 Treffer «3.200 m») | wie 1 | `newValue == null` → leerer Bestand | `Zwei Tabs › ein Tab löscht alles` |
| 4 | Doppeltes Tippen «Ergebnis speichern» | zwei Ergebnisse | `saved` sperrt erst nach dem Rendern; zwei Auslösungen in einer Aufgabe kamen durch | `savingRef` in `TestRunScreen.tsx` sperrt sofort | `doppeltes Tippen auf «Ergebnis speichern»` |
| 5 | Neuladen / Browser-Neustart mitten in der Einheit | Sätze blieben, **Anstrengung, Dauer, Rückmeldung, Beschwerden weg** | Zwischenstand trug nur `logger` und `sets` | `finish` im Zwischenstand (`SessionPlayerScreen.tsx`), gelesen und geprüft (`finishDraftOf`); Wiederherstellen zählt nicht als Aktivität | `Neuladen mitten im Training`, `Browser-Neustart` |
| 6 | Speicher voll, danach wieder Platz | Meldung blieb stehen | `setStorageBlocked` wurde nur auf `true` gesetzt | `setStorageBlocked(!saveData(next))`; Import setzt sie zurück; Meldung mit `role="alert"` | `Speicher voll` (Hinweis: am neuen Stand scheiterte der Fall schon an der fehlenden Prüfkennung; das Stehenbleiben ist aus dem Code belegt) |
| 7 | Antwort auf das Einfügen des Dokuments geht verloren | nächster Abgleich meldet **«Abweichender Stand»** für den eigenen Athleten | Jeder Einfügefehler galt als Konflikt; der Server hatte das Dokument, das Gerät kannte dessen Zeit nicht | Nur `23505` (Doppelschlüssel) ist Konflikt; sonst Abbruch. Gleicher Inhalt unter fremder Zeit → übernehmen (`documentAction` = `adopt`) | `verlorene Antwort und Serverfehler` (am neuen Stand mit gestubbtem Server nachgestellt: Konflikt erschien) |
| 8 | Abbruch mitten im Abgleich (500, Netz weg) | bis dahin Geschriebenes nicht festgehalten → Scheinkonflikte, erneut hochgeschickte Grabsteine | Rückgabe ohne `writeSyncState` | `failAfter` hält `seen`, Bestand und offene Löschungen fest | wie 7, Schritt 3 |
| 9 | Unverändertes Dokument | wird bei jedem Abgleich neu geschrieben → neuer Zeitstempel → Konflikt auf dem zweiten Gerät | Vergleich per `JSON.stringify`; jsonb ordnet Schlüssel um | inhaltlicher Vergleich `canonicalJson`/`sameDocument` auf das **geformte** Dokument (ohne Gesundheitsangaben, wenn ohne Einwilligung) | wie 7, Schritt 4; `Abgleich: Regeln ohne Netz` (Einheit). Nur gegen den Stub belegt, der wie jsonb umordnet — gegen echte Datenbank offen |
| 10 | Abgleich wirft im Profil | Knopf blieb auf «Gleicht ab …»; Abbruch ohne Hinweis | kein `try/finally`; `unknown` ohne Text | `try/catch/finally`, Hinweis `sync.failed` (8 Sprachen), `sync.signedOut` bei abgelaufener Anmeldung | wie 7 |
| 11 | Neue App-Fassung, Rückkehr in die App | Seite lud sofort neu (`autoUpdate`) — auch mitten in einer Eingabe | `autoUpdate` + Prüfung bei `visibilitychange` | `registerType: 'prompt'`; Übernahme beim nächsten Wechsel des Pfads (`applyPendingUpdate`, `App.tsx`) | `Neue App-Fassung` (2 Fälle) |
| 12 | «Gesichert» nach Export, kurz nach einer Änderung | Export-Zeitpunkt konnte auf einem veralteten Bestand landen | `markExported` nutzte `store` aus dem Render | `storeRef.current` | — (Codebefund, gering) |
| 13 | Import, danach Speicher geräumt | Zweitschrift brachte den Stand von **vor** dem Import zurück | Import schrieb keine Zweitschrift | `writeBackup` nach Import | — (Codebefund) |

### Am neuen Stand bereits gelöst — eigene Fassung verworfen

| Störfall | alter Stand | neuer Stand |
|---|---|---|
| Ein kaputter Satz | Rettung behielt nur Profil, Körperwerte, Termine, Ergebnisse — Tagebuch, Trainingslog, Pläne weg | Rettung je Feld und Eintrag, Quarantäne `kydon.quarantine.v1` mit Download — Prüffälle bestehen |
| Ungültiges JSON | Original weg | Original in der Quarantäne, Zweitschrift springt ein |
| Bestand aus neuerer Fassung | erster Handgriff überschrieb ihn; Einstieg erschien | Schreibsperre `isWriteLocked`, kein Einstieg, Meldung |
| Neuladen mitten in der Einheit | alles weg | Sätze bleiben (Zwischenstand der laufenden Einheit); Rest siehe #5 |
| Vergessene Einheit (3 h) | nicht behandelt | wird nach 3 h ohne Aktivität mit den erfassten Sätzen gesichert (`useForgottenWorkout`) — Prüffall bestätigt, auch dass die Sätze ankommen |
| Text «holt es nach» bei fehlendem Netz | falsch (nur Abgleich von Hand) | stimmt jetzt (automatischer Abgleich) |

### Ohne Befund (bestehen am alten und am neuen Stand)

Doppeltes Tippen «Einheit eintragen» (genau eine Erledigung, ein Workout,
eine Last) · Hintergrund/Rückkehr · Statistik gegen Rohdaten (62,5 kg × 5,
45 min, RPE 7 an Erledigung, Workout und Tagebuch gleich) · Training
komplett offline (Service Worker, Neuladen ohne Netz, Eintragen) · Schema 1
→ 48 im Browser ohne Verlust · Export → Import identisch.

## 3. Offen

- **Gleichzeitige Abgleiche (mittel).** Abgleich von Hand und automatischer
  Abgleich im selben Tab sind nicht gegeneinander gesperrt; zwei Tabs gleichen
  je für sich ab. Ein Lauf, der mit einem älteren Schnappschuss des Bestands
  startet, kann ein Dokument mit dem älteren Inhalt überschreiben, wenn der
  andere Lauf `seen` schon nachgezogen hat. Vorschlag: `navigator.locks`
  (`kydon-sync`) um `syncOnce` und den Bestand erst **im** Lock lesen (Getter
  statt Schnappschuss). Nicht umgesetzt: berührt `useAutoSync`, `SyncPanel`
  und die Signatur von `syncOnce`; braucht eigene Prüffälle.
- **Weitere Speichern-Knöpfe** (Tagebuch, Mahlzeiten, Workout-Editor) sind
  nicht auf doppelte Auslösung in einer Aufgabe geprüft.
- **jsonb-Umordnung** ist nur gegen den Stub belegt (#9).

## 4. Nur am echten Gerät prüfbar — Prüfanleitung

Jeweils mit eingeloggtem Konto, Abgleich an, ein Krafttrainingsplan mit
Einheit heute. Nach jedem Schritt: Profil → Export, Datei aufheben.

1. **Prozess vom System beendet** (Android: Entwickleroptionen → «Hintergrundprozesse: keine»; iOS: viele andere Apps öffnen).
   Einheit starten, 2 Sätze abhaken, RPE wählen, App in den Hintergrund,
   andere Apps öffnen, KYDON wieder öffnen. Erwartet: Einheit läuft, beide
   Sätze abgehakt, RPE gewählt, Laufzeit stimmt.
2. **Bildschirm aus** mitten in der Pause (Satz-Timer läuft), 5 min warten,
   entsperren. Erwartet: keine Neuladung, Pause korrekt abgelaufen, Sätze da.
3. **WLAN ↔ Mobilfunk** während «Jetzt abgleichen»: Abgleich starten, sofort
   WLAN aus. Erwartet: Hinweis «abgebrochen» oder Erfolg, nie
   «Abweichender Stand»; erneuter Abgleich ohne Konflikt; im zweiten Gerät
   keine doppelten Tagebucheinträge.
4. **Flugmodus über eine ganze Einheit**, danach Netz an. Erwartet: Einheit
   gespeichert, nach spätestens 12 s abgeglichen, auf dem zweiten Gerät
   sichtbar.
5. **Neue App-Fassung** einspielen, während eine Messung offen ist; App aus
   dem Hintergrund holen. Erwartet: Eingabe bleibt; erst beim Wechsel des
   Bildschirms lädt die neue Fassung.
6. **Speicher fast voll** (große Fotos im Gesundheitsbereich): Meldung «Speicher
   voll» erscheint, verschwindet nach Löschen von Fotos beim nächsten Speichern.

## 5. Testergebnisse

- `tests/r11-integritaet.spec.ts` am zusammengeführten Stand: **24 bestanden, 0 fehlgeschlagen**.
- Dieselben Fälle gegen unverändertes `kydon-redesign` `2401b96` (ohne die 2 Einheitstests, die neue Funktionen importieren): **9 fehlgeschlagen, 13 bestanden**; die Abgleichsvariante ohne neue Prüfkennung zeigte den Scheinkonflikt.
- Betroffene bestehende Prüffälle (19 Dateien: Abgleich, Zweitschrift, Laden, Player, Einheiten, Langzeit u. a.) zusammen mit diesem: **206 bestanden, 2 fehlgeschlagen, 9 übersprungen**. Die 2 Fehlschläge (`r11-langzeit.spec.ts` «Rekorde …», «Sätze je Muskel …») scheitern am unveränderten `kydon-redesign` genauso — nicht durch R11.6.
