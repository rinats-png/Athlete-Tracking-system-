# Beobachtungswerte für Auswertungsart C (Orientierung an veröffentlichten Werten)

Stand 23.12.2026. Vorbereitung für `cloud/b-bewertung`, kein Einbau. **Nicht freigegeben:** Der [Betreiberentscheid vom 23.12.](../../masterauftraege/08-BETREIBERENTSCHEIDUNGEN-2312.md), Abschnitt 2, spricht nur von den 161 Tests und deckt Beobachtungswerte nicht. Kein Einbau, bis der Betreiber geantwortet hat; die Werte bleiben in `wartend/`.
Voraussetzung laut Koordination: passende Quelle, passende Gruppe, freie Rechte. Alle Werte sind nur durch KI geprüft.

**Gezeigt würde:** der veröffentlichte Median, die Gruppe, ihre Grösse, die Quelle und der Unterschied im Messablauf. **Nie:** Note, Rang, Perzentil der Person, «besser/schlechter», Ampel, Aussage
über Verletzungsrisiko. Bei `publiziert_zeigen: quartile` und `median` bleibt es für Beobachtungswerte trotzdem beim Median.

## Je Messgrösse

| Messgrösse | Gruppen | Quelle und Rechte | Was die App dafür erst wissen muss | Vorbereitet |
|---|---|---|---|---|
| `y_balance_composite` | 7 Kadergruppen Junioren (Basketball 3x3, Turnen, Eishockey, Volleyball) | CC BY 4.0 | Mittel aus linkem und rechtem Bein; Sportart und Juniorenkader | ja, `werte/` |
| `uq_y_balance_pct` | 7 Alters- und Geschlechtsgruppen, 10 bis 17 Jahre, je Arm | CC BY 4.0 | reichender Arm; Armlänge ab dem siebten Halswirbel | ja, `wartend/` |
| `fms_total` | Sportstudentinnen Polen, Studentensportlerinnen Iran, Eishockeyprofis Polen | CC BY 4.0 | nichts Zusätzliches am Wert; die Gruppe muss passen | ja, `wartend/` |
| `shoulder_rom_deg` | Militärkadetten, Tennis-Kader Jugend | CC BY 2.0 und 4.0 | Richtung, Seite, aktiv oder passiv, Position des Arms | erst nach Schemaänderung |
| `sit_and_reach_cm` | Norwegen 20 bis 64 Jahre, Basketball Portugal 13 bis 15 Jahre | CC0, CC BY 4.0 | Nullpunkt an der Fusssohle, siehe [VARIANTE-SIT-AND-REACH.md](VARIANTE-SIT-AND-REACH.md) | erst nach Schemaänderung |
| übrige neun (`sebt_composite_pct`, `stork_balance_s`, `flamingo_falls`, `stability_index`, `ankle_dorsiflexion_deg`, `shoulder_er_ir_ratio`, `shoulder_jps_deg`, `jps_knee_deg`, `lateral_scapular_slide_cm`) | keine | keine passende freie Quelle | – | nein |

## Hindernis

Ein Beobachtungswert speichert heute nur Zahl, Datum, Gerät und eine Notiz als freien Text. Seite, Richtung und Ausführung fehlen. Ohne diese Angaben darf die App nicht wählen, mit welcher Gruppe sie vergleicht.
Ohne Schemaänderung zulässig ist deshalb höchstens der FMS; bei der Y-Balance nur, wenn die Eingabe vorher fragt, ob das Mittel beider Beine beziehungsweise welcher Arm gemeint ist.

## Regeln für den Einbau, falls er freigegeben wird

1. Gruppe nur zeigen, wenn Geschlecht und Alter (oder das gedruckte mittlere Alter) passen und die Person die übrigen Merkmale bestätigt. Kein Ersatz durch die «nächstliegende» Gruppe.
   Altersspannen, die wir aus Mittel ± 2 Standardabweichungen bilden, sind sichtbar als Festlegung von KYDON gekennzeichnet (beim FMS die beiden Frauengruppen: 19 bis 24 und 16 bis 28 Jahre).
2. Die Merkmale stehen immer neben dem Wert, bei der Y-Balance auch «Mittel aus links und rechts».
3. Gruppen unter 50 Personen tragen den Hinweis auf die kleine Stichprobe.
4. `beobachtungswert: true` bleibt gesetzt. Es bedeutet ab jetzt: nie Auswertungsart A oder B, höchstens C.
5. Die vier Dateien unter `wartend/` wechseln erst mit dem Einbau nach `werte/`; bis dahin bleibt `publiziert_zeigen: keine`.
