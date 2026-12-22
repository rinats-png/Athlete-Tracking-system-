# Zweitlesung Kraftausdauer, Kraftsport, Tactical (C02, C19, C20)

Stand 22.12.2026. **KI-Zweitlesung; freigegeben ist damit nichts.** Werte stehen in `kraft-tactical.json`.

## Vorgehen und Grenzen
- Werte maschinell neu aus den Quellen gezogen (Europe-PMC-XML, OpenPowerlifting-ZIP, US-Army-PDF), danach mit den Dossiers verglichen. Die Dossiers waren vorher gelesen; unabhängig ist die Extraktion, nicht die Kenntnis. Die OPL-Filter folgen der Beschreibung in C19 §4.1.
- Lizenzfeld und Korrekturliste in Europe PMC für die CC-BY-Arbeiten geprüft (kein Eintrag); Crossref nicht erneut abgefragt.
- Nicht erneut gelesen (schon zweitgelesen): Kjær Table 2 (`sprung-mobilitaet`), van den Hoek (`hoek2024`).

## Urteile je Tabelle

| Quelle | App-Test | Protokollpassung | Urteil |
|---|---|---|---|
| Nikolaidis, Table 3 | `wingate_30s` | unklar: Bremslast fehlt in der App | mit Auflage: männliche Fussballer, 0,075 × Körpermasse |
| OpenPowerlifting (eigene Auswertung) | 3 Kraftdreikampf-1RM | passt weitgehend, nur direktes 1RM | mit Auflage: Wettkampffeld, keine Bevölkerungsnorm |
| Mangine, Text | `grace`, `fran` | Grace und Fran m passen; Fran w weicht ab | Mittel ± SD mit Auflage (selbst gemeldet); Fran w und Dezile nein |
| Tai, Table 3 | `burpee_test_3min` | passt weitgehend | Messfehler mit Auflage; keine Norm |
| Novak, Table 2 | Plank, Rumpfstrecker | unklar | nur Fundstelle |
| Yanlan, Table 5/6 | `plank_hold` | weicht ab (drei Fehler) | nur Fundstelle |
| Petrič, Table 4 | McGill-Tests | Strecker/Flexor weitgehend, Seitstütz weicht ab | nein (Geschlechter gemischt) |
| Deen, Table I | Seitstütz, Flexor, CKCUEST | CKCUEST weicht ab (1 Versuch) | nein |
| Yamashita | Burpee | weicht ab (Klatschen) | nein |
| Ferrari, Table 1 A–D | Kraftdreikampf | passt weitgehend | nein (Quartile der Anfangsleistung) |
| Rappelt, Table 2/3 | `hyrox_simulation` | weicht ab (Rennen, Top 100) | nein |
| US Army AFT 250601 | 5 AFT-Tests | Testfamilie passt, Details ungeprüft | nur Anforderung (Kategorie M), **nie Leistungsnorm** |

## Vergleich mit den Dossiers
- Wingate Table 3: 385 Zellen, 0 Abweichungen.
- OpenPowerlifting: 288 Werte, 0 Abweichungen (gleiche Datei, SHA-256 identisch).
- Messfehlerangaben C02 §5 (Burpee, Wingate, 6-s, Biering/Seitstütz, CKCUEST): mit den Quelltabellen gesichtet, keine Abweichung. Die Sperren aus `entscheide.md` bleiben.
- Fran/Grace-Mittelwerte: stimmen.

## Neue Befunde
1. **Ferrari:** Table 1 nennt Relativkraft (Last/Körpergewicht), nicht Kilogramm; C19 sagt das nicht.
2. **Mangine:** Helen-Zeile «Masters women» in Table 2 ist identisch mit «Teen boys».
3. **Novak:** U16 m Plank P75 = P90 = 180 s; n der Mädchen geht um 1 nicht auf.
4. **OPL:** Bei gleichem Total entscheidet die Dateireihenfolge; die andere Wahl verschiebt 49 Werte/n (z. B. P10 um 2,5 kg). Regel vor Übernahme festschreiben.
5. **AFT:** Die Tabellen sind abrufbar (Fassung genehmigt 15.05.2025, wirksam 01.06.2025). C20 §4 «keine» ist insoweit überholt; die Gemeinfreiheit ist aus 17 U.S.C. §105 geschlossen.

## Nur Fundstelle geblieben
W6 (CC BY-NC-ND), W7 (kein freier Volltext, © NATA), übrige W1–W5 und alle deutschen und sonstigen Organisationsquellen (keine freie Lizenz). Montenegro (Atlanten nur als Abbildungen) und Huebner (nur Zweikampf-Total) liefern keine Tabelle zu einem App-Test.
