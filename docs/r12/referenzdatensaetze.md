# R12.14 – Reale Referenzdatensätze (Recherche)

Stand: 20.12.2026 · Abrufdatum aller Quellen: **20.12.2026** · Autor: Recherche-Agent R12.13/R12.14
Basis: `kydon-redesign` @ `4ec35fa` · Entwicklungsstufe: **0 (Konzept/Recherche)**

**Es wurde kein Datensatz heruntergeladen und kein fremdes Video übernommen.** Gelesen wurden Projektseiten,
Lizenztexte (teils als PDF), Datensatzaufsätze und Verzeichnisdaten (figshare-Schnittstelle: nur Metadaten).
Das ist **keine Rechtsauskunft**, sondern die Buchführung darüber, was an welcher Quelle steht und welcher Schritt vor
einer Nutzung nötig ist (Stil wie `docs/referenzlizenzen.md`). Ergänzt `docs/r12/technologievergleich.md`.

---

## 0. Ergebnis in Kürze

1. **Kein Datensatz mit Videos von Kraft- oder Fitnessübungen und unabhängiger Referenz ist für die Entwicklung eines
   kommerziellen Produkts freigegeben.** Fit3D, Fitness-AQA, FLAG3D, QEVD, Human3.6M, AMASS, MoVi, SportsPose,
   AthleticsPose sind nur für nicht kommerzielle bzw. akademische Forschung; RepCount, Countix, KIMORE, MM-Fit nennen
   keine Lizenz.
2. **Offen lizenziert sind nur Bewegungsdaten ohne Video:** UI-PRMD (PDDL 1.0; Kniebeuge, Ausfallschritte, Aufstehen),
   AddBiomechanics (CC BY 4.0; Kinematik + Bodenreaktionskräfte), Fukuchi-Laufdatensatz (laut Aufsatz CC BY; im
   figshare-Eintrag kein Lizenzfeld). Sie taugen als `referenz` für Algorithmen **hinter** dem Posenmodell (Zählung,
   Phasen, Gangereignisse, Winkelverarbeitung), **nicht** für die Genauigkeit der Kamerapunkte.
3. **Video + Referenz mit Forschungszugang:** OpenCap-LabValidation (Video 5 Kameras, Marker, Kraftmessplatten;
   „Apache 2.0 Use Agreement“, Volltext nicht gelesen) und BioCV (200-B/s-Video, Marker, Kraftmessplatten; „All Rights
   Reserved“, Zugang auf Anfrage, keine Weitergabe). Nur nach Rechtsprüfung durch den Betreiber und nur intern.
4. **Für Hantelgeschwindigkeit** wurde in dieser Recherche **kein** offen lizenzierter Datensatz mit unabhängiger
   Referenz gefunden.
5. **Hauptweg bleibt eigene Messung:** eingewilligte Aufnahmen über den Echtgeräte-Prüfmodus (R12.17) mit unabhängiger
   Referenz (manuelle Zählung, Annotation, Kontaktmatte/Kraftmessplatte, Linear-Encoder).

---

## 1. Methode und Lesart

**Zweckklassen**, nach denen jeder Datensatz eingeordnet wird:

| Klasse | Bedeutung |
|---|---|
| **P** | Produktentwicklung erlaubt (auch kommerziell, inkl. Training/Abstimmung von Verfahren), ggf. mit Namensnennung |
| **I** | interne Validierung möglich, aber nur nach Prüfung des vollständigen Lizenztexts bzw. nach Zustimmung des Inhabers |
| **N** | nur nicht kommerzielle oder akademische Forschung – für KYDON ausgeschlossen, auch für interne Tests |
| **U** | Lizenz nicht gefunden oder Text nicht lesbar – ausgeschlossen bis zur Klärung mit den Autoren |

**Warum „N“ auch interne Tests ausschließt.** KYDON wird als Produkt mit Bezahlfunktion entwickelt (`docs/preise.md`,
Stripe); die Preisentscheidung selbst ist zurückgestellt (A1–A18), ändert an dieser Einordnung aber nichts. Mehrere
Lizenzen nennen ausdrücklich auch das Prüfen kommerzieller Systeme oder das Trainieren für kommerzielle Zwecke als
verboten (FLAG3D: „Testing commercial systems“; Fit3D, AMASS, MoVi: Training für kommerzielle Nutzung untersagt).

**Grenzen.** Projektseiten wurden über ein Abrufwerkzeug gelesen, das Seiten **zusammenfasst** (gekennzeichnet als
„Seite“); Lizenz-PDFs (FLAG3D, Fitness-AQA) wurden wörtlich gelesen. Mehrere Seiten waren nicht erreichbar (CMU 503,
KIMORE-Projektseite 503, UI-PRMD-Website leitet auf 404). „Nicht belegt“ heißt nicht gefunden, nicht „gibt es nicht“.

**Personenbezug.** Videos zeigen erkennbare Menschen und sind personenbezogene Daten, auch wenn die Lizenz die Nutzung
erlaubt. Marker- und Kraftdaten sind pseudonymisiert, können aber Körpermaße enthalten. Für KYDON gilt zusätzlich die
Kameraregel: keine Weitergabe fremder Videos, keine Übernahme ins Repository.

---

## 2. Quellen (alle abgerufen 20.12.2026)

| K | Quelle |
|---|---|
| UIPRMD | Vakanski et al. 2018, Data 3(1):2, doi:10.3390/data3010002 (https://www.mdpi.com/2306-5729/3/1/2, Seite); Website https://webpages.uidaho.edu/ui-prmd/ → 404 |
| ADDB | https://addbiomechanics.org/download_data.html (Rohtext) |
| FUK | Fukuchi et al. 2017, PeerJ 5:e3298, doi:10.7717/peerj.3298 (PMC5426356); figshare doi:10.6084/m9.figshare.4543435 (Metadaten über `api.figshare.com`) |
| FUKW | figshare doi:10.6084/m9.figshare.5722711 (Gehen; nur Metadaten) |
| CMU | Original http://mocap.cs.cmu.edu nicht erreichbar (503); „CMU Notice“ wörtlich aus dem 4TU-Eintrag https://data.4tu.nl/datasets/0448aab2-3332-449f-a8e2-d208cb58c7df/1 |
| FP | https://github.com/MichiganCOG/ForcePose (LICENSE und README als Rohtext); arXiv 2207.05845 |
| OCD | https://simtk.org/projects/opencap (Seite); Uhlrich et al. 2023, PLoS Comput Biol, doi:10.1371/journal.pcbi.1011462 |
| BIOCV | https://researchdata.bath.ac.uk/1258/ (Seite); Evans et al. 2024, Sci Data 11:1300, doi:10.1038/s41597-024-04077-3 |
| KIM | https://iris.univpm.it/handle/11566/267561 (Seite); Capecci et al. 2019, IEEE TNSRE, doi:10.1109/TNSRE.2019.2923060; Projektseite https://vrai.dii.univpm.it/node/204704 → 503 |
| MMFIT | https://mmfit.github.io/ (Seite) |
| FIT3D | https://fit3d.imar.ro/ und https://fit3d.imar.ro/legal (Seiten) |
| FAQA | https://github.com/ParitoshParmar/Fitness-AQA (Seite) + `fitness_aqa_dataset_license.pdf` (wörtlich); arXiv 2202.14019 |
| FLAG | https://andytang15.github.io/FLAG3D/License_FLAG3D.pdf (wörtlich) |
| QEVD | https://www.qualcomm.com/developer/software/qevd-dataset (Seite) |
| REPC | https://svip-lab.github.io/dataset/RepCount_dataset.html (Seite) |
| H36M | http://vision.imar.ro/human3.6m/description.php (Rohtext), https://vision.imar.ro/human3.6m/eula.php (Seite); Ionescu et al. 2014, TPAMI, doi:10.1109/TPAMI.2013.248 |
| AMASS | https://amass.is.tue.mpg.de/license.html (Seite) |
| MOVI | https://www.yorku.ca/research/biomotionlab/?p=531 (Seite) |
| SPP | https://christianingwersen.github.io/SportsPose/download.html (Seite) |
| ATHP | https://github.com/SZucchini/AthleticsPose (Seite); arXiv 2507.12905 |
| COCO | https://cocodataset.org/dataset/termsofuse.htm (Rohtext) |
| MPII | https://www.mpi-inf.mpg.de/…/mpii-human-pose-dataset und http://human-pose.mpi-inf.mpg.de/ (Seiten; kein Lizenztext gefunden) |
| IREP | https://github.com/toinfinityai/InfiniteRep → 404 |

---

## 3. Übersicht

| Datensatz | Inhalt | Umfang | Video / Perspektiven | Referenz (Ground Truth) | Zugang | Lizenz (wörtlich, wo gelesen) | Klasse |
|---|---|---|---|---|---|---|---|
| **UI-PRMD** | Reha-Übungen: Deep Squat, Hurdle Step, Inline Lunge, Side Lunge, Sit to Stand, Beinheben, 4 Schulterübungen; je 10 korrekte und 10 fehlerhafte Ausführungen | 10 Gesunde × 10 Wdh. | **kein RGB-Video**; Kinect-Skelett 30 Hz | Vicon, 8 Kameras, 39 Marker, 100 Hz; Gelenkpositionen und -winkel | Website derzeit 404; Verfügbarkeit klären | „Open Data Commons Public Domain Dedication and License v1.0“ [UIPRMD] | **P** |
| **AddBiomechanics 1.0** | Zusammenführung vieler Laborstudien (u. a. Uhlrich 2023, Camargo 2021, Carter 2023) | 273 Personen, > 70 h, 24 Mio. Bilder | **kein Video** | skalierte Skelette, Gelenkstellungen, -geschwindigkeiten, -beschleunigungen, Bodenreaktionskräfte, Gelenkmomente | freier Download | „available for free under a Creative Commons BY 4.0 license“ [ADDB] | **P** (Namensnennung) |
| **Fukuchi Laufen** | Laufband 2,5 / 3,5 / 4,5 m/s | 28 Läufer; 428 Dateien, ≈ 770 MB | **kein Video** | Marker 150 Hz, Kräfte 300 Hz | figshare | Aufsatz: „made available under the CC-BY license“; **figshare-Lizenzfeld leer** [FUK] | **P** (nach Bestätigung) |
| Fukuchi Gehen | Boden und Laufband | 42 Personen; ≈ 2,2 GB | kein Video | Marker, Kräfte | figshare | Lizenzfeld leer; Aufsatz nicht gelesen [FUKW] | **U** |
| **CMU MoCap** | Mocap-Sammlung (Inhalt am Original nicht geprüft) | n. b. | kein Video in der Notiz belegt | optische Marker | Original nicht erreichbar | „free for use in research projects. You may include this data in commercially-sold products, but you may not resell this data directly, even in converted form“; 4TU-FBX-Umwandlung selbst: CC BY-NC 4.0 [CMU] | **I** (Original prüfen; Umwandlung nicht nutzen) |
| **ForcePose** | 168 Bewegungen, 8 Personen | 124 Train / 44 Val | bis 8 Ansichten, 50 B/s; **veröffentlicht als 2D-Schlüsselpunkte (COCO, 17), keine Bilder** | Marker 100 B/s, Bodenreaktionskraft und Druckmittelpunkt 600 B/s | Download über Universitätsserver | Repository MIT; **eigene Datenbedingungen nicht genannt** [FP] | **I** (Autoren fragen) |
| **OpenCap LabValidation** | Kniebeuge, Sit-to-Stand, Drop Vertical Jump, Gehen | 10 Personen | **RGB-Video 5 Kameras** (mit/ohne Video ladbar) | Marker, Bodenreaktionskräfte, EMG 10 Muskeln, OpenSim-Auswertung | SimTK-Download | „Apache 2.0 Use Agreement“ (nur als Kurzhinweis; **Text nicht gelesen**; keine Aussage zu kommerzieller Nutzung) [OCD] | **I** |
| OpenCap FieldStudy | natürliche und asymmetrische Kniebeugen | 100 Personen | **kein Video** (IRB) | nur OpenCap-Ergebnis (keine unabhängige Referenz) | SimTK | wie oben | – (keine Referenz) |
| **BioCV** | Counter-Movement-Jump, Gehen, Laufen | 15 Personen (8 w, 7 m); ≈ 15 GB je Person | **9 Kameras, 1920×1280, 200 B/s** | Qualisys 15 Kameras 200 Hz, 42 Marker; 4 Kistler-Platten 1000 Hz; Fotogrammetrie | **auf Anfrage**, Zustimmung zu Bedingungen | LICENSE.md „All Rights Reserved“; „not to be shared outwith the dataset“; kein herabwürdigender Gebrauch; Einwilligung zur Weitergabe liegt vor [BIOCV] | **I** |
| KIMORE | 5 Übungen gegen Rückenschmerz | 78 (44 gesund, 34 mit Einschränkung) | RGB + Tiefe (RGB-D) + Skelett | klinische Scores; Merkmale gegen Stereofotogrammetrie validiert | Projektseite 503 | „free“, **keine Lizenz gefunden** [KIM] | **U** |
| MM-Fit | 10 Übungen (u. a. Kniebeuge, Liegestütz, Ausfallschritt, Hampelmann) | > 800 min | RGB-D 30 Hz, mehrere Blickwinkel; Uhren, Handys, Ohrhörer | Posenschätzungen, Wiederholungsdefinitionen | Download/Zenodo | nur „Copyright © 2020“, **keine Lizenz** [MMFIT] | **U** |
| Fit3D | > 37 Fitnessübungen | 611 Sequenzen, > 3 Mio. Bilder, 2 964 236 3D-Skelette | mehrere Ansichten | 3D-Skelette + GHUM/SMPL-X; ≥ 5 annotierte Wdh. je Sequenz | Download-Seite (Ablauf nicht geprüft) | nur „non-commercial scientific research/education/artistic“; Training für kommerzielle Nutzung untersagt; kommerzielle Lizenz über licenses@imar.ro [FIT3D] | **N** |
| Fitness-AQA | BackSquat, OverheadPress, BarbellRow; Formfehler | n. b. | Video | Fehlerannotationen | Google-Formular | „only for research, non-commercial purposes … will not be included as part of any commercial software package or product“; Gesichter der Personen schützen; CC BY-NC 4.0 [FAQA] | **N** |
| FLAG3D | Fitnessübungen 3D | n. b. | n. b. | n. b. | unterschriebene Vereinbarung (Betreuer/Professor) | kein kommerzieller Gebrauch, ausdrücklich auch kein „Testing commercial systems“; keine Weitergabe [FLAG] | **N** |
| QEVD | Fitness-Coaching-Videos | > 474 h; Fit-300K ≈ 289 k Clips, 148 Übungen; Fit-Coach 149 Einheiten | Video | Rückmeldungen/Fragen (keine Messreferenz) | Download | „intended for research purposes only“; „Data License Agreement – Research Use“ [QEVD] | **N** |
| RepCount | Wiederholungszählung | 1 451 Videos, 19 280 Annotationen | Teil A aus **YouTube**, Teil B Freiwillige | Anzahl und Zeitlage je Wiederholung | n. b. | **keine Lizenz**, nur Zitierbitte [REPC] | **U** (YouTube-Rechte) |
| Countix | Wiederholungszählung | – | Kinetics/YouTube | Zählungen | – | Lizenz nicht gefunden | **U** |
| InfiniteRep | synthetische Übungsvideos | – | synthetisch | – | Repository 404 | nicht prüfbar | **U** |
| Human3.6M | 17 Alltagsszenarien | 3,6 Mio. Posen, 11 Schauspieler | 4 Kameras, 50 Hz | Mocap, ToF, 3D-Scans | Anmeldung auf der Seite | „Licenses free of charge are limited to academic use only“; keine Weitergabe [H36M] | **N** |
| AMASS | vereinheitlichte Mocap-Sammlung (SMPL) | – | kein Video | Mocap → SMPL | n. b. | „sole purpose of performing non-commercial scientific research“; Training für kommerzielle Nutzung untersagt [AMASS] | **N** |
| MoVi | 21 Alltags- und Sportbewegungen | 90 Personen; ≈ 17 h Video, ≈ 9 h Mocap, ≈ 6,6 h IMU | 4 Ansichten (fest + Hand) | optisches Mocap, IMU | n. b. | nur nicht kommerzielle Forschung; Training für kommerzielle Nutzung untersagt [MOVI] | **N** |
| SportsPose | Sport, 3D | n. b. | mehrere Ansichten | 3D | Anfrage von akademischer Adresse | „Licenses free of charge are limited to academic use only“ [SPP] | **N** |
| AthleticsPose | Leichtathletik, 3D | n. b. | **Originalvideos nicht veröffentlicht** | 3D-Posen | GitHub-Release | CC BY-NC-SA 4.0 [ATHP] | **N** |
| COCO (Trainingsgrundlage vieler Modelle) | Alltagsbilder, Schlüsselpunkte | – | Bilder (Flickr) | manuelle Schlüsselpunkte | frei | Annotationen CC BY 4.0; Bilder nach Flickr-Bedingungen, Nutzer tragen die Verantwortung [COCO] | – (nur relevant für Gewichtslizenzen) |
| MPII Human Pose | Bilder aus YouTube-Videos | – | Bilder | Schlüsselpunkte | frei | **kein Lizenztext gefunden** [MPII] | – (Gewichtsfrage RTMPose) |

---

## 4. Einzelbewertung der brauchbaren Kandidaten

**UI-PRMD (P).** Einziger offen lizenzierter Datensatz mit Kraft-/Reha-Übungen **und** absichtlich fehlerhaften
Ausführungen – passend zur Verwechslungs- und Negativprüfung (R12.3) und zu Technikmerkmalen (R12.8), z. B. Kniebeuge
korrekt gegen fehlerhaft. Grenzen: kein Video; Kinect-Skelett ist nicht MediaPipe; Markerpositionen sind keine
Kamerapunkte (Needham 2021: systematische Abweichung Hüfte/Knie ≈ 30–50 mm). Nächster Schritt: Bezugsquelle klären
(Website 404), dann Übernahme durch den Betreiber bestätigen.

**AddBiomechanics (P).** Groß, mit Bodenreaktionskräften – geeignet für Gangereignisse (Bodenkontakt aus Kraft als
Referenz für Kontaktzeit, Schrittfrequenz; R12.10) und für Sprungphasen, soweit Sprünge enthalten sind (**nicht
geprüft**). Namensnennung nach CC BY 4.0; ob alle zusammengeführten Einzelstudien unter derselben Lizenz stehen, ist auf
der Seite nicht einzeln belegt.

**Fukuchi Laufen (P, nach Bestätigung).** Drei Geschwindigkeiten, Marker + Kräfte: Referenz für Bodenkontakt,
Schrittfrequenz und Fußaufsatz (Ferse/Fußspitze-Marker → Fußpunkte wie MediaPipe 29–32, `src/domain/gait.ts`).
Widerspruch: Aufsatz nennt CC BY, figshare-Eintrag hat kein Lizenzfeld → vor Nutzung bestätigen lassen.

**CMU MoCap (I).** Die Notiz erlaubt die Aufnahme in kommerziell verkaufte Produkte, verbietet den Weiterverkauf der
Daten. Für interne Tests von Zähl- und Klassifikationslogik auf Bewegungskurven geeignet. Das Original war nicht
erreichbar; die Notiz stammt aus einem Spiegel. Die FBX-Umwandlung dort ist CC BY-NC 4.0 und darf nicht genutzt werden.

**ForcePose (I).** Mehrere Blickwinkel, 2D-Schlüsselpunkte + Kräfte – nah an KYDONs Frage „Sprung/Last aus Posen“.
Die MIT-Lizenz gilt für das Repository; ob sie auch für die separat gehosteten Daten gilt, steht nirgends → Autoren
fragen. Die 2D-Punkte stammen aus einem fremden Posenmodell (COCO-17), nicht aus MediaPipe.

**OpenCap LabValidation (I).** Der einzige gefundene Datensatz mit **Video von Kniebeugen und Sprüngen plus Labor­referenz**
und erkennbarem Freigabehinweis. Ermöglicht Stufe 5 für den Modellvergleich (MediaPipe gegen Kandidaten auf denselben
Bildern gegen Marker/Kraft). Voraussetzung: vollständigen Text der „Apache 2.0 Use Agreement“ lesen (Betreiber), Videos
nur intern, nicht ins Repository, Löschfristen festlegen.

**BioCV (I).** 200-B/s-Video mit Markern und Kraftmessplatten für Counter-Movement-Jump und Laufen – ideal für R12.12
(Flugzeit, Absprung/Landung) und R12.10. Bedingungen: Zugang auf Anfrage, „All Rights Reserved“, keine Weitergabe.
Ob interne Validierung durch ein Unternehmen erlaubt ist, sagt die Seite nicht → bei research-data@bath.ac.uk anfragen.

---

## 5. Empfehlung für den Validierungsrahmen (R12.3)

| Stufe im Rahmen | Datensätze | Herkunft im Rahmen | Was damit geprüft werden darf | Nötiger Schritt |
|---|---|---|---|---|
| sofort nach Bestätigung | UI-PRMD, AddBiomechanics, Fukuchi Laufen | `referenz` (Messsystem: **Marker**, nicht Kamera) | Zählung, Phasen, Umkehrpunkte, Gangereignisse, Winkelverarbeitung, Fehlerklassifikation auf Bewegungskurven | Betreiber bestätigt Übernahme und Lizenz-Buchführung; Download durch Koordinator/Betreiber; nur abgeleitete, kleine Prüfkurven mit Quellenangabe ins Repository (PDDL bzw. CC BY), Rohdaten außerhalb |
| nach Klärung | CMU MoCap, ForcePose | `referenz` (Marker bzw. fremde 2D-Punkte) | wie oben; ForcePose zusätzlich Kraftbezug | Original-Bedingungen (CMU) bzw. Datenbedingungen (ForcePose) schriftlich bestätigen |
| nur intern nach Rechtsprüfung | OpenCap LabValidation, BioCV | `real` (Video) **und** `referenz` (Marker/Kraft) | Modellvergleich MediaPipe ↔ Kandidaten (Stufe 5), Sprung- und Laufkennzahlen | Betreiber/Rechtsberatung: vollständige Nutzungsvereinbarung bzw. Anfrage; Datenschutz (fremde Videos), keine Weitergabe, keine Ablage im Repository |
| ausgeschlossen | Fit3D, Fitness-AQA, FLAG3D, QEVD, Human3.6M, AMASS, MoVi, SportsPose, AthleticsPose | – | – | nur über kostenpflichtige/separate Lizenz (Betreiberentscheid; nicht Teil von R12) |
| ausgeschlossen bis Antwort | KIMORE, MM-Fit, RepCount, Countix, Fukuchi Gehen, InfiniteRep | – | – | Autoren nach Lizenz fragen |
| **Hauptweg** | eigene Aufnahmen über R12.17 | `real`, mit Referenzgerät `referenz` | alles, inkl. Hantel-, Sprung-, Laufkennzahlen | Einwilligung, lokales Speichern nur im Prüfmodus, Referenzgeräte (Kontaktmatte, Encoder) beschaffen bzw. vorhandene nutzen |

**Vorschlag an R12.3 (nicht meine Datei):** neben `herkunft` ein Feld für das **Messsystem der Referenz** (`manuell`,
`marker`, `kraftmessplatte`, `encoder`, `kamera-fremdmodell`) und die **Lizenzklasse** (P/I) mitführen, damit
Ergebnisse aus Markerdaten nie als Kameragenauigkeit berichtet werden.

**Was externe Daten nicht leisten können.** Ohne Video kann kein Datensatz die Genauigkeit der Kamerapunkte auf dem
Pixel 10 Pro XL belegen. Für Stufe 5 der Kamerafunktionen bleiben nur (a) eigene Aufnahmen mit Referenzgerät und
(b) – nach Klärung – OpenCap LabValidation und BioCV.

---

## 6. Offene Schritte (wer, was)

| Nr. | Schritt | Wer |
|---|---|---|
| D1 | Übernahme UI-PRMD (PDDL), AddBiomechanics (CC BY 4.0), Fukuchi Laufen (CC BY laut Aufsatz) bestätigen; Lizenz-Buchführung analog `docs/referenzlizenzen.md` | Betreiber |
| D2 | UI-PRMD-Bezugsquelle klären (Website 404) – Autoren fragen | Betreiber |
| D3 | Fukuchi: Lizenz im figshare-Eintrag fehlt – bei Autoren bestätigen | Betreiber |
| D4 | OpenCap „Apache 2.0 Use Agreement“ vollständig lesen; BioCV-Zugang anfragen (Frage: interne Validierung durch Unternehmen erlaubt?) | Betreiber, ggf. Rechtsberatung |
| D5 | Autorenanfragen zu Lizenz: KIMORE, MM-Fit, ForcePose-Daten, RepCount | Betreiber |
| D6 | CMU-Notiz am Original prüfen, sobald die Seite erreichbar ist | Recherche (Wiederholung) |
| D7 | Prüfprotokoll für eigene Aufnahmen mit Referenzgeräten (Zählung, Annotation, Kontaktmatte, Encoder) | R12.17 / R12.3 |

Diese Schritte sind **neu** und nicht Teil von A1–A18. Es wurden keine Lizenzen akzeptiert, keine Formulare ausgefüllt
und keine Anfragen versendet.
