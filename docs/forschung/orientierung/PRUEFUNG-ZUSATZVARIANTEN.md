# Prüfung der Zusatzvarianten: Protokoll, Gruppe, Alter, Hinweis, Darstellung

**KI-Prüfung, keine fachliche Freigabe.** Geprüfter Stand: `d5c196b6` (Beginn auf `cf56cab6`, dann `34b93e03`). Erst das Original gelesen, dann die App, zuletzt die Begründung der bauenden Sitzung. Die Zahlen prüft eine andere Sitzung; falsche sind hier nicht aufgefallen.

## Ergebnis je Variante

| Variante | Protokoll | Gruppe | Alter | Hinweis | Darstellung | Übernahme |
|---|---|---|---|---|---|---|
| Unterarmstütz mit Band (`stopRule` 3), n = 82 | passt; allgemeine Anleitung widerspricht (B4) | passt | passt, 18–62 gedruckt | passt | passt, Mittel ± SD | ja, nach B4 |
| Unterarmstütz, Formfehler (`stopRule` 4), Kinder | passt zum Artikel; Fehlerliste und 10 s stammen aus dem hier nicht gelesenen Handbuch | passt | passt, 8–12 | passt | passt, als Modell gekennzeichnet | ja, nach B4 |
| 10RM Bank und Front, geführt (`pressExercise` 3, 4) | App verlangt zusätzlich eine Kniebeuge (B3) | passt, Vortest | passt, 18–25 gedruckt | **passt nicht** (B3) | passt | erst nach B3 |
| 10/5-Sprung (`jumpForm` 3) | passt | entfällt | keine obere Grenze in der Quelle | passt | kein Vergleich, richtig | ja, als Variante ohne Vergleich |
| 2,4 km (`runDistance` 2) | nicht geprüft | entfällt | nicht am Original geprüft | passt zur Sperre | kein Vergleich, richtig | Ablauf offen, Sperre wirkt |
| TAAA, n = 39 | passt | passt, Männer mit Rot- oder Schwarzgurt | passt, 18–35, ohne die neun 17-Jährigen | passt | als kleine Stichprobe gekennzeichnet; Streuung fehlt (B6) | ja |
| Cooper, Südkorea, n = 53 und 51 | passt; die Bahn wird nicht abgefragt (B7) | passt | passt, 23–54; Methodenteil sagt 22 (B8) | passt | passt, Mittel ± SD | ja |
| Cooper, Finnland, Jahrgang 1981 | passt, Quelle knapp | passt | passt, 18–24 | passt, BMI-Ausschluss jetzt genannt | passt, nur Median | ja |
| Cooper, Finnland 2011 | passt, Quelle knapp | passt | passt, abgeleitet | passt | passt, nur P21 und P80 | ja |
| 5-10-5 (`startForm` 2), n = 84 | passt; allgemeine Anleitung widerspricht (B4) | passt | gedruckt 12–20, trägt an den Rändern nicht (B2) | **sagt zu wenig** (B2) | passt, Mittel ± SD | erst nach B2 und B4 |
| 5×5 m (`lineRule` 3), Québec | passt: Halle, beide Füsse, besserer von zwei Läufen | passt | passt, 6–12 | passt | passt, Mittel ± SD | ja |

## Drei abgeleitete Altersspannen

| Gruppe | Behalten | Begründung |
|---|---|---|
| `sprung_handball`, U11/U13/U15 als 9–10, 11–12, 13–14 | **nein**, Annahme (B1) | Kein Stichtag in der Quelle; «9–15 Jahre» passt nicht zu einer Obergrenze von 14 |
| `vo2_laufband`, 70+ endet bei 90 | **ja**, Ableitung | Die Quelle nennt 20–90 Jahre für die Stichprobe und 70+ für die Gruppe. Eingeladen waren alle über 20 ohne obere Grenze; also kann in der Gruppe niemand über 90 sein |
| `cooper_finnland_anteile`, 18–21 | **ja**, Ableitung | Geboren 1.1.1990 bis 31.12.1992: An jedem Tag des Jahres 2011 sind nur 18, 19, 20 und 21 vollendete Jahre möglich. Mittel 19,6 passt |

Kleinster Schritt bei den beiden zulässigen: im Bestand als «abgeleitet» kennzeichnen, weder als `annahme` noch als gedruckt. Bei 70+ gehört in den Hinweis, dass die Quelle die Altersverteilung oberhalb von 70 nicht nennt.

## Befunde nach Schwere

**B1, hoch: Handball-Altersklassen beruhen auf einer Annahme.** `ALTER_GELESEN` in `src/data/referencesBase.ts` lässt `sprung_handball` durch. Die Quelle (10.3390/jfmk11030250, Abschnitt Participants, Fussnote Tabelle 1) sagt nur «under 11/13/15 years» und nennt das Alter 9–15; gemessen wurde vom 5.2. bis 25.6.2022. Der tunesische Verband ordnet 2021/22 nach Geburtsjahr und nennt in seiner Jugendordnung (Fassung 31.12.2021) keine Klassen U11 bis U15: Jungen «Écoles» 2008/2009, «Minimes» 2006/2007; Mädchen «Écoles» 2009/2010, «Minimes» 2007/2008, also je Geschlecht verschieden. Ordnete die Studie nach Geburtsjahr (U11 = 2011/2012 und so weiter), wären im Messzeitraum in U11 auch 11-, in U13 auch 13- und in U15 auch 15-Jährige möglich.
Beispiel: Junge, 11 Jahre, Handball, Standweitsprung mit Massband. Die App nimmt U13 (Median 1,45 m); er könnte zu U11 (1,35 m) gehören.
Kleinste Lösung: `sprung_handball` aus `ALTER_GELESEN` streichen. Die sechs Zeilen ruhen dann wie die übrigen.

**B2, mittel bis hoch: 5-10-5 misst Erwachsene und 12-Jährige an 15-Jährigen.** Quelle 10.3390/children8090748: 14,83 ± 0,72 Jahre, 12 bis 20. Aus Streuung und Spanne gerechnet waren höchstens zwei der 84 volljährig und höchstens vier unter 13. Die Gruppe heisst «12 bis 20 Jahre»; dass das Mittel 15 ist, steht nur im zugeklappten Hinweis.
Beispiel: Volleyballerin, 20 Jahre, 5,4 s: «+9 % gegenüber dem Gruppenmittel»; 12 Jahre, 6,5 s: «-9 %».
Kleinste Lösung: Im Gruppennamen «im Mittel 15 Jahre» statt «12 bis 20 Jahre»; im Hinweis: «Nur einzelne waren unter 13 oder volljährig.» Eine engere Spanne wäre wieder eine Setzung.

**B3, mittel: Der Hinweis beim 10RM trifft in der App nie zu.** «Wer nur Bankdrücken testet, ist frischer» (`src/data/referenceBase/texte.ts`, `bank10rm_gefuehrt` und das Gegenstück zum Frontdrücken, alle 8 Sprachen). `strength_10rm` verlangt aber `squat10RmKg` als Pflichtfeld (`src/data/testCatalogProgram.ts`, Zeile 77). Die Quelle (10.47206/ijsc.v1i1.40) hat fünf Übungen in zufälliger Reihenfolge und keine Kniebeuge. Wer erst Kniebeugen testet, ist anders vorermüdet.
Beispiel: Mann, 20 Jahre, 80 kg, Variante 3: «Kniebeuge 10RM» ist Pflichtfeld, nur Bankdrücken lässt sich nicht erfassen.
Kleinste Lösung: Satz ersetzen: «In der Quelle fünf Übungen in zufälliger Reihenfolge, ohne Kniebeuge; die App misst zusätzlich eine Kniebeuge und fragt die Reihenfolge nicht ab.»

**B4, mittel: Allgemeine Anleitung und Variante widersprechen sich auf derselben Seite** (`src/data/testProcedure.ts`).

- 5-10-5: Variante «30 s Pause», Anleitung «mindestens 3 Minuten Pause», «zwei bis drei Versuche».
- Unterarmstütz, Varianten 3 und 4: Variante «Füsse zusammen», Anleitung «Füsse hüftbreit». Variante 3 verlangt vorher «dreimal 20 s», die Anleitung einmal zehn Sekunden.

Wer der aufgeklappten Anleitung folgt, misst nicht wie die Quelle und bekommt trotzdem den Vergleich. Kleinste Lösung: über der Anleitung ein Satz, dass bei gewählter Variante deren Ablauf gilt.

**B5, gering: Rücknahme bei alten Ergebnissen.** Ergebnisse mit altem Regelstempel zeigen keinen Vergleich mehr, nur «Regel zurückgezogen» und den Namen der Gruppe. Beide Referenzstände erscheinen dort als «23. Dez. 2026»; der Unterschied ist nicht zu erkennen.

**B6, gering: Unter 50 Personen fehlt die Streuung.** TAAA zeigt nur «Mittel 11,1 Kicks», obwohl sie sich aus den Einzelwerten rechnen lässt. Vorgabe war Mittelwert und Streuung.

**B7, gering: Cooper fragt die Strecke nicht ab.** Die Anleitung erlaubt Bahn oder vermessene Strecke; Südkorea lief auf der 400-m-Bahn. Der Hinweis nennt sie.

**B8, gering, Einzelheiten:** Cooper Südkorea: Methodenteil 22–54, Diskussion 23–54 Jahre; die App nimmt die engere Spanne, der Widerspruch steht nirgends. Beim Frontdrücken fehlt im Ablauf «Hilfe macht den Versuch ungültig». Unterarmstütz englisch «hip bones», gemeint sind die Beckenkämme. Am Ergebnis der Variante 2,4 km steht weiter «Zeitlauf über 2414 m».

Zurückgenommen: Ein früher Einwand gegen «zu Beginn des Wehrdienstes» bei Cooper 2011 war falsch; das Abstract nennt den Zeitpunkt ausdrücklich.

## Bildschirm und Läufe

Deutsch, 320 px, Phone, ein Arbeiter, Bau mit `scripts/cloud/bau.sh`.

- Endstand `d5c196b6`: eigene Bildschirmfälle 55 von 55 (46 Ergebnisfälle, 7 Eingabeseiten, 2 Zusatzfälle), Logikfälle 7 von 7, vorhandene Prüffälle `messvarianten`, `referenzeinbau`, `taaa-intervalle`, `referenz-klassen` 123 von 123.
- Passende und unpassende Fälle je Variante, unpassend je nach Gruppe über Alter, Geschlecht, andere Variante, Gerät, Sportart oder Niveau: Zuordnung wie erwartet, kein Überlauf. Bei 5×5 m und 2,4 km weniger Fälle (andere Variante beziehungsweise nur die Sperre).
- Varianten bleiben in Verlauf und Bestwert getrennt; eine Messung ohne Variantenangabe wird mit keiner Variante gemischt.
- Ruhende Gruppen: Von allen Gruppen mit Vermerk `annahme` sind nur noch `sprung_handball` und `vo2_laufband` angebunden. Am Bildschirm geprüft: 10/5-Sprung und 2,4 km neu und mit altem Stempel, Squat Jump Handball und Rudern Männer ab 19 mit altem Stempel; kein Vergleich, auch nicht im Bericht.
- Hinweise und der neue Text zum offenen Alter haben in allen 8 Sprachen den gleichen Sinn.
- Zwischenläufe mit Fehlern im eigenen Prüfskript: 26 von 45 (falsche Erwartung bei leerem Attribut, falsche Protokollfassung), 6 von 7 Logikfällen (falscher Aufruf), 2 von 2 (Zeitüberschreitung), 1 von 55 (falscher Feldname). Kein Fehler der App.

## Nicht geprüft

- Nur im Abstract gelesen: keine Quelle. Die Handballarbeit gab beim Verlag 403 und wurde über PubMed Central gelesen.
- Handbuch zum Unterarmstütz der Kinder; Quelle des 2,4-km-Laufs; Originale der ruhenden Gruppen ausser dem 10/5-Sprung.
- Wie die Handballarbeit ihre Klassen tatsächlich gebildet hat.
- Andere Bildschirme als Eingabe, Ergebnis und Bericht; andere Sprachen am Bildschirm; helles Farbschema; Trainersicht.
- Die Teile A, C, D und E von `docs/forschung/GESETZTE-BEDINGUNGEN.md`.
