# C20 – Tactical und Organisationsanforderungen

Stand: 22.12.2026, **KI-Erstlesung**, nichts freigegeben. Dieses Dossier enthält **keine Grenzwerte, Punktetabellen,
Perzentile oder Gewichte** aus den Quellen, nur Fundstellen. Keine der Behörden- oder Verbandsquellen weist in dem,
was gelesen wurde, eine freie Lizenz aus. `bundeswehr.de` wurde nicht abgerufen.

## 0. Drei Kategorien, nie vermischen

| Kürzel | Kategorie | Bedeutung | Darf in KYDON |
|---|---|---|---|
| **M** | Mindestanforderung | organisationseigene Bestehensschwelle für den Dienst (Erhalt, Ausbildung) | nur mit Erlaubnis/freier Lizenz, je Organisation und Fassung, nie als Norm |
| **E** | Eignungskriterium | Auswahl-/Einstellungstest, teils mit Punkten und Rangfolge | wie M; zusätzlich Zielgruppe «Bewerbende» |
| **W** | wissenschaftlicher Referenzwert | Verteilung in einer beschriebenen Stichprobe | nur freie Lizenz, passendes Protokoll, Zweitlesung; ist keine Anforderung |

Lesestatus: **voll** = Text der Seite/des PDF extrahiert und im relevanten Teil gelesen (auszugsweise, nicht jede Seite);
**Suche** = nur Suchtreffer oder dessen maschinelle Zusammenfassung; **nein** = nicht abrufbar (Fehlercode in Klammern)
oder nicht geöffnet. «Version: unbekannt» heißt: im gelesenen Text nicht gefunden. «Gültig» ist nirgends bestätigt,
wenn nicht ausdrücklich genannt.

## 1. Tests im Bereich (Katalogkennung und heutiger Stand)

Profile `police`, `firefighter`, `military`, `special_forces`, `ems` (`src/data/sportProfiles.ts`), Batterie `tactical`.
Berührte Kennungen: `cooper_12min`, `shuttle_4x10m`, `standing_broad_jump`, `grip_hang_time`, `casualty_drag_20m`,
`beep_test_20m`, `run_1000m`, `run_5k`, `pull_up_max_reps`, `deadlift_3rm_aft`, `hand_release_push_up`,
`sprint_drag_carry`, `plank_hold`, `run_2_mile`.
Vergleichsstand: die vier US-Army-Anker sind zurückgezogen (`referencesWithdrawn.ts`); `references.ts` führt
«Tactical: Behördentests» als zurückgehalten. Für 3000-m-Lauf, Beugehang, Wechselsprünge und Kasten-Bumerang-Test
wurde in der Slug-Suche keine passende Kennung gefunden (nicht vollständig geprüft).

## 2. Fundstellen

### 2.1 Polizei Deutschland

| ID | Organisation / Land DE | Kat. | Testprotokoll (ohne Werte) | Zielgruppe | Version / Gültigkeit | URL | Lesung |
|---|---|---|---|---|---|---|---|
| P-BPOL | Bundespolizei | E | Koordinations-Parcours; Pendellauf 4×10 m mit Kastenanschlag; 12-Minuten-Lauf; Punktesystem | Bewerbende Polizeivollzugsdienst | Datei-Metadaten 04/2024; Fassung im Text unbekannt | https://www.komm-zur-bundespolizei.de/wp-content/uploads/2023/04/Bundespolizei_Infoblatt_Sporttest.pdf | voll |
| P-BTPOL | Polizei beim Deutschen Bundestag (**nicht** Bundespolizei) | E | gleicher Aufbau wie P-BPOL | Bewerbende | Seitendatum 10.09.2025 | https://www.bundestag.de/resource/blob/1132516/sporttest.pdf | voll |
| P-BY | Bayern | E | Springen über Kleinbank (30 s); Bankdrücken geführt, körpergewichtsbezogen; Pendellauf mit Bänken; Cooper-Test. Muss bestanden werden, Note nur für Rangfolge bei Gleichstand | Bewerbende | Handout-Pfad 2025/05, «V6» | https://team.polizei.bayern.de/deine-einstellungspruefung/ · https://team.polizei.bayern.de/wp-content/uploads/2025/05/Handout_Einstellungspruefung_A5_V6.pdf | voll |
| P-BB | Brandenburg | E | 12-Minuten-Lauf, nach Alter und Geschlecht gestaffelt | Bewerbende | unbekannt | https://polizei-brandenburg-karriere.de/auswahlverfahren | voll |
| P-RP | Rheinland-Pfalz | E | Klimmzughang (Haltezeit); Standweitsprung; 12-Minuten-Lauf | Bewerbende | «Stand: 18.06.26» | https://www.polizei.rlp.de/fileadmin/polizei.rlp.de/Karriere/Dokumente/Testbeschreibung_Sporttest_2024_Bewerber_01.pdf | voll |
| P-HH | Hamburg | E | mehrere Stationen, u. a. Fahrradergometer mit Spiroergometrie (PDF-Text stark zerstört) | Bewerbende | 2019er Fassung geöffnet; neuere 2023 nicht lesbar | https://karriere-polizei.hamburg.de/wp-content/uploads/2023/07/060723_sportbroschuere-2.pdf | teilweise |
| P-BW | Baden-Württemberg | E | Nachweis Deutsches Sportabzeichen (DOSB-Bedingungen) statt eigenen Tests | Bewerbende | LT-Drs. 17/8186, 22.01.2025 | https://www.landtag-bw.de/resource/blob/556662/cde98fd0b0509fcf8392c8fbe362a77b/17_8186_D.pdf | voll |
| P-NW | Nordrhein-Westfalen | E | Sportabzeichen + Schwimmnachweis (laut Sekundärquelle) | Bewerbende | unbekannt | https://polizei.nrw/artikel/das-sportabzeichen-fuer-deine-bewerbung-bei-der-polizei | nein (503) |
| P-ST | Sachsen-Anhalt | E | Sportabzeichen-Nachweis (laut Suchtreffer) | Bewerbende | Infoblätter 2026 | https://polizei.sachsen-anhalt.de/fileadmin/Bibliothek/Politik_und_Verwaltung/MI/Polizei/Bannerbilder/Infobl%C3%A4tter_2026_-_online.pdf | Suche |
| P-HB | Bremen | E | sportpraktischer Test bzw. Sportabzeichen/Rettungsabzeichen (Treffer uneinheitlich) | Bewerbende | Erlass SI 3-17/101, 05.11.2024 | https://www.inneres.bremen.de/sixcms/media.php/13/Erlass_Auswahlpr%25C3%25BCfung_SI-3-17-101.pdf | nein (403) |
| P-BE | Berlin | E | Hindernisparcours; 2000-m-Lauf (laut Flyer/Sekundär) | Bewerbende | unbekannt | https://service.berlin.de/dienstleistung/330028/standort/330511/ | Suche |
| P-SN | Sachsen | E | Sporttest im Auswahlverfahren; Protokoll unbekannt | Bewerbende | gefundene Verordnung ältere Fassung | https://recht.sachsen.de/vorschrift_gesamt/21006/49976.pdf | Suche |
| P-SL | Saarland | E | Sportabzeichen statt Sporttest (nur Sekundärquelle) | Bewerbende | unbekannt | keine amtliche Fundstelle | nein |
| P-NI, P-HE, P-TH, P-MV, P-SH | Niedersachsen, Hessen, Thüringen, Mecklenburg-Vorpommern, Schleswig-Holstein | E | **offen** | – | – | keine belastbare amtliche Fundstelle (Niedersachsen-Treffer leitete auf eine Seite mit Platzhaltertext) | nein |

PDV 300 regelt laut Suchtreffern die polizeiärztliche Diensttauglichkeit, nicht den Sporttest; nicht gelesen.
Regelmäßige Fitnessnachweise im Dienst (**M**) wurden nicht systematisch erhoben (BW-Drucksache fragt danach; Antwortteil
nicht ausgewertet).

### 2.2 Bundeswehr (DE)

| ID | Gegenstand | Kat. | Protokoll laut Sekundärquellen | Fundstelle | Lesung |
|---|---|---|---|---|---|
| BW-BFT | Basis-Fitness-Test | M | Pendellauf 11×10 m; Klimmhang; 1000-m-Lauf (Ergometer als Ersatz) | https://de.wikipedia.org/wiki/Basis-Fitness-Test | Suche |
| BW-KSK/SpezKr, Eignungsfeststellung | Auswahl | E | unbekannt | nur `bundeswehr.de` | gesperrt |

Keine amtliche Fundstelle außerhalb der gesperrten Domain. Primärvorschrift (Zentralvorschrift) nicht gelesen.

### 2.3 Feuerwehr, Rettungsdienst, Spezialeinheiten (DE)

| ID | Organisation | Kat. | Testprotokoll (ohne Werte) | Zielgruppe | Version | URL | Lesung |
|---|---|---|---|---|---|---|---|
| F-DSHS | «Physische Eignungsfeststellung für die Berufsfeuerwehr in Deutschland», Testhandbuch (DSHS Köln laut Städten) | E | Pflicht: Balancieren, Liegestütze, Wechselsprünge, Beugehang, seitlicher Medizinballwurf, CKCU-Test, Kasten-Bumerang-Test, Personenrettung (Dummy), 3000 m; optional u. a. Handkraft, 400 m, Streckentauchen, 200 m Schwimmen, Drehleiter, Atemschutzparcours | Bewerbende | 3.0, Stand 01.01.2017; Aktualität unbekannt | https://www.dresden.de/media/pdf/feuerwehr/ausbildung/Physische_Eignungsfeststellung_fuer_die_Berufsfeuerwehr_in_Deutschland_-_Offizielles_Testhandbuch_3.0_final.pdf | voll (Auszüge) |
| F-M | BF München (112 Direkt Leitstelle) | E | sieben Aufgaben in fester Folge, u. a. Schiebleitersteigen, Wechselsprünge, Beugehang, Pendellauf | Bewerbende Brandmeisteranwärter | Dateiname 2027 | https://stadt.muenchen.de/dam/jcr:7d9f28df-861d-4898-a270-f7215ba7804c/112DirektLeitstelle_Beschreibung_Sporttest_2027.pdf | voll (Auszüge) |
| F-A | BF Augsburg | E | 3000 m; Drehleiter; Wechselsprünge; Beugehang; Kasten-Bumerang; Personenrettung; Schwimm-/Tauch-Kombination | Bewerbende | «Stand: Juli 2025» | https://www.augsburg.de/fileadmin/user_upload/buergerservice_rathaus/Feuerwehr/Karriere/250715_BF_Augsburg-Einstellungstest.pdf | voll |
| F-WI | BF Wiesbaden | E | nach Vorgaben DSHS Köln, neun Disziplinen | Bewerbende | unbekannt | https://www.wiesbaden.de/leben-wohnen/feuerwehr-notfaelle/ehrenamt-beruf-karriere/informationen-zum-auswahlverfahren | voll (Auszüge) |
| F-K | BF Köln | E | körperlicher Eignungstest (Stationen nicht erfasst) | Brandmeister | unbekannt | https://www.stadt-koeln.de/politik-und-verwaltung/feuerwehr/ausbildung/eignungstest-fuer-brandmeisterinnen-stufenausbildung-brandmeisterinnen | voll (ohne Protokoll) |
| F-DFFA | Deutsches Feuerwehr-Fitness-Abzeichen (DFS e. V.) | Leistungsabzeichen (**weder M noch E**) | je eine Disziplin aus Ausdauer, Kraft, Koordination; Bronze/Silber/Gold | Feuerwehr und weitere BOS | Broschüre 2019 | https://dfs-ev.de/wp-content/uploads/2024/05/BROSCHRE2019_AK_1.pdf | voll (Auszüge) |
| R-AC | BF Aachen, Notfallsanitäter | E | angepasstes DSHS-Verfahren mit Punkten; Schwimm-Kombination, 200 m Schwimmen, Drehleiter u. a. | Bewerbende, minder-/volljährig | «Stand November 2024» | https://karriere.aachen.de/wp-content/uploads/2024/11/Sporttest_BF_Aachen_NotSan_20241102.pdf | voll (Auszüge) |
| R-BI | BF Bielefeld, Notfallsanitäter | E | 3000 m; Liegestütze mit Tempovorgabe; Wechselsprünge über Stange; Personenrettung (Dummy) | Auszubildende | «Stand 20.01.2020» | https://www.bielefeld.de/sites/default/files/dokumente/KET_NFS_Testhandbuch_2020_01_20.pdf | voll |
| S-DE | GSG 9, SEK | E | **offen**, keine amtliche Protokollseite gefunden bzw. abrufbar | – | – | https://www.komm-zur-bundespolizei.de/gsg-9/ (404) | nein |

Hilfsorganisationen (DRK, Johanniter u. a.): kein körperlicher Eignungstest gefunden (kein Beleg, dass es keinen gibt).

### 2.4 Ausland

| ID | Organisation / Land | Kat. | Testprotokoll | Zielgruppe | Version / Gültigkeit | URL | Lesung / Rechte |
|---|---|---|---|---|---|---|---|
| US-AFT | US Army, USA | M | 3RM-Kreuzheben (Hex-Bar); Hand-Release-Liegestütz; Sprint-Drag-Carry; Plank; 2 Meilen | Soldaten; getrennte Standards Kampf-/Nichtkampfverwendung | wirksam 01.06.2025, Sanktionen ab 01.01.2026 | https://www.army.mil/aft/ | voll; US-Bundeswerk, voraussichtlich gemeinfrei (17 U.S.C. §105), für Seite/Tabellen **noch nicht bestätigt** |
| US-USMC | Marine Corps | M | PFT/CFT; MCO 6100.13A, MARADMIN 613/25 | Marines | Änderungen ab 2026 | https://www.marines.mil/News/Publications/MCPEL/Electronic-Library-Display/Article/2524537/mco-610013a-wadmin-ch-5/ | nein (403) |
| US-USN | Navy PRT, Guide-5A | M | unbekannt (Sekundär: Liegestütz, Plank, Lauf/Alternativen) | Navy | Dez. 2025 laut Treffer | https://www.mynavyhr.navy.mil/Portals/55/Support/Culture%20Resilience/Physical/Guide-5A%20Physical%20Readiness%20Test.pdf | nein (403) |
| US-USAF | Air Force PFA | M | Quellen widersprechen sich zur Ausdaueroption | Airmen | neue Standards ab 01.07.2026 | https://www.af.mil/News/Article-Display/Article/4371953/air-force-updates-fitness-test-requirements/ | Suche |
| US-CPAT | IAFF/IAFC, USA/Kanada | E | standardisierter Stationenparcours für Feuerwehrbewerbende | Bewerbende | seit 1999; Handbuchausgabe 04/2019 genannt | https://www.iaff.org/cpat/ | voll (Übersicht); © IAFF, Lizenzprogramm |
| US-FBI | FBI | E | unbekannt | Special Agents | – | https://www.fbijobs.gov/special-agents/physical-requirements | nein (403) |
| CA-RCMP | Royal Canadian Mounted Police | E | Police Fitness Assessment (Field-Variante), Selbsttests | Bewerbende, Kadetten | unbekannt | https://rcmp.ca/en/careers-rcmp/police-officer-careers/physical-standards-become-rcmp-officer | voll; Rechte nicht geprüft |
| CA-FORCE | Canadian Armed Forces | M | FORCE Evaluation / Common Military Tasks Fitness Evaluation, jährlich; DAOD 5023-2 | CAF-Angehörige | CMTFE-Handbuch Juni 2026 laut Treffer | https://cfmws.ca/sport-fitness-rec/fitness-testing/cmtfe-force-evaluation | voll (Übersicht); «All rights reserved» |
| UK-POL | College of Policing | E | Job-Related Fitness Test (Multi-Stage-Lauf; Chester-Laufbandtest als Alternative) | Bewerbende, Spezialfunktionen | unbekannt | https://www.college.police.uk/print/pdf/node/4622 | nein (403) |
| UK-ARMY | British Army | M/E | Role Fitness Test (Soldier), rollenbezogen, ohne Alters-/Geschlechtsstaffel | Ground Close Combat | unbekannt | https://www.army.mod.uk/army-careers/careers/entry-requirements-and-standards/physical-employment-standards | nein (403); OGL **nicht** bestätigt |
| UK-RN / UK-RAF | Royal Navy, RAF | E | Pre-Joining Fitness Test (Lauf; Taucher/Royal Marines mit Zusatz) | Bewerbende | unbekannt | https://www.royalnavy.mod.uk/careers/joining-process/pre-joining-fitness-test · https://recruitment.raf.mod.uk/fitness-in-the-raf/fitness-test-exercises/ | nein (403) |
| AT-JK | Jagdkommando, Österreich | **keines von beiden** (Trainings-/Einstufungshilfe) | u. a. Critical-Velocity-Test | Anwärter | v1.1 | https://karriere.bundesheer.at/fileadmin/pdf/Jagdkommando/Jagdkommando_Tactical-Fitness_Einstufung_v1.1.pdf | voll (Auszüge); © Jagdkommando |
| CH-AAD10 | Schweizer Armee, AAD 10 (Spezialeinheit) | E | Liegestütze, Rumpfbeugen, Klimmzüge, 5-km-Geländelauf, Eilmärsche mit Gepäck, 300 m Schwimmen | Vorauswahlkurs | unbekannt | https://www.vtg.admin.ch/dam/de/sd-web/RYQYto7EbrfN/sporttestvorauswahld.pdf | voll; Rechte nicht geprüft |

Nicht erreicht bzw. nicht gesucht: Australien (ADF, Seite 404), Neuseeland (Polizei, 403), österreichische Polizei/Cobra,
Schweizer Polizeien, Frankreich, Niederlande, Skandinavien.

### 2.5 Wissenschaftliche Referenzwerte (W) – nur Abstract (PubMed)

Lizenzabfrage scheiterte mehrfach an der Ratenbegrenzung: **Lizenz bei allen ungeprüft**, daher nur Fundstelle.
Retraktion/Korrektur nicht geprüft.

| ID | Zitat | DOI / PMID | Population, n | Kennzahlen / Messverfahren | Tabelle |
|---|---|---|---|---|---|
| W1 | Poirier u. a. 2023, J Strength Cond Res | 10.1519/JSC.0000000000004210 / 36515608 | Polizei-Rekrut:innen Québec, n=7234 | VO2max, **geschätzt** aus Einstellungsparcours | nicht gelesen |
| W2 | Štefan u. a. 2022, JSCR | 10.1519/JSC.0000000000003853 / 33009346 | Polizist:innen 1. Jahr, Kroatien, 19–28, n=773 | Polygon rückwärts, Standweitsprung, Sit-and-reach, 2,4 km; Perzentilkurven | nicht gelesen |
| W3 | Lockie u. a. 2022, JSCR | 10.1519/JSC.0000000000004197 / 35180188 | Polizei, Gesundheitsprogramm, 20–50+, 2018/2019 | VO2max (geschätzt), Liegestütz, Jump, Griffkraft, Sit-ups, Bankdrück-Verhältnis | nicht gelesen |
| W4 | Campbell u. a. 2024, JSCR | 10.1519/JSC.0000000000004885 / 39074172 | Polizei-Rekrut:innen Australien, n≈1500 | 20-m-Shuttle, 2,4 km; Perzentile nach Alter/Geschlecht | nicht gelesen |
| W5 | Marins u. a. 2025, JSCR | 10.1519/JSC.0000000000004980 / 39590513 | Bundesstraßenpolizei Brasilien, 21–70, n=8628 | 12-Minuten-Lauf, Sit-ups und Liegestütz 60 s, Standweitsprung; Quantilregression | nicht gelesen |
| W6 | Tinsley u. a. 2025, J Occup Environ Med | 10.1097/JOM.0000000000003444 / 40358999 (PMC12379772) | Feuerwehr USA, n=3867 | Körperzusammensetzung, Belastungstest, Lungenfunktion | nicht gelesen; PMC-Lizenz als Erstes prüfen |
| W7 | de la Motte u. a. 2016, J Athl Train | 10.4085/1062-6050-51.9.11 / 27831746 (PMC5224731) | US-Militärbewerbende, n=1714 (gescreent weniger) | FMS, Y-Balance, Kniebeuge-Screen, LESS | nicht gelesen |

Für Bundeswehr, deutsche Polizei und deutsche Feuerwehr wurde keine Normstudie gefunden (Suche nicht erschöpfend).

## 3. Protokollabgleich

| Test (App) | Quelle | Urteil |
|---|---|---|
| `cooper_12min` | P-BPOL, P-BY, P-BB, P-RP, W5 | Dauer passt; Untergrund, Messgenauigkeit, Abbruchregeln je Organisation: **unklar** |
| `shuttle_4x10m` | P-BPOL | **weicht ab**: App Linien, Fuß hinter die Linie; BPOL Turnkästen mit Handanschlag |
| `shuttle_4x10m` | P-BY | **weicht ab**: Bänke werden übersprungen |
| `standing_broad_jump` | P-RP, W2, W5 | **unklar/weicht ab**: RP erlaubt Ausfallschritt bzw. Abstützen nach vorn und misst an der hinteren Ferse; App verlangt beidbeinige Landung ohne Rückfallen |
| `grip_hang_time` | P-RP, F-*, R-* | **unklar**: Organisationen messen Beugehang (gebeugte Arme); App-Protokoll nicht darauf festgelegt geprüft |
| `casualty_drag_20m` | R-BI, F-A, F-DSHS | **weicht ab**: App 20 m rückwärts mit freier Puppenmasse; R-BI Runden um Pylonen mit fester Masse |
| `run_1000m` | BW-BFT | unklar (Primärquelle fehlt) |
| `hand_release_push_up`, `sprint_drag_carry`, `deadlift_3rm_aft`, `plank_hold`, `run_2_mile` | US-AFT | Testfamilie passt; Ausführungsdetails nicht Punkt für Punkt geprüft |

## 4. Übernahmefähige Werte

**Keine.** Es liegt weder eine Erlaubnis noch eine bestätigte freie Lizenz zusammen mit passendem Protokoll vor.
Kandidaten für eine Lizenzprüfung: US-AFT (Gemeinfreiheit), W6 und W7 (PMC-Lizenzfeld).

## 5. Reliabilität, Messfehler, kleinste relevante Veränderung

Für die Organisationsprotokolle wurde **keine** Quelle gelesen. F-DSHS behandelt Gütekriterien und Berufsbezug;
die Kennwerte wurden nicht ausgewertet. `change.ts` kann aus diesem Bereich nichts Neues übernehmen.

## 6. Lücken, Widersprüche, Vorschlag

**Widersprüche zum App-Stand (Handlungsbedarf):**
1. `sportProfiles.ts`, Profile `police`, `military`, `special_forces`: Begründungstexte sagen «der offizielle
   Behördentest» (`run_2_mile`, `hand_release_push_up`, `sprint_drag_carry`). Gemeint ist der **US Army Fitness Test**.
   Für deutsche Polizeien ist das falsch; keine der gelesenen deutschen Polizeiquellen enthält diese Tests.
   Vorschlag: Organisation und Land nennen; bei `police` die AFT-Bezüge entfernen oder als «US Army» kennzeichnen.
2. Ein einziges Profil «Polizei» deckt Länder mit verschiedenen Verfahren (eigener Test, Sportabzeichen, Ergometer).
3. Gleiche Testnamen (Pendellauf, Beugehang, Personenrettung) verdecken verschiedene Protokolle.

**Vorschlag:** *nur Fundstelle* für alle M/E-Quellen; *Eigenvergleich* als Bewertung; keine Übernahme.
Falls später gebaut: Datensatz je Organisation mit Land, Kategorie (M/E/W), Version, gültig-ab/-bis, Zielgruppe,
Protokoll-ID, URL, Abrufdatum, Nutzungsstatus; kein Wert ohne Fassung, keine Übertragung zwischen Organisationen.
Rechteanfragen an Organisationen nur nach ausdrücklicher Freigabe durch den Nutzer.

**Als Nächstes:** fehlende fünf Länder; GSG 9/SEK; Bundeswehr-Primärvorschrift über eine zulässige Fundstelle;
Lizenzen W1–W7; Zweitlesung der Zeilen mit Status «voll» (Auszugslesung) und aller «Suche»-Zeilen.
