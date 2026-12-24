# Serverbedarf der App aus den Betreiberentscheidungen vom 24.12. (Vertrag)

Die App-Seite steht auf `cloud/abgleich-abschluss`, die Server-Seite auf `cloud/serverschutz-alte-apps` (`e5a03944`,
`docs/sprint/SERVERSCHUTZ.md`). Beides ist nicht eingespielt und nicht abgenommen. Unter `supabase/` ist hier nichts geändert.

## Angebunden

| Server | App |
|---|---|
| `my_health_state`, `withdraw_health`, `allow_health`, `403 consent_withdrawn` | `healthWithdrawal.ts`: «Zweitschrift löschen» widerruft; der Beleg steht nur da, wenn der Server ihn gibt; gilt ein Widerruf, geht nichts hinaus und nichts geht am Gerät verloren |
| `delete_health_entries` mit `payload` | jede Löschung eines Eintrags (`deleted`) und Zeilen unter dem Widerruf einer Kategorie (`withdrawn`) |
| `reopen_health_entries` | vor dem Neuerfassen eines gelöschten Eintrags |
| `my_health_state.markers` | steht im Beleg: Kennungen ohne Inhalt |
| `403 owner_only` beim Ändern | ein Mitglied hat den Namen geleert: Die Person wartet, alle anderen gleichen weiter ab |
| `delete_person`: `owner_only`, `keep` | `sync.ts`, `healthKnown.ts` |
| `payload: 'v1.'` | geleerte Vermerke zählen nicht als unlesbar; eine zurückgeholte Person wird neu hochgeladen |
| `my_sensitive_state` | nach dem Widerruf im Profil: «entfernt» erst bei null |
| `offer_person`, `cancel_person_offer`, `preview_person_move`, `accept_person` | `personMove.ts`, `PersonMovePanel.tsx`; der Platz ist immer eine neue Zufallskennung; bei `sensitive` erst die Einwilligung, dann annehmen |
| `delete-account`: `billing: 'cancel_failed'` | wie `partialBilling` |

`403 person_stays` löst die App nicht aus: Sie ändert weder Inhaber noch Kennung einer Zeile.

Kennt der Server eine Funktion nicht (`PGRST202`), bleibt es beim bisherigen Weg.

## Offen am Server

1. **`delete_health_entries` vergleicht keine Fassung.** Eine gewöhnliche Löschung gilt der Fassung, die der Löschende gesehen hat. Die App
   belegt die Zeile darum zuerst mit `PATCH … updated_at=eq.<gelesen>` und löscht dann. Offen bleibt ein schmales Fenster: Wer genau zwischen
   beiden Aufrufen liest **und** schreibt, verliert seine Änderung. Geschlossen wäre es mit einem freiwilligen `at` je Eintrag (nur löschen,
   wenn `updated_at` noch so steht) und den nicht getroffenen Kennungen in der Antwort.
2. **«Wer bin ich im Team»** ist nicht der Umzug zwischen Konten. Die Antwort gilt je Gerät, ohne Protokoll:
   - Tabelle `self_links`: `user_id`, `pool`, `person_uid` (leer: niemand davon), `state` (`set` | `open`), `rejected text[]`, `version`,
     `updated_at`; Schlüssel `(user_id, pool)`. RLS: lesen nur `user_id = auth.uid()`, schreiben nur über die Funktion.
   - Protokoll `self_link_log`, nur anfügend: wer, wann, Bestand, vorher, nachher. Keine Namen, keine Gesundheitsangaben.
   - `self_link(p_pool uuid)` und `set_self_link(p_pool uuid, p_athlete_id text, p_open boolean, p_reject text, p_version int)` mit `status`
     `ok` | `conflict` | `forbidden`. Geprüft: Zugriff auf den Bestand, der Eintrag lebt dort, `p_version` stimmt.
   - `person_uid` wird nie geändert; fehlt sie, vergibt die Funktion eine neue, **nie** die des eigenen Kontos.
3. **Widerruf ohne Gerät.** Der Widerruf gesundheitsnaher Angaben wirkt am Server erst, wenn ein Gerät räumt. `my_sensitive_state` macht das
   sichtbar, beschleunigt es aber nicht.
4. `my_data_deleted_at()` muss vor der App eingespielt sein; ohne sie erkennt ein Gerät eine Löschung von anderswo nicht sicher.
5. `athlete_series_held`: keine Räumung nach Zeit, solange niemand entschieden hat (Entscheidung 5).

Die Prüffälle `loeschen-abbruch-server` und `konto-abo-server` laufen hier gegen die bisherige Function `delete-account`. Mit der neuen
ändert sich ihre Reihenfolge; das gehört zur Zusammenführung.
