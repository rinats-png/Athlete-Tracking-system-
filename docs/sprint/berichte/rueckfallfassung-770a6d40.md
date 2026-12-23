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

- **F4** betrifft den Wechsel von der alten zur neuen App mit zwei offenen Reitern, nicht nur den Rückfall. Zuständig: Abgleichkern. Verloren geht nur, was noch nicht abgeglichen ist. Mit Service Worker wartet eine neue Fassung, bis alle Reiter zu sind; das ist aus dem Code gelesen, nicht gemessen.
- **F5, Hinweg:** Die Rückfallfassung erschien erst, nachdem die App zweimal geschlossen und neu geöffnet war. Bis dahin läuft die neue App weiter.
- Nicht geprüft: der Bau mit der echten Adresse und die Auslieferung über den Hoster.
