# Fremdprüfung Designumsetzung Teil A

Geprüft: `cloud/design-a` (a870f2b91) gegen `cloud/design-stand` (ef36417b). Die prüfende Sitzung hat nichts davon gebaut.
Nur Chromium, Prüfbau mit Platzhalter-Server, erfundene Daten. Kein echtes Gerät, kein Firefox/WebKit, kein 200-%-Zoom,
keine Tastaturrunde. Referenzen liegen privat. **Keine Abnahme.**

## Zählung

28 angepasste Ansichten, gesichtet bei 390 px hell gegen die Referenz; sechs davon zusätzlich dunkel und bei 1440 px.
Die übrigen Sportmotive weichen überall ab (Referenzmotive sind nicht veröffentlicht); das zählt nicht als Mangel.

| Urteil | Anzahl | Ansichten |
|---|---|---|
| wirklich umgesetzt | 10 | 002, 004, 006, 016, 018, 021, 022, 057, 071, 090 |
| teilweise: Aufbau nur in Teilen | 12 | 003, 005, 007, 008, 009, 010, 011, 017, 025, 026, 074, 079 |
| teilweise: im Wesentlichen nur Titelkarte | 6 | 068, 078, 082, 083, 084, 086 |
| offen (laut Stand nicht umgebaut) | 11 | 012, 019, 054, 055, 058, 069, 070, 075, 077, 080, 087 |

| Nr. | Was zur Referenz fehlt |
|---|---|
| 003 | Umschalter «eigene Sportart / alle», Taste zu allen Tests des Bereichs |
| 005 | andere Gliederung: nächster Test und Standliste statt Testauswahl, Kerntest-Fortschritt, Werte |
| 007 | keine Karten «seit der letzten Messung» |
| 008 | langes Formular statt Auswahlzeilen; die klebende Karte verdeckt Testzeilen |
| 009 | Selbsteinschätzung und Testplan statt Fortschritt und Ergebniszeilen mit Bild |
| 010 | keine Wertkarte mit Verlauf; «Nächster Termin» und Tabelle davor |
| 011 | keine Kerntest-Fortschrittskarte |
| 017 | Raster unverändert, Tagesinhalt zeigt nur Tests |
| 025 | keine dunkle Antwortkarte |
| 026 | «demnächst messen» und Wettkampf nicht als Zeilen |
| 074 | Kennzahlen als Zeilen statt Kacheln, kein Weg zum Tagebuch oben |
| 079 | keine getrennten Listen «vorhanden / offen» |
| 068, 083 | keine Ausgabezeilen bzw. kein Auszug; beide sehen gleich aus |
| 078 | Kalender fehlt |
| 082 | keine Zeilen «letzte Messungen» |
| 084 | keine Wahl zwischen HYROX und Kampfsport; drei Tasten «Simulation erfassen» |
| 086 | Hinweisliste unverändert |

## Befunde

Die ersten vier stehen als `test.fail` in `tests/abnahme-design-a.spec.ts` (Soll beschrieben, heute rot).

| Nr. | Gewicht | Befund |
|---|---|---|
| F1 | mittel | 078: Bei gesperrtem Bereich (unter 18 oder ohne Geburtsdatum) lädt die neue Titelkarte trotzdem zum Terminfestlegen ein, direkt unter dem Sperrhinweis |
| F2 | mittel | 084: Die Titelkarte führt immer zur HYROX-Simulation, auch im Judo |
| F3 | mittel | 017: «Eintrag hinzufügen» öffnet immer heute, nicht den gewählten Tag |
| F4 | mittel | 026, 074: Ohne jeden Eintrag steht gross «0 AU» — eine Null ohne Daten als Wert (der Satz mit 0 AU im Brief ist älter, die grosse Zahl ist neu) |
| F5 | niedrig | 021: Überschrift aus Zahl und Mehrzahlwort zusammengesetzt, ergibt «1 Messungen» (aus dem Code gelesen, nicht nachgestellt) |
| F6 | niedrig | 005, 016: Testnamen werden mitten im Wort getrennt («Fit-ness», «Handdynamome-ter», «Countermo-vement») |
| F7 | niedrig | 009: Karte «Selbsteinschätzung» bricht unausgerichtet um |
| F8 | niedrig | `/bericht/<unbekannt>` zeigt still den Gesamtbericht statt «nicht gefunden» (die Zweigänderung dort fügt nur die Titelkarte ein) |

## Ohne Befund

- 320/390/820/1440 px, hell und dunkel, axe (ernst/kritisch) bei 390 px: die 24 Ansichten aus `design-a.spec.ts`, dazu
  `/diagnostik`, Termin, Abschluss, Ergebnis, Terminbericht. Kein seitlicher Überlauf.
- 320 px mit sehr langem Namen in Deutsch, Niederländisch, Französisch: nichts gekappt, geklemmt oder ausserhalb
  (waagrecht rollende Leisten ausgenommen).
- Leerer Bestand: keine Seitenfehler, keine Platzhalterwerte.
- Unbekannte Kennungen: Ergebnis, Termin, Abschluss, Sport, Batterie, Bereich melden «gibt es nicht».
- Keine neuen Rangfolgen oder Normaussagen in den gesichteten Ansichten.
- `checkLocale` für alle sieben Sprachen stimmig, `npm run lint` sauber.

## Läufe

- `design-a.spec.ts`: 23 von 24 im ersten Lauf; `/bericht` fand unter Last (Lastmittel über 20) die Überschrift nicht
  innerhalb von 5 s, Wiederholung grün.
- `abnahme-design-a.spec.ts`: 10 Fälle, davon 4 erwartet rot (F1–F4).
