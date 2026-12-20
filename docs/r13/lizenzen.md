# R13.3 – Lizenzen, Nutzungsbedingungen und Datenschutz der Bewegungsdatensätze

Stand: 20.12.2026 · Paket R13-D · Grundlage: Live-Abruf der **aktuellen Originaleinträge** über die offiziellen
Schnittstellen am 20.12.2026 (`npm run motion:sources -- --json` → `tools/motion-validation/sources/live-pruefung.json`).

Das ist **keine Rechtsauskunft**, sondern die Buchführung darüber, was am Originaleintrag steht und was daraus für
KYDON folgt (Stil wie `docs/referenzlizenzen.md`, `docs/r12/referenzdatensaetze.md`). Wertungen sind als
«Bewertung» gekennzeichnet. Entscheidungen über offene Lizenzen hinaus trifft der Betreiber. Es gilt zusätzlich
`docs/r13/entscheidungen-verarbeitungsort.md` (Betreiberentscheid vom 20.12.2026).

## 1. Regeln, nach denen geladen wurde

1. **Lizenz zuerst, live.** Vor jedem Download liest `motion:download` den Originaleintrag über die API (Mendeley
   `public-api`, Zenodo `api/records`, figshare `api.figshare.com/v2`, DSpace 7 `server/api`, Bath EPrints-Export,
   Dataverse `api/datasets`). Geladen wird nur, wenn die Lizenz dort **offen und eindeutig** ist (CC BY 4.0, CC0, PDDL,
   LGPL/MIT) **und** mit dem Register übereinstimmt. Weicht sie ab, bricht der Download ab.
2. **Non-Commercial oder unklar → nicht laden**, Register-Status `freigabe-noetig`.
3. **Keine Umgehung** von Anmeldung, Zustimmung, Bot-Prüfungen oder Zugangsschranken. Keine Zustimmung zu Verträgen,
   keine Anträge, kein Kontakt zu Autoren.
4. **Keine Videos oder Bilder an externe Dienste.** Aus Videos extrahierte Bilder (z. B. für Fingerabdrücke) werden nur
   algorithmisch verarbeitet und von keinem Agenten angesehen. Keine fremden Skripte ausgeführt, keine unsichere
   Deserialisierung (kein pickle, kein `np.load(allow_pickle=True)`).
5. Rohdaten nur in `/home/user/kydon-daten/` (außerhalb des Repositorys). Ins Repository kommen nur Werkzeuge,
   Manifeste mit Prüfsummen (bei E pseudonymisierte Dateinamen) und aggregierte Bestandsaufnahmen.

## 2. Ergebnis je Quelle

| K | Datensatz | Lizenz am Originaleintrag (wörtlich) | Status | geladen | kiBildpruefung |
|---|---|---|---|---|---|
| B | MyDeadlift | «Creative Commons Attribution 4.0 International» (Mendeley `data_licence`) | freigegeben | vollständig | `ungeklaert` |
| A | Multi-View Fitness | «Creative Commons Attribution 4.0 International» | freigegeben | vollständig | `ungeklaert` |
| C | 3D Keypoints for Squats | `cc-by-4.0` (Zenodo) | freigegeben | vollständig | `zulaessig`¹ |
| D | Dual-System Mocap | `cc-by-4.0` (Zenodo) | freigegeben | vollständig | `zulaessig`¹ |
| E | Running Posture | «Creative Commons Attribution 4.0 International» | freigegeben | vollständig | `ungeklaert` |
| F | UI-PRMD | Projektseite: «Open Data Commons Public Domain Dedication and License (PDDL) v1.0» | freigegeben | vollständig (4 Archive) | `zulaessig`¹ |
| G | Georgia Tech Lower-Limb | `dc.rights` «Attribution 4.0 International», `dc.rights.uri` CC BY 4.0 (DSpace) | freigegeben | Auswahl | `zulaessig`¹ (Erklärvideos: ungeklärt) |
| H | Fukuchi Running | figshare v5: **Lizenzfeld leer** (`license.name = null`) | Freigabe nötig | nein | `ungeklaert` |
| I | Weightlifting Clean | figshare v1: **Lizenzfeld leer** | Freigabe nötig | nein | `ungeklaert` |
| J | Benchmarking markerless | **nicht prüfbar**: Recherche Data Gouv «Maintenance en cours» (HTTP 503) | nicht erreichbar | nein | `ungeklaert` |
| K | FootNet | EPrints-Feld `license = cc_gnu_lgpl` (GNU LGPL) für Archiv, README, Technical-Details | freigegeben | ja, aber **nicht lesbar** (Pickle) | `zulaessig`¹ |
| L | BioCV | `all_rights_reserved`; Daten `security = staffonly`; LICENSE.md: «Users of the dataset must accept this Data Use Agreement» | Zustimmung nötig | nur öffentliche README/LICENSE | `nicht_zulaessig` |
| M | Fatigue Squat 2026 | `cc-by-4.0` (Zenodo), README: CC BY 4.0, Zitierbitte Artikel + Datensatz | freigegeben | vollständig | `zulaessig`¹ |
| N | ARKit vs. Vicon | `cc-by-4.0` (Zenodo), Zitierbitte Appl. Sci. 2022 | freigegeben | vollständig | `zulaessig`¹ |
| O | Drop Vertical Jump (VR) | `cc-by-4.0` (Zenodo) | freigegeben | vollständig | `zulaessig`¹ |
| P | FreeMoCap-Validierung | `cc-by-4.0` (Zenodo) | freigegeben | vollständig | `zulaessig`¹ |
| Q | Sana Pose Landmarks | `cc-by-4.0` (Zenodo) | freigegeben | vollständig | `zulaessig`¹ |

¹ Diese Datensätze enthalten **keine Originalbilder** von Personen. «zulässig» gilt nur für Darstellungen, die aus
Punkt- oder Markerdaten neu gerendert werden (Diagramme, Skelette). Abstrahiert heißt nicht automatisch anonymisiert:
Proportionen und Bewegungsmuster können Personen wiedererkennbar machen (Restrisiko, siehe R13-L).

## 3. Getrennte Bewertung

Spalten: **Daten** = Lizenz der Daten selbst · **Video** = Rechte an Bildaufnahmen · **Modell** = mitgelieferte
Modelle · **Software** = mitgelieferter Code · **komm.** = kommerzielle Nutzung · **PE** = Produktentwicklung KYDON
(Abstimmung, Prüfung, Fehlersuche) · **Train** = Training/Anpassung eines Klassifikators · **Bench** = Benchmarking ·
**Veröff.** = Veröffentlichung abgeleiteter Daten (Kennzahlen, kleine Prüfkurven) · **Persönlichkeit** = Recht am
eigenen Bild · **DS** = Datenschutz.

| K | Daten | Video | Modell | Software | komm. | PE | Train | Bench | Veröff. | Persönlichkeit | DS |
|---|---|---|---|---|---|---|---|---|---|---|---|
| B | CC BY 4.0 | CC BY 4.0 (Teil des Datensatzes) | – | – | ja² | ja² | ja² | ja | ja, Namensnennung, Änderungen kennzeichnen | Gesichter sichtbar; laut Methode «obtain consent before recording», Umfang unklar | Videos = personenbezogen: nur lokal, nie ins Repo, keine Bilder weitergeben |
| A | CC BY 4.0 | CC BY 4.0 | – | – | ja² | ja² | ja² | ja | ja, Namensnennung | Gesichter sichtbar; Einwilligung im Eintrag **nicht erwähnt** | wie B |
| C | CC BY 4.0 | – (Rohvideos nicht enthalten) | – | – (Pipeline nur erwähnt) | ja² | ja² | ja² | ja | ja | – | Größe/Gewicht je Person (pseudonym A–S); `meta.json` enthält Windows-Pfade mit Namen der Bearbeiter → nie ins Repo |
| D | CC BY 4.0 | – (keine Videos im Eintrag) | `2392_2024_model.osim` (CC BY 4.0) | 3 Python-Skripte (CC BY 4.0) – **nicht ausgeführt** | ja² | ja² | ja² | ja | ja | – | `participant_information.xlsx` nicht ins Repo |
| E | CC BY 4.0 | CC BY 4.0 | – | – | ja² | ja² | ja² | ja | ja, **ohne Dateinamen** | Gesichter sichtbar; Einwilligung nicht erwähnt | **Vornamen in Dateinamen** → im Repo pseudonymisiert |
| F | PDDL 1.0 | – (kein Video) | – | Visualisierungscode nicht geladen | ja | ja | ja | ja | ja (Zitierbitte) | – | pseudonym (s01–s10) |
| G | CC BY 4.0 | 2 Erklärvideos (CC BY 4.0) | OpenSim-Modelle (nicht geladen) | `Code.zip` (MATLAB) – **nicht ausgeführt** | ja² | ja² | ja² | ja | ja | Erklärvideos zeigen Personen | Körpermasse je Person (pseudonym AB01–AB13) |
| H | **unklar** | – | – | Visual3D-Pipeline | ? | **nein bis Freigabe** | nein | nein | nein | – | – |
| I | **unklar** | – | – | MATLAB-Skripte | ? | **nein bis Freigabe** | nein | nein | nein | – | – |
| J | nicht prüfbar | ? | ? | GitHub lbmc-lyon (getrennt prüfen) | ? | nein | nein | nein | nein | Videos 9 Kameras | – |
| K | GNU LGPL³ | – | 7 TensorFlow-SavedModels (LGPL³) – **nicht ausgeführt** | 3 Notebooks – **nicht ausgeführt** | ja³ | ja³ | ja³ | ja | ja³ | – | – |
| L | All Rights Reserved | 9 Kameras 200 fps, Personen erkennbar | – | Werkzeuge camera-mc-dev (eigene Lizenz) | **nein** | **nein** ohne Vereinbarung | nein | nein | nein | Einwilligung «for research purposes only» | Identifikationsverbot laut LICENSE.md |
| M | CC BY 4.0 | – (keine Videos) | OpenSim-Modell `LaiUhlrich2022_symmetric.osim` (CC BY 4.0) | – | ja² | ja² | ja² | ja | ja | – | Körpermasse, Hantelmasse je Person (anonyme Codes S01–S11) |
| N | CC BY 4.0 | – (keine Videos; nur ARKit-Gelenkpositionen) | – | – | ja² | ja² | ja² | ja | ja | – | laut Eintrag anonymisiert; Sub0–Sub9 |
| O | CC BY 4.0 | – (keine Videos) | OpenSim-Modell (CC BY 4.0) | `calculate angles.m` – **nicht ausgeführt** | ja² | ja² | ja² | ja | ja | – | `participant log.xlsx`: numerische IDs mit Alter, Körpermaßen, Körperzusammensetzung und **Instabilitätsseite (Gesundheitsdatum)** → nur lokal, nie ins Repo |
| P | CC BY 4.0 | – (README: keine Rohvideos) | – | – | ja² | ja² | ja² | ja | ja | – | de-identifiziert, keine direkt identifizierenden Angaben |
| Q | CC BY 4.0 | – (nur Winkel; Herkunft der Demovideos ungeklärt) | – | – | ja² | ja² | ja² | ja (nur Übungserkennung) | ja | – | keine personenbezogenen Daten laut Eintrag |

² CC BY 4.0 erlaubt jede Nutzung einschließlich kommerzieller, mit Namensnennung, Lizenzhinweis und Kennzeichnung von
Änderungen (siehe `attribution.md`). Abgeleitete Messgrößen dürfen veröffentlicht werden; Videos, Einzelbilder und
Renderings werden trotzdem nicht ins Repository übernommen (Persönlichkeitsrechte, §4).
³ Bewertung: Die GNU LGPL ist eine Softwarelizenz; auf Daten angewandt ist ihre Reichweite unscharf. Sie erlaubt
kommerzielle Nutzung. Praktisch irrelevant, solange die Daten nur als Pickle vorliegen (§5).

## 4. KI-Bildprüfung und Verarbeitungsort (Betreiberentscheid 20.12.2026)

Feld `kiBildpruefung` (auch in `datensaetze.json` und `tools/motion-validation/sources/quellen.json`):
`zulaessig | nicht_zulaessig | ungeklaert`. Die CC-Lizenz regelt Urheber- und Datenbankrechte, **nicht** das Recht am
eigenen Bild oder die DSGVO; maßgeblich sind deshalb Einwilligung (Umfang: Veröffentlichung, Weitergabe), Ethikvotum,
Identifizierbarkeit und Archivbedingungen.

| K | kiBildpruefung | Begründung |
|---|---|---|
| B | `ungeklaert` | Methode: «obtain consent before recording» – Umfang (Weitergabe, KI-Dienste) nicht beschrieben; kein Ethikvotum genannt; Gesichter/Körper erkennbar; CC BY 4.0. Geprüft von R13-V; externe KI-Bildprüfung laut Betreiber **gesperrt** |
| A | `ungeklaert` | Einwilligung und Ethikvotum nicht erwähnt; Personen im Studio erkennbar; CC BY 4.0 |
| E | `ungeklaert` | Einwilligung/Ethikvotum nicht erwähnt; Personen erkennbar; Vornamen in Dateinamen |
| C, D, F, K, M, N, O, P, Q | `zulaessig` | keine Originalbilder; nur Punkt-/Markerdaten pseudonymer Personen; offene Lizenz – gilt nur für daraus gerenderte Darstellungen |
| G | `zulaessig` (Messdaten) | wie oben; die zwei Erklärvideos zeigen Personen → für diese `ungeklaert`, nicht ansehen |
| P | `zulaessig` | keine Bilder (README), de-identifizierte 3D-Trajektorien; CC BY 4.0 |
| H, I, J | `ungeklaert` | Lizenz unklar bzw. Eintrag nicht erreichbar; nicht geladen |
| L | `nicht_zulaessig` | All Rights Reserved, Vereinbarung nicht abgeschlossen, Identifikationsverbot |

**Bewertung je Verarbeitungsort**

| Ort | Videodatensätze A, B, E | Punktdatensätze C, D, F, G, K, M, N, O, P, Q | nicht geladen H, I, J, L |
|---|---|---|---|
| (1) Lenovo des Betreibers, lokal | zulässig (Lizenz erlaubt Nutzung; algorithmisch, keine Weitergabe) | zulässig | – |
| (2) gehostete Entwicklungsumgebung (diese Sitzungen) | zulässig **nur algorithmisch**; extrahierte Bilder sieht kein Agent an | zulässig | – |
| (3) externes KI-Modell | **gesperrt**, solange `kiBildpruefung` ≠ `zulaessig` (auch abstrahierte Renderings) | gerenderte Diagramme/Skelette zulässig; Restrisiko Wiedererkennung beachten | nicht zulässig |
| (4) Veröffentlichung/Weitergabe | nur aggregierte Kennzahlen; keine Bilder, Videos, Renderings | Kennzahlen und kleine Prüfkurven mit Namensnennung | nicht zulässig |

Die in R13-D berechneten visuellen Fingerabdrücke (16×16- und 64×64-Graustufen) werden nur als Zahlen verglichen und
nur lokal gespeichert (`inventar.json` in `/home/user/kydon-daten/`), nie ins Repository übernommen.

## 5. Technische Sperren, die wie Lizenzgrenzen wirken

| Quelle | Befund | Umgang |
|---|---|---|
| Mendeley (A, B, E) | Einzeldatei-Endpunkt `public-files/.../file_downloaded` antwortet Skripten mit Cloudflare-Prüfung (HTTP 403, «Just a moment…») | **nicht umgangen**. Stattdessen offizieller API-Weg `public-api/zip/<id>/download/<version>` (Gesamtarchiv); jede Datei danach gegen den SHA-256 der API-Dateiliste geprüft – alle Treffer |
| OneDrive (F) | anonyme OneDrive-API verlangt Anmeldung (HTTP 401) | Download über die **öffentliche** Schaltfläche «Download» der Freigabeseite mit Standard-Playwright-Chromium, ohne Anmeldung und ohne Tarnung; `download/browser_download.mjs` bricht bei Anmelde-, Prüf- oder Zustimmungsseite ab |
| Bath (L) | Datenarchive `staffonly` | nicht angefragt, nicht geladen |
| K FootNet | alle 7 `.npy` sind Objektarrays (`descr '|O'`) = Pickle | **nicht gelesen** (nur der Kopf wurde als Text ausgewertet) |
| P FreeMoCap | Datenträger nur 14–16 GB frei (andere Pakete) | geladen mit verringerter Reserve 10 GB (`KYDON_DATEN_RESERVE_GB=10`), Archive nach geprüfter Entpackung entfernt; Belegung 1,6 GB |
| O Drop Vertical Jump | `participant log.xlsx` mit Gesundheitsangabe (Instabilitätsseite) | nur Spaltenköpfe und das Muster der ID-Spalte algorithmisch gelesen; Inhalte nie ins Repo |

## 5a. Vorfall: Bildmerkmale aus der gesperrten MyDeadlift-Testgruppe (20.12.2026, bereinigt)

- **Was geschah:** Der erste Inventarlauf für B (≈ 11:30–11:39 Uhr, Paket R13-D) hat für **alle 191 Videos**,
  also auch für die 60 Testvideos der Personen S04 und S07, ffprobe-Metadaten und einen visuellen Fingerabdruck
  berechnet (10 Einzelbilder je Video auf 16×16 Graustufen, als Zahlen; keine Bilddateien geschrieben, kein Agent hat
  Bilder angesehen). In Stufe 2 wurden 5 Kandidatenpaare **innerhalb** der Testgruppe mit 64×64-Bildfolgen
  verglichen (nur Abstandswerte gespeichert); kein Paar zwischen Entwicklungs- und Testgruppe.
- **Gespeichert war:** `/home/user/kydon-daten/B-mydeadlift/inventar.json` (Fingerabdrücke und ffprobe-Werte je
  Video, Kandidatenpaare). Im Repository nur Aggregate (Auflösungsverteilung, Zahl der Kandidaten) im Commit
  `df44dd8` (`manifests/B-mydeadlift.inventar.json`), keine Fingerabdrücke.
- **Bereinigt:** `inventar.json` gelöscht und ohne Testgruppe neu erzeugt (Testvideos dort nur noch mit Pfad, Größe,
  SHA-256 und `gesperrt: true`); das Repo-Aggregat ist neu erzeugt (nur 131 Entwicklungsvideos). Einen
  Zwischenspeicher gab es für B nicht.
- **Vorkehrung:** `quellen.json` → `sperre` für B; `motion:inventory` schließt gesperrte Dateien **vor dem Öffnen**
  aus. Duplikatprüfung Entwicklung↔Test erst in der Endauswertung (R13-Q).
- **Bewertung:** Die Endauswertung ist nicht beeinflusst worden (keine Schwellen oder Verfahren wurden an diesen
  Werten eingestellt; der Fingerabdruck dient nur der Duplikatsuche). Die alten Aggregate bleiben in der Git-Historie.

### 5b. Vorfall: Winkelzeilen eines Testvideos angezeigt (20.12.2026)

Beim Untersuchen der mitgelieferten CSV-Winkeldateien (R13-P) wurden einige
Zeilen eines MyDeadlift-Testvideos (Gruppe S04/S07) im Werkzeugprotokoll
ausgegeben. Es waren nur Zahlen aus der CSV der Autoren (MediaPipe-Winkel),
keine Bilder; verarbeitet, gezählt oder gespeichert wurde nichts. Für das
Auswerteverfahren wurde nichts daraus abgeleitet. Ursache war eine Untersuchung
von Hand an der Sperre vorbei; die Werkzeuge selbst lesen die CSV nur über die
Auswahl (`lib/auswahl.mjs`, z. B. `statistics/mydeadlift.mjs`), die die
Testgruppe ohne `--endtest` ausschließt. Regel seither: Dateien der Testgruppe
auch von Hand nicht öffnen oder ausgeben, bis die Endauswertung (R13-Q) beginnt.

## 6. Offene Fragen an den Betreiber (neu, nicht Teil von A1–A18; kein Autorenkontakt)

| Nr. | Frage | Quelle |
|---|---|---|
| L1 | Fukuchi: Lizenzfeld leer, Aufsatz (PeerJ 2017) nennt CC BY – genügt der Aufsatz als Lizenzbeleg? | H |
| L2 | Weightlifting Clean: keine Lizenzangabe – ohne Autorenkontakt nicht klärbar; verwerfen? | I |
| L3 | FootNet: Pickle-Daten – eingeschränkten Leser mit Positivliste in isolierter Umgebung freigeben oder verwerfen? | K |
| L4 | BioCV: Antrag (Data Use Agreement, «research purposes only») stellen oder verwerfen? | L |
| L5 | A, B, E: `kiBildpruefung` bleibt `ungeklaert` – Klärung des Einwilligungsumfangs ohne Autorenkontakt nicht möglich | A, B, E |
| L6 | Recherche Data Gouv (J): erneut prüfen, sobald der Dienst antwortet (`npm run motion:sources`) | J |
