# Gegenprüfung Register, Teil M: `f52bdd7a` (L1–L6) und `908a0317`

Stand 23.12.2026. Geprüft von einer KI-Sitzung, keine fachliche Freigabe, keine Abnahme.
Gerechnet an der Domäne, dazu am Bildschirm (Telefon, 320 px, de/fr/sv, Produktionsbau).

## Urteil

| Stand | Freigabereif für die Integration | Bedingung |
|---|---|---|
| Registerzweig `f52bdd7a` allein | ja | M1 vor einer Auslieferung beheben |
| `f52bdd7a` zusammen mit `e2e98d18` (Mathematik) | ja | M1 und R1 vor einer Auslieferung beheben |
| `908a0317` | nein | M2 und M3 zuerst |

R1 (alte unmögliche CSS-Werte) hindert die Übernahme in die Integration nicht: es betrifft nur die Anzeige alter Ergebnisse, gespeicherte Werte ändern sich nicht. Vor einer Auslieferung muss es behoben sein.

## `f52bdd7a`: L1 bis L6

| Fall | Vorher | Jetzt |
|---|---|---|
| 7 offen + 1 Lauf | +44, «sehr frisch» | kein Wert, kein Wort, Grund mit Link |
| 30 offen + 14 Lauftage | −27, «stark belastet», Befund | kein Wert, kein Wort, kein Befund, Grund mit Link |
| 4 Läufe je Woche, 14 offen | +20, «sehr frisch» (Bildschirm) | kein Wert, Grund mit Link |
| 30 Tage Verlauf, 5 offen | −4,5 ohne Hinweis | kein Wert, Grund mit Link |
| Letzter offener Tag 34 / 35 / 36 der Zählung | Wert / Wert / Wert | gesperrt / gesperrt / Wert |

- Zufallsvergleich, 12 000 Bestände, `f1daecdc` gegen `f52bdd7a`: 6 752 ohne offenen Tag, alle Kennzahlen gleich; einzige Änderung ist die Zunahme bei 28–34 Tagen Verlauf (470 Fälle, vorher «–»), gewollt. 5 248 mit offenen Tagen: 0 mit Form, Zunahme oder Befund «stark belastet» (vorher 363 Befunde). Die Zahl der offenen Tage stimmt mit eigener Zählung in allen Fällen.
- Lückenlose Bestände am Bildschirm: Form, Fitness, Ermüdung gleich; nur «−0» und «+0» heissen jetzt «0» (L6).
- L3 bis L5 behoben: 35 Tage als eigene Festlegung und rund 43 % Nachwirkung stehen in allen 8 Sprachen im Register; der falsche Satz «rechnen als Ruhe» ist weg.

**Vollständigkeit.** Form, Fitness und Ermüdung entstehen nur in `runMetrics.ts`; gelesen werden sie nur in `runFinding.ts` und `RunsDashboard.tsx` (Suche nach Importen und nach allen Feldzugriffen, auch in den Serverfunktionen). Start, Cockpit, Trainersicht, Wochenbericht, Bericht, Export, Hinweise und Ask KYDON verwenden sie nicht; 18 Seiten mit zwei Beständen mit offenen Tagen gelesen, kein Formwort. Mit lückenlosem Bestand und für die Trainerseiten (ohne Trainerkonto geöffnet) trägt die Codesuche allein. `taperProjection` wird nirgends angezeigt. Das Belastungsverhältnis in Cockpit und Belastung kommt aus dem Tagebuch und ist ein anderer Weg.

### M1, mittel, neu: lange Lücken wirken jenseits der 35 Tage weiter bis zum Befund

45 offene Tage, danach 35 lückenlose Lauftage mit gleicher Last wie davor: Form −30, «Du bist stark belastet», kein Hinweis auf die Lücke (Bildschirm). 60 offen: −34,5; 120 offen: −42,7. Bei 6 harten Einheiten je Woche ab 90 offenen Tagen (−26,3). Bei 4 Läufen je Woche bis 150 offene Tage nicht (höchstens −14,0). Der Fehler ist alt, nicht durch L1–L6 entstanden, aber derselbe wie L1.
Kleinste Lösung: Reicht eine Lücke weiter zurück, keinen Befund «stark belastet» und kein Formwort, solange sie nachwirkt, sonst mindestens der Satz mit dem Grund. Wie weit zurück, ist eine Festlegung der App.

### Zusammen mit `e2e98d18`

Probe-Zusammenführung ohne Commit: kein Konflikt, Typprüfung und Sprachprüfung ohne Befund, 239 + 173 Prüffälle grün (Register, Läufe, Mathematik a–e, HRV, Kennzahlvertrag); darunter 4 bekannte, als erwartet rot markierte.

## `908a0317` gegenüber `f52bdd7a`

| Punkt | Verändert? |
|---|---|
| H, J | Texte zu Protein, Kohlenhydraten und Verpflegung nach der Schutzregel, keine Formel im Register falsch geworden |
| I1, K, L (offene Tage, Form, Zunahme, Verhältnis, Monotonie) | nein: 12 000 Zufallsbestände ohne Unterschied |
| **I3 Umfangssprung** | **ja, zurückgenommen (M2)** |
| **I3 Wochenziel** | **ja, zurückgenommen (M2)** |
| Registertext `run_volume_jump` | unverändert, dadurch falsch (M3) |

Typprüfung, Sprachprüfung und 98 Prüffälle (Register, Läufe, Schutz Lauf, Protein) grün. Sie sichern das neue Verhalten ab und melden den Rückschritt deshalb nicht.

### M2, hoch: Umfangssprung und Wochenziel aus unbekannten Wochen

Offene Wochen zählen als 0, auch die angebrochene erste.

| Fall (letzte Woche 40 km) | `f52bdd7a` | `908a0317` | Vorschlag Koordination | Gegenvorschlag |
|---|---|---|---|---|
| Beginn am Sonntag mit 10 km | – | +300 % | – | – |
| immer 40, drei Wochen nicht importiert | – | +300 %, Ziel 10 km | – | – |
| immer 40, eine alte Einheit vor 5 Wochen | – | +1500 % | – | – |
| drei Wochen Ruhe, belegt | – | +300 % | +300 % | +300 % |
| 20 → 40, zwei Wochen, alles belegt | – | +100 % | +100 % | +100 % |
| 20 → 40, sechs Wochen, Ruhetage nie eingetragen | +100 % | +100 % | **–** | +100 % |
| Woche −5 belegt, dann drei offen | – | +700 % | **+100 %** | – |

Simulation, je 4 000 Bestände, Wochenstreuung 15 % (Annahme), Anteil mit Warnung:

| Bestand | `f52bdd7a` | `908a0317` | Vorschlag | Gegenvorschlag |
|---|---|---|---|---|
| kein Sprung, 20 % der Wochen offen | 2 % | 42 % | 7 % | 4 % |
| kein Sprung, erst 1–4 Wochen dabei | 0 % | 43 % | 6 % | 6 % |
| Verdopplung, Ruhetage nie eingetragen | 98 % | 98 % | **0 %** | 98 % |
| Verdopplung, 20 % der Wochen offen | 40 % | 98 % | 98 % | 78 % |
| Verdopplung, erst 1–4 Wochen dabei | 4 % | 99 % | 77 % | 77 % |

**Zum Vorschlag** (nur vollständig bekannte Vorwochen, mindestens eine, höchstens vier): Richtung richtig, aber «vollständig bekannt» ist zu streng. Wer Ruhetage nie einträgt, bekäme nie mehr eine Warnung, auch nicht bei verdoppeltem Umfang. Das wäre ein Verlust gegenüber allen bisherigen Ständen.

**Gegenvorschlag:** Eine Vorwoche zählt, wenn sie mindestens einen Lauf hat oder ganz als Ruhe belegt ist. Die erste Woche des Bestands zählt nicht, wenn er nach Montag beginnt. Die direkte Vorwoche muss zählen. Schnitt aus höchstens vier. Das Wochenziel braucht vier solche Wochen. Rest: Fehlen in einer Woche einzelne Läufe, bleibt sie zu niedrig; das ist nicht erkennbar.

Die Regel «ab zwei Wochen» ist damit vereinbar. `f52bdd7a` war umgekehrt zu still bei kurzem Bestand (4 % statt 77 %).

### M3, mittel: Registertext widerspricht der Rechnung

`run_volume_jump` nennt in allen Sprachen weiter den «Schnitt der vier Wochen davor»; gerechnet wird mit einer bis vier.

## `cloud/b-formelabgleich` (`9c05b450`)

Enthält `f52bdd7a`, nicht `908a0317`; Umfangssprung und Wochenziel rechnen dort noch wie in `f52bdd7a`. M2 kommt dazu, sobald die Integration eingezogen wird. M1 gilt dort auch.

## Nicht geprüft

Echte Bestände; die übrigen Schutzregeln aus der Integration ausserhalb der Punkte H bis L; Trainerseiten mit echtem Trainerkonto.
