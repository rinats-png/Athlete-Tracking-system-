# A7: Die Seite schliesst zwischen Daten und gemeinsamem Stand

Entwurf, nicht im Produktcode. Gemessen auf `8c392e6a`, nachgebauter Server, **keine Abnahme**. Code: [entwurf-abbruch.patch](entwurf-abbruch.patch).

## Kurz

- **Ein einziger Schreibvorgang geht, lohnt aber nicht.** Dafür müssten beide unter einen Schlüssel, und jede Eingabe schriebe den gemeinsamen Stand mit.
- **Empfehlung: den neuen gemeinsamen Stand vorher vormerken**, mit dem Fingerabdruck des Bestands, zu dem er gehört. Beim nächsten Start gilt er nur, wenn genau dieser Bestand gespeichert ist.
- **Belegt:** Ohne den Entwurf kommt Geleertes zurück, mit ihm nicht. Das gilt im Kern und in der echten App.
- Alte Bestände brauchen keine Migration.

## Was heute passiert

1. Das Gerät holt «Notiz: geholt» und speichert den Bestand.
2. Die Seite schliesst, bevor der gemeinsame Stand gespeichert ist.
3. Beim nächsten Lauf hält das Gerät die Notiz für hier geschrieben.
4. Ein anderes Gerät hat sie inzwischen geleert. Sie kommt ohne Frage zurück, überall.

Über alle Schreibvorgänge eines Laufs ist es **genau eine Stelle**, nach dem dritten Speichern (`tests/abbruch-stand.spec.ts`).

## Die drei Fragen

**1. Lässt sich beides in einem Schreibvorgang ablegen?** Der Gerätespeicher sichert nur je Schlüssel ganz oder gar nicht zu.

| | Ein gemeinsamer Schlüssel | **Vormerken (empfohlen)** |
|---|---|---|
| Schreibvorgänge | jede Eingabe schreibt beides | nur ein Abgleich, der etwas holt, schreibt einmal mehr |
| Schema | Migration und neue Version nötig | keine |
| Export, Zweitschrift, zweites Fenster | müssten den Stand überall ausnehmen | unberührt |
| Umfang | viele Stellen | 5 Dateien im Produktcode, eine davon neu |

**2. Wo ist die Grenze der Ablage?** Im vorhandenen Chromium passen 5,24 Millionen Zeichen, Umlaute zählen gleich. Safari und Firefox sind nicht gemessen.

| Bestand (künstlich) | Daten | gemeinsamer Stand | für Augenblicke doppelt |
|---|---|---|---|
| 1 Person, 3 Jahre | 331 000 | 26 000 | 26 000 |
| 20 Personen, 1 Jahr | 2 233 000 | 183 000 | 183 000 |

Passt der Vermerk nicht mehr hinein, entfällt er, und es gilt das heutige Verhalten. Ein voller Speicher wird dadurch nie zum neuen Fehler.

**3. Was bei alten Beständen?** Ohne Vermerk ändert sich nichts. Was vor dem Einbau schon in der Lücke steckte, repariert der Entwurf nicht. Eine Fassung ohne ihn übergeht den Vermerk.

## Warum er sicher ist

Mein erster Versuch behauptete etwas, das noch nicht im Gerät stand, und machte 56 von 1000 Saaten rot. Hier belegt der Bestand selbst, dass er gespeichert ist:

- Seite schliesst vor dem Bestand: Fingerabdruck passt nicht, der Vermerk verfällt.
- Seite schliesst danach: Er passt, der gemeinsame Stand wird nachgetragen, **bevor** jemand etwas eintippen kann.
- Ein zweites Fenster übernimmt den Bestand über denselben Ladeweg und trägt ebenfalls nach.

## Gemessen

| Prüfung | ohne | mit |
|---|---|---|
| Kern: Schliessen nach jedem Schreibvorgang, 2 Fälle | 2 rot | 2 grün |
| Echte App, je 3 Läufe (`tests/abbruch-stand-seite.spec.ts`) | 3 rot | 3 grün |
| Saaten 8000428, 9000256, 9000834 | rot | grün |
| 1000 frische Saaten ab 9100001, gleiche Abbruchstellen | 10 rot | 9 rot, **keine neu**, 9100533 behoben |
| `sync-bestand` mit Bildschirm | | grün |
| `sync` und `fassungswechsel` | | 21 grün |
| Zehn weitere Prüfdateien des Abgleichs ohne Bildschirm | | grün bis auf zwei Fälle, siehe unten |

**Zu den 1000 Saaten, offen gesagt:** Im einfachen Vergleich waren mit dem Entwurf 13 rot, vier davon neu (9100009, 9100098, 9100345, 9100453). Der zusätzliche Schreibvorgang verschiebt, an welcher Stelle
der Zufall abbricht. Zählt er im Prüfstand weder als Abbruchstelle noch beim Platz mit, sind alle vier grün. Es sind also vermutlich vorhandene Fehler an anderer Stelle: Mindestens 9100098 und 9100453 zeigen
zwei Geräte, die denselben Tag verschieden eintragen. Einzeln untersucht habe ich sie nicht. Für die Suche sind sie wertvoll.

**Zwei vorhandene Fälle werden rot**, `sync-zufall.spec.ts:547` für Training und Tagebuch. Sie verlangen am Ende, dass mindestens einmal gefragt wurde, als Beleg, dass die Lücke vorkam. Mit dem Entwurf gibt es sie nicht mehr.
Alle Zusagen über die Daten halten. Die Zeile wäre durch «keine Rückfrage» zu ersetzen, das ist strenger. Geändert habe ich sie nicht.

**Weiter rot mit A5, A6 und A7:** 8000087, 8000454, 8000520, 9000028, 9000054, 9000217, 9000477, 9000488. Diese Saaten haben andere Ursachen; bei den meisten geht es um denselben Tag auf mehreren Geräten, also um die Tagesregel.

Nicht geprüft: Safari, Firefox, iPhone, echter Stack, ein wirklicher Absturz des Browsers (nachgestellt ist er durch gesperrtes Schreiben).

## Einbau

Der Entwurf passt auf den neuen Stand `4af5f4c2`. Dort ist die Lücke ohne ihn weiter rot und mit ihm zu; Zufalls-, Zusammenführungs- und Fangnetzfälle sind grün (94) bis auf die zwei oben genannten. Die 1000 Saaten und der Bildschirmfall liefen nur auf `8c392e6a`. Aufwand klein, Risiko klein bis mittel: Er ändert die Reihenfolge im Speicherschritt von `sync.ts`. Nach der Tagesregel neu messen.
Die beiden neuen Prüffälle sind auf diesem Zweig als erwartet rot markiert; die Markierung fällt mit dem Einbau.
