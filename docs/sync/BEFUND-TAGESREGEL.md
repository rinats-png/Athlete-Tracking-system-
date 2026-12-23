# Befund: Kann die Tagesregel die fünf Schritte lösen?

Stand 23.12.2026, zu `cloud/p0-tagesregel` `92c7717b`. Gemessen in der kleinen Welt des Bearbeiters (`tests/tagesregelWelt.ts`): echte Rechenregeln, nachgebauter Server. Kein Beweis, keine Abnahme.

## Antwort

**Die Idee trägt, die jetzige Form nicht.** Je Tag und Feld zu entscheiden ist richtig. Aber eine Bedingung fehlt, eine ist nicht erfüllt, und ein Satz der Beschreibung stimmt nicht:

1. **Falsch ist der Satz, Tage mit einer Zeile könnten beim alten Weg bleiben.** Daher kommt «gelöscht, Frage offen, dann neu eingetragen».
2. **Es fehlt eine fünfte Bedingung:** Eine Entscheidung über den Tag gilt nur, wenn alle Zeilen, aus denen sie folgt, noch unverändert sind; sonst gar nicht. Daher kommt «Eingabe mitten im laufenden Abgleich». Das braucht den Server.
3. **Bedingung 2 ist nicht erfüllt** (Überholtes nicht still verwerfen): Leeren und Antworten werden nicht festgehalten, sondern aus dem Zeilenstand erraten.

Mit einem Versuch, der alle drei Punkte behandelt, sind bei fünf Schritten alle fünf Ausgangslagen grün. **Bei sechs Schritten ist er wieder rot.** Er zeigt die Richtung, ist aber keine fertige Lösung.

## Gemessen, fünf Schritte

| Fassung | nichts | eine Kennung | versch. Felder | derselbe Wert | versch. Werte | zusammen |
|---|---|---|---|---|---|---|
| wie geliefert | 0 | 40 | 18 | 0 | 28 | **86** |
| Prüfer berichtigt | 0 | 40 | 16 | 0 | 23 | 79 |
| + alles oder nichts | 0 | 40 | 4 | 0 | 23 | 67 |
| + jeder Tag über die Tagesregel | 0 | 0 | 0 | 0 | 27 | 27 |
| + Entscheidungen beachtet, ein Eintrag je Tag | 0 | 0 | 0 | 0 | 0 | **0** |
| dasselbe mit dem Prüfer wie geliefert | 0 | 0 | 0 | 0 | 0 | **0** |
| dasselbe **ohne** alles oder nichts | 0 | 0 | 12 | 0 | 8 | 20 |
| dasselbe, eine Zeile weiter auf dem alten Weg | 0 | 48 | 4 | 0 | 0 | 52 |

Die letzten zwei Zeilen zeigen: Weder die fünfte Bedingung noch der gemeinsame Weg ist verzichtbar.

**Sechs Schritte, voller Versuch** (die Ausgabe hört bei 40 Funden je Lage auf, es sind also **mindestens** so viele):

| nichts | eine Kennung | versch. Felder | derselbe Wert | versch. Werte |
|---|---|---|---|---|
| 6 | ≥ 40 | ≥ 40 | 14 | 8 |

Angesehen, nicht einzeln nachgestellt: Sie drehen sich um die Antwort «dort» auf einen gelöschten Tag, an dem inzwischen wieder etwas steht, und um das Zurücksetzen auf einen früheren Wert nach einer verlorenen Antwort des Servers. Die 6 sind
überflüssige Fragen zu einem leeren Tag, kein Verlust.

## Die Ursachen

**K1, eine Zeile geht am Tag vorbei.** Die Frage «dort gelöscht» speichert nur, dass gefragt ist, nicht mehr, welche Felder beide kannten. Trägt jemand nach dem Löschen Schritte ein und antwortet «hier», kommt entweder das unstrittig
gelöschte Gewicht zurück oder ein fremder Wert fällt weg, nach dem niemand gefragt hat.
*Behebung:* Jeder Tag läuft über die Tagesregel, und die Frage behält die bekannten Felder. Eine leere Zeile, die hier niemand kannte, bleibt stehen; sonst entstehen falsche Fragen (56 im Versuch).

**K2, die Schreibbedingung ist zu eng.** `push_series` vergleicht jede Zeile für sich und nimmt einen Teil an. Die Entscheidung stützt sich aber auf mehrere Zeilen.
*Behebung:* Der Aufruf nennt je Tag alle gelesenen Zeilen mit Revision; hat sich eine geändert, wird der ganze Tag abgewiesen. Neue Zeilen stören nicht, sie kommen beim nächsten Lauf dazu. Das ändert `20261222100000`. Sie ist
nirgends eingespielt, aber geprüft; ob sie dafür noch einmal aufgeht oder eine weitere Migration dazukommt, entscheidet die Steuerung.

**K3, Entscheidungen werden erraten.** Im Versuch waren vier Stellen nötig:
- Ein Wert, den dieses Gerät ersetzt oder geleert hat, kommt über eine andere Zeile wieder: fragen, nicht übernehmen.
- Wird das Strittige dort geleert, bleibt die Frage bestehen.
- Hat ein abgebrochener Lauf eine Frage angelegt, gilt der fremde Wert als zweifelhaft.
- Die Antwort «dort» darf keinen zweiten Eintrag desselben Tages auf dem Gerät hinterlassen. Der Versuch ändert das nur in der kleinen Welt; in der App ist die Stelle `decideConflict`.

**K4, der Prüfer** schreibt einem Gerät Wissen zu, das es nicht hatte (7 von 86 Funden). Das erklärt die Fehler nicht.

## Empfehlung

- **Nicht freigeben, und nicht vier Einzelstellen flicken.** Der Versuch flickt genau so und bricht bei sechs Schritten.
- Je Feld eine **festgehaltene Entscheidung**: neuer Wert und welche Werte er ersetzt, aufbewahrt, bis sie im Konto steht. Das ersetzt die vier Stellen durch eine Regel. Ausgearbeitet und gerechnet: [VORSCHLAG-TAGESENTSCHEIDUNG.md](VORSCHLAG-TAGESENTSCHEIDUNG.md). **Damit entfällt K2 samt der Änderung am Server.**
- Reihenfolge: K2 am Server entscheiden, K1, dann die festgehaltene Entscheidung, danach fünf und sechs Schritte.
- Dauert das länger als die übrigen Behebungen: ohne Tagesregel ausliefern und die doppelten Kennungen eines Tages als bekannte Lücke nennen. Welcher Weg, entscheidet der Betreiber.

## Nicht geprüft

- Der Versuch lief nur in der kleinen Welt: zwei Geräte, ein Tag, zwei Felder. Die übrigen Kernfälle (ohne die Fälle, die einen Browser brauchen): mit dem Versuch keiner neu rot, fünf neu grün.
- «Alles oder nichts» ist am nachgebauten Server nachgestellt, nicht in SQL.
- [versuch-tagesregel.patch](versuch-tagesregel.patch) ist ein Messaufbau mit Schaltern über Umgebungsvariablen, **nicht zum Einbau**.
