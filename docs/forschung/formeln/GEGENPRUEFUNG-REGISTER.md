# Gegenprüfung Register, Paket 1

Teil A prüft den Stand `f3a9d2cc` unabhängig, bevor die Korrekturen der Sitzung gelesen wurden.
Teil B hält `6cb48e28` dagegen. Teil C misst drei offene Punkte an den harten Regeln 6 und 7.
Am Produktcode wurde nichts geändert. Diese Prüfung ist keine Abnahme.

## Teil A: Stand f3a9d2cc

### Gelesene Quellen

| Quelle | Gelesen | Was sie trägt |
|---|---|---|
| Léger et al. 1988, [10.1080/02640418808729800](https://doi.org/10.1080/02640418808729800) | Abstract (PubMed) | Gleichung, Start 8,5 km/h, +0,5 km/h je Minute, letzte angesagte Stufe, Alter ab 18 fest, r 0,71 und 0,90 |
| Cooper 1968, JAMA 203(3):201–204 | nur Titeldaten, PubMed führt kein Abstract | Heft und Seiten |
| Bandyopadhyay 2015, PMC4314605 | Volltextseite über Abfragewerkzeug | Cooper-Gleichung als 22,351 · km − 11,288 (gleichwertig) |
| Penry et al. 2011, [10.1519/JSC.0b013e3181cc2423](https://doi.org/10.1519/JSC.0b013e3181cc2423) | Abstract (PubMed) | Cooper unterschätzt tiefe und überschätzt hohe VO2max |
| Sayers et al. 1999, [10.1097/00005768-199904000-00013](https://doi.org/10.1097/00005768-199904000-00013) | Abstract (PubMed) | Gleichung, SEE 355 W, CMJ +2,7 %, 108 Personen im College-Alter, Squat Jump und CMJ mit Reichhöhe gemessen |
| Ceylan et al. 2022, [10.3390/biology11060872](https://doi.org/10.3390/biology11060872) | Volltext (PMC) | SJFT: 15/30/30 s, 10 s Pause, Partner 6 m auseinander, Index |
| Marković et al. 2022, [10.2478/hukin-2022-0069](https://doi.org/10.2478/hukin-2022-0069) | Volltext (PMC) | SWFT: 3 × 30 s, 20 s Pause, Suplex an einer Wurfpuppe, Index |
| Borszcz et al. 2018, [10.1055/s-0044-101546](https://doi.org/10.1055/s-0044-101546) | Abstract (PubMed) | 95 %, Grenzen −40 bis 32 W und −62 bis 60 W |
| Klitzke Borszcz et al. 2020, [10.1055/a-1018-1965](https://doi.org/10.1055/a-1018-1965) | Abstract (PubMed) | Originalprotokoll: 45 min Aufwärmen mit 5-min-Zeitfahren; CV 2,9 % |
| Tramontin et al. 2022, [10.1055/a-1524-2312](https://doi.org/10.1055/a-1524-2312) | Abstract (PubMed) | 20-min-Leistung 256 und 257 W mit, 270 und 270 W ohne 5-min-Zeitfahren |
| Costill et al. 1985, [10.1055/s-2008-1025849](https://doi.org/10.1055/s-2008-1025849) | Abstract (PubMed) | «stroke index» als Prädiktor; das Abstract definiert ihn nicht und nennt keine Spanne |
| Morton et al. 2018, [10.1136/bjsports-2017-097608](https://doi.org/10.1136/bjsports-2017-097608) | Volltext (PMC) | Knickpunkt 1,62 g/kg (1,03 bis 2,20); etwa 2,2 g/kg für maximale Zuwächse durch Krafttraining, gesunde Erwachsene |
| Thomas et al. 2016, [10.1249/MSS.0000000000000852](https://doi.org/10.1249/MSS.0000000000000852); Burke et al. 2011, [10.1080/02640414.2011.585473](https://doi.org/10.1080/02640414.2011.585473) | nur Abstract (PubMed) | die vier Kohlenhydratspannen stehen **nicht** im Abstract |
| Daniels & Gilbert 1979 | nicht gelesen (Buch) | Rechenbeispiel aus PMC10695480: 234,25 m/min gibt 43,8 ml/kg/min |

### Rechenfälle

«Soll» von Hand oder aus der Quelle, «Ist» aus dem gebündelten App-Code.

| Schlüssel | Fall | Soll | Ist |
|---|---|---|---|
| vo2max | Cooper 2400 / 3000 m (Soll über die gleichwertige Kilometerform, gerundete Koeffizienten) | 42,35 / 55,77 | 42,37 / 55,78 |
| vo2max | Cooper 505 m; 6000 m (beides eingebbar) | kein sinnvoller Wert | **0,002; 122,9** |
| vo2max | Shuttle Stufe 10, 18 / 30 / 12 / 8 Jahre | 50,60 / 50,60 / 58,10 / 63,11 | gleich |
| vo2max | Shuttle ohne Alter, 7 Jahre | kein Wert | kein Wert |
| peak_power | 40 cm, 75 kg | 3770,5 | 3770,5 |
| peak_power | 14,9 und 90,5 cm | kein Wert | kein Wert |
| peak_power | 15 cm, 26 kg | kein sinnvoller Wert | **33 W** |
| peak_power | Anlaufsprung 70 cm, 75 kg | kein Wert (Gleichung gilt nicht) | **5591,5 W** |
| peak_power | Reichhöhe 60 cm, Stand / Anlaufschritt | 4984,5 / kein Wert | 4984,5 / **4984,5** |
| sjft | 27 Würfe, 185 + 160 | 12,778 | 12,778 |
| sjft | 0 Würfe | kein Wert | kein Wert |
| swft | Mittel der Nationalmannschaft: 32,4; 185,67 + 166,4 | 10,87 (Quelle: Mittel 10,88) | 10,866 |
| ftp | 270 W / 256 W | 256,5 / 243,2 | gleich |
| bike_threshold_score | 256,5 W, 75 kg | (3,42 − 1,5) / 4,5 = 42,67 | 42,667 |
| swim_technique_score | 2,0 m, 1:20 je 100 m | (2,5 − 0,8) / 2,4 = 70,83 | 70,833 |
| run_vdot | 5 km in 20:00, zurückgerechnet | 49,81; 1200 s | gleich |
| run_vdot | 234,4 m/min, VO2-Teil | 43,84 | 43,84 |
| run_vdot | 5 km Intervalle, 17:30 in Bewegung, 33:20 gesamt | keine durchgehende Leistung | **58,2** |
| run_vdot | 5 km in 5:00 (GPS-Fehler) | kein Wert | **258,1** |
| fuel_carbs | 70 kg, ein Tag mit 60 min | 350–490 g; Protein 112–154 g | gleich |
| fuel_carbs | kein Eintrag; kein Gewicht | kein Wert | kein Wert |

### Funde je Schlüssel

**vo2max_ml_kg_min — rechnerisch richtig, Grenzen offen.** Die Gleichungen stimmen.
A1 (leicht): Knapp über 505 m erscheint «0,0 ml/kg/min», 6000 m geben 123.
A2 (leicht): Der Schlüssel dient auch der gemessenen Spiroergometrie; der Erklärtext nennt den Wert immer «geschätzt».
A3 (leicht): Die Anleitung des Shuttle-Runs nennt Start 8,5 km/h und +0,5 km/h je Minute nicht. Andere Aufnahmen beginnen anders, dann stimmt die Stufe nicht zur Gleichung.
Das Sportmodul vergleicht nur innerhalb desselben Tests; das ist richtig.

**peak_power_w — Mangel.**
A4 (mittel): Die Zahl wird für jeden Test mit Sprunghöhe gebildet, auch für den Sprung mit Anlauf und für die Reichhöhe mit Anlaufschritt. Sayers hat nur Squat Jump und CMJ geprüft. Beim Anlaufsprung steht die Zahl nicht am Ergebnis, die Formel erscheint aber im Leistungsbericht. Bei der Reichhöhe steht sie am Ergebnis.
Die Reichhöhe aus dem Stand ist dagegen durch die Quelle gedeckt.
A5 (leicht): Die Population (College-Alter) fehlt im Text; bei sehr leichten Personen entstehen unsinnige Werte.
A6 (leicht): Die Quellenangabe hat weder Heft noch Seiten; der Kommentar im Code nennt CMJ und Squat Jump widersprüchlich als Grundlage.

**sjft_index — richtig.** Der Ablauf im Test nennt den Abstand von 6 m.
A7 (leicht): Quelle ohne Jahr und Fundstelle.

**swft_index — Eintrag fehlt.**
A8 (mittel): Die Kennzahl wird gerechnet und gezeigt, steht aber nicht im Register.
A9 (mittel): Die Quelle prüft Suplex an einer Wurfpuppe (22, 27 oder 32 kg nach Körpergewicht), die App verlangt einen Partner und lässt die Technik offen. Die Werte sind damit nicht mit der Quelle vergleichbar; das muss dastehen.

**ftp_watt — Rechnung richtig, Text unvollständig.**
A10 (leicht): Der Faktor 0,95 gehört zu einem Protokoll mit 5-min-Zeitfahren vorher; das steht nur im Code. Die App beschreibt ein anderes Aufwärmen (20 min mit drei Antritten). In der Quelle liegt die 20-min-Leistung ohne das Zeitfahren rund 5 % höher. Die ausführliche Anleitung schreibt ein festes Aufwärmen vor; die Kurzfassung sagt nur «gründlich», und in der Liste der gleich zu haltenden Bedingungen fehlt es.
A11 (leicht): «±40 bis ±60 W» ist gerundet; die Quelle nennt −40 bis 32 und −62 bis 60 W.

**grip_score, run_economy_score — werden nie gezeigt.** Kein Bildschirm ruft sie auf. Trotzdem listet das Profil sie als «vorläufig gerechnete Werte».
A12 (leicht): Diese Aussage ist falsch, solange nichts gerechnet wird.

**bike_threshold_score — Verstoss gegen Regel 6.**
A13 (schwer): Die Spanne 1,5–6,0 W/kg ist erfunden, der Wert steht am Ergebnis, in der Vorschau und in der Verlaufsliste.

**swim_technique_score — Verstoss gegen Regel 6.**
A14 (schwer): Die Spanne 0,8–3,2 ist erfunden, der Wert steht am Ergebnis, im Schwimmmodul und als Profilachse.
A15 (mittel): «Wirkungsgrad» und «Zuglänge im Verhältnis zur Geschwindigkeit» sind falsch: Gerechnet wird ein Produkt.

**fuel_carbs_g_per_kg — Rechnung richtig.** Die Protein-Obergrenze 2,2 ist jetzt am Volltext bestätigt.
A16 (mittel): Sie gilt für Muskelzuwachs durch Krafttraining bei Erwachsenen. Die App zeigt sie allen Sportarten und auch Minderjährigen; die Karte hat keine Altersabfrage.
A17 (offen): Die vier Kohlenhydratspannen konnten nicht am Volltext geprüft werden.

**run_vdot — Formel richtig, Auswahl zu offen.**
A18 (mittel): Unmögliche Läufe gehen in den VDOT ein, obwohl die App sie beim Import als auffällig meldet. Die ganze Rennprognose hängt dann daran.
A19 (mittel): Mit Bewegungszeit gilt ein Intervalltraining mit Pausen als durchgehende Leistung. Der Text auf dem Bildschirm sagt das nicht.

**Übersetzungen, alle zehn.**
A20 (mittel, Regel 10): Für keinen der zehn Schlüssel gibt es `formulaText`. Profil und Bericht zeigen in allen acht Sprachen deutschen Text.

## Teil B: Vergleich mit 6cb48e28

Geändert sind Registertexte, acht Sprachdateien, die Bedingung für den Wattwert und ein Prüffall.

### Urteil je Schlüssel

| Schlüssel | Rechnung | Text | Was fehlt |
|---|---|---|---|
| vo2max_ml_kg_min | ja | ja | nichts Hinderndes |
| peak_power_w | **nein** | **nein** | B1, B2, B3 |
| sjft_index | ja | ja | – |
| swft_index | ja | **nein** | B4 |
| ftp_watt | ja | ja | Wunsch W1 |
| grip_score | nicht in Gebrauch | **nein** | B5 |
| run_economy_score | nicht in Gebrauch | **nein** | B5 |
| bike_threshold_score | **nein** | ja | B6 |
| swim_technique_score | **nein** | **nein** | B6, B7 |
| fuel_carbs_g_per_kg | ja | **nein** | B8, B9 |
| run_vdot | **nein** | ja | B10 |

«Ja» heisst rechnerisch oder textlich freigabereif, nicht abgenommen.

### Hindernisse

**B1. Reichhöhe mit Anlaufschritt bekommt weiter Watt.** 60 cm und 75 kg geben mit Anlaufschritt 4984,5 W, gleich viel wie aus dem Stand. Der neue Registertext sagt, die Quelle beschreibe keinen Anlauf. Die Bedingung prüft nur den Test, nicht die Eingabe `takeOff`.

**B2. Alte Wattwerte des Anlaufsprungs.**
- Als Zahl stehen sie nirgends: nicht am Ergebnis, im Verlauf oder in der CSV-Datei. Verglichen oder in Achsen gerechnet werden sie nicht.
- Der Bericht führt aber die Formel auf, sobald ein alter Wert gespeichert ist. Er sagt dann, der Anlaufsprung bekomme keinen Wert, und zeigt auch keinen. Für den Leser ist unklar, worauf sich die Zeile bezieht.
- Klein lösbar: im Bericht nur Kennzahlen zählen, die der jeweilige Test führt.

**B3. `DERIVE_VERSION` ist nicht erhöht.** Derselbe Rohwert ergibt jetzt keine Kennzahl mehr. Die Regel in `metricContract.ts` verlangt dafür eine neue Nummer; beim Abschalten der Sinclair-Punkte geschah das. Ohne sie tragen alte und neue Anlaufsprünge dieselbe Version.

**B4. swft_index: «Eigene Referenzwerte» stimmt nicht.** Die Werte der Quelle sind in der App gesperrt; ein Ergebnis hat keine Einordnung. Es fehlt der entscheidende Satz: Die Quelle wirft eine Puppe (22, 27 oder 32 kg), die App einen Partner, deshalb sind die Werte nicht vergleichbar. Die Formel stimmt mit der Quelle überein.

**B5. grip_score und run_economy_score** stehen im Profil weiter unter den vorläufig gerechneten Werten, obwohl kein Bildschirm sie rechnet.

**B6. bike_threshold_score und swim_technique_score** werden unverändert mit erfundenen Spannen angezeigt. Siehe Teil C.

**B7. swim_technique_score, Achsentext.** Der Registertext ist richtig (Stroke Index, Post et al. 2023, [10.3389/fphys.2023.1221567](https://doi.org/10.3389/fphys.2023.1221567), Volltext gelesen: Geschwindigkeit mal Zuglänge). Der Text der Profilachse sagt weiter «Zuglänge im Verhältnis zur Geschwindigkeit». Post rechnet je Armzyklus; die App fragt das nicht ab.

**B8. fuel_carbs: falsche Aussage in allen acht Sprachen.** «2,2 ist … keine Empfehlung der Autoren» stimmt nicht. Morton et al. schreiben: «it may be prudent to recommend ~2.2 g protein/kg/d for those seeking to maximise resistance training-induced gains in FFM». Richtig wäre: Obergrenze des Vertrauensbereichs; die Autoren nennen sie als vorsichtige Empfehlung für maximalen Zuwachs an fettfreier Masse durch Krafttraining.

**B9. fuel_carbs: Geltung.** Die Proteinspanne stammt von Erwachsenen und erscheint ohne Altersabfrage auch Minderjährigen.

**B10. run_vdot: unmögliche Läufe.** 5 km in 5 min ergeben weiter VDOT 258 und damit eine unsinnige Rennprognose. Die App erkennt solche Läufe beim Import bereits.

### Erledigt gegenüber Teil A

A7, A8, A20 und der Registerteil von A15 sind behoben. Aus A19 steht der Hinweis zur Bewegungszeit jetzt im Register, nicht auf dem Laufbildschirm.

### Wünsche, kein Hindernis

- W1, ftp: Der Text nennt neu den fehlenden 5-min-Abschnitt, aber nicht die mögliche Folge: Ohne ihn lag die 20-min-Leistung bei Tramontin höher (270 statt rund 256 W), die FTP fällt also eher zu hoch aus. Ob das bei KYDONs Aufwärmen gleich gross ist, ist nicht belegt.
- vo2max: Plausibilitätsgrenze nach oben und unten (A1), Unterschied zur Spiroergometrie (A2), Startgeschwindigkeit in der Anleitung (A3).
- peak_power: Population nennen (A5), Quelle mit Heft und Seiten (A6).
- ftp: genaue Grenzen statt «±40 bis ±60 W» (A11).
- Der neue Prüffall lässt `swft_index` bei der Sprachprüfung aus.
- `fightEnduranceScore` nimmt den kleineren von SJFT und SWFT, obwohl das Register beide für nicht austauschbar erklärt. Der Wert wird nicht angezeigt; betrifft einen anderen Registereintrag.

### Übersetzungen

Alle elf Schlüssel haben in acht Sprachen Formel und Einschränkung; die Zahlen stimmen überall mit dem Deutschen überein. Die Falschaussage aus B8 steht in allen acht. Bericht und Profil laufen bei 320 px in keiner Sprache über den Rand.

### Prüfläufe

- `npm run lint`: bestanden. `checkLocale` für en, fr, es, nl, sv, nb, da: bestanden.
- Playwright, Projekt phone, ein Arbeiter, Bau aus 6cb48e28: 555 bestanden, keiner fehlgeschlagen (13 betroffene Dateien, nicht die ganze Sammlung).
- Eigener Bildschirmlauf (wieder gelöscht): 9 bestanden.

## Teil C: die drei offenen Punkte

**1. Punktwerte aus grip, run_economy, bike_threshold und swim entfernen**
- *bike und swim: Mangel, kein Entscheid.* Eine Skala von 0 bis 100 mit den Enden 1,5–6,0 W/kg und 0,8–3,2 ist eine Norm. Sie hat keine Quelle und wird angezeigt; das verstösst gegen Regel 6. Der Vermerk «vorläufig» heilt das nicht, denn die Regel verbietet Platzhalter-Normen ausdrücklich. Beide Werte dürfen nicht mehr angezeigt werden, und swim darf keine Achse speisen.
- Bei bike geht nichts verloren: FTP je kg steht daneben und trägt bereits die Achse.
- *grip und run_economy: kein Verstoss in der Anzeige, aber ein Textmangel (B5).*
- *Echter Entscheid:* ob beim Schwimmen der Stroke Index als Rohwert (m²/s) erscheint, und ob der ungenutzte Code ganz entfällt. Für den Rohwert spricht die veröffentlichte Definition; vorher muss klar sein, ob die Zuglänge je Armzyklus gemessen wird. Gespeicherte Werte sollten wie bei Sinclair erhalten bleiben.

**2. Reichhöhe mit Anlaufschritt**
- *Wattwert: Mangel, kein Entscheid.* Die Formel wird ausserhalb dessen angewandt, was die Quelle beschreibt; die App schliesst den Anlaufsprung aus genau diesem Grund aus. Regel 6 trifft nur sinngemäss, weil es eine Schätzformel und kein Referenzwert ist.
- *Regel 7:* kein Verstoss. Stand und Anlaufschritt werden als verschiedene Varianten geführt und nicht verglichen.
- *Echter Entscheid:* ob die Variante im Katalog bleibt. Dafür spricht, dass sie sauber getrennt ist.

**3. FTP-Aufwärmen**
- *Kein Verstoss gegen Regel 6:* Der Faktor hat eine Quelle, und das Register nennt die Abweichung vom Protokoll.
- *Kein Verstoss gegen Regel 7:* Die Anleitung schreibt ein festes Aufwärmen vor. Wer sich daran hält, vergleicht Gleiches mit Gleichem.
- *Kleine Textlücke:* Die Kurzfassung sagt nur «nach gründlichem Aufwärmen». «Immer gleich aufwärmen» gehört zu den gleich zu haltenden Bedingungen, weil das Aufwärmen in der Quelle rund 5 % ausmacht.
- *Echter Entscheid:* welches Aufwärmen gilt. Für das Originalprotokoll mit 5-min-Zeitfahren spricht, dass der Faktor 0,95 dazu gehört und die Wiederholbarkeit geprüft ist (CV 2,9 %). Dagegen spricht die höhere Belastung. Ein Wechsel braucht eine neue Protokollversion, damit alte und neue Werte getrennt bleiben.

## Nicht geprüft

- Cooper 1968, Allen & Coggan, Daniels & Gilbert sowie die Kohlenhydrattabelle bei Thomas und Burke: nicht im Volltext gelesen. Dazu gehören die «115 Männer der US Air Force», die Zuordnung des 5-min-Abschnitts zu Allen & Coggan (nur sekundär über Klitzke Borszcz) und die «1,2–2,0 g je kg» bei Thomas.
- Drake et al. 2022: Der Preprint gibt die Gleichungen nach eigenem Text wieder, die Webfassung zeigt sie nur als Bild. Die Koeffizienten der Anteilsformel konnte ich dort nicht lesen.
- Übersetzungen sind inhaltlich gelesen, nicht durch Muttersprachler geprüft.

## Teil D: Nachprüfung von 9b6823da

Der Nachtrag hält fest, was seit `6cb48e28` erledigt ist. B6 kam mit `fee3e0d9` nach, siehe unten.

### Stand der Hindernisse

| Nr. | Ergebnis |
|---|---|
| B1 | behoben für neue Messungen; **alter Wert bleibt sichtbar**, siehe D1 |
| B2 | behoben: Mit nur einem alten Anlaufsprung steht keine Wattformel mehr im Bericht |
| B3 | behoben: Fassung 2026.12.4 mit Begründung |
| B4 | behoben, in acht Sprachen richtig |
| B5 | behoben: Griffwert und Laufökonomie stehen nicht mehr im Profil |
| B7 | behoben, in acht Sprachen |
| B8 | behoben, in acht Sprachen richtig |
| B9 | **teilweise**, siehe D2 |
| B10 | behoben ab 10 m/s; **darunter zählen unmögliche Läufe weiter**, siehe D3 |

### Offene Hindernisse

**D1. Alte Reichhöhe mit Anlaufschritt zeigt weiter Watt.** Ein gespeichertes Ergebnis zeigt «Spitzenleistung 5.348,70» neben «Absprung: Mit Anlaufschritt», ohne Hinweis. Der Bericht führt dazu die Wattformel auf. Beim Anlaufsprung ist derselbe alte Wert unsichtbar, hier nicht. Der vorhandene Vermerk für Werte nach alter Formel (`outdatedMetric`) greift nicht, weil er nur Test und Kennzahl kennt und nicht den Absprung.

**D2. Protein unter 18.** Am Bildschirm bei 320 px geprüft:

| Profil | Ernährung | Fuel | Rest |
|---|---|---|---|
| 15 Jahre; morgen 18 | keine Spanne | keine Spanne | Quellenzeile auf «Ernährung» nennt weiter «Protein 1,6–2,2 g/kg»; «Fuel» zeigt «Protein je Mahlzeit (0,3 g/kg)» |
| heute 18; 30 Jahre | Spanne | Spanne | – |
| ohne Geburtsdatum | Spanne und «Die Proteinspanne gilt für Erwachsene» | ebenso | siehe unten |

- Der Rest in der Quellenzeile ist ein Hindernis: Dieselbe Zahl, die oben ausgeblendet ist, steht unten im Text.
- Ohne Geburtsdatum widerspricht die Lösung der eigenen Regel. `minor.ts` verlangt bei Essen und Gewicht ohne Geburtsdatum die vorsichtige Fassung; auf derselben Seite sind Gewichtsband und Kalorienumsatz deshalb ausgeblendet, die Proteinspanne nicht. Entweder folgt sie der Regel, oder die Ausnahme wird begründet.

**D3. Unmögliche Läufe unter 10 m/s.** Kein echter Lauf fällt heraus: Zeiten auf dem Niveau der Weltspitze (3 km in 7:17 bis Marathon in 2:00:35) ergeben VDOT 84 bis 87 und zählen. Aber 5 km in 9:00 (9,3 m/s) ergibt VDOT 126 und halbiert die Prognose: 10 km 18:57 statt 40:00, Marathon 1:26:42 statt 3:04:38. Der Bildschirm warnt dabei nicht. Eine Obergrenze für den VDOT, als Festlegung der App benannt, würde genügen; sie muss über 87 liegen.

### Vergleich mit den Vorwochen

Alle vier Stellen rechnen richtig. Fall «sieben fehlende Trainingstage»:

| Ansicht | vorher | jetzt |
|---|---|---|
| Woche | 1500 gegen 975 | 1500, dazu was für einen Vergleich vollständig sein muss |
| Montagsbrief | 1500 gegen 975 | 1500, «Für einen Vergleich fehlen Angaben im Tagebuch» |
| Wochenbericht des Trainers | 1500 gegen 975 | wie Montagsbrief |
| Cockpit | Ø aus lückenhaften Tagen | «kein Vergleich: in den 28 Tagen fehlen Angaben» |

- Vollständig: überall 1500 gegen 1500. Nur heute offen: 1200 gegen 1500. Gestern fehlt: kein Vergleich.
- Einheit ohne RPE, Ruhetag mit Aktivität oder erfasstem Training: kein Vergleich.
- Trainer: Im Wochenbericht stimmt es für drei Athleten mit verschiedenen Tagebüchern. Woche, Brief und Cockpit des aktiven Athleten stimmen auch in der Trainerrolle. Die Teamübersicht zeigt keinen Lastvergleich.
- Fassung für den Verband enthält keine Last.
- Alle acht Sprachen zeigen den passenden Satz; bei 320 px läuft nichts über den Rand.

Klein: Wer nach früheren Einheiten 28 vollständige Ruhetage hat, liest im Cockpit «es fehlen Angaben», obwohl keine fehlen (Mittel 0).

### Weiteres aus dem Diff

- Der erste Kommentar über `NOT_COMPUTED` gehört zu `provisionalFormulas` und steht jetzt an der falschen Stelle (Kleinigkeit).
- Die Rekorde auf dem Laufbildschirm nutzen `isImplausible` nicht: 5 km in 5:00 gilt dort als Bestzeit. Betrifft kein Registereintrag dieses Pakets.
- Die beiden Zusammenführungen mit `cloud/integration` ändern an den geprüften Rechenwegen nichts; von Hand aufgelöst wurde nur `docs/offen.md`. Den übrigen Inhalt der Zusammenführungen habe ich nicht geprüft.

### Urteil je Schlüssel

| Schlüssel | Rechnung | Text |
|---|---|---|
| vo2max_ml_kg_min, sjft_index, swft_index, ftp_watt | ja | ja |
| grip_score, run_economy_score | nicht in Gebrauch | ja |
| peak_power_w | ja für neue Messungen | **nein** (D1) |
| fuel_carbs_g_per_kg | ja | **nein** (D2) |
| run_vdot | **nein** (D3) | ja |
| bike_threshold_score, swim_technique_score | ausgeblendet; **nein** wegen D4 | **nein** (D5) |

### B6 in fee3e0d9: Punktwerte Rad und Schwimmen ausgeblendet

Geprüft mit einem alten Bestand bei 320 px: 37 Seiten je für Schwimmen, Triathlon und Laufen, 12 Seiten in der Trainerrolle, dazu der CSV-Export.

| Frage | Ergebnis |
|---|---|
| Zahl noch sichtbar? | nein, auf keiner Seite; auch nicht im CSV |
| Name noch sichtbar? | ja, am Ergebnis: «Technikwert Schwimmen: Keine zuverlässige Bewertung möglich», ebenso «Schwellenwert Rad». Der Schwimmwert bleibt ausserdem Name einer Achse |
| Schwimmachse mit 0 oder Ersatz? | nein, sie bleibt leer |
| Radachse | rechnet wie bisher mit Watt je kg, nicht mit dem Punktwert |
| Rohwerte (FTP, Zuglänge, Tempo) | vollständig; Werte, Kennzahlen und Ergebnis im Bestand nach dem Durchgang gleich |
| Alter Bestand | öffnet ohne Fehler |
| Rücknahme | derselbe Bestand zeigt im Bau davor wieder 66,14 und 35,28 |
| Fragen an KYDON | alle sieben Fragen geöffnet, keine nennt die Werte |

**D4. Alter Punktwert überlebt die Korrektur.** Wer an einem Schwimmtest die Zuglänge löscht und speichert, behält den alten Punktwert (59,259) im Bestand. `carryRetiredMetrics` vergleicht nur Last, Wiederholungen, Gewicht und Geschlecht. Folge heute: der Hinweis «Keine zuverlässige Bewertung» ohne Grundlage und eine falsche Zahl im Datenexport. Folge bei einer Rücknahme: Die falsche Zahl wird wieder angezeigt. Die zwei Punktwerte werden weiter gerechnet und müssen gar nicht mitgenommen werden.

**D5. Die gemessene Schwimmachse heisst «nicht gemessen».** Trainervergleich: «Technikwert Schwimmen: nicht gemessen». Gruppenbericht: «0 von 2 – Für diese Achse liegt in der Gruppe keine Messung vor». Beide Athleten hatten je zwei Messungen. Der Vergleich zeigte vor der Änderung einen Wert. Auch die Analyse führt die Achse unter «Noch nicht gemessen», das war schon vorher so. Kein weiterer Test kann die Achse füllen. Für die Laufökonomie gibt es dafür schon den Satz «Dafür hat KYDON noch keinen Messwert».

**Griffwert und Laufökonomie.** Kein Test speichert sie, und in der Geschichte des Codes habe ich keine Stelle gefunden, die sie je gespeichert hat. Es gibt also keine Zahl auf einem Bildschirm. Zwei Einschränkungen:
- «Laufökonomie (Näherung)» steht als leere Achse auf Übersicht, Leistungsprofil, Analyse und Einseiter.
- Legt man die Schlüssel künstlich in einen Bestand, führt der Bericht beide Formeln auf. `usedFormulas` prüft `NOT_COMPUTED` nicht.

## Teil E: Paket 2 vorab, Stand fee3e0d9

Schlüssel: `run_race_riegel`, `run_form_banister`, `run_load`, `run_threshold_hr`, `run_pace_same_hr`, `run_intensity_rules`, `fuel_load_level`, `intra_carbs_g_per_h`, `sweat_rate_l_per_h`, `hrv_rmssd_ms`.

### Quellen

V = Volltext gelesen, A = nur Abstract, Z = über eine andere gelesene Arbeit. Angaben zu PubMed-Arbeiten stammen aus PubMed bzw. PubMed Central.

| Schlüssel | Gelesen | Ergebnis |
|---|---|---|
| run_race_riegel | Drake 2022 (Tabelle 1 und Formel gelesen, [DOI](https://doi.org/10.1101/2022.08.31.506028)); Vickers & Vertosick 2016 (V, [DOI](https://doi.org/10.1186/s13102-016-0052-y)); Riegel 1981 (Z) | Exponenten stimmen auf alle Stellen |
| run_form_banister | Hellard 2006 (A, [DOI](https://doi.org/10.1080/02640410500244697)); Banister 1975 nicht gelesen | Aussage über weite Vertrauensbereiche stimmt: 38 (17–59) und 19 (6–32) Tage |
| intra_carbs_g_per_h | Jeukendrup 2014 (V, Abbildung 1 nicht sichtbar, [DOI](https://doi.org/10.1007/s40279-014-0148-z)); Vitale & Getzin 2019 (Auszüge aus dem Volltext, PMC6628334); Thomas 2016 (A, Z) | Spannen vereinbar |
| fuel_load_level | Vitale & Getzin 2019 (Auszüge); Thomas 2016 (A, Z) | 1 h moderat, 1–3 h, 4–5 h stimmen; Minutengrenzen richtig als eigene Festlegung geführt |
| sweat_rate_l_per_h | Sawka 2007 (A, [DOI](https://doi.org/10.1249/mss.0b013e31802ca597)); Baker 2017 (Auszüge aus dem Volltext, PMC5371639) | Formel stimmt bis auf den Urin |
| hrv_rmssd_ms | Shaffer & Ginsberg 2017 (Auszüge aus dem Volltext, PMC5624990); Esco & Flatt 2014 (A, PMC4126289); Plews 2013 (A, [DOI](https://doi.org/10.1007/s40279-013-0071-8)); Task Force 1996 nicht gelesen | Formel stimmt; 60 s nur für die logarithmierte Fassung bei Collegesportlern geprüft |
| übrige | keine Quelle im Register | richtig als vorläufig geführt |

Drake 2022 gibt auch die VDOT-Gleichungen mit allen Beiwerten wieder. Damit ist die Formel von `run_vdot` (Paket 1) an einer gelesenen Quelle bestätigt.

### Referenzrechnung

| Fall | App | Von Hand |
|---|---|---|
| 10 km 40:00 auf Marathon, Mann 39 / Mann 40 / Frau 45 / ohne Angabe | 3:08:39 / 3:02:18 / 3:10:09 / 3:04:00 | gleich |
| Last 1 h, Puls 160 und 150, Schwelle 160, Ruhe 50 | 100 und 82,64 | gleich |
| Last 1 h Lauf ohne Puls | 56,25, als geschätzt markiert | gleich |
| Schwelle: 12 km mit 171, 15 km mit 171 | 168 und 171 | gleich |
| Schweissrate 70 auf 69 kg, 500 ml, 1 h | 1,5 l/h; ohne Trinkmenge kein Wert | gleich |
| RMSSD 800, 810, 790, 805 | 15,55 | gleich |
| Kohlenhydrate 44 / 45 / 75 / 150 / 151 min | keine / klein / 30–60 / 30–60 / 30–90 | wie Register |

### Hindernisse

«bekannt» heisst: Ein Prüffall des Projekts führt den Mangel schon als erwarteten Fehler.

**E1. Marathonprognose zu schnell (`run_race_riegel`).** Vickers & Vertosick (2016) prüften die Formel an Freizeitläufern: bis zum Halbmarathon brauchbar, beim Marathon für etwa die Hälfte mindestens 10 Minuten zu schnell. Die App zeigt aus einem 10-km-Lauf eine Marathonspanne von 4 Minuten (3:04:38–3:08:39) und ordnet ein Ziel von 3:06 als realistisch ein. Weder Register noch Bildschirm sagen das.

**E2. Spanne aus zwei verschiedenen Läufen (`run_race_riegel`, bekannt: C-25).** Der Bildschirm sagt «aus deinem stärksten Lauf». Das Riegel-Ende stammt aber aus dem längsten Rennen der zwölf Monate.

**E3. «Heute» ist der Tag der letzten Einheit (`run_form_banister`, `run_vdot`).** Ein Lauf vom 3. Dezember heisst am 23. Dezember «10 Tage alt», weil die letzte Einheit am 13. war. Nach 30 Tagen Pause steht die Form auf 0, «balanced»; bis heute gerechnet wären es +33, «very_fresh». Der Bildschirm nennt den Stichtag nicht.

**E4. Form ab dem ersten Lauf (`run_form_banister`).** Eine einzige Einheit ergibt Fitness 70,9, Ermüdung 70,9, Form 0, «balanced». Der Startwert ist die Last selbst, eine Mindestdauer gibt es nicht.

**E5. Schwellenpuls ohne Verfallsdatum (`run_threshold_hr`).** Ein fast fünf Jahre alter Lauf bestimmt Zonen und Last, wenn er der stärkste war. Der VDOT gilt nur 150 Tage. Das Register nennt keine Frist, der Bildschirm nur das Datum.

**E6. Zonen über 365 Tage, Text sagt 12 Wochen (`run_intensity_rules`, bekannt: C-32).** In acht Sprachen. Ein Lauf vor 300 Tagen zählt mit.

**E7. Pausen werden nicht ausgenommen (`run_pace_same_hr`).** Der Bildschirm sagt in acht Sprachen, Läufe mit Pausen seien ausgenommen. Zwölf Läufe mit je einer Stunde Pause blieben alle im Vergleich. Ausgenommen werden dagegen kurze und lange Läufe, Rennen und Läufe ohne Puls, was der Text nicht sagt.

**E8. Check-in am Morgen senkt die Tagesspanne (`fuel_load_level`).** Sechs Tage mit je 100 Minuten: Stufe hoch, 420–700 g. Mit einem Check-in von heute ohne Einheit: Stufe moderat, 350–490 g. Der laufende Tag zählt als Ruhetag. Bei den Lastvergleichen ist das schon anders gelöst.

**E9. Ein falscher erster Schlag verwirft die ganze HRV-Messung (`hrv_rmssd_ms`, bekannt: C-14).** Erster Abstand 400 oder 1500 ms, danach 110 saubere Schläge: 99,1 % verworfen, Meldung «Zu wenig verwertbare Schläge». Es entsteht kein falscher Wert, aber eine falsche Begründung.

### Kleineres

- `sweat_rate_l_per_h`: Baker zieht den Urin ab; ohne Abzug lag die Schweissmenge dort 16 bis 37 % zu hoch. Die App nennt die Lücke, aber nicht die Richtung. Als Quelle der Formel passt Baker besser als Sawka. Unter etwa 30 Minuten entscheidet die Auflösung der Waage: 0,1 kg in 10 Minuten ergibt 0,6 l/h.
- `intra_carbs_g_per_h`: Die Spanne gilt in der App auch für Krafteinheiten; 90 Minuten mit 20 g gelten als «unter der Spanne». Jeukendrup leitet sie vor allem aus Lauf- und Radstudien ab und will sie bei geringer Intensität senken. Beides fehlt im Register.
- `run_race_riegel`: Am 40. Geburtstag wird die Marathonprognose eines Mannes um gut 6 Minuten schneller. Folge der Gruppen, sollte dabeistehen.
- `run_load`: Eine Einheit ohne jede Zeitangabe zählt als Last 0 und gilt nicht als geschätzt, sobald ein Puls vorliegt.
- Zu den zehn Schlüsseln fehlen übersetzte Registertexte.

### Urteil je Schlüssel

| Schlüssel | Rechnung | Text |
|---|---|---|
| run_race_riegel | ja | **nein** (E1, E2) |
| run_form_banister | **nein** (E3, E4) | **nein** (E3) |
| run_load | ja | ja |
| run_threshold_hr | **nein** (E5) | **nein** (E5) |
| run_pace_same_hr | ja | **nein** (E7) |
| run_intensity_rules | **nein** (E6) | **nein** (E6) |
| fuel_load_level | **nein** (E8) | ja |
| intra_carbs_g_per_h | ja | ja, mit Ergänzung |
| sweat_rate_l_per_h | ja | ja, mit Ergänzung |
| hrv_rmssd_ms | **nein** (E9) | ja |

### Läufe und Nichtgeprüftes

- Auf `fee3e0d9`: Typprüfung ohne Fehler; 20 Prüfdateien, 625 Fälle wie erwartet, darunter 15 als bekannter Mangel geführte. Auf `9b6823da`: Sprachprüfung für sieben Sprachen ohne Fehler (die Sprachdateien sind seither unverändert).
- Paket 2 habe ich in der Rechnung und auf dem Laufbildschirm (Deutsch) geprüft. Nicht am Bildschirm: die Hinweise E4, E5, E7 bis E9, die HRV-Messung mit echtem Gurt und die übrigen sieben Sprachen ausser den genannten Sätzen.

## Teil F: Nachprüfung D1–D5, Stand 583fe693

Eigene Rechenfälle, eigener Bau, Bildschirm bei 320 px mit erfundenen Daten. Paket 2 (E1–E9) folgt in Teil G.

### Stand der Hindernisse

| Punkt | Stand | Beleg |
|---|---|---|
| D1 alter Wattwert beim Anlaufschritt | behoben | Altbestand 5348,7 W: Ergebnis, Verlauf, Analyse, Bericht, CSV, Sportmodul und Trainerseiten zeigen ihn nicht mehr. Ein Sprung aus dem Stand zeigt seine Watt und die Formel im Bericht weiter. |
| D2 Proteinspanne ohne belegtes Alter | behoben | siehe unten |
| D3 unmögliche Läufe im VDOT | in der Rechnung behoben | siehe unten; auf dem Laufbildschirm fehlt ein Hinweis (F2) |
| D4 alter Punktwert nach Korrektur | behoben | siehe unten |
| D5 «nicht gemessen» trotz Messung | **teilweise** | Trainervergleich und Gruppenbericht geändert, aber zu weit (F1); Analyse unverändert falsch (F3) |

**D2.** Mit 70 kg und Marathon:

| Alter | Ernährung | Fuel |
|---|---|---|
| 17 Jahre; 18 erst morgen | keine Proteinspanne, Quellenzeile ohne Protein | keine Spanne, keine Portion |
| 18 Jahre seit heute | 112–154 g, Quelle Morton | 1,6–2,2 g/kg und 0,3 g/kg je Mahlzeit |
| ohne Geburtsdatum | keine Spanne, Satz «Die Proteinspanne gilt für Erwachsene; dafür fehlt das Geburtsdatum.» | derselbe Satz, keine Portion |

Die Spanne verschwindet also nicht kommentarlos; der Satz steht in allen acht Sprachen. Bericht und die sieben Fragen an KYDON nennen in keinem Fall eine Proteinspanne, auch nicht mit 18. Unter 18 steht kein eigener Satz zum Protein. Ein unlesbares Geburtsdatum blendet die Spanne aus, ohne dass der Satz erscheint.

**D3.** `VDOT_MAX = 90` ist im Code und im Register in acht Sprachen als eigene Grenze bezeichnet. 5 km in 12:01 ergeben 89,98 und zählen; 12:00 ergeben 90,13 und zählen nicht. Die nachgerechneten Weltbestzeiten (Zeiten aus dem Gedächtnis, nicht nachgeschlagen) liegen bei 84,3 bis 87,0. Mit einem 5-km-Lauf in 9:00 bleibt der VDOT bei 51,9 und die Marathonprognose bei 3:04. Schwellenpuls und Rennauswahl übergehen den Lauf ebenfalls.

**D4.** Am Bildschirm über «Korrigieren»:

| Änderung | Punktwert |
|---|---|
| Zuglänge 2,0 → 1,5 m | 59,3 → 36,1 |
| Zuglänge gelöscht | entfällt |
| Zuglänge wieder 2,2 m | 68,5 |
| 20-Minuten-Leistung 260 → 300 W | 35,3 → 45,8 |
| Körpergewicht 80 → 70 kg, wieder 260 W | 45,1; 3,529 W/kg |

Ohne Körpergewicht entfallen W/kg und Punktwert (nur gerechnet). Die Punkte bleiben auf dem Ergebnis ausgeblendet. Alte Sinclair-Punkte werden weiter mitgenommen, wie vorgesehen. Das Löschen eines ganzen Ergebnisses wurde nicht geprüft.

### Offen

**F1. Nicht gemessene Schwimmachse heisst «Keine zuverlässige Bewertung» (`swim_technique_score`), Hindernis.** Die Abfrage `isUnratedAxis` fragt nur nach der Achse, nicht nach der Messung. Ein Athlet ganz ohne Schwimmtest bekommt im Trainervergleich denselben Text wie einer mit Test. Im Gruppenbericht steht statt der Deckung ein Strich, obwohl zwei von drei gemessen hatten. In allen acht Sprachen gleich. Andere ungemessene Achsen (Ausdauer, Schnellkraft) heissen weiter «nicht gemessen». Die Heatmap unterscheidet beides richtig («ohne Referenz» und «—»). Kleinste Lösung: den neuen Text nur zeigen, wenn eine Messung vorliegt, und die Deckung weiter zählen.

**F2. Verworfener Lauf ohne Hinweis und als Rekord (`run_vdot`), kein Hindernis für die Rechnung.** Der Nutzer erfährt auf dem Laufbildschirm nicht, dass der Lauf als Messfehler gilt. Ist es sein einziger Lauf, fehlen VDOT und Prognose ohne Grund. Gleichzeitig steht er unter «Rekorde» mit 5 km in 9:00. Der vorhandene Hinweis auf unplausible Läufe greift erst über 10 m/s. Vorschlag: denselben Hinweis auch hier zeigen und den Lauf bei den Rekorden auslassen.

**F3. Analyse nennt gemessene Achsen «noch nicht gemessen» (`swim_technique_score`), Hindernis.** Auf derselben Seite `/analyse` steht «Gemessen, aber ohne Referenz: 2» und darunter «Noch nicht gemessen — die grösste Unbekannte, kein Befund: Ausdauer, Technikwert Schwimmen, Schnellkraft». Ausdauer und Technikwert waren gemessen. In allen acht Sprachen. Das ist derselbe Fehler wie D5, nur an anderer Stelle, und trifft jede Achse ohne Referenz. Er bestand schon vor diesem Stand.

### Neues im Diff seit fee3e0d9

Das Sportmodul zeigt den Testnamen statt der Kennung und «%» hinter Prozentwerten; der Prüffall besteht. Die Differenz zur vorigen Messung daneben trägt laut Code weiter keine Einheit. Sonst nichts Neues ausserhalb von D1–D5.

### Läufe

Typprüfung und Sprachprüfung (sieben Sprachen) ohne Fehler. 21 Prüfdateien, 630 Fälle wie erwartet, darunter die als bekannter Mangel geführten. Das Urteil je Schlüssel steht in Teil G.

## Teil G: Abschluss Paket 1 und 2, Stand 45e5f6ee

Eigener Bau, eigene Rechenfälle, Bildschirm bei 320 px mit erfundenen Daten. Der Diff seit 583fe693 berührt D1 bis D5 nicht; Teil F gilt weiter.

**Ergebnis: Der Zweig ist als Ganzes noch nicht freigabereif.** Offen sind F1, F3 und G1 bis G4.

### Stand E1–E9

| Punkt | Stand | Beleg |
|---|---|---|
| E1 Marathon zu schnell | behoben | Hinweis mit Vickers & Vertosick unter der Prognose, in acht Sprachen gesehen |
| E2 zwei verschiedene Läufe | behoben | derselbe Hinweis nennt beide Quellen der Spanne |
| E3 Heute | **teilweise** | Alter des Laufs, VDOT-Frist und Formkurve stimmen; andere Karten zählen weiter ab der letzten Einheit (G2) |
| E4 Form ab dem ersten Lauf | behoben, Frist nicht offengelegt (G4) | 27 Tage Verlauf: keine Form; 28 Tage: Form −7,0. Bei einem einzigen Lauf fehlt die Karte ohne Erklärung. |
| E5 alter Schwellenpuls | behoben | Lauf von vor fünf Jahren: Schwellenpuls «nicht ableitbar». 364 Tage zählen, 365 nicht. |
| E6 Zonen | in der Rechnung behoben | 83 Tage zählen, 84 nicht; gezählt ab der letzten Einheit (G2) |
| E7 Pausen | behoben | Text nennt die echten Ausschlüsse und sagt, dass Pausen nicht erkannt werden |
| E8 Check-in am Morgen | behoben | Bildschirm: 420–700 g ohne und mit Check-in |
| E9 falscher erster Schlag | **teilweise** | 400 oder 1500 ms am Anfang: jetzt 40 ms statt verworfen; neuer Fehler in G1 |

**E3 mit 30 Tagen Pause.** Der VDOT-Lauf heisst «30 Tage alt». Zahl und Kurve der Form widersprechen sich nicht: beide enden am 23. November bei 0, der Stand steht darunter, in acht Sprachen gesehen. Die Karte zeigt «Ausgewogen» weiter gross und den Stand nur im Kleingedruckten; das ist kein Hindernis.

**Gegenprobe der Prüffälle.** Gegen die vier Rechendateien von 583fe693 sind E3, E4, E5, E8 und E9 alle rot, auf 45e5f6ee grün.

**Alte HRV-Werte.** Sie bleiben unverändert: keine Migration, sechs Altwerte vor und nach dem Laden gleich. Gekennzeichnet sind sie nicht; ein Eintrag speichert keine Rechenfassung, und die Bandbreite nimmt alte und neue zusammen. Die Zahlen sind vergleichbar: In 69 985 zufälligen Messreihen, die beide Fassungen annahmen, wichen 148 ab, in den vier ausgegebenen Beispielen um höchstens gut 1 %. Kein Hindernis.

**Die drei Fristen.** Keine ist belegt, alle sind Festlegungen der App.

| Frist | Als eigene Setzung gekennzeichnet? |
|---|---|
| 365 Tage, Schwellenpuls | ja, im Register und im Profil |
| 84 Tage, Zonen | nein; der Bildschirm sagt «12 Wochen», das Register nennt keine Frist |
| 28 Tage, Form | nein; nur im Code-Kommentar |

### Hindernisse

**G1. Rückschritt bei zwei Fehlschlägen nach einem richtigen ersten Schlag (`hrv_rmssd_ms`).** Neu gilt der erste Schlag als falsch, wenn die zwei folgenden einander bestätigen. Sind gerade diese zwei falsch, werden sie zum Bezug und die ganze Messung fällt weg. Beispiel: 1000, 500, 500 ms, danach 110 saubere Schläge; das ist das Muster eines doppelt gezählten Schlags. Die alte Fassung ergab 40 ms bei 1,8 % verworfen, die neue verwirft 98,2 % und meldet «zu kurz». Ebenso bei 1000, 1500, 1480. Zwei falsche Schläge ganz am Anfang (1500, 1480) verwerfen weiterhin alles. Vorschlag: den ersten Bezug aus dem Median der ersten Schläge bilden, etwa der ersten fünf.

**G2. «Diese Woche» und «letzte 12 Wochen» zählen ab der letzten Einheit (`run_intensity_rules`; E3 nicht zu Ende geführt).** Nach 200 Tagen Pause zeigt der Laufbildschirm am 23. Dezember «Diese Woche 86 %», «Letzte 6 Wochen 6/6», «Letzte 7 Tage gegen die 4 Wochen davor: 1,14» und «Verteilung der letzten 12 Wochen» aus Läufen bis zum 6. Juni. Einen Stand nennt nur die Formkarte. Kleinste Lösung: ab dem echten Heute zählen oder den Stand auch dort nennen.

**G3. Registertexte erscheinen deutsch in fremdsprachiger Oberfläche (Regel 10).** Betroffen sind `run_load`, `run_threshold_hr`, `run_pace_same_hr`, `run_intensity_rules` und `fuel_load_level`. Das Profil listet sie unter den vorläufigen Formeln auf; auf Französisch stehen Formel und Notiz auf Deutsch. Der neue Satz zu den 365 Tagen gehört dazu. Bestand schon vor diesem Stand.

**G4. Frist von 28 Tagen nirgends genannt (`run_form_banister`).** Weder Register noch Bildschirm sagen, dass es die Form erst ab 28 Tagen gibt. Ein Satz im Register und ein Hinweis anstelle der fehlenden Karte genügen. Für die 84 Tage fehlt derselbe Satz im Register.

### «Kleineres» aus Teil E

| Punkt | Einstufung |
|---|---|
| `sweat_rate_l_per_h`: Richtung des Urinfehlers, Baker als Quelle, Auflösung der Waage | kein Hindernis, Ergänzung empfohlen |
| `intra_carbs_g_per_h`: Spanne auch für Krafteinheiten | kein Hindernis, Einschränkung im Register empfohlen |
| `run_race_riegel`: Sprung am 40. Geburtstag | kein Hindernis |
| `run_load`: Einheit ohne Zeit zählt als Last 0 und nicht als geschätzt | kein Hindernis |
| fehlende übersetzte Registertexte | **Hindernis** für die fünf im Profil gezeigten Schlüssel (G3); für die übrigen fünf keines, solange sie nirgends erscheinen |

Neu und kein Hindernis: Eine kurze Einheit am Morgen senkt die Tagesspanne weiterhin. Sechs Tage mit 100 Minuten und heute 20 Minuten ergeben 350–490 g statt 420–700 g. Auf Dänisch, Norwegisch und Schwedisch sagt der Hinweis zu Riegel «längster Lauf», gemeint ist das längste Rennen.

### Urteil je Schlüssel

| Paket 1 | Rechnung | Text |
|---|---|---|
| vo2max_ml_kg_min | ja | ja |
| peak_power_w | ja | ja |
| sjft_index | ja | ja |
| swft_index | ja | ja |
| grip_score | nicht in Gebrauch | ja |
| ftp_watt | ja | ja |
| bike_threshold_score | ja (ausgeblendet) | ja |
| run_vdot | ja | ja; Hinweis F2 empfohlen |
| run_economy_score | nicht in Gebrauch | ja |
| swim_technique_score | ja (ausgeblendet) | **nein** (F1, F3) |
| fuel_carbs_g_per_kg | ja | ja |

| Paket 2 | Rechnung | Text |
|---|---|---|
| run_race_riegel | ja | ja |
| run_form_banister | ja | **nein** (G4) |
| run_load | ja | **nein** (G3) |
| run_threshold_hr | ja | **nein** (G3) |
| run_pace_same_hr | ja | **nein** (G3) |
| run_intensity_rules | **nein** (G2) | **nein** (G2, G3, G4) |
| fuel_load_level | ja | **nein** (G3) |
| intra_carbs_g_per_h | ja | ja, mit Ergänzung |
| sweat_rate_l_per_h | ja | ja, mit Ergänzung |
| hrv_rmssd_ms | **nein** (G1) | ja |

Unveränderte Schlüssel wurden nicht neu an der Quelle geprüft; ihr Urteil stammt aus den früheren Teilen.

### Läufe und Nichtgeprüftes

- 27 Prüfdateien, 670 Fälle wie erwartet, darunter die als bekannter Mangel geführten. `npm run security` ohne Fehler (vier mittlere Meldungen von npm audit), Sprachprüfung für sieben Sprachen ohne Fehler.
- Nicht geprüft: eine HRV-Messung mit echtem Gurt, das Löschen eines ganzen Ergebnisses und die Texte durch Muttersprachler. Wie oft G1 bei echten Messungen vorkommt, ist unbekannt.

## Teil H: Nachprüfung F1–F3 und G1–G4, Stand 461f18dc

Eigener Bau, eigene Rechenfälle, Bildschirm bei 320 px mit erfundenen Daten.

**Ergebnis: Der Zweig ist noch nicht freigabereif.** Zwei Hindernisse sind offen: H1 und H2. Paket 3 wurde deshalb nicht begonnen.

### Stand der Hindernisse

| Punkt | Stand | Beleg |
|---|---|---|
| F1 Schwimmachse im Trainervergleich | behoben für den Technikwert; dieselbe Falschaussage bei anderen Achsen (H1) | siehe Tabelle unten |
| F2 verworfener Lauf | behoben | Hinweis in acht Sprachen; 5 km in 9:00 kein Rekord mehr |
| F3 Analyse | behoben | «Noch nicht gemessen: Schnellkraft», «Gemessen, aber ohne Referenz: Ausdauer, Technikwert Schwimmen», in acht Sprachen |
| G1 HRV-Anfang | behoben | siehe unten |
| G2 Bezug auf heute | **teilweise** | Wochen, Zonen, Gewohnheit und Rekorde zählen ab heute; Belastungsverhältnis und Jahresbild nicht (H2) |
| G3 Registertexte | behoben | siehe unten |
| G4 Fristen | behoben | 28 Tage im Register und statt der leeren Formkarte, 12 Wochen im Register und auf dem Bildschirm, je als eigene Grenze |

**F1 am Bildschirm, drei Schwimmer:**

| Gemessen | Vergleich, Athlet 1 / Athlet 2 | Gruppenbericht |
|---|---|---|
| 0 | nicht gemessen / nicht gemessen | 0 von 3, keine Messung |
| 1 | keine zuverlässige Bewertung / nicht gemessen | 1 von 3, keine zuverlässige Bewertung |
| 2 | bei beiden keine zuverlässige Bewertung | 2 von 3, keine zuverlässige Bewertung |

Der Fall «1» wurde in acht Sprachen gesehen, die anderen auf Deutsch.

**G1.** Falsche Schläge in jeder Stellung unter den ersten fünf, danach 105 saubere. Vier Muster: 500, 1500, 1950 ms, gemischt. Angenommene Messungen:

| Falsche Schläge | Fälle je Muster | 1.0.0 | 1.0.1 | 1.0.2 |
|---|---|---|---|---|
| 1 | 5 | 4 | 5 | 5 |
| 2 | 10 | 6 | 7–8 | 10 |
| 3, gleichartig | 10 | 4 | 3 | 0 |
| 3, gemischt | 10 | 4 | 5 | 10 |

- Drei gleichartige Fehler unter den ersten fünf bilden selbst den Median; dann fällt die Messung weg. Es entsteht kein falscher Wert. Kein Hindernis.
- Zufallsreihen mit Atemschwankung, je 100 000. Ohne Startfehler nahm nur 1.0.0 18 Reihen an, nur 1.0.2 7. Bei 20 % Startfehlern waren es 363 gegen 13 354. Gegen 1.0.1 ist das Verhältnis 291 zu 4 768.
- Wo beide annahmen, wichen ohne Startfehler 53 von rund 84 400 Werten ab, höchstens um 3,2 %.
- Echte Atemschwankung von ±10 und ±15 % bei 45 bis 50 Schlägen je Minute wird in allen Fassungen ohne Artefakt angenommen. Ab ±20 % verwerfen alle drei Fassungen jede Messung. Das liegt an der 20-%-Regel (`hrv_artifact_rule`), nicht an dieser Änderung, und gehört in deren Prüfung.
- Sehr kurze Reihen (0 bis 4 Schläge) laufen ohne Fehler. Der Median als erster Bezug steht nicht im Registertext.

**G2, Grenzen.** Wochenwechsel, Jahreswechsel und beide Zeitumstellungen stimmen, geprüft für Zürich und New York: Montag beginnt eine neue Woche mit 0 km, keine Woche fehlt oder steht doppelt.

**G3.** Alle 52 Einträge haben Texte in allen Sprachen. Formel, Notiz und Quelle auf Deutsch gleichen dem Register Zeichen für Zeichen. Zahlen stimmen in allen sieben Übersetzungen maschinell überein. Die 31 neuen Einträge habe ich in allen sieben Sprachen auf Sinn und Einheiten gelesen und keinen Fehler gefunden. Unschön: Dänisch und Norwegisch benutzen «løb/løp» und Schwedisch «lopp» für Lauf und Rennen; bei Riegel ist das Rennen gemeint. Kein Hindernis.

### Hindernisse

**H1. Gemessene Achsen heissen in der Trainersicht weiter «nicht gemessen» (kein einzelner Schlüssel; Rest von F1 und F3).** Der neue Text greift nur bei abgeschalteten Punktwerten. Eine Achse mit einer einzigen Messung hat noch keinen Vergleichswert und gilt deshalb als ungemessen. Beispiel: zwei Schwimmer mit je einem Stufentest. Der Vergleich sagt «Ausdauer: nicht gemessen» bei beiden; darunter stehen auf derselben Seite ihre Zeiten 1:30 mit Datum. Der Gruppenbericht sagt dazu «Ausdauer 0 von 3, keine Messung». In acht Sprachen gleich. `measured` ist schon berechnet. Kleinste Lösung: «nicht gemessen» nur, wenn `measured` falsch ist, sonst ein Text wie «ohne Vergleichswert»; ebenso im Gruppenbericht.

**H2. Belastungsverhältnis und Jahresbild zählen weiter ab der letzten Einheit (Rest von G2; betrifft `acute_chronic_ratio`, nicht Paket 1 oder 2).**

| Tage seit dem letzten Lauf (vorher täglich) | Anzeige «Letzte 7 Tage gegen die 4 Wochen davor» | Ab heute gerechnet |
|---|---|---|
| 5 | 0,99 | rund 0,3 |
| 6 | 0,99 | rund 0,14 |
| 7 und mehr | Karte fehlt ohne Erklärung | 0 |

In einer normalen Ruhewoche steht also sechs Tage lang der alte Wert als «letzte 7 Tage», danach verschwindet er kommentarlos. Dasselbe gilt für die Zunahme, die dann «–» zeigt, und für die Monotonie. Die Grenze von sieben Tagen steht weder im Register noch auf dem Bildschirm. Kleinste Lösung: Lasten bis heute mit null auffüllen und so rechnen; dann braucht es die Grenze nicht. Sonst den Stand auf die Karte schreiben und die Grenze nennen.

Das Jahresbild zeichnet 52 Wochen bis zur letzten Einheit, die Summe darüber zählt 365 Tage bis heute. Nach 200 Tagen Pause steht «550 km» über einem Bild, das ältere Läufe mitzeichnet (aus dem Code gelesen, Summe am Bildschirm).

### Kein Hindernis

- «Zählt nicht für VDOT, Prognose und Rekorde»: Unter «Rekorde» zählt der verworfene Lauf bei «Stärkste Woche» weiter mit. Mit 5 km in 9:00 und 60 km in 1:23 h steht dort 65 km. Laut Code gilt das auch für Höhenmeter und frühesten Start.
- Liegt der letzte Lauf mehr als ein Jahr zurück, fehlt die ganze Laufauswertung ohne Hinweis; der Bestand bleibt sichtbar.

### Urteil je Schlüssel, nur Änderungen gegenüber Teil G

| Schlüssel | Rechnung | Text |
|---|---|---|
| swim_technique_score | ja (ausgeblendet) | ja |
| run_form_banister | ja | ja |
| run_load | ja | ja |
| run_threshold_hr | ja | ja |
| run_pace_same_hr | ja | ja |
| run_intensity_rules | ja | ja |
| fuel_load_level | ja | ja |
| hrv_rmssd_ms | ja | ja |

Damit stehen alle 21 Schlüssel aus Paket 1 und 2 auf ja oder «nicht in Gebrauch». Offen sind nur H1 und H2, die an keinem dieser Schlüssel hängen.

### Läufe und Nichtgeprüftes

35 Prüfdateien, 763 Fälle wie erwartet, darunter die als bekannter Mangel geführten. Typprüfung, Sprachprüfung (sieben Sprachen) und `npm run security` ohne Fehler, vier mittlere Meldungen von npm audit. Nicht geprüft: HRV mit echtem Gurt und die Texte durch Muttersprachler. Die 21 schon früher übersetzten Registereinträge wurden hier nur auf Zahlen verglichen.
