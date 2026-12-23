# ABNAHMEMATRIX (Abschnitt 7 und die Zeilen D2, D3, D5, E1, F3, F6, F7, G1, G3, G4: Stand 23.12.2026, 14:35 UTC; übrige Zeilen: Stand 22.12.2026, 18:00; Einzelbefunde je Paket: `docs/sprint/ABNAHME-PAKETE.md` auf `cloud/s-abnahme`)

Statuswerte, getrennt gehalten: **erledigt** (integriert und nachgewiesen), **teilweise**, **blockiert** (externe Voraussetzung fehlt), **ungeprüft**, **offen**.
**Abgenommen ist bisher nichts.** Die Spalte «Abnahme» wird erst «ja», wenn die unabhängige Prüfung nach Abschnitt G des Masterauftrags vorliegt
([docs/masterauftraege/01-UMSETZUNGSAUFTRAG.md](docs/masterauftraege/01-UMSETZUNGSAUFTRAG.md), [MASTERORDER.md](docs/masterauftraege/MASTERORDER.md)).
Belege: Quelltext und Prüffälle in diesem Repository, Prüfberichte in [docs/audit/](docs/audit/).

## 1. Fachliche Integrität (Auftrag D)

| ID | Anforderung | Status | Nachweis / Lücke | Abnahme |
|---|---|---|---|---|
| D1 | Alter Zustand reproduziert, neun Regressionsproben, 27.885 Fälle um plausible Werte erweitern | teilweise | Proben auf Basis 9/9 rot (erwartet) und in die Suite übernommen; Erweiterung der 27.885 Fälle offen | nein |
| D2 | Richtung je Kennzahl, 36 Würfe nie schlechter als 18; 22 Bandtabellen je Grenze | teilweise | Richtung je Kennzahl unabhängig geprüft (A04, `tests/abnahme-richtung.spec.ts`, alle drei Browser). Offen: Grenzinklusion je Tabelle nicht vollständig | nein |
| D3 | Kein Altersersatz, Alter am Messdatum | teilweise | Alter am Messtag unabhängig geprüft (A02, `tests/abnahme-messalter.spec.ts`, alle drei Browser). Einschränkung: Zeitzonen nur gerechnet | nein |
| D4 | Gemeinsame Referenzauswahl für alle Ausgaben | teilweise | `src/domain/referenceSelection.ts` integriert; Einordnung in `features/tests` auf `selectForResult` umstellen (Nachlauf) | nein |
| D5 | Perzentile nur im belegten Bereich, kein Gesamtwert mit Gruppenmischung | teilweise | Keine Stufe ausserhalb des Belegs: A15, alle 11 Gruppengrössen in drei Browsern (`cloud/s-abnahme-basis`), Zweig `cloud/basis-formel` noch nicht integriert. Profil: A20, Mangel PR-6 | nein |
| D6 | Rohdaten, Referenzversion, Regel-ID; historische Ansicht von Neuberechnung trennen; Altdaten erhalten | teilweise | Stempel integriert; Altwert-Kennzeichnung an allen Stellen **nicht bestanden** | nein |

## 2. Referenzen und Wissenschaft (Auftrag E, Wissenschaftsaufträge)

| ID | Anforderung | Status | Nachweis / Lücke | Abnahme |
|---|---|---|---|---|
| E1 | Versionierte Referenzbasis mit Build-Prüfung | erledigt (Integration) | `src/data/referenceBase/`, `npm run check:refbase`; unabhängig geprüft (A05, A06: 17 von 18 absichtlichen Fehlern erkannt) | nein |
| E2 | Geprüfte Referenzen anbinden, Ungeklärtes sperren | teilweise | Anbindung integriert (`refint`); 15 gezeigte Fremdvergleiche: 0 unverändert bestätigt, Sperrung/Korrektur (31 Einträge) in Arbeit | nein |
| E3 | Entscheidung je Masterzeile mit Beleg | offen | Matrix nur heuristisch (624 Zeilen, 270 ungeprüft) | nein |
| E4 | Priorität 1 (FRIEND, Cooper, Griffkraft, Jugend bis Senioren, CMJ, SJFT, Judogi) | teilweise | Risikofälle doppelt gelesen; Rest offen ([WISSENSCHAFT.md](WISSENSCHAFT.md) §6) | nein |
| E5 | Priorität 2 (elf Bereiche) | teilweise | Erstlesung 643 Einträge; Zweitlesung unvollständig | nein |
| E6 | Acht Sportprofile, Batterien, Endpunkte trennen | offen | – | nein |
| E7 | Fünf Wurfregeln (Judo, Ringen) | teilweise | Grenzen bestätigt; Abschluss je Regel im Code offen | nein |
| E8 | Vorher/Nachher nach Geschlecht, Alter, Sport, Belegqualität | offen | – | nein |
| E9 | Quellenmatrix mit Prüfergebnis | offen | Altinventar nicht mit Zweitlesung abgeglichen | nein |
| W-T | Tactical nach Organisation, nur öffentlich | offen | Entscheidung N2; keine Erhebung begonnen; `bundeswehr.de` gesperrt | nein |
| W-M | Monatlicher Wissenschaftslauf | teilweise | Zeitplan in der Cloud angelegt, erster fälliger Lauf 03.01.2027; Datenarchive und Zweitrecherche werden ergänzt | nein |
| W-R | Nutzungsanfragen Agostinho/Kaminsky | blockiert | Versand nur mit Freigabe des Nutzers | nein |

## 3. Bedienung (Auftrag F)

| ID | Anforderung | Status | Nachweis / Lücke | Abnahme |
|---|---|---|---|---|
| F1 | Einstieg, Rollen, Login-Rückweg, Zeit/Material | teilweise | integriert (nur Chromium geprüft); Rolle «beides» nur lokal, Einwilligungstext offen | nein |
| F2 | Navigation Übersicht/Messen/Leistungsprofil/Entwickeln, Sportsuche | teilweise | W3-N integriert, Suche integriert; Doku nachführen (`docs/produktdoktrin.md` §6) | nein |
| F3 | Testvorbereitung (Zweck, Material, Dauer, Abbruch, Einordnung) | teilweise | A08: A08-4 und A08-12 behoben auf `cloud/b-testvorbereitung-2`, noch nicht integriert; Kamera nur bei belegter Eignung: offen | nein |
| F4 | Ergebnis in Alltagssprache, 4:45 min/km, Eigenvergleich | teilweise | W3-E integriert; Textgegenlesung und Nachlauf offen | nein |
| F5 | Reiner Diagnostikpfad mit Wiederholung und Bericht | teilweise | W3-D integriert (`planRetest`); Wiederholungskarte (selbst geplanter Retest) offen | nein |
| F6 | Coach: Kennung, Namen, Testtag, Korrektur, Teams 1 bis 250, Verein/Multisport | teilweise | A13: Zahlen bei 1 bis 251 Personen stimmen; Mängel A13-2 und A13-4; Trainerteam über den Server nicht geprüft | nein |
| F7 | Trainingsdaten: 100/101/300 Wiederholungen, Dauer, Timer | teilweise | A10: T1 bis T13 behoben und in drei Browsern geprüft; Uhr/Puls im Player nach Neuladen offen | nein |
| F0 | Marke 17B, Designsystem, Produktvorschauen | teilweise | Originale und Design-Zweig integriert (`1526434f`); Vorschauabgleich offen | nein |

## 4. Abgleich und Datenintegrität (Entscheidungen N5, N8, N9)

| ID | Anforderung | Status | Nachweis / Lücke | Abnahme |
|---|---|---|---|---|
| S1 | Datenverlustfälle beim Abgleich beheben | teilweise | 15 Fehler behoben auf `cloud/p0-gesamt` (nachgestellter Server); zwei Gegenprüfungen fanden weitere, Behebung läuft; Prüfung am echten Stack ausstehend; nicht integriert | nein |
| S2 | Konflikte beide Versionen erhalten, Gegenüberstellung, drei Optionen | teilweise | Dreiwegevergleich mit Revisionen, Konfliktansicht mit beiden Fassungen integriert; Korrekturen dazu auf `cloud/p0-gesamt` | nein |
| S3 | Wiederherstellung mit Vorschau und Auto-Sicherung | teilweise | Wiederherstellung mit Vorschau und Sicherungspunkt gebaut; Korrekturen dazu auf `cloud/p0-gesamt` | nein |
| S4 | Realprüfung mit echtem lokalem Supabase-Stack | teilweise | Echter lokaler Stack läuft in der Cloud: Szenarien 01–19, 20, 20b grün, 20c, 20d, 21, 21b, 22 rot (Stand vor den Korrekturen); RLS 110 von 110 | nein |
| S5 | Neue Konten ohne `profiles`-Zeile; Anmelde-Schleife bei Uhr 3 Tage vor | offen | neu gefunden, Ursache in Migrationen/Auth-Pfad zu prüfen | nein |
| S6 | Rollen- und Teamtrennung, RLS | teilweise | RLS 59 von 60 grün lokal; Rechteprüfung der Rollen nicht abgeschlossen | nein |

## 5. Querschnitt (Auftrag G)

| ID | Anforderung | Status | Nachweis / Lücke | Abnahme |
|---|---|---|---|---|
| G1 | Typ, Lint, Build, Sprachprüfung | erledigt (zuletzt grün) | Typprüfung und Bau auf `3bb37487` grün (23.12.); vor der Abnahme auf dem endgültigen Stand wiederholen | nein |
| G2 | Volle Suite Chromium; Plan off/on/preview | teilweise | Volllauf auf `87e91cd`: Telefon 3650 grün/7 rot/19 aus, Desktop 3630/6/40; neuer Lauf auf `5b2f604` unterwegs | nein |
| G3 | Firefox, WebKit | teilweise | Abnahmefälle je Paket in Firefox und WebKit über GitHub (Läufe in Abschnitt 7). Kein Volllauf der Suite. WebKit ist nicht das echte iPhone ([docs/sprint/PRUEFUNG-IPHONE.md](docs/sprint/PRUEFUNG-IPHONE.md)) | nein |
| G4 | Breiten 320 bis 1920, Tastatur, 200 % Zoom, axe, Lighthouse | teilweise | Designstand `6a978527`, Chromium: 320, 360, 375, 390, 412, 430, 768 und 1280 px auf allen Seiten ohne Querrollen, 200 und 400 % Zoom, Tab-Lauf, axe (`tests/abnahme-a11y.spec.ts` auf `cloud/s-abnahme-design`). Offen: A14-1 bis A14-4, A14-12, 1920 px, Lighthouse, echter Bildschirmleser | nein |
| G5 | Offline-Kaltstart, Wiederanmeldung, Netzabbruch, zwölf Wochen Verlauf | teilweise | Offline-Fixes integriert; zwölf Wochen und Zwei-Client-Szenarien offen | nein |
| G6 | Sicherheit, Datenschutz, Abhängigkeiten (`npm audit` 2 kritisch, 1 hoch) | offen | Audit lokal erstellt, nicht übertragen; Zahlen siehe [MASTERSTATUS.md](MASTERSTATUS.md) | nein |
| G7 | Zwölf KI-Pilotrollen (8 Athleten, 4 Coaches), getrennt vom Aufbau | offen | – | nein |
| G8 | Abschlussbericht (HTML, CSV, ZIP) mit Basis-/Ziel-SHA, Vorher/Nachher, Testzahlen | offen | – | nein |
| G9 | Fertig-Kriterium: keine inversen Bewertungen, falsche Altersgruppen, Datenverluste, doppelte Messungen | offen | hängt an S1 bis S5 und G2 bis G4 | nein |

## 6. Wie Zeilen geändert werden

Eine Zeile wird nur mit Belegpfad (Commit, Prüfdatei, Berichtstelle) umgestellt. «Abnahme: ja» braucht die Prüfung durch eine Instanz,
die den Code nicht selbst geschrieben hat; KI-Prüfungen werden als solche gekennzeichnet, eine menschliche Fachabnahme wird nicht behauptet.

## 7. Stand je Arbeitspaket (23.12.2026, 17:15 UTC)

Von der Sitzung «Unabhängige Abnahme», die nichts davon gebaut hat. KI-Prüfung, keine menschliche Abnahme. Einzelbelege: [docs/sprint/ABNAHME-PAKETE.md](docs/sprint/ABNAHME-PAKETE.md).
**Abgenommen ist kein Paket.** «Commit» ist der Stand, an dem zuletzt geprüft wurde; `3bb37487` ist `cloud/integration`.

**G** heisst: Es fehlt für jedes Paket noch der gemeinsame Nachweis aus Abschnitt G des Masterauftrags auf **einem** endgültigen integrierten Stand:
volle Suite in den Bauten `off`, `on` und `preview`, dieselben Abnahmefälle dort noch einmal in Chromium, Firefox und WebKit, Lighthouse, Wiederanmeldung, Konflikt mit zwei Geräten,
zwölf Wochen Verlauf, zwölf KI-Pilotrollen und der Abschlussbericht. Danach stellt die Koordination die Zeile um.

| Nr. | Paket | Stufe | Commit | Was bis «abgenommen» fehlt |
|---|---|---|---|---|
| A01 | Sportsuche | **abnahmefähig** | `3bb37487` | G |
| A02 | Alter am Messtag | **abnahmefähig** | `3bb37487` | G. Einschränkung: Zeitzonen nur gerechnet |
| A03 | Messverfahren getrennt | **abnahmefähig** | `3bb37487` | G |
| A04 | Richtung und Netzdiagramm | **abnahmefähig** | `3bb37487` | G |
| A05 | Referenzschema und Auswahl | **abnahmefähig** | `3bb37487` | G |
| A06 | Prüfung der Bewertungsengine | **abnahmefähig** | `3bb37487` | G. Einschränkung: Die drei Läufe müssen zusammen laufen, 1 von 18 Fehlern bleibt unerkannt |
| A07 | Kraftdreikampf-Referenzen | **abnahmefähig** auf dem Designstand | `6a978527` | Integration des Designstands (in `3bb37487` steht A07-1 noch), G. Firefox und WebKit liegen vor (Lauf 51356329302) |
| A08 | Testanleitungen | **Mangel behoben, Nachweis fehlt** | `e9ca700a` | A08-4 und A08-12 behoben auf `cloud/b-testvorbereitung-2`, VB-1 seit `cloud/basis-12` im Text behoben; Integration; Abgleich mit den Originalquellen; G. Firefox und WebKit liegen vor (Lauf 51381045259) |
| A09 | Formvorhersage | **abnahmefähig** | `3bb37487` | G |
| A10 | Trainingsfehler T1 bis T13 | **abnahmefähig** | `3bb37487` | G |
| A11 | CSV-Formelschutz | **abnahmefähig** | `3bb37487` | G. Einschränkung: nicht in Excel geöffnet |
| A12 | Speicher der Videoanalyse | **extern blockiert** | `3bb37487` | Messung am echten Telefon; G |
| A13 | Gruppen bis 250 | **Mangel** | `3bb37487` | A13-2 (Leerzeichen, zerlegtes «ü») und A13-4 (vier Ansichten ohne Suche und Filter) beheben; Firefox und WebKit (Lauf 51356329302); Trainerteam über den Server; G |
| A14 | Barrierefreiheit aller Seiten | **Mangel** | `6a978527` | A14-1, A14-2, A14-3 (a und b), A14-4, A14-12 beheben; Integration des Designstands (dort behoben: A14-5 bis A14-10, A14-14, A14-16); echter Bildschirmleser; G. Firefox und WebKit liegen vor (Lauf 51381045259) |
| A15 | Abgestufte Vergleichsgruppen | **Mangel (gering)** | `38820c8e` | VG-1 (Bericht erklärt eine Schätzung, die es nicht mehr gibt) und VG-2 (fünf Vergleichsspalten der CSV-Datei bleiben leer) beheben; Integration; G. Firefox und WebKit liegen vor (Lauf 51348443600) |
| A16 | Athleteneinladung | **nicht geprüft** | kein Stand | Bau, dann alle Kriterien samt zwei Konten am lokalen Stack; G |
| A17 | Schutzregeln | **extern blockiert** | `3bb37487` | Fachprüfung durch einen Menschen; G. Technisch alle 19 Kriterien belegt |
| A18 | Fünf Auswertungsarten | **abnahmefähig** | `d150d1a8` | Integration von `d150d1a8`; G. BW-10 bis BW-13 in drei Browsern behoben (Lauf 51348443600) |
| A19 | Entwicklung und Ziel | **wartet** | `cloud/p0-nachtrag` | D10: Ziele über den endgültigen Abgleich; echter lokaler Stack; G. Oberfläche ohne offenen Mangel |
| A20 | Leistungsprofil | **Mangel** | `6a978527` | PR-6 (eigene Gewichte als «Anforderung 90» auf der Perzentilskala) beheben; Entzug der Freigabe über den Server (P10); Firefox und WebKit für das Profil ohne Norm (Lauf 51356329302); Integration; G. PR-1 bis PR-5 in drei Browsern behoben (Lauf 51348443600) |
| A21 | Zahlung und Konto | **Mangel** | `b22ddac0` | ZK-1 (schwer), ZK-5 (mittel), ZK-2 und ZK-3 beheben; ZK-4 rechtlich klären; Einspielen durch den Betreiber und ein gesehener Durchgang; G. Stufe 1 (`delete-account`) örtlich in Ordnung, Einspielen nicht freigegeben |
| A22 | Kontogebundene Aufbewahrung | **nicht geprüft** | kein Stand | Bau; bis dahin bleibt K-043-1 schwer offen (auf `3bb37487` erneut belegt); alle Kriterien; G |
| A23 | Ruhetag | **Mangel** | `c0969fed` | RT-1 behoben auf `cloud/b-ruhetag-2`, dort RT-3 (gering); RT-2 (alte Fassung löscht den Ruhetag) entscheiden; Integration; G. Firefox und WebKit liegen vor (Lauf 51332223822) |
| A24 | Keine automatischen Empfehlungen | **abnahmefähig** | `c6479ab3` | Integration von `c6479ab3` (MR-1); G. Schalter aus, fehlend und unbekannt geprüft |
| A25 | Messfehler nur beim passenden Verfahren | **abnahmefähig (nur die Regel)** | `3bb37487` | G. Der neue Zahlenwert für den Vertikalsprung ist ein eigenes, nicht freigegebenes Paket mit MF-1, MF-2, MF-5 |

**Zahlen (25 Pakete):** abgenommen 0; abnahmefähig 13 (A01 bis A07, A09, A10, A11, A18, A24, A25); Mangel behoben, Nachweis fehlt 1 (A08); Mangel 6 (A13, A14, A15, A20, A21, A23); wartet 1 (A19); extern blockiert 2 (A12, A17); nicht geprüft 2 (A16, A22).
