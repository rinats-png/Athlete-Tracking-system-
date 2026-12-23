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
| vo2max | Cooper 2400 / 3000 m | 42,35 / 55,77 | 42,37 / 55,78 |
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
A10 (mittel): Der Faktor 0,95 gehört zu einem Protokoll mit 5-min-Zeitfahren vorher; das steht nur im Code. Die App beschreibt ein anderes Aufwärmen (20 min mit drei Antritten). In der Quelle liegt die 20-min-Leistung ohne das Zeitfahren rund 5 % höher. Die Anleitung verlangt gleiches Rad und gleiche Position, aber nicht gleiches Aufwärmen.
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
