# Bekannte Reste von Stufe 1

Was der Prüfcommit Stufe 1 bewusst nicht löst. Zeile 1 und 2 sind hier behoben (siehe unten), bleiben aber in der Liste, bis die Fremdprüfung es bestätigt. Jede andere hat einen Prüffall, bis auf die Zeilen 1, 2, 9 und S1a mit `test.fail`: Er wird rot, sobald die Lage gelöst ist. Alles gegen den nachgebauten Server gemessen, keine Abnahme.
**Still** heisst: Etwas geht verloren oder kommt zurück, ohne dass jemand gefragt wird.

| Nr. | Lage | Was der Nutzer erlebt | Still? | Prüffall |
|---|---|---|---|---|
| 1, 2 | Zwei Geräte legen denselben Tag an, bevor sie voneinander wissen, und eine Antwort geht verloren oder die App wird vorher geschlossen. Dazu die Variante A1a der Fremdprüfung (Antwort «hier»). | Ein Wert ist weg oder der Tag leer. Mit `e0bb0b35` in der Suche nicht mehr gefunden; Mit der Tagesregel (`cloud/p0-a2-einbau`) in allen Abfolgen bis drei Handlungen nicht mehr gefunden; Nachprüfung steht aus. | **ja**, vor der Behebung | `bekannte-reste`, sechs Fälle ohne Markierung |
| S1a | Zu einem Körperwert ist eine Frage offen, und die Person wird auf dem anderen Gerät gelöscht. | Person, Frage und Wert sind weg, es heisst «abgeglichen». | **ja** | `fremdpruefung-person-frage` auf `cloud/abnahme-abgleich`: **rot** |
| 3 | Derselbe Tag auf zwei oder drei Geräten, dazu mehrere Störungen in ungünstiger Reihenfolge. | **Mit der Tagesregel für Tagebuchtage nicht mehr gefunden** (`cloud/p0-a2-einbau`). Es bleibt: ein **Körperwert** (`biometrics`), der keine Tagesregel hat, geht still verloren, oder ein geleerter steht wieder da. Dazu eine strittige Entscheidung (Startwert 921104). | **ja**, nicht im Tagebuch | `sync-zufall`, «bekannter Rest» 8000717; dazu Startwerte 900169, 920377, 920492, 920960 |
| 4 | Derselbe Tag auf zwei Geräten, einer enthält nur Angaben, die unter die Einwilligung fallen, und die Einwilligung wird widerrufen. | Im Konto stehen für den Tag zwei Zeilen. Am Bildschirm fehlt nichts; mit erneuter Einwilligung ist es wieder eine. | nein | `widerruf-tag`, «nur Schlaf» |
| 5 | Denselben Gesundheitseintrag (zum Beispiel ein Symptom) ändern zwei Geräte. | Die spätere Geräteuhr gewinnt, die andere Fassung ist weg. | **ja** | `datenregeln`, «beide ändern denselben Eintrag» |
| 6 | Ein Gesundheitseintrag wird hier gelöscht und dort geändert. | Die Änderung ist weg. | **ja** | `datenregeln`, «hier gelöscht, dort geändert» |
| 7 | Eine alte Fassung der App läuft neben der neuen und schreibt über eine Änderung, die sie nie geholt hat. | Die Änderung ist weg. Das kann nur der Server verhindern. | **ja** | `seitenlesen-ausgeliefert`, letzter Fall; `datenregeln`, «Alte App» |
| 8 | Ein zweites Fenster ist vom Browser eingefroren, während es abgleicht. | Behoben 24.12.: Nach einer Minute sagt die App, dass ein anderes Fenster den Abgleich hält, und versucht es von selbst wieder. Verloren geht nichts. | nein | `sync-sperre` |
| 9 | «Abmelden und Gerät leeren». | Nichts Sichtbares. Im Gerätespeicher bleibt ein Platzhalter aus lauter «x» (`kydon.reserve`), keine Angabe über jemanden. | nein | `security`, «kein einziger Schlüssel»: ohne Markierung **rot**. Gelöst in `3504f6c1` auf `cloud/b-nachladen-klein`, hier nicht ein zweites Mal gebaut |

A1b der Fremdprüfung («setzt zurück»: Beide kennen 70; hier 71 und bewusst zurück auf 70, dort 72; dann galt still 72; 91 von 903 Abfolgen) ist auf `cloud/p0-a2-einbau` mit der Tagesregel behoben: 1515 Abfolgen, 0 rot. Die Fremdprüfung hat es noch nicht nachgeprüft.

## Zwei Sätze zur Aktualisierung der App

- Was jemand in der **alten** App gelöscht hat, ist nach dem Aktualisieren wieder da, wenn es im Konto noch steht: Die alte App hat Löschungen nie übertragen. (Fester Fall: `seitenlesen-ausgeliefert`, «in der ausgelieferten App gelöscht».)
- Was die alte App nach einem Widerruf noch hochgeladen hat, bleibt im Konto, solange dieses Gerät nicht aktualisiert ist. Wird die alte App dort gelöscht statt aktualisiert, findet diese Angaben niemand mehr.

## Wie oft

Zeile 3 hat dieselbe Wurzel wie die gelösten Zeilen 1 und 2: Jeder Tag bekommt auf jedem Gerät eine eigene Kennung, und zwei Kennungen müssen zusammenfinden. Der Zufallslauf stört viel öfter als ein Mensch. Dort sind von 30 bekannten Startwerten auf `21dcdd1a` 21 rot und 9 grün; in der gezielten Suche mit zwei Geräten, einem Tag und einem Feld waren es 10 von 2731 Abfolgen. Eine Häufigkeit im Alltag folgt daraus nicht. Mit der Behebung zu 1 und 2 sind es noch 18 rote; auf 1200 frischen Startwerten 16 statt 17, keiner neu.
Rot sind: 8000520, 8000037, 8000087, 8000717, 52098, 52463, 52477, 9000028, 9000054, 9000129, 9000217, 9000255, 9000329, 9000477, 9000695, 9100009, 9100098, 9100345.

## Behoben, Nachprüfung steht aus: Zeile 1 und 2

Zwei Geräte legten denselben Tag an, bevor sie voneinander wussten, sendeten zugleich, und eine Antwort ging verloren oder die App wurde vorher geschlossen. Danach zeigte die Frage nur einen der zwei Werte oder keinen. Zwei Stellen:

- `learned` (`src/domain/syncMerge.ts`): Ein Feld, das als «offen» gesendet war, galt beim nächsten Lauf als geklärt. Steht dort nicht mehr das Alte, ist die Frage angekommen und bleibt offen.
- `reconcileSeries` (`src/domain/syncSeries.ts`): Die eigene, eben gesendete Löschung der zweiten Zeile wurde für die Löschung eines anderen gehalten und erzeugte eine Frage ohne Wert.

Prüffälle: `bekannte-reste`, vier Fälle ohne Markierung. Gegen den nachgebauten Server, keine Abnahme.

## Gelöst: Antwort «hier», während das andere Gerät ohne Antwort blieb (Fremdprüfung)

A trägt 71 ein, B 72. A sendet, B gleicht ab, B sendet noch einmal und erfährt das Ergebnis nicht; A antwortet «hier» (71). Danach nahm B das Gewicht aus der bleibenden Zeile heraus, weil es seinen Wert dort hineingeschrieben hatte und die abgelöste Zeile gelöscht war. Beide Geräte waren leer, ohne Frage. Jetzt nimmt `reconcileSeries` nur heraus, was noch der Wert aus der abgelösten Zeile ist; steht dort etwas anderes, wird gefragt.

Prüffälle: `bekannte-reste`, zwei Fälle «Antwort «hier», während das andere Gerät keine Antwort bekam» (ohne die Behebung rot). Suche der Fremdprüfung bis drei Handlungen, derselbe Tag neu auf zwei Geräten: Gewicht und Gewicht 1624 Abfolgen, vorher 4 rot, jetzt 0; mit verschiedenen Feldern keine rot. Gegen den nachgebauten Server, keine Abnahme.
