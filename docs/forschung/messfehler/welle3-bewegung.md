# Messfehler, Nachsuche: Bewegung, Gleichgewicht, Kampfsport, Sprung und Schnelligkeit

Stand 23.12.2026. Ergänzt [messfehler.md](messfehler.md), ersetzt es nicht. Einzelwerte, Fundstellen und Ablehnungen: [welle3-bewegung.json](welle3-bewegung.json).
**KI-Lesung, keine menschliche Fachprüfung, nichts freigegeben, kein Einbau.** Die tragenden Werte wurden zweimal gelesen, dann am Original entschieden.

## Ergebnis

Bearbeitet: 50 Tests und Messgrössen. **Ohne Änderung an der App ist kein neuer Wert nutzbar.** Sieben Werte für fünf Messgrössen tragen, sobald die App die genannte Variante kennt.

| Messgrösse und Variante | Messfehler einer Messung | Schwelle gegen einen einzelnen Vorwert | Gruppe | Quelle |
|---|---|---|---|---|
| `vertical_jump_reach`, aus dem Stand, Kreide an der Wand | 0,97 cm, gedruckt | 2,7 cm | Rugby U19, männlich, 16–18 J., n = 41 | [10.17159/2078-516x/2021/v33i1a12220](https://doi.org/10.17159/2078-516x/2021/v33i1a12220) |
| `countermovement_jump`, Kraftmessplatte, Impulsverfahren | 1,3 cm, abgeleitet | 3,6 cm | Elite Australian Football, weiblich, 16–31 J., n = 26 | [10.1016/j.jsams.2025.09.004](https://doi.org/10.1016/j.jsams.2025.09.004) |
| `sit_and_reach_cm`, Bestwert aus 2 | 1,42 cm, gedruckt | 3,9 cm | Rugby U19, männlich, 16–18 J., n = 41 | wie Reichhöhe |
| `sit_and_reach_cm`, Mittel aus 3 | 2,27 cm, gerechnet (gedruckt 1,62) | 6,3 cm | Studierende, 17–27 J., n = 40 | [10.3389/fphys.2022.911240](https://doi.org/10.3389/fphys.2022.911240) |
| `ankle_dorsiflexion_deg`, Ausfallschritt, Knie gebeugt | 1,89°, gedruckt | 5,2° | Gesunde, 19–24 J., n = 32 | [10.7717/peerj.11977](https://doi.org/10.7717/peerj.11977) |
| `ankle_dorsiflexion_deg`, Ausfallschritt, Knie gestreckt | 3,2°, gedruckt | 8,9° (gedruckt 7,6, falsch) | ohne Diabetes, 22–41 J., n = 30 | [10.1186/s12891-018-2113-8](https://doi.org/10.1186/s12891-018-2113-8) |
| `shoulder_rom_deg`, nur passive Innenrotation bei 90° Abduktion | 5,84°, aus Rohdaten (gedruckt 4,8) | 16,2° | Beschwerdefreie, 18–60 J. (Untergrenze gesetzt), n = 26 | [10.1186/s40945-020-00084-w](https://doi.org/10.1186/s40945-020-00084-w) |

Schwelle: 1,96 · √2 · Messfehler. Wo gedruckte Zahlen sich widersprechen, gilt der grössere, vorsichtigere Wert. Alle sieben gelten nur bei gleichem Prüfer.
Eine unbeteiligte Prüfung hat die Zahlen an den Originalen nachgerechnet; die Schulter wurde zweimal unabhängig aus den Rohdaten gerechnet.

## Was die App vorher braucht

1. `PublishedError` muss Methode und Variante prüfen. Heute prüft `publishedErrorFor` beides nicht; ein Wert für die Kraftmessplatte würde auch auf eine Matte angewendet.
2. Screeningwerte unter den Beobachtungswerten haben heute kein Urteil über Veränderung und keine Felder für Seite, Richtung, Kniestellung, Ausführung, Bestwert oder Mittel, Prüfer.
3. Beim Counter Movement Jump: Rechenweg der Platte speichern; entscheiden, ob der Wert auf andere Sportarten übertragen werden darf. Bis dahin greift er für niemanden.

## Kein Wert

- **Kampfsport, 22 Tests:** kein tragender Messfehler. Bester Kandidat für `gi_grip_hang` und die Judogi-Klimmzüge: 10.12659/AOB.883023 (n = 20, 24 h), Lizenz ungeklärt.
- **Handballstudie 10.1016/j.jsams.2024.11.008:** Squat Jump und Counter Movement Jump wären fachlich mit Auflage brauchbar. Verzeichnisse nennen CC BY 4.0, das PDF «All rights are reserved»: nur Verweis, bis ein Mensch die Lizenzzeile auf der Verlagsseite angesehen hat. Näheres: [HANDBALL-HOUTKAMP.md](../HANDBALL-HOUTKAMP.md).
- **Sprint 10 und 20 m:** Start oder Auslösung der Zeit nicht beschrieben. **T-Test, Illinois, 5-10-5, 30 m, Medizinballstoss, Standweitsprung:** nichts Tragendes.
- **Y-Balance der Beine:** Die einzige passende Studie ([10.3390/sports9070100](https://doi.org/10.3390/sports9070100)) widerspricht sich rechnerisch; je nach Rechenweg 2,21 bis 2,53 Prozentpunkte. In der Schlussprüfung abgelehnt.
- **Übrige Beobachtungswerte** (FMS, Oberkörper-Y-Balance, SEBT, Storchenstand, Flamingo, Stabilitätsindex, Gelenksinn, Schulterverhältnis, Schulterblatt): nichts Tragendes.
- **Korrektur zu messfehler.md:** Die AFLW-Testbatterie 2025 enthält keinen Standweitsprung; dieser offene Kandidat entfällt. Ihre gedruckten Messfehler sind zu klein und dürfen nicht übernommen werden.
- **Nicht erneut gesucht** wurden 18 seltener genutzte Tests (Feld `nicht_neu_gesucht`); dort gilt der Stand vom 22.12.

## Abstand bis zur Wiederholung

Ein allgemeiner Abstand für alle Leistungstests ist nicht belegt. Der Abstand zwischen zwei Terminen einer Zuverlässigkeitsstudie ist keine Empfehlung und wird nicht so verwendet.

- **Kraft und Schnellkraft:** Das Australian Institute of Sport nennt in seinen «National Protocols for the Assessment of Strength and Power» (Version 3, Abschnitt 2.3) ausdrücklich
  einen Mindestzeitraum, um eine echte Leistungsveränderung zu beurteilen. Er stützt die Grössenordnung der 42 Tage in der App (`DEFAULT_RETEST_DAYS`), aber nur als Untergrenze und nur für
  Tests wie Squat Jump, Counter Movement Jump und Drop Jump. Institutionsempfehlung ohne Studienbeleg; Rechte CC BY-NC-ND 4.0, deshalb nur Verweis. Fund der Sitzung für Kraft und Ausdauer.
- **Alle übrigen Testarten** (Sprint, Richtungswechsel, Kampfsport, Beweglichkeit, Gleichgewicht): keine Empfehlung gefunden. Vorschlag: die 42 Tage als Voreinstellung von KYDON kennzeichnen.
- Sonst nur Vorgaben für enge Zwecke, etwa jährliche Diensttests oder wöchentliche leichte Herzfrequenztests.
- Die Suche ist unvollständig: mehrere Handbücher und Positionspapiere waren nicht frei lesbar (Feld `abstaende`).
