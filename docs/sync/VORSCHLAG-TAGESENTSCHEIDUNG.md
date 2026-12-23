# Vorschlag: Je Feld festhalten, was gilt und was abgelöst ist

Stand 23.12.2026, Grundlage für P0-A. **Nichts gebaut.** Gerechnet in einem eigenen Modell ([tests/tagesentscheidung-modell.spec.ts](../../tests/tagesentscheidung-modell.spec.ts)): kein Produktcode, nachgebauter Server, keine Abnahme.

## Antwort

**Jeder Eintrag bekommt eine eigene Kennung, und wer einen Wert ändert, leert oder eine Frage beantwortet, hält fest, welche Einträge er damit ablöst.** Beides steht in der Zeile selbst. Zwei Fassungen zusammenzuführen heisst dann nur noch vereinigen.

- Reihenfolge, Wiederholung, verlorene Antworten und Abbrüche ändern das Ergebnis nicht. Genau daran sind alle bisherigen Fassungen gescheitert, weil sie erraten mussten, wer was kannte.
- **Die fünfte Bedingung am Server entfällt, eine Migration auf dem Server ist nicht nötig.** Das berichtigt [BEFUND-TAGESREGEL.md](BEFUND-TAGESREGEL.md): Dort war «alles oder nichts» nötig, weil die Entscheidung nicht festgehalten war.
- Nötig ist eine Änderung des **lokalen Schemas** (Version +1, harte Regel 2).

## Die Regel

Je Tag und Feld stehen in der Zeile zwei Listen:

| | Inhalt |
|---|---|
| `live` | die geltenden Einträge, je `{ id, wert }`. «Leer» ist auch ein Wert. Nie eingetragen: leere Liste |
| `over` | Kennungen abgelöster Einträge, **ohne ihre Werte** |

1. **Zusammenführen:** beide `over` vereinigen, beide `live` vereinigen, davon alles in `over` streichen. Das gilt für zwei Zeilen desselben Tages genauso wie für zwei Fassungen einer Zeile.
2. **Anzeigen:** ein Wert in `live`: er gilt. Mehrere verschiedene: Frage. Mehrere gleiche: keine Frage, aber **beide Einträge bleiben stehen**.
3. **Eintragen, ändern, leeren:** neuer Eintrag; abgelöst wird, was hier gerade angezeigt wurde. Steht eine Frage offen, bleibt der andere Wert stehen.
4. **Antworten:** neuer Eintrag mit dem gewählten Wert; abgelöst werden alle, die zur Wahl standen. Antworten zwei gleichzeitig verschieden, wird noch einmal gefragt, nichts geht unter.
5. **Schreiben:** in die kleinste lebende Kennung, mit der gelesenen Revision, wie heute. **Erst wenn das bestätigt ist**, in einer eigenen Anfrage die übrigen Zeilen des Tages löschen, auch mit Revision.
6. **Einen ganzen Tag löschen** heisst alle Felder leeren. Die Zeile bleibt mit leeren Werten stehen, sonst kommt Gelöschtes von einem Gerät zurück, das lange aus war.

Eine Kennung muss zufällig sein. Der Fingerabdruck des Werts genügt nicht: Bei 80, dann 81, dann wieder 80 wäre das zweite 80 schon abgelöst.

## Gerechnet

Alle Reihenfolgen von Eintragen, Leeren, Antworten, Lesen, Schreiben, Löschen der zweiten Zeile, verlorener Antwort und Abbruch. Eine Eingabe zwischen Lesen und Schreiben ist dabei.

| Ausgangslage | Schritte | Lagen | Funde |
|---|---|---|---|
| nichts eingetragen | 6 | 25 865 | **0** |
| eine Kennung, beide kennen sie | 6 | 59 747 | **0** |
| zwei Kennungen, verschiedene Felder | 6 | 83 020 | **0** |
| zwei Kennungen, derselbe Wert | 6 | 134 997 | **0** |
| zwei Kennungen, verschiedene Werte | 6 | 155 074 | **0** |
| drei Geräte, zwei Kennungen | 5 | 140 306 | **0** |

Geprüft wird in jeder Lage: Jedes Gerät kennt am Ende genau die Werte, die niemand wissentlich abgelöst hat (kein Verlust, keine Wiederkehr, keine überflüssige Frage), es bleibt eine Zeile, und **jederzeit** steht im Konto, was es je hatte. Geht das fragende Gerät verloren, geht also kein gesendeter Wert mit.

Gegenprobe: vier absichtlich kaputte Fassungen, der Prüfer findet jede. Zweite Zeile zu früh gelöscht; Abgelöstes vergessen; gleiche Werte zu einem Eintrag gemacht; ohne Revision geschrieben.

## Zusammen mit der ausgelieferten App

**Nicht gerechnet, das ist der unsicherste Teil.** Die alte App kennt die Listen nicht und schreibt die ganze Zeile ohne sie zurück.

- Eine Zeile ohne Listen gilt als neuer Eintrag je Feld. Stimmt der Wert mit einem geltenden überein, geschieht nichts, sonst wird gefragt. Fehlt ein Feld, das hier gilt: auch fragen. Die neue App hält ihre Listen auf dem Gerät und schreibt sie wieder dazu.
- Überschreibt die alte App etwas, das noch kein neues Gerät geholt hat, ist es weg. Das kann nur der Server verhindern (Vorschlag C) und ist heute genauso.
- Je Tag, an dem die alte App schreibt, kann eine Frage mehr entstehen als heute.
- Neue Zeilen liest die alte App: Die Felder selbst bleiben, wo sie sind, die Listen kommen als zusätzliche Angabe dazu.

## Was beim Bau stimmen muss

- **Einwilligung:** In `live` stehen Werte. Wo ein Feld ohne Einwilligung nicht hinausgeht, darf es auch seine Listen nicht, und ein Widerruf räumt beide. Die Prüfung «kein Gesundheitsfeld im Konto» muss die Listen einschliessen.
- **Umstellung vorhandener Tage:** Ohne Zutun leiten alle Geräte aus Zeile, Feld und Wert dieselbe Kennung ab, sonst fragt jedes Gerät nach jedem Tag. Was hier geändert und noch nicht gesendet ist, löst den gemeinsamen Stand ab. Kommt derselbe Wert später
  wieder von einer alten App, darf er nicht als «schon abgelöst» gelten. Diese Unterscheidung ist noch zu entwerfen.
- **Trainingseinheiten:** jede Einheit nach ihrer Kennung ein eigenes Feld; Entfernen ist Leeren.
- **Grösse:** `over` wächst mit jeder Änderung. Was nie gesendet war, muss nicht hinein.
- **Wer hat geändert** wird nicht gespeichert, auch keine Uhrzeit und kein Gerät.

## Schritte

1. Unsicheres zuerst: alte App und Umstellung ins Modell aufnehmen, bis sechs Schritte. **Hält das nicht, hier anhalten.**
2. Listen und Vereinigen als reine Funktion in `src/domain`, mit diesem Modell als Prüffall gegen die echte Funktion.
3. Lokales Schema +1 mit Umstellung; Eintragen, Leeren und Antworten schreiben die Listen.
4. Abgleich des Tagebuchs darauf umstellen. Der heutige Weg für zwei Kennungen (`join`, die Sonderfälle zu Abgelöstem, `learned` für das Tagebuch) fällt weg, er bleibt nicht daneben stehen.
5. Einwilligung und Widerruf mit Listen.
6. Körperwerte: Sie haben eine Kennung je Tag und sind trotzdem betroffen (2 der 21 roten Startwerte). Dieselbe Regel, aber sie stehen im Dokument, also ein eigener Schritt.

## Abnahme

- Modell und echte Funktion: alle fünf Ausgangslagen **und** drei Geräte bis sechs Schritte ohne Fund, die vier Gegenproben schlagen an.
- `RESTE-STUFE1.md`, Zeilen 1 bis 3: alle Prüffälle ohne `test.fail` grün, alle bekannten Startwerte grün, 1200 frische ohne roten Tagebuchfall.
- Übrige Kernfälle wie vorher; alte App im Wechsel mit der neuen.
- Der echte Stapel. Vorher heisst nichts davon abgenommen.

## Nachtrag nach dem Gegenlesen (`bb8f7f95`, T1 bis T5)

Der Kern hält auch im Modell der Fremdprüfung (neun Schritte). Die folgenden Regeln sind **Entwurf, nicht gerechnet**. Der Server darf laut Betreiberauftrag vom 23.12., 19:00, dazugehören.

| Nr. | Regel |
|---|---|
| T1 | Regel 3 und 4 gelten so: Abgelöst wird, was beim **Beginn der Eingabe** oder beim Öffnen der Frage sichtbar war. Der Bildschirm merkt sich je Feld die Kennungen und gibt sie beim Speichern mit. Kam inzwischen etwas dazu, bleibt es stehen und wird gefragt |
| T2 | «Nie gesendet» endet mit dem **Versuch**. Der Vermerk wird vor dem Absenden dauerhaft gespeichert. Danach gehört jede abgelöste Kennung in `over` |
| T3 | Schreibt die alte App eine Zeile ohne Listen, entsteht je Feld ein Eintrag mit der Kennung **aus Zeile, Feld und Revision**. Alle Geräte leiten dieselbe ab, und bei jedem Schreiben ist es eine neue: Das zweite 80 ist damit nicht «schon abgelöst», es wird gefragt |
| T4 | Dieser abgeleitete Eintrag kommt **immer** dazu, auch wenn der Wert mit einem geltenden übereinstimmt. Gleiche Werte stellen keine Frage, und wer später ändert, löst beide ab |
| T5 | «Leer» entsteht nur, wenn **dieselbe Zeile** das Feld vorher hatte. In einer neuen Zeile heisst ein fehlendes Feld «nie eingetragen» |

**Was der Server dazu tun sollte:** ein Auslöser an `athlete_series`. Schreibt jemand ohne Kennzeichen über eine Zeile mit Kennzeichen, übernimmt er die alten Listen und legt die abgeleiteten Einträge selbst an. Er kennt die vorige Fassung sicher, ein Gerät nicht
immer. Damit ginge auch nicht verloren, was die alte App überschreibt, bevor ein neues Gerät es geholt hat. Er darf nichts zurückbringen, was ein Widerruf entfernt hat. Eigene Migration, die sechs geprüften bleiben unverändert.

**Weiter festzulegen:**
- Kennzeichen des neuen Formats in jeder Zeile, damit «Listen fehlen» eindeutig «alte App» heisst. Ein Widerruf entfernt die Listen seiner Felder und lässt das Kennzeichen stehen.
- Ein ganz geleerter Tag bleibt als Zeile stehen, zählt aber in keiner Auswertung als erfasst (`isEmptyEntry`).
- Trainingseinheiten: Hinzufügen und Entfernen als eigene Handlungen, nicht als ganze Liste.
- Eine zurückgespielte Sicherung legt neue Einträge an.
- Der Prüfer darf «abgelöst» nicht vom Verfahren übernehmen, sondern muss es aus dem Sichtbaren selbst herleiten.

## Offen

Ich habe Regel und Prüfer selbst geschrieben. Bitte beides unabhängig gegenlesen lassen, bevor gebaut wird, besonders die Annahme, dass «was hier angezeigt wurde» das ist, was ein Mensch wissentlich ersetzt.
