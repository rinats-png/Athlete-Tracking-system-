# Serverbedarf der App aus den Betreiberentscheidungen vom 24.12. (Vertrag)

Die App-Seite steht auf `cloud/abgleich-abschluss`, die Server-Seite auf `cloud/serverschutz-alte-apps` (`161bc6a9`,
`docs/sprint/SERVERSCHUTZ.md`). Beides ist nicht eingespielt und nicht abgenommen. Unter `supabase/` ist hier nichts geändert.

## Angebunden

| Server | App |
|---|---|
| `my_health_state`, `withdraw_health`, `allow_health`, `403 consent_withdrawn` | `healthWithdrawal.ts`: «Zweitschrift löschen» widerruft; der Beleg steht nur da, wenn der Server ihn gibt; gilt ein Widerruf, geht nichts hinaus und nichts geht am Gerät verloren |
| `delete_health_entries` mit `payload` | jede Löschung eines Eintrags (`deleted`) und Zeilen unter dem Widerruf einer Kategorie (`withdrawn`) |
| `reopen_health_entries` | vor dem Neuerfassen eines gelöschten Eintrags |
| `my_health_state.markers` | steht im Beleg: Kennungen ohne Inhalt |
| `403 owner_only` beim Ändern | ein Mitglied hat die Person ausgeleert: Sie wartet, alle anderen gleichen weiter ab |
| `delete_person`: `owner_only`, `keep` | `sync.ts`, `healthKnown.ts` |
| `payload: 'v1.'` | geleerte Vermerke zählen nicht als unlesbar; eine zurückgeholte Person wird neu hochgeladen |
| `my_sensitive_state` | nach dem Widerruf im Profil: «entfernt» erst bei null |
| `offer_person`, `cancel_person_offer`, `preview_person_move`, `request_person_move`, `withdraw_person_request`, `person_moves` | `personMove.ts`, `PersonMove.tsx`: anbieten, beantragen, Stand ansehen, zurückziehen. Entscheiden kann nur der Betreiber |
| `athlete_series.for_owner`, `athlete_kept`, `restore_trainer_deleted`, `finalize_trainer_deleted` | Teamverwaltung des Inhabers (`TeamDeleted.tsx`) |
| `delete-account`: `billing: 'cancel_failed'` | wie `partialBilling` |


Kennt der Server eine Funktion nicht (`PGRST202`), bleibt es beim bisherigen Weg.

## Offen am Server

1. **`delete_health_entries` vergleicht keine Fassung.** Eine gewöhnliche Löschung gilt der Fassung, die der Löschende gesehen hat. Die App
   belegt die Zeile darum zuerst mit `PATCH … updated_at=eq.<gelesen>` und löscht dann. Offen bleibt ein schmales Fenster: Wer genau zwischen
   beiden Aufrufen liest **und** schreibt, verliert seine Änderung. Geschlossen wäre es mit einem freiwilligen `at` je Eintrag (nur löschen,
   wenn `updated_at` noch so steht) und den nicht getroffenen Kennungen in der Antwort.
2. **«Wer bin ich im Team»:** Die App hält an und meldet. Damit eine geprüfte Berichtigung ankommt, braucht das Gerät eine lesbare Aussage des
   Servers: je Konto und Bestand die Personenkennung (oder «niemand davon») und eine Version, geschrieben nur vom Betreiberprozess mit Protokoll.
   Die App hat die Anwendung dafür (`answerSelf`), liest aber noch nichts. `person_uid` wird nie geändert.
3. **Widerruf ohne Gerät.** Der Widerruf gesundheitsnaher Angaben wirkt am Server erst, wenn ein Gerät räumt. `my_sensitive_state` macht das
   sichtbar, beschleunigt es aber nicht.
4. `my_data_deleted_at()` muss vor der App eingespielt sein; ohne sie erkennt ein Gerät eine Löschung von anderswo nicht sicher.
5. `athlete_series_held`: keine Räumung nach Zeit, solange niemand entschieden hat (Entscheidung 5).

Die Prüffälle `loeschen-abbruch-server` und `konto-abo-server` laufen hier gegen die bisherige Function `delete-account`. Mit der neuen
ändert sich ihre Reihenfolge; das gehört zur Zusammenführung.
