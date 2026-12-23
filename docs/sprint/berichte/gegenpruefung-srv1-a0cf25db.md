# Gegenprüfung SRV-1, Migration B und Schlusslauf (23.12.2026, Sitzung «Supabase und Abgleich»)

Lokaler Stapel, nur 127.0.0.1, nichts produktiv. Alte App = `origin/main` (Schema 42), neue App = `e850eea8`. Das ist keine Abnahme.

## SRV-1 `a0cf25db` (`cloud/srv-1-server`), Prüffälle `tests/real/srv1-gegen.real.ts`

Eingespielt nach Migration B `990d8d98` und der Ergänzung zur Löschsperre, alle drei Migrationen zweimal, ohne Fehler.

| Was | Ergebnis |
|---|---|
| Ausgelieferte App nach dem Einspielen, Regeln aus, Grenze 0 (`alte-app`) | 16 von 16 |
| Neue App, Zusage und Widerruf W1–W4, Uhr bis 2 h vor und nach, Regeln aus | 8 von 8 |
| W5 mit Grenze 53 und Regel `sensitive`: Widerruf auf dem neuen Gerät, das alte gleicht weiter ab | **3 von 3 grün** (ohne SRV-1 rot) |
| Alte App abgewiesen (`abweisung`) | 14 von 15; V10 fragt ohne Anmeldung, das lässt SRV-1 absichtlich durch |
| Eigene Gegenfälle | 9 von 15 grün, 6 rot (unten) |

Grün: Löschvermerk ohne Körperwerte (G1), zweiter Widerruf (G2), Trainer-Abschriften (G5), alte Zusage ohne Netz (G8), nachgehende Uhr mit zweitem Widerruf (G8b),
Unverändertes nach dem Widerruf (G10), Anmelden/Widerrufen/Löschen während der Löschsperre (G12), Rechte (G13).

| Nr. | Befund | Gewicht | Vorschlag |
|---|---|---|---|
| G4 | **Verklemmung** (`40P01`), 3 in 15 Runden: Wiederherstellen (nur `deleted_at` auf leer, ohne `payload`) zugleich mit dem Widerruf. So schreibt die neue App (`healthSync.ts:389`). In 2 der 3 Fälle brach der **Widerruf** ab | mittel | `b_consent_lock` auch bei `update of deleted_at` |
| G3 | Person über `delete_person` gelöscht: ihr Nachweis bleibt offen. Es kommen keine Daten zurück | mittel | mit der Person beenden, eigener Grund, nicht als Widerruf |
| G7 | Über der Grenze kann eine abgewiesene App keine Person mehr löschen: Vermerk per PATCH 426, `delete_person` steht im selben Bereich (aus dem Code). Direktes DELETE geht | mittel | Löschen freigeben oder den Satz «Löschen bleibt frei» einschränken. Die App auf `main` meldet eine gelöschte Person ohnehin nie; es trifft spätere Fassungen |
| G11 | Ein Gerät, das den Widerruf über `Date` führt (Millisekunden), bekommt auf eine neue Zusage immer `withdrawn` | mittel, sobald die App es nutzt | auf Millisekunden vergleichen oder festlegen, dass der Text unverändert zurückgeht |
| G9 | Ein gesundheitsnaher Tag ohne Zusage hält die ganze Sendung von `push_series` auf (403) | gering, falls die App vorher filtert | in der Anleitung für die App nennen |
| G6 | Eine abgewiesene App kann widerrufen, aber ihre Werte im Konto nicht räumen; das geschieht erst nach dem Aktualisieren (wie V11) | bekannt, bewusst | im Text für die Person sagen. Die App auf `main` kennt diese Einwilligung nicht |

Nicht gemessen: gehosteter Dienst, Last, `health`-Regel mit einer App, die den Nachweis schreibt (gibt es noch nicht).

## Migration B `990d8d98`

`loeschschutz`: alle 12 Fälle grün, davon B8 zusammen mit TRF-1 im zweiten Anlauf (der erste brach vor der Messung am Prüfwerkzeug ab). Rückweg mit und ohne TRF-1 ohne Fehler.

## Schlusslauf `e850eea8`

255 grün. Rot und echt:
- **tag-abbruch**, Variante «nach dem Ankommen, erst geantwortet, local, Kennung A»: 5 von 5 rot, die neun anderen je 5 von 5 grün. Die Wahl «dieses Gerät» wirkt nicht, die Frage kommt wieder.
- **X1**: ein leerer zweiter Tageseintrag bleibt im Konto (ohne Gesundheitswerte).
- **W5** ohne Fassungsgrenze (siehe oben, mit Grenze grün).

Rot ohne neuen Befund: L4, L5, L8 (Korrektur auf `cloud/b-freigaben-seiten`), L7 (bekannte Lücke der geteilten Check-ins), P4 gegen Fassung 51 (der Fall beschreibt Fassung 42).
`widerruf-rueckfrage` nach berichtigter Reihenfolge im Prüffall 8 von 8. F4 mit `b672f1e1`: siehe [Rückfallfassung](rueckfallfassung-770a6d40.md).
