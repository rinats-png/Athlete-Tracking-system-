# Gezielte Suche nach Vergleichswerten für neun Tests

Stand 23.12.2026. KI-Lesung; freigegeben ist damit nichts. Anlass: Tests ohne Norm, Datensatz und Orientierung.

**Ergebnis: keine frei nutzbare Norm und derzeit keine verwendbare Orientierung.** Die einzige Kandidatin (30-15 IFT, Fussballerinnen) bleibt vorerst nur Fundstelle, siehe Berichtigung unten.

| Test | Ergebnis | Quellen |
|---|---|---|
| `ift_30_15` | nur Fundstelle, siehe Berichtigung unten | 10.1007/s40279-025-02251-0, CC BY 4.0 |
| `ruffier_dickson_test` | weglassen: nur Ruffier-Index statt Dickson, Kniebeugenzahl, Zeit und Pulsmessung nicht beschrieben, eine Universität | 10.3390/life16091520, CC BY 4.0 |
| `run_1_5_mile` | nur Verweis: drei Perzentilarbeiten mit Polizeikräften über 2,4 km, keine freie Lizenz bekannt, nur Kurzfassung gelesen | 10.1519/JSC.0000000000004885, 10.1519/JSC.0000000000003853, 10.1519/JSC.0000000000003534 |
| `ramp_test_bike` | anderes Protokoll (steile Rampe in 10-s-Stufen) | 10.1007/s00421-019-04255-x (nur Kurzfassung) |
| `chin_up_max_reps` | anderes Protokoll (Obergriff, Schulkinder, 1985) | ERIC ED291714 |
| `ski_erg_1000m` | anderes Protokoll (Station im HYROX-Wettkampf), Rechte an den Rohdaten ungeklärt | 10.3389/fphys.2026.1847569 |
| `critical_power_test`, `swim_css_test`, `rope_skipping_3min` | nichts gefunden | |

Gesucht in Europe PMC, PubMed, DataCite (Zenodo, Figshare, Dryad, Mendeley) und im Web, auch auf Spanisch, Portugiesisch und Französisch. Nicht lesbar waren mehrere Berichte im DTIC-Archiv (Abruf verweigert). Ein leeres Ergebnis heisst «hier nicht gefunden», nicht «gibt es nicht».

## 30-15 IFT: geprüft, vorerst nicht verwenden

**Berichtigung vom 23.12.2026.** Die erste Fassung dieses Berichts schlug den Wert als Orientierung vor. Das ist zurückgezogen:

1. Die Metaanalyse schliesst drei Studien ein, die inzwischen zurückgezogen sind (PMID 38045739, 33919800, 38556845; an PubMed und am Literaturverzeichnis nachgeprüft). Beide Lesungen hatten nur den Rückzugsstatus der Metaanalyse selbst geprüft. Welche Studie in welches Teilergebnis einging, ist nicht veröffentlicht. Für den 30-15 IFT ist eine Beteiligung nicht nachgewiesen, aber auch nicht ausgeschlossen. So stand es schon in `zweitlesung/entscheide.md`.
2. Die Personenzahl für diesen Test fehlt. Nach der Regel der App gilt eine solche Gruppe als zu klein.

Neu zu prüfen, wenn die Liste der elf Studien ohne die zurückgezogenen und die Personenzahl vorliegen. Die folgenden Angaben sind nur der Beleg der Lesung, keine Freigabe.

Compton H, Lovell R, Scott D et al. (2026), Benchmarking the physical performance qualities in women's football: a systematic review and meta-analysis across the performance scale, Sports Med 56:127–155, CC BY 4.0. Eine Korrektur (10.1007/s40279-025-02337-9) betrifft diesen Wert nicht; die Metaanalyse selbst ist nicht zurückgezogen. Die Zeile aus Tabelle 3 ist zweimal am Original geprüft, die Angaben aus den Ergänzungen einmal.

| Grösse | Wert | Fundstelle |
|---|---|---|
| Mittel der Endgeschwindigkeit | 18,0 km/h (90-%-KI 16,8–19,2) | Tabelle 3 |
| Vorhersageintervall | 14,5–21,5 km/h | Tabelle 3 |
| gepoolte Streuung innerhalb der Gruppen | 1,1 km/h (90-%-KI 0,8–1,5) | Tabelle 3 |
| Umfang | 44 Schätzungen, 32 Gruppen, 11 Studien | Tabelle 3 |
| Unterschiede zwischen den Studien | I² 89,1 % | Tabelle S5 |

Auflagen, falls der Wert später verwendbar wird:

1. Nur Frauen, nur Fussball. Nicht auf Männer oder andere Sportarten übertragen.
2. Nur das Mittel zeigen (Methode `mean`). Kein Rang, kein Perzentil, keine Stufe: Die Streuung gilt innerhalb einer Gruppe, die Studien unterscheiden sich untereinander stärker.
3. Das Vorhersageintervall ist eine Spanne von Studienmitteln, kein Normalbereich einer Person.
4. Anzeige ab 18 Jahren ist eine **Hausregel**. Die Quelle verlangt nur ein Gruppenmittel ab 16 und nennt keine Werte je Alter.
5. Die Zahl der Spielerinnen für diesen Test nennt die Quelle nicht. Die Gesamtzahl der Arbeit gilt für alle Fähigkeiten zusammen und darf hier nicht stehen.

Die Quelle spricht selbst von «normative benchmarking data». Das gilt der Arbeit insgesamt; als Normvergleich (Art A) reicht es wegen der Unterschiede zwischen den Studien nicht.

Offen: Die Metaanalyse nennt die elf Studien nicht einzeln. Drei wahrscheinlich enthaltene Arbeiten haben denselben Ablauf wie die App (40 m, Start 8 km/h, Stufen zu 0,5 km/h). Bei den übrigen sind Ablauf und Untergrund ungeprüft.
