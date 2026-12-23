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

---

# Nachtrag: Nachprüfung vom 23. Dezember 2026

KI-Prüfung, keine fachliche Freigabe. Ausgangspunkt war `e02a9065` gegen `54125875`, danach `bf6c0582`, `128c9f17` und zuletzt **`fc4fae67`**. Welcher Lauf auf welchem Stand lief, steht unten.

**Bestand:** Beim Einmischen der Basis ging keine Gruppe verloren und keine wurde wieder sichtbar (578 Vergleiche vorher und nachher). Mit B1 fielen genau die sechs Handballzeilen weg (572). Danach kamen drei dazu: Squat Jump Handball, Squat Jump Fussball und Wingate Erwachsene (575). Kein angebundener Eintrag trägt eine `annahme`.

## B1 bis B4

| Befund | Behoben | Neues Ergebnis, 320 px | Altes Ergebnis |
|---|---|---|---|
| B1 Handball | ja | 11 Jahre, 1,35 m: kein Vergleich, «die Quelle nennt nicht, für welches Alter genau sie gelten» | «Regel zurückgezogen», kein Vergleich |
| B2 5-10-5 | ja | 12, 15 und 20 Jahre: «Volleyballerinnen eines Vereins, im Mittel 15 Jahre»; der Name ist in allen 8 Sprachen ohne Aufklappen sichtbar, kein Überlauf | gleicher Name, dazu «Damals verglichen mit: … 12 bis 20 Jahre» |
| B3 10RM | ja | Bank und Front: «ohne Kniebeuge; die App misst zusätzlich eine Kniebeuge und fragt die Reihenfolge nicht ab» | gleicher Hinweis |
| B4 Anleitung | **teilweise** | siehe N1 | entfällt |

`vo2_laufband` ab 70 bleibt angebunden (75 Jahre: Vergleich da, neuer Hinweis zur Altersverteilung). Ein Eintrag mit `annahme` **und** `abgeleitet` bleibt gesperrt; mit einem künstlichen Eintrag nachgerechnet.

Aus B8: «Hilfe macht den Versuch ungültig» gilt in der Quelle für alle Übungen, «iliac crests» entspricht der Quelle. Beides passt in allen 8 Sprachen.

## Neue Befunde

**N1, mittel: Der Vorrangsatz fehlt dort, wo am Testtag gelesen wird.** Auf der Testseite (`/tests/<test>/details`) steht er sichtbar über der Anleitung. Auf der Durchführungsseite (`/tests/<test>`) steckt er bei allen sechs Tests im zugeklappten Teil «Durchführung». Offen sichtbar ist nur die Kurzanleitung unter «Vor dem Test» (`src/features/tests/PreparationPanel.tsx`), und die passt bei drei Tests nicht zu den Varianten:

- Unterarmstütz: «bis zum ersten sichtbaren Absinken der Hüfte», eine erlaubte Korrektur wird erwähnt. Band, geschlossene Füsse und die übrigen Fehler der Varianten 3 und 4 fehlen.
- 5×5 m: Linie «berühren oder überqueren»; Variante 3 verlangt beide Füsse darüber.
- 10/5-Sprung: ein Durchgang mit zehn Sprüngen; Variante 3 verlangt drei Durchgänge.

Dazu kommt: Der Ablauf der Variante erscheint erst nach der Wahl unter «Ergebnis erfassen», also oft nach der Messung.
Kleinste Lösung: denselben Satz auch unter die Kurzanleitung setzen, mit dem Zusatz, dass die Variante vor dem Messen zu wählen ist. Die Einzeltexte müssen dann nicht umgeschrieben werden. Ein vergessener Test wurde nicht gefunden: Bei Griffkraft, Liegestütz, modifiziertem Klimmzug und Sprung aus dem Stand nennt die Anleitung die Varianten selbst.

**N2, mittel: `abgeleitet` ist eine offene Tür.** Das Schema verlangt, dass die Grenze «zwingend folgt», geprüft wird das nirgends. Ein Eintrag, der seine Annahme nur unter `abgeleitet` führt, ist gültig und angebunden (nachgerechnet). Kleinste Lösung: ein Prüffall mit der festen Liste der fünf Einträge, die `abgeleitet` tragen dürfen.

**N3, gering: Zwei wirkungslose Zusicherungen** in `tests/referenzeinbau.spec.ts`. Der Prüffall (B1) sucht Handball-Kennungen mit `sprung-`, sie heissen `slj-krichen-…`; diese Zeile ist auch auf dem alten Stand grün. Wirksam ist nur die zweite. Im Prüffall zum Squat Jump wird `sel.gap` mit sich selbst verglichen.

## Squat Jump Handball und Fussball, 18 bis 34 Jahre

Original: 10.7717/peerj.5937. Der Verlag antwortete mit 403, gelesen wurde der offene Volltext bei PubMed Central. Werte stimmen: Handball Elite 35 ± 4 cm (n = 31), Fussball halbprofessionell 33 ± 3 cm (n = 34), beide optisch gemessen, rund 2 s gehalten.

**Alter: vertretbar als Orientierung, aber keine Ableitung im strengen Sinn.** «16–34» gilt für alle 333 Männer. Daraus folgt, dass kein Handballer jünger als 16 oder älter als 34 war. Es folgt nicht, dass ein 18- oder 34-jähriger Handballer dabei war. Für die Ränder ist der Vergleich also unbelegt. Tragbar ist er, weil die App weder Rang noch Stufe zeigt und die Einschränkung offen im Gruppennamen steht: «(Alter: Spanne aller Sportarten)». Mit 17 und 35 Jahren erscheint kein Vergleich. Der Unterschied zu den ruhenden Gruppen: Dort fehlt eine Grenze ganz, hier sind beide gedruckt.
Auflage: Das Feld `abgeleitet` sagt «folgt zwingend» und passt hier nicht. Besser ein eigener Vermerk, etwa «Spanne der Gesamtstichprobe».

**Bester oder mittlerer Versuch: vertretbar.** Für die Kraft-Geschwindigkeits-Kurve nahm die Quelle «the trial with higher jump height». Für die Sprunghöhe in Tabelle 2 sagt sie es nicht ausdrücklich; der beste von zwei ist naheliegend. Die App wertet den besten von drei. Der Hinweis «nennt die Quelle nicht» stimmt und steht offen am Vergleich.

## Wingate, Fussballer 22 bis 39 Jahre

Original: 10.3389/fphys.2018.01619. **Die 39 steht in der Quelle**, zweimal: Zusammenfassung («a single adult age group (22–39 years old)») und Schluss («from 11 to 39 years old … from 22 to 39 years old»). Die Tabellen 2 und 3 schreiben «≥ 22» (n = 211, Mittel 27,1 Jahre). Die fünf nachgelesenen Perzentile stimmen. Die Freigabe ist richtig.
Ein Widerspruch steht bisher nirgends: Der Methodenteil nennt Altersgruppen «from 11 to 35 years». Er gehört in `GESETZTE-BEDINGUNGEN.md`. In `EINBAU.md`, Zeile zum Wingate, steht noch «ab 22 bis 39 angenommen».

## Ausnahme Cooper im Prüffall A-67

**Berechtigt.** Die Ausnahme bildet eine bewusste Regel im Produkt ab (`src/domain/referenceSelection.ts`). Ohne sie schlägt der Prüffall fehl. Finnland 2011 (18 bis 21 Jahre, n = 10 808) nennt nur gezählte Anteile und stünde sonst immer hinter Finnland 18 bis 24. Ein eigener Prüffall hält die Reihenfolge für 18, 21 und 22 Jahre mit festen Kennungen fest. A-67 allein würde die Regel nicht belegen, weil er sie nachbaut.

## RS-1: Regel und Referenzstand zu jedem Vergleich

- **Nachweis gleich Anzeige: ja.** 55 400 Zufallsfälle über alle Tests, 18 104 mit Vergleich, 117 davon mit mehreren passenden. Getroffen wurden 574 von 575 Regeln; es fehlt eine Regel beim Kreuzheben. Keine Abweichung.
- **Falsches «unverändert»: nie.** 11 480 Paare aus Regel und Stand gegen die Fingerabdrücke, dazu vier echte frühere Bestände (T17:00, T17:30, T18:00, T19:00): kein Fehler. Stände vor dem 22.12.2026, 12:00, aus einer neueren App oder unlesbare gelten als geändert.
- **Falsches «geändert»: 5 Paare**, bei CMJ Mädchen 13 Jahre und Wingate Erwachsene. Harmlos.
- **Archiv ohne Netz:** Es ist fest in den Ergebnisbildschirm eingebunden. Fehlt es, lädt der Bildschirm nicht; eine falsche Aussage entsteht nicht. Aus dem Code gelesen, nicht ohne Netz ausgeführt.
- **Hinweis bei fehlendem Nachweis: richtig.** Alte Ergebnisse ohne Nachweis zeigen «kein früherer Referenzstand gespeichert» am Ergebnis, im Bericht und in der Analyse, in allen 8 Sprachen gleichen Sinnes und bei 320 px ohne Überlauf. Messwert und Datensatz bleiben beim Ansehen unverändert. Bei neu gespeicherten Ergebnissen kann er nach dem Code nur erscheinen, wenn es beim Speichern noch keinen Vergleich gab, etwa weil das Geburtsdatum fehlte; dann stimmt er.
- **Bearbeiten überschreibt den Nachweis (gering).** Wer an einem alten Ergebnis «Wert korrigieren» speichert, bekommt den heutigen Stand, auch wenn sich der Wert nicht ändert (aus dem Code gelesen); der Hinweis «Damals verglichen mit …» verschwindet. Das steht so in `docs/offen.md`, und der geltende Stand ist danach lesbar. Kleinste Lösung, falls unerwünscht: bei unveränderten Werten und Messdatum den alten Nachweis behalten.
- **B5 nur zum Teil gelöst.** Ein Hinweis kommt jetzt nur, wenn sich die eigene Regel geändert hat (Unterarmstütz mit altem Stand: kein Hinweis mehr). Hat sie sich am selben Tag geändert, steht weiter zweimal «23. Dez. 2026». Kleinste Lösung: bei gleichem Datum die Uhrzeit dazu.

## Läufe

Alle mit einem Arbeiter; Bildschirm Deutsch, 320 px, Phone, ausser wo Sprachen genannt sind.

- `fc4fae67`, eigene Bildschirmfälle: 28 von 29. Der fehlende Fall (neues Ergebnis eintragen und den gespeicherten Nachweis lesen) scheiterte zweimal am eigenen Skript, weil Bestätigung und Messgerät fehlten; ein dritter Lauf fand wegen der Warteschlange nicht statt. Vorhandene Prüffälle: 217 von 217 (`referenzeinbau`, `umbau-refint`, `referenzmodell`, `bewertungsengine`, `messvarianten`, `referenz-klassen`), dazu 3 von 3 aus `mathematik-a` mit dem Filter «A-60|A-67».
- `fc4fae67`, Zufalls- und Standvergleich ohne Server: 2 von 2.
- `bf6c0582`: eigene Bildschirmfälle 43 von 43, davon 8 Sprachfälle erst im zweiten Lauf (Fehler im eigenen Skript). Vorhandene Prüffälle 167 von 167.
- Prüffälle (B1) bis (B3): auf `54125875` 3 von 3 rot, auf `e02a9065` 3 von 3 grün. (B4): rot gegen einen Bau von `d5c196b6`, weil für `54125875` keiner gebaut wurde; dort fehlt der Satz ebenfalls im Code. Grün auf `bf6c0582` und `fc4fae67`.

## Im Nachtrag nicht geprüft

- Neu eintragen und gespeicherten Nachweis lesen, am Bildschirm. Belegt ist nur die gemeinsame Funktion (Zufallsfälle) und das Bearbeiten (vorhandener Prüffall).
- Trainersicht, Kiosk und Testtag am Bildschirm; helles Farbschema.
- Squat Jump und Wingate am Bildschirm in anderen Sprachen als Deutsch (Texte gelesen).
- Speichern über Kiosk und Gruppentest: nur im Code gelesen, dass derselbe Nachweis entsteht.
- Die übrige Basis in `fc4fae67`; gelesen wurden nur die Änderungen im Referenzbereich.
