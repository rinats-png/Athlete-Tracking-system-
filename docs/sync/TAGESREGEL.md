# Tagesregel: ein Tagebuchtag, mehrere Kennungen

Stand: 23.12.2026, Entwurf auf `cloud/p0-tagesregel`, Grundstand `8c392e6a`. Gilt für das Tagebuch
(`diary`). Grundlage sind die Datenregeln des Abgleichs (R1 bis R9). Kein neues Schema, keine
Migration, keine Änderung am Server.

## Warum

Zwei Geräte ohne Verbindung legen denselben Tag je unter einer eigenen Kennung an. Bisher machte der
Abgleich daraus sofort eine Kennung: immer zwei aufs Mal, mit einem eigenen Weg je Lage (hier geändert,
dort schon zusammengelegt, gelöscht, geleert, dritte Zeile, offene Frage). Jeder Zufallslauf fand dazu
eine weitere Lücke. Die gemeinsame Ursache: Verglichen wurde je **Kennung**, gemeint ist der **Tag**.

## Die Regel

1. **Der Tag im Konto ist die Vereinigung aller lebenden Zeilen dieses Tages**, Feld für Feld. Vereinigung,
   nie Addition: 5000 und 5000 Schritte sind 5000.
2. **Verglichen wird je Feld**, was hier steht, was dieses Gerät je Zeile kannte und was dort steht.
3. **Zwei lebende Zeilen mit verschiedenen Werten im selben Feld sind eine Frage**, auf jedem Gerät, das beide
   sieht. Nie eine stille Wahl. Gleiche Werte sind kein Konflikt.
4. **Eine Zeile verschwindet erst, wenn keiner ihrer Werte mehr offen ist** und die bleibende Zeile nachweislich
   geschrieben ist.
5. **Beleg ist der Inhalt.** Ein Wert wird nur ersetzt, wenn der Ersetzende ihn kannte. Kennung des Geräts,
   Uhr und Zähler belegen nichts.

### Felder

| Art | Felder | Zusammenführen |
|---|---|---|
| Einzelwerte | Gewicht, Schlafdauer, Schlafqualität, Energie, Stress, Muskelkater, Schritte, Planeinhaltung | gleich: ein Wert. Verschieden: Frage |
| Text | Notiz | wie ein Einzelwert. Zwei verschiedene Notizen werden **nicht** aneinandergehängt, es wird gefragt |
| Liste | Einheiten | jede Einheit ist nach ihrer Kennung ein eigenes Feld: Verschiedene Einheiten bleiben alle, dieselbe Einheit mit verschiedenem Inhalt ist eine Frage |

Beschwerden (Muskelkater als Wert, Magen-Darm und RPE in der Einheit) sind im Tagebuch keine Liste. Verletzungen, Symptome
und Zyklus stehen nicht im Tagebuch und sind von dieser Regel nicht berührt.

## Zustände je Feld

*Bekannt* ist, was dieses Gerät je Zeile zuletzt gelesen **und eingearbeitet** hat. *Offen* ist ein Wert, den es
gelesen, aber nicht eingearbeitet hat: Zu ihm steht eine Frage.

*Eigene Änderung* heisst: Hier steht etwas anderes als in einer der bekannten Zeilen, und das ist noch nicht im Konto.

| Hier | Dort, verglichen mit dem Bekannten | Ergebnis |
|---|---|---|
| beliebig | nichts Neues | hier gilt |
| `a` | auch `a`, unter welcher Kennung auch immer | einig |
| leer, nie etwas gehabt | neu: `b` | `b` übernehmen |
| `a`, keine eigene Änderung | in derselben Zeile wurde aus `a` ein `b` | `b` übernehmen: Wer schrieb, kannte `a` |
| `a`, keine eigene Änderung | `a` steht in keiner Zeile mehr, dafür `b` | `b` übernehmen: `a` wurde wissentlich abgelöst |
| `a`, keine eigene Änderung | `a` steht in keiner Zeile mehr, sonst nichts | leeren |
| `a` | `a` steht noch, eine weitere Zeile sagt `b` | **Frage** |
| `a`, eigene Änderung | geändert zu `b` oder geleert | **Frage** |
| geleert, eigene Änderung | geändert zu `b` | **Frage** |
| geleert, eigene Änderung | neue Zeile mit einem anderen Wert `b` | `b` übernehmen: Geleert wurde der alte Wert, nicht dieser |
| `a` oder geleert, eigene Änderung | der alte, hier abgelöste Wert taucht unter anderer Kennung auf, seine frühere Zeile hat ihn nicht mehr | hier gilt: Er wurde nur umgelegt |
| wie zuvor | die frühere Zeile hat ihn auch noch | **Frage**: Ob umgelegt oder selbst eingetragen, ist nicht zu erkennen |

Mehrere neue Werte werden in der festen Reihenfolge der Kennungen eingearbeitet, auf jedem Gerät derselben.

## Verschwinden einer Zeile

- Es bleibt die **kleinste Kennung unter den lebenden Zeilen im Konto**. Eine noch nie gesendete Kennung weicht der dortigen.
- **Zuerst** wird die bleibende Zeile geschrieben, mit der Bedingung «Revision wie gelesen». **Erst wenn der Server das
  bestätigt hat**, geht in einem zweiten Aufruf die andere, wieder mit Bedingung. Wird der erste abgelehnt,
  entfällt der zweite, und der Lauf liest neu.
- Ist an der anderen Zeile ein Feld offen, wird sie nicht gelöscht, sondern auf die offenen Felder **gekürzt**.
- Wird ein Wert verworfen, der in einer anderen Zeile steht, wird die bleibende auch dann geschrieben, wenn sich ihr Inhalt nicht
  ändert. So fällt auf, wenn ein zweites Gerät im selben Augenblick anders entschieden hat.
- Was dieses Gerät wegen fehlender Einwilligung nicht sieht, bleibt in seiner Zeile stehen, bis ein Gerät mit Einwilligung es umlegt.

**Dazwischen** (bleibende Zeile geschrieben, andere noch da) kann ein ganz neues Gerät beide Zeilen lesen und kurz fragen, falls ein
Wert eben geändert wurde. Die Frage verschwindet von selbst, sobald die zweite Zeile weg ist.

## Fragen

- Eine Frage steht unter der Kennung, die der Tag auf diesem Gerät trägt, und nennt die strittigen Felder.
- Alle strittigen Werte bleiben im Konto in ihren Zeilen. Geht das fragende Gerät verloren, geht kein gesendeter Wert mit.
- Gibt es mehr als zwei Werte, wird nacheinander gefragt.
- Beantwortet jemand anders die Frage, verschwindet sie hier: Die abgelöste Zeile ist weg.
- Solange gefragt wird, meldet das Gerät nicht «abgeglichen». Unstrittige Felder gehen trotzdem in beide Richtungen.

## Löschen und Rückgängig

- **Tag löschen** löscht alle Zeilen dieses Tages, die das Gerät kannte. Hat eine davon einen offenen oder seither geänderten Wert, wird gefragt.
  Eine unbekannte Zeile mit nur umgelegten Werten geht mit, eine mit Neuem führt zur Frage oder bleibt als neuer Tag.
- **Rückgängig** holt den Tag mit seiner Kennung zurück. Steht der Tag inzwischen unter anderer Kennung dort, wird je Feld verglichen wie oben.
- **Nach dem Löschen neu eingetragen:** Der neue Eintrag kannte den alten. Er übernimmt dessen Zeile, ohne Frage.

## Widerruf

Geprüft wird, was dieses Gerät zeigen und senden darf; die Regel sieht zurückgehaltene Angaben nicht. Eine gekürzte Zeile
und eine offene Frage werden vor jedem Schreiben noch einmal um sie bereinigt. Trägt eine Frage danach nichts Sichtbares mehr, verschwindet sie.
Räumen nach dem Widerruf betrifft jede lebende Zeile des Tages, auch gekürzte.

## Die alte App daneben

Die ausgelieferte App kennt nur Kennungen und die Uhr. Sie zeigt zwei Zeilen eines Tages als zwei Einträge und schreibt ohne Bedingung.

- Ihre eigene Kennung für einen Tag ist für die neue App eine weitere Zeile: Vereinigung oder Frage.
- Hat die neue App ihre Zeile zusammengelegt und die alte App ändert sie noch einmal, lebt die Zeile wieder auf. Das ist wieder eine
  weitere Zeile; bereits Umgelegtes wird am Inhalt erkannt und nicht doppelt gefragt.
- Schreibt die alte App **über** eine Zeile, die sie nicht gelesen hatte, ist der überschriebene Wert im Konto weg. Das kann die App nicht verhindern, nur
  der Server (Entwurf, Teil B und C). Geräte, die den Wert noch haben, halten ihn für wissentlich geändert. **Diese Lücke bleibt.**

## Vorhandene Bestände

- Tage mit einer Zeile: nichts ändert sich, auch nicht im Vergleich. Der Weg dafür bleibt unverändert.
- Tage, die im Konto schon doppelt stehen: beim nächsten vollständigen Lesen vereinigt oder gefragt.
- Tage, die auf dem Gerät doppelt stehen (alte Fassung, Sicherung): Beide gehen zuerst hoch, dann gilt die Regel.
- Offene Fragen aus der jetzigen Fassung bleiben und lassen sich beantworten.

Im gemeinsamen Stand auf dem Gerät (`kydon.sync.base.v1`) kommt je Zeile eines mehrfachen Tages der Tag dazu, und eine offene Stelle nennt
den Fingerabdruck des strittigen Werts. Das ist kein Bestand und braucht keine Schema-Migration.

## Rückweg

App zurücknehmen genügt. `8c392e6a` übergeht den Tag im gemeinsamen Stand; eine offene Stelle gilt dort als «anders als hier», also wieder als
Frage. Gekürzte Zeilen sind gewöhnliche Tagebuchzeilen. Die ausgelieferte App liest den gemeinsamen Stand gar nicht.

## Wie es bewiesen wird

1. **Kleine Welt vollständig** (`tests/tagesregel-welt.spec.ts`): zwei Geräte, ein Tag, zwei Kennungen, zwei Felder; eintragen, ändern, leeren, löschen,
   rückgängig, antworten, abgleichen, Abbruch zwischen jedem Schritt, alle Reihenfolgen bis etwa sechs Schritte, danach Ruhe. Geprüft gegen die sechs
   Integritätsregeln des Betreibers.
2. Alle vorhandenen Fälle zum Abgleich, unverändert.
3. Zufallslauf auf 52000 bis 52599 und 8000000 bis 8000999. Jede rote Saat wird einzeln als App- oder Prüferfehler begründet.

**Trägt die Regel das nicht, wird sie zurückgenommen;** `8c392e6a` bleibt der sichere Stand.

## Was sie nicht löst

- Einheiten aus zwei Importen (`workouts`) behalten ihren Weg: Dort entscheidet der gleiche Inhalt, nicht der Tag.
- Gesundheitseinträge (U1) und das Löschen von Personen (U4) sind eigene Schichten.
- Zwei Menschen tragen unabhängig denselben Wert ein: Das zählt als eine Eingabe (R1).
