# Übergabe P0-C (Stand 24.12.2026, Zweig cloud/p0-kontowechsel, d55c5368, Code 8b12445a)

## Fertig, nicht abgenommen
- BR-a, BR-b, BR-c der Fremdprüfung (4030ccb5): `place.ts` noteUnowned(account), `demoStore.ts`, `unowned.ts` backupAnswers (6 s). `sync-besitz:473` angeglichen.
- Sechs geerbte rote Fälle (3e44215c):
  1. alteAppAktualisiert 381/482: `healthRun.ts` parkHealthRun/unparkHealthRun, je Person unter `kydon.health.sync.v1:<Konto>`, gerufen aus `leaveDeletions` (Teamwechsel, «Alle Daten löschen») und am Anfang von syncHealth. Ohne Tag und Inhalt. Zwei neue Fälle.
  2. fremdpruefung-loeschen K1/K5: der Aufbau legt TRAINER einen eigenen Bestand an; der des anderen wartet auf seinem Platz (K1 prüft das zusätzlich).
  3. sync-eingabe 164: verdeckt bleibt, bis der eigene Bestand wieder da ist; danach steht die Eingabe noch da und geht zu Bea.
  4. security 179: `kydon.reserve` ist Füllung, jeder Start legt sie neu an; der Fall prüft, dass nur Füllung darin steht.
- Z1, Z2, Z3a der Zweitschrift (0a6da064), ZN-a bis ZN-d (44650b0b): `foreignStore.ts` keptOf mit `seen`, noteCopy(grow), leerer Anfang mit neuer Kennung; `domain/unsent.ts` withEntered nimmt Name, Notiz, Profil. `exportAthleteJson`/`importAthleteJson` sind jetzt wartend (Startpaket).
- TW-a, TW6 (8b12445a): `healthRowId.ts` rowId() übersetzt die Kennung der ersten Person zwischen Gerät und Konto, nur im Team, in beide Richtungen gleich. Jede Anfrage an health_entries/health_shares und jeder Speicher je Konto (healthMemory, retractionQueue) geht darüber. Der Merkstand trägt `pool`; nach einem Wechsel gilt er für die erste Person nicht mehr. leftMarks lässt sie im Team aus. Schwerer als gemeldet: Die eigenen Zeilen auf dem Server wurden gelöscht, wenn im Team die erste Person gelöscht wurde.
- freigabe-eintrag:139 damit grün; seine Zeile toBeUndefined und die Stelle des Hinweises sind angepasst, bitte gegenlesen.

## Zusammenführen mit cloud/srv-1-app (0b8a2421), im Wegwerfbaum geprobt
Konflikte: (1) healthSync.ts zweimal: whenFree behalten UND rowId(athleteId). (2) shareRetraction.ts: zuerst die Übersetzung («Ab hier heisst jede Person …»), dann deren Schleife über endingShares; deren delete … select behalten, mit rowId(share.athlete_id). Danach Typen in Ordnung, 276 Fälle grün (auch freigabe-eintrag, freigabe-hinweis, fremdpruefung-srv1-app im Browser).
ROT bleibt danach das Startpaket: 1505 von 1500 KB. Muss vor dem Zusammenführen gekürzt werden.
freigabe-eintrag:139 ist auf beiden Zweigen behoben (dort hasConsent in shorten, hier über die Kennung). Beides verträgt sich.

## Geprüft (Bau dist-14, betroffene erneut auf dist-15)
Kein roter Fall in den letzten Läufen von: alteApp, besitzer-rueckfrage, fremdpruefung-besitzer, -zweitschrift, -loeschen, kontobindung, fassungswechsel, konto-loeschen, geraet-raeumen, raeumen, sync-abmelden, sync-besitz, zwei-reiter*, backup, geloescht-zweitschriften, platzReserve, loading, security, sync-eingabe, widerrufKopien, health*, gesundheit*, sync-gesundheit, sync-einwilligung.
Kein voller Lauf aller Prüffälle. Kein echter Server, nur der nachgestellte.

## Frei (von P0-C nur versehentlich eingetragen, nicht geändert)
`src/lib/supabase/healthMissing.ts`, `src/lib/store/restorePoints.ts` (gibt es nicht).

## TW-a in der ausgelieferten Fassung (main fcb5f5c8, nur gelesen, nicht nachgestellt)
Betroffen: healthSync.ts dort nimmt ebenfalls Konto + athlete.id. Im Team kann die dortige erste Person eigene Befunde bekommen (neue von anderen Geräten, beim ersten Abgleich alle); ihre Einträge und ihre meta-Zeile (Einwilligungen) werden unter der eigenen Kennung gespeichert, meta überschreibt dabei die eigene. NICHT betroffen: das Löschen der eigenen Zeilen. main räumt Zeilen gelöschter Personen nicht, und seine Grabsteine entstehen nie (geholt wird nur updated_at > since, verlangt wird <= since).

## Offen
- `healthSync.ts` hat die Koordination P0-C zugeteilt (im Verzeichnis noch P0-D1). Geändert auch: Import von leftHere/unparkHealthRun und healthKeyStore, Aufruf unparkHealthRun vor notePeople, `left` in der Bedingung für «fehlt hier». P0-A3 (cloud/p0-gesundheit) hat eine ältere Fassung von park/unpark: beim Zusammenführen diese hier nehmen.
- `getHealthKey`/`putHealthKey` liegen jetzt in `store/healthKeyStore.ts`; `youngest`/`carryEpoch` in `parkedStore.ts`.
- Startpaket 1500 von 1500 KB.
- `isDemoOnly` in sync.ts (P0-B2) hält einen Beispielathleten mit eigenem Namen weiter für reine Beispieldaten; strenger ist `isDemoStore`.
- Betreiber: Wortlaut der Rückfrage; darf eine Sicherung mit später Eingetragenem einer gelöschten Person bleiben?
- P0-B2: Konfliktstelle sync.ts aus 8298126d gegenlesen. Supabase: F4 am echten Stack.
