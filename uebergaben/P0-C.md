# Übergabe P0-C (Stand 24.12.2026, Zweig cloud/p0-kontowechsel, 44650b0b)

## Fertig, nicht abgenommen
- BR-a, BR-b, BR-c der Fremdprüfung (4030ccb5): `place.ts` noteUnowned(account), `demoStore.ts`, `unowned.ts` backupAnswers (6 s). `sync-besitz:473` angeglichen.
- Sechs geerbte rote Fälle (3e44215c):
  1. alteAppAktualisiert 381/482: `healthRun.ts` parkHealthRun/unparkHealthRun, je Person unter `kydon.health.sync.v1:<Konto>`, gerufen aus `leaveDeletions` (Teamwechsel, «Alle Daten löschen») und am Anfang von syncHealth. Ohne Tag und Inhalt. Zwei neue Fälle.
  2. fremdpruefung-loeschen K1/K5: der Aufbau legt TRAINER einen eigenen Bestand an; der des anderen wartet auf seinem Platz (K1 prüft das zusätzlich).
  3. sync-eingabe 164: verdeckt bleibt, bis der eigene Bestand wieder da ist; danach steht die Eingabe noch da und geht zu Bea.
  4. security 179: `kydon.reserve` ist Füllung, jeder Start legt sie neu an; der Fall prüft, dass nur Füllung darin steht.
- Z1, Z2, Z3a der Zweitschrift (0a6da064), ZN-a bis ZN-d (44650b0b): `foreignStore.ts` keptOf mit `seen`, noteCopy(grow), leerer Anfang mit neuer Kennung; `domain/unsent.ts` withEntered nimmt Name, Notiz, Profil. `exportAthleteJson`/`importAthleteJson` sind jetzt wartend (Startpaket).

## Geprüft (Bau dist-14, betroffene erneut auf dist-15)
Kein roter Fall in den letzten Läufen von: alteApp, besitzer-rueckfrage, fremdpruefung-besitzer, -zweitschrift, -loeschen, kontobindung, fassungswechsel, konto-loeschen, geraet-raeumen, raeumen, sync-abmelden, sync-besitz, zwei-reiter*, backup, geloescht-zweitschriften, platzReserve, loading, security, sync-eingabe, widerrufKopien, health*, gesundheit*, sync-gesundheit, sync-einwilligung.
Kein voller Lauf aller Prüffälle. Kein echter Server, nur der nachgestellte.

## Offen
- `freigabe-eintrag:139` rot, schon vor diesen Änderungen: gehört P0-D2 (`shareRetraction.ts`). Ursache und Vorschlag in docs/offen.md.
- `healthSync.ts` ist bei P0-D1 eingetragen. Hier geändert: Import von leftHere/unparkHealthRun und healthKeyStore, Aufruf unparkHealthRun vor notePeople, `left` in der Bedingung für «fehlt hier». P0-A3 (cloud/p0-gesundheit) hat eine ältere Fassung von park/unpark: beim Zusammenführen diese hier nehmen.
- `getHealthKey`/`putHealthKey` liegen jetzt in `store/healthKeyStore.ts`; `youngest`/`carryEpoch` in `parkedStore.ts`.
- Startpaket 1500 von 1500 KB.
- `isDemoOnly` in sync.ts (P0-B2) hält einen Beispielathleten mit eigenem Namen weiter für reine Beispieldaten; strenger ist `isDemoStore`.
- Betreiber: Wortlaut der Rückfrage; darf eine Sicherung mit später Eingetragenem einer gelöschten Person bleiben?
- P0-B2: Konfliktstelle sync.ts aus 8298126d gegenlesen. Supabase: F4 am echten Stack.
