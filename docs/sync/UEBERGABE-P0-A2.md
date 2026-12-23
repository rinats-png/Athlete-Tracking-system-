# Übergabe P0-A2: Tagesregel einbauen

Stand: 23. Dezember 2026. Für die nächste Sitzung, die als einzige am Abgleichkern schreibt (`src/domain/sync*.ts`, `src/lib/supabase/sync.ts`). **Keine Abnahme.** Alles hier ist nur gegen den nachgestellten Server und ein lokales Postgres geprüft.

| Zweig | Inhalt | Zustand |
|---|---|---|
| `cloud/p0-a2` | Restfall behoben, Tagesregel gerechnet, Migration geschrieben | geprüft, siehe unten; wartet auf die Fremdprüfung |
| `cloud/p0-a2-einbau` | darüber der angefangene Einbau | Typprüfung sauber, **sonst ungeprüft und an nichts angeschlossen; nicht ausliefern** |

## Was erledigt ist

1. **Restfall der Fremdprüfung** (71 gegen 72, Antwort verloren, «hier»): behoben in `src/domain/syncSeries.ts` (`e0bb0b35`). Suche der Fremdprüfung mit `KYDON_TIEFE=3`: 5394 Abfolgen, «Gewicht und Gewicht» 0 rot, vorher 4.
2. **Tagesregel** T1 bis T5: Regeln `src/domain/syncDay.ts`, Rechnung, Auslöser und Migration. Ergebnis und Vorgaben: [TAGESREGEL.md](TAGESREGEL.md).

| Prüfung | Ergebnis |
|---|---|
| Kernlauf aller Abgleichfälle mit der Behebung | 1487 bestanden, 33 min; darin bekannte Reste als erwartet rot (`test.fail`) |
| Modell, Tiefe 6, je 6000 Zufallsläufe | 21 bestanden, kein Fund, alle fünf Gegenproben schlagen an |
| Vergleich mit Postgres | 8 bestanden, 6809 Schreibvorgänge gleich |
| `npm run security` | bestanden; 4 mässige Hinweise aus `npm audit`, schon vorher da |

## Was offen ist

- **Stiller Verlust weiterhin möglich:** War ein Tag schon gemeinsam bekannt, setzt ein Gerät in 91 von 903 Abfolgen einen Wert still zurück ([RESTE-STUFE1.md](RESTE-STUFE1.md)). Das behebt erst die eingebaute Tagesregel. Massstab: Die Suche der Fremdprüfung muss dort 0 zeigen.
- Der Einbau. Die Rechnung belegt die Regeln, nicht die App.
- Fremdprüfung: Die reinen Regeln tragen. **Die Migration `20261223100000_series_day_lists.sql` fiel durch (TR1).** Seither behoben; einspielen erst nach der Nachprüfung. Das Ergebnis zu `e0bb0b35` steht noch aus.
- Nach der Behebung gilt: Die Migration kommt vor der App-Fassung, die sie braucht, und nur nach Freigabe des Betreibers.
- Körperwerte (`biometrics`) sind ein eigener, späterer Schritt.

## Befunde der Fremdprüfung, vorgeschlagene Reihenfolge

Quelle: `docs/sprint/FREMDPRUEFUNG-P0.md` auf `cloud/abnahme-abgleich`. Hier nur gelesen, nichts davon behoben. Die ersten drei sind von der Tagesregel unabhängig, verlieren heute Daten und sollten vor dem Einbau kommen.

| Nr. | Befund | Ansatz der Fremdprüfung (nicht erprobt) |
|---|---|---|
| 1. L1c | An `a1a482ff`: Wird das Konto während eines Laufs halb gelöscht, leert sich das zweite Gerät still. `heedServerDeletion` fragt, `round()` merkt sich den Stand erst später. Fälle E8, E11 | Ausgangsstand aus derselben Antwort nehmen und an den Lauf weitergeben |
| 2. S1a | Person anderswo gelöscht, während zu ihrem Körperwert eine Frage offen ist: alles still weg. Auch auf `cloud/p0-a2` rot. Fall `fremdpruefung-person-frage`, Startwert 23 | `untouched` in `sync.ts`: Ein Feld mit offener Frage zählt als geändert |
| 3. H1, H1b | An `8defd0a9`: Gesundheitseintrag gesendet, Antwort verloren, hier geändert, dort gelöscht: Wert überall weg, ohne Sicherung. Startwerte 700016, 700019 | keiner genannt |
| 4. TR1 | Auslöser hebt das Räumen nach einem Widerruf auf. **Behoben, Nachprüfung steht aus** ([TAGESREGEL.md](TAGESREGEL.md)) | siehe unten |
| 5. | Echter Stapel, `e850eea8`, ein Lauf: `tag-abbruch` «Abbruch nach dem Ankommen, erst geantwortet, local»: Die Antwort bleibt ohne Wirkung, die Frage steht wieder da, kein Verlust | Wiederholung abwarten |
| 6. | Echter Stapel, `a1a482ff`: «inzwischen aus dem Team entfernt» (20b, 21), Knopf im Profil nicht gefunden | klären, ob App oder Prüffall |

**Zu TR1.** Bei Widerruf behält der Auslöser jedes gesundheitsnahe Feld der Vorfassung (`if v_withdrawn`, Klartext ebenso); `dayTrigger` tut dasselbe, darum fiel es im Vergleich nicht auf. Einfach alles fallen zu lassen wäre auch falsch: Nach dem Räumen gilt `hold`, und die heutige App schickt dann fremde Angaben unverändert mit zurück, die jemand mit gültiger Einwilligung eintrug (`sensitiveRule`). Zu prüfender Vorschlag: Bei Widerruf bleibt ein solches Feld nur, wenn die schreibende App es mitschickt UND es in der Vorfassung mit demselben Wert stand. Räumen schickt nichts, also fällt es; Zurückbringen in eine geräumte Zeile scheitert, weil es dort fehlt. Offen dabei: eine alte App, die eine fremde Angabe nie geholt hat, und der Teambestand; Letzteres ist eine Entscheidung des Betreibers. Der Prüffall muss mit einer **gefüllten** Zeile beginnen.

**Zu `cloud/b-kontosicht`** (`db18f33a`, `e0158244`; nur gelesen, nichts laufen lassen): kein Widerspruch zur Tagesregel gefunden. Beim Zusammenführen mit `cloud/p0-a2` gibt es Textkonflikte in `sync.ts` und `AppDataProvider.tsx`.

## Was auf `cloud/p0-a2-einbau` steht

- `schema.ts`: Version 54, Feld `tage` je Athlet (Tag → Listen), Migration 53 → 54. `null` heisst: noch nicht mit dem Konto verglichen, es entstehen noch keine Listen. (Der Ruhetag war für Version 55 vorgesehen.)
- `syncDays.ts`: Entwurf von `trackDays` (Eingaben eintragen), `reconcileDays` (Tag für Tag vergleichen), `answerDay` (Frage beantworten), `unsentDays`, `sentDays`. **Kein Aufrufer, kein Prüffall.** Als Vorschlag lesen, nicht als geprüft. Vorlage war `vergleicht` in `tests/tagesregel-modell.spec.ts`; es lohnt sich, das Modell zuerst gegen `reconcileDays` laufen zu lassen.
- `syncDay.ts`: `lift` nimmt die bekannten Kennungen auch je Feld; `listsHash` merkt sich Ergebnisse je Objekt (Listen deshalb nie an Ort und Stelle ändern). Danach Modell (Tiefe 6, je 600 Zufallsläufe) und Postgres-Vergleich erneut: 29 bestanden.
- `SeriesPush.hidden`, `SeriesPush.into`, `Conflict.day`, `Conflict.seen`: angelegt, noch von niemandem ausgewertet.
- **Bekannte Lücke:** `stripSeries` nimmt `tage` noch nicht heraus. Das Feld reiste also mit gesundheitsnahen Angaben im Dokument ins Konto. Das ist der erste Schritt.

## Schritte des Einbaus

1. **Nichts entweichen lassen.** `stripSeries` (`src/lib/supabase/series.ts`) nimmt `tage` heraus. `diaryWithoutSensitive`/`athleteWithoutSensitive` (`sensitiveData.ts`), `withPrivateDiary`, `privateDiary`, `adoptRemote`, `keepHidden` (`documentMerge.ts`), `withoutPrivate` (`foreignStore.ts`) kürzen oder führen die Listen mit. Sicherung und Zurückspielen (`restore.ts`, `restoreApply.ts`) sowie `unsent.ts` verwerfen `tage` für Personen aus einer Datei.
2. **Eingaben.** `commitStore` in `AppDataProvider.tsx` ruft neben `markDeletions` auch `trackDays`, nur ohne `plain`. `saveDiaryEntry(day, patch, seen?)`: nötig in `CheckInPanel.tsx`, das seine Werte beim Öffnen übernimmt und erst am Ende speichert (T1). `DiaryTodayCard.tsx` und `DiaryScreen.tsx` speichern sofort.
3. **Prüfserver.** `tests/syncServer.ts`: `pushSeries` sowie POST und PATCH auf `athlete_series` wenden `dayTrigger` an, die Revision vorher vergeben, beim `upsert` zweimal; Widerruf aus `this.consent`.
4. **Vergleichen.** Den Tagebuchweg in `reconcileSeries` ersetzen; Einheiten, Entscheidungen und Mahlzeiten bleiben. `withSeries` in `sync.ts` gibt `tage` mit zurück. `readRows` liest die Listen aus der rohen Zeile (`listsOfRow`), denn die Schemaprüfung streicht `felder` und `alt`.
5. **Senden.** `attempted` muss gespeichert sein, bevor die Anfrage hinausgeht: Der Lauf speichert also auch, wenn sonst nichts zu speichern wäre (`base.sent`, `announceSyncBase`, `target.write`, `writeSyncBase`). Weitere Zeilen eines Tages erst nach der Bestätigung löschen. Rückt ein Schreibversuch wegen einer neueren Revision zurück, neu lesen.
6. **Einwilligung.** `withHidden` gibt bei `hold` fremde gesundheitsnahe Listen unverändert mit zurück; `sweep` räumt sie nach einem Widerruf auch aus den Listen der Zeilen.
7. **Fragen.** Aus `disputed`; `decideConflict` antwortet mit den beim Fragen gesehenen Kennungen. Achtung: `dayFields` führt `giScore` und `energyFeel` als eigene Felder `g:` und `f:`, `fieldsOf('diary')` die Einheit als Ganzes. Anzeige: `ConflictList.tsx`, `describeRecord`.
8. **Zählen.** `countPending` und `unsentKeys` über die Listen. Ein geleerter Tag bleibt als Zeile stehen und zählt nicht als erfasst.
9. **Prüfen**, dann `RESTE-STUFE1.md`, `TAGESREGEL.md`, `architecture.md` und `offen.md` nachführen. Trägt der Entwurf etwas nicht: anhalten und melden.

## Woran man leicht scheitert

- Abgelöst wird nur nach Kennung, nie nach dem Wert.
- Ob eine Zeile lebt, steht getrennt von ihrem Inhalt.
- Der `upsert` der alten App durchläuft den Auslöser zweimal; dafür gibt es `alt`. Die neue App schreibt `alt` nie.
- Ein eben aktualisiertes Gerät legt für alte Tage vor dem ersten Vergleich keine Listen an.
- Vor einem Wechsel des Bestands zuerst abgleichen.

## Befehle

```bash
npm run lint
KYDON_NO_SERVER=1 npx playwright test tests/tagesregel-modell.spec.ts tests/tagesregel-postgres.spec.ts --project=phone --trace off
bash scripts/cloud/bau.sh     # Bau für die Prüffälle mit Oberfläche; kein playwright install
npm run security
```

`KYDON_TIEFE` und `KYDON_ZUFALL` stellen den Umfang ein. Die Suche der Fremdprüfung liegt auf `cloud/abnahme-abgleich` (`tests/fremdpruefung-tag-zugleich.spec.ts`) und gehört nicht in diesen Zweig. Der ganze Kernlauf dauert an einem Stück gut 30 Minuten; in Teilen gleichzeitig laufen lassen.
