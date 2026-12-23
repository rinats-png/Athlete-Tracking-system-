# Alle Quellenangaben gegen das Verzeichnis geprüft

Stand 23.12.2026, geprüft am Zweig `cloud/basis-2` 85939b6c. **Maschineller Vergleich mit Durchsicht durch KI, keine Fachfreigabe.** Am Code der App ist nichts geändert.

**Nachtrag vom selben Tag:** Die Tabelle [abgleich.csv](abgleich.csv) ist am Stand `cloud/basis-15` neu geschrieben: 350 stimmen, 7 sind beurteilt, 22 ohne Eintrag. Die Zahlen unten beschreiben den ersten Lauf. Die Punkte 1 und 2 der Verbesserungen sind eingebaut. Den Status jeder einzelnen Angabe und den Verbleib der 22 zeigt die [Bilanz](BILANZ.md).

Gefragt ist nur: Führt die Angabe zu der Arbeit, die sie nennt? Ob die Arbeit die Aussage trägt, sagt der Vergleich nicht. Dazu gibt es die [Quellenprobe](QUELLENPROBE.md) und die [Wortlautvorschläge](WORTLAUT.md).

## Ergebnis

**Keine Angabe führt noch zu einer falschen Arbeit, kein Link ist tot.** Die zwei falschen Links aus der Stichprobe (Costa 2017, Reale 2017) sind im geprüften Stand schon berichtigt; weitere gibt es nicht.

| | Rahmen der Stichprobe | dazu genommen | zusammen |
|---|---|---|---|
| Angaben | 314 | 65 | 379 |
| stimmen | 286 | 63 | 349 |
| Abweichung, nachgesehen und erklärt | 8 | 0 | 8 |
| ohne Eintrag in PubMed oder Crossref | 20 | 2 | 22 |

Dazu genommen sind die Quellen der Bewegungsanalyse (36), der Sprungmessung, der Hantelbahn, der Progression, der Reaktionstests und die Ernährungsquellen, die an keiner Regel hängen. Die Tabelle [abgleich.csv](abgleich.csv) nennt je Angabe Kennung, Zustand des Links, die fünf Vergleiche und den Eintrag im Verzeichnis.

## Was sich verbessern lässt

1. **Reaktive Agilität** (`EX_SPD_091`): Das Schild «JSSM Multi-Level-Meta» nennt weder Autor noch Jahr. Vorschlag: «Zhao et al. (2026), J Sports Sci Med», Link 10.52082/jssm.2026.84.
2. **Klimmzug** (`EX_BW_035`): «Robinson et al., zitiert in MTI» verlinkt einen Blog. Die Arbeit selbst ist auffindbar: Robinson et al. (2018), PubMed 30147827. Vorschlag: direkt verlinken.
3. **42 Übungstexte** nennen Autor und Zeitschrift, aber kein Jahr. Der Link stimmt überall; mit Jahr wäre die Arbeit auch ohne Link eindeutig.

## Abweichungen, die keine Fehler sind

Task Force 1996 und REDs 2023 (Körperschaft statt Person), «Mifflin-St Jeor» (Doppelname), Scott 2024 und Samozino 2014 (online ein Jahr früher), Thomas 2016 (Kurzname statt Titel). Das Urteil steht je Fall in [zuordnung.json](zuordnung.json) und gilt nur für genau diese Abweichung.

## Ohne Verzeichniseintrag

Lehrbücher, Verbandsregelwerke, Hochschulschriften, Herstellerangaben und Hinweise wie «Aufbau wie der SJFT». Je Angabe steht der Grund in der Tabelle. Hier ist nichts bestätigt. Nicht auffindbar blieben Ruffier 1950, Dickson 1950, Epley 1985, Young 1995, Kalamen 1968 und der Buchbeitrag von Banister 1975.

Die Seite des Gewichtheberverbands lehnt automatische Abrufe ab (403). Seiten von `cdc.gov` und `openpowerlifting.org` ruft das Skript nie ab.

## Wie verlässlich der Vergleich ist

- **Gegenprobe:** Mit den zwei alten falschen Links schlägt das Skript an allen vier betroffenen Stellen an. Bei 236 absichtlich vertauschten Links meldet es alle 236.
- **Von Hand zugeordnet** sind Angaben ohne Link. Die Kennung wurde über Titel und Autor gesucht; der Vergleich bestätigt dort die Zuordnung, nicht einen Link der App.
- **Kurze Angaben** wie «Behm 2016» prüft das Skript nur auf Autor und Jahr. Eine andere Arbeit derselben Autoren aus demselben Jahr fiele nicht auf. Deshalb wurde bei allen Angaben ohne vergleichbaren Titel oder Band der Titel im Verzeichnis neben die Aussage gelegt; das Thema passt überall. Dabei fiel eine Angabe auf (Riegel 1981), die das Skript zuerst an einer zweiten, im Text genannten Arbeit gemessen hatte. Skript und Prüffall sind ergänzt.
- **Nicht erfasst:** Angaben in Fliesstexten ohne Namen und Jahr sowie die Fundstellen der Referenzbasis, die nur als Verweis ohne Werte geführt werden.

## Wiederholen

```bash
python3 -I scripts/referenzdb/quellenabgleich.py              # nur vergleichen
python3 -I scripts/referenzdb/quellenabgleich.py --schreiben  # abgleich.csv neu schreiben
python3 -I scripts/referenzdb/quellenabgleich.py --suchen     # Vorschläge für Angaben ohne Kennung
python3 -I scripts/referenzdb/test_quellenabgleich.py         # Prüffälle ohne Netz
```

Braucht Node und `node_modules`, dauert wenige Minuten. `--ordner PFAD` legt einen Zwischenspeicher an (sieben Tage gültig, ausserhalb des Repositorys). Im Monatslauf steht der Schritt in [CLOUD-LAUF.md](../../../wissenschaft/CLOUD-LAUF.md), Abschnitt 3d. Eine neue Angabe ohne Link meldet das Skript, bis sie in `zuordnung.json` steht.
