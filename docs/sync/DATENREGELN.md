# Datenregeln des Abgleichs

Stand: 23.12.2026, gemessen an Commit `1295f6b8`. Verbindlich für jede Änderung am
Abgleich. Jede Regel ist so geschrieben, dass ein Prüffall sie ohne Urteil entscheidet.

**Heute:** *ja* = in den genannten Fällen eingehalten; *nein* = mindestens ein Fall verletzt
sie; *unbekannt* = nicht geprüft. «Ja» gilt nur für den nachgebauten Server, wenn nichts
anderes dasteht, und ist keine Abnahme.

**Fälle:** `DR` = `tests/datenregeln.spec.ts`. `test.fail` darin markiert eine heute
verletzte Regel; der Fall wird rot, sobald sie gilt, dann fällt die Markierung weg.

**Nachtrag `cb9d3087`:** Dort halten in `DR` zwei der acht markierten Fälle mehr, Personenlöschung während einer
Eingabe und derselbe Tag auf drei Geräten; ihre Markierungen `test.fail` sind beim Zusammenführen zu entfernen. Die
drei genannten Saaten sind grün, dafür sind dort 13 andere rot (Liste im KORREKTURVORSCHLAG); R1 und R6 bleiben
also verletzt. Sechs Fälle in `DR` bleiben rot. Neu zu prüfen: Niemand schreibt `athlete_documents` per
`upsert` (Voraussetzung für die Sperrfolge am Server, siehe KORREKTURVORSCHLAG, Teil B).

**Nachtrag `ac5393c4`:** U2 und U5 halten in `DR`. Neu gemessen und verletzt: `tests/inhaltsbeleg.spec.ts` (bewusst Zurückgestelltes
wird nach einer verlorenen Antwort überschrieben) und `tests/widerruf-tag.spec.ts` (nach einem Widerruf wird der Abgleich nie fertig;
auf diesem Zweig grün, weil der Stand hier älter ist).

## Begriffe für die Messung

- **Eingabe:** jede Fassung eines Eintrags, die ein Mensch gespeichert hat.
- **Sichtbar:** steht im Bestand eines Geräts, in einer offenen Frage oder in einer Sicherung des Ungesendeten.
- **Ruhe:** jedes Gerät hat mit Netz so oft abgeglichen, bis zwei Runden lang niemand mehr schreibt.

## Die Regeln

### R1. Kein stiller Verlust
Jede Eingabe ist nach der Ruhe sichtbar, ausser ein Mensch hat sie selbst ersetzt, gelöscht oder in einer Frage verworfen.

- **Messung:** Prüflauf führt Buch über alle Eingaben. Nach der Ruhe: Buch minus sichtbare Fassungen minus begründete Abgänge = leer.
- **Begründeter Abgang:** Das Gerät, das ersetzt oder löscht, hatte genau diese Fassung vorher im Bestand.
- **Ausnahmen:** widerrufene Gesundheitsangaben (R2); gleicher Inhalt unter zwei Kennungen zählt als eine Eingabe; Merkstände von Hinweisen.
- **Heute: nein.** Verletzt durch älteren Gerätespeicher, gleichzeitigen Eintrag bei Personenlöschung, alte App, denselben Tag auf drei Geräten, Löschen gegen Rückgängig und die Gesundheitsschicht (acht markierte Fälle in `DR`), dazu Saat 7000497 in `sync-zufall`.

### R2. Widerrufenes kommt nicht zurück
Nach einem Widerruf steht keine Angabe dieser Einwilligung lesbar auf dem Server oder in einer Freigabe, und kein Gerät schreibt sie zurück.

- **Messung:** Nach der Ruhe alle Zeilen und Freigaben öffnen und jede Angabe der Kategorie suchen. Danach ein Gerät dazunehmen, das den Widerruf nicht kannte, und erneut suchen.
- **Ausnahmen:** Angaben unter einer späteren, neuen Einwilligung. Auf einem Gerät ohne Netz bleibt der Inhalt bis zum nächsten Abgleich.
- **Heute: ja** für die neue App (`DR`, dazu `sync-einwilligung`, `sync-gesundheit`). **Nein** mit einer alten App daneben (E6, E8 am echten lokalen Stack).

### R3. Keine kontenübergreifende Sichtbarkeit
Kein Eintrag eines Kontos steht je in Zeilen, Anfragen oder auf dem Bildschirm eines anderen, ausser im gemeinsamen Teambestand oder in einer gültigen Freigabe.

- **Messung:** Jede Eingabe trägt eine eindeutige Marke je Konto. Nach jedem Schritt alle Zeilen, Anfragekörper und Bildschirmtexte des anderen Kontos nach ihr absuchen. An der Datenbank zusätzlich als fremdes und als unangemeldetes Konto lesen und schreiben.
- **Ausnahmen:** keine.
- **Heute: ja** für den Abgleich (`DR`; am echten lokalen Stack berichtet: 110 Rechteprüfungen grün). Nicht von mir an der Datenbank wiederholt.

### R4. Keine stille Überschreibung konkurrierender Änderungen
Schreibt ein Gerät über eine Fassung, die es nicht im Bestand hatte, entsteht eine Frage.

- **Messung:** Der Server führt je Eintrag die Folge der Fassungen mit. Für jedes Überschreiben: Hatte das schreibende Gerät die Vorgängerfassung gelesen? Wenn nicht und sie unterscheidet sich: Frage offen, oder verletzt. **Die Gerätekennung zählt nicht als Beleg für «gelesen».**
- **Ausnahmen:** Felder eines Eintrags, die nur eine Seite geändert hat, werden zusammengeführt.
- **Heute: nein** (älterer Gerätespeicher, alte App, Gesundheitsschicht, Löschen gegen Rückgängig). **Ja** für Dokument und Zeitreihe mit intaktem Speicher.

### R5. Keine Duplikate durch Wiederholung, ein Eintrag je Tag
Dieselbe Eingabe steht nach beliebig vielen Wiederholungen genau einmal da. Je Person und Kalendertag gibt es genau einen Tagebucheintrag.

- **Messung:** Jede Anfrage einmal verlieren, verspäten, mit 500 beantworten, die Seite danach schliessen. Nach der Ruhe je Kennung eine Zeile, je Tag ein Eintrag. Zählung nach **jedem** Lauf, nicht erst am Ende.
- **Ausnahmen:** «Beide behalten» als Antwort auf eine Frage.
- **Heute:** Wiederholung **ja** (`DR`); ein Eintrag je Tag **nein** bei drei Geräten (`DR`, Y6).

### R6. Kein «abgeglichen» bei unvollständiger Übertragung
Der Lauf meldet nur dann Erfolg, wenn der Unterschied zwischen Gerät und Server leer ist, abgesehen von offenen Fragen. Diese werden genannt.

- **Messung:** Bei jedem Lauf mit `ok`: Bestand des Geräts gegen die Serverzeilen vergleichen. Dasselbe am Bildschirm für den Text «Alles abgeglichen».
- **Ausnahmen:** bewusst zurückgehaltene Angaben und Gerätedaten (Testtage, Einstellungen).
- **Heute: nein.** In `DR` eingehalten (vier Fehlerarten an jeder Anfrage). Der Zufallslauf `sync-zufall` verletzt sie auf diesem Stand mit den Saaten 7000439 und 7000749: «abgeglichen», obwohl ein Tagebuchtag verschieden ist.

### R7. Gelöschtes kommt nicht ungefragt zurück
Ein gelöschter Eintrag erscheint nur wieder, wenn ein Mensch ihn zurückholt oder jemand ihn anderswo geändert hat; im zweiten Fall wird gefragt.

- **Messung:** Kennungen aller Löschungen merken. Nach jedem Lauf: lebt eine davon ohne Rückholen und ohne Frage?
- **Ausnahmen:** keine. «Rückgängig» gilt nur gegen Löschungen, die das Gerät kannte.
- **Heute: nein** (Löschen gegen Rückgängig, `DR`).

### R8. Uhren entscheiden nichts
Das Ergebnis ist dasselbe, wenn jede Geräteuhr beliebig verstellt ist.

- **Messung:** Denselben Ablauf mit richtigen, vor- und nachgehenden Uhren fahren und die Endstände ohne Zeitfelder vergleichen.
- **Ausnahmen:** Anzeigezeiten, Reihenfolge gleichrangiger Listen.
- **Heute: ja** für Dokument und Zeitreihe (Szenario 11 am echten lokalen Stack berichtet). **Nein** für die Gesundheitsschicht (`DR`).

### R9. Abbruch an jeder Stelle ist folgenlos
Wird die Seite nach einem beliebigen Speicherschritt oder einer beliebigen Anfrage geschlossen, gelten R1 bis R7 nach dem nächsten vollständigen Lauf.

- **Messung:** Speicherschritte und Anfragen eines Laufs zählen, je Stelle einmal abbrechen, neu laden, zur Ruhe bringen, R1 bis R7 prüfen.
- **Ausnahmen:** eine Eingabe, die noch nicht gespeichert war.
- **Heute: ja** für Dokument und Zeitreihe (`DR`). **Unbekannt** bei vollem Speicher genau an Laufzustand und Räumvermerk sowie bei zwei Reitern ohne Sperre.

### R10. Wiederherstellen ist eine Änderung wie jede andere
Ein zurückgespielter Stand überschreibt nichts Neueres im Konto ohne Frage oder ausdrückliche Auswahl.

- **Messung:** Zwei Wege getrennt prüfen: Sicherungsdatei über die App, und der ganze Gerätespeicher auf einem früheren Stand.
- **Ausnahmen:** in der Vorschau ausdrücklich angekreuzte Einträge.
- **Heute:** Sicherungsdatei **ja** (Szenario 09, G14 berichtet); Gerätespeicher **nein** (`DR`).

## Wie die Regeln dauerhaft geprüft werden

1. `DR` bei jeder Änderung am Abgleich. Es läuft ohne Bau: `KYDON_NO_SERVER=1 npx playwright test tests/datenregeln.spec.ts --project=phone`.
2. R1, R4, R5 und R7 als Prüfsumme **in** die Zufallsläufe, nach jedem Lauf statt nur am Ende. Dazu zwei neue Zutaten: «Gerätespeicher auf früheren Stand» und «drei Geräte gleichzeitig».
3. R2 bis R6 am echten lokalen Stack. Der nachgebaute Server genügt für die Abnahme nicht.
