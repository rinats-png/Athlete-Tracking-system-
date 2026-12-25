# Fremdprüfung 17B: acht Referenzansichten

> Neuester Stand: Abschnitt «Zweite Nachprüfung» am Ende (`05bdb9042`). «Nachprüfung» gilt für `5b90a6aa6`, alles davor für `cf8ba826b`.

Geprüfter Stand: `cloud/design-17b-gesamt`, Commit `cf8ba826b`. Die prüfende Sitzung hat an diesem Stand nichts gebaut.
Verbindlich war allein der Entwurf (Spalte B der Vergleichstafeln). Referenzbilder und Tafeln liegen nicht im Repository.

## Ergebnis

**Keine der acht Ansichten erreicht die Zielnote 9.** Das ist keine Abnahme.
«Ohne Fotos» bewertet nur Aufbau, Wortlaut und Bedienung, als wären die Fotos vorhanden. Beide Noten sind ein Urteil des Prüfers, kein Messwert.

| Ansicht | Note gesamt | Note ohne Fotos | Urteil | Hauptgrund |
|---|---|---|---|---|
| 001 Übersicht | 8,5 | 9,0 | nicht bestanden | Fotos; Wortumbruch bei 200 % |
| 002 Diagnostik | 8,0 | 8,8 | nicht bestanden | Fotos; Kategorien bei 320 px erst nach Scrollen |
| 007 Ergebnis | 7,0 | 7,0 | nicht bestanden | Wertkarte 132 px zu hoch, Deutung unter der Leiste |
| 013 Testdetail | 6,5 | 7,0 | nicht bestanden | Haupttaste nur 12 px sichtbar |
| 056 Leistungsprofil | 8,0 | 8,0 | nicht bestanden | dritte Zeile verdeckt, Ziele überlappt |
| 098 Trainer heute | 8,5 | 9,0 | nicht bestanden | Fotos; «Alle Athleten» überlappt |
| 102 Uhr | 8,0 | 8,0 | nicht bestanden | Ring zu gross, Überlappung bei 320 px/200 % |
| 104 Satz erfassen | 6,5 | 7,0 | nicht bestanden | Bestätigen 284 px tiefer als im Entwurf |

Zuerst beheben: 013 und 104 (Lage der Haupttaste), dann 007 (Höhe der Wertkarte), dann die Überlappungen in 056 und 098.

## Wie geprüft wurde

- Bau mit `scripts/cloud/bau.sh`, Chromium in emulierten Fenstern, Testdaten.
- 75 Aufnahmen: 390×844 und 320×568 je mit 100, 130 und 200 % Grundschrift, dazu dunkel, Desktop und quer. Die Aufnahmen belegen nur, dass die Ansichten laden.
- Bedienung mit eigenem Skript: Wege, Reiter, Blätter, Suche, Uhr, Satzeingabe.
- Textvergleich bei 390×844 mit dem Stand vor dem Umbau: `de71aef61` für 001 bis 056, `6925bdb06` für 098 bis 104.
- Vorhandene Prüffälle: `vorbereitung-hinweise`, `design-r-098`, `design-r-104`, `design-001-002`: 46 von 46 bestanden. Der Gesamtlauf aller Prüffälle gehörte nicht zu dieser Prüfung.
- Alle Masse in CSS-Pixeln. Bei 390×844 beginnt die untere Leiste bei y = 771. Entwurfsmasse sind aus den Tafeln abgelesen (Angabe «ca.»).

**Nicht geprüft:** echte Geräte, Safari und Firefox, Vorlesehilfe, die übrigen sieben Sprachen, Abgleich mit dem Server. Die offene Tastatur wurde durch ein niedrigeres Fenster nachgestellt (390×420, 320×268), nicht mit einer echten Bildschirmtastatur.

## Für alle Ansichten

In Ordnung: kein Querscrollen, keine Skriptfehler, keine zu kleinen Ziele gemeldet; die Mitte jedes Ziels war nach Scrollen bedienbar. Dunkel und Desktop laufen nicht über.

Behebbar ohne Fotos:

- Bei 130 und 200 % wachsen viele Texte nicht mit (Leiste, Kennungen, Etiketten, Reiter, Tastentexte), ihre Flächen schon. Es entstehen aufgeblähte Tasten mit kleiner Schrift.
- Bei 200 % wird der Kopf zweizeilig (103 statt 66 px), das Logo rückt fast an den oberen Rand.
- Widerspruch: 001 empfiehlt Klimmzüge als Hauptaktion und den Countermovement Jump nur als Alternative. 007 und 056 nennen den Countermovement Jump als nächsten Test.

Nur durch fehlende Fotos: Die 59 Fotomotive sind im Code mit offenen Rechten geführt. Statt ihrer erscheinen Flächen, Freisteller oder Lichtwellenbilder. Diese Lücke lässt sich nicht durch Gestaltung schliessen.

## Je Ansicht

### 001 Übersicht: 8,5, nicht bestanden

Erfüllt: drei Ergebnisse ganz sichtbar (Karte endet bei 760), eine Hauptempfehlung.

- **Ohne Fotos behebbar:** «Klimmzü|ge» bricht bei 320 px/200 % ohne Trennstrich. Die Zeile zeigt nur noch «Änderung offen»; die bisherige Zahl (etwa +2,6 %) steht erst in der Einzelansicht.
- **Nur Fotos:** Titelbild ist ein kleiner Freisteller, den der Titel überlagert; Lichtwellen als Vorschaubilder.

### 002 Diagnostik: 8,0, nicht bestanden

Erfüllt: vier Kacheltitel über der Leiste (Kacheln enden bei 766). Kategorien, Katalog, Sportart und Filter führen ans Ziel. Alle 14 geprüften Suchwörter (deutsch und englisch) liefern Tests.

- **Ohne Fotos behebbar:** Bei 320×568 liegen die Kategorien unter dem ersten Bild. Die Suche öffnet mit Trainings und Übungen; der Abschnitt «Tests» beginnt erst bei y = 915 bis 1523, obwohl man aus der Diagnostik kommt.
- **Nur Fotos:** Sportbild und Kachelbilder; «Ausdauer» zeigt ein Rudergerät, Figuren sind klein und dunkel.

### 007 Ergebnis: 7,0, nicht bestanden

Erfüllt: Reihenfolge und Wortlaut, Reiter Entwicklung, Ziele und Vergleich.

- **Ohne Fotos behebbar:**
  - Wertkarte 374 px hoch (236 bis 610), Entwurf ca. 242 px: +132 px.
  - «Was sagt der Unterschied?» beginnt bei 790 und damit unter der Leiste, im Entwurf ca. 636 bis 743.
  - Die Prozentkarte endet bei 778, 7 px unter der Leistenkante.
  - Die Achse trägt drei volle Daten in kleiner Schrift.
- **Nur Fotos:** nichts Wesentliches.

### 013 Testdetail: 6,5, nicht bestanden

Sicherheitshinweise: **vollständig erreichbar.** Sie stehen offen, nicht in einer Falte, und vor «Start vorbereiten». Die Taste springt richtig dorthin: Überschrift bei 80 unter dem Kopf (66) bei 390 px, ebenso bei 320 px (80) und bei 200 % (160 unter 103). Bei 320 px und bei 200 % muss man danach weiterscrollen.

- **Ohne Fotos behebbar:**
  - «Sicherheit und Ablauf» liegt bei 759 bis 808. Nur 12 von 49 px sind über der Leiste sichtbar; Entwurf ca. 684 bis 734. Bei 320×568 liegt sie ganz ausserhalb (774), bei 390 px/200 % bei 1236.
  - Ursache ist die Vorbereitungskarte: ca. 215 statt ca. 134 px. Der Zeitplan braucht fünf Zeilen und nennt die 27 Minuten doppelt.
  - Die Zeilen der Vorbereitung sind nicht antippbar; der Entwurf zeigt Pfeile.
  - «KYDON-Regel, nicht wissenschaftlich geprüft» steht zweimal hintereinander.
- **Nur Fotos:** Läuferfoto fehlt, die Fläche ist leer.

### 056 Leistungsprofil: 8,0, nicht bestanden

Erfüllt: Achse, markiertes Vergleichspaar, Hinweis zur Messschwankung, Reiter, Informationsblatt.

- **Ohne Fotos behebbar:**
  - Zwei statt drei Testwerte ganz sichtbar; die dritte Zeile (726 bis 798) ist 27 px verdeckt. Die Karte misst 265 statt ca. 243 px.
  - Gemeldete Ziele **bestätigt:** Das Informationszeichen (44×44, y 66 bis 110) wird ab y = 104 von der Überschrift überdeckt, nutzbar etwa 38 px.
  - Die Links Klimmzüge, Kreuzheben und Griffausdauer unter «Wieder zu testen» verlieren unten etwa 8 von 44 px an den Folgetext. Alle drei öffnen beim Tippen auf die Mitte den richtigen Test.
  - Titel «Special Judo Fitness Test» statt «Judo-Fitnesstest».
- **Nur Fotos:** Lichtwellen als Vorschaubilder.

### 098 Trainer heute: 8,5, nicht bestanden

Erfüllt: Messstand in einer Karte, Name «Alex Roth» in allen Schriftgrössen ganz lesbar, Gruppentest und Messstation ohne Scrollen beschriftet. Profilwechsel, Testtag, Gruppentest und Messstation führen ans Ziel.

- **Ohne Fotos behebbar:**
  - Gemeldetes Ziel **bestätigt:** «Alle Athleten» (44 px hoch) ist unten etwa 6 bis 8 px überdeckt. Ein Tipp am unteren Rand trifft die Personenkarte, also eine andere Funktion. Bei 200 % gilt das für etwa 10 von 88 px.
  - «Judotea|m» bricht bei 320 px/200 % ohne Trennstrich; «Gruppentest» und «Messstation» brechen bei 320 px ab 130 % um.
- **Nur Fotos:** Titelkarte und beide Kacheln sind leere dunkle Flächen, auf dem Desktop besonders auffällig.

### 102 Uhr: 8,0, nicht bestanden

Erfüllt: «Verstrichen», «gesamt noch» und «Noch» sind eindeutig. Pause, +10 Sekunden, Weiter und Sperre wirken bei 390×844 und 320×568; ein kurzer Tipp beendet nicht, Halten öffnet den Abschluss. Die Mikrofonzählung ist jetzt vor dem Start wählbar.

- **Ohne Fotos behebbar:**
  - Ring ca. 300 statt 264 px, eigene Kopfzeile statt App-Kopf.
  - Zusatzzeile «Individuell konfigurierbar»; «1/3» wiederholt «Runde 1 von 3».
  - Bei 320 px/200 % überlappt die Sperrtaste die Zeit um 2 px (192 gegen 194), die Schliessen-Taste stösst an; «Beenden» endet bei 787 und liegt damit unter dem Bildrand.
  - Im Querformat am Telefon fehlen Pause, Weiter und Beenden. Das war schon vor dem Umbau so angelegt, ist also kein Rückschritt, sollte aber entschieden werden.
- **Nur Fotos:** nichts Wesentliches.

### 104 Satz erfassen: 6,5, nicht bestanden

Erfüllt: Der frühere Sperrfehler ist behoben; die Bestätigungstaste steht im Fluss und verdeckt keine Eingabe. Dezimalkomma, Plus und Minus, Stangenwahl und Bestätigen wirken; der bestätigte Satz bleibt nach erneutem Öffnen erhalten.

Offene Tastatur (nachgestellt): Das Feld bleibt in allen Fällen frei. Plus und Minus sind frei, ausser bei 320×268 mit 200 %. **Die Bestätigung liegt immer unter der Leiste** und braucht Scrollen: bei 390×420 beginnt sie bei 395, die Leiste bei 347. Die Leiste bleibt dabei stehen und belegt 73 von 420 px.

- **Ohne Fotos behebbar:**
  - Bestätigen bei 713 bis 770, 1 px über der Leiste; Entwurf ca. 429 bis 478. Bei 320×568 erst nach Scrollen.
  - Bildkarte 214 statt ca. 156 px, Titel zweizeilig, viel Leerraum.
  - Die sichtbare Taste «Einheit beenden» aus dem Entwurf fehlt; der Abschluss liegt weiter unten oder hinter dem Kreuz.
  - Bei 320 px liegt die Vollbildtaste auf der Figur, und «100 kg × | 6» bricht um.
  - Tabellenköpfe «Satz», «kg», «Wdh.» und «RIR» sind bei 320 px ab 130 % und bei 390 px/200 % abgeschnitten.
  - Der Fokusrahmen schneidet die Beschriftung «Wiederholungen» an. Unter dem Übungsnamen steht eine unerklärte «3».
- **Nur Fotos:** Übungsfoto ist ein Freisteller.

## Verlorene Funktionen

In den geprüften Wegen ging keine Funktion verloren. Umgezogen sind:

- 007: Bezugsgrösse, Richtung der Messreihe und Bestleistung stehen unter «Alle Vergleiche», das Ziel im Reiter «Ziele».
- 102: Die Mikrofonzählung steht in den Optionen vor dem Start.
- 007 und 013: Der Zurück-Link oben ist entfallen, wie im Entwurf.
- 001: Die Veränderungszahlen stehen nur noch in den Einzelansichten.

Der Textvergleich erfasst sichtbaren Text im Grundzustand mit einem Datensatz. Leere Zustände und Fehlerzustände sind damit nicht abgedeckt.

## Nachprüfung

Geprüfter Stand: `cloud/design-17b-gesamt`, Commit `5b90a6aa6`, gleiche Massstäbe, Mindestnote 9,0. Alle Werte sind neu gemessen; Angaben des Erbauers wurden nicht übernommen.

### Ergebnis der Nachprüfung

**Nur 007 besteht ganz.** 013, 056, 098 und 002 erreichen 9,0 allein in der Wertung ohne Fotos. 104, 102 und 001 bleiben auch dort darunter.

| Ansicht | Gesamt vorher | Gesamt neu | Ohne Fotos vorher | Ohne Fotos neu | Urteil | Was fehlt |
|---|---|---|---|---|---|---|
| 104 Satz erfassen | 6,5 | 8,3 | 7,0 | 8,5 | nicht bestanden | Feld bei 200 % und Tastatur ausser Sicht |
| 013 Testdetail | 6,5 | 8,5 | 7,0 | 9,0 | nur ohne Fotos bestanden | Foto |
| 007 Ergebnis | 7,0 | 9,0 | 7,0 | 9,0 | bestanden | Kleinigkeiten |
| 102 Uhr | 8,0 | 8,7 | 8,0 | 8,7 | nicht bestanden | Karte zu tief, Zeit fehlt im Querformat |
| 056 Leistungsprofil | 8,0 | 8,8 | 8,0 | 9,2 | nur ohne Fotos bestanden | Fotos |
| 098 Trainer heute | 8,5 | 8,6 | 9,0 | 9,2 | nur ohne Fotos bestanden | Fotos |
| 001 Übersicht | 8,5 | 8,4 | 9,0 | 8,8 | nicht bestanden | neuer Textüberlauf bei 320 px/200 % |
| 002 Diagnostik | 8,0 | 8,3 | 8,8 | 9,0 | nur ohne Fotos bestanden | Fotos |

### Drei neue Fehler durch die Überarbeitung

1. **104, 200 % Schrift, Tastatur offen:** Tippt man auf «Wiederholungen», rollt die Seite auf den Anfang beider Felder. Das Feld mit dem Fokus liegt dann bei 400 bis 488 in einem 420 px hohen Fenster, also unter dem Rand. Ebenso bei 320×330 (399 bis 487) und 375×370 (499 bis 587). Vorher war es frei. Zu rollen ist auf das Feld mit dem Fokus, wenn die Felder untereinander stehen.
2. **102, Telefon quer:** Die verstrichene Zeit ist nicht mehr sichtbar. Vorher stand sie oben. Pause, Weiter und Beenden fehlen dort weiterhin.
3. **001, 320 px/200 %:** «Änderung offen» ragt etwa 14 px über den Kartenrand (298 gegen 284), weil der Text nicht umbrechen darf.

### Je Ansicht

**104**

- Behoben: Bestätigen liegt bei 481 bis 538 statt 713 bis 770 (Entwurf ca. 429 bis 478). Bildkarte 156 px wie im Entwurf, «Einheit beenden» ist da und springt zum Abschluss, die unklare «3» heisst «3 Sätze».
- Tastatur nachgestellt (Feld antippen, dann Fenster verkleinern): Bei 100 % sind Feld und Bestätigung bei 390×420 und 320×330 zugleich frei, bei 130 % nur bei 390×420. Die untere Leiste weicht jetzt.
- Offen: neuer Fehler 1. Tabellenköpfe bei 320 px ab 130 % und bei 390 px/200 % weiter abgeschnitten. Bei 320×568 liegt Bestätigen ohne Tastatur weiter unter dem ersten Bild.

**013**

- Behoben: «Sicherheit und Ablauf» liegt bei 694 bis 743 und ist ganz sichtbar (Entwurf ca. 684 bis 734). Die Doppelung der KYDON-Regel ist weg. Die Vorbereitungszeilen reagieren auf der ganzen Fläche; der Zeitplan klappt die Herkunft auf.
- Sicherheitshinweise: weiter vollständig, offen und vor «Start vorbereiten»; der Sprung stimmt bei 390 px, 320 px und 200 %.
- Offen: «Strecke» führt zu den Sicherheitshinweisen, nicht zu Angaben über die Strecke; Pfeil und Beschriftung versprechen etwas anderes. «5 | min» bricht um. Bei 320×568 liegt die Haupttaste bei 710, also nach Scrollen.

**007**

- Behoben: Wertkarte 249 statt 374 px (Entwurf ca. 243). «Was sagt der Unterschied?» ist mit Text ganz sichtbar und endet bei etwa 750. Achse mit kurzen Monaten.
- Offen: «GRIFFKRAF|T» bricht bei 320 px/200 % ohne Trennstrich.

**102**

- Behoben: Kopf mit Marke, Suche, Plus und Profil wie im Entwurf. «1/3» ist nicht mehr sichtbar doppelt, der Ring hat die Entwurfsgrösse, bei 320 px/200 % überlappt nichts mehr.
- Die neuen Kopftasten sind bei Sperre nicht antippbar. Über das Plus verlässt man die Uhr, sie läuft weiter, «Training läuft» führt zurück.
- Offen: neuer Fehler 2. Zwischen Kopf und Titel bleiben etwa 60 px leer: Die Karte beginnt bei 238 statt ca. 151, «Pausieren» bei 591 statt ca. 495. «Individuell konfigurierbar» steht weiter da. Bei 320 px/200 % endet «Beenden» bei 823, also erst nach Scrollen.

**056**

- Behoben: drei Testwerte ganz sichtbar (dritter endet bei 750). Karte 233 statt 265 px. Das Informationszeichen und die drei Links unter «Wieder zu testen» sind auf voller Höhe frei.
- Offen: «Special Judo Fitness Test» statt «Judo-Fitnesstest».

**098**

- Behoben: «Alle Athleten» ist in allen sechs geprüften Grössen auf voller Höhe frei. «Judoteam», «Gruppentest» und «Messstation» brechen nicht mehr mitten im Wort.
- Offen: «verwalte|n» bricht bei 320 px/200 % ohne Trennstrich.

**001 und 002**

- 001 behoben: Die Veränderung steht wieder in der Zeile. Offen: neuer Fehler 3.
- 002 behoben: Aus der Diagnostik stehen die Tests in der Suche zuerst (y = 491 statt 1377 bei «judo»). Offen: Bei 320×568 sieht man nur die Überschrift «Nach Fähigkeit», keine Kachel.

**Alle Ansichten**

- Titel, Reiter und viele Texte wachsen jetzt mit der Schriftgrösse. Mehrere Tasten und Abschnittstitel bleiben klein, zum Beispiel «Erneut messen», «Testtag öffnen» und «Pausieren» in 88 bis 96 px hohen Flächen. Das Logo steht bei 200 % weiter fast am oberen Rand.
- Der Widerspruch beim nächsten Test bleibt: 001 nennt Klimmzüge, 007 und 056 den Countermovement Jump.

### Bildflächen mit Platzhaltern

Proportion und Lage stimmen mit dem Entwurf überein: Bildkarten 354×156 (013, 104) und 354×214 (001, 002, 098), Kacheln 171×131 (002), Vorschaubilder 51×52. Fotos lassen sich dort ohne Umbau einsetzen. Ausschnitt und Verlauf eines Fotos sind erst mit dem Foto prüfbar.

| Fläche | Befund | Ohne Foto behebbar |
|---|---|---|
| 013, 098 Bildkarten, 098 Kacheln | ruhiger Verlauf, Text gut lesbar, aber leer | nein |
| 104 Bildkarte | Figur ganz im Bild, frei von Text und Vollbildtaste | nein |
| 001 Bildkarte | Titel läuft über die Figur, bei 320 px quer über den Körper | ja, Figur nach rechts oder ausblenden |
| 002 Kacheln | Figuren klein und dunkel; «Ausdauer» und «Schnelligkeit» berühren die Figur; Ausdauer zeigt ein Rudergerät | teilweise |
| 002 Judo, Vorschaubilder | Lichtwellen, Sportart kaum erkennbar | nein |

### Umfang der Nachprüfung

75 Aufnahmen in denselben Grössen, dazu eigene Bedienläufe für alle acht Ansichten. Zwei Läufe zu 102 im Querformat brachen ab, weil es dort keine Pause-Taste gibt; das ist der Befund oben. Kein Querscrollen, keine Skriptfehler, kein Überlauf der Seite in Dunkel und Desktop. Im Textvergleich mit `cf8ba826b` bei 390 px ging kein Inhalt verloren, der nicht an anderer Stelle steht.

Nicht gelaufen: die Prüffälle des Repositorys. Nicht geprüft: echte Geräte und echte Bildschirmtastatur, Safari und Firefox, Vorlesehilfe, die übrigen Sprachen samt dem neu übersetzten Text. Das ist keine Abnahme.

## Zweite Nachprüfung

Geprüfter Stand: `cloud/design-17b-gesamt`, Commit `05bdb9042`. Geprüft wurden nur die offenen Punkte und mögliche Folgefehler. 007 behält 9,0.

**Alle sieben Ansichten erreichen ohne Fotomangel mindestens 9,0. Mit Fotomangel besteht von ihnen nur 102.**

| Ansicht | Gesamt | Ohne Fotos | Urteil |
|---|---|---|---|
| 104 Satz erfassen | 8,7 | 9,0 | nur ohne Fotos bestanden |
| 013 Testdetail | 8,6 | 9,1 | nur ohne Fotos bestanden |
| 102 Uhr | 9,1 | 9,1 | bestanden |
| 056 Leistungsprofil | 8,8 | 9,2 | nur ohne Fotos bestanden |
| 098 Trainer heute | 8,6 | 9,2 | nur ohne Fotos bestanden |
| 001 Übersicht | 8,5 | 9,0 | nur ohne Fotos bestanden |
| 002 Diagnostik | 8,4 | 9,1 | nur ohne Fotos bestanden |

### Offene Punkte und Befund

| Punkt | Befund | Messung |
|---|---|---|
| 104 Feld bei 200 % und Tastatur | behoben | «Wiederholungen» bei 154 bis 242 in 420 px, vorher 400 bis 488; in allen 18 geprüften Fällen frei |
| 104 Lage der Bestätigung | behoben | 441 bis 490, Entwurf ca. 429 bis 478 |
| 104 Tabellenköpfe abgeschnitten | **offen** | 320 px ab 130 %, 390 px bei 200 % |
| 104 Bestätigung bei 320×568 | teilweise | oberer Teil sichtbar, unten von der Leiste verdeckt |
| 013 «Strecke» führt falsch | behoben | Pfeil und Link sind weg, die Zeile ist reine Angabe |
| 013 Umbruch «5 / min» | **offen** | unverändert bei 390 px |
| 102 Karte zu tief | behoben | «Pausieren» bei 496, Entwurf ca. 495 |
| 102 Querformat | behoben | Zeit, Pausieren, Weiter und Beenden ganz sichtbar bei 844×390 und 568×320; Pausieren wirkt |
| 056 Testname | behoben | «Judo-Fitnesstest» auf der Karte |
| 098 «verwalte / n» | **offen** | unverändert bei 320 px/200 % |
| 001 Textüberlauf | behoben | «Änderung offen» bricht um und bleibt in der Karte |
| Widerspruch beim nächsten Test | behoben | 001, 007 und 056 nennen Klimmzüge |
| 002 Kacheln bei 320×568 | behoben | «Kraft» ganz sichtbar, zweite Kachel angeschnitten |

Zu 098: Die neue Trennregel verlangt vor und nach der Trennstelle je vier Zeichen. «verwalten» lässt sich so weder als «ver-walten» noch als «verwal-ten» trennen. Sonst zeigt die Sichtprüfung bei 390 und 320 px sowie 200 % keine neue Abweichung.

### Neue Kleinigkeiten

- 056: «JUDO-FITNESSTES|T» bricht bei 320 px/200 % ohne Trennstrich.
- 056 und 001: Derselbe Test heisst auf der Karte «Judo-Fitnesstest», in der Übersicht weiter «Special Judo Fitness Test».
- 104: Bei 200 % berührt der Fokusrahmen die Beschriftung «Wiederholungen».
- 002: Auf niedrigen Schirmen stehen die Fähigkeiten nur optisch vor der Sportkarte. Mit Tastatur oder Vorlesehilfe kommt die Sportkarte weiter zuerst.
- Empfehlung: 007 und 056 rechnen ohne die heute geplante Einheit. Steht eine Einheit an, ist nichts fällig und ein Ziel offen, zeigt 001 das Training, die anderen beiden den Zieltest. Das ist aus dem Code gelesen, nicht nachgestellt.

### Geänderte Prüffälle

- **`vollbild`: nicht abgeschwächt.** Die alte Erwartung «Weiter ist quer verborgen» ist umgekehrt. Neu müssen Zeit, Pause, Weiter und Beenden im Querformat vollständig im Bild sein; das ist strenger als vorher. Die Prüfungen auf Zahl, Phase und verborgene Rundenzahl bestehen weiter. Der Fall prüft nur 844×390 und nur die Sichtbarkeit.
- **`inhalteDemo`: gleich streng, aber mit Lücke.** Der erwartete Test wechselt von Countermovement Jump zu Klimmzüge, passend zur gewollten Änderung. Der Kommentar nennt Gleichheit mit der Startseite, geprüft wird aber nur ein fester Name. Für die neue gemeinsame Regel fehlt ein eigener Prüffall (Ziel offen, eine einzige Messung, heute geplante Einheit).
- Beide Dateien liefen am geprüften Stand: 11 von 11 bestanden.

### Umfang

65 Aufnahmen und gezielte Bedienläufe. Zwei meiner Läufe zu 102 im Querformat brachen nach der Pause ab, weil «+10 Sek.» dort absichtlich fehlt. Sperre, Weiter und Beenden sind im Querformat deshalb nicht durchgespielt, im Hochformat schon. Kein Querscrollen, keine Skriptfehler, im Textvergleich bei 390 px kein verlorener Inhalt.

Weiter nicht geprüft: echte Geräte und echte Bildschirmtastatur, Safari und Firefox, Vorlesehilfe, übrige Sprachen, volle Testreihe. Das ist keine Abnahme.
