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
  - **Ausgelieferte Fassung → neue App:** Berichtigt am 23.12.: Ab `97a2f5974` übernimmt der neue Service Worker hier sofort (`public/sw-uebernahme.js`). Ein zweites Fenster bleibt auf dem alten Code und speichert weiter mit Fassung 42 (gemessen von P0-C in Chromium, je ein Lauf; hier nicht nachgemessen). Der Fall F4 kann also schon bei der ersten Auslieferung eintreten. Vorher stand hier, die neue App warte, bis alle Reiter zu sind; das galt nur für einen Stand ohne diese Datei.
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

## Nachtrag, 23.12., 19:27 UTC: F4 mit `cloud/p0-kontowechsel` `b672f1e1` (eigene Zweitschrift je Bestandsfassung)

| Ablauf | gegen die ausgelieferte Fassung | gegen die Umgebung der Rückfallfassung |
|---|---|---|
| neuerer Reiter noch offen | grün, 3 von 3 | grün, 1 von 1 |
| neuerer Reiter schon zu | grün, 3 von 3 | grün, 1 von 1 |

Alle drei Messungen stehen danach auf dem Gerät und im Konto. F3 ist ebenfalls grün. Bekannte Grenzen, von P0-C als erwartete Fehlschläge festgehalten (`tests/zwei-reiter-start.spec.ts`):
Stürzt der neuere Reiter ab, bevor die Zweitschrift geschrieben ist, fehlt die Messung. Und was im älteren Reiter gelöscht wurde, kommt zurück, wenn dessen Fassung keine Löschmarken kennt.
