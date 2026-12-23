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
| A17 | Schutzregeln (L1 bis L13, L19, Nr. 11, 12) | N, O | 19 Kriterien in [ABNAHMEKRITERIEN-NEU.md](ABNAHMEKRITERIEN-NEU.md), A17. A15 und A16 stehen ebenfalls dort, dafür liegt noch kein Stand vor |

Nicht Teil dieser Abnahme: Abgleich, Rolle «Beides», Wiederherstellung (hängen am Abgleich).

## 3. Ergebnis

**Der jüngste Stand je Paket steht in [ABNAHMEMATRIX.md](../../ABNAHMEMATRIX.md), Abschnitt 7.** Die Tabelle hier hält den Verlauf der ersten Prüfung fest.

Prüfstand `aac2f64`, Prüfbau mit `scripts/cloud/bau.sh`, Chromium. KI-Prüfung. Prüffälle `tests/abnahme-*.spec.ts`; ein belegter Mangel steht dort mit
`test.fail(true, 'Mangel …')` und wird von selbst rot, sobald er behoben ist.

| Nr. | Ergebnis | Belege und Mängel |
|---|---|---|
| A01 | **abnahmefähig** (A01-1 bis A01-4 behoben; Firefox und WebKit grün, Lauf 51246609105) | Reihenfolge bei «Freistil», ß/ss, Verwechslungen, Tastatur, ohne Netz und Kaltstart in 8 Sprachen halten; `abnahme-sportsuche` |
| A02 | **abnahmefähig** (Einschränkung: Zeitzonen nur gerechnet; A02-1 behoben; Firefox und WebKit grün, Lauf 51246609105) | Altersregel selbst hält: eigene Rechnung gleich `ageAt` über drei Zeitzonen, 29. Februar, Zukunftsdatum, Bereichsenden, Nachtrag und Korrektur; Rohbestand unverändert; `abnahme-messalter`. Zeitzonen im Browser nicht geprüft |
| A03 | **abnahmefähig** (A03-1 bis A03-5 behoben; Oberflächen nachgeholt, siehe Stand 23.12., 11:30 UTC) | Bestwert, Verlauf und Jahresrückblick trennen in 7 Verfahrenspaaren richtig; `abnahme-messverfahren`. Kiosk, Testtag-, Gruppen- und Wochenbericht: `abnahme-verfahren-trainer` |
| A04 | **abnahmefähig** (A04-1 bis A04-3 und A04-5 behoben; Firefox und WebKit grün, Lauf 51246609105, ein Fall in WebKit erst im zweiten Versuch) | Ohne Messung keine Schwäche, kein Gesamtwert über gemischte Gruppen; `abnahme-richtung` |
| A05 | **abnahmefähig** (A05-1 bis A05-4 behoben; Firefox und WebKit grün, Lauf 51246609105) | A05-1 und A05-4 auf `38b479b1` ohne Mangelmarke grün: Griffkraft nach Dodds nur im genannten Lebensjahr, Abweichung sperrt jeden Vergleich, mit Gegenprobe ohne Abweichung; `abnahme-referenzauswahl` |
| A06 | **abnahmefähig** (Einschränkung) | 18 absichtliche Fehler in getrenntem Arbeitsbaum: `check:engine` allein findet 12, zusammen mit `check:refbase` und den übrigen Referenzfällen 17. Unerkannt: Vergleich «nur zur Orientierung» trägt eine Stufe (`candidateOf`), auch in 45 Oberflächenfällen. Für die Abnahme müssen die drei Läufe zusammen laufen, `check:engine` allein genügt nicht |
| A07 | **nicht abnahmefähig** (geringer Mangel A07-1) | 159 von 159 Zahlen stimmen mit Table 3 und 4 im Verlags-PDF (UniSC Research Bank) überein; die drei fehlenden sind dort verdruckt. 8 Sprachen, 320 px, hell/dunkel, ohne Netz, fünf Wiederholungen und fehlendes Gewicht geprüft; `abnahme-kraftdreikampf` |
| A08 | **nicht abnahmefähig** (Mängel A08-4, A08-12; Nachweis fehlt: Firefox, WebKit) | A08-1 bis A08-3, A08-5 bis A08-11 und A08-13 behoben (Nachprüfung unten). Kein Abgleich der Anleitungen mit den Originalquellen; `abnahme-anleitungen` |
| A09 | **abnahmefähig** (A09-1 bis A09-4 behoben; Firefox und WebKit grün, Lauf 51246609105) | Band sonst mit eigener Rechnung gleich (400 Reihen), Abdeckung eines einzelnen Tests 95 %; 8 Sprachen und 320 px in Ordnung; `abnahme-formvorhersage` |
| A10 | **abnahmefähig** (A10-1 bis A10-8 behoben; Firefox und WebKit grün, Läufe 51246609105 und 51249355368, je ein Fall erst im zweiten Versuch) | T1 bis T13 nach den Audit-Schritten behoben; `abnahme-training` |
| A11 | **abnahmefähig** (A11-1 bis A11-5 behoben; Einschränkung: nicht in Excel geprüft) | Formelschutz hält bei 20 000 Zufallstexten, auch an Semikolon und Tabulator getrennt; negative Zahlen bleiben Zahlen. A11-1 bis A11-4 behoben; `abnahme-csv` |
| A12 | **nicht prüfbar** (Messung am Telefon fehlt), in Chromium kein Mangel | 20 Laufanalysen je Bau, JS-Objekte: vorher +13,8 ± 0,9 KB je Analyse, nachher +0,5 ± 0,1 KB. Punkte bei 22 von 22 Bildern bitgleich, CPU und GPU. Der gesamte JS-Speicher wächst in beiden Bauten weiter (0,063 und 0,052 MB je Analyse), Ursache nicht geklärt. Im Prüfvideo der Messung wurde keine Person erkannt |
| A17 | **Alle 19 Kriterien technisch belegt, Fachprüfung durch einen Menschen fehlt** (von `vorschlaege.md` verlangt). S18 «ohne Netz» in Firefox und WebKit je 3 von 3 grün (Lauf 51268170927), übrige Fälle Lauf 51263183625, Chromium 78 von 78. A17-1 behoben | Schutzregeln, 19 Kriterien, siehe Abschnitt A17 unten; `abnahme-schutzregeln` |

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

### Nachprüfung auf `a89c6753` (22.12., 17 Uhr) und neue Pakete A13, A14

Alle Mangelfälle ohne die Kennzeichnung «erwartet rot» wiederholt und jede Fehlermeldung gelesen.

| Gegenstand | Ergebnis |
|---|---|
| A03-1, A04-1, A04-3, A05-2, A08-6 | **behoben**. Die Handzeit steht ausserhalb der Rangfolge, mit Hinweis; «Alle Ergebnisse» dreht die Richtung nicht mehr |
| A10-1, A10-2, A10-3 | **behoben** (Startblatt, Sekundenfeld, Doppeltipp 0, 120 und 400 ms) |
| A10-4 | **behoben durch Sperre**: das Angebot nennt den Grund und lässt sich nicht annehmen; mit Sportart und Trainingsjahren kommt der Plan vollständig an |
| übrige Mängel aus A01 bis A05 und A07 bis A11 | **bestehen weiter**, jeder aus dem beschriebenen Grund. A07-2 nicht erneut geprüft |
| eigene Erwartungen angepasst | neue Leistungsbewertung: anderer Bezugswert (Mittel der letzten vier, −9,9 % statt −9,8 oder −10,2 %) und anderes Urteil («Verbessert» statt «Keine belegte Veränderung» bei 5,0 / 5,02 / 4,98 / 5,01 / 4,5 s, weil die Streuung nur noch aus den früheren Messungen stammt). Ergebnis und Verlauf sagen dasselbe |

| Nr. | Ergebnis | Belege und Mängel |
|---|---|---|
| A13 Gruppen bis 250 | **nicht abnahmefähig** (Mängel A13-2 bis A13-5, A13-1 behoben; Nachweis fehlt: Firefox, WebKit, Trainerteam über den Server) | Zahlen bei 1, 2, 30, 249, 250, 251 stimmen in Gruppentest, Kiosk, Testtag und Bericht; 250 Werte je bei der richtigen Person, kein Doppel bei Wiederholung; Korrektur bei Gleichnamigen; 8 Sprachen bei 320 px; ohne Netz; `abnahme-gruppen` |
| A14 Barrierefreiheit aller Seiten | **nicht abnahmefähig** (Mängel A14-1 bis A14-10, A14-12 bis A14-14; Nachweis fehlt: Firefox, WebKit, echter Bildschirmleser) | axe 2.0 bis 2.2 A/AA hell und dunkel, eigene Kontrastmessung mit Gegenprobe, Tastaturlauf über 109 Routen ohne Falle, Zoom 200 und 400 % ohne waagrechtes Rollen; `abnahme-a11y` |

### Nachprüfung auf `b1946b00` (cloud/integration, 22.12., abends)

Eigene Prüffälle auf einem frischen Bau. Die Kennzeichnung «erwartet rot» ist nur dort weg, wo derselbe Prüffall jetzt grün ist; die von der Bauseite geänderten Prüffälle habe ich gelesen, keine Erwartung wurde aufgeweicht.

| Gegenstand | Ergebnis |
|---|---|
| A02-1, A03-2 bis A03-5, A04-2, A04-5 | **behoben** |
| A05-1 | **besteht weiter; frühere Meldung «behoben» war falsch.** Der Prüffall gab keine Haltung an, bekam bei Kindern keinen Vergleich und wurde leer grün. Mit «sitzend» springt ein Junge mit 22 kg am 13. Geburtstag weiter von P90 auf P14 |
| A09-1 bis A09-4 | **behoben** |
| A10-5 bis A10-8 | **behoben** |
| A11-1, A11-3, A11-4 | **behoben** |
| K-050-1 | **behoben**, der Rest K-050-2 ebenfalls (nachgeprüft auf `ee2c1156`) |
| A01-1 bis A01-4, A05-4, A07-1, A08-2 bis A08-4, A08-12, A08-13, A11-2, A13-1 bis A13-5, A14-1 bis A14-10, A14-12 bis A14-14, übrige K-Mängel | **bestehen weiter** |
| A14-15 | **behoben** (`758dec8b`), nachgeprüft auf `eebf016d` |
| nicht erneut geprüft | A07-2, A08-5, A08-7 bis A08-11 |
| Barrierefreiheit | axe, Tastatur und Zoom über alle Seiten am 22.12. auf `eebf016d` wiederholt: 47 Fälle, 46 wie erwartet, die eine Abweichung ist die Korrektur A14-15 |

**Gegenprobe:** Dieselben Prüffälle gegen Bauten des fehlerhaften Codes. Auf `a89c6753` werden die Fälle zu A02-1, A03-2 bis A03-5, A04-5, A09-1 bis A09-4, A10-4 bis A10-8, A11-1, A11-3 und A11-4 rot, auf `61e7ad20` die zu A03-1, A04-1 bis A04-3, A05-2, A08-6 und A10-1 bis A10-3. A04-2 war schon auf `a89c6753` behoben. Leer war nur A05-1.

### Nachprüfung auf `eebf016d` (cloud/integration, 22.12., abends)

276 von 276 Prüffällen wie erwartet (alle Pakete ausser A14 Barrierefreiheit, die auf diesem Stand nicht erneut lief). Neu **behoben**: A13-1, K-038-1; die
Prüffälle waren am alten Code rot, geändert wurde an ihnen nur die Markierung. A02-1, A03-1 bis A03-5, A04-1 bis A04-3, A04-5, A09-1 bis A09-4,
A10-1 bis A10-8, A11-1, A11-3 und A11-4 bleiben behoben. Alle übrigen Mängel bestehen weiter. Die Rechenwege stehen in
[MATHEMATIK-PRUEFUNG.md](MATHEMATIK-PRUEFUNG.md).

### Nachprüfung auf `2df30430` (cloud/integration mit Schutzregeln, 22.12., nachts)

286 von 286 Abnahmefällen ohne Barrierefreiheit und 326 von 326 Mathematikfällen wie erwartet. Barrierefreiheit: 47 von 47 wie erwartet.

| Gegenstand | Ergebnis |
|---|---|
| A01-1 bis A01-4, A08-2, A08-3, A08-5, A08-7 bis A08-11, A08-13, A11-2 | **behoben**. Die Bauseite hat an meinen Prüffällen die Markierung entfernt und bei A01 die Fundstelle, bei A11 den Vergleich angepasst. Gelesen: Die Suche nach abgeschnittenen Namen greift weiter. Der Vergleich in A11 verdeckte einen Rest, siehe A11-5 |
| A11-5, A17-1 | **neu**, beide gering |
| A05-1, A05-4, A07-1, A08-4, A08-12, A13-2 bis A13-5, A14-1 bis A14-10, A14-12 bis A14-14, K-010-1, K-015-1, K-025-1, K-027-1, K-032-1, K-041-1, K-043-1 | **bestehen weiter** |

### Nachprüfung auf `9e3ceb23` (cloud/integration, 22.12., spätabends)

| Gegenstand | Ergebnis |
|---|---|
| Barrierefreiheit | 96 von 96 Fällen wie erwartet, in zwei Läufen (der erste endete am Zeitlimit, die 26 fehlenden und der unterbrochene Fall sind nachgeholt). 14 Fälle davon belegen weiter die Mängel A14-1 bis A14-10 und A14-12 bis A14-14. **Neu:** A14-16 |
| Geöffnete Tagesformulare | Eigene Fälle `abnahme-a11yFormulare`: axe, 320 px, hell und dunkel ohne Fund ausser A14-16. Nur auf Deutsch |
| GPX (M-D01) | **behoben**. 200 Zufallsdateien mit mehreren Spuren und Abschnitten auf 0,5 m richtig, am alten Code rot. Eine neu gelesene Datei ersetzt die alte Fassung |
| Läufe (`fcb974e1`) | kein Mangel gefunden |
| CSV (A11-5) | **behoben**, Fälle am alten Code rot |
| Tageseinträge (`ef1ed154`) | **nicht abnahmefähig**. Symptome, Peak-Week-Tag und Körperfett im Profil halten (Symptome und Peak Week am alten Bau rot). Der Rückschritt TE-3 kam mit der Korrektur, TE-1 und TE-2 sind älter und nicht erfasst |
| Übrige Prüffälle zu Import, CSV, Gesundheit, Läufen, Schutzregeln | 194 von 194 wie erwartet |

Nachweis fehlt: Firefox, WebKit (Lauf 51169434950 wartet). KI-Prüfung, keine menschliche Fachabnahme.

### Nachprüfung auf `7b8d885e` (cloud/integration, 22.12., spätabends)

TE-1, TE-2, TE-3, A13-3, A13-5 und A14-13 **behoben**: eigene Fälle grün, auf dem Stand davor rot. Dazu geprüft: Ein im erneuten Einstieg
geändertes Gewicht zählt für heute, Körperfett und Ruhepuls von heute bleiben. A14-16 besteht weiter. Gelaufen sind nur die betroffenen Fälle,
nicht die ganze Abnahme. Tageseinträge: kein offener Mangel mehr bekannt, Nachweis fehlt: Firefox, WebKit.

Barrierefreiheit vollständig auf diesem Stand: 99 von 99 wie erwartet, in einem Lauf ohne Abbruch. 14 Fälle davon belegen weiter
offene Mängel (A14-1 bis A14-10, A14-12, A14-14, A14-16). Nur Chromium; Firefox, WebKit und Bildschirmleser fehlen.

Zweite Runde, gezielt zum Personenwechsel (`tests/abnahme-personenwechsel.spec.ts`):

| Gegenstand | Ergebnis |
|---|---|
| Gewicht im Einstieg bewusst geleert | grün: nichts gelöscht, nichts angelegt |
| Offene Formulare für Labor, Mittel und Symptome beim Wechsel | grün: danach leer |
| Peak Week, offener Tageseintrag beim Wechsel | grün, auf `9e3ceb23` rot |
| Rolle «Beides», Wechsel in den eigenen Bereich | grün; der Bereichswechsel verlässt die Seite, die Eingabe endet damit |
| In `ef1ed154` auf Modulebene gehobene Formulare | Symptome, Peak Week und Profilgewicht sind an die Person gebunden, kein Fund |
| Übrige Bildschirme mit angefangener Eingabe | **neu PW-1, PW-2, PW-3**; alle drei schon auf `7e108656`, also kein Rückschritt |
| K-041-1 | **zurückgenommen als schwerer Mangel**: Mein Fall gab dem eigenen Profil einen Namen; ein benanntes führt die App bewusst als Athleten (`isOwnProfile`). Ohne Namen, wie die App es anlegt, fehlt es in allen zehn Traineransichten und zählt nicht mit. Offen als Frage an den Betreiber, ob das auch für ein benanntes gelten soll (N3: «nie als Athlet») |

### Nachprüfung auf `990fa669` (cloud/integration, 22.12., nachts)

Eigene Fälle: `tests/abnahme-personenwechsel.spec.ts`, `tests/abnahme-rir.spec.ts`; zusammen mit `eingabeGehoertPerson` und `abnahme-tageseintraege` in einem Lauf 60 wie erwartet, davon einer als offener Mangel PW-4.

| Teil | Ergebnis | Beleg |
|---|---|---|
| PW-1, PW-2, PW-3 | **behoben** | Die neun Einzelfälle und 23 Bildschirme (Tests, Tagebuch, Ernährung, Gesundheit, Cockpit, HRV, Hantelweg, Sprung, Laufanalyse, eigener Plan, freie Einheit, Uhr, Lauf, Kamera, Profil und weitere): nach dem Wechsel steht kein altes Eingabefeld und kein alter Knopf mehr. Gegenprobe auf `7b8d885e`: 28 der Fälle rot |
| Laufende Uhr | in Ordnung | Sie gehört nach dem Wechsel weiter der ersten Person und erscheint nicht bei der zweiten. Das Beenden und Speichern danach ist nicht durchgespielt |
| CSV-Import nach Wechsel im Kopf | in Ordnung | Zielperson wechselt sichtbar mit, der Wert liegt nur bei ihr |
| Entwürfe auf der Trainer-Startseite | nur gelesen | Entwürfe liegen je Kennung der Person (`CoachToday.tsx`); nicht im Browser geprüft |
| Check-in | nicht im Browser geprüft | Das Blatt verdeckt die Kopfzeile, ein Wechsel ist dort nicht möglich |
| Athletenliste im Profil | **neu PW-4** (gering) | siehe Mängel; Rückschritt durch die Korrektur, auf `7b8d885e` grün |
| «Mehr als 5 in Reserve», Bestand 51 → 52 | in Ordnung | Jede RPE-Stufe, kein e1RM in Bestwert, Übungsliste und Vergleich, Marke übersteht Lesen, Speichern, zweiten Import und Neuladen. Sätze, die vor dieser Fassung eingelesen wurden, bekommen die Marke auch bei erneutem Import nicht: Die Einheit gilt als schon vorhanden |
| Zweiter Lauf am selben Tag | in Ordnung | andere Uhrzeit, gleiche Dauer, nur Datum: keiner ersetzt den anderen |
| 53 Textstreichungen | Stichprobe in Ordnung | Maschinell alle geänderten Texte (46 der Oberfläche, 78 Inhalte): vorhanden in 8 Sprachen, gleiche Zahlen, gleiche Platzhalter. Gelesen: 13 Inhalte in 8 Sprachen, die meisten Oberflächentexte in 5 Sprachen (ohne da, nb, sv) |

Firefox und WebKit fehlen weiterhin für alle Zeilen mit Oberfläche. Der Lauf 51169434950 ist in Abschnitt 4 ausgewertet.

### Gegenprüfung vor der Übernahme: Ladezeit und Übungstexte (23.12., nachts, nur Chromium)

| Zweig | Übernehmbar | Beleg und Befund |
|---|---|---|
| `cloud/s-training-ladezeit` `45e990c4`, mit Integration `6f391d64` zusammengeführt | **ja** | Eigene Fälle `tests/abnahme-ladezeit.spec.ts`: Start und `/diagnostik` ohne Zusatzwörterbuch in 8 Sprachen (leerer Bestand) und Demo in de/sv ohne Schlüsselnamen; langsames Netz und ohne Netz als Athlet und Trainer; Sprachwechsel bei langsamem Netz. Scheitert das Vorladen einmal, stimmt es jetzt; auf der alten Basis stand «look.info». Wörterbücher in 8 Sprachen inhaltsgleich zu vorher. Mit `startKette`, `loading`, `whatsNew` 47 grün, 1 rot (LZ-1). Navigation, Heute und Diagnostik (66 Fälle) grün, geprüft auf `a3c9ce72`. Ladezeiten selbst nicht nachgemessen |
| `cloud/s-beschwerden` `66059dc3` | **ja** | Alle 100 geänderten Textfelder alt und neu in 8 Sprachen gelesen: Sinn erhalten, Übersetzungen vollständig und übereinstimmend. Abbruchzeichen und Schmerz-Hinweise stehen. Entfallen sind der Winkel 90–40° bei Kniebeschwerden (Beinstrecker) und «ohne Knie-Rotationsstress» (Pigeon); die Hinweise zu Knie und Knieschmerz an beiden Übungen bleiben. Neubau der Bibliothek ohne Abweichung. `keineMedizin` 11 grün, mit alten Daten 11 rot. Befund KM-1 |

PW-4 ist mit `f2751737` **behoben**; `abnahme-personenwechsel` auf dem zusammengeführten Bau grün.

### Trainersicht der zehn Formeln auf `e630a69b` (23.12., nachts, nur Chromium)

Eigene Fälle: `tests/abnahme-trainer-formeln.spec.ts` (21; davon 2 als offene Mängel), Sollwerte von Hand gerechnet, fünf fiktive Personen.

| Teil | Ergebnis | Beleg |
|---|---|---|
| «Belastung», Cockpit, Tagebuch, Hinweise | in Ordnung | Summen 3600 und 9000 AU, Vorwoche +100 %, Monotonie 2,45, Strain 8820, Verhältnis 1,60. Nach dem Wechsel der Person ohne Neuladen steht keine Zahl der vorigen; bei Lücken steht der Grund statt eines Werts |
| Sportmodul | **TF-1** (gering) | Kritische Geschwindigkeit 3,57 m/s richtig; alter Zirkelwert ohne Zahl mit Hinweis, neuer mit 20,0 |
| Gruppenansichten (Trainerbereich, Heatmap, Vergleich, Gruppenbericht, Heute) | kein alter Wert sichtbar | Schwacher Beleg: Diese Ansichten zeigen den Ermüdungsindex auch neu nicht. Kampfausdauer ist dort absichtlich noch nicht messbar |
| Wochenbericht | **TF-2** (mittel) | siehe Mängel |
| 8 Sprachen bei 320 px, axe hell und dunkel | in Ordnung | Keine Schlüsselnamen, kein waagrechtes Rollen; im Profil stehen die sechs vorläufigen der zehn Formeln in jeder Sprache. Die übrigen Formeln im Profil sind noch deutsch (bekannt) |
| Anrede | Hinweis | Trainer lesen über eine andere Person «deiner üblichen Woche», «vor deiner ersten Einheit». Das gilt für die App insgesamt |

Nicht geprüft: 1RM und Kohlenhydrate je Disziplin mit eigenen Zahlen, Bericht mit allen zehn Formeln, Erholungsband der Bereitschaft mit eigenen Zahlen, Firefox und WebKit.

### Stand für den Morgenbericht auf `38b479b1` (cloud/integration, 23.12., 05 Uhr UTC)

| Gegenstand | Ergebnis |
|---|---|
| Bestanden | A01, A02, A04, A05, A09, A10, A11, A06 (Einschränkungen in der Tabelle oben) |
| Nur ein Nachweis fehlt | A03 (vier Trainerseiten mit gemischten Verfahren), A12 (Messung am Telefon) |
| Mängel offen | A07, A08, A13, A14, A17 |
| Chromium | 304 grün, 1 rot (S14), dazu 186 grün aus dem zweiten Teil. Barrierefreiheit und Schutzregeln sind danach vollständig gelaufen (mehrere Teilläufe): keine neuen Mängel, rot nur S14 |
| S14 | **Kein Rückschritt.** Die Integration schlägt nach leichten Einheiten weiter «+10 %» vor (CLAUDE.md, Regel 11). Die Korrektur liegt auf cloud/s-schutz-2 und ist noch nicht übernommen |
| K-010-1, K-015-1, K-025-1, K-027-1, K-032-1 | **behoben**, eigene Fälle ohne Marke grün. Von den K-Fällen ist nur K-043-1 offen |
| K-050-1 | behoben. Neuer geringer Rest **K-050-3**: drei Quellen stehen zugleich im Bestand und in der Beobachtungsliste, der eigene Test des Monatslaufs ist rot (62 von 63) |

**Paketlauf 51246609105** auf `5d2030c0`, zwei Wiederholungen erlaubt. Rot in beiden Browsern: S14 (siehe oben) und «Namen unterscheidbar». Letzteres war ein **Fehler
des Prüffalls**: Zeilen ausserhalb des Bildes überspringt der Browser (`content-visibility`), ihr sichtbarer Text ist dort leer. Er liest jetzt den Textinhalt;
in Firefox und WebKit grün (51249355368). Nur in Firefox rot: zwei Fälle Kraftdreikampf (Abbruch im Aufbau) und «ohne Netz: Einheit ganz erfassen»
(Abbruch beim Neuladen während des Seitenwechsels). Der Aufbau wiederholt einen abgebrochenen Aufruf jetzt; im Fall selbst bleibt ein Abbruch ein Befund.

**VA-1, Prüfung der Korrektur `268006c7`:** Der verspätete Start ist behoben: Code gelesen, vier eigene Fälle in Chromium und WebKit (5 von 5 Durchgängen) grün. In Firefox
wurde nie ein Start abgelehnt; die dort roten Fälle verfehlten nur meine Mindestzahl an Bildern (73 bis 75 statt mehr als 75).
**Der Fehler in Firefox bleibt und ist nicht VA-1 (neu: VA-2):** «Dieses Video lässt sich hier nicht lesen» nach genau einem Bild, ohne abgelehnten Start, alter Bau 4 von 15,
neuer Bau 11 von 15 (51245264669), später je Läufer 0 von 15 bis 16 von 20 (51249125527, 51250495923). Weder das Video noch das Auslesen des Bildes meldet dabei einen Fehler.
**Mangel der App in Chromium belegt:** siehe VA-2 in der Mangeltabelle. **Ursache in Firefox belegt** (51254927742): Liefert der Service Worker das Modell,
scheitert die Erkennung auf dem Läufer ohne WebGL, auch auf der CPU: 7 von 7 Durchgängen. Greift die Sperre des Prüffalls, geht es ohne Modell von Hand weiter: 3 von 3,
ohne Service Worker 20 von 20.

**VA-2, Prüfung der Korrektur `3920dc94`** (Chromium): Code gelesen. Eigene Fälle `abnahme-video-ausfall` mit einem künstlichen Sprung bekannter Flugzeit: Ausfall im Flug und
kurz nach der Landung ergibt keinen halben Sprung und nichts zum Speichern, alle Bilder werden gelesen, von Hand geht es weiter. Das zweite Video derselben Sitzung lädt die
Erkennung neu und findet den Sprung; ein drittes lädt nicht erneut. Die Laufanalyse nennt die Erkennung und klappt beim zweiten Versuch. Alle sechs Fälle neu grün, auf dem Bau davor rot.
Offen, gering: Unter dem Hinweis der Laufanalyse stehen weiter Tipps zur Aufnahme, obwohl nicht die Aufnahme schuld ist. **Gegenmessung (51258978060):** In Firefox enden 20 von 20 Durchgängen fertig, davon 16 mit Service Worker; davor scheiterten mit Modell 7 von 7. Laufanalyse mit zweitem Versuch und die drei
Erkennungsfälle sind in Firefox und WebKit grün; zwei Firefox-Fälle brachen beim Neuladen im Prüfaufbau ab (`NS_BINDING_ABORTED`) und waren in anderen Durchgängen grün. Die Fälle «Ausfall mitten im Sprung» liefen
dort in die Frist von 90 Sekunden (rund 450 Bilder je Video) und laufen mit längerer Frist neu: **in Firefox und WebKit noch ohne Nachweis.**

**A18, erste Prüfung der Fachlogik** (`cloud/b-bewertung` `f5080218`, eigene Fälle `abnahme-bewertung` auf `cloud/s-abnahme-bewertung` `4337864f`): **noch nicht abnahmefähig**, es gibt noch keinen Bildschirm.
Hält stand: keine Stufe aus Datensatz oder Orientierung (alle Grenzen, 36 Werte je Fall), Darstellung je Gruppengrösse, Norm nur mit Anspruch (zurzeit keine), Arten unabhängig, keine Zusammenlegung, Ziel und
Entwicklung für 160 Tests in beide Richtungen mit Zufallsreihen, Rangbereich gegen eigene Simulation, Übersicht mit 161 × 5 Einträgen und Grund. Bei fünf eingebauten Fehlern wurde jeweils der passende Fall rot.

| Mangel | Schwere | Was | Nachstellen |
|---|---|---|---|
| BW-1 | mittel, wirkt erst mit dem Profil | Der Schlüssel der Bezugsgrösse enthält nur Gruppenname, Kohorte und Sportart. Studie, Geschlecht, Alter und Art der Zahl fehlen: «P62» und «6 % über dem Median» tragen denselben Schlüssel, ebenso Männer und Frauen. Im Bestand haben 27 von 67 Schlüsseln mehrere Arten von Zahlen; mehrere Studien unter einem Schlüssel gibt es heute nicht. Verstösst gegen P2 und P5, sobald ein Diagramm sich darauf verlässt | `Schlüssel: Gleicher Schlüssel …` |
| BW-2 | mittel | Die Art wechselt mit der Personenzahl. Dieselbe Wettkampfquelle ist ab 120 Personen «Datensatz» und darunter «Orientierung»; auch eine Norm würde unter 120 zur Orientierung. Kniebeuge und Kreuzheben zählen nur deshalb als Orientierung: ohne sie 24 statt 26 | `B7: Die Art hängt an der Quelle …` |
| BW-4 | vorläufig, Betreiber entscheidet | Ab 200 Personen rechnet die App einen Rang zwischen den Marken («P62,5»). Entscheidung 06 nennt nur P10, Viertel und P90, ab 400 P5 und P95 | `B4, strenge Lesart …` |
| BW-3 | Lücke für `cloud/b-profil` | Bei Entwicklung und Ziel steht der Test im Schlüssel. Nach der Regel «nur gleicher Schlüssel in ein Diagramm» lässt sich damit kein Netzdiagramm über mehrere Tests bauen, das Entscheidung 08 ausdrücklich erlaubt | Schlüssel zweier Tests vergleichen |

**Nachprüfung auf `7efb15d4`** (Fälle `5d6cb47f`): BW-1, BW-2 und BW-4 sind **behoben**, BW-3 ist mit zwei getrennten Netzgrössen beantwortet (Urteil gegen den Ausgangswert, Anteil des Wegs; nie 100 % ohne erreichtes Ziel).
Die Orientierung zählt jetzt 24 «ja», wie selbst gerechnet. Die Gegenproben mit drei eingebauten Fehlern wurden rot. Zu BW-4: Die vorhandene Vergleichszeile zeigt bei Orientierungen weiter den gerechneten Rang, bis Bereich C umstellt.

| Mangel | Schwere | Was | Nachstellen |
|---|---|---|---|
| BW-5 | **behoben in `9f8f55f3`, nachgeprüft**; war mittel | Prozentabstände verschiedener Tests derselben Studiengruppe tragen denselben Schlüssel. 5 % beim Sprint und 5 % beim Sprung sind nicht dieselbe Leistung. Im Bestand 13 von 109 Schlüsseln mit Abstand, darunter Kniebeuge, Bankdrücken und Kreuzheben. Bei Abständen gehört der Test in den Schlüssel | `Schlüssel: Prozentabstände …` |
| BW-6 | **behoben in `9f8f55f3`, nachgeprüft**; war gering | Bei 30 bis 49 Personen heisst der Hinweis «Die Quelle erlaubt nur den Abstand zur Mitte der Gruppe», gezeigt werden darf und wird dort kein Abstand | `Hinweise: Unter 50 Personen …` |

Die acht Fragen (B15 bis B22), die Ausblendung der vier Punktwerte (B12) und alle Anzeigen sind auf diesem Stand nicht prüfbar.

**Kriterien für die neuen Pakete A18 bis A24** stehen in [ABNAHMEKRITERIEN-2312.md](ABNAHMEKRITERIEN-2312.md), die Anleitung für das echte iPhone in [PRUEFUNG-IPHONE.md](PRUEFUNG-IPHONE.md).

### Schutzregeln auf `bffee9b0` (cloud/s-schutz-2, noch nicht in cloud/integration)

`abnahme-schutzregeln`: 40 von 40 grün im Browser, nur Chromium. A17-1 dort **behoben**. S14 angepasst: Der automatische Vorschlag «etwas schwerer»
ist entfernt, das deckt CLAUDE.md, Regel 11 (keine Steigerung ohne Quelle); die Betreiberfrage dazu bleibt offen. Der Fall verlangt jetzt für alle
Rückmeldungen, mit und ohne Schmerz und Einwilligung, nie einen Vorschlag nach oben und weiter die Rücknahme. A17-1 verlangt jetzt ausdrücklich,
dass der Befund erscheint; vorher wäre er ohne Befund still grün geworden. Beide Fälle sind auf cloud/integration `754a089a` rot, bis
cloud/s-schutz-2 eingemischt ist. Die übrigen Änderungen des Zweigs sind nicht geprüft.

### A17 Schutzregeln

**Nicht abnahmefähig** (A17-1 inzwischen behoben; Nachweis fehlt: Firefox, WebKit). KI-Prüfung; die in `vorschlaege.md` verlangte Fachprüfung fehlt weiter.
Eigene Fälle `abnahme-schutzregeln`, dazu `schutz-*` der Bauseite.

| Kriterien | Ergebnis |
|---|---|
| S1 Altersgrenze auf den Tag, S2 Peak Week, S4 Umsatz, S5 Gewichtsband, S19 Erwachsene | erfüllt, am 18. Geburtstag, am Tag davor und ohne Geburtsdatum |
| S3 Stoffe | erfüllt in 8 Sprachen auf Ernährung, Fuel und dem HYROX-Programm, auch bei gewählter Hitze. Bekannter Rest: Koffein als Messhinweis in zwei Kampfsportplänen und bei `hr_recovery_60s` |
| S6, S7 Gewichtsabnahme und Massezunahme | erfüllt, −1,0 gegen −1,1 % je Woche |
| S8, S9 Hinweise vor Maximaltests | erfüllt; im Browser an fünf Tests, für die übrigen über die Regel. Die Bestätigung hinterlässt keine Spur im Speicher, der Gruppentest speichert trotz Hinweis |
| S10 Hitze | erfüllt. Für die Fachperson: `wall_balls_75`, `fran`, `grace` und `burpee_test_3min` tragen den Hinweis nicht, vergleichbare Belastungen wie `cindy_20min_amrap` und `sandbag_lunges_100m` schon |
| S11 bis S15, S17 | erfüllt; die Altersgrenze der Sprintregel gilt auch beim Einlesen einer Plandatei |
| S16 Lauf-Befunde | die vier Warnungen erfüllt, der Befund zum Tempo nicht (A17-1) |
| S18 Bildschirm | 320 px in 8 Sprachen, axe hell und dunkel, ohne Netz in Ordnung; Firefox und WebKit fehlen |

**Gegenprobe:** 33 absichtlich eingebaute Fehler, alle erkannt, 15 davon in der Fachlogik. Einer fiel erst nach einer Verschärfung auf
(Aufsichtshinweis ohne Geburtsdatum). Kiosk, Stationsblatt, Aufsichtshinweis und «Schmerz unbekannt» am Bildschirm belegen dabei die Fälle der Bauseite.
**Am Rand:** In `schutz-alter.spec.ts` fehlt den Mahlzeiten `updatedAt`, die App sortiert alle 28 aus. Der Fall prüft den beobachteten Umsatz damit nicht;
die eigenen Fälle tun es.

### Abnahmefälle K-001 bis K-050 (Auftrag 05, Paket H)

Eigene Prüffälle mit eigenen Zahlen, Stand `a89c6753`, Uhrfälle `eebf016d` (alle acht bei eingebautem Fehler rot); `abnahme-k-faelle`, sonst genannt. Das Forschungspaket liegt ausserhalb des Repositorys.
«Gegenbeispiel hält» heisst: Es gibt noch keine geprüfte Vergleichsgruppe, und die App ordnet darum nichts zu. Der eigentliche Vergleich ist damit nicht geprüft.

| Fall | Stand |
|---|---|
| K-010 | Speicherung richtig (Hundertstel, beide Eingaben). **Mangel K-010-1** (Anzeige) |
| K-015 | Rechnung richtig. **Mangel K-015-1** (Text). Aus zwei kumulierten Zeiten rechnet die App nicht: noch nicht umgesetzt |
| K-025 | Fünfersprung: Mittel und Bestwert richtig, alle Versuche bleiben gespeichert. **Mangel K-025-1** beim Einbeinsprung |
| K-026, K-031, K-037, K-047, K-049 | grün |
| K-027 | **Mangel K-027-1**. Eine 30-s-Fassung gibt es nicht |
| K-030 | grün: Der Ringertest vergibt keine Stufe; die Tabelle gilt für die Puppe, die App misst am Partner |
| K-032 | **Mangel K-032-1** |
| K-034 | 600 s + 540 s = 1140 s grün; Auslaufen als eigene Phase grün auf `eebf016d` |
| K-036 | grün, Sperren im Browser nachgebildet, nicht am Telefon |
| K-038 | Abbruch behält die geschafften Runden. K-038-1 behoben auf `eebf016d`. Verpasste Minuten nennt der Abschluss, grün auf `eebf016d`; im gespeicherten Eintrag stehen sie nicht mehr |
| K-039 | Summe, Runden und Folge der Wiederholungen grün auf `eebf016d`; die Übung, bei der abgebrochen wurde, steht nicht im Eintrag |
| K-041 | grün mit eigenem Profil ohne Namen; K-041-1 zurückgestuft, siehe Nachprüfung `7b8d885e` |
| K-042 | bis 250 über A13 geprüft, ohne Netz grün, keine Nullen; Wiederanmeldung nicht geprüft |
| K-043 | übertragen wird nichts. **Mangel K-043-1**, wartet auf eine Entscheidung des Betreibers (`docs/offen.md`) |
| K-046 | grün gegen den nachgebildeten Server (zweites eigenes Gerät, Trainerkopie); kein Nachweis gegen den echten Dienst |
| K-048 | Altersregel grün über A02; **verletzt durch A05-1**: die Einstufung der Kindergriffkraft springt am Geburtstag |
| K-050 | grün auf `ee2c1156`: K-050-1 und K-050-2 behoben. Eigene Gegenprobe: jede der 12 Quellen einzeln zurückgezogen, gesperrt sind genau ihre Einträge, zusammen 175 von 175; eine unlesbare Referenzdatei bricht den Lauf ab. Ohne Netz geprüft |
| K-004, 006, 009, 013, 014, 018, 022, 033 | Gegenbeispiel hält. Bahnlänge, Lage, Wettkampfstatus und Versuchszahl erfasst die App nicht, sie kann sie also nicht einzeln nachfordern |
| K-028, 035, 040 | grün auf `eebf016d` (`abnahme-k-uhr`), eigene Zahlen bis zum gespeicherten Eintrag. K-028 nur als Uhr, einen eigenen Test dafür gibt es nicht |
| K-044, 045 | nur Rechenlogik grün (`abnahme-k-uhr`); keine Oberfläche, für Athleten also nicht umgesetzt |
| K-001 bis 003, 005, 007, 008, 011, 012, 016, 017, 019 bis 021, 023, 024, 029 | noch nicht umgesetzt, Einordnung unten |

#### Was für die nicht umgesetzten Fälle fehlt

Von den früher 21 Fällen sind drei inzwischen grün, zwei halb da, **16 fehlen ganz**. Zuständig ist nur genannt, wer in `docs/offen.md` steht.

| Fall | Fehlt | Einordnung |
|---|---|---|
| K-001, 002, 003, 005 | Vergleichstabellen Schwimmen (Kurzbahn, nach Alter) | wartet auf Betreiber: Nutzung der ungeklärten Tabellen ist vorerst untersagt, die Lizenzanfrage liegt ungesendet bereit; freie Alternativen sucht die Sitzung Leistungsdaten |
| K-007, 008 | Bahnlänge und Wettkampfstatus bei der Schwimmzeit, Wendenzahl je Becken | Produktlücke. Bahnlänge: Sitzung Referenzen. Wettkampfstatus: niemandem zugeteilt |
| K-011, 012 | Vergleichstabellen Gewichtheben | wartet auf Betreiber (Rechtefrage) |
| K-015 (Rest), 016, 017, 019 | Sprint aus kumulierten Zeiten (20 und 40 m) mit Prüfung der Reihenfolge; dazu Vergleichswerte 20–40 m | Produktlücke, niemandem zugeteilt |
| K-020, 021 | Vergleichswerte exzentrische Adduktion mit Regel für die schwächere Seite | Datenlücke, niemandem zugeteilt |
| K-023 | Sprintzeiten aus Andrašić 2021 mit sichtbarem Widerspruch in n | Forschung, nach Freigabe der Reihenfolge |
| K-024 | 10-km-Tabelle Männer (Brasilien) | Datenlücke, niemandem zugeteilt |
| K-029 | 30 s gerade Schläge als eigener Test neben den 60 s | gebaut als `straight_punches_30s`, ohne Vergleichswerte; nicht abgenommen |
| K-044, 045 | Oberfläche und Speicherort für den Wiedereinstieg | wartet auf Betreiber, rechtliche Prüfung und Fachperson |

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
| A11-5 | gering | **Behoben** (`0c0b7f8b`). Beginnt ein Text schon selbst mit Apostroph und Formelzeichen, geht der Apostroph beim Wiedereinlesen verloren (`escapeField` zählt vorhandene Apostrophe nur hinter Trennern, nicht am Anfang) | Notiz «'=schon» exportieren und einlesen: «=schon» |
| TE-1 | mittel bis schwer | **Behoben** (`7b8d885e`). «Einstieg erneut durchlaufen» löscht Körperfett und Ruhepuls von heute und speichert ein altes Gewicht als Messung von heute; der Hinweis verspricht, dass Messwerte bleiben (`OnboardingFlow.tsx:149`) | Profil, Schritt zur Person ohne Änderung weiter |
| TE-2 | mittel | **Behoben** (`7b8d885e`). Labor- und Medikamentenformular verlieren Getipptes, sobald sich im Gesundheitsbereich etwas ändert (`LabForm`, `MedForm` in der Elternkomponente) | Wert tippen, dann Zyklusphase antippen |
| TE-3 | mittel | **Behoben** (`7b8d885e`). Rückschritt aus `ef1ed154`: ein angefangener Peak-Week-Wettkampf geht beim Personenwechsel mit und wird bei der anderen Person gespeichert | «Neuer Wettkampf», Name, Person wechseln, «Speichern» |
| PW-1 | schwer | **Behoben** (`990fa669`). Nach dem Personenwechsel in der Kopfzeile bleibt die angefangene Eingabe stehen; «Speichern» legt sie bei der anderen Person ab. Nachgestellt: Testergebnis (5RM), Tagebucheinheit, Beobachtungswert, Trainingseinheit, Entscheidung im Cockpit. Eingaben bleiben auch in «Eigener Plan» und Laufanalyse stehen, Speichern dort nicht geprüft; HRV-Messung, Hantelweg und Sprunganalyse nur im Code gesehen: kein Schlüssel je Person | Trainer, zwei Personen, Test öffnen, Werte tippen, Person wechseln, «Ergebnis speichern» |
| PW-2 | mittel | **Behoben** (`990fa669`). Offene Rückfrage zum Widerruf der Gesundheitseinwilligung bleibt beim Wechsel offen und gilt dann für die andere Person | Gesundheit, Labor «Widerrufen», Person wechseln |
| PW-3 | mittel | **Behoben** (`990fa669`). Fotoformular verliert Notiz und Bildauswahl bei jeder Änderung im Gesundheitsbestand (Muster TE-2; Komponente liegt in `PhotoPanel`) | Foto öffnen, Notiz tippen, Zyklustag antippen |
| PW-4 | gering | **Behoben** (`f2751737`). «Auswählen» in der Athletenliste leert das Suchfeld, die Liste zeigt wieder alle | Profil, 42 Athleten, «Testperson 3» suchen, Testperson 37 wählen |
| LZ-1 | gering | **Behoben** (`18ea87de`, nachgeprüft auf `e630a69b`). Antwortet `vorab.js` nicht, startet die App nicht: Das Skript hält das Lesen der Seite an (`theme-init.js` ebenso, schon vorher). Vorschlag `async` | `cloud/s-training-ladezeit` `45e990c4`, Anfrage an `/vorab.js` unbeantwortet lassen |
| KM-1 | gering | Laut Bauseite behoben (`61388680`). Landungstraining war «Pflicht-Grundlage» vor Depth Jumps, jetzt «Grundlage»; das war eine Trainingsvoraussetzung, keine Medizinaussage | `cloud/s-beschwerden`, `EX_PLYO_065`, Feld Transfer |
| TF-1 | gering | Sportmodul zeigt unter der Zahl die Kennung des Tests («fatigue_circuit_4x30s», «special_judo_fitness_test») statt seines Namens, in allen Sprachen; dem Ermüdungsindex fehlt das Prozentzeichen | Judo-Profil mit Zirkel, `/sportmodul`. `SportModuleScreen.tsx`: `tests.<slug>.name` gibt es nicht, `testName` steht in derselben Datei |
| TF-2 | mittel | Der Wochenbericht vergleicht mit dem Mittel der vier Vorwochen, sobald 21 Tage erfasst sind, und zählt die bis zu 7 fehlenden Tage als 0. Das Mittel kann so bis zu ein Viertel zu tief liegen und eine Steigerung vortäuschen. «Belastung» verweigert denselben Vergleich. Der Bericht ist auch für Eltern und Verband gedacht; `/woche` und der Montagsbrief nutzen dieselbe Rechnung | In jeder Vorwoche einen Tag ohne Eintrag lassen, `/trainer/wochenbericht`: «im Mittel der vier Wochen davor 1.800 AU». `weekReview.ts:42` |
| PW-5 | mittel | Auf einem neuen Gerät verschwindet eine angefangene Eingabe, sobald der Bestand vom Server eintrifft: Feld leer, kein Hinweis, keine Sicherung. Trifft Trainer und Athleten mit nur einer Person. `AppShell.tsx` setzt den Bildschirm neu auf (`screenKeyFor`), weil sich mit dem Eintreffen die gewählte Person ändert; ohne diesen Schlüssel grün. `abnahme-eingabe-neues-geraet`, Chromium, auf `e630a69b` und `cloud/p0-gesamt` `3e8bc32d`. Im Stand `fcb5f5c8` nicht möglich: dort startet der Abgleich nur von Hand im Profil, und der Schlüssel fehlt (Quelltext, nicht im Browser) | Neues Gerät anmelden, bei langsamem Netz sofort `/tests/cooper_12min` öffnen, Distanz eintippen, Abgleich abwarten |
| VA-1 | mittel | **Behoben auf cloud/umbau-videostart (`268006c7`), noch nicht in der Integration.** Nur mit nachgestelltem spätem Start belegt; in 60 echten Durchgängen (je 30 in Firefox und WebKit, 51240689845) kam kein abgelehnter Start vor. Videoauswertung (Sprung, Hantelweg): Trifft ein Bild ein, bevor der Browser `play()` bestätigt hat, hält die App an, der Browser lehnt das `play()` ab, und `videoFrames.ts:252` und `:259` werten das als Ende oder Lesefehler. Folge: «Dieses Video lässt sich hier nicht lesen», oder die Auswertung gilt nach 2 bis 10 von rund 88 Bildern als fertig, beim Sprung ohne Hinweis. In Chromium nachgestellt, auf `e630a69b` und `437e9274`; einmal in Firefox passend dazu gescheitert, Ursache dort noch nicht belegt (Lauf 51240689845). Nicht in `fcb5f5c8`. `videoPose.ts:255` und `:260` (Laufanalyse) sind ähnlich gebaut, ungeprüft | `abnahme-video-start`: Bestätigung von `play()` um 50 ms verzögert, Sprungvideo auswerten |
| VA-2 | mittel | **Behoben auf cloud/umbau-videostart (`3920dc94`), noch nicht in der Integration**; Nachprüfung in Chromium, Firefox und WebKit grün (Läufe 51261938312, 51268170927). Sprunganalyse: Lädt das Posenmodell, scheitert die Erkennung aber an einem Bild, meldet die App «Dieses Video lässt sich hier nicht lesen» und verwirft alles. Scheitert schon das Laden, bietet sie die Markierung von Hand an; das fehlt hier (`JumpAnalysisScreen.tsx`, `catch` um `readJump`). Bisher in Chromium nachgestellt. Ursache der Abbrüche in Firefox (belegt). Die Laufanalyse gab ebenfalls dem Video die Schuld | `abnahme-video-erkennung` |
| K-050-3 | gering | Drei Quellen stehen im Bestand und in der Beobachtungsliste | `test_archive.Beobachtet` |
| A14-16 | gering | Zehnerskalen (Peak Week gemessen; Körperbild, Libido und RPE nutzen dasselbe Element): Tasten 18,6 px breit bei 22,6 px Abstand statt 24 px (WCAG 2.5.8) | Peak Week, Tag eintragen, 320 px |
| A17-1 | gering | Der Befund «Tempo bei gleichem Puls hat sich bewegt» trägt ab 10 Läufen «Belegt durch deine Daten»; 10 s/km und 10 Läufe sind eigene Setzungen. `schwellen.md:554` schlägt «Hinweis» vor, in `vorschlaege.md` fehlt der Punkt | `runFinding.ts:85`, 10 Läufe im selben Pulsband, 10 s/km schneller |
| A17-1, Nachprüfung auf `e630a69b` | **behoben** | Der Befund trägt jetzt immer «Hinweis» (`runFinding.ts`), je dreimal grün auf Telefon und Desktop | `abnahme-schutzregeln` |
| A11-2 | gering | Trennt ein Programm am Semikolon, wird aus `Text;=1+1` eine Formelzelle; nicht in Excel geprüft | Notiz im Export |
| A11-3 | mittel | Die eigene Export-CSV wird beim Einlesen nicht erkannt | Bericht-CSV einlesen |
| A11-4 | mittel | Notizen gehen beim Wiedereinlesen verloren | wie A11-3 |
| A13-1 | schwer | **Behoben** (`eebf016d`). Voller Testtag lässt sich über «Abwesend» auf 251 bringen; beim nächsten Laden fehlt er (Quarantäne mit Hinweis und Sicherung, Messwerte bleiben). `TestDayDetailScreen.tsx:238` prüft die Grenze nicht | 251 Personen, 250 anwesend; bei der 251. zweimal «Abwesend», neu laden |
| A13-3 | schwer | **Behoben** (`7b8d885e`). Lange gleiche Namen bei 320 px: die unterscheidende Kennung ist abgeschnitten, Verwechslungsgefahr | 12 Personen gleichen langen Namens; Kiosk und Testtag |
| A13-5 | mittel | **Behoben** (`7b8d885e`). Langer Name lässt den Kiosk 149 px waagrecht rollen | Kiosk, 320 px |
| A13-4 | mittel | Heatmap, Nachweis, Wochenbericht, CSV-Zielperson ohne Suche und Sportartfilter | 30 Personen |
| A13-2 | gering | Doppeltes Leerzeichen oder zerlegtes «ü» erscheint ohne Kennung wie ein anderer Name | «Max  Muster» |
| A14-13 | schwer | **Behoben** (`7b8d885e`). Suchfeld verliert getippte Zeichen (`SearchScreen.tsx`, Wert hängt an der Adresszeile) | `/suche`, CPU 4-fach, 100 ms je Taste: aus «Griffkraft» wird etwa «Gt» |
| A14-14 | mittel | Speichern gesperrt mit «markierte Felder korrigieren», nichts ist markiert; die Pflichtangabe steckt zugeklappt unter freiwilligen Bedingungen | `/tests/grip_strength` |
| A14-3 | mittel | Athletenwahl: Escape schliesst nicht; falsche Listenrollen (axe critical) | Trainermodus |
| A14-1 | mittel | «Grundlage»-Blatt: Tab läuft hinaus, Fokus kehrt nicht zurück | Grundlage öffnen, Tab, Escape |
| A14-4, A14-5, A14-2 | mittel | Alle Seiten gleicher Titel; Rollposition bleibt beim Seitenwechsel stehen; Fokus fällt auf `body` | `/mehr` nach `/profil` |
| A14-5, Nachprüfung auf `e630a69b` | mittel, **nicht behoben** | Nur der erste Besuch einer Seite beginnt oben, weil sie da noch lädt und kurz leer ist. Ab dem zweiten Besuch bleibt die Rollposition stehen, Telefon und Desktop; der frühere Prüffall sah nur den ersten | `/mehr` → `/profil` → zurück → rollen → `/profil`: beginnt bei 600 px statt oben |
| A14-6, A14-7 | mittel, gering | Schrift 200 %: Name der Einheit 0 px breit; `/training`, `/sportmodul`, `/impressum` rollen waagrecht | Schriftgrösse 200 % |
| A14-8, A14-9 | mittel, gering | Kontrast: Nachbarmonat 2,7:1 hell, 3,7:1 dunkel; gesperrte Stufen 4,0:1; Zeitangabe 4,45:1 hell, 4,15:1 dunkel | Kalender, Tarifseite, neue Diagnostik |
| A14-10, A14-12 | gering | Verweise 19,5 px hoch; Liste im Neuigkeiten-Fenster ohne Tastaturzugang | Testdetails, Neuigkeiten |
| A14-11 | gering | Tabelle im Diagnostik-Abschluss ohne Tastaturzugang. Auf `a89c6753` **nicht mehr nachstellbar** | `/diagnostik/…/abschluss` |
| A14-15 | gering | Begründung auf der grünen Karte 4,49:1 statt 4,5:1 (hell), neu auf `a89c6753`, **behoben** mit `758dec8b` | `/uebersicht` |
| K-050-1 | schwer | Der Monatslauf kann die Referenzbasis nicht lesen: `entries.generated.ts` ist seit `c83bc685` kompakt, `bestand.py:16` erwartet je Zeile JSON. Auch die Sperre nach einer Retraktion fällt aus | `cd wissenschaft/lauf && python3 -m unittest discover -s tests`: 28 von 60 mit Fehler; auf `38366a70` 48 von 48 grün |
| K-050-2 | mittel | **Behoben** (`82918b17`, 63 von 63 grün). Acht Prüffälle des Monatslaufs sind rot: `tests/test_archive.py` setzt ein Repo ohne Verzeichnis voraus, `konfig.repo` zeigt im Lauf aber auf das echte, das seit `51bbe2a2` ein `verzeichnis.json` enthält. Fehler der Prüffälle, nicht des Laufs: ohne die Datei sind alle grün. Seit `45e13c70` ruft `npm run check:monatslauf` sie auf; auch dieser Befehl ist auf `4f2df7c3` rot | `cd wissenschaft/lauf && python3 -m unittest discover -s tests`: 8 von 63 rot |
| K-041-1 | Frage | **Zurückgestuft** (`7b8d885e`): gilt nur, wenn das eigene Profil einen Namen trägt. Eigenes Profil steht in Startseite, Neuzugängen, Heatmap, Vergleich und Wochenbericht; Startseite und Heatmap zählen «4 Athleten» statt 3 (Entscheidung N3: nie als Athlet) | Rolle «Beides», drei Betreute |
| K-043-1 | schwer | Nach einfachem «Abmelden» sieht das nächste Konto Werte und ungesendete Messung der ersten Person; ein Hinweis nennt den fremden Bestand. `docs/architecture.md` §10 sagt «Abmelden leert das Gerät» | messen ohne Netz, abmelden, anderes Konto |
| K-027-1 | mittel | Bosco 60 s wertet unmögliche Eingaben: 12 Sprünge mit 48 s Flugzeit ergeben 481 W/kg | `/tests/bosco_jump_60s` |
| K-038-1 | mittel | **Behoben** (`eebf016d`). Mit «Weiter» übersprungene Arbeit zählt als geschaffte Runde | Intervalluhr, Runde 1 überspringen, beenden |
| K-010-1 | mittel | Schwimmzeit 67,43 s erscheint als «1:07» | `/tests/swim_100m` |
| K-032-1 | mittel | Sprint-Drag-Carry: deutsch «seitliches Überkreuzlaufen», englisch «lateral shuffle» | Anleitung in beiden Sprachen |
| K-025-1 | mittel | Einbeinsprung nimmt je Seite einen Wert; Mittel und Bestwert aus drei Versuchen sind nicht zu trennen | `/tests/single_leg_hop` |
| K-015-1 | gering | Kurztext setzt den Mittelwert über 20 m mit der Höchstgeschwindigkeit gleich | `/tests/flying_sprint_20m` |

## 4. Firefox und WebKit

Örtlich nicht möglich: Unter `/opt/pw-browsers` liegt nur Chromium, `playwright install` ist untersagt. Darum der Lauf 51169434950 bei GitHub
auf `9e3ceb23`, 22.12.: 764 Ausführungen (382 Fälle je Browser), 722 wie erwartet, 42 rot. Bekannte Mängel zählen als «wie erwartet».

| Gruppe | Firefox | WebKit | Einordnung |
|---|---|---|---|
| Fälle «ohne Netz» | 11 | 12 | **Prüfweg oder Umgebung, kein Beleg gegen die App.** Fast alle brechen schon beim Seitenaufruf ab (`NS_ERROR_OFFLINE`, «WebKit encountered an internal error»), einer beim Warten; vermutlich greift die Netzsperre dort vor dem Service Worker. Der Betrieb ohne Netz ist in beiden Browsern **nicht nachgewiesen** |
| Gedrosselte CPU (CDP) | 1 | 1 | Prüffall, geht nur in Chromium |
| Aufruf abgebrochen (`NS_BINDING_ABORTED`, `NS_ERROR_FAILURE`, unterbrochene Navigation) | 6 | 1 | wahrscheinlich Prüffall: ruft die nächste Seite auf, während die App noch wechselt |
| Namen unterscheidbar (Gruppentest) | 1 | 1 | wahrscheinlich Prüffall: zählt die Zeilen, ohne auf die Liste zu warten (4 bzw. 0 von 12) |
| Tastatur: `/suche` und Ablauf bis zum Bericht | 3 | – | **Prüffall, richtiggestellt**: Tab verlässt in Firefox am Ende die Seite. Mit nachgestelltem Verhalten in Chromium scheitert der alte Ablauf mit demselben Fehlertext, der neue besteht und wird bei Fokusfalle und unerreichbarem Ziel rot. Neu: Umschalt+Tab ab dem Suchfeld. Im echten Firefox bestätigt (Lauf 51232119364) |
| Uhr nach dem Neuladen | 2 | – | Laut Koordination im zweiten Lauf (51217908758) in beiden Browsern grün; von mir nicht nachgesehen |
| Widerruf K-046 | – | 2 | **Prüfweg**: Mit Service Worker erreicht der zweite Abgleich den nachgebildeten Server nicht; ohne ihn beide grün (Lauf 51230783596) |
| Gegenprobe Kontrast | – | 1 | **ungeklärt**: Die Messung erkennt blasse Schrift dort nicht, Kontrastwerte aus WebKit zählen daher nicht |

**Ohne Fehler in beiden Browsern:** CSV, Formvorhersage, Uhr (`abnahme-k-uhr`), Laufimport, Referenzauswahl, Sinclair, Versuche. Für diese Fälle ist O6 auf dem Stand
`9e3ceb23` belegt, für alle anderen Pakete noch nicht. Neuere Fälle (Personenwechsel, RIR, Ladezeit) waren nicht im Lauf.
Der Lauf hat keine Bilder oder Aufzeichnungen abgelegt. Zur Klärung braucht es einen zweiten Lauf nur mit den acht ungeklärten Fällen und `error-context.md` als Anhang.

### Dritter Lauf (51220559791) auf `437e9274` (Integration `e630a69b` und umgebauter Abgleich)

**Firefox:** 472 grün, 19 rot, 23 übersprungen. Start ohne Server 5 von 5. 16 der roten gehören zu Mängeln, die am P0-Zweig bekannt sind (FP5, FP10, T1, T4, zehnmal T8, W4, W8). Die übrigen:

| Fall | Einordnung |
|---|---|
| `sync-konflikte` «Ungesendetes bleibt als eigene Sicherung» | **Prüffall.** Der Server des Inhabers nannte ein anderes Konto als Eigner; der erste Abgleich nimmt ihm den Bestand, die Ladezeit entscheidet. Bei erzwungener Reihenfolge in Chromium alt rot, richtiggestellt grün (`cloud/browserlauf-2`) |
| `sync-zuordnung` «frisches Gerät, zwei Personen» | **Mangel der App (PW-5)**, auch in Chromium rot, nicht Firefox |
| `sync-zuordnung` «Video» | **wahrscheinlich Mangel der App (VA-1)**, nicht das Prüfvideo: Dieselbe Aufnahme und eine echte Datei wurden danach in Firefox je dreimal fertig ausgewertet, der Fehler ist also ein Wettlauf |

K-043 gilt im Protokoll als erwartet rot (K-043-1) und verhält sich in Chromium gleich: Nichts wird übertragen, das zweite Konto sieht einen Hinweis und weiter die Leistungswerte.

**WebKit:** nach 60 Minuten abgebrochen, ohne Fehlertexte. Bis dahin 345 grün; rot sind fast alle Fälle, die auf einem Gerät mehrmals abgleichen, auch beide zu K-046. Start ohne Server 4 von 5, der fünfte blieb beim Schliessen des Browsers hängen.
**Kein Beleg gegen die App, sondern Prüfweg** (Lauf 51230783596 der Koordination, Protokoll nachgesehen): Ab dem zweiten Laden steuert der Service Worker die Seite, und in WebKit gehen deren Anfragen am nachgebildeten Server vorbei. Ein echter Dienst bekommt GET und POST auch dann, und die Sperre des Abgleichs ist nach dem Neuladen frei.
Ohne Service Worker bis zum Abbruch 76 grün, rot nur K-043 (bekannt); beide Fälle zu K-046 grün. Der übrige Abgleich läuft als 51233119122. **Offen:** ein seltener Stillstand in WebKit beim ersten Einrichten des Service Workers (1 von 5 und 1 von 3).
WebKit heisst hier: geprüft ohne Service Worker gegen einen nachgebildeten Server, **nicht abgenommen**.

### Eigener Lauf 51232119364 (`782d7999`), je drei Wiederholungen

| Fälle | Firefox | WebKit |
|---|---|---|
| Tab-Lauf über alle Routen | 2 von 3 | 3 von 3 |
| Suche: Umschalt+Tab ab dem Suchfeld | 2 von 3 | 3 von 3 |
| Ablauf nur mit Tastatur, hell und dunkel | 6 von 6 | 6 von 6 |
| Sprungvideo, Datei / Aufnahme | 3 von 3 / 3 von 3 | 3 von 3 / nicht möglich, dieser WebKit-Bau kann nicht aufnehmen |
| `sync-konflikte` «eigene Sicherung», richtiggestellt | 3 von 3 | 0 von 3, wohl Prüfweg wie oben (Service Worker) |

Die beiden roten Tastaturfälle in Firefox brachen im Aufbau ab (`page.reload: NS_BINDING_ABORTED` in `helpers.ts`), nicht an der Tastatur. Die Tastaturbedienung ist damit in beiden Browsern belegt.

## Stand 23.12., 06:45 UTC: Läufe auf der neuen Integration

- **Chromium:** alle übrigen Abnahmefälle 420 von 420 wie erwartet, dazu 78 von 78 aus Schutz- und Trainingsregeln. Keine Mängelmarke ist überholt.
- **Firefox und WebKit, Schutz- und Trainingsregeln** (Lauf 51263183625): Rot blieben nur die zwei Fälle «ohne Netz». Ursache ist der Prüfaufbau: Der Lauf hatte den Netzschalter nicht eingeschaltet. Ein weiterer Fall in Firefox brach beim Seitenaufruf ab und war in der Wiederholung grün. Beide Fälle laufen neu.
- **VA-2, Ausfall mitten im Sprung** (Lauf 51261938312, Stand `3920dc94`): Firefox 2 von 2 grün. WebKit 1 von 2. Der zweite scheiterte an meiner Zählung (258 statt 257 Rufe). Der Fall zählt jetzt die Rufe nach dem Ausfall und läuft neu.
- **Offline-Einrichtung in WebKit** (Lauf 51262389494, erster von zwei Läufern): App 7 von 20 stehen geblieben, App mit winzigem Service Worker 1 von 20, leere Seite 0 von 40. Neuladen, Schliessen und Öffnen sowie Abmelden des Service Workers halfen in keinem der 8 Fälle.
  Es liegt also nicht allein an der Menge der gespeicherten Dateien. Verdacht: Der Prüfaufbau lädt die Seite mitten in der Einrichtung neu. Ob die App auch ohne dieses Neuladen stehen bleibt, misst Lauf 51268170886. Bis dahin offen, ob ein Mensch betroffen ist.

**Nach der Übernahme der Design-Zweige selbst nachprüfen** (Angaben der Sitzung Design, 06:47 UTC, noch nicht bestätigt):

- A14-14 soll auf `cloud/s-design-messen` behoben sein, A14-5, A14-6 und A14-7 auf `cloud/s-design-konto`. Die Marken bleiben, bis die Fälle auf der Integration grün sind.
- S8: Die Abbruchzeichen lagen dort zugeklappt. Sie müssen ohne Antippen sichtbar sein; der Fall bleibt unverändert.
- Der grosse Messwert stösst bei 320 px auf `cloud/s-design-konto` an den Kartenrand. Zu prüfen ist die neue Ergebnisseite aus `cloud/b-profil`, mit dem längsten Wert und in 8 Sprachen.

## Stand 23.12., 07:25 UTC: Läufe ausgewertet, A25 geprüft

**Lauf 51268170927** (`cloud/browserlauf-2` `cbdeab2e`):

- «Ohne Netz» für S18 und A10 in Firefox und WebKit je 3 von 3 grün. Die roten Fälle davor waren also der Prüfaufbau.
- VA-2, Ausfall der Erkennung mitten im Sprung: WebKit jetzt 2 von 2 grün. Die Korrektur `3920dc94` hält damit in allen drei Browsern, liegt aber noch nicht in der Integration.
- **Offline-Einrichtung in WebKit, Auslöser eingegrenzt:** Neuladen mitten in der ersten Einrichtung.

| Paarung | Stehen geblieben (erster Versuch) |
|---|---|
| App, einmal geöffnet, nicht neu geladen | **0 von 50** |
| App, sofort neu geladen (so öffnet sie unser Prüfaufbau) | 13 von 50 |
| Leere Seite, nicht neu geladen (Lauf 51262389494, beide Läufer) | 0 von 40 mit demselben Service Worker, 0 von 40 mit einem winzigen |
| Leere Seite mit demselben Service Worker, sofort neu geladen | 15 von 50 |

Der Fehler tritt also auch ohne den Code der Oberfläche auf und braucht das Neuladen. Ein Mensch, der die App öffnet und kurz offen lässt, ist in diesem Browserbau nicht betroffen. Wer sie in den ersten Sekunden neu lädt oder verlässt, kann betroffen sein.
Steht die Einrichtung einmal, half im selben Browser weder Neuladen noch Schliessen und Öffnen noch Abmelden. Mit Netz läuft die App weiter, ohne Netz startet sie nicht.
**Nicht belegt:** ob Safari auf einem echten iPhone sich gleich verhält, und ob ein Weggang zur Anmeldung bei einem anderen Anbieter dasselbe auslöst wie Neuladen. Der Prüffall am iPhone bleibt offen.

### A25 Messfehler nur beim passenden Verfahren (`cloud/b-messfehler-verfahren` `51bb8b28`)

**Noch nicht abnahmefähig:** M2 ist nicht erfüllt, M1 und M6 nur teilweise. Eigene Fälle `abnahme-messfehler` auf `cloud/s-abnahme-messfehler` `f3587789`, 63 Fälle, nur Chromium; fünf davon sind Mängelmarken.

| Kriterium | Ergebnis |
|---|---|
| M1 | Verfahren, Absprung, Versuche, Auswertung, Alter am Messtag, Geschlecht, Sportart: erfüllt. Gerät und Prüfer nicht (MF-1, MF-2) |
| M2 | Fachlogik nennt die fehlende Angabe, der Bildschirm nicht (MF-3) |
| M3 | erfüllt, jede Abweichung an jeder der drei Messungen einzeln und an allen zugleich |
| M4, M5 | **bestätigt:** alle 161 Tests, 4899 eigene Reihen, vorher `36a733f4` gegen nachher. Ihr Urteil verlieren nur `burpee_test_3min` und `ift_30_15`, bei der 3. und 4. Messung. Neu eines bekommt nur `vertical_jump_reach`. Ab der 5. keine Änderung |
| M6 | Burpees: «Noch offen», kein falsches Urteil. Bericht und Hinweise passen beim Vertikalsprung nicht zum Ergebnis (MF-4, MF-5) |
| M7 | erfüllt, Speicher nach dem Öffnen gleich |
| M8, M10 | **an der Quelle bestätigt** ([10.17159/2078-516X/2021/v33i1a12220](https://doi.org/10.17159/2078-516X/2021/v33i1a12220), Tab. 1 und 3): Standardfehler 0,97 cm, 41 Personen, 7 Tage, zwei Sitzungen zur Eingewöhnung, Alter 15,6 bis 18,9. 1,96 · √2 · 0,97 = 2,69 cm, gedruckt 2,70. 2,6 cm gelten nicht als Veränderung, 2,8 cm schon |
| M9 | Lizenz frei; eine eigene Freigabe des Betreibers liegt nicht vor |
| M11 | 8 Sprachen, 320 px, hell und dunkel, ohne Netz grün. Niveau als «Schul-Rugbyspieler (U19)» sichtbar. Die Quelle nennt die höchste Schulliga des Landes; das fehlt im Text. Firefox und WebKit fehlen |

| Mangel | Schwere | Was | Nachstellen |
|---|---|---|---|
| MF-1 | gering | «Reichhöhe (Wandmarkierung, Vertec)» ist ein Verfahren. Die Quelle mass mit Kreide an der Wand (Zusatzdatei, nach Lesung der Forschungssitzung, von mir nicht geöffnet). Auch mit dem Gerät «Vertec» gibt es ein Urteil | drei Messungen 48, 48, 53 cm, Gerät «Vertec» |
| MF-2 | gering | In der Quelle mass immer derselbe Prüfer dieselbe Person. Die App erfasst den Prüfer, wechselt er, bleibt das Urteil | dritte Messung mit Prüfer «B» |
| MF-3 | mittel | Fehlt nur das Gerät, steht «Noch offen», aber nicht, dass das Gerät fehlt | drei Messungen ohne Gerät |
| MF-4 | mittel | Ergebnis: «Besser, mehr als die übliche Schwankung» und «Im Bericht steht die Veränderung mit Grenze, Vergleichsgruppe und Herkunft». Im Bericht steht «Messschwankung noch unbekannt». Bestand schon vor dem Paket für Burpees und 30-15 IFT | auf «Im Bericht festhalten» tippen |
| MF-5 | gering | Dieselbe Ergebnisseite sagt weiter unten: «Ab der fünften lässt sich sagen, ob ein Unterschied mehr ist als deine übliche Schwankung» | wie MF-4 |

Fünf eingebaute Fehler wurden rot (nur neue Messung geprüft, fehlende Angabe übergangen, Abweichung übergangen, ein Versuch genügt, Gerät nicht verglichen).

### A25, Nachtrag 07:35 UTC: Paket geteilt

Die bauende Sitzung hat den neuen Wert herausgenommen, weil die Freigabe des Betreibers fehlt (M9). Eigene Fälle jetzt auf `cloud/s-abnahme-messfehler-2` `ccf40d13`; sie laufen auf beiden Ständen.

| Stand | Ergebnis |
|---|---|
| Regel allein, `cloud/b-messfehler-regel` `6e8cc14a` | **Abnahmefähig** (Nachtrag 07:55 UTC). Firefox und WebKit mit Lauf 51275120092 nachgeholt, siehe unten. 67 Fälle in Chromium wie erwartet, 12 übersprungen, weil der Wert fehlt. Selbst nachgerechnet statt abgeleitet: 161 Tests, 4899 Reihen, nur `burpee_test_3min` und `ift_30_15` verlieren ihr Urteil bei der 3. und 4. Messung, **kein Test bekommt eines**. Beide zeigen in 8 Sprachen bei 320 px «Noch offen» mit Grund, Burpees auch ohne Netz; der Speicher bleibt unverändert |
| Neuer Wert, `cloud/b-messfehler-wert` `e39ef2c4` | **Nicht abnahmefähig.** Programm gleich wie `51bb8b28`; MF-1 bis MF-5 offen, Freigabe des Betreibers fehlt |

M2 greift bei der Regel allein nicht: Kein Eintrag im Bestand kann gelten, also gibt es keine Angabe, deren Nachtragen helfen würde. Vor der Übernahme des Werts muss die Anzeige stehen. MF-2 (Prüferwechsel) betrifft die Regel, hat ohne den Wert aber keine Folge.

## Stand 23.12., 07:55 UTC: A25 in allen Browsern, A19 geprüft

### A25, Regel allein: Browserlauf 51275120092

WebKit 34 bestanden, 18 übersprungen (neuer Wert fehlt auf diesem Stand). Firefox 33 bestanden, 18 übersprungen, einer erst im zweiten Anlauf: «ohne Netz: Burpees» lief beim Neuladen in die Zeitgrenze von 30 s, der zweite Anlauf brauchte 23,8 s. Es war die Zeitgrenze, keine falsche Aussage; warum das Neuladen dort so lange dauert, ist nicht geklärt.

### A18: BW-5 und BW-6 nachgeprüft

Beide behoben. 14 von 14 Fällen grün; nimmt man die Behebung zurück, werden genau die zwei zugehörigen rot.
**Berichtigung:** Mein Fall zu BW-5 trug einen falschen Feldnamen (`heightCm` statt `jumpHeightCm`) und war deshalb bisher aus dem falschen Grund rot. Der Mangel selbst bestand, das zeigt der berichtigte Fall auf der alten Fassung.

### A19 Entwicklung und Ziel (`cloud/b-entwicklung` `afcbef16`)

**Nicht abnahmefähig** (EN-1, EN-2). Dazu fehlen Firefox und WebKit. Eigene Fälle: `cloud/s-abnahme-entwicklung` `303ca824`, `tests/abnahme-ziel.spec.ts`. Mit sechs Dateien des Erbauers zusammen 178 wie erwartet.

| Kriterium | Ergebnis |
|---|---|
| D1, D6 | erfüllt für das Ziel: knapp erreicht heisst «Der Abstand zum Ziel ist kleiner als deine Schwankung», jenseits der Grenze nicht mehr, ohne bekannten Messfehler «noch nicht zu sagen» |
| D2, D5 | erfüllt: alle Tests im Katalog, je 15 Zufallsreihen, Anteil, Rest und «erreicht» selbst gerechnet, beide Richtungen |
| D3 | Rechnung erfüllt, Folge nicht: EN-1 |
| D4 | erfüllt: Nachtrag, Löschung, spätere Messungen zählen nicht mit. Gleicher Tag beim Ziel nicht eigens geprüft |
| D7 | kein Fremdvergleich im Ziel; einen Test für Körpergewicht oder Umsatz habe ich im Katalog nicht gefunden |
| D8 | «Wie es weitergeht» enthält keine Vorhersage, keine Trainingsempfehlung und ohne eigene Angabe keinen Abstand, in 8 Sprachen |
| D9 | nicht erfüllt: EN-2, EN-3. Im Bericht steht kein Ziel |
| D10 | Abgleich und Trennung je Athlet hier **nicht geprüft** |
| Bedienung | 8 Sprachen bei 320 px, hell und dunkel, axe ohne Fund, ohne Netz nach Neuladen, Zeitziel 1:09,85 bleibt genau |

| Mangel | Schwere | Was | Nachstellen |
|---|---|---|---|
| EN-1 | mittel | Eine einzige je anders erfasste Messung desselben Tests nimmt «erreicht» für immer weg, auch ein Vermerk «Wind», ein Abbruch oder ein alter Wert ohne Verfahren. Der Balken läuft bis 99 % und verschwindet beim Erreichen. Auch der Wettkampfausblick lässt das Ziel dann weg | Griffkraft: 40 kg ohne Verfahren, danach fünf Messungen mit Verfahren bis 52 kg, Ziel 50 |
| EN-2 | mittel, **neu in diesem Zweig** | Rest einer Laufstrecke in Zentimetern: «2.805 m, noch 500 cm». Integration: «noch 5,00 m» | Cooper-Test 2700, 2800, Ziel 2805 |
| EN-3 | gering, **neu in diesem Zweig** | Ziel und Rest werden gerundet: Ziel 2810,5 m steht als «2.811 m»; bei 49,96 von 50 kg steht «noch 0,0 kg», obwohl nicht erreicht. Integration zeigt zwei Nachkommastellen | Griffkraft 40, 49,96, Ziel 50 |

Ursache von EN-2 und EN-3: `GoalBlock.tsx:47` formatiert mit `formatDifference` und übergibt die Differenz selbst als Bezugswert.

**Geänderte Erwartung A-45/46: richtig.** Erfüllt schon der Ausgangswert das Ziel, gibt es keine Strecke, und 100 % wäre ein Fortschritt, den es nicht gab (D5). Selbst nachgerechnet, nicht aus dem Fall des Erbauers.

**Quer-Rollen bei doppelter Schrift:** bestätigt, 353 px bei 320 und 393 px bei 390. Auf der Integration gleich, also nicht aus diesem Zweig. Ziel- und Ausblickblock ragen nicht heraus.

Sieben Gegenproben. Sechs wurden sofort rot (Prozent trotz erfülltem Ausgangswert, Richtung vergessen, falscher Ausgangspunkt, immer «gesichert», spätere Messungen mitgezählt, BW-5/6 zurückgenommen). «100 % vor dem Ziel» blieb zuerst grün; der Fall ist ergänzt und jetzt rot.

### Nachtrag 08:06 UTC: neuer Stand `cloud/b-entwicklung` `37f8200b`

**So nicht übernehmen.** Der Zweig enthält jetzt über `cloud/b-messfehler-verfahren` den Messfehlerwert für die Reichhöhe (`reach_chiwaridzo_2021`), dessen Freigabe durch den Betreiber fehlt. Beide Sitzungen sind informiert.

MF-3 ist auf diesem Stand behoben: «Er gilt hier noch nicht, weil diese Angaben fehlen: Gerät.» In 8 Sprachen bei 320 px, und nicht, wenn das Verfahren ohnehin abweicht oder der Wert schon gilt. MF-1, MF-2, MF-4, MF-5 sowie EN-1 bis EN-3 bestehen weiter. Fälle: `cloud/s-abnahme-entwicklung` `23d60adc`.

### Nachtrag 08:17 UTC: `cloud/b-entwicklung` `9f9d0898`

**EN-1, EN-2 und EN-3 behoben**, in Chromium nachgeprüft: 24 von 24 eigenen Fällen ohne Mangelmarke. Fälle: `cloud/s-abnahme-entwicklung` `3db2f603`.

| Punkt | Beleg |
|---|---|
| EN-1 | Fehlendes Verfahren, Vermerk und Abbruch sperren «erreicht» nicht mehr; darunter steht in 8 Sprachen, wie viele anders erfasste Messungen nicht zählen. Gegenseite geprüft: andere Last, Strecke, anderes Verfahren und geschätztes statt gehobenes 1RM sperren weiter |
| EN-2, EN-3 | Jedes Ziel mit bis zu zwei Nachkommastellen steht im ganzen Katalog genau da; ein Rest unter 0,005 heisst «knapp nicht erreicht» |

Vier Gegenproben rot (Verfahren, Last, Abbruch, Genauigkeit); den Fall zum Abbruch musste ich dafür schärfen.

**Bekannte Grenze, kein Mangel:** Eine einzige Messung mit anderer Last sperrt «erreicht» weiter, weil nicht gespeichert ist, für welche Ausführung das Ziel gilt. Das braucht ein neues Feld und damit eine Entscheidung zur Schemaänderung.

**A19 ist trotzdem noch nicht abnahmefähig:** Der Zweig enthält weiter den nicht freigegebenen Messfehlerwert für die Reichhöhe. Firefox und WebKit laufen, der Abgleich der Ziele (D10) ist nicht geprüft.

## Stand 23.12., 08:30 UTC: schwerer Fehler im Abgleich (AB-1), A19 in allen Browsern

### AB-1, schwer: letztes Ziel entfernt, der Abgleich des anderen Geräts steht

Gefunden bei D10. Besteht schon auf `cloud/integration`, nicht aus `cloud/b-entwicklung`. Auf `main` gibt es die betroffene Funktion nicht.

**Nachstellen:** Zwei Geräte, ein Konto, ein Ziel (Cooper-Test). Auf B «Ziel entfernen», B abgleichen, A abgleichen. Dann auf A eine Messung speichern und dreimal abgleichen.

**Folge:** A übernimmt von B nichts mehr, auch keine neuen Messungen, und behält das Ziel. Neue Messungen auf A gehen nicht nach oben. Direkt nach dem ersten Abgleich steht auf A «synced», nach eigenen Änderungen «Eine Änderung wartet auf den Abgleich», ohne Grund und ohne Ende. Geht A verloren, fehlen die Messungen. Dasselbe beim Entfernen des letzten eigenen Testabstands. Geleerte Texte, Zahlen und der Wettkampf kommen richtig an.

**Ursache, nachgerechnet:** `emptyLike` in `src/domain/syncRecords.ts:198` macht aus einer geleerten Zuordnung `null`. `testGoals` und `reminderIntervalDays` müssen im Schema aber Objekte sein. `parseAthlete` lehnt deshalb den ganzen Athleten ab.

### AB-2, mittel: Ziele für verschiedene Tests auf zwei Geräten

Alle Ziele sind im Abgleich ein Feld. Setzt man auf A ein Ziel für Cooper und auf B eines für Griffkraft, wird gefragt, und jede der beiden Antworten verwirft ein Ziel. Die Rückfrage nennt nur «Profil» und «Die Fassungen unterscheiden sich in weiteren Einzelheiten», also nicht, worum es geht. Auch das besteht schon auf der Integration.

Fälle: `cloud/s-abnahme-entwicklung` `9ca18ee7`, `tests/abnahme-ziel-abgleich.spec.ts` (nachgestellter Server, kein Nachweis für die echte Datenbank).

### A19, Browserlauf 51284552491

Eigene Zielfälle auf `9f9d0898`, je zweimal: Firefox 48 von 48; WebKit 47 von 48 im ersten Anlauf, einer (8 Sprachen am Bildschirm) erst im zweiten: Im Prüffall unterbrach ein Seitenaufruf den nächsten, keine falsche Anzeige. Damit ist die Anzeige in drei Browsern belegt. Offen vor der Abnahmefähigkeit: der nicht freigegebene Messfehlerwert im Zweig und D10 (AB-1, AB-2).

## Stand 23.12., 09:25 UTC: `cloud/b-entwicklung` übernehmbar, AB-1 nur halb behoben (AB-3)

### `cloud/b-entwicklung` `06c13ec5`: Ja zur Übernahme, mit zwei Handgriffen

| Frage der Koordination | Ergebnis | Beleg |
|---|---|---|
| Kein nicht freigegebener Messfehlerwert | erfüllt | Weder in `src` noch im fertigen Bau; im Bestand stehen nur Burpee-Test und 30-15 IFT. Drei Sprünge auf Reichhöhe: kein Urteil und keine Studie auf Ergebnis, Analyse, Verlauf und Bericht. Derselbe Fall ist auf dem alten Bau mit dem Wert rot. Der CSV-Export hat keine Spalte für Messfehler oder Urteil. Der Name der Studie steht nur noch im Forschungsverzeichnis unter `docs/` |
| Ein Vergleich, ein Urteil | erfüllt | Mit einem Prüfwert sagen Ergebnis, Verlauf, Analyse, Hinweise, Rückgang, Heute, Jahr, Woche, Trainernachweis und Fragen in beide Richtungen dasselbe; bei anderem Geschlecht, Alter oder anderer Sportart urteilt keine Stelle. Ohne Prüfwert ist das Urteil an allen 161 Tests unverändert. Fünf Gegenproben rot. Am Bildschirm nennen Ergebnis und Bericht zum selben Urteil die Grenze (MF-4 behoben) |
| «erreicht» fehlt mit Grund | erfüllt | 8 Sprachen bei 320 px, acht verschiedene Sätze, kein Überlauf |

Browserlauf 51294982633: Firefox 49 von 49, WebKit 49 von 49, im ersten Anlauf.

**Zusammenführung mit der Integration `e3c0a8e0`, örtlich geprüft:** Dort sind 333 und 183 Fälle grün, zwei waren rot und sind nach Handgriff 2 grün. Der vollständige Bestand lief nicht.

1. Konflikt in `src/features/analysis/AnalysisScreen.tsx`: die Zeilen `unmeasured` und `balanceUnrated` der Integration behalten, `comparisons` und `regression` in der Fassung mit `ratingContextOf(data.profile)`.
2. Danach `npm run status:auswertungen -- --stand`: Die Integration blendet Vergleiche aus (unter anderem Farmer's Carry), die Übersicht führt sie sonst noch.

**A19:** An der Oberfläche kein offener Mangel mehr. Offen bleibt D10, der Abgleich der Ziele: Er ist erst auf `cloud/kandidat-abgleich` behoben und nur mit nachgestelltem Server geprüft. MF-1 und MF-2 wirken ohne den Wert nicht, sperren aber jede Wiederaufnahme.

### AB-3, schwer: geleerte Auswahl- und Datumsfelder halten das andere Gerät weiter an

Geprüft auf `cloud/kandidat-abgleich` `181b2814`. AB-2 ist behoben. AB-1 ist für Ziele, Testabstände und die Altersgrenze des Trainers behoben, sonst nicht.

**Nachstellen:** Zwei Geräte, Leistungsniveau gesetzt. Auf B im Profil leeren, B abgleichen, A abgleichen. A behält den alten Wert, bekommt neue Messungen von B nicht, und eigene neue Messungen gehen nicht mehr nach oben.

**Umfang:** Über die Bedienung belegt bei Leistungsniveau, dominanter Seite und Geburtsdatum. Gerechnet ebenso bei Geschlecht, Reife, Ziel und Einrichtungszeitpunkt. Nachname, Sportart-Gruppe und Disziplin werden `''` statt `null`, der Athlet bleibt lesbar. Alle übrigen leerbaren Felder von Profil und Athlet sind richtig.

**Ursache:** `emptyLike` in `src/domain/syncRecords.ts` gibt für jeden Text `''` zurück, bevor der Leerwert des Bestands gefragt wird.

Fälle: `cloud/s-abnahme-abgleich` `c422416c`, `tests/abnahme-leeren.spec.ts`. Kein Nachweis für die echte Datenbank.

## Stand 23.12., 10:15 UTC: `cloud/b-bewertung` übernehmbar, A18 noch nicht abnahmefähig, AB-3 behoben

### `cloud/b-bewertung` `60b80f14`: Ja zur Übernahme

Der Zweig enthält die Integration `676b2643` und ändert daneben fünf Dateien in `src` (ohne Sprachtexte). Sichtbar neu ist nur die Hinweiszeile bei fünf Vergleichen mit abweichendem Ablauf. Die gemeinsame Auswertung (`evaluation.ts`) steht noch auf keinem Bildschirm.

| Prüfung | Ergebnis | Beleg |
|---|---|---|
| Hinweiszeile bei Klimmzügen, Sprung auf Reichhöhe, Judogi-Klimmzügen, 5×5-m-Shuttle, Medizinballstoss | erfüllt | Auf 26 Seiten je Test gesucht: Wo eine Zahl zur Gruppe steht, steht die Zeile dabei (Ergebnis, Testdetails, Analyse). Bericht und Einseiter nennen nur den Namen der Gruppe, ohne Zahl. 8 Sprachen, 320 px, hell und dunkel, ohne Netz. Ohne die Zeile werden alle Fälle rot |
| B1, B14 | erfüllt | Die Einstufung «bedingt» ist richtig, mein Fall war zu eng und ist berichtigt: Genau diese fünf müssen «bedingt» sein, alle übrigen «ja» |
| B12, vier Punktwerte ohne Quelle | erfüllt | Alter Bestand mit allen vier Werten, drei Sportarten, als Athlet und als Trainer, alle Hauptseiten samt Ergebnis und Verlauf; Name und Zahl in 8 Sprachen. Ohne die Sperre rot |
| B15, B17 bis B20, B22 | erfüllt | Alle 161 Tests bei erster und fünfter Messung: Wert, Entwicklung, Vergleich oder Grund, Weg zum Ziel, nächster Schritt, Zuverlässigkeit. Bei zwei Tests ergaben die erfundenen Eingaben keinen Wert, bei zwei weiteren keine vergleichbare Reihe; dort nur eingeschränkt geprüft |
| B13, B16, B21 | **Mangel** | BW-7 bis BW-9 |

**Browserlauf 51303160267:** Firefox 87 von 87. WebKit 86 von 87: Der Reihenfall über alle 161 Tests brach ab, weil WebKit nur 100 Seitenwechsel in 10 s zulässt. Das ist ein Fehler des Prüffalls. Aus demselben Grund zählen dort die Fälle zu BW-7 bis BW-9 nicht. Gedrosselt wiederholt (Lauf 51307271623): In Firefox und WebKit besteht der Reihenfall, die drei Mängelfälle laufen ohne die Sperre von WebKit durch und bleiben wie erwartet rot.

Von Hand durchgesehen sind 5 der verlangten 20 Tests. Fälle: `cloud/s-abnahme-bewertung` `5511a47b`, `tests/abnahme-bildschirme.spec.ts`, `tests/abnahme-bewertung.spec.ts`.

**Drei Mängel, die A18 sperren, aber nicht die Übernahme** (der Zweig ändert an diesen Stellen nichts):

- **BW-7, mittel (B16):** Bei 134 von 161 Tests steht am Ergebnis nicht, was der Wert misst, und auch kein Grund dafür. Nachstellen: Ergebnis im Rudern 2000 m öffnen; der Abschnitt «Was diese Kennzahl ist» fehlt.
- **BW-8, mittel (B13):** Ohne Vergleichsgruppe steht dieselbe Absage bis zu viermal auf einer Seite (Referenzvergleich, Bedeutung, Einordnung, Benchmarking), dazu die leere Skala «Schwach bis Elite» mit «—». Bei 132 Tests steht sie mehr als zweimal da. Nachstellen: erste Messung im Farmer's Carry.
- **BW-9, gering (B21):** Der Vorschlag, wann erneut gemessen werden soll, steht nur nach der ersten Messung. Ab der zweiten bleibt nur der Knopf «Wiederholung planen».

### AB-3 behoben, `cloud/kandidat-abgleich` `afb7b678`

Alle leerbaren Felder von Profil und Athlet kommen mit dem Leerwert des leeren Bestands an. Über die Bedienung geprüft bei Leistungsniveau, dominanter Seite, Geburtsdatum und Einschränkungen: Beide Geräte gleichen danach weiter ab. Mit der alten Fassung sind 10 dieser Fälle rot. Tagebuch und Körperwerte sind zusätzlich geprüft und nicht betroffen.

Örtlich grün: 40 Fälle zum Leeren, 25 der Abnahme zum Abgleich, 87 aus `sync-besitz`, `sync-merge`, `sync-zufall`, `sync-zuordnung`. Ein Fall in `sync-abmelden` (verdrängte Löschmarke) überschritt unter Last 20 s und bestand einzeln dreimal. Der vollständige Bestand zum Abgleich lief nicht. Das Fangnetz ist noch nicht auf dem Zweig. Alles mit nachgestelltem Server, kein Nachweis für die echte Datenbank.

Fälle: `cloud/s-abnahme-abgleich` `947866f2`.

## Stand 23.12., 11:00 UTC: P9 auf `cloud/b-profil` geprüft

Geprüft: `cloud/b-profil` `1303db7e`, Anforderungslücke ohne Rangfolge. Fälle: `tests/abnahme-profil-p9.spec.ts` auf `cloud/s-abnahme-profil`.

**Vorab wichtig:** Über alle 589 hinterlegten Referenzen und alle Sportarten gibt es zurzeit **keinen einzigen** Vergleich mit Einstufung (eigene
Durchrechnung mit passend gebauten Messungen). Achsen mit Vergleich, die Wahlknöpfe und die Mängel unten sind deshalb heute für niemanden zu sehen.
Geprüft wurde an einem Prüfbau, der Achsenwerte unterschiebt (`tests/abnahme-hilfen/achsen-einschub.patch`). Das belegt die Anzeige, nicht die Berechnung.

| Punkt | Ergebnis |
|---|---|
| Keine Vorauswahl bei mehreren offenen Achsen, `/plan/pruefung` und `/plan/neu` | erfüllt; Wahl wirkt und lässt sich zurücknehmen |
| Knöpfe bei 320 px, Tastatur, Zustand und Gruppenname für Bildschirmleser | erfüllt; 44 px hoch, Enter und Leertaste, sichtbarer Fokus |
| 8 Sprachen, hell und dunkel, ohne Netz | erfüllt in Chromium, Firefox (Lauf 51314528656) und WebKit (51316318572; Neuladen ohne Netz 51318949092, 5 von 5) |
| Feste Reihenfolge, keine Rangziffer, keine «Hebel»-Zahl | erfüllt in Karte, Analyse, Leistungsprofil, «Heute» und Heatmap; **nicht** in den Wertkarten der Übersicht (PR-2) |
| «Niedrigster Stand» nur innerhalb einer Gruppe | erfüllt, mit Nennung der Gruppe; ohne zwei Achsen je Gruppe keine Aussage |

Gegenproben, jede rot: Sortierung nach Höhe, Vorauswahl der ersten Achse, niedrigster Stand über alle Gruppen. Bestehende Fälle
(`requirementGap`, `planGate`, `coachRecommend`, `profil-bezug`, `advantage`): 59 grün.

| Nr. | Schwere | Mangel | Nachstellen |
|---|---|---|---|
| PR-1 | mittel, neu durch P9 | «Noch ist keine Lücke belegt» steht unter «Andere Wege», obwohl mehrere Achsen offen sind, auch nach der Wahl. `PlanGateScreen` kennt die Wahl aus `CoachRecommendation` nicht | drei offene Achsen, `/plan/pruefung` |
| PR-2 | mittel, schon vorher da | Die drei Wertkarten der Übersicht reihen Perzentile verschiedener Gruppen nach Höhe und lassen die niedrigen weg (`ratedAxes`) | Werte zweier Gruppen tauschen, `/uebersicht`: Reihenfolge dreht |
| PR-3 | mittel, schon vorher da | Dieselbe Achse steht unter «Deine Stärken» und als «Niedrigster Stand»; «Grösste Stärke» nennt auch eine offene Achse unter der Referenzmitte (`comparableAxes(…).slice(0, 2)`) | zwei Achsen einer Gruppe mit P30 und P48, `/analyse`, `/performance` |
| PR-4 | gering | Ohne Wahl nennt der Planvorschlag Tage und Daten als Grund, nicht die fehlende Wahl | `/plan/neu` |
| PR-5 | gering | Trifft der beste Plan die gewählte Achse nicht, steht das nirgends; still wird nur ein Alternativplan getauscht | HYROX, «Relativkraft» wählen |

Hinweis ohne Nummer: «Muster im Team» auf der Trainer-Startseite nennt bei mehreren gleich starken Mustern nur das erste, ohne die übrigen zu erwähnen.

**Urteil: P9 noch nicht abnahmefähig** (PR-1 bis PR-3). Der Zweig ist gegen `cloud/integration` `20643c6a` nicht konfliktfrei (20 Quelldateien,
16 Sprachdateien); der zusammengeführte Stand muss danach erneut geprüft werden. Die übrigen Kriterien von A20 (P1 bis P8, P10) sind noch nicht beurteilt.

## Stand 23.12., 11:30 UTC: A03 abnahmefähig, Berichtigung zu WebKit

**A03 Messverfahren getrennt: abnahmefähig.** Der letzte fehlende Nachweis liegt vor: Kiosk, Testtag-, Gruppen- und Wochenbericht mit Lichtschranke,
Handzeit und «ohne Angabe» gemischt. Fälle: `tests/abnahme-verfahren-trainer.spec.ts` auf `cloud/s-abnahme-verfahren`, Basis Integration `20643c6a`.

- Median und Spanne kommen nur aus dem führenden Verfahren, der Bericht nennt die Zahl der nicht eingerechneten Werte; gedrehte Datenreihenfolge ändert nichts.
- Eine Handzeit von 3,9 s nach 4,6 s mit Lichtschranke gilt im Wochenbericht nicht als Veränderung, dieselbe Zeit mit Lichtschranke schon.
- 8 Sprachen, 320 px, hell und dunkel, ohne Netz. Chromium, Firefox und WebKit je 17 von 17 wie erwartet (Lauf 51316318572).
- Gegenproben: Verfahren aus dem Schlüssel genommen, dann werden alle Vergleichsfälle rot.

| Nr. | Schwere | Mangel (gehört zur Trainerübersicht, nicht zu A03) | Nachstellen |
|---|---|---|---|
| TG-1 | gering | «Verlauf fällt über mehrere Tests» steht auch, wenn nur ein einziger Test fällt (`overallTrend` in `coach.ts`) | Person mit fünf Messungen nur eines Tests, die letzte klar schlechter; Startseite des Trainers |

**Berichtigung:** Zu `cloud/b-bewertung` hatte ich WebKit «vollständig» gemeldet. Der Teil «Neuladen ohne Netz» war dort im Prüffall ausgenommen und lief nicht.
Er ist jetzt ohne Ausnahme nachgeholt: WebKit und Firefox je 5 von 5 (Lauf 51318949092). Am Urteil ändert sich nichts. Voraussetzung ist, dass die erste
Einrichtung des Service Workers nicht durch Neuladen unterbrochen wird; dieser bekannte Fall in WebKit bleibt offen (siehe 07:25 UTC), ebenso die Prüfung am iPhone.

## Stand 23.12., 12:00 UTC: BW-7 bis BW-9 und TG-1 behoben, Handprüfung bringt drei neue Mängel

### `cloud/b-entwicklung` `14fec752`: Ja zur Übernahme, sobald Firefox und WebKit durch sind (Lauf 51325745575)

| Mangel | Ergebnis |
|---|---|
| BW-7 (B16) | **behoben.** Bei allen 161 Tests steht ein eigener Satz am Ergebnis, bei erster und fünfter Messung, in 8 Sprachen übersetzt. Ob die Sätze fachlich stimmen, prüft die Wissenschaft; der Katalog nennt dafür keine Quelle |
| BW-8 (B13) | **behoben.** Der Grund steht genau einmal da, bei erster und fünfter Messung, ohne leere Skala und ohne leere Karte. Fehlen Geschlecht und Alter, sagt die Seite das |
| BW-9 (B21) | **behoben.** «KYDON-Vorgabe: alle 42 Tage – nicht wissenschaftlich belegt, änderbar». Ein eigener Abstand steht als eigener da, mit demselben Termin wie bei den Erinnerungen |

Mein Fall zu B21 hatte eine Zahl verlangt, obwohl das Kriterium auch «kein belegter Abstand» zulässt. Er ist berichtigt. Gegenproben: fünf eingebaute Fehler, alle zugehörigen Fälle rot.
Chromium: 40 von 41 grün, der rote Fall ist BW-10. 320 px, hell und dunkel, 44 px.

### Handprüfung: jetzt 20 von 20 Tests

Diese 15 mit realistischen Werten, ganze Ergebnisseite gelesen: Griffkraft, Kniebeuge 1RM, Countermovement Jump, Spiroergometrie, Bronco, Wingate, SJFT, Ruffier-Dickson, 30-15 IFT, Herzfrequenzdrift, Drop Jump, Critical Speed, Einbeinsprung, Einfachreaktion, CSS.
Die acht Fragen sind überall beantwortet oder mit Grund verneint. Keine Note, keine Diagnose, keine Vorhersage. Drei Mängel, alle älter als dieser Zweig:

| Nr. | Schwere | Mangel | Nachstellen |
|---|---|---|---|
| BW-11 | mittel, falsche Aussage | An der Spiroergometrie steht: «Die geschätzte Sauerstoffaufnahme … Aus einem Feldtest … nicht gemessen — ein Laborwert wäre ein anderer.» Es **ist** der Laborwert | Spiroergometrie, 52 ml/kg/min, Ergebnis öffnen |
| BW-12 | mittel | Abgeleitete Werte stehen ohne Einheit und immer mit zwei Nachkommastellen: «Seitenunterschied Griffkraft 10,20», «Spitzenleistung 3.875,60», «Würfe gesamt 27,00» | Griffkraft 49 und 44 kg |
| BW-13 | gering | Der grosse Wert ist gröber gerundet als alles darunter: «12 Index», in der Tabelle 12,26, Unterschied −1,22 zu 13,5. Ebenso CSS «98» gegen 97,50 | SJFT 27 Würfe, Puls 181 und 150 |
| BW-10 | gering | Der Termin der Wiederholung nimmt den Tag aus der Weltzeit und liegt bei Messungen am Abend (Amerika) oder kurz nach Mitternacht (Europa) einen Tag daneben. Im Ergebnis neu durch `14fec752`, bei den Erinnerungen älter | Zeitzone New York, Messung 1. Juli 21 Uhr, Abstand 42 Tage: 13. statt 12. August |

**A18 bleibt nicht abnahmefähig** wegen BW-11 und BW-12. Fälle: `cloud/s-abnahme-bewertung` `1f5fb743`.

### TG-1 behoben, `cloud/b-trainer-verlauf` `1e159829`

Ein fallender Test wird genannt («Verlauf fällt: 30 m Sprint»), zwei werden gezählt. 8 Sprachen, 320 px. Auf dem alten Stand sind alle acht Fälle rot. Firefox und WebKit im selben Lauf 51325745575, Ergebnis steht aus.

## Stand 23.12., 12:30 UTC: BW-7 bis BW-9 und TG-1 in allen Browsern, A23 und A24 geprüft

**BW-7 bis BW-9 und TG-1:** Lauf 51325745575 ist in Firefox und WebKit grün, Bewertung mit 44 von 44 je Browser an `14fec752`, Verfahren samt TG-1 mit 24 von 24 je Browser an `1e159829`. In der Bewertung zählen BW-10 bis BW-13 als erwartet rot. Der neuere Stand `6062c83b` ändert nur Testbeschreibungen und ihre Übersetzungen; in Chromium 38 von 38, Firefox und WebKit liefen dort nicht noch einmal. **Ja zur Übernahme beider Zweige.** A18 bleibt wegen BW-11 und BW-12 offen.

### A23 Ruhetag (`cloud/b-ruhetag` a1e85ad9): nicht abnahmefähig

Eigene Fälle: `tests/abnahme-ruhetag.spec.ts` auf `cloud/s-abnahme-ruhetag` (20, Chromium). Drei Gegenproben (alter Eintrag gilt als Null, Training hebt nicht auf, Tag aus Weltzeit) machen je die passenden Fälle rot. Firefox und WebKit: Lauf 51332223822 steht aus.

| Nr. | Ergebnis |
|---|---|
| T1 | erfüllt: ein Tastendruck setzt, einer nimmt zurück, Zustand als Text, 320 px, hell und dunkel, ohne Netz |
| T2 | erfüllt für Tagebuch, Wochenbericht des Trainers und Ausgabe. «Einheit mit Last null» lässt sich nicht erfassen. Verbundene Trainer sehen den Ruhetag in geteilten Check-ins nicht (Frage an den Betreiber) |
| T3 | **Mangel RT-1.** Sonst erfüllt: Woche von Hand gerechnet (980 AU, Monotonie, Strain, Verhältnis); ein fehlender Tag oder eine Einheit ohne RPE sperrt die Vergleichswerte. Die Bereitschaft habe ich nur im Code gelesen |
| T4 | erfüllt: Einheit, importierter Lauf und erfasstes Training heben ihn sichtbar auf |
| T5 | erfüllt: Beim Öffnen eines Bestands der Fassung 53 entsteht kein Kennzeichen, kein Eintrag geht verloren |
| T6 | **offen, RT-2** |
| T7 | erfüllt: drei Zeitzonen, 23:59 und 00:01, an beiden Umstellungstagen |
| T8 | erfüllt: acht Sprachen, weder Lob noch Rat |

| Mangel | Schwere | Was | Nachstellen |
|---|---|---|---|
| RT-1 | mittel | `/belastung` zeigt «0 AU · aus 7 Werten · Datenmenge: hoch», obwohl keine einzige Belastung bekannt ist. `sumWindow` in `load.ts` zählt Einheiten ohne RPE als 0 und als vorhanden. Bestand schon vor diesem Zweig | sieben Tage je eine Einheit ohne RPE, dann `/belastung` |
| RT-2 | mittel, wartet auf Entscheidung | Trägt die ausgelieferte Fassung (`fcb5f5c8`) am selben Tag etwas ein, verliert der Server den Ruhetag. Alte Fassungen werden noch nicht abgewiesen. An ihrem eigenen Bau nachgemessen, nachgestellter Server | `tests/ruhetag-altfassung.spec.ts` mit `KYDON_ALTFASSUNG=1` |

### A24 Keine automatischen Empfehlungen (`cloud/b-methoden-regeln` 379033f8): nicht abnahmefähig, der Schutz selbst hält

Eigene Fälle: `tests/abnahme-regeln.spec.ts` auf `cloud/s-abnahme-regeln`. Kernversuch: zwei gegensätzliche Personen (stark, «zu leicht» gegen schwach, «zu schwer») mit demselben gespeicherten Plan, 15 Seiten samt vorausgefüllten Feldern verglichen. Im Prüfbau unterscheiden sich Block, Heute und Vorlage. Im Bau wie die Auslieferung und im Bau `on` bleibt nur der Satz, der die eigene Rückmeldung nennt und ausdrücklich nichts vorschlägt. Firefox und WebKit: Lauf 51332223822 steht aus.

| Nr. | Ergebnis |
|---|---|
| R1 | erfüllt für die Auslieferung und für `on`. Der Bau `off` ist nicht im Browser geprüft. Im Prüfbau mit `VITE_PLAN_ADVICE=preview` erscheinen Vorschläge absichtlich; wörtlich («in jedem Bau») ist das Kriterium dort nicht erfüllt. Ob das genügt, entscheidet die Koordination |
| R2 | erfüllt: Alle Aufrufer der Regeln im Code gelesen, jeder hängt am Empfehlungsschalter. Ausnahme: «Technik vor Last» unter 18, das nur bremst. Push, Kalender und Fragen an KYDON sind nur im Code gelesen |
| R3, R6 | erfüllt: Der alte Plan lässt sich öffnen; vorausgefüllt ist nur die eigene letzte Last |
| R4 | nicht eigenständig geprüft; der Erbauer hat Fälle dazu |
| R5 | erfüllt: 17, 20 und 63 sind über Uhr, Adresse (auch mit Sofortstart) und Suche nicht neu wählbar. Plandateien kennen keine Uhrvorlage (Code). Die Entscheidung je Nummer liegt beim Betreiber |
| R7 | erfüllt: Die Fachlogik schweigt ohne Schalter und bei nur ungeprüften Regeln |
| R8 | **Mangel MR-1.** Alle 37 stehen richtig als ungeprüfter Entwurf |

| Mangel | Schwere | Was |
|---|---|---|
| MR-1 | gering, heute ohne Wirkung | `planReviewed` in `library.ts` hält eine der 37 Regeln für geprüft, sobald das Statuswort und irgendeine Quelle dastehen, auch ohne Rolle, Datum und gelesenen Volltext. Das Generatorregister verlangt Prüfer und Datum schon im Typ. Vor der ersten Freigabe zu beheben |

**Zahlen (25 Pakete):** abgenommen 0; abnahmefähig 10; offen mit Mangel 8 (A07, A08, A13, A14, A18, A20, A23, A24); wartet auf den Abgleich 1 (A19); extern blockiert 2 (A12, A17); nicht geprüft 4 (A15, A16, A21, A22).

## Stand 23.12., 14:35 UTC: A18 und A24 abnahmefähig, A15 und A20 geprüft, A01 bis A11 wiederholt

**A01 bis A11 auf `cloud/integration` `3bb37487` wiederholt** (Chromium, 20 Prüfdateien samt A07, A08, A13): 372 von 372 wie erwartet, davon 10 bekannte Mängel als erwartet rot
(A07-1, A08-4, A08-12, A13-2, A13-4, K-043-1, K-050-3 mit zwei Fällen, TF-1, TF-2). Kein Rückschritt gegenüber den früheren Ständen.

**Browserlauf 51348443600**, Firefox und WebKit, alle grün:

| Teil | Stand | Firefox | WebKit |
|---|---|---|---|
| Bewertung (BW-10 bis BW-13, ohne Mangelmarke) | `d150d1a8` | 45 von 45 | 45 von 45 |
| Profil P9 (PR-1 bis PR-5, ohne Mangelmarke) | `03196645` | 19 von 19 | 19 von 19 |
| Gruppengrösse (A15, samt ohne Netz und Altbestand) | `38820c8e` | 27 von 27, davon VG-1 und VG-2 erwartet rot | ebenso |

**A24:** MR-1 ist auf `c6479ab3` behoben. Elf fehlende oder ungültige Angaben im Prüfvermerk machen eine Regel nicht mehr zur geprüften. Schalter aus, fehlend und unbekannt je 20 von 20. **Abnahmefähig.**

**A15** (`cloud/basis-formel` `38820c8e`, Fälle `abnahme-gruppengroesse`): Alle elf Grenzen (1, 29, 30, 49, 50, 119, 120, 199, 200, 399, 400) auf 22 Seiten für Athlet und Trainer richtig, 8 Sprachen,
320 px, hell und dunkel, axe, ohne Netz, alter Bestand unverändert. Mit verschobenen Grenzen werden 8 Fälle rot. Eine früher gespeicherte Stufe erscheint nirgends mehr.

**A20** (Designstand `6a978527`, Fälle `abnahme-profil-bezug`, `abnahme-profil-leer`): P1 bis P8 erfüllt, P10 am Gerät erfüllt; der Entzug einer Freigabe über den Server ist nicht geprüft.
Das Profil ist mit keiner, einer, einer wertlosen und je einer Messung in zwei Tests nie leer (12 von 12, 8 Sprachen). Vier Gegenproben im Code machen die passenden Fälle rot. P9: Mangel PR-6.

**A14 und A07 auf dem Designstand `6a978527`** (Chromium): behoben A07-1, A14-5, A14-6, A14-7, A14-8, A14-9, A14-10, A14-14, A14-16. Weiter offen A14-1, A14-2, A14-3 (a, b), A14-4, A14-12.
Neu dazu: 320, 360, 375, 390, 412, 430, 768 und 1280 px auf allen Seiten (Athlet und Trainer) ohne Querrollen, Tab-Lauf und sichtbarer Fokus, 200 und 400 % Zoom, doppelte Schrift ohne Ausnahme.

**Korrektur 3, R3-4 bis R3-7** (`cloud/b-k3-basis` `3ad0b390`, Fälle `abnahme-entfallen` auf `cloud/s-abnahme-k3`): an den gemeldeten Stellen behoben, Rest K3-1.

**Betreiberentscheidungen 20, 21, 23, 29, 33** (`cloud/b-texte-pflicht` `f09b5614`): in Ordnung bis auf PF-1.

| Mangel | Schwere | Was | Nachstellen |
|---|---|---|---|
| VG-1 | gering | Der Bericht erklärt «≈ … aus Mittelwert und Streuung geschätzt»; eine solche Schätzung gibt es nicht mehr | `/bericht` mit einem Griffkraftwert |
| VG-2 | gering | Alle fünf Vergleichsspalten der CSV-Datei bleiben immer leer, obwohl das Ergebnis Gruppe und Bereich nennt. `lookupCandidate` liefert nur Einträge mit `primary`, davon gibt es keinen | Griffkraft, Mann, 34 Jahre, Export als CSV |
| PR-6 | mittel | Netz und Tabelle auf `/analyse`, `/sport/…` und im Bericht zeigen die eigenen Gewichte aus `sportProfiles.ts` mal 100 als «Anforderung 90» auf der Perzentilskala. «Festlegung von KYDON, ohne Studienquelle» steht nur in der Anforderungslücke. Besteht schon in der Integration | Judo, eine Klimmzugmessung, `/bericht`, «Tabelle zeigen» |
| K3-1 | mittel | Auf Ebene der Achse steht weiter «nicht gemessen», obwohl eine Messung ohne Wert oder ohne Pflichtangabe gespeichert ist: `/uebersicht`, `/analyse`, `/bericht`, `/hinweise`, Gruppenbericht | nur CSS-Test, 400 m 300 s und 200 m 160 s; oder ohne 200-m-Zeit |
| PF-1 | mittel | Sprungprofil: Ein Ablesefehler um einen Schritt ändert das Ergebnis von 152 auf 95 W/kg oder löscht es ganz; es gilt trotzdem als stabil | 40 kg Zusatzlast, Höhen 35 und 33,5 cm; `tests/abnahme-pflicht.spec.ts` auf `cloud/s-abnahme-pflicht` |

Firefox und WebKit für den Designstand (A07, A08, A13, A14, Profil ohne Norm), Pflichtangaben und Korrektur 3: Lauf 51356329302 steht aus.

**Nachgeprüft auf `3bb37487`** (Chromium): VA-1 und VA-2 (Videoauswertung) sind in der Integration behoben, 10 von 10. **PW-5** (angefangene Eingabe verschwindet auf einem neuen Gerät) besteht dort weiter.

## Stand 23.12., 16:30 UTC: RS-1, A08-4, A08-12 und RT-1 behoben, A07 in allen Browsern

**RS-1** (`cloud/b-referenzen-3` `fc4fae67`, Fälle `abnahme-referenzstand` und `abnahme-zwoelf-wochen` auf `cloud/s-abnahme-rs1` `29ad3210`): behoben.
Bei 497 der 575 Referenzen wird mit einer passenden erfundenen Person ein Vergleich gezeigt, jedes Mal ist genau diese Regel gespeichert. Ein neuer Stand der
Quelle meldet sich nur, wenn sich die eigene Regel geändert hat (2317 gleiche, 32 geänderte Fälle). Alte Ergebnisse ohne Nachweis sagen es an Ergebnis,
Bericht, Einseiter und Analyse, und das Ansehen trägt nichts nach. Eine bearbeitete alte Messung nennt den heutigen Stand. Eine eingelesene Sicherung behält den alten
Nachweis. Gegenprobe am Bau davor: drei von vier Bildschirmfällen rot; die Sicherung war schon vorher in Ordnung. Nicht geprüft: `/trainer/vergleich`.

**A08-4, A08-12** (`cloud/b-testvorbereitung-2` `e9ca700a`, Fälle auf `cloud/s-abnahme-vorbereitung` `5125e514`): behoben nach der Regel «Dauer aus dem eigenen
Protokoll, sonst keine Zeile; Eignung nur, wo sie belegt ist». Der Fall zu A08-4 liest die Anleitungen selbst. Der Schutzhinweis steht auf jeder Startseite genau einmal, ausser bei den
zwei Reaktionstests. 46 Fälle grün (Chromium), der berichtigte Fall danach einzeln.

**RT-1** (`cloud/b-ruhetag-2` `c0969fed`, Fälle auf `cloud/s-abnahme-ruhetag-2` `92552288`): behoben, «— AU, 7 Einheiten ohne erfasste Anstrengung sind nicht eingerechnet».
Die Erwartung zu Strain in T3 war falsch (764 aus der gerundeten Monotonie); richtig sind 768.

**A07, A14** Browserlauf 51356329302 auf dem Designstand: Die roten Fälle in Firefox und WebKit waren Fehler der Prüffälle, bis auf drei Breitenmessungen in WebKit
(`/tests/grip_strength/details`, `/tagebuch`, `/verlauf/test/grip_strength`). Diese sind **offen**, bis sie mit der berichtigten Messung wiederholt sind. Zu A07 fehlt kein Browsernachweis mehr.

| Mangel | Schwere | Was | Nachstellen |
|---|---|---|---|
| RS-2 | gering | Verlauf, Testverlauf und Testdetails zeigen das Viertel ohne den Hinweis, dass die Einordnung von damals nicht mehr gilt | Kniebeuge 180 kg mit dem alten Nachweis, `/verlauf` |
| VB-1 | gering | «Ohne Aufwärmen: Die Anleitung nennt keins.» lässt sich als Aufforderung lesen; betrifft 27 meist maximale Tests | `/tests/special_judo_fitness_test/details` |
| RT-3 | gering | «Strain = Wochenlast × Monotonie» ergibt mit den gezeigten Zahlen 764 statt 768; dass ungerundet gerechnet wird, steht nirgends | Woche 300, 0, 480, 0, 200, 0, 0 auf `/belastung` |

## Stand 23.12., 17:15 UTC: Kalendertage, K3-1, Browser für A08, A14 und A20

**D-26, Intervallvorschlag nach Kalendertagen** (`cloud/regression-2212` `0936cf63`, Fall `abnahme-kalendertage` auf `cloud/s-abnahme-kalender` `d362f23a`): in Ordnung.
Zehn Verläufe je in Berlin, New York, Auckland, Kiritimati und UTC, Messungen um 23:50 und 00:10, über die Umstellungen; Sollwerte von Hand. Mit dem alten Code
alle fünf Zonen rot. **Prüffälle in Ortszeit** (`1d7f0a25`): keiner schwächer. Mit dem Fehler «UTC-Tag statt Ortstag» finden alte und neue Fassung in UTC dasselbe, in
Kiritimati werden nur die neuen verlässlich rot. Die vier Dateien komplett in UTC und Berlin, in den anderen Zonen nur die geänderten Fälle.

**K3-1** (`cloud/b-k3-basis` `9c8113bd`): der gemeldete Fall ist behoben, 8 Sprachen vorhanden. Rest K3-1a (inzwischen behoben, siehe unten).

**Browserlauf 51381045259**: Designstand Teile 2 bis 4 und Testvorbereitung in Firefox und WebKit ohne roten Fall (WebKit 2, Firefox 1 übersprungen). Damit sind auch die drei
offenen Breitenmessungen in WebKit erledigt, und A08, A14 und das Profil (P1 bis P8, P10) haben ihren Browsernachweis. RS-1 in Firefox: 11 grün, 1 rot
(`abnahme-zwoelf-wochen`, `NS_ERROR_FAILURE` beim Seitenwechsel, Ursache offen); WebKit läuft noch.

**VB-1** ist auf `cloud/basis-12` im Text behoben («Aufwärmen nicht eingerechnet: Die Anleitung nennt keins.», 8 Sprachen gelesen, nicht im Browser).

| Mangel | Schwere | Was | Nachstellen |
|---|---|---|---|
| K3-1a | gering | Eine Messung mit Gesamtwert, aber ohne die Kennzahl der Achse gilt auf `/analyse` als «noch nicht gemessen», in Bericht und Hinweisen nicht | Judo, nur Griffkraft 45 kg ohne Körpergewicht; `tests/abnahme-achse-ohne-wert.spec.ts` auf `cloud/s-abnahme-k3-2`. Ob die Eingabe das zulässt, ist nicht geprüft |

Ladezeit und Probelauf: [ABNAHME-G.md](ABNAHME-G.md).

## Stand 23.12., 17:40 UTC: zurückgehaltene Pläne, Hinweis 60/60, K3-1a

| Auftrag | Ergebnis | Belege |
|---|---|---|
| Powerlifting Peaking und HYROX Performance starten nirgends neu, begonnene laufen mit Hinweis weiter (`cloud/b-plaene-zurueckhalten` `86e56c8f`) | **Ja**, mit PZ-1 | `cloud/s-abnahme-pz` `21495331`: 14 Wege zu Bibliothek, Suche, Katalog, Sport und Start; eigene Vorlage aus dem laufenden Plan; pausiert und fortgesetzt; 8 Sprachen bei 320 px, hell und dunkel; axe am Hinweis in de und fr. 6 eigene Fälle wie erwartet (einer davon PZ-1 als erwarteter Fehler), 109 Fälle der Erbauer grün, 1 übersprungen. Ohne die Sperre werden der Wege- und der Vorlagenfall rot. |
| Warnhinweis zu 60/60 in 8 Sprachen, keine Sperre (`cloud/b-hinweis-60-60` `fe84f5e9`) | **Ja** | `cloud/s-abnahme-hu` `03c0b0f2`: 8 inhaltliche Punkte je Sprache, steht vor dem Startknopf, bei keinem anderen Format, 320 px, hell und dunkel, axe, ohne Netz startbar. 26 Fälle grün mit denen der Erbauer; mit falsch zugeordnetem Hinweis alle 5 eigenen rot. |
| K3-1a (`cloud/b-texte-pflicht` `9695fae6`) | **behoben** | `cloud/s-abnahme-k3-2` `fd1d6c13`: Prüffall ohne Vorbehalt grün, 245 betroffene grün, 4 übersprungen. |

| Mangel | Schwere | Was | Nachstellen |
|---|---|---|---|
| PZ-1 | gering | Einzelseite des zurückgehaltenen Plans ist bei 320 px zu breit (de 5, nb 22, da 23 px); ab 360 px nicht mehr. Nur über alte Verweise oder die Adresse erreichbar. Ursache ist der ungetrennte Titel im Leerzustand | `/plan/programme/PLN_PL_PEAK_8W` bei 320 px, Dänisch |

Nicht im Browser nachgestellt: eine schon verschickte Zuweisung (nur gelesen und durch die Fälle der Erbauer gedeckt).

**RS-1 in WebKit** (Lauf 51381045259): 9 grün, 2 erst im zweiten Anlauf, 1 rot, dazu die als Mangel geführten RS-2-Fälle. Alle drei scheitern daran, dass der Prüffall die Seite wechselt,
während die Ergebnisseite noch lädt: Mangel des Prüffalls, nicht der App. Beide Dateien warten jetzt (`cloud/s-abnahme-rs1` `026bc8af`, in Chromium 12 grün).
Die Wiederholung und die drei Punkte oben laufen in Firefox und WebKit als Lauf 51396645001; bis dahin fehlt dieser Nachweis. «Ohne Netz» zu 60/60 ist nur in Chromium belegt.
