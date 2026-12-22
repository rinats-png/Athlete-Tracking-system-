# Unabhängige Prüfung: Kraftdreikampf nach den neuen Mindestgrössen

Stand 22.12.2026, Datenstand der Quelle 19.12.2026. KI-Prüfung mit eigenem Programm, nur nach dem Wortlaut des [Statistikplans](STATISTIKPLAN.md) geschrieben.
Das Auswertungsskript wurde erst nach der Rechnung geöffnet. Keine menschliche Fachprüfung. Die Wertedatei ist hier nicht verändert.

## Ergebnis

**Rechnung bestätigt, Beschriftung in vier Punkten zu ändern, eine Gruppe zählt wohl zwei Personen doppelt.**

| Umfang | Gruppen | Personenzahl gleich | Werte gleich | Stufe richtig |
|---|---|---|---|---|
| 50–119 Personen, übergeben (Median) | 81 | 81 | 81 von 81 | 81 |
| 30–49 Personen, übergeben (Orientierungswert) | 16 | 16 | 16 von 16 | 16 |
| wegen Unsicherheit zurückgestellt | 3 | 3 | 3 von 3 | 3 |
| 200–399 Personen (P10 bis P90) | 110 | 110 | 550 von 550 | 110 |

Die Zahlen 82 und 18 enthalten die drei zurückgestellten Gruppen. **Zeigbar sind 97: 81 und 16.** Je Gruppe stehen nur die erlaubten Werte in der Datei.

Nebenbei gerechnet: Auch die übrigen Raw-Gruppen stimmen, bis auf einen Median (Kreuzheben je Körpergewicht, Einzelwettkampf, Frauen 40–49: 1,91 gegen 1,92).
Ursache ist eine Lücke im Plan: Eine Person hat am selben Tag dieselbe Last mit zwei Körpergewichten. Der Plan regelt nur die höhere Last. Kein Fehler, bitte festlegen.

## 1. Jede Person einmal? Nicht ganz

Je Name der Quelle zählt jede Person einmal. Manche Personen stehen aber unter zwei Schreibweisen, mit vertauschtem Vor- und Nachnamen.
Als Verdacht gilt: gleiche Namensteile, gleiches Land, passendes Geburtsjahr, Körpergewicht höchstens 10 % verschieden. Bewiesen ist es nicht.

- **Männer 70–79, bis 59 kg (alle 6 Einträge): 50 Personen, wohl nur 48.** Damit gehört die Gruppe zu 30–49, also Orientierungswert statt Median.

| Männer 70–79, bis 59 kg | in der Datei | ohne Doppelte |
|---|---|---|
| Kniebeuge | 100 kg / 1,70 | 97,5 kg / 1,68 |
| Bankdrücken | 67,5 kg / 1,15 | 66,5 kg / 1,14 |
| Kreuzheben | 126,5 kg / 2,18 | 125 kg / 2,15 |

- Männer 70–79, bis 66 kg (6 Einträge): 73, wohl 72. Der Median ändert sich um weniger als 1 %.
- Alle 801 übergebenen Gruppen: 601 Verdachtspaare bei rund 228 500 Personen. Kein Wert ändert sich um mehr als 2,5 %, und nur die genannte Gruppe wechselt die Stufe.

**Vorschlag:** Männer 70–79 bis 59 kg auf `orientierung` setzen. In allen Gruppen: «Personen nach dem Namen der Quelle, einzelne können doppelt zählen.»

## 2. Beschriftung

| Hinweis in `bedingungen` | Befund | Einträge | Vorschlag |
|---|---|---|---|
| «Je nach Klasse starteten 44 bis 81 von 100 … in den USA» | stimmt für die Gewichtsklassen. Er steht auch bei Gruppen ohne Klasse, dort sind es 88 (Dreikampf, nicht als geprüft vermerkt), 53 und 65 (Einzelwettkampf) | 5 falsch, 4 missverständlich | eigene Zahl je Gruppe |
| «36 bis 46 von 100 … kommen aus Japan und Indien» | nach dem Land der Person sind es 42 bis 49; 38 bis 46 nach dem Wettkampfort | 18 falsch | «42 bis 49» oder eigene Zahl |
| kein Hinweis zur Herkunft | fehlt trotz ähnlicher Häufung: Frauen 50–59 bis 47 kg (Japan 33, USA 31), Frauen 60–69 bis 47 (USA 43) und bis 52 (USA 50), Männer 70–79 bis 66 (USA 44) und bis 120 kg (USA 62) | 30 ohne | gleiche Regel für alle, zum Beispiel ab 40 von 100 aus einem Land |
| «Eine klare Richtung war hier nicht zu sehen» (fehlendes Alter, nicht als geprüft vermerkt) | gilt nur je Körpergewicht. In Kilogramm heben Personen ohne Altersangabe in der offenen Klasse im Median 5 bis 9 % weniger, in allen Wertungen | 10 in Kilogramm (5 kleine Gruppen, 5 mit P10/P90) | bei Kilogramm: «Im Mittel hoben sie weniger» |

Bestätigt sind: die Anteile ohne Altersangabe (3 bis 13 von 100), «Im Mittel hoben sie weniger» bei geprüften Kategorien, die Untergrenzen der leichtesten Klassen, die offene Klasse und «ab 75 liegen die Werte
meist tiefer» (einzige Ausnahme: Kreuzheben Frauen 70–79 bis 84 kg mit nur 8 Personen ab 75).

## 3. Unsicherheit

Eigene Ziehungen passen zu den Intervallen. Die Grenze von 15 % (Nachtrag 12) hängt bei zwei Gruppen aber vom Zufall der 2000 Ziehungen ab:

| Kniebeuge, Frauen 70–79 | in der Datei | halbe Breite, 40 000 Ziehungen | über 15 % bei 20 Läufen zu je 2000 |
|---|---|---|---|
| bis 52 kg, Kilogramm, 32 Personen | übergeben | 14,3 % | 3 von 20 |
| nicht als geprüft vermerkt, je Körpergewicht, 56 Personen | zurückgestellt | 15,0 % | 16 von 20 |

**Vorschlag:** für diese Entscheidung mehr Ziehungen verwenden. Beide heutigen Entscheidungen sind vertretbar.

### Ist die Grenze von 15 % vertretbar?

**Ja, als Setzung.** Sie wurde nach Kenntnis der Werte gewählt; das macht sie anfällig für Wunschergebnisse, und das muss dabeistehen. Hier entscheidet sie aber nur über 3 von 804 Einträgen (alle, die sonst übergeben würden).

| Grenze | zurückgestellt | davon 30–49 / 50–119 Personen | kleine Gruppen, die bleiben |
|---|---|---|---|
| 10 % | 27 | 13 / 14 | 73 |
| 12 % | 8 | 5 / 3 | 92 |
| **15 %** | **3** | **2 / 1** | **97** |
| 20 % | 2 | 2 / 0 | 98 |

Gruppen ab 120 Personen trifft keine dieser Grenzen.

- **Bei 10 %** fielen 24 weitere Einträge weg, darunter 11 der 16 Orientierungswerte. 26 der 27 betreffen Frauen von 60 bis 79 Jahren. Die Regel nähme also vor allem ihnen den Vergleich und höbe die Freigabe von 30 bis 49 Personen weitgehend auf.
- **Bei 20 %** käme nur die Kniebeuge je Körpergewicht der Frauen 70–79 (nicht als geprüft vermerkt, 56 Personen) zurück.
- **Die Begründung trägt nur teilweise.** Der Rückgang von den 60ern zu den 70ern beträgt im Median tatsächlich 16,0 % (124 Paare), in einem Viertel der Fälle aber höchstens 12 %. Von den 50ern zu den 60ern sind es im Median 11,7 %.
  Ein Wert mit ±15 % unterscheidet Altersgruppen also nicht zuverlässig.

**Empfehlung:** 15 % behalten, als Setzung bezeichnen und für künftige Datenstände festschreiben. Der Schutz für Athleten kommt vor allem aus der Anzeige: Innerhalb des Intervalls steht «im Bereich der Mitte». Diese Auflage ist deshalb Pflicht.

## 4. Einbau

Der Zweig `cloud/s-referenzen-kdk` (Stand 10a92f18) übernimmt noch den alten Bestand mit 704 Gruppen; die Anzeige der neuen ist daher **nicht geprüft**. Mit der neuen Wertedatei bricht `scripts/buildOpenpowerlifting.mjs` ab,
und das zu Recht. Anzupassen sind:
- `hausvorschlag` hat neue Bedeutungen: `p10p90` heisst jetzt 200–399 statt ab 400, dazu kommen `p5p95`, `median` und `orientierung`. Die Zuordnung kennt nur `p10p90` und `quartile`.
- Der Orientierungswert steht im Feld `orientierung`, nicht in `p50`.
- Der Satz zum fehlenden Alter ist nicht mehr immer der letzte in `bedingungen`. Skript und Prüffall lesen ihn an der letzten Stelle.

## Grenzen

Nicht geprüft: Richtigkeit der Einträge in der Quelle, Rechte an den Verbandsergebnissen, Gruppen in Stützausrüstung. Personendaten blieben ausserhalb des Repositorys.
