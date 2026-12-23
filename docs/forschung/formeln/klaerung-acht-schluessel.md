# Fachliche Klärung: acht strittige oder offene Schlüssel

Stand 23.12.2026. Grundlage: `docs/sprint/EXTERNER-ABGLEICH.csv` (Zweig `cloud/b-formeltexte`, 7ff878b9), sechs Schlüssel «methodisch strittig», zwei «offen».

**KI-Lesung.** Freigegeben ist damit nichts. Am Code ist nichts geändert. Die Klärung ist fachlich; die Rechnung prüft eine andere Sitzung.
Lesestand: **VT** Volltext gelesen, **KF** nur Kurzfassung, **NG** nicht gelesen. **[E]** eigene Rechnung oder Folgerung, keine Literatur.

## Ergebnis auf einen Blick

| Schlüssel | Belegt? | Empfehlung |
|---|---|---|
| `run_vdot` | Bewegungszeit: ohne belastbare Quelle | Verstrichene Zeit vor Bewegungszeit |
| `run_form_banister` | Startwert: ohne belastbare Quelle | Startwert behalten, als eigene Festlegung und anfangs als vorläufig kennzeichnen |
| `typical_error_percent` | Für 4–6 eigene Messungen: ohne belastbare Quelle | Rechnung behalten, Satz «kaum» berichtigen |
| `run_taper_projection` | Last nur bis zum Vortag: belegt | Bis zum Vortag rechnen, bevor die Zahl je gezeigt wird |
| `e1rm_block_compare` | Schwelle: ohne belastbare Quelle | Zahl behalten, Beschreibung berichtigen |
| `eccentric_utilization_ratio` | Gleiches Messverfahren nötig: indirekt belegt | Ohne Messverfahren bei beiden Sprüngen nicht rechnen |
| `cs_intensity_domains` | 82,3 % als Gruppenmittel: belegt | Als Schätzung kennzeichnen, Verneinung streichen |
| `total10RmKg` | Summe über freie Übungen: ohne belastbare Quelle | Beide Übungen speichern, nur gleiche Paare vergleichen |

## 1. `run_vdot`: Bewegungszeit oder verstrichene Zeit

- **Für die verstrichene Zeit:** VDOT wird aus Rennen bestimmt, und im Rennen läuft die Uhr durch. Daniels beschreibt das selbst so: Ein höherer VDOT ist durch eine bessere Rennleistung zu begründen (Fachbeitrag auf coacheseducation.com, VT; zu Pausen sagt er nichts). Pausen heben die haltbare Leistung: Auf dem Rad stieg die Leistung am maximalen Laktat-Gleichgewicht von 277,8 W auf 300,4 W (30 s Pause je 5 min) und 310,0 W (90 s) (Beneke 2003, 10.1249/01.MSS.0000084520.80451.D5, KF, 19 Männer).
- **Für die Bewegungszeit:** Kurze Ampelstopps verfälschen sonst einen durchgehend schnellen Lauf nach unten. Eine Quelle, die Bewegungszeit für VDOT prüft oder erlaubt, wurde nicht gefunden. Beneke ist Rad, nicht Lauf.
- **Grössenordnung [E]:** 10 km in 50 min ergeben VDOT 40,0. Mit 47 min Bewegungszeit wären es 43,0.
- **Empfehlung:** Verstrichene Zeit zuerst, Bewegungszeit nur, wenn die andere fehlt. Der Fehler geht dann nach unten; weil der beste Lauf zählt, schadet ein Lauf mit langer Pause nicht. Trainingsläufe ergeben höchstens ein «mindestens».
- **Offen:** Daniels & Gilbert 1979 ist NG.

## 2. `run_form_banister`: Startwert aus den ersten 28 Tagen

- **Gegen den Startwert:** Im veröffentlichten Modell gibt es keinen Startwert für Fitness und Ermüdung, nur eine Ausgangsleistung p0; die Summen beginnen bei null (Hellard 2006, 10.1080/02640410500244697, VT der Autorenfassung). Ein Mittel aus Tagen, die danach noch einmal in die Kurve eingehen, beschreibt keine gelesene Quelle.
- **Dafür:** Null gilt nur ohne Vorgeschichte, sonst ist der Startwert vorab zu schätzen (arXiv 2609.26506, VT des Abschnitts, unbegutachtet). Ein Hersteller empfiehlt denselben Startwert für beide Grössen aus der typischen Last (TrainingPeaks, VT, nicht begutachtet). Das 28-Tage-Mittel ist eine solche Schätzung. Null würde bei Trainierten eine zu niedrige Fitness und eine falsch negative Form zeigen [E].
- **Restwirkung [E]:** Ein Fehler im Startwert der Fitness ist nach 28 Tagen noch zu 51 % da, nach 42 zu 36 %, nach 84 zu 13 %, nach 126 zu 5 %. Bei der Ermüdung ist er nach 28 Tagen praktisch weg.
- **Empfehlung:** Startwert behalten. Im Text ergänzen: «Startwert ist eine Festlegung dieser App, ohne Quelle.» Die Form bis Tag 84 als vorläufig kennzeichnen; auch die 84 sind eine eigene Wahl.
- **Offen:** Banister 1975 ist NG, Morton 1990 nur KF.

## 3. `typical_error_percent`: gleichmässiger Anstieg zählt als Streuung

- **Gegen die Rechnung:** Hopkins teilt die Standardabweichung der Differenzen durch √2; eine Verschiebung des Mittels ist damit entfernt (Hopkins 2000, 10.2165/00007256-200030010-00001, VT, §1.1). Die App zieht die mittlere Veränderung nicht ab. Bei 100/102/104/106 ergibt das 1,41 statt 0. Allgemein kommt b²/2 zur Varianz hinzu, b ist der Anstieg je Messung [E].
- **Für die Rechnung:** Hopkins meint Gruppen mit Wiederholungen ohne Training dazwischen. Für die Reihe einer Person nennt er die Streuung um die Trendlinie erst ab mindestens zehn Messungen (Hopkins 2017, sportsci.org/2017/wghtrend.pdf, VT, Anhang 3). Für vier bis sechs Messungen ist kein Verfahren belegt. In einer Simulation lag die Streuung um die Trendlinie bei vier Messungen in 22 % der Fälle unter der Hälfte des wahren Werts [E]. Die App würde dann zu früh «besser» sagen.
- **Empfehlung:** Rechnung behalten, denn ihr Fehler macht das Urteil vorsichtiger. Einen veröffentlichten Kurzzeit-Messfehler desselben Verfahrens vorziehen, wo es ihn gibt. Den Satz «ein langsamer gleichmässiger Anstieg kaum» ersetzen: «Auch ein gleichmässiger Anstieg vergrössert ihn, umso mehr, je grösser die Schritte sind; das Urteil fällt dann vorsichtiger aus.» Dazu: «Für so wenige Messungen einer Person ist kein Verfahren belegt.» Dieselbe Formulierung steht im Kommentar von `src/domain/change.ts`.

## 4. `run_taper_projection`: Last am Renntag

- **Dagegen:** In der Modellformel zählen für die Leistung an einem Tag nur Lasten bis zum Vortag (Hellard 2006, VT). Die Schleife in `taperProjection` rechnet den Renntag mit 55 % Last ein und liest die Form danach. So sind es 15 statt 14 Tage mit gesenkter Last [E].
- **Dafür:** Bosquet 2007 (10.1249/mss.0b013e31806010e0, KF) nennt zwei Wochen und 41–60 % weniger Umfang, sagt in der Kurzfassung aber nicht, ob der Renntag mitzählt. Eine Quelle für die Last am Renntag wurde nicht gefunden.
- **Weiter:** Mujika & Padilla 2003 (10.1249/01.MSS.0000074448.73931.11, KF) bewerten allmähliches Senken höher als eine Stufe. Die Stufe ist im Registertext schon als Vereinfachung genannt.
- **Empfehlung:** Bis zum Vortag rechnen. Nicht dringend, weil die Zahl auf keinem Bildschirm steht; vor einer Anzeige aber nötig.

## 5. `e1rm_block_compare`: «mindestens eine Wiederholung»

- **Gegen den Text:** Nach Epley ist eine Wiederholung mehr Last/30, nicht geschätztes 1RM/30. Bei 90 kg × 5 sind das 3,0 kg, die App nimmt 3,5 kg. Die Abweichung wächst mit den Wiederholungen: 17 % bei fünf, 33 % bei zehn [E].
- **Für die Zahl:** Sie ist vorsichtiger und mit 3,3 % des Blockwerts nicht übertrieben. Beim direkt gemessenen 1RM liegt der mittlere Variationskoeffizient bei 4,2 % (0,5–12,1 %; Grgic 2020, 10.1186/s40798-020-00260-z, VT). Für das geschätzte 1RM nach Epley wurde kein typischer Fehler gefunden.
- **Empfehlung:** Zahl behalten, Text ändern: «mindestens ein Dreissigstel des früheren Blockmittels, etwas mehr als eine Wiederholung». Weiter als KYDON-Regel führen; die Schwelle ist ohne belastbare Quelle.
- **Offen:** Epley 1985, LeSuer 1997 und Mayhew 1992 sind NG.

## 6. `eccentric_utilization_ratio`: Messverfahren unbekannt

- **Gegen das Rechnen ohne Angabe:** Matte und Kraftplatte unterscheiden sich um 3,2 cm beim CMJ und 2,7 cm beim Squat Jump (Ruf 2024, 10.3389/fspor.2024.1437230, VT). Aus den Mittelwerten von Newbould 2025 (10.1371/journal.pone.0306587, VT) ergibt sich bei gleichem Verfahren 1,08 bis 1,10, bei gemischtem 1,00 oder 1,19 [E]. Das Mischen verschiebt den Wert also etwa so stark wie der ganze Effekt.
- **Für das Rechnen:** Zwei Sprünge am selben Tag stammen meist vom selben Gerät. Das ist eine Annahme. Eine Studie, die den Fehler des Verhältnisses bei gemischten Verfahren direkt misst, wurde nicht gefunden.
- **Nutzen umstritten:** Dafür McGuigan 2006 (10.1519/R-19165.1, KF), dagegen Kozinc 2021 (10.3390/ijerph182211754, VT): Trainer sollten danach eher nicht entscheiden.
- **Empfehlung:** Nur rechnen, wenn beide Sprünge dasselbe **angegebene** Verfahren haben. Fehlt es, sagen: «Messverfahren nicht angegeben, deshalb kein Verhältnis.» Kleinste Zwischenlösung: diesen Vorbehalt neben die Zahl setzen. Weiter ohne Wertung zeigen.

## 7. `cs_intensity_domains`: 82,3 % und feste Zonen

- **Belegt:** Die erste Schwelle liegt bei 82,3 % der Critical Speed, 95-%-Vertrauensbereich 81,1–83,6 (Hunter 2024, 10.1123/ijspp.2024-0101, VT, 26 Studien, 527 Personen).
- **Grenze der Aussage:** Der Bereich gilt für das Mittel, nicht für eine Person. Je Leistungsniveau sind es 80,6 / 83,2 / 84,2 %, je Messverfahren 79,5 bis 87,7 %. Die Autoren mahnen wegen der Streuung zur Vorsicht und empfehlen für genaue Vorgaben einen Test.
- **Zur Verneinung:** Für 65/76/87/96/102/112 % wurde keine Veröffentlichung gefunden. Trainerbücher und Programmdokumentationen sind nicht durchsucht. «Nicht publiziert» ist deshalb nicht belegt.
- **Empfehlung:** Grenze behalten und als Schätzung aus Gruppenmitteln kennzeichnen: «Bei einzelnen Personen kann die Grenze deutlich anders liegen; genauer ist ein Test.» Den Satz über feste Zonen ersetzen: «Für feinere feste Zonen in Prozent der CS hat KYDON keine Quelle gefunden.»

## 8. `total10RmKg`: welche zwei Übungen

- **Stand im Code:** Der Befund gilt nur noch zum Teil. Für die Drückübung gibt es auf allen geprüften Ständen, auch auf 7ff878b9, ein freiwilliges Feld (`pressExercise`: Bankdrücken mit der Langhantel oder andere). Es trennt den Verlauf. Es fehlen die Kniebeugevariante und die Unterscheidung innerhalb von «andere».
- **Für das Speichern beider Übungen:** Die Lasten hängen von Übung und Gerät ab. Mit Kurzhanteln lag das 1RM im Bankdrücken 17 % unter der Langhantel (Saeterbakken 2011, 10.1080/02640414.2010.543916, KF). Kniebeuge und Bankdrücken unterscheiden sich an der Multipresse in entgegengesetzter Richtung von der freien Hantel (Cotterman 2005, 10.1519/14433.1, KF).
- **Dagegen:** Mehr Pflichtangaben beim Messen. Die Anleitung verlangt schon, die Übungen nicht zu wechseln; einen Wechsel bemerkt die App aber nicht.
- **Summe:** Eine Prüfung für die Summe zweier frei gewählter Übungen wurde nicht gefunden.
- **Empfehlung:** Auch die Kniebeugevariante erfassen und «andere» aufteilen. Die Summe nur bei gleichem Paar vergleichen, fehlt die Angabe, ohne Urteil. Die beiden Lasten einzeln in den Vordergrund stellen. Keine Referenz für die Summe.

## Grenzen dieser Klärung

- Gelesen haben zwei getrennte Leseläufe, je vier Schlüssel. Nachgeprüft am Original sind Hunter 2024, Hellard 2006, Hopkins 2017 und die CMJ-Mittelwerte bei Newbould 2025. Die übrigen Fundstellen beruhen auf einer einzigen Lesung.
- «Nicht gefunden» heisst: in dieser Suche nicht gefunden.
- Mehrere Seiten wiesen automatische Abrufe ab; das wurde nicht umgangen.
