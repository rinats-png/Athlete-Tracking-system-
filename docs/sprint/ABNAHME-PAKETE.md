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
