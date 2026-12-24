# Designumsetzung Teil A: Athlet, Diagnostik, Ergebnisse, Profil

Zweig `cloud/design-a`, Ausgang `cloud/design-stand` (ef36417b). Nichts abgenommen, keine unabhängige Prüfung.
Nur Chromium, Demobestand. Referenzen liegen privat.

## Übernommen
- `design-behebung-7`: E1–E4; dazu aus `abnahme-design-7` N1 (doppelte Überschrift) und N2 (alte Rückschritte bei «Fragen» mit Stand) behoben. E5: Wissenschaftsauftrag.
- Prüfläufe: `abnahme-a11y` und `bedienung` 53/53 (Stand vor N1/N2); `abnahme-design-6`, `-7`, `schwerpunktEineQuelle`, `ask` 39/39.
- `b-bedienung`: Seitentitel, Fokus nach Seitenwechsel, Athletenwahl, Beleg- und Neuigkeitenfenster; CSV bei 320 px. Der Blatt-Fokus aus dem Designstand bleibt, keine zweite Fassung.
- `design-diagnostik-2`: Rohbau 003–006, 008–011.

## Je Ansicht

| Nr. | Zustand |
|---|---|
| 016 Messwerte | umgebaut; Fälle grün, Breiten/hell/dunkel/axe in `design-a.spec.ts` |
| 018 Erinnerungen | umgebaut; wie oben. «Wiederholung planen» steht unter der Liste |
| 003, 004, 005, 006, 008, 011 | übernommen, gesichtet (390 px hell), `design-a.spec.ts` grün. Aufbau weicht teils von der Referenz ab; 008: klebende Karte verdeckt beim ersten Blick Testzeilen |
| 009, 010 | übernommen, gesichtet (390 px hell). Offen: Ergebniszeilen ohne Vorschaubild, 010 «Nächster Termin» zeigt ein Vorschlagsdatum in der Vergangenheit (Demo-Uhr) |
| 014, 015 | nahe an der Referenz (vorhanden), Messungsliste liegt tiefer |
| 012, 019, 054, 058 | offen: Aufbau weicht von der Referenz ab (012: Angaben stehen als Tabelle; 019: kein Diagramm mit Schwerpunktwahl; 054/058: nahe genug, nicht angepasst) |
| 055 | offen: Demo zeigt das Blatt statt der Seite |
| 007 Ergebnis | M14 umgesetzt: «Wiederholung planen» steht auf dem Telefon direkt unter Wertkarte und Vorbehalten |
| 002 Testauswahl | M13 umgesetzt: Hinweis je Fähigkeit sichtbar, Linkname unverändert |
| übrige Ansichten aus Teil A | nicht gesichtet |

## Runde 2

| Nr. | Zustand |
|---|---|
| 021 Jahresrückblick | umgesetzt |
| 022 Community | umgesetzt; Beispiel und Grundsätze eingeklappt |
| 090 CSV-Import | umgesetzt |
| 057 Übersicht | umgesetzt; Netzbild folgt unter den Ergebnissen |
| 026 Montagsbrief | umgesetzt (Wertkarte); Listen «demnächst messen» nicht als Zeilen |
| 074 Cockpit | umgesetzt (Wertkarte), Kacheln als Zeilen belassen |
| 078 Peak Week | umgesetzt (Titelkarte); Kalender der Referenz offen |
| 079 Sportmodul | umgesetzt (Titelkarte, Fortschritt); Trennung vorhanden/offen als Liste offen |
| 084 Sportanalyse | umgesetzt (leerer Zustand); Umschalter HYROX/Kampfsport offen: beide Wege bleiben sichtbar |
| 082 Einseiter | umgesetzt (Titelkarte); Blatt unverändert |
| 087 Profil | offen: Sportarten-Zeilen zurückgenommen (hätten die Sportartlinks verdoppelt) |
| 025 Fragen | umgesetzt (Antwort, dann Zeilen); Sprechblase und dunkle Antwortkarte offen |
| 086 Hinweise | umgesetzt (Titelkarte); Hinweisliste bleibt |
| 068, 083 Bericht | umgesetzt (Titelkarte am Bildschirm); Ausgabezeilen der Referenz offen |
| 017 Kalender | umgesetzt (heute gewählt, Weg zum Tagebuch); Raster unverändert |
| 071 Tagebuch | umgesetzt (Tagesleiste) |
| 076, 085 | nicht geändert: nahe an der Referenz |
| 069, 070, 075, 077, 080 | offen: Formulare mit Einwilligung bzw. Kontozustand, nicht umgebaut |
| 089, 091–094 | nicht geändert: Preise und Rechtstexte nur nach Rückfrage |
| 020, 072, 073, 081, 088, 095, 097, 099–106 | nicht gesichtet oder nicht Teil A |

Prüflauf Runde 2 (betroffene Fälle): 207 grün, 3 rot; die drei behoben und nachgeprüft (48/48). `design-a.spec.ts` 22/22 Ansichten, Kalender und Tagebuch nachgeprüft.
