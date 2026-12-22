# Unabhängige Gegenprüfung der Referenzdatenbank

Stand 22.12.2026, zweite Fassung. Geprüft: Leistungsdaten `fb36b36` und `53ba0d1`, Bewegung `63a431a`. KI-Prüfung durch eine Sitzung, die an keiner der beiden Rechnungen
beteiligt war. **Keine menschliche Fachprüfung, keine Freigabe.** Die Rechnungen beruhen auf neu geladenen Originaldateien und eigenen Skripten.
Deren Skripte wurden nicht gelesen, ihre Werte erst nach der eigenen Rechnung verglichen. Rohdaten liegen ausserhalb des Repositorys.

## Ergebnis

| Referenzgruppe | Nachrechnung | Urteil | Grund |
|---|---|---|---|
| Schwimmen, Querschnitt, je Altersjahr 10–20 | stimmt | **haltbar** als Wettkampffeld, sobald die Rechtefrage unten geklärt ist | Modellwerte der Autoren; nur 25-m-Bahn, Jahresbestzeit, Alter nach Jahrgang |
| Schwimmen, Querschnitt, 21–26 Jahre | stimmt | **nur Orientierung** | eine Person kann mit bis zu sechs Jahresbestzeiten enthalten sein; Personenzahl unbekannt |
| Schwimmen, Längsschnitt, alle Alter | stimmt | **nur Orientierung**, nie als Standard | enthält nur Personen, die mit 21–26 noch starteten, also die Dabeigebliebenen |
| CMJ Basketball, männlich, 97, Verfahren Absprunggeschwindigkeit | stimmt | **nur Orientierung** (Median) | 13 bis 19 Jahre gemischt; Mittel aus 3 statt Bestwert |
| CMJ Basketball, weiblich, 54, Verfahren Absprunggeschwindigkeit | stimmt | **nur Orientierung**, schwach (Median) | knapp über der Mindestzahl, sonst wie oben |
| CMJ Basketball, Verfahren Flugzeit | stimmt | **verwerfen** für die Anzeige | der Artikel beschreibt nur das andere Verfahren; dieselben Personen doppelt |
| CMJ Studierende, 30 und 25 | Gruppengrösse stimmt | **verwerfen** | unter 50, richtig ohne Werte |
| Einbeinige Sprünge und Bremsimpuls (CMJ-Datei) | einbeinige Sprunghöhen stimmen, Bremsimpuls nicht nachgerechnet | **verwerfen** | kein Test in der App |
| Jugendfussball | Gruppengrössen 16 und 14 stimmen | **verwerfen** | zu klein, Geschlecht und Alter fehlen; die Datei enthält keine Werte und kann entfallen |
| Sprint 40 m | nicht nachgerechnet | **verwerfen**, bis die Rechte geklärt sind | siehe Befund 1 |
| Stufentests Dublin | nicht gerechnet | Ausschluss **richtig** | Nutzungsvorbehalt im Beschreibungstext bestätigt |
| Kraftdreikampf, übergeben: Raw, ab 20 Jahren, ab 120 Personen (704 Gruppen) | stimmt | **haltbar** als Wettkampffeld | gleiche Zahlen aus unabhängiger Rechnung; P10 und P90 erst ab 400 Personen zeigen |
| Kraftdreikampf, zurückgehalten: unter 20 Jahren, Stützausrüstung, kleine Gruppen | stimmt | Zurückhalten **richtig** | das Alter fehlt dort vor allem bei Schwächeren, siehe unten |
| Sportstudierende Valencia, Männer (128), CMJ | stimmt | **haltbar** als Variante «Kontaktmatte», P25 bis P75 | nur Sportstudierende; zwei Versuche statt drei |
| Sportstudierende Valencia, Männer, Squat Jump | stimmt | **nur Orientierung** | Hocke 4 s gehalten, die App kennt nur 2 oder 3 s |
| Sportstudierende Valencia, Männer, Rumpfstrecker | stimmt | **nur Orientierung** | unklar, welcher der zwei Versuche zählt; P25 unsicher (38 bis 60 s) |
| Sportstudierende Valencia, Frauen (28) | Gruppengrösse stimmt | **verwerfen** | zu klein, richtig ohne Werte |
| Sprunglandungen, Y-Balance | keine Werte veröffentlicht | Zurückhalten **richtig** | 10 bis 12 Personen je Gruppe bzw. falsche Spalte möglich |
| Wartende Kampfsportgruppen (20 bis 29 Personen) | nicht am Original geprüft | offen | Entscheid des Betreibers; vier Gruppen (Judo, Ringen) tragen dort `direkt`, das sollte vor einem Einbau geprüft werden |

Kein geprüfter Wert ist `direkt` mit einem Test der App vergleichbar.

## Befunde, nach Dringlichkeit

1. **Sprintwerte stehen weiter öffentlich in der Historie.** Der Plan sagt, sie stünden nicht mehr im Repository. Gelöscht sind sie nur in der neuesten Fassung;
   im früheren Commit `49ebd65` desselben Zweigs ist die Datei samt den Gruppen Sport × Geschlecht weiter abrufbar. Ein Merge brächte diese Historie in den
   gemeinsamen Zweig. Entfernen ginge nur durch Umschreiben der Historie, was in dieser Phase verboten ist. Das muss der Betreiber entscheiden.
2. **Einzelperson in `PROTOKOLLE.md`** (in `53ba0d1` behoben, in der Historie noch enthalten)**.** Abschnitt 1, Zeile «Datenfehler», nennt eine Kennung mit Sportart, Geschlecht und Messwert. Der Artikel warnt gerade davor, dass
   einzelne Personen erkennbar sein könnten. Vorschlag: nur «eine Zeile mit unmöglicher Zeit ausgeschlossen».
3. **Rechte an den Schwimmdaten.** Der Artikel und seine Zusatzdatei sind frei (CC BY 4.0), die Ausgangsdaten stammen aber aus einer Ranglisten-Datenbank mit ungeklärten
   Bedingungen. Das ist dieselbe Lage wie bei HYROX. Beide Fälle sollten gleich entschieden werden.
4. **Median ab 50 Personen ist zu grosszügig** (seither auf 120 festgelegt)**.** Nach der eigenen Formel kann der angezeigte Median dann in Wahrheit zwischen dem 36. und 64. Perzentil liegen, während für
   P25 und P75 nur 8 Punkte erlaubt sind. Vorschlag: 120 auch für den Median, darunter nur als «Orientierung» mit Intervall. Betroffen sind beide CMJ-Gruppen.
5. **Bestwert gegen Mittel beim Sprung.** Die App wertet den besten von drei Sprüngen, die Quelle das Mittel. Der Bestwert liegt nie darunter, ein Athlet stünde also zu gut da.
   Vor einer Anzeige muss die App das Mittel und das Verfahren der Sprunghöhe speichern.
6. **Alter gemischt.** Bei den männlichen Basketballern steigt der Median von 30,0 cm (unter 16, 30 Personen) auf 33,2 cm (ab 18, 15 Personen). Die Anzeige muss
   «13 bis 19 Jahre» nennen (Frauen 13 bis 20). Das Feld für das Alter ist in der Wertedatei leer.
7. **Sprung an der Altersgrenze beim Schwimmen.** In 11 von 12 Querschnittstabellen der genutzten Strecken ist der Median mit 21–26 langsamer als mit 20. Wer 21 wird, steigt ohne
   Verbesserung im Rang. Das gehört in den Hinweis zur Gruppe.
8. **Zwei Richtungen für Perzentile.** Laut Plan ist P10 immer der Rohwert, also bei Zeiten die schnelle Seite. Beim Schwimmen ist P10 die langsame Seite. Das Feld
   `perzentil_richtung` sagt es richtig, beim Einbau ist eine Verwechslung aber leicht möglich. Ein Prüffall sollte beide Richtungen abdecken.

## Statistikplan

| Punkt | Urteil |
|---|---|
| Vorher festgelegt | Bei den Leistungsdaten durch die Commit-Folge gestützt (Plan 16:53, Werte 17:00 UTC). Beim Teil Bewegung nur Selbstauskunft, dort offen gesagt |
| Mehrfachmessungen | Regel richtig (eine Messung je Person und Gruppe). Beim Schwimmen 21–26 nicht einhaltbar, siehe oben |
| Auswahlverzerrung | je Datensatz benannt; der Satz, dass das Intervall sie nicht abbildet, ist richtig und wichtig |
| Ausreisser | angemessen: nur unmögliche Werte, keine Entfernung nach Streuung. Die Schwimmquelle hat selbst langsame Zeiten jenseits von 3 SD entfernt (3,06 %); die langsame Seite ist dort beschnitten |
| Mindestzahlen | Formel und Tabelle nachgerechnet, richtig. Median zu locker (Befund 4). Die 120 der Labormedizin gelten dort für Referenzgrenzen, nicht für Quartile |
| Keine Extrapolation | eingehalten, auch keine Perzentile aus Mittelwert und SD |
| Fehlende Angaben | Der Ausschluss ohne Alter ist geregelt, seine Wirkung nicht. Beim Kraftdreikampf verschiebt er die Werte (unten) |
| Nachträge | datiert und mit Angabe, was schon bekannt war; nachvollziehbar |

**Rechenregeln Bewegung.** Beim Y-Balance-Test fehlt, ob Personen oder Arme gezählt werden; zwei Arme einer Person sind nicht unabhängig. Bei den Sportstudierenden ist
«ein Wert wie geliefert» ohne Angabe von Bestwert oder Mittel nur als Variante brauchbar.

## Nachrechnung

- **Schwimmen:** 264 Gruppen, 1848 Perzentile gegen die Zusatzdatei: keine Abweichung. Die gedruckten Tabellen lassen sich aus L, M und S mit auf drei Stellen
  gerundetem z exakt nachbilden; das bestätigt den Hinweis im Plan.
- **CMJ:** alle verglichenen Gruppengrössen und Mediane der Sprunghöhe gleich, Intervalle bis auf höchstens 0,1 cm (eigene 4000 Ziehungen). Keine doppelte Person nach Alter, Geschlecht und Gewicht.
- **Lizenzen am Original:** CMJ und Jugendfussball CC BY 4.0, Beschreibungstexte ohne Vorbehalt. Schwimmen CC BY 4.0 im Artikel. Sprint: im DOI-Verzeichnis CC0,
  im Artikel dagegen «cannot be shared»; die Ablage selbst war nicht erreichbar. OpenPowerlifting: gemeinfrei, Nennung erbeten (Lizenzdatei im Archiv).

## Vergleich Kraftdreikampf

Die Tabelle im nächsten Abschnitt stand vor der Veröffentlichung der Datensitzung fest (Commit `5bc60ec`) und wurde nicht angepasst.

| Vergleich | Gruppen | Perzentile | Abweichungen |
|---|---|---|---|
| Vorabrechnung, Hauptwertung (geprüft, Raw, Dreikampf), auch nach Gewichtsklasse | 960 | 5154 | 18, alle Gruppengrössen gleich |
| Vorabrechnung, nicht als geprüft vermerkt, nur Geschlecht × Alter | 96 | 600 | 2, alle Gruppengrössen gleich |
| Nachträglich: alle Wertungen, mit der Regel «bei zwei Einträgen am selben Tag zählt die höhere Last» | 1760 | 8596 | 1, eine Rundungsgrenze (3,2448 gegen 3,25) in einer nicht übergebenen Gruppe |

Die 20 Abweichungen hatten eine Ursache: Der Plan liess offen, was bei zwei Einträgen am selben Tag zählt. Die Datensitzung hat das in Nachtrag 4 ergänzt; mit dieser Regel
verschwinden sie. Die dritte Zeile ist deshalb eine Gegenprobe, keine blinde Rechnung.

**Fehlendes Alter, eigene Probe** (geprüft, Raw, Dreikampf, Kniebeuge je Körpergewicht, Median mit gegen ohne Altersangabe): offene Klasse Männer 2,27 gegen 2,23, Frauen 1,71 gegen 1,67;
Jahrgangsklasse 14 bis 18 Männer 2,09 gegen 1,95, Frauen 1,54 gegen 1,45. Bei Erwachsenen ist die Wirkung auf das ganze Feld gering, bei Jugendlichen deutlich. Das stützt die Grenze bei 20 Jahren.

**Auflage für den Einbau:** 110 der 704 übergebenen Einträge haben weniger als 400 Personen und enthalten trotzdem P10 und P90. Das Feld `hausvorschlag` steht dort richtig auf `quartile`.
Der Einbau muss dieses Feld auswerten, sonst erscheinen Werte, die nach der Festlegung nicht gezeigt werden sollen.

## Vergleich Sportstudierende Valencia

Blind nach `PLAN-BEWEGUNG.md` gerechnet, erst danach verglichen (der Plan nannte allerdings schon den Median des Rumpfstreckers): alle neun Perzentile gleich, Intervalle bis auf 2 s und 0,1 cm. Keine doppelte Zeile, BMI und
Elastizitätsindex passen zu den Einzelwerten. Lizenz CC BY 4.0 in Archiv und Datenartikel, kein Vorbehalt im Beschreibungstext. Bei der Haltezeit enden 47 von 156 Werten auf 0, es wurde also teils gerundet.

## Kraftdreikampf: eigene Werte, bevor die Datensitzung ihre veröffentlicht

Stand der Datei 19.12.2026, Regeln nach Statistikplan §7: ab 2020, Raw, Dreikampf, als geprüft geführt, je Person und Gruppe der jüngste Wettkampf.
Angaben in kg als P25 / P50 / P75, ungerundet auf 0,1. Die Personenzahl gilt für die Kniebeuge.

| Gruppe | Personen | Kniebeuge | Bankdrücken | Kreuzheben |
|---|---|---|---|---|
| Frauen 14–17 | 6076 | 79,4 / 97,5 / 115,0 | 42,5 / 52,5 / 62,5 | 97,5 / 115,0 / 132,5 |
| Frauen 18–19 | 5842 | 95,0 / 112,5 / 130,0 | 50,0 / 60,0 / 72,5 | 115,0 / 130,5 / 150,0 |
| Frauen 20–29 | 30606 | 102,5 / 120,0 / 140,0 | 55,0 / 65,0 / 77,5 | 122,5 / 140,5 / 160,0 |
| Frauen 30–39 | 15589 | 100,0 / 117,5 / 137,5 | 55,0 / 65,0 / 75,0 | 122,5 / 140,0 / 160,0 |
| Frauen 40–49 | 7198 | 90,0 / 107,5 / 127,5 | 52,2 / 60,0 / 72,5 | 115,0 / 132,5 / 150,0 |
| Frauen 50–59 | 3147 | 77,5 / 95,0 / 112,5 | 47,5 / 55,0 / 65,0 | 105,0 / 122,5 / 140,0 |
| Frauen 60–69 | 1331 | 62,5 / 80,0 / 95,0 | 40,0 / 47,5 / 57,5 | 95,0 / 110,0 / 125,0 |
| Frauen 70–79 | 344 | 50,0 / 62,5 / 77,5 | 35,0 / 40,0 / 47,5 | 80,0 / 97,5 / 115,0 |
| Männer 14–17 | 18848 | 130,0 / 160,0 / 187,5 | 82,5 / 100,0 / 117,5 | 160,0 / 187,5 / 215,0 |
| Männer 18–19 | 18841 | 162,5 / 187,5 / 215,0 | 102,5 / 117,5 / 135,0 | 190,0 / 215,0 / 240,0 |
| Männer 20–29 | 67761 | 177,5 / 205,0 / 232,5 | 113,4 / 130,0 / 150,0 | 205,0 / 232,5 / 260,0 |
| Männer 30–39 | 22738 | 175,0 / 205,0 / 235,0 | 115,0 / 135,0 / 155,0 | 205,0 / 232,5 / 260,0 |
| Männer 40–49 | 8105 | 160,0 / 190,0 / 220,0 | 110,0 / 130,0 / 150,0 | 190,0 / 217,8 / 245,0 |
| Männer 50–59 | 4201 | 142,5 / 170,0 / 197,5 | 100,0 / 120,0 / 137,5 | 172,5 / 200,0 / 225,0 |
| Männer 60–69 | 2262 | 115,0 / 142,5 / 172,5 | 85,0 / 102,5 / 120,0 | 150,0 / 177,5 / 203,8 |
| Männer 70–79 | 792 | 87,5 / 110,0 / 135,0 | 65,0 / 80,0 / 100,0 | 122,5 / 145,0 / 170,0 |

- **Wahl des Wettkampfs:** Der Median liegt mit dem ersten statt dem jüngsten Wettkampf zwischen 10 kg tiefer und 2,5 kg höher, mit dem besten 0 bis 5,5 kg höher. Die Regel «jüngster» ist
  eine brauchbare Mitte.
- **Doppelte Zeilen:** In der Hauptgruppe gehören 75 023 Zeilen (vor dem Ausschluss ohne Alter) zu Personen, die im selben Wettkampf mehrfach geführt sind (mehrere Wertungen). Die Zählung je Person ist deshalb zwingend.
- **Fehlendes Alter:** 12,9 % der Zeilen dieser Hauptgruppe haben keines und fallen weg. Diese Personen heben im Median weniger (Männer Kniebeuge 175 gegen 192,5 kg, Frauen 100 gegen
  112,5 kg). Die Werte sind also eher zu streng. Die Ursache ist unklar, möglich sind viele Jugendliche unter ihnen. Der Hinweis gehört in den Auswahlsatz.
- **Geprüft gegen nicht als geprüft vermerkt:** bei Männern von 40 bis 49 Jahren in der Kniebeuge 190 gegen 202,5 kg. Die Trennung ist nötig.
- **Gewichtsklasse × Alter:** 432 Gruppen, davon 387 mit mindestens 50 und 264 mit mindestens 400 Personen.
- **Personen:** gleiche Namen sind in der Quelle nur teilweise getrennt. Bei 1967 von 192 317 Namen passt das Alter über die Jahre nicht zusammen (rund 1 %); das ist vertretbar.

Die App fragt weder Wettkampf noch Ausrüstungsklasse ab. Bis dahin sind auch haltbare Werte nicht anzeigbar.

## Noch offen

1. Sprint: Rechte und Historie, Entscheid des Betreibers.
2. Wartende Kampfsportgruppen und die beiden Verzeichnisse sind nicht am Original geprüft.
3. Protokollangaben zu Sprung und Schwimmen nur stichprobenweise am Original geprüft.
