# Referenzwerte: Rechtelage je Quelle

Stand: 2026-12-22 · Grundlage: Feld `license` an jeder Referenzquelle
(`src/data/referenceModel.ts`, Master-Spezifikation Entscheidung 13).

Das ist **keine Rechtsauskunft**, sondern die Buchführung darüber, wo die
übernommenen Werte herkommen und was vor einem breiten Vertrieb geprüft
werden muss. Einzelne Kennwerte (Mittelwert, Streuung, Perzentile) sind
Tatsachen und als solche nicht urheberrechtlich geschützt; heikel sind
**ganze Tabellen** aus nicht offenen Veröffentlichungen (Datenbank- und
Tabellenschutz) und **Sekundärquellen**, deren Herkunft nicht nachvollziehbar ist.

## Kategorien

| Wert | Bedeutung | Handlungsbedarf |
|---|---|---|
| `cc_by` | zweitgelesener Eintrag der Referenzbasis (`src/data/referenceBase/`) unter CC BY | Namensnennung steht in `source.study` und damit am Vergleich |
| `open_access` | Artikel unter offener Lizenz (PMC-OA, PLoS: CC BY; J Exerc Rehabil: CC BY-NC) | Quelle nennen. Bei CC BY-NC prüfen, ob die kommerzielle Nutzung der **Werte** (nicht des Textes) berührt ist. |
| `public_domain` | amtlicher Standard einer Behörde | keiner |
| `published_values` | einzelne Kennwerte aus einer Arbeit, mit Quelle zitiert | keiner über die Quellenangabe hinaus |
| `published_table` | ganze Normtabelle aus einer nicht offenen Veröffentlichung | **offen**: Umfang der Übernahme prüfen, ggf. Lizenz anfragen oder auf Stützstellen reduzieren |
| `unclear` | Handbuch, Webseite, Praxisübliches, Sekundärquelle | **offen**: Primärquelle finden oder Eintrag entfernen |

## Offene Fälle

### Ganze Tabellen aus nicht offenen Veröffentlichungen (`published_table`)

| Quelle | Tests |
|---|---|
| Cooper 1968, JAMA — Originalnormen des 12-Minuten-Laufs | cooper_12min |

Vorschlag: beim Herausgeber anfragen oder durch eine zweitgelesene, offen
lizenzierte Quelle ersetzen. Die Cooper-Normen sind noch nicht zweitgelesen.

### Unklare Herkunft (`unclear`)

| Quelle | Tests |
|---|---|
| CSS-Stufentabelle, verbreitete Einteilung im Schwimmsport | swim_css_test |
| Franchini et al., Arch Budo 2011 · Sportdiagnostik-Referenzhandbuch (Ausgangstabelle + ClinicalTrials.gov) | gi_grip_hang |
| MMA physiologische Profile · Sportdiagnostik-Referenzhandbuch (Ausgangstabelle + ClinicalTrials.gov) | mehrere (VO2max u. a.) |
| Regionale Kaderstudien · Sportdiagnostik-Referenzhandbuch (Ausgangstabelle + ClinicalTrials.gov) | mehrere (VO2max u. a.) |
| Regionale Studien (u. a. Bumi Siliwangi) | mehrere (VO2max u. a.) |
| SMI-Kaderstudie Pencak Silat (UNJA Repository 2025) | mehrere (VO2max u. a.) |
| Taekwondo physiological profile · Sportdiagnostik-Referenzhandbuch (Ausgangstabelle + ClinicalTrials.gov) | mehrere (VO2max u. a.) |

Vorschlag: für jeden Eintrag die Primärarbeit heraussuchen. Einträge aus dem
«Sportdiagnostik-Referenzhandbuch» gehen auf eine Ausgangstabelle zurück,
deren Quellen nicht einzeln belegt sind. Findet sich keine Primärarbeit,
fliegt der Eintrag — «keine Referenzwerte ohne Quelle» (CLAUDE.md, Regel 6).

## Nach der Zweitlesung entfernt (22.12.2026)

Diese Werte stehen nicht mehr im Produkt; die Arbeiten sind in der
Referenzbasis nur noch als Fundstelle ohne Zahlen geführt
(`src/data/referenceBase/sources.generated.ts`).

| Quelle | Grund | Ersatz |
|---|---|---|
| Peterman et al. 2019, FRIEND-I (Laufband) | nur zwei Dekaden belegt, vier fortgeschrieben; Tabelle ohne geklärte Nutzung | keiner — nur Fundstelle |
| «Cooper Institute / ACSM, Laufband-Referenztabellen» | in Wahrheit FRIEND 2015 (Kaminsky et al.), abgelehnt | keiner |
| Dodds et al. 2014, Gipfelwerte 51/31 kg | durch die Stützstellen der Tabelle ersetzt | Referenzbasis, CC BY |
| NIH Toolbox US | Nutzung ungeklärt | keiner |
| Meta-Analyse SJFT, 37 Studien (11,73/14,84) | zwei Grenzen mit erfundenem «mittlerem Bereich» | Sterkowicz-Przybycień, Fukuda & Franchini 2019, Referenzbasis, CC BY |
| Agostinho et al. 2018, J Exerc Rehabil (Kadetten, Juniorinnen) | CC BY-NC — keine Produktnutzung | gesperrte Norm: die Auswahl nennt «Nutzung nicht geklärt» |
| SWFT-Würfe (PMC9465761) und SWFT-Index (Handbuch) | Quelle wirft auf eine Puppe, die App am Partner | Marković et al. 2022 in der Referenzbasis, Fremdvergleich gesperrt |
| Allgemeine 30-m-Sprintnormen (brianmac) | Nutzung ungeklärt, keine Grundgesamtheit | keiner |
| Coggan/Allen-Kategoriegrenzen (Zwift) | Praxisstandard, keine Leistungsnorm | keiner |

## Geklärt

### Zweitgelesene Referenzbasis (`cc_by`)

Die Namensnennung steht wörtlich am Eintrag (`nutzung.namensnennung`) und
damit an jedem Vergleich.

| Quelle | Tests | Verwendung |
|---|---|---|
| Dodds et al., Grip Strength across the Life Course (2014), CC BY 4.0 | grip_strength | Stufe, 5–19 Jahre (Stützstellen ±2,5 J) |
| Tomkinson et al. 2025, 69 Länder und Regionen, CC BY | grip_strength | ab 20 nur Orientierung (Quelle sitzend, App stehend) |
| Sterkowicz-Przybycień, Fukuda & Franchini 2019, CC BY | special_judo_fitness_test | Stufe, Männer Junioren 18–20 und Senioren 21+ |
| Marković et al. 2022, J Hum Kinet, CC BY 4.0 | special_wrestling_fitness_test | gesperrt (Protokoll) |

### Offen lizenziert (`open_access`)

| Quelle | Tests |
|---|---|
| Chaabene et al., KSAT-Validierung (PMC4594135) | mehrere (VO2max u. a.) |
| Diaz-Lara, Gi-Griffausdauer (Systematic Review PMC5306420) | gi_grip_hang |
| Gi-Griffausdauer, Blau- bis Schwarzgurt (Systematic Review PMC5306420) | gi_grip_hang |
| Griffkraft erfahrener BJJ-Athleten (Systematic Review, PMC5306420) | grip_strength |

### Gemeinfrei (`public_domain`)

| Quelle | Tests |
|---|---|
| US Army Fitness Test, offizieller Standard ab Juni 2025 | hand_release_push_up, plank_hold, run_2_mile, sprint_drag_carry |

### Einzelne Kennwerte, zitiert (`published_values`)

| Quelle | Tests |
|---|---|
| Anthropometric/Physiological Profile Elite MMA | mehrere (VO2max u. a.) |
| Anthropometric/Physiological Profile Elite MMA, Chin-up-Test | pull_up_max_reps |
| Fitness Assessment of Fencers | grip_strength |
| Franchini et al. 2011, Arch Budo — Judogi-Griffausdauer | gi_grip_hang |
| Kirk, MMA-Elitekohorte (UCLan) | countermovement_jump, squat_jump |
| Kirk, Querschnittsvergleich VO2max im Kampfsport (UCLan) | mehrere (VO2max u. a.) |
| Marathon Performance in Female Distance Runners | mehrere (VO2max u. a.) |
| Maximal Strength/Sprint/Jump Study, Photozellen | sprint_10m |
| Reliability/Validity FTP20 | ramp_test_bike |
| Review Physical/Physiological Characteristics Judo | mehrere (VO2max u. a.) |
| Review-Zitat aus Primärstudie, Gi Grip Endurance | grip_hang_time |
| Schick et al. 2010, MMA-Athleten | mehrere (VO2max u. a.) |
| Systematic Review BJJ | mehrere (VO2max u. a.) |
| VO2max Athletes vs Nonathletes (Kontrollgruppe) | mehrere (VO2max u. a.) |
| VO2max-Schätzungsvergleich, aktive gesunde Erwachsene | mehrere (VO2max u. a.) |
| Wheeler et al. 2012, Elite-Taekwondo | mehrere (VO2max u. a.) |

## Pflege

Jede neue Referenzquelle braucht ein `license`. Der Typ erzwingt es; der
Prüffall `tests/referenceLicense.spec.ts` stellt zusätzlich sicher, dass jede
Quelle mit `published_table` oder `unclear` hier unter «Offene Fälle» steht
und jede `cc_by`-Quelle ihre Namensnennung mit Lizenz trägt.
