# Befund: Seitenweises Lesen, ausgelieferte Fassung und Aktualisierung

Stand 23.12.2026. Ausgeliefert ist `fcb5f5c8` (`origin/main`). Gefragt war, ob das doppelte Lesen bei mehr als 500 Zeilen auch dort vorkommt.
Statt nur zu lesen, liess sich ihr Quelltext gegen den nachgebauten Server ausführen: `tests/seitenlesen-ausgeliefert.spec.ts`. Keine Abnahme.

## Antwort

**Das doppelte Lesen gibt es dort nicht**, weil sie gar nicht in Seiten liest. Sie hat dafür zwei andere Lücken, und die zweite wird **bei der Aktualisierung auf die neue App zum Datenverlust im Konto.**

| | Ausgelieferte App | Nach der Aktualisierung |
|---|---|---|
| **1. Mehr Zeilen, als der Dienst je Antwort liefert** (Nachbau: 1000) | Sie holt den ersten Teil, meldet keinen Fehler und merkt sich den jüngsten Stand. Der Rest kommt auf diesem Gerät **nie** an: 1200 Trainings im Konto, 1000 zu sehen. Im Konto fehlt nichts | geheilt, alle 1200 da, keine Frage |
| **2. Ein anderes Gerät schreibt zwischen Lesen und Merken**, auch bei wenigen Zeilen | Die fremde Änderung wird übersprungen, für immer. Im Konto steht sie richtig | **Der alte Wert dieses Geräts überschreibt die fremde Änderung im Konto, ohne Frage** (gemessen, auch wenn hier niemand etwas geändert hat). Neue fremde Einträge kommen dagegen an |
| **Personen** | dieselbe Grenze: 1100 im Konto, 1000 zu sehen. Keine verschwindet | nicht mit so vielen gemessen |

Zu 1: Die Grenze stellt der Dienst ein; üblich sind 1000. Beim gehosteten Projekt **nicht nachgesehen**. Betroffen ist vor allem ein neues Gerät mit grossem Bestand, denn später holt es nur Neues. Die Reihenfolge ist dort
nicht festgelegt; es fehlen also nicht unbedingt die ältesten.
Zu 2: Das Fenster dauert so lange wie das Schreiben, und die alte App gleicht nur auf Antippen ab. Selten also, aber dauerhaft. Die Lücke 1 kann dieselbe Folge haben, wenn unter den nicht geholten Zeilen Änderungen an bekannten
Einträgen sind (aus dem Code, nicht gemessen).

## Behebung für Punkt 2, vor der Auslieferung

`legacySeries` in `src/lib/supabase/sync.ts` glaubt dem alten Lesestand: «älter als dieser Stand» gilt als «hier gekannt». Das stimmt nicht. Die ausgelieferte App merkt sich zudem `seriesPushedAt` nicht, darum gilt jeder Unterschied als
eigene Änderung.

[entwurf-aktualisierung.patch](entwurf-aktualisierung.patch), zwei Zeilen: Ohne `seriesPushedAt` gilt eine Zeile nur als gekannt, wenn dieses Gerät sie selbst geschrieben hat. Sonst wird bei einem Unterschied gefragt.

| Gemessen auf `f3713e50` | ohne | mit |
|---|---|---|
| fremde Änderung verpasst, hier unberührt | im Konto still überschrieben | bleibt im Konto, eine Frage |
| fremde Änderung verpasst, danach hier geändert | im Konto still überschrieben | bleibt im Konto, eine Frage |
| Kernfälle zu Bestand, Aktualisierung, Zufall, Verschränkung, Randlagen, Personen, Tagesfrage | | 245 grün, 12 übersprungen; 6 brauchen den Browser und liefen hier nicht |

Preis: Im ersten Fall eine Frage, die mit besserem Wissen nicht nötig wäre. Die alte App hat dieses Wissen nicht hinterlassen.
Die zwei Prüffälle stehen als bekannt rot (`test.fail`). Mit der Behebung melden sie «Expected to fail, but passed»; dann die Zeile entfernen.
Der Browser muss die Behebung noch bestätigen, und am echten Stapel ist sie nicht gemessen.

## Der Commit `f3713e50`

Gelesen, **beide Änderungen sind richtig**. `rowsAfter` behält je Eintrag die zuletzt gelesene Zeile; weil nach Revision gelesen wird, ist das immer die jüngste. Ihr Platz in der Liste rückt mit nach hinten, die Reihenfolge stimmt also weiter.
`heads` liest ab der letzten Kennung statt nach Position; damit verschiebt ein geräumter Vermerk nichts mehr. Eine Person, die **während** des Lesens mit kleinerer Kennung dazukommt, fehlt bis zum nächsten Lauf; das ist harmlos.
Offen: ob der Dienst Kennungen beim Vergleich («gt») genauso ordnet wie beim Sortieren. In Postgres gilt für beides dieselbe Sortierregel der Spalte; gemessen ist es nur am Nachbau.
