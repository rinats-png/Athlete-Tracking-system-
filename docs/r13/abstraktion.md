# R13-L – Abstrahierte Bewegungsdarstellung und Restrisiko

Stand 20.12.2026. Auftrag: `entscheidungen-verarbeitungsort.md`. Werkzeug:
`tools/motion-validation/abstrakt/` (Python, venv `$KYDON_DATEN/_venv-l`, `requirements.txt`).

**Ergebnis vorweg: abstrahiert ist nicht anonymisiert.** Die neu gerenderte Darstellung entfernt Bildinhalte
vollständig, aber Bewegungsmuster bleiben personenbezogen: Aus Gelenkwinkelverläufen allein werden die 5
MyDeadlift-Entwicklungspersonen in 66 % (Technikklassen getrennt) bis 89 % (gleiche Sitzung) der Videos richtig
erkannt (Zufall 20 %). Die Normalisierung der Proportionen nimmt die Segmentlängen heraus, nicht aber das, was
die Proportionen in den Winkeln hinterlassen.

## 1. Verfahren

Eingabe sind **nur Punktdateien** (JSON): MediaPipe-33 aus dem Benchmark (`kydon.benchmark.video.v1`, Bild- und
Weltpunkte), alternative Posen im MP33-Layout aus R13-X1 (RTMPose/Halpe26, nur Bildpunkte) und synthetische
Punkte (`kydon.punkte.v1` aus `synthExport.ts`). Jede Datei wird auf ein Kern-Skelett mit 18 Knoten reduziert
(Hüftmitte, Hüften, Knie, Knöchel, Fersen, Zehen, Schultern, Ellbogen, Handgelenke, ein Kopfpunkt). Gesichts-,
Augen-, Mund- und Fingerpunkte fallen weg.

| Darstellung | Datei | Inhalt |
|---|---|---|
| 2D-Skelett | `kontakt_2d.png` | zeitlich sortierter Kontaktbogen, je Kachel Bildnummer und Zeit, neutraler Hintergrund, zwei gedämpfte Seitenfarben |
| 3D-Skelett | `kontakt_3d.png` | aus Weltpunkten, orthografisch, Blickrichtung wählbar (`--azimut`) |
| Neutrales Körpermodell | `kontakt_koerper.png` | Kapseln je Segment mit **festen** Radien (Referenzkörper), ein Grauton, Tiefe nur als Helligkeit |
| Stroboskop | `stroboskop.png` | überlagerte Haltungen einer Folge |
| Gelenkwinkelverläufe | `winkel.png` | Knie, Hüfte, Ellbogen, Schulter je Seite, Rumpfneigung (3D, wo vorhanden) |
| Bewegungsdiagramm | `bewegung.png` | Höhe von Hüft-, Schulter-, Handgelenkmitte über die Zeit, Bahnen |
| Punkte | `punkte.json` | `kydon.abstrakt.v1`: Kern-Skelett, Zeit, Bildindex |
| Einzelbilder | `bilder/` | optional (`--darstellungen …,einzelbilder`) |

Varianten je Eingabe: `erhalten` (eigene Proportionen) und `normalisiert` (Referenzskelett).

**Entfernt:** Originalbild, Gesicht, Haare, Haut, Kleidung, Tätowierungen, Hintergrund, Umgebung, Ton
(liegt nie vor), Dateiname (Zufallskennung `a` + 10 Hexzeichen), Videohash, Videometadaten, Gerät, Umgebung
der Auswertung, Helligkeitswerte, Erkennungsbox, Erstellungszeit der Quelle. Zeiten beginnen bei 0.
Die Zuordnung Kennung → Quelle steht nur in `<ausgabe>/_zuordnung.lokal.jsonl` (Pseudonymisierungsschlüssel,
nicht weitergeben; `--ohne-zuordnung` schaltet ihn ab).

**Strukturbeweis «keine Originalpixel»:** Der Renderer bekommt nie ein Video oder Bild.
- `punkte.lade` lehnt Video- und Bildendungen ab und liest nur die Felder Zeit, Bildpunkte, Weltpunkte,
  Seitenverhältnis; alle anderen Felder werden nicht gelesen.
- Jedes Bild entsteht mit `Image.new` auf einer einfarbigen Fläche; kein Modul importiert OpenCV, imageio, av,
  ffmpeg, subprocess oder Netzbibliotheken, und es gibt kein `Image.open`/`imread`/`VideoCapture`
  (Prüffall `test_quelltext_liest_keine_bilder` über die Syntaxbäume).
- Kanarienprüfung: Fremdfelder mit Markierungstext (Videohash, Metadaten, Helligkeit, Box, Dateiname) tauchen
  in keiner Ausgabedatei auf.
- PNG ohne Text-, EXIF- und Zeitblöcke (nur IHDR, IDAT, IEND, pHYs).
- Ausgaben aus realen Punkten werden nie in ein Git-Arbeitsverzeichnis geschrieben (Abbruch vor dem Anlegen).

### Normalisierung auf ein Referenzskelett

Baum ab der Hüftmitte: Hüftmitte → Hüfte → Knie → Knöchel → Ferse/Zehe; Hüfte → Schulter → Ellbogen →
Handgelenk; Kopf an der Schultermitte. Jedes Segment behält seine **Richtung** und bekommt die Referenzlänge
(Körperbau «mittel» des Generators, Proportionen nach Drillis & Contini, als Anteil der Körperhöhe; keine
Bevölkerungsnorm). 3D: in jedem Bild genau die Referenzlänge (`fest`). 2D: ein fester Faktor je Segment und
Folge (`faktor`), damit die Verkürzung bei Drehung aus der Bildebene erhalten bleibt; stark verkürzte
Segmente (Becken in der Seitenansicht) bekommen den gemeinsamen Maßstab statt eines aufgeblähten Faktors.

Toleranzen (technisch begründet, Prüffälle mit synthetischen Punkten, 12 Prüfungen grün):
- Gelenkwinkel mit zwei Baumsegmenten als Schenkeln (Knie, Hüfte, Sprunggelenk, Schulter, Ellbogen je Seite,
  seitenbezogene Rumpfneigung) sind mathematisch gleich, da nur Längen geändert werden. Gemessen: ≤ 2·10⁻⁹°
  synthetisch (Prüfgrenze 1·10⁻⁶°); an den 76 realen Punktdateien ≤ 1,2·10⁻⁶° (Rundung von arccos nahe 180°).
- Rumpfneigung Hüftmitte → Schultermitte (wie die Generator-Wahrheit) ist nicht streng erhalten, weil sich die
  Mittelpunkte verschieben, wenn die Seiten verschieden skaliert werden: synthetisch 3D 0,0°, 2D ≤ 0,5°;
  real 3D Median des 95. Perzentils 0,19°, Maximum 1,46°; real 2D 0,03° bzw. 0,31°.
- Phasen: Umkehrpunkte (Bildindex der Kniewinkel-Minima) identisch zum Original; gegen die Wahrheit höchstens
  halbe Haltezeit + 1 Bild. Ein einfacher Hysterese-Zähler zählt 0/1/3/5 vor und nach der Normalisierung gleich.
- Segmentlängen nach `fest`: Referenz ± 1·10⁻⁹.
- Fehlende Punkte bleiben fehlend (abgewandte Seite in 2D); nichts wird ergänzt.

## 2. Lauf an realen Punktdaten (technisch geprüft, nicht angesehen)

40 MyDeadlift-Entwicklungsdateien (MediaPipe und RTMPose; S04/S07 vorher ausgeschlossen) →
`/home/user/kydon-daten/_abstrakt/real/`: 80 Varianten, 460 PNG, 27 MB. Prüfung ausschließlich technisch:
PNG-Blöcke nur IHDR/IDAT/IEND/pHYs; 0 Treffer von Quellhashes in irgendeiner Ausgabedatei; kein Bild leer
(Hintergrundanteil 82–92 %); Manifeste vollständig (3D-Winkel, wo Weltpunkte vorhanden, sonst 2D).
Die Bilder wurden von diesem Agenten nicht angesehen.

## 3. Was geht verloren

- Alles Bildhafte: Hantel und Gewicht, Gerät, Bodenkontakt, Untergrund, Kleidung, Mimik, Blickrichtung.
  Dadurch auch fachlich Nützliches: Hantelweg, Griffbreite an der Stange, Fußstellung im Detail, Fingerstellung.
- Gesichts- und Handpunkte (bewusst). Kopfneigung nur grob über einen Punkt.
- Mit Normalisierung: echte Segmentlängen und Körpergröße, Hebelverhältnisse – wichtig für die Beurteilung von
  Technik (z. B. Rumpfvorlage bei langen Oberschenkeln). Die Winkel bleiben, ihre Ursache ist nicht mehr sichtbar.
- Erkennungsfehler werden nicht sichtbar korrigiert: Ein falsch erkannter Punkt wird ebenso sauber gezeichnet
  wie ein richtiger. **Ein aus MediaPipe erzeugtes Skelett prüft MediaPipe nicht**; zur Kontrolle dienen
  getrennte Posenmodelle (R13-X1) und Referenzen.
- Sichtbarkeit unter 0,5 → Punkt fehlt; die abgewandte Seite in Seitenansicht fehlt dann meist ganz.

## 4. Welche Rückschlüsse auf Personen bleiben – gemessen

Lokal, personengruppiert, nur Kennzahlen (`restrisiko.py`, Ergebnis lokal unter
`$KYDON_DATEN/_abstrakt/_kennzahlen/restrisiko.json`). Gesperrte Testpersonen S04/S07 werden beim Einlesen
verworfen. Zufallsniveau und Permutationstest (200 bzw. 100 Vertauschungen) zu jeder Zahl.

**A – Bewegung (Gelenkwinkelverläufe Knie, Hüfte, Rücken aus der Datensatz-CSV; 131 Videos, 5 Personen,
52 Form- und Zeitmerkmale).** Gilt unverändert für die normalisierte Darstellung, weil diese Winkel exakt
erhalten bleiben.

| Versuch | Trefferquote | Zufall / Mehrheit | Permutation 95 % | p |
|---|---|---|---|---|
| A1 gleiche Sitzung, 5-fach geschichtet, 1-NN | 0,863 | 0,20 / 0,336 | 0,298 | 0,005 |
| A1 dito, logistische Regression | 0,893 | 0,20 / 0,336 | 0,313 | 0,005 |
| A2 über Technikklassen hinweg (Training 2 Klassen, Test 3.), 1-NN | 0,557 | 0,20 / 0,336 | 0,305 | 0,005 |
| A2 dito, logistische Regression | 0,664 | 0,20 / 0,336 | 0,298 | 0,005 |
| A4 nur Zeitmerkmale (Dauer, Lage der Extremwerte), über Klassen, 1-NN | 0,519 | 0,20 / 0,336 | 0,305 | 0,005 |
| A3 Verifikation «gleiche/andere Person», personengetrennt (LDA auf 3, Test auf 2 Personen, 10 Aufteilungen) | AUC 0,626 (0,503–0,797) | 0,5 | – | – |

Einordnung: Innerhalb eines Datensatzes und einer Aufnahmesitzung ist die Wiedererkennung aus Bewegung hoch;
für **unbekannte** Personen (A3) ist die aus 3 Personen gelernte Trennung schwach, aber über dem Zufall. Das
Tempo allein (A4) trägt viel. Mit 5 Personen sind das keine verallgemeinerbaren Raten – die Richtung ist eindeutig,
die Höhe nicht. Die CSV-Winkel stammen selbst aus MediaPipe (keine Referenz).

**B – Proportionen aus realen Punkten (MediaPipe-Weltpunkte, 47 Videos, 4 Personen; gleiche Sitzung, 1-NN).**

| Merkmale | Trefferquote | Mehrheit | p |
|---|---|---|---|
| Verhältnisse von Segmentlängen + Schulterbreite, **ohne** Normalisierung | 0,872 | 0,447 | 0,010 |
| dieselben **nach** Normalisierung | 0,383 | 0,447 | 0,24 |
| nur Baumsegmente nach Normalisierung (konstant) | 0,447 | 0,447 | 0,21 |

2D-Bildpunkte (29 Videos, 5 Personen): nicht auswertbar (eine Person mit nur einem Video).

**C – Synthetische Population (5 Körperbauten × 2 Übungen × 4 Läufe, Läufe getrennt).**

| Merkmale | Trefferquote (Zufall 0,20) | p |
|---|---|---|
| Proportionen ohne Normalisierung | 1,00 | 0,010 |
| Proportionen nach Normalisierung, nur Baumsegmente | 0,20 | 0,42 |
| **Schulterbreite nach Normalisierung** | **1,00** | 0,010 |
| **Winkelverläufe nach Normalisierung** | **0,625** | 0,010 |

Befund: Die Normalisierung entfernt die Längen, aber (1) die Schulterbreite entsteht aus den Richtungen der
Seitenlinien Hüfte → Schulter und verrät das Verhältnis Schulter- zu Hüftbreite weiterhin – im rauschfreien
Generator vollständig, an den realen, verrauschten Punkten nicht nachweisbar (p = 0,24); (2) Körperbau prägt
die Gelenkwinkel (lange Oberschenkel → mehr Rumpfvorlage), und diese bleiben erhalten.

**Weitere Merkmale (qualitativ, nicht gemessen):**
- Gangbild und Bewegungsmuster sind biometrisch nutzbare Merkmale (Gangerkennung ist ein eigenes Forschungsfeld);
  A zeigt das für Kreuzheben auch hier.
- Körpergröße/Proportionen: ohne Normalisierung direkt ablesbar (MediaPipe-Weltpunkte in Metern geschätzt).
- Seitendominanz und Asymmetrien (Seitenfarben, Winkel je Seite) bleiben.
- Verletzungs- und Schonmuster (Hinken, Bewegungseinschränkung) bleiben – mögliche Gesundheitsdaten.
- Zeitpunkte: Zeiten beginnen bei 0, aber Dauer, Bildrate und Reihenfolge bleiben; zusammen mit anderen
  Angaben (Trainingsplan, Upload-Zeit) verknüpfbar.
- Die Zuordnungsdatei macht die Darstellung pseudonym, nicht anonym.

## 5. Bewertung je Darstellung und Verarbeitungsort

Die Einstufung ist eine technische Risikoeinschätzung, **keine Rechtsauskunft**.

| Darstellung | (1) Lenovo des Betreibers | (2) gehostete Entwicklungsumgebung | (3) externes KI-Modell | (4) Veröffentlichung |
|---|---|---|---|---|
| Kennzahlen (Trefferquoten, aggregierte Fehler) | ja | ja | ja | ja, wie bisher |
| Winkelverläufe, Bewegungsdiagramme (eine Person) | ja | ja (wie die Punktdaten selbst) | **nein, bis geklärt** – Bewegungsmuster personenbezogen | nein ohne Klärung |
| 2D/3D-Skelett, Stroboskop, `punkte.json` **erhalten** | ja | ja | **nein, bis geklärt** | nein |
| dieselben **normalisiert** | ja | ja | **nein, bis geklärt** (Restrisiko A/C bleibt) | nein ohne Klärung |
| Körpermodell (feste Radien) | ja | ja | **nein, bis geklärt** | nein ohne Klärung |
| Zuordnungsdatei `_zuordnung.lokal.jsonl` | ja, getrennt halten | ja, nur in `$KYDON_DATEN` | nie | nie |
| synthetische Darstellungen | ja | ja | ja (hier geschehen) | ja |

Begründung (2): In der gehosteten Umgebung liegen die Punktdaten bereits (Ableitung aus CC-BY-4.0-Daten, nur
Kennzahlen ins Repo). Ob Ort (2) für **eigene** Aufnahmen von Athleten zulässig ist, ist nicht geklärt; dafür
ist der Lenovo vorgesehen. (3) bleibt gesperrt, solange `kiBildpruefung` nicht `zulaessig` ist – die
Abstraktion ändert daran nichts. (4) Die Datensatzlizenz (CC BY 4.0) regelt Urheberrecht, nicht Datenschutz.

## 6. Offene Betreiberfragen (Rechtsfragen, nicht hier zu entscheiden)

1. Gelten normalisierte Skelettdarstellungen und Winkelverläufe als personenbezogene (ggf. biometrische oder
   Gesundheits-)Daten im Sinne der DSGVO? Die Messung oben spricht für «personenbeziehbar».
2. Dürfen abstrahierte Darstellungen der MyDeadlift-Entwicklungsdaten an ein externes KI-Modell gehen, wenn
   die Originalbilder gesperrt sind? Bis zur Klärung: nein.
3. Ist Ort (2) für eigene Athletenaufnahmen zulässig, oder nur Ort (1)?
4. Soll die Schulterbreite zusätzlich normiert werden (Rumpf als Mittellinie)? Kosten: der Hüftwinkel
   Schulter–Hüfte–Knie je Seite wäre dann nicht mehr exakt erhalten.

## 7. Bedienung

```bash
PY=$HOME/kydon-daten/_venv-l/bin/python; A=tools/motion-validation/abstrakt
$PY -I $A/abstrahiere.py --ausgabe $HOME/kydon-daten/_abstrakt/real <punktdateien…>
bash $A/pruefen.sh                     # synthetische Punkte erzeugen + Prüffälle
$PY -I $A/restrisiko.py --csv …/Extracted_keypoints.csv --manifest …/manifest.json --punkte liste.txt --synth $HOME/kydon-daten/_abstrakt/_synth --aus kennzahlen.json
```
