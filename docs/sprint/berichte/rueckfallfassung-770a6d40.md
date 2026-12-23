# Rückfallfassung am echten Stapel, 23.12.2026

Geprüft: `cloud/b-rueckfall` `770a6d407` gegen die neue App `f3713e50`, nur lokal (`tests/real/rueckfall.real.ts`). 8 von 9 Fällen grün.

| Fall | Ergebnis | vorher (`91799d0c`) |
|---|---|---|
| F1 angemeldet, mit Ungesendetem | grün: nur die Meldung, keine Anfrage, nichts verändert | grün |
| F2 Bestand fehlt, Zweitschrift da (3 Fälle) | grün | grün |
| F3 neue App im anderen Reiter offen | grün | grün |
| F4 ältere Fassung läuft im anderen Reiter weiter | **rot**: sie überschreibt den neuen Bestand, eine Messung der neuen App ist weg | rot |
| F5 «Neu laden» holt die neue App | grün: ein Druck genügt | rot |
| F6 leeres Gerät am Konto der neuen App | grün | grün |
| F7 Zweitschrift antwortet erst nach fünf Sekunden | grün: die Meldung kommt | rot |

- **F4** betrifft den Wechsel von der alten zur neuen App mit zwei offenen Reitern, nicht nur den Rückfall. Zuständig: Abgleichkern. Verloren geht nur, was noch nicht abgeglichen ist. Mit Service Worker kommt es auf den Wechsel an (berichtigt am 23.12. nach Hinweis von P0-C; aus Code und Bau gelesen, nicht gemessen):
  - **Ausgelieferte Fassung → neue App:** Der neue Service Worker wartet auf eine Bitte, die der ausgelieferte Code nie schickt. Die neue App übernimmt erst, wenn alle Reiter zu sind.
  - **Neue App → jede spätere Fassung:** Ein Bildschirmwechsel in einem Reiter übernimmt sie für alle. Die anderen laufen mit dem alten Code weiter, bis dort der Bildschirm wechselt. So können zwei Fassungen nebeneinander schreiben.
  - **Neue App → Rückfallfassung:** Deren Service Worker wartet nicht; auch hier kann ein Reiter noch mit dem Code der neuen App laufen (F3).
- **F5, Hinweg:** Die Rückfallfassung erschien erst, nachdem die App zweimal geschlossen und neu geöffnet war. Bis dahin läuft die neue App weiter.
- Nicht geprüft: der Bau mit der echten Adresse und die Auslieferung über den Hoster.

## Nachtrag, 23.12. abends: F4 mit `cloud/p0-kontowechsel` `31562e41`

| Ablauf | Ergebnis |
|---|---|
| Neuerer Reiter noch offen, der ältere speichert | behoben, 4 von 4 (dreimal die ausgelieferte Fassung, einmal die Rückfallfassung als ältere): alle drei Messungen auf dem Gerät und im Konto |
| Neuerer Reiter schon zu, der ältere speichert | **rot**, 4 von 4: Die noch nicht abgeglichene Messung der neuen App fehlt beim nächsten Start, auf dem Gerät und im Konto |

F3 bleibt grün. Der zweite Ablauf ist neu in `tests/real/rueckfall.real.ts`.
