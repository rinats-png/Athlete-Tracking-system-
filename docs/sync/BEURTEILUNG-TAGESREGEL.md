# Beurteilung der Tagesregel

Unabhängige Prüfung von `docs/sync/TAGESREGEL.md` auf `cloud/p0-tagesregel` (`b456e1d5`, nur Beschreibung, kein Code). Stand 23.12.2026.

> **Überholt in einem Punkt:** Die vier Bedingungen genügen nicht. Am gebauten Stand gemessen: [BEFUND-TAGESREGEL.md](BEFUND-TAGESREGEL.md).

## Urteil: trägt mit Bedingungen

Der Vergleich je Tag und Feld ist richtig und besser als der heutige Weg je Kennung. Zwei Bedingungen gehören vor dem Bau in die Regel,
zwei weitere in den ersten Lauf.

**Wie geprüft:** Lesen der Regel und ein kleines Modell ([tagesregel-modell.py](tagesregel-modell.py)): ein Tag, ein Feld, zwei Kennungen, zwei Geräte,
alle Reihenfolgen samt Abbruch vor dem Löschen der zweiten Zeile. Das Modell ist meine Lesart, nicht die App. Listenfelder, alte App, Widerruf und Rückgängig sind nur gelesen.

## Bedingung 1: Geleertes zählt als Angabe

**Kleinstes Gegenbeispiel.** Beide Zeilen des Tages tragen `a`, beide Geräte kennen sie.

1. A leert das Feld und schreibt die bleibende Zeile: leer.
2. A bricht ab, bevor die andere Zeile gelöscht ist (oder B liest genau dazwischen).
3. B hat `a`. In der anderen Zeile steht noch `a`, also «einig». B legt zusammen, schreibt `a` und löscht die andere Zeile.
4. A liest `a` und übernimmt es. **Das Geleerte ist still zurück.**

Beim Ändern fragt die Regel im selben Augenblick («`a` steht noch, eine weitere Zeile sagt `b`»), beim Leeren nicht. Dasselbe gilt für eine **gelöschte Einheit**:
Sie fehlt in der einen Zeile und steht noch in der anderen.

**Ergänzung der Tabelle:** Hat eine bekannte Zeile `a` verloren (Feld geleert oder Einheit entfernt) und trägt eine andere noch `a`, ist das eine Frage.
Im Modell ist der Verlust damit weg. Meist verschwindet die Frage von selbst, sobald die zweite Zeile gelöscht ist.
Hat das Gerät zugleich selbst geändert, muss die Frage auch «dort geleert» nennen. In meinem Modell fehlt das noch, und genau dort bleibt ein Verlust.

## Bedingung 2: Eine überholte Antwort wird nicht still verworfen

**(a) Zwei Geräte antworten gleichzeitig verschieden.** Eine Antwort kommt zuerst an, die zweite wird abgelehnt und neu verglichen.

- **Kreist nicht:** Ohne neue Eingabe eines Menschen endet jeder Ablauf im Modell, nach höchstens 10 Schritten. Neu gefragt wird nur nach einer neuen Eingabe.
- **Endet aber still:** Die zweite Antwort `b` ist nach der Regel keine «eigene Änderung», denn `b` stand schon in einer Zeile. Sie wird durch `a` ersetzt, und
  niemand erfährt es.
- **Bricht die erste nach dem Schreiben ab,** steht wieder `a` und `b` da, nur mit neuer Revision. Dann gewinnt die zweite, ebenso still.

Beide Menschen kannten beide Werte, ein unbekannter Wert geht also nicht verloren. Verloren geht eine Entscheidung. **Ergänzung:** Eine Antwort gilt als eigene
Änderung, bis sie im Konto steht. Wird sie abgelehnt und das Konto sagt etwas anderes, erscheint die Frage noch einmal. Den Abbruchfall schliesst das nicht;
ihn halte ich für tragbar.

**Eine Frage kann unbegrenzt offen bleiben,** wenn niemand antwortet. Das ist richtig so, muss aber sichtbar sein.

## (b) Die alte App überschreibt eine Zeile

**Die Lücke bleibt, auch mit der gebündelten Migration B.** B kennt nur gelöschte Personen und Konten. `20261222100000` gibt jeder Zeile eine
Revision, prüft sie aber nur in `push_series`. Die alte App schreibt daran vorbei, und ihr Schreiben enthält keine Revision, gegen die der Server vergleichen könnte.

Am meisten kostet es nach dem Zusammenlegen: Bleibt die Kennung der alten App übrig, trägt ihre Zeile auch die Werte der anderen. Ändert die alte App danach
etwas, schreibt sie ihren ganzen Eintrag darüber, und die andere Zeile gibt es nicht mehr. Die neue App liest das als «wissentlich geleert» und leert auch hier.

Schliessen kann es nur Teil C, alte Fassungen abweisen. Bis dahin ist es eine Entscheidung des Betreibers und keine Frage der Tagesregel.

## (c) Vorhandene Bestände mit zwei Zeilen am selben Tag

- **Bedingung 3: Der erste Lauf der neuen Fassung muss alles lesen.** Sonst kommen nur geänderte Zeilen, und ein alter Doppeltag bleibt unbemerkt, bis zufällig
  vollständig gelesen wird. Die Regel sagt nur «beim nächsten vollständigen Lesen».
- **Bedingung 4: viele Fragen auf einmal.** Gefragt wird je Tag. Wer lange zwei Geräte geführt hat, bekommt eine Frage je widersprüchlichem Tag.
  Vorher zählen und gesammelt zeigen, nicht als einzelne Unterbrechungen.
- Sonst trägt es: Gleiche Werte werden still vereinigt, verschiedene gefragt, nichts wird ohne Antwort ersetzt.

## Die übrigen Fragen

| Fall | Trägt es? |
|---|---|
| Alte App mit eigener Kennung | ja, eine weitere Zeile |
| Gleichzeitig ganzer Tag gelöscht und Feld geändert | ja, Frage |
| Widerruf | ja, wenn jede lebende Zeile geräumt wird. Der Lauf muss danach **fertig** werden: `widerruf-tag.spec.ts` ist auf `8c392e6a` rot |
| Listenfelder | ja, mit Bedingung 1 |
| Rückgängig | ja. Kommt inhaltsgleich nur ein alter Wert zurück, gilt der Vorbehalt aus `inhaltsbeleg.spec.ts` |
| Zwei Werte im selben Feld | ja, Frage |
| Gesendet, Antwort verloren, dort zurückgestellt | **nein, unverändert offen**: «Der alte Wert taucht wieder auf» heisst auch hier nicht «nie angekommen» |

## Für die Prüfung

- `tagesregel-welt.spec.ts` braucht den Abbruch **zwischen** den beiden Schreibvorgängen und **Leeren** als eigene Handlung, sonst findet sie Bedingung 1 nicht.
- Dazu «Antwort verloren» als eigener Schritt, getrennt von «Seite geschlossen».
- Die Tagesregel erklärt nicht jede rote Saat: 8000428 kommt vom Abbruch zwischen Daten und gemeinsamem Stand.

## Der Prüfprozess mit 8 GB (`sync-verschraenkt.spec.ts:88`)

Auf `8c392e6a` ist es **nicht** die Blockade nach dem Widerruf: Alle 27 Fälle enden und sind grün, in 39 Sekunden. Ein Arbeiter braucht dabei aber schon 3,2 GB.
Die Schleife läuft, solange `gap <= requests`, und `requests` kommt aus dem Lauf selbst. Macht eine Fassung je Lauf mehr Anfragen, wächst sie mit, im schlimmsten Fall ohne Ende.
Eine feste Obergrenze mit Fehlermeldung würde das zeigen. Seine Fassung habe ich nicht gesehen.
