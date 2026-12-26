# Offene Rechenwege und strittige Kennzahlen

Stand 23.12.2026, Basis `cloud/basis-12` (ef69649f). Prüffälle: `tests/rechenwege-rest.spec.ts`, Sollwerte von Hand oder mit eigener Rechnung. Am App-Code ist nichts geändert, nichts ist abgenommen.

## Die sechs nicht vollständig nachgerechneten Rechenwege

| Nr. | Rechenweg | Ergebnis |
|---|---|---|
| F-09 | Termin der nächsten Messung (S-5) | behoben und nachgerechnet: Messtag plus Abstand in Kalendertagen, am Termin selbst fällig |
| F-33 | Rauschen beim Gang, Obergrenze 25 px | stimmt: bei 24,99 px ein Band, bei 25,01 px keines; Untergrenze 0,3 px |
| F-34 | Ableseschritt beim Leistungserhalt | stimmt bei Wiederholungen, Watt, Würfen und Aktionen; zu gross bei zwei Quellen, siehe unten |
| F-35 | Form erst ab 28 Tagen | stimmt: 27 Tage ohne Wert, ab 28 wie von Hand fortgeschrieben |
| F-36 | Langsamere Seite beim 505 | stimmt, auch mit mehreren Versuchen (je Seite der beste) |
| F-37 | Griffkraft als Mittel beider Hände | stimmt; mit nur einer Hand kein Mittel |

**F-34, kleine Abweichung zur sicheren Seite:** Der Schritt ist die Untergrenze, ab der eine Veränderung zählt. Bei HYROX rechnet die App mit einer ganzen Sekunde am Mittel zweier Läufe, abgelesen wird eine Sekunde an einem Lauf: doppelt so gross (0,36 statt 0,18 Prozentpunkte im Beispiel). Beim Lauf nach dem Rad rechnet sie mit 1 s je km, das sind 5 s über die Strecke: fünfmal so gross (0,29 statt 0,06). Es entsteht dadurch nie zu früh ein Urteil, und die eigene Streuung ist fast immer grösser. Vorschlag: so lassen.

## Strittige Kennzahlen

Von den sechs methodisch strittigen und zwei offenen Schlüsseln (`docs/forschung/formeln/klaerung-acht-schluessel.md`, Zweig `cloud/b-formelklaerung-2`) sind am Stand 2b5f83c9 sieben umgesetzt: VDOT mit Gesamtzeit, Taper nur bis zum Vortag, Texte zu Messfehler, e1RM-Block und Laufbereichen, CMJ/SJ nur mit gleichem Messverfahren, 10RM-Summe nur bei gleichem Übungspaar.

Übrig ist **`run_form_banister`** (Laufform): Der Startwert aus den ersten 28 Tagen hat keine Quelle. Nach 28 Tagen steckt ein Fehler im Startwert noch zu 51 % in der Fitness (41/42 hoch 28), nach 84 Tagen zu 13 %. Das Formelregister sagt darum, die Form sei bis Tag 84 vorläufig. **Die Anzeige sagt es nicht:** Die Form erscheint ab Tag 28 ohne Hinweis. Vorschlag: von Tag 28 bis 84 «vorläufig» neben der Form, in allen acht Sprachen; am Rechenweg nichts ändern.
