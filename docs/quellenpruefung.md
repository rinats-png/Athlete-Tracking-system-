# Quellenprüfung der Trainingsregeln

Stand: 5. Oktober 2026. Für die fachkundige Person: jede Quelle, die eine Regel des Registers (`src/data/trainingRules.ts`) trägt, mit Verweis, DOI-Link und der Frage, was im Volltext zu prüfen ist. **Keine Regel gilt als geprüft, solange nicht jede ihrer Quellen im Volltext gelesen ist** (`fullTextChecked`) und eine Fachperson mit Namen und Datum zugestimmt hat. Bisher gelesen wurden nur Abstracts.

Zum Zugang: Ich kann hier nicht prüfen, ob ein Volltext frei verfügbar ist. «Open Access» steht nur dort, wo der Verlag grundsätzlich offen veröffentlicht (MDPI, Frontiers); sonst «über Verlag oder Bibliothek».

## Quellen

| Kennung | Quelle | DOI | Zugang | Trägt die Regel(n) | Volltext gelesen |
|---|---|---|---|---|---|
| `helgerud_2007` | Helgerud J, Høydal K, Wang E, et al. (2007). Aerobic high-intensity intervals improve VO₂max more than moderate training. Med Sci Sports Exerc 39(4):665-71. | [10.1249/mss.0b013e3180304570](https://doi.org/10.1249/mss.0b013e3180304570) | über Verlag oder Bibliothek, Open-Access-Status nicht geprüft | 4×4-Intervalle (VO₂max) | nein |
| `rst_meta_2023` | Thurlow F, et al. (2024). Effects of Repeated-Sprint Training on Physical Fitness and Physiological Adaptation in Athletes. Sports Med. | [10.1007/s40279-023-01959-1](https://doi.org/10.1007/s40279-023-01959-1) | über Verlag oder Bibliothek, Open-Access-Status nicht geprüft | Wiederholte Sprints 30 m | nein |
| `acsm_2026` | Currier BS, et al. (2026). ACSM Position Stand: Resistance Training Prescription for Muscle Function, Hypertrophy, and Physical Performance in Healthy Adults. Med Sci Sports Exerc. | [10.1249/MSS.0000000000003897](https://doi.org/10.1249/MSS.0000000000003897) | über Verlag oder Bibliothek, Open-Access-Status nicht geprüft | Maximalkraft, Power (30–70 % 1RM) | nein |
| `combat_strength_2023` | Cid-Calfucura I, et al. (2023). Effects of Strength Training on Physical Fitness of Olympic Combat Sports Athletes. Int J Environ Res Public Health. | [10.3390/ijerph20043516](https://doi.org/10.3390/ijerph20043516) | Open Access (MDPI) | Maximalkraft, Power (30–70 % 1RM) | nein |
| `combat_plyo_2023` | Ojeda-Aravena A, et al. (2023). Plyometric-Jump Training on Physical Fitness of Combat Sport Athletes. Sports (Basel). | [10.3390/sports11020033](https://doi.org/10.3390/sports11020033) | Open Access (MDPI) | Plyometrie Kampfsport | nein |
| `concurrent_2024` | Huiberts RO, et al. (2024). Concurrent Strength and Endurance Training: impact of sex and training status. Sports Med. | [10.1007/s40279-023-01943-9](https://doi.org/10.1007/s40279-023-01943-9) | über Verlag oder Bibliothek, Open-Access-Status nicht geprüft | (nur Hinweis zur Studienlage, keine Dosis) | nein |
| `concurrent_umbrella_2026` | Held S, et al. (2026). Maximizing Adaptations in Concurrent Training: An Umbrella Review of Meta-analyses. Sports Med. | [10.1007/s40279-026-02401-y](https://doi.org/10.1007/s40279-026-02401-y) | über Verlag oder Bibliothek, Open-Access-Status nicht geprüft | (nur Hinweis zur Studienlage, keine Dosis) | nein |
| `heavy_strength_cyclists_2025` | Llanos-Lagos C, et al. (2025). Heavy strength training effects on physiological determinants of endurance cyclist performance. Eur J Appl Physiol. | [10.1007/s00421-025-05883-2](https://doi.org/10.1007/s00421-025-05883-2) | über Verlag oder Bibliothek, Open-Access-Status nicht geprüft | Maximalkraft | nein |
| `hyrox_demand_2025` | Brandt T, et al. (2025). Acute physiological responses and performance determinants in Hyrox. Front Physiol. | [10.3389/fphys.2025.1519240](https://doi.org/10.3389/fphys.2025.1519240) | Open Access (Frontiers) | (nur Hinweis zur Studienlage, keine Dosis) | nein |
| `hift_scoping_2025` | Villarroel López P, Juárez Santos-García D. (2025). HIFT in Hybrid Competitions: A Scoping Review of Performance Models and Physiological Adaptations. J Funct Morphol Kinesiol. | [10.3390/jfmk10040365](https://doi.org/10.3390/jfmk10040365) | Open Access (MDPI) | (nur Hinweis zur Studienlage, keine Dosis) | nein |

## Was je Regel zu prüfen ist

| Regel | Quellen | Fragen an den Volltext |
|---|---|---|
| 4×4-Intervalle (`vo2_4x4`) | Helgerud 2007 | Stimmt die Dosis (4 × 4 min bei 90–95 % HFmax, 3 min Pause) mit der Studie? Die Probanden waren moderat trainierte gesunde Männer: reicht das für Kampfsportler und Hybridathleten (Übertragung)? |
| Wiederholte Sprints (`rst_30m`) | Thurlow et al. (Meta-Analyse) | Welche Streckenlängen, Wiederholungen, Pausen und Frequenzen nennt die Meta-Analyse als wirksam? Gilt das für Kampfsport? |
| Maximalkraft (`max_strength_80`) | ACSM Position Stand 2026, Cid-Calfucura 2023, Llanos-Lagos 2025 | Intensität, Sätze und Frequenz; Trainingsalter; Übertragbarkeit auf Kampfsport und Hybrid. |
| Power 30–70 % (`power_30_70`) | ACSM 2026, Cid-Calfucura 2023 | Lastbereich für Power und ob er für die Disziplinen belegt ist. |
| Plyometrie (`plyo_combat`) | Ojeda-Aravena 2023 | Welche Sprungformen, Kontakte je Einheit und Dauer; nur Kampfsport. |
| Hinweise zur Studienlage (keine Dosis) | Huiberts 2024, Held 2026 (Concurrent Training), Brandt 2025, Villarroel López 2025 (Hyrox, HIFT) | Stimmen die Aussagen der Hinweistexte («Abstand zwischen den Reizen», «keine Stationsdosis»)? |

## Eine Quelle ohne DOI im Register: behoben

Helgerud 2007 hatte im Register keinen DOI. Nachgetragen nach PubMed (PMID 17414804): [10.1249/mss.0b013e3180304570](https://doi.org/10.1249/mss.0b013e3180304570). Das ist nur der Verweis; der Volltext ist weiter nicht gelesen.

## Wie eine Regel «geprüft» wird

1. Fachperson liest alle Quellen der Regel im Volltext und prüft Dosis, Zielgruppe, Grenzen (die Grenzen stehen im Register je Regel).
2. Im Register: `fullTextChecked: true` je gelesener Quelle, `review: { state: 'reviewed', reviewer, reviewedOn, note }` an der Regel. Das setzt der Inhaber oder ich auf ausdrückliche Anweisung; ohne beides lässt `validateRegistry` die Regel nicht durch.
3. Erst dann zeigt der Betrieb ohne Vorschauschalter die Regel (`VITE_TRAINING_PLAN=live`).

## Online-Prüfung vom 28. Oktober 2026 (Kamera, Zielpace, Reaktionszeit, Posenmodell)

Geprüft mit Websuche, PubMed und — wo erreichbar — dem Originaldokument. Viele
Verlagsseiten (powerlifting.sport, link.springer.com, jstor.org, biorxiv.org)
waren aus dieser Umgebung **nicht** erreichbar; dort stützt sich der Befund auf
Suchauszüge. **Kein Prüfstatus wurde geändert**: alles bleibt `unreviewed` bzw.
Vorschau, `fullTextChecked` bleibt `false`, bis eine Fachperson den Volltext
gelesen und mit Name und Datum abgezeichnet hat.

| Quelle | Vollständige Angabe | Bestätigt | Abweichung / Folge |
|---|---|---|---|
| IPF, Kniebeugentiefe (`src/data/cameraExercises.ts`) | International Powerlifting Federation: Technical Rules Book 2026 (Datei vom 1. Januar 2026; laut Schiedsrichterunterlage gültig ab 1. März 2026), Squat, Rules of Performance. https://www.powerlifting.sport/rules/codes/info/technical-rules | Wortlaut «the lifter must bend the knees and lower the body until the top surface of the legs at the hip joint is lower than the top of the knees», gleich in den Fassungen 2021, 2024, 2026 (Suchauszüge; Fassung 2026, Version 3, später am PDF gelesen, fachlich nicht abgezeichnet). Die Änderung 2026 betrifft die Hantelablage, nicht die Tiefe. | Code sagte «Hüftfalte» (Trainersprache) — `rule`, Quelle und Grenzen auf den Wortlaut berichtigt. Die Näherung über Gelenkmitten bleibt unvermessen; die App nennt sie darum ohne Wettkampf-Etikett und kennzeichnet sie als KYDON-Regel. |
| Riegel 1981 (`src/data/paceRules.ts`, Formelregister `run_race_riegel`) | Riegel PS (1981). Athletic Records and Human Endurance. American Scientist 69(3):285–290. PubMed 7235349 (ohne DOI); https://www.jstor.org/stable/27850427 | Angabe, Band, Heft, Seiten (PubMed). Potenzgesetz t = a·x^b über Weltrekorde; Gültigkeit für etwa 3,5–230 min (Sekundärquellen). | **Abweichung, am 28.10.2026 umgesetzt (Entscheidung des Auftraggebers: je Gruppe; `domain/riegel.ts`):** Riegels Tabelle 1 nennt je Gruppe eigene Exponenten (Lauf Männer 1,07732, Frauen 1,08283, Männer über 40 1,05352; wiedergegeben in Drake J. 2022, «Modelling human endurance: Power laws vs critical power», bioRxiv, doi:[10.1101/2022.08.31.506028](https://doi.org/10.1101/2022.08.31.506028)). 1,06 ist die gebräuchliche Näherung (Riegel, Runner's World 1977) und steht so nicht im Aufsatz. Ohne Geschlechtsangabe bleibt 1,06; Frauen ab 40 bekommen den Wert der Frauen (keine eigene Gruppe in der Tabelle). URL (JSTOR) und eine Grenze im Datensatz ergänzt. |
| Deary, Liewald & Nissan 2011 (`docs/reaktionszeit.md`, `src/domain/reactionTime.ts`) | Deary IJ, Liewald D, Nissan J (2011). A free, easy-to-use, computer-based simple and four-choice reaction time programme: the Deary-Liewald reaction time task. Behav Res Methods 43(1):258–268. doi:[10.3758/s13428-010-0024-1](https://doi.org/10.3758/s13428-010-0024-1), PubMed 21287123 | Angabe (PubMed; kein PMC-Volltext). 150 Personen, 18–80 Jahre. 8 Übungs- und 20 Testdurchgänge (einfach), 8 und 40 (Wahl) — aus Auszügen des Aufsatzes. | Abstand 1–3 s nur sekundär belegt (Inquisit-Handbuch «target delays 1000–3000 ms»); im Code unverändert, zum Gegenlesen offen. |
| MediaPipe Pose Landmarker «lite»/«full» (`docs/laufanalyse-app.md`, `docs/kamera-zaehler.md`, `public/third-party-notices.txt`) | Google: Model Card BlazePose GHUM 3D, 16. April 2021 (Bazarevsky, Grishchenko, Bazavan). https://storage.googleapis.com/mediapipe-assets/Model%20Card%20BlazePose%20GHUM%203D.pdf — **am Original gelesen** | Apache License 2.0; eine Person; nicht weiter als etwa 4 m; Kopf sichtbar; keine metrische Tiefe; nicht für lebenswichtige Entscheidungen. PDJ (PCK@0,2, 2D) an 1400 Telefonfotos aus 14 Regionen: lite 87,0 %, full 91,8 %, heavy 94,2 %. | Drittanbieterhinweis nannte den Hantelweg als MediaPipe-Nutzer — berichtigt (der Hantelweg nutzt kein Modell). Die 4-m-Grenze fehlt im Aufnahmehinweis der Laufanalyse (offen, 8 Sprachen). Die Karte widerspricht sich bei «lite» nach Geschlecht (Text 83,7 %, Tabelle 87,6 %). |
