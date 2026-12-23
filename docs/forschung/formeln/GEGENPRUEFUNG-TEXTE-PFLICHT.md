# Gegenprüfung: Pflichtstrecke und Texte (`cloud/b-texte-pflicht`, a7e2aebf)

Stand: 23. Dezember 2026. Geprüft wurde nur `e75a69f4..a7e2aebf`, gegen den Wortlaut der
Betreiberentscheidungen 20, 21, 23, 28, 29 und 33. Nichts behoben, keine Abnahme.

**Übernahme: nein, erst P-1 und P-2 beheben. Auslieferung: nein.**

## Befunde

### P-1 (mittel) Vorbelegte Strecke stammt aus einer anderen Variante
`src/domain/distancePrefill.ts` nimmt die jüngste Strecke des Tests, ohne auf die Variante zu achten.
Nachgestellt im Bau, Tragetest: jüngste Messung feste Vorschrift mit eingetragenen 91 m, davor «Andere Last oder
Strecke» mit 60 kg über 40 m. Bei neuer Messung mit «Andere Last oder Strecke» steht 91 im Feld; gespeichert wurde
`{carryForm: 2, loadKg: 60, distanceM: 91}`. Im Gruppentest gilt dieselbe Funktion (dort nur gelesen).

### P-2 (mittel) Gruppen nennen für die fehlende Strecke einen falschen Grund
Testtag mit fünf Personen am Schlitten, drei ohne Strecke: Bericht «Erfasst 5 von 5», Median 23,00 aus zwei Werten,
«Andere oder fehlende Messmethode, nicht eingerechnet: 3». Im Vergleich «Nicht im Rang, weil mit anderer oder nicht
angegebener Messmethode oder Ausführung gemessen: 3». Es fehlt aber die Strecke, und dass man sie nachtragen kann,
steht dort nicht. Vorher stand dort «Strecke nicht angegeben»; `groupStats.noDistance` und `gaps.no_distance` wurden
entfernt, ohne Ersatz. Haben alle Werte keine Strecke, liefert `compareOnTest` null.
Der Ausschluss selbst ist richtig. Verwandt mit R3-1.

### P-3 (mittel) Vorbelegung ist nicht als solche erkennbar
Einzeltest und Gruppentest zeigen die alte Strecke wie eine eigene Eingabe, ohne «aus der letzten Messung». Mit Zeit
und Last lässt sich sofort speichern; im Gruppentest erscheint sie erst nach dem ersten Tastendruck in der Zeile und
nimmt zugleich den Hinweis «Offene Pflichtfelder» weg.

### P-4 (mittel) Nr. 28: die Grenze «über 1 cm» reicht nicht
Siehe Rechnung unten. Der Wortlaut («mathematisch instabile Ergebnisse nicht regulär interpretieren») ist nicht erfüllt.

### P-5 (klein) Haftungssatz: Deutsch sagt etwas anderes als die übrigen sieben Sprachen
Deutsch «kein Grenzwert», sonst «keine physiologische Grenze» (en «not a physiological limit»; da, es, fr, nb, nl, sv
ebenso). Die deutsche Fassung ist weiter gefasst. Eine Fassung sollte für alle gelten.

### P-6 (klein) CSV-Import legt weiter Ergebnisse ohne Last und Strecke an
`CsvImportScreen.tsx` übergibt nur Varianten und Hauptwert. Solche Ergebnisse sind sichtbar, nicht vergleichbar und
nachtragbar. Ob der Import als «neuer Test» im Sinn von Nr. 23 gilt, ist zu entscheiden. (Nur gelesen.)

### P-7 (klein) Einzelnes
- Referenzvergleich am Ergebnis: «Eine Vorgabe dieses Tests fehlt, zum Beispiel Last oder Bahnlänge» nennt die Strecke nicht.
- Feste Vorschrift des Tragetests: «Distanz *» trägt den Pflichtstern, obwohl das Feld leer bleiben darf.
- Einseiter: ohne Strecke steht «Erste Messung», obwohl es die zweite ist (verwandt mit R3-2).
- Der Prüffall zu Nr. 20 ist schon auf e75a69f4 grün; er sichert ab, belegt aber keine Änderung. Kein Fall prüft Varianten bei der Vorbelegung.

## Je Entscheidung

| Nr. | Ergebnis |
|---|---|
| 20 | Erfüllt, soweit geprüft. Sprungprofil 35/34 cm mit altem Wert 226,8: Verlauf, Werte und Bericht zeigen «—» mit Grund, CSV leer mit `storedUnderOldRule` und altem Wert in `stored_value`. Gespeichertes unverändert (Werte, Kennzahlen, Leitwert verglichen) |
| 21 | Ausschluss, Sichtbarkeit und Nachtragen erfüllt: nach dem Nachtrag 2 vergleichbare Messungen, +10,0 %, Bestleistung. Grund in Gruppen falsch (P-2) |
| 23 | Pflicht einzeln und in der Gruppe erfüllt; je Person die eigene Strecke (20, 35, leer, leer, 20); alte Messung ohne Strecke korrigierbar; feste Vorschrift ohne Strecke speicherbar; Gruppentest am Testtag ohne Netz gespeichert. Kiosk bietet diese Tests nicht an. Offen P-1, P-3, P-6 |
| 28 | Ohne Bestleistung und Ziel erfüllt, Instabilität nicht (P-4) |
| 29 | Deutscher Wortlaut genau übernommen, sieben Sprachen sinngleich |
| 33 | Herkunft, Gültigkeitsbereich und Grenzen genannt. Alle 567 aktiven Referenzen tragen eine Quelle mit Verweis; ob jede stimmt, war nicht Gegenstand |

Zu melden, nicht bewertet: Der Satz zu Nr. 33 steht unter Bericht, Analyse und Terminabschluss direkt nach «keine medizinische
Diagnostik». «Kein Grenzwert» und «gelten nur für …» schränken dort die Zusage ein. Ob das rechtlich genügt oder zu weit
geht, gehört in die Rechtsprüfung.

Sprachkorrekturen: alle geänderten Schlüssel der acht Sprachen verglichen. Zahlen und Platzhalter unverändert, ausser
0,5 → 1 cm in `quality.fvOrder` (gewollt). Kein veränderter Sinn gefunden; «zin» → «wachtzin» (nl) betrifft nur die Passphrase.

## Nr. 28 nachgerechnet

Eigene Rechnung nach der Formel im Code, Abdruckweg 35 cm, 35 cm ohne Last; Spalte ±0,25 = grösste Abweichung von Pmax über alle Kombinationen.

| Körpermasse | zweiter Sprung | Pmax W/kg | v0 m/s | ±0,25 cm |
|---|---|---|---|---|
| 75 kg | 40 kg, 33,5 cm | 161,6 | 1,37 | −24 bis +47 % |
| 75 kg | 20 kg, 23 cm | 39,1 | 6,32 | −11 bis +15 % |
| 80 kg | 40 kg, 30 cm | 48,1 | 1,56 | −7 bis +8,5 % |
| 80 kg | 40 kg, 25 cm | 28,2 | 2,02 | −1,6 bis +1,9 % |

Die Zahlen des Auftrags stimmen. Der Weg (jede Höhe um einen halben Ableseschritt verschieben) ist richtig und besser als eine feste
Zentimetergrenze. **Der Schwelle 12,1 % widerspreche ich:**

- In der Quelle (Lindberg et al. 2021, [10.1371/journal.pone.0245791](https://doi.org/10.1371/journal.pone.0245791), Volltext über PubMed Central)
  gilt «3,9–12,1 %» für Pmax **und** F0 zusammen. Laut Tabelle 3 sind 12,1 % der Wert für **F0** im Squat Jump mit Wegaufnehmer (Test 1–2).
  Der höchste Wert für Pmax aus Sprüngen ist 11,5 %, ebenfalls Wegaufnehmer.
- Am nächsten an KYDONs Verfahren ist Squat Jump mit Flugzeit: Pmax 4,4 und 5,8 %. Gemessen wurde mit mehr Lasten (bis 80 kg) an 27 gut trainierten Männern.
- 12,1 % liesse 40 kg/31 cm mit 59 W/kg und F0 158 N/kg stehen. Mit 5,8 % endet es bei 28,5 cm und 38 W/kg.

Vorschlag: dieselbe Rechnung mit **5,8 %**. Allein das Ablesen darf dann nicht mehr ausmachen als die ganze veröffentlichte Streuung
des ähnlichsten Verfahrens. Preis in einem eigenen Raster (80 kg, F0 26–40 N/kg, v0 2,2–5 m/s): mit 0/20 kg behalten 65 % der Profile
einen Wert, mit 0/40 kg 96 %, mit 0/20/40 kg 93 %, mit 0/80 kg 100 %. Bei 12,1 % wären es 98 bis 100 %. Milderer Ausweg: 10 %, die
Annahmegrenze der Autoren (0/20 kg 95 %, lässt aber 53 W/kg stehen). In jedem Fall ist es eine KYDON-Festlegung und so zu kennzeichnen:
Ein Variationskoeffizient ist keine Grenze für die grösste Ableseabweichung.

Der Vorbehalt muss bleiben: Der typische Fehler der Sprunghöhe betrug dort 0,9 bis 1,7 cm je Last, ein Vielfaches von 0,25 cm.

Nebenbefund: `formeln.json`, Fundstelle zu «Sfv CV 14–30 %», nennt 3,9–12,1 % «für Pmax aus Sprüngen». Richtig: für Pmax und F0; Pmax allein 3,9–11,5 %.

## Läufe

- Bau, Typprüfung, Sprachprüfung aller sieben Fremdsprachen: in Ordnung. `npm run security` ganz durchgelaufen; am Ende 4 mittlere Meldungen aus `npm audit`.
- 30 Prüfdateien, ein Arbeiter: 421 bestanden, 0 rot (darunter Abgleich gegen den nachgestellten Server, Netzausfall, CSV, Ask KYDON).
- `betreiber-pflicht.spec.ts` gegen den Bau von e75a69f4: 8 von 9 rot, der Fall zu Nr. 20 grün.
- 7 eigene Bildschirmfälle, danach entfernt.

## Nicht geprüft

Echter Abgleich (nur nachgestellter Server); Ask KYDON und Druck nicht eigens nachgestellt, nur über die Sammlung; ganze Sammlung;
muttersprachliche Prüfung; Richtigkeit der einzelnen Referenzen; das Zeichen «vorausgewählte Freigabe» (liegt beim Betreiber).
