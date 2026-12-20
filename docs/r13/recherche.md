# R13.2 – Erweiterte Datensatzrecherche (Agent R13-R)

Stand: 20.12.2026 · Abrufdatum aller Einträge: **20.12.2026** · Basis: `kydon-redesign` @ `0f73b1a`
Maschinenlesbar: [`recherche.json`](recherche.json) (Schema `kydon.quelle.v1`, 30 Einträge).

**Es wurden nur Metadaten gelesen** (Repositoriums-APIs, Registereinträge, README-Dateien unter 100 kB). Kein
Datensatz wurde geladen; das übernimmt R13-D nach dieser Liste. Keine Anmeldung, keine Zustimmung zu Bedingungen,
nichts Kostenpflichtiges. Das ist **keine Rechtsauskunft**, sondern Buchführung darüber, was am Originaleintrag steht.

Nicht erneut bearbeitet: die verbindlichen Quellen A–L (R13-D) und die in `docs/r12/referenzdatensaetze.md`
bewerteten Einträge (UI-PRMD, AddBiomechanics, Fukuchi, OpenCap, BioCV, Fit3D, Fitness-AQA, FLAG3D, QEVD,
RepCount, Human3.6M, AMASS, MoVi …). Ausnahme MM-Fit: R12 führte es als «U», der Zenodo-Eintrag der Videos trägt
inzwischen CC BY 4.0 (siehe Rang 2).

---

## 0. Ergebnis in Kürze

1. **Neu und sofort zulässig (CC BY 4.0 / CC0), mit unabhängiger Referenz:** 9 Datensätze mit Rang P. Am
   wertvollsten ist **Rang 1 – Kurzhantel-Kniebeugen bis zur Ermüdung** (Zenodo 23979972, 129 MB): 11 Personen,
   Protokoll 9 × 15 Wiederholungen, OptiTrack-Marker 100 Hz, zwei Kraftmessplatten und **Start-, Tiefpunkt- und
   Endzeit jeder Wiederholung** – eine unabhängige Referenz für Zählung und Segmentierung.
2. **Einzige CC-BY-Quelle mit echten Trainingsvideos von Kraftübungen:** MM-Fit-Videos (Zenodo 7672767, 39 GB,
   10 Übungen). Die Wiederholungsmarken liegen in einem Archiv **ohne Lizenz** → Marken «Freigabe nötig»,
   Videos nutzbar, eigene Annotation als Ersatz (R13.6).
3. **Video + Mocap + Wiederholungssegmentierung gibt es – aber nur nicht kommerziell:** REHAB24-6,
   REHAB26-ViewAngles, SUMediPose (Video + Vicon, 7 Kraftübungen, 6 Kameras), Landmine-Press-Video gegen GymAware.
   Alle **«Freigabe nötig»**.
4. **Hantelgeschwindigkeit:** weiterhin **keine** offen lizenzierte Quelle mit Video *und* Linearwegaufnehmer.
   Nächstliegend: ScienceDB 37242 (Video vs. GymAware, CC BY-NC → Freigabe nötig) und eine kleine
   Bankdrück-App-Validierung mit ungeklärter Lizenz.
5. **Sprung:** zwei offene Drop-Jump-Referenzen mit Kraftmessplatte (Zenodo 25172972 CC BY, ScienceDB 09412 CC0),
   eine Kniebeugen-Kraft-Zeit-Sammlung mit Phasengrenzen (Zenodo 23556259, **Embargo bis 21.10.2027**).
6. **Gesperrt:** IEEE DataPort (Abo nötig), FatigueFit4 (Eintrag entfernt, HTTP 410), CFRep (keine Lizenz),
   MMSx-SCAN (unplausibel).

## 1. Methode

**Suchabstraktion** (neu, wiederverwendbar, ohne neue Abhängigkeiten): `tools/motion-validation/sources/suche/`

| Datei | Zweck |
|---|---|
| `suche.mjs` | Abfragen über 10 offizielle APIs parallel (je Host seriell getaktet), Deduplizierung über DOI/URL, Ausgabe im gemeinsamen Schema |
| `pruefe.mjs` | Prüfung einzelner DOIs am Originalrepositorium (Zenodo, Figshare, Dataverse, sonst DataCite): Lizenz, Version, Dateiliste mit Größe und Prüfsumme |
| `adapter.mjs` | Adapter: Zenodo, Figshare, DataCite (auch Mendeley über Präfix 10.17632), Crossref, OpenAlex, OpenAIRE (Graph v2), OSF/SHARE, Hugging Face Hub, Harvard Dataverse, Europe PMC; NCBI E-Utilities nur auf Wunsch (`--apis ncbi`) |
| `http.mjs` | robots.txt, Mindestabstand je Host, Wiederholung bei 429/5xx, Platten-Cache |
| `schema.mjs` | Schema `kydon.quelle.v1` (Felder R13.2 + Lizenzbewertung R13.3), Deduplizierung, Lizenzvorbewertung |
| `abfragen.json` | 62 Abfragen in **de, en, fr, es, pt, zh, ja, ko**, je Schwerpunkt |

```bash
node tools/motion-validation/sources/suche/suche.mjs --n 10 --dateien     # → /home/user/kydon-daten/_suche/kandidaten.json
node tools/motion-validation/sources/suche/pruefe.mjs --liste dois.txt     # → /home/user/kydon-daten/_suche/geprueft.json
```

**Lauf vom 20.12.2026:** 1. Lauf 43 Abfragen × 10 APIs = 403 Einzelabfragen → 1 370 Kandidaten (2 Fehler: Dataverse
401 bei eingeschränktem Eintrag). 2. Lauf mit 19 zusätzlichen Abfragen (Klimmzug, Liegestütz, Kettlebell,
Hantelweg, Laufen, Sprung-Apps), nur Datensatz-APIs → 1 481 Kandidaten. Vorauswahl nach Stichwörtern, dann
45 Einträge am Original geprüft, 30 bewertet (Rest: Themenfremde wie Tier-, Musik- oder Reaching-Daten).

**robots.txt.** `zenodo.org`, `api.osf.io`, `share.osf.io` und `eutils.ncbi.nlm.nih.gov` sperren ihre API-Pfade
für Crawler, veröffentlichen aber eine eigene API-Nutzungsregel. Für diese vier Hosts gilt in `http.mjs` die
API-Regel mit konservativem Abstand (Zenodo 2,1 s, Suche ≤ 30/min laut developers.zenodo.org; Seitengröße ≤ 25),
jede solche Abweichung wird im Ergebnis unter `robotsAbweichungen` protokolliert. Für alle anderen Hosts und für
Webseiten gilt robots.txt unverändert (Beispiel: `dataverse.nl` sperrt `/api/` → nicht abgefragt).
**NCBI** erbittet eine E-Mail-Adresse je Anfrage; wir senden keine personenbezogenen Angaben, daher ist der
Adapter standardmäßig aus (Europe PMC deckt PubMed ab). **Mendeley Data:** Such-API braucht ein Konto,
robots.txt sperrt `/api/` und `?search=` → Mendeley-Einträge werden über DataCite (Präfix 10.17632) gefunden,
Dateilisten fehlen (R13-D lädt über die Datensatzseite).

**Lesart.** «bestätigt» = am Originaleintrag gelesen (Feld `bestaetigt` in der JSON). Personen-, Wiederholungs-
und Bildratenangaben stammen aus der Beschreibung des Eintrags oder dem verlinkten Artikel; was nur dort steht oder
gar nicht, ist als *unbestätigt* bzw. «–» markiert. Die Lizenzbewertung (kommerziell, Produktentwicklung,
Training, Benchmarking, abgeleitete Daten) folgt aus dem Lizenztext (CC BY 4.0: alles erlaubt mit Namensnennung;
CC0: ohne Bedingung; NC: nicht für KYDON ohne Freigabe).

## 2. Rangliste (nach Eignung und Zulässigkeit)

Klassen: **P** zulässig und geeignet · **P-** zulässig, geringer Nutzen · **F** nicht kommerziell → «Freigabe
nötig» · **U** Lizenz unklar/fehlt → «Freigabe nötig» · **X** gesperrt oder ungeeignet.

| Rang | Kl. | Datensatz (DOI) | Lizenz (Original) | Personen / Übungen | Referenz | Volumen · Dateien |
|---|---|---|---|---|---|---|
| 1 | P | Kurzhantel-Kniebeugen bis Ermüdung, OpenSim-Modell (10.5281/zenodo.23979972) | CC BY 4.0 | 11 / Kniebeuge, 9 × 15 Wdh. je Person (Protokoll) | OptiTrack 18 Kam. 100 Hz, 37 Marker; 2 AMTI-Platten; **Start/Tiefpunkt/Ende je Wdh.** | 129 MB · 1 ZIP |
| 2 | U | MM-Fit Videos (10.5281/zenodo.7672767) | Videos CC BY 4.0; Marken ohne Lizenz | 20 Einheiten / 10 Übungen (Kniebeuge, Liegestütz, Schulterdrücken, Ausfallschritt, Rudern, Sit-up, Trizeps, Bizeps, Seitheben, Hampelmann) | manuelle Marken (Hauptarchiv), Wearables | 39,1 GB · 21 MP4 |
| 3 | P | ARKit gegen Vicon (10.5281/zenodo.6527283) | CC BY 4.0 | 10 / 8 Übungen × 10 Wdh. | Vicon 14 Kam. 250 Hz | 1,15 GB · 1 ZIP |
| 4 | P | Drop Vertical Jump unter VR-Höhenreizen (10.5281/zenodo.25172972) | CC BY 4.0 | 28 / DVJ 5 Bedingungen | Marker (38), Kraftmessplatte, EMG; C3D/TRC/MOT | 1,44 GB · 1 ZIP |
| 5 | P | Patellasehnenlast in 35 Reha-Übungen (10.5281/zenodo.10076568) | CC BY 4.0 | 20 / Kniebeugen, Ausfallschritt, CMJ, DVJ, Hüpfer, Laufen | Marker + Kraft (Visual3D `.cmz`), TXT-Kniewinkel/-momente/Ereignisse | 5,26 GB · 80 |
| 6 | P | Drop Jump 40 cm, 18 Studenten (10.57760/sciencedb.09412) | CC0 1.0 | 18 / DJ, 5 je Person | Vicon 200 Hz, 2 Kistler | 417 MB laut DataCite · 1 |
| 7 | P | FreeMoCap-Validierung (10.5281/zenodo.23041222) | CC BY 4.0 | 6 / Laufband-Gehen, Gleichgewicht | Qualisys; Gegenstücke MediaPipe, RTMPose, ViTPose | 1,44 GB · 8 (SHA256SUMS) |
| 8 | P | Sana Exercise Pose Landmark (10.5281/zenodo.18903598) | CC BY 4.0 | ? / 16 Klassen inkl. «other» | Übungsklasse manuell; Winkel aus MediaPipe | 29 MB · 1 ZIP |
| 9 | P | CMJ-Validität fünf Methoden, Králik 2025 (10.17632/cjnv7m9tdx.1) | CC BY 4.0 | ? / CMJ | ForceDecks vs. MyJump2 (Video), OptoJump, gFlight, Enode | Mendeley, Dateiliste offen |
| 10 | P- | Kuopio-Gangdaten (10.5281/zenodo.10559504) | CC BY 4.0 | 51 / Gehen | Marker, Kraft, IMU; OpenPose-Punkte sagittal | 23,3 GB · 6 |
| 11 | P- | IMU + optisch, Gehen/Laufen (10.5281/zenodo.11522050) | CC BY 4.0 | 10 / Gehen, Laufen | optische Marker, IMU | 11,8 GB · 32 Parquet |
| 12 | P- | UCOPhyRehab++ (10.5281/zenodo.17935737) | CC BY 4.0 | ? / Reha, mehrere Ansichten | OptiTrack-Winkel; **kein RGB** | 9,7 GB · 8 |
| 13 | P- | VBT-1RM-Vorhersage Kniebeuge/Bank/Kreuzheben (10.5281/zenodo.24265019) | CC BY 4.0 | ? | Satzwerte, Gerät unbestätigt | ≈ 0,7 MB · 4 |
| 14 | U | KI-Smartphone-App Bankdrückgeschwindigkeit (10.6084/m9.figshare.22615546) | Figshare leer, DataCite «CC BY» | ? / Bankdrücken | Referenz unbestätigt | 2,8 kB · 1 |
| 15 | P- | CMJ/SJ Handball, ForceDecks (10.5281/zenodo.24013266) | CC BY 4.0 | 17 | Exportwerte | 0,1 MB · 2 |
| 16 | P- | CMJ/Approach Jump Football (10.5281/zenodo.16930067) | CC BY 4.0 | ? | aggregiert | 1 MB · 9 |
| 17 | P- | CMJ Smartphone-/Delsys-IMU (10.5281/zenodo.10975077) | CC BY 4.0 | 32 / 119 Sprünge | IMU, Referenz unklar | 51 MB · 2 MAT |
| 18 | P- | 1RM aus Sprüngen (10.6084/m9.figshare.28508259) | CC BY 4.0 | 13 | Kistler, aggregiert | 0,04 MB · 1 |
| 19 | P | Kraft-Zeit-Signale Kniebeuge mit Phasengrenzen (10.5281/zenodo.23556259) | CC BY 4.0 | ? | Hawkin Dynamics 1000 Hz | **Embargo bis 21.10.2027** |
| 20 | P- | Neuromuscular OpenCap (10.5281/zenodo.22309771) | CC BY 4.0 | 415 Patienten/Kontrollen | keine unabhängige | 6,6 GB · 3 |
| 21 | F | REHAB24-6 (10.5281/zenodo.13305826) | **CC BY-NC 4.0** | – / 6 Übungen, 1 072 Wdh., 2 Kameras | Marker + Segmentierung + Korrektheit | 5,7 GB |
| 22 | F | REHAB26-ViewAngles (10.5281/zenodo.23018128) | **CC BY-NC 4.0** | 5 / 3 Übungen, 1 665 Wdh., 3 Kameras | Segmentierung, Fehlertyp | 9,1 GB |
| 23 | F | SUMediPose (10.7910/DVN/GRRROM) | **CC BY-NC-SA 4.0** | 28 / 7 Kraftübungen × 3 Tempi, 3 444 Videos, 6 Kameras | Vicon, rückprojiziert | 959 GB · 3 654 |
| 24 | F | Landmine Press Video vs. GymAware (10.57760/sciencedb.37242) | **CC BY-NC 4.0** | 24 | GymAware-Encoder | 11,6 GB laut DataCite |
| 25 | F | 3D-HPE auf Fit3D (10.5281/zenodo.24095393) | **CC BY-NC 4.0**, abgeleitet aus Fit3D | 8 / 28 | – | 1,2 GB |
| 26 | U | CFRep (github.com/lc-leonardo/CFRep) | **keine Lizenzdatei** | 8 / Kreuzheben, Air Squat, Double-Unders; 64 Videos, 856 Wdh. | Kampfrichter rep/no-rep | ≈ 1,3 GB |
| 27 | X | FatigueFit4 (10.5281/zenodo.18844906) | CC BY-NC laut Index | – | – | Eintrag entfernt (HTTP 410) |
| 28 | X | 2D Video-Based RFD (10.21227/tzck-3179) | CC BY 4.0 | 263 / 998 CMJ | Kraft (nur Studie) | **IEEE-DataPort-Abo nötig**; Datei nur 17,5 kB Merkmale |
| 29 | X | MEPE (10.21227/239d-y988) | CC BY 4.0 (DataCite) | – | fremde Posenmodelle | Seite 403, Abo wahrscheinlich (unbestätigt) |
| 30 | X | MMSx-SCAN «Death of Knees Out» (10.5281/zenodo.17784133) | CC BY 4.0 | «870» | – | 0,1 MB für angeblich 870 Mocap-Personen – unplausibel |

## 3. Download-Wege der zulässigen und geeigneten Einträge (für R13-D)

| Rang | Weg | Größe | Prüfsumme | Stichprobe zuerst |
|---|---|---|---|---|
| 1 | `https://zenodo.org/api/records/23979972` → `files[0].links.self` (`Fatigue_Squat_2026_dataset.zip`) | 129,0 MB | MD5 in `files[].checksum` | ganz (klein) |
| 2 | `https://zenodo.org/api/records/7672767` → 21 Dateien `wNN_rgb.mp4` | 39,1 GB | MD5 | `w19_rgb.mp4` (415 MB); Hauptarchiv mit Marken erst nach Lizenzklärung |
| 3 | `https://zenodo.org/api/records/6527283` → `ARKit-Vicon.zip` | 1,15 GB | MD5 | ganz |
| 4 | `https://zenodo.org/api/records/25172972` → `Data.zip` | 1,44 GB | MD5 | ganz |
| 5 | `https://zenodo.org/api/records/10076568` → zuerst die 60 TXT (Kniewinkel, -moment, Ereignisse), dann ein `.cmz` | 5,26 GB gesamt | MD5 | TXT + `SUB01.cmz` (258 MB) – Formatprüfung `.cmz` |
| 6 | Seite `https://www.scidb.cn/detail?dataSetId=c02294dad1324d778d5ac33cf6b3d356` (Downloadweg ohne Anmeldung **unbestätigt**) | 417 MB | – | – |
| 7 | `https://zenodo.org/api/records/23041223` → `sub-001…006.zip`, `SHA256SUMS.txt`, `README.md` | 1,44 GB | SHA-256-Datei + MD5 | `sub-001.zip` (252 MB) |
| 8 | `https://zenodo.org/api/records/18903598` → `sana-exercise-dataset-v1.0.zip` | 29,2 MB | MD5 | ganz |
| 9 | Mendeley-Datensatzseite «Download All» (Dateiliste über API nicht ohne Konto) | ? | – | – |
| 10/11 | Zenodo-API 10559504 / 11522050 | 23,3 / 11,8 GB | MD5 | je eine Person (`*_OMC.parquet` ≈ 20 MB bei 11522050) |

Alle Dateilisten mit Größe, URL und Prüfsumme stehen vollständig (bis 40 Einträge je Datensatz) in `recherche.json`.

## 4. Einzelbewertung (Rang 1–9, 19, 21–26)

**1 – Kurzhantel-Kniebeugen bis Ermüdung.** Laut Eintrag je Person ein Ordner mit statischer Aufnahme,
Markertrajektorien (m) und Kräften je Satz (ungefiltert, 100 Hz), *start, bottom and end time of each squat
repetition*, Pausen; gzip-CSV mit gemeinsamer Zeitspalte; Ethikvotum genannt. Für KYDON: Zählung, Segmentierung,
Umkehrpunkt, Tiefe, Geschwindigkeitsverlust über Sätze auf Markerdaten → validiert die Logik **hinter** dem
Posenmodell (R13.17: Punktdaten ≠ Kameraabnahme). Grenzen: kein Video, nur Goblet-Kniebeuge.

**2 – MM-Fit-Videos.** Die R12-Einstufung «U» betraf die Projektseite (nur «Copyright © 2020»). Der Zenodo-Eintrag der
RGB-Videos trägt CC BY 4.0. Die Übungs-/Wiederholungsmarken liegen im separaten Hauptarchiv (S3, 1,74 GB) ohne
Lizenz → **Marken: Freigabe nötig** (Autorenanfrage), Videos: zulässig. Größter Nutzen: lange reale Einheiten mit
Sätzen *und* Zwischenphasen (Negativkontrollen) für die reale Verwechslungsmatrix (R13.10). Erkennbare Personen.

**3 – ARKit gegen Vicon.** Laut Artikel (Reimer et al. 2022, Appl. Sci. 12:4806): 8 Übungen × 10 Wdh., iPad frontal
und 30° seitlich in ≈ 3 m, ARKit ≈ 57 Hz (variabel), Vicon 250 Hz, **nicht synchronisiert** (nachträglich über
Korrelation verschoben); berichteter gewichteter MAE 18,8° ± 12,1°. Für KYDON: Zeitbasis-Abgleich und
Perspektiveffekt auf Mobilgeräte-Skeletten; Vicon-Spuren als Zählreferenz.

**4/6 – Drop Jump.** Kontaktzeit, Flugzeit, RSI aus Kraftmessplatte als Referenz für `src/domain/jump.ts` auf
Marker-Fußpunkten. Rang 4 liefert C3D → Testfall für den C3D-Importer (siehe `werkzeuge.md`, ezc3d).

**5 – Patellasehnenlast.** 35 Übungen inkl. CMJ, DVJ, Kniebeugen, Laufen; offen lesbar sind TXT-Exporte des rechten
Knies (Winkel, Moment) und Ereignisdateien. Die `.cmz`-Arbeitsbereiche sind Visual3D-proprietär; ob sie
C3D-Rohdaten enthalten, ist unbestätigt → mit einer Stichprobe prüfen, nichts davon ausführen.

**7 – FreeMoCap.** Einzige Quelle mit MediaPipe-Gelenkpunkten *und* Markerreferenz auf denselben Versuchen (plus
RTMPose, ViTPose). Grenze: Mehrkamera-Triangulation, nur Gehen/Stehen. Der Begleitcode steht unter AGPL-3.0
(Zenodo 22131400) → nicht übernehmen, nur die Daten nutzen.

**8 – Sana.** Reale Studio-Bewegungen als MediaPipe-Winkelreihen (10 Hz, auf [0,1] normiert) mit 16 Klassen inkl.
«other». Geeignet zum Prüfen der Klassifikationsverfahren D/E (kNN, DTW) und der Ablehnung «unbekannte Bewegung»
auf realen Daten. Keine unabhängige Geometriereferenz (gleiche Modellfamilie).

**9 – Králik 2025.** Ergebnisebene: Wie weit liegt eine Video-Flugzeitmethode (MyJump2) neben der
Impuls-Methode? Liefert einen externen Erwartungswert für KYDONs kamerabasierte Sprunghöhe.

**19 – Kraft-Zeit-Kniebeugen.** Genau passend (Phasengrenzen exzentrisch/Umkehr/konzentrisch aus Kraft), aber
Zenodo-Embargo bis 21.10.2027. Im Register mit Wiedervorlage führen.

**21–25 (F).** Fachlich die besten Video-Quellen (REHAB24-6: Video + Marker + 1 072 segmentierte Wdh.;
SUMediPose: 3 444 Videos von 7 Kraftübungen mit Vicon; ScienceDB 37242: Video gegen GymAware). Alle nicht
kommerziell → **«Freigabe nötig»**; nach `referenzdatensaetze.md` §1 auch für interne Tests ausgeschlossen, solange der
Betreiber nichts anderes entscheidet.

**26 (U) – CFRep.** 64 Videos (frontal/diagonal/seitlich), 8 Personen, 856 Wiederholungen mit Kampfrichter-Label
rep/no-rep (Tiefe, Streckung) – fachlich sehr nah an KYDONs Technikprüfung. **Keine Lizenzdatei** im Repository →
alle Rechte vorbehalten. Beim Lesen per Klon wurden die Videos versehentlich mitgeladen und **sofort wieder
gelöscht**; lokal liegen nur Metadaten (`video_config.csv`, Ordnerliste).

## 5. Gesperrte Quellen (Grund)

| Quelle | Grund |
|---|---|
| IEEE DataPort (RFD, MEPE) | «requires an IEEE DataPort Subscription» bzw. 403 → kostenpflichtig |
| FatigueFit4 | Zenodo-Eintrag entfernt (410); außerdem NC |
| REHAB24-6, REHAB26, SUMediPose, ScienceDB 37242, Fit3D-Ableitung | nicht kommerziell → Freigabe nötig |
| CFRep, MM-Fit-Marken, Figshare 22615546 | Lizenz fehlt bzw. widersprüchlich → Autoren fragen |
| Kraft-Zeit-Kniebeugen | Embargo bis 21.10.2027 |
| MMSx-SCAN | unplausibler Inhalt, keine belastbare Referenz |
| DataverseNL (Markerless dyadic team sports, 10.34894/LZPY3B) | robots.txt sperrt `/api/`; nicht abgefragt |

## 6. Lücken

- **Hantelweg/-geschwindigkeit mit Video und Encoder:** keine offene Quelle. Weiter eigener Weg (R12.17) oder
  Freigabeentscheid für ScienceDB 37242.
- **Klimmzug, Kettlebell:** keine offene Quelle mit Referenz gefunden (OSF hqfr5 Kettlebell: CC BY-NC-ND).
- **Laufen mit Video und Fußaufsatz-Referenz:** nur Markerdaten (Rang 10/11, Fukuchi in H); Video weiterhin nur über
  BioCV (L) bzw. eigene Aufnahmen.

## 7. Schema

Feldschema `kydon.quelle.v1` (`tools/motion-validation/sources/suche/schema.mjs`): `id, name, herkunft, doi, url,
version, veroeffentlicht, lizenz{angabe, spdx, bedingungen, kommerziell, produktentwicklung, training,
benchmarking, abgeleiteteDaten, freigabeNoetig}, personen, uebungen, videos, wiederholungen, perspektiven,
aufloesung, bildrate, referenzverfahren, volumenBytes, dateien[{name, groesse, url, pruefsumme}], eignung,
einschraenkungen, rang, fundstellen, bestaetigt, beschreibung`; zusätzlich in `recherche.json`: `klasse`,
`download`, `dateienAnzahl`, `geprueft`. Bei Erscheinen von `quellen.json` (R13-D) Felder abgleichen.
