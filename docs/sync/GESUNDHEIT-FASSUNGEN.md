# Zwei Fassungen desselben Gesundheitseintrags

Umsetzung von [UEBERGABE-STUFE2.md](UEBERGABE-STUFE2.md), Punkt 1, und feste Fälle zu Punkt 3. Keine Migration, keine Änderung an `src/lib/store/`, `sync.ts` oder `client.ts`.

## Was jetzt gilt

| Lage | Ergebnis |
|---|---|
| Nur ein Gerät ändert | Seine Fassung gilt überall, auch wenn seine Uhr falsch geht. Keine Sicherung. |
| Beide ändern verschieden | Sichtbar bleibt überall die Fassung des Geräts, das zuletzt abgleicht. Die andere liegt dort als Sicherung. |
| Beide tragen dasselbe ein | Kein Fall. |
| Hier gelöscht, dort geändert (beide Reihenfolgen) | Die Änderung bleibt und steht wieder auf beiden Geräten. |
| Die Sicherung lässt sich nicht schreiben | Nichts wird überschrieben, der Lauf meldet `failed`. |
| Die Zusage der anderen Fassung ist unklar | Beide bleiben, wo sie sind, bis der Mensch antwortet. |
| Widerruf | Räumt auch die Sicherung. Kommt er, während sie entsteht, bleibt sie nicht liegen. |
| Anderes Konto auf demselben Gerät | Sieht die Sicherung nicht. |

- **Wer was kannte** entscheidet `changedBy` in `src/lib/health/bothVersions.ts`, keine Uhr. Gemerkt wird je Zeile zusätzlich `sent`: jede Fassung, die seit dem gemeinsamen Stand dort gestanden haben kann. Geht die Antwort verloren, hält das Gerät die eigene nicht für eine fremde, und eine Löschung dort trifft hier nichts, was der Löschende nicht kennen musste (H1). Geholtes wird sofort gemerkt, nicht erst am Ende des Laufs (H1b).
- **Die Sicherung** ist eine gewöhnliche aus `lib/store/unsent.ts` mit dem Merkmal `health: true`. Den Tag nennt nur ihr Inhalt, damit er mit einem Widerruf verschwindet.
- `HealthSyncReport.kept` zählt die ungeklärten Sicherungen. `ok` bleibt `true`; «alles abgeglichen» darf die Oberfläche nur bei `kept === 0` sagen.

## Vor dem Einmischen nötig: `gesundheit-begleitung.patch`

Diese Dateien lagen ausserhalb des Auftrags. Der Patch ist geprüft, aber nicht angewendet: `git apply docs/sync/gesundheit-begleitung.patch`.

1. **Anzeige** (`UnsentCopies.tsx`, `KeyPanel.tsx`, 8 Sprachen, dazu `tests/gesundheit-anzeige.spec.ts`): Ohne sie steht bei der Sicherung ein **falscher** Satz («Zu welchem Konto sie gehört, ist nicht bekannt»), und das Gesundheitsprofil nennt die offene Entscheidung nicht. Die Texte hat noch niemand gegengelesen.
2. **`tests/datenregeln.spec.ts`:** zweimal `test.fail()` entfernen. Beide Fälle sind erfüllt und melden sonst «Expected to fail, but passed».
3. **`tests/sync-gesundheit.spec.ts`:** Zwei ältere Fälle verlangen «hier gelöscht, dort geändert: die Löschung gilt». Das widerspricht der Festlegung in der Übergabe. **Bitte bestätigen**, dass die neuere gilt; der Patch stellt die Fälle darauf um.

## Gegenproben

Gemessen in einem eigenen Arbeitsordner, je ein eingebauter Fehler. A, D, I, J, K sind von Hand auf den heutigen Stand nachgezogen (`tests/gegenproben-waechter.spec.ts`).

| Fehler | Bemerkt von |
|---|---|
| A, D, I, K | je einem festen Fall |
| J (Widerruf bei offener Frage) | nur in der Lage «die Zeile ist im Konto schon geräumt». Steht sie noch da, liest der Lauf sie nach einem Widerruf neu, und der Fehler bleibt ohne Wirkung. |
| Uhr entscheidet, keine Sicherung | festen Fällen und Zufallslauf |
| Eigene Änderung nach Uhr | festen Fällen und Zufallslauf |
| Dort gelöscht, hier geändert: weg | festem Fall und Zufallslauf |
| Löschung trifft eine ungesehene Fassung | festem Fall und Zufallslauf |
| Sicherung überlebt den Widerruf | festen Fällen und Zufallslauf |
| Vergraben ohne Vergleich | nur festem Fall |
| Eigenes Gesendetes nicht erkannt | nur festem Fall |
| Ohne Sicherung überschreiben | nur festem Fall |

`tests/gesundheit-zufall.spec.ts`: zwei bis vier Geräte mit falschen Uhren, Abbrüche, verlorene Antworten, Schreiben mitten in einen Lauf, Neuladen, Widerruf. Je Lage 60 Saaten (`KYDON_SAAT`, `KYDON_LAEUFE`).

## Offen

- **Der allgemeine Zufallslauf** (`sync-zufall.spec.ts`, `getippt.ts`) ist unverändert: Er findet A, D, I, J und K weiterhin nicht selbst. Kontowechsel, Personenlöschung und Wiederherstellung fehlen auch im neuen Zufallslauf. Die 2000 neuen Startwerte stehen aus.
- **Ohne gemeinsamen Stand** (neue Phrase, geräumter Merkstand) weiss das Gerät nicht, wer geändert hat. Es sichert dann auch, wenn nur eine Seite geändert hat.
- **Gleiche Millisekunde (H2):** Schreibt ein anderes Gerät im selben Augenblick, unterscheidet sie der Schreiber der Zeile. Offen bleibt nur, dass EIN Gerät denselben Eintrag vor und nach einem Abgleich mit derselben Millisekunde ändert (stehende Uhr, `KYDON_GLEICH=1`).
- **Die Sicherung nennt nur den Tag, nicht den Wert (H3).**
- **Ohne gemeinsamen Stand und hier oder dort gelöscht** gilt weiter die bisherige Regel: Hier Gelöschtes entscheidet die Uhr, dort Gelöschtes geht auch hier. Eine Änderung kann dabei verloren gehen.
- **Löscht jemand die ganze Person**, bleibt eine schon angelegte Sicherung auf dem Gerät, bis er sie verwirft.
- Wie eine als Datei gespeicherte Sicherung beim Import neben dem vorhandenen Eintrag behandelt wird, ist nicht geprüft.
- Nur am nachgebauten Server geprüft, nicht an einer echten Datenbank und nicht auf zwei echten Geräten.
