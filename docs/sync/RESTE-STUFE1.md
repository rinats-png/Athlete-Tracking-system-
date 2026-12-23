# Bekannte Reste von Stufe 1

Was der Prüfcommit Stufe 1 bewusst nicht löst. Zeile 1 und 2 sind gelöst (siehe unten). Jede andere hat einen Prüffall, bis auf Zeile 9 mit `test.fail`: Er wird rot, sobald die Lage gelöst ist. Alles gegen den nachgebauten Server gemessen, keine Abnahme.
**Still** heisst: Etwas geht verloren oder kommt zurück, ohne dass jemand gefragt wird.

| Nr. | Lage | Was der Nutzer erlebt | Still? | Prüffall |
|---|---|---|---|---|
| 3 | Derselbe Tag auf zwei oder drei Geräten, dazu mehrere Störungen, Änderungen oder Antworten in ungünstiger Reihenfolge. | Je nach Fall: Ein Wert ist weg. Ein geleerter Wert steht wieder da. Ein ganzer Tag fehlt. Es heisst «abgeglichen», obwohl hier ein Eintrag fehlt. Eine Frage hat keinen Inhalt. | **ja** | `sync-zufall`, «bekannter Rest» (sechs Startwerte) |
| 4 | Derselbe Tag auf zwei Geräten, einer enthält nur Angaben, die unter die Einwilligung fallen, und die Einwilligung wird widerrufen. | Im Konto stehen für den Tag zwei Zeilen. Am Bildschirm fehlt nichts; mit erneuter Einwilligung ist es wieder eine. | nein | `widerruf-tag`, «nur Schlaf» |
| 5 | Denselben Gesundheitseintrag (zum Beispiel ein Symptom) ändern zwei Geräte. | Die spätere Geräteuhr gewinnt, die andere Fassung ist weg. | **ja** | `datenregeln`, «beide ändern denselben Eintrag» |
| 6 | Ein Gesundheitseintrag wird hier gelöscht und dort geändert. | Die Änderung ist weg. | **ja** | `datenregeln`, «hier gelöscht, dort geändert» |
| 7 | Eine alte Fassung der App läuft neben der neuen und schreibt über eine Änderung, die sie nie geholt hat. | Die Änderung ist weg. Das kann nur der Server verhindern. | **ja** | `seitenlesen-ausgeliefert`, letzter Fall; `datenregeln`, «Alte App» |
| 8 | Ein zweites Fenster ist vom Browser eingefroren, während es abgleicht. | Der Abgleich hier wartet ohne Ende und sagt es nicht. Verloren geht nichts. | nein, aber ohne Hinweis | `sync-sperre` |
| 9 | «Abmelden und Gerät leeren». | Nichts Sichtbares. Im Gerätespeicher bleibt ein Platzhalter aus lauter «x» (`kydon.reserve`), keine Angabe über jemanden. | nein | `security`, «kein einziger Schlüssel»: ohne Markierung **rot**. Gelöst in `3504f6c1` auf `cloud/b-nachladen-klein`, hier nicht ein zweites Mal gebaut |

## Zwei Sätze zur Aktualisierung der App

- Was jemand in der **alten** App gelöscht hat, ist nach dem Aktualisieren wieder da, wenn es im Konto noch steht: Die alte App hat Löschungen nie übertragen. (Fester Fall: `seitenlesen-ausgeliefert`, «in der ausgelieferten App gelöscht».)
- Was die alte App nach einem Widerruf noch hochgeladen hat, bleibt im Konto, solange dieses Gerät nicht aktualisiert ist. Wird die alte App dort gelöscht statt aktualisiert, findet diese Angaben niemand mehr.

## Wie oft

Zeile 3 hat dieselbe Wurzel wie die gelösten Zeilen 1 und 2: Jeder Tag bekommt auf jedem Gerät eine eigene Kennung, und zwei Kennungen müssen zusammenfinden. Der Zufallslauf stört viel öfter als ein Mensch. Dort sind von 30 bekannten Startwerten auf `21dcdd1a` 21 rot und 9 grün; in der gezielten Suche mit zwei Geräten, einem Tag und einem Feld waren es 10 von 2731 Abfolgen. Eine Häufigkeit im Alltag folgt daraus nicht. Mit der Behebung zu 1 und 2 sind es noch 18 rote; auf 1200 frischen Startwerten 16 statt 17, keiner neu.
Rot sind: 8000520, 8000037, 8000087, 8000717, 52098, 52463, 52477, 9000028, 9000054, 9000129, 9000217, 9000255, 9000329, 9000477, 9000695, 9100009, 9100098, 9100345.

## Gelöst: Zeile 1 und 2

Zwei Geräte legten denselben Tag an, bevor sie voneinander wussten, sendeten zugleich, und eine Antwort ging verloren oder die App wurde vorher geschlossen. Danach zeigte die Frage nur einen der zwei Werte oder keinen. Zwei Stellen:

- `learned` (`src/domain/syncMerge.ts`): Ein Feld, das als «offen» gesendet war, galt beim nächsten Lauf als geklärt. Steht dort nicht mehr das Alte, ist die Frage angekommen und bleibt offen.
- `reconcileSeries` (`src/domain/syncSeries.ts`): Die eigene, eben gesendete Löschung der zweiten Zeile wurde für die Löschung eines anderen gehalten und erzeugte eine Frage ohne Wert.

Prüffälle: `bekannte-reste`, vier Fälle ohne Markierung. Gegen den nachgebauten Server, keine Abnahme.
