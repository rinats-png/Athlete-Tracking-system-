# R13-V – Annotationsformat `kydon.annotation.v1` mit Herkunft

Stand: 20.12.2026 · Paket R13-V · Nachtrag «Visuelle Videoauswertung», Punkt 6.

Code: `tools/motion-validation/annotations/`. Annotationen sind Prüfdaten und gehören nicht ins Produkt, deshalb liegt
nichts davon in `src/`.

| Datei | Inhalt |
|---|---|
| `schema/kydon.annotation.v1.schema.json` | JSON-Schema (2020-12) |
| `typen.ts` | TypeScript-Typen (`Annotation`, `Herkunft`, `Ereignis`, `Messreihe`, `Schreiber`) |
| `validator.mjs` | `validiere`, `pruefeSchreibrecht`, `pruefeUebergang`, `speichere` |
| `importer.mjs` | MyDeadlift-Original, KYDON-Ergebnis → Annotation, `alsBewegungsprobe` |
| `annotation.test.mjs` | Prüffälle (9) |

```bash
node tools/motion-validation/annotations/importer.mjs mydeadlift   # → /home/user/kydon-daten/_annotationen/mydeadlift/
node --experimental-transform-types --no-warnings --test tools/motion-validation/annotations/annotation.test.mjs
```

Mit `--experimental-transform-types` prüft der Test die erzeugte `kydon.bewegung.v1`-Probe gegen den echten Leser
`leseBewegungsprobe` aus `src/domain/motionValidation.ts`. Ohne den Schalter wird nur dieser eine Schritt übersprungen.

## Inhalt

Erfasst werden, jeweils mit Zeit (s ab Videobeginn, echte Bildzeitpunkte), optionaler Bildnummer und **Konfidenz**:

- Übung, Beginn, Ende;
- vollständige und Teilwiederholungen;
- Umkehrpunkte;
- konzentrische und exzentrische Phasen;
- Pausen, Vorbereitung, Trackingverlust, Abbruch;
- ungeeignete Perspektive und unsichere Abschnitte.

Die Konfidenz liegt zwischen 0 und 1 oder ist `null`, solange sie nicht an echten Referenzen kalibriert ist. Erfundene
Wahrscheinlichkeiten gibt es nicht. Dazu kommen Labels (z. B. Kategorie, Split) und Messreihen (z. B. Winkel je Bild).

## Herkunft (Pflicht)

Jede Annotation und optional jede einzelne Angabe trägt `herkunft = { art, quelle, verfahren, version }`.

| `art` | Bedeutung |
|---|---|
| `original` | Angabe der Datensatzautoren (Aufbau, Labels, Marker) |
| `professionell` | professionelles Messsystem (Marker-Mocap, Kraftmessplatte, Encoder) |
| `mensch_geprueft` | von einem Menschen gesichtet; **Pflicht:** `pruefung = { durch: 'mensch', kennung, zeitpunkt, basiertAuf? }` |
| `auto_einzelmodell` | automatisch, ein Verfahren (KYDON, ein Posenmodell, Datensatzwinkel aus MediaPipe) |
| `auto_mehrmodell` | automatisch aus mehreren unabhängigen Verfahren |
| `ki_visuell_geprueft` | von einem KI-Modell an Bildern beurteilt. **Mehrere Agenten desselben Modells zählen als eine Quelle**, nicht als mehrfache Bestätigung. |
| `synthetisch` | erzeugte oder künstlich veränderte Daten, getrennt von unveränderten realen Aufnahmen |

### Harte Regeln (Validator und Prüffälle)

1. Art, Quelle, Verfahren und Version sind Pflicht.
2. **KYDON-Ausgaben sind nie Referenz.** Trägt eine Angabe `system: 'kydon'` oder nennt Quelle bzw. Verfahren KYDON, ist
   nur `auto_einzelmodell` oder `auto_mehrmodell` erlaubt. `original`, `professionell`, `mensch_geprueft` und
   `ki_visuell_geprueft` werden abgewiesen.
3. Jeder Schreiber darf nur bestimmte Herkunftsarten speichern:

   | Schreiber | darf speichern |
   |---|---|
   | `import_original` | `original`, `professionell`, `synthetisch`, `auto_einzelmodell` (Modellschätzungen des Datensatzes) |
   | `automatisch` | `auto_*`, `synthetisch` |
   | `ki_visuell` | `ki_visuell_geprueft` |
   | `mensch` | `mensch_geprueft` |

4. **Kein Umschreiben.** Die Herkunft einer gespeicherten Angabe ist unveränderlich. Vor allem werden `auto_*`,
   `ki_visuell_geprueft` und `synthetisch` nie zu `mensch_geprueft`, `professionell` oder `original`. Eine menschliche
   Prüfung ist ein **neues** Ereignis mit Prüfvermerk und `basiertAuf`; die automatische Angabe bleibt daneben stehen.
5. Modellschätzungen sind nie `referenzTauglich`, auch dann nicht, wenn sie aus dem Datensatz stammen.

## Importer

### MyDeadlift

Quelle ist der Originaleintrag doi:10.17632/w5prmmxyt9.1. Importiert werden nur die 131 Entwicklungsvideos; die
Testgruppe wird nicht gelesen.

- **Herkunft `original`:**
  - Übung Kreuzheben;
  - `wiederholungen.vollstaendig = 1` (Methode: «each MP4 file contains one complete repetition»), `teil = null`;
  - Labels: Kategorie GB/PB/LLK, CSV-Label, Split `train`, Person, seitliche Ansicht.
  - Der Datensatz enthält keine Zeitpunkte, daher werden **keine Ereignisse erfunden**.
- **Messreihen** Knie, Hüfte und Rücken zur Senkrechten aus `Extracted_keypoints.csv`:
  - Herkunft `auto_einzelmodell`, Verfahren «MediaPipe Pose (aus Datensatz)», `referenzTauglich: false`;
  - Bildindex = CSV-Frame − 1.
- Lauf am 20.12.2026: 131 Originalannotationen, alle gültig; 17 KYDON-Annotationen (so viele Ergebnisse lagen beim Lauf
  vor). Ein zweiter Lauf ist idempotent: Der Übergangsschutz lässt ihn zu, weil sich die Herkunft nicht ändert.

### KYDON

`kydonAnnotation` übernimmt das Ergebnis des produktiven Laufs:

- Herkunft `auto_einzelmodell`, `system: 'kydon'`, Version = Algorithmus und Modellprüfsumme;
- Ereignisse: Wiederholungen, Umkehrpunkt, Phasen, verworfene Zyklen (als `unsicher` bzw. `teilwiederholung`) und
  Trackingverluste.

## Verträglichkeit mit `kydon.bewegung.v1`

`kydon.bewegung.v1` (`src/domain/motionValidation.ts`) ist das Probenformat der App. Es ist schlanker und enthält bewusst
keine Bilder und keine Punkte je Bild. `alsBewegungsprobe(markierung, zaehlung)` bildet so ab:

| `kydon.annotation.v1` | `kydon.bewegung.v1` |
|---|---|
| Markierung `original` | `herkunft: real`, `messsystem: annotation` |
| Markierung `mensch_geprueft` | `real`, `hand` |
| Markierung `professionell` | `referenz`, `markerbasiert` |
| Markierung `synthetisch` | `synthetisch`, `generator` |
| Markierung `auto_*`, `ki_visuell_geprueft` | **keine Probe**: eine Schätzung darf nie zur Vergleichsbasis werden |
| Ereignisse `wiederholung`/`teilwiederholung` (von/bis) | `markierung.wiederholungen[{start, ende, vollstaendig}]` |
| Zählannotation (z. B. KYDON) `wiederholung.bis` | `zaehlung.ereignisse` |
| `messreihen`, Punkte | entfallen (Datensparsamkeit von `kydon.bewegung.v1`) |
| Herkunftskette, Konfidenz, Labels | entfallen; bleiben in der Annotation |

Bei MyDeadlift-Originalen ist keine Probe möglich, weil nur die Anzahl bekannt ist und keine Zeitpunkte. Eine Probe
entsteht erst, wenn ein Mensch die Wiederholungen markiert (`mensch_geprueft`) oder eine Quelle mit Zeitpunkten vorliegt.

## KI-Bildprüfung je Datensatz

Feld `kiBildpruefung: zulaessig | nicht_zulaessig | ungeklaert`, mit Begründung, Quelle und Bewertung je
Verarbeitungsort. Es steht in `tools/motion-validation/video/ki-bildpruefung.json` (für blinde Pakete maßgeblich) und in
`paket.json` jedes Pakets. Die Übersicht über alle Datensätze führt R13-D in `docs/r13/lizenzen.md` §4.

**MyDeadlift: `ungeklaert`**, Prüfung am Originaleintrag am 20.12.2026:

| Prüfpunkt | Befund |
|---|---|
| Lizenz | CC BY 4.0, offener Zugang |
| Einwilligung | nur «obtain consent before recording» für die Forschungsnutzung; Veröffentlichung oder Weitergabe der Aufnahmen nicht ausdrücklich genannt |
| Ethikvotum | nicht genannt |
| Identifizierbarkeit | Ganzkörperaufnahmen ohne beschriebene Unkenntlichmachung; nur die Metadaten sind «anonymized» |
| Archivbedingungen | Mendeley-Data-Nutzungsbedingungen nicht maschinell abrufbar, daher ungeprüft |
| Begleitartikel | keiner gefunden (Crossref, OpenAlex, DataCite) |

Betreiberentscheidung: Die externe visuelle KI-Prüfung bleibt gesperrt, es gibt keinen Kontakt zu den Autoren.

| Verarbeitungsort | Bewertung |
|---|---|
| `externes_ki_modell` | `nicht_zulaessig` |
| `veroeffentlichung` | `nicht_zulaessig` |
| `gehostete_umgebung` | nur algorithmisch |
| `lenovo_lokal` | algorithmisch zulässig; Bildbeurteilung durch ein lokales Modell `ungeklaert` |

Abstrahierte Darstellungen gelten nicht automatisch als anonymisiert (R13-L).
