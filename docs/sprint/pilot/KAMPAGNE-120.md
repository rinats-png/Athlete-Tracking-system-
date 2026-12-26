# Persona-Kampagne: 120 Rollen (AP-19)

Stand: 22.12.2026. **Startbereit vorbereitet, nicht gestartet.** Start erst nach Abschluss des Umbaus und auf ausdrückliche Freigabe (`02-SPRINTAUFTRAG.md` §16, `MASTERORDER.md`). Alle Rollen sind erfunden; das Ergebnis ist keine echte Nutzerforschung.

80 Athleten, 40 Coaches, 8 Sprachen. Laufregeln, Befundformat und Schweregrade wie in [PILOT.md](PILOT.md).

Davon getrennt: [SIMULATION-12-WOCHEN.md](SIMULATION-12-WOCHEN.md) rechnet dieselbe Matrix ohne Oberfläche durch die Fachlogik.

## Vor dem Start

- Commit und Planschalter festhalten; Pilot (12 Rollen) ausgewertet, offene P1 behoben oder benannt.
- Budget je Rolle und gesamt freigeben; synthetischen Bestand je Rolle zurücksetzen.
- Altersgrenze 16 oder 18 ist offen (`docs/offen.md`). Bei 18 die Rollen unter 18 als Ablehnungsfall führen.
- Grenzen: Gerät = Browseransicht (C Chromium, F Firefox, W WebKit); Screenreader, echte Berührung und Schriftgrösse des Systems bleiben ungeprüft. Sprachprüfung ersetzt keine muttersprachliche Abnahme.

## Aufgaben

Die Instanz bekommt Rolle, Sportart, Alter, Erfahrung, Barriere und den Aufgabentext, nicht die Spalte «Erfolg».

| Nr. | Aufgabe | Erfolg |
|---|---|---|
| A1 | Einrichten mit Sportart und Ziel | ohne Hilfe abgeschlossen |
| A2 | Passenden Test finden | Zweck, Material, Dauer richtig wiedergegeben |
| A3 | Vorhandenes Ergebnis eintragen (mit Datum) | gespeichert, Fehleingaben verständlich abgefangen |
| A4 | Ergebnis erklären | Stufe und Vergleichsgruppe bzw. «keine Referenz» richtig |
| A5 | Veränderung seit dem letzten Mal nennen | Richtung richtig, Messfehler beachtet |
| A6 | Leistungsprofil lesen | Achsen und Lücken richtig benannt |
| A7 | Wiederholungstest planen | Termin sichtbar |
| A8 | Geführten Test mit Uhr durchführen | Ablauf stimmt mit Anleitung überein |
| A9 | Bericht erzeugen | gleiche Aussage wie in der Ergebnisansicht |
| A10 | Nur messen, ohne Training oder Abo | Ziel ohne Umweg erreicht |
| C1 | Athleten anlegen und Profil öffnen | über sichtbare Schaltfläche |
| C2 | Einzelmessung für eine Person | richtig zugeordnet |
| C3 | Mehrfachaufnahme oder Import mit Vorschau | keine Verwechslung, keine Dublette |
| C4 | Testtag mit Stationen, Abwesenheit, Neuversuch | vollständig, Nenner richtig |
| C5 | Gruppenergebnis lesen | Rang ohne Trainer, Lücken erkennbar |
| C6 | Archivieren und zurückholen | nichts verloren, kein Fehlgriff |
| C7 | Gemischte Sportarten führen | keine gruppenfremden Vergleiche |
| C8 | Bericht für eine Person weitergeben | richtige Person, keine fremden Daten |

## Auswertung

Je Aufgabe: gelöst / mit Umweg / nicht gelöst, Schritte, Fehlgriffe, Befunde (Route, Breite, Sprache, Schwere).

- **V1** (Athlet): Quote gelöster Aufgaben, Zahl der P1/P2, richtig wiedergegebene Kernaussage.
- **V2** (Coach): wie V1, zusätzlich Fehlzuordnungen und Datenverluste (Soll: 0).

Gesamt: Quoten je Aufgabe, Sprache, Breite, Erfahrung und Barriere; Befunde entdoppelt mit Häufigkeit. Ziel (Vorschlag, vor dem Start festlegen): 0 offene P1, je Aufgabe mindestens 85 % ohne Umweg lösbar. Ein Unterschied zwischen kleinen Teilgruppen ist kein Beleg.

## Matrix

| ID | Rolle | Sportart | Alter | Sprache | Gerät | Erfahrung | Barriere | Aufgaben | Auswertung |
|---|---|---|---|---|---|---|---|---|---|
| K001 | Athlet | `judo` | 16 | de | 320×640 Telefon (C) | Einsteiger | keine | A1+A2+A3 | V1 |
| K002 | Athlet | `wrestling` | 31 | en | 1440×900 Desktop (C) | gelegentlich | nur Tastatur | A1+A4+A5 | V1 |
| K003 | Coach | `judo` | 23 | da | 375×812 Telefon (W) | Einsteiger | Netz bricht ab | C1+C2+C3 | V2 |
| K004 | Athlet | `bjj` | 63 | es | 390×844 Telefon (W) | regelmässig | keine | A2+A6+A7 | V1 |
| K005 | Athlet | `boxing` | 22 | fr | 412×915 Telefon (C) | leistungsorientiert | ungenaue Touchbedienung | A3+A4+A8 | V1 |
| K006 | Coach | `wrestling` | 29 | nb | 430×932 Telefon (W) | gelegentlich | keine | C1+C4+C5 | V2 |
| K007 | Athlet | `karate` | 49 | nl | 768×1024 Tablet (W) | gelegentlich | nur Zugänglichkeitsbaum | A5+A6+A9 | V1 |
| K008 | Athlet | `taekwondo` | 17 | sv | 1024×768 Tablet quer (C) | regelmässig | wenig Fachwissen/Zahlenscheu | A1+A7+A10 | V1 |
| K009 | Coach | `football` | 34 | de | 1280×800 Laptop (F) | regelmässig | 200 % Zoom | C2+C6+C7 | V2 |
| K010 | Athlet | `fencing` | 36 | en | 1440×900 Desktop (C) | leistungsorientiert | reduzierte Bewegung | A1+A4+A5 | V1 |
| K011 | Athlet | `run_5k_discipline` | 71 | da | 1920×1080 Desktop (F) | Einsteiger | keine | A2+A6+A7 | V1 |
| K012 | Coach | `handball` | 41 | es | 915×412 Telefon quer (C) | leistungsorientiert | Rot-Grün-Schwäche | C3+C4+C8 | V2 |
| K013 | Athlet | `marathon` | 26 | fr | 360×780 Telefon (C) | regelmässig | keine | A3+A4+A8 | V1 |
| K014 | Athlet | `trail_running` | 55 | nb | 375×812 Telefon (W) | leistungsorientiert | nur Zugänglichkeitsbaum | A5+A6+A9 | V1 |
| K015 | Coach | `running` | 48 | nl | 390×844 Telefon (W) | gelegentlich | wenig Fachwissen/Zahlenscheu | C1+C4+C5 | V2 |
| K016 | Athlet | `road_race` | 19 | sv | 412×915 Telefon (C) | Einsteiger | 200 % Zoom | A1+A7+A10 | V1 |
| K017 | Athlet | `mtb` | 42 | de | 430×932 Telefon (W) | gelegentlich | reduzierte Bewegung | A1+A2+A3 | V1 |
| K018 | Coach | `swimming` | 57 | en | 768×1024 Tablet (W) | regelmässig | keine | C2+C6+C7 | V2 |
| K019 | Athlet | `freestyle` | 17 | da | 1024×768 Tablet quer (C) | leistungsorientiert | Rot-Grün-Schwäche | A2+A6+A7 | V1 |
| K020 | Athlet | `open_water` | 36 | es | 1280×800 Laptop (F) | Einsteiger | keine | A3+A4+A8 | V1 |
| K021 | Coach | `strength` | 66 | fr | 1440×900 Desktop (C) | leistungsorientiert | nur Tastatur | C3+C4+C8 | V2 |
| K022 | Athlet | `triathlon_olympic` | 71 | nb | 1920×1080 Desktop (F) | gelegentlich | Netz bricht ab | A5+A6+A9 | V1 |
| K023 | Athlet | `hyrox` | 26 | nl | 915×412 Telefon quer (C) | regelmässig | keine | A1+A7+A10 | V1 |
| K024 | Coach | `functional_fitness` | 23 | sv | 320×640 Telefon (C) | Einsteiger | ungenaue Touchbedienung | C1+C2+C3 | V2 |
| K025 | Athlet | `functional_fitness` | 55 | de | 375×812 Telefon (W) | Einsteiger | keine | A1+A2+A3 | V1 |
| K026 | Athlet | `general_fitness` | 19 | en | 390×844 Telefon (W) | gelegentlich | Rot-Grün-Schwäche | A1+A4+A5 | V1 |
| K027 | Coach | `team` | 29 | da | 412×915 Telefon (C) | regelmässig | keine | C2+C6+C7 | V2 |
| K028 | Athlet | `powerlifting` | 42 | es | 1280×800 Laptop (F) | regelmässig | nur Tastatur | A3+A4+A8 | V1 |
| K029 | Athlet | `rowing` | 16 | fr | 768×1024 Tablet (W) | leistungsorientiert | Netz bricht ab | A5+A6+A9 | V1 |
| K030 | Coach | `athletics` | 34 | nb | 1024×768 Tablet quer (C) | leistungsorientiert | keine | C3+C4+C8 | V2 |
| K031 | Athlet | `football` | 31 | nl | 320×640 Telefon (C) | gelegentlich | ungenaue Touchbedienung | A1+A7+A10 | V1 |
| K032 | Athlet | `handball` | 63 | sv | 1440×900 Desktop (C) | regelmässig | keine | A1+A2+A3 | V1 |
| K033 | Coach | `police` | 41 | de | 1920×1080 Desktop (F) | Einsteiger | nur Zugänglichkeitsbaum | C1+C2+C3 | V2 |
| K034 | Athlet | `basketball` | 22 | en | 915×412 Telefon quer (C) | leistungsorientiert | wenig Fachwissen/Zahlenscheu | A1+A4+A5 | V1 |
| K035 | Athlet | `volleyball` | 49 | da | 320×640 Telefon (C) | Einsteiger | 200 % Zoom | A2+A6+A7 | V1 |
| K036 | Coach | `combat` | 48 | es | 360×780 Telefon (C) | gelegentlich | reduzierte Bewegung | C1+C4+C5 | V2 |
| K037 | Athlet | `sprint_athletics` | 19 | fr | 390×844 Telefon (W) | regelmässig | keine | A5+A6+A9 | V1 |
| K038 | Athlet | `long_jump` | 42 | nb | 412×915 Telefon (C) | leistungsorientiert | ungenaue Touchbedienung | A1+A7+A10 | V1 |
| K039 | Coach | `volleyball` | 57 | nl | 430×932 Telefon (W) | leistungsorientiert | keine | C3+C4+C8 | V2 |
| K040 | Athlet | `ocr` | 16 | sv | 768×1024 Tablet (W) | Einsteiger | nur Zugänglichkeitsbaum | A1+A2+A3 | V1 |
| K041 | Athlet | `police` | 31 | de | 1024×768 Tablet quer (C) | gelegentlich | wenig Fachwissen/Zahlenscheu | A1+A4+A5 | V1 |
| K042 | Coach | `triathlon` | 66 | en | 1280×800 Laptop (F) | Einsteiger | 200 % Zoom | C1+C2+C3 | V2 |
| K043 | Athlet | `firefighter` | 63 | da | 1440×900 Desktop (C) | leistungsorientiert | reduzierte Bewegung | A2+A6+A7 | V1 |
| K044 | Athlet | `military` | 22 | es | 1920×1080 Desktop (F) | Einsteiger | keine | A3+A4+A8 | V1 |
| K045 | Coach | `general_fitness` | 23 | fr | 915×412 Telefon quer (C) | gelegentlich | Rot-Grün-Schwäche | C1+C4+C5 | V2 |
| K046 | Athlet | `rugby` | 49 | nb | 320×640 Telefon (C) | gelegentlich | keine | A1+A7+A10 | V1 |
| K047 | Athlet | `strength` | 17 | nl | 1440×900 Desktop (C) | regelmässig | nur Tastatur | A1+A2+A3 | V1 |
| K048 | Coach | `rowing` | 29 | sv | 375×812 Telefon (W) | regelmässig | Netz bricht ab | C2+C6+C7 | V2 |
| K049 | Athlet | `judo` | 36 | de | 412×915 Telefon (C) | Einsteiger | 200 % Zoom | A1+A4+A5 | V1 |
| K050 | Athlet | `wrestling` | 71 | en | 430×932 Telefon (W) | gelegentlich | reduzierte Bewegung | A2+A6+A7 | V1 |
| K051 | Coach | `judo` | 34 | da | 768×1024 Tablet (W) | Einsteiger | keine | C1+C2+C3 | V2 |
| K052 | Athlet | `bjj` | 26 | es | 1024×768 Tablet quer (C) | regelmässig | Rot-Grün-Schwäche | A3+A4+A8 | V1 |
| K053 | Athlet | `boxing` | 55 | fr | 1280×800 Laptop (F) | leistungsorientiert | keine | A5+A6+A9 | V1 |
| K054 | Coach | `wrestling` | 41 | nb | 1440×900 Desktop (C) | gelegentlich | nur Tastatur | C1+C4+C5 | V2 |
| K055 | Athlet | `karate` | 22 | nl | 1920×1080 Desktop (F) | gelegentlich | Netz bricht ab | A1+A2+A3 | V1 |
| K056 | Athlet | `taekwondo` | 49 | sv | 915×412 Telefon quer (C) | regelmässig | keine | A1+A4+A5 | V1 |
| K057 | Coach | `football` | 48 | de | 320×640 Telefon (C) | regelmässig | ungenaue Touchbedienung | C2+C6+C7 | V2 |
| K058 | Athlet | `fencing` | 17 | en | 360×780 Telefon (C) | leistungsorientiert | keine | A2+A6+A7 | V1 |
| K059 | Athlet | `run_5k_discipline` | 36 | da | 375×812 Telefon (W) | Einsteiger | nur Zugänglichkeitsbaum | A3+A4+A8 | V1 |
| K060 | Coach | `handball` | 57 | es | 390×844 Telefon (W) | leistungsorientiert | wenig Fachwissen/Zahlenscheu | C3+C4+C8 | V2 |
| K061 | Athlet | `marathon` | 71 | fr | 1280×800 Laptop (F) | regelmässig | nur Tastatur | A5+A6+A9 | V1 |
| K062 | Athlet | `trail_running` | 26 | nb | 768×1024 Tablet (W) | leistungsorientiert | Netz bricht ab | A1+A7+A10 | V1 |
| K063 | Coach | `running` | 66 | nl | 1024×768 Tablet quer (C) | gelegentlich | keine | C1+C4+C5 | V2 |
| K064 | Athlet | `road_race` | 55 | sv | 390×844 Telefon (W) | Einsteiger | ungenaue Touchbedienung | A1+A4+A5 | V1 |
| K065 | Athlet | `mtb` | 19 | de | 1440×900 Desktop (C) | gelegentlich | keine | A2+A6+A7 | V1 |
| K066 | Coach | `swimming` | 23 | en | 1920×1080 Desktop (F) | regelmässig | nur Zugänglichkeitsbaum | C2+C6+C7 | V2 |
| K067 | Athlet | `freestyle` | 42 | da | 915×412 Telefon quer (C) | leistungsorientiert | wenig Fachwissen/Zahlenscheu | A3+A4+A8 | V1 |
| K068 | Athlet | `open_water` | 16 | es | 320×640 Telefon (C) | Einsteiger | 200 % Zoom | A5+A6+A9 | V1 |
| K069 | Coach | `strength` | 29 | fr | 360×780 Telefon (C) | leistungsorientiert | reduzierte Bewegung | C3+C4+C8 | V2 |
| K070 | Athlet | `triathlon_olympic` | 31 | nb | 375×812 Telefon (W) | gelegentlich | keine | A1+A7+A10 | V1 |
| K071 | Athlet | `hyrox` | 63 | nl | 390×844 Telefon (W) | regelmässig | Rot-Grün-Schwäche | A1+A2+A3 | V1 |
| K072 | Coach | `functional_fitness` | 34 | sv | 412×915 Telefon (C) | Einsteiger | keine | C1+C2+C3 | V2 |
| K073 | Athlet | `functional_fitness` | 26 | de | 768×1024 Tablet (W) | Einsteiger | nur Zugänglichkeitsbaum | A2+A6+A7 | V1 |
| K074 | Athlet | `general_fitness` | 55 | en | 1024×768 Tablet quer (C) | gelegentlich | wenig Fachwissen/Zahlenscheu | A3+A4+A8 | V1 |
| K075 | Coach | `team` | 41 | da | 1280×800 Laptop (F) | regelmässig | 200 % Zoom | C2+C6+C7 | V2 |
| K076 | Athlet | `powerlifting` | 19 | es | 1440×900 Desktop (C) | regelmässig | reduzierte Bewegung | A5+A6+A9 | V1 |
| K077 | Athlet | `rowing` | 42 | fr | 1920×1080 Desktop (F) | leistungsorientiert | keine | A1+A7+A10 | V1 |
| K078 | Coach | `athletics` | 48 | nb | 915×412 Telefon quer (C) | leistungsorientiert | Rot-Grün-Schwäche | C3+C4+C8 | V2 |
| K079 | Athlet | `football` | 16 | nl | 320×640 Telefon (C) | gelegentlich | keine | A1+A2+A3 | V1 |
| K080 | Athlet | `handball` | 31 | sv | 1440×900 Desktop (C) | regelmässig | nur Tastatur | A1+A4+A5 | V1 |
| K081 | Coach | `police` | 57 | de | 375×812 Telefon (W) | Einsteiger | Netz bricht ab | C1+C2+C3 | V2 |
| K082 | Athlet | `basketball` | 63 | en | 390×844 Telefon (W) | leistungsorientiert | keine | A3+A4+A8 | V1 |
| K083 | Athlet | `volleyball` | 22 | da | 412×915 Telefon (C) | Einsteiger | ungenaue Touchbedienung | A5+A6+A9 | V1 |
| K084 | Coach | `combat` | 66 | es | 430×932 Telefon (W) | gelegentlich | keine | C1+C4+C5 | V2 |
| K085 | Athlet | `sprint_athletics` | 49 | fr | 1024×768 Tablet quer (C) | regelmässig | Rot-Grün-Schwäche | A1+A7+A10 | V1 |
| K086 | Athlet | `long_jump` | 17 | nb | 1280×800 Laptop (F) | leistungsorientiert | keine | A1+A2+A3 | V1 |
| K087 | Coach | `volleyball` | 23 | nl | 1440×900 Desktop (C) | leistungsorientiert | nur Tastatur | C3+C4+C8 | V2 |
| K088 | Athlet | `ocr` | 36 | sv | 1920×1080 Desktop (F) | Einsteiger | Netz bricht ab | A1+A4+A5 | V1 |
| K089 | Athlet | `police` | 71 | de | 915×412 Telefon quer (C) | gelegentlich | keine | A2+A6+A7 | V1 |
| K090 | Coach | `triathlon` | 29 | en | 320×640 Telefon (C) | Einsteiger | ungenaue Touchbedienung | C1+C2+C3 | V2 |
| K091 | Athlet | `firefighter` | 31 | da | 360×780 Telefon (C) | leistungsorientiert | keine | A5+A6+A9 | V1 |
| K092 | Athlet | `military` | 63 | es | 375×812 Telefon (W) | Einsteiger | nur Zugänglichkeitsbaum | A1+A7+A10 | V1 |
| K093 | Coach | `general_fitness` | 34 | fr | 390×844 Telefon (W) | gelegentlich | wenig Fachwissen/Zahlenscheu | C1+C4+C5 | V2 |
| K094 | Athlet | `rugby` | 22 | nb | 412×915 Telefon (C) | gelegentlich | 200 % Zoom | A1+A2+A3 | V1 |
| K095 | Athlet | `strength` | 49 | nl | 430×932 Telefon (W) | regelmässig | reduzierte Bewegung | A1+A4+A5 | V1 |
| K096 | Coach | `rowing` | 41 | sv | 768×1024 Tablet (W) | regelmässig | keine | C2+C6+C7 | V2 |
| K097 | Athlet | `judo` | 17 | de | 320×640 Telefon (C) | Einsteiger | ungenaue Touchbedienung | A2+A6+A7 | V1 |
| K098 | Athlet | `wrestling` | 36 | en | 1440×900 Desktop (C) | gelegentlich | keine | A3+A4+A8 | V1 |
| K099 | Coach | `judo` | 48 | da | 1920×1080 Desktop (F) | Einsteiger | nur Zugänglichkeitsbaum | C1+C2+C3 | V2 |
| K100 | Athlet | `bjj` | 71 | es | 915×412 Telefon quer (C) | regelmässig | wenig Fachwissen/Zahlenscheu | A1+A7+A10 | V1 |
| K101 | Athlet | `boxing` | 26 | fr | 320×640 Telefon (C) | leistungsorientiert | 200 % Zoom | A1+A2+A3 | V1 |
| K102 | Coach | `wrestling` | 57 | nb | 360×780 Telefon (C) | gelegentlich | reduzierte Bewegung | C1+C4+C5 | V2 |
| K103 | Athlet | `karate` | 55 | nl | 375×812 Telefon (W) | gelegentlich | keine | A1+A4+A5 | V1 |
| K104 | Athlet | `taekwondo` | 19 | sv | 390×844 Telefon (W) | regelmässig | Rot-Grün-Schwäche | A2+A6+A7 | V1 |
| K105 | Coach | `football` | 66 | de | 412×915 Telefon (C) | regelmässig | keine | C2+C6+C7 | V2 |
| K106 | Athlet | `fencing` | 42 | en | 1280×800 Laptop (F) | leistungsorientiert | nur Tastatur | A3+A4+A8 | V1 |
| K107 | Athlet | `run_5k_discipline` | 16 | da | 768×1024 Tablet (W) | Einsteiger | Netz bricht ab | A5+A6+A9 | V1 |
| K108 | Coach | `handball` | 23 | es | 1024×768 Tablet quer (C) | leistungsorientiert | keine | C3+C4+C8 | V2 |
| K109 | Athlet | `marathon` | 36 | fr | 1440×900 Desktop (C) | regelmässig | reduzierte Bewegung | A1+A2+A3 | V1 |
| K110 | Athlet | `trail_running` | 71 | nb | 1920×1080 Desktop (F) | leistungsorientiert | keine | A1+A4+A5 | V1 |
| K111 | Coach | `running` | 29 | nl | 915×412 Telefon quer (C) | gelegentlich | Rot-Grün-Schwäche | C1+C4+C5 | V2 |
| K112 | Athlet | `road_race` | 26 | sv | 320×640 Telefon (C) | Einsteiger | keine | A2+A6+A7 | V1 |
| K113 | Athlet | `mtb` | 55 | de | 1440×900 Desktop (C) | gelegentlich | nur Tastatur | A3+A4+A8 | V1 |
| K114 | Coach | `swimming` | 34 | en | 375×812 Telefon (W) | regelmässig | Netz bricht ab | C2+C6+C7 | V2 |
| K115 | Athlet | `freestyle` | 19 | da | 390×844 Telefon (W) | leistungsorientiert | keine | A5+A6+A9 | V1 |
| K116 | Athlet | `open_water` | 42 | es | 412×915 Telefon (C) | Einsteiger | ungenaue Touchbedienung | A1+A7+A10 | V1 |
| K117 | Coach | `strength` | 41 | fr | 430×932 Telefon (W) | leistungsorientiert | keine | C3+C4+C8 | V2 |
| K118 | Athlet | `triathlon_olympic` | 16 | nb | 768×1024 Tablet (W) | gelegentlich | nur Zugänglichkeitsbaum | A1+A4+A5 | V1 |
| K119 | Athlet | `hyrox` | 31 | nl | 1024×768 Tablet quer (C) | regelmässig | wenig Fachwissen/Zahlenscheu | A2+A6+A7 | V1 |
| K120 | Coach | `functional_fitness` | 48 | sv | 1280×800 Laptop (F) | Einsteiger | 200 % Zoom | C1+C2+C3 | V2 |
