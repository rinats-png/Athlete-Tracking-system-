# Unabhängige Abnahme je Paket

Stand der Festlegung: 22.12.2026, vor Beginn der Prüfung. Prüfbasis: `cloud/integration` `aac2f64`, Zweig `cloud/s-abnahme`.
Prüfer: KI-Sitzung «Unabhängige Abnahme», hat an keinem Paket mitgebaut. **Keine menschliche Fachabnahme.**

## 1. Massstab

Quellen: Abschnitt D bis G in [01-UMSETZUNGSAUFTRAG.md](../masterauftraege/01-UMSETZUNGSAUFTRAG.md), §9 bis §16 in
[02-SPRINTAUFTRAG.md](../masterauftraege/02-SPRINTAUFTRAG.md), Ziffern 1 bis 4 in
[04-NACHSTEUERUNG-1600.md](../masterauftraege/04-NACHSTEUERUNG-1600.md), [ABNAHMEMATRIX.md](../../ABNAHMEMATRIX.md) §6,
[LEISTUNGSBEWERTUNG.md](../entscheidungen/LEISTUNGSBEWERTUNG.md).

| Ergebnis | Bedeutung |
|---|---|
| abnahmefähig | alle unten verlangten Nachweise liegen vor, kein offener Mangel |
| nicht abnahmefähig | belegter Mangel, mit Schritten zum Nachstellen |
| nicht prüfbar | kein Mangel gefunden, aber ein verlangter Nachweis ist hier nicht zu erbringen (Grund genannt) |

«Abgenommen» wird hier nicht vergeben; die Matrix stellt die Koordination um.

**Für jedes Paket verlangt (N):** N1 Vorgabe aus dem Auftragstext erfüllt, mit eigenen Gegenbeispielen · N2 vorhandene
Prüffälle grün auf der Prüfbasis · N3 `lint` und Bau.
**Zusätzlich bei Oberfläche (O):** O1 Bedienung in Chromium · O2 alle 8 Sprachen ohne fehlenden Text · O3 320 px ohne Überlauf ·
O4 hell und dunkel · O5 ohne Netz · O6 Firefox und WebKit (Abschnitt G verlangt alle drei Browser).

## 2. Pakete und verlangte Nachweise (vorab festgelegt)

| Nr. | Paket (Matrix, Anforderung) | Verlangt | Zusätzliche Nachweise aus dem Auftrag |
|---|---|---|---|
| A01 | Sportsuche (F2, P12-16) | N, O | Suchwörter aus F.2 wörtlich; Freistilringen vom Schwimmen getrennt; Synonyme, Oberbegriffe, Disziplinen, Schreibvarianten in 8 Sprachen |
| A02 | Alter am Messtag (D3, P10-02) | N, O | Geburtstag, 29. Februar, Zukunftsdatum, unvollständige Angabe, Bereichsende, Zeitzonen; alle Ansichten nennen dasselbe Alter; gespeicherter Wert unverändert |
| A03 | Messverfahren getrennt (P10-05, Nachsteuerung 2) | N, O | kein Vergleich über Verfahren hinweg in Bestwert, Verlauf, Bericht, Gruppe, Export; unbekannt ist nicht gleich bekannt; Altbestand unverändert |
| A04 | Netzdiagramm und Richtungsangabe (D2, D5) | N, O | niedriger ist besser: Vorzeichen und Wort an jeder Stelle; ohne Referenz kein Netz und keine Schwäche |
| A05 | Referenzschema und Auswahl (E1, D4, P9-02 bis 04, P10-01, P10-10) | N, O | Reihenfolge vertauscht ergibt dasselbe; Pflichtfelder erzwungen; verlangtes, fehlendes Merkmal sperrt; alte Einordnung nachrechenbar |
| A06 | Automatische Prüfung der Bewertungsengine (Auftrag G Punkt 1) | N | Wirksamkeit: absichtlich eingebaute Fehler müssen rot werden |
| A07 | Kraftdreikampf-Referenzen (E Priorität 2, P9-06, P9-07) | N, O | Zahlen gegen die Primärquelle; nur passende Gruppe; Kennzeichnung als KI-Lesung; keine Extrapolation |
| A08 | Testanleitungen (F3) | N, O | Zweck, Material, Dauer, Ablauf, Abbruch, Einordnung je Test; Katalog, Bibliothek und Ablauf ohne Widerspruch |
| A09 | Formvorhersage (Nachsteuerung 4) | N, O | Band unabhängig nachgerechnet, Abdeckung 95 % selbst simuliert; Unsicherheit verständlich; kein Versprechen |
| A10 | Trainingsfehler T1 bis T11 (F7) | N, O | jeder Fehler nach den Schritten in `AUDIT-TRAINING.md` in der Oberfläche nachgestellt, nicht nur in der Fachlogik |
| A11 | CSV-Formelschutz | N | alle Ausgabewege; `=`, `+`, `-`, `@`, Tabulator, Zeilenumbruch; negative Zahlen bleiben Zahlen; Wiedereinlesen verlustfrei |
| A12 | Speicherwachstum der Videoanalyse (P14-11) | N | Steigung über 20 Analysen gegen den Stand davor; Punkte bitgleich; Messung am Telefon |
| A13 | Gruppen bis 250 (F6, P12-10, P16-12) | N, O | 1, 2, 30, 249, 250 und 251 Personen; gleiche Namen unterscheidbar; Nenner im Bericht stimmt; mehrere Sportarten |
| A14 | Barrierefreiheit aller Seiten (G4) | O | axe, Tastatur, Fokus, 200 % Zoom, Namen für Bildschirmleser, reduzierte Bewegung |

Nicht Teil dieser Abnahme: Abgleich, Rolle «Beides», Wiederherstellung (hängen am Abgleich).

## 3. Ergebnis

Prüfstand `aac2f64`, Prüfbau mit `scripts/cloud/bau.sh`, Chromium. KI-Prüfung. Prüffälle `tests/abnahme-*.spec.ts`; ein belegter Mangel steht dort mit
`test.fail(true, 'Mangel …')` und wird von selbst rot, sobald er behoben ist.

| Nr. | Ergebnis | Belege und Mängel |
|---|---|---|
| A01 | **nicht abnahmefähig** (mittlere Mängel; Nachweis fehlt: Firefox, WebKit) | Reihenfolge bei «Freistil», ß/ss, Verwechslungen, Tastatur, ohne Netz und Kaltstart in 8 Sprachen halten; Mängel A01-1 bis A01-4; `abnahme-sportsuche` |
| A02 | **nicht abnahmefähig** (Mangel A02-1) | Altersregel selbst hält: eigene Rechnung gleich `ageAt` über drei Zeitzonen, 29. Februar, Zukunftsdatum, Bereichsenden, Nachtrag und Korrektur; Rohbestand unverändert; `abnahme-messalter`. Zeitzonen im Browser nicht geprüft |
| A03 | **nicht abnahmefähig** | Mängel A03-1 bis A03-5; Bestwert, Verlauf und Jahresrückblick trennen in 7 Verfahrenspaaren richtig; `abnahme-messverfahren`. Mit gemischten Verfahren nicht in der Oberfläche geprüft: Kiosk, Testtag-, Gruppen- und Wochenbericht |
| A04 | **nicht abnahmefähig** | Mängel A04-1 bis A04-3, A04-5; ohne Messung keine Schwäche, kein Gesamtwert über gemischte Gruppen; `abnahme-richtung` |
| A05 | **nicht abnahmefähig** | Mängel A05-1, A05-2, A05-4 (auch auf `6d0e397b`; A05-4 trifft dort auch neue Vergleiche wie den Yo-Yo-Test); `abnahme-referenzauswahl` |
| A06 | **abnahmefähig** (Einschränkung) | 18 absichtliche Fehler in getrenntem Arbeitsbaum: `check:engine` allein findet 12, zusammen mit `check:refbase` und den übrigen Referenzfällen 17. Unerkannt: Vergleich «nur zur Orientierung» trägt eine Stufe (`candidateOf`), auch in 45 Oberflächenfällen. Für die Abnahme müssen die drei Läufe zusammen laufen, `check:engine` allein genügt nicht |
| A07 | **nicht abnahmefähig** (geringer Mangel A07-1) | 159 von 159 Zahlen stimmen mit Table 3 und 4 im Verlags-PDF (UniSC Research Bank) überein; die drei fehlenden sind dort verdruckt. 8 Sprachen, 320 px, hell/dunkel, ohne Netz, fünf Wiederholungen und fehlendes Gewicht geprüft; `abnahme-kraftdreikampf` |
| A08 | **nicht abnahmefähig** (Nachweis fehlt: Firefox, WebKit) | Mängel A08-2 bis A08-13; der Datenverlust A08-1 ist behoben (Nachprüfung unten). Kein Abgleich der Anleitungen mit den Originalquellen; `abnahme-anleitungen` |
| A09 | **nicht abnahmefähig** | Mängel A09-1 bis A09-4; Band sonst mit eigener Rechnung gleich (400 Reihen), Abdeckung eines einzelnen Tests 95 %; 8 Sprachen und 320 px in Ordnung; `abnahme-formvorhersage` |
| A10 | **nicht abnahmefähig** | T1 bis T7, T9, T11 nach den Audit-Schritten behoben; T8 und T10 nur teilweise (A10-1, A10-2); T12 und T13 seither behoben; `abnahme-training` |
| A11 | **nicht abnahmefähig** | Formelschutz selbst hält für `=`, `+`, `-`, `@`, Tabulator, Zeilenumbruch; negative Zahlen bleiben Zahlen. Wiedereinlesen ist nicht verlustfrei (A11-1, A11-3, A11-4); `abnahme-csv` |
| A12 | **nicht prüfbar** (Messung am Telefon fehlt), in Chromium kein Mangel | 20 Laufanalysen je Bau, JS-Objekte: vorher +13,8 ± 0,9 KB je Analyse, nachher +0,5 ± 0,1 KB. Punkte bei 22 von 22 Bildern bitgleich, CPU und GPU. Der gesamte JS-Speicher wächst in beiden Bauten weiter (0,063 und 0,052 MB je Analyse), Ursache nicht geklärt. Im Prüfvideo der Messung wurde keine Person erkannt |

### Nachprüfung auf `61e7ad20` (mit `cloud/integration` `609b11a`)

| Gegenstand | Ergebnis | Beleg |
|---|---|---|
| Versuchstabelle, 14 Tests | **behoben**, kein Mangel gefunden | Jeder der 14 Tests im Browser: alle Zahlenfelder mit verschiedenen Werten gefüllt, der gespeicherte Bestand ist gleich, keine Tabelle mehr angeboten; `abnahme-versuche`, 14 Fälle. Nicht geprüft: Altbestand, der mit der alten Tabelle entstand; ein Hinweis dazu fehlt in der App |
| Trainingsfehler T12, T13 | **behoben** | «Rückgängig» stellt den alten Stand her und verschwindet danach; freie Rudereinheit wird als Ausdauer gebucht; `abnahme-training` |
| Bibliothekspläne als Datei (T6, Plandatei Fassung 2) | **behoben**, verlustfrei | Alle 16 Pläne über die Oberfläche ausgegeben und wieder eingelesen: Tag, Wochen, Titel, Ziel und alle Vorgaben gleich; Vorlage und Zuweisung sind frei |
| Zugewiesener Regelplan (A10-4) | **besteht weiter** | Einheiten kommen leer an, ohne Sportart im Profil und ebenso ohne erfasste Trainingsjahre |
| Neue Referenzen: VO2max (HUNT 3, AMCOHF), CMJ (Koivunen, Lesinski), Standweitsprung (MoMo, Krichen) | **Zahlen richtig** | 73 Einträge, 446 Zahlen samt n maschinell gegen die Verlagstabellen, MoMo gegen die Zusatzdatei (Prüfsumme gleich): 0 Abweichungen |
| Yo-Yo IR1 (Schmitz) | **Zahlen richtig** | 8 Einträge: Mittel, SD und n in Abbildung 2 des Originals selbst gelesen |
| Übrige Mängel A01 bis A05, A07 bis A11 | **bestehen weiter** | Alle 58 Mangelfälle ohne die Kennzeichnung «erwartet rot» wiederholt und jede Fehlermeldung gelesen: jeder scheitert aus dem unten beschriebenen Grund. Behoben sind nur A05-3 und A08-1 |

Die neun ausgelassenen Marken (sieben bei Lesinski, zwei bei AMCOHF) stehen im Original; das Auslassen ist in `EINBAU.md` begründet
und nimmt nur Aussagen weg. Lizenz CC BY 4.0 bei allen sieben Arbeiten im Original vermerkt. Messverfahren gelesen: Kontaktmatte, Hände an den Hüften
(Koivunen), Hände an den Hüften (Lesinski), Armschwung erlaubt (Krichen), Fahrrad (AMCOHF). **Zahlen richtig heisst nicht Vergleich
abnahmefähig:** A05-4 (Abweichung oder Abbruch sperrt nicht) gilt auch für die neuen Vergleiche.

### Mängel und Nachstellen

| Nr. | Schwere | Mangel | Nachstellen |
|---|---|---|---|
| A01-1 | mittel | Alltagswörter finden keine Sportart, in 7 Sprachen je mindestens ein Beispiel | «Säbelfechten», «Berglauf», en «wrestler», fr «judoka», es «natación libre», da «landevejscykling», sv «landsvägscykling», nb «temporitt» |
| A01-2 | mittel | Sportarttreffer in `/suche` ohne Kategorie; «Freistil» nicht als Schwimmen beschriftet, Ringertests stehen ohne Sportangabe unter den Schwimmtests | `/suche?q=Freistil` |
| A01-3 | gering | «Laufen» findet keinen Test, «Lauf» 43 | `/suche` |
| A01-4 | mittel | Sportliste schneidet Namen ab, drei Zeilen heissen gleich «Triathlon …» | Einrichtung oder Profil, 320 px |
| A02-1 | mittel | Übersetzungsschlüssel `analysis.sinceBaseline` fehlt in allen Sprachen, die Überschrift zeigt den Schlüssel | `/bericht` und `/analyse` |
| A03-1 | schwer | Athletenvergleich und Gruppenrang ordnen verschiedene Messverfahren in eine Rangfolge (`compareOnTest`), nur mit Vorbehalt | 30 m: Lichtschranke 4,5, Handzeit 4,1, Lichtschranke 4,7; `/trainer/vergleich` |
| A03-2 | mittel | Sprungverhältnis teilt eine Kraftplatten- durch eine Reichhöhenmessung (`eurReadout`); nur Fachlogik belegt | CMJ und Squat Jump am selben Tag, verschiedene Verfahren |
| A03-3 | schwer | Geschätztes 1RM wird als «direkt getestet» gespeichert und mit echten 1RM verglichen (`TestRunScreen.tsx`) | Kniebeuge 100 kg × 8 |
| A03-4 | mittel | Messwerttabelle in `/bericht` nennt das Verfahren nicht | Handzeit und Lichtschranke nacheinander |
| A03-5 | gering | CSV schreibt eine nie bestätigte Vorgabe als Verfahren | Illinois, Fassung 1.0 |
| A04-1 | schwer | «Alle Ergebnisse» dreht die Richtung bei Zeittests doppelt: langsamer ist grün mit Plus (`RecentTests.tsx`) | 30 m 5,0 / 5,02 / 4,98 / 5,01 / 5,5 s; `/verlauf/werte` |
| A04-2 | mittel | Negative Sekundendifferenz erscheint als «—» (`formatMeasurement`) | schnellerer Sprint; `/verlauf/test/sprint_30m` |
| A04-3 | gering | Hinweise in `/analyse` mit englischer Zahlenschreibweise («-9.8 %») | wie A04-1 |
| A04-5 | gering | `cs_see_m`, ein Schätzfehler, gilt als «höher ist besser»; heute ohne sichtbare Wirkung | Fachlogik |
| A05-1 | schwer | Dodds-Griffkraft wird über ±2 Jahre angewendet. Die Quelle (PMC4256164, Tabelle 2) nennt die Werte «for the exact ages shown»; ±2,5 Jahre gilt dort nur für die Fallzahl | Junge, 22 kg: mit 12 Jahren P90 «sehr gut», mit 13 rund P14 «schwach» |
| A05-2 | schwer | Fecht-Griffkraft (`references.ts`) ohne DOI, ohne n, ohne Zweitlesung vergibt Stufen für 16 bis 120 Jahre; `check:refbase` prüft ihre Herkunft nicht | Fechten, männlich, 55 Jahre, Freizeit, 45 kg: P89 «sehr gut» |
| A05-3 | mittel | SJFT rechnet Junioren 18 bis 20, Senioren ab 21; entschieden ist bis einschliesslich 21 und über 21 | Judoka, 21 Jahre. **Behoben**, nachgeprüft auf `6d0e397b` |
| A05-4 | schwer | Vermerkte Abweichung und Abbruch sperren nur den Kraftdreikampf (`requirementsNotMet`), nicht Griffkraft und SJFT | Griffkraft mit Eintrag bei «Abweichung» |
| A07-1 | gering | Bei 320 px reicht «180,0 kg» bis über den Kartenrand (300,8 gegen 300 px) und wird angeschnitten | Kniebeuge 180 kg speichern |
| A07-2 | gering | Text «Von 100 Personen …», die Quelle zählt Wettkampfeinträge; dieselbe Person kommt mehrfach vor (der Hinweis steht erst unter «Quelle») | Ergebnis Kniebeuge |
| A08-1 | schwer | Versuchstabelle überschrieb eine Einzeleingabe. **Behoben**, nachgeprüft auf `61e7ad20` | 5RM 100/70/130, Versuch 180 |
| A08-2 | schwer | Marsch unter Last nimmt höchstens 2000 m an, der Test heisst «über lange Distanz» (`testCatalogSportSpecific.ts`) | `/tests/loaded_march`, 95 min, 20 kg, 10 000 m: «Speichern» gesperrt |
| A08-3 | mittel | Marathon in da und es als «42.195 km», dort Tausenderpunkt | Testtext auf Dänisch oder Spanisch |
| A08-4 | mittel | «Dauer: nicht hinterlegt» bei 108 von 160 Tests | `/tests/run_5k` |
| A08-5 | mittel | Unterarmstütz: «nicht bis zum Abbruch» gegen «bis die Position aufgegeben wird» | `/tests/plank_hold` |
| A08-6, A08-7 | mittel | Squat Jump 2 s gegen 3 s Halten; Griffkraft mit verschiedenen Pausen und Drückzeiten | Anleitung und Vorschrift desselben Tests |
| A08-8 | gering | 1RM: «2–5» gegen «drei bis fünf» Versuche | Kniebeuge, Kreuzheben, Bankdrücken |
| A08-9 bis A08-11 | mittel | `hr_recovery_60s` 3 min gegen 6 min; `hr_drift_test` 60 min gegen Feld ab 30 min; `punch_test_180s` verlangt einen Puls ohne Feld | jeweilige Testseite |
| A08-12 | mittel | «Eignung» ist bei jedem Test «nicht hinterlegt» | jede Testseite |
| A08-13 | mittel | Stufenzähler läuft 63 px über | Beep-Test, 320 px |
| A09-1 | mittel | Gezeigt werden die drei Tests mit bestem Bestimmtheitsmass. In der Simulation (zehn Tests ohne Trend, je vier Messungen) decken ihre Bänder 86 % statt 95 % | Prüffall «auch was die App auswählt» |
| A09-2 | mittel | Bei drei Messungen steht ein Vorhersagewert ohne Band | drei Messungen über 56 Tage |
| A09-3 | mittel | Gleiche ganze Zahlen ergeben ein Band der Breite null | Klimmzüge 10, 10, 10, 10 |
| A09-4 | gering | Unsicherheit steht nur als Zahlenpaar in Klammern, nicht gezeichnet | Übersicht mit Wettkampf |
| A10-1 | schwer | Startblatt schlägt das Gewicht des Drop-Satzes vor (`startFlow.ts`) | Vorher 100 / 102,5 / 105 und Drop 70; Vorschlag 70 |
| A10-2 | schwer | Zeit-Sätze («30 s») haben kein Sekundenfeld; abgehakt entsteht kein Trainingseintrag (`setFieldsFor`) | Plan «Basiskraft 8 Wochen», Unterarmstütz |
| A10-3 | schwer | Freie Einheit wird bei schnellem Doppeltipp zweimal gebucht (`FreeTraining.tsx`) | «Speichern» zweimal sofort |
| A10-4 | schwer | Zugewiesener Regelplan kommt mit leeren Einheiten an, ohne Meldung (`planFile.ts`, `PlanOffersPanel.tsx`) | Angebot ohne Sportart im Profil annehmen |
| A10-5 | mittel | Ungültiges Gewicht wird beim Abhaken still zu «leer» | kg «1,2,3», 7 Wdh. |
| A10-6 | mittel | Langer Übungsname erzeugt seitliches Scrollen: 127 px bei 320, 57 px bei 390 | «Goblet Squat (Kurzhantel/Kettlebell)» |
| A10-7 | gering | Nicht abgehakte Eingaben der anderen Einheit gehen beim Neuladen verloren | tippen, Einheit wechseln, neu laden |
| A10-8 | mittel | Korrektur im Log erreicht die Planerledigung nicht | 100 kg abschliessen, im Log auf 110 |
| A11-1 | schwer | Import trennt Zeilen vor den Anführungszeichen; der Wert nach einer mehrzeiligen Notiz fehlt (`parseCsv`) | `Datum;Weitsprung;Notiz;Weitsprung 2` |
| A11-2 | gering | Trennt ein Programm am Semikolon, wird aus `Text;=1+1` eine Formelzelle; nicht in Excel geprüft | Notiz im Export |
| A11-3 | mittel | Die eigene Export-CSV wird beim Einlesen nicht erkannt | Bericht-CSV einlesen |
| A11-4 | mittel | Notizen gehen beim Wiedereinlesen verloren | wie A11-3 |

## 4. Firefox und WebKit: extern blockiert

Unter `/opt/pw-browsers` liegt nur Chromium (samt ffmpeg). `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1` ist gesetzt, die Umgebung untersagt `playwright install` und
fremde Playwright-Fassungen, die Paketquellen bieten kein Firefox an. Playwright 1.62.1 braucht firefox r1538 und webkit r2336.
Kleinster Weg: Der Betreiber nimmt diese beiden Builds samt Systembibliotheken in das Abbild oder Einrichtungsskript der Umgebung auf.
Bis dahin fehlt O6 bei **jedem** Oberflächenpaket; keines kann «abnahmefähig» werden, auch ohne Mangel. Eine Emulation in Chromium ersetzt das nicht.
