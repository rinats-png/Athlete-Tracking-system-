# Bekannte Reste von Stufe 1

Was der Prüfcommit Stufe 1 bewusst nicht löst. Jede Zeile hat einen Prüffall, bis auf Zeile 9 mit `test.fail`: Er wird rot, sobald die Lage gelöst ist. Alles gegen den nachgebauten Server gemessen, keine Abnahme.
**Still** heisst: Etwas geht verloren oder kommt zurück, ohne dass jemand gefragt wird.

| Nr. | Lage | Was der Nutzer erlebt | Still? | Prüffall |
|---|---|---|---|---|
| 1 | Zwei Geräte tragen denselben Tag ein, bevor sie voneinander wissen. Beide senden im selben Augenblick, und danach geht eine Antwort des Servers verloren. | Das zweite Gerät fragt, zeigt aber nur noch einen der zwei Werte oder gar keinen. Je nach Antwort ist einer der Werte weg, oder beide. | **ja** | `bekannte-reste`, «Antwort verloren» (zwei Fälle) |
| 2 | Wie 1, aber die App wird vor der Antwort geschlossen. | Dasselbe. | **ja** | `bekannte-reste`, «schliesst jemand die App» (zwei Fälle) |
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

Zeilen 1 bis 3 haben dieselbe Wurzel: Jeder Tag bekommt auf jedem Gerät eine eigene Kennung, und zwei Kennungen müssen zusammenfinden. Der Zufallslauf stört viel öfter als ein Mensch. Dort sind von 30 bekannten Startwerten auf `21dcdd1a` 21 rot und 9 grün; in der gezielten Suche mit zwei Geräten, einem Tag und einem Feld waren es 10 von 2731 Abfolgen. Eine Häufigkeit im Alltag folgt daraus nicht.
Rot sind: 8000520, 8000037, 8000087, 8000717, 52098, 52357, 52463, 52477, 9000028, 9000054, 9000129, 9000217, 9000255, 9000329, 9000477, 9000689, 9000695, 9100009, 9100098, 9100345, 9100453.

## Spur zu 1 und 2 (nicht verfolgt)

Das Gerät, dessen Antwort ausblieb, hat seine Zeile schon mit der fremden zusammengelegt und die Frage gestellt. Beim nächsten Abgleich schreibt es über die bleibende Zeile einen **leeren** Wert, während die Frage noch offen ist. Danach zeigt die Frage «leer» statt des Werts des anderen Geräts. Wer hier ansetzt: `separate` und die Zusammenlegung zweier Kennungen in `src/lib/supabase/sync.ts`.
