# Serverbedarf der App aus den Betreiberentscheidungen vom 24.12. (Vertrag)

Die App-Seite steht auf `cloud/abgleich-abschluss`, die Server-Seite auf `cloud/serverschutz-alte-apps` (`b6c4185a`,
`docs/sprint/SERVERSCHUTZ.md`). Beides ist nicht eingespielt und nicht abgenommen. Unter `supabase/` ist hier nichts geändert.

## Angebunden

| Server | App |
|---|---|
| `my_health_state`, `withdraw_health`, `allow_health`, `403 consent_withdrawn` | `healthWithdrawal.ts`: «Zweitschrift löschen» widerruft; der Beleg steht nur da, wenn der Server ihn gibt; gilt ein Widerruf, geht nichts hinaus und nichts geht am Gerät verloren |
| `delete_health_entries` mit `withdrawn` | Zeilen unter dem Widerruf einer Kategorie |
| `delete_person`: `owner_only`, `keep` | `sync.ts`, `healthKnown.ts` |
| `payload: 'v1.'` | geleerte Vermerke zählen nicht als unlesbar; eine zurückgeholte Person wird neu hochgeladen |
| `my_sensitive_state` | nach dem Widerruf im Profil: «entfernt» erst bei null |
| `offer_person`, `cancel_person_offer`, `preview_person_move`, `accept_person` | `personMove.ts`, `PersonMovePanel.tsx`; der Platz ist immer eine neue Zufallskennung |
| `delete-account`: `billing: 'cancel_failed'` | wie `partialBilling` |

Kennt der Server eine Funktion nicht (`PGRST202`), bleibt es beim bisherigen Weg.

## Offen am Server

1. **`delete_health_entries` ohne Vergleich.** Eine gewöhnliche Löschung gilt der Fassung, die der Löschende gesehen hat. Die Funktion
   vergleicht nicht; ein Eintrag, den jemand im selben Augenblick geändert hat, ginge mit. Darum löscht die App einzelne Einträge weiter
   mit `PATCH … updated_at=eq.<gelesen>`: wirksam, aber **ohne Zeile in `health_deletions` und ohne `erased`**. Gebraucht wird je Eintrag
   ein freiwilliges `at` (nur löschen, wenn `updated_at` noch so steht) und in der Antwort die nicht getroffenen Kennungen.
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
