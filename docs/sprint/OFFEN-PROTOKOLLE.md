# Offene Protokollfragen (Produktentscheidungen)

Stand 22.12.2026. Aus den Dossiers unter `docs/forschung/dossiers/`, beim Bereinigen der Quellentexte
**nicht** geändert: jede dieser Stellen braucht eine Entscheidung oder eine gelesene Quelle. Nichts davon ist erfunden
oder stillschweigend angeglichen worden.

## Widersprüchliche oder unvollständige Protokolle

1. **`plank_hold`, drei Abbruchregeln nebeneinander** (C02 §6.1): Katalogtext «bis zum ersten sichtbaren Absinken der
   Hüfte, nicht bis zum Abbruch»; `testProcedure.ts` «bis die Position aufgegeben wird», zugleich «ein Absinken der
   Hüfte beendet den Versuch»; `testProcedureLibrary.ts` «gemäß AFT-Regel», «bis maximaler Score bzw. Abbruch».
   Zu entscheiden: eine Regel, danach überall gleich, mit neuer Protokollversion.
2. **`modified_push_up_test`** (C02 §6.5): Katalog und Bibliothek sprechen von «modifizierter Ausgangsposition» und
   «definierter Tiefe», definieren beides aber nicht; keine Zeitgrenze. Zu entscheiden: Protokoll aus einer gelesenen
   Quelle festlegen oder den Test als nicht standardisiert kennzeichnen.
3. **`ruffier_dickson_test`** (C21): `testClassification.ts` führt `dickson_index` auf der Achse Ausdauer, der
   Katalogtext sagt «kein Mass für die Ausdauerleistung». Zu entscheiden: Achse entfernen (ändert Profile mit
   vorhandenen Ergebnissen) oder den Text ändern. Außerdem die Messposition nach den Kniebeugen beschreiben.
4. **`lunge_time`** (C21): Zeit «vom Signal/Bewegungsbeginn» sind zwei verschiedene Größen, der Zielabstand fehlt.
5. **`fencing_endurance_test`** (C21): kein Stufenprotokoll festgelegt. Ohne das bleibt es beim Eigenvergleich.
6. **Kampfsport** (C15 K1–K3, C15b): UFT, JJAPT und SWFT weichen vom Original ab; TAIKT-, KSAT-, TAAA- und
   Silat-Ablauf fehlen; TAAA «Punkte» ohne Rechenweg.
7. **Ausdauer** (C16 §6): Aufwärmen beim `ftp_20min` weicht von der Validierung ab; Wertungsregel beim Beep-Test;
   Wingate-Last, Stufenhöhe im Rampentest und Beckenlänge sind keine Pflichtfelder.
8. **Sprint** (C06 §6.1, C13): Startabstand und Zeitnahme widersprechen sich im Ablauf; Messverfahren wird nicht erfasst.

## Werte, Lasten, Bewertungen

9. **`sled_push`**: «Quellenlast Open: M 152 kg, F 102 kg laut damaliger Tabelle». Laut C19 entspricht das dem
   Regelwerk 26/27, dort inklusive Schlitten. Text und Fundstelle nachführen.
10. **`wall_balls_75`**: Ballgewicht «Quellenball M 6 kg, F 4 kg» nicht gegen das Regelwerk geprüft. Zu entscheiden:
    75er-Test behalten (so jetzt beschrieben) oder zusätzlich die Station mit 100 Wiederholungen anbieten.
11. **`wbgt_c` und `hsr_distance_m`**: Schwellen (>28 °C, >19 bzw. >23 km/h) verweisen auf eine nicht benannte «Quelle».
    Es sind keine Leistungsnormen; Fundstelle nachtragen oder Zahl streichen.
12. **`bike_threshold_score`, `swim_technique_score`** (C16 §6.2): 0–100 auf selbst gesetzten Spannen ohne Kollektiv.
    Vorschlag im Dossier: sperren, bis belegt.
13. **Kraftdreikampf** (C19 §4.1): Vergleich «Wettkampffeld» erst nach Zweitlesung und Entscheidung; der Lückentext
    nennt jetzt nur, warum kein Vergleich hinterlegt ist.
14. **Lückeneinträge ohne `testSlugs`** in `references.ts` (in der Oberfläche nicht sichtbar) nennen noch Zahlen aus
    nicht benannter Quelle (Fechten Reaktions- und Shuttlezeit, Pencak Silat); der Shuttle-Eintrag kennt
    `shuttle_5x5m` nicht.

## Zuordnungen

15. **Judo** (C15 K6, K7): `grip_hang_time` steht als «Judogi-Grip-Tests»; `gi_grip_hang` und `judogi_chin_up_hold`
    beschreiben denselben Test.
16. **Tactical** (C20 §6): US-Army-Disziplinen sind in den Profilen `police`, `military`, `special_forces` jetzt als
    solche benannt. Offen: ob sie im Polizeiprofil bleiben, und getrennte Profile je Land bzw. Organisation.
17. **`shuttle_4x10m`** (C11): keine Ablaufbeschreibung; der Verweis auf HELENA ist gestrichen, ein Protokoll fehlt.
