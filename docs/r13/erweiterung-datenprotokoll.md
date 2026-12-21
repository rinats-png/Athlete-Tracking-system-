# R13 · Erweiterung der Entwicklungsdaten: Erhebungsprotokoll

Stand: 21.12.2026 · Paket R13-D (Vorbereitung) · Basis: `kydon-redesign` · Status: **Entwurf, Planungswerte sind Vorschläge**

Dieses Protokoll beschreibt, **welche Bewegungsdaten** der Betreiber zusätzlich erheben oder beschaffen soll, **wie** sie dokumentiert werden und **nach welchen Regeln** sie aufgeteilt werden. Die Erhebung selbst ist Sache des Betreibers. Dieses Dokument enthält keine Aufnahmen, keine Personendaten und keine Ergebnisse.

Verbindlich dazu:
- `docs/r13/entscheidungen-2026-12-21.md` (§1 Kategorien, §6 Pseudonyme, §3 Teilwiederholungsschutz)
- `tools/motion-validation/lib/aufteilung.json` (Testsperre; Gate, Personen nur dort mit Originalkennungen)
- `docs/r13/datensaetze.md`, `docs/r13/importformate.md`, `docs/r13/personenlisten.md`
- Manifest-Schema: [`erweiterung-manifest.schema.json`](erweiterung-manifest.schema.json)
- Belastungstest: [`belastungstest-vorbereitung.md`](belastungstest-vorbereitung.md)

---

## 1. Grundsätze

1. **Keine Personendaten im Repository.** Einträge tragen nur die neutrale Kennung `EXT-P-NNN`. Die Zuordnung zu Personen liegt lokal außerhalb des Repositorys (Rechte 600), wie bei den bestehenden Datensätzen.
2. **Einwilligung vor Aufnahme.** Jede gefilmte Person hat schriftlich eingewilligt (Zweck: Entwicklung und Prüfung der Bewegungsanalyse; Widerruf mit Löschung der Rohdaten). Fremdmaterial nur mit Lizenz, die die Nutzung erlaubt, und nur, wenn die Quelle im Eintrag belegt ist.
3. **Gesperrte Gruppen bleiben gesperrt.** Neue Daten dürfen nicht aus Quellen stammen, deren Zugriffsstatus unklar ist (siehe §5). Diese Regel ist im Schema (`zugriffsstatus`) und in den Ausschlussregeln von `belastungstest-vorbereitung.md` festgeschrieben.
4. **Synthetik und Simulation sind eine eigene Kategorie** (§6). Sie fließen nie in Test oder Kalibrierung ein.
5. **Nur Metadaten im Repo.** Rohvideos liegen außerhalb des Repositorys (wie `/home/user/kydon-daten/`). Im Repo stehen Manifest, Prüfsumme (SHA-256), Zählung und Merkmale.
6. **Eine Aufnahme, eine Zählung, ein Protokoll.** Jede Aufnahme erhält genau einen Eintrag, auch wenn sie mehrere Merkmale trägt.

## 2. Ablauf je Aufnahme

| Schritt | Wer | Ergebnis |
|---|---|---|
| 1. Einwilligung und Zweck prüfen | Betreiber | Einwilligungsvermerk (lokal) |
| 2. Pseudonym vergeben (`EXT-P-NNN`) | Betreiber | Zuordnung nur lokal |
| 3. Aufnahme nach Szenenplan (§4) | Betreiber | Rohvideo lokal, Dateiname ohne Personenbezug |
| 4. Kopfdaten notieren: Perspektive, Beleuchtung, Abstand, Anzahl Personen, Gerät | Betreiber | Felder `perspektive`, `beleuchtung`, `personen_im_bild` |
| 5. Zählung durch **zwei** Personen unabhängig, ohne Kenntnis der Gegenzählung | Zähler A und B | Felder `zaehlung.einzelzaehlungen` |
| 6. Bei Abweichung: dritte Person entscheidet, Begründung notieren | Schiedsrichter | `zaehlung.konsens`, `zaehlung.abweichung_markiert = true` |
| 7. Merkmale und Ausschlussgrund festhalten | Zähler A | Felder `merkmale`, `ausschluss` |
| 8. Prüfsumme bilden, Manifest-Eintrag anlegen, Schema prüfen | Betreiber | Eintrag in der Erweiterungsliste |
| 9. Kategorie setzen (§5); Zugriffsstatus `gesperrt` bis zur Freigabe | Betreiber | `kategorie`, `zugriffsstatus` |

Zähler A und B dürfen die Aufnahme vorher nicht mit dem Entwicklungsstand der Software sehen. Die Software zählt in keinem Schritt mit; ein automatischer Zählwert wird **nicht** als Konsens übernommen.

## 3. Abdeckungsmerkmale

Die Zielwerte sind **Planungsvorschläge**. Sie gelten nach Freigabe durch den Betreiber. „Sätze“ meint Aufnahmen mit einer zusammenhängenden Serie.

| # | Merkmal (`merkmale`-Wert) | Zielanzahl (Vorschlag) | Dokumentationsfeld | Prüfregel |
|---|---|---|---|---|
| 1 | **Mehrfachwiederholungen 2–30** (`mehrfach`) | je Zählstufe mindestens: 2–5 ≥ 10 Sätze, 6–10 ≥ 10, 11–20 ≥ 8, 21–30 ≥ 6 | `zaehlung.konsens` (ganze Zahl 2–30) | Konsens nur bei Übereinstimmung beider Zählungen oder Schiedsentscheid; Zahl außerhalb 2–30 nur mit `merkmale` `nullwiederholung` oder `negativbeispiel` |
| 2 | **Nullwiederholungen** (`nullwiederholung`) | ≥ 20 Clips | `zaehlung.konsens = 0`, Beschreibung der Bewegung | Keine Wiederholung darf erkennbar sein; Aufstehen, Stillstand und Vorbereitung sind hier einzuordnen |
| 3 | **Negativbeispiele** (`negativbeispiel`) | ≥ 30 Clips, je Gegenstand mindestens 5 | `ausserhalb_uebung` mit Art (z. B. Gehen, Hantel aufnehmen, Dehnen) | Zählung 0; muss in `ausschluss` oder Kategorie `entwicklung` mit Vermerk landen, nie als Test- oder Kalibrierungsbeleg ohne Freigabe |
| 4 | **Teilwiederholungen** (`teilwiederholung`) | ≥ 30 Sätze mit mindestens einer verkürzten Wiederholung | `wiederholungen[].umfang` (Anteil Bewegungsweite, grob: < 50 %, 50–80 %, > 80 %) | Verkürzung wird von zwei Zählern getrennt markiert; Umfang nur als Stufe, nicht als Messwert. Bezug: `docs/r13/teilwiederholung-hybrid.md` |
| 5 | **Bewegungsabbrüche** (`bewegungsabbruch`) | ≥ 15 Sätze | `wiederholungen[].status = abgebrochen` | Abbruch ist keine Wiederholung; Satzende ist zu markieren |
| 6 | **Pausen innerhalb eines Satzes** (`pause_im_satz`) | ≥ 15 Sätze mit Pausen von etwa 2 s, 5 s und 10 s | `pausen_s` (Liste der Dauern, mit Stoppuhr oder Zeitmarke) | Pause zählt nicht als Wiederholung; Satz bleibt ein Satz |
| 7 | **Unterschiedliche Geschwindigkeiten** (`tempo_langsam`, `tempo_normal`, `tempo_schnell`) | ≥ 15 Sätze je Tempo | `tempo_klasse` nach Vorgabe (Metronom oder Zeitvorgabe, nicht Messwert) | Tempo ist Vorgabe des Betreibers; Abweichung von der Vorgabe ist zu vermerken |
| 8 | **Schlechte Beleuchtung** (`schlechte_beleuchtung`) | ≥ 15 Sätze (Gegenlicht, Dämmerung, Kunstlicht von unten, Schatten) | `beleuchtung` (Stufe 1–3, Vermerk) | Schwere wird vor der Zählung eingestuft, nicht nach dem Ergebnis |
| 9 | **Verschiedene Kameraperspektiven** (Feld `perspektive`; Merkmal `perspektive_wechsel` bei Wechsel im Satz) | je Perspektive ≥ 30 Sätze: frontal, seitlich, diagonal, erhöht, gesenkt | `perspektive`, Winkel grob (Stufen) | Eine Aufnahme hat genau eine Perspektive; Wechsel im Satz nur als eigenes Merkmal |
| 10 | **Gelenkverdeckung durch Hanteln und Geräte** (`gelenkverdeckung`) | ≥ 20 Sätze | `verdeckte_gelenke` (Liste: Knie, Hüfte, Knöchel, Schulter, Handgelenk, Ellbogen) | Verdeckung ist vor der Zählung zu markieren; Sichtbarkeit unter 50 % ist Ausschlusskandidat |
| 11 | **Mehrere Personen im Bild** (`mehrere_personen`) | ≥ 10 Sätze | `personen_im_bild` (Anzahl), `hauptperson` (Markierung im Clip) | Nur die Hauptperson wird gezählt; Zählung darf nicht die Nebenperson einbeziehen |
| 12 | **Unterschiedliche Körperproportionen** (`proportionen_band`) | mindestens 6 verschiedene Personen über die Stufen klein / mittel / groß | `koerpergroessen_band` (nur grobe Stufe, freiwillig) | Keine exakten Körpermaße im Repo; Angabe nur mit Einwilligung, Band reicht |
| 13 | **Aufwärmbewegungen und Positionswechsel** (`aufwaermen`, `positionswechsel`) | ≥ 15 Sätze | `phase` (aufwaermen / arbeitssatz / ausklang) | Aufwärmen wird nicht als Arbeitssatz gezählt; Positionswechsel zählt nur innerhalb der Übung |
| 14 | **Bewegungen außerhalb der erwarteten Übung** (`ausserhalb_uebung`) | ≥ 20 Clips | `ausserhalb_art` (Freitext kurz, ohne Personenbezug) | Zählung 0; keine Übungsklasse zuordnen, außer ausdrücklich |
| 15 | **Ermüdungsbedingte Veränderung** (`ermuedung`) | ≥ 10 Sätze mit Serie bis zur Ausbelastung oder Abbruch | `serie_reihenfolge` (Ordinalzahl je Serie), `ermuedung_stufe` (grob) | Verlauf wird über den Satz dokumentiert, nicht nachträglich geglättet. Bezug: `docs/r13/ermuedung-kniebeuge.md` |

Mehrfachnutzung ist erwünscht: Ein Satz mit Pause, Teilwiederholung und Ermüdung trägt alle drei Merkmale.

### 3.1 Verteilung über die Übungen

Die Abdeckung gilt je Übung. Das Protokoll wird zunächst auf **Kniebeuge** angewendet (Ermüdungs- und Teilwiederholungsbezug). Weitere Übungen (Kreuzheben, Ausfallschritt, Liegestütz, Bizepscurl) folgen nach Betreiberentscheidung. Die Übungsliste im Schema ist dafür vorbereitet.

## 4. Szenenplan

Je Person mindestens drei Sitzungen, getrennt nach Tag, damit Beleuchtung und Kleidung variieren.

| Szene | Inhalt | Merkmale |
|---|---|---|
| A · Grundsatz | je 5 Sätze zu 2, 5, 10, 20 und 30 Wiederholungen bei normalem Tempo | 1, 13 |
| B · Verkürzt | Sätze mit ein bis zwei verkürzten Wiederholungen und Abbruch | 4, 5 |
| C · Pausen und Tempo | Pausen 2/5/10 s, langsam/normal/schnell | 6, 7 |
| D · Licht und Perspektive | Gegenlicht, Dämmerung, fünf Kamerawinkel | 8, 9 |
| E · Gerät | Hantel, Langhantel, Gerät verdeckt Gelenke | 10 |
| F · Mehrere Personen | zweite Person im Bild, Hauptperson markiert | 11 |
| G · Außerhalb | Gehen, Aufstehen, Hantel aufnehmen, Dehnen, Nullwiederholungen | 2, 3, 14 |
| H · Ermüdung | Serie bis zur Ausbelastung, Verlauf | 15 |

Die Szenen sind Planungsvorlage. Der Betreiber darf sie verändern; die Abdeckung muss am Ende über das Manifest nachweisbar sein (§7).

## 5. Kategorien und Zugriffsstatus

Die Kategorien sind die aus `entscheidungen-2026-12-21.md` §1, auf die Auftragskategorien abgebildet:

| Kategorie (Manifest) | Bedeutung | Zugriffsstatus (Pflicht) |
|---|---|---|
| `entwicklung` | für Verfahren und Schwellen nutzbar | `entwicklung_freigegeben` |
| `kalibrierung` | nur Versätze und Medianwerte, keine Schwelle | `kalibrierung_freigegeben` |
| `unabhaengiger_test` | unangetasteter Endtest, Parameter eingefroren | `unangetastet_test` (einzige Stufe für diese Kategorie) |
| `unklar` | Herkunft oder Trennung nicht belegt | `unklar` oder `gesperrt` |

Zusätzlich führt der Zugriffsstatus die historischen Stufen `bereits_ausgewertet` und `vorzeitig_ausgewertet` für ältere Testgruppen (siehe `belastungstest-vorbereitung.md` §3). Eine Aufnahme mit einer dieser Stufen kann nie `unabhaengiger_test` werden.

Neue Aufnahmen starten immer mit `zugriffsstatus = gesperrt`. Die Freigabe ist eine Betreiberentscheidung und wird im Protokoll mit Datum vermerkt.

## 6. Synthetische Daten und Simulationen

Synthetik und Simulation sind **getrennt zu führen** und sind keine Aufnahmen von Menschen.

- Manifest-Feld `datenart`: `real_aufnahme`, `oeffentlich_real`, `synthetisch` oder `simulation`.
- Bei `synthetisch` oder `simulation` gilt: Kategorie nicht `unabhaengiger_test` und nicht `kalibrierung`; `zugriffsstatus` ist `nicht_anwendbar`; die Person-Kennung hat das Präfix `SIM-P-`. Das prüft das Schema.
- Ergebnisse aus Synthetik oder Simulation dürfen nicht als Messung, Prüfstandsergebnis oder Gerätemessung ausgewiesen werden.
- Berichte weisen die Zahlen getrennt aus, mit dem Vermerk „synthetisch“ oder „simuliert“ in der Überschrift.
- Synthetische Daten dürfen nicht durch Erzeugungsparameter aus echten Daten der Testgruppen abgeleitet sein. Die Erzeugung ist im Eintrag zu beschreiben (Werkzeug, Version, Seed).

## 7. Nachweis der Abdeckung

Der Betreiber führt eine Tabelle über alle Einträge (nur Zähler, keine Namen):

| Merkmal | Ist (Sätze) | Ziel | Lücke |
|---|---|---|---|

Die Tabelle wird aus dem Manifest berechnet, nicht von Hand geschrieben. Lücken werden benannt, nicht gefüllt, indem bestehende Gruppen umetikettiert werden.

## 8. Prüfregeln für das Manifest

Schema-Prüfung (`erweiterung-manifest.schema.json`) plus diese Regeln, die das Schema nicht erzwingen kann:

1. `EXT-P-NNN` ist innerhalb der Erweiterung eindeutig; die Zuordnung zu Personen ist lokal.
2. Keine zwei Einträge mit gleicher SHA-256-Prüfsumme (exakte Duplikate). Visuelle Duplikate nach der Stufe-1-Prüfung der Motion-Pipeline.
3. Kein Eintrag darf eine Person enthalten, die in einem bestehenden Entwicklungs-, Kalibrierungs- oder Testdatensatz vorkommt (Abgleich über lokale Zuordnung; im Repo nur das Ergebnis `bestanden`).
4. Zwei Zählungen müssen vorhanden sein; `konsens` ohne Einzelzählungen ist ungültig.
5. Einträge mit `zugriffsstatus` außer `entwicklung_freigegeben` oder `kalibrierung_freigegeben` werden von keinem Werkzeug geöffnet (Testsperre).

## 9. Beispielseintrag

Nur zur Illustration. Der Eintrag ist **nicht schema-gültig**: die Prüfsumme ist bewusst weggelassen, weil es keine Datei gibt. Vor dem Eintragen ist `pruefsumme_sha256` aus der Rohdatei zu bilden.

```json
{
  "schema": "kydon.r13.erweiterung.manifest.v1",
  "kennung": "EXT-0001",
  "person": { "pseudonym": "EXT-P-001", "koerpergroessen_band": "mittel" },
  "datenart": "real_aufnahme",
  "quelle": {
    "typ": "eigene_aufnahme_einwilligung",
    "herkunftsnachweis": "Einwilligungsvermerk liegt lokal vor",
    "lizenz": null
  },
  "perspektive": "seitlich",
  "uebung": "kniebeuge",
  "zaehlung": {
    "einzelzaehlungen": [8, 8],
    "konsens": 8,
    "abweichung_markiert": false
  },
  "merkmale": ["mehrfach", "teilwiederholung", "pause_im_satz"],
  "kategorie": "unklar",
  "zugriffsstatus": "gesperrt"
}
```

---

## 10. Offene Betreiberentscheidungen

1. Zielwerte (§3) freigeben oder ändern.
2. Übungen über Kniebeuge hinaus, Reihenfolge.
3. Schiedsrichter für Zählabweichungen: wer, und ob unabhängig vom Entwicklungsteam.
4. Einwilligungsmuster und Speicherort der Rohdaten (lokal, verschlüsselt, Aufbewahrung).
5. Ob Fremdmaterial überhaupt aufgenommen wird; bisher ist keine neue Quelle mit geklärter Lizenz belegt (siehe `belastungstest-vorbereitung.md` §2).
