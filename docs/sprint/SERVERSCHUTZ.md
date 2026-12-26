# Serverschutz vor alten App-Fassungen (Entwurf)

Auftrag: Betreiberentscheidung 3 vom 24.12.
Zweig `cloud/serverschutz-alte-apps`, von `cloud/integration` (Schema 52) abgezweigt.
**Migrationsentwurf.** Nichts ist produktiv eingespielt, nichts ist abgenommen.

Die vierte Prüfung (`cloud/abnahme-serverschutz`, `01f0eb78`, Stand `3653db6f`) bestätigt D1 bis D6 und nennt E1 bis E7. E4 und E5
sind behoben, für E6 gibt es einen Weg. Die fünfte Prüfung (`d32099a0`, Stand `b6c4185a`) hat mit **Nein** geurteilt; F1 bis F6 und F8 sind
danach bearbeitet und in der sechsten bestätigt. Neuester Stand: «Nach der siebten Prüfung».

Die Grenze nach Fassung (`20261224100000_app_gate.sql`) steht in [EINSCHALTPLAN-ALTE-APPS.md](EINSCHALTPLAN-ALTE-APPS.md).

Drei Regeln, die mehrere Befundklassen erledigen:

1. **Nichts fällt still weg.** Sicheres wird geschrieben, Unsicheres gemeldet oder aufgehoben. Aus einem Datum folgt nie ein Verwerfen.
2. **Eine Sperrfolge für alle Wege:** Zähler des Bestands, dann Einwilligung oder Dokument, dann einzelne Zeilen. Direkte
   Anweisungen nehmen den Zähler im Auslöser `a0_lock_pool`, `push_series` und `delete_person` als Erstes selbst, das Räumen nach
   90 Tagen ebenso.
3. **Eine Person hält keine andere auf.** Abgewiesen wird nur das Einfügen eines Personendokuments: Ein Fehler gilt der alten App
   dort als Konflikt dieser einen Person.

## Nach der siebten Prüfung und den Entscheidungen vom 24.12., 19:00

Noch **nicht** unabhängig geprüft, nichts eingespielt.

**Falsche Zuordnung (Entscheidung 4): nur über den Betreiber.** `accept_person` gibt es nicht mehr. Kein Aufruf eines Nutzers bewegt Daten.

1. Das bisherige Konto bietet an (`offer_person`, Einmalcode), das richtige beantragt (`request_person_move`).
2. Der Betreiber sieht den Antrag an (`review_person_move`) und entscheidet (`decide_person_move`). Beides geht nur mit dem Dienstzugang.
3. Genehmigen verlangt drei bestätigte Prüfungen, sonst `unchecked`: Identität beider Seiten und Berechtigung an der Person. Alle Bedingungen werden dabei erneut geprüft.
4. Das Protokoll nennt Zeitpunkte, Ergebnis, die bestätigten Prüfungen, Kürzel und Aktenzeichen; die letzten drei sieht nur der Betreiber. Keine Namen, keine Ausweisdaten.

```ts
review_person_move({ p_move })  // ok mit from_owner, to_owner, name, sensitive, blocked (null = nichts steht im Weg); gone, closed, expired
decide_person_move({ p_move, p_approve, p_operator, p_case, p_checks: { identity_from: true, identity_to: true, entitled: true } })
// ok (umgezogen), rejected, unchecked, closed, expired, gone oder conflict wie beim Antrag
```

**Wie** der Betreiber die Identität prüft und wer das darf, ist ein Ablauf ausserhalb der Datenbank und noch festzulegen. Eine Oberfläche dafür gibt es nicht.

**Aufgehobenes (Entscheidung 3): nur noch das Nötige.** Aus einem Dokument, wenn ein Trainer es entfernt, ausschliesslich `assessments`, `results`, `trainingBlocks`,
`planTemplates`, `customExercises`, `focuses`, und aus Listen nur, was sich einzeln zuordnen lässt (Kennung, bei erledigten Einheiten Einheit und Tag). Nie, auch ohne
Widerruf und auch nicht in Vermerken: Gesundheitsinhalte (Schlaf, Befinden, Puls, Schmerz, Körperfett …), Freitext und Fotos.

- Zurückholen überschreibt nichts Neueres und belebt nichts, was der Inhaber gelöscht hat. Ein zurückgeholter Eintrag kommt ohne die genannten Felder.
- `my_sensitive_state` nennt `kept` nicht mehr: Dort steht nie etwas Gesundheitsnahes.
- **Folge für Entscheidung 6:** Löscht ein Trainer eine Entscheidung (`decision`, reiner Freitext) oder etwas ausserhalb der Liste, ist es sofort weg. Soll der Inhaber auch
  das zurückholen können, müsste Freitext aufbewahrt werden: Entscheidung des Betreibers.
- Fristen unverändert, offen bis zur rechtlichen Prüfung.

**Gemessen** am lokalen Stapel ohne Netz nach aussen, Fremdprüfungen unverändert (die fünfte und sechste mit `betreiber-sofort.sql`):

| Lauf | Stand von `main` + …125000 | ohne SRV-1 | mit SRV-1 |
|---|---|---|---|
| fünfte, sechste Prüfung | 7 von 7, 5 von 5 | 17 von 17, 7 von 7 | 18 von 18, 7 von 7 |
| `entscheidungen.mjs` (P1 bis P4, R7 neu) | 12 von 12 | 27 von 27 | 28 von 28 ¹ |
| `pruefung.mjs`, `konto-funktion.mjs`, echte Apps | – | 25 von 25, 6 von 6, 38 von 39 (N2) | – |

¹ Vor der letzten kleinen Änderung an `…125000` (erneutes Löschen einer leer wiederbelebten Zeile), danach mit SRV-1 nicht erneut. Zweite bis vierte Prüfung diesmal nicht gelaufen.
Rückbau und Wiedereinspielen: gleicher Fingerabdruck. Eigene Fälle angepasst: P1 bis P3 auf Antrag und Entscheid, R2 bis R6 auf die kürzere Liste.

## Nach der sechsten Prüfung

Die sechste Prüfung (`29da7a98`, Stand `e5a03944`) bestätigt F1 bis F6, F8 und F2 und nennt S1 bis S3. Behoben, **noch nicht** unabhängig geprüft:

| Befund | Was jetzt gilt |
|---|---|
| S1 | Ein leeres Namensfeld ist erlaubt; der Abgleich der ausgelieferten App bricht daran nicht mehr ab |
| S2 | Regeln für Dokumente im Team geschärft; Verlorenes liegt 90 Tage in `athlete_kept`, lesbar nur für den Inhaber |
| S3 | `deleted_at` einer Trainingszeile setzt der Server, für alle; ein zweites Löschen verschiebt nichts. Löscht ein Trainer, behält der Vermerk seinen Inhalt (`for_owner`) bis zur bestehenden Frist |

**Neue Schnittstelle**, mit `…125000`, auch auf dem Stand von `main`; nur für den Inhaber, immer für den eigenen Bestand:

```ts
// Ganze Zeilen, die ein Trainer gelöscht hat, und Teile aus Dokument oder Zeile (kind '' = Dokument)
supabase.from('athlete_series').select('athlete_id, kind, entry_id, day, payload, deleted_at').eq('owner_id', uid).eq('for_owner', true)
supabase.from('athlete_kept').select('id, athlete_id, kind, entry_id, lost, kept_at')
// p_rows: [{ kind, entry_id }], p_parts: [athlete_kept.id]; beide weglassen = alles zu dieser Person
await supabase.rpc('restore_trainer_deleted', { p_athlete_id, p_rows, p_parts })   // { status: 'ok', rows, parts } oder { status: 'gone' }: Person gelöscht
await supabase.rpc('finalize_trainer_deleted', { p_athlete_id, p_rows, p_parts })  // sofort und endgültig, { status: 'ok', rows, parts }
```

- Zurückholen überschreibt nichts, was inzwischen dort steht. Teile einer noch gelöschten Zeile bleiben liegen: erst die Zeile zurückholen.
- **Vermerke können jetzt Inhalt tragen** (`for_owner`). Apps werten `payload` gelöschter Zeilen wie bisher nicht aus. Ein Trainer im Team kann ihn bis zur Frist lesen, wie vorher die Zeile.
- Den Bildschirm dafür braucht die Teamverwaltung noch; bis dahin gibt es nur die Aufrufe, und der Inhaber wird nicht benachrichtigt.

**Sofort inhaltsleer** ist, was der Inhaber selbst löscht (Person, Konto, Zeile, Eintrag im Dokument), samt allem, was dazu aufgehoben war. Mit `…125000` allein auf `main` behält der Vermerk einer vom Inhaber gelöschten Zeile ihren
Inhalt bis zu 90 Tage, wie heute; das endet mit `…150000`.

**Aufbewahrung:** 90 Tage ab dem Löschen, nicht länger. Aus dem **Dokument** Entferntes war bisher sofort weg; dass es jetzt so lange liegt, folgt aus Entscheidung 6 und
gehört in die Datenschutzerklärung. Aufgehoben wird nur das Verlorene, keine Kopie des Dokuments.

**Bleibt offen:** Ersetzt ein Trainer einen Wert durch einen anderen, ist der alte weg. Offene Eingaben alter Geräte (`athlete_series_held`) kann er weiter verwerfen.
Vermerke von vor `…125000` sagen nicht, wer gelöscht hat; `…150000` leert sie. Zieht eine Person um, zieht Aufgehobenes nicht mit: vorher zurückholen.

**Gemessen** am lokalen Stapel ohne Netz nach aussen:

| Lauf | `main` + …125000 + …130000 | ohne SRV-1 | mit SRV-1 |
|---|---|---|---|
| sechste Prüfung, unverändert | 5 von 5 | 7 von 7 | 7 von 7 |
| fünfte Prüfung, unverändert | 7 von 7 | 17 von 17 | 18 von 18 |
| `entscheidungen.mjs` (neu R1 bis R6) | 11 von 11 | 25 von 25 | 26 von 26 |
| `pruefung.mjs` | – | 25 von 25 | 25 von 25 |
| zweite, dritte Prüfung | – | 13 von 14 (B6), 9 von 9 ¹ | 14 von 15 (B6), 11 von 11 |
| vierte Prüfung | – | 9 von 14, rot E1, E2, E3, E6, E7 wie bisher ¹ | nicht gelaufen |
| `konto-funktion.mjs`, echte Apps | – | 6 von 6, 38 von 39 (N2) | – |

¹ Vor der letzten kleinen Änderung an `…125000` (fehlendes Namensfeld wird abgewiesen), danach ohne SRV-1 nicht erneut.
Rückbau und Wiedereinspielen: gleicher Fingerabdruck, nichts übrig (172 Funktionen, 109 Auslöser, 53 Tabellen, 107 Regeln).
Ein eigener Fall ist berichtigt: `G9` erwartete für den leeren Namen eine Abweisung, jetzt das Durchgehen; dazu kam ein Platzhalterfall.

## Nach der fünften Prüfung

| Befund | Was jetzt gilt |
|---|---|
| F1 | Neue Datei `20261224125000_person_stays.sql`, auch allein auf dem Stand der ausgelieferten App einspielbar |
| F3 | Der Widerruf nimmt Kennung und Zeitpunkt ausdrücklich gelöschter Einträge nach `health_erased` mit, `allow_health` stellt die Vermerke zurück. In `health_entries` bleibt während des Widerrufs nichts. Gilt auch für `withdraw_health_consent` aus SRV-1. Die frühere Empfehlung unten ist berichtigt |
| F4, F5 | Jeder Gesundheitsvermerk ist leer und bleibt es, ausser der Kennung aus `delete_health_entries` und der einen Zeile mit `keep`. Bestehende werden beim Einspielen geleert. Die Frist lässt sich nicht nachträglich verlängern |
| F6 | Der Umzug verlangt bei gesundheitsnahen Angaben eine gültige Zusage im Zielkonto, mit und ohne eingeschaltete Regel |
| F8 | `delete_account_data` nimmt die Kontosperre als Erstes |
| F2 | Fremde bekommen dieselbe Ablehnung wie bei jedem anderen Konto |

**Geänderte Schnittstelle**

- `403`, `hint: 'person_stays'` (neu) und `hint: 'owner_only'`: nicht wiederholen, den Stand vom Server holen.
- `preview_person_move` nennt `sensitive` (ja oder nein). Bei ja vor dem Annehmen die Zusage einholen, sonst `conflict`, `why: 'consent'`: **auch, wenn nie
  gefragt wurde**, nicht nur nach einem Widerruf.
- `delete_person`: **`keep: true` ist Pflicht**, soll die Zeile `meta` lesbar bleiben, und zwar an genau einer Zeile. Ohne es, mit mehreren oder über das direkte PATCH
  wird auch sie leer. Sind dort Widerrufe vermerkt, kennt sie danach nur noch das Gerät.
- Löschen einzelner Gesundheitseinträge nur noch über `delete_health_entries` mit `payload`. Ein direktes PATCH auf `deleted_at` verliert den Inhalt sofort; andere Geräte
  können dann nicht mehr lesen, welcher Eintrag gemeint war, und zählen ihn als unlesbar. Das trifft auch Vermerke, die die ausgelieferte App selbst setzt.
- `reopen_health_entries` vor jedem Neuerfassen eines gelöschten Eintrags, auch in der neuen App. `my_health_state` nennt zusätzlich `markers`.

**Bleibt offen:** Löscht das Zielkonto sich nach dem Annehmen, gibt es die Person nirgends mehr (F7): Das gehört in den Text vor dem Annehmen. Nach 90 Tagen bringt ein altes
Gerät Gelöschtes zurück. Löscht die App alle Zeilen direkt (neue Phrase), bleibt kein Vermerk.

## Entscheidungen vom 24.12., 13:00: Löschen, Widerruf, Korrektur, Team, Konto

| Datei | Inhalt |
|---|---|
| `20261224125000_person_stays.sql` | **(2, 6)** Zuordnung bleibt fest; was ein Trainer löscht, holt der Inhaber 90 Tage lang zurück (`athlete_kept`, `for_owner`). **Läuft auch allein auf dem Stand der ausgelieferten App** |
| `20261224130000_health_delete_withdraw.sql` | **(3)** Löschen und Widerruf der verschlüsselten Gesundheitsschicht, je mit Nachweis. **Läuft auch allein auf dem Stand der ausgelieferten App** |
| `20261224140000_account_deletion_guard.sql` | Löschschutz (B3 der Migration B), «Konto weiter nutzen», Kontolöschung ohne `40P01` |
| `20261224150000_empty_tombstones.sql` | **(4)** Vermerke ohne Inhalt (ausser `for_owner`), Frist an einer Stelle (`tombstone_days`, weiter 90 Tage), neuer Räumlauf, `my_sensitive_state` |
| `20261224160000_person_move.sql` | **(2)** Person im falschen Konto: anbieten, beantragen, der Betreiber entscheidet |
| `20261223210000_delete_person.sql` | **(6)** Endgültig löschen im Team nur durch den Inhaber, auf jedem Weg |
| `supabase/functions/delete-account` | Erst die Daten, dann das Abo, zuletzt das Anmeldekonto |

`supabase/**` ist von `cloud/abgleich-abschluss` (`2842915d`) übernommen, nicht zusammengeführt; darauf liegen die Änderungen.

### Löschen und Widerruf sind zweierlei

| | Löschen | Widerruf |
|---|---|---|
| Meint | diese Einträge | die Einwilligung für die Zweitschrift, je Person oder ganz |
| Aufruf | `delete_health_entries` | `withdraw_health` |
| Am Server bleibt | je Eintrag ein Vermerk ohne Inhalt, 90 Tage | keine Zeile, keine Freigabe; von früher Gelöschtem nur die Kennung, bis zu ihrer Frist |
| Danach | Neues wird angenommen, das Gelöschte von alten Apps nicht wieder | nichts wird angenommen, von keinem Gerät, bis `allow_health` |
| Nachweis | `health_deletions`, 90 Tage | dazu `health_withdrawals`, solange es das Konto gibt |

Der Widerruf **einer Kategorie** (Labor, Zyklus …) ist ein Löschen mit `p_reason: 'withdrawn'` und `p_share`. Welche Einwilligung das
war, steht verschlüsselt in der Zeile `meta`; die schreibt die App wie bisher **danach** neu. Der Server hält ihn nicht selbst durch:
Er kennt die Kategorie eines Eintrags nicht.

### Schnittstelle für die Sofortkorrektur (Datenstand von `main`)

Voraussetzung: `20261224125000` und `20261224130000` sind eingespielt, **vor** der App; sie hängen nicht voneinander ab. Kein Fassungskopf nötig. Alle Aufrufe als angemeldeter Nutzer.

```ts
// Eintrag gelöscht. id = opaqueId(key, entryId), dieselbe Kennung wie beim Hochladen. Höchstens 500 je Aufruf.
await supabase.rpc('delete_health_entries', {
  p_athlete_id: athlete.id,
  p_entries: [{ id, payload: await encryptJson(key, { e: entryId, d: null }) }],  // payload freiwillig, höchstens 512 Byte
  p_reason: 'deleted',      // Kategorie widerrufen: 'withdrawn' mit ALLEN Einträgen der Kategorie
  p_share: null,            // dann zusätzlich die Kategorie der Freigabe, z. B. 'lab'
})  // { status: 'ok', at, deleted, already, missing, shares }

// Denselben Eintrag neu erfasst (Kennung nach dem Tag): vor dem Hochladen, sonst überspringt der Server ihn.
await supabase.rpc('reopen_health_entries', { p_athlete_id: athlete.id, p_ids: [id] })

// Zweitschrift widerrufen: eine Person oder (null) das ganze Konto.
await supabase.rpc('withdraw_health', { p_athlete_id: null })  // { status: 'ok', withdrawn_at, entries, shares, remaining: 0 }
// Neu eingewilligt. p_seen = withdrawn_at, das der Mensch gesehen hat; sonst { status: 'withdrawn', withdrawn_at }.
await supabase.rpc('allow_health', { p_athlete_id: null, p_seen: withdrawnAt })

// Nachweis: was liegt jetzt wirklich dort?
await supabase.rpc('my_health_state')
// { persons: [{ athlete_id, live, deleted, shares }], withdrawals: [{ athlete_id, withdrawn_at, lifted_at }], deletions: [{ …, reason, entries, shares, at }] }
```

- `athlete_id: ''` in `withdrawals` und `deletions` heisst: ganzes Konto.
- **Nur bei `status: 'ok'` «am Server gelöscht» sagen.** Sonst (kein Netz, Schlüssel gesperrt, `PGRST202`) die Kennungen merken und
  wiederholen; Wiederholen schadet nicht. Ohne Schlüssel kann die App die Kennung nicht bilden: Dann hilft nur `withdraw_health`.
- **Nie aus «fehlt auf dem Gerät» löschen.** Nur, was der Mensch gelöscht hat.
- Vor dem Abgleich `my_health_state` lesen und bei geltendem Widerruf nicht hochladen: Einer App ohne Fassungskopf antwortet der
  Server beim Überspringen mit Erfolg.
- Schon ausgelieferte Geräte holen den Vermerk beim nächsten Abgleich und entfernen den Eintrag, wenn `payload` die Kennung trägt.
  Nach `withdraw_health` behalten sie ihre lokalen Daten.
- **Früher Gelöschtes, das noch lebend am Server liegt, erkennt niemand sicher.** `withdraw_health(null)` entfernt es zuverlässig, solange der Widerruf
  gilt. **Nicht** als Reparatur empfehlen: Nach `allow_health` lädt jedes alte Gerät, das den Eintrag noch hat, ihn wieder hoch, denn der Server hat nie
  erfahren, dass er gelöscht war. Sauber wird es erst, wenn der Mensch den Eintrag auf einem aktualisierten Gerät ausdrücklich löscht.

### Schnittstelle für die neue App

Zusätzlich zu oben, mit Kopf `kydon-schema/<n>`:

| Aufruf | Antwort, und was die App tut |
|---|---|
| Hochladen nach Widerruf | `403`, `hint: 'consent_withdrawn'`: Widerruf übernehmen, nicht wiederholen |
| `my_sensitive_state()` | `{ withdrawn_at, cleared, documents, series, held }`: was nach dem Widerruf gesundheitsnaher Angaben im **eigenen** Bestand noch steht. «Entfernt» erst sagen, wenn alle drei Zahlen 0 sind |
| `delete_person(…)` | neu `owner_only`: Knopf nur dem Inhaber in der Teamverwaltung zeigen. Direktes PATCH: `403`, `hint: 'owner_only'`. In `p_health` die Zeile `meta` mit `keep: true` kennzeichnen; alle anderen leert der Server immer |
| Zeile mit `payload: 'v1.'` | ein geleerter Vermerk, kein Schaden: nicht als «unlesbar» zählen; kommt die Person zurück, neu schreiben |
| `my_account_deletion()`, `my_data_deleted_at()`, `resume_account()` | wie in `docs/sync/EINSPIELREIHENFOLGE.md`, Abschnitt 2 (`cloud/s-architektur`) |
| Function `delete-account` | Daten weg, Abo nicht beendet: `auth_delete_failed` mit `billing: 'cancel_failed'`, `data_deleted: true`. Wie `partialBilling` zeigen. `billing_cancel_failed` heisst jetzt: vor dem Löschen gescheitert, in diesem Versuch nichts geändert |
| `offer_person(p_athlete_id, p_drop_health)` | `{ status: 'ok', code, expires_at, person_uid }` oder `gone`. 24 Stunden, ein offenes Angebot je Person; `cancel_person_offer(p_athlete_id)` zieht zurück |
| `preview_person_move(p_code)` | `{ status: 'ok', name, series, sensitive, person_uid, athlete_id, expires_at }`, `code` (falsch, abgelaufen, verbraucht) oder `gone`. **Name vor dem Beantragen zeigen** |
| `request_person_move(p_code, p_athlete_id)` | **ersetzt `accept_person`**, zieht nichts um: `requested` mit `move`, `person_uid`, `expires_at` (14 Tage); `code`, `gone`, `same` (eigenes Angebot), `team` (arbeitet im Bestand eines anderen); `conflict` mit `why`: `place` (Platz besetzt: neue zufällige `athlete_id` nennen), `person` (steht schon da), `health` (drüben lebende Gesundheitszeilen), `held`, `consent` (keine gültige Zusage im Zielkonto). Bei allem ausser `requested` ist nichts geändert: anhalten und fragen |
| `withdraw_person_request(p_move)` | Das Zielkonto zieht den Antrag zurück: `ok` oder `same`. Das bisherige Konto nimmt `cancel_person_offer` |
| Tabelle `person_moves` | Protokoll, lesen beide Seiten: `requested_at`, `accepted_at` (umgezogen), `rejected_at`, `cancelled_at`, `expires_at`. Der Bildschirm zeigt daraus «wartet auf Prüfung», «umgezogen», «abgelehnt» |

**Nötige Änderungen an Prüffällen der App**, die die alte Reihenfolge festhalten: `loeschen-abbruch-server.spec.ts` und
`konto-abo-server.spec.ts` (Abo vor Daten; `subscriptions_ended` bei `team_has_members` oder `delete_failed` kommt nicht mehr vor),
dazu jeder Fall, der nach gescheitertem Abo `billing_cancel_failed` erwartet. `src/**` und `tests/*.spec.ts` gehören einem anderen Paket.

### Grenzen, und was der Betreiber entscheiden müsste

- **Aufbewahrungsfrist** bleibt 90 Tage. Ändern heisst: `tombstone_days`, die 90 Tage in `…125000`, dazu die 89 Tage in `…230000` und die 90 Tage in `lock_health_alone` (zweimal).
- **Nachweis des Widerrufs** (`health_withdrawals`: Personenkennung und zwei Zeitpunkte) hat keine Frist, er fällt mit dem Konto. Das ist
  keine Verlängerung bestehender Daten, aber eine neue Angabe: rechtlich prüfen.
- **Abgleich ausschalten** löscht am Server weiterhin nichts. Sagt die Datenschutzerklärung etwas anderes, ist sie falsch oder es braucht
  einen Knopf «Konto-Kopie löschen»; ohne Kontolöschung gibt es den für Dokumente nicht.
- **Korrekturweg** braucht die Zustimmung beider Konten und die Entscheidung des Betreibers. Hat jemand den Zugang zum falschen Konto nicht, gibt es
  absichtlich keinen Weg: Das wäre eine Übernahme ohne Zustimmung und braucht eine eigene Entscheidung. Gesundheitsangaben ziehen nicht mit.
- **Gesundheitszeilen einer geräumten Person** (E6, E7) lassen sich jetzt gezielt entfernen (`withdraw_health` mit ihrer Kennung), eine
  Frist haben sie weiter nicht.
- **Alte Apps im selben Eintrag:** Wer auf einem alten Gerät einen gelöschten Tageseintrag neu erfasst, dessen Zeile überspringt der Server
  ohne Meldung. Auf dem Gerät bleibt sie.
- **E1, E2, E3 unverändert.** E1 genauer: Führt das alte Gerät die geräumte Person `athlete-1` weiter, landen neue Einträge ohne jeden
  Uhrfehler bei der neuen Person. Abhilfe ist nur eine zufällige Kennung statt `athlete-1`. E2: Zwanzig Änderungen derselben Zeile auf dem
  alten Gerät ergeben zwanzig Fragen; die App kann je Zeile die jüngste zeigen.
- Zwei Geräte, die dieselben Gesundheitszeilen zugleich in entgegengesetzter Folge hochladen, können sich weiter verklemmen; eines wiederholt.
- Der Räumlauf hält weiter alle betroffenen Zähler, bis er fertig ist (E5, zweiter Teil). Kontolöschungen anderer warten nicht mehr darauf.

## Was gebaut ist

| Datei | Inhalt |
|---|---|
| `supabase/migrations/20261223200000_stale_client_a.sql` | **Stufe A.** Eine Änderung am Sportlerdokument entfällt, wenn sie aus einem älteren Schema kommt oder einen Grabstein wieder mit Inhalt füllt. Eine Trainings-, Entscheidungs- oder Mahlzeitenzeile einer neueren App wird auf dem direkten Tabellenweg nicht überschrieben. **Neu (N1):** Die Eingabe des alten Geräts bleibt in `athlete_series_held` stehen, bis jemand entscheidet. Ein Widerruf räumt Anlass und Metrik auch dort, ohne Stufe B |
| `supabase/migrations/20261223210000_delete_person.sql` | **Migration B, SQL-Seite:** `delete_person`, `series_after_person`, `health_after_person`. Den Aufruf in der App baut P0-A5. Neu (F2): `person_health_unseen` sieht im Team auch die Gesundheitszeilen des Inhabers und antwortet nur mit ja oder nein. Neu: `conflict`, `held`, solange zu der Person etwas unentschieden ist |
| `supabase/migrations/20261223220000_stale_client_b.sql` | **Stufe B.** Für Schreiber ohne Kopf `kydon-schema/<n>`: neue sensible Werte entfallen aus Dokument und Reihen; nach einem Widerruf entfällt das Hochladen der Gesundheitsschicht; ein zurückgezogenes Ja wird nicht wiederbelebt. |
| `supabase/migrations/20261223230000_purged_person.sql` | **Stufe C.** Eine alte App kann eine geräumte Person nicht unbemerkt neu anlegen: Ist die Person vor mehr als 89 Tagen angelegt, wurde im Bestand schon eine Person geräumt und fehlt ihr Dokument, wird das Einfügen abgewiesen, und die alte App meldet «Abweichender Stand». **Neu (D3, D4):** Trainingszeilen lebender Personen werden geschrieben; nur bei der wiederverwendbaren Kennung `athlete-1` wird Zweifelhaftes aufgehoben. **Neu (D5):** keine Regel mehr für Gesundheitszeilen |

Neue Spalten an `sync_revisions`: `person_purged` und `default_purged`, zwei Ja-Nein-Werte je Bestand ohne Kennung und Zeitpunkt.
Neue Tabellen, beide mit RLS: `athlete_series_held` (lesen und löschen darf, wer im Bestand arbeiten darf; schreiben kann nur
der Auslöser) und `athlete_series_settled` (Prüfwerte entschiedener Eingaben, kein Inhalt, kein Zugriff für Nutzer). `deleted_persons` gibt es nicht mehr. Jede Datei trägt am Ende ihren Rückbau; der von `…200000` entfernt
auch offene Eingaben, vorher also nachsehen.
B3 aus Migration B (Sperre beim Löschen des Kontos) steht jetzt in `20261224140000`.

## Reihenfolge beim Einspielen

1. Die sechs Migrationen (`20261222100000`–`150000`) und `20261223100000_series_day_lists`.
   Auf `cloud/integration` liegen davon nur drei; die übrigen auf `cloud/p0-a5-koerperwerte`.
2. `…200000` (Stufe A).
3. `…210000` (Migration B).
4. `…220000` (Stufe B) **erst, wenn eine App ausgeliefert ist, die den Kopf sendet.** `cloud/p0-a5-koerperwerte` sendet
   ihn, `cloud/integration` noch nicht. Vorher würde Stufe B auch eine neu erteilte Einwilligung still verwerfen.
5. `…230000` (Stufe C) nach Stufe B, aus demselben Grund: Sie erkennt alte Apps am fehlenden Kopf.
6. SRV-1 (`20261224100000` bis `…120000`). Die Gesundheitsschicht schützt Stufe B **erst mit SRV-1**: Ihr Nachweis entsteht dort.
   Bis dahin gehen Gesundheitszeilen alter Apps auch nach einem Widerruf durch (F6).

7. `20261223240000_person_uid`, dann `20261224125000`, `…130000`, `…140000`, `…150000`, `…160000`. Sie gehen mit und ohne SRV-1.
   `…125000` und `…130000` dürfen **vor allem anderen** allein eingespielt werden (Sofortkorrektur) und später noch einmal laufen. `…130000` gehört spätestens unmittelbar nach `…210000`: Es leert die Vermerke. `…150000` braucht
   `…125000`; `…150000` und `…160000` brauchen Stufe B.
   `supabase/einspielen/offene_migrationen.sql` endet bei `20261222130000` und enthält dieses Paket nicht.
8. Die Function `delete-account` danach. Sie läuft auch ohne `…140000`, dann ohne Löschschutz.

`…210000` bricht ohne `lock_sync_revision` oder `…200000` ab, `…220000` ohne `series_day_lists` oder `…200000`,
`…230000` ohne `…220000`.

**Rückbau** zuerst `20261224160000`, `…150000`, `…140000`, `…130000`, `…125000`, dann in der Folge `…230000`, `…220000`, `…210000`, `…200000`, jede Datei in einer Transaktion. `…220000` und `…200000`
brechen sonst ab und lassen alles stehen; `…210000` hängt an keiner anderen.

**Nummern:** `20261223100000` bleibt bei `series_day_lists` (vielfach genannt, Voraussetzung von Stufe B). `personal_profile` von
`cloud/s-supabase-rolle` bekommt beim Einbau **`20261224170000`** und muss seine Fassungen von `delete_account_data` und `purge_expired`
auf `…140000` und `…150000` aufsetzen, sonst fielen Sperre und Fristen weg. Auf diesem Zweig gibt es die Datei nicht; ihr Zweig ist
nicht angefasst. `stapel.sh` bricht bei doppelten Nummern ab. `20261224100000` bis `…120000` gehören SRV-1; darum beginnt dieses Paket bei
`…130000`, nicht bei `…100000`. Frei ab `20261224180000`.

## Aufgehobene Eingaben (`athlete_series_held`)

- Die Zeile der neuen App gilt weiter. Die Fassung des alten Geräts liegt unverändert daneben, jede andere Eingabe für
  sich, dieselbe nur einmal.
- **Paket mit 200 Zeilen, eine geschützt:** 199 werden geschrieben, die eine aufgehoben. Scheitert eine Zeile wirklich,
  gilt keine, und die Antwort ist ein Fehler.
- **Ein Vermerk endet**, wenn die Zeile denselben Inhalt bekommt, wenn jemand ihn löscht, wenn die gelöschte Zeile nach
  90 Tagen geräumt wird, mit der Person oder mit dem Konto. Für Unentschiedenes gibt es keine Frist: Sie wäre ein stiller
  Verlust.
- **«Behalten» hält:** Dieselbe Sendung fragt nicht wieder. Gemerkt wird nur ein Prüfwert; er fällt mit dem Löschen der Zeile.
  Wer dasselbe neu eingibt, wird wieder gefragt.
- **Gleichzeitig:** Aufheben, `delete_person` und Widerruf nehmen dieselbe Sperre. Eine Löschung, die auf eine laufende Eingabe
  trifft, antwortet `conflict`, `held`.
- **Ohne bestehende Zeile:** Zweifelhafte Trainingszeilen von `athlete-1` (Stufe C) liegen hier, ohne dass es im Konto eine Zeile
  dazu gibt. Sie enden mit der Entscheidung, der Person oder dem Konto.
- **Widerruf:** räumt Anlass und Metrik von Entscheidungen, jetzt auch die Angaben im Tagebuch, und danach fragt dieselbe Sendung
  nach «Behalten» nicht noch einmal (D2).
- Kein Vermerk entsteht, wenn das alte Gerät nichts geändert hat, nur Felder nicht kennt oder die Zeile wiederbelebt.

## Was die App tun muss (nicht gebaut, `src/**` gehört einem anderen Paket)

**1. Aufgehobene Eingaben zeigen.** Ohne das geht nichts verloren, aber niemand erfährt davon.

- Bei jedem Abgleich alle Zeilen aus `athlete_series_held` des Bestands lesen (`id, athlete_id, kind, entry_id, day, payload,
  device_id, held_at`, nach `held_at`), nicht nur neue. Fehlt die Tabelle (404), weiter wie bisher.
- Je Vermerk eine Konfliktfrage im bestehenden Weg. `payload` vorher durch dieselbe Prüfung wie eine Zeile schicken
  (Schema 42).
- Es kann eine Zeile fehlen, gegen die der Vermerk steht. Dann lautet die Frage: «Gehört das zu dieser Person?»
- **Übernehmen:** `push_series` mit der gewählten Fassung und der bekannten Revision; erst nach `ok` oder `same` den Vermerk
  löschen. **Behalten:** nur löschen. Immer nach `id` löschen, nie nach Eintrag: Es kann ein weiterer dazugekommen sein.
- `delete_person`: Antwort `conflict` mit `why: 'held'` behandeln wie die übrigen: erst fragen, dann erneut.
- In den Datenexport aufnehmen.

**2. Geräumte Person: fragen statt neu anlegen (N2).** `src/lib/supabase/sync.ts` auf `cloud/p0-a5-koerperwerte`
(`52fe778a`, Zeile 1015), `goneThere` ohne Kopf am Server:

```ts
known !== undefined
  ? purgedThrough >= known.revision
  : legacy?.seen[id] !== undefined || base.conflicts.some((c) => c.area === 'person' && c.id === id && !c.mineGone)
```

Der zweite Teil ist nötig: Nach dem ersten Abgleich ist `legacy` weg, und der nächste legte die Person doch an.
In einem Wegwerf-Bau gemessen: Es entsteht nichts, die Frage steht offen, die Person bleibt auf dem Gerät.

**3. Messung 4 (F1)** bleibt wie unten beschrieben.

## Was der Betreiber entscheiden müsste

Nichts davon ist eingebaut; der Entwurf verlängert die Aufbewahrung gelöschter Personen nicht.

- **Leere Personen-Grabsteine länger als 90 Tage behalten** (Kennung und Zeitpunkt, kein Inhalt), etwa bis keine alte App mehr
  zugelassen ist. Damit wäre die Erkennung sicher statt aus dem Anlagedatum erschlossen, und auch Gesundheitszeilen einer
  geräumten Person liessen sich zuordnen. Ohne diese Entscheidung bleibt es bei Stufe C.
- **Eine Frist für unentschiedene Eingaben.** Heute keine. Jede Frist verwirft am Ende etwas ungefragt.

## Gemessen nach der fünften Prüfung

Lokaler Stapel, Last der Maschine 20 bis 50 durch andere Aufträge.

| Lauf | nur `main` + `…125000` + `…130000` | voll, ohne SRV-1 | voll, mit SRV-1 |
|---|---|---|---|
| Fünfte Prüfung, unverändert | 7 von 7 | 17 von 17 | 18 von 18 |
| `entscheidungen.mjs` | 8 von 8 | 19 von 19 | 20 von 20 |
| `pruefung.mjs` | – | 25 von 25 | 25 von 25 |
| zweite, dritte Nachprüfung | – | 13 von 14 (rot B6), 9 von 9 | 14 von 15 (rot B6), 11 von 11 |
| vierte Prüfung | – | rot E1, E2, E3, E6, E7 und K6 | nicht gelaufen |
| `konto-funktion.mjs` | – | 6 von 6 | – |
| Echte Apps | – | 38 von 39, offen nur N2 | – |

**K6** fiel dreimal durch die 8 Sekunden Frist (`57014`), keine Verklemmung; einzeln wiederholt grün. Unter Überlast kann das wieder geschehen,
geschrieben ist dann nichts. Rückbau und Wiedereinspielen: gleicher Fingerabdruck, nichts übrig. F1 ist auf dem Stand von `main` mit einem eigenen Fall (G9)
geprüft, weil die Fälle F1a und F1b dort übersprungen werden. `npm run lint` und `npm run security` bestanden.

**Eigene Fälle angepasst:** P2 erwartet ohne Zusage jetzt `consent` und nimmt erst nach der Zusage an (F6). Neu: G8, G9, V1b, und G7 prüft F3 auch über SRV-1.

## Gemessen zu den Entscheidungen vom 24.12., 13:00, Stand `b6c4185a`

Die Maschine war durch andere Aufträge stark belegt (Last um 20 bis 40).

| Lauf | Ergebnis |
|---|---|
| `entscheidungen.mjs` auf dem Stand der ausgelieferten App, nur mit `…130000` | 6 von 6 (G1 bis G6) |
| `entscheidungen.mjs`, voller Stand | ohne SRV-1 16 von 16, mit SRV-1 17 von 17 |
| `pruefung.mjs`, zweite und dritte Nachprüfung | ohne SRV-1 25, 13 von 14, 9; mit SRV-1 25, 14 von 15, 11; rot nur B6 (Grenze der alten App) |
| Vierte Prüfung, unverändert | rot E1, E2, E3, E6, E7; **E4 und E5 grün**, in beiden Aufbauten. E6 prüft die alten Wege, der neue steht dort nicht |
| `konto-funktion.mjs`: die echte Function am Stapel, Zahlungsanbieter nachgestellt | 6 von 6: Reihenfolge, `40P01` und `57014`, Abo-Fehler, Anbieter weg, Team |
| `rueckbau.sh`: zweimal erneut, zurück, wieder ein | 150 Funktionen, 96 Auslöser, 51 Tabellen, 105 Regeln, gleicher Fingerabdruck; danach nichts übrig |
| `…130000` zuerst auf dem Stand von `main`, danach alle übrigen in Folge samt `…130000` | ohne Fehler, Widerrufe bleiben |
| Echte Apps (`echte-app.mjs`, dieselben Bauten wie zuvor, ohne SRV-1) | 38 von 39, wie vorher; offen nur N2 |
| `npm run lint`, `npm run security` | bestanden |

**Vorher rot:** Mit zwei Stapeln zugleich fielen E4, K6 und K2 durch die 8 Sekunden Frist der Schnittstelle (`57014`), keine Verklemmung;
D1b brach mit einem Verbindungsfehler ab. Folge: `delete_account_data` hat jetzt eigene Fristen (30 Sekunden), die Function wiederholt auch
danach. Bei weniger Last sind alle vier grün. Andere Anfragen behalten die 8 Sekunden: Auf einer überlasteten Datenbank können sie weiter
ablaufen, dann ist nichts geschrieben.

**In `pruefung.mjs` angepasst**, weil die Entscheidungen es ändern: A3 erwartet einen leeren Vermerk statt des alten Inhalts; im Teamfall
bekommt der Trainer `owner_only`, geprüft wird dann der Inhaber.

**Nicht gemessen:** die Gesundheitsschicht in den echten Apps, die Oberfläche zu allen neuen Aufrufen, der echte Zahlungsanbieter, der gehostete Dienst,
Datei-Speicher.

## Gemessen vorher, Stand `3653db6f` (lokaler Stapel, Netz nach aussen gesperrt, je ein Lauf)

Stapel: Datenbank, Anmeldedienst und PostgREST in einem internen Docker-Netz. Zeitpläne mit Adressen nach aussen: 0.

| Lauf | Ergebnis |
|---|---|
| Unveränderter Stand `152d0c98`, echte Apps, Abschnitte 7 bis 9 | 5 von 10: N1, N2 und N3 nachgestellt |
| Stapelprüfung (`pruefung.mjs`), zweimal ohne SRV-1, dreimal mit SRV-1 | je 25 bestanden, 0 Fehler, 1 übersprungen (gilt nur für den anderen Aufbau) |
| Fälle der zweiten Nachprüfung, unverändert (`fremdpruefung/`), gleiche Läufe | ohne SRV-1 13 von 14, mit SRV-1 14 von 15; rot nur B6 |
| Fälle der dritten Nachprüfung, unverändert, gleiche Läufe | ohne SRV-1 9 von 9, mit SRV-1 11 von 11; keine Verklemmung im Protokoll der Datenbank |
| Dieselben Fälle am Stand `4414968d` mit SRV-1 | 3 von 11: D1a, D1b, D2, D3, D4, D5, D6a, D6b nachgestellt, 4 Verklemmungen im Protokoll |
| Räumen nach 90 Tagen vor der Sperrfolge | Der neue Fall war rot: `purge_expired` sperrte Zeilen vor dem Zähler |
| `fremdpruefung/migrationen.sh` | Rückbau vollständig (91, 36, 45, 100); falsche Folge bricht ab, Widerruf, `delete_person` und neue Daten gehen weiter |
| Gegenprobe am Stand `a86dfa0d`: Zeilenschutz, Stufe C und Räumen nach Widerruf entfernt | 6 Fälle rot, seither nicht wiederholt |
| Echte Apps (`echte-app.mjs`, alte App `fcb5f5c8` und `p0-a5` `52fe778a`, ohne SRV-1) | 38 von 39; offen nur N2 nach der Aktualisierung |
| Abschnitt 8 mit der Änderung aus «Was die App tun muss», Punkt 2 (Wegwerf-Bau, Stand `a86dfa0d`) | 4 von 4, Frage steht offen |
| Migrationen zweimal erneut angewendet; Rückbau; zweimal erneut | ohne Fehler, danach gleich viele Funktionen, Auslöser und Tabellen |
| `npm run lint`, `npm run security` | bestanden |

**Testausfall:** `stapel.sh` kehrte zurück, bevor PostgREST horchte. Nach fünf Neustarts nahm der Dienst 160 bis 205 ms lang
keine Verbindung an. Jetzt wartet das Skript auf Anmeldedienst und PostgREST. Dass der frühere Ausfall derselbe war, ist ohne
seine Ausgabe nicht beweisbar.

**Playwright:** `pruefung.test.mjs` wurde vom normalen Lauf geladen, die Fälle liefen dort ohne Stapel an; gezählt wurden sie
nicht. Die Datei heisst jetzt `pruefung.mjs`; der Lauf nennt sie nicht mehr. Kein Fall ist entfallen; der zum Merker ist durch
den zu Stufe C ersetzt.

Zeilenschutz mit den echten Apps (F3): Ändert nur das alte Gerät eine Zeile der neuen App, hält der Server sie bis zur
Aktualisierung fest; danach kommt die Änderung ohne Frage ins Konto. Haben beide geändert, bleibt am Server der Wert
der neuen App, und nach der Aktualisierung fragt die App.

Die fünf Messungen aus der Architekturprüfung:

| Nr. | Frage | Echte Apps | Nur PostgREST |
|---|---|---|---|
| 1 | Verhält sich die alte App beim übersprungenen Schreiben richtig? | ja: Konfliktfrage, Server bleibt beim neuen Stand | ja |
| 2 | Übersprungene Zeile hält den Stapel nicht an | ja (200 Tage, einer gelöscht) | ja |
| 3 | Upsert verhält sich wie Update | nicht eigens gemessen | ja |
| 4 | Nach der Aktualisierung geht keine Eingabe verloren | ja für die ungesendete Messung; siehe unten | – |
| 5 | Neue App mit gültiger Einwilligung bleibt unverändert | ja (schreiben, ändern, nach Widerruf räumen), Einwilligung per SQL | ja |

## Beobachtungen und Grenzen

- **Messung 4, Körperwerte (F1), offen:** Die Fremdprüfung hat die Ursache belegt. Wer in der alten App «Diesen Bestand
  hochladen» drückt, verliert nach der Aktualisierung den neueren Wert der neuen App ohne Rückfrage. Der Fehler liegt in
  der neuen App (`sync.ts`, Vermerk `seen`) und wird dort behoben (P0-A5), nicht in SQL.
- Der alte Löschweg (PATCH auf `deleted_at`) bleibt offen, solange eine App ihn nutzt (F5).
- Nie erteilte Einwilligung zählt nicht als Widerruf (F7). Ein `trainingBlocks`-Eintrag, der kein Objekt ist, weist das
  Schreiben ab (F8). Beides unverändert.
- Stufe A hält auch echte Änderungen eines alten Geräts am Dokument zurück, bis die App aktualisiert ist.
- **Stufe C schliesst aus dem Anlagedatum.** Auch eine alte, noch nie hochgeladene Person (etwa aus einer Sicherung) wird
  einer alten App abgewiesen, wenn im Bestand schon etwas geräumt wurde: sichtbar, bis zur Aktualisierung. Eine falsch
  gehende Geräteuhr beim Anlegen kann die Erkennung umgehen.
- Trainingszeilen einer abgewiesenen Person entfallen; gemeldet ist die Person, nicht jede Zeile.
- **Gesundheitszeilen einer geräumten Person können wieder ankommen**, verschlüsselt, auch ohne Dokument oder unter einer neuen
  Person mit der Kennung `athlete-1`. Der Server kann sie nicht zuordnen; abweisen hielte alle folgenden Personen auf,
  verschlucken wäre still. Fragen kann nur die App oder ein länger behaltener Grabstein (Betreiberentscheidung).
- **Wiederverwendete Kennung `athlete-1`:** Aufgehoben wird, was älter ist als die neue Person oder kein Datum trägt. Geht die Uhr
  des alten Geräts vor, kann eine Zeile der geräumten Person bei der neuen landen. Andere Kennungen sind zufällig und werden
  nicht geprüft.
- **Beim ersten Einspielen** ist unbekannt, was früher geräumt wurde. Bestände mit irgendeiner Räumung gelten darum als betroffen:
  höchstens eine Frage zu viel.
- Alle direkten Schreibanfragen eines Bestands laufen jetzt nacheinander, auch die im Team. Die Wirkung unter Last ist nicht gemessen.
- **Eingabe, die der Server nie sieht (B6):** Ändert die neue App eine Zeile, bevor das alte Gerät seine ältere Eingabe sendet,
  ersetzt die alte App sie beim Holen auf dem Gerät. Das kann kein Server verhindern. Hat das alte Gerät zuerst gesendet, liegt
  die Eingabe im Konto, auch wenn das Gerät danach den neueren Stand zeigt.
- Widerruft ein Trainer, räumt das seine aufgehobenen Eingaben im Bestand des Inhabers nicht; neue werden bereinigt.
- **Ausserhalb dieses Pakets:** Ein Einfügen für eine Kontokennung, die es nicht gibt, antwortet 409 statt 403. Das kommt aus
  `20261222100000_sync_revisions` (Zähler vor der Zeilenregel) und verrät, ob ein Konto zu einer Kennung besteht.
- Der alte Löschweg (F5) nimmt offene Vermerke ohne Frage mit; erst `delete_person` prüft sie.
- Einzelne geräumte Trainingszeilen lebender Personen bleiben ungeschützt.
- Der Kopf ist fälschbar. Er schützt vor alten Apps, nicht vor Absicht.
- Freitext wird nicht geprüft.
- Im Team zählt nur der Widerruf der schreibenden Person, nicht der des Eigentümers.

## Nicht gemessen

- Der gehostete Dienst und die Produktion.
- SRV-1 zusammen mit den echten Apps.
- Gesundheitsschicht in den echten Apps (Passphrase, Verschlüsselung).
- Entscheiden über einen Vermerk in der App (nur über PostgREST). Gleichzeitigkeit nur mit gedehnter Anfrage, je ein Paar.
- Löschen und Wiederherstellen einer Person über die Oberfläche der neuen App.
- Widerruf und Einwilligung über die Oberfläche (beides per SQL nachgestellt).
- Team-Abläufe in der App, Gleichzeitigkeit, Sperrkonflikte, Last (die Teamprüfung oben läuft nur über PostgREST).
- WebKit und Firefox.

## Nachstellen

```bash
D=<leerer Ordner ausserhalb des Repos>; mkdir -p $D/mig   # alle Migrationen samt der vier aus p0-a5 nach $D/mig
tests/real/serverschutz/stapel.sh $D
set -a; . $D/stapel.env; set +a
node --test tests/real/serverschutz/pruefung.mjs     # mit SRV-1 im Stapel: SSZ_SRV1=1
node --test tests/real/serverschutz/entscheidungen.mjs   # Stand von main: SSZ_STAND=main
node --experimental-strip-types --test tests/real/serverschutz/konto-funktion.mjs
tests/real/serverschutz/rueckbau.sh $D   # verändert den Stapel
# Die fünfte und sechste Prüfung kennen noch `accept_person`: vorher betreiber-sofort.sql in den Stapel laden (nur dort), vor rueckbau.sh wieder entfernen
docker exec -i ssz_db psql -U postgres -d postgres < tests/real/serverschutz/betreiber-sofort.sql
node --test tests/real/serverschutz/fremdpruefung/fuenfte-pruefung.mjs
# mehrere Stapel zugleich: SSZ_PREFIX=<name> vor stapel.sh, die Dateien der Fremdprüfung dann über praefix.sh starten
node --experimental-strip-types --test tests/real/serverschutz/fremdpruefung/zweite-nachpruefung.mjs   # ebenso dritte-nachpruefung.mjs
tests/real/serverschutz/fremdpruefung/migrationen.sh $D   # verändert den Stapel
```

`echte-app.mjs` braucht zusätzlich je einen Bau der alten und der neuen App; die Variablen stehen im Kopf der Datei.
Mit gesetztem `SSZ_JWT` behält ein neuer Stapel den Schlüssel, die Bauten bleiben brauchbar.
