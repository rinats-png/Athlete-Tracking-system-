# Bilanz aller 379 Quellenangaben

Stand 23.12.2026, App-Stand `cloud/basis-15` 3fd4e947. **KI-Lesung, keine Fachfreigabe.** Am Code der App ist nichts geändert.

Jede Angabe hat genau einen Status und einen Grund: [bilanz.csv](bilanz.csv). Keine ist offen.

| Status | Angaben | Bedeutung |
|---|---|---|
| A | 318 | eindeutig belegt: Link, Kennung, Titel, Band oder Namen führen zu genau einer Arbeit |
| B | 39 | Arbeit zugeordnet, aber aus dem Text der App nicht eindeutig |
| C | 3 | in keinem Verzeichnis, Dokument geladen, trägt die Angabe |
| D | 16 | in keinem Verzeichnis, Werk über einen Zweitnachweis belegt, Inhalt hier nicht nachgelesen |
| E | 1 | Angabe vermutlich falsch |
| F | 2 | keine Quelle, nur ein Hinweis |

A bis F sagen, **ob es die genannte Quelle gibt und ob die Angabe zu ihr führt**. Ob sie die Aussage trägt, ist eine andere Frage: Dazu liegt für 91 Angaben ein Ergebnis vor (Spalte `inhalt`: 39 aus der Quellenprobe, 52 aus der Formelprüfung). Die Formelprüfung bewertet die ganze Formel, nicht jede Quelle einzeln, und beschreibt den Stand vor den Korrekturen. Für die übrigen 288 ist der Inhalt in diesen beiden Prüfungen nicht gelesen.

## Die 22 ohne Verzeichniseintrag

| Angabe | Status | Befund |
|---|---|---|
| World Boxing 2024 | C | Regelwerk gelesen: 3 × 3 Minuten, 1 Minute Pause (Elite, U19) |
| WAKO 2022 | C | Regelwerk gelesen: 3 × 2 Minuten, 1 Minute Pause (Junioren, Senioren) |
| IWF, Scheiben | C | IWF-Seite gesperrt; Regelwerk 2024 beim polnischen Verband gelesen: 45 cm ± 0,1 cm |
| **Ruffier 1950** | **E** | Nachgewiesen ist **1951**, Méd Éduc Phys Sport 3:7–12; für 1950 kein Nachweis |
| Dickson 1950 | D | Méd Éduc Phys Sport 2, ab S. 65, in drei Literaturverzeichnissen |
| Kalamen 1968 | D | Dissertation; zwei Verzeichnisse nennen verschiedene Titel und Hochschulen |
| Young 1995 | D | New Stud Athl 10, ab S. 89; schwächster Nachweis, nur ein Suchtreffer |
| Banister 1975 | D | Aust J Sports Med 7; Seiten widersprüchlich (57–61 oder ab 170) |
| Epley 1985 | D | «Boyd Epley Workout», in einem Literaturverzeichnis |
| Daniels & Gilbert 1979 | D | Eigenverlag, in zwei Literaturverzeichnissen |
| Daniels 2014 | D | 3. Auflage, ISBN 9781450431835 |
| Allen & Coggan | D | Angabe ohne Originaltitel, Jahr und Auflage; es gibt mindestens drei Ausgaben |
| Haff & Triplett 2016 (zweimal) | D | 4. Auflage, ISBN 9781492501626; 2-für-2-Regel nicht nachgelesen |
| Concept2 | D | Herstellerformel, in der Formelprüfung gelesen und nachgerechnet |
| Sinclair-Tabellen | D | Verbandstabellen, in der Formelprüfung nachgerechnet; Kennzahl abgeschaltet |
| NCHS Data Brief 139 | D | Bericht nachgewiesen; `cdc.gov` wird nicht abgerufen |
| OpenPowerlifting (dreimal) | D | Datensammlung, eigene Auswertung; Seite wird nicht abgerufen |
| «Aufbau wie der SJFT» | F | Beschreibung; die Quelle steht daneben |
| «IWF-Dokument nicht eingesehen» | F | Hinweis |

Kein Eintrag dieser Gruppe ist erfunden. Bei D heisst «belegt» nur: Das Werk gibt es. Wer die Formel darauf stützt, hat sie über eine Zweitquelle.

## Die 39 nicht eindeutigen (B)

Dahinter stehen 27 verschiedene Quellen. Alle stehen in Formeln (21) und Fliesstexten (18) und nennen fast immer nur Name und Jahr. Mit denselben Namen und demselben Jahr finden sich in PubMed meist 2 (Busso 2024) bis 1204 (Cheng 2025) Arbeiten im Fachgebiet, die gemeinte eingeschlossen. Zugeordnet ist jeweils die Arbeit, deren Thema passt; das ist ein Urteil, kein Nachweis aus der Angabe. Der DOI in `bilanz.csv` nennt die gemeinte Arbeit.

Die Trefferzahl ist eine Obergrenze: Sie zählt gleiche Nachnamen, nicht gleiche Personen.

## Vorschläge, nicht eingebaut

1. **Ruffier:** «Ruffier (1950)» durch «Ruffier (1951), Méd Éduc Phys Sport 3:7–12, Original nicht eingesehen» ersetzen (`ruffier_index`, acht Sprachen). Das Jahr stützt sich auf ein selbst gelesenes Literaturverzeichnis ([Zanevskyy 2018](https://dergipark.org.tr/en/download/article-file/505219)).
2. **Angaben der Gruppe B:** Zeitschrift und DOI ergänzen. Damit wären alle 39 eindeutig.
3. **Gruppe D bei Formeln:** «Original nicht eingesehen» dazuschreiben bei Epley, Daniels & Gilbert, Banister, Dickson, Kalamen und Young.
4. **Allen & Coggan:** Originaltitel «Training and Racing with a Power Meter» und die benutzte Auflage nennen. Welche es war, ist nicht dokumentiert.

## Grenzen

- Literaturverzeichnisse schreiben voneinander ab. Mehrere Treffer sind keine unabhängigen Belege.
- Der Bestand hat sich seit dem ersten Abgleich geändert (einige Vergleichswerte kamen dazu, andere fielen weg). Die Summe blieb zufällig 379.
- Nicht erfasst sind Angaben ohne Namen und Jahr in Fliesstexten.

## Wiederholen

```bash
python3 -I scripts/referenzdb/quellenabgleich.py --schreiben   # Vergleich mit dem Verzeichnis
python3 -I scripts/referenzdb/quellenbilanz.py --schreiben     # Bilanz, ohne Netz
python3 -I scripts/referenzdb/test_quellenbilanz.py
```

Eine neue Angabe ohne Nachweis meldet das Skript als `OFFEN` und endet mit Fehler, bis sie in [bilanz-hand.json](bilanz-hand.json) begründet ist.
