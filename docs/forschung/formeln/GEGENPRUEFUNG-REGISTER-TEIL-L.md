# Gegenprüfung Formelregister, Teil L: Nachprüfung der Korrekturen K1 bis K8

Geprüfter Stand: Produktcode von f1daecdc (`cloud/s-korrektur-register`), nur der Unterschied zu 892656e4. Unabhängige Gegenprüfung ohne
Produktcode. Dies ist keine Abnahme.

## 1. Urteil

**Zweig freigabereif: nein, wegen eines Hindernisses (L1).** K1 ist behoben. Bei K2 ist die Zunahme gesperrt, aber die Form bekommt bei
ungeklärten Tagen weiter ein Wort und kann den Hauptbefund «Du bist stark belastet» auslösen. Mit L1 und L2 behoben steht aus Sicht
dieser Prüfung nichts mehr im Weg.

| Nr. | Schwere | Befund |
|---|---|---|
| L1 | **Hindernis** | Formwort und Hauptbefund «stark belastet» entstehen auch aus ungeklärten Tagen |
| L2 | mittel | Bei 28 bis 34 Tagen Verlauf fehlt jeder Hinweis auf ungeklärte Tage; die Zunahme fehlt dort ohne Grund |
| L3 | klein | 35 Tage sind für die Zunahme eine Setzung, keine Herleitung; eine Lücke davor wirkt ohne Hinweis nach |
| L4 | klein | «Form und Fitness rechnen solche Tage als Ruhe» stimmt für Tage nach der letzten Aktivität nicht |
| L5 | klein | Schwedisch: Hinweis sagt «fitness», Kachel «Kondition»; Französisch: Hinweis «condition», Kachel «Fitness» |
| L6 | klein | Anzeige «−0» bei einer Form knapp unter null; alter Zustand |

## 2. K1: behoben

Am Bildschirm bei 320 px in de, fr und sv:

| Fall | Laufseite | Cockpit |
|---|---|---|
| Uhr sieben Tage nicht importiert, täglich Ausdauer im Tagebuch | kein Verhältnis, keine Monotonie, Zunahme «–»; «7 Tage … ungeklärt», «Davon 7 mit Training nur im Tagebuch» | 1,00 |
| jeden zweiten Tag Lauf, dazwischen Kraft nur im Tagebuch | kein Verhältnis; 17 Tage, davon 17 nur im Tagebuch | kein Verhältnis («fehlen Angaben») |

Der Widerspruch 0,00 gegen 1,00 ist weg. Der eigene Satz nennt den richtigen Grund und den richtigen Ausweg (importieren). Zahlen und Sinn sind
in allen drei Sprachen gleich. Ein Ruhetag mit Aktivität am selben Tag bleibt bekannt. Eine heutige Tagebucheinheit ohne Aktivität macht heute
ungeklärt; das ist folgerichtig. Grenze: Steht am selben Tag eine Aktivität und zusätzlich eine andere Einheit nur im Tagebuch, gilt der Tag als
bekannt, obwohl Last fehlt.

## 3. K2: teilweise behoben

**Grenzfälle.** Eine einzelne Lücke vor 34 oder 35 Tagen: keine Zunahme. Vor 36 oder 37 Tagen: Zunahme und Verhältnis erscheinen. Verlauf von
34 Tagen: keine Zunahme; 35 und 36 Tage: Zunahme. Die Zählung stimmt.

**Herleitung (L3).** Für das Verhältnis folgen 35 Tage aus der Rechnung (7 + 28). Für die Zunahme nicht: Bei einer Zeitkonstante von 42 Tagen
wirkt eine Lücke nach 35 Tagen noch zu rund 43 % nach ((41/42)^35). Beispiel: gleichbleibend täglich eine Stunde, 30 ungeklärte Tage, danach
35 lückenlose. Gezeigt werden «Anstieg +4» und Form −23 «Im Aufbau», ohne Hinweis (Bildschirm). Ohne Lücke wären es 0 und 0. Die 35 Tage waren
mein Vorschlag aus Teil K. Sie sind eine brauchbare Mindestgrenze, aber eine eigene Festlegung. Der Registertext sollte das und die Nachwirkung sagen.

**L1: Genügt der Satz unter der Form? Nein.** Die Vorgabe lautet: Fehlende Tage sind keine dokumentierten Ruhetage. Die Reihe behandelt sie
genau so, und die App zieht daraus eine Aussage über die Person:

| Gleichbleibendes Training | ohne Lücke | mit ungeklärten Tagen |
|---|---|---|
| täglich 1 h; 7 Tage offen, dann ein Lauf | 0, «Ausgewogen» | **+44, «Sehr frisch»** (Bildschirm) |
| täglich 1 h; 30 Tage offen, dann 14 Tage | 0, «Ausgewogen» | **−27, Hauptbefund oben: «Du bist stark belastet»** (Bildschirm) |
| 6 × 75 min je Woche; 7 Tage offen, dann ein Lauf | +1, «Ausgewogen» | +29, «Sehr frisch» |
| 4 × 50 min je Woche; 14 Tage offen, dann zwei Tage | −2, «Ausgewogen» | +11, «Frisch» |

Wer nur den Import vergessen hat, liest also «Sehr frisch», obwohl das Training weiterlief. Der Befund steht als erstes auf der Seite und nennt
die Lücke nicht; der Hinweis steht erst unter der Formkurve. In Teil K hatte ich den Satz als Mindestlösung genannt. Das nehme ich nach diesen
Fällen zurück.

**Kleinste Lösung:** Solange einer der letzten 35 Tage ungeklärt ist, kein Formwert, kein Formwort und kein Befund «stark belastet», sondern der
vorhandene Hinweis. Die Kurve darf bleiben, mit dem Satz. Wer Ruhetage einträgt oder importiert, bekommt den Wert zurück. Folge: Ohne geführte
Ruhetage gibt es keine Form. Das entspricht der Regel, die für Verhältnis und Zunahme schon gilt.

**L2.** `loadGap` zählt erst ab 35 Tagen Verlauf. Bei 30 Tagen mit fünf offenen steht «−4, Ausgewogen» und «–» bei der Zunahme, ohne ein Wort
zur Lücke (Bildschirm). Bei 28 bis 34 lückenlosen Tagen fehlt die Zunahme ebenfalls ohne Grund; vorher gab es sie. Dass sie dort stumm fehlt, ist neu
in diesem Unterschied. Lösung: offene Tage ab 28 Tagen innerhalb des Verlaufs zählen und den Satz «Zunahme ab 35 Tagen» ergänzen. Für L1 muss
dieselbe Zählung gelten.

**L4.** Die Form endet mit der letzten Einheit («Danach wird nicht weitergerechnet»). Offene Tage danach gehen also gar nicht ein, der neue Satz
sagt aber, sie zählten als Ruhe. Im Fall «Uhr nicht importiert» stehen beide Sätze nebeneinander. Vorschlag: «Offene Tage zwischen zwei Einheiten …».

## 4. K3 bis K8

| Punkt | Stand |
|---|---|
| K3 zwei Quellen | nicht behoben, in `docs/offen.md` eingetragen; kein Hindernis |
| K4 Formeltext `speed_reserve_ratio` | behoben, acht Sprachen sinngleich mit dem Register |
| K5 `race_station_change` | behoben; «mehr als» passt zur Rechnung (genau an der Grenze kein Urteil) |
| K6 Berthon 1997a, 1997b | behoben, Zuordnung richtig |
| K7 Rohzahl für Vorleseprogramme | behoben, entfernt |
| K8 Zeichensetzung | behoben |
| 60 s im Sportmodul | in der Notiz ergänzt, acht Sprachen |

## 5. Prüfläufe

Bau von f1daecdc. 135 Prüffälle bestanden (Registernachprüfung und nach Dateinamen ausgewählte Dateien zu Läufen, Tagebuch und Cockpit; Telefon, ein
Worker). Typprüfung ohne Fehler, `checkLocale` für sieben Sprachen ohne Befund. 18 eigene Bildschirmfälle (sechs Bestände in drei Sprachen), kein
seitliches Überlaufen. Der neue Prüffall K2 prüft nur die Zunahme; Formwort und Befund bei ungeklärten Tagen prüft keiner.
K4 bis K8 sind in Code und Sprachdateien gelesen, nicht am Bildschirm. Nicht ausgeführt: volle Prüfsammlung, andere Browser, echte Geräte.
Übersetzungen durch Muttersprachler sind nicht geprüft.
