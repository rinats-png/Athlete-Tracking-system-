# Randlagen im Abgleich und Urteil zu `4af5f4c2`

Stand 23.12.2026. Nachgebauter Server, ohne Bildschirm, **keine Abnahme**. Fälle: `tests/abgleich-randlagen.spec.ts`. Keine Korrektur eingebaut.

## Kurz

- **Neuer Fehler, schwer: Beim Lesen in Seiten geht eine fremde Änderung still und dauerhaft verloren.** Er trifft vor allem ein neues Gerät mit mehr als 500 Einträgen.
- Monate aus, zwei Zeitzonen und vier Geräte: kein Fehler gefunden.
- Beide Entscheidungen des Bearbeiters auf `4af5f4c2` sind richtig. Mein Entwurf hätte an einer Stelle Daten gekostet.

## Der Fehler beim Lesen in Seiten

1. Ein Gerät liest mehr als 500 Zeilen, also in mehreren Anfragen.
2. Zwischen zwei Seiten ändert oder löscht ein anderes Gerät einen Eintrag, der schon gelesen ist. Seine Zeile bekommt eine höhere Nummer und kommt auf einer späteren Seite **noch einmal**.
3. Beide Fassungen stehen in der Liste. Es gilt die alte.
4. Der Lesestand steht danach auf dem Ende. Die Zeile wird nie wieder gelesen, und das Gerät meldet «abgeglichen».

| Was das Gerät danach tut | Ergebnis |
|---|---|
| nichts | zeigt für immer den alten Titel, Gelöschtes ist noch da |
| ändert denselben Eintrag | **überschreibt die fremde Änderung im Konto und auf dem anderen Gerät, ohne Frage** |

**Wann es vorkommt:** neues Telefon, während das alte weiter abgleicht, oder ein Trainer mit grosser Gruppe nach langer Pause. Mit bis zu 499 Zeilen gelesen: nicht möglich.

**Ursache bestätigt:** Behält `rowsAfter` in `sync.ts` je Eintrag nur die zuletzt gelesene Zeile, sind beide Fälle grün und die Folgen weg. Das ist eine Zeile. Eingebaut ist sie nicht.

## Was hält

| Lage | Geprüft |
|---|---|
| **Gerät Monate aus** | Training und Tagebuch; dort gelöscht oder geändert, hier unberührt, geändert, gelöscht oder neu; Löschvermerk noch da und schon entfernt. Dazu eine ganze gelöschte Person mit ungesendetem Training. Gefragt wird, wo beide Seiten etwas wollten |
| **Zwei Zeitzonen** | UTC+14 und UTC−11, dazu zwei Zonen mit halben Stunden. Kein Tag verschiebt sich, nichts wird umgeschrieben. Derselbe Augenblick ergibt zwei Kalendertage, beide bleiben |
| **Vier Geräte** | derselbe Tag mit vier verschiedenen Feldern in allen 24 Reihenfolgen und 40-mal gleichzeitig; vier verschiedene Gewichte in allen 24 Reihenfolgen |

**Zur Kenntnis:** Wer reist, bekommt für denselben Moment zwei Tagebuchtage. Das folgt aus der Ortszeit und ist kein Fehler des Abgleichs.

**Nicht geprüft:** Eingabe am Bildschirm in einer anderen Zeitzone, verschlüsselte Gesundheitseinträge in diesen Lagen, vier Geräte im Zufallslauf, echter Server.

## Urteil zu `4af5f4c2`

**1. Die `reread`-Bedingung darf nicht ganz entfallen: stimmt.** Nachgestellt: Ohne sie verschwindet eine Energie-Angabe, die eine ruhende Einwilligung verborgen hatte (2 Fälle rot). Mein Entwurf hatte sie gestrichen und war hier falsch.
Die Fassung des Bearbeiters vergleicht stattdessen den Inhalt und behebt die Blockade trotzdem. `entwurf-inhaltsbeleg.patch` ist damit **überholt, nicht mehr verwenden**.

**2. Die geänderte Erwartung in `widerruf-festgehalten` ist berechtigt.** Geht beim Schreiben des Dokuments das Netz weg und schreibt danach ein anderes Gerät, sieht «nie angekommen» genauso aus wie «angekommen und bewusst zurückgestellt». Dann ist eine Frage richtig.
Gegenprobe: jede Anfrage eines Laufs auf fünf Arten abgebrochen, beide Antworten. Gefragt wird genau an einer Stelle, der des Schreibens. Nach beiden Antworten sind Geräte und Konto gleich.
Eine Kleinigkeit: Der Kommentar dort sagt, das Dokument «ging gar nicht hinaus». Richtig ist: Das Gerät weiss es nicht.

**3. 1000 Saaten ab 9000001:** 12 rot. Zum Vergleich auf `ac5393c4`: 13, mit meinem Entwurf 8.

| | Saaten |
|---|---|
| rot | 9000028, 9000054, 9000129, 9000217, 9000255, 9000256, 9000329, 9000477, 9000488, 9000689, 9000695, 9000834 |
| gegenüber `ac5393c4` behoben | 9000042, 9000340, 9000483, 9000642, 9000701 |
| gegenüber `ac5393c4` neu | 9000129, 9000329, 9000689, 9000695. Alle vier waren schon auf `8c392e6a` rot, `4af5f4c2` hat sie also nicht verursacht |
| mit dem Entwurf zum Abbruch (A7) zusätzlich grün | 9000256, 9000834 |

Es bleiben zehn. Fast alle betreffen ein geleertes oder verschiedenes Feld am selben Tag, also die Tagesregel. Am einfachsten zu lesen sind 9000488 und 9000477: Ein Gerät trägt Schritte ein, leert sie wieder, und sie stehen weiter im Konto.
