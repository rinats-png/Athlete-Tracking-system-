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
| A05 | **nicht abnahmefähig** | Mängel A05-1 bis A05-4 (unten); `abnahme-referenzauswahl` |
| A06 | **abnahmefähig** (Einschränkung) | 18 absichtliche Fehler in getrenntem Arbeitsbaum: `check:engine` allein findet 12, zusammen mit `check:refbase` und den übrigen Referenzfällen 17. Unerkannt: Vergleich «nur zur Orientierung» trägt eine Stufe (`candidateOf`), auch in 45 Oberflächenfällen. Für die Abnahme müssen die drei Läufe zusammen laufen, `check:engine` allein genügt nicht |
| A07 | **nicht abnahmefähig** (geringer Mangel A07-1) | 159 von 159 Zahlen stimmen mit Table 3 und 4 im Verlags-PDF (UniSC Research Bank) überein; die drei fehlenden sind dort verdruckt. 8 Sprachen, 320 px, hell/dunkel, ohne Netz, fünf Wiederholungen und fehlendes Gewicht geprüft; `abnahme-kraftdreikampf` |
| A09 | **nicht abnahmefähig** | Mängel A09-1 bis A09-4; Band sonst mit eigener Rechnung gleich (400 Reihen), Abdeckung eines einzelnen Tests 95 %; 8 Sprachen und 320 px in Ordnung; `abnahme-formvorhersage` |

### Mängel und Nachstellen

| Nr. | Schwere | Mangel | Nachstellen |
|---|---|---|---|
| A05-1 | schwer | Dodds-Griffkraft wird über ±2 Jahre angewendet. Die Quelle (PMC4256164, Tabelle 2) nennt die Werte «for the exact ages shown»; ±2,5 Jahre gilt dort nur für die Fallzahl | Junge, 22 kg: mit 12 Jahren P90 «sehr gut», mit 13 rund P14 «schwach» |
| A05-2 | schwer | Fecht-Griffkraft (`references.ts`) ohne DOI, ohne n, ohne Zweitlesung vergibt Stufen für 16 bis 120 Jahre; `check:refbase` prüft ihre Herkunft nicht | Fechten, männlich, 55 Jahre, Freizeit, 45 kg: P89 «sehr gut» |
| A05-3 | mittel | SJFT rechnet Junioren 18 bis 20, Senioren ab 21; entschieden ist bis einschliesslich 21 und über 21 | Judoka, 21 Jahre |
| A05-4 | schwer | Vermerkte Abweichung und Abbruch sperren nur den Kraftdreikampf (`requirementsNotMet`), nicht Griffkraft und SJFT | Griffkraft mit Eintrag bei «Abweichung» |
| A07-1 | gering | Bei 320 px reicht «180,0 kg» bis über den Kartenrand (300,8 gegen 300 px) und wird angeschnitten | Kniebeuge 180 kg speichern |
| A07-2 | gering | Text «Von 100 Personen …», die Quelle zählt Wettkampfeinträge; dieselbe Person kommt mehrfach vor (der Hinweis steht erst unter «Quelle») | Ergebnis Kniebeuge |
| A09-1 | mittel | Gezeigt werden die drei Tests mit bestem Bestimmtheitsmass. In der Simulation (zehn Tests ohne Trend, je vier Messungen) decken ihre Bänder 86 % statt 95 % | Prüffall «auch was die App auswählt» |
| A09-2 | mittel | Bei drei Messungen steht ein Vorhersagewert ohne Band | drei Messungen über 56 Tage |
| A09-3 | mittel | Gleiche ganze Zahlen ergeben ein Band der Breite null | Klimmzüge 10, 10, 10, 10 |
| A09-4 | gering | Unsicherheit steht nur als Zahlenpaar in Klammern, nicht gezeichnet | Übersicht mit Wettkampf |

## 4. Firefox und WebKit: extern blockiert

Unter `/opt/pw-browsers` liegt nur Chromium (samt ffmpeg). `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1` ist gesetzt, die Umgebung untersagt `playwright install` und
fremde Playwright-Fassungen, die Paketquellen bieten kein Firefox an. Playwright 1.62.1 braucht firefox r1538 und webkit r2336.
Kleinster Weg: Der Betreiber nimmt diese beiden Builds samt Systembibliotheken in das Abbild oder Einrichtungsskript der Umgebung auf.
Bis dahin fehlt O6 bei **jedem** Oberflächenpaket; keines kann «abnahmefähig» werden, auch ohne Mangel. Eine Emulation in Chromium ersetzt das nicht.
