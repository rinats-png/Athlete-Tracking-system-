# Bildregister (KYDON)

Ein Ort für alle Bilder: Bestand, Rechte, Motive und Einsatz. Die Zuordnung im Code ist `src/data/motive.ts`,
die Alternativtexte stehen in acht Sprachen unter `motiv.alt.*` (`<lang>.extra.json`). Bildkonzept und Prompts der
Motive MB-01 bis MB-49: `BILDPRODUKTION-13.md` (gleiche Nummern).

## 1. Rechtestufen

| Stufe | Bedeutung | Modul liefert aus |
|---|---|---|
| geklärt | Nutzungsrecht aus den Unterlagen belegt | ja |
| eigen | Eigene Erzeugung über Guthaben des Auftraggebers, Herkunft belegt; Bedingungen des Dienstes **nicht** abgelegt. Gilt **nicht** als geklärt | ja (liegt schon im Repository) |
| offen | Herkunft oder Freigabe nicht belegt | nein |
| gesperrt | Fremde Marke, KI-Einprägung oder sichtbarer Fachfehler | nein |

**Kein Foto ist als «geklärt» belegt.** Geklärt sind nur die eigenen Vektorflächen und die Marke 17B des Betreibers.
Offene Bilder werden nicht neu ins Repository aufgenommen; bereits vorhandene bleiben unverändert (siehe Offenes).

## 2. Motive (Sollbestand, alle noch ohne Datei)

Alternativtext hier deutsch. Einsatz = Ansicht (Nummern aus `ANSICHTEN-106.md`) oder Bereich.
Je Bildschirmgrösse: Handy (bis 639 px) lädt die kleinste passende Breite für `calc(100vw - 32px)`, Kachel `46vw`,
Listenzeile 66 px; Tablet dieselben Regeln mit höherer Dichte; Desktop (ab 1024 px) Bildkarte 640 px, Kachel 280 px.
Hell und dunkel aus derselben Aufnahme (Abdunkelung in der Oberfläche).

| Kennung | Motiv | Sportart | Bewegung | Einsatz | Rechte | Auflösung (Soll) | Format | Zuschnitt | Alternativtext |
|---|---|---|---|---|---|---|---|---|---|
| MB-01 `krafttraining` | Kniebeuge im Rack mit Sicherung | – | Krafttraining | Training, 104 | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Frau bei der Kniebeuge im Rack |
| MB-02 `kraftdreikampf` | Kreuzheben im Wettkampf, Lockout | powerlifting | Kreuzheben | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Kraftdreikämpfer beim Kreuzheben |
| MB-03 `gewichtheben` | Reissen in der tiefen Position | – | Reissen | Training | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Gewichtheberin beim Reissen |
| MB-04 `laufen` | Freizeitläufer im Park | marathon, half_marathon, run_* | Laufen | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Älterer Läufer auf einem Parkweg |
| MB-05 `sprint` | Start aus den Blöcken | sprint_athletics | Sprint 10/20/30 m | 001, 005, Sportprofil, Sportwahl, 013 | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Sprinterin beim Start aus den Blöcken |
| MB-06 `weitsprung` | Flugphase über der Grube | long_jump | Weitsprung | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Weitspringer in der Flugphase |
| MB-07 `trail` | Trailläuferin am Berg | trail_running, ultramarathon | Berglauf | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Trailläuferin auf einem Bergpfad |
| MB-08 `schwimmen` | Kraul im Hallenbad | freestyle, backstroke, breaststroke, butterfly | Schwimmen | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Schwimmer beim Kraulen |
| MB-09 `freiwasser` | Einstieg in den See | open_water | Freiwasser | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Freiwasserschwimmerin beim Einstieg in einen See |
| MB-10 `rad` | Rennrad auf Landstrasse | road_race, time_trial | Radfahren | 001, 005, Sportprofil, Sportwahl, FTP | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Radfahrerin auf einer Landstrasse |
| MB-11 `gravel` | Gravel im Wald | mtb, gravel | Geländerad | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Radfahrer auf einem Waldweg |
| MB-12 `bahnrad` | Bahnrad im Velodrom | track_cycling | Bahnradfahren | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Bahnradfahrer im Velodrom |
| MB-13 `triathlon` | Wechselzone | triathlon_* | Wechsel | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Triathletin in der Wechselzone |
| MB-14 `rudern` | Einer in der Auslage | rowing | Rudern | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Ruderer im Einer auf dem Fluss |
| MB-15 `hyrox` | Schlitten schieben | hyrox | Sled Push | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Athletin beim Schlittenschieben |
| MB-16 `funktional` | Kettlebell in kleiner Gruppe | functional_fitness | Kettlebell-Schwung | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Mann beim Kettlebell-Schwung in einer Gruppe |
| MB-17 `fitness` | Goblet Squat im Studio | general_fitness | Goblet Squat | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Frau beim Goblet Squat |
| MB-18 `calisthenics` | Klimmzug im Park | – | Klimmzug Obergriff | Training | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Mann beim Klimmzug an einer Stange im Park |
| MB-19 `boxen` | Gerade am Sandsack | boxing | Schlag | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Boxerin schlägt eine Gerade am Sandsack |
| MB-20 `kickboxen` | Kontrolliertes Sparring | kickboxing | Tritt | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Zwei Kickboxer beim Sparring |
| MB-21 `muaythai` | Knie in die Pratzen | muay_thai | Kniestoss | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Muay-Thai-Kniestoss in die Pratzen |
| MB-22 `mma` | Takedown-Ansatz | mma | Takedown | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | MMA-Athlet beim Takedown-Ansatz |
| MB-23 `judo` | Griffarbeit zweier Judoka | judo | Kumikata | 001, 005, Sportprofil, Sportwahl, 002, 005 | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Zwei Judoka bei der Griffarbeit |
| MB-24 `bjj` | Arbeit aus der Guard | bjj | Guard | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Zwei BJJ-Sportler in der geschlossenen Guard |
| MB-25 `ringen` | Handkampf im Stand | wrestling | Handkampf | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Zwei Ringerinnen beim Handkampf im Stand |
| MB-26 `taekwondo` | Dollyo Chagi auf Pratze | taekwondo | Rundtritt | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Taekwondo-Rundtritt gegen eine Pratze |
| MB-27 `karate` | Gyaku Zuki im tiefen Stand | karate | Fauststoss | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Karateka mit Fauststoss im tiefen Stand |
| MB-28 `jujutsu` | Messerabwehr mit Übungsmesser | ju_jutsu | Entwaffnung | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Ju-Jutsu-Abwehr eines Übungsmessers |
| MB-29 `silat` | Tiefer, fliessender Stand | pencak_silat | Stand | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Pencak-Silat-Sportler in tiefem Stand |
| MB-30 `fechten` | Ausfall mit Degen | fencing | Ausfall | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Degenfechterin im Ausfall |
| MB-31 `fussball` | Schuss mit dem Spann | football | Schuss | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Fussballerin beim Schuss |
| MB-32 `handball` | Sprungwurf | handball | Sprungwurf | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Handballer beim Sprungwurf |
| MB-33 `basketball` | Sprungwurf | basketball | Sprungwurf | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Basketballerin beim Sprungwurf |
| MB-34 `volleyball` | Angriff und Block am Netz | volleyball | Angriffsschlag | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Volleyballer bei Angriff und Block am Netz |
| MB-35 `tennis` | Beidhändige Rückhand | – | Rückhand | Training | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Älterer Mann bei der beidhändigen Rückhand |
| MB-36 `rugby` | Ballvortrag | rugby | Lauf mit Ball | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Rugbyspielerin läuft mit dem Ball |
| MB-37 `cricket` | Defensivschlag | cricket | Schlag | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Cricketschlagmann beim Verteidigungsschlag |
| MB-38 `ocr` | Holzwand überwinden | ocr | Hindernis | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Läuferin überwindet eine Holzwand |
| MB-39 `polizei` | Pendellauf in der Halle | police | Pendellauf | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Polizistin beim Pendellauf in der Halle |
| MB-40 `feuerwehr` | Schläuche im Übungsturm | firefighter | Treppe mit Last | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Feuerwehrmann trägt Schläuche die Treppe hinauf |
| MB-41 `militaer` | Marsch mit Gepäck | military | Marsch | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Soldatin beim Marsch mit Rucksack |
| MB-42 `spezial` | Seilklettern mit Fussklemme | special_forces | Seilklettern | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Sportler klettert am Seil |
| MB-43 `rettung` | Gemeinsames Anheben der Trage | ems | Heben | 001, 005, Sportprofil, Sportwahl | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Zwei Rettungskräfte heben gemeinsam eine Trage |
| MB-44 `mobility` | Hüftbeuger-Dehnung | – | Mobility | Übungen, freies Training | offen | 1200×900, 600×450, 240×180 | WebP | 4:3; Fokus 70% 25% | Älterer Mann dehnt den Hüftbeuger auf der Matte |
| MB-45 `stabilisation` | Seitstütz | – | Rumpfstabilität | Übungen, freies Training | offen | 1200×900, 600×450, 240×180 | WebP | 4:3; Fokus 70% 25% | Frau im Seitstütz |
| MB-46 `regeneration` | Pause nach dem Training | – | Erholung | Check-in, Gesundheit | offen | 1200×900, 600×450, 240×180 | WebP | 4:3; Fokus 70% 25% | Sportler trinkt Wasser nach dem Training |
| MB-47 `wiedereinstieg` | Begleitetes Aufstehen vom Stuhl | – | Sit-to-Stand | Gesundheit | offen | 1200×900, 600×450, 240×180 | WebP | 4:3; Fokus 70% 25% | Ältere Frau steht mit Begleitung vom Stuhl auf |
| MB-48 `diagnostik` | Aufbau einer Lichtschranke | – | Testaufbau | Diagnostik, Onboarding, 103 | offen | 1600×900, 960×540, 480×270 | WebP | 16:9, Gruppe/Person rechts; Fokus 70% 25% | Coach und Athletin bauen einen Test auf |
| MB-49 `team` | Trainerin mit Mannschaft bzw. Tablet, Judoka im Hintergrund | – | Teambesprechung | 098, Trainerbereich, Testtage | offen | 1600×900, 960×540, 480×270 | WebP | 16:9, Gruppe/Person rechts; Fokus 70% 25% | Trainerin mit ihrer Trainingsgruppe |
| MB-50 `klimmzug_judogi` | Klimmzug im Judogi von hinten | judo | judogi_chin_up_reps / _hold, gi_grip_hang | 001, 007, Listen | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Judoka beim Klimmzug im Judogi |
| MB-51 `bahnlauf` | Läuferin auf der 400-m-Bahn | alle (Cooper) | cooper_12min | 013, 086, Kategorie Ausdauer | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Läuferin auf der Laufbahn |
| MB-52 `griffkraft` | Hände mit Magnesia | alle | grip_strength, grip_hang_time | 012, 007, Listen | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Hände mit Magnesia vor dem Zugreifen |
| MB-53 `kreuzheben` | Kreuzheben im Kraftraum | alle | deadlift_1rm | 003, 104 | offen | 1600×1066, 960×640, 480×320 | WebP | 3:2 quer; Zuschnitt Person rechts, links 45 % ruhig; Fokus 70% 25% | Mann beim Kreuzheben |
| MB-54 `bereich_kraft` | Kategorie Kraft: Kniebeuge, Ganzkörper, ruhig | alle | Bereich strength | 002, 003 | offen | 1200×900, 600×450, 240×180 | WebP | 4:3; Fokus 70% 25% | Sportlerin beim Krafttraining |
| MB-55 `bereich_ausdauer` | Kategorie Ausdauer: Dauerlauf von der Seite | alle | Bereich endurance | 002 | offen | 1200×900, 600×450, 240×180 | WebP | 4:3; Fokus 70% 25% | Sportler beim Ausdauerlauf |
| MB-56 `bereich_explosivitaet` | Kategorie Explosivität: Kastensprung | alle | Bereich power | 002 | offen | 1200×900, 600×450, 240×180 | WebP | 4:3; Fokus 70% 25% | Sportlerin beim Sprung auf den Kasten |
| MB-57 `bereich_schnelligkeit` | Kategorie Schnelligkeit: Antritt an Hütchen | alle | Bereich speed | 002 | offen | 1200×900, 600×450, 240×180 | WebP | 4:3; Fokus 70% 25% | Sportler beim Antritt zwischen Hütchen |
| MB-58 `gruppentest` | Mehrere Athleten an der Startlinie, Coach mit Stoppuhr | Teams, gemischt | Gruppentest | 098 | offen | 1200×900, 600×450, 240×180 | WebP | 4:3; Fokus 70% 25% | Gruppe beim gemeinsamen Test |
| MB-59 `messstation` | Aufgebaute Messstation, ohne Anzeigen | – | Messstation | 098 | offen | 1200×900, 600×450, 240×180 | WebP | 4:3; Fokus 70% 25% | Aufgebaute Messstation in der Halle |

Die sechs Motive der Referenz (`kit/sport.png`, KI-erzeugt, privat) entsprechen MB-50, MB-23, MB-51, MB-53, MB-52
und MB-49. Sie dienen nur der Bildregie und dürfen laut Referenzunterlagen erst **nach Freigabe** veröffentlicht werden;
sie liegen nicht im Repository.

## 3. Bestand im Repository (gezählt)

### In der App

| Kennung | Ort / Dateien | Auflösung, Format | Einsatz | Rechte |
|---|---|---|---|---|
| BS-01 | `public/bilder/motiv-platzhalter.svg` | Vektor | Platzhalter des Moduls | geklärt (selbst gezeichnet) |
| BS-02 | `public/bilder/kydon-neutral.svg`, `-klein.svg` | Vektor | neutrale Fläche der Listen | geklärt (selbst gezeichnet) |
| BS-03 | `src/assets/brand/` (3 SVG), `public/favicon.svg`, `apple-touch-icon.png`, `icon-192/512.png`, `icon-maskable-512.png` | Vektor; 180–512 px PNG | Marke 17B, App-Symbole | geklärt (Marke des Betreibers, `src/assets/brand/README.md`) |
| BS-04 | `public/uebungen/` 514 WebP (128 Motive × 80/128/184/276 px, 2 enge Ausschnitte) | WebP transparent | Übungen, Listen, `freisteller` im Modul | eigen (`design/redesign/r9`–`r11`); Trainerfreigabe steht aus (`docs/r11/bildabnahme.md`) |
| BS-05 | `src/assets/foto/` 6 (essen 1200×896, landschaft 1080×1936) | WebP | Anmeldung, Ernährung | eigen (`docs/redesign.md`) |
| BS-06 | `public/testbilder/` 109 `T…` + 56 `S_…` (1024×620) + 165 `klein/` (200×160) | WebP | Testanleitung, Listen | offen |
| BS-07 | `public/testbilder/U_*.jpg` 72 (1024×682) | JPEG | Übungsabläufe | offen |
| BS-08 | `src/assets/body-figure.webp` (640×1120; Vorlage `design/body-figure-source.jpg`) | WebP | Körperansicht | offen |
| BS-09 | `src/assets/landing/` 2 (800×1200) | WebP | Willkommen | offen |

### Sportbilder `src/assets/sport/` (32, je 480×720 WebP; Einsatz `data/sportArt.ts`: Bildkarten, Sportwahl, Profil, Bericht)

| Datei (`-hell` / `-dunkel`) | Rechte hell | Rechte dunkel | Befund |
|---|---|---|---|
| bjj, boxen, fechten, judo, karate, laeufer, schwimmen, taekwondo | gesperrt | gesperrt | Einprägung «AI生成», Herkunft nicht belegt (`BILDPRODUKTION-13.md`) |
| rad, ringen, triathlon, taktisch | gesperrt | gesperrt | wie oben; dazu Marken bzw. Fachmängel |
| kickboxen | gesperrt | gesperrt | hell «AI生成»; dunkel eigen erzeugt, aber «UFC»-Schrift |
| mma | gesperrt | gesperrt | hell eigen erzeugt, aber «UFC»; dunkel «AI生成» und «UFC» |
| rudern | gesperrt | gesperrt | hell «AI生成»; dunkel eigen erzeugt, Gerät ohne Boden |
| schlitten | gesperrt | gesperrt | hell eigen erzeugt, Gerät unrealistisch; dunkel «AI生成» |

Diese Dateien zeigt `sportArt.ts` heute noch an (`heroArt` sperrt nur die Markenmotive in der grossen Karte).
Das zentrale Modul liefert keines davon aus.

### Übrige Bilder (nicht in der App)

| Ort | Anzahl | Rechte |
|---|---|---|
| `landing/public/sport` (480×720, Kopien der Sportbilder) | 32 | gesperrt wie oben |
| `landing/public/bild`, `foto` (Ausschnitte aus Testbildern) | 16 | offen |
| `landing/public/produkt` (Bildschirmaufnahmen), `film` (2 Videos, 1 Standbild) | 9 | offen (Film), Aufnahmen eigen |
| `landing/src/assets` (1080×1936), `landing/public` Symbole | 4 | eigen bzw. Marke |
| `marketing/instagram/png` (1080×1350) | 50 | offen (enthalten vorhandene Motive) |
| `design/`, `mockups*/`, `docs/design/profil-bezug-bilder`, `tests/fixtures` | Arbeitsaufnahmen | intern, kein Produktbild |

### Motivschlüssel des Bestands

- BS-04, Freisteller: 128 Motive: `back_squat`, `romanian_deadlift`, `pull_up`, `plank`, `bench_press`, `db_bench_press`, `overhead_press`, `calf_raise_standing`, `barbell_row`, `face_pull`, `leg_press`, `EX_KB_082_GOBLET_SQUAT`, `lat_pulldown_wide`, `deadlift`, `leg_curl_lying`, `triceps_pushdown`, `lateral_raise`, `EX_BW_042_NORDIC_HAMSTRING_CURL`, `EX_STR_BAR_017_STEP_UP`, `farmers_walk`, `EX_CORE_109_PALLOF_PRESS`, `EX_CORE_110_DEAD_BUG`, `EX_BW_044_BURPEE`, `cable_fly`, `db_curl`, `push_up`, `db_row`, `db_shoulder_press`, `hip_thrust`, `EX_BW_046_EINBEINIGE_BECKENHEBUNG`, `cable_row`, `EX_BW_038_INVERTED_ROW_AUSTRALIAN_PULL`, `box_jump`, `EX_SPD_089_SLED_PUSH_PROWLER_PUSH`, `EX_CORE_111_BIRD_DOG`, `EX_STR_BAR_014_PAUSEN_KNIEBEUGE`, `EX_OLY_076_FRONT_SQUAT_THRUSTER`, `EX_MOB_097_WORLD_S_GREATEST_STRETCH`, `EX_MOB_105_BAND_SHOULDER_DISLOCATE`, `kettlebell_swing`, `ab_wheel`, `EX_BW_049_SEITSTUTZ`, `front_squat`, `sumo_deadlift`, `EX_BW_048_HOLLOW_BODY_HOLD`, `EX_PLYO_061_PLYO_LIEGESTUTZ`, `EX_PLYO_062_MEDIZINBALL_UBERKOPF_WURF_NA`, `EX_PLYO_063_MEDIZINBALL_ROTATIONSWURF_SE`, `EX_PLYO_064_SEILSPRINGEN`, `EX_KB_081_TURKISH_GET_UP`, `EX_SPD_090_5_10_5_SHUTTLE_RUN`, `EX_MOB_102_COUCH_STRETCH`, `EX_CORE_113_LANDMINE_ROTATION`, `EX_COND_122_BATTLE_ROPES`, `EX_COND_123_WALL_BALLS`, `EX_COND_126_BOX_STEP_OVERS`, `bulgarian_split_squat`, `EX_CORE_115_SUITCASE_CARRY`, `EX_STR_BAR_010_GOOD_MORNING`, `EX_MOB_098_TIEFE_HOCKEN_HALTEPOSITION`, `EX_MOB_101_OPEN_BOOK`, `EX_STR_ACC_021_GOBLET_SQUAT`, `EX_MOB_100_SPRUNGGELENK_DORSALFLEXIONS_`, `EX_OLY_070_HANG_POWER_CLEAN`, `EX_MOB_106_AKTIVE_BEINSCHWINGEN`, `EX_BW_036_CHIN_UP`, `EX_BW_039_DIAMANT_LIEGESTUTZ`, `EX_BW_040_PIKE_PUSH_UP_HANDSTAND_LIEGE`, `EX_BW_041_PISTOL_SQUAT`, `EX_BW_045_MOUNTAIN_CLIMBERS`, `EX_BW_051_SUPERMAN_RUCKENSTRECKEN_HALT`, `EX_CORE_114_KABEL_WOODCHOP`, `EX_CORE_116_STIR_THE_POT`, `EX_CORE_117_HANGING_KNEE_RAISE_TOES_TO_B`, `EX_CORE_118_RUSSIAN_TWIST_MIT_MEDIZINBAL`, `EX_MOB_099_90_90_HIP_SWITCH`, `EX_MOB_103_PIGEON_POSE_FIGURE_4`, `EX_MOB_104_KATZE_KUH_SEGMENTALE_WIRBELS`, `EX_STR_ACC_033_HIP_THRUST_MASCHINE_SISSY_SQ`, `dip`, `hanging_leg_raise`, `leg_extension`, `EX_STR_BAR_012_ZERCHER_KNIEBEUGE`, `EX_STR_BAR_015_SNATCH_GRIP_DEADLIFT`, `EX_STR_BAR_016_AUSFALLSCHRITT_MIT_LANGHANTE`, `EX_KB_079_KETTLEBELL_SNATCH`, `EX_KB_080_KETTLEBELL_CLEAN_AND_PRESS`, `EX_KB_083_KETTLEBELL_FRONT_RACK_SQUAT`, `EX_KB_084_KETTLEBELL_WINDMILL`, `EX_KB_086_EINBEINIGE_RUMANISCHE_KETTLE`, `EX_COND_120_SKIERG`, `EX_COND_121_ASSAULT_BIKE_AIR_BIKE`, `EX_COND_124_SANDBAG_CARRY_SANDBAG_TO_SHO`, `EX_COND_125_SLED_DRAG_RUCKWARTS_SCHLITTE`, `EX_COND_127_MEDIZINBALL_BRUSTWURF_AUS_DE`, `EX_SPD_087_MAXIMAL_SPRINTS`, `EX_SPD_088_BERGSPRINTS`, `EX_SPD_094_ABBREMS_DRILL`, `EX_SPD_095_SEITWARTS_SHUFFLE_CROSSOVER_`, `EX_SPD_091_REAKTIVE_AGILITAT`, `EX_SPD_093_A_SKIP_B_SKIP`, `EX_BW_050_BEAR_CRAWL`, `EX_SPD_092_LEITERDRILLS`, `EX_SPD_096_REAKTIVE_BALL_PARTNER_RICHTU`, `EX_PLYO_053_DEPTH_JUMP`, `EX_PLYO_054_COUNTERMOVEMENT_JUMP`, `EX_PLYO_055_WEITSPRUNG_AUS_DEM_STAND`, `EX_PLYO_056_HOCKSTRECKSPRUNG`, `EX_PLYO_057_HURDEN_HOPS`, `EX_PLYO_060_SEITLICHE_BOUNDS`, `EX_PLYO_066_SPRINT_START_BESCHLEUNIGUNG_`, `power_clean`, `EX_OLY_068_REIEN`, `EX_OLY_069_UMSETZEN_UND_STOEN`, `EX_OLY_071_POWER_SNATCH`, `EX_OLY_073_PUSH_PRESS`, `EX_OLY_074_SPLIT_JERK`, `EX_OLY_075_OVERHEAD_SQUAT`, `EX_OLY_077_MUSCLE_SNATCH`, `rowing_erg`, `EX_COND_128_ISOMETRISCHER_MID_THIGH_PULL`, `EX_PLYO_059_BOUNDING`, `EX_PLYO_065_DROP_LANDING_LANDUNGSTRAININ`, `EX_PLYO_067_ZWEIBEINIGER_SPRUNG_AUF_TIEF`, `EX_OLY_072_CLEAN_PULL_SNATCH_PULL`, `EX_STR_BAR_013_PENDLAY_RUDERN`, `EX_CORE_112_COPENHAGEN_ADDUKTION`, `EX_PLYO_058_EINBEINIGER_HOP_HOP_SERIE`
- BS-06, mit Dokumentnummer: `T001`, `T002`, `T003`, `T004`, `T005`, `T006`, `T007`, `T008`, `T009`, `T010`, `T011`, `T012`, `T013`, `T014`, `T015`, `T016`, `T017`, `T018`, `T019`, `T020`, `T021`, `T028`, `T030`, `T031`, `T032`, `T033`, `T034`, `T035`, `T036`, `T037`, `T038`, `T040`, `T041`, `T042`, `T043`, `T044`, `T045`, `T046`, `T047`, `T048`, `T050`, `T052`, `T053`, `T055`, `T056`, `T057`, `T059`, `T060`, `T061`, `T062`, `T063`, `T064`, `T065`, `T066`, `T067`, `T068`, `T069`, `T070`, `T071`, `T072`, `T073`, `T074`, `T076`, `T077`, `T078`, `T079`, `T080`, `T081`, `T082`, `T084`, `T085`, `T086`, `T088`, `T089`, `T091`, `T092`, `T093`, `T094`, `T095`, `T096`, `T099`, `T100`, `T101`, `T103`, `T104`, `T105`, `T106`, `T107`, `T108`, `T109`, `T112`, `T113`, `T114`, `T115`, `T116`, `T117`, `T118`, `T119`, `T121`, `T122`, `T123`, `T125`, `T126`, `T127`, `T128`, `T129`, `T130`, `T131`, `T133` (Zuordnung `data/testImages.ts`)
- BS-06, ohne Nummer: `assault_bike_10min_cal`, `bear_complex`, `brick_bike_run`, `burpee_broad_jump_80m`, `cindy_20min_amrap`, `clean_1rm`, `clean_and_jerk_1rm`, `combat_rounds`, `crawl_30m`, `downhill_run_test`, `farmers_carry`, `fat_mass_percent`, `fatigue_circuit_4x30s`, `fran`, `grace`, `grappling_circuit_5min`, `grip_hang_time`, `hr_drift_test`, `jjapt`, `kick_test_60s`, `lactate_step_test`, `lean_mass_kg`, `loaded_march`, `murph`, `obstacle_course_sim`, `overhead_press_1rm`, `peak_power_5s`, `pull_up_max_reps`, `punch_test_60s`, `reaction_choice_tap`, `reaction_simple_tap`, `repeated_jump_15s`, `repeated_sprint_bike`, `repeated_throws_30s`, `resting_hr_bpm`, `rope_climb`, `rope_skipping_3min`, `row_1000m`, `run_1_5_mile`, `run_5k`, `shuttle_5_10_5`, `ski_erg_1000m`, `sled_drag`, `sleep_h`, `snatch_1rm`, `srpe_load_au`, `stair_climb`, `submax_efficiency_bike`, `swim_100m_backstroke`, `swim_100m_breaststroke`, `swim_100m_butterfly`, `swim_400m`, `threshold_run_30min`, `uchi_komi_fitness_test`, `uphill_run_test`, `weighted_pull_up_1rm`
- BS-07: `ab_wheel`, `abductor_machine`, `adductor_machine`, `arnold_press`, `back_squat`, `barbell_curl`, `barbell_row`, `bench_press`, `bike_erg`, `box_jump`, `bulgarian_split_squat`, `cable_crunch`, `cable_curl`, `cable_fly`, `cable_lateral_raise`, `cable_pullover`, `cable_row`, `calf_raise_seated`, `calf_raise_standing`, `chest_press_machine`, `chest_supported_row`, `close_grip_bench`, `concentration_curl`, `crunch`, `db_bench_press`, `db_curl`, `db_incline_press`, `db_row`, `db_shoulder_press`, `deadlift`, `dip`, `face_pull`, `farmers_walk`, `front_raise`, `front_squat`, `glute_bridge`, `hack_squat`, `hammer_curl`, `hanging_leg_raise`, `hip_thrust`, `hyperextension`, `incline_bench_press`, `kettlebell_swing`, `lat_pulldown_close`, `lat_pulldown_wide`, `lateral_raise`, `leg_curl_lying`, `leg_curl_seated`, `leg_extension`, `leg_press`, `lunge`, `overhead_press`, `overhead_triceps_extension`, `pec_deck`, `plank`, `power_clean`, `preacher_curl`, `pull_up`, `push_up`, `reverse_fly`, `romanian_deadlift`, `rowing_erg`, `russian_twist`, `shoulder_press_machine`, `shrug`, `skull_crusher`, `stair_climber`, `sumo_deadlift`, `t_bar_row`, `treadmill`, `triceps_kickback`, `triceps_pushdown`

## 4. Verwendung

```ts
const bild = motivFuer({ bewegung: 'cooper_12min', ansicht: 'held' }) // oder sport / bereich / thema
<img src={bild.src} srcSet={bild.srcSet} sizes={bild.sizes} loading="lazy" decoding="async"
     alt={bild.altKey ? t(bild.altKey, { name }) : ''} style={{ objectPosition: bild.fokus }} />
```

- `art: 'freisteller'` ganz zeigen (`contain`, wie `CoverImage`); `platzhalter` ist Schmuck.
- Schrift auf Bildkarten immer auf dunklem Verlauf, auch ohne Motiv lesbar.
- `PhotoHero` / `PhotoTile` (Designsystem): `image={bild.art === 'platzhalter' ? null : bild.src}` – die Karte trägt dann
  selbst. Bedarf an das Designsystem: `srcSet`, `sizes` und `alt` durchreichen (heute `CoverImage` ohne beides).
- Motive unter `public/motive/` sind aus dem Vorab-Zwischenspeicher ausgenommen und werden beim ersten Ansehen
  für offline gespeichert.

## 5. Produktionsliste

Alle Motive aus Abschnitt 2 fehlen. MB-01 bis MB-49: Prompts, Personen, Priorität in `BILDPRODUKTION-13.md`.
Zuerst für die acht Referenzansichten: MB-23 (001/002), MB-50 (001), MB-54 bis MB-57 (002), MB-52 (007),
MB-51 (013), MB-49, MB-58, MB-59 (098), MB-53 (104). Neue Einträge (Zusatz zu jedem Prompt:
`no text, no logos, no watermark, no brand marks, correct anatomy`):

| Nr. | Motiv | Bildprompt | Datei |
|---|---|---|---|
| 50 | Klimmzug im Judogi von hinten | `Judoka seen from behind doing a pull-up on a high bar, plain off-white judogi with black belt, no patches, dark hall with window light, deep green shadows, documentary sports photography` | `public/motive/klimmzug_judogi-<Breite>.webp` |
| 51 | Läuferin auf der 400-m-Bahn | `Female runner on a red outdoor running track, side view, plain dark green singlet, motion-blurred forest behind, evening light, no bib, no logos, documentary sports photography` | `public/motive/bahnlauf-<Breite>.webp` |
| 52 | Hände mit Magnesia | `Close-up of chalked hands clapping magnesium before gripping, athlete torso in plain dark green top, dark background, side light, no logos` | `public/motive/griffkraft-<Breite>.webp` |
| 53 | Kreuzheben im Kraftraum | `Man at the start of a barbell deadlift in a bright strength room, flat back, plain dark kit, unbranded plates, window light, documentary sports photography` | `public/motive/kreuzheben-<Breite>.webp` |
| 54 | Kategorie Kraft: Kniebeuge, Ganzkörper, ruhig | `Woman at the bottom of a barbell back squat, safety bars set, muted green gym, window light, plain clothing, no logos` | `public/motive/bereich_kraft-<Breite>.webp` |
| 55 | Kategorie Ausdauer: Dauerlauf von der Seite | `Middle-aged man on an easy endurance run on a forest path, side view, plain clothing, soft morning light, no logos` | `public/motive/bereich_ausdauer-<Breite>.webp` |
| 56 | Kategorie Explosivität: Kastensprung | `Young woman landing a box jump with both feet on a plain plyo box, bright hall, green accents, no logos` | `public/motive/bereich_explosivitaet-<Breite>.webp` |
| 57 | Kategorie Schnelligkeit: Antritt an Hütchen | `Man accelerating out of a low stance between two flat cones on indoor turf, side view, motion in legs, no logos` | `public/motive/bereich_schnelligkeit-<Breite>.webp` |
| 58 | Mehrere Athleten an der Startlinie, Coach mit Stoppuhr | `Mixed group of athletes of different ages at a start line, coach holding a stopwatch with face away, sports hall, daylight, no numbers, no logos` | `public/motive/gruppentest-<Breite>.webp` |
| 59 | Aufgebaute Messstation, ohne Anzeigen | `Jump mat and two timing gate posts set up on a hall floor, no people in front, daylight, no displays or numbers, warm off-white and green` | `public/motive/messstation-<Breite>.webp` |

Vor Einbau je Datei: Quelle, Datum, Bedingungen vermerken und Sichtprüfung durch eine Fachperson.

## Offenes (Entscheidung Betreiber)

1. Freigabe der sechs Referenzmotive zur Veröffentlichung.
2. Bedingungen des Bilddienstes ablegen (macht «eigen» zu «geklärt» oder sperrt es).
3. Vorhandene offene und gesperrte Bilder im öffentlichen Repository (BS-06 bis BS-09, Sportbilder, Marketing):
   ersetzen oder entfernen; `sportArt.ts` danach auf das Modul umstellen.
4. Kostenpflichtige Bildproduktion ist nicht freigegeben.
