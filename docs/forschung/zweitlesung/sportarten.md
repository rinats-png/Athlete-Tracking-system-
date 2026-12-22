# Zweitlesung: Sportartentabellen (C15, C15b, C16)

Stand 22.12.2026. **KI-Zweitlesung; freigegeben ist damit nichts.** Werte: `sportarten.json` (Zellen wie gedruckt).

## Verfahren und Grenzen

- Tabellen per Skript aus dem Volltext-XML gezogen (Europe PMC; Nowak 2024 über NCBI), erst danach mit Dossiers und App verglichen.
  Die Dossiers waren vorher zur Auswahl der Quellen gelesen; die Extraktion ist unabhängig, die Lesung nicht blind.
- Lizenz: alle gelesenen Quellen «CC BY» laut PMC-Lizenzfeld. Kein Rückzugs- oder Korrekturvermerk bei Europe PMC und, soweit abrufbar,
  Crossref (bei Nikolaidis 2018 nicht abrufbar).
- Protokollurteile beruhen auf den Methodenteilen (gezielt durchsucht, nicht Wort für Wort) und den App-Texten.
- Nicht lesbar: Sambo-Griffkraft (10.1097/md.0000000000018819), Tabellen nur als Bild.

## Vergleich

- C15b §4.1–4.3 (Medizinball, Standweitsprung, Rumpfstrecker): **122 Angaben, 0 Abweichungen**.
- SJFT: die 16 Stufengrenzen in `entries.generated.ts` stimmen mit Tab. 3 überein; die n (209 / 515) entsprechen den Summen aus Tab. 2 / Tab. 1.
- C16 nannte keine Zahlen; dort gibt es nichts zu vergleichen.

## Urteil je Tabelle

| Tabelle (DOI) | App-Test | Protokoll | Urteil |
|---|---|---|---|
| SJFT, Tab. 3 (10.3390/sports7080194) | `special_judo_fitness_test` | passt | **mit Auflage** (Alter, unten) |
| Nowak Tab. 3, Weitsprung Fußball 12–16 (10.3389/fphys.2024.1502694) | `standing_broad_jump` | passt im Kern (2 statt 3 Versuche, Messpunkt offen) | **mit Auflage** (neu nutzbar) |
| Ramos Tab. 4, Medizinball 2 kg, m 13–16 (10.3389/fspor.2021.629453) | `seated_med_ball_throw` | passt im Kern | **mit Auflage** (nur 2 kg; 15 J. P10 im Original «5,31») |
| Ramos Tab. 4, 20 m / Sit-and-Reach / Griff | `sprint_20m`, `sit_and_reach_cm`, `grip_strength` | unklar / unklar / weicht ab (Summe) | nur Fundstelle |
| Krichen Tab. 5, Weitsprung und Griff (10.3390/jfmk11030250) | wie bisher | wie bisher | unverändert **mit Auflage** |
| Krichen Tab. 5, SJ, CMJ, Medizinball 3 kg | `squat_jump`, `countermovement_jump`, `seated_med_ball_throw` | unklar / unklar / weicht ab | nur Fundstelle |
| Novak Tab. 2, Biering-Sørensen (10.3389/fspor.2026.1804617) | `trunk_extension_endurance` | passt im Kern (Armhaltung, Abbruch offen) | **mit Auflage** (kleine Gruppen, Deckel bei 180 s möglich) |
| Novak Tab. 2, Plank | `plank_hold` | Abbruchregel fehlt | **gesperrt** |
| Nikolaidis Tab. 3, Wingate Fußball (10.3389/fphys.2018.01619) | `wingate_30s` | App ohne feste Last | mit Auflage, **heute nicht übernehmbar** |
| Sitkowski Tab. 1–2, Wingate Eisschnelllauf (10.5114/biolsport.2025.144407) | `wingate_30s` | ebenso | wie oben; **Spalten Mittelleistung Männer gesperrt** |
| Marković Tab. 4, SWFT (10.2478/hukin-2022-0069) | `special_wrestling_fitness_test` | weicht ab (Puppe statt Partner) | **gesperrt** |
| FUPRECOL Tab. 4, VO2peak (10.1002/ajhb.22902) | `beep_test_20m` | andere Kennzahl, 2625 m | **gesperrt** |
| Nowak Tab. 2, Sprint 5/10/30 m | `sprint_*` | Start 20 cm statt 0,5 m | **gesperrt** |
| Nowak Tab. 4, 30-15 | `ift_30_15` | Start **10 km/h** (App 8), Kennzahl 0,8 × vIFT | **gesperrt** |
| Aouichaoui Handball Tab. 7 (10.3390/clinpract14010024) | Sprung, Sprint u. a. | Reifestatus statt Alter | **gesperrt**; Sprünge nur Fundstelle |
| Aouichaoui Basketball Tab. 2 (10.3390/children11111346) | – | nur Mittel ± SD | nur Fundstelle |
| Pocek Volleyball Tab. 3 (10.3390/ijerph18168377) | `approach_vertical_jump` | erreichte Höhe statt Sprunghöhe | nur Fundstelle |
| Hermassi Handball Tab. 3–6 (10.3389/fbioe.2019.00149) | – | n 4–8 je Zelle | nur Fundstelle |
| Johansson Tennis Tab. 2–4 (10.3389/fspor.2022.798255) | kein App-Test | – | nur Fundstelle |
| de Almeida-Neto Tab. 2 (10.1097/md.0000000000044255) | SJFT, Reliabilität | Methodenangabe widersprüchlich | ICC 0,972 bestätigt; nur Fundstelle |

## SJFT-Altersgrenze

- Wortlaut der Quelle (Methodenteil): «senior (**>21** years old) and junior (**≤21** years old)», als IJF-Klassen bezeichnet.
  Ein **unteres** Alter für Junioren nennt sie nicht.
- App: Junior 18–20, Senior **ab 21**. Damit werden 21-Jährige heute mit Senior-Grenzen bewertet: gegen die Quelle und gegen
  `entscheide.md` («bis zum Entscheid nicht einstufen»). Der Entscheid ist in den Daten **nicht umgesetzt**.
- Vorschlag: Junior bis 21, Senior ab 22 (folgt der Tabelle). Kleinste Variante: Senior ab 22, 21 ohne Einstufung.
  Die untere Grenze 18 bleibt eine Annahme der App und ist als solche auszuweisen.
- Nicht nachgeprüft: ob die IJF-Regeln selbst U21 anders abgrenzen als die Quelle.

## Befunde an den Quellen

- **Sitkowski Tab. 1, Mittelleistung Männer:** Lücken (Junior C 9,89–9,92; Junior A 10,47–10,50), Überlappung (Junior B 10,49–10,55),
  Senior «sehr hoch» ohne Vergleichszeichen. Klassen beruhen auf halben SD, nicht auf Perzentilen.
- **Aouichaoui Tab. 7:** Sprintzeiten unplausibel (30 m P5 3,04 s; 5 m P5 0,94 s), viele identische Werte. Das Dossier führt die Tabelle
  ohne diesen Vorbehalt.
- **Nowak Tab. 4:** Werte für 12-Jährige unplausibel hoch (eigene Einschätzung); die abweichende Startgeschwindigkeit fehlt in C16.
- **Aouichaoui Basketball Tab. 2:** 20 m Mädchen U15 4,66 ± 5,09 s.

## Offen

- Altersgrenze SJFT in der Referenzbasis ändern (`src/`, hier nicht angefasst).
- Wingate: erst Last, Gerät und Spitzenwertdefinition als Pflichtangaben, dann Übernahme möglich (Produktentscheid).
- Verlässlichkeitsangaben aus C16 (6-s-Wingate, Wingate Test-Retest) sind keine Referenztabellen und wurden nicht erneut gelesen.
