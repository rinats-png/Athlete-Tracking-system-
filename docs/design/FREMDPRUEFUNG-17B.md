# Fremdprüfung 17B: acht Referenzansichten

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
